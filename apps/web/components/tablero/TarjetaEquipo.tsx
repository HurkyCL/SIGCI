'use client';

import {
  buscarCompania,
  buscarVoluntario,
  etiquetaCompania,
  formatearDuracion,
  formatearHora,
  minutosEntre,
  type Catalogo,
  type Instante,
} from '@sigci/core';
import { RadioTower } from 'lucide-react';
import type { EquipoDentro, MiembroEvaluado } from '@/lib/equipos';
import { COLOR_TONO, Insignia, MedidorAire, NIVEL_ERA, cx } from '@/components/ui/estado';

function nombreCorto(
  catalogo: Catalogo,
  voluntarioId: string,
): { nombre: string; compania: string } {
  const v = buscarVoluntario(catalogo, voluntarioId);
  const c = v ? buscarCompania(catalogo, v.companiaId) : undefined;
  return { nombre: v?.nombre ?? voluntarioId, compania: c ? etiquetaCompania(c) : '' };
}

export function FilaMiembro({
  miembro,
  catalogo,
  acciones,
}: {
  miembro: MiembroEvaluado;
  catalogo: Catalogo;
  acciones?: React.ReactNode;
}) {
  const { ingreso, ev } = miembro;
  const { nombre, compania } = nombreCorto(catalogo, ingreso.voluntarioId);
  const nivel = NIVEL_ERA[ev.nivel];
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate font-semibold">
          {nombre} <span className="font-normal text-tinta-2">{compania}</span>
        </span>
        <span className="rotulo cifras shrink-0 text-[1.25rem] font-semibold">
          {Math.round(ev.presionEstimadaBar)}
          <span className="ml-0.5 text-[0.9375rem] font-medium text-tinta-2">bar</span>
        </span>
      </div>
      <MedidorAire
        fraccion={ev.fraccionAireUtil}
        tono={nivel.tono}
        etiqueta={`Aire útil restante de ${nombre}`}
      />
      <span className="text-[0.8125rem] text-tinta-2">
        {ingreso.cilindro.corto ?? ingreso.cilindro.nombre},{' '}
        {ev.fuenteConsumo === 'observado'
          ? `consume ${Math.round(ev.consumoLmin)} L/min`
          : `consumo supuesto ${Math.round(ev.consumoLmin)} L/min`}
      </span>
      {acciones ? <div className="-ml-2">{acciones}</div> : null}
    </li>
  );
}

export function TarjetaEquipo({
  equipo,
  catalogo,
  ahora,
  nombreSector,
  resaltado = false,
  accionesMiembro,
}: {
  equipo: EquipoDentro;
  catalogo: Catalogo;
  ahora: Instante;
  nombreSector?: string;
  resaltado?: boolean;
  accionesMiembro?: (m: MiembroEvaluado) => React.ReactNode;
}) {
  const nivel = NIVEL_ERA[equipo.peorNivel];
  const critico = nivel.tono === 'critico';
  const emergencia = equipo.peorNivel === 'emergencia';
  const minutosDentro = minutosEntre(equipo.ingreso, ahora);
  const minutosSinReporte = minutosEntre(equipo.ultimoReporte, ahora);

  let estadoSalida: string;
  if (equipo.peorNivel === 'normal' || equipo.peorNivel === 'proximo_retorno') {
    estadoSalida = `Retorno a las ${formatearHora(equipo.horaRetorno)}, en ${formatearDuracion(equipo.minutosParaRetorno)}`;
  } else if (equipo.peorNivel === 'retorno') {
    estadoSalida = `Retorno vencido hace ${formatearDuracion(-equipo.minutosParaRetorno)}`;
  } else {
    estadoSalida = `Retorno era a las ${formatearHora(equipo.horaRetorno)}`;
  }

  return (
    <article
      id={`equipo-${equipo.codigo}`}
      aria-label={`Equipo ${equipo.codigo}: ${nivel.etiqueta}`}
      className={cx(
        'relative flex flex-col gap-3 overflow-hidden rounded-md border bg-tarjeta py-3 pr-3 pl-4',
        critico ? 'border-critico' : 'border-linea',
        emergencia && 'pulso-emergencia',
        resaltado && 'ring-3 ring-marcador ring-offset-2 ring-offset-pizarra',
      )}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 w-1.5"
        style={{
          background: equipo.peorNivel === 'normal' ? 'var(--color-linea)' : COLOR_TONO[nivel.tono],
        }}
      />
      <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
        <div>
          <h3 className="rotulo text-[1.625rem] font-bold">{equipo.codigo}</h3>
          <p className="text-[0.8125rem] text-tinta-2">
            {nombreSector ? `${nombreSector}, ` : ''}
            {formatearDuracion(minutosDentro)} dentro
          </p>
        </div>
        <Insignia tono={nivel.tono} Icono={nivel.Icono}>
          {nivel.etiqueta}
        </Insignia>
      </header>

      <p className={cx('text-sm font-semibold', critico && 'text-critico-fuerte')}>
        {estadoSalida}
      </p>

      <ul className="flex flex-col gap-3">
        {equipo.miembros.map((m) => (
          <FilaMiembro
            key={m.ingreso.id}
            miembro={m}
            catalogo={catalogo}
            acciones={accionesMiembro?.(m)}
          />
        ))}
      </ul>

      <p
        className={cx(
          'flex items-center gap-1.5 border-t border-linea-suave pt-2 text-[0.8125rem]',
          equipo.sinReporte ? 'font-semibold text-tinta' : 'text-tinta-2',
        )}
      >
        <RadioTower aria-hidden size={14} />
        {equipo.sinReporte
          ? `Sin reporte hace ${formatearDuracion(minutosSinReporte)}: pide presión por radio`
          : equipo.miembros.every((m) => m.ingreso.reportes.length === 0)
            ? `Ingresó a las ${formatearHora(equipo.ingreso)}, aún sin reportes`
            : `Último reporte a las ${formatearHora(equipo.ultimoReporte)}`}
      </p>
    </article>
  );
}
