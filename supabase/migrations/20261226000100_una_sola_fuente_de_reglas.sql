-- SIGCI · Una sola fuente de reglas (ADR 0005)
--
-- El núcleo en TypeScript (`proyectar`, en packages/core) define las reglas. Las tablas que esta base
-- mantiene desde la bitácora son una copia para permisos y búsquedas, y tienen que decir lo mismo:
-- lo comprueba packages/simulador/test/contrato-sql.test.ts.
--
-- Hasta aquí el trigger iba parchando las tablas según el orden de llegada de los eventos. Con
-- tablets sin señal, ese orden no es el orden en que ocurrieron. Desde ahora manda la hora del evento:
--   · Un cambio de fase atrasado no pisa a uno más nuevo.
--   · Cada definición de un sector reemplaza a la anterior completa, incluida su área.
--   · La ubicación de un carro se calcula repasando sus eventos en orden.
--   · Un carro o un grifo desconocido no impide guardar el evento: solo no aparece en el mapa.

begin;

-- ---------------------------------------------------------------------------
-- 1. Fase: desde cuándo rige, para reconocer los cambios atrasados
-- ---------------------------------------------------------------------------

alter table incidentes add column fase_desde timestamptz;

-- ---------------------------------------------------------------------------
-- 2. Carros en el mapa
-- ---------------------------------------------------------------------------

-- Repasa los eventos de un carro en orden y deja su ubicación vigente. Sigue los mismos pasos que
-- `aplicar` en packages/core/src/estado.ts.
--
-- No es `security definer` a propósito: la llama el trigger, que ya tiene los permisos. Si alguien la
-- invoca desde la API, las políticas por fila le impiden escribir.
create function recalcular_unidad_en_mapa(p_incidente_id text, p_unidad_id text) returns void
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
    select tipo, en, datos from eventos
     where incidente_id = p_incidente_id
       and tipo in ('UNIDAD_LLEGO', 'UNIDAD_ESTADO', 'UNIDAD_UBICADA')
       and datos ->> 'unidadId' = p_unidad_id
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

-- ---------------------------------------------------------------------------
-- 3. Trigger de la bitácora
-- ---------------------------------------------------------------------------

-- security definer: las proyecciones son del sistema y no dependen de los permisos de quien
-- registra el evento (con RLS activo, el usuario no puede escribir estas tablas directamente).
create or replace function proyectar_evento() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tipo = 'FASE_CAMBIADA' then
    update incidentes
       set fase = (new.datos ->> 'fase')::fase_incidente,
           fase_desde = new.en
     where id = new.incidente_id
       and (fase_desde is null or fase_desde <= new.en);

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
           geometria = excluded.geometria,
           actualizado = excluded.actualizado
     where sectores.actualizado <= excluded.actualizado;

  elsif new.tipo in ('UNIDAD_LLEGO', 'UNIDAD_ESTADO', 'UNIDAD_UBICADA') then
    perform recalcular_unidad_en_mapa(new.incidente_id, new.datos ->> 'unidadId');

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
-- 4. Poner al día lo ya registrado
-- ---------------------------------------------------------------------------

update incidentes i
   set fase = ultima.fase, fase_desde = ultima.en
  from (
    select distinct on (incidente_id) incidente_id, en, (datos ->> 'fase')::fase_incidente as fase
      from eventos where tipo = 'FASE_CAMBIADA'
     order by incidente_id, en desc, secuencia desc
  ) ultima
 where ultima.incidente_id = i.id;

update sectores s
   set geometria = null
  from (
    select distinct on (incidente_id, datos #>> '{sector,id}')
           incidente_id, datos #>> '{sector,id}' as sector_id,
           datos #> '{sector,geometria}' is null as sin_area
      from eventos where tipo = 'SECTOR_DEFINIDO'
     order by incidente_id, datos #>> '{sector,id}', en desc, secuencia desc
  ) ultima
 where ultima.incidente_id = s.incidente_id and ultima.sector_id = s.id and ultima.sin_area;

do $$
declare
  u record;
begin
  for u in
    select distinct incidente_id, datos ->> 'unidadId' as unidad_id from eventos
     where tipo in ('UNIDAD_LLEGO', 'UNIDAD_ESTADO', 'UNIDAD_UBICADA')
  loop
    perform recalcular_unidad_en_mapa(u.incidente_id, u.unidad_id);
  end loop;
end;
$$;

commit;
