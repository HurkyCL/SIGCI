'use client';

import { formatearDuracion, minutosEntre, type Alerta, type Instante } from '@sigci/core';
import { CircleCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { COLOR_TONO, SEVERIDAD, cx } from '@/components/ui/estado';

function hace(desde: Instante | undefined, ahora: Instante): string | undefined {
  if (desde === undefined) return undefined;
  const m = minutosEntre(desde, ahora);
  if (m < 0) return undefined;
  if (m < 1) return 'recién';
  return `hace ${formatearDuracion(m)}`;
}

/**
 * Texto para lectores de pantalla cuando aparece una alerta crítica nueva (o una alerta sube a
 * crítica). No anuncia las que ya estaban al abrir la página, para no leer todo de golpe.
 */
function useAnuncioCriticas(alertas: Alerta[]): string {
  const vistas = useRef<Set<string> | null>(null);
  const [anuncio, setAnuncio] = useState('');

  useEffect(() => {
    const criticas = alertas.filter((a) => a.severidad === 'critica');
    const clave = (a: Alerta) => `${a.id}:${a.severidad}`;
    if (vistas.current === null) {
      vistas.current = new Set(criticas.map(clave));
      return;
    }
    const nuevas = criticas.filter((a) => !vistas.current!.has(clave(a)));
    for (const a of criticas) vistas.current.add(clave(a));
    if (nuevas.length === 1) setAnuncio(`Alerta crítica: ${nuevas[0]!.titulo}`);
    else if (nuevas.length > 1)
      setAnuncio(
        `${nuevas.length} alertas críticas nuevas: ${nuevas.map((a) => a.titulo).join('. ')}`,
      );
  }, [alertas]);

  return anuncio;
}

export function PanelAlertas({
  alertas,
  ahora,
  alElegir,
}: {
  alertas: Alerta[];
  ahora: Instante;
  alElegir: (a: Alerta) => void;
}) {
  const criticas = alertas.filter((a) => a.severidad === 'critica').length;
  const anuncio = useAnuncioCriticas(alertas);
  const atencion = alertas.filter((a) => a.severidad === 'atencion').length;

  return (
    <aside
      aria-labelledby="titulo-alertas"
      className="flex min-h-0 flex-col border-linea bg-tarjeta lg:border-r print:hidden"
    >
      <div className="flex items-baseline justify-between gap-2 border-b border-linea px-4 py-3">
        <h2 id="titulo-alertas" className="rotulo text-[1.5rem] font-semibold">
          Alertas
        </h2>
        <p className="sr-only" role="alert">
          {anuncio}
        </p>
        <p className="text-sm text-tinta-2" role="status">
          {alertas.length === 0
            ? 'Ninguna'
            : `${criticas} ${criticas === 1 ? 'crítica' : 'críticas'}, ${atencion} de atención`}
        </p>
      </div>

      {alertas.length === 0 ? (
        <div className="flex flex-col items-start gap-2 px-4 py-6 text-tinta-2">
          <CircleCheck aria-hidden size={22} style={{ color: 'var(--color-bien)' }} />
          <p>
            Sin alertas por ahora. Las verás aquí apenas un equipo deba salir o cambie algo en la
            escena.
          </p>
        </div>
      ) : (
        <ol className="flex max-h-[45vh] flex-col overflow-y-auto lg:max-h-none">
          {alertas.map((a) => {
            const sev = SEVERIDAD[a.severidad];
            const critica = a.severidad === 'critica';
            const tiempo = hace(a.desde, ahora);
            return (
              <li key={a.id} className="border-b border-linea-suave">
                <button
                  type="button"
                  onClick={() => alElegir(a)}
                  className={cx(
                    'grid w-full grid-cols-[2.25rem_1fr] gap-3 px-4 py-3 text-left hover:bg-pizarra',
                    critica &&
                      'tinte-critico hover:bg-[color-mix(in_oklab,var(--color-critico)_16%,white)]',
                  )}
                >
                  <span
                    className="grid size-9 place-items-center rounded-md"
                    style={{
                      background: critica
                        ? 'var(--color-critico-fuerte)'
                        : `color-mix(in oklab, ${COLOR_TONO[sev.tono]} 22%, white)`,
                    }}
                  >
                    <sev.Icono
                      aria-hidden
                      size={19}
                      strokeWidth={2.4}
                      style={{
                        color: critica
                          ? 'white'
                          : sev.tono === 'aviso'
                            ? 'var(--color-tinta)'
                            : 'var(--color-tinta-2)',
                      }}
                    />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="sr-only">{sev.etiqueta}:</span>
                    <span
                      className={cx('leading-snug font-semibold', critica && 'text-critico-fuerte')}
                    >
                      {a.titulo}
                    </span>
                    <span className="text-[0.875rem] leading-snug text-tinta-2">{a.detalle}</span>
                    {tiempo ? (
                      <span className="text-[0.8125rem] text-tinta-3">{tiempo}</span>
                    ) : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </aside>
  );
}
