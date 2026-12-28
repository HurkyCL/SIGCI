import type { PGlite, Transaction } from '@electric-sql/pglite';
import {
  VERSION_FORMATO,
  estadoDeGrifo,
  evento,
  proyectar,
  type EstadoIncidente,
  type Evento,
  type EventoGuardado,
  type Sector,
} from '@sigci/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Aleatorio, generarIncidenteDemo } from '../src';
import { crearBase, insertarEventos } from './base-de-datos';
import { danar } from './danar';

/**
 * Contrato entre las dos formas de calcular el estado (ADR 0005): el núcleo en TypeScript, que es la
 * fuente de las reglas, y las tablas que la base mantiene con el trigger `proyectar_evento()`.
 * Para una misma bitácora, ambas deben decir lo mismo.
 */

const demo = generarIncidenteDemo();
const INCIDENTE = 'inc-demo';
const min = (m: number) => demo.inicio + m * 60_000;

const porId = <T extends { id: string }>(lista: T[]): T[] =>
  [...lista].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** Lo que la base también calcula, según el núcleo. */
function segunNucleo(estado: EstadoIncidente) {
  // Si un carro se fue y volvió, cuenta su última estadía.
  const ultima = new Map(estado.unidades.map((u) => [u.unidadId, u]));
  return {
    fase: estado.incidente?.fase,
    sectores: porId(
      estado.sectores.map((s) => ({
        id: s.id,
        nombre: s.nombre,
        zona: s.zona as string,
        descripcion: s.descripcion ?? null,
        area: s.geometria?.coordinates ?? null,
      })),
    ),
    puntos: porId(
      estado.puntos.map((p) => ({
        id: p.id,
        tipo: p.tipo as string,
        ...p.ubicacion,
        nota: p.nota ?? null,
      })),
    ),
    unidades: porId(
      [...ultima.values()].flatMap((u) =>
        u.ubicacion ? [{ id: u.unidadId, ...u.ubicacion, grifo: u.grifoId ?? null }] : [],
      ),
    ),
    grifos: porId(
      estado.catalogo.grifos.map((g) => ({
        id: g.id,
        estado: estadoDeGrifo(estado, g.id) as string,
      })),
    ),
  };
}

type Foto = ReturnType<typeof segunNucleo>;

/** Lo mismo, leído de las tablas de la base. */
async function segunBase(db: PGlite | Transaction): Promise<Foto> {
  const filas = async <T>(sql: string) => (await db.query<T>(sql, [INCIDENTE])).rows;
  const [incidente] = await filas<{ fase: Foto['fase'] }>(
    'select fase from incidentes where id = $1',
  );
  return {
    fase: incidente?.fase,
    sectores: porId(
      await filas<Foto['sectores'][number]>(
        `select id, nombre, zona, descripcion,
                st_asgeojson(geometria, 15)::jsonb -> 'coordinates' as area
           from sectores where incidente_id = $1`,
      ),
    ),
    puntos: porId(
      await filas<Foto['puntos'][number]>(
        `select id, tipo, st_y(ubicacion::geometry) as lat, st_x(ubicacion::geometry) as lng, nota
           from puntos_mapa where incidente_id = $1`,
      ),
    ),
    unidades: porId(
      await filas<Foto['unidades'][number]>(
        `select unidad_id as id, st_y(ubicacion::geometry) as lat, st_x(ubicacion::geometry) as lng,
                grifo_id as grifo
           from unidades_en_mapa where incidente_id = $1`,
      ),
    ),
    grifos: porId(
      await filas<Foto['grifos'][number]>(
        `select g.id, g.estado from grifos g join incidentes i on i.cuerpo_id = g.cuerpo_id
          where i.id = $1`,
      ),
    ),
  };
}

let db: PGlite;
beforeAll(async () => {
  db = await crearBase('sin-bitacora');
}, 60_000);
afterAll(() => db?.close());

/** Envía las tandas a la base, en ese orden de llegada, y compara. Al final deshace todo. */
async function comparar(
  tandas: readonly (readonly EventoGuardado[])[],
  caso?: string,
): Promise<void> {
  const nucleo = segunNucleo(proyectar(tandas.flat(), demo.catalogo));
  let base: Foto | undefined;
  await db.transaction(async (tx) => {
    for (const tanda of tandas) await insertarEventos(tx, INCIDENTE, tanda);
    base = await segunBase(tx);
    await tx.rollback();
  });
  expect(base, caso).toEqual(nucleo);
}

