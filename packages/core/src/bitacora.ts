import { ETIQUETA_CATEGORIA_FACTOR, ETIQUETA_ESTADO_RECURSO } from './catalogos';
import { nombreClave } from './claves';
import { buscarSector, codigoUnidad, nombreVoluntario, type EstadoIncidente } from './estado';
import type { Evento } from './eventos';
import { formatearHora } from './tiempo';

export type CategoriaBitacora = 'incidente' | 'mando' | 'recursos' | 'era' | 'factor' | 'nota';

export interface EntradaBitacora {
  id: string;
  en: number;
  categoria: CategoriaBitacora;
  titulo: string;
  detalle?: string;
  autor: Evento['autor'];
}

const ETIQUETA_SEVERIDAD = {
  info: 'información',
  atencion: 'atención',
  critica: 'crítica',
} as const;

const ETIQUETA_FASE = {
  activo: 'Activo',
  controlado: 'Controlado',
  extinguido: 'Extinguido',
  cerrado: 'Cerrado',
} as const;

/** Traduce un evento a una línea legible de bitácora. */
export function describirEvento(e: Evento, estado: EstadoIncidente): EntradaBitacora {
  const cat = estado.catalogo;
  const base = { id: e.id, en: e.en, autor: e.autor };
  const voluntarioDeIngreso = (ingresoId: string) => {
    const i = estado.ingresosERA.find((x) => x.id === ingresoId);
    return i ? `${nombreVoluntario(cat, i.voluntarioId)} (equipo ${i.equipo})` : ingresoId;
  };

  switch (e.tipo) {
    case 'INCIDENTE_CREADO':
      return {
        ...base,
        categoria: 'incidente',
        titulo: `Inicio del incidente: ${e.datos.incidente.clave} ${nombreClave(e.datos.incidente.clave)}`,
        detalle: `${e.datos.incidente.nombre}, ${e.datos.incidente.direccion}`,
      };
    case 'FASE_CAMBIADA':
      return {
        ...base,
        categoria: 'incidente',
        titulo: `Incidente ${ETIQUETA_FASE[e.datos.fase].toLowerCase()}`,
      };
    case 'MANDO_ASUMIDO':
      return {
        ...base,
        categoria: 'mando',
        titulo: `${nombreVoluntario(cat, e.datos.voluntarioId)} asume el mando`,
        detalle: e.datos.motivo,
      };
    case 'PERIODO_INICIADO':
      return {
        ...base,
        categoria: 'mando',
        titulo: `Inicia el periodo operacional ${e.datos.numero} (hasta las ${formatearHora(e.datos.fin)})`,
        detalle: e.datos.objetivos.map((o, i) => `${i + 1}. ${o}`).join(' '),
      };
    case 'SECTOR_DEFINIDO':
      return {
        ...base,
        categoria: 'mando',
        titulo: `Sector definido: ${e.datos.sector.nombre}`,
        detalle: e.datos.sector.descripcion,
      };
    case 'UNIDAD_LLEGO':
      return {
        ...base,
        categoria: 'recursos',
        titulo: `Llega ${codigoUnidad(cat, e.datos.unidadId)} con ${e.datos.dotacion.length} voluntarios`,
      };
    case 'UNIDAD_ESTADO': {
      const sector = buscarSector(estado, e.datos.sectorId)?.nombre;
      return {
        ...base,
        categoria: 'recursos',
        titulo: `${codigoUnidad(cat, e.datos.unidadId)}: ${ETIQUETA_ESTADO_RECURSO[e.datos.estado].toLowerCase()}${
          sector ? ` en ${sector}` : ''
        }`,
        detalle: e.datos.tarea,
      };
    }
    case 'PERSONAL_LLEGO':
      return {
        ...base,
        categoria: 'recursos',
        titulo: `Llega ${nombreVoluntario(cat, e.datos.voluntarioId)}`,
      };
    case 'PERSONAL_ESTADO':
      return {
        ...base,
        categoria: 'recursos',
        titulo: `${nombreVoluntario(cat, e.datos.voluntarioId)}: ${ETIQUETA_ESTADO_RECURSO[
          e.datos.estado
        ].toLowerCase()}`,
      };
    case 'ERA_INGRESO':
      return {
        ...base,
        categoria: 'era',
        titulo: `Ingresa ${nombreVoluntario(cat, e.datos.voluntarioId)} (equipo ${e.datos.equipo}) con ${Math.round(
          e.datos.presionBar,
        )} bar`,
        detalle: `${buscarSector(estado, e.datos.sectorId)?.nombre ?? e.datos.sectorId}: ${e.datos.tarea}`,
      };
    case 'ERA_REPORTE':
      return {
        ...base,
        categoria: 'era',
        titulo: `Reporte de ${voluntarioDeIngreso(e.datos.ingresoId)}: ${Math.round(e.datos.presionBar)} bar`,
      };
    case 'ERA_SALIDA':
      return {
        ...base,
        categoria: 'era',
        titulo: `Sale ${voluntarioDeIngreso(e.datos.ingresoId)} con ${Math.round(e.datos.presionBar)} bar`,
      };
    case 'ERA_EMERGENCIA':
      return {
        ...base,
        categoria: 'era',
        titulo: `EMERGENCIA de ${voluntarioDeIngreso(e.datos.ingresoId)}`,
        detalle: e.datos.descripcion,
      };
    case 'ERA_EMERGENCIA_RESUELTA':
      return {
        ...base,
        categoria: 'era',
        titulo: `Emergencia resuelta: ${voluntarioDeIngreso(e.datos.ingresoId)}`,
      };
    case 'FACTOR_REGISTRADO':
      return {
        ...base,
        categoria: 'factor',
        titulo: `${ETIQUETA_CATEGORIA_FACTOR[e.datos.factor.categoria]}: ${e.datos.factor.descripcion}`,
        detalle: `Factor ${e.datos.factor.origen}, severidad ${ETIQUETA_SEVERIDAD[e.datos.factor.severidad]}`,
      };
    case 'FACTOR_RESUELTO': {
      const f = estado.factores.find((x) => x.id === e.datos.factorId);
      return {
        ...base,
        categoria: 'factor',
        titulo: `Resuelto: ${f?.descripcion ?? e.datos.factorId}`,
        detalle: e.datos.nota,
      };
    }
    case 'NOTA':
      return { ...base, categoria: 'nota', titulo: e.datos.texto };
    default: {
      const nunca: never = e;
      return nunca;
    }
  }
}

