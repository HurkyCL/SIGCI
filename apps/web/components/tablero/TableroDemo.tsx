'use client';

import { factoresActivos, type Alerta } from '@sigci/core';
import { TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSimulacion } from '@/lib/useSimulacion';
import { cx } from '@/components/ui/estado';
import { LimiteDeError } from '@/components/ui/LimiteDeError';
import { BarraDemo } from './BarraDemo';
import { Bienvenida } from './Bienvenida';
import { Encabezado } from './Encabezado';
import { InformeImpresion } from './InformeImpresion';
import { PanelAlertas } from './PanelAlertas';
import { VistaBitacora } from './VistaBitacora';
import { VistaControlERA } from './VistaControlERA';
import { VistaFactores } from './VistaFactores';
import { VistaMando } from './VistaMando';
import { VistaMapa } from './VistaMapa';
import type { Seleccion } from '@/components/mapa/MapaTactico';
import { VistaRecursos } from './VistaRecursos';
import { VistaTablero } from './VistaTablero';

const VISTAS = ['tablero', 'mapa', 'mando', 'era', 'recursos', 'factores', 'bitacora'] as const;
type Vista = (typeof VISTAS)[number];

/** Para qué sirve cada vista y quién la usa, en una línea. Enlaza a su sección del manual. */
const DESCRIPCION: Record<Vista, { texto: string; ancla: string }> = {
  tablero: {
    texto:
      'La escena completa de un vistazo: quién está bajo ERA y cada sector con sus carros y equipos. Es la vista del CI.',
    ancla: 'tablero',
  },
  mapa: {
    texto:
      'La escena en planta: sectores, carros, grifos y puntos clave. Aquí se ubican los carros, se conectan a un grifo y se dibujan los sectores.',
    ancla: 'mapa',
  },
  mando: {
    texto:
      'Quién está a cargo, el periodo operacional con sus objetivos, los sectores y la fase del incidente. La usa el CI.',
    ancla: 'mando',
  },
  era: {
    texto:
      'Ingresos, reportes y salidas de cada equipo, con el aire estimado de cada bombero. La usa el control de ERA.',
    ancla: 'control-de-era',
  },
  recursos: {
    texto:
      'Carros y personal en la escena: estados, asignaciones, descansos y relevos. La usa el encargado de recursos.',
    ancla: 'recursos',
  },
  factores: {
    texto:
      'Lo que cambia la emergencia, desde el clima hasta un lesionado. Cualquier rol puede registrarlos.',
    ancla: 'factores',
  },
  bitacora: {
    texto: 'Todo lo registrado, con hora y autor, y el informe para imprimir.',
    ancla: 'bitácora',
  },
};

const CLAVE_BIENVENIDA = 'sigci:bienvenida-v1';

