'use client';

import {
  codigoUnidad,
  crearId,
  distanciaM,
  ESTADOS_GRIFO,
  ETIQUETA_ESTADO_GRIFO,
  ETIQUETA_ESTADO_RECURSO,
  ETIQUETA_TIPO_PUNTO,
  estadoDeGrifo,
  etiquetaConSigla,
  formatearHora,
  grifosCercanos,
  ingresosAbiertos,
  nombrePunto,
  poligono,
  PUNTOS_UNICOS,
  unidadesEnEscena,
  buscarUnidad,
  type Coordenadas,
  type EstadoGrifo,
  type TipoPunto,
} from '@sigci/core';
import { MAPA_BASE_DEMO } from '@sigci/simulador';
import { Ban, CircleCheck, CircleHelp, Droplets, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  MapaTactico,
  MarcaPunto,
  ZONA_MAPA,
  COLOR_AGUA,
  type ModoMapa,
  type Seleccion,
} from '@/components/mapa/MapaTactico';
import { Boton, Campo, Entrada, Seccion, Selector } from '@/components/ui/controles';
import { Insignia, type Tono } from '@/components/ui/estado';
import type { Simulacion } from '@/lib/useSimulacion';

export const TONO_GRIFO: Record<EstadoGrifo, { tono: Tono; Icono: typeof Droplets }> = {
  operativo: { tono: 'bien', Icono: CircleCheck },
  baja_presion: { tono: 'aviso', Icono: TriangleAlert },
  sin_agua: { tono: 'critico', Icono: Ban },
  danado: { tono: 'serio', Icono: Ban },
  desconocido: { tono: 'neutro', Icono: CircleHelp },
};

function InsigniaGrifo({ estado }: { estado: EstadoGrifo }) {
  const { tono, Icono } = TONO_GRIFO[estado];
  return (
    <Insignia tono={tono} Icono={Icono}>
      {ETIQUETA_ESTADO_GRIFO[estado]}
    </Insignia>
  );
}

const metros = (m: number) => `${Math.round(m / 5) * 5} m`;

/** Lo que se está haciendo en el mapa además de mirar. */
type Accion =
  | { tipo: 'mover_unidad'; unidadId: string }
  | { tipo: 'mover_punto'; puntoId: string }
  | { tipo: 'marcar_punto'; punto: TipoPunto; nota: string }
  | { tipo: 'dibujar_sector'; sectorId: string; vertices: Coordenadas[] };

