'use client';

import {
  ETIQUETA_ESTADO_RECURSO,
  ETIQUETA_SITUACION,
  buscarCompania,
  buscarSector,
  buscarUnidad,
  buscarVoluntario,
  etiquetaCompania,
  evaluarDescanso,
  formatearDuracion,
  formatearHora,
  ingresosAbiertos,
  minutosEntre,
  personalEnEscena,
  situacionPersonal,
  unidadesEnEscena,
  type EstadoRecurso,
  type EvaluacionDescanso,
} from '@sigci/core';
import { Coffee, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import type { Simulacion } from '@/lib/useSimulacion';
import { Boton, Segmentado, Seccion, Selector } from '@/components/ui/controles';

const ESTADOS_UNIDAD: EstadoRecurso[] = ['en_espera', 'asignado', 'fuera_de_servicio', 'retirado'];
const ESTADOS_PERSONAL: EstadoRecurso[] = ['en_espera', 'en_descanso', 'retirado'];

type Filtro = 'todos' | 'disponibles' | 'con_su_unidad' | 'descanso' | 'requieren';

/** Cómo va el descanso de una persona, o por qué se le vuelve a pedir. */
function notaDescanso(d: EvaluacionDescanso, minimo: number): string | undefined {
  if (d.faltanMin === 0) return 'Descanso cumplido';
  if (d.faltanMin !== undefined) return `Le faltan ${Math.ceil(d.faltanMin)} min de descanso`;
  if (d.requiereDescanso && d.descansoIncompletoMin !== undefined) {
    return `Descansó ${formatearDuracion(d.descansoIncompletoMin)} de ${minimo}`;
  }
  return undefined;
}

function LlegadaUnidad({ sim }: { sim: Simulacion }) {
  const { estado } = sim;
  const presentes = new Set(unidadesEnEscena(estado).map((u) => u.unidadId));
  const personas = new Set(personalEnEscena(estado).map((p) => p.voluntarioId));
  const libres = estado.catalogo.unidades.filter((u) => !presentes.has(u.id));
  const [unidadId, setUnidadId] = useState('');

  const registrar = () => {
    const unidad = buscarUnidad(estado.catalogo, unidadId);
    if (!unidad) return;
    const dotacion = estado.catalogo.voluntarios
      .filter((v) => v.companiaId === unidad.companiaId && !personas.has(v.id))
      .slice(0, unidad.dotacionMaxima)
      .map((v) => v.id);
    sim.registrar('UNIDAD_LLEGO', 'recursos', { unidadId: unidad.id, dotacion });
    setUnidadId('');
  };

  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-tinta-2">Registrar llegada</span>
        <Selector value={unidadId} onChange={(e) => setUnidadId(e.target.value)} className="w-56">
          <option value="">Elige una unidad</option>
          {libres.map((u) => (
            <option key={u.id} value={u.id}>
              {u.codigo}
            </option>
          ))}
        </Selector>
      </label>
      <Boton variante="primario" disabled={!unidadId} onClick={registrar}>
        Registrar llegada
      </Boton>
    </div>
  );
}

