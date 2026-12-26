import {
  ETIQUETA_CATEGORIA_FACTOR,
  ETIQUETA_ESTADO_GRIFO,
  ETIQUETA_ESTADO_RECURSO,
  ETIQUETA_TIPO_PUNTO,
  ETIQUETA_ZONA,
} from './catalogos';
import type { DatosEvento, TipoEvento } from './eventos';
import type {
  Cilindro,
  Coordenadas,
  FaseIncidente,
  OrigenFactor,
  PoligonoGeoJSON,
  PuntoMapa,
  Sector,
  Severidad,
  Viento,
} from './tipos';

/**
 * Qué datos debe traer cada tipo de evento. TypeScript protege el código propio, pero un evento puede
 * llegar dañado desde otra tablet o desde la base, y sin esta revisión un solo dato faltante dejaría
 * sin tablero a todos.
 *
 * Aquí se revisa la forma (que el dato exista y sea del tipo correcto), no si calza con lo que ya
 * pasó en la escena: de eso se encarga `proyectar`. La base repite las reglas de los tipos que copia
 * en `datos_validos()`.
 */

/** Devuelve la ruta del primer dato que no cumple, o `undefined` si todo está bien. */
type Regla = (valor: unknown, ruta: string) => string | undefined;

const regla =
  (cumple: (valor: unknown) => boolean): Regla =>
  (valor, ruta) =>
    cumple(valor) ? undefined : ruta;

const id = regla((v) => typeof v === 'string' && v !== '');
const texto = regla((v) => typeof v === 'string');
const numero = (min = -Infinity, max = Infinity): Regla =>
  regla((v) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max);
const unoDe = (valores: Readonly<Record<string, unknown>>): Regla =>
  regla((v) => typeof v === 'string' && Object.hasOwn(valores, v));

const opcional =
  (r: Regla): Regla =>
  (valor, ruta) =>
    valor === undefined ? undefined : r(valor, ruta);

const lista =
  (r: Regla): Regla =>
  (valor, ruta) => {
    if (!Array.isArray(valor)) return ruta;
    for (const [i, x] of valor.entries()) {
      const falla = r(x, `${ruta}[${i}]`);
      if (falla !== undefined) return falla;
    }
    return undefined;
  };

/** Pide una regla por cada campo de `T`: si el tipo gana un campo, esto no compila hasta agregarla. */
const objeto =
  <T>(campos: { [K in keyof Required<T>]: Regla }): Regla =>
  (valor, ruta) => {
    if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return ruta;
    for (const campo of Object.keys(campos) as (keyof T & string)[]) {
      const falla = campos[campo]((valor as T)[campo], ruta ? `${ruta}.${campo}` : campo);
      if (falla !== undefined) return falla;
    }
    return undefined;
  };

const FASES: Record<FaseIncidente, true> = {
  activo: true,
  controlado: true,
  extinguido: true,
  cerrado: true,
};
const SEVERIDADES: Record<Severidad, true> = { info: true, atencion: true, critica: true };
const ORIGENES: Record<OrigenFactor, true> = { externo: true, interno: true };

const esLongitudLatitud = (p: unknown): boolean =>
  Array.isArray(p) &&
  p.length === 2 &&
  numero(-180, 180)(p[0], 'lng') === undefined &&
  numero(-90, 90)(p[1], 'lat') === undefined;

/** Contorno de un polígono: al menos tres vértices, y termina donde empezó. */
const anillo = regla((v) => {
  if (!Array.isArray(v) || v.length < 4 || !v.every(esLongitudLatitud)) return false;
  const [primero, ultimo] = [v[0], v.at(-1)] as [number[], number[]];
  return primero[0] === ultimo[0] && primero[1] === ultimo[1];
});

const coordenadas = objeto<Coordenadas>({ lat: numero(-90, 90), lng: numero(-180, 180) });
const area = objeto<PoligonoGeoJSON>({
  type: unoDe({ Polygon: true }),
  coordinates: (v, ruta) => (Array.isArray(v) && v.length === 0 ? ruta : lista(anillo)(v, ruta)),
});
const presion = numero(0);

