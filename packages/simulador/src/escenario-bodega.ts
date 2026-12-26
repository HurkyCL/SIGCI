import {
  CILINDRO_4500_45,
  CILINDRO_4500_60,
  CONFIG_POR_DEFECTO,
  evento,
  minutosNominales,
  ordenarEventos,
  presionDeRetorno,
  volumenAguaL,
  type Catalogo,
  type Cilindro,
  type DatosEvento,
  type Evento,
  type Id,
  type Instante,
  type RolUsuario,
  type Sector,
  type TipoEvento,
} from '@sigci/core';
import { Aleatorio } from './aleatorio';
import { crearCatalogoDemo } from './catalogo-demo';
import { CENTRO_DEMO, areaRectangular, enMetros } from './ciudad-demo';

/**
 * Escenario de demostración: incendio en una bodega de neumáticos (10-0-4) que dura 6 horas.
 * Todo es ficticio. El escenario combina eventos guionizados (llegadas, mando, factores) con
 * una simulación minuto a minuto de los equipos bajo ERA: consumo de aire, reportes, salidas,
 * cambios de cilindro y descansos.
 */

export interface OpcionesEscenario {
  /** Instante de la alarma. Por defecto, una tarde de verano. */
  inicio?: Instante;
  semilla?: number;
}

export interface IncidenteSimulado {
  catalogo: Catalogo;
  eventos: Evento[];
  inicio: Instante;
  fin: Instante;
  duracionMin: number;
}

export const DURACION_DEMO_MIN = 360;
export const CILINDRO_DEMO = CILINDRO_4500_45;

/**
 * En el Cuerpo conviven cilindros de 4500 psi de 45 y de 60 minutos. En la demo, la 3ª, la 4ª y la
 * 7ª usan los de 60; las demás, los de 45. Un binomio puede salir con cilindros distintos.
 */
const COMPANIAS_CON_CILINDRO_60 = new Set(['c3', 'c4', 'c7']);
export const cilindroDeCompania = (companiaId: Id): Cilindro =>
  COMPANIAS_CON_CILINDRO_60.has(companiaId) ? CILINDRO_4500_60 : CILINDRO_4500_45;

export const SECTORES_DEMO: Sector[] = [
  {
    id: 's-a',
    nombre: 'Frente norte',
    zona: 'caliente',
    descripcion: 'Fachada y acceso principal de la bodega',
    geometria: areaRectangular(-58, 36, 58, 56),
  },
  {
    id: 's-b',
    nombre: 'Interior',
    zona: 'caliente',
    descripcion: 'Nave de almacenamiento',
    geometria: areaRectangular(-50, -35, 50, 35),
  },
  {
    id: 's-c',
    nombre: 'Exposición oriente',
    zona: 'tibia',
    descripcion: 'Bodega vecina expuesta al calor y al humo',
    geometria: areaRectangular(54, -40, 142, 52),
  },
  {
    id: 's-d',
    nombre: 'Abastecimiento',
    zona: 'fria',
    descripcion: 'Grifos, carros cisterna y líneas de alimentación',
    geometria: areaRectangular(-148, -80, -100, 80),
  },
];

interface PlanUnidad {
  unidadId: Id;
  llegada: number;
  asignacion?: {
    min: number;
    sectorId: Id;
    tarea: string;
    /** Dónde queda el carro, en metros desde el centro de la bodega. */
    posicion: [este: number, norte: number];
    grifoId?: Id;
  };
  /** Dónde espera un carro que viene a relevar personal y no recibe un sector. */
  posicionEnEspera?: [este: number, norte: number];
  retiro?: number;
}

