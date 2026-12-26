import {
  ETIQUETA_CATEGORIA_FACTOR,
  ETIQUETA_ESTADO_GRIFO,
  ETIQUETA_ESTADO_RECURSO,
  nombrePunto,
} from './catalogos';
import { buscarClaveRadial, nombreClave } from './claves';
import { buscarSector, codigoUnidad, nombreVoluntario, type EstadoIncidente } from './estado';
import type { Evento } from './eventos';
import { ETIQUETA_SITUACION, situacionPersonal } from './personal';
import { formatearHora } from './tiempo';
import type { TipoPunto } from './tipos';

export type CategoriaBitacora = 'incidente' | 'mando' | 'recursos' | 'era' | 'factor' | 'nota';

export interface EntradaBitacora {
  id: string;
  en: number;
  categoria: CategoriaBitacora;
  titulo: string;
  detalle?: string;
  autor: Evento['autor'];
  /** Clave radial (o clave 10, en el inicio del incidente) que corresponde al registro. */
  clave?: { codigo: string; significado: string };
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

const radial = (codigo: string) => {
  const c = buscarClaveRadial(codigo);
  return c ? { codigo: c.clave, significado: c.significado } : undefined;
};

/** La clave con que se comunicaría el registro por radio, si tiene una. */
export function claveDeEvento(
  e: Evento,
  estado: EstadoIncidente,
): EntradaBitacora['clave'] | undefined {
  switch (e.tipo) {
    case 'INCIDENTE_CREADO':
      return { codigo: e.datos.incidente.clave, significado: nombreClave(e.datos.incidente.clave) };
    case 'MANDO_ASUMIDO': {
      const primero = estado.mandos[0];
      const esElPrimero = primero?.desde === e.en && primero.voluntarioId === e.datos.voluntarioId;
      return radial(esElPrimero ? '7-0' : '0-12');
    }
    case 'FASE_CAMBIADA':
      return e.datos.fase === 'controlado' ? radial('6-7') : undefined;
    case 'UNIDAD_LLEGO':
      return radial('6-3');
    case 'UNIDAD_ESTADO':
      if (e.datos.estado === 'fuera_de_servicio') return radial('6-11');
      if (e.datos.estado === 'retirado') return radial('6-9');
      return undefined;
    case 'PERSONAL_LLEGO':
      return radial('0-13');
    case 'PERSONAL_ESTADO':
      return e.datos.estado === 'retirado' ? radial('0-14') : undefined;
    case 'FACTOR_REGISTRADO':
      return e.datos.factor.categoria === 'evacuacion' ? radial('7-9') : undefined;
    case 'NOTA':
      return e.datos.clave ? radial(e.datos.clave) : undefined;
    default:
      return undefined;
  }
}

/** Traduce un evento a una línea legible de bitácora. */
export function describirEvento(e: Evento, estado: EstadoIncidente): EntradaBitacora {
  const entrada = describirEventoSinClave(e, estado);
  const clave = claveDeEvento(e, estado);
  return clave ? { ...entrada, clave } : entrada;
}

const ARTICULO_PUNTO: Record<TipoPunto, string> = {
  puesto_comando: 'el',
  area_espera: 'el',
  acv: 'el',
  base: 'la',
  helipunto: 'el',
  acceso: 'un',
  peligro: 'un',
};

function describirEventoSinClave(e: Evento, estado: EstadoIncidente): EntradaBitacora {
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
    case 'SECTOR_DEFINIDO': {
      // Los eventos del estado están en orden cronológico: basta mirar los anteriores.
      const posicion = estado.eventos.indexOf(e);
      const anteriores = posicion >= 0 ? estado.eventos.slice(0, posicion) : [];
      const yaExistia = anteriores.some(
        (x) => x.tipo === 'SECTOR_DEFINIDO' && x.datos.sector.id === e.datos.sector.id,
      );
      return {
        ...base,
        categoria: 'mando',
        titulo: !yaExistia
          ? `Sector definido: ${e.datos.sector.nombre}`
          : e.datos.sector.geometria
            ? `Se dibuja el área del sector ${e.datos.sector.nombre}`
            : `Sector actualizado: ${e.datos.sector.nombre}`,
        detalle: yaExistia ? undefined : e.datos.sector.descripcion,
      };
    }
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
    case 'PERSONAL_ESTADO': {
      const { voluntarioId } = e.datos;
      const unidadId = estado.personal.findLast(
        (p) => p.voluntarioId === voluntarioId && p.llegada <= e.en,
      )?.unidadId;
      const situacion = situacionPersonal(estado, { estado: e.datos.estado, unidadId }, e.en);
      return {
        ...base,
        categoria: 'recursos',
        titulo: `${nombreVoluntario(cat, voluntarioId)}: ${ETIQUETA_SITUACION[situacion].toLowerCase()}`,
      };
    }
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
    case 'UNIDAD_UBICADA': {
      const codigo = codigoUnidad(cat, e.datos.unidadId);
      const grifo = cat.grifos.find((g) => g.id === e.datos.grifoId);
      // Qué tenía la unidad antes: si ya estaba en el mapa y a qué grifo estaba conectada.
      // Quedar fuera de servicio o retirarse la desconecta del grifo.
      const posicion = estado.eventos.indexOf(e);
      let yaUbicada = false;
      let desconectada = false;
      let grifoAnteriorId: string | undefined;
      for (const x of (posicion >= 0 ? estado.eventos.slice(0, posicion) : []).reverse()) {
        if (x.tipo === 'UNIDAD_UBICADA' && x.datos.unidadId === e.datos.unidadId) {
          yaUbicada = true;
          if (!desconectada) grifoAnteriorId = x.datos.grifoId;
          break;
        }
        if (
          x.tipo === 'UNIDAD_ESTADO' &&
          x.datos.unidadId === e.datos.unidadId &&
          (x.datos.estado === 'fuera_de_servicio' || x.datos.estado === 'retirado')
        ) {
          desconectada = true;
        }
      }
      const grifoAnterior = cat.grifos.find((g) => g.id === grifoAnteriorId);
      let titulo = `${codigo} se ubica en el mapa`;
      if (grifo && grifo.id !== grifoAnterior?.id) {
        titulo = `${codigo} se conecta al grifo ${grifo.codigo}`;
      } else if (!grifo && grifoAnterior) {
        titulo = `${codigo} se desconecta del grifo ${grifoAnterior.codigo}`;
      } else if (yaUbicada) {
        titulo = `${codigo} cambia de posición`;
      }
      return {
        ...base,
        categoria: 'recursos',
        titulo,
        detalle: (grifo ?? grifoAnterior)?.direccion,
      };
    }
    case 'GRIFO_ESTADO': {
      const grifo = cat.grifos.find((g) => g.id === e.datos.grifoId);
      return {
        ...base,
        categoria: 'recursos',
        titulo: `Grifo ${grifo?.codigo ?? e.datos.grifoId}: ${ETIQUETA_ESTADO_GRIFO[
          e.datos.estado
        ].toLowerCase()}`,
        detalle: [grifo?.direccion, e.datos.nota].filter(Boolean).join('. ') || undefined,
      };
    }
    case 'PUNTO_MARCADO': {
      const { punto } = e.datos;
      // Un punto que ya estaba marcado se mueve; el nombre usa la numeración final (H1, H2…).
      const posicion = estado.eventos.indexOf(e);
      const yaMarcado = estado.eventos
        .slice(0, Math.max(posicion, 0))
        .some((x) => x.tipo === 'PUNTO_MARCADO' && x.datos.punto.id === punto.id);
      const nombre = nombrePunto(estado.puntos, punto);
      const conArticulo = `${ARTICULO_PUNTO[punto.tipo]} ${
        punto.tipo === 'acceso' || punto.tipo === 'peligro' || punto.tipo === 'helipunto'
          ? nombre.charAt(0).toLowerCase() + nombre.slice(1)
          : nombre
      }`;
      return {
        ...base,
        categoria: 'mando',
        titulo: yaMarcado
          ? `Se mueve ${conArticulo.replace(/^un /, 'el ')} en el mapa`
          : `Se marca ${conArticulo} en el mapa`,
        detalle: punto.nota,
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
