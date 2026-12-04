-- Emula lo mínimo del esquema `auth` de Supabase para probar las migraciones en un Postgres local.
-- NO se aplica en Supabase (allí ya existe).
create schema if not exists auth;

create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
end;
$$;
