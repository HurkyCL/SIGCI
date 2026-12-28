'use client';

import {
  CILINDROS,
  buscarCompania,
  buscarSector,
  buscarUnidad,
  buscarVoluntario,
  consumoObservadoLmin,
  crearId,
  dondeFigura,
  emergenciasFuera,
  etiquetaCompania,
  evaluarDescanso,
  formatearDuracion,
  formatearHora,
  ingresosAbiertos,
  minutosEntre,
  nombreVoluntario,
  personalEnEscena,
  type Cilindro,
} from '@sigci/core';
import { Siren, TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { equiposDentro, type MiembroEvaluado } from '@/lib/equipos';
import type { Simulacion } from '@/lib/useSimulacion';
import { Boton, Campo, Entrada, Seccion, Selector } from '@/components/ui/controles';
import { TarjetaEquipo } from './TarjetaEquipo';

function siguienteCodigo(codigos: string[]): string {
  const max = codigos.reduce((m, c) => {
    const n = Number(c.replace(/\D/g, ''));
    return Number.isFinite(n) ? Math.max(m, n) : m;
  }, 0);
  return `E-${String(max + 1).padStart(2, '0')}`;
}

function AccionesMiembro({ miembro, sim }: { miembro: MiembroEvaluado; sim: Simulacion }) {
  const [modo, setModo] = useState<'reporte' | 'salida' | null>(null);
  const [presion, setPresion] = useState('');
  const emergenciaActiva =
    miembro.ingreso.emergencia && miembro.ingreso.emergencia.resueltaEn === undefined;
  const nombre = nombreVoluntario(sim.estado.catalogo, miembro.ingreso.voluntarioId);

  if (modo) {
    const valor = Number(presion);
    const valido = presion !== '' && valor >= 0 && valor <= miembro.ingreso.ingreso.presionBar;
    return (
      <form
        className="flex flex-wrap items-center gap-1.5 pl-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valido) return;
          sim.registrar(modo === 'reporte' ? 'ERA_REPORTE' : 'ERA_SALIDA', 'control_era', {
            ingresoId: miembro.ingreso.id,
            presionBar: valor,
          });
          setModo(null);
          setPresion('');
        }}
      >
        <label className="sr-only" htmlFor={`p-${miembro.ingreso.id}`}>
          Presión de {nombre} en bar
        </label>
        <Entrada
          id={`p-${miembro.ingreso.id}`}
          autoFocus
          inputMode="numeric"
          placeholder="bar"
          value={presion}
          onChange={(e) => setPresion(e.target.value.replace(/[^\d]/g, ''))}
          className="min-h-8 w-20 px-2 text-sm"
        />
        <Boton
          type="submit"
          variante="primario"
          disabled={!valido}
          className="min-h-8 px-2.5 text-sm"
        >
          {modo === 'reporte' ? 'Guardar reporte' : 'Registrar salida'}
        </Boton>
        <Boton variante="fantasma" className="min-h-8 px-2 text-sm" onClick={() => setModo(null)}>
          Cancelar
        </Boton>
      </form>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-0.5">
      <Boton
        variante="fantasma"
        className="min-h-8 px-1.5 text-sm"
        onClick={() => setModo('reporte')}
      >
        Reporte
      </Boton>
      <Boton
        variante="fantasma"
        className="min-h-8 px-1.5 text-sm"
        onClick={() => setModo('salida')}
      >
        Salida
      </Boton>
      {emergenciaActiva ? (
        <Boton
          variante="secundario"
          className="min-h-8 px-2 text-sm"
          onClick={() =>
            sim.registrar('ERA_EMERGENCIA_RESUELTA', 'control_era', {
              ingresoId: miembro.ingreso.id,
            })
          }
        >
          Resolver emergencia
        </Boton>
      ) : (
        <Boton
          variante="fantasma"
          className="min-h-8 px-1.5 text-sm text-critico-fuerte hover:bg-[color-mix(in_oklab,var(--color-critico)_10%,white)]"
          onClick={() =>
            sim.registrar('ERA_EMERGENCIA', 'control_era', {
              ingresoId: miembro.ingreso.id,
              descripcion: 'Emergencia declarada por el control de ERA',
            })
          }
        >
          Emergencia
        </Boton>
      )}
    </div>
  );
}