/** Cada evento llega por separado. */
const deAUno = (eventos: readonly EventoGuardado[]) => eventos.map((e) => [e]);

describe('contrato: la base calcula lo mismo que el núcleo', () => {
  it.each([10, 23, 58.5, 71, 125, 241, 360])('con la demo hasta el minuto %s', async (minuto) => {
    await comparar([demo.eventos.filter((e) => e.en <= min(minuto))]);
  });

  it.each([1, 2, 3])(
    'con la demo recibida en desorden, como la enviarían tablets sin señal (semilla %s)',
    async (semilla) => {
      // Los eventos de un mismo instante conservan su orden: entre ellos decide el de llegada.
      const azar = new Aleatorio(semilla);
      const turno = new Map<number, number>();
      for (const e of demo.eventos) if (!turno.has(e.en)) turno.set(e.en, azar.entre(0, 1));
      const llegada = demo.eventos
        .map((e, i) => ({ e, i, turno: turno.get(e.en)! }))
        .sort((a, b) => a.turno - b.turno || a.i - b.i)
        .map(({ e }) => e);
      const tandas: Evento[][] = [];
      for (let i = 0; i < llegada.length; i += 20) tandas.push(llegada.slice(i, i + 20));
      await comparar(tandas);
    },
    20_000,
  );

  it('con la demo escrita en el formato de la v0.1, anterior a los nombres del SCI', async () => {
    const antes: Record<string, string> = {
      '"estado":"en_espera"': '"estado":"en_concentracion"',
      '"tipo":"puesto_comando"': '"tipo":"puesto_mando"',
      '"tipo":"area_espera"': '"tipo":"concentracion"',
    };
    let cambiados = 0;
    const antiguos = demo.eventos.map(({ version: _version, ...e }): EventoGuardado => {
      let datos = JSON.stringify(e.datos);
      for (const [nuevo, viejo] of Object.entries(antes)) datos = datos.replace(nuevo, viejo);
      if (datos !== JSON.stringify(e.datos)) cambiados += 1;
      return { ...e, datos: JSON.parse(datos) as unknown };
    });
    expect(cambiados).toBeGreaterThan(50);
    expect(segunNucleo(proyectar(antiguos, demo.catalogo))).toEqual(
      segunNucleo(proyectar(demo.eventos, demo.catalogo)),
    );
    await comparar([antiguos]);
  });

  it('la versión vigente de cada tipo es la misma en la base', async () => {
    const { rows } = await db.query<{ tipo: string; version: number }>(
      'select tipo, version_formato(tipo) as version from unnest($1::text[]) as tipo',
      [Object.keys(VERSION_FORMATO)],
    );
    expect(Object.fromEntries(rows.map((r) => [r.tipo, r.version]))).toEqual(VERSION_FORMATO);
  });

  const inicio = demo.eventos[0]!;
  const llega = (m: number) =>
    evento('UNIDAD_LLEGO', min(m), 'recursos', { unidadId: 'u-b1', dotacion: [] });
  const ubica = (m: number, lat: number, grifoId?: string) =>
    evento('UNIDAD_UBICADA', min(m), 'recursos', {
      unidadId: 'u-b1',
      ubicacion: { lat, lng: -73.04 },
      ...(grifoId ? { grifoId } : {}),
    });
  const pasaA = (m: number, estado: 'retirado' | 'fuera_de_servicio' | 'asignado') =>
    evento('UNIDAD_ESTADO', min(m), 'recursos', { unidadId: 'u-b1', estado });
  const sector: Sector = {
    id: 's-x',
    nombre: 'Patio',
    zona: 'tibia',
    geometria: {
      type: 'Polygon',
      coordinates: [
        [
          [-73.041, -36.821],
          [-73.04, -36.821],
          [-73.04, -36.82],
          [-73.041, -36.821],
        ],
      ],
    },
  };
  const { geometria: _area, ...sinArea } = sector;

  const conArea = evento('SECTOR_DEFINIDO', min(8), 'comandante', {
    sector: { ...sector, descripcion: 'Entrada de camiones' },
  });
  it.each<[string, Evento]>([
    ['FASE_CAMBIADA', evento('FASE_CAMBIADA', min(8), 'comandante', { fase: 'controlado' })],
    ['SECTOR_DEFINIDO', conArea],
    [
      'UNIDAD_LLEGO',
      evento('UNIDAD_LLEGO', min(5), 'recursos', { unidadId: 'u-b1', dotacion: ['v-001'] }),
    ],
    [
      'UNIDAD_ESTADO',
      evento('UNIDAD_ESTADO', min(8), 'recursos', {
        unidadId: 'u-b1',
        estado: 'fuera_de_servicio',
        sectorId: 's-x',
        tarea: 'Falla de la bomba',
      }),
    ],
    ['UNIDAD_UBICADA', ubica(8, -36.83, 'g-02')],
    [
      'GRIFO_ESTADO',
      evento('GRIFO_ESTADO', min(8), 'recursos', {
        grifoId: 'g-01',
        estado: 'sin_agua',
        nota: 'Seco',
      }),
    ],
    [
      'PUNTO_MARCADO',
      evento('PUNTO_MARCADO', min(8), 'comandante', {
        punto: {
          id: 'p-x',
          tipo: 'peligro',
          ubicacion: { lat: -36.82, lng: -73.04 },
          nota: 'Muro inestable',
        },
      }),
    ],
  ])(
    'un evento %s dañado se guarda, y ambos lo ignoran o lo aplican igual',
    async (tipo, original) => {
      const antes = tipo === 'UNIDAD_LLEGO' ? [inicio] : [inicio, llega(5)];
      for (const { caso, evento: danado } of danar(original)) {
        await comparar(deAUno([...antes, danado, ubica(7, -36.82, 'g-01')]), caso);
      }
    },
    30_000,
  );

  it.each<[string, EventoGuardado[]]>([
    [
      'un cambio de fase que llega atrasado no pisa al más nuevo',
      [
        evento('FASE_CAMBIADA', min(90), 'comandante', { fase: 'extinguido' }),
        evento('FASE_CAMBIADA', min(60), 'comandante', { fase: 'controlado' }),
      ],
    ],
    [
      'cada definición de un sector reemplaza a la anterior completa',
      [
        evento('SECTOR_DEFINIDO', min(5), 'comandante', { sector }),
        evento('SECTOR_DEFINIDO', min(6), 'comandante', {
          sector: { ...sinArea, nombre: 'Patio sur' },
        }),
      ],
    ],
    [
      'un carro que se retira deja su grifo',
      [llega(5), ubica(6, -36.82, 'g-01'), pasaA(9, 'retirado')],
    ],
    [
      'un carro que vuelve a la escena espera una nueva ubicación',
      [llega(5), ubica(6, -36.82, 'g-01'), pasaA(9, 'retirado'), llega(20)],
    ],
    [
      'la salida de servicio que llega antes que la ubicación también suelta el grifo',
      [llega(5), pasaA(9, 'fuera_de_servicio'), ubica(6, -36.82, 'g-01')],
    ],
    [
      'una ubicación atrasada, anterior a la salida de servicio, mueve el carro',
      [llega(5), ubica(6, -36.82, 'g-01'), pasaA(9, 'fuera_de_servicio'), ubica(8, -36.83, 'g-02')],
    ],
    ['un carro que no está en la escena no aparece en el mapa', [ubica(6, -36.82, 'g-01')]],
    [
      'una segunda llegada sin haberse ido no borra la ubicación',
      [llega(5), ubica(6, -36.82, 'g-01'), llega(7)],
    ],
    [
      'un evento de una app más nueva se guarda sin aplicarse',
      [
        evento('FASE_CAMBIADA', min(60), 'comandante', { fase: 'controlado' }),
        { ...evento('FASE_CAMBIADA', min(61), 'comandante', { fase: 'extinguido' }), version: 99 },
        llega(62),
        { ...ubica(63, -36.82), version: 99 },
      ],
    ],
    [
      'un grifo que no existe no impide guardar el evento',
      [llega(5), ubica(6, -36.82), ubica(7, -36.83, 'g-inexistente')],
    ],
    [
      'un carro que no está en el catálogo no impide guardar el evento',
      [
        evento('UNIDAD_UBICADA', min(6), 'recursos', {
          unidadId: 'u-inexistente',
          ubicacion: { lat: -36.82, lng: -73.04 },
        }),
      ],
    ],
  ])('%s', async (_caso, eventos) => {
    await comparar(deAUno([inicio, ...eventos]));
  });
});