const FORMATO: { [T in TipoEvento]: Regla } = {
  INCIDENTE_CREADO: objeto<DatosEvento<'INCIDENTE_CREADO'>>({
    incidente: objeto<DatosEvento<'INCIDENTE_CREADO'>['incidente']>({
      id,
      nombre: texto,
      clave: texto,
      direccion: texto,
      ubicacion: opcional(coordenadas),
    }),
  }),
  FASE_CAMBIADA: objeto<DatosEvento<'FASE_CAMBIADA'>>({ fase: unoDe(FASES) }),
  MANDO_ASUMIDO: objeto<DatosEvento<'MANDO_ASUMIDO'>>({
    voluntarioId: id,
    motivo: opcional(texto),
  }),
  PERIODO_INICIADO: objeto<DatosEvento<'PERIODO_INICIADO'>>({
    numero: numero(1),
    fin: numero(),
    objetivos: lista(texto),
  }),
  SECTOR_DEFINIDO: objeto<DatosEvento<'SECTOR_DEFINIDO'>>({
    sector: objeto<Sector>({
      id,
      nombre: texto,
      zona: unoDe(ETIQUETA_ZONA),
      descripcion: opcional(texto),
      geometria: opcional(area),
    }),
  }),
  UNIDAD_LLEGO: objeto<DatosEvento<'UNIDAD_LLEGO'>>({ unidadId: id, dotacion: lista(id) }),
  UNIDAD_ESTADO: objeto<DatosEvento<'UNIDAD_ESTADO'>>({
    unidadId: id,
    estado: unoDe(ETIQUETA_ESTADO_RECURSO),
    sectorId: opcional(id),
    tarea: opcional(texto),
  }),
  PERSONAL_LLEGO: objeto<DatosEvento<'PERSONAL_LLEGO'>>({
    voluntarioId: id,
    unidadId: opcional(id),
  }),
  PERSONAL_ESTADO: objeto<DatosEvento<'PERSONAL_ESTADO'>>({
    voluntarioId: id,
    estado: unoDe(ETIQUETA_ESTADO_RECURSO),
    sectorId: opcional(id),
  }),
  ERA_INGRESO: objeto<DatosEvento<'ERA_INGRESO'>>({
    ingresoId: id,
    voluntarioId: id,
    equipo: id,
    sectorId: id,
    tarea: texto,
    cilindro: objeto<Cilindro>({
      nombre: texto,
      corto: opcional(texto),
      presionNominalBar: numero(1),
      aireLibreL: numero(1),
      reservaBar: numero(0),
    }),
    presionBar: presion,
  }),
  ERA_REPORTE: objeto<DatosEvento<'ERA_REPORTE'>>({ ingresoId: id, presionBar: presion }),
  ERA_SALIDA: objeto<DatosEvento<'ERA_SALIDA'>>({ ingresoId: id, presionBar: presion }),
  ERA_EMERGENCIA: objeto<DatosEvento<'ERA_EMERGENCIA'>>({ ingresoId: id, descripcion: texto }),
  ERA_EMERGENCIA_RESUELTA: objeto<DatosEvento<'ERA_EMERGENCIA_RESUELTA'>>({ ingresoId: id }),
  FACTOR_REGISTRADO: objeto<DatosEvento<'FACTOR_REGISTRADO'>>({
    factor: objeto<DatosEvento<'FACTOR_REGISTRADO'>['factor']>({
      id,
      categoria: unoDe(ETIQUETA_CATEGORIA_FACTOR),
      origen: unoDe(ORIGENES),
      severidad: unoDe(SEVERIDADES),
      descripcion: texto,
      sectorId: opcional(id),
      viento: opcional(objeto<Viento>({ desdeGrados: numero(0, 360), kmh: numero(0) })),
    }),
  }),
  FACTOR_RESUELTO: objeto<DatosEvento<'FACTOR_RESUELTO'>>({ factorId: id, nota: opcional(texto) }),
  UNIDAD_UBICADA: objeto<DatosEvento<'UNIDAD_UBICADA'>>({
    unidadId: id,
    ubicacion: coordenadas,
    grifoId: opcional(id),
  }),
  GRIFO_ESTADO: objeto<DatosEvento<'GRIFO_ESTADO'>>({
    grifoId: id,
    estado: unoDe(ETIQUETA_ESTADO_GRIFO),
    nota: opcional(texto),
  }),
  PUNTO_MARCADO: objeto<DatosEvento<'PUNTO_MARCADO'>>({
    punto: objeto<PuntoMapa>({
      id,
      tipo: unoDe(ETIQUETA_TIPO_PUNTO),
      ubicacion: coordenadas,
      nota: opcional(texto),
    }),
  }),
  NOTA: objeto<DatosEvento<'NOTA'>>({ texto, clave: opcional(texto) }),
};

/** Ruta del primer dato que falta o no sirve, como `sector.zona`; `undefined` si están todos bien. */
export const datoInvalido = (tipo: TipoEvento, datos: unknown): string | undefined => {
  const ruta = FORMATO[tipo](datos, '');
  return ruta === '' ? 'datos' : ruta;
};
