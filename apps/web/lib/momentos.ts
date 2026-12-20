/**
 * Momentos del escenario de la demo: se puede saltar a ellos desde la barra de la demo, desde la
 * línea de tiempo de la página de inicio y desde el manual (/demo?minuto=…&vista=…).
 */
export interface MomentoClave {
  minuto: number;
  nombre: string;
  /** Qué se ve en ese momento, en una frase. */
  descripcion: string;
  vista: 'tablero' | 'mapa' | 'mando' | 'era' | 'recursos' | 'factores' | 'bitacora';
  critico?: boolean;
}

export const MOMENTOS_CLAVE: readonly MomentoClave[] = [
  {
    minuto: 3,
    nombre: 'Antes de que alguien asuma el mando',
    descripcion: 'Suena la alarma y nadie ha asumido el mando todavía: SIGCI lo pide.',
    vista: 'mando',
  },
  {
    minuto: 58.5,
    nombre: 'Emergencia en el interior',
    descripcion: 'Un bombero declara emergencia: su equipo pasa primero en todas las vistas.',
    vista: 'tablero',
    critico: true,
  },
  {
    minuto: 70.5,
    nombre: 'Colapso de techumbre',
    descripcion: 'El CI ordena salir del interior (7-8) y marca el peligro en el mapa.',
    vista: 'mapa',
  },
  {
    minuto: 132,
    nombre: 'Equipo sin reporte',
    descripcion: 'Un equipo pasa diez minutos sin informar su presión.',
    vista: 'era',
  },
  {
    minuto: 150.5,
    nombre: 'Incendio controlado',
    descripcion: 'Situación controlada (6-7): empieza el enfriamiento y la remoción.',
    vista: 'bitacora',
  },
  {
    minuto: 240.5,
    nombre: 'Relevo de mando',
    descripcion: 'Empieza el tercer periodo y el Segundo Comandante toma el mando.',
    vista: 'mando',
  },
  {
    minuto: 322,
    nombre: 'Incendio extinguido',
    descripcion: 'Retiro escalonado de carros y bitácora lista para el informe.',
    vista: 'bitacora',
  },
];

/** Enlace a la demo en un momento y una vista. */
export const enlaceDemo = (m: Pick<MomentoClave, 'minuto' | 'vista'>) =>
  `/demo?minuto=${m.minuto}&vista=${m.vista}`;
