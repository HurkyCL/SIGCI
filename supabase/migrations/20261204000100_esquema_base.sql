-- SIGCI · Esquema base
-- Postgres 15+ con PostGIS. Compatible con Supabase.
--
-- Decisión principal: la bitácora de eventos (tabla `eventos`) es la fuente de verdad del
-- incidente y es de solo inserción. El resto de las tablas del incidente son proyecciones que
-- se mantienen con triggers para consultas rápidas (listados, mapa, reportes).

create extension if not exists postgis;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------

create type fase_incidente as enum ('activo', 'controlado', 'extinguido', 'cerrado');
create type estado_recurso as enum (
  'en_camino', 'en_concentracion', 'asignado', 'en_descanso', 'fuera_de_servicio', 'retirado'
);
create type zona_sector as enum ('caliente', 'tibia', 'fria');
create type rol_usuario as enum ('comandante', 'control_era', 'recursos', 'sistema');
create type estado_grifo as enum ('operativo', 'baja_presion', 'sin_agua', 'danado', 'desconocido');

-- ---------------------------------------------------------------------------
-- Datos maestros del Cuerpo
-- Los identificadores son texto para aceptar ids generados en el cliente (funcionamiento
-- sin conexión e inserciones idempotentes).
-- ---------------------------------------------------------------------------

create table cuerpos (
  id          text primary key default gen_random_uuid()::text,
  nombre      text not null unique,
  creado_en   timestamptz not null default now()
);

create table companias (
  id            text primary key default gen_random_uuid()::text,
  cuerpo_id     text not null references cuerpos (id) on delete cascade,
  numero        integer not null check (numero >= 0),
  nombre        text not null,
  especialidad  text,
  unique (cuerpo_id, numero)
);

-- Nomenclatura de material mayor propia de cada Cuerpo (B, M, R, Q, Z...).
create table tipos_unidad (
  cuerpo_id    text not null references cuerpos (id) on delete cascade,
  codigo       text not null,
  nombre       text not null,
  descripcion  text,
  primary key (cuerpo_id, codigo)
);

create table unidades (
  id                text primary key default gen_random_uuid()::text,
  cuerpo_id         text not null references cuerpos (id) on delete cascade,
  compania_id       text not null references companias (id),
  codigo            text not null,
  tipo_codigo       text not null,
  dotacion_maxima   integer not null check (dotacion_maxima > 0),
  capacidad_agua_l  integer check (capacidad_agua_l is null or capacidad_agua_l >= 0),
  activa            boolean not null default true,
  unique (cuerpo_id, codigo),
  foreign key (cuerpo_id, tipo_codigo) references tipos_unidad (cuerpo_id, codigo)
);

create table voluntarios (
  id              text primary key default gen_random_uuid()::text,
  cuerpo_id       text not null references cuerpos (id) on delete cascade,
  compania_id     text not null references companias (id),
  nombre          text not null,
  cargo           text,
  certificaciones text[] not null default '{}',
  activo          boolean not null default true
);

create index voluntarios_compania_idx on voluntarios (compania_id);

