-- SIGCI · Validar los datos de los eventos (ADR 0007)
--
-- Un evento con datos dañados se guarda igual en la bitácora, pero no se copia a las demás tablas. Si
-- la base lo rechazara, la tablet que lo envía quedaría trabada o perdería el registro; guardado, el
-- tablero lo muestra como «registro por revisar» y alguien puede corregirlo.
--
-- Estas reglas repiten las de packages/core/src/formato.ts, solo para los tipos que la base copia.
-- La prueba de contrato daña cada dato de cada tipo y comprueba que ambos decidan lo mismo.

begin;

create function es_id(x jsonb) returns boolean
language sql immutable as $$
  select coalesce(jsonb_typeof(x) = 'string' and x <> '""'::jsonb, false);
$$;

create function es_texto(x jsonb) returns boolean
language sql immutable as $$
  select coalesce(jsonb_typeof(x) = 'string', false);
$$;

create function es_numero_entre(x jsonb, minimo numeric, maximo numeric) returns boolean
language sql immutable as $$
  select case when jsonb_typeof(x) = 'number' then x::numeric between minimo and maximo else false end;
$$;

create function es_punto(x jsonb) returns boolean
language sql immutable as $$
  select es_numero_entre(x -> 'lat', -90, 90) and es_numero_entre(x -> 'lng', -180, 180);
$$;

create function es_lista_de_ids(x jsonb) returns boolean
language sql immutable as $$
  select case when jsonb_typeof(x) = 'array'
    then not exists (select 1 from jsonb_array_elements(x) as e (id) where not es_id(e.id))
    else false
  end;
$$;

-- Contorno de un polígono: al menos tres vértices (longitud, latitud), y termina donde empezó.
create function es_anillo(x jsonb) returns boolean
language sql immutable as $$
  select case
    when jsonb_typeof(x) is distinct from 'array' then false
    when jsonb_array_length(x) < 4 or x -> 0 <> x -> -1 then false
    else not exists (
      select 1 from jsonb_array_elements(x) as v (punto)
       where case when jsonb_typeof(v.punto) = 'array' then
               jsonb_array_length(v.punto) <> 2
               or not es_numero_entre(v.punto -> 0, -180, 180)
               or not es_numero_entre(v.punto -> 1, -90, 90)
             else true end
    )
  end;
$$;

create function es_poligono(x jsonb) returns boolean
language sql immutable as $$
  select case
    when x -> 'type' is distinct from '"Polygon"'::jsonb then false
    when jsonb_typeof(x -> 'coordinates') is distinct from 'array' then false
    when jsonb_array_length(x -> 'coordinates') = 0 then false
    else not exists (
      select 1 from jsonb_array_elements(x -> 'coordinates') as a (anillo) where not es_anillo(a.anillo)
    )
  end;
$$;

-- ¿Los datos, ya en el formato vigente, traen lo que corresponde a su tipo?
create function datos_validos(p_tipo text, d jsonb) returns boolean
language sql immutable as $$
  select coalesce(case p_tipo
    when 'FASE_CAMBIADA' then
      d ->> 'fase' in ('activo', 'controlado', 'extinguido', 'cerrado')
    when 'SECTOR_DEFINIDO' then
      es_id(d #> '{sector,id}')
      and es_texto(d #> '{sector,nombre}')
      and d #>> '{sector,zona}' in ('caliente', 'tibia', 'fria')
      and (d #> '{sector,descripcion}' is null or es_texto(d #> '{sector,descripcion}'))
      and (d #> '{sector,geometria}' is null or es_poligono(d #> '{sector,geometria}'))
    when 'UNIDAD_LLEGO' then
      es_id(d -> 'unidadId') and es_lista_de_ids(d -> 'dotacion')
    when 'UNIDAD_ESTADO' then
      es_id(d -> 'unidadId')
      and d ->> 'estado' in (
        'en_camino', 'en_espera', 'asignado', 'en_descanso', 'fuera_de_servicio', 'retirado'
      )
      and (d -> 'sectorId' is null or es_id(d -> 'sectorId'))
      and (d -> 'tarea' is null or es_texto(d -> 'tarea'))
    when 'UNIDAD_UBICADA' then
      es_id(d -> 'unidadId')
      and es_punto(d -> 'ubicacion')
      and (d -> 'grifoId' is null or es_id(d -> 'grifoId'))
    when 'GRIFO_ESTADO' then
      es_id(d -> 'grifoId')
      and d ->> 'estado' in ('operativo', 'baja_presion', 'sin_agua', 'danado', 'desconocido')
      and (d -> 'nota' is null or es_texto(d -> 'nota'))
    when 'PUNTO_MARCADO' then
      es_id(d #> '{punto,id}')
      and d #>> '{punto,tipo}' in (
        'puesto_comando', 'area_espera', 'acv', 'base', 'helipunto', 'acceso', 'peligro'
      )
      and es_punto(d #> '{punto,ubicacion}')
      and (d #> '{punto,nota}' is null or es_texto(d #> '{punto,nota}'))
    else jsonb_typeof(d) = 'object'
  end, false);
$$;

-- ¿Esta base puede interpretar el evento? Ni más nuevo que ella ni dañado.
create function evento_legible(p_tipo text, p_version integer, p_datos jsonb) returns boolean
language sql immutable as $$
  select p_version <= version_formato(p_tipo)
     and datos_validos(p_tipo, datos_vigentes(p_tipo, p_version, p_datos));
$$;

-- El trigger solo copia lo que se puede leer.
drop trigger eventos_proyecciones on eventos;
create trigger eventos_proyecciones
  after insert on eventos
  for each row when (evento_legible(new.tipo, new.version, new.datos))
  execute function proyectar_evento();

-- Y al repasar los eventos de un carro se saltan los que no se pueden leer. Lo demás no cambia.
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
       and evento_legible(tipo, version, datos)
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

commit;
