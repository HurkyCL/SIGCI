import type { TipoEvento } from './eventos';
import type {
  CategoriaFactor,
  Cilindro,
  EstadoGrifo,
  EstadoRecurso,
  PuntoMapa,
  TipoPunto,
  TipoUnidad,
  ZonaSector,
} from './tipos';

export const PSI_POR_BAR = 14.5038;
export const LITROS_POR_PIE3 = 28.3168;

export const psiABar = (psi: number): number => psi / PSI_POR_BAR;
export const barAPsi = (bar: number): number => bar * PSI_POR_BAR;

/**
 * Cilindros de referencia. Volúmenes de aire según las fichas de los fabricantes (3M Scott y MSA):
 * los cilindros de 4500 psi de 30, 45 y 60 minutos guardan 45, 65 y 87 pie³ (1274, 1841 y 2464 L).
 * Los "minutos" del nombre son nominales: se calculan con 40 L/min (norma NIOSH), y en un
 * incendio el consumo real suele ser bastante mayor.
 *
 * La reserva NFPA es la alarma de fin de servicio (33 % de la presión del cilindro lleno desde
 * NFPA 1981, edición 2013). La reserva EN 137 es la alarma acústica (~55 bar).
 * Validar con la ficha técnica del equipo que use cada Cuerpo.
 */
const PSI_4500_BAR = psiABar(4500);

const reservaNFPA = (presionBar: number) => presionBar * 0.33;

export const CILINDRO_4500_45: Cilindro = {
  nombre: 'NFPA 4500 psi, 45 min (65 pie³, 1841 L)',
  corto: 'Cilindro de 45 min',
  presionNominalBar: PSI_4500_BAR,
  aireLibreL: 1841,
  reservaBar: reservaNFPA(PSI_4500_BAR),
};

export const CILINDRO_4500_60: Cilindro = {
  nombre: 'NFPA 4500 psi, 60 min (87 pie³, 2464 L)',
  corto: 'Cilindro de 60 min',
  presionNominalBar: PSI_4500_BAR,
  aireLibreL: 2464,
  reservaBar: reservaNFPA(PSI_4500_BAR),
};

export const CILINDRO_4500_30: Cilindro = {
  nombre: 'NFPA 4500 psi, 30 min (45 pie³, 1274 L)',
  corto: 'Cilindro de 30 min',
  presionNominalBar: PSI_4500_BAR,
  aireLibreL: 1274,
  reservaBar: reservaNFPA(PSI_4500_BAR),
};

export const CILINDRO_2216_30: Cilindro = {
  nombre: 'NFPA 2216 psi, 30 min (45 pie³, 1274 L)',
  corto: 'Cilindro de 2216 psi',
  presionNominalBar: psiABar(2216),
  aireLibreL: 1274,
  reservaBar: reservaNFPA(psiABar(2216)),
};

export const CILINDRO_EN_300: Cilindro = {
  nombre: 'EN 6,8 L, 300 bar',
  corto: 'Cilindro EN de 300 bar',
  presionNominalBar: 300,
  aireLibreL: 2040,
  reservaBar: 55,
};

/** En el orden en que se ofrecen al registrar un ingreso: primero los de 45 y 60 minutos, los de uso habitual. */
export const CILINDROS: readonly Cilindro[] = [
  CILINDRO_4500_45,
  CILINDRO_4500_60,
  CILINDRO_4500_30,
  CILINDRO_2216_30,
  CILINDRO_EN_300,
];

/**
 * Nomenclatura de material mayor de referencia: la letra indica el tipo de carro y el número, la
 * compañía (B-1 es el carro bomba de la 1ª). Son las letras que usa el Cuerpo de Bomberos de
 * Concepción. Ajustarlas con el Cuerpo que use el sistema.
 */
export const TIPOS_UNIDAD_REFERENCIA: readonly TipoUnidad[] = [
  { codigo: 'B', nombre: 'Carro bomba', descripcion: 'Ataque con agua y espuma' },
  { codigo: 'BX', nombre: 'Carro bomba de apoyo', descripcion: 'Segundo socorro' },
  { codigo: 'Q', nombre: 'Carro portaescalas', descripcion: 'Escalas y salvamento' },
  {
    codigo: 'M',
    nombre: 'Mecánica telescópica',
    descripcion: 'Escala telescópica para trabajo en altura',
  },
  { codigo: 'R', nombre: 'Carro de rescate', descripcion: 'Rescate vehicular' },
  {
    codigo: 'RX',
    nombre: 'Carro de rescate de apoyo',
    descripcion: 'Segundo socorro, rescate pesado',
  },
  { codigo: 'RH', nombre: 'Carro de rescate especializado', descripcion: 'Rescate técnico' },
  { codigo: 'H', nombre: 'Carro de materiales peligrosos', descripcion: 'Respuesta HAZMAT' },
  { codigo: 'Z', nombre: 'Carro cisterna', descripcion: 'Abastecimiento de agua' },
  { codigo: 'F', nombre: 'Vehículo forestal', descripcion: 'Combate en áreas abiertas, 4x4' },
  { codigo: 'K', nombre: 'Camioneta de comandancia', descripcion: 'Unidad de comandancia' },
  {
    codigo: 'X',
    nombre: 'Carro de comando y comunicaciones',
    descripcion: 'Puesto de comando móvil',
  },
  {
    codigo: 'UT',
    nombre: 'Unidad utilitaria',
    descripcion: 'Cerros y zonas de difícil acceso para un carro',
  },
];

