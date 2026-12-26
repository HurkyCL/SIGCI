'use client';

import { TriangleAlert } from 'lucide-react';
import { catchError, type ErrorInfo } from 'next/error';
import { Boton } from './controles';
import { cx } from './estado';

interface PropsFalla {
  /** Qué falló, como sujeto de la frase: «La vista Mapa». */
  nombre: string;
  /** Qué puede hacer la persona mientras tanto. */
  consejo: string;
  className?: string;
}

function AvisoDeFalla({ nombre, consejo, className }: PropsFalla, { reset }: ErrorInfo) {
  return (
    <div
      role="alert"
      className={cx(
        'tinte-aviso flex flex-col items-start gap-3 rounded-md border border-linea px-4 py-4',
        className,
      )}
    >
      <div className="flex gap-3">
        <TriangleAlert aria-hidden size={22} strokeWidth={2.4} className="mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">{nombre} no se pudo mostrar</p>
          <p className="text-[0.9375rem] text-tinta-2">{consejo}</p>
        </div>
      </div>
      {/* `reset` y no `retry`: `retry` vuelve a pedir la página y en terreno puede no haber señal. */}
      <Boton onClick={() => reset()} className="min-h-12">
        Reintentar
      </Boton>
    </div>
  );
}

/**
 * Aísla una parte de la pantalla: si falla al dibujarse, muestra un aviso en su lugar y el resto
 * del tablero sigue funcionando.
 */
export const LimiteDeError = catchError(AvisoDeFalla);