export interface OpcionesBitacora {
  /**
   * Agrupa en una sola entrada los ingresos, reportes y salidas de ERA de un mismo equipo
   * registrados juntos. Por defecto: true.
   */
  agruparERA?: boolean;
  /** Ventana en segundos para considerar que dos registros del mismo equipo van juntos. */
  ventanaSegundos?: number;
}

/** "a", "a y b", "a, b y c". */
function enumerar(partes: string[]): string {
  if (partes.length <= 1) return partes.join('');
  return `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
}

function equipoDe(e: Evento, estado: EstadoIncidente): string | undefined {
  if (e.tipo === 'ERA_INGRESO') return e.datos.equipo;
  if (e.tipo === 'ERA_REPORTE' || e.tipo === 'ERA_SALIDA') {
    return estado.ingresosERA.find((i) => i.id === e.datos.ingresoId)?.equipo;
  }
  return undefined;
}

function voluntarioDe(e: Evento, estado: EstadoIncidente): string {
  if (e.tipo === 'ERA_INGRESO') return nombreVoluntario(estado.catalogo, e.datos.voluntarioId);
  if (e.tipo === 'ERA_REPORTE' || e.tipo === 'ERA_SALIDA') {
    const i = estado.ingresosERA.find((x) => x.id === e.datos.ingresoId);
    return i ? nombreVoluntario(estado.catalogo, i.voluntarioId) : e.datos.ingresoId;
  }
  return '';
}

function describirGrupo(
  eventos: Evento[],
  equipo: string,
  estado: EstadoIncidente,
): EntradaBitacora {
  const primero = eventos[0]!;
  if (eventos.length === 1) return describirEvento(primero, estado);
  const base = { id: primero.id, en: primero.en, autor: primero.autor, categoria: 'era' as const };
  const presion = (e: Evento) =>
    'presionBar' in e.datos ? Math.round((e.datos as { presionBar: number }).presionBar) : 0;

  if (primero.tipo === 'ERA_INGRESO') {
    const sector = buscarSector(estado, primero.datos.sectorId)?.nombre ?? primero.datos.sectorId;
    return {
      ...base,
      titulo: `Ingresa el equipo ${equipo} a ${sector}`,
      detalle: `${enumerar(eventos.map((e) => `${voluntarioDe(e, estado)} con ${presion(e)} bar`))}. Tarea: ${primero.datos.tarea}.`,
    };
  }
  if (primero.tipo === 'ERA_REPORTE') {
    return {
      ...base,
      titulo: `Reporte del equipo ${equipo}`,
      detalle: `${enumerar(eventos.map((e) => `${voluntarioDe(e, estado)} ${presion(e)} bar`))}.`,
    };
  }
  return {
    ...base,
    titulo: `Sale el equipo ${equipo}`,
    detalle: `${enumerar(eventos.map((e) => `${voluntarioDe(e, estado)} con ${presion(e)} bar`))}.`,
  };
}

export function generarBitacora(
  estado: EstadoIncidente,
  opciones: OpcionesBitacora = {},
): EntradaBitacora[] {
  const { agruparERA = true, ventanaSegundos = 90 } = opciones;
  if (!agruparERA) return estado.eventos.map((e) => describirEvento(e, estado));

  const salida: EntradaBitacora[] = [];
  let grupo: { clave: string; equipo: string; en: number; eventos: Evento[] } | undefined;
  const cerrar = () => {
    if (grupo) salida.push(describirGrupo(grupo.eventos, grupo.equipo, estado));
    grupo = undefined;
  };

  for (const e of estado.eventos) {
    const equipo = equipoDe(e, estado);
    const clave = equipo === undefined ? undefined : `${e.tipo}:${equipo}`;
    if (clave && grupo?.clave === clave && e.en - grupo.en <= ventanaSegundos * 1000) {
      grupo.eventos.push(e);
      continue;
    }
    cerrar();
    if (clave && equipo !== undefined) grupo = { clave, equipo, en: e.en, eventos: [e] };
    else salida.push(describirEvento(e, estado));
  }
  cerrar();
  return salida;
}
