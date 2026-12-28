import { describe, expect, it } from 'vitest';
import {
  calcularAlertas as calcular,
  compararAlertas,
  evento,
  proyectar,
  type Alerta,
  type EstadoIncidente,
  type EstadoRecurso,
  type Evento,
  type TipoAlerta,
} from '../src';
import { CILINDRO_EN, CONFIG_40, T0, catalogo, eventosBase, min } from './fixtures';

const calcularAlertas = (estado: EstadoIncidente, ahora: number) =>
  calcular(estado, ahora, CONFIG_40);

const ingreso = (id: string, voluntarioId: string, en: number): Evento =>
  evento('ERA_INGRESO', en, 'control_era', {
    ingresoId: id,
    voluntarioId,
    equipo: 'E-1',
    sectorId: 's-int',
    tarea: 'Ataque interior',
    cilindro: CILINDRO_EN,
    presionBar: 300,
  });

describe('calcularAlertas', () => {
  it('avisa cuando nadie ha asumido el mando', () => {
    const [creado] = eventosBase();
    const alertas = calcularAlertas(proyectar([creado!], catalogo), T0);
    expect(alertas[0]?.tipo).toBe('sin_mando');
    expect(alertas[0]?.severidad).toBe('critica');
  });

  it('prioriza la reserva de aire por sobre el resto', () => {
    const estado = proyectar(
      [
        ...eventosBase(),
        ingreso('i1', 'v2', min(10)),
        evento('FACTOR_REGISTRADO', min(12), 'comandante', {
          factor: {
            id: 'f1',
            categoria: 'clima',
            origen: 'externo',
            severidad: 'info',
            descripcion: 'Viento SO 20 km/h',
          },
        }),
      ],
      catalogo,
    );
    // 10 + 41,65 min → en reserva a los 52 min
    const alertas = calcularAlertas(estado, min(53));
    expect(alertas[0]?.tipo).toBe('era_reserva');
    expect(alertas.map((a) => a.tipo)).toContain('factor');
  });

  it('escala la falta de reporte a crítica al doble del intervalo', () => {
    const estado = proyectar([...eventosBase(), ingreso('i1', 'v2', min(10))], catalogo);
    const a1 = calcularAlertas(estado, min(22)).find((a) => a.tipo === 'era_sin_reporte');
    const a2 = calcularAlertas(estado, min(31)).find((a) => a.tipo === 'era_sin_reporte');
    expect(a1?.severidad).toBe('atencion');
    expect(a2?.severidad).toBe('critica');
  });

  it('informa el retorno una sola vez por binomio', () => {
    const estado = proyectar(
      [
        ...eventosBase(),
        evento('UNIDAD_LLEGO', min(6), 'recursos', { unidadId: 'u-b3', dotacion: ['v3', 'v4'] }),
        ingreso('i1', 'v3', min(10)),
        ingreso('i2', 'v4', min(10)),
      ],
      catalogo,
    );
    const alertas = calcularAlertas(estado, min(32)).filter((a) => a.tipo === 'era_retorno');
    expect(alertas).toHaveLength(1);
    expect(alertas[0]?.titulo).toBe('Equipo E-1 debe iniciar la salida');
    expect(alertas[0]?.detalle).toContain('Marta Díaz (3ª)');
    expect(alertas[0]?.detalle).toContain('Pedro Vera (3ª)');
  });

  it('agrupa al personal que necesita descanso', () => {
    const estado = proyectar(
      [
        ...eventosBase(),
        ingreso('i1', 'v2', min(10)),
        evento('ERA_SALIDA', min(30), 'control_era', { ingresoId: 'i1', presionBar: 120 }),
        ingreso('i2', 'v2', min(35)),
        evento('ERA_SALIDA', min(55), 'control_era', { ingresoId: 'i2', presionBar: 110 }),
      ],
      catalogo,
    );
    const descanso = calcularAlertas(estado, min(56)).find((a) => a.tipo === 'descanso');
    expect(descanso?.titulo).toBe('1 voluntario requiere descanso');
    expect(descanso?.detalle).toContain('Luis Soto (1ª)');
  });

  it('un factor resuelto deja de alertar', () => {
    const eventos = [
      ...eventosBase(),
      evento('FACTOR_REGISTRADO', min(12), 'comandante', {
        factor: {
          id: 'f1',
          categoria: 'agua',
          origen: 'externo',
          severidad: 'critica',
          descripcion: 'Grifo sin presión',
        },
      }),
      evento('FACTOR_RESUELTO', min(40), 'comandante', {
        factorId: 'f1',
        nota: 'Abastecimiento con aljibe',
      }),
    ];
    const antes = proyectar(eventos, catalogo, min(30));
    const despues = proyectar(eventos, catalogo, min(41));
    expect(calcularAlertas(antes, min(30)).some((a) => a.id === 'factor:f1')).toBe(true);
    expect(calcularAlertas(despues, min(41)).some((a) => a.id === 'factor:f1')).toBe(false);
  });

  it('un incidente cerrado no genera alertas', () => {
    const estado = proyectar(
      [...eventosBase(), evento('FASE_CAMBIADA', min(60), 'comandante', { fase: 'cerrado' })],
      catalogo,
    );
    expect(calcularAlertas(estado, min(61))).toEqual([]);
  });
});

