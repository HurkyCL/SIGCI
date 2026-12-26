import { describe, expect, it } from 'vitest';
import {
  buscarSector,
  etiquetaCompania,
  evento,
  generarBitacora,
  mandoVigente,
  proyectar,
  resumir,
  type Evento,
} from '../src';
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
    expect(v2?.cilindros).toEqual([{ en: min(30), minutosNominales: 51 }]);
    expect(v2?.minutosBajoERA).toBeCloseTo(20, 5);
    expect(v2?.estado).toBe('en_espera');
    expect(resumir(estado, min(30)).cilindrosConsumidos).toBe(1);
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

const con = (...eventos: Evento[]) => proyectar([...eventosBase(), ...eventos], catalogo);
const ingreso = (id: string, voluntarioId: string, m: number) =>
  evento('ERA_INGRESO', min(m), 'control_era', {
    ingresoId: id,
    voluntarioId,
    equipo: 'E-1',
    sectorId: 's-int',
    tarea: 'Ataque',
    cilindro: CILINDRO_EN,
    presionBar: 300,
  });
const salida = (id: string, m: number) =>
  evento('ERA_SALIDA', min(m), 'control_era', { ingresoId: id, presionBar: 120 });
const emergencia = (id: string, m: number) =>
  evento('ERA_EMERGENCIA', min(m), 'control_era', { ingresoId: id, descripcion: 'Atrapado' });
const factor = (id: string, m: number) =>
  evento('FACTOR_REGISTRADO', min(m), 'comandante', {
    factor: {
      id,
      categoria: 'agua',
      origen: 'externo',
      severidad: 'atencion',
      descripcion: 'Poca presión',
    },
  });

describe('registros que no calzan con lo que ya pasó', () => {
  const enEscena = 'ya estaba en la escena.';
  const sinIngreso = 'No hay un ingreso que corresponda a este registro.';
  const yaSalio = 'Luis Soto (equipo E-1) ya tenía registrada su salida a las 14:20.';
  const dentroYFuera = [ingreso('i1', 'v2', 10), salida('i1', 20)];
  const reporte = evento('ERA_REPORTE', min(25), 'control_era', {
    ingresoId: 'i1',
    presionBar: 200,
  });

  it.each<[string, Evento[], string]>([
    ['crear dos veces el incidente', [eventosBase()[0]!], 'El incidente ya estaba creado.'],
    [
      'la llegada repetida de un carro',
      [evento('UNIDAD_LLEGO', min(8), 'recursos', { unidadId: 'u-b1', dotacion: [] })],
      `B-1 ${enEscena}`,
    ],
    [
      'la llegada repetida de una persona',
      [evento('PERSONAL_LLEGO', min(8), 'recursos', { voluntarioId: 'v2' })],
      `Luis Soto ${enEscena}`,
    ],
    [
      'el estado de un carro que no ha llegado',
      [evento('UNIDAD_ESTADO', min(8), 'recursos', { unidadId: 'u-b3', estado: 'en_espera' })],
      'B-3 no está en la escena.',
    ],
    [
      'la posición de un carro que no ha llegado',
      [
        evento('UNIDAD_UBICADA', min(8), 'recursos', {
          unidadId: 'u-99',
          ubicacion: { lat: -36.8, lng: -73.05 },
        }),
      ],
      'u-99 no está en la escena.',
    ],
    [
      'el estado de alguien que no ha llegado',
      [
        evento('PERSONAL_ESTADO', min(8), 'recursos', {
          voluntarioId: 'v3',
          estado: 'en_descanso',
        }),
      ],
      'Marta Díaz no está en la escena.',
    ],
    ['un reporte sin ingreso', [reporte], sinIngreso],
    ['una salida sin ingreso', [salida('i1', 20)], sinIngreso],
    ['una emergencia sin ingreso', [emergencia('i1', 20)], sinIngreso],
    ['un reporte después de la salida', [...dentroYFuera, reporte], yaSalio],
    ['una segunda salida', [...dentroYFuera, salida('i1', 22)], yaSalio],
    ['una emergencia después de la salida', [...dentroYFuera, emergencia('i1', 22)], yaSalio],
    [
      'resolver una emergencia que no existe',
      [
        ingreso('i1', 'v2', 10),
        evento('ERA_EMERGENCIA_RESUELTA', min(12), 'control_era', { ingresoId: 'i1' }),
      ],
      'No hay una emergencia activa que corresponda.',
    ],
    [
      'el mismo factor dos veces',
      [factor('f1', 8), factor('f1', 9)],
      'Este factor ya estaba registrado.',
    ],
    [
      'resolver un factor desconocido',
      [evento('FACTOR_RESUELTO', min(9), 'comandante', { factorId: 'f9' })],
      'No se encuentra el factor que se quiso resolver.',
    ],
  ])('avisa de %s y conserva el resto', (_caso, eventos, motivo) => {
    const estado = con(...eventos);
    expect(estado.avisos.map((a) => a.motivo)).toEqual([motivo]);
    expect(estado.unidades).toHaveLength(1);
    expect(estado.personal).toHaveLength(2);
  });

  it('avisa si cambia la fase antes de crear el incidente', () => {
    const fase = evento('FASE_CAMBIADA', min(1), 'comandante', { fase: 'controlado' });
    const estado = proyectar([fase], catalogo);
    expect(estado.incidente).toBeUndefined();
    expect(estado.avisos[0]?.motivo).toBe('Todavía no hay un incidente creado.');
  });

  it('si alguien entra sin llegada registrada, lo cuenta en la escena y lo avisa', () => {
    const estado = con(ingreso('i1', 'v3', 10));
    expect(estado.ingresosERA).toHaveLength(1);
    expect(estado.personal.find((p) => p.voluntarioId === 'v3')).toMatchObject({
      estado: 'asignado',
      sectorId: 's-int',
      llegada: min(10),
    });
    expect(estado.avisos.map((a) => a.motivo)).toEqual([
      'Marta Díaz no tenía registrada su llegada. Se registró a la hora de su ingreso.',
    ]);
  });
});

