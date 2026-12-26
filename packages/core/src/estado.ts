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
  Sector,
  Unidad,
  UnidadEnIncidente,
  Voluntario,
} from './tipos';
import { minutosEntre } from './tiempo';
import { leerEvento, type EventoGuardado } from './versiones';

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
  /** Eventos que no se pudieron aplicar del todo (datos faltantes o duplicados). */
  inconsistencias: string[];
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
    inconsistencias: [],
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
    else estado.inconsistencias.push(`[${guardado.tipo} ${guardado.id}] ${lectura.problema}`);
  }
  return estado;
}

function registrarCambio(historial: CambioEstado[], estado: EstadoRecurso, en: Instante): void {
  historial.push({ estado, en });
}

function llegaPersonal(
  estado: EstadoIncidente,
  voluntarioId: Id,
  en: Instante,
  unidadId?: Id,
): void {
  if (estado.personal.some((p) => p.voluntarioId === voluntarioId && p.estado !== 'retirado')) {
    estado.inconsistencias.push(`El voluntario ${voluntarioId} ya estaba registrado en la escena.`);
    return;
  }
  estado.personal.push({
    voluntarioId,
    unidadId,
    estado: 'en_espera',
    llegada: en,
    cilindrosUsados: 0,
    cilindrosDesdeDescanso: 0,
    minutosBajoERA: 0,
    inicioTramoContinuo: en,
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

/** Aplica un evento sobre el estado (mutación interna; `proyectar` es la API pública pura). */
function aplicar(estado: EstadoIncidente, e: Evento): void {
  estado.eventos.push(e);
  const avisar = (mensaje: string): void => {
    estado.inconsistencias.push(`[${e.tipo} ${e.id}] ${mensaje}`);
  };

  switch (e.tipo) {
    case 'INCIDENTE_CREADO': {
      if (estado.incidente) return avisar('El incidente ya existía.');
      estado.incidente = { ...e.datos.incidente, inicio: e.en, fase: 'activo' };
      return;
    }
    case 'FASE_CAMBIADA': {
      if (!estado.incidente) return avisar('No hay incidente creado.');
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
        return avisar(`La unidad ${e.datos.unidadId} ya estaba en la escena.`);
      }
      estado.unidades.push({
        unidadId: e.datos.unidadId,
        estado: 'en_espera',
        llegada: e.en,
        historial: [{ estado: 'en_espera', en: e.en }],
      });
      for (const v of e.datos.dotacion) llegaPersonal(estado, v, e.en, e.datos.unidadId);
      return;
    }
    case 'UNIDAD_ESTADO': {
      const u = estado.unidades.find(
        (x) => x.unidadId === e.datos.unidadId && x.estado !== 'retirado',
      );
      if (!u) return avisar(`La unidad ${e.datos.unidadId} no está en la escena.`);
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
      if (!u) return avisar(`La unidad ${e.datos.unidadId} no está en la escena.`);
      if (e.datos.grifoId && !estado.catalogo.grifos.some((g) => g.id === e.datos.grifoId)) {
        return avisar(`El grifo ${e.datos.grifoId} no está en el catálogo.`);
      }
      u.ubicacion = { ...e.datos.ubicacion };
      u.grifoId = e.datos.grifoId;
      return;
    }
    case 'GRIFO_ESTADO': {
      if (!estado.catalogo.grifos.some((g) => g.id === e.datos.grifoId)) {
        return avisar(`El grifo ${e.datos.grifoId} no está en el catálogo.`);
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
      llegaPersonal(estado, e.datos.voluntarioId, e.en, e.datos.unidadId);
      return;
    }
    case 'PERSONAL_ESTADO': {
      const p = personalActivo(estado, e.datos.voluntarioId);
      if (!p) return avisar(`El voluntario ${e.datos.voluntarioId} no está en la escena.`);
      const anterior = p.estado;
      p.estado = e.datos.estado;
      p.sectorId = e.datos.estado === 'asignado' ? e.datos.sectorId : undefined;
      if (e.datos.estado === 'en_descanso') p.cilindrosDesdeDescanso = 0;
      if (anterior === 'en_descanso' && e.datos.estado !== 'en_descanso')
        p.inicioTramoContinuo = e.en;
      if (e.datos.estado === 'retirado') p.retiro = e.en;
      registrarCambio(p.historial, e.datos.estado, e.en);
      return;
    }
    case 'ERA_INGRESO': {
      const d = e.datos;
      if (estado.ingresosERA.some((i) => i.voluntarioId === d.voluntarioId && !i.salida)) {
        return avisar(`El voluntario ${d.voluntarioId} ya tiene un ingreso abierto.`);
      }
      let p = personalActivo(estado, d.voluntarioId);
      if (!p) {
        avisar(
          `El voluntario ${d.voluntarioId} ingresó sin registro de llegada; se registra ahora.`,
        );
        llegaPersonal(estado, d.voluntarioId, e.en);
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
      if (!i) return avisar(`No hay un ingreso abierto ${e.datos.ingresoId}.`);
      i.reportes.push({ en: e.en, presionBar: e.datos.presionBar });
      return;
    }
    case 'ERA_SALIDA': {
      const i = ingresoAbierto(estado, e.datos.ingresoId);
      if (!i) return avisar(`No hay un ingreso abierto ${e.datos.ingresoId}.`);
      i.salida = { en: e.en, presionBar: e.datos.presionBar };
      if (i.emergencia && i.emergencia.resueltaEn === undefined) i.emergencia.resueltaEn = e.en;
      const p = personalActivo(estado, i.voluntarioId);
      if (p) {
        p.cilindrosUsados += 1;
        p.cilindrosDesdeDescanso += 1;
        p.minutosBajoERA += minutosEntre(i.ingreso.en, e.en);
        p.estado = 'en_espera';
        p.sectorId = undefined;
        registrarCambio(p.historial, 'en_espera', e.en);
      }
      return;
    }
    case 'ERA_EMERGENCIA': {
      const i = ingresoAbierto(estado, e.datos.ingresoId);
      if (!i) return avisar(`No hay un ingreso abierto ${e.datos.ingresoId}.`);
      i.emergencia = { en: e.en, descripcion: e.datos.descripcion };
      return;
    }
    case 'ERA_EMERGENCIA_RESUELTA': {
      const i = estado.ingresosERA.find((x) => x.id === e.datos.ingresoId);
      if (!i?.emergencia)
        return avisar(`El ingreso ${e.datos.ingresoId} no tiene una emergencia activa.`);
      i.emergencia.resueltaEn = e.en;
      return;
    }
    case 'FACTOR_REGISTRADO': {
      if (estado.factores.some((f) => f.id === e.datos.factor.id)) {
        return avisar(`El factor ${e.datos.factor.id} ya estaba registrado.`);
      }
      estado.factores.push({ ...e.datos.factor, registrado: e.en });
      return;
    }
    case 'FACTOR_RESUELTO': {
      const f = estado.factores.find((x) => x.id === e.datos.factorId);
      if (!f) return avisar(`No existe el factor ${e.datos.factorId}.`);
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