/** La alerta de un tipo en el minuto `m`, tras aplicar los eventos sobre el incidente base. */
const alertaEn = (m: number, tipo: TipoAlerta, ...eventos: Evento[]) =>
  calcularAlertas(proyectar([...eventosBase(), ...eventos], catalogo), min(m)).find(
    (a) => a.tipo === tipo,
  );
const llegaB3 = (m: number) =>
  evento('UNIDAD_LLEGO', min(m), 'recursos', { unidadId: 'u-b3', dotacion: ['v3', 'v4'] });
const reporte = (id: string, m: number, presionBar: number) =>
  evento('ERA_REPORTE', min(m), 'control_era', { ingresoId: id, presionBar });
const emergencia = (id: string, m: number) =>
  evento('ERA_EMERGENCIA', min(m), 'control_era', { ingresoId: id, descripcion: 'Desorientado' });

describe('alertas de aire', () => {
  it('la emergencia nombra a la persona y no se repite como falta de reporte', () => {
    const eventos = [ingreso('i1', 'v2', min(10)), emergencia('i1', 15)];
    expect(alertaEn(40, 'era_emergencia', ...eventos)).toMatchObject({
      severidad: 'critica',
      titulo: 'EMERGENCIA: Luis Soto (1ª)',
      detalle: 'Desorientado. Equipo E-1 en Interior, 30 min dentro.',
      desde: min(15),
    });
    expect(alertaEn(40, 'era_sin_reporte', ...eventos)).toBeUndefined();
    expect(alertaEn(40, 'era_retorno', ...eventos)).toBeUndefined();
  });

  describe('emergencia de quien ya figura fuera', () => {
    const salida = (id: string, m: number) =>
      evento('ERA_SALIDA', min(m), 'control_era', { ingresoId: id, presionBar: 150 });
    const tardia = [ingreso('i1', 'v2', min(10)), salida('i1', 20), emergencia('i1', 22)];
    const resuelta = evento('ERA_EMERGENCIA_RESUELTA', min(30), 'control_era', { ingresoId: 'i1' });

    it('es crítica, va primero y pide confirmar dónde está', () => {
      const estado = proyectar([...eventosBase(), ...tardia], catalogo);
      expect(calcularAlertas(estado, min(25))[0]).toMatchObject({
        tipo: 'era_emergencia',
        severidad: 'critica',
        titulo: 'EMERGENCIA: Luis Soto (1ª)',
        detalle: 'Figura fuera desde las 14:20: confirma dónde está. Desorientado.',
        desde: min(22),
        referencia: { tipo: 'ingreso_era', id: 'i1' },
      });
      expect(estado.avisos).toHaveLength(1);
    });

    it('sigue hasta que alguien la resuelve, aunque se corrija el ingreso y vuelva a salir', () => {
      const corregido = [...tardia, ingreso('i2', 'v2', min(24))];
      expect(alertaEn(25, 'era_emergencia', ...corregido)?.detalle).toContain(
        'Figura dentro con el equipo E-1: confirma dónde está.',
      );
      expect(alertaEn(29, 'era_emergencia', ...corregido, salida('i2', 28))).toBeDefined();
      expect(alertaEn(31, 'era_emergencia', ...tardia, resuelta)).toBeUndefined();
    });

    it('una emergencia anterior a la salida termina con ella, como siempre', () => {
      const eventos = [ingreso('i1', 'v2', min(10)), emergencia('i1', 15), salida('i1', 20)];
      expect(alertaEn(19, 'era_emergencia', ...eventos.slice(0, 2))).toBeDefined();
      expect(alertaEn(21, 'era_emergencia', ...eventos)).toBeUndefined();
    });
  });

  it('quien no sale pasa de la reserva al aire excedido', () => {
    const i = ingreso('i1', 'v2', min(10));
    expect(alertaEn(53, 'era_reserva', i)?.titulo).toBe('Luis Soto (1ª) en reserva de aire');
    expect(alertaEn(53, 'era_excedido', i)).toBeUndefined();
    expect(alertaEn(58, 'era_excedido', i)).toMatchObject({
      severidad: 'critica',
      titulo: 'Luis Soto (1ª) excedió su tiempo de aire',
    });
    expect(alertaEn(58, 'era_reserva', i)).toBeUndefined();
  });

  it('avisa antes del retorno, con el equipo que sale primero al comienzo', () => {
    const e1 = ingreso('i1', 'v2', min(10));
    expect(alertaEn(29, 'era_proximo_retorno', e1)?.titulo).toMatch(/^Equipo E-1 sale en \d min$/);

    // Entra después, pero con menos aire: debe salir antes que el E-1.
    const e2 = evento('ERA_INGRESO', min(11), 'control_era', {
      ingresoId: 'i2',
      voluntarioId: 'v3',
      equipo: 'E-2',
      sectorId: 's-int',
      tarea: 'Ataque interior',
      cilindro: CILINDRO_EN,
      presionBar: 280,
    });
    const varios = alertaEn(29, 'era_proximo_retorno', llegaB3(6), e1, e2);
    expect(varios?.titulo).toBe('2 equipos salen en los próximos 3 min');
    expect(varios?.detalle).toMatch(/^Prepara el relevo: E-2 a las .*, E-1 a las /);
  });

  it('basta con que reporte uno del equipo', () => {
    const binomio = [llegaB3(6), ingreso('i1', 'v3', min(10)), ingreso('i2', 'v4', min(10))];
    expect(alertaEn(24, 'era_sin_reporte', ...binomio)).toBeDefined();
    for (const id of ['i1', 'i2']) {
      expect(alertaEn(24, 'era_sin_reporte', ...binomio, reporte(id, 20, 260))).toBeUndefined();
    }
  });

  it('un ingreso a un sector sin definir se informa igual', () => {
    const i = evento('ERA_INGRESO', min(10), 'control_era', {
      ingresoId: 'i1',
      voluntarioId: 'v2',
      equipo: 'E-1',
      sectorId: 's-otro',
      tarea: 'Rescate',
      cilindro: CILINDRO_EN,
      presionBar: 300,
    });
    expect(alertaEn(24, 'era_sin_reporte', i)?.detalle).toContain(
      'Equipo E-1 en sector sin definir',
    );
  });
});

