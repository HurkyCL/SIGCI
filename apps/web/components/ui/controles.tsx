import { cloneElement, useId } from 'react';
import { cx } from './estado';

export function Boton({
  variante = 'secundario',
  className,
  ...props
}: React.ComponentProps<'button'> & {
  variante?: 'primario' | 'secundario' | 'peligro' | 'fantasma';
}) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md px-3.5 text-[0.9375rem] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45',
        variante === 'primario' && 'bg-marcador text-white hover:bg-[#183f72]',
        variante === 'secundario' && 'border border-linea bg-tarjeta text-tinta hover:bg-pizarra',
        variante === 'peligro' && 'bg-critico-fuerte text-white hover:bg-[#9e2122]',
        variante === 'fantasma' && 'text-marcador hover:bg-marcador-suave',
        className,
      )}
    />
  );
}

/**
 * Etiqueta + control. La etiqueta se asocia por id (no envolviendo al control) para que el nombre
 * accesible sea solo la etiqueta, y la ayuda queda como descripción del control.
 */
export function Campo({
  etiqueta,
  ayuda,
  children,
  className,
}: {
  etiqueta: string;
  ayuda?: string;
  children: React.ReactElement<{ id?: string; 'aria-describedby'?: string }>;
  className?: string;
}) {
  const id = useId();
  const idAyuda = `${id}-ayuda`;
  return (
    <div className={cx('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-tinta-2">
        {etiqueta}
      </label>
      {cloneElement(children, { id, ...(ayuda ? { 'aria-describedby': idAyuda } : {}) })}
      {ayuda ? (
        <span id={idAyuda} className="text-[0.8125rem] text-tinta-3">
          {ayuda}
        </span>
      ) : null}
    </div>
  );
}

const ENTRADA =
  'min-h-10 w-full rounded-md border border-linea bg-tarjeta px-3 text-[0.9375rem] text-tinta placeholder:text-tinta-3 focus:border-marcador focus:outline-none';

export function Entrada(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(ENTRADA, props.className)} />;
}

export function AreaTexto(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea {...props} className={cx(ENTRADA, 'min-h-24 py-2 leading-snug', props.className)} />
  );
}

export function Selector(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(ENTRADA, 'pr-8', props.className)} />;
}

/** Grupo de opciones excluyentes con aspecto de botones (radio accesible). */
export function Segmentado<T extends string>({
  nombre,
  opciones,
  valor,
  alCambiar,
}: {
  nombre: string;
  opciones: { valor: T; etiqueta: string }[];
  valor: T;
  alCambiar: (v: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={nombre}
      className="inline-flex max-w-full flex-wrap rounded-md border border-linea bg-tarjeta p-0.5"
    >
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={valor === o.valor}
          onClick={() => alCambiar(o.valor)}
          className={cx(
            'min-h-9 rounded-[5px] px-3 text-sm font-semibold transition-colors',
            valor === o.valor ? 'bg-tinta text-white' : 'text-tinta-2 hover:bg-pizarra',
          )}
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
  );
}

export function Seccion({
  titulo,
  descripcion,
  acciones,
  children,
  className,
}: {
  titulo: string;
  descripcion?: React.ReactNode;
  acciones?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('flex flex-col gap-3', className)}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="rotulo text-[1.5rem] font-semibold">{titulo}</h2>
          {descripcion ? (
            <p className="max-w-[70ch] text-[0.9375rem] text-tinta-2">{descripcion}</p>
          ) : null}
        </div>
        {acciones}
      </div>
      {children}
    </section>
  );
}
