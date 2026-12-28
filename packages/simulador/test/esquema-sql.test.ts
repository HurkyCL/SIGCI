import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { generarIncidenteDemo } from '../src';
import { crearBase, leerSql } from './base-de-datos';

let db: PGlite;
beforeAll(async () => {
  db = await crearBase('completo');
}, 60_000);
afterAll(() => db?.close());

describe('esquema de la base de datos', () => {
  it('el seed está al día con la demo', async () => {
    const { rows } = await db.query<{ evento: unknown }>(
      `select jsonb_build_object('id', id, 'tipo', tipo, 'version', version, 'en', extract(epoch from en) * 1000,
                                 'autor', autor, 'datos', datos) as evento
         from eventos where incidente_id = 'inc-demo' order by secuencia`,
    );
    const esperados = JSON.parse(JSON.stringify(generarIncidenteDemo().eventos)) as unknown[];
    expect(
      rows.map((r) => r.evento),
      'regenera el seed con: pnpm --filter @sigci/simulador seed',
    ).toEqual(esperados);
  });

  it('pasan las pruebas SQL de supabase/tests', async () => {
    const resultados = await db.exec(leerSql('tests/esquema.test.sql'));
    expect(resultados.at(-1)?.rows).toEqual([
      { resultado: 'Esquema SIGCI: todas las pruebas pasaron' },
    ]);
  }, 20_000);
});
