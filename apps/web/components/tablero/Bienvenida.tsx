'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { Boton } from '@/components/ui/controles';

/**
 * Explicación breve la primera vez que alguien abre la demo. La demo queda en pausa mientras está
 * abierta, para que la pantalla no cambie mientras se lee.
 */
export function Bienvenida({ alCerrar }: { alCerrar: () => void }) {
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    boton.current?.focus();
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') alCerrar();
    };
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, [alCerrar]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-tinta/55 p-4 print:hidden">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bienvenida-titulo"
        aria-describedby="bienvenida-texto"
        className="flex w-full max-w-[34rem] flex-col gap-5 rounded-lg bg-tarjeta p-6 shadow-xl"
      >
        <div className="flex flex-col gap-2">
          <h2 id="bienvenida-titulo" className="rotulo text-[2rem] leading-none font-bold">
            Así se lee el tablero
          </h2>
          <p id="bienvenida-texto" className="text-tinta-2">
            Estás viendo un incendio ficticio en una bodega, en el minuto 50 de seis horas. La demo
            sigue en pausa hasta que cierres esta ventana.
          </p>
        </div>

        <dl className="flex flex-col gap-3">
          <div className="border-l-[3px] border-critico pl-3">
            <dt className="font-semibold">Alertas, a la izquierda</dt>
            <dd className="text-[0.9375rem] text-tinta-2">
              Lo urgente primero. Toca una alerta para ir a donde se resuelve.
            </dd>
          </div>
          <div className="border-l-[3px] border-marcador pl-3">
            <dt className="font-semibold">Pestañas, arriba del contenido</dt>
            <dd className="text-[0.9375rem] text-tinta-2">
              Una por tarea. El CI usa Tablero y Mando; el control de ERA y recursos tienen las
              suyas.
            </dd>
          </div>
          <div className="border-l-[3px] border-tinta pl-3">
            <dt className="font-semibold">Barra oscura, arriba de todo</dt>
            <dd className="text-[0.9375rem] text-tinta-2">
              Controla la demo: pausa, cambia la velocidad o salta a un momento clave.
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap items-center gap-3">
          <Boton ref={boton} variante="primario" onClick={alCerrar}>
            Empezar la demo
          </Boton>
          <Link
            href="/manual"
            className="rounded-md px-3 py-2 font-semibold text-marcador hover:bg-marcador-suave"
          >
            Leer el manual
          </Link>
        </div>
      </div>
    </div>
  );
}
