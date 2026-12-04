import type { NivelERA, Severidad } from '@sigci/core';
import {
  CircleCheck,
  Clock,
  Info,
  LogOut,
  OctagonAlert,
  Siren,
  TriangleAlert,
  Activity,
  type LucideIcon,
} from 'lucide-react';

/** Tono visual de un estado. El color nunca va solo: siempre lo acompañan ícono y texto. */
export type Tono = 'critico' | 'serio' | 'aviso' | 'bien' | 'neutro';

export function cx(...clases: (string | false | null | undefined)[]): string {
  return clases.filter(Boolean).join(' ');
}

export const COLOR_TONO: Record<Tono, string> = {
  critico: 'var(--color-critico)',
  serio: 'var(--color-serio)',
  aviso: 'var(--color-aviso)',
  bien: 'var(--color-bien)',
  neutro: 'var(--color-tinta-3)',
};

export const TINTE_TONO: Record<Tono, string> = {
  critico: 'tinte-critico',
  serio: 'tinte-serio',
  aviso: 'tinte-aviso',
  bien: 'tinte-bien',
  neutro: 'bg-pizarra',
};

export const NIVEL_ERA: Record<NivelERA, { etiqueta: string; tono: Tono; Icono: LucideIcon }> = {
  normal: { etiqueta: 'Trabajando', tono: 'bien', Icono: Activity },
  proximo_retorno: { etiqueta: 'Sale pronto', tono: 'aviso', Icono: Clock },
  retorno: { etiqueta: 'Debe salir', tono: 'serio', Icono: LogOut },
  reserva: { etiqueta: 'En reserva', tono: 'critico', Icono: OctagonAlert },
  excedido: { etiqueta: 'Aire excedido', tono: 'critico', Icono: Siren },
  emergencia: { etiqueta: 'Emergencia', tono: 'critico', Icono: Siren },
  fuera: { etiqueta: 'Fuera', tono: 'neutro', Icono: CircleCheck },
};

export const PESO_NIVEL: Record<NivelERA, number> = {
  emergencia: 0,
  excedido: 1,
  reserva: 2,
  retorno: 3,
  proximo_retorno: 4,
  normal: 5,
  fuera: 6,
};

export const SEVERIDAD: Record<Severidad, { etiqueta: string; tono: Tono; Icono: LucideIcon }> = {
  critica: { etiqueta: 'Crítica', tono: 'critico', Icono: OctagonAlert },
  atencion: { etiqueta: 'Atención', tono: 'aviso', Icono: TriangleAlert },
  info: { etiqueta: 'Información', tono: 'neutro', Icono: Info },
};

export function Insignia({
  tono,
  Icono,
  children,
  className,
}: {
  tono: Tono;
  Icono?: LucideIcon;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-[5px] border px-2 py-0.5 text-[0.8125rem] font-semibold whitespace-nowrap text-tinta',
        TINTE_TONO[tono],
        className,
      )}
      style={{ borderColor: `color-mix(in oklab, ${COLOR_TONO[tono]} 45%, white)` }}
    >
      {Icono ? (
        <Icono
          aria-hidden
          size={15}
          strokeWidth={2.4}
          style={{ color: tono === 'aviso' ? 'var(--color-tinta)' : COLOR_TONO[tono] }}
        />
      ) : null}
      {children}
    </span>
  );
}

/** Medidor de aire: el relleno lleva la severidad y el riel es un tono claro del mismo color. */
export function MedidorAire({
  fraccion,
  tono,
  etiqueta,
}: {
  fraccion: number;
  tono: Tono;
  etiqueta: string;
}) {
  const porcentaje = Math.round(Math.max(0, Math.min(1, fraccion)) * 100);
  const color = COLOR_TONO[tono];
  return (
    <div
      role="meter"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={porcentaje}
      aria-valuetext={`${porcentaje} % del aire útil`}
      className="h-2 w-full overflow-hidden rounded-full"
      style={{ background: `color-mix(in oklab, ${color} 22%, white)` }}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${porcentaje}%`, background: color }}
      />
    </div>
  );
}
