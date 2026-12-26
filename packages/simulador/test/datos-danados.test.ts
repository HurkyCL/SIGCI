import {
  CONFIG_POR_DEFECTO,
  VERSION_FORMATO,
  calcularAlertas,
  datoInvalido,
  generarBitacora,
  proyectar,
  resumir,
} from '@sigci/core';
import { describe, expect, it } from 'vitest';
import { generarIncidenteDemo } from '../src';
import { danar, ejemplos } from './danar';

const demo = generarIncidenteDemo();
const porTipo = ejemplos(demo.eventos);

describe('un evento dañado no deja a nadie sin tablero', () => {
  it('la demo tiene un ejemplo de cada tipo, todos con datos válidos', () => {
    expect([...porTipo.keys()].sort()).toEqual(Object.keys(VERSION_FORMATO).sort());
    for (const e of demo.eventos) expect(datoInvalido(e.tipo, e.datos), e.id).toBeUndefined();
  });

  it.each([...porTipo.keys()])('%s', (tipo) => {
    const original = porTipo.get(tipo)!;
    // Contexto corto: lo que pasó cerca del evento, para que cada variante se calcule rápido.
    const i = demo.eventos.indexOf(original);
    const contexto = demo.eventos.filter((e, j) => j < 60 || Math.abs(j - i) < 30);
    const posicion = contexto.indexOf(original);

    for (const { caso, evento } of danar(original)) {
      const eventos = contexto.map((e, j) => (j === posicion ? evento : e));
      const ahora = Math.max(contexto.at(-1)!.en, original.en);
      const calcular = () => {
        const estado = proyectar(eventos, demo.catalogo);
        calcularAlertas(estado, ahora, CONFIG_POR_DEFECTO);
        resumir(estado, ahora);
        generarBitacora(estado);
        return estado;
      };
      expect(calcular, caso).not.toThrow();
      // Si no se pudo leer, no se aplica en silencio: alguien se entera.
      if (datoInvalido(tipo, evento.datos) !== undefined) {
        const aviso = calcular().avisos.find((a) => a.eventoId === original.id);
        expect(aviso?.motivo, caso).toContain('incompletos o dañados');
      }
    }
  });
});