const PLAN_UNIDADES: PlanUnidad[] = [
  {
    unidadId: 'u-b1',
    llegada: 6,
    asignacion: {
      min: 8,
      sectorId: 's-a',
      tarea: 'Ataque inicial por el frente norte',
      posicion: [-20, 65],
      grifoId: 'g-02',
    },
    retiro: 330,
  },
  {
    unidadId: 'u-b4',
    llegada: 9,
    asignacion: {
      min: 11,
      sectorId: 's-b',
      tarea: 'Ataque interior por el acceso poniente',
      posicion: [-60, 14],
    },
    retiro: 200,
  },
  {
    unidadId: 'u-q3',
    llegada: 11,
    asignacion: {
      min: 14,
      sectorId: 's-a',
      tarea: 'Ventilación de techumbre y salvamento',
      posicion: [26, 65],
    },
    retiro: 300,
  },
  {
    unidadId: 'u-b6',
    llegada: 13,
    asignacion: {
      min: 16,
      sectorId: 's-c',
      tarea: 'Línea de protección a la bodega vecina',
      posicion: [152, 0],
      grifoId: 'g-05',
    },
    retiro: 310,
  },
  {
    unidadId: 'u-r3',
    llegada: 15,
    asignacion: {
      min: 17,
      sectorId: 's-b',
      tarea: 'Apertura de accesos e iluminación',
      posicion: [-60, -48],
    },
    retiro: 260,
  },
  {
    unidadId: 'u-b5',
    llegada: 21,
    asignacion: {
      min: 24,
      sectorId: 's-d',
      tarea: 'Abastecimiento desde grifo alternativo',
      posicion: [-112, -50],
      grifoId: 'g-04',
    },
    retiro: 320,
  },
  {
    unidadId: 'u-z1',
    llegada: 44,
    asignacion: {
      min: 46,
      sectorId: 's-d',
      tarea: 'Abastecimiento con carro cisterna',
      posicion: [-80, 64],
    },
    retiro: 290,
  },
  {
    unidadId: 'u-b7',
    llegada: 185,
    asignacion: {
      min: 188,
      sectorId: 's-a',
      tarea: 'Relevo en el frente norte',
      posicion: [10, 67],
    },
  },
  // Va al final para no cambiar la dotación de los demás carros de la 1ª ni los sorteos.
  {
    unidadId: 'u-h1',
    llegada: 12,
    asignacion: {
      min: 15,
      sectorId: 's-c',
      tarea: 'Monitoreo de gases y control de escurrimiento',
      posicion: [100, 44],
    },
    retiro: 335,
  },
  // Relevos: con 20 minutos de descanso tras cada cilindro, la primera respuesta no alcanza. Esperan
  // en el Área de Espera y su gente entra a los sectores que lo necesitan.
  { unidadId: 'u-b10', llegada: 32, posicionEnEspera: [-196, 100], retiro: 295 },
  { unidadId: 'u-q2', llegada: 35, posicionEnEspera: [-160, 100], retiro: 265 },
  { unidadId: 'u-rx7', llegada: 38, posicionEnEspera: [-178, 118], retiro: 280 },
];

/** La Comandancia llega en su vehículo, sin dotación de carro. */
const LLEGADA_COMANDANCIA = { minuto: 19, voluntarios: ['v-cmd-1', 'v-cmd-2', 'v-cmd-3'] };

/** Equipos bajo ERA que cada sector necesita en cada minuto. */
function demandaEquipos(sectorId: Id, t: number): number {
  switch (sectorId) {
    case 's-a':
      return t >= 9 && t < 150 ? 2 : t >= 150 && t < 300 ? 1 : 0;
    case 's-b':
      return t >= 16 && t < 70 ? 2 : 0; // el colapso del minuto 70 obliga a salir del interior
    case 's-c':
      return t >= 26 && t < 200 ? 1 : 0;
    default:
      return 0;
  }
}

type EstadoSim = 'ausente' | 'disponible' | 'dentro' | 'descanso' | 'retirado';

interface VoluntarioSim {
  id: Id;
  unidadId: Id;
  puedeERA: boolean;
  cilindro: Cilindro;
  estado: EstadoSim;
  /** Minutos nominales de cilindro usados desde el último descanso. */
  minutosCilindro: number;
  /** Cilindros usados en todo el incidente: entra primero quien lleva menos. */
  cilindros: number;
  disponibleDesde: number;
  /** Cuándo empieza su próximo descanso y, si ya descansa, desde y hasta cuándo. */
  descansoDesde?: number;
  descansaDesde?: number;
  descansoHasta?: number;
}

interface MiembroEquipo {
  ingresoId: Id;
  voluntarioId: Id;
  cilindro: Cilindro;
  presionIngreso: number;
  consumoLmin: number;
}

interface EquipoSim {
  codigo: string;
  sectorId: Id;
  miembros: MiembroEquipo[];
  ingreso: number;
  salida: number;
  proximoReporte: number;
  omitirReportesHasta: number;
}