-- Usuarios del sistema (en Supabase, usuario_id = auth.users.id).
create table perfiles (
  usuario_id     uuid primary key,
  cuerpo_id      text not null references cuerpos (id) on delete cascade,
  voluntario_id  text references voluntarios (id),
  rol            rol_usuario not null,
  creado_en      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Incidentes y bitácora de eventos
-- ---------------------------------------------------------------------------

create table incidentes (
  id          text primary key default gen_random_uuid()::text,
  cuerpo_id   text not null references cuerpos (id) on delete cascade,
  nombre      text not null,
  clave       text not null check (clave ~ '^10-[0-9]+(-[0-9]+)?$'),
  direccion   text not null,
  ubicacion   geography (point, 4326),
  inicio      timestamptz not null,
  fase        fase_incidente not null default 'activo',
  creado_en   timestamptz not null default now()
);

create index incidentes_cuerpo_fase_idx on incidentes (cuerpo_id, fase);
create index incidentes_ubicacion_idx on incidentes using gist (ubicacion);

create table eventos (
  -- Generado en el cliente: reenviar el mismo evento no lo duplica.
  id              text primary key,
  incidente_id    text not null references incidentes (id) on delete cascade,
  -- Orden de llegada al servidor (el orden lógico lo da `en`).
  secuencia       bigint generated always as identity,
  tipo            text not null check (tipo in (
                    'INCIDENTE_CREADO', 'FASE_CAMBIADA', 'MANDO_ASUMIDO', 'PERIODO_INICIADO',
                    'SECTOR_DEFINIDO', 'UNIDAD_LLEGO', 'UNIDAD_ESTADO', 'PERSONAL_LLEGO',
                    'PERSONAL_ESTADO', 'ERA_INGRESO', 'ERA_REPORTE', 'ERA_SALIDA',
                    'ERA_EMERGENCIA', 'ERA_EMERGENCIA_RESUELTA', 'FACTOR_REGISTRADO',
                    'FACTOR_RESUELTO', 'NOTA'
                  )),
  en              timestamptz not null,
  autor           rol_usuario not null,
  datos           jsonb not null default '{}'::jsonb,
  registrado_por  uuid,
  dispositivo_id  text,
  recibido_en     timestamptz not null default now()
);

create index eventos_incidente_en_idx on eventos (incidente_id, en, secuencia);
create index eventos_tipo_idx on eventos (incidente_id, tipo);

-- La bitácora no se edita ni se borra: las correcciones se registran como eventos nuevos.
create function impedir_cambios_en_bitacora() returns trigger
language plpgsql as $$
begin
  raise exception 'La bitácora es de solo inserción: registra un evento nuevo en vez de modificar %', old.id
    using errcode = 'check_violation';
end;
$$;

create trigger eventos_solo_insercion
  before update or delete on eventos
  for each row execute function impedir_cambios_en_bitacora();

-- ---------------------------------------------------------------------------
-- Proyecciones mantenidas por triggers
-- ---------------------------------------------------------------------------

create table sectores (
  incidente_id  text not null references incidentes (id) on delete cascade,
  id            text not null,
  nombre        text not null,
  zona          zona_sector not null,
  descripcion   text,
  -- GeoJSON opcional dibujado en el mapa táctico.
  geometria     geometry (polygon, 4326),
  actualizado   timestamptz not null,
  primary key (incidente_id, id)
);

create index sectores_geometria_idx on sectores using gist (geometria);

-- security definer: las proyecciones son del sistema y no dependen de los permisos de quien
-- registra el evento (con RLS activo, el usuario no puede escribir estas tablas directamente).
create function proyectar_evento() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tipo = 'FASE_CAMBIADA' then
    update incidentes set fase = (new.datos ->> 'fase')::fase_incidente
     where id = new.incidente_id;

  elsif new.tipo = 'SECTOR_DEFINIDO' then
    insert into sectores (incidente_id, id, nombre, zona, descripcion, geometria, actualizado)
    values (
      new.incidente_id,
      new.datos #>> '{sector,id}',
      new.datos #>> '{sector,nombre}',
      (new.datos #>> '{sector,zona}')::zona_sector,
      new.datos #>> '{sector,descripcion}',
      case when new.datos #> '{sector,geometria}' is not null
           then st_setsrid(st_geomfromgeojson(new.datos #>> '{sector,geometria}'), 4326)
      end,
      new.en
    )
    on conflict (incidente_id, id) do update
       set nombre = excluded.nombre,
           zona = excluded.zona,
           descripcion = excluded.descripcion,
           geometria = coalesce(excluded.geometria, sectores.geometria),
           actualizado = excluded.actualizado
     where sectores.actualizado <= excluded.actualizado;
  end if;
  return new;
end;
$$;

create trigger eventos_proyecciones
  after insert on eventos
  for each row execute function proyectar_evento();

-- ---------------------------------------------------------------------------
-- Agua: grifos y su estado (importables desde OpenStreetMap, emergency=fire_hydrant)
-- ---------------------------------------------------------------------------

create table grifos (
  id               text primary key default gen_random_uuid()::text,
  cuerpo_id        text not null references cuerpos (id) on delete cascade,
  osm_id           bigint unique,
  ubicacion        geography (point, 4326) not null,
  estado           estado_grifo not null default 'desconocido',
  ultima_revision  timestamptz,
  observacion      text,
  fuente           text not null default 'manual'
);

create index grifos_ubicacion_idx on grifos using gist (ubicacion);

-- Grifos a menos de `radio_m` metros del incidente, del más cercano al más lejano.
create function grifos_cercanos(p_incidente_id text, radio_m double precision default 300)
returns table (grifo_id text, estado estado_grifo, distancia_m double precision, ultima_revision timestamptz)
language sql stable as $$
  select g.id, g.estado, st_distance(g.ubicacion, i.ubicacion) as distancia_m, g.ultima_revision
    from incidentes i
    join grifos g on g.cuerpo_id = i.cuerpo_id
                 and st_dwithin(g.ubicacion, i.ubicacion, radio_m)
   where i.id = p_incidente_id
   order by distancia_m;
$$;