describe('carros y personal durante el incidente', () => {
  const unidad = (m: number, datos: { estado: 'asignado' | 'en_espera' | 'retirado' } & object) =>
    evento('UNIDAD_ESTADO', min(m), 'recursos', { unidadId: 'u-b1', ...datos });

  it('un carro conserva su sector y su tarea si se confirma la asignación sin repetirlos', () => {
    const asignado = { estado: 'asignado', sectorId: 's-int', tarea: 'Ataque' } as const;
    expect(con(unidad(8, asignado), unidad(9, { estado: 'asignado' })).unidades[0]).toMatchObject({
      sectorId: 's-int',
      tarea: 'Ataque',
    });
    const libre = con(unidad(8, asignado), unidad(9, { estado: 'en_espera' })).unidades[0];
    expect(libre?.sectorId).toBeUndefined();
    expect(libre?.tarea).toBeUndefined();
  });

  it('un carro y una persona que se retiraron pueden volver', () => {
    const estado = con(
      unidad(20, { estado: 'retirado' }),
      evento('PERSONAL_ESTADO', min(20), 'recursos', { voluntarioId: 'v2', estado: 'retirado' }),
      evento('UNIDAD_LLEGO', min(60), 'recursos', { unidadId: 'u-b1', dotacion: ['v2'] }),
    );
    expect(estado.avisos).toEqual([]);
    expect(estado.unidades.map((u) => u.estado)).toEqual(['retirado', 'en_espera']);
    const v2 = estado.personal.filter((p) => p.voluntarioId === 'v2');
    expect(v2.map((p) => [p.estado, p.retiro])).toEqual([
      ['retirado', min(20)],
      ['en_espera', undefined],
    ]);
  });

  it('asignar a una persona a un sector lo registra; pasarla a descanso lo quita', () => {
    const persona = (m: number, estado: 'asignado' | 'en_descanso') =>
      evento('PERSONAL_ESTADO', min(m), 'recursos', {
        voluntarioId: 'v2',
        estado,
        sectorId: 's-int',
      });
    const v2 = (...e: Evento[]) => con(...e).personal.find((p) => p.voluntarioId === 'v2');
    expect(v2(persona(8, 'asignado'))?.sectorId).toBe('s-int');
    expect(v2(persona(8, 'asignado'), persona(9, 'en_descanso'))?.sectorId).toBeUndefined();
  });

  it('la salida cierra el ingreso aunque la persona ya figure retirada', () => {
    const estado = con(
      ingreso('i1', 'v2', 10),
      evento('PERSONAL_ESTADO', min(15), 'recursos', { voluntarioId: 'v2', estado: 'retirado' }),
      salida('i1', 20),
    );
    expect(estado.avisos).toEqual([]);
    expect(estado.ingresosERA[0]?.salida?.en).toBe(min(20));
    expect(estado.personal.find((p) => p.voluntarioId === 'v2')?.estado).toBe('retirado');
  });
});