export function VistaMapa({
  sim,
  foco,
}: {
  sim: Simulacion;
  /** Elemento que se pide mostrar al llegar, por ejemplo desde una alerta. */
  foco?: Seleccion;
}) {
  const { estado } = sim;
  const [seleccion, setSeleccion] = useState<Seleccion | undefined>(foco);
  const [accion, setAccion] = useState<Accion | undefined>();

  useEffect(() => {
    if (foco) setSeleccion(foco);
  }, [foco]);

  const terminar = () => setAccion(undefined);

  const alTocarMapa = (c: Coordenadas) => {
    if (!accion) return;
    if (accion.tipo === 'mover_unidad') {
      const u = estado.unidades.find(
        (x) => x.unidadId === accion.unidadId && x.estado !== 'retirado',
      );
      sim.registrar('UNIDAD_UBICADA', 'recursos', {
        unidadId: accion.unidadId,
        ubicacion: c,
        ...(u?.grifoId ? { grifoId: u.grifoId } : {}),
      });
      setSeleccion({ tipo: 'unidad', id: accion.unidadId });
      terminar();
    } else if (accion.tipo === 'mover_punto') {
      const p = estado.puntos.find((x) => x.id === accion.puntoId);
      if (p) sim.registrar('PUNTO_MARCADO', 'comandante', { punto: { ...p, ubicacion: c } });
      terminar();
    } else if (accion.tipo === 'marcar_punto') {
      // El PC, el Área de Espera, la ACV y la Base son únicos: marcarlos de nuevo los mueve.
      const existente = PUNTOS_UNICOS.includes(accion.punto)
        ? estado.puntos.find((x) => x.tipo === accion.punto)
        : undefined;
      const id = existente?.id ?? crearId('p');
      sim.registrar('PUNTO_MARCADO', 'comandante', {
        punto: {
          id,
          tipo: accion.punto,
          ubicacion: c,
          ...(accion.nota.trim() ? { nota: accion.nota.trim() } : {}),
        },
      });
      setSeleccion({ tipo: 'punto', id });
      terminar();
    } else {
      setAccion({ ...accion, vertices: [...accion.vertices, c] });
    }
  };

  const modo: ModoMapa = !accion ? 'ver' : accion.tipo === 'dibujar_sector' ? 'dibujar' : 'colocar';
  const indicacion = !accion
    ? undefined
    : accion.tipo === 'mover_unidad'
      ? `Toca el mapa donde queda el ${codigoUnidad(estado.catalogo, accion.unidadId)}`
      : accion.tipo === 'mover_punto'
        ? 'Toca el mapa donde queda el punto'
        : accion.tipo === 'marcar_punto'
          ? `Toca el mapa donde va: ${etiquetaConSigla(accion.punto)}`
          : `Toca el mapa para marcar cada esquina del área (${accion.vertices.length} ${
              accion.vertices.length === 1 ? 'punto' : 'puntos'
            })`;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-3">
        <MapaTactico
          estado={estado}
          base={MAPA_BASE_DEMO}
          seleccion={seleccion}
          alSeleccionar={setSeleccion}
          modo={modo}
          alTocarMapa={alTocarMapa}
          trazo={accion?.tipo === 'dibujar_sector' ? accion.vertices : undefined}
          indicacion={indicacion}
          className="h-[62vh] min-h-[22rem] lg:h-[38rem]"
        />
        {accion ? (
          <div className="flex flex-wrap items-center gap-2">
            {accion.tipo === 'dibujar_sector' ? (
              <>
                <Boton
                  variante="primario"
                  disabled={accion.vertices.length < 3}
                  onClick={() => {
                    const sector = estado.sectores.find((s) => s.id === accion.sectorId);
                    if (!sector) return terminar();
                    sim.registrar('SECTOR_DEFINIDO', 'comandante', {
                      sector: { ...sector, geometria: poligono(accion.vertices) },
                    });
                    terminar();
                  }}
                >
                  Terminar el área
                </Boton>
                <Boton
                  disabled={accion.vertices.length === 0}
                  onClick={() => setAccion({ ...accion, vertices: accion.vertices.slice(0, -1) })}
                >
                  Quitar el último punto
                </Boton>
              </>
            ) : null}
            <Boton variante="fantasma" onClick={terminar}>
              Cancelar
            </Boton>
          </div>
        ) : (
          <Leyenda />
        )}
      </div>

      <aside className="flex flex-col gap-6" aria-label="Detalle del mapa">
        {seleccion?.tipo === 'unidad' ? (
          <DetalleUnidad
            sim={sim}
            unidadId={seleccion.id}
            alMover={() => setAccion({ tipo: 'mover_unidad', unidadId: seleccion.id })}
            alCerrar={() => setSeleccion(undefined)}
          />
        ) : seleccion?.tipo === 'grifo' ? (
          <DetalleGrifo sim={sim} grifoId={seleccion.id} alCerrar={() => setSeleccion(undefined)} />
        ) : seleccion?.tipo === 'sector' ? (
          <DetalleSector
            sim={sim}
            sectorId={seleccion.id}
            dibujando={accion?.tipo === 'dibujar_sector'}
            alDibujar={() =>
              setAccion({ tipo: 'dibujar_sector', sectorId: seleccion.id, vertices: [] })
            }
            alCerrar={() => setSeleccion(undefined)}
          />
        ) : seleccion?.tipo === 'punto' ? (
          <DetallePunto
            sim={sim}
            puntoId={seleccion.id}
            alMover={() => setAccion({ tipo: 'mover_punto', puntoId: seleccion.id })}
            alCerrar={() => setSeleccion(undefined)}
          />
        ) : (
          <Resumen
            sim={sim}
            alUbicar={(unidadId) => {
              setSeleccion({ tipo: 'unidad', id: unidadId });
              setAccion({ tipo: 'mover_unidad', unidadId });
            }}
            alElegirGrifo={(id) => setSeleccion({ tipo: 'grifo', id })}
          />
        )}
        {!seleccion ? (
          <MarcarPunto
            activo={accion?.tipo === 'marcar_punto'}
            marcados={new Set(sim.estado.puntos.map((x) => x.tipo))}
            alMarcar={(punto, nota) => setAccion({ tipo: 'marcar_punto', punto, nota })}
          />
        ) : null}
      </aside>
    </div>
  );
}

