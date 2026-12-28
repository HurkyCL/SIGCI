'use client';

import {
  ETIQUETA_ZONA,
  buscarUnidad,
  buscarVoluntario,
  evaluarDescanso,
  personalEnEscena,
  situacionPersonal,
  unidadesEnEscena,
  type SituacionPersonal,
  type ZonaSector,
} from '@sigci/core';
import { Coffee, Thermometer, Truck } from 'lucide-react';
import { useMemo } from 'react';
import { equiposDentro } from '@/lib/equipos';
import type { Simulacion } from '@/lib/useSimulacion';
import { TarjetaEquipo } from './TarjetaEquipo';

const ORDEN_ZONA: Record<ZonaSector, number> = { caliente: 0, tibia: 1, fria: 2 };

function Cifra({ etiqueta, valor, detalle }: { etiqueta: string; valor: number; detalle: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 py-3 pr-4 xl:px-5 xl:first:pl-0">
      <dt className="text-sm text-tinta-2">{etiqueta}</dt>
      <dd className="rotulo cifras text-[2.5rem] font-semibold">{valor}</dd>
      <dd className="text-[0.8125rem] text-tinta-2">{detalle}</dd>
    </div>
  );
}

export function VistaTablero({ sim, foco }: { sim: Simulacion; foco?: string }) {
  const { estado, ahora, config, resumen } = sim;
  const equipos = useMemo(() => equiposDentro(estado, ahora, config), [estado, ahora, config]);
  const unidades = unidadesEnEscena(estado);
  const personal = personalEnEscena(estado);

  // Quienes pueden entrar con ERA sin descanso pendiente: los que esperan y los que trabajan con su carro.
  const paraERA = personal.filter(
    (p) =>
      buscarVoluntario(estado.catalogo, p.voluntarioId)?.certificaciones.includes('ERA') &&
      !evaluarDescanso(p, ahora, config).requiereDescanso,
  );
  const cuantos = (situacion: SituacionPersonal) =>
    paraERA.filter((p) => situacionPersonal(estado, p) === situacion).length;

  const sectores = [...estado.sectores].sort((a, b) => ORDEN_ZONA[a.zona] - ORDEN_ZONA[b.zona]);
  const enReserva = unidades.filter(
    (u) => u.estado === 'en_espera' || u.estado === 'fuera_de_servicio',
  );

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 border-b border-linea pb-1 sm:grid-cols-3 xl:grid-cols-5 xl:divide-x xl:divide-linea">
        <Cifra
          etiqueta="Bajo ERA"
          valor={resumen.bajoERA}
          detalle={`${equipos.length} ${equipos.length === 1 ? 'equipo dentro' : 'equipos dentro'}`}
        />
        <Cifra
          etiqueta="Disponibles para ERA"
          valor={cuantos('en_espera')}
          detalle={`En espera; ${cuantos('con_su_unidad')} más con su unidad`}
        />
        <Cifra
          etiqueta="Personal en escena"
          valor={resumen.personalEnEscena}
          detalle={`${resumen.personalPorEstado.en_descanso} en descanso, ${resumen.companiasPresentes} compañías`}
        />
        <Cifra
          etiqueta="Unidades en escena"
          valor={resumen.unidadesEnEscena}
          detalle={`${resumen.unidadesPorEstado.en_espera} en reserva`}
        />
        <Cifra
          etiqueta="Cilindros consumidos"
          valor={resumen.cilindrosConsumidos}
          detalle="Desde la alarma"
        />
      </dl>

      {sectores.length === 0 ? (
        <p className="text-tinta-2">
          Todavía no hay sectores definidos. Cuando el CI sectorice la escena, aquí verás cada
          sector con sus unidades y equipos.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
          {sectores.map((s) => {
            const deSector = equipos.filter((e) => e.sectorId === s.id);
            const unidadesSector = unidades.filter(
              (u) => u.estado === 'asignado' && u.sectorId === s.id,
            );
            return (
              <section
                key={s.id}
                aria-labelledby={`sector-${s.id}`}
                className="flex flex-col gap-3 rounded-md bg-[#e5eaee] p-3"
              >
                <header className="flex flex-col gap-1">
                  <h3 id={`sector-${s.id}`} className="rotulo text-[1.375rem] font-semibold">
                    {s.nombre}
                  </h3>
                  <p className="flex items-center gap-1.5 text-[0.8125rem] text-tinta-2">
                    <Thermometer aria-hidden size={14} />
                    {ETIQUETA_ZONA[s.zona]}
                    {s.descripcion ? `, ${s.descripcion.toLowerCase()}` : ''}
                  </p>
                </header>

                {unidadesSector.length > 0 ? (
                  <ul className="flex flex-col gap-1.5" aria-label={`Unidades en ${s.nombre}`}>
                    {unidadesSector.map((u) => {
                      const unidad = buscarUnidad(estado.catalogo, u.unidadId);
                      return (
                        <li
                          key={u.unidadId}
                          className="flex items-start gap-2 rounded-[5px] bg-tarjeta px-2.5 py-1.5 text-sm"
                        >
                          <Truck aria-hidden size={16} className="mt-0.5 shrink-0 text-tinta-2" />
                          <span>
                            <span className="rotulo text-[1.0625rem] font-bold">
                              {unidad?.codigo}
                            </span>{' '}
                            <span className="text-tinta-2">{u.tarea}</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}

                {deSector.length > 0 ? (
                  <div className="flex flex-col gap-3">
                    {deSector.map((e) => (
                      <TarjetaEquipo
                        key={e.codigo}
                        equipo={e}
                        catalogo={estado.catalogo}
                        ahora={ahora}
                        resaltado={foco === e.codigo}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-tinta-2">
                    {s.zona === 'fria' ? 'Sector sin trabajo con ERA.' : 'Ningún equipo dentro.'}
                  </p>
                )}
              </section>
            );
          })}

          <section
            aria-labelledby="sector-reserva"
            className="flex flex-col gap-3 rounded-md border border-dashed border-linea p-3"
          >
            <header className="flex flex-col gap-1">
              <h3 id="sector-reserva" className="rotulo text-[1.375rem] font-semibold">
                Reserva
              </h3>
              <p className="text-[0.8125rem] text-tinta-2">Área de Espera y descanso</p>
            </header>
            <ul className="flex flex-col gap-1.5">
              {enReserva.length === 0 ? (
                <li className="text-sm text-tinta-2">Sin unidades en reserva.</li>
              ) : (
                enReserva.map((u) => (
                  <li
                    key={u.unidadId}
                    className="flex items-center gap-2 rounded-[5px] bg-tarjeta px-2.5 py-1.5 text-sm"
                  >
                    <Truck aria-hidden size={16} className="shrink-0 text-tinta-2" />
                    <span className="rotulo text-[1.0625rem] font-bold">
                      {buscarUnidad(estado.catalogo, u.unidadId)?.codigo}
                    </span>
                    <span className="text-tinta-2">
                      {u.estado === 'fuera_de_servicio' ? 'Fuera de servicio' : 'Disponible'}
                    </span>
                  </li>
                ))
              )}
            </ul>
            <p className="flex items-center gap-2 text-sm">
              <Coffee aria-hidden size={16} className="text-tinta-2" />
              {resumen.personalPorEstado.en_descanso} voluntarios en descanso
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