export function VistaRecursos({ sim }: { sim: Simulacion }) {
  const { estado, ahora, config } = sim;
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const unidades = unidadesEnEscena(estado);
  const dentro = new Set(ingresosAbiertos(estado).map((i) => i.voluntarioId));
  const sectores = estado.sectores;
  const limiteMin = config.horasAvisoRelevo * 60;

  const personal = personalEnEscena(estado)
    .map((p) => ({
      p,
      v: buscarVoluntario(estado.catalogo, p.voluntarioId),
      descanso: evaluarDescanso(p, ahora, config),
    }))
    .filter(({ p, descanso }) => {
      const situacion = situacionPersonal(estado, p);
      if (filtro === 'disponibles') return situacion === 'en_espera';
      if (filtro === 'con_su_unidad') return situacion === 'con_su_unidad';
      if (filtro === 'descanso') return p.estado === 'en_descanso';
      if (filtro === 'requieren')
        return (
          p.estado !== 'en_descanso' &&
          (descanso.requiereDescanso || descanso.minutosContinuos >= limiteMin)
        );
      return true;
    })
    .sort((a, b) => b.descanso.minutosContinuos - a.descanso.minutosContinuos);

  return (
    <div className="flex flex-col gap-8">
      <Seccion
        titulo={`Unidades en escena (${unidades.length})`}
        descripcion="Cambia el estado de una unidad para reasignarla, dejarla en reserva o retirarla."
        acciones={<LlegadaUnidad sim={sim} />}
      >
        <div className="overflow-x-auto rounded-md border border-linea bg-tarjeta">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-linea text-tinta-2">
              <tr>
                <th className="px-3 py-2 font-semibold">Unidad</th>
                <th className="px-3 py-2 font-semibold">Compañía</th>
                <th className="px-3 py-2 font-semibold">Estado</th>
                <th className="px-3 py-2 font-semibold">Sector y tarea</th>
                <th className="px-3 py-2 font-semibold">Llegada</th>
                <th className="px-3 py-2 text-right font-semibold">En escena</th>
              </tr>
            </thead>
            <tbody>
              {unidades.map((u) => {
                const unidad = buscarUnidad(estado.catalogo, u.unidadId);
                const tipo = estado.catalogo.tiposUnidad.find((t) => t.codigo === unidad?.tipo);
                const compania = unidad
                  ? buscarCompania(estado.catalogo, unidad.companiaId)
                  : undefined;
                return (
                  <tr key={u.unidadId} className="border-b border-linea-suave last:border-0">
                    <td className="px-3 py-2">
                      <span className="rotulo text-[1.125rem] font-bold">{unidad?.codigo}</span>{' '}
                      <span className="text-tinta-2">{tipo?.nombre}</span>
                    </td>
                    <td className="px-3 py-2">{compania ? etiquetaCompania(compania) : ''}</td>
                    <td className="px-3 py-2">
                      <Selector
                        aria-label={`Estado de ${unidad?.codigo}`}
                        value={u.estado}
                        className="min-h-9 w-48"
                        onChange={(e) => {
                          const nuevo = e.target.value as EstadoRecurso;
                          sim.registrar('UNIDAD_ESTADO', 'recursos', {
                            unidadId: u.unidadId,
                            estado: nuevo,
                            ...(nuevo === 'asignado'
                              ? { sectorId: u.sectorId ?? sectores[0]?.id }
                              : {}),
                          });
                        }}
                      >
                        {ESTADOS_UNIDAD.map((e) => (
                          <option key={e} value={e}>
                            {ETIQUETA_ESTADO_RECURSO[e]}
                          </option>
                        ))}
                      </Selector>
                    </td>
                    <td className="px-3 py-2">
                      {u.estado === 'asignado' ? (
                        <div className="flex flex-col gap-1">
                          <Selector
                            aria-label={`Sector de ${unidad?.codigo}`}
                            value={u.sectorId ?? ''}
                            className="min-h-9 w-52"
                            onChange={(e) =>
                              sim.registrar('UNIDAD_ESTADO', 'recursos', {
                                unidadId: u.unidadId,
                                estado: 'asignado',
                                sectorId: e.target.value,
                                tarea: u.tarea,
                              })
                            }
                          >
                            {sectores.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.nombre}
                              </option>
                            ))}
                          </Selector>
                          {u.tarea ? <span className="text-tinta-2">{u.tarea}</span> : null}
                        </div>
                      ) : (
                        <span className="text-tinta-3">Sin asignación</span>
                      )}
                    </td>
                    <td className="cifras px-3 py-2">{formatearHora(u.llegada)}</td>
                    <td className="cifras px-3 py-2 text-right">
                      {formatearDuracion(minutosEntre(u.llegada, ahora))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Seccion>

      <Seccion
        titulo={`Personal (${personalEnEscena(estado).length})`}
        descripcion={`Se marca a quien usó ${config.minutosCilindroAntesDeDescanso} min o más de cilindro (su duración nominal) o lleva más de ${config.horasAvisoRelevo} h continuas en escena. Un descanso de ${config.minutosDescanso} min reinicia ambos conteos; uno más corto, no.`}
        acciones={
          <Segmentado<Filtro>
            nombre="Filtrar personal"
            valor={filtro}
            alCambiar={setFiltro}
            opciones={[
              { valor: 'todos', etiqueta: 'Todos' },
              { valor: 'disponibles', etiqueta: 'En espera' },
              { valor: 'con_su_unidad', etiqueta: 'Con su unidad' },
              { valor: 'descanso', etiqueta: 'En descanso' },
              { valor: 'requieren', etiqueta: 'Requieren descanso o relevo' },
            ]}
          />
        }
      >
        <div className="overflow-x-auto rounded-md border border-linea bg-tarjeta">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-linea text-tinta-2">
              <tr>
                <th className="px-3 py-2 font-semibold">Voluntario</th>
                <th className="px-3 py-2 font-semibold">Unidad</th>
                <th className="px-3 py-2 font-semibold">Estado</th>
                <th className="px-3 py-2 text-right font-semibold">Tiempo continuo</th>
                <th className="px-3 py-2 text-right font-semibold">Cilindros seguidos</th>
                <th className="px-3 py-2 text-right font-semibold">Total bajo ERA</th>
              </tr>
            </thead>
            <tbody>
              {personal.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-tinta-2">
                    Nadie cumple este filtro.
                  </td>
                </tr>
              ) : (
                personal.map(({ p, v, descanso }) => {
                  const compania = v ? buscarCompania(estado.catalogo, v.companiaId) : undefined;
                  const esDentro = dentro.has(p.voluntarioId);
                  const pideDescanso = descanso.requiereDescanso;
                  const pideRelevo =
                    descanso.minutosContinuos >= limiteMin && p.estado !== 'en_descanso';
                  const nota = notaDescanso(descanso, config.minutosDescanso);
                  return (
                    <tr key={p.voluntarioId} className="border-b border-linea-suave last:border-0">
                      <td className="px-3 py-2">
                        <span className="font-semibold">{v?.nombre}</span>{' '}
                        <span className="text-tinta-2">
                          {v?.cargo}, {compania ? etiquetaCompania(compania) : ''}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {p.unidadId
                          ? buscarUnidad(estado.catalogo, p.unidadId)?.codigo
                          : 'Sin unidad'}
                      </td>
                      <td className="px-3 py-2">
                        {esDentro ? (
                          <span className="font-semibold">
                            Bajo ERA en {buscarSector(estado, p.sectorId)?.nombre ?? 'sector'}
                          </span>
                        ) : (
                          <Selector
                            aria-label={`Estado de ${v?.nombre}`}
                            value={ESTADOS_PERSONAL.includes(p.estado) ? p.estado : 'en_espera'}
                            className="min-h-9 min-w-48"
                            onChange={(e) =>
                              sim.registrar('PERSONAL_ESTADO', 'recursos', {
                                voluntarioId: p.voluntarioId,
                                estado: e.target.value as EstadoRecurso,
                              })
                            }
                          >
                            {ESTADOS_PERSONAL.map((e) => (
                              <option key={e} value={e}>
                                {/* Fuera del descanso, vuelve con su carro si este trabaja. */}
                                {ETIQUETA_SITUACION[situacionPersonal(estado, { ...p, estado: e })]}
                              </option>
                            ))}
                          </Selector>
                        )}
                        {nota && !esDentro ? (
                          <p className="mt-1 text-[0.8125rem] text-tinta-2">{nota}</p>
                        ) : null}
                      </td>
                      <td className="cifras px-3 py-2 text-right">
                        <span className="inline-flex items-center gap-1.5">
                          {pideRelevo ? (
                            <TriangleAlert aria-label="Requiere relevo" size={15} />
                          ) : null}
                          {p.estado === 'en_descanso' ? (
                            <Coffee aria-label="En descanso" size={15} className="text-tinta-2" />
                          ) : null}
                          {formatearDuracion(descanso.minutosContinuos)}
                        </span>
                      </td>
                      <td className="cifras px-3 py-2 text-right">
                        <span className="inline-flex items-center gap-1.5">
                          {pideDescanso ? (
                            <TriangleAlert aria-label="Requiere descanso" size={15} />
                          ) : null}
                          {descanso.cilindrosSeguidos} de {p.cilindros.length}
                        </span>
                      </td>
                      <td className="cifras px-3 py-2 text-right">
                        {formatearDuracion(p.minutosBajoERA)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Seccion>
    </div>
  );
}
