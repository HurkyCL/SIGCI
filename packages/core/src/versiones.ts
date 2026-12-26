import { VERSION_FORMATO, type Evento, type TipoEvento } from './eventos';
import { datoInvalido } from './formato';
import type { Id, Instante, RolUsuario } from './tipos';

/**
 * Un evento tal como quedó guardado. Puede venir de una versión anterior de SIGCI, con otro formato
 * en sus datos, así que hay que leerlo con `leerEvento` antes de usarlo.
 */
export interface EventoGuardado {
  id: Id;
  tipo: string;
  /** Versión del formato de `datos`. Sin versión, es el formato original (1). */
  version?: number;
  en: Instante;
  autor: RolUsuario;
  datos: unknown;
}

export type Lectura = { evento: Evento } | { problema: string };

type Datos = Record<string, unknown>;
const esObjeto = (x: unknown): x is Datos =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

/** v0.2.0: «En concentración» pasó a «En espera». */
const estadoEnEspera = (datos: Datos): Datos =>
  datos.estado === 'en_concentracion' ? { ...datos, estado: 'en_espera' } : datos;

/** v0.2.0: las instalaciones del mapa tomaron los nombres del curso SCI. */
const INSTALACIONES_SCI: Record<string, string> = {
  puesto_mando: 'puesto_comando',
  concentracion: 'area_espera',
};
const instalacionesSCI = (datos: Datos): Datos => {
  if (!esObjeto(datos.punto) || typeof datos.punto.tipo !== 'string') return datos;
  const tipo = INSTALACIONES_SCI[datos.punto.tipo];
  return tipo ? { ...datos, punto: { ...datos.punto, tipo } } : datos;
};

/**
 * Cómo pasar los datos de cada tipo de una versión a la siguiente: la clave es la versión de origen.
 * Un traductor nunca se borra ni se cambia, porque la bitácora puede guardar eventos de cualquier
 * versión. La base de datos repite estas reglas en `datos_vigentes()`.
 */
export const TRADUCTORES: Partial<Record<TipoEvento, Record<number, (datos: Datos) => Datos>>> = {
  UNIDAD_ESTADO: { 1: estadoEnEspera },
  PERSONAL_ESTADO: { 1: estadoEnEspera },
  PUNTO_MARCADO: { 1: instalacionesSCI },
};

const esTipoConocido = (tipo: string): tipo is TipoEvento => Object.hasOwn(VERSION_FORMATO, tipo);

/**
 * Lee un evento guardado, lo lleva al formato vigente y revisa sus datos. No modifica el original: la bitácora queda
 * como se escribió. Si no se puede leer, explica por qué en vez de fallar.
 */
export function leerEvento(guardado: EventoGuardado): Lectura {
  const { tipo, version = 1 } = guardado;
  if (!esTipoConocido(tipo)) {
    return { problema: 'Esta versión de SIGCI no conoce este tipo de registro. Actualiza la app.' };
  }
  const vigente = VERSION_FORMATO[tipo];
  if (version > vigente) {
    return { problema: 'Se registró con una versión más nueva de SIGCI. Actualiza la app.' };
  }

  let { datos } = guardado;
  for (let v = version; v < vigente && esObjeto(datos); v += 1) {
    datos = TRADUCTORES[tipo]?.[v]?.(datos) ?? datos;
  }
  const invalido = datoInvalido(tipo, datos);
  if (invalido !== undefined) {
    return {
      problema: `Llegó con datos incompletos o dañados (${invalido}). Regístralo de nuevo.`,
    };
  }
  // Lo habitual es que ya esté en el formato vigente: se usa tal cual, sin copiarlo.
  if (version === vigente) return { evento: guardado as Evento };
  return { evento: { ...guardado, version: vigente, datos } as Evento };
}
