'use client';

import {
  calcularAlertas,
  CONFIG_POR_DEFECTO,
  evento,
  proyectar,
  resumir,
  type Alerta,
  type ConfigOperativa,
  type DatosEvento,
  type EstadoIncidente,
  type Evento,
  type Instante,
  type ResumenIncidente,
  type RolUsuario,
  type TipoEvento,
} from '@sigci/core';
import { cederControl, generarIncidenteDemo } from '@sigci/simulador';
import { useCallback, useEffect, useMemo, useState } from 'react';

/** Momentos del escenario a los que se puede saltar desde la barra de la demo. */
export const MOMENTOS_CLAVE = [
  { minuto: 3, nombre: 'Antes de que alguien asuma el mando' },
  { minuto: 58.5, nombre: 'Emergencia en el interior' },
  { minuto: 70.5, nombre: 'Colapso de techumbre' },
  { minuto: 129.5, nombre: 'Equipo sin reporte' },
  { minuto: 240.5, nombre: 'Relevo de mando' },
  { minuto: 322, nombre: 'Incendio extinguido' },
] as const;

export const VELOCIDADES = [1, 10, 30, 60] as const;
export type Velocidad = (typeof VELOCIDADES)[number];

const MINUTO_INICIAL = 50;
const INTERVALO_MS = 250;

export interface Simulacion {
  estado: EstadoIncidente;
  alertas: Alerta[];
  resumen: ResumenIncidente;
  config: ConfigOperativa;
  ahora: Instante;
  inicio: Instante;
  minuto: number;
  duracionMin: number;
  reproduciendo: boolean;
  velocidad: Velocidad;
  eventosUsuario: number;
  alternarReproduccion: () => void;
  fijarReproduccion: (reproducir: boolean) => void;
  cambiarVelocidad: (v: Velocidad) => void;
  irA: (minuto: number) => void;
  registrar: <T extends TipoEvento>(tipo: T, autor: RolUsuario, datos: DatosEvento<T>) => void;
}

export function useSimulacion(): Simulacion {
  const demo = useMemo(() => generarIncidenteDemo(), []);
  const [minuto, setMinuto] = useState(MINUTO_INICIAL);
  const [reproduciendo, setReproduciendo] = useState(true);
  const [velocidad, setVelocidad] = useState<Velocidad>(10);
  const [propios, setPropios] = useState<Evento[]>([]);

  useEffect(() => {
    if (!reproduciendo) return;
    const id = window.setInterval(() => {
      setMinuto((m) => {
        const siguiente = m + (velocidad * INTERVALO_MS) / 60_000;
        if (siguiente >= demo.duracionMin) {
          setReproduciendo(false);
          return demo.duracionMin;
        }
        return siguiente;
      });
    }, INTERVALO_MS);
    return () => window.clearInterval(id);
  }, [reproduciendo, velocidad, demo.duracionMin]);

  // Se redondea al segundo para no recalcular más de lo necesario.
  const ahora = demo.inicio + Math.floor(minuto * 60) * 1000;

  // El guion cede el control de lo que el usuario intervino, para no generar eventos imposibles.
  const todos = useMemo(
    () => [...cederControl(demo.eventos, propios), ...propios],
    [demo.eventos, propios],
  );
  const estado = useMemo(
    () => proyectar(todos, demo.catalogo, ahora),
    [todos, demo.catalogo, ahora],
  );
  const alertas = useMemo(
    () => calcularAlertas(estado, ahora, CONFIG_POR_DEFECTO),
    [estado, ahora],
  );
  const resumen = useMemo(() => resumir(estado, ahora), [estado, ahora]);

  const registrar = useCallback(
    <T extends TipoEvento>(tipo: T, autor: RolUsuario, datos: DatosEvento<T>) => {
      setPropios((lista) => [...lista, evento(tipo, ahora, autor, datos)]);
    },
    [ahora],
  );

  return {
    estado,
    alertas,
    resumen,
    config: CONFIG_POR_DEFECTO,
    ahora,
    inicio: demo.inicio,
    minuto,
    duracionMin: demo.duracionMin,
    reproduciendo,
    velocidad,
    eventosUsuario: propios.length,
    alternarReproduccion: () => setReproduciendo((r) => !r),
    fijarReproduccion: setReproduciendo,
    cambiarVelocidad: setVelocidad,
    irA: (m: number) => setMinuto(Math.max(0, Math.min(demo.duracionMin, m))),
    registrar,
  };
}