describe('emergencias, factores, periodos y cierre', () => {
  it('una emergencia termina al resolverla o, si no, cuando la persona sale', () => {
    const base = [ingreso('i1', 'v2', 10), emergencia('i1', 12)];
    const resuelta = evento('ERA_EMERGENCIA_RESUELTA', min(15), 'control_era', { ingresoId: 'i1' });
    const termina = (...e: Evento[]) => con(...base, ...e).ingresosERA[0]?.emergencia?.resueltaEn;
    expect(termina()).toBeUndefined();
    expect(termina(resuelta)).toBe(min(15));
    expect(termina(salida('i1', 20))).toBe(min(20));
    expect(termina(resuelta, salida('i1', 20))).toBe(min(15));
  });

  it('de un grifo vale solo el último estado informado', () => {
    const informe = (m: number, estado: 'sin_agua' | 'operativo') =>
      evento('GRIFO_ESTADO', min(m), 'recursos', { grifoId: 'g-1', estado });
    expect(con(informe(8, 'sin_agua'), informe(20, 'operativo')).grifos).toEqual([
      { grifoId: 'g-1', estado: 'operativo', en: min(20) },
    ]);
  });

  it('un factor resuelto guarda cuándo y cómo se resolvió', () => {
    const resuelto = evento('FACTOR_RESUELTO', min(30), 'comandante', {
      factorId: 'f1',
      nota: 'Llegó el cisterna',
    });
    expect(con(factor('f1', 8), resuelto).factores[0]?.resuelto).toEqual({
      en: min(30),
      nota: 'Llegó el cisterna',
    });
  });

  it('un periodo nuevo corta al anterior, salvo que ya hubiera terminado', () => {
    const periodo = (numero: number, m: number) =>
      evento('PERIODO_INICIADO', min(m), 'comandante', {
        numero,
        fin: min(m + 60),
        objetivos: [`Objetivo ${numero}`],
      });
    const fines = (...e: Evento[]) => con(...e).periodos.map((p) => p.fin);
    expect(fines(periodo(1, 10), periodo(2, 40))).toEqual([min(40), min(100)]);
    expect(fines(periodo(1, 10), periodo(2, 90))).toEqual([min(70), min(150)]);
  });

  it('cerrar el incidente termina el mando, si había uno', () => {
    const cierre = evento('FASE_CAMBIADA', min(90), 'comandante', { fase: 'cerrado' });
    const estado = con(cierre);
    expect(estado.incidente?.fase).toBe('cerrado');
    expect(estado.mandos.map((m) => m.hasta)).toEqual([min(90)]);
    expect(mandoVigente(estado)).toBeUndefined();

    const sinMando = proyectar([eventosBase()[0]!, cierre], catalogo);
    expect(sinMando.avisos).toEqual([]);
    expect(sinMando.mandos).toEqual([]);
  });
});

describe('consultas del estado', () => {
  it('busca un sector solo si se indica cuál', () => {
    expect(buscarSector(con(), undefined)).toBeUndefined();
    expect(buscarSector(con(), 's-int')?.nombre).toBe('Interior');
  });

  it('las compañías se nombran por su número y la Comandancia por su nombre', () => {
    expect(etiquetaCompania(catalogo.companias[0]!)).toBe('1ª');
    expect(etiquetaCompania({ id: 'cmd', numero: 0, nombre: 'Comandancia' })).toBe('Comandancia');
  });
});
