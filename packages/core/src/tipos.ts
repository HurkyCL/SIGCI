/**
 * Tipos base del dominio SIGCI.
 * Los instantes se guardan como milisegundos epoch (number) para que sean
 * fáciles de serializar, comparar y sincronizar entre dispositivos.
 */

export type Id = string;
export type Instante = number;

export type Severidad = 'info' | 'atencion' | 'critica';

export type RolUsuario = 'comandante' | 'control_era' | 'recursos' | 'sistema';

// ---------- Catálogo del Cuerpo (datos maestros, no cambian durante el incidente) ----------

export interface Compania {
  id: Id;
  numero: number;
  nombre: string;
  especialidad?: string;
}

/** Tipo de material mayor. Configurable por Cuerpo: no hay una nomenclatura nacional única. */
export interface TipoUnidad {
  codigo: string;
  nombre: string;
  descripcion?: string;
}

export interface Unidad {
  id: Id;
  /** Código visible en la escena, por ejemplo "B-3". */
  codigo: string;
  /** Código del TipoUnidad. */
  tipo: string;
  companiaId: Id;
  dotacionMaxima: number;
  capacidadAguaL?: number;
}

export interface Voluntario {
  id: Id;
  nombre: string;
  companiaId: Id;
  cargo?: string;
  certificaciones: string[];
}

/** Estados de un grifo: los mismos que guarda la base de datos. */
export type EstadoGrifo = 'operativo' | 'baja_presion' | 'sin_agua' | 'danado' | 'desconocido';

export interface Grifo {
  id: Id;
  /** Código visible en el mapa, por ejemplo "G-04". */
  codigo: string;
  ubicacion: Coordenadas;
  direccion: string;
  /** Último estado conocido antes del incidente. */
  estado: EstadoGrifo;
}

export interface Catalogo {
  cuerpo: string;
  companias: Compania[];
  tiposUnidad: TipoUnidad[];
  unidades: Unidad[];
  voluntarios: Voluntario[];
  grifos: Grifo[];
}

// ---------- Incidente ----------

export type FaseIncidente = 'activo' | 'controlado' | 'extinguido' | 'cerrado';

export interface Coordenadas {
  lat: number;
  lng: number;
}

export interface Incidente {
  id: Id;
  nombre: string;
  /** Clave del acto de servicio, por ejemplo "10-0-4". */
  clave: string;
  direccion: string;
  ubicacion?: Coordenadas;
  inicio: Instante;
  fase: FaseIncidente;
}

export interface Mando {
  voluntarioId: Id;
  desde: Instante;
  hasta?: Instante;
  motivo?: string;
}

export interface PeriodoOperacional {
  numero: number;
  inicio: Instante;
  fin: Instante;
  objetivos: string[];
}

export type ZonaSector = 'caliente' | 'tibia' | 'fria';

/** Polígono GeoJSON (longitud, latitud), el mismo formato que guarda PostGIS. */
export interface PoligonoGeoJSON {
  type: 'Polygon';
  coordinates: [number, number][][];
}

export interface Sector {
  id: Id;
  nombre: string;
  zona: ZonaSector;
  descripcion?: string;
  /** Área dibujada en el mapa táctico. */
  geometria?: PoligonoGeoJSON;
}

/**
 * Puntos que el CI marca en el mapa: las instalaciones del Sistema de Comando de Incidentes
 * (SCI) más los accesos y los peligros.
 */
export type TipoPunto =
  'puesto_comando' | 'area_espera' | 'acv' | 'base' | 'helipunto' | 'acceso' | 'peligro';

export interface PuntoMapa {
  id: Id;
  tipo: TipoPunto;
  ubicacion: Coordenadas;
  nota?: string;
}

// ---------- Recursos en la escena ----------

export type EstadoRecurso =
  'en_camino' | 'en_espera' | 'asignado' | 'en_descanso' | 'fuera_de_servicio' | 'retirado';

export interface CambioEstado {
  estado: EstadoRecurso;
  en: Instante;
}

export interface UnidadEnIncidente {
  unidadId: Id;
  estado: EstadoRecurso;
  llegada: Instante;
  sectorId?: Id;
  tarea?: string;
  /** Posición en el mapa táctico. */
  ubicacion?: Coordenadas;
  /** Grifo al que está conectada para abastecerse. */
  grifoId?: Id;
  historial: CambioEstado[];
}

/** Estado de un grifo informado durante el incidente. */
export interface ReporteGrifo {
  grifoId: Id;
  estado: EstadoGrifo;
  nota?: string;
  en: Instante;
}

export interface PersonalEnIncidente {
  voluntarioId: Id;
  unidadId?: Id;
  estado: EstadoRecurso;
  llegada: Instante;
  sectorId?: Id;
  /** Cilindros consumidos en todo el incidente. */
  cilindrosUsados: number;
  /** Cilindros consumidos desde el último descanso (rehabilitación). */
  cilindrosDesdeDescanso: number;
  minutosBajoERA: number;
  /** Momento desde el que se cuenta el tiempo continuo en escena (llegada o fin del último descanso). */
  inicioTramoContinuo: Instante;
  retiro?: Instante;
  historial: CambioEstado[];
}

// ---------- Control de ERA ----------

export interface Cilindro {
  nombre: string;
  /** Nombre breve para tarjetas y listas, como "Cilindro de 45 min". */
  corto?: string;
  presionNominalBar: number;
  /** Volumen de aire a presión atmosférica con el cilindro lleno (litros). */
  aireLibreL: number;
  /** Presión a la que se activa la alarma de reserva (bar). */
  reservaBar: number;
}

export interface LecturaPresion {
  en: Instante;
  presionBar: number;
}

export interface IngresoERA {
  id: Id;
  voluntarioId: Id;
  /** Identificador del binomio o equipo que ingresa junto. */
  equipo: string;
  sectorId: Id;
  tarea: string;
  cilindro: Cilindro;
  ingreso: LecturaPresion;
  reportes: LecturaPresion[];
  salida?: LecturaPresion;
  emergencia?: { en: Instante; descripcion: string; resueltaEn?: Instante };
}

// ---------- Factores que afectan la emergencia ----------

export type CategoriaFactor =
  | 'clima'
  | 'agua'
  | 'estructura'
  | 'materiales_peligrosos'
  | 'transito'
  | 'evacuacion'
  | 'dotacion'
  | 'material_mayor'
  | 'lesionado'
  | 'comunicaciones'
  | 'otro';

export type OrigenFactor = 'externo' | 'interno';

export interface Factor {
  id: Id;
  categoria: CategoriaFactor;
  origen: OrigenFactor;
  severidad: Severidad;
  descripcion: string;
  sectorId?: Id;
  /** Solo para factores de clima: de dónde viene el viento y su velocidad. */
  viento?: Viento;
  registrado: Instante;
  resuelto?: { en: Instante; nota?: string };
}

export interface Viento {
  /** Dirección desde la que sopla, en grados (0 = norte, 90 = este). */
  desdeGrados: number;
  kmh: number;
}
