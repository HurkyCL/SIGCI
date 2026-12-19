import { describe, expect, it } from 'vitest';
import {
  calcularAlertas as calcular,
  evento,
  proyectar,
  type EstadoIncidente,
  type Evento,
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
