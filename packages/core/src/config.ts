/**
 * Parámetros operativos. Todos son configurables por Cuerpo.
 * Los valores por defecto son de referencia y DEBEN ser validados por un instructor
 * antes de usar el sistema en una emergencia real.
 */
export interface ConfigOperativa {
  /**
   * Consumo de aire asumido mientras no haya lecturas reales (L/min). Es conservador a propósito:
   * la norma NIOSH usa 40 L/min (trabajo moderado) y en simulaciones de incendio se han medido
   * peaks promedio de 79 L/min. Desde el primer reporte se usa el consumo real del bombero.
   */
  consumoSupuestoLmin: number;
  /**
   * Fracción del aire útil (sobre la reserva) que se guarda para salir.
   * 0,5 = se inicia la salida al consumir la mitad del aire útil con que se ingresó.
   */
  fraccionAireParaSalida: number;
  /** Cada cuántos minutos debe reportar presión un equipo bajo ERA. */
  intervaloReporteMin: number;
  /** Minutos de holgura después de la hora estimada de reserva antes de declarar "excedido". */
  margenExcedidoMin: number;
  /** Minutos de anticipación para avisar que un equipo se acerca a su hora de salida. */
  minutosAvisoRetorno: number;
  /** Cilindros consecutivos antes de exigir descanso (rehabilitación). */
  cilindrosAntesDeDescanso: number;
  /** Horas continuas en escena antes de sugerir relevo. */
  horasAvisoRelevo: number;
  /** Minutos de anticipación para avisar el término del periodo operacional. */
  minutosAvisoFinPeriodo: number;
}

export const CONFIG_POR_DEFECTO: ConfigOperativa = {
  consumoSupuestoLmin: 60,
  fraccionAireParaSalida: 0.5,
  intervaloReporteMin: 10,
  margenExcedidoMin: 3,
  minutosAvisoRetorno: 3,
  cilindrosAntesDeDescanso: 2,
  horasAvisoRelevo: 4,
  minutosAvisoFinPeriodo: 15,
};
