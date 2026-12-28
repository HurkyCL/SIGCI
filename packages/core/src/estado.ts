import { ETIQUETA_EVENTO } from './catalogos';
import { minutosNominales } from './descanso';
import type { Evento } from './eventos';
import type {
  CambioEstado,
  Catalogo,
  Compania,
  EstadoRecurso,
  Factor,
  Id,
  Incidente,
  IngresoERA,
  Instante,
  Mando,
  PeriodoOperacional,
  PersonalEnIncidente,
  PuntoMapa,
  ReporteGrifo,
  RolUsuario,
  Sector,
  Unidad,
  UnidadEnIncidente,
  Voluntario,
} from './tipos';
import { formatearHora, minutosEntre } from './tiempo';
import { leerEvento, type EventoGuardado } from './versiones';

/** Un registro que no se aplicó, o solo en parte, y que alguien debe revisar. */
export interface Aviso {
  eventoId: Id;
  en: Instante;
  autor: RolUsuario;
  /** Qué se quiso registrar, por ejemplo «Salida con ERA». */
  registro: string;
  /** Por qué no calza, con los nombres que se usan en la escena. */
  motivo: string;
}

export interface EstadoIncidente {
  catalogo: Catalogo;
  incidente?: Incidente;
  mandos: Mando[];
  periodos: PeriodoOperacional[];
  sectores: Sector[];
  unidades: UnidadEnIncidente[];
  personal: PersonalEnIncidente[];
  ingresosERA: IngresoERA[];
  factores: Factor[];
  /** Último estado informado de cada grifo durante el incidente. */
  grifos: ReporteGrifo[];
  puntos: PuntoMapa[];
  /** Eventos leídos, en orden cronológico y en el formato vigente. */
  eventos: Evento[];
  /** Registros por revisar: llegaron dañados o no calzan con lo ya registrado. */
  avisos: Aviso[];
}

export function estadoInicial(catalogo: Catalogo): EstadoIncidente {
  return {
    catalogo,
    mandos: [],
    periodos: [],
    sectores: [],
    unidades: [],
    personal: [],
    ingresosERA: [],
    factores: [],
    grifos: [],
    puntos: [],
    eventos: [],
    avisos: [],
  };
}

/** Ordena por instante y, en caso de empate, conserva el orden original. */
export function ordenarEventos<T extends { en: Instante }>(eventos: readonly T[]): T[] {
  return eventos
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.en - b.e.en || a.i - b.i)
    .map(({ e }) => e);
}

/**
 * Reconstruye el estado del incidente aplicando los eventos en orden. Acepta eventos de cualquier
 * versión de SIGCI: los antiguos se traducen al leerlos.
 * Si se indica `hasta`, solo se aplican los eventos ocurridos hasta ese instante.
 */
export function proyectar(
  eventos: readonly EventoGuardado[],
  catalogo: Catalogo,
  hasta?: Instante,
): EstadoIncidente {
  const estado = estadoInicial(catalogo);
  for (const guardado of ordenarEventos(eventos)) {
    if (hasta !== undefined && guardado.en > hasta) break;
    const lectura = leerEvento(guardado);
    if ('evento' in lectura) aplicar(estado, lectura.evento);
    else avisar(estado, guardado, lectura.problema);
  }
  return estado;
}

function avisar(estado: EstadoIncidente, e: EventoGuardado, motivo: string): void {
  const registro = (ETIQUETA_EVENTO as Record<string, string>)[e.tipo] ?? 'Registro desconocido';
  estado.avisos.push({ eventoId: e.id, en: e.en, autor: e.autor, registro, motivo });
}

function registrarCambio(historial: CambioEstado[], estado: EstadoRecurso, en: Instante): void {
  historial.push({ estado, en });
}

function llegaPersonal(estado: EstadoIncidente, e: Evento, voluntarioId: Id, unidadId?: Id): void {
  const { en } = e;
  if (estado.personal.some((p) => p.voluntarioId === voluntarioId && p.estado !== 'retirado')) {
    avisar(estado, e, `${nombreVoluntario(estado.catalogo, voluntarioId)} ya estaba en la escena.`);
    return;
  }
  estado.personal.push({
    voluntarioId,
    unidadId,
    estado: 'en_espera',
    llegada: en,
    cilindros: [],
    minutosBajoERA: 0,
    historial: [{ estado: 'en_espera', en }],
  });
}

