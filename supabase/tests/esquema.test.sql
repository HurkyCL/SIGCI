-- Pruebas del esquema. Se ejecutan después de migraciones + seed.
-- Cualquier `assert` fallido detiene el script con error.
\set ON_ERROR_STOP on

grant usage on schema public, auth to authenticated;
grant select, insert, update on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- 1. El seed y las proyecciones
do $$
begin
  assert (select count(*) from eventos where incidente_id = 'inc-demo') > 500, 'el seed trae la bitácora completa de la demo';
  assert (select fase from incidentes where id = 'inc-demo') = 'extinguido', 'la fase se proyecta desde la bitácora';
  assert (select count(*) from sectores where incidente_id = 'inc-demo') = 4, 'sectores proyectados';
end;
$$;

-- 1b. El mapa táctico se proyecta desde la bitácora
do $$
begin
  assert (select count(*) from sectores where incidente_id = 'inc-demo' and geometria is not null) = 4,
    'las cuatro áreas de sector dibujadas';
  assert (select count(*) from puntos_mapa where incidente_id = 'inc-demo') = 4,
    'Puesto de Comando, Área de Espera, Base y un peligro';
  assert (select count(*) from unidades_en_mapa where incidente_id = 'inc-demo') = 12,
    'quedan en el mapa los nueve carros asignados y los tres de relevo';
  assert (select count(*) from unidades_en_mapa where incidente_id = 'inc-demo' and grifo_id is not null) = 0,
    'al retirarse, los carros dejan sus grifos';
  assert (select estado from grifos where id = 'g-02') = 'baja_presion', 'el estado informado queda en el grifo';
  assert (select estado from grifos where id = 'g-05') = 'operativo', 'el grifo verificado en la escena';
  assert (select estado from grifos where id = 'g-07') = 'danado', 'el estado previo se conserva si nadie informa';
end;
$$;

-- 1c. Terminología SCI: Puesto de Comando, Área de Espera y unidades «en espera»
do $$
begin
  assert (select array_agg(tipo order by tipo) from puntos_mapa where incidente_id = 'inc-demo')
       = array['area_espera', 'base', 'peligro', 'puesto_comando'],
    'las instalaciones usan los nombres del curso SCI';
  assert 'en_espera' = any (enum_range(null::estado_recurso)::text[]), 'existe el estado en espera';
  assert not 'en_concentracion' = any (enum_range(null::estado_recurso)::text[]),
    'el estado antiguo ya no existe';
  assert not exists (
    select 1 from eventos
     where datos ->> 'estado' = 'en_concentracion'
        or datos #>> '{punto,tipo}' in ('puesto_mando', 'concentracion')
  ), 'la bitácora usa solo el vocabulario vigente';
  begin
    insert into puntos_mapa (incidente_id, id, tipo, ubicacion, actualizado)
    values ('inc-demo', 'p-viejo', 'puesto_mando', st_setsrid(st_makepoint(-73.04, -36.82), 4326), now());
    raise exception 'se aceptó un tipo de punto que ya no existe';
  exception when check_violation then null;
  end;
end;
$$;

-- 2. La bitácora es de solo inserción
do $$
begin
  begin
    update eventos set datos = '{}'::jsonb where id = 'ev-0001';
    assert false, 'UPDATE en eventos debió fallar';
  exception when check_violation then null;
  end;
  begin
    delete from eventos where id = 'ev-0001';
    assert false, 'DELETE en eventos debió fallar';
  exception when check_violation then null;
  end;
end;
$$;

-- 3. Reenviar un evento no lo duplica (sincronización sin conexión)
insert into eventos (id, incidente_id, tipo, en, autor, datos)
values ('ev-0001', 'inc-demo', 'NOTA', now(), 'comandante', '{"texto":"duplicado"}')
on conflict (id) do nothing;
do $$
begin
  assert (select count(*) from eventos where id = 'ev-0001') = 1, 'evento duplicado';
  assert (select tipo from eventos where id = 'ev-0001') = 'INCIDENTE_CREADO', 'el original no cambia';
