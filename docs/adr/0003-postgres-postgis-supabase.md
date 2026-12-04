# ADR 0003: Postgres con PostGIS, sobre Supabase

- Estado: aceptada
- Fecha: 2026-12-04

## Decisión

La persistencia usa **Postgres 15+ con PostGIS**, alojado en **Supabase**: autenticación, seguridad
por filas (RLS) y tiempo real para que todas las tablets reciban los eventos nuevos al instante.

## Por qué

- **Geografía nativa.** Sectores dibujados como polígonos, ubicación del incidente y grifos cercanos
  (`grifos_cercanos(incidente, radio)` usa `st_dwithin`).
- **La seguridad vive en la base de datos.** Las políticas RLS impiden que un usuario vea datos de
  otro Cuerpo, que el control de ERA cambie la fase del incidente o que alguien registre eventos a
  nombre de otro. No depende de que el frontend se porte bien.
- **Tiempo real sin servidor propio.** La publicación `supabase_realtime` sobre `eventos` reemplaza
  un servidor de websockets.
- **Sin dependencia dura.** Las migraciones son SQL estándar; se prueban en un Postgres local con un
  esquema `auth` emulado (`supabase/tests/auth_local.sql`).

## Pruebas

`scripts/probar-esquema.sh` aplica migraciones y seed y verifica, entre otras cosas, que la bitácora
rechace cambios, que reenviar un evento no lo duplique, que las proyecciones se actualicen y que cada
rol solo pueda registrar los eventos que le corresponden. Corre en cada push en GitHub Actions.