function FormularioIngreso({ sim }: { sim: Simulacion }) {
  const { estado, ahora, config } = sim;
  const dentro = new Set(ingresosAbiertos(estado).map((i) => i.voluntarioId));
  const candidatos = personalEnEscena(estado)
    .filter(
      (p) =>
        !dentro.has(p.voluntarioId) &&
        p.estado !== 'en_descanso' &&
        p.estado !== 'fuera_de_servicio',
    )
    .map((p) => ({
      p,
      v: buscarVoluntario(estado.catalogo, p.voluntarioId),
      descanso: evaluarDescanso(p, ahora, config),
    }))
    .filter((x) => x.v?.certificaciones.includes('ERA'))
    .sort(
      (a, b) =>
        Number(a.descanso.requiereDescanso) - Number(b.descanso.requiereDescanso) ||
        a.descanso.cilindrosSeguidos - b.descanso.cilindrosSeguidos,
    );
  const sectores = estado.sectores.filter((s) => s.zona !== 'fria');
  const codigos = estado.ingresosERA.map((i) => i.equipo);

  const [integrante1, setIntegrante1] = useState('');
  const [integrante2, setIntegrante2] = useState('');
  const [presion1, setPresion1] = useState('300');
  const [presion2, setPresion2] = useState('300');
  const [sectorId, setSectorId] = useState('');
  const [tarea, setTarea] = useState('Ataque y enfriamiento');
  const [cilindro1, setCilindro1] = useState(0);
  /** null: el integrante 2 lleva el mismo cilindro que el 1. */
  const [cilindro2, setCilindro2] = useState<number | null>(null);
  const [equipo, setEquipo] = useState('');
  const [error, setError] = useState('');

  const codigoSugerido = siguienteCodigo(codigos);
  const sectorElegido = sectorId || sectores[0]?.id || '';

  const etiqueta = (voluntarioId: string) => {
    const x = candidatos.find((c) => c.p.voluntarioId === voluntarioId);
    if (!x?.v) return voluntarioId;
    const c = buscarCompania(estado.catalogo, x.v.companiaId);
    const u = x.p.unidadId ? buscarUnidad(estado.catalogo, x.p.unidadId)?.codigo : undefined;
    const cil = x.descanso.cilindrosSeguidos;
    const pendiente = x.descanso.requiereDescanso ? ', debe descansar' : '';
    return `${x.v.nombre} (${c ? etiquetaCompania(c) : ''}${u ? `, ${u}` : ''}) ${cil === 0 ? 'sin cilindros' : `${cil} ${cil === 1 ? 'cilindro seguido' : 'cilindros seguidos'}${pendiente}`}`;
  };

  const sinDescansar = [integrante1, integrante2]
    .map((id) => candidatos.find((c) => c.p.voluntarioId === id))
    .filter((c) => c?.descanso.requiereDescanso)
    .map((c) => c?.v?.nombre);

  const registrar = (e: React.FormEvent) => {
    e.preventDefault();
    const miembros = [
      { id: integrante1, presion: Number(presion1), c: CILINDROS[cilindro1]! },
      ...(integrante2
        ? [{ id: integrante2, presion: Number(presion2), c: CILINDROS[cilindro2 ?? cilindro1]! }]
        : []),
    ];
    if (!integrante1) return setError('Elige al menos un integrante.');
    if (integrante1 === integrante2)
      return setError('Los integrantes deben ser personas distintas.');
    if (!sectorElegido) return setError('Define un sector antes de registrar ingresos.');
    for (const [n, m] of miembros.entries()) {
      if (!(m.presion > m.c.reservaBar && m.presion <= m.c.presionNominalBar * 1.05)) {
        return setError(
          `La presión del integrante ${n + 1} debe estar entre ${Math.ceil(m.c.reservaBar)} y ${Math.round(m.c.presionNominalBar)} bar para su cilindro.`,
        );
      }
    }
    const codigo = equipo.trim() || codigoSugerido;
    for (const m of miembros) {
      sim.registrar('ERA_INGRESO', 'control_era', {
        ingresoId: crearId('era'),
        voluntarioId: m.id,
        equipo: codigo,
        sectorId: sectorElegido,
        tarea: tarea.trim() || 'Sin tarea',
        cilindro: m.c,
        presionBar: m.presion,
      });
    }
    setError('');
    setIntegrante1('');
    setIntegrante2('');
    setCilindro2(null);
    setEquipo('');
  };

  return (
    <form
      onSubmit={registrar}
      className="flex flex-col gap-3 rounded-md border border-linea bg-tarjeta p-4"
    >
      <h3 className="rotulo text-[1.25rem] font-semibold">Registrar ingreso</h3>
      <Campo etiqueta="Integrante 1">
        <Selector value={integrante1} onChange={(e) => setIntegrante1(e.target.value)}>
          <option value="">Elige un voluntario</option>
          {candidatos.map((c) => (
            <option key={c.p.voluntarioId} value={c.p.voluntarioId}>
              {etiqueta(c.p.voluntarioId)}
            </option>
          ))}
        </Selector>
      </Campo>
      <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
        <Campo etiqueta="Presión (bar)">
          <Entrada
            inputMode="numeric"
            aria-label="Presión de ingreso del integrante 1 (bar)"
            value={presion1}
            onChange={(e) => setPresion1(e.target.value.replace(/[^\d]/g, ''))}
          />
        </Campo>
        <Campo etiqueta="Cilindro">
          <Selector
            aria-label="Cilindro del integrante 1"
            value={cilindro1}
            onChange={(e) => setCilindro1(Number(e.target.value))}
          >
            {CILINDROS.map((c, i) => (
              <option key={c.nombre} value={i}>
                {opcionCilindro(c)}
              </option>
            ))}
          </Selector>
        </Campo>
      </div>
      <Campo etiqueta="Integrante 2 (opcional)">
        <Selector value={integrante2} onChange={(e) => setIntegrante2(e.target.value)}>
          <option value="">Sin segundo integrante</option>
          {candidatos
            .filter((c) => c.p.voluntarioId !== integrante1)
            .map((c) => (
              <option key={c.p.voluntarioId} value={c.p.voluntarioId}>
                {etiqueta(c.p.voluntarioId)}
              </option>
            ))}
        </Selector>
      </Campo>
      {integrante2 ? (
        <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
          <Campo etiqueta="Presión (bar)">
            <Entrada
              inputMode="numeric"
              aria-label="Presión de ingreso del integrante 2 (bar)"
              value={presion2}
              onChange={(e) => setPresion2(e.target.value.replace(/[^\d]/g, ''))}
            />
          </Campo>
          <Campo etiqueta="Cilindro">
            <Selector
              aria-label="Cilindro del integrante 2"
              value={cilindro2 ?? cilindro1}
              onChange={(e) => setCilindro2(Number(e.target.value))}
            >
              {CILINDROS.map((c, i) => (
                <option key={c.nombre} value={i}>
                  {opcionCilindro(c)}
                </option>
              ))}
            </Selector>
          </Campo>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Equipo">
          <Entrada
            value={equipo}
            placeholder={codigoSugerido}
            onChange={(e) => setEquipo(e.target.value)}
          />
        </Campo>
        <Campo etiqueta="Sector">
          <Selector value={sectorElegido} onChange={(e) => setSectorId(e.target.value)}>
            {sectores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
      </div>
      <Campo etiqueta="Tarea">
        <Entrada value={tarea} onChange={(e) => setTarea(e.target.value)} />
      </Campo>
      {sinDescansar.length > 0 ? (
        <p role="status" className="tinte-aviso flex gap-2 rounded-[5px] px-3 py-2 text-sm">
          <TriangleAlert aria-hidden size={17} strokeWidth={2.4} className="mt-0.5 shrink-0" />
          <span>
            <span className="font-semibold">{sinDescansar.join(' y ')}</span>{' '}
            {sinDescansar.length === 1 ? 'debe' : 'deben'} descansar {config.minutosDescanso} min
            antes de volver a entrar. Puedes registrar el ingreso si el CI lo decide.
          </span>
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm font-semibold text-critico-fuerte">
          {error}
        </p>
      ) : null}
      <Boton type="submit" variante="primario">
        Registrar ingreso
      </Boton>
    </form>
  );
}

/** El campo ya se llama "Cilindro": la opción muestra solo lo que distingue a cada uno. */
const opcionCilindro = (c: Cilindro) => (c.corto ?? c.nombre).replace(/^Cilindro (de )?/, '');

/** Emergencias de quien ya figura fuera. No tienen tarjeta de equipo, así que se resuelven aquí. */
function EmergenciasFuera({ sim }: { sim: Simulacion }) {
  const { estado } = sim;
  return emergenciasFuera(estado).map((i) => {
    const nombre = nombreVoluntario(estado.catalogo, i.voluntarioId);
    return (
      <section
        key={i.id}
        id={`emergencia-${i.id}`}
        aria-label={`Emergencia de ${nombre}`}
        className="tinte-critico flex flex-wrap items-center gap-x-4 gap-y-3 rounded-md border border-critico px-4 py-4"
      >
        <Siren aria-hidden size={24} strokeWidth={2.4} className="shrink-0 text-critico-fuerte" />
        <div className="min-w-0 flex-1 basis-72">
          <h3 className="font-semibold text-critico-fuerte">
            Emergencia de {nombre}, a las {formatearHora(i.emergencia!.en)}
          </h3>
          <p className="max-w-[70ch] text-[0.9375rem]">
            {dondeFigura(estado, i)}, pero su emergencia llegó después de registrar su salida con el
            equipo {i.equipo}. Confirma por radio dónde está. Si sigue dentro, registra su ingreso
            de nuevo; cuando esté a salvo, resuelve la emergencia.
          </p>
        </div>
        <Boton
          variante="secundario"
          onClick={() =>
            sim.registrar('ERA_EMERGENCIA_RESUELTA', 'control_era', { ingresoId: i.id })
          }
        >
          Resolver emergencia
        </Boton>
      </section>
    );
  });
}

export function VistaControlERA({ sim, foco }: { sim: Simulacion; foco?: string }) {
  const { estado, ahora, config } = sim;
  const equipos = useMemo(() => equiposDentro(estado, ahora, config), [estado, ahora, config]);
  const salidas = estado.ingresosERA
    .filter((i) => i.salida)
    .sort((a, b) => b.salida!.en - a.salida!.en)
    .slice(0, 10);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-6">
        <EmergenciasFuera sim={sim} />
        <Seccion
          titulo={`Equipos dentro (${equipos.length})`}
          descripcion={
            <>
              Ordenados por urgencia. Estimación con {config.consumoSupuestoLmin} L/min hasta el
              primer reporte; después se usa el consumo real. La salida se inicia al gastar la mitad
              del aire útil y se pide reporte cada {config.intervaloReporteMin} min. Estos
              parámetros se configuran por Cuerpo.
            </>
          }
        >
          {equipos.length === 0 ? (
            <p className="rounded-md border border-dashed border-linea px-4 py-6 text-tinta-2">
              No hay nadie bajo ERA. Registra un ingreso para empezar a controlar el aire.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {equipos.map((e) => (
                <TarjetaEquipo
                  key={e.codigo}
                  equipo={e}
                  catalogo={estado.catalogo}
                  ahora={ahora}
                  nombreSector={buscarSector(estado, e.sectorId)?.nombre}
                  resaltado={foco === e.codigo}
                  accionesMiembro={(m) => <AccionesMiembro miembro={m} sim={sim} />}
                />
              ))}
            </div>
          )}
        </Seccion>

        <Seccion titulo="Salidas recientes">
          {salidas.length === 0 ? (
            <p className="text-tinta-2">Aún no hay salidas registradas.</p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-linea bg-tarjeta">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-linea text-tinta-2">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Voluntario</th>
                    <th className="px-3 py-2 font-semibold">Equipo</th>
                    <th className="px-3 py-2 font-semibold">Salida</th>
                    <th className="px-3 py-2 text-right font-semibold">Tiempo dentro</th>
                    <th className="px-3 py-2 text-right font-semibold">Presión de salida</th>
                    <th className="px-3 py-2 text-right font-semibold">Consumo real</th>
                  </tr>
                </thead>
                <tbody className="cifras">
                  {salidas.map((i) => {
                    const consumo = consumoObservadoLmin(i.cilindro, i.ingreso, i.salida!);
                    return (
                      <tr key={i.id} className="border-b border-linea-suave last:border-0">
                        <td className="px-3 py-2">
                          {nombreVoluntario(estado.catalogo, i.voluntarioId)}
                        </td>
                        <td className="px-3 py-2">{i.equipo}</td>
                        <td className="px-3 py-2">{formatearHora(i.salida!.en)}</td>
                        <td className="px-3 py-2 text-right">
                          {formatearDuracion(minutosEntre(i.ingreso.en, i.salida!.en))}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {Math.round(i.salida!.presionBar)} bar
                        </td>
                        <td className="px-3 py-2 text-right">
                          {consumo ? `${Math.round(consumo)} L/min` : 'Sin datos'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Seccion>
      </div>
      <FormularioIngreso sim={sim} />
    </div>
  );
}
