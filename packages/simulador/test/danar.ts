import type { Evento, EventoGuardado, TipoEvento } from '@sigci/core';

type Paso = string | number;

/** Todas las rutas dentro de los datos de un evento: cada campo, cada elemento y cada subcampo. */
function rutas(valor: unknown, base: Paso[] = []): Paso[][] {
  if (typeof valor !== 'object' || valor === null) return [];
  const pasos: Paso[] = Array.isArray(valor) ? valor.map((_, i) => i) : Object.keys(valor);
  return pasos.flatMap((p) => {
    const ruta = [...base, p];
    return [ruta, ...rutas((valor as Record<Paso, unknown>)[p], ruta)];
  });
}

const BORRAR = Symbol('borrar');
const REEMPLAZOS: [string, unknown][] = [
  ['sin el dato', BORRAR],
  ['nulo', null],
  ['texto vacío', ''],
  ['texto', 'x'],
  ['número', 7],
  ['número imposible', -9999],
  ['lista vacía', []],
  ['objeto vacío', {}],
];

/**
 * El mismo evento con cada uno de sus datos dañado de varias formas, uno a la vez. Algunas variantes
 * siguen siendo válidas (otro número, un texto cualquiera): también sirven para probar.
 */
export function danar(e: Evento): { caso: string; evento: EventoGuardado }[] {
  const variantes = REEMPLAZOS.filter(([, valor]) => valor !== BORRAR).map(([nombre, datos]) => ({
    caso: `datos: ${nombre}`,
    evento: { ...e, datos } as EventoGuardado,
  }));
  for (const ruta of rutas(e.datos)) {
    for (const [nombre, valor] of REEMPLAZOS) {
      const datos = JSON.parse(JSON.stringify(e.datos)) as Record<Paso, unknown>;
      let dueno = datos;
      for (const p of ruta.slice(0, -1)) dueno = dueno[p] as Record<Paso, unknown>;
      const ultimo = ruta.at(-1)!;
      if (valor !== BORRAR) dueno[ultimo] = valor;
      else if (Array.isArray(dueno)) dueno.splice(Number(ultimo), 1);
      else delete dueno[ultimo];
      variantes.push({ caso: `${ruta.join('.')}: ${nombre}`, evento: { ...e, datos } });
    }
  }
  return variantes;
}

/** De cada tipo, el evento de la demo con más datos: el que tiene más por dañar. */
export function ejemplos(eventos: readonly Evento[]): Map<TipoEvento, Evento> {
  const mejor = new Map<TipoEvento, Evento>();
  for (const e of eventos) {
    const previo = mejor.get(e.tipo);
    if (!previo || rutas(e.datos).length > rutas(previo.datos).length) mejor.set(e.tipo, e);
  }
  return mejor;
}
