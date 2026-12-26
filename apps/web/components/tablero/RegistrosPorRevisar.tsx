import { formatearHora, type Aviso } from '@sigci/core';
import { TriangleAlert } from 'lucide-react';
import { ETIQUETA_AUTOR } from './autores';

const VISIBLES = 10;

/** Registros que llegaron dañados o no calzan con los demás, del más reciente al más antiguo. */
export function RegistrosPorRevisar({ avisos }: { avisos: readonly Aviso[] }) {
  if (avisos.length === 0) return null;
  const recientes = avisos.slice(-VISIBLES).reverse();

  return (
    <section
      aria-labelledby="registros-por-revisar"
      className="tinte-aviso flex flex-col gap-3 rounded-md border border-linea px-4 py-4"
    >
      <div className="flex gap-3">
        <TriangleAlert aria-hidden size={22} strokeWidth={2.4} className="mt-0.5 shrink-0" />
        <div>
          <h3 id="registros-por-revisar" className="font-semibold">
            {avisos.length} {avisos.length === 1 ? 'registro' : 'registros'} por revisar
          </h3>
          <p className="max-w-[75ch] text-[0.9375rem] text-tinta-2">
            Algo no calza con lo ya registrado o llegó con datos dañados, así que el tablero no lo
            muestra, o lo muestra solo en parte. Nada se perdió: confirma qué pasó y, si hace falta,
            registra la corrección.
          </p>
        </div>
      </div>
      <ul className="flex flex-col">
        {recientes.map((a, i) => (
          <li
            key={`${a.eventoId}-${i}`}
            className="grid grid-cols-[4rem_1fr] gap-x-3 border-t border-linea py-2.5"
          >
            <time className="rotulo cifras pt-0.5 text-[1.125rem] font-semibold">
              {formatearHora(a.en)}
            </time>
            <div>
              <p className="font-semibold">{a.registro}</p>
              <p className="text-sm">{a.motivo}</p>
              <p className="text-sm text-tinta-2">Lo registró: {ETIQUETA_AUTOR[a.autor]}</p>
            </div>
          </li>
        ))}
      </ul>
      {avisos.length > VISIBLES ? (
        <p className="text-sm text-tinta-2">
          Se muestran los {VISIBLES} más recientes. El informe impreso incluye todos.
        </p>
      ) : null}
    </section>
  );
}