function personalActivo(
  estado: EstadoIncidente,
  voluntarioId: Id,
): PersonalEnIncidente | undefined {
  return estado.personal.find((p) => p.voluntarioId === voluntarioId && p.estado !== 'retirado');
}

function ingresoAbierto(estado: EstadoIncidente, ingresoId: Id): IngresoERA | undefined {
  return estado.ingresosERA.find((i) => i.id === ingresoId && i.salida === undefined);
}

/** Por qué un reporte, una salida o una emergencia no tiene a quién aplicarse. */
function sinIngresoAbierto(estado: EstadoIncidente, ingresoId: Id): string {
  const i = estado.ingresosERA.find((x) => x.id === ingresoId);
  if (!i?.salida) return 'No hay un ingreso que corresponda a este registro.';
  const nombre = nombreVoluntario(estado.catalogo, i.voluntarioId);
  return `${nombre} (equipo ${i.equipo}) ya tenía registrada su salida a las ${formatearHora(i.salida.en)}.`;
}

/** Aplica un evento sobre el estado (mutación interna; `proyectar` es la API pública pura). */
function aplicar(estado: EstadoIncidente, e: Evento): void {
  estado.eventos.push(e);
  const cat = estado.catalogo;
  const porRevisar = (motivo: string): void => avisar(estado, e, motivo);

  switch (e.tipo) {
    case 'INCIDENTE_CREADO': {
      if (estado.incidente) return porRevisar('El incidente ya estaba creado.');
      estado.incidente = { ...e.datos.incidente, inicio: e.en, fase: 'activo' };
      return;
    }
    case 'FASE_CAMBIADA': {
      if (!estado.incidente) return porRevisar('Todavía no hay un incidente creado.');
      estado.incidente.fase = e.datos.fase;
      if (e.datos.fase === 'cerrado') {
        const vigente = estado.mandos.find((m) => m.hasta === undefined);
        if (vigente) vigente.hasta = e.en;
      }
      return;
    }
    case 'MANDO_ASUMIDO': {
      const vigente = estado.mandos.find((m) => m.hasta === undefined);
      if (vigente) vigente.hasta = e.en;
      estado.mandos.push({
        voluntarioId: e.datos.voluntarioId,
        desde: e.en,
        motivo: e.datos.motivo,
      });
      return;
    }
    case 'PERIODO_INICIADO': {
      const anterior = estado.periodos.at(-1);
      if (anterior && anterior.fin > e.en) anterior.fin = e.en;
      estado.periodos.push({
        numero: e.datos.numero,
        inicio: e.en,
        fin: e.datos.fin,
        objetivos: [...e.datos.objetivos],
      });
      return;
    }
    case 'SECTOR_DEFINIDO': {
      const i = estado.sectores.findIndex((s) => s.id === e.datos.sector.id);
      if (i >= 0) estado.sectores[i] = { ...e.datos.sector };
      else estado.sectores.push({ ...e.datos.sector });
      return;
    }
    case 'UNIDAD_LLEGO': {
      if (estado.unidades.some((u) => u.unidadId === e.datos.unidadId && u.estado !== 'retirado')) {
        return porRevisar(`${codigoUnidad(cat, e.datos.unidadId)} ya estaba en la escena.`);
      }
      estado.unidades.push({
        unidadId: e.datos.unidadId,
        estado: 'en_espera',
        llegada: e.en,
        historial: [{ estado: 'en_espera', en: e.en }],
      });
      for (const v of e.datos.dotacion) llegaPersonal(estado, e, v, e.datos.unidadId);
      return;
    }
    case 'UNIDAD_ESTADO': {
      const u = estado.unidades.find(
        (x) => x.unidadId === e.datos.unidadId && x.estado !== 'retirado',
      );
      if (!u) return porRevisar(`${codigoUnidad(cat, e.datos.unidadId)} no está en la escena.`);
      u.estado = e.datos.estado;
      u.sectorId = e.datos.estado === 'asignado' ? (e.datos.sectorId ?? u.sectorId) : undefined;
      u.tarea = e.datos.estado === 'asignado' ? (e.datos.tarea ?? u.tarea) : undefined;
      // Una unidad que se retira o queda fuera de servicio deja de usar su grifo.
      if (e.datos.estado === 'retirado' || e.datos.estado === 'fuera_de_servicio') {
        u.grifoId = undefined;
      }
      registrarCambio(u.historial, e.datos.estado, e.en);
      return;
    }
    case 'UNIDAD_UBICADA': {
      const u = estado.unidades.find(
        (x) => x.unidadId === e.datos.unidadId && x.estado !== 'retirado',
      );
      if (!u) return porRevisar(`${codigoUnidad(cat, e.datos.unidadId)} no está en la escena.`);
      if (e.datos.grifoId && !estado.catalogo.grifos.some((g) => g.id === e.datos.grifoId)) {
        return porRevisar(`El grifo ${e.datos.grifoId} no está en el catálogo.`);
      }
      u.ubicacion = { ...e.datos.ubicacion };
      u.grifoId = e.datos.grifoId;
      return;
    }
    case 'GRIFO_ESTADO': {
      if (!estado.catalogo.grifos.some((g) => g.id === e.datos.grifoId)) {
        return porRevisar(`El grifo ${e.datos.grifoId} no está en el catálogo.`);
      }
      const reporte = { ...e.datos, en: e.en };
      const i = estado.grifos.findIndex((g) => g.grifoId === e.datos.grifoId);
      if (i >= 0) estado.grifos[i] = reporte;
      else estado.grifos.push(reporte);
      return;
    }
    case 'PUNTO_MARCADO': {
      const i = estado.puntos.findIndex((p) => p.id === e.datos.punto.id);
      if (i >= 0) estado.puntos[i] = { ...e.datos.punto };
      else estado.puntos.push({ ...e.datos.punto });
      return;
    }
    case 'PERSONAL_LLEGO': {
      llegaPersonal(estado, e, e.datos.voluntarioId, e.datos.unidadId);
      return;
    }
    case 'PERSONAL_ESTADO': {
      const p = personalActivo(estado, e.datos.voluntarioId);
      if (!p)
        return porRevisar(`${nombreVoluntario(cat, e.datos.voluntarioId)} no está en la escena.`);
      p.estado = e.datos.estado;
      p.sectorId = e.datos.estado === 'asignado' ? e.datos.sectorId : undefined;
      if (e.datos.estado === 'retirado') p.retiro = e.en;
      registrarCambio(p.historial, e.datos.estado, e.en);
      return;
    }
    case 'ERA_INGRESO': {
      const d = e.datos;
      const nombre = nombreVoluntario(cat, d.voluntarioId);
      const abierto = estado.ingresosERA.find(
        (i) => i.voluntarioId === d.voluntarioId && !i.salida,
      );
      if (abierto) {
        return porRevisar(
          `${nombre} ya estaba dentro con el equipo ${abierto.equipo}, sin salida registrada.`,
        );
      }
      let p = personalActivo(estado, d.voluntarioId);
      if (!p) {
        porRevisar(
          `${nombre} no tenía registrada su llegada. Se registró a la hora de su ingreso.`,
        );
        llegaPersonal(estado, e, d.voluntarioId);
        p = personalActivo(estado, d.voluntarioId);
      }
      estado.ingresosERA.push({
        id: d.ingresoId,
        voluntarioId: d.voluntarioId,
        equipo: d.equipo,
        sectorId: d.sectorId,
        tarea: d.tarea,
        cilindro: { ...d.cilindro },
        ingreso: { en: e.en, presionBar: d.presionBar },
        reportes: [],
      });
      if (p) {
        p.estado = 'asignado';
        p.sectorId = d.sectorId;
        registrarCambio(p.historial, 'asignado', e.en);
      }
      return;
    }
    case 'ERA_REPORTE': {
      const i = ingresoAbierto(estado, e.datos.ingresoId);
      if (!i) return porRevisar(sinIngresoAbierto(estado, e.datos.ingresoId));
      i.reportes.push({ en: e.en, presionBar: e.datos.presionBar });
      return;
    }
    case 'ERA_SALIDA': {
      const i = ingresoAbierto(estado, e.datos.ingresoId);
      if (!i) return porRevisar(sinIngresoAbierto(estado, e.datos.ingresoId));
      i.salida = { en: e.en, presionBar: e.datos.presionBar };
      if (i.emergencia && i.emergencia.resueltaEn === undefined) i.emergencia.resueltaEn = e.en;
      const p = personalActivo(estado, i.voluntarioId);
      if (p) {
        p.cilindros.push({ en: e.en, minutosNominales: minutosNominales(i.cilindro) });
        p.minutosBajoERA += minutosEntre(i.ingreso.en, e.en);
        p.estado = 'en_espera';
        p.sectorId = undefined;
        registrarCambio(p.historial, 'en_espera', e.en);
      }
      return;
    }
    case 'ERA_EMERGENCIA': {
      const i =
        ingresoAbierto(estado, e.datos.ingresoId) ??
        estado.ingresosERA.find((x) => x.id === e.datos.ingresoId);
      // Si figura fuera, no calza y se avisa, pero la emergencia vale igual: la salida pudo
      // registrarse por error y nadie puede quedar en peligro sin que el tablero lo muestre.
      if (!i || i.salida) porRevisar(sinIngresoAbierto(estado, e.datos.ingresoId));
      if (!i) return;
      i.emergencia = { en: e.en, descripcion: e.datos.descripcion };
      return;
    }
    case 'ERA_EMERGENCIA_RESUELTA': {
      const i = estado.ingresosERA.find((x) => x.id === e.datos.ingresoId);
      if (!i?.emergencia) return porRevisar('No hay una emergencia activa que corresponda.');
      i.emergencia.resueltaEn = e.en;
      return;
    }
    case 'FACTOR_REGISTRADO': {
      if (estado.factores.some((f) => f.id === e.datos.factor.id)) {
        return porRevisar('Este factor ya estaba registrado.');
      }
      estado.factores.push({ ...e.datos.factor, registrado: e.en });
      return;
    }
    case 'FACTOR_RESUELTO': {
      const f = estado.factores.find((x) => x.id === e.datos.factorId);
      if (!f) return porRevisar('No se encuentra el factor que se quiso resolver.');
      f.resuelto = { en: e.en, nota: e.datos.nota };
      return;
    }
    case 'NOTA':
      return;
    default: {
      const nunca: never = e;
      return nunca;
    }
  }
}

