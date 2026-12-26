import { describe, expect, it } from 'vitest';
import { evento, generarBitacora, mandoVigente, proyectar, resumir } from '../src';
import { CILINDRO_EN, catalogo, eventosBase, min } from './fixtures';

describe('proyectar', () => {
  it('reconstruye el incidente, las unidades y su dotación', () => {
    const estado = proyectar(eventosBase(), catalogo);
    expect(estado.incidente?.fase).toBe('activo');
    expect(estado.unidades).toHaveLength(1);
    expect(estado.personal.map((p) => p.voluntarioId)).toEqual(['v1', 'v2']);
    expect(estado.avisos).toEqual([]);
  });

  it('ordena los eventos aunque lleguen desordenados', () => {
    const eventos = eventosBase().reverse();
    const estado = proyectar(eventos, catalogo);
    expect(estado.incidente).toBeDefined();
    expect(estado.avisos).toEqual([]);
  });

  it('aplica solo los eventos hasta el instante indicado', () => {
    const estado = proyectar(eventosBase(), catalogo, min(2));
    expect(estado.unidades).toHaveLength(0);
    expect(estado.sectores).toHaveLength(1);
  });

  it('registra el traspaso de mando cerrando el anterior', () => {
    const estado = proyectar(
      [
        ...eventosBase(),
        evento('UNIDAD_LLEGO', min(8), 'recursos', { unidadId: 'u-b3', dotacion: ['v3', 'v4'] }),
        evento('MANDO_ASUMIDO', min(20), 'comandante', {
          voluntarioId: 'v3',
          motivo: 'Llega oficial de mayor rango',
        }),
      ],
      catalogo,
    );
    expect(estado.mandos).toHaveLength(2);
    expect(estado.mandos[0]?.hasta).toBe(min(20));
    expect(mandoVigente(estado)?.voluntarioId).toBe('v3');
  });

  it('lleva la cuenta de cilindros y tiempo bajo ERA', () => {
    const estado = proyectar(
      [
        ...eventosBase(),
        evento('ERA_INGRESO', min(10), 'control_era', {
          ingresoId: 'i1',
          voluntarioId: 'v2',
          equipo: 'E-1',
          sectorId: 's-int',
          tarea: 'Ataque interior',
          cilindro: CILINDRO_EN,
          presionBar: 300,
        }),
        evento('ERA_REPORTE', min(18), 'control_era', { ingresoId: 'i1', presionBar: 240 }),
        evento('ERA_SALIDA', min(30), 'control_era', { ingresoId: 'i1', presionBar: 150 }),
      ],
      catalogo,
    );
    const v2 = estado.personal.find((p) => p.voluntarioId === 'v2');
    expect(v2?.cilindrosUsados).toBe(1);
    expect(v2?.cilindrosDesdeDescanso).toBe(1);
    expect(v2?.minutosBajoERA).toBeCloseTo(20, 5);
    expect(v2?.estado).toBe('en_espera');
    expect(resumir(estado, min(30)).cilindrosConsumidos).toBe(1);
  });

  it('el descanso reinicia el conteo de cilindros seguidos', () => {
    const estado = proyectar(
      [
        ...eventosBase(),
        evento('ERA_INGRESO', min(10), 'control_era', {
          ingresoId: 'i1',
          voluntarioId: 'v2',
          equipo: 'E-1',
          sectorId: 's-int',
          tarea: 'Ataque',
          cilindro: CILINDRO_EN,
          presionBar: 300,
        }),
        evento('ERA_SALIDA', min(30), 'control_era', { ingresoId: 'i1', presionBar: 120 }),
        evento('PERSONAL_ESTADO', min(31), 'recursos', {
          voluntarioId: 'v2',
          estado: 'en_descanso',
        }),
        evento('PERSONAL_ESTADO', min(61), 'recursos', {
          voluntarioId: 'v2',
          estado: 'en_espera',
        }),
      ],
      catalogo,
    );
    const v2 = estado.personal.find((p) => p.voluntarioId === 'v2');
    expect(v2?.cilindrosDesdeDescanso).toBe(0);
    expect(v2?.cilindrosUsados).toBe(1);
    expect(v2?.inicioTramoContinuo).toBe(min(61));
  });

  it('avisa de un registro que no calza, sin romper la proyección', () => {
    const ingreso = evento('ERA_INGRESO', min(10), 'control_era', {
      ingresoId: 'i1',
      voluntarioId: 'v2',
      equipo: 'E-1',
      sectorId: 's-int',
      tarea: 'Ataque',
      cilindro: CILINDRO_EN,
      presionBar: 300,
    });
    const duplicado = evento('ERA_INGRESO', min(11), 'control_era', {
      ingresoId: 'i2',
      voluntarioId: 'v2',
      equipo: 'E-1',
      sectorId: 's-int',
      tarea: 'Ataque',
      cilindro: CILINDRO_EN,
      presionBar: 300,
    });
    const estado = proyectar([...eventosBase(), ingreso, duplicado], catalogo);
    expect(estado.ingresosERA).toHaveLength(1);
    expect(estado.avisos).toEqual([
      {
        eventoId: duplicado.id,
        en: min(11),
        autor: 'control_era',
        registro: 'Ingreso con ERA',
        motivo: 'Luis Soto ya estaba dentro con el equipo E-1, sin salida registrada.',
      },
    ]);
  });

  it('genera una bitácora legible para cada evento', () => {
    const estado = proyectar(eventosBase(), catalogo);
    const bitacora = generarBitacora(estado);
    expect(bitacora).toHaveLength(4);
    expect(bitacora[0]?.titulo).toContain('10-0-4');
    expect(bitacora[0]?.clave?.codigo).toBe('10-0-4');
    expect(bitacora[3]?.titulo).toBe('Ana Rojas asume el mando');
    expect(bitacora[3]?.clave).toEqual({
      codigo: '7-0',
      significado: 'Establece puesto de mando e indica voluntario a cargo',
    });
  });
});