export function TableroDemo() {
  const sim = useSimulacion();
  const [vista, setVista] = useState<Vista>('tablero');
  const [foco, setFoco] = useState<string>();
  const [focoMapa, setFocoMapa] = useState<Seleccion>();
  const [bienvenida, setBienvenida] = useState(false);
  const { fijarReproduccion } = sim;

  // La bienvenida aparece solo la primera vez; mientras está abierta, la demo queda en pausa.
  useEffect(() => {
    let vista = false;
    try {
      vista = window.localStorage.getItem(CLAVE_BIENVENIDA) !== null;
    } catch {
      vista = false;
    }
    if (!vista) {
      setBienvenida(true);
      fijarReproduccion(false);
    }
  }, [fijarReproduccion]);

  // Enlaces directos: /demo?minuto=58.5&vista=era abre la demo en ese momento y en esa vista.
  useEffect(() => {
    const parametros = new URLSearchParams(window.location.search);
    const minutoPedido = Number(parametros.get('minuto'));
    if (parametros.has('minuto') && Number.isFinite(minutoPedido)) sim.irA(minutoPedido);
    const vistaPedida = parametros.get('vista');
    if (VISTAS.some((v) => v === vistaPedida)) setVista(vistaPedida as Vista);
    // Solo al abrir la página.
  }, []);

  const cerrarBienvenida = useCallback(() => {
    setBienvenida(false);
    fijarReproduccion(true);
    try {
      window.localStorage.setItem(CLAVE_BIENVENIDA, 'vista');
    } catch {
      // Sin almacenamiento disponible, la bienvenida volverá a aparecer: no es grave.
    }
  }, [fijarReproduccion]);

  useEffect(() => {
    if (!foco) return;
    const id = window.setTimeout(() => setFoco(undefined), 4000);
    return () => window.clearTimeout(id);
  }, [foco]);

  const equiposDentro = useMemo(
    () => new Set(sim.estado.ingresosERA.filter((i) => !i.salida).map((i) => i.equipo)).size,
    [sim.estado],
  );

  const pestanas: { id: Vista; etiqueta: string; cuenta?: number; porRevisar?: number }[] = [
    { id: 'tablero', etiqueta: 'Tablero' },
    { id: 'mapa', etiqueta: 'Mapa' },
    { id: 'mando', etiqueta: 'Mando' },
    { id: 'era', etiqueta: 'Control de ERA', cuenta: equiposDentro },
    { id: 'recursos', etiqueta: 'Recursos', cuenta: sim.resumen.unidadesEnEscena },
    { id: 'factores', etiqueta: 'Factores', cuenta: factoresActivos(sim.estado).length },
    { id: 'bitacora', etiqueta: 'Bitácora', porRevisar: sim.estado.avisos.length },
  ];

  const elegirAlerta = (a: Alerta) => {
    const ref = a.referencia;
    if (ref?.tipo === 'ingreso_era') {
      const ingreso = sim.estado.ingresosERA.find((i) => i.id === ref.id);
      if (!ingreso) return;
      setVista('era');
      // Quien ya figura fuera no está en la tarjeta de su equipo.
      setFoco(ingreso.salida ? undefined : ingreso.equipo);
      const destino = ingreso.salida ? `emergencia-${ingreso.id}` : `equipo-${ingreso.equipo}`;
      window.requestAnimationFrame(() =>
        document.getElementById(destino)?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
      );
    } else if (ref?.tipo === 'grifo') {
      setVista('mapa');
      setFocoMapa({ tipo: 'grifo', id: ref.id });
    } else if (ref?.tipo === 'factor') setVista('factores');
    else if (ref?.tipo === 'personal') setVista('recursos');
    else if (a.tipo === 'era_proximo_retorno') setVista('era');
    else if (a.tipo === 'sin_reserva') setVista('recursos');
    else setVista('mando');
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <LimiteDeError nombre="La barra de la demo" consejo="El tablero sigue funcionando.">
        <BarraDemo sim={sim} />
      </LimiteDeError>
      <LimiteDeError
        nombre="El encabezado"
        consejo="Las alertas y las vistas siguen funcionando. Revisa quién está a cargo en Mando."
      >
        <Encabezado sim={sim} />
      </LimiteDeError>
      <div className="grid flex-1 lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] print:block">
        <div className="lg:sticky lg:top-0 lg:h-dvh lg:min-h-0 print:hidden">
          <LimiteDeError
            nombre="El panel de alertas"
            consejo="No confíes en que verás una alerta nueva: vigila a los equipos en Control de ERA."
            className="m-4"
          >
            <PanelAlertas alertas={sim.alertas} ahora={sim.ahora} alElegir={elegirAlerta} />
          </LimiteDeError>
        </div>
        <main className="min-w-0 px-4 py-5 lg:px-6 print:hidden">
          {/* relative: sin él, el texto oculto de una pestaña fuera de pantalla ensancha la página. */}
          <div
            role="tablist"
            aria-label="Vistas del incidente"
            className="relative mb-3 flex gap-1 overflow-x-auto border-b border-linea"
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
                {p.porRevisar ? (
                  <span className="cifras tinte-aviso flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.8125rem] text-tinta">
                    <TriangleAlert aria-hidden size={14} strokeWidth={2.4} />
                    {p.porRevisar}
                    <span className="sr-only"> por revisar</span>
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          <p className="mb-5 max-w-[80ch] text-[0.9375rem] text-tinta-2">
            {DESCRIPCION[vista].texto}{' '}
            <Link
              href={`/manual#${DESCRIPCION[vista].ancla}`}
              className="font-semibold text-marcador hover:underline"
            >
              Ver en el manual
            </Link>
          </p>

          <div role="tabpanel" id={`panel-${vista}`} aria-labelledby={`pestana-${vista}`}>
            {/* La clave descarta el aviso al cambiar de vista: cada una falla por separado. */}
            <LimiteDeError
              key={vista}
              nombre={`La vista ${pestanas.find((p) => p.id === vista)!.etiqueta}`}
              consejo="Las alertas y las demás vistas siguen funcionando."
            >
              {vista === 'tablero' ? <VistaTablero sim={sim} foco={foco} /> : null}
              {vista === 'mapa' ? <VistaMapa sim={sim} foco={focoMapa} /> : null}
              {vista === 'mando' ? <VistaMando sim={sim} /> : null}
              {vista === 'era' ? <VistaControlERA sim={sim} foco={foco} /> : null}
              {vista === 'recursos' ? <VistaRecursos sim={sim} /> : null}
              {vista === 'factores' ? <VistaFactores sim={sim} /> : null}
              {vista === 'bitacora' ? <VistaBitacora sim={sim} /> : null}
            </LimiteDeError>
          </div>
        </main>
      </div>
      {/* El informe dibuja el mapa aunque esté oculto: aislado, si falla no arrastra al tablero. */}
      <LimiteDeError
        nombre="El informe"
        consejo="La bitácora completa sigue en la vista Bitácora."
        className="hidden print:flex"
      >
        <InformeImpresion sim={sim} />
      </LimiteDeError>
      {bienvenida ? <Bienvenida alCerrar={cerrarBienvenida} /> : null}
    </div>
  );
}
