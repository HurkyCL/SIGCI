import type { CategoriaFactor, Cilindro, EstadoRecurso, TipoUnidad, ZonaSector } from './tipos';

export const PSI_POR_BAR = 14.5038;
export const LITROS_POR_PIE3 = 28.3168;

export const psiABar = (psi: number): number => psi / PSI_POR_BAR;
export const barAPsi = (bar: number): number => bar * PSI_POR_BAR;

/**
 * Cilindros de referencia. La reserva EN 137 corresponde a la alarma acústica (~55 bar);
 * en los cilindros NFPA se usa el 33 % de la presión nominal.
 * Validar con la ficha técnica del equipo que use cada Cuerpo.
 */
export const CILINDROS: readonly Cilindro[] = [
  {
    nombre: 'EN 6,8 L, 300 bar',
    presionNominalBar: 300,
    aireLibreL: 2040,
    reservaBar: 55,
  },
  {
    nombre: 'NFPA 4500 psi, 30 min (45 pie³)',
    presionNominalBar: psiABar(4500),
    aireLibreL: 45 * LITROS_POR_PIE3,
    reservaBar: psiABar(4500) * 0.33,
  },
  {
    nombre: 'NFPA 4500 psi, 45 min (66 pie³)',
    presionNominalBar: psiABar(4500),
    aireLibreL: 66 * LITROS_POR_PIE3,
    reservaBar: psiABar(4500) * 0.33,
  },
  {
    nombre: 'NFPA 2216 psi, 30 min (45 pie³)',
    presionNominalBar: psiABar(2216),
    aireLibreL: 45 * LITROS_POR_PIE3,
    reservaBar: psiABar(2216) * 0.33,
  },
];

/**
 * Tipos de material mayor de EJEMPLO. Cada Cuerpo usa su propia nomenclatura:
 * reemplazar por la oficial del Cuerpo que use el sistema.
 */
export const TIPOS_UNIDAD_EJEMPLO: readonly TipoUnidad[] = [
  { codigo: 'B', nombre: 'Bomba', descripcion: 'Ataque con agua y espuma' },
  { codigo: 'M', nombre: 'Escala mecánica', descripcion: 'Trabajo en altura y ventilación' },
  { codigo: 'R', nombre: 'Rescate', descripcion: 'Rescate y herramientas hidráulicas' },
  { codigo: 'H', nombre: 'Materiales peligrosos', descripcion: 'Respuesta HAZMAT' },
  { codigo: 'F', nombre: 'Forestal', descripcion: 'Combate en interfaz y áreas abiertas' },
  { codigo: 'A', nombre: 'Aljibe', descripcion: 'Abastecimiento de agua' },
  {
    codigo: 'J',
    nombre: 'Unidad de mando',
    descripcion: 'Traslado de oficiales y puesto de comando',
  },
];

export const ETIQUETA_ESTADO_RECURSO: Record<EstadoRecurso, string> = {
  en_camino: 'En camino',
  en_concentracion: 'En concentración',
  asignado: 'Asignado',
  en_descanso: 'En descanso',
  fuera_de_servicio: 'Fuera de servicio',
  retirado: 'Retirado',
};

export const ESTADOS_RECURSO: readonly EstadoRecurso[] = [
  'en_camino',
  'en_concentracion',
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

export const ETIQUETA_ZONA: Record<ZonaSector, string> = {
  caliente: 'Zona caliente',
  tibia: 'Zona tibia',
  fria: 'Zona fría',
};
