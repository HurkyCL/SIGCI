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

-- 4. Grifos cercanos con PostGIS (≈ 1 m por cada 0,000009° de latitud)
insert into grifos (id, cuerpo_id, ubicacion, estado, fuente) values
  ('g-cerca', 'cuerpo-demo', st_setsrid(st_makepoint(-70.7461, -33.4372 + 0.00045), 4326)::geography, 'operativo', 'prueba'),
  ('g-medio', 'cuerpo-demo', st_setsrid(st_makepoint(-70.7461, -33.4372 + 0.0018), 4326)::geography, 'baja_presion', 'prueba'),
  ('g-lejos', 'cuerpo-demo', st_setsrid(st_makepoint(-70.7461, -33.4372 + 0.0072), 4326)::geography, 'operativo', 'prueba');
do $$
declare
  ids text[];
begin
  select array_agg(grifo_id order by distancia_m) into ids from grifos_cercanos('inc-demo', 300);
  assert ids = array['g-cerca', 'g-medio'], format('grifos cercanos: %s', ids);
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