describe('alertas de factores', () => {
  const factor = (sectorId?: string) =>
    evento('FACTOR_REGISTRADO', min(12), 'comandante', {
      factor: {
        id: 'f1',
        categoria: 'clima',
        origen: 'externo',
        severidad: 'atencion',
        descripcion: 'Viento fuerte',
        ...(sectorId ? { sectorId } : {}),
      },
    });

  it('dice en qué sector está, si se indicó', () => {
    expect(alertaEn(13, 'factor', factor())?.detalle).toBe(
      'Clima, factor externo desde las 14:12.',
    );
    expect(alertaEn(13, 'factor', factor('s-int'))?.detalle).toContain(', en Interior.');
    expect(alertaEn(13, 'factor', factor('s-otro'))?.detalle).toContain(', en sector sin definir.');
  });
});

describe('alertas de personal', () => {
  it('pide relevo a las 4 horas continuas, salvo a quien está descansando', () => {
    expect(alertaEn(244, 'relevo')).toBeUndefined();
    expect(alertaEn(245, 'relevo')).toMatchObject({
      titulo: '2 voluntarios superan 4 h continuas',
      detalle: 'Planifica relevos: Ana Rojas (1ª), Luis Soto (1ª).',
    });
    const descansa = evento('PERSONAL_ESTADO', min(230), 'recursos', {
      voluntarioId: 'v2',
      estado: 'en_descanso',
    });
    expect(alertaEn(245, 'relevo', descansa)).toMatchObject({
      titulo: '1 voluntario supera 4 h continuas',
      detalle: 'Planifica relevos: Ana Rojas (1ª).',
    });
  });

  it('agrupa a varios que requieren descanso', () => {
    const eventos = ['v3', 'v4'].flatMap((v) => [
      ingreso(`i-${v}`, v, min(10)),
      evento('ERA_SALIDA', min(25), 'control_era', { ingresoId: `i-${v}`, presionBar: 120 }),
    ]);
    expect(alertaEn(26, 'descanso', llegaB3(6), ...eventos)).toMatchObject({
      titulo: '2 voluntarios requieren descanso',
      detalle: 'Usaron 45 min o más de cilindro: Marta Díaz (3ª); Pedro Vera (3ª).',
    });
  });

  it('nombra igual a quien no está en el catálogo o no tiene una compañía conocida', () => {
    const sinCompania = {
      ...catalogo,
      companias: catalogo.companias.filter((c) => c.id !== 'c1'),
    };
    const eventos = [
      ...eventosBase(),
      evento('PERSONAL_LLEGO', min(5), 'recursos', { voluntarioId: 'v99' }),
    ];
    const relevo = calcularAlertas(proyectar(eventos, sinCompania), min(245)).find(
      (a) => a.tipo === 'relevo',
    );
    expect(relevo?.detalle).toBe('Planifica relevos: Ana Rojas, Luis Soto, v99.');
  });
});

