'use client';

import {
  ETIQUETA_ZONA,
  buscarCompania,
  buscarVoluntario,
  crearId,
  etiquetaCompania,
  formatearDuracion,
  formatearHora,
  mandoVigente,
  minutosEntre,
  periodoVigente,
  personalEnEscena,
  sumarMinutos,
  type FaseIncidente,
  type ZonaSector,
} from '@sigci/core';
import { useState } from 'react';
import type { Simulacion } from '@/lib/useSimulacion';
import {
  AreaTexto,
  Boton,
  Campo,
  Entrada,
  Segmentado,
  Seccion,
  Selector,
} from '@/components/ui/controles';

const PESO_CARGO = (cargo = ''): number => {
  if (/Comandant/.test(cargo)) return 0;
  if (/Capit/.test(cargo)) return 1;
  if (/Teniente/.test(cargo)) return 2;
  return 3;
};

const DURACIONES = [
  { valor: '60', etiqueta: '1 h' },
  { valor: '120', etiqueta: '2 h' },
  { valor: '240', etiqueta: '4 h' },
  { valor: '720', etiqueta: '12 h' },
];

const FASES: { valor: FaseIncidente; etiqueta: string }[] = [
  { valor: 'activo', etiqueta: 'Activo' },
  { valor: 'controlado', etiqueta: 'Controlado' },
  { valor: 'extinguido', etiqueta: 'Extinguido' },
  { valor: 'cerrado', etiqueta: 'Cerrado' },
];

function Bloque({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 rounded-md border border-linea bg-tarjeta p-4">
      {children}
    </div>
  );
}

function Mando({ sim }: { sim: Simulacion }) {
  const { estado, ahora } = sim;
  const cat = estado.catalogo;
  const vigente = mandoVigente(estado);
  const [voluntarioId, setVoluntarioId] = useState('');
  const [motivo, setMotivo] = useState('');

  const candidatos = personalEnEscena(estado)
    .map((p) => buscarVoluntario(cat, p.voluntarioId))
    .filter((v): v is NonNullable<typeof v> => v !== undefined && v.id !== vigente?.voluntarioId)
    .sort((a, b) => PESO_CARGO(a.cargo) - PESO_CARGO(b.cargo) || a.nombre.localeCompare(b.nombre));

  const etiqueta = (id: string) => {
    const v = buscarVoluntario(cat, id);
    const c = v ? buscarCompania(cat, v.companiaId) : undefined;
    return v ? `${v.nombre}, ${v.cargo ?? 'voluntario'} (${c ? etiquetaCompania(c) : ''})` : id;
  };

  return (
    <Bloque>
      <Seccion
        titulo="Mando"
        descripcion={
          vigente ? (
            <>
              <strong className="text-tinta">{etiqueta(vigente.voluntarioId)}</strong> está a cargo
              desde las {formatearHora(vigente.desde)} (
              {formatearDuracion(minutosEntre(vigente.desde, ahora))}).
            </>
          ) : (
            'Nadie ha asumido el mando del incidente.'
          )
        }
      >
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!voluntarioId) return;
            sim.registrar('MANDO_ASUMIDO', 'comandante', {
              voluntarioId,
              ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
            });
            setVoluntarioId('');
            setMotivo('');
          }}
        >
          <Campo etiqueta={vigente ? 'Traspasar el mando a' : 'Asume el mando'}>
            <Selector value={voluntarioId} onChange={(e) => setVoluntarioId(e.target.value)}>
              <option value="">Elige a quien queda a cargo</option>
              {candidatos.map((v) => (
                <option key={v.id} value={v.id}>
                  {etiqueta(v.id)}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta="Motivo (opcional)">
            <Entrada
              value={motivo}
              placeholder="Por ejemplo, llega un oficial de mayor rango"
              onChange={(e) => setMotivo(e.target.value)}
            />
          </Campo>
          <Boton type="submit" variante="primario" disabled={!voluntarioId}>
            {vigente ? 'Registrar traspaso' : 'Registrar mando'}
          </Boton>
        </form>

        {estado.mandos.length > 0 ? (
          <ol className="flex flex-col gap-1.5 border-t border-linea-suave pt-3 text-sm">
            {[...estado.mandos].reverse().map((m) => (
              <li
                key={`${m.voluntarioId}-${m.desde}`}
                className="grid grid-cols-[6.5rem_1fr] gap-2"
              >
                <span className="cifras text-tinta-2">
                  {formatearHora(m.desde)} a {m.hasta ? formatearHora(m.hasta) : 'ahora'}
                </span>
                <span>
                  <span className="font-semibold">
                    {buscarVoluntario(cat, m.voluntarioId)?.nombre}
                  </span>
                  {m.motivo ? <span className="text-tinta-2">. {m.motivo}</span> : null}
                </span>
              </li>
            ))}
          </ol>
        ) : null}
      </Seccion>
    </Bloque>
  );
}

function Periodo({ sim }: { sim: Simulacion }) {
  const { estado, ahora } = sim;
  const vigente = periodoVigente(estado, ahora);
  const numero = (estado.periodos.at(-1)?.numero ?? 0) + 1;
  const [duracion, setDuracion] = useState('120');
  const [objetivos, setObjetivos] = useState('');
  const lista = objetivos
    .split('\n')
    .map((o) => o.trim())
    .filter(Boolean);
  const restante = vigente ? minutosEntre(ahora, vigente.fin) : 0;

  return (
    <Bloque>
      <Seccion
        titulo="Periodo operacional"
        descripcion={
          vigente
            ? `Periodo ${vigente.numero}, de ${formatearHora(vigente.inicio)} a ${formatearHora(vigente.fin)}. ${
                restante >= 0
                  ? `Quedan ${formatearDuracion(restante)}.`
                  : `Venció hace ${formatearDuracion(-restante)}.`
              }`
            : 'Todavía no se inicia ningún periodo operacional.'
        }
      >
        {vigente && vigente.objetivos.length > 0 ? (
          <ol className="flex list-decimal flex-col gap-1 pl-5">
            {vigente.objetivos.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ol>
        ) : null}
        <form
          className="flex flex-col gap-3 border-t border-linea-suave pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (lista.length === 0) return;
            sim.registrar('PERIODO_INICIADO', 'comandante', {
              numero,
              fin: sumarMinutos(ahora, Number(duracion)),
              objetivos: lista,
            });
            setObjetivos('');
          }}
        >
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-tinta-2">
              Duración del periodo {numero}
            </span>
            <Segmentado
              nombre={`Duración del periodo ${numero}`}
              valor={duracion}
              alCambiar={setDuracion}
              opciones={DURACIONES}
            />
          </div>
          <Campo etiqueta="Objetivos" ayuda="Uno por línea, en el orden de prioridad.">
            <AreaTexto
              value={objetivos}
              placeholder={'Proteger la exposición oriente\nMantener el abastecimiento de agua'}
              onChange={(e) => setObjetivos(e.target.value)}
            />
          </Campo>
          <Boton type="submit" variante="primario" disabled={lista.length === 0}>
            Iniciar el periodo {numero}
          </Boton>
        </form>
      </Seccion>
    </Bloque>
  );
}

