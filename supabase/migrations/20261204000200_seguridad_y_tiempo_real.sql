-- SIGCI · Seguridad por filas (RLS) y tiempo real
-- Requiere el esquema `auth` de Supabase (auth.uid()).
--
-- Regla general: cada usuario ve solo los datos de su Cuerpo. Solo se puede agregar eventos a la
-- bitácora, nunca modificarlos. Cada rol registra los tipos de evento que le corresponden.

create function cuerpo_del_usuario() returns text
language sql stable security definer set search_path = public as $$
  select cuerpo_id from perfiles where usuario_id = auth.uid();
$$;

create function rol_del_usuario() returns rol_usuario
language sql stable security definer set search_path = public as $$
  select rol from perfiles where usuario_id = auth.uid();
$$;

alter table cuerpos      enable row level security;
alter table companias    enable row level security;
alter table tipos_unidad enable row level security;
alter table unidades     enable row level security;
alter table voluntarios  enable row level security;
alter table perfiles     enable row level security;
alter table incidentes   enable row level security;
alter table eventos      enable row level security;
alter table sectores     enable row level security;
alter table grifos       enable row level security;

-- Lectura: datos del propio Cuerpo
create policy lectura_cuerpo on cuerpos for select using (id = cuerpo_del_usuario());
create policy lectura_companias on companias for select using (cuerpo_id = cuerpo_del_usuario());
create policy lectura_tipos on tipos_unidad for select using (cuerpo_id = cuerpo_del_usuario());
create policy lectura_unidades on unidades for select using (cuerpo_id = cuerpo_del_usuario());
create policy lectura_voluntarios on voluntarios for select using (cuerpo_id = cuerpo_del_usuario());
create policy lectura_perfil_propio on perfiles for select using (usuario_id = auth.uid());
create policy lectura_incidentes on incidentes for select using (cuerpo_id = cuerpo_del_usuario());
create policy lectura_sectores on sectores for select using (
  exists (select 1 from incidentes i where i.id = incidente_id and i.cuerpo_id = cuerpo_del_usuario())
);
create policy lectura_grifos on grifos for select using (cuerpo_id = cuerpo_del_usuario());
create policy lectura_eventos on eventos for select using (
  exists (select 1 from incidentes i where i.id = incidente_id and i.cuerpo_id = cuerpo_del_usuario())
);

-- Solo el Comandante del Incidente abre incidentes
create policy crear_incidentes on incidentes for insert with check (
  cuerpo_id = cuerpo_del_usuario() and rol_del_usuario() = 'comandante'
);

-- Bitácora: cada rol inserta los eventos de su función, en incidentes de su Cuerpo y a su nombre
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
          'UNIDAD_LLEGO', 'UNIDAD_ESTADO', 'PERSONAL_LLEGO', 'PERSONAL_ESTADO',
          'FACTOR_REGISTRADO', 'FACTOR_RESUELTO', 'NOTA'
        )
        else false
      end
);

-- Estado de grifos: lo actualizan comandante y recursos
create policy actualizar_grifos on grifos for update using (
  cuerpo_id = cuerpo_del_usuario() and rol_del_usuario() in ('comandante', 'recursos')
);

-- Tiempo real: cada tablet recibe los eventos nuevos al instante
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table eventos;
  end if;
end;
$$;
