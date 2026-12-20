import type { Evento, Id, Instante } from '@sigci/core';

/**
 * Cuando el usuario interviene la demo (saca a un equipo antes, envía a alguien a descanso,
 * traspasa el mando…), el guion del simulador ya no debe seguir manejando eso: si lo hiciera,
 * aparecerían eventos imposibles, como reportes de un equipo que ya salió.
 *
 * `cederControl` quita de los eventos de la demo los que ocurren DESPUÉS de una acción del usuario
 * sobre la misma persona, unidad, ingreso, factor o canal de mando. Lo anterior a la acción se
 * mantiene, así que retroceder en el tiempo sigue mostrando la demo original.
 */
export function cederControl(demo: readonly Evento[], usuario: readonly Evento[]): Evento[] {
  if (usuario.length === 0) return [...demo];

  const desde = new Map<string, Instante>();
  const reclamar = (clave: string, en: Instante) => {
    const previo = desde.get(clave);
    if (previo === undefined || en < previo) desde.set(clave, en);
  };

  for (const e of usuario) {
    switch (e.tipo) {
      case 'ERA_SALIDA':
        reclamar(`ingreso:${e.datos.ingresoId}`, e.en);
        break;
      case 'ERA_INGRESO':
      case 'PERSONAL_ESTADO':
      case 'PERSONAL_LLEGO':
        reclamar(`voluntario:${e.datos.voluntarioId}`, e.en);
        break;
      case 'UNIDAD_LLEGO':
        reclamar(`unidad:${e.datos.unidadId}`, e.en);
        for (const v of e.datos.dotacion) reclamar(`llegada:${v}`, e.en);
        break;
      case 'UNIDAD_ESTADO':
        // Reasignar un carro también decide dónde queda: la demo deja de moverlo.
        reclamar(`unidad:${e.datos.unidadId}`, e.en);
        reclamar(`ubicacion:${e.datos.unidadId}`, e.en);
        break;
      case 'UNIDAD_UBICADA':
        reclamar(`ubicacion:${e.datos.unidadId}`, e.en);
        break;
      case 'GRIFO_ESTADO':
        reclamar(`grifo:${e.datos.grifoId}`, e.en);
        break;
      case 'PUNTO_MARCADO':
        reclamar(`punto:${e.datos.punto.id}`, e.en);
        break;
      case 'FACTOR_RESUELTO':
        reclamar(`factor:${e.datos.factorId}`, e.en);
        break;
      case 'MANDO_ASUMIDO':
        reclamar('mando', e.en);
        break;
      case 'PERIODO_INICIADO':
        reclamar('periodo', e.en);
        break;
      case 'FASE_CAMBIADA':
        reclamar('fase', e.en);
        break;
      case 'SECTOR_DEFINIDO':
        reclamar(`sector:${e.datos.sector.id}`, e.en);
        break;
      default:
        break;
    }
  }

  const tomado = (clave: string, en: Instante): boolean => {
    const d = desde.get(clave);
    return d !== undefined && en > d;
  };
  const llegadaTomada = (voluntarioId: Id, en: Instante) => tomado(`llegada:${voluntarioId}`, en);

  const ingresosDescartados = new Set<Id>();
  const resultado: Evento[] = [];

  for (const e of demo) {
    switch (e.tipo) {
      case 'ERA_INGRESO':
        if (tomado(`voluntario:${e.datos.voluntarioId}`, e.en)) {
          ingresosDescartados.add(e.datos.ingresoId);
          continue;
        }
        break;
      case 'ERA_REPORTE':
      case 'ERA_SALIDA':
      case 'ERA_EMERGENCIA':
      case 'ERA_EMERGENCIA_RESUELTA':
        if (
          ingresosDescartados.has(e.datos.ingresoId) ||
          tomado(`ingreso:${e.datos.ingresoId}`, e.en)
        )
          continue;
        break;
      case 'PERSONAL_ESTADO':
        if (tomado(`voluntario:${e.datos.voluntarioId}`, e.en)) continue;
        break;
      case 'PERSONAL_LLEGO':
        if (
          tomado(`voluntario:${e.datos.voluntarioId}`, e.en) ||
          llegadaTomada(e.datos.voluntarioId, e.en)
        )
          continue;
        break;
      case 'UNIDAD_LLEGO': {
        if (tomado(`unidad:${e.datos.unidadId}`, e.en)) continue;
        // Quien ya llegó con una unidad que trajo el usuario no puede llegar de nuevo.
        const dotacion = e.datos.dotacion.filter((v) => !llegadaTomada(v, e.en));
        if (dotacion.length !== e.datos.dotacion.length) {
          resultado.push({ ...e, datos: { ...e.datos, dotacion } });
          continue;
        }
        break;
      }
      case 'UNIDAD_ESTADO':
        if (tomado(`unidad:${e.datos.unidadId}`, e.en)) continue;
        break;
      case 'UNIDAD_UBICADA':
        if (tomado(`ubicacion:${e.datos.unidadId}`, e.en)) continue;
        break;
      case 'GRIFO_ESTADO':
        if (tomado(`grifo:${e.datos.grifoId}`, e.en)) continue;
        break;
      case 'PUNTO_MARCADO':
        if (tomado(`punto:${e.datos.punto.id}`, e.en)) continue;
        break;
      case 'FACTOR_RESUELTO':
        if (tomado(`factor:${e.datos.factorId}`, e.en)) continue;
        break;
      case 'MANDO_ASUMIDO':
        if (tomado('mando', e.en)) continue;
        break;
      case 'PERIODO_INICIADO':
        if (tomado('periodo', e.en)) continue;
        break;
      case 'FASE_CAMBIADA':
        if (tomado('fase', e.en)) continue;
        break;
      case 'SECTOR_DEFINIDO':
        if (tomado(`sector:${e.datos.sector.id}`, e.en)) continue;
        break;
      default:
        break;
    }
    resultado.push(e);
  }

  return resultado;
}