function Sectores({ sim }: { sim: Simulacion }) {
  const [nombre, setNombre] = useState('');
  const [zona, setZona] = useState<ZonaSector>('caliente');
  const [descripcion, setDescripcion] = useState('');

  return (
    <Bloque>
      <Seccion
        titulo={`Sectores (${sim.estado.sectores.length})`}
        descripcion="Cada sector aparece como una columna del tablero y se puede elegir al registrar ingresos de ERA."
      >
        {sim.estado.sectores.length > 0 ? (
          <ul className="flex flex-col gap-1.5 text-sm">
            {sim.estado.sectores.map((s) => (
              <li key={s.id}>
                <span className="font-semibold">{s.nombre}</span>{' '}
                <span className="text-tinta-2">
                  {ETIQUETA_ZONA[s.zona]}
                  {s.descripcion ? `, ${s.descripcion.toLowerCase()}` : ''}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <form
          className="flex flex-col gap-3 border-t border-linea-suave pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!nombre.trim()) return;
            sim.registrar('SECTOR_DEFINIDO', 'comandante', {
              sector: {
                id: crearId('s'),
                nombre: nombre.trim(),
                zona,
                ...(descripcion.trim() ? { descripcion: descripcion.trim() } : {}),
              },
            });
            setNombre('');
            setDescripcion('');
          }}
        >
          <Campo etiqueta="Nombre del sector">
            <Entrada
              value={nombre}
              placeholder="Por ejemplo, Patio poniente"
              onChange={(e) => setNombre(e.target.value)}
            />
          </Campo>
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-tinta-2">Zona</span>
            <Segmentado<ZonaSector>
              nombre="Zona del sector"
              valor={zona}
              alCambiar={setZona}
              opciones={[
                { valor: 'caliente', etiqueta: 'Caliente' },
                { valor: 'tibia', etiqueta: 'Tibia' },
                { valor: 'fria', etiqueta: 'Fría' },
              ]}
            />
          </div>
          <Campo etiqueta="Descripción (opcional)">
            <Entrada value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
          </Campo>
          <Boton type="submit" variante="primario" disabled={!nombre.trim()}>
            Agregar sector
          </Boton>
        </form>
      </Seccion>
    </Bloque>
  );
}

function Fase({ sim }: { sim: Simulacion }) {
  const actual = sim.estado.incidente?.fase ?? 'activo';
  const [confirmandoCierre, setConfirmandoCierre] = useState(false);

  const cambiar = (fase: FaseIncidente) => {
    if (fase === actual) return;
    if (fase === 'cerrado') return setConfirmandoCierre(true);
    setConfirmandoCierre(false);
    sim.registrar('FASE_CAMBIADA', 'comandante', { fase });
  };

  return (
    <Bloque>
      <Seccion
        titulo="Fase del incidente"
        descripcion="El cambio queda en la bitácora con su hora."
      >
        <Segmentado<FaseIncidente>
          nombre="Fase del incidente"
          valor={actual}
          alCambiar={cambiar}
          opciones={FASES}
        />
        {confirmandoCierre ? (
          <div role="alert" className="flex flex-col gap-3 rounded-md tinte-critico p-3">
            <p className="text-sm">
              Al cerrar el incidente se apagan las alertas y, con la base de datos conectada, nadie
              podrá agregar más registros. Hazlo solo cuando todos hayan salido y se haya entregado
              el lugar.
            </p>
            <div className="flex flex-wrap gap-2">
              <Boton
                variante="peligro"
                onClick={() => {
                  sim.registrar('FASE_CAMBIADA', 'comandante', { fase: 'cerrado' });
                  setConfirmandoCierre(false);
                }}
              >
                Cerrar el incidente
              </Boton>
              <Boton variante="secundario" onClick={() => setConfirmandoCierre(false)}>
                Cancelar
              </Boton>
            </div>
          </div>
        ) : null}
      </Seccion>
    </Bloque>
  );
}

export function VistaMando({ sim }: { sim: Simulacion }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Mando sim={sim} />
      <Periodo sim={sim} />
      <Sectores sim={sim} />
      <Fase sim={sim} />
    </div>
  );
}
