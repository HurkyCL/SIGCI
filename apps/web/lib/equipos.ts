import {
  evaluarIngreso,
  ingresosAbiertos,
  type ConfigOperativa,
  type EstadoIncidente,
  type EvaluacionERA,
  type IngresoERA,
  type Instante,
  type NivelERA,
} from '@sigci/core';
import { PESO_NIVEL } from '@/components/ui/estado';

export interface MiembroEvaluado {
  ingreso: IngresoERA;
  ev: EvaluacionERA;
}

export interface EquipoDentro {
  codigo: string;
  sectorId: string;
  tarea: string;
  miembros: MiembroEvaluado[];
  peorNivel: NivelERA;
  sinReporte: boolean;
  ingreso: Instante;
  horaRetorno: Instante;
  minutosParaRetorno: number;
  ultimoReporte: Instante;
}

/** Agrupa los ingresos abiertos por equipo y los ordena del más urgente al menos urgente. */
export function equiposDentro(
  estado: EstadoIncidente,
  ahora: Instante,
  config: ConfigOperativa,
): EquipoDentro[] {
  const grupos = new Map<string, MiembroEvaluado[]>();
  for (const ingreso of ingresosAbiertos(estado)) {
    const lista = grupos.get(ingreso.equipo) ?? [];
    lista.push({ ingreso, ev: evaluarIngreso(ingreso, ahora, config) });
    grupos.set(ingreso.equipo, lista);
  }

  const equipos: EquipoDentro[] = [];
  for (const [codigo, miembros] of grupos) {
    const primero = miembros[0]!;
    const peorNivel = miembros
      .map((m) => m.ev.nivel)
      .sort((a, b) => PESO_NIVEL[a] - PESO_NIVEL[b])[0]!;
    const masReciente = Math.max(...miembros.map((m) => m.ev.ultimaLectura.en));
    equipos.push({
      codigo,
      sectorId: primero.ingreso.sectorId,
      tarea: primero.ingreso.tarea,
      miembros,
      peorNivel,
      sinReporte: miembros.every((m) => m.ev.sinReporte),
      ingreso: Math.min(...miembros.map((m) => m.ingreso.ingreso.en)),
      horaRetorno: Math.min(...miembros.map((m) => m.ev.horaRetorno)),
      minutosParaRetorno: Math.min(...miembros.map((m) => m.ev.minutosParaRetorno)),
      ultimoReporte: masReciente,
    });
  }

  return equipos.sort(
    (a, b) =>
      PESO_NIVEL[a.peorNivel] - PESO_NIVEL[b.peorNivel] ||
      Number(b.sinReporte) - Number(a.sinReporte) ||
      a.minutosParaRetorno - b.minutosParaRetorno,
  );
}