// ---------- Consultas ----------

export const mandoVigente = (estado: EstadoIncidente): Mando | undefined =>
  estado.mandos.find((m) => m.hasta === undefined);

export const periodoVigente = (
  estado: EstadoIncidente,
  ahora: Instante,
): PeriodoOperacional | undefined => [...estado.periodos].reverse().find((p) => p.inicio <= ahora);

export const ingresosAbiertos = (estado: EstadoIncidente): IngresoERA[] =>
  estado.ingresosERA.filter((i) => i.salida === undefined);

/** Emergencias sin resolver de quien ya figura fuera: se registraron después de su salida. */
export const emergenciasFuera = (estado: EstadoIncidente): IngresoERA[] =>
  estado.ingresosERA.filter((i) => i.salida && i.emergencia && !i.emergencia.resueltaEn);

/** Dónde figura una persona según los registros, que pueden estar equivocados. */
export function dondeFigura(estado: EstadoIncidente, i: IngresoERA): string {
  // Un ingreso abierto se encuentra a sí mismo: si no hay ninguno, este ya tiene salida.
  const dentro = ingresosAbiertos(estado).find((x) => x.voluntarioId === i.voluntarioId);
  if (dentro) return `Figura dentro con el equipo ${dentro.equipo}`;
  return `Figura fuera desde las ${formatearHora(i.salida!.en)}`;
}

