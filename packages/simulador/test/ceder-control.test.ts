import { evento, ingresosAbiertos, proyectar, type Evento } from '@sigci/core';
import { describe, expect, it } from 'vitest';
import { cederControl, generarIncidenteDemo } from '../src';

const demo = generarIncidenteDemo();
const minuto = (m: number) => demo.inicio + m * 60_000;

/** Proyecta la demo con las acciones del usuario, como lo hace la interfaz. */
const conAcciones = (usuario: Evento[], hasta?: number) =>
  proyectar([...cederControl(demo.eventos, usuario), ...usuario], demo.catalogo, hasta);

describe('cederControl', () => {
  it('sin acciones del usuario deja la demo intacta', () => {
    expect(cederControl(demo.eventos, [])).toEqual(demo.eventos);
  });

  it('sacar antes a un bombero no deja reportes imposibles', () => {
    const estado = proyectar(demo.eventos, demo.catalogo, minuto(60));
    const ingreso = ingresosAbiertos(estado)[0]!;
    const salida = evento('ERA_SALIDA', minuto(60), 'control_era', {
      ingresoId: ingreso.id,
      presionBar: 200,
    });

    const final = conAcciones([salida]);
    expect(final.inconsistencias).toEqual([]);
    expect(final.ingresosERA.find((i) => i.id === ingreso.id)?.salida?.presionBar).toBe(200);
  });

  it('enviar a alguien a descanso evita que el guion lo vuelva a meter bajo ERA', () => {
    const estado = proyectar(demo.eventos, demo.catalogo, minuto(30));
    const disponible = estado.personal.find(
      (p) =>
        p.estado === 'en_concentracion' &&
        estado.ingresosERA.some((i) => i.voluntarioId === p.voluntarioId),
    )!;
    const descanso = evento('PERSONAL_ESTADO', minuto(30), 'recursos', {
      voluntarioId: disponible.voluntarioId,
      estado: 'en_descanso',
    });

    const final = conAcciones([descanso]);
    expect(final.inconsistencias).toEqual([]);
    const despues = final.ingresosERA.filter(
      (i) => i.voluntarioId === disponible.voluntarioId && i.ingreso.en > minuto(30),
    );
    expect(despues).toHaveLength(0);
  });

  it('un traspaso de mando del usuario reemplaza los del guion posteriores', () => {
    const mando = evento('MANDO_ASUMIDO', minuto(100), 'comandante', { voluntarioId: 'v-cmd-2' });
    const final = conAcciones([mando]);
    expect(final.mandos.at(-1)?.voluntarioId).toBe('v-cmd-2');
    expect(final.mandos.filter((m) => m.desde > minuto(100))).toHaveLength(0);
  });

  it('traer una unidad antes no duplica a su dotación cuando el guion la trae', () => {
    const unidad = demo.catalogo.unidades.find((u) => u.id === 'u-b7')!;
    const dotacion = demo.catalogo.voluntarios
      .filter((v) => v.companiaId === unidad.companiaId)
      .slice(0, unidad.dotacionMaxima)
      .map((v) => v.id);
    const llegada = evento('UNIDAD_LLEGO', minuto(90), 'recursos', {
      unidadId: unidad.id,
      dotacion,
    });

    const final = conAcciones([llegada]);
    expect(final.inconsistencias).toEqual([]);
    expect(final.unidades.filter((u) => u.unidadId === unidad.id)).toHaveLength(1);
  });

  it('antes de la acción la demo se ve igual que la original', () => {
    const salida = evento('ERA_SALIDA', minuto(200), 'control_era', {
      ingresoId: 'era-001',
      presionBar: 150,
    });
    const antes = conAcciones([salida], minuto(150));
    const original = proyectar(demo.eventos, demo.catalogo, minuto(150));
    expect(antes.ingresosERA).toEqual(original.ingresosERA);
  });

  it('mover un carro en el mapa evita que el guion lo devuelva a su posición', () => {
    // A los 72 minutos el guion mueve al B-4 al frente norte; el usuario lo movió antes.
    const mover = evento('UNIDAD_UBICADA', minuto(40), 'recursos', {
      unidadId: 'u-b4',
      ubicacion: { lat: -36.8195, lng: -73.0445 },
    });
    const final = conAcciones([mover]);
    expect(final.unidades.find((u) => u.unidadId === 'u-b4')?.ubicacion).toEqual({
      lat: -36.8195,
      lng: -73.0445,
    });
  });

  it('informar un grifo deja de lado lo que el guion decía después sobre ese grifo', () => {
    // El guion informa el G-02 con baja presión a los 22 minutos.
    const informe = evento('GRIFO_ESTADO', minuto(20), 'recursos', {
      grifoId: 'g-02',
      estado: 'sin_agua',
    });
    const final = conAcciones([informe]);
    expect(final.grifos.find((g) => g.grifoId === 'g-02')?.estado).toBe('sin_agua');
  });
});
