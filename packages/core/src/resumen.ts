import {
  buscarVoluntario,
  factoresActivos,
  ingresosAbiertos,
  mandoVigente,
  periodoVigente,
  personalEnEscena,
  unidadesEnEscena,
  type EstadoIncidente,
} from './estado';
import { minutosEntre } from './tiempo';
import type { EstadoRecurso, Instante, Mando, PeriodoOperacional, Severidad } from './tipos';

export interface ResumenIncidente {
  minutosTranscurridos: number;
  mando?: Mando;
  periodo?: PeriodoOperacional;
  personalEnEscena: number;
  personalPorEstado: Record<EstadoRecurso, number>;
  unidadesEnEscena: number;
  unidadesPorEstado: Record<EstadoRecurso, number>;
  bajoERA: number;
  cilindrosConsumidos: number;
  factoresActivos: Record<Severidad, number>;
  companiasPresentes: number;
}

const conteoVacio = (): Record<EstadoRecurso, number> => ({
  en_camino: 0,
  en_concentracion: 0,
  asignado: 0,
  en_descanso: 0,
  fuera_de_servicio: 0,
  retirado: 0,
});

export function resumir(estado: EstadoIncidente, ahora: Instante): ResumenIncidente {
  const personalPorEstado = conteoVacio();
  for (const p of estado.personal) personalPorEstado[p.estado] += 1;

  const unidadesPorEstado = conteoVacio();
  for (const u of estado.unidades) unidadesPorEstado[u.estado] += 1;

  const factores: Record<Severidad, number> = { critica: 0, atencion: 0, info: 0 };
  for (const f of factoresActivos(estado)) factores[f.severidad] += 1;

  const companias = new Set(
    personalEnEscena(estado)
      .map((p) => buscarVoluntario(estado.catalogo, p.voluntarioId)?.companiaId)
      .filter((c): c is string => c !== undefined),
  );

  return {
    minutosTranscurridos: estado.incidente
      ? Math.max(0, minutosEntre(estado.incidente.inicio, ahora))
      : 0,
    mando: mandoVigente(estado),
    periodo: periodoVigente(estado, ahora),
    personalEnEscena: personalEnEscena(estado).length,
    personalPorEstado,
    unidadesEnEscena: unidadesEnEscena(estado).length,
    unidadesPorEstado,
    bajoERA: ingresosAbiertos(estado).length,
    cilindrosConsumidos: estado.ingresosERA.filter((i) => i.salida).length,
    factoresActivos: factores,
    companiasPresentes: companias.size,
  };
}
