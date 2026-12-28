import { ETIQUETA_CATEGORIA_FACTOR } from './catalogos';
import { CONFIG_POR_DEFECTO, type ConfigOperativa } from './config';
import { evaluarDescanso } from './descanso';
import { evaluarIngreso } from './era';
import { estadoDeGrifo, grifoConProblemas } from './geo';
import {
  buscarSector,
  buscarVoluntario,
  buscarCompania,
  codigoUnidad,
  dondeFigura,
  emergenciasFuera,
  etiquetaCompania,
  factoresActivos,
  ingresosAbiertos,
  mandoVigente,
  periodoVigente,
  personalEnEscena,
  unidadesEnEscena,
  type EstadoIncidente,
} from './estado';
import { formatearDuracion, formatearHora, minutosEntre } from './tiempo';
import type { Id, IngresoERA, Instante, Severidad } from './tipos';

export type TipoAlerta =
  | 'sin_mando'
  | 'era_emergencia'
  | 'era_excedido'
  | 'era_reserva'
  | 'era_sin_reporte'
  | 'era_retorno'
  | 'era_proximo_retorno'
  | 'factor'
  | 'descanso'
  | 'relevo'
  | 'sin_reserva'
  | 'grifo'
  | 'fin_periodo';

export interface Alerta {
  /** Clave estable para la interfaz: `${tipo}:${referencia}`. */
  id: string;
  tipo: TipoAlerta;
  severidad: Severidad;
  titulo: string;
  detalle: string;
  desde?: Instante;
  referencia?: {
    tipo: 'ingreso_era' | 'factor' | 'personal' | 'incidente' | 'periodo' | 'grifo';
    id: Id;
  };
}

const PESO_SEVERIDAD: Record<Severidad, number> = { critica: 0, atencion: 1, info: 2 };

/** Dentro de una misma severidad, primero lo que pone en riesgo vidas bajo ERA. */
const PESO_TIPO: Record<TipoAlerta, number> = {
  era_emergencia: 0,
  era_excedido: 1,
  era_reserva: 2,
  sin_mando: 3,
  era_sin_reporte: 4,
  era_retorno: 5,
  factor: 6,
  grifo: 7,
  era_proximo_retorno: 8,
  descanso: 9,
  relevo: 10,
  sin_reserva: 11,
  fin_periodo: 12,
};

export function compararAlertas(a: Alerta, b: Alerta): number {
  return (
    PESO_SEVERIDAD[a.severidad] - PESO_SEVERIDAD[b.severidad] ||
    PESO_TIPO[a.tipo] - PESO_TIPO[b.tipo] ||
    (a.desde ?? Number.MAX_SAFE_INTEGER) - (b.desde ?? Number.MAX_SAFE_INTEGER)
  );
}

function etiquetaPersona(estado: EstadoIncidente, voluntarioId: Id): string {
  const v = buscarVoluntario(estado.catalogo, voluntarioId);
  if (!v) return voluntarioId;
  const c = buscarCompania(estado.catalogo, v.companiaId);
  return c ? `${v.nombre} (${etiquetaCompania(c)})` : v.nombre;
}

/**
 * Calcula las alertas vigentes para el Comandante del Incidente, ordenadas de más a menos
 * urgente. Es una función pura: mismo estado + mismo instante = mismas alertas.
 */
