-- SIGCI · Terminología del Sistema de Comando de Incidentes (SCI)
--
-- El mapa usa los nombres de las instalaciones del curso SCI de Bomberos de Chile:
--   · «En concentración» pasa a «En espera», por el Área de Espera (E).
--   · El puesto de mando pasa a Puesto de Comando (PC).
--   · Se suman el Área de Concentración de Víctimas (ACV), la Base (B) y los helipuntos (H1, H2…).
--
-- La bitácora es de solo inserción, pero sus datos tienen que usar el vocabulario vigente para
-- poder proyectarse de nuevo. Esta migración los reescribe una sola vez, dentro de su propia
-- transacción, con el bloqueo de la bitácora desactivado solo mientras dura.

begin;

-- Estado de recursos: el valor se renombra en el tipo y en todas las filas que lo usan.
alter type estado_recurso rename value 'en_concentracion' to 'en_espera';

-- Puntos del mapa: instalaciones SCI, accesos y peligros.
alter table puntos_mapa drop constraint puntos_mapa_tipo_check;
update puntos_mapa set tipo = 'puesto_comando' where tipo = 'puesto_mando';
update puntos_mapa set tipo = 'area_espera' where tipo = 'concentracion';
alter table puntos_mapa add constraint puntos_mapa_tipo_check check (
  tipo in ('puesto_comando', 'area_espera', 'acv', 'base', 'helipunto', 'acceso', 'peligro')
);

-- Bitácora: los eventos ya registrados pasan al vocabulario nuevo. Solo cambian los valores
-- renombrados; la hora, el autor y el orden de cada evento quedan intactos.
alter table eventos disable trigger eventos_solo_insercion;

update eventos
   set datos = jsonb_set(datos, '{estado}', '"en_espera"')
 where tipo in ('UNIDAD_ESTADO', 'PERSONAL_ESTADO')
   and datos ->> 'estado' = 'en_concentracion';

update eventos
   set datos = jsonb_set(
         datos,
         '{punto,tipo}',
         to_jsonb(case datos #>> '{punto,tipo}' when 'puesto_mando' then 'puesto_comando'
                                                 else 'area_espera' end)
       )
 where tipo = 'PUNTO_MARCADO'
   and datos #>> '{punto,tipo}' in ('puesto_mando', 'concentracion');

alter table eventos enable trigger eventos_solo_insercion;

commit;
