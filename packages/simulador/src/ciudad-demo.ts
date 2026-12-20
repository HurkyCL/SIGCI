import type { Coordenadas, Grifo, PoligonoGeoJSON } from '@sigci/core';
import { poligono } from '@sigci/core';

/**
 * Geografía de la Ciudad Demo: calles, construcciones y grifos alrededor de la bodega del
 * incidente. Es ficticia y no se dibuja sobre un mapa real: las coordenadas existen para que las
 * distancias, las áreas y la base de datos (PostGIS) funcionen igual que en un incidente real.
 *
 * Todo se define en metros desde el centro de la bodega (x hacia el este, y hacia el norte).
 */

/** Centro de la bodega de neumáticos. */
export const CENTRO_DEMO: Coordenadas = { lat: -36.82, lng: -73.044 };

const METROS_POR_GRADO_LAT = 111_320;

/** El punto que queda `este` metros al este y `norte` metros al norte del centro de la bodega. */
export function enMetros(este: number, norte: number): Coordenadas {
  const metrosPorGradoLng = METROS_POR_GRADO_LAT * Math.cos((CENTRO_DEMO.lat * Math.PI) / 180);
  const redondear = (n: number) => Math.round(n * 1e7) / 1e7;
  return {
    lat: redondear(CENTRO_DEMO.lat + norte / METROS_POR_GRADO_LAT),
    lng: redondear(CENTRO_DEMO.lng + este / metrosPorGradoLng),
  };
}

/** Un rectángulo en metros: esquina suroeste y esquina noreste. */
const rectangulo = (oeste: number, sur: number, este: number, norte: number): Coordenadas[] => [
  enMetros(oeste, sur),
  enMetros(este, sur),
  enMetros(este, norte),
  enMetros(oeste, norte),
];

export const areaRectangular = (
  oeste: number,
  sur: number,
  este: number,
  norte: number,
): PoligonoGeoJSON => poligono(rectangulo(oeste, sur, este, norte));

// ---------- Mapa base ----------

export interface CalleMapa {
  nombre: string;
  /** Eje de la calzada, de un extremo al otro. */
  eje: Coordenadas[];
  anchoM: number;
  /** Dónde se escribe el nombre, en un tramo libre de la calle. */
  etiqueta: Coordenadas;
}

export type TipoConstruccion = 'incidente' | 'expuesta' | 'construccion' | 'patio' | 'area_verde';

export interface ConstruccionMapa {
  tipo: TipoConstruccion;
  nombre?: string;
  area: Coordenadas[];
}

export interface MapaBase {
  nombre: string;
  /** Rectángulo que el mapa muestra al abrirse: esquina suroeste y noreste. */
  encuadre: [Coordenadas, Coordenadas];
  calles: CalleMapa[];
  construcciones: ConstruccionMapa[];
}

const linea = (...puntos: [number, number][]) => puntos.map(([x, y]) => enMetros(x, y));

export const MAPA_BASE_DEMO: MapaBase = {
  nombre: 'Ciudad Demo (ficticia)',
  encuadre: [enMetros(-215, -140), enMetros(190, 100)],
  calles: [
    {
      nombre: 'Camino Los Aromos',
      eje: linea([-320, 62], [320, 62]),
      anchoM: 14,
      etiqueta: enMetros(92, 62),
    },
    {
      nombre: 'Pasaje 2',
      eje: linea([-112, 62], [-112, -200]),
      anchoM: 9,
      etiqueta: enMetros(-112, -96),
    },
    {
      nombre: 'Calle Las Encinas',
      eje: linea([152, 200], [152, -200]),
      anchoM: 11,
      etiqueta: enMetros(152, -72),
    },
    {
      nombre: 'Calle Los Cedros',
      eje: linea([-320, -122], [320, -122]),
      anchoM: 11,
      etiqueta: enMetros(40, -122),
    },
    {
      nombre: 'Calle El Roble',
      eje: linea([-250, 200], [-250, -200]),
      anchoM: 9,
      etiqueta: enMetros(-250, -60),
    },
  ],
  construcciones: [
    { tipo: 'incidente', nombre: 'Bodega de neumáticos', area: rectangulo(-50, -35, 50, 35) },
    { tipo: 'expuesta', nombre: 'Bodega vecina', area: rectangulo(60, -28, 112, 28) },
    { tipo: 'patio', nombre: 'Patio de maniobras', area: rectangulo(-50, -100, 50, -45) },
    { tipo: 'construccion', area: rectangulo(-100, -100, -70, 40) },
    { tipo: 'construccion', area: rectangulo(60, -100, 135, -40) },
    { tipo: 'construccion', area: rectangulo(122, -28, 138, 28) },
    { tipo: 'construccion', area: rectangulo(-230, 80, -130, 130) },
    { tipo: 'construccion', area: rectangulo(-95, 80, 20, 125) },
    { tipo: 'construccion', area: rectangulo(40, 80, 135, 125) },
    { tipo: 'construccion', area: rectangulo(170, 80, 240, 130) },
    { tipo: 'construccion', area: rectangulo(170, -100, 240, 40) },
    { tipo: 'construccion', area: rectangulo(-230, -100, -130, -10) },
    { tipo: 'area_verde', nombre: 'Plaza Los Aromos', area: rectangulo(-230, 5, -130, 45) },
    { tipo: 'construccion', area: rectangulo(-95, -180, 135, -140) },
  ],
};

// ---------- Grifos ----------

export const GRIFOS_DEMO: Grifo[] = [
  {
    id: 'g-01',
    codigo: 'G-01',
    ubicacion: enMetros(-120, 70),
    direccion: 'Camino Los Aromos con Pasaje 2',
    estado: 'operativo',
  },
  {
    id: 'g-02',
    codigo: 'G-02',
    ubicacion: enMetros(2, 75),
    direccion: 'Camino Los Aromos 4500',
    estado: 'operativo',
  },
  {
    id: 'g-03',
    codigo: 'G-03',
    ubicacion: enMetros(162, 70),
    direccion: 'Camino Los Aromos con Las Encinas',
    estado: 'operativo',
  },
  {
    id: 'g-04',
    codigo: 'G-04',
    ubicacion: enMetros(-120, -60),
    direccion: 'Pasaje 2, frente al número 140',
    estado: 'operativo',
  },
  {
    id: 'g-05',
    codigo: 'G-05',
    ubicacion: enMetros(162, -20),
    direccion: 'Calle Las Encinas 300',
    estado: 'desconocido',
  },
  {
    id: 'g-06',
    codigo: 'G-06',
    ubicacion: enMetros(-120, -130),
    direccion: 'Calle Los Cedros con Pasaje 2',
    estado: 'operativo',
  },
  {
    id: 'g-07',
    codigo: 'G-07',
    ubicacion: enMetros(162, -130),
    direccion: 'Calle Los Cedros con Las Encinas',
    estado: 'danado',
  },
  {
    id: 'g-08',
    codigo: 'G-08',
    ubicacion: enMetros(-258, 70),
    direccion: 'Camino Los Aromos con El Roble',
    estado: 'operativo',
  },
];
