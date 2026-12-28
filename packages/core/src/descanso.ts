import { CONFIG_POR_DEFECTO, type ConfigOperativa } from './config';
import { minutosEntre } from './tiempo';
import type { Cilindro, Instante, PersonalEnIncidente } from './tipos';

/**
 * Descanso (rehabilitación) del personal que trabaja con ERA.
 *
 * La regla cuenta los minutos nominales de los cilindros usados y no su número, porque uno de 60
 * exige más que uno de 30. Con el valor por defecto, 45 minutos, pide descansar después de un
 * cilindro de 45 o de 60, o de dos de 30, como NFPA 1584. Esa norma también pide descansar tras 40
 * minutos de trabajo intenso sin ERA, algo que SIGCI no mide.
 */

/** Consumo con que se define la duración nominal de un cilindro (NIOSH). */
const CONSUMO_NOMINAL_LMIN = 40;

export const minutosNominales = (c: Cilindro): number => c.aireLibreL / CONSUMO_NOMINAL_LMIN;

export interface EvaluacionDescanso {
  /** Cilindros usados desde el último descanso completo. */
  cilindrosSeguidos: number;
  /** Tiempo continuo en escena: desde la llegada o desde el fin del último descanso completo. */
  minutosContinuos: number;
  /** Debe descansar y no lo está haciendo. */
  requiereDescanso: boolean;
  /** Si está descansando, cuánto le falta para completar el mínimo; 0 si ya lo cumplió. */
  faltanMin?: number;
  /** Cuánto duró su último descanso, si volvió antes de completar el mínimo. */
  descansoIncompletoMin?: number;
}

/**
 * Evalúa el descanso de una persona. Un descanso más corto que el mínimo no cuenta: los cilindros y
 * el tiempo continuo siguen sumando. SIGCI lo avisa, pero no impide volver a trabajar: decide el CI.
 */
export function evaluarDescanso(
  p: PersonalEnIncidente,
  ahora: Instante,
  config: ConfigOperativa = CONFIG_POR_DEFECTO,
): EvaluacionDescanso {
  let desde = p.llegada;
  let descansaDesde: Instante | undefined;
  let descansoIncompletoMin: number | undefined;

  for (const cambio of p.historial) {
    if (cambio.estado === 'en_descanso') {
      descansaDesde ??= cambio.en;
      continue;
    }
    if (descansaDesde === undefined) continue;
    const duracion = minutosEntre(descansaDesde, cambio.en);
    const completo = duracion >= config.minutosDescanso;
    if (completo) desde = cambio.en;
    descansoIncompletoMin = completo ? undefined : duracion;
    descansaDesde = undefined;
  }

  const descansando = descansaDesde !== undefined;
  const faltanMin = descansando
    ? Math.max(0, config.minutosDescanso - minutosEntre(descansaDesde!, ahora))
    : undefined;
  const seguidos = faltanMin === 0 ? [] : p.cilindros.filter((c) => c.en >= desde);
  const minutosDeCilindro = seguidos.reduce((suma, c) => suma + c.minutosNominales, 0);

  return {
    cilindrosSeguidos: seguidos.length,
    minutosContinuos: minutosEntre(desde, ahora),
    requiereDescanso: !descansando && minutosDeCilindro >= config.minutosCilindroAntesDeDescanso,
    ...(faltanMin === undefined ? {} : { faltanMin }),
    ...(descansando || descansoIncompletoMin === undefined ? {} : { descansoIncompletoMin }),
  };
}
