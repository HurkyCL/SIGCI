import type {
  Cilindro,
  Coordenadas,
  EstadoGrifo,
  EstadoRecurso,
  FaseIncidente,
  Factor,
  Id,
  Incidente,
  Instante,
  PuntoMapa,
  RolUsuario,
  Sector,
} from './tipos';

/**
 * Eventos de la bitácora. El estado del incidente se obtiene aplicando estos eventos en orden
 * (event sourcing): la bitácora es la fuente de verdad y nunca se edita, solo se agrega.
 */
interface EventoBase<T extends string, P> {
  id: Id;
  tipo: T;
  en: Instante;
  autor: RolUsuario;
  datos: P;
}

export type EventoIncidenteCreado = EventoBase<
  'INCIDENTE_CREADO',
  { incidente: Omit<Incidente, 'fase' | 'inicio'> }
>;
export type EventoFaseCambiada = EventoBase<'FASE_CAMBIADA', { fase: FaseIncidente }>;
export type EventoMandoAsumido = EventoBase<'MANDO_ASUMIDO', { voluntarioId: Id; motivo?: string }>;
export type EventoPeriodoIniciado = EventoBase<
  'PERIODO_INICIADO',
  { numero: number; fin: Instante; objetivos: string[] }
>;
export type EventoSectorDefinido = EventoBase<'SECTOR_DEFINIDO', { sector: Sector }>;
export type EventoUnidadLlego = EventoBase<'UNIDAD_LLEGO', { unidadId: Id; dotacion: Id[] }>;
export type EventoUnidadEstado = EventoBase<
  'UNIDAD_ESTADO',
  { unidadId: Id; estado: EstadoRecurso; sectorId?: Id; tarea?: string }
>;
export type EventoPersonalLlego = EventoBase<'PERSONAL_LLEGO', { voluntarioId: Id; unidadId?: Id }>;
export type EventoPersonalEstado = EventoBase<
  'PERSONAL_ESTADO',
  { voluntarioId: Id; estado: EstadoRecurso; sectorId?: Id }
>;
export type EventoERAIngreso = EventoBase<
  'ERA_INGRESO',
  {
    ingresoId: Id;
    voluntarioId: Id;
    equipo: string;
    sectorId: Id;
    tarea: string;
    cilindro: Cilindro;
    presionBar: number;
  }
>;
export type EventoERAReporte = EventoBase<'ERA_REPORTE', { ingresoId: Id; presionBar: number }>;
export type EventoERASalida = EventoBase<'ERA_SALIDA', { ingresoId: Id; presionBar: number }>;
export type EventoERAEmergencia = EventoBase<
  'ERA_EMERGENCIA',
  { ingresoId: Id; descripcion: string }
>;
export type EventoERAEmergenciaResuelta = EventoBase<'ERA_EMERGENCIA_RESUELTA', { ingresoId: Id }>;
export type EventoFactorRegistrado = EventoBase<
  'FACTOR_REGISTRADO',
  { factor: Omit<Factor, 'registrado' | 'resuelto'> }
>;
export type EventoFactorResuelto = EventoBase<'FACTOR_RESUELTO', { factorId: Id; nota?: string }>;
/** `clave`: clave radial opcional de la comunicación, por ejemplo "2-4". */
export type EventoUnidadUbicada = EventoBase<
  'UNIDAD_UBICADA',
  /** `grifoId` ausente: la unidad no está conectada a ningún grifo. */
  { unidadId: Id; ubicacion: Coordenadas; grifoId?: Id }
>;
export type EventoGrifoEstado = EventoBase<
  'GRIFO_ESTADO',
  { grifoId: Id; estado: EstadoGrifo; nota?: string }
>;
export type EventoPuntoMarcado = EventoBase<'PUNTO_MARCADO', { punto: PuntoMapa }>;
export type EventoNota = EventoBase<'NOTA', { texto: string; clave?: string }>;

export type Evento =
  | EventoIncidenteCreado
  | EventoFaseCambiada
  | EventoMandoAsumido
  | EventoPeriodoIniciado
  | EventoSectorDefinido
  | EventoUnidadLlego
  | EventoUnidadEstado
  | EventoPersonalLlego
  | EventoPersonalEstado
  | EventoERAIngreso
  | EventoERAReporte
  | EventoERASalida
  | EventoERAEmergencia
  | EventoERAEmergenciaResuelta
  | EventoFactorRegistrado
  | EventoFactorResuelto
  | EventoUnidadUbicada
  | EventoGrifoEstado
  | EventoPuntoMarcado
  | EventoNota;

export type TipoEvento = Evento['tipo'];

export type DatosEvento<T extends TipoEvento> = Extract<Evento, { tipo: T }>['datos'];

let contador = 0;
export function crearId(prefijo: string): Id {
  const cripto = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  const aleatorio =
    typeof cripto?.randomUUID === 'function'
      ? cripto.randomUUID().slice(0, 8)
      : `${Date.now().toString(36)}${(contador++).toString(36)}`;
  return `${prefijo}_${aleatorio}`;
}

/** Construye un evento tipado. */
export function evento<T extends TipoEvento>(
  tipo: T,
  en: Instante,
  autor: RolUsuario,
  datos: DatosEvento<T>,
  id: Id = crearId('ev'),
): Extract<Evento, { tipo: T }> {
  return { id, tipo, en, autor, datos } as Extract<Evento, { tipo: T }>;
}