describe('claves radiales en la bitácora', () => {
  it('distingue el primer mando de un traspaso y marca la llegada de carros', () => {
    const estado = proyectar(
      [
        ...eventosBase(),
        evento('UNIDAD_LLEGO', min(8), 'recursos', { unidadId: 'u-b3', dotacion: ['v3', 'v4'] }),
        evento('MANDO_ASUMIDO', min(20), 'comandante', { voluntarioId: 'v3' }),
        evento('NOTA', min(21), 'comandante', { texto: 'Se pide un cisterna', clave: '2-4' }),
        evento('NOTA', min(22), 'comandante', { texto: 'Nota sin clave' }),
      ],
      catalogo,
    );
    const claves = generarBitacora(estado).map((e) => e.clave?.codigo);
    expect(claves.slice(-4)).toEqual(['6-3', '0-12', '2-4', undefined]);
  });
});

describe('generarBitacora agrupada', () => {
  const binomio = () => [
    ...eventosBase(),
    evento('UNIDAD_LLEGO', min(6), 'recursos', { unidadId: 'u-b3', dotacion: ['v3', 'v4'] }),
    evento('ERA_INGRESO', min(10), 'control_era', {
      ingresoId: 'i1',
      voluntarioId: 'v3',
      equipo: 'E-1',
      sectorId: 's-int',
      tarea: 'Ataque',
      cilindro: CILINDRO_EN,
      presionBar: 300,
    }),
    evento('ERA_INGRESO', min(10), 'control_era', {
      ingresoId: 'i2',
      voluntarioId: 'v4',
      equipo: 'E-1',
      sectorId: 's-int',
      tarea: 'Ataque',
      cilindro: CILINDRO_EN,
      presionBar: 290,
    }),
    evento('ERA_REPORTE', min(18), 'control_era', { ingresoId: 'i1', presionBar: 240 }),
    evento('ERA_REPORTE', min(18), 'control_era', { ingresoId: 'i2', presionBar: 235 }),
  ];

  it('junta en una entrada el ingreso y el reporte de un binomio', () => {
    const entradas = generarBitacora(proyectar(binomio(), catalogo));
    const era = entradas.filter((e) => e.categoria === 'era');
    expect(era).toHaveLength(2);
    expect(era[0]?.titulo).toBe('Ingresa el equipo E-1 a Interior');
    expect(era[0]?.detalle).toBe('Marta Díaz con 300 bar y Pedro Vera con 290 bar. Tarea: Ataque.');
    expect(era[1]?.detalle).toBe('Marta Díaz 240 bar y Pedro Vera 235 bar.');
  });

  it('sin agrupar conserva una entrada por evento', () => {
    const entradas = generarBitacora(proyectar(binomio(), catalogo), { agruparERA: false });
    expect(entradas.filter((e) => e.categoria === 'era')).toHaveLength(4);
  });
});
