'use client';

import { formatearHora, generarBitacora, type CategoriaBitacora } from '@sigci/core';
import { Printer } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Simulacion } from '@/lib/useSimulacion';
import { Boton, Entrada, Segmentado, Seccion } from '@/components/ui/controles';
import { cx } from '@/components/ui/estado';

type Filtro = 'todo' | CategoriaBitacora;

const ETIQUETA_AUTOR = {
  comandante: 'Comandante',
  control_era: 'Control de ERA',
  recursos: 'Recursos',
  sistema: 'Sistema',
} as const;

/** La clave radial del registro; el significado se lee al pasar el puntero o con lector de pantalla. */
function ClaveRadial({
  codigo,
  significado,
  className,
}: {
  codigo: string;
  significado: string;
  className?: string;
}) {
  return (
    <abbr
      title={significado}
      className={cx(
        'rotulo cifras inline-block rounded-sm border border-linea px-1.5 text-[0.9375rem] leading-snug font-semibold text-tinta-2 no-underline',
        className,
      )}
    >
      {codigo}
      <span className="sr-only">: {significado}.</span>
    </abbr>
  );
}

export function VistaBitacora({ sim }: { sim: Simulacion }) {
  const [filtro, setFiltro] = useState<Filtro>('todo');
  const [nota, setNota] = useState('');
  const entradas = useMemo(() => generarBitacora(sim.estado), [sim.estado]);
  const visibles = entradas.filter((e) => filtro === 'todo' || e.categoria === filtro).reverse();
  const inconsistencias = sim.estado.inconsistencias;

  return (
    <div className="flex flex-col gap-5">
      <Seccion
        titulo="Bitácora"
        descripcion={`${entradas.length} registros. Nada se borra ni se edita: las correcciones se agregan como registros nuevos, con hora y autor. Los ingresos, reportes y salidas de un mismo equipo se muestran juntos, y junto a cada registro aparece su clave radial cuando tiene una.`}
        acciones={
          <Boton variante="secundario" onClick={() => window.print()}>
            <Printer aria-hidden size={17} />
            Imprimir informe
          </Boton>
        }
      >
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!nota.trim()) return;
            sim.registrar('NOTA', 'comandante', { texto: nota.trim() });
            setNota('');
          }}
        >
          <Entrada
            value={nota}
            aria-label="Nota para la bitácora"
            placeholder="Agrega una nota: una orden, una comunicación, una decisión"
            onChange={(e) => setNota(e.target.value)}
            className="max-w-[60ch] flex-1"
          />
          <Boton type="submit" variante="primario" disabled={!nota.trim()}>
            Agregar nota
          </Boton>
        </form>

        <Segmentado<Filtro>
          nombre="Filtrar bitácora"
          valor={filtro}
          alCambiar={setFiltro}
          opciones={[
            { valor: 'todo', etiqueta: 'Todo' },
            { valor: 'mando', etiqueta: 'Mando' },
            { valor: 'recursos', etiqueta: 'Recursos' },
            { valor: 'era', etiqueta: 'ERA' },
            { valor: 'factor', etiqueta: 'Factores' },
            { valor: 'nota', etiqueta: 'Notas' },
          ]}
        />
      </Seccion>

      {inconsistencias.length > 0 ? (
        <details className="rounded-md border border-linea bg-tarjeta px-4 py-3 text-sm">
          <summary className="cursor-pointer font-semibold">
            {inconsistencias.length}{' '}
            {inconsistencias.length === 1
              ? 'registro no se pudo aplicar'
              : 'registros no se pudieron aplicar'}{' '}
            completo
          </summary>
          <p className="mt-2 text-tinta-2">
            Pasa cuando dos personas registran cosas incompatibles (por ejemplo, una salida que ya
            se había registrado). El sistema los conserva y los informa en vez de descartarlos.
          </p>
          <ul className="mt-2 list-disc pl-5 text-tinta-2">
            {inconsistencias.slice(-8).map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </details>
      ) : null}

      <ol className="flex flex-col">
        {visibles.slice(0, 200).map((e) => (
          <li
            key={e.id}
            className="grid grid-cols-[4rem_1fr] gap-3 border-b border-linea-suave py-2.5 sm:grid-cols-[4rem_7rem_4rem_1fr]"
          >
            <time className="rotulo cifras pt-0.5 text-[1.125rem] font-semibold">
              {formatearHora(e.en)}
            </time>
            <span className="hidden text-[0.8125rem] text-tinta-2 sm:block sm:pt-1">
              {ETIQUETA_AUTOR[e.autor]}
            </span>
            <span className="hidden sm:block">{e.clave ? <ClaveRadial {...e.clave} /> : null}</span>
            <div className="min-w-0">
              <p
                className={cx(
                  'font-semibold',
                  e.titulo.startsWith('EMERGENCIA') && 'text-critico-fuerte',
                )}
              >
                {e.clave ? <ClaveRadial {...e.clave} className="mr-2 sm:hidden" /> : null}
                {e.titulo}
              </p>
              {e.detalle ? <p className="text-sm text-tinta-2">{e.detalle}</p> : null}
            </div>
          </li>
        ))}
      </ol>
      {visibles.length > 200 ? (
        <p className="text-sm text-tinta-2">
          Se muestran los 200 registros más recientes. El informe impreso incluye todos.
        </p>
      ) : null}
    </div>
  );
}