end;
$$;

-- 4. Grifos cercanos con PostGIS: los ocho de la Ciudad Demo están a menos de 300 m
do $$
declare
  codigos text[];
begin
  select array_agg(codigo order by distancia_m) into codigos from grifos_cercanos('inc-demo', 300);
  assert array_length(codigos, 1) = 8, format('grifos a 300 m: %s', codigos);
  assert codigos[1:3] = array['G-02', 'G-04', 'G-01'], format('del más cercano al más lejano: %s', codigos);
  assert (select count(*) from grifos_cercanos('inc-demo', 100)) = 1, 'solo el G-02 a menos de 100 m';
end;
$$;

-- 5. Sector con geometría dibujada en el mapa
insert into eventos (id, incidente_id, tipo, en, autor, datos) values (
  'ev-prueba-geo', 'inc-demo', 'SECTOR_DEFINIDO', now(), 'comandante',
  '{"sector":{"id":"s-e","nombre":"Sector E · Patio","zona":"fria","geometria":{"type":"Polygon","coordinates":[[[-70.747,-33.438],[-70.746,-33.438],[-70.746,-33.437],[-70.747,-33.437],[-70.747,-33.438]]]}}}'
);
do $$
begin
  assert (select st_area(geometria::geography) > 5000 from sectores where id = 's-e'), 'geometría del sector';
end;
$$;

-- 6. Seguridad por filas
insert into cuerpos (id, nombre) values ('cuerpo-otro', 'Otro Cuerpo');
insert into perfiles (usuario_id, cuerpo_id, rol) values
  ('00000000-0000-0000-0000-00000000000a', 'cuerpo-demo', 'comandante'),
  ('00000000-0000-0000-0000-00000000000b', 'cuerpo-demo', 'control_era'),
  ('00000000-0000-0000-0000-00000000000d', 'cuerpo-demo', 'recursos'),
  ('00000000-0000-0000-0000-00000000000c', 'cuerpo-otro', 'comandante');

-- Para probar inserciones se abre un incidente activo
insert into incidentes (id, cuerpo_id, nombre, clave, direccion, inicio)
values ('inc-activo', 'cuerpo-demo', 'Prueba RLS', '10-0-1', 'Calle de prueba 1', now());

set role authenticated;

-- 6a. Un usuario de otro Cuerpo no ve nada del Cuerpo demo
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$
begin
  assert (select count(*) from eventos) = 0, 'otro Cuerpo no debe ver eventos';
  assert (select count(*) from voluntarios) = 0, 'otro Cuerpo no debe ver voluntarios';
end;
$$;

-- 6b. Control de ERA registra ingresos, pero no puede cambiar la fase del incidente
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into eventos (id, incidente_id, tipo, en, autor, datos, registrado_por) values (
  'ev-rls-1', 'inc-activo', 'ERA_REPORTE', now(), 'control_era', '{"ingresoId":"x","presionBar":250}',
  '00000000-0000-0000-0000-00000000000b'
);
do $$
begin
  begin
    insert into eventos (id, incidente_id, tipo, en, autor, datos, registrado_por) values (
      'ev-rls-2', 'inc-activo', 'FASE_CAMBIADA', now(), 'control_era', '{"fase":"cerrado"}',
      '00000000-0000-0000-0000-00000000000b'
    );
    assert false, 'control_era no debe cambiar la fase';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into eventos (id, incidente_id, tipo, en, autor, datos, registrado_por) values (
      'ev-rls-3', 'inc-demo', 'NOTA', now(), 'control_era', '{"texto":"x"}',
      '00000000-0000-0000-0000-00000000000b'
    );
    -- inc-demo está extinguido, no cerrado: la nota es válida
  end;
end;
$$;

