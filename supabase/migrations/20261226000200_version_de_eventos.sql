-- SIGCI · Versión en los eventos (ADR 0006)
--
-- Cada evento guarda la versión del formato de sus datos. Cuando un formato cambia, los eventos
-- antiguos se traducen al leerlos y la bitácora queda como se escribió: no hará falta volver a
-- reescribirla, como hizo la migración de la v0.2.0.

begin;

-- Sin versión, un evento es del formato original (1). Los ya guardados quedan en 1: la traducción
-- solo cambia los valores antiguos, así que también sirve para los que la v0.2.0 reescribió.
alter table eventos add column version integer not null default 1 check (version >= 1);

-- Versión vigente de cada tipo: la misma tabla que VERSION_FORMATO en packages/core/src/eventos.ts.
create function version_formato(p_tipo text) returns integer
language sql immutable as $$
  select case when p_tipo in ('UNIDAD_ESTADO', 'PERSONAL_ESTADO', 'PUNTO_MARCADO') then 2 else 1 end;
$$;

-- Datos de un evento en el formato vigente: las mismas reglas que packages/core/src/versiones.ts.
create function datos_vigentes(p_tipo text, p_version integer, p_datos jsonb) returns jsonb
language sql immutable as $$
  select case
    when p_version < 2 and p_tipo in ('UNIDAD_ESTADO', 'PERSONAL_ESTADO')
         and p_datos ->> 'estado' = 'en_concentracion'
      then jsonb_set(p_datos, '{estado}', '"en_espera"')
    when p_version < 2 and p_tipo = 'PUNTO_MARCADO' and p_datos #>> '{punto,tipo}' = 'puesto_mando'
      then jsonb_set(p_datos, '{punto,tipo}', '"puesto_comando"')
    when p_version < 2 and p_tipo = 'PUNTO_MARCADO' and p_datos #>> '{punto,tipo}' = 'concentracion'
      then jsonb_set(p_datos, '{punto,tipo}', '"area_espera"')
    else p_datos
  end;
$$;

-- Las dos funciones que leen la bitácora pasan a leerla en el formato vigente. Lo demás no cambia.

create or replace function recalcular_unidad_en_mapa(p_incidente_id text, p_unidad_id text) returns void
language plpgsql set search_path = public as $$
declare
  e record;
  v_en_escena boolean := false;
  v_ubicacion geography;
  v_grifo_id text;
  v_actualizado timestamptz;
begin
  -- Un carro que no está en el catálogo queda en la bitácora, pero no en el mapa.
  if not exists (select 1 from unidades where id = p_unidad_id) then
    return;
  end if;

  -- Dos tablets que registran a la vez esperan su turno: la segunda ya ve el evento de la primera.
  perform pg_advisory_xact_lock(hashtextextended('sigci:mapa:' || p_incidente_id, 0));

  for e in
    select tipo, en, datos_vigentes(tipo, version, datos) as datos from eventos
     where incidente_id = p_incidente_id
       and tipo in ('UNIDAD_LLEGO', 'UNIDAD_ESTADO', 'UNIDAD_UBICADA')
       and datos ->> 'unidadId' = p_unidad_id
       and version <= version_formato(tipo)
     order by en, secuencia
  loop
    if e.tipo = 'UNIDAD_LLEGO' then
      -- Al volver a la escena espera una nueva ubicación. Una llegada repetida no cambia nada.
      if not v_en_escena then
        v_en_escena := true;
        v_ubicacion := null;
        v_grifo_id := null;
      end if;

    elsif not v_en_escena then
      continue;

    elsif e.tipo = 'UNIDAD_ESTADO' then
      -- Un carro fuera de servicio o retirado deja de usar su grifo.
      if e.datos ->> 'estado' in ('fuera_de_servicio', 'retirado') then
        v_grifo_id := null;
        v_actualizado := e.en;
      end if;
      if e.datos ->> 'estado' = 'retirado' then
        v_en_escena := false;
      end if;

    elsif e.datos ->> 'grifoId' is null or exists (
      select 1 from grifos g join incidentes i on i.cuerpo_id = g.cuerpo_id
       where i.id = p_incidente_id and g.id = e.datos ->> 'grifoId'
    ) then
      v_ubicacion := punto_desde_json(e.datos -> 'ubicacion');
      v_grifo_id := e.datos ->> 'grifoId';
      v_actualizado := e.en;
    end if;
  end loop;

  if v_ubicacion is null then
    delete from unidades_en_mapa where incidente_id = p_incidente_id and unidad_id = p_unidad_id;
    return;
  end if;

  insert into unidades_en_mapa (incidente_id, unidad_id, ubicacion, grifo_id, actualizado)
  values (p_incidente_id, p_unidad_id, v_ubicacion, v_grifo_id, v_actualizado)
  on conflict (incidente_id, unidad_id) do update
     set ubicacion = excluded.ubicacion,
         grifo_id = excluded.grifo_id,
         actualizado = excluded.actualizado;
end;
$$;

-- security definer: las proyecciones son del sistema y no dependen de los permisos de quien
-- registra el evento (con RLS activo, el usuario no puede escribir estas tablas directamente).
create or replace function proyectar_evento() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  d jsonb;
begin
  -- Un evento de una app más nueva se guarda, pero esta base todavía no sabe interpretarlo.
  if new.version > version_formato(new.tipo) then
    return new;
  end if;
  d := datos_vigentes(new.tipo, new.version, new.datos);

  if new.tipo = 'FASE_CAMBIADA' then
    update incidentes
       set fase = (d ->> 'fase')::fase_incidente,
           fase_desde = new.en
     where id = new.incidente_id
       and (fase_desde is null or fase_desde <= new.en);

  elsif new.tipo = 'SECTOR_DEFINIDO' then
    insert into sectores (incidente_id, id, nombre, zona, descripcion, geometria, actualizado)
    values (
      new.incidente_id,
      d #>> '{sector,id}',
      d #>> '{sector,nombre}',
      (d #>> '{sector,zona}')::zona_sector,
      d #>> '{sector,descripcion}',
      case when d #> '{sector,geometria}' is not null
           then st_setsrid(st_geomfromgeojson(d #>> '{sector,geometria}'), 4326)
      end,
      new.en
    )
    on conflict (incidente_id, id) do update
       set nombre = excluded.nombre,
           zona = excluded.zona,
           descripcion = excluded.descripcion,
           geometria = excluded.geometria,
           actualizado = excluded.actualizado
     where sectores.actualizado <= excluded.actualizado;

  elsif new.tipo in ('UNIDAD_LLEGO', 'UNIDAD_ESTADO', 'UNIDAD_UBICADA') then
    perform recalcular_unidad_en_mapa(new.incidente_id, d ->> 'unidadId');

  elsif new.tipo = 'GRIFO_ESTADO' then
    -- El estado informado en la escena queda en el grifo para los próximos incidentes.
    update grifos g
       set estado = (d ->> 'estado')::estado_grifo,
           ultima_revision = new.en,
           observacion = d ->> 'nota'
      from incidentes i
     where i.id = new.incidente_id
       and g.id = d ->> 'grifoId'
       and g.cuerpo_id = i.cuerpo_id
       and (g.ultima_revision is null or g.ultima_revision <= new.en);

  elsif new.tipo = 'PUNTO_MARCADO' then
    insert into puntos_mapa (incidente_id, id, tipo, ubicacion, nota, actualizado)
    values (
      new.incidente_id,
      d #>> '{punto,id}',
      d #>> '{punto,tipo}',
      punto_desde_json(d #> '{punto,ubicacion}'),
      d #>> '{punto,nota}',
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

commit;
