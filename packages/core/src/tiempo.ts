import type { Instante } from './tipos';

export const MS_POR_MINUTO = 60_000;
export const ZONA_HORARIA = 'America/Santiago';

export const minutosEntre = (desde: Instante, hasta: Instante): number =>
  (hasta - desde) / MS_POR_MINUTO;

export const sumarMinutos = (instante: Instante, minutos: number): Instante =>
  instante + minutos * MS_POR_MINUTO;

/** "45 min", "1 h 05 min", "-3 min". */
export function formatearDuracion(minutos: number): string {
  const signo = minutos < 0 ? '-' : '';
  const total = Math.floor(Math.abs(minutos));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${signo}${m} min`;
  return `${signo}${h} h ${String(m).padStart(2, '0')} min`;
}

/** "14:05" en hora de Chile. */
export function formatearHora(instante: Instante, zonaHoraria: string = ZONA_HORARIA): string {
  return new Intl.DateTimeFormat('es-CL', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: zonaHoraria,
  }).format(instante);
}
