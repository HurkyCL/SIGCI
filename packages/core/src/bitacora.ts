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
        detalle: `Factor ${e.datos.factor.origen}, severidad ${e.datos.factor.severidad}`,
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

export function generarBitacora(estado: EstadoIncidente): EntradaBitacora[] {
  return estado.eventos.map((e) => describirEvento(e, estado));
}