function Tarjeta({
  titulo,
  subtitulo,
  alCerrar,
  children,
}: {
  titulo: string;
  subtitulo?: React.ReactNode;
  alCerrar: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-md border border-linea bg-tarjeta p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="rotulo text-[1.625rem] leading-tight font-bold">{titulo}</h2>
          {subtitulo ? <p className="text-[0.9375rem] text-tinta-2">{subtitulo}</p> : null}
        </div>
        <Boton variante="fantasma" className="min-h-9 px-2.5 text-[0.875rem]" onClick={alCerrar}>
          Cerrar
        </Boton>
      </div>
      {children}
    </section>
  );
}

function Dato({ nombre, children }: { nombre: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[0.8125rem] text-tinta-2">{nombre}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

function DetalleUnidad({
  sim,
  unidadId,
  alMover,
  alCerrar,
}: {
  sim: Simulacion;
  unidadId: string;
  alMover: () => void;
  alCerrar: () => void;
}) {
  const { estado } = sim;
  const u = estado.unidades.find((x) => x.unidadId === unidadId && x.estado !== 'retirado');
  const unidad = buscarUnidad(estado.catalogo, unidadId);
  const tipo = estado.catalogo.tiposUnidad.find((t) => t.codigo === unidad?.tipo);
  const [grifoElegido, setGrifoElegido] = useState('');
  if (!u || !unidad) {
    return (
      <Tarjeta titulo={unidad?.codigo ?? 'Carro'} alCerrar={alCerrar}>
        <p className="text-tinta-2">Este carro ya no está en la escena.</p>
      </Tarjeta>
    );
  }
  const grifo = estado.catalogo.grifos.find((g) => g.id === u.grifoId);
  const sector = estado.sectores.find((s) => s.id === u.sectorId);
  const cercanos = u.ubicacion ? grifosCercanos(estado, u.ubicacion, 250) : [];

  return (
    <Tarjeta titulo={unidad.codigo} subtitulo={tipo?.nombre} alCerrar={alCerrar}>
      <dl className="grid grid-cols-2 gap-3">
        <Dato nombre="Estado">{ETIQUETA_ESTADO_RECURSO[u.estado]}</Dato>
        <Dato nombre="Sector">{sector?.nombre ?? 'Sin sector'}</Dato>
        {u.tarea ? (
          <div className="col-span-2">
            <Dato nombre="Tarea">{u.tarea}</Dato>
          </div>
        ) : null}
        <div className="col-span-2">
          <Dato nombre="Agua">
            {grifo ? (
              <span className="flex flex-wrap items-center gap-2">
                Conectado al grifo {grifo.codigo}
                <InsigniaGrifo estado={estadoDeGrifo(estado, grifo.id)} />
              </span>
            ) : (
              'Sin grifo'
            )}
          </Dato>
        </div>
      </dl>

      <Boton variante="primario" onClick={alMover}>
        {u.ubicacion ? 'Mover en el mapa' : 'Ubicar en el mapa'}
      </Boton>

      {u.ubicacion ? (
        <form
          className="flex flex-col gap-2 border-t border-linea-suave pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!grifoElegido) return;
            sim.registrar('UNIDAD_UBICADA', 'recursos', {
              unidadId,
              ubicacion: u.ubicacion!,
              grifoId: grifoElegido,
            });
            setGrifoElegido('');
          }}
        >
          <Campo
            etiqueta="Conectar a un grifo"
            ayuda={cercanos.length ? 'Los más cercanos primero, a menos de 250 m.' : undefined}
          >
            <Selector value={grifoElegido} onChange={(e) => setGrifoElegido(e.target.value)}>
              <option value="">
                {cercanos.length ? 'Elige un grifo' : 'No hay grifos a menos de 250 m'}
              </option>
              {cercanos.map((g) => (
                <option key={g.grifo.id} value={g.grifo.id} disabled={g.grifo.id === u.grifoId}>
                  {g.grifo.codigo}, a {metros(g.distanciaM)}:{' '}
                  {ETIQUETA_ESTADO_GRIFO[g.estado].toLowerCase()}
                </option>
              ))}
            </Selector>
          </Campo>
          <div className="flex flex-wrap gap-2">
            <Boton type="submit" disabled={!grifoElegido}>
              Conectar
            </Boton>
            {grifo ? (
              <Boton
                variante="fantasma"
                onClick={() =>
                  sim.registrar('UNIDAD_UBICADA', 'recursos', {
                    unidadId,
                    ubicacion: u.ubicacion!,
                  })
                }
              >
                Desconectar del {grifo.codigo}
              </Boton>
            ) : null}
          </div>
        </form>
      ) : null}
    </Tarjeta>
  );
}

