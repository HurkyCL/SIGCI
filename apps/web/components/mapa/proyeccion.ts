import type { Coordenadas } from '@sigci/core';

/**
 * Proyección local del mapa táctico: metros al este y al sur de un origen. A la escala de una
 * emergencia (unos cientos de metros) el error frente a Web Mercator es despreciable, y el
 * dibujo queda en metros, que es como se piensa la escena.
 */
export interface Proyeccion {
  origen: Coordenadas;
  aPlano: (c: Coordenadas) => { x: number; y: number };
  aCoordenadas: (p: { x: number; y: number }) => Coordenadas;
}

const METROS_POR_GRADO_LAT = 111_320;

export function crearProyeccion(origen: Coordenadas): Proyeccion {
  const metrosPorGradoLng = METROS_POR_GRADO_LAT * Math.cos((origen.lat * Math.PI) / 180);
  return {
    origen,
    // En SVG la y crece hacia abajo: el norte queda arriba.
    aPlano: (c) => ({
      x: (c.lng - origen.lng) * metrosPorGradoLng,
      y: -(c.lat - origen.lat) * METROS_POR_GRADO_LAT,
    }),
    aCoordenadas: (p) => ({
      lat: Math.round((origen.lat - p.y / METROS_POR_GRADO_LAT) * 1e7) / 1e7,
      lng: Math.round((origen.lng + p.x / metrosPorGradoLng) * 1e7) / 1e7,
    }),
  };
}

export interface Caja {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/** La caja que contiene todos los puntos, con un margen en metros. */
export function cajaDe(puntos: { x: number; y: number }[], margen = 40): Caja | undefined {
  if (puntos.length === 0) return undefined;
  const xs = puntos.map((p) => p.x);
  const ys = puntos.map((p) => p.y);
  const x = Math.min(...xs) - margen;
  const y = Math.min(...ys) - margen;
  return { x, y, ancho: Math.max(...xs) + margen - x, alto: Math.max(...ys) + margen - y };
}

/** Un largo "redondo" para la barra de escala: 10, 20, 50, 100, 200… metros. */
export function largoDeEscala(metrosDisponibles: number): number {
  const base = 10 ** Math.floor(Math.log10(metrosDisponibles));
  for (const f of [5, 2, 1]) if (base * f <= metrosDisponibles) return base * f;
  return base;
}