describe('alerta de reserva de carros', () => {
  const pasaA = (unidadId: string, estado: EstadoRecurso) =>
    evento('UNIDAD_ESTADO', min(10), 'recursos', { unidadId, estado, sectorId: 's-int' });
  const todosTrabajando = [llegaB3(6), pasaA('u-b1', 'asignado'), pasaA('u-b3', 'asignado')];

  it('avisa si todos los carros están trabajando y el incidente sigue activo', () => {
    expect(alertaEn(11, 'sin_reserva', ...todosTrabajando)?.severidad).toBe('atencion');
    const controlado = evento('FASE_CAMBIADA', min(10), 'comandante', { fase: 'controlado' });
    expect(alertaEn(11, 'sin_reserva', ...todosTrabajando, controlado)).toBeUndefined();
  });

  it('no avisa con un carro en espera ni cuando hay uno solo', () => {
    expect(alertaEn(11, 'sin_reserva', llegaB3(6), pasaA('u-b1', 'asignado'))).toBeUndefined();
    expect(alertaEn(11, 'sin_reserva', pasaA('u-b1', 'asignado'))).toBeUndefined();
  });
});

describe('alerta de grifo', () => {
  it('nombra a todos los carros que usan un grifo dañado', () => {
    const usa = (unidadId: string) =>
      evento('UNIDAD_UBICADA', min(8), 'recursos', {
        unidadId,
        ubicacion: { lat: -36.8, lng: -73.05 },
        grifoId: 'g-1',
      });
    const danado = evento('GRIFO_ESTADO', min(9), 'recursos', { grifoId: 'g-1', estado: 'danado' });
    expect(alertaEn(10, 'grifo', llegaB3(6), usa('u-b1'), usa('u-b3'), danado)).toMatchObject({
      severidad: 'atencion',
      titulo: 'B-1 y B-3 usan un grifo dañado',
      desde: min(9),
    });
  });
});

describe('alerta de fin de periodo', () => {
  const periodo = evento('PERIODO_INICIADO', min(10), 'comandante', {
    numero: 1,
    fin: min(120),
    objetivos: ['Contener el fuego'],
  });

  it.each([
    [104, undefined, undefined],
    [105, 'info', 'Periodo operacional 1 termina en 15 min'],
    [121, 'atencion', 'Periodo operacional 1 vencido'],
  ])('en el minuto %i: %s', (m, severidad, titulo) => {
    const alerta = alertaEn(m, 'fin_periodo', periodo);
    expect(alerta?.severidad).toBe(severidad);
    expect(alerta?.titulo).toBe(titulo);
  });
});

describe('orden de las alertas', () => {
  const alerta = (id: string, datos: Partial<Alerta>): Alerta => ({
    id,
    tipo: 'factor',
    severidad: 'atencion',
    titulo: id,
    detalle: '',
    ...datos,
  });

  it('va por severidad, después por riesgo y después por antigüedad', () => {
    const orden = [
      alerta('sin hora', {}),
      alerta('reciente', { desde: 20 }),
      alerta('antigua', { desde: 10 }),
      alerta('salida', { tipo: 'era_retorno', desde: 30 }),
      alerta('informativa', { tipo: 'era_retorno', severidad: 'info', desde: 1 }),
      alerta('crítica', { tipo: 'fin_periodo', severidad: 'critica' }),
    ]
      .sort(compararAlertas)
      .map((a) => a.id);
    expect(orden).toEqual(['crítica', 'salida', 'antigua', 'reciente', 'sin hora', 'informativa']);
  });
});
