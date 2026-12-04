/**
 * Claves de actos de servicio.
 * Fuente: "Metodología para la determinación del tipo de cuartel", Bomberos de Chile (2014),
 * Anexo N°1 "Nomenclatura para el Servicio". Algunos Cuerpos usan variantes locales:
 * este catálogo se puede extender sin tocar el resto del dominio.
 */

export interface ClaveServicio {
  clave: string;
  nombre: string;
}

export const CLAVES_SERVICIO: readonly ClaveServicio[] = [
  { clave: '10-0', nombre: 'Fuego en estructuras' },
  { clave: '10-0-1', nombre: 'Fuego en viviendas' },
  { clave: '10-0-2', nombre: 'Fuego en edificios en altura' },
  { clave: '10-0-3', nombre: 'Fuego en lugares de alta afluencia de público' },
  { clave: '10-0-4', nombre: 'Fuego en lugares con movilidad restringida' },
  { clave: '10-0-5', nombre: 'Fuego en industrias o recintos con alta carga combustible' },
  { clave: '10-1', nombre: 'Fuego en vehículos o medios de transporte' },
  { clave: '10-2', nombre: 'Fuego en áreas abiertas' },
  { clave: '10-3', nombre: 'Rescate de víctimas' },
  { clave: '10-4', nombre: 'Rescate de vehículos' },
  { clave: '10-5', nombre: 'Emergencia con materiales peligrosos' },
  { clave: '10-6', nombre: 'Accidente con gases combustibles' },
  { clave: '10-7', nombre: 'Emergencia con energía eléctrica' },
  { clave: '10-8', nombre: 'Otros servicios de emergencia o apoyo' },
  { clave: '10-9', nombre: 'Servicio de inspección y revisión' },
  { clave: '10-10', nombre: 'Rebrote de fuego o remoción de escombros' },
  { clave: '10-11', nombre: 'Apoyo a otros Cuerpos de Bomberos' },
];

export function nombreClave(clave: string): string {
  return CLAVES_SERVICIO.find((c) => c.clave === clave)?.nombre ?? 'Clave no catalogada';
}
