import type { ConfigOperativa } from './config';
import { MS_POR_MINUTO, minutosEntre } from './tiempo';
import type { Cilindro, IngresoERA, Instante, LecturaPresion } from './tipos';

/**
 * Cálculo de aire para el control de ERA.
 *
 * Modelo: el aire disponible a presión atmosférica es proporcional a la presión del cilindro
 * (aproximación de gas ideal, suficiente para estimar tiempos en escena).
 *   volumen de agua (L) = aire libre (L) / presión nominal (bar)
 *   aire útil (L)       = (presión actual − reserva) × volumen de agua
 *   minutos             = aire útil / consumo (L/min)
 */

export const volumenAguaL = (c: Cilindro): number => c.aireLibreL / c.presionNominalBar;

export const aireUtilL = (c: Cilindro, presionBar: number): number =>
  Math.max(0, presionBar - c.reservaBar) * volumenAguaL(c);

export function minutosHastaReserva(c: Cilindro, presionBar: number, consumoLmin: number): number {
  if (consumoLmin <= 0) return Number.POSITIVE_INFINITY;
  return aireUtilL(c, presionBar) / consumoLmin;
}

/** Presión a la que el equipo debe iniciar la salida. */
export function presionDeRetorno(
  c: Cilindro,
  presionIngresoBar: number,
  fraccionAireParaSalida: number,
): number {
  const util = Math.max(0, presionIngresoBar - c.reservaBar);
  return c.reservaBar + util * fraccionAireParaSalida;
}

/** Consumo real entre dos lecturas, o undefined si no hay datos suficientes. */
export function consumoObservadoLmin(
  c: Cilindro,
  desde: LecturaPresion,
  hasta: LecturaPresion,
): number | undefined {
  const minutos = minutosEntre(desde.en, hasta.en);
  const caida = desde.presionBar - hasta.presionBar;
  if (minutos < 1 || caida <= 0) return undefined;
  return (caida * volumenAguaL(c)) / minutos;
}

export type NivelERA =
  'normal' | 'proximo_retorno' | 'retorno' | 'reserva' | 'excedido' | 'emergencia' | 'fuera';

export interface EvaluacionERA {
  nivel: NivelERA;
  /** El equipo superó el intervalo de reporte sin informar presión. */
  sinReporte: boolean;
  minutosDentro: number;
  presionEstimadaBar: number;
  /** 0 a 1: aire útil restante respecto del aire útil con que ingresó. */
  fraccionAireUtil: number;
  consumoLmin: number;
  fuenteConsumo: 'observado' | 'supuesto';
  presionRetornoBar: number;
  horaRetorno: Instante;
  horaReserva: Instante;
  minutosParaRetorno: number;
  minutosParaReserva: number;
  ultimaLectura: LecturaPresion;
  minutosSinReporte: number;
}

export function ultimaLectura(ingreso: IngresoERA): LecturaPresion {
  return ingreso.salida ?? ingreso.reportes.at(-1) ?? ingreso.ingreso;
}

export function evaluarIngreso(
  ingreso: IngresoERA,
  ahora: Instante,
  config: ConfigOperativa,
): EvaluacionERA {
  const c = ingreso.cilindro;
  const vw = volumenAguaL(c);
  const ultima = ultimaLectura(ingreso);
  const fin = ingreso.salida?.en ?? ahora;

  const observado = consumoObservadoLmin(c, ingreso.ingreso, ultima);
  const consumo = observado ?? config.consumoSupuestoLmin;
  const fuenteConsumo = observado === undefined ? 'supuesto' : 'observado';

  const minutosDesdeUltima = Math.max(0, minutosEntre(ultima.en, fin));
  const presionEstimadaBar = ingreso.salida
    ? ingreso.salida.presionBar
    : Math.max(0, ultima.presionBar - (consumo * minutosDesdeUltima) / vw);

  const presionRetornoBar = presionDeRetorno(
    c,
    ingreso.ingreso.presionBar,
    config.fraccionAireParaSalida,
  );
  const horaReserva =
    ultima.en + (((ultima.presionBar - c.reservaBar) * vw) / consumo) * MS_POR_MINUTO;
  const horaRetorno =
    ultima.en + (((ultima.presionBar - presionRetornoBar) * vw) / consumo) * MS_POR_MINUTO;

  const utilIngreso = Math.max(0, ingreso.ingreso.presionBar - c.reservaBar);
  const fraccionAireUtil =
    utilIngreso > 0
      ? Math.min(1, Math.max(0, (presionEstimadaBar - c.reservaBar) / utilIngreso))
      : 0;

  const minutosParaRetorno = minutosEntre(ahora, horaRetorno);
  const minutosParaReserva = minutosEntre(ahora, horaReserva);
  const minutosSinReporte = ingreso.salida ? 0 : Math.max(0, minutosEntre(ultima.en, ahora));
  const sinReporte = !ingreso.salida && minutosSinReporte > config.intervaloReporteMin;

  let nivel: NivelERA;
  if (ingreso.salida) nivel = 'fuera';
  else if (ingreso.emergencia && ingreso.emergencia.resueltaEn === undefined) nivel = 'emergencia';
  else if (minutosParaReserva < -config.margenExcedidoMin) nivel = 'excedido';
  else if (minutosParaReserva <= 0) nivel = 'reserva';
  else if (minutosParaRetorno <= 0) nivel = 'retorno';
  else if (minutosParaRetorno <= config.minutosAvisoRetorno) nivel = 'proximo_retorno';
  else nivel = 'normal';

  return {
    nivel,
    sinReporte,
    minutosDentro: Math.max(0, minutosEntre(ingreso.ingreso.en, fin)),
    presionEstimadaBar,
    fraccionAireUtil,
    consumoLmin: consumo,
    fuenteConsumo,
    presionRetornoBar,
    horaRetorno,
    horaReserva,
    minutosParaRetorno,
    minutosParaReserva,
    ultimaLectura: ultima,
    minutosSinReporte,
  };
}
