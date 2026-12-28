import { describe, expect, it } from 'vitest';
import {
  TRADUCTORES,
  VERSION_FORMATO,
  evento,
  generarBitacora,
  leerEvento,
  proyectar,
  type EventoGuardado,
  type TipoEvento,
} from '../src';
import { catalogo, eventosBase, min } from './fixtures';

const guardado = (tipo: string, datos: unknown, version?: number, minuto = 10): EventoGuardado => ({
  id: `ev-${tipo}-${minuto}`,
  tipo,
  en: min(minuto),
  autor: 'comandante',
  datos,
  ...(version === undefined ? {} : { version }),
});

describe('versión de los eventos', () => {
  it('cada evento nuevo se escribe en el formato vigente', () => {
    expect(evento('NOTA', min(1), 'comandante', { texto: 'x' }).version).toBe(1);
    expect(
      evento('UNIDAD_ESTADO', min(1), 'recursos', { unidadId: 'u-b1', estado: 'en_espera' })
        .version,
    ).toBe(2);
  });

  it('hay un traductor para cada paso entre versiones', () => {
    for (const [tipo, vigente] of Object.entries(VERSION_FORMATO)) {
      const pasos = Object.keys(TRADUCTORES[tipo as TipoEvento] ?? {}).map(Number);
      expect(pasos, tipo).toEqual(Array.from({ length: vigente - 1 }, (_, i) => i + 1));
    }
  });

  it('un evento vigente se usa tal cual', () => {
    const e = evento('NOTA', min(1), 'comandante', { texto: 'x' });
    expect(leerEvento(e)).toEqual({ evento: e });
  });

  it('traduce el vocabulario anterior al SCI sin tocar lo guardado', () => {
    const antiguos = [
      guardado('UNIDAD_ESTADO', { unidadId: 'u-b1', estado: 'en_concentracion' }, 1, 11),
      guardado(
        'PERSONAL_ESTADO',
        { voluntarioId: 'v2', estado: 'en_concentracion' },
        undefined,
        12,
      ),
      guardado(
        'PUNTO_MARCADO',
        { punto: { id: 'p1', tipo: 'puesto_mando', ubicacion: { lat: -36.8, lng: -73.05 } } },
        1,
        13,
      ),
      guardado(
        'PUNTO_MARCADO',
        { punto: { id: 'p2', tipo: 'concentracion', ubicacion: { lat: -36.8, lng: -73.05 } } },
        1,
        14,
      ),
    ];
    const copia = JSON.stringify(antiguos);
    const estado = proyectar([...eventosBase(), ...antiguos], catalogo);

    expect(estado.avisos).toEqual([]);
    expect(estado.unidades[0]?.estado).toBe('en_espera');
    expect(estado.personal.find((p) => p.voluntarioId === 'v2')?.estado).toBe('en_espera');
    expect(estado.puntos.map((p) => p.tipo)).toEqual(['puesto_comando', 'area_espera']);
    expect(generarBitacora(estado)).toHaveLength(eventosBase().length + antiguos.length);
    expect(JSON.stringify(antiguos)).toBe(copia);
  });

  it('un evento de la versión 1 con el vocabulario nuevo queda igual', () => {
    // Así quedaron los que reescribió la migración de la v0.2.0.
    const datos = { unidadId: 'u-b1', estado: 'en_espera' };
    expect(leerEvento(guardado('UNIDAD_ESTADO', datos, 1))).toMatchObject({
      evento: { version: 2, datos },
    });
  });

  it('un registro de una app más nueva se informa y no se aplica', () => {
    const estado = proyectar(
      [
        ...eventosBase(),
        guardado('UNIDAD_ESTADO', { unidadId: 'u-b1', estado: 'asignado' }, 99, 11),
        guardado('TIPO_FUTURO', {}, 1, 12),
      ],
      catalogo,
    );
    expect(estado.unidades[0]?.estado).toBe('en_espera');
    expect(estado.avisos.map((a) => `${a.registro}: ${a.motivo}`)).toEqual([
      expect.stringMatching(/^Estado de un carro: .*versión más nueva/),
      expect.stringMatching(/^Registro desconocido: .*no conoce este tipo/),
    ]);
  });

  it('un registro antiguo sin datos se informa en vez de fallar', () => {
    expect(leerEvento(guardado('UNIDAD_ESTADO', null, 1))).toEqual({
      problema: expect.stringContaining('(datos)'),
    });
    expect(leerEvento(guardado('PUNTO_MARCADO', { punto: null }, 1))).toEqual({
      problema: expect.stringContaining('(punto)'),
    });
  });
});
