'use client';

import {
  buscarVoluntario,
  formatearDuracion,
  formatearHora,
  nombreClave,
  type FaseIncidente,
} from '@sigci/core';
import Link from 'next/link';
import type { Simulacion } from '@/lib/useSimulacion';
import { Insignia, type Tono } from '@/components/ui/estado';

const FASE: Record<FaseIncidente, { etiqueta: string; tono: Tono }> = {
  activo: { etiqueta: 'Activo', tono: 'serio' },
  controlado: { etiqueta: 'Controlado', tono: 'aviso' },
  extinguido: { etiqueta: 'Extinguido', tono: 'bien' },
  cerrado: { etiqueta: 'Cerrado', tono: 'neutro' },
};

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-[0.8125rem] text-tinta-2">{etiqueta}</dt>
      <dd className="min-w-0 font-semibold">{children}</dd>
    </div>
  );
}

export function Encabezado({ sim }: { sim: Simulacion }) {
  const { estado, resumen, ahora } = sim;
  const inc = estado.incidente;
  const ci = resumen.mando
    ? buscarVoluntario(estado.catalogo, resumen.mando.voluntarioId)
    : undefined;
  const fase = inc ? FASE[inc.fase] : undefined;

  return (
    <header className="border-b border-linea bg-tarjeta">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3 lg:px-6">
        <Link
          href="/"
          className="rotulo text-[1.75rem] font-bold tracking-wide text-marcador"
          aria-label="SIGCI, ir al inicio"
        >
          SIGCI
        </Link>

        {inc ? (
          <div className="flex min-w-[min(100%,18rem)] flex-1 items-center gap-3">
            <span
              className="rotulo cifras shrink-0 rounded-md bg-tinta px-2.5 py-1.5 text-[1.375rem] font-bold text-white"
              title={nombreClave(inc.clave)}
            >
              {inc.clave}
            </span>
            <div className="min-w-0">
              <h1 className="rotulo text-[1.625rem] font-semibold lg:truncate">{inc.nombre}</h1>
              <p className="text-sm text-tinta-2 lg:truncate">{inc.direccion}</p>
            </div>
          </div>
        ) : (
          <h1 className="rotulo flex-1 text-[1.625rem] font-semibold">Esperando la alarma</h1>
        )}

        <dl className="grid grid-cols-2 gap-x-8 gap-y-2 sm:flex sm:flex-wrap sm:items-start">
          <Dato etiqueta="Comandante del Incidente">
            {ci ? (
              <span>
                {ci.nombre} <span className="font-normal text-tinta-2">{ci.cargo}</span>
              </span>
            ) : (
              <span className="text-critico-fuerte">Sin asignar</span>
            )}
          </Dato>
          <Dato etiqueta="Periodo operacional">
            {resumen.periodo
              ? `${resumen.periodo.numero}, hasta las ${formatearHora(resumen.periodo.fin)}`
              : 'Sin iniciar'}
          </Dato>
          <Dato etiqueta="Desde la alarma">
            <span className="cifras">{formatearDuracion(resumen.minutosTranscurridos)}</span>
          </Dato>
          <Dato etiqueta="Hora">
            <span className="cifras">{formatearHora(ahora)}</span>
          </Dato>
          {fase ? (
            <Dato etiqueta="Fase">
              <Insignia tono={fase.tono}>{fase.etiqueta}</Insignia>
            </Dato>
          ) : null}
        </dl>
      </div>
    </header>
  );
}
