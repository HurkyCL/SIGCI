-- SIGCI · Mapa táctico
-- La bitácora suma tres eventos: UNIDAD_UBICADA (posición del carro y grifo al que está
-- conectado), GRIFO_ESTADO (estado de un grifo informado en la escena) y PUNTO_MARCADO
-- (puesto de mando, área de concentración, accesos y peligros).

-- ---------------------------------------------------------------------------
-- 1. Tipos de evento
-- ---------------------------------------------------------------------------

alter table eventos drop constraint eventos_tipo_check;
alter table eventos add constraint eventos_tipo_check check (tipo in (
  'INCIDENTE_CREADO', 'FASE_CAMBIADA', 'MANDO_ASUMIDO', 'PERIODO_INICIADO',
  'SECTOR_DEFINIDO', 'UNIDAD_LLEGO', 'UNIDAD_ESTADO', 'PERSONAL_LLEGO',
  'PERSONAL_ESTADO', 'ERA_INGRESO', 'ERA_REPORTE', 'ERA_SALIDA',
  'ERA_EMERGENCIA', 'ERA_EMERGENCIA_RESUELTA', 'FACTOR_REGISTRADO',
  'FACTOR_RESUELTO', 'UNIDAD_UBICADA', 'GRIFO_ESTADO', 'PUNTO_MARCADO', 'NOTA'
));

-- ---------------------------------------------------------------------------
-- 2. Grifos: código y dirección para mostrarlos en el mapa
-- ---------------------------------------------------------------------------

alter table grifos add column codigo text, add column direccion text;
create unique index grifos_cuerpo_codigo_idx on grifos (cuerpo_id, codigo) where codigo is not null;

-- Grifos a menos de `radio_m` metros del incidente, del más cercano al más lejano.
drop function grifos_cercanos(text, double precision);
create function grifos_cercanos(p_incidente_id text, radio_m double precision default 300)
returns table (
  grifo_id text,
  codigo text,
  direccion text,
  estado estado_grifo,
  distancia_m double precision,
  ultima_revision timestamptz
)
language sql stable as $$
  select g.id, g.codigo, g.direccion, g.estado, st_distance(g.ubicacion, i.ubicacion) as distancia_m,
         g.ultima_revision
    from incidentes i
    join grifos g on g.cuerpo_id = i.cuerpo_id
                 and st_dwithin(g.ubicacion, i.ubicacion, radio_m)
   where i.id = p_incidente_id
   order by distancia_m;
$$;

-- ---------------------------------------------------------------------------
-- 3. Proyecciones del mapa
-- ---------------------------------------------------------------------------

create table unidades_en_mapa (
  incidente_id  text not null references incidentes (id) on delete cascade,
  unidad_id     text not null references unidades (id),
  ubicacion     geography (point, 4326) not null,
  grifo_id      text references grifos (id),
  actualizado   timestamptz not null,
  primary key (incidente_id, unidad_id)
);

create index unidades_en_mapa_ubicacion_idx on unidades_en_mapa using gist (ubicacion);

create table puntos_mapa (
  incidente_id  text not null references incidentes (id) on delete cascade,
  id            text not null,
  tipo          text not null check (tipo in ('puesto_mando', 'concentracion', 'acceso', 'peligro')),
  ubicacion     geography (point, 4326) not null,
  nota          text,
  actualizado   timestamptz not null,
  primary key (incidente_id, id)
);

-- Punto de la bitácora (`{"lat":…,"lng":…}`) como geografía PostGIS.
create function punto_desde_json(p jsonb) returns geography
language sql immutable as $$
  select st_setsrid(st_makepoint((p ->> 'lng')::double precision, (p ->> 'lat')::double precision), 4326)::geography;
$$;

