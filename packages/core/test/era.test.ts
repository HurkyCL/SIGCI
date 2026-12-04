import { describe, expect, it } from 'vitest';
import {
  CONFIG_POR_DEFECTO,
  consumoObservadoLmin,
  evaluarIngreso,
  minutosHastaReserva,
  presionDeRetorno,
  psiABar,
  volumenAguaL,
  type IngresoERA,
} from '../src';
import { CILINDRO_EN, T0, min } from './fixtures';

const ingresoBase = (extra: Partial<IngresoERA> = {}): IngresoERA => ({
  id: 'i1',
  voluntarioId: 'v2',
  equipo: 'E-1',
  sectorId: 's-int',
  tarea: 'Ataque interior',
  cilindro: CILINDRO_EN,
  ingreso: { en: T0, presionBar: 300 },
  reportes: [],
  ...extra,
});

describe('cálculo de aire', () => {
  it('obtiene el volumen de agua del cilindro', () => {
    expect(volumenAguaL(CILINDRO_EN)).toBeCloseTo(6.8, 5);
  });

  it('estima los minutos hasta la reserva', () => {
    // (300 − 55) bar × 6,8 L / 40 L/min = 41,65 min
    expect(minutosHastaReserva(CILINDRO_EN, 300, 40)).toBeCloseTo(41.65, 2);
  });

  it('calcula la presión de retorno guardando la mitad del aire útil', () => {
    expect(presionDeRetorno(CILINDRO_EN, 300, 0.5)).toBeCloseTo(177.5, 5);
  });

  it('mide el consumo real entre dos lecturas', () => {
    const c = consumoObservadoLmin(
      CILINDRO_EN,
      { en: T0, presionBar: 300 },
      { en: min(10), presionBar: 250 },
    );
    expect(c).toBeCloseTo(34, 5);
  });

  it('no inventa consumo con menos de un minuto de datos', () => {
    expect(
      consumoObservadoLmin(
        CILINDRO_EN,
        { en: T0, presionBar: 300 },
        { en: T0 + 30_000, presionBar: 295 },
      ),
    ).toBeUndefined();
  });

  it('convierte psi a bar', () => {
    expect(psiABar(4500)).toBeCloseTo(310.26, 1);
  });
});

describe('evaluarIngreso', () => {
  const cfg = CONFIG_POR_DEFECTO;

  it('al ingresar usa el consumo supuesto y queda en nivel normal', () => {
    const ev = evaluarIngreso(ingresoBase(), T0, cfg);
    expect(ev.nivel).toBe('normal');
    expect(ev.fuenteConsumo).toBe('supuesto');
    expect(ev.fraccionAireUtil).toBe(1);
    // retorno: (300 − 177,5) × 6,8 / 40 = 20,825 min
    expect(ev.minutosParaRetorno).toBeCloseTo(20.825, 2);
    expect(ev.minutosParaReserva).toBeCloseTo(41.65, 2);
  });

  it('pasa por próximo retorno, retorno, reserva y excedido', () => {
    const i = ingresoBase();
    expect(evaluarIngreso(i, min(19), cfg).nivel).toBe('proximo_retorno');
    expect(evaluarIngreso(i, min(21), cfg).nivel).toBe('retorno');
    expect(evaluarIngreso(i, min(42), cfg).nivel).toBe('reserva');
    expect(evaluarIngreso(i, min(45), cfg).nivel).toBe('excedido');
  });

  it('recalcula con el consumo observado cuando hay reportes', () => {
    const i = ingresoBase({ reportes: [{ en: min(10), presionBar: 230 }] });
    const ev = evaluarIngreso(i, min(10), cfg);
    expect(ev.fuenteConsumo).toBe('observado');
    expect(ev.consumoLmin).toBeCloseTo(47.6, 5); // 70 bar × 6,8 L / 10 min
    // reserva: 10 + (230 − 55) × 6,8 / 47,6 = 35 min desde T0
    expect(ev.horaReserva).toBeCloseTo(min(35), -2);
  });

  it('marca falta de reporte al superar el intervalo', () => {
    expect(evaluarIngreso(ingresoBase(), min(9), cfg).sinReporte).toBe(false);
    expect(evaluarIngreso(ingresoBase(), min(11), cfg).sinReporte).toBe(true);
  });

  it('una emergencia activa tiene prioridad sobre el aire', () => {
    const i = ingresoBase({ emergencia: { en: min(5), descripcion: 'Atrapado' } });
    expect(evaluarIngreso(i, min(6), cfg).nivel).toBe('emergencia');
  });

  it('después de salir queda fuera y conserva la presión de salida', () => {
    const i = ingresoBase({ salida: { en: min(25), presionBar: 160 } });
    const ev = evaluarIngreso(i, min(60), cfg);
    expect(ev.nivel).toBe('fuera');
    expect(ev.presionEstimadaBar).toBe(160);
    expect(ev.minutosDentro).toBeCloseTo(25, 5);
    expect(ev.sinReporte).toBe(false);
  });
});
