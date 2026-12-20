import type { EstadoIncidente } from './estado';
import type { Coordenadas, EstadoGrifo, Grifo, Id, PoligonoGeoJSON, Viento } from './tipos';

/**
 * Geografía del mapa táctico. Las distancias son de gran círculo (haversine), suficientes a la
 * escala de una emergencia; la base de datos usa las mismas en `grifos_cercanos`.
 */

const RADIO_TIERRA_M = 6_371_008.8;
const rad = (g: number) => (g * Math.PI) / 180;

export function distanciaM(a: Coordenadas, b: Coordenadas): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * RADIO_TIERRA_M * Math.asin(Math.sqrt(h));
}

/** Polígono GeoJSON a partir de sus vértices; cierra el anillo repitiendo el primero. */
export function poligono(vertices: readonly Coordenadas[]): PoligonoGeoJSON {
  if (vertices.length < 3) throw new Error('Un área necesita al menos tres puntos.');
  const anillo = vertices.map((v): [number, number] => [v.lng, v.lat]);
  anillo.push([...anillo[0]!]);
  return { type: 'Polygon', coordinates: [anillo] };
}

/** Los vértices de un polígono, sin repetir el primero al final. */
export function vertices(p: PoligonoGeoJSON): Coordenadas[] {
  const anillo = p.coordinates[0] ?? [];
  return anillo.slice(0, -1).map(([lng, lat]) => ({ lat, lng }));
}

/** Centro aproximado de un área (promedio de sus vértices), para poner su nombre en el mapa. */
export function centro(p: PoligonoGeoJSON): Coordenadas {
  const v = vertices(p);
  return {
    lat: v.reduce((s, c) => s + c.lat, 0) / v.length,
    lng: v.reduce((s, c) => s + c.lng, 0) / v.length,
  };
}

/** Si un punto está dentro de un área (regla par-impar sobre el anillo exterior). */
export function dentroDe(punto: Coordenadas, p: PoligonoGeoJSON): boolean {
  const v = vertices(p);
  let dentro = false;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
    const a = v[i]!;
    const b = v[j]!;
    if (
      a.lat > punto.lat !== b.lat > punto.lat &&
      punto.lng < ((b.lng - a.lng) * (punto.lat - a.lat)) / (b.lat - a.lat) + a.lng
    ) {
      dentro = !dentro;
    }
  }
  return dentro;
}

const RUMBOS = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];

/** Rumbo en palabras para una dirección en grados: 225 → "suroeste". */
export const rumbo = (grados: number): string =>
  RUMBOS[Math.round((((grados % 360) + 360) % 360) / 45) % 8]!;

export const describirViento = (v: Viento): string =>
  `Viento del ${rumbo(v.desdeGrados)} a ${Math.round(v.kmh)} km/h`;

/** El viento del factor de clima activo más reciente que lo informe. */
export function vientoActual(estado: EstadoIncidente): Viento | undefined {
  for (let i = estado.factores.length - 1; i >= 0; i--) {
    const f = estado.factores[i]!;
    if (f.categoria === 'clima' && f.viento && !f.resuelto) return f.viento;
  }
  return undefined;
}

/** Estado de un grifo: el último informado en el incidente o, si no hay, el conocido antes. */
export function estadoDeGrifo(estado: EstadoIncidente, grifoId: Id): EstadoGrifo {
  const reporte = estado.grifos.find((g) => g.grifoId === grifoId);
  if (reporte) return reporte.estado;
  return estado.catalogo.grifos.find((g) => g.id === grifoId)?.estado ?? 'desconocido';
}

/** Un grifo puede abastecer si está operativo; si su estado se desconoce, hay que verificarlo. */
export const grifoConProblemas = (e: EstadoGrifo): boolean =>
  e === 'baja_presion' || e === 'sin_agua' || e === 'danado';

export interface GrifoCercano {
  grifo: Grifo;
  estado: EstadoGrifo;
  distanciaM: number;
  /** Unidades en escena conectadas a este grifo. */
  unidades: Id[];
}

/** Grifos a menos de `radioM` metros de un punto, del más cercano al más lejano. */
export function grifosCercanos(
  estado: EstadoIncidente,
  desde: Coordenadas,
  radioM = 300,
): GrifoCercano[] {
  return estado.catalogo.grifos
    .map((grifo) => ({
      grifo,
      estado: estadoDeGrifo(estado, grifo.id),
      distanciaM: distanciaM(desde, grifo.ubicacion),
      unidades: estado.unidades
        .filter((u) => u.estado !== 'retirado' && u.grifoId === grifo.id)
        .map((u) => u.unidadId),
    }))
    .filter((g) => g.distanciaM <= radioM)
    .sort((a, b) => a.distanciaM - b.distanciaM);
}