-- security definer: las proyecciones son del sistema y no dependen de los permisos de quien
-- registra el evento (con RLS activo, el usuario no puede escribir estas tablas directamente).
create or replace function proyectar_evento() returns trigger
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

  elsif new.tipo = 'UNIDAD_UBICADA' then
    insert into unidades_en_mapa (incidente_id, unidad_id, ubicacion, grifo_id, actualizado)
    values (
      new.incidente_id,
      new.datos ->> 'unidadId',
      punto_desde_json(new.datos -> 'ubicacion'),
      new.datos ->> 'grifoId',
      new.en
    )
    on conflict (incidente_id, unidad_id) do update
       set ubicacion = excluded.ubicacion,
           grifo_id = excluded.grifo_id,
           actualizado = excluded.actualizado
     where unidades_en_mapa.actualizado <= excluded.actualizado;

  elsif new.tipo = 'UNIDAD_ESTADO' and new.datos ->> 'estado' in ('fuera_de_servicio', 'retirado') then
    -- Un carro fuera de servicio o retirado deja de usar su grifo.
    update unidades_en_mapa set grifo_id = null, actualizado = new.en
     where incidente_id = new.incidente_id
       and unidad_id = new.datos ->> 'unidadId'
       and actualizado <= new.en;

  elsif new.tipo = 'GRIFO_ESTADO' then
    -- El estado informado en la escena queda en el grifo para los próximos incidentes.
    update grifos g
       set estado = (new.datos ->> 'estado')::estado_grifo,
           ultima_revision = new.en,
           observacion = new.datos ->> 'nota'
      from incidentes i
     where i.id = new.incidente_id
       and g.id = new.datos ->> 'grifoId'
       and g.cuerpo_id = i.cuerpo_id
       and (g.ultima_revision is null or g.ultima_revision <= new.en);

  elsif new.tipo = 'PUNTO_MARCADO' then
    insert into puntos_mapa (incidente_id, id, tipo, ubicacion, nota, actualizado)
    values (
      new.incidente_id,
      new.datos #>> '{punto,id}',
      new.datos #>> '{punto,tipo}',
      punto_desde_json(new.datos #> '{punto,ubicacion}'),
      new.datos #>> '{punto,nota}',
      new.en
    )
    on conflict (incidente_id, id) do update
       set tipo = excluded.tipo,
           ubicacion = excluded.ubicacion,
           nota = excluded.nota,
           actualizado = excluded.actualizado
     where puntos_mapa.actualizado <= excluded.actualizado;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Seguridad
-- ---------------------------------------------------------------------------

alter table unidades_en_mapa enable row level security;
alter table puntos_mapa      enable row level security;

create policy lectura_unidades_en_mapa on unidades_en_mapa for select using (
  exists (select 1 from incidentes i where i.id = incidente_id and i.cuerpo_id = cuerpo_del_usuario())
);
create policy lectura_puntos_mapa on puntos_mapa for select using (
  exists (select 1 from incidentes i where i.id = incidente_id and i.cuerpo_id = cuerpo_del_usuario())
);

-- Recursos también ubica carros e informa el estado de los grifos.
drop policy insertar_eventos on eventos;
create policy insertar_eventos on eventos for insert with check (
  registrado_por = auth.uid()
  and exists (
    select 1 from incidentes i
     where i.id = incidente_id
       and i.cuerpo_id = cuerpo_del_usuario()
       and i.fase <> 'cerrado'
  )
  and autor = rol_del_usuario()
  and case rol_del_usuario()
        when 'comandante' then true
        when 'control_era' then tipo in (
          'ERA_INGRESO', 'ERA_REPORTE', 'ERA_SALIDA', 'ERA_EMERGENCIA', 'ERA_EMERGENCIA_RESUELTA', 'NOTA'
        )
        when 'recursos' then tipo in (
          'UNIDAD_LLEGO', 'UNIDAD_ESTADO', 'UNIDAD_UBICADA', 'GRIFO_ESTADO', 'PERSONAL_LLEGO',
          'PERSONAL_ESTADO', 'FACTOR_REGISTRADO', 'FACTOR_RESUELTO', 'NOTA'
        )
        else false
      end
);