-- 6b2. Control de ERA no informa grifos; recursos ubica un carro en el mapa
do $$
begin
  begin
    insert into eventos (id, incidente_id, tipo, en, autor, datos, registrado_por) values (
      'ev-rls-grifo', 'inc-activo', 'GRIFO_ESTADO', now(), 'control_era',
      '{"grifoId":"g-01","estado":"sin_agua"}', '00000000-0000-0000-0000-00000000000b'
    );
    assert false, 'control_era no debe informar grifos';
  exception when insufficient_privilege then null;
  end;
end;
$$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
insert into eventos (id, incidente_id, tipo, en, autor, datos, registrado_por) values (
  'ev-rls-llego', 'inc-activo', 'UNIDAD_LLEGO', now(), 'recursos',
  '{"unidadId":"u-b1","dotacion":[]}', '00000000-0000-0000-0000-00000000000d'
);
insert into eventos (id, incidente_id, tipo, en, autor, datos, registrado_por) values (
  'ev-rls-ubicar', 'inc-activo', 'UNIDAD_UBICADA', now(), 'recursos',
  '{"unidadId":"u-b1","ubicacion":{"lat":-36.82,"lng":-73.044},"grifoId":"g-01"}',
  '00000000-0000-0000-0000-00000000000d'
);
do $$
begin
  assert (select grifo_id from unidades_en_mapa where incidente_id = 'inc-activo' and unidad_id = 'u-b1') = 'g-01',
    'recursos ubica el carro y lo conecta a un grifo';
end;
$$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';

-- 6b3. Nadie cambia el mapa sin registrar un evento, ni siquiera recalculándolo a mano
do $$
begin
  begin
    perform recalcular_unidad_en_mapa('inc-activo', 'u-b1');
    assert false, 'un usuario no puede recalcular el mapa por su cuenta';
  exception when insufficient_privilege then null;
  end;
  update unidades_en_mapa set grifo_id = null where incidente_id = 'inc-activo';
  assert (select grifo_id from unidades_en_mapa where incidente_id = 'inc-activo' and unidad_id = 'u-b1') = 'g-01',
    'un usuario no puede soltar un grifo escribiendo en la tabla';
end;
$$;

-- 6c. Nadie registra eventos a nombre de otro usuario
do $$
begin
  begin
    insert into eventos (id, incidente_id, tipo, en, autor, datos, registrado_por) values (
      'ev-rls-4', 'inc-activo', 'NOTA', now(), 'control_era', '{"texto":"suplantación"}',
      '00000000-0000-0000-0000-00000000000a'
    );
    assert false, 'no se puede registrar a nombre de otro';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- 6d. El comandante define un sector (proyección) y cierra el incidente; después nadie puede agregar eventos
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into eventos (id, incidente_id, tipo, en, autor, datos, registrado_por) values (
  'ev-rls-sector', 'inc-activo', 'SECTOR_DEFINIDO', now(), 'comandante',
  '{"sector":{"id":"s-1","nombre":"Sector 1","zona":"caliente"}}', '00000000-0000-0000-0000-00000000000a'
);
do $$
begin
  assert (select count(*) from sectores where incidente_id = 'inc-activo') = 1, 'proyección de sector creada por el comandante';
end;
$$;
insert into eventos (id, incidente_id, tipo, en, autor, datos, registrado_por) values (
  'ev-rls-5', 'inc-activo', 'FASE_CAMBIADA', now(), 'comandante', '{"fase":"cerrado"}',
  '00000000-0000-0000-0000-00000000000a'
);
do $$
begin
  begin
    insert into eventos (id, incidente_id, tipo, en, autor, datos, registrado_por) values (
      'ev-rls-6', 'inc-activo', 'NOTA', now(), 'comandante', '{"texto":"tarde"}',
      '00000000-0000-0000-0000-00000000000a'
    );
    assert false, 'un incidente cerrado no acepta eventos';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
select 'Esquema SIGCI: todas las pruebas pasaron' as resultado;