export function generarIncidenteDemo(opciones: OpcionesEscenario = {}): IncidenteSimulado {
  const inicio = opciones.inicio ?? Date.UTC(2026, 0, 15, 17, 40); // 14:40 en Chile
  const rnd = new Aleatorio(opciones.semilla ?? 7);
  const catalogo = crearCatalogoDemo();
  const eventos: Evento[] = [];
  let secuencia = 0;
  let equiposCreados = 0;
  let ingresosCreados = 0;

  const en = (minuto: number): Instante => inicio + Math.round(minuto * 60) * 1000;
  const emitir = <T extends TipoEvento>(
    tipo: T,
    minuto: number,
    autor: RolUsuario,
    datos: DatosEvento<T>,
  ): void => {
    secuencia += 1;
    eventos.push(
      evento(tipo, en(minuto), autor, datos, `ev-${String(secuencia).padStart(4, '0')}`),
    );
  };

  // ---------- Dotaciones ----------
  const voluntarios = new Map<Id, VoluntarioSim>();
  const dotaciones = new Map<Id, Id[]>();
  const sectorDeUnidad = new Map<Id, Id | undefined>();
  const unidadesRetirandose = new Set<Id>();

  for (const plan of PLAN_UNIDADES) {
    const unidad = catalogo.unidades.find((u) => u.id === plan.unidadId)!;
    const yaAsignados = new Set([...dotaciones.values()].flat());
    const disponibles = catalogo.voluntarios.filter(
      (v) => v.companiaId === unidad.companiaId && !yaAsignados.has(v.id),
    );
    const cantidad =
      unidad.tipo === 'B'
        ? rnd.entero(unidad.dotacionMaxima - 1, unidad.dotacionMaxima)
        : unidad.dotacionMaxima;
    const dotacion = disponibles.slice(0, cantidad);
    dotaciones.set(
      plan.unidadId,
      dotacion.map((v) => v.id),
    );
    for (const v of dotacion) {
      const esOficialACargo = v.cargo === 'Capitán' || v.cargo === 'Capitana';
      voluntarios.set(v.id, {
        id: v.id,
        unidadId: plan.unidadId,
        // La dotación del cisterna abastece y la del H-1 monitorea gases desde la zona tibia:
        // ninguna entra en la rotación de ataque.
        puedeERA:
          v.certificaciones.includes('ERA') &&
          !esOficialACargo &&
          unidad.tipo !== 'Z' &&
          unidad.tipo !== 'H',
        cilindro: cilindroDeCompania(unidad.companiaId),
        estado: 'ausente',
        minutosCilindro: 0,
        cilindros: 0,
        disponibleDesde: Number.POSITIVE_INFINITY,
      });
    }
  }

  const dotacionDe = (unidadId: Id): Id[] => dotaciones.get(unidadId) ?? [];
  const primerConCargo = (unidadId: Id, cargos: string[]): Id => {
    const id = dotacionDe(unidadId).find((v) =>
      cargos.includes(catalogo.voluntarios.find((x) => x.id === v)?.cargo ?? ''),
    );
    if (!id) throw new Error(`La unidad ${unidadId} no tiene ${cargos.join('/')}`);
    return id;
  };
  const capitanB1 = primerConCargo('u-b1', ['Capitán', 'Capitana']);
  for (const id of LLEGADA_COMANDANCIA.voluntarios) {
    voluntarios.set(id, {
      id,
      unidadId: '',
      puedeERA: false,
      cilindro: CILINDRO_DEMO,
      estado: 'ausente',
      minutosCilindro: 0,
      cilindros: 0,
      disponibleDesde: Number.POSITIVE_INFINITY,
    });
  }
  const comandante = 'v-cmd-1';
  const segundoComandante = 'v-cmd-2';

  // ---------- Guion ----------
  type Accion = { minuto: number; ejecutar: () => void };
  const guion: Accion[] = [];
  const programar = (minuto: number, ejecutar: () => void) => guion.push({ minuto, ejecutar });

  programar(0, () =>
    emitir('INCIDENTE_CREADO', 0, 'comandante', {
      incidente: {
        id: 'inc-demo',
        nombre: 'Incendio en bodega de neumáticos',
        clave: '10-0-4',
        direccion: 'Camino Los Aromos 4500, Ciudad Demo',
        ubicacion: CENTRO_DEMO,
      },
    }),
  );

  programar(LLEGADA_COMANDANCIA.minuto, () => {
    for (const id of LLEGADA_COMANDANCIA.voluntarios) {
      emitir('PERSONAL_LLEGO', LLEGADA_COMANDANCIA.minuto, 'recursos', { voluntarioId: id });
      voluntarios.get(id)!.estado = 'disponible';
    }
  });

  for (const plan of PLAN_UNIDADES) {
    programar(plan.llegada, () => {
      emitir('UNIDAD_LLEGO', plan.llegada, 'recursos', {
        unidadId: plan.unidadId,
        dotacion: dotacionDe(plan.unidadId),
      });
      for (const id of dotacionDe(plan.unidadId)) {
        const v = voluntarios.get(id)!;
        v.estado = 'disponible';
        v.disponibleDesde = plan.llegada + 2;
      }
    });
    if (plan.posicionEnEspera) {
      const posicion = plan.posicionEnEspera;
      programar(plan.llegada + 0.5, () =>
        emitir('UNIDAD_UBICADA', plan.llegada + 0.5, 'recursos', {
          unidadId: plan.unidadId,
          ubicacion: enMetros(...posicion),
        }),
      );
    }
    if (plan.asignacion) {
      const a = plan.asignacion;
      programar(a.min, () => {
        emitir('UNIDAD_ESTADO', a.min, 'comandante', {
          unidadId: plan.unidadId,
          estado: 'asignado',
          sectorId: a.sectorId,
          tarea: a.tarea,
        });
        sectorDeUnidad.set(plan.unidadId, a.sectorId);
        emitir('UNIDAD_UBICADA', a.min + 0.1, 'recursos', {
          unidadId: plan.unidadId,
          ubicacion: enMetros(...a.posicion),
          ...(a.grifoId ? { grifoId: a.grifoId } : {}),
        });
      });
    }
    if (plan.retiro !== undefined) {
      const r = plan.retiro;
      programar(r - 20, () => unidadesRetirandose.add(plan.unidadId));
      programar(r, () => {
        emitir('UNIDAD_ESTADO', r, 'recursos', { unidadId: plan.unidadId, estado: 'retirado' });
        for (const id of dotacionDe(plan.unidadId)) {
          const v = voluntarios.get(id)!;
          if (v.estado === 'retirado' || v.estado === 'dentro') continue;
          emitir('PERSONAL_ESTADO', r + 0.1, 'recursos', { voluntarioId: id, estado: 'retirado' });
          v.estado = 'retirado';
        }
      });
    }
  }

  programar(6.3, () =>
    emitir('MANDO_ASUMIDO', 6.3, 'comandante', {
      voluntarioId: capitanB1,
      motivo: 'Primer oficial en llegar a la escena',
    }),
  );
  programar(7.5, () => {
    for (const sector of SECTORES_DEMO) emitir('SECTOR_DEFINIDO', 7.5, 'comandante', { sector });
    emitir('PUNTO_MARCADO', 7.6, 'comandante', {
      punto: {
        id: 'p-comando',
        tipo: 'puesto_comando',
        ubicacion: enMetros(-178, 28),
        nota: 'Plaza Los Aromos, fuera del humo',
      },
    });
    emitir('PUNTO_MARCADO', 7.7, 'comandante', {
      punto: {
        id: 'p-espera',
        tipo: 'area_espera',
        ubicacion: enMetros(-178, 86),
        nota: 'Camino Los Aromos, entre El Roble y Pasaje 2',
      },
    });
  });
  programar(16.2, () =>
    emitir('GRIFO_ESTADO', 16.2, 'recursos', {
      grifoId: 'g-05',
      estado: 'operativo',
      nota: 'Verificado al conectar el B-6',
    }),
  );
  programar(7.8, () =>
    emitir('FACTOR_REGISTRADO', 7.8, 'comandante', {
      factor: {
        id: 'f-viento',
        categoria: 'clima',
        origen: 'externo',
        severidad: 'atencion',
        descripcion: 'Viento suroeste de 25 km/h empuja el humo hacia la bodega vecina',
        sectorId: 's-c',
        viento: { desdeGrados: 225, kmh: 25 },
      },
    }),
  );
  programar(20.2, () => {
    emitir('MANDO_ASUMIDO', 20.2, 'comandante', {
      voluntarioId: comandante,
      motivo: 'Traspaso de mando: llega la Comandancia',
    });
    emitir('PERIODO_INICIADO', 20.5, 'comandante', {
      numero: 1,
      fin: en(120),
      objetivos: [
        'Proteger la bodega vecina (exposición oriente)',
        'Controlar el foco en el frente norte',
        'Asegurar el abastecimiento de agua continuo',
      ],
    });
  });
  programar(22.3, () =>
    emitir('FACTOR_REGISTRADO', 22.3, 'recursos', {
      factor: {
        id: 'f-grifo',
        categoria: 'agua',
        origen: 'externo',
        severidad: 'critica',
        descripcion: 'Grifo de Camino Los Aromos con baja presión',
        sectorId: 's-d',
      },
    }),
  );
  programar(22.4, () =>
    emitir('GRIFO_ESTADO', 22.4, 'recursos', {
      grifoId: 'g-02',
      estado: 'baja_presion',
      nota: 'Menos de 2 bar en la línea del B-1',
    }),
  );
  // El B-5 abastece al B-1 desde el G-04, y el B-1 deja el grifo con baja presión.
  programar(25.5, () =>
    emitir('UNIDAD_UBICADA', 25.5, 'recursos', { unidadId: 'u-b1', ubicacion: enMetros(-20, 65) }),
  );
  programar(23, () =>
    emitir('NOTA', 23, 'comandante', {
      texto: 'Se solicita a la Central un carro cisterna y el apoyo de la 5ª Compañía',
      clave: '2-4',
    }),
  );
  programar(25, () =>
    emitir('NOTA', 25, 'comandante', {
      texto:
        'El H-1 mide monóxido de carbono sobre el límite en la bodega vecina: se ordena evacuarla',
    }),
  );
  programar(26, () =>
    emitir('FACTOR_REGISTRADO', 26, 'comandante', {
      factor: {
        id: 'f-evacuacion',
        categoria: 'evacuacion',
        origen: 'externo',
        severidad: 'atencion',
        descripcion: 'Evacuación de 12 trabajadores de la bodega vecina',
        sectorId: 's-c',
      },
    }),
  );
  programar(28, () =>
    emitir('NOTA', 28, 'comandante', {
      texto: 'Se solicita Carabineros para cortar el tránsito en Camino Los Aromos',
      clave: '1-0',
    }),
  );
  programar(24, () =>
    emitir('NOTA', 24, 'comandante', {
      texto: 'Se solicitan a la Central el B-10, el Q-2 y el RX-7 para relevar al personal con ERA',
      clave: '2-6',
    }),
  );
  programar(31, () =>
    emitir('FACTOR_REGISTRADO', 31, 'comandante', {
      factor: {
        id: 'f-transito',
        categoria: 'transito',
        origen: 'externo',
        severidad: 'info',
        descripcion: 'Carabineros corta el tránsito en Camino Los Aromos',
      },
    }),
  );
  programar(47, () =>
    emitir('FACTOR_RESUELTO', 47, 'recursos', {
      factorId: 'f-grifo',
      nota: 'Abastecimiento asegurado con el Z-1 y un grifo alternativo',
    }),
  );

  // Emergencia de un bombero en el interior
  programar(58, () => {
    const equipo =
      equipos.find((e) => e.sectorId === 's-b' && e.ingreso <= 58 && e.salida > 58) ??
      equipos.find((e) => e.ingreso <= 58 && e.salida > 58);
    if (!equipo) return;
    const afectado = equipo.miembros[0]!;
    emitir('ERA_EMERGENCIA', 58, 'control_era', {
      ingresoId: afectado.ingresoId,
      descripcion: 'Bombero desorientado en el interior; alarma de inmovilidad activada',
    });
    emitir('ERA_EMERGENCIA_RESUELTA', 62.5, 'control_era', { ingresoId: afectado.ingresoId });
    equipo.salida = 63.5;
    equipo.omitirReportesHasta = 64;
  });
  programar(58.2, () =>
    emitir('FACTOR_RESUELTO', 58.2, 'comandante', {
      factorId: 'f-evacuacion',
      nota: 'Evacuación completa, sin lesionados',
    }),
  );

  // Colapso parcial: todos fuera del interior
  programar(70, () => {
    emitir('FACTOR_REGISTRADO', 70, 'comandante', {
      factor: {
        id: 'f-colapso',
        categoria: 'estructura',
        origen: 'externo',
        severidad: 'critica',
        descripcion: 'Colapso parcial de la techumbre en el interior',
        sectorId: 's-b',
      },
    });
    emitir('NOTA', 70.1, 'comandante', {
      texto: 'Todos los equipos fuera del interior por el colapso de la techumbre',
      clave: '7-8',
    });
    emitir('PUNTO_MARCADO', 70.2, 'comandante', {
      punto: {
        id: 'p-colapso',
        tipo: 'peligro',
        ubicacion: enMetros(10, -16),
        nota: 'Techumbre colapsada',
      },
    });
    for (const e of equipos.filter((x) => x.sectorId === 's-b' && x.salida > 70)) {
      e.salida = 70.6 + rnd.entre(0, 0.8);
    }
  });
  programar(72, () => {
    emitir('UNIDAD_ESTADO', 72, 'comandante', {
      unidadId: 'u-b4',
      estado: 'asignado',
      sectorId: 's-a',
      tarea: 'Ataque defensivo desde el exterior',
    });
    sectorDeUnidad.set('u-b4', 's-a');
    emitir('UNIDAD_UBICADA', 72.1, 'recursos', { unidadId: 'u-b4', ubicacion: enMetros(-46, 78) });
    emitir('UNIDAD_ESTADO', 72.2, 'comandante', { unidadId: 'u-r3', estado: 'en_espera' });
    sectorDeUnidad.set('u-r3', undefined);
    emitir('UNIDAD_UBICADA', 72.3, 'recursos', { unidadId: 'u-r3', ubicacion: enMetros(-160, 64) });
  });
  programar(95, () => {
    emitir('FACTOR_RESUELTO', 95, 'comandante', {
      factorId: 'f-colapso',
      nota: 'Zona de colapso delimitada; se mantiene el ataque defensivo',
    });
    const lesionado = [...voluntarios.values()].find(
      (v) => v.estado === 'disponible' && v.puedeERA && v.unidadId === 'u-b4',
    );
    if (lesionado) {
      emitir('FACTOR_REGISTRADO', 95.2, 'recursos', {
        factor: {
          id: 'f-lesionado',
          categoria: 'lesionado',
          origen: 'interno',
          severidad: 'atencion',
          descripcion: 'Voluntario con agotamiento por calor, evaluado por SAMU',
        },
      });
      emitir('NOTA', 95.3, 'recursos', {
        texto: 'Se solicita ambulancia para un voluntario con agotamiento por calor',
        clave: '1-2',
      });
      emitir('PERSONAL_ESTADO', 95.4, 'recursos', {
        voluntarioId: lesionado.id,
        estado: 'retirado',
      });
      lesionado.estado = 'retirado';
    }
  });
  // Alguien vuelve antes de completar su descanso: SIGCI lo avisa y Recursos lo manda de nuevo.
  programar(101, () => {
    const apurado = [...voluntarios.values()].find(
      (v) => v.estado === 'descanso' && 101 - v.descansaDesde! >= 8 && 101 - v.descansaDesde! <= 15,
    );
    if (!apurado) return;
    const pasaA = (minuto: number, estado: 'en_espera' | 'en_descanso') =>
      emitir('PERSONAL_ESTADO', minuto, 'recursos', { voluntarioId: apurado.id, estado });
    pasaA(101, 'en_espera');
    pasaA(106, 'en_descanso');
    apurado.descansoHasta = 128;
  });
  programar(112, () =>
    emitir('FACTOR_RESUELTO', 112, 'recursos', {
      factorId: 'f-lesionado',
      nota: 'Trasladado a un centro asistencial, estable',
    }),
  );
  programar(120, () => {
    emitir('PERIODO_INICIADO', 120, 'comandante', {
      numero: 2,
      fin: en(240),
      objetivos: [
        'Mantener el ataque defensivo hasta controlar el incendio',
        'Enfriar y remover material en el frente norte',
        'Rotar al personal con descanso obligatorio',
      ],
    });
    // Una emergencia larga necesita logística: hidratación, alimentación y relevos.
    emitir('PUNTO_MARCADO', 120.3, 'comandante', {
      punto: {
        id: 'p-base',
        tipo: 'base',
        ubicacion: enMetros(-178, -95),
        nota: 'Gimnasio Los Aromos: hidratación, alimentación y relevos',
      },
    });
  });
  programar(140, () => {
    emitir('FACTOR_REGISTRADO', 140, 'recursos', {
      factor: {
        id: 'f-b6',
        categoria: 'material_mayor',
        origen: 'interno',
        severidad: 'atencion',
        descripcion: 'B-5 con falla en la bomba; el abastecimiento pasa al Z-1',
        sectorId: 's-d',
      },
    });
    emitir('UNIDAD_ESTADO', 140.2, 'recursos', { unidadId: 'u-b5', estado: 'fuera_de_servicio' });
  });
  programar(150, () => {
    emitir('FASE_CAMBIADA', 150, 'comandante', { fase: 'controlado' });
    emitir('NOTA', 150.3, 'comandante', {
      texto: 'Incendio controlado. Se inicia enfriamiento y remoción.',
    });
    emitir('UNIDAD_ESTADO', 151, 'comandante', { unidadId: 'u-q3', estado: 'en_espera' });
    sectorDeUnidad.set('u-q3', undefined);
    emitir('UNIDAD_UBICADA', 151.1, 'recursos', {
      unidadId: 'u-q3',
      ubicacion: enMetros(-196, 64),
    });
  });
  programar(175, () => {
    emitir('FACTOR_RESUELTO', 175, 'recursos', {
      factorId: 'f-b6',
      nota: 'Falla reparada; B-5 operativo',
    });
    emitir('UNIDAD_ESTADO', 175.3, 'recursos', {
      unidadId: 'u-b5',
      estado: 'asignado',
      sectorId: 's-d',
      tarea: 'Abastecimiento desde grifo alternativo',
    });
    emitir('UNIDAD_UBICADA', 175.4, 'recursos', {
      unidadId: 'u-b5',
      ubicacion: enMetros(-112, -50),
      grifoId: 'g-04',
    });
  });
  programar(178, () =>
    emitir('NOTA', 178, 'comandante', {
      texto: 'Se solicita a la Central un carro bomba para relevar al personal',
      clave: '2-0',
    }),
  );
  programar(210, () =>
    emitir('FACTOR_RESUELTO', 210, 'comandante', {
      factorId: 'f-viento',
      nota: 'El viento baja a 8 km/h',
    }),
  );
  programar(240, () => {
    emitir('PERIODO_INICIADO', 240, 'comandante', {
      numero: 3,
      fin: en(360),
      objetivos: [
        'Terminar el enfriamiento y la remoción de escombros',
        'Apoyar la investigación de causa',
        'Retiro escalonado de unidades',
      ],
    });
    emitir('MANDO_ASUMIDO', 240.3, 'comandante', {
      voluntarioId: segundoComandante,
      motivo: 'Relevo de mando al inicio del periodo operacional 3',
    });
  });
  programar(250, () => {
    emitir('PERSONAL_ESTADO', 250, 'recursos', { voluntarioId: comandante, estado: 'retirado' });
    voluntarios.get(comandante)!.estado = 'retirado';
  });
  programar(318, () =>
    emitir('NOTA', 318, 'comandante', {
      texto: 'El H-1 informa lecturas normales en el perímetro y el agua de extinción contenida',
    }),
  );
  programar(321, () => emitir('FASE_CAMBIADA', 321, 'comandante', { fase: 'extinguido' }));
  programar(325, () =>
    emitir('NOTA', 325, 'comandante', {
      texto: 'Se solicita el departamento de investigación de incendios del Cuerpo',
      clave: '1-8',
    }),
  );
  programar(335, () =>
    emitir('FACTOR_RESUELTO', 335, 'comandante', {
      factorId: 'f-transito',
      nota: 'Se restablece el tránsito',
    }),
  );

  guion.sort((a, b) => a.minuto - b.minuto);

  // ---------- Simulación de equipos bajo ERA ----------
  const equipos: EquipoSim[] = [];

  const elegibles = (t: number) =>
    [...voluntarios.values()].filter(
      (v) =>
        v.estado === 'disponible' &&
        v.puedeERA &&
        v.minutosCilindro < CONFIG_POR_DEFECTO.minutosCilindroAntesDeDescanso &&
        v.disponibleDesde <= t &&
        !unidadesRetirandose.has(v.unidadId),
    );

  const formarEquipo = (sectorId: Id, t: number): void => {
    const candidatos = rnd.mezclar(elegibles(t)).sort((a, b) => {
      const pa = sectorDeUnidad.get(a.unidadId) === sectorId ? 0 : 1;
      const pb = sectorDeUnidad.get(b.unidadId) === sectorId ? 0 : 1;
      return pa - pb || a.cilindros - b.cilindros;
    });
    const primero = candidatos[0];
    if (!primero) return;
    const segundo =
      candidatos.find((c) => c !== primero && c.unidadId === primero.unidadId) ??
      candidatos.find((c) => c !== primero);
    if (!segundo) return;

    equiposCreados += 1;
    const codigo = `E-${String(equiposCreados).padStart(2, '0')}`;
    const ingreso = t + rnd.entre(0.1, 0.9);
    const miembros: MiembroEquipo[] = [primero, segundo].map((v) => {
      ingresosCreados += 1;
      return {
        ingresoId: `era-${String(ingresosCreados).padStart(3, '0')}`,
        voluntarioId: v.id,
        cilindro: v.cilindro,
        presionIngreso: Math.round(rnd.entre(295, 310)),
        consumoLmin: rnd.entre(45, 80),
      };
    });
    const minutosARetorno = Math.min(
      ...miembros.map(
        (m) =>
          ((m.presionIngreso -
            presionDeRetorno(
              m.cilindro,
              m.presionIngreso,
              CONFIG_POR_DEFECTO.fraccionAireParaSalida,
            )) *
            volumenAguaL(m.cilindro)) /
          m.consumoLmin,
      ),
    );
    const atraso = rnd.probabilidad(0.15) ? rnd.entre(1.5, 3) : rnd.entre(-1.5, 0.3);
    const equipo: EquipoSim = {
      codigo,
      sectorId,
      miembros,
      ingreso,
      salida: ingreso + minutosARetorno + atraso,
      proximoReporte: ingreso + rnd.entre(6.5, 8.5),
      omitirReportesHasta: 0,
    };
    // Un equipo del frente norte olvida reportar: la demo muestra la alerta de falta de reporte.
    if (sectorId === 's-a' && ingreso >= 118 && !equipos.some((e) => e.omitirReportesHasta > 100)) {
      equipo.omitirReportesHasta = ingreso + 14.5;
      equipo.salida = Math.max(equipo.salida, ingreso + 14);
    }
    equipos.push(equipo);

    const sector = SECTORES_DEMO.find((s) => s.id === sectorId)!;
    for (const m of miembros) {
      emitir('ERA_INGRESO', ingreso, 'control_era', {
        ingresoId: m.ingresoId,
        voluntarioId: m.voluntarioId,
        equipo: codigo,
        sectorId,
        tarea: sector.zona === 'caliente' ? 'Ataque y enfriamiento' : 'Protección de exposición',
        cilindro: m.cilindro,
        presionBar: m.presionIngreso,
      });
      voluntarios.get(m.voluntarioId)!.estado = 'dentro';
    }
  };

  const presionEn = (m: MiembroEquipo, ingreso: number, minuto: number): number =>
    m.presionIngreso - (m.consumoLmin * (minuto - ingreso)) / volumenAguaL(m.cilindro);

  let iGuion = 0;
  for (let t = 0; t <= DURACION_DEMO_MIN; t++) {
    // 1. Eventos guionizados de este minuto
    while (iGuion < guion.length && guion[iGuion]!.minuto < t + 1) {
      guion[iGuion]!.ejecutar();
      iGuion += 1;
    }

    // 2. Reportes y salidas de los equipos dentro
    for (const e of equipos) {
      if (e.salida < t) continue;
      while (e.proximoReporte < Math.min(t + 1, e.salida)) {
        if (e.proximoReporte >= e.omitirReportesHasta) {
          for (const m of e.miembros) {
            const lectura = Math.round(presionEn(m, e.ingreso, e.proximoReporte) / 5) * 5;
            emitir('ERA_REPORTE', e.proximoReporte, 'control_era', {
              ingresoId: m.ingresoId,
              presionBar: lectura,
            });
          }
        }
        e.proximoReporte += rnd.entre(7, 9.5);
      }
      if (e.salida >= t && e.salida < t + 1) {
        for (const m of e.miembros) {
          emitir('ERA_SALIDA', e.salida, 'control_era', {
            ingresoId: m.ingresoId,
            presionBar: Math.round(presionEn(m, e.ingreso, e.salida)),
          });
          const v = voluntarios.get(m.voluntarioId)!;
          v.estado = 'disponible';
          v.minutosCilindro += minutosNominales(m.cilindro);
          v.cilindros += 1;
          v.disponibleDesde = e.salida + rnd.entre(3, 6); // cambio de cilindro
          if (v.minutosCilindro >= CONFIG_POR_DEFECTO.minutosCilindroAntesDeDescanso) {
            // A veces el envío a descanso se atrasa: la demo muestra la alerta de descanso.
            const espera = rnd.probabilidad(0.2) ? rnd.entre(5, 10) : rnd.entre(0.5, 2);
            v.descansoDesde = e.salida + espera;
            v.descansoHasta = v.descansoDesde + rnd.entre(21, 30);
          }
        }
      }
    }

    // 3. Descansos
    for (const v of voluntarios.values()) {
      if (v.estado === 'disponible' && v.descansoDesde !== undefined && v.descansoDesde < t + 1) {
        emitir('PERSONAL_ESTADO', v.descansoDesde, 'recursos', {
          voluntarioId: v.id,
          estado: 'en_descanso',
        });
        v.estado = 'descanso';
        v.descansaDesde = v.descansoDesde;
        v.descansoDesde = undefined;
      } else if (
        v.estado === 'descanso' &&
        v.descansoHasta !== undefined &&
        v.descansoHasta < t + 1
      ) {
        emitir('PERSONAL_ESTADO', v.descansoHasta, 'recursos', {
          voluntarioId: v.id,
          estado: 'en_espera',
        });
        v.estado = 'disponible';
        v.minutosCilindro = 0;
        v.disponibleDesde = v.descansoHasta + 1;
        v.descansoHasta = undefined;
      }
    }

    // 4. Completar la demanda de equipos por sector
    for (const sector of SECTORES_DEMO) {
      const dentro = equipos.filter((e) => e.sectorId === sector.id && e.salida >= t + 1).length;
      for (let i = dentro; i < demandaEquipos(sector.id, t); i++) formarEquipo(sector.id, t);
    }
  }

  return {
    catalogo,
    eventos: ordenarEventos(eventos),
    inicio,
    fin: en(DURACION_DEMO_MIN),
    duracionMin: DURACION_DEMO_MIN,
  };
}
