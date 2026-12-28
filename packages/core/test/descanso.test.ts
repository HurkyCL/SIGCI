import { describe, expect, it } from 'vitest';
import {
  CILINDRO_4500_30,
  CILINDRO_4500_45,
  CILINDRO_4500_60,
  CILINDRO_2216_30,
  CILINDRO_EN_300,
  calcularAlertas,
  evaluarDescanso,
  evento,
  proyectar,
  type Cilindro,
  type EstadoRecurso,
  type Evento,
} from '../src';
import { catalogo, eventosBase, min } from './fixtures';

/** Luis Soto (v2) usa un cilindro completo: entra en `m` y sale 10 minutos después. */
const cilindro = (m: number, c: Cilindro): Evento[] => [
  evento('ERA_INGRESO', min(m), 'control_era', {
    ingresoId: `i${m}`,
    voluntarioId: 'v2',
    equipo: `E-${m}`,
    sectorId: 's-int',
    tarea: 'Ataque',
    cilindro: c,
    presionBar: c.presionNominalBar,
  }),
  evento('ERA_SALIDA', min(m + 10), 'control_era', { ingresoId: `i${m}`, presionBar: 120 }),
];
const pasaA = (m: number, estado: EstadoRecurso) =>
  evento('PERSONAL_ESTADO', min(m), 'recursos', { voluntarioId: 'v2', estado });

const estadoCon = (...eventos: Evento[]) => proyectar([...eventosBase(), ...eventos], catalogo);
const evaluar = (m: number, ...eventos: Evento[]) =>
  evaluarDescanso(
    estadoCon(...eventos).personal.find((p) => p.voluntarioId === 'v2')!,
    min(m),
  );

describe('cuándo se requiere descanso', () => {
  it.each([
    ['uno de 45', [CILINDRO_4500_45], true],
    ['uno de 60', [CILINDRO_4500_60], true],
    ['uno europeo de 300 bar, de 51 minutos nominales', [CILINDRO_EN_300], true],
    ['uno de 30', [CILINDRO_4500_30], false],
    ['uno de 30 de baja presión', [CILINDRO_2216_30], false],
    ['dos de 30', [CILINDRO_4500_30, CILINDRO_2216_30], true],
    ['ninguno', [], false],
  ])('tras %s: %s', (_caso, cilindros, esperado) => {
    const eventos = cilindros.flatMap((c, i) => cilindro(10 + i * 15, c));
    expect(evaluar(50, ...eventos)).toMatchObject({
      cilindrosSeguidos: cilindros.length,
      requiereDescanso: esperado,
    });
  });
});

describe('cuánto debe durar', () => {
  const trabajo = cilindro(10, CILINDRO_4500_45); // sale en el minuto 20

  it('mientras descansa informa cuánto falta y no lo vuelve a pedir', () => {
    expect(evaluar(30, ...trabajo, pasaA(22, 'en_descanso'))).toMatchObject({
      requiereDescanso: false,
      faltanMin: 12,
      cilindrosSeguidos: 1,
    });
    expect(evaluar(42, ...trabajo, pasaA(22, 'en_descanso'))).toMatchObject({
      requiereDescanso: false,
      faltanMin: 0,
      cilindrosSeguidos: 0,
    });
  });

  it('a los 20 minutos reinicia los cilindros y el tiempo continuo', () => {
    const r = evaluar(50, ...trabajo, pasaA(22, 'en_descanso'), pasaA(42, 'en_espera'));
    expect(r).toEqual({ cilindrosSeguidos: 0, minutosContinuos: 8, requiereDescanso: false });
  });

  it('si vuelve antes, la cuenta no se reinicia y sigue pidiendo descanso', () => {
    const r = evaluar(50, ...trabajo, pasaA(22, 'en_descanso'), pasaA(34, 'en_espera'));
    expect(r).toEqual({
      cilindrosSeguidos: 1,
      minutosContinuos: 45,
      requiereDescanso: true,
      descansoIncompletoMin: 12,
    });
  });

  it('entrar con ERA directo desde el descanso también lo interrumpe', () => {
    const r = evaluar(50, ...trabajo, pasaA(22, 'en_descanso'), ...cilindro(30, CILINDRO_4500_30));
    expect(r).toMatchObject({
      cilindrosSeguidos: 2,
      requiereDescanso: true,
      descansoIncompletoMin: 8,
    });
  });

  it('dos descansos cortos no suman uno; uno completo después salda la cuenta', () => {
    const cortos = [
      ...trabajo,
      pasaA(22, 'en_descanso'),
      pasaA(34, 'en_espera'),
      pasaA(36, 'en_descanso'),
      pasaA(48, 'en_espera'),
    ];
    expect(evaluar(50, ...cortos).requiereDescanso).toBe(true);
    expect(evaluar(80, ...cortos, pasaA(50, 'en_descanso'), pasaA(70, 'en_espera'))).toEqual({
      cilindrosSeguidos: 0,
      minutosContinuos: 10,
      requiereDescanso: false,
    });
  });

  it('registrar dos veces el mismo descanso no lo reinicia', () => {
    const r = evaluar(43, ...trabajo, pasaA(22, 'en_descanso'), pasaA(30, 'en_descanso'));
    expect(r.faltanMin).toBe(0);
  });
});

describe('alerta de descanso', () => {
  const alerta = (m: number, ...eventos: Evento[]) =>
    calcularAlertas(estadoCon(...eventos), min(m)).find((a) => a.tipo === 'descanso');

  it('nombra a quien volvió antes de tiempo y cuánto descansó', () => {
    const eventos = [
      ...cilindro(10, CILINDRO_4500_60),
      pasaA(22, 'en_descanso'),
      pasaA(34, 'en_espera'),
    ];
    expect(alerta(21, ...eventos.slice(0, 2))).toMatchObject({
      titulo: '1 voluntario requiere descanso',
      detalle: 'Usó 45 min o más de cilindro: Luis Soto (1ª).',
    });
    expect(alerta(35, ...eventos)?.detalle).toBe(
      'Usó 45 min o más de cilindro: Luis Soto (1ª), que volvió tras descansar 12 min de 20.',
    );
  });

  it('no aparece mientras descansa ni mientras está dentro', () => {
    const trabajo = cilindro(10, CILINDRO_4500_45);
    expect(alerta(23, ...trabajo, pasaA(22, 'en_descanso'))).toBeUndefined();
    expect(alerta(26, ...trabajo, cilindro(25, CILINDRO_4500_45)[0]!)).toBeUndefined();
  });
});