function DetalleGrifo({
  sim,
  grifoId,
  alCerrar,
}: {
  sim: Simulacion;
  grifoId: string;
  alCerrar: () => void;
}) {
  const { estado } = sim;
  const grifo = estado.catalogo.grifos.find((g) => g.id === grifoId);
  const actual = estadoDeGrifo(estado, grifoId);
  const [nuevo, setNuevo] = useState<EstadoGrifo>(actual);
  const [nota, setNota] = useState('');
  useEffect(() => setNuevo(actual), [actual, grifoId]);
  if (!grifo) return null;
  const reporte = estado.grifos.find((g) => g.grifoId === grifoId);
  const usadoPor = unidadesEnEscena(estado)
    .filter((u) => u.grifoId === grifoId)
    .map((u) => codigoUnidad(estado.catalogo, u.unidadId));
  const distancia = estado.incidente?.ubicacion
    ? distanciaM(estado.incidente.ubicacion, grifo.ubicacion)
    : undefined;

  return (
    <Tarjeta titulo={`Grifo ${grifo.codigo}`} subtitulo={grifo.direccion} alCerrar={alCerrar}>
      <dl className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Dato nombre="Estado">
            <InsigniaGrifo estado={actual} />
          </Dato>
          <p className="mt-1 text-[0.875rem] text-tinta-2">
            {reporte
              ? `Informado a las ${formatearHora(reporte.en)}${reporte.nota ? `: ${reporte.nota}` : ''}.`
              : 'Último estado conocido antes del incidente.'}
          </p>
        </div>
        {distancia !== undefined ? (
          <Dato nombre="Distancia al incidente">{metros(distancia)}</Dato>
        ) : null}
        <Dato nombre="Lo usan">{usadoPor.length ? usadoPor.join(', ') : 'Ningún carro'}</Dato>
      </dl>

      <form
        className="flex flex-col gap-3 border-t border-linea-suave pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          sim.registrar('GRIFO_ESTADO', 'recursos', {
            grifoId,
            estado: nuevo,
            ...(nota.trim() ? { nota: nota.trim() } : {}),
          });
          setNota('');
        }}
      >
        <Campo etiqueta="Informar estado">
          <Selector value={nuevo} onChange={(e) => setNuevo(e.target.value as EstadoGrifo)}>
            {ESTADOS_GRIFO.map((e) => (
              <option key={e} value={e}>
                {ETIQUETA_ESTADO_GRIFO[e]}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta="Nota (opcional)">
          <Entrada
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            placeholder="Por ejemplo: menos de 2 bar"
          />
        </Campo>
        <Boton type="submit" variante="primario">
          Registrar estado
        </Boton>
      </form>
    </Tarjeta>
  );
}

function DetalleSector({
  sim,
  sectorId,
  dibujando,
  alDibujar,
  alCerrar,
}: {
  sim: Simulacion;
  sectorId: string;
  dibujando: boolean;
  alDibujar: () => void;
  alCerrar: () => void;
}) {
  const { estado } = sim;
  const s = estado.sectores.find((x) => x.id === sectorId);
  if (!s) return null;
  const carros = unidadesEnEscena(estado)
    .filter((u) => u.sectorId === sectorId && u.estado === 'asignado')
    .map((u) => codigoUnidad(estado.catalogo, u.unidadId));
  const equipos = new Set(
    ingresosAbiertos(estado)
      .filter((i) => i.sectorId === sectorId)
      .map((i) => i.equipo),
  );
  return (
    <Tarjeta titulo={s.nombre} subtitulo={ZONA_MAPA[s.zona].etiqueta} alCerrar={alCerrar}>
      {s.descripcion ? <p className="text-tinta-2">{s.descripcion}</p> : null}
      <dl className="grid grid-cols-2 gap-3">
        <Dato nombre="Carros asignados">{carros.length ? carros.join(', ') : 'Ninguno'}</Dato>
        <Dato nombre="Equipos bajo ERA">{equipos.size ? [...equipos].join(', ') : 'Ninguno'}</Dato>
      </dl>
      <Boton variante="primario" disabled={dibujando} onClick={alDibujar}>
        {s.geometria ? 'Dibujar el área de nuevo' : 'Dibujar el área'}
      </Boton>
      {dibujando ? (
        <p className="text-[0.875rem] text-tinta-2">
          Toca el mapa en cada esquina del área y luego <strong>Terminar el área</strong>, bajo el
          mapa.
        </p>
      ) : null}
    </Tarjeta>
  );
}

function DetallePunto({
  sim,
  puntoId,
  alMover,
  alCerrar,
}: {
  sim: Simulacion;
  puntoId: string;
  alMover: () => void;
  alCerrar: () => void;
}) {
  const p = sim.estado.puntos.find((x) => x.id === puntoId);
  if (!p) return null;
  return (
    <Tarjeta titulo={nombrePunto(sim.estado.puntos, p)} subtitulo={p.nota} alCerrar={alCerrar}>
      <Boton variante="primario" onClick={alMover}>
        Mover en el mapa
      </Boton>
    </Tarjeta>
  );
}

function Resumen({
  sim,
  alUbicar,
  alElegirGrifo,
}: {
  sim: Simulacion;
  alUbicar: (unidadId: string) => void;
  alElegirGrifo: (grifoId: string) => void;
}) {
  const { estado } = sim;
  const sinUbicar = unidadesEnEscena(estado).filter((u) => !u.ubicacion);
  const cercanos = estado.incidente?.ubicacion
    ? grifosCercanos(estado, estado.incidente.ubicacion, 300)
    : [];
  return (
    <>
      <p className="text-[0.9375rem] text-tinta-2">
        Toca un carro, un grifo, un sector o un punto para ver sus datos y lo que puedes hacer.
        Arrastra para mover el mapa.
      </p>

      {sinUbicar.length ? (
        <Seccion titulo={`Carros sin ubicar (${sinUbicar.length})`}>
          <ul className="flex flex-col divide-y divide-linea-suave rounded-md border border-linea bg-tarjeta">
            {sinUbicar.map((u) => (
              <li key={u.unidadId} className="flex items-center justify-between gap-3 px-3 py-2">
                <span>
                  <span className="rotulo text-[1.125rem] font-bold">
                    {codigoUnidad(estado.catalogo, u.unidadId)}
                  </span>{' '}
                  <span className="text-[0.875rem] text-tinta-2">
                    {ETIQUETA_ESTADO_RECURSO[u.estado].toLowerCase()}
                  </span>
                </span>
                <Boton className="min-h-9" onClick={() => alUbicar(u.unidadId)}>
                  Ubicar
                </Boton>
              </li>
            ))}
          </ul>
        </Seccion>
      ) : null}

      <Seccion
        titulo="Grifos cercanos"
        descripcion="A menos de 300 m del incidente, del más cercano al más lejano."
      >
        <ul className="flex flex-col divide-y divide-linea-suave rounded-md border border-linea bg-tarjeta">
          {cercanos.map((g) => (
            <li key={g.grifo.id}>
              <button
                type="button"
                onClick={() => alElegirGrifo(g.grifo.id)}
                className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 text-left hover:bg-pizarra"
              >
                <span className="flex flex-col">
                  <span className="rotulo text-[1.125rem] font-bold" style={{ color: COLOR_AGUA }}>
                    {g.grifo.codigo}{' '}
                    <span className="cifras font-sans text-[0.875rem] font-normal text-tinta-2">
                      a {metros(g.distanciaM)}
                    </span>
                  </span>
                  {g.unidades.length ? (
                    <span className="text-[0.8125rem] text-tinta-2">
                      Lo usa {g.unidades.map((id) => codigoUnidad(estado.catalogo, id)).join(', ')}
                    </span>
                  ) : null}
                </span>
                <InsigniaGrifo estado={g.estado} />
              </button>
            </li>
          ))}
        </ul>
      </Seccion>
    </>
  );
}

function MarcarPunto({
  activo,
  marcados,
  alMarcar,
}: {
  activo: boolean;
  /** Tipos que ya están en el mapa, para avisar que una instalación única se moverá. */
  marcados: ReadonlySet<TipoPunto>;
  alMarcar: (tipo: TipoPunto, nota: string) => void;
}) {
  const [tipo, setTipo] = useState<TipoPunto>('peligro');
  const [nota, setNota] = useState('');
  const seMueve = PUNTOS_UNICOS.includes(tipo) && marcados.has(tipo);
  return (
    <form
      className="flex flex-col gap-3 rounded-md border border-linea bg-tarjeta p-4"
      onSubmit={(e) => {
        e.preventDefault();
        alMarcar(tipo, nota);
        setNota('');
      }}
    >
      <h2 className="rotulo text-[1.25rem] font-semibold">Marcar un punto</h2>
      <Campo etiqueta="Qué marcar">
        <Selector value={tipo} onChange={(e) => setTipo(e.target.value as TipoPunto)}>
          {(Object.keys(ETIQUETA_TIPO_PUNTO) as TipoPunto[]).map((t) => (
            <option key={t} value={t}>
              {etiquetaConSigla(t)}
            </option>
          ))}
        </Selector>
      </Campo>
      {seMueve ? (
        <p className="text-[0.875rem] text-tinta-2">
          Ya está en el mapa: hay una sola por incidente, así que se moverá al nuevo lugar.
        </p>
      ) : null}
      <Campo etiqueta="Nota (opcional)">
        <Entrada
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          placeholder="Por ejemplo: cables cortados"
        />
      </Campo>
      <Boton type="submit" disabled={activo}>
        {activo ? 'Toca el mapa' : seMueve ? 'Mover en el mapa' : 'Marcar en el mapa'}
      </Boton>
    </form>
  );
}

/** Símbolos de puntos en la leyenda: tipo, sigla dibujada y texto. */
const PUNTOS_LEYENDA: [TipoPunto, string | undefined, string][] = [
  ['puesto_comando', 'PC', etiquetaConSigla('puesto_comando')],
  ['area_espera', 'E', etiquetaConSigla('area_espera')],
  ['base', 'B', etiquetaConSigla('base')],
  ['helipunto', 'H1', 'Helipunto (H1, H2…)'],
  ['acv', 'ACV', etiquetaConSigla('acv')],
  ['acceso', undefined, 'Acceso'],
  ['peligro', undefined, 'Peligro'],
];

/** Qué significa cada símbolo del mapa. */
function Leyenda() {
  const item = (simbolo: React.ReactNode, texto: string, viewBox = '-12 -12 24 24') => (
    <li key={texto} className="flex items-center gap-2">
      <span className="flex w-9 shrink-0 justify-center">
        <svg
          aria-hidden
          viewBox={viewBox}
          className={viewBox === '-12 -12 24 24' ? 'size-5' : 'h-6 w-9'}
        >
          {simbolo}
        </svg>
      </span>
      {texto}
    </li>
  );
  return (
    <details className="rounded-md border border-linea bg-tarjeta px-4 py-3 text-[0.875rem] text-tinta-2">
      <summary className="cursor-pointer font-semibold text-tinta">
        Qué significa cada símbolo
      </summary>
      <ul className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-3">
        {item(
          <rect x={-11} y={-6} width={22} height={12} rx={2} fill="#1b2836" />,
          'Carro asignado a un sector',
        )}
        {item(
          <rect
            x={-11}
            y={-6}
            width={22}
            height={12}
            rx={2}
            fill="white"
            stroke="#1b2836"
            strokeWidth={1.5}
          />,
          'Carro en espera',
        )}
        {item(
          <line
            x1={-10}
            y1={0}
            x2={10}
            y2={0}
            stroke={COLOR_AGUA}
            strokeWidth={2.5}
            strokeDasharray="5 3"
          />,
          'Manguera de un carro a su grifo',
        )}
        {item(
          <circle r={6.5} fill={COLOR_AGUA} stroke="white" strokeWidth={2} />,
          'Grifo operativo',
        )}
        {item(
          <>
            <circle r={6.5} fill="#fbb315" stroke="#8f6200" strokeWidth={1.5} />
            <text textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={800}>
              !
            </text>
          </>,
          'Grifo con baja presión',
        )}
        {item(
          <>
            <circle r={6.5} fill="white" stroke="#556270" strokeWidth={1.8} />
            <line x1={-4} y1={4} x2={4} y2={-4} stroke="#556270" strokeWidth={1.8} />
            <line x1={-4} y1={-4} x2={4} y2={4} stroke="#556270" strokeWidth={1.8} />
          </>,
          'Grifo sin agua (una raya: dañado)',
        )}
        {item(
          <circle
            r={6.5}
            fill="white"
            stroke="#556270"
            strokeWidth={1.5}
            strokeDasharray="2.5 2"
          />,
          'Grifo sin verificar',
        )}
        {(['caliente', 'tibia', 'fria'] as const).map((z) =>
          item(
            <rect
              key={z}
              x={-10}
              y={-7}
              width={20}
              height={14}
              fill={ZONA_MAPA[z].relleno}
              fillOpacity={0.18}
              stroke={ZONA_MAPA[z].borde}
              strokeWidth={2}
              strokeDasharray={ZONA_MAPA[z].trazo}
            />,
            ZONA_MAPA[z].etiqueta,
          ),
        )}
        {PUNTOS_LEYENDA.map(([tipo, sigla, texto]) =>
          item(
            <MarcaPunto x={0} y={0} tipo={tipo} sigla={sigla} px={(n) => n} seleccionado={false} />,
            texto,
            '-19 -13 38 26',
          ),
        )}
      </ul>
    </details>
  );
}
