/**
 * Genera supabase/seed.sql a partir del catálogo y del incidente de demostración.
 * Uso: pnpm --filter @sigci/simulador seed
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generarIncidenteDemo } from '../src';

const CUERPO_ID = 'cuerpo-demo';
const aqui = dirname(fileURLToPath(import.meta.url));
const destino = resolve(aqui, '../../../supabase/seed.sql');

const texto = (v: string | undefined | null): string =>
  v === undefined || v === null ? 'null' : `'${v.replaceAll("'", "''")}'`;
const numero = (v: number | undefined): string => (v === undefined ? 'null' : String(v));
const arreglo = (v: string[]): string => `array[${v.map(texto).join(', ')}]::text[]`;
const instante = (ms: number): string => `'${new Date(ms).toISOString()}'`;

const demo = generarIncidenteDemo();
const { catalogo } = demo;
const incidente = demo.eventos.find((e) => e.tipo === 'INCIDENTE_CREADO');
if (!incidente || incidente.tipo !== 'INCIDENTE_CREADO') throw new Error('Falta INCIDENTE_CREADO');
const inc = incidente.datos.incidente;

const lineas: string[] = [
  '-- Generado por packages/simulador/scripts/generar-seed.ts. No editar a mano.',
  '-- Datos FICTICIOS para demostración: ninguna persona ni dirección es real.',
  '',
  'begin;',
  '',
  `insert into cuerpos (id, nombre) values (${texto(CUERPO_ID)}, ${texto(catalogo.cuerpo)});`,
  '',
  'insert into companias (id, cuerpo_id, numero, nombre, especialidad) values',
  catalogo.companias
    .map(
      (c) =>
        `  (${texto(c.id)}, ${texto(CUERPO_ID)}, ${c.numero}, ${texto(c.nombre)}, ${texto(c.especialidad)})`,
    )
    .join(',\n') + ';',
  '',
  'insert into tipos_unidad (cuerpo_id, codigo, nombre, descripcion) values',
  catalogo.tiposUnidad
    .map(
      (t) =>
        `  (${texto(CUERPO_ID)}, ${texto(t.codigo)}, ${texto(t.nombre)}, ${texto(t.descripcion)})`,
    )
    .join(',\n') + ';',
  '',
  'insert into unidades (id, cuerpo_id, compania_id, codigo, tipo_codigo, dotacion_maxima, capacidad_agua_l) values',
  catalogo.unidades
    .map(
      (u) =>
        `  (${texto(u.id)}, ${texto(CUERPO_ID)}, ${texto(u.companiaId)}, ${texto(u.codigo)}, ${texto(u.tipo)}, ${u.dotacionMaxima}, ${numero(u.capacidadAguaL)})`,
    )
    .join(',\n') + ';',
  '',
  'insert into voluntarios (id, cuerpo_id, compania_id, nombre, cargo, certificaciones) values',
  catalogo.voluntarios
    .map(
      (v) =>
        `  (${texto(v.id)}, ${texto(CUERPO_ID)}, ${texto(v.companiaId)}, ${texto(v.nombre)}, ${texto(v.cargo)}, ${arreglo(v.certificaciones)})`,
    )
    .join(',\n') + ';',
  '',
  '-- Grifos del Cuerpo, con su último estado conocido antes del incidente',
  'insert into grifos (id, cuerpo_id, codigo, direccion, ubicacion, estado, fuente) values',
  catalogo.grifos
    .map(
      (g) =>
        `  (${texto(g.id)}, ${texto(CUERPO_ID)}, ${texto(g.codigo)}, ${texto(g.direccion)}, ` +
        `st_setsrid(st_makepoint(${g.ubicacion.lng}, ${g.ubicacion.lat}), 4326)::geography, ` +
        `${texto(g.estado)}, 'demo')`,
    )
    .join(',\n') + ';',
  '',
  'insert into incidentes (id, cuerpo_id, nombre, clave, direccion, ubicacion, inicio) values',
  `  (${texto(inc.id)}, ${texto(CUERPO_ID)}, ${texto(inc.nombre)}, ${texto(inc.clave)}, ${texto(inc.direccion)}, ` +
    (inc.ubicacion
      ? `st_setsrid(st_makepoint(${inc.ubicacion.lng}, ${inc.ubicacion.lat}), 4326)::geography`
      : 'null') +
    `, ${instante(incidente.en)});`,
  '',
  `-- Bitácora del incidente de demostración (${demo.eventos.length} eventos)`,
  'insert into eventos (id, incidente_id, tipo, version, en, autor, datos) values',
  demo.eventos
    .map(
      (e) =>
        `  (${texto(e.id)}, ${texto(inc.id)}, ${texto(e.tipo)}, ${e.version}, ${instante(e.en)}, ${texto(e.autor)}, ${texto(
          JSON.stringify(e.datos),
        )}::jsonb)`,
    )
    .join(',\n') + ';',
  '',
  'commit;',
  '',
];

writeFileSync(destino, lineas.join('\n'), 'utf8');
console.log(
  `seed.sql generado: ${catalogo.voluntarios.length} voluntarios, ${demo.eventos.length} eventos.`,
);
