import { describe, expect, it } from 'vitest';
import {
  evento,
  generarBitacora,
  proyectar,
  resumir,
  situacionPersonal,
  type EstadoRecurso,
  type Evento,
} from '../src';
import { CILINDRO_EN, catalogo, eventosBase, min } from './fixtures';

const carro = (m: number, estado: EstadoRecurso) =>
  evento('UNIDAD_ESTADO', min(m), 'comandante', { unidadId: 'u-b1', estado, sectorId: 's-int' });
const persona = (m: number, estado: EstadoRecurso) =>
  evento('PERSONAL_ESTADO', min(m), 'recursos', { voluntarioId: 'v2', estado });

/** Situación de Luis Soto (v2), que llega en el B-1. */
const situacion = (...eventos: Evento[]) => {
  const estado = proyectar([...eventosBase(), ...eventos], catalogo);
  return situacionPersonal(
    estado,
    estado.personal.findLast((p) => p.voluntarioId === 'v2')!,
  );
};

describe('situación del personal', () => {
  it('sigue a su carro: en espera, con su unidad y otra vez en espera', () => {
    expect(situacion()).toBe('en_espera');
    expect(situacion(carro(8, 'asignado'))).toBe('con_su_unidad');
    expect(situacion(carro(8, 'asignado'), carro(30, 'en_espera'))).toBe('en_espera');
    expect(situacion(carro(8, 'asignado'), carro(30, 'fuera_de_servicio'))).toBe('en_espera');
    expect(situacion(carro(8, 'asignado'), carro(30, 'retirado'))).toBe('en_espera');
  });

  it('al salir del ERA vuelve con su unidad si el carro sigue trabajando', () => {
    const entraYSale = [
      evento('ERA_INGRESO', min(10), 'control_era', {
        ingresoId: 'i1',
        voluntarioId: 'v2',
        equipo: 'E-1',
        sectorId: 's-int',
        tarea: 'Ataque',
        cilindro: CILINDRO_EN,
        presionBar: 300,
      }),
      evento('ERA_SALIDA', min(20), 'control_era', { ingresoId: 'i1', presionBar: 150 }),
    ];
    expect(situacion(carro(8, 'asignado'), entraYSale[0]!)).toBe('asignado');
    expect(situacion(carro(8, 'asignado'), ...entraYSale)).toBe('con_su_unidad');
    expect(situacion(...entraYSale)).toBe('en_espera');
  });

  it('el descanso y el retiro no dependen del carro', () => {
    expect(situacion(carro(8, 'asignado'), persona(9, 'en_descanso'))).toBe('en_descanso');
    expect(situacion(carro(8, 'asignado'), persona(9, 'retirado'))).toBe('retirado');
  });

  it('quien llegó sin carro queda en espera', () => {
    const estado = proyectar(
      [
        ...eventosBase(),
        carro(8, 'asignado'),
        evento('PERSONAL_LLEGO', min(9), 'recursos', { voluntarioId: 'v3' }),
      ],
      catalogo,
    );
    expect(situacionPersonal(estado, estado.personal.at(-1)!)).toBe('en_espera');
    expect(resumir(estado, min(10)).personalPorEstado).toMatchObject({
      con_su_unidad: 2,
      en_espera: 1,
    });
  });

  it('la bitácora dice la situación de ese momento, no la de ahora', () => {
    const estado = proyectar(
      [
        ...eventosBase(),
        persona(6, 'en_descanso'),
        persona(7, 'en_espera'),
        carro(8, 'asignado'),
        persona(9, 'en_descanso'),
        persona(29, 'en_espera'),
        carro(40, 'retirado'),
      ],
      catalogo,
    );
    const titulos = generarBitacora(estado).map((e) => e.titulo);
    expect(titulos.filter((t) => t.startsWith('Luis Soto'))).toEqual([
      'Luis Soto: en descanso',
      'Luis Soto: en espera',
      'Luis Soto: en descanso',
      'Luis Soto: con su unidad',
    ]);
  });
});