export function calcularAlertas(
  estado: EstadoIncidente,
  ahora: Instante,
  config: ConfigOperativa = CONFIG_POR_DEFECTO,
): Alerta[] {
  const inc = estado.incidente;
  if (!inc || inc.fase === 'cerrado') return [];
  const alertas: Alerta[] = [];

  if (!mandoVigente(estado)) {
    alertas.push({
      id: 'sin_mando:incidente',
      tipo: 'sin_mando',
      severidad: 'critica',
      titulo: 'Sin Comandante del Incidente',
      detalle: 'Nadie ha asumido el mando. Registra quién está a cargo.',
      desde: inc.inicio,
      referencia: { tipo: 'incidente', id: inc.id },
    });
  }

  // ---- Control de ERA ----
  // Lo crítico (emergencia, reserva, aire excedido) se informa por persona.
  // Lo operativo (iniciar salida, falta de reporte) se informa por equipo, porque el equipo
  // entra, reporta y sale junto: así el CI no ve dos alertas por cada binomio.
  const porEquipo = new Map<string, IngresoERA[]>();
  for (const ingreso of ingresosAbiertos(estado)) {
    const lista = porEquipo.get(ingreso.equipo) ?? [];
    lista.push(ingreso);
    porEquipo.set(ingreso.equipo, lista);
  }

  const proximos: { equipo: string; minutos: number; hora: Instante }[] = [];

  for (const [equipo, ingresos] of porEquipo) {
    const evaluados = ingresos.map((ingreso) => ({
      ingreso,
      ev: evaluarIngreso(ingreso, ahora, config),
    }));
    const primero = evaluados[0]!;
    const sector = buscarSector(estado, primero.ingreso.sectorId)?.nombre ?? 'sector sin definir';
    const base = `Equipo ${equipo} en ${sector}, ${formatearDuracion(primero.ev.minutosDentro)} dentro`;
    const integrantes = evaluados
      .map(
        ({ ingreso, ev }) =>
          `${etiquetaPersona(estado, ingreso.voluntarioId)}: ${Math.round(ev.presionEstimadaBar)} bar`,
      )
      .join('; ');
    let hayCritica = false;

    for (const { ingreso, ev } of evaluados) {
      const quien = etiquetaPersona(estado, ingreso.voluntarioId);
      const ref = { tipo: 'ingreso_era' as const, id: ingreso.id };
      if (ev.nivel === 'emergencia') {
        hayCritica = true;
        alertas.push({
          id: `era_emergencia:${ingreso.id}`,
          tipo: 'era_emergencia',
          severidad: 'critica',
          titulo: `EMERGENCIA: ${quien}`,
          detalle: `${ingreso.emergencia?.descripcion ?? 'Bombero en problemas'}. ${base}.`,
          desde: ingreso.emergencia?.en,
          referencia: ref,
        });
      } else if (ev.nivel === 'excedido') {
        hayCritica = true;
        alertas.push({
          id: `era_excedido:${ingreso.id}`,
          tipo: 'era_excedido',
          severidad: 'critica',
          titulo: `${quien} excedió su tiempo de aire`,
          detalle: `Reserva estimada a las ${formatearHora(ev.horaReserva)} y no ha salido. Evalúa activar al equipo de intervención rápida. ${base}.`,
          desde: ev.horaReserva,
          referencia: ref,
        });
      } else if (ev.nivel === 'reserva') {
        hayCritica = true;
        alertas.push({
          id: `era_reserva:${ingreso.id}`,
          tipo: 'era_reserva',
          severidad: 'critica',
          titulo: `${quien} en reserva de aire`,
          detalle: `${Math.round(ev.presionEstimadaBar)} bar estimados. Debe estar saliendo. ${base}.`,
          desde: ev.horaReserva,
          referencia: ref,
        });
      }
    }

    const ref = { tipo: 'ingreso_era' as const, id: primero.ingreso.id };
    const enRetorno = evaluados.filter(({ ev }) => ev.nivel === 'retorno');
    if (!hayCritica && enRetorno.length > 0) {
      alertas.push({
        id: `era_retorno:${equipo}`,
        tipo: 'era_retorno',
        severidad: 'atencion',
        titulo: `Equipo ${equipo} debe iniciar la salida`,
        detalle: `${integrantes}. Presión de retorno ${Math.round(enRetorno[0]!.ev.presionRetornoBar)} bar. ${base}.`,
        desde: Math.min(...enRetorno.map(({ ev }) => ev.horaRetorno)),
        referencia: ref,
      });
    }

    const enAviso = evaluados.filter(({ ev }) => ev.nivel === 'proximo_retorno');
    if (!hayCritica && enRetorno.length === 0 && enAviso.length > 0) {
      const minutos = Math.min(...enAviso.map(({ ev }) => ev.minutosParaRetorno));
      const hora = Math.min(...enAviso.map(({ ev }) => ev.horaRetorno));
      proximos.push({ equipo, minutos, hora });
    }

    // El equipo reporta junto: cuenta el reporte más reciente de cualquiera de sus integrantes.
    const masReciente = evaluados.reduce((a, b) =>
      a.ev.minutosSinReporte <= b.ev.minutosSinReporte ? a : b,
    );
    const conEmergencia = evaluados.some(({ ev }) => ev.nivel === 'emergencia');
    if (masReciente.ev.sinReporte && !conEmergencia) {
      const doble = masReciente.ev.minutosSinReporte > config.intervaloReporteMin * 2;
      alertas.push({
        id: `era_sin_reporte:${equipo}`,
        tipo: 'era_sin_reporte',
        severidad: doble ? 'critica' : 'atencion',
        titulo: `Equipo ${equipo} sin reporte hace ${formatearDuracion(masReciente.ev.minutosSinReporte)}`,
        detalle: `Último reporte a las ${formatearHora(masReciente.ev.ultimaLectura.en)}. Solicita presión por radio. ${integrantes}. ${base}.`,
        desde: masReciente.ev.ultimaLectura.en,
        referencia: ref,
      });
    }
  }

  // Una emergencia de quien figura fuera también es crítica: puede haber una salida mal registrada.
  for (const i of emergenciasFuera(estado)) {
    alertas.push({
      id: `era_emergencia:${i.id}`,
      tipo: 'era_emergencia',
      severidad: 'critica',
      titulo: `EMERGENCIA: ${etiquetaPersona(estado, i.voluntarioId)}`,
      detalle: `${dondeFigura(estado, i)}: confirma dónde está. ${i.emergencia!.descripcion}.`,
      desde: i.emergencia!.en,
      referencia: { tipo: 'ingreso_era', id: i.id },
    });
  }

  if (proximos.length > 0) {
    proximos.sort((a, b) => a.minutos - b.minutos);
    alertas.push({
      id: 'era_proximo_retorno:grupo',
      tipo: 'era_proximo_retorno',
      severidad: 'info',
      titulo:
        proximos.length === 1
          ? `Equipo ${proximos[0]!.equipo} sale en ${formatearDuracion(proximos[0]!.minutos)}`
          : `${proximos.length} equipos salen en los próximos ${config.minutosAvisoRetorno} min`,
      detalle: `Prepara el relevo: ${proximos
        .map((p) => `${p.equipo} a las ${formatearHora(p.hora)}`)
        .join(', ')}.`,
      desde: proximos[0]!.hora,
    });
  }

  // ---- Factores activos ----
  for (const f of factoresActivos(estado)) {
    alertas.push({
      id: `factor:${f.id}`,
      tipo: 'factor',
      severidad: f.severidad,
      titulo: f.descripcion,
      detalle: `${ETIQUETA_CATEGORIA_FACTOR[f.categoria]}, factor ${f.origen} desde las ${formatearHora(f.registrado)}${
        f.sectorId ? `, en ${buscarSector(estado, f.sectorId)?.nombre ?? 'sector sin definir'}` : ''
      }.`,
      desde: f.registrado,
      referencia: { tipo: 'factor', id: f.id },
    });
  }

  // ---- Personal: descanso y relevo (agrupados para no saturar al CI) ----
  const dentro = new Set(ingresosAbiertos(estado).map((i) => i.voluntarioId));
  const personal = personalEnEscena(estado).map((p) => ({
    p,
    descanso: evaluarDescanso(p, ahora, config),
  }));

  const requierenDescanso = personal.filter(
    ({ p, descanso }) => descanso.requiereDescanso && !dentro.has(p.voluntarioId),
  );
  if (requierenDescanso.length > 0) {
    alertas.push({
      id: 'descanso:grupo',
      tipo: 'descanso',
      severidad: 'atencion',
      titulo: `${requierenDescanso.length} ${
        requierenDescanso.length === 1 ? 'voluntario requiere' : 'voluntarios requieren'
      } descanso`,
      detalle: `${requierenDescanso.length === 1 ? 'Usó' : 'Usaron'} ${config.minutosCilindroAntesDeDescanso} min o más de cilindro: ${requierenDescanso
        .map(({ p, descanso }) => {
          const quien = etiquetaPersona(estado, p.voluntarioId);
          return descanso.descansoIncompletoMin === undefined
            ? quien
            : `${quien}, que volvió tras descansar ${formatearDuracion(descanso.descansoIncompletoMin)} de ${config.minutosDescanso}`;
        })
        .join('; ')}.`,
      referencia: { tipo: 'personal', id: 'grupo' },
    });
  }

  const requierenRelevo = personal.filter(
    ({ p, descanso }) =>
      p.estado !== 'en_descanso' && descanso.minutosContinuos >= config.horasAvisoRelevo * 60,
  );
  if (requierenRelevo.length > 0) {
    alertas.push({
      id: 'relevo:grupo',
      tipo: 'relevo',
      severidad: 'atencion',
      titulo: `${requierenRelevo.length} ${
        requierenRelevo.length === 1 ? 'voluntario supera' : 'voluntarios superan'
      } ${config.horasAvisoRelevo} h continuas`,
      detalle: `Planifica relevos: ${requierenRelevo
        .map(({ p }) => etiquetaPersona(estado, p.voluntarioId))
        .join(', ')}.`,
      referencia: { tipo: 'personal', id: 'grupo' },
    });
  }

  // ---- Reserva de unidades ----
  const unidades = unidadesEnEscena(estado);
  if (
    inc.fase === 'activo' &&
    unidades.length >= 2 &&
    !unidades.some((u) => u.estado === 'en_espera')
  ) {
    alertas.push({
      id: 'sin_reserva:incidente',
      tipo: 'sin_reserva',
      severidad: 'atencion',
      titulo: 'Sin unidades de reserva',
      detalle: 'No hay unidades disponibles en el Área de Espera. Evalúa pedir refuerzos.',
      referencia: { tipo: 'incidente', id: inc.id },
    });
  }

  // ---- Agua: carros conectados a un grifo con problemas ----
  const PROBLEMA: Record<string, string> = {
    baja_presion: 'con baja presión',
    sin_agua: 'sin agua',
    danado: 'dañado',
  };
  for (const grifo of estado.catalogo.grifos) {
    const conectadas = unidades.filter((u) => u.grifoId === grifo.id);
    const estadoGrifo = estadoDeGrifo(estado, grifo.id);
    if (conectadas.length === 0 || !grifoConProblemas(estadoGrifo)) continue;
    const codigos = conectadas.map((u) => codigoUnidad(estado.catalogo, u.unidadId)).join(' y ');
    const reporte = estado.grifos.find((g) => g.grifoId === grifo.id);
    alertas.push({
      id: `grifo:${grifo.id}`,
      tipo: 'grifo',
      severidad: estadoGrifo === 'sin_agua' ? 'critica' : 'atencion',
      titulo: `${codigos} ${conectadas.length > 1 ? 'usan' : 'usa'} un grifo ${PROBLEMA[estadoGrifo]}`,
      detalle: `Grifo ${grifo.codigo}, ${grifo.direccion}. Busca un grifo operativo cercano en el mapa.`,
      desde: reporte?.en,
      referencia: { tipo: 'grifo', id: grifo.id },
    });
  }

  // ---- Periodo operacional ----
  const periodo = periodoVigente(estado, ahora);
  if (periodo) {
    const restantes = minutosEntre(ahora, periodo.fin);
    if (restantes < 0) {
      alertas.push({
        id: `fin_periodo:${periodo.numero}`,
        tipo: 'fin_periodo',
        severidad: 'atencion',
        titulo: `Periodo operacional ${periodo.numero} vencido`,
        detalle: `Terminó a las ${formatearHora(periodo.fin)}. Inicia el siguiente periodo con sus objetivos.`,
        desde: periodo.fin,
        referencia: { tipo: 'periodo', id: String(periodo.numero) },
      });
    } else if (restantes <= config.minutosAvisoFinPeriodo) {
      alertas.push({
        id: `fin_periodo:${periodo.numero}`,
        tipo: 'fin_periodo',
        severidad: 'info',
        titulo: `Periodo operacional ${periodo.numero} termina en ${formatearDuracion(restantes)}`,
        detalle: 'Prepara los objetivos y asignaciones del siguiente periodo.',
        desde: periodo.fin,
        referencia: { tipo: 'periodo', id: String(periodo.numero) },
      });
    }
  }

  return alertas.sort(compararAlertas);
}
