'use client';

import { formatearHora } from '@sigci/core';
import { Pause, Play } from 'lucide-react';
import Link from 'next/link';
import { MOMENTOS_CLAVE, VELOCIDADES, type Simulacion, type Velocidad } from '@/lib/useSimulacion';
import { cx } from '@/components/ui/estado';

export function BarraDemo({ sim }: { sim: Simulacion }) {
  return (
    <div
      role="region"
      aria-label="Controles de la demo"
      className="bg-tinta text-white print:hidden"
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2 lg:px-6">
        <p className="text-sm text-white/85">
          <strong className="text-white">Demo con datos ficticios.</strong>{' '}
          <span className="hidden 2xl:inline">Tus acciones quedan en la bitácora.</span>
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={sim.alternarReproduccion}
            aria-label={sim.reproduciendo ? 'Pausar la simulación' : 'Reanudar la simulación'}
            className="grid size-9 place-items-center rounded-md bg-white/10 hover:bg-white/20"
          >
            {sim.reproduciendo ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
          </button>
          <div
            role="radiogroup"
            aria-label="Velocidad de la simulación"
            className="flex rounded-md bg-white/10 p-0.5"
          >
            {VELOCIDADES.map((v: Velocidad) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={sim.velocidad === v}
                onClick={() => sim.cambiarVelocidad(v)}
                className={cx(
                  'cifras min-h-8 rounded-[5px] px-2.5 text-sm font-semibold',
                  sim.velocidad === v ? 'bg-white text-tinta' : 'text-white/80 hover:bg-white/10',
                )}
              >
                ×{v}
              </button>
            ))}
          </div>
        </div>

        <label className="flex min-w-[220px] flex-1 items-center gap-3 text-sm lg:max-w-[480px]">
          <span className="sr-only">Avance de la simulación</span>
          <input
            type="range"
            min={0}
            max={sim.duracionMin}
            step={0.5}
            value={sim.minuto}
            onChange={(e) => sim.irA(Number(e.target.value))}
            className="w-full accent-white"
          />
          <span className="cifras shrink-0 text-white/85">
            {formatearHora(sim.ahora)}, minuto {Math.floor(sim.minuto)} de {sim.duracionMin}
          </span>
        </label>

        <label className="flex items-center gap-2 text-sm">
          <span className="text-white/85">Ir a</span>
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) sim.irA(Number(e.target.value));
            }}
            className="min-h-9 w-48 rounded-md border border-white/25 bg-tinta px-2 text-white"
          >
            <option value="">un momento clave</option>
            {MOMENTOS_CLAVE.map((m) => (
              <option key={m.minuto} value={m.minuto}>
                {m.nombre}
              </option>
            ))}
          </select>
        </label>
        <Link
          href="/manual"
          className="ml-auto rounded-md px-2.5 py-1.5 text-sm font-semibold text-white hover:bg-white/10"
        >
          Manual de uso
        </Link>
      </div>
    </div>
  );
}
