#!/usr/bin/env bash
# Aplica migraciones + seed y corre las pruebas SQL contra un Postgres con PostGIS.
# Uso: DATABASE_URL=postgres://usuario:clave@localhost:5432/sigci ./scripts/probar-esquema.sh
set -euo pipefail

: "${DATABASE_URL:?Define DATABASE_URL apuntando a una base vacía con PostGIS disponible}"
raiz="$(cd "$(dirname "$0")/.." && pwd)"
psql_() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q "$@"; }

echo "→ Emulando auth de Supabase"
psql_ -f "$raiz/supabase/tests/auth_local.sql"

for migracion in "$raiz"/supabase/migrations/*.sql; do
  echo "→ Migración $(basename "$migracion")"
  psql_ -f "$migracion"
done

echo "→ Seed"
psql_ -f "$raiz/supabase/seed.sql"

echo "→ Pruebas"
psql_ -f "$raiz/supabase/tests/esquema.test.sql"
