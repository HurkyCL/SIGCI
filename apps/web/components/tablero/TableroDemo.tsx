'use client';

import { factoresActivos, type Alerta } from '@sigci/core';
import { useEffect, useMemo, useState } from 'react';
import { useSimulacion } from '@/lib/useSimulacion';
import { cx } from '@/components/ui/estado';
import { BarraDemo } from './BarraDemo';
import { Encabezado } from './Encabezado';
import { InformeImpresion } from './InformeImpresion';
import { PanelAlertas } from './PanelAlertas';
import { VistaBitacora } from './VistaBitacora';
import { VistaControlERA } from './VistaControlERA';
import { VistaFactores } from './VistaFactores';
import { VistaMando } from './VistaMando';
import { VistaRecursos } from './VistaRecursos';
import { VistaTablero } from './VistaTablero';

type Vista = 'tablero' | 'mando' | 'era' | 'recursos' | 'factores' | 'bitacora';

export function TableroDemo() {
  const sim = useSimulacion();
  const [vista, setVista] = useState<Vista>('tablero');
  const [foco, setFoco] = useState<string>();

  useEffect(() => {
    if (!foco) return;
    const id = window.setTimeout(() => setFoco(undefined), 4000);
    return () => window.clearTimeout(id);
  }, [foco]);

  const equiposDentro = useMemo(
    () => new Set(sim.estado.ingresosERA.filter((i) => !i.salida).map((i) => i.equipo)).size,
    [sim.estado],
  );

  const pestanas: { id: Vista; etiqueta: string; cuenta?: number }[] = [
    { id: 'tablero', etiqueta: 'Tablero' },
    { id: 'mando', etiqueta: 'Mando' },
    { id: 'era', etiqueta: 'Control de ERA', cuenta: equiposDentro },
    { id: 'recursos', etiqueta: 'Recursos', cuenta: sim.resumen.unidadesEnEscena },
    { id: 'factores', etiqueta: 'Factores', cuenta: factoresActivos(sim.estado).length },
    { id: 'bitacora', etiqueta: 'Bitácora' },
  ];

  const elegirAlerta = (a: Alerta) => {
    const ref = a.referencia;
    if (ref?.tipo === 'ingreso_era') {
      const ingreso = sim.estado.ingresosERA.find((i) => i.id === ref.id);
      if (!ingreso) return;
      setVista('era');
      setFoco(ingreso.equipo);
      window.requestAnimationFrame(() =>
        document
          .getElementById(`equipo-${ingreso.equipo}`)
          ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
      );
    } else if (ref?.tipo === 'factor') setVista('factores');
    else if (ref?.tipo === 'personal') setVista('recursos');
    else if (a.tipo === 'era_proximo_retorno') setVista('era');
    else if (a.tipo === 'sin_reserva') setVista('recursos');
    else setVista('mando');
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <BarraDemo sim={sim} />
      <Encabezado sim={sim} />
      <div className="grid flex-1 lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] print:block">
        <div className="lg:sticky lg:top-0 lg:h-dvh lg:min-h-0 print:hidden">
          <PanelAlertas alertas={sim.alertas} ahora={sim.ahora} alElegir={elegirAlerta} />
        </div>
        <main className="min-w-0 px-4 py-5 lg:px-6 print:hidden">
          <div
            role="tablist"
            aria-label="Vistas del incidente"
            className="mb-5 flex gap-1 overflow-x-auto border-b border-linea"
          >
            {pestanas.map((p) => (
              <button
                key={p.id}
                id={`pestana-${p.id}`}
                type="button"
                role="tab"
                aria-selected={vista === p.id}
                aria-controls={`panel-${p.id}`}
                onClick={() => setVista(p.id)}
                className={cx(
                  '-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-[3px] px-3 text-[0.9375rem] font-semibold',
                  vista === p.id
                    ? 'border-marcador text-tinta'
                    : 'border-transparent text-tinta-2 hover:text-tinta',
                )}
              >
                {p.etiqueta}
                {p.cuenta !== undefined ? (
                  <span className="cifras rounded-full bg-pizarra px-2 py-0.5 text-[0.8125rem] text-tinta-2">
                    {p.cuenta}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`panel-${vista}`} aria-labelledby={`pestana-${vista}`}>
            {vista === 'tablero' ? <VistaTablero sim={sim} foco={foco} /> : null}
            {vista === 'mando' ? <VistaMando sim={sim} /> : null}
            {vista === 'era' ? <VistaControlERA sim={sim} foco={foco} /> : null}
            {vista === 'recursos' ? <VistaRecursos sim={sim} /> : null}
            {vista === 'factores' ? <VistaFactores sim={sim} /> : null}
            {vista === 'bitacora' ? <VistaBitacora sim={sim} /> : null}
          </div>
        </main>
      </div>
      <InformeImpresion sim={sim} />
    </div>
  );
}