export const personalEnEscena = (estado: EstadoIncidente): PersonalEnIncidente[] =>
  estado.personal.filter((p) => p.estado !== 'retirado');

export const unidadesEnEscena = (estado: EstadoIncidente): UnidadEnIncidente[] =>
  estado.unidades.filter((u) => u.estado !== 'retirado');

export const factoresActivos = (estado: EstadoIncidente): Factor[] =>
  estado.factores.filter((f) => f.resuelto === undefined);

export const buscarVoluntario = (catalogo: Catalogo, id: Id): Voluntario | undefined =>
  catalogo.voluntarios.find((v) => v.id === id);

export const buscarUnidad = (catalogo: Catalogo, id: Id): Unidad | undefined =>
  catalogo.unidades.find((u) => u.id === id);

export const buscarCompania = (catalogo: Catalogo, id: Id): Compania | undefined =>
  catalogo.companias.find((c) => c.id === id);

export const buscarSector = (estado: EstadoIncidente, id: Id | undefined): Sector | undefined =>
  id === undefined ? undefined : estado.sectores.find((s) => s.id === id);

export const nombreVoluntario = (catalogo: Catalogo, id: Id): string =>
  buscarVoluntario(catalogo, id)?.nombre ?? id;

export const codigoUnidad = (catalogo: Catalogo, id: Id): string =>
  buscarUnidad(catalogo, id)?.codigo ?? id;

/** "3ª" para compañías numeradas; el nombre para unidades sin número (p. ej., Comandancia). */
export const etiquetaCompania = (c: Compania): string => (c.numero > 0 ? `${c.numero}ª` : c.nombre);
