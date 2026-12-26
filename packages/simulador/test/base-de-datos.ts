import { PGlite, type Transaction } from '@electric-sql/pglite';
import { postgis } from '@electric-sql/pglite-postgis';
import type { EventoGuardado } from '@sigci/core';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../../supabase/', import.meta.url));
const MARCA_BITACORA = '-- Bitácora del incidente de demostración';

/** Un archivo SQL de supabase/, sin las órdenes propias de psql (`\set …`). */
export const leerSql = (ruta: string): string =>
  readFileSync(RAIZ + ruta, 'utf8').replace(/^\\.*$/gm, '');

/**
 * Postgres con PostGIS dentro de Node (PGlite), con todas las migraciones aplicadas: permite probar
 * la base sin instalar nada. La integración continua prueba además en un Postgres 16 completo.
 *
 * `seed`: 'completo' carga la demo entera; 'sin-bitacora', solo el Cuerpo, sus grifos y el incidente.
 */
export async function crearBase(seed: 'completo' | 'sin-bitacora'): Promise<PGlite> {
  const db = new PGlite({ extensions: { postgis } });
  await db.exec(leerSql('tests/auth_local.sql'));
  for (const archivo of readdirSync(`${RAIZ}migrations`).sort()) {
    await db.exec(leerSql(`migrations/${archivo}`));
  }
  const sql = leerSql('seed.sql');
  const corte = sql.indexOf(MARCA_BITACORA);
  if (corte < 0) throw new Error('El seed cambió: no se encuentra la bitácora de la demo.');
  await db.exec(seed === 'completo' ? sql : `${sql.slice(0, corte)}\ncommit;`);
  return db;
}

type Conexion = PGlite | Transaction;

/** Guarda eventos en el orden recibido, como llegarían desde una tablet. */
export async function insertarEventos(
  db: Conexion,
  incidenteId: string,
  eventos: readonly EventoGuardado[],
): Promise<void> {
  await db.query(
    `insert into eventos (id, incidente_id, tipo, version, en, autor, datos)
     select e ->> 'id', $1, e ->> 'tipo', coalesce((e ->> 'version')::integer, 1), to_timestamp((e ->> 'en')::numeric / 1000),
            (e ->> 'autor')::rol_usuario, e -> 'datos'
       from jsonb_array_elements($2::jsonb) with ordinality as t (e, orden)
      order by orden`,
    [incidenteId, JSON.stringify(eventos)],
  );
}