export const ETIQUETA_ESTADO_RECURSO: Record<EstadoRecurso, string> = {
  en_camino: 'En camino',
  en_espera: 'En espera',
  asignado: 'Asignado',
  en_descanso: 'En descanso',
  fuera_de_servicio: 'Fuera de servicio',
  retirado: 'Retirado',
};

export const ETIQUETA_ESTADO_GRIFO: Record<EstadoGrifo, string> = {
  operativo: 'Operativo',
  baja_presion: 'Baja presión',
  sin_agua: 'Sin agua',
  danado: 'Dañado',
  desconocido: 'Sin verificar',
};

export const ESTADOS_GRIFO: readonly EstadoGrifo[] = [
  'operativo',
  'baja_presion',
  'sin_agua',
  'danado',
  'desconocido',
];

/** Nombres de las instalaciones como los enseña el curso SCI de Bomberos de Chile. */
export const ETIQUETA_TIPO_PUNTO: Record<TipoPunto, string> = {
  puesto_comando: 'Puesto de Comando',
  area_espera: 'Área de Espera',
  acv: 'Área de Concentración de Víctimas',
  base: 'Base',
  helipunto: 'Helipunto',
  acceso: 'Acceso',
  peligro: 'Peligro',
};

/** Sigla SCI de cada instalación. Los helipuntos se numeran: H1, H2… */
export const SIGLA_TIPO_PUNTO: Partial<Record<TipoPunto, string>> = {
  puesto_comando: 'PC',
  area_espera: 'E',
  acv: 'ACV',
  base: 'B',
  helipunto: 'H',
};

/** Instalaciones que hay una sola vez por incidente: marcarlas de nuevo las mueve. */
export const PUNTOS_UNICOS: readonly TipoPunto[] = ['puesto_comando', 'area_espera', 'acv', 'base'];

/** Tipo de punto con su sigla, para listas de opciones: «Área de Espera (E)». */
export function etiquetaConSigla(tipo: TipoPunto): string {
  const sigla = SIGLA_TIPO_PUNTO[tipo];
  return sigla ? `${ETIQUETA_TIPO_PUNTO[tipo]} (${sigla})` : ETIQUETA_TIPO_PUNTO[tipo];
}

/** Sigla con la que se dibuja un punto en el mapa. Los helipuntos llevan su número. */
export function siglaPunto(puntos: readonly PuntoMapa[], punto: PuntoMapa): string | undefined {
  if (punto.tipo !== 'helipunto') return SIGLA_TIPO_PUNTO[punto.tipo];
  const helipuntos = puntos.filter((p) => p.tipo === 'helipunto');
  const n = helipuntos.findIndex((p) => p.id === punto.id);
  return `H${n === -1 ? helipuntos.length + 1 : n + 1}`;
}

/** Nombre de un punto concreto: «Puesto de Comando (PC)», «Helipunto H2», «Peligro». */
export function nombrePunto(puntos: readonly PuntoMapa[], punto: PuntoMapa): string {
  if (punto.tipo === 'helipunto') return `Helipunto ${siglaPunto(puntos, punto)}`;
  return etiquetaConSigla(punto.tipo);
}

export const ESTADOS_RECURSO: readonly EstadoRecurso[] = [
  'en_camino',
  'en_espera',
  'asignado',
  'en_descanso',
  'fuera_de_servicio',
  'retirado',
];

export const ETIQUETA_CATEGORIA_FACTOR: Record<CategoriaFactor, string> = {
  clima: 'Clima',
  agua: 'Agua',
  estructura: 'Estructura',
  materiales_peligrosos: 'Materiales peligrosos',
  transito: 'Tránsito y accesos',
  evacuacion: 'Evacuación',
  dotacion: 'Dotación',
  material_mayor: 'Material mayor',
  lesionado: 'Lesionado',
  comunicaciones: 'Comunicaciones',
  otro: 'Otro',
};

/** Cómo se llama cada tipo de registro cuando hay que nombrarlo, por ejemplo en un aviso. */
export const ETIQUETA_EVENTO: Record<TipoEvento, string> = {
  INCIDENTE_CREADO: 'Inicio del incidente',
  FASE_CAMBIADA: 'Cambio de fase',
  MANDO_ASUMIDO: 'Cambio de mando',
  PERIODO_INICIADO: 'Periodo operacional',
  SECTOR_DEFINIDO: 'Sector',
  UNIDAD_LLEGO: 'Llegada de un carro',
  UNIDAD_ESTADO: 'Estado de un carro',
  PERSONAL_LLEGO: 'Llegada de personal',
  PERSONAL_ESTADO: 'Estado del personal',
  ERA_INGRESO: 'Ingreso con ERA',
  ERA_REPORTE: 'Reporte de presión',
  ERA_SALIDA: 'Salida con ERA',
  ERA_EMERGENCIA: 'Emergencia de un bombero',
  ERA_EMERGENCIA_RESUELTA: 'Fin de una emergencia',
  FACTOR_REGISTRADO: 'Factor',
  FACTOR_RESUELTO: 'Factor resuelto',
  UNIDAD_UBICADA: 'Ubicación de un carro',
  GRIFO_ESTADO: 'Estado de un grifo',
  PUNTO_MARCADO: 'Punto en el mapa',
  NOTA: 'Nota',
};

export const ETIQUETA_ZONA: Record<ZonaSector, string> = {
  caliente: 'Zona caliente',
  tibia: 'Zona tibia',
  fria: 'Zona fría',
};
