import {
  CILINDRO_4500_45,
  CILINDRO_4500_60,
  calcularAlertas,
  ingresosAbiertos,
  proyectar,
  type TipoAlerta,
} from '@sigci/core';
import { describe, expect, it } from 'vitest';
import { generarIncidenteDemo } from '../src';

const demo = generarIncidenteDemo();
const minuto = (m: number) => demo.inicio + m * 60_000;

describe('escenario de demostración', () => {
  it('es determinista para una misma semilla', () => {
    const otra = generarIncidenteDemo();
    expect(otra.eventos).toEqual(demo.eventos);
  });

  it('cambia con otra semilla', () => {
    const otra = generarIncidenteDemo({ semilla: 99 });
    expect(otra.eventos).not.toEqual(demo.eventos);
  });

  it('produce una bitácora consistente, sin eventos imposibles', () => {
    const estado = proyectar(demo.eventos, demo.catalogo);
    expect(estado.inconsistencias).toEqual([]);
  });

  it('termina sin nadie dentro y con el incidente extinguido', () => {
    const estado = proyectar(demo.eventos, demo.catalogo);
    expect(ingresosAbiertos(estado)).toHaveLength(0);
    expect(estado.incidente?.fase).toBe('extinguido');
    expect(estado.mandos).toHaveLength(3);
    expect(estado.periodos).toHaveLength(3);
  });

  it('opera varias horas con rotación de ERA', () => {
    const estado = proyectar(demo.eventos, demo.catalogo);
    expect(estado.ingresosERA.length).toBeGreaterThan(80);
    expect(estado.personal.some((p) => p.cilindrosUsados >= 3)).toBe(true);
  });

  it('despacha el H-1 por ser un 10-0-4 y su dotación no entra en la rotación de ERA', () => {
    const llegada = demo.eventos.find(
      (e) => e.tipo === 'UNIDAD_LLEGO' && e.datos.unidadId === 'u-h1',
    );
    expect(llegada?.tipo === 'UNIDAD_LLEGO' && llegada.datos.dotacion.length).toBeGreaterThan(0);
    const dotacion = new Set(llegada?.tipo === 'UNIDAD_LLEGO' ? llegada.datos.dotacion : []);
    const estado = proyectar(demo.eventos, demo.catalogo);
    expect(estado.ingresosERA.some((i) => dotacion.has(i.voluntarioId))).toBe(false);
  });

  it('usa cilindros de 45 y de 60 minutos según la compañía', () => {
    const estado = proyectar(demo.eventos, demo.catalogo);
    const nombres = new Set(estado.ingresosERA.map((i) => i.cilindro.nombre));
    expect(nombres).toEqual(new Set([CILINDRO_4500_45.nombre, CILINDRO_4500_60.nombre]));
    const porEquipo = new Map<string, Set<string>>();
    for (const i of estado.ingresosERA) {
      porEquipo.set(i.equipo, (porEquipo.get(i.equipo) ?? new Set()).add(i.cilindro.nombre));
    }
    expect([...porEquipo.values()].some((s) => s.size === 2)).toBe(true);
  });

  it('muestra en algún momento cada tipo de alerta clave', () => {
    const vistos = new Set<TipoAlerta>();
    for (let m = 0; m <= demo.duracionMin; m += 1) {
      const estado = proyectar(demo.eventos, demo.catalogo, minuto(m));
      for (const a of calcularAlertas(estado, minuto(m))) vistos.add(a.tipo);
    }
    for (const tipo of [
      'sin_mando',
      'era_emergencia',
      'era_retorno',
      'era_sin_reporte',
      'factor',
      'descanso',
      'relevo',
      'fin_periodo',
    ] as TipoAlerta[]) {
      expect(vistos, `falta la alerta ${tipo}`).toContain(tipo);
    }
  });
});
