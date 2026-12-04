'use client';

import {
  ETIQUETA_CATEGORIA_FACTOR,
  buscarSector,
  crearId,
  formatearDuracion,
  formatearHora,
  minutosEntre,
  type CategoriaFactor,
  type Factor,
  type OrigenFactor,
  type Severidad,
} from '@sigci/core';
import { useState } from 'react';
import type { Simulacion } from '@/lib/useSimulacion';
import { Boton, Campo, Entrada, Segmentado, Seccion, Selector } from '@/components/ui/controles';
import { Insignia, SEVERIDAD, cx } from '@/components/ui/estado';

function FormularioFactor({ sim }: { sim: Simulacion }) {
  const [categoria, setCategoria] = useState<CategoriaFactor>('clima');
  const [origen, setOrigen] = useState<OrigenFactor>('externo');
  const [severidad, setSeveridad] = useState<Severidad>('atencion');
  const [sectorId, setSectorId] = useState('');
  const [descripcion, setDescripcion] = useState('');

  return (
    <form
      className="flex flex-col gap-3 rounded-md border border-linea bg-tarjeta p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!descripcion.trim()) return;
        sim.registrar('FACTOR_REGISTRADO', 'comandante', {
          factor: {
            id: crearId('f'),
            categoria,
            origen,
            severidad,
            descripcion: descripcion.trim(),
            ...(sectorId ? { sectorId } : {}),
          },
        });
        setDescripcion('');
      }}
    >
      <h3 className="rotulo text-[1.25rem] font-semibold">Registrar factor</h3>
      <Campo etiqueta="Categoría">
        <Selector
          value={categoria}
          onChange={(e) => setCategoria(e.target.value as CategoriaFactor)}
        >
          {(Object.keys(ETIQUETA_CATEGORIA_FACTOR) as CategoriaFactor[]).map((c) => (
            <option key={c} value={c}>
              {ETIQUETA_CATEGORIA_FACTOR[c]}
            </option>
          ))}
        </Selector>
      </Campo>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-tinta-2">Origen</span>
        <Segmentado<OrigenFactor>
          nombre="Origen del factor"
          valor={origen}
          alCambiar={setOrigen}
          opciones={[
            { valor: 'externo', etiqueta: 'Externo' },
            { valor: 'interno', etiqueta: 'Interno' },
          ]}
        />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-semibold text-tinta-2">Severidad</span>
        <Segmentado<Severidad>
          nombre="Severidad del factor"
          valor={severidad}
          alCambiar={setSeveridad}
          opciones={[
            { valor: 'info', etiqueta: 'Información' },
            { valor: 'atencion', etiqueta: 'Atención' },
            { valor: 'critica', etiqueta: 'Crítica' },
          ]}
        />
      </div>
      <Campo etiqueta="Sector (opcional)">
        <Selector value={sectorId} onChange={(e) => setSectorId(e.target.value)}>
          <option value="">Toda la escena</option>
          {sim.estado.sectores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre}
            </option>
          ))}
        </Selector>
      </Campo>
      <Campo etiqueta="Qué está pasando">
        <Entrada
          value={descripcion}
          placeholder="Por ejemplo, humo negro denso en el sector oriente"
          onChange={(e) => setDescripcion(e.target.value)}
        />
      </Campo>
      <Boton type="submit" variante="primario" disabled={!descripcion.trim()}>
        Registrar factor
      </Boton>
    </form>
  );
}

function TarjetaFactor({ factor, sim }: { factor: Factor; sim: Simulacion }) {
  const [resolviendo, setResolviendo] = useState(false);
  const [nota, setNota] = useState('');
  const sev = SEVERIDAD[factor.severidad];
  const sector = buscarSector(sim.estado, factor.sectorId)?.nombre;
  const resuelto = factor.resuelto;

  return (
    <li
      className={cx(
        'flex flex-col gap-2 rounded-md border border-linea bg-tarjeta p-3',
        resuelto && 'bg-transparent',
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        {resuelto ? (
          <Insignia tono="neutro">Resuelto</Insignia>
        ) : (
          <Insignia tono={sev.tono} Icono={sev.Icono}>
            {sev.etiqueta}
          </Insignia>
        )}
        <span className="text-sm text-tinta-2">
          {ETIQUETA_CATEGORIA_FACTOR[factor.categoria]}, {factor.origen}
          {sector ? `, ${sector}` : ''}
        </span>
      </div>
      <p className={cx('font-semibold', resuelto && 'text-tinta-2')}>{factor.descripcion}</p>
      <p className="cifras text-[0.8125rem] text-tinta-2">
        {resuelto
          ? `Registrado a las ${formatearHora(factor.registrado)}, resuelto a las ${formatearHora(resuelto.en)} (${formatearDuracion(
              minutosEntre(factor.registrado, resuelto.en),
            )})${resuelto.nota ? `: ${resuelto.nota}` : ''}`
          : `Registrado a las ${formatearHora(factor.registrado)}, activo hace ${formatearDuracion(
              minutosEntre(factor.registrado, sim.ahora),
            )}`}
      </p>
      {!resuelto ? (
        resolviendo ? (
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              sim.registrar('FACTOR_RESUELTO', 'comandante', {
                factorId: factor.id,
                ...(nota.trim() ? { nota: nota.trim() } : {}),
              });
            }}
          >
            <Entrada
              autoFocus
              value={nota}
              aria-label="Cómo se resolvió"
              placeholder="Cómo se resolvió (opcional)"
              onChange={(e) => setNota(e.target.value)}
              className="min-h-9 flex-1"
            />
            <Boton type="submit" variante="primario" className="min-h-9">
              Marcar resuelto
            </Boton>
            <Boton variante="fantasma" className="min-h-9" onClick={() => setResolviendo(false)}>
              Cancelar
            </Boton>
          </form>
        ) : (
          <div>
            <Boton variante="secundario" className="min-h-9" onClick={() => setResolviendo(true)}>
              Marcar resuelto
            </Boton>
          </div>
        )
      ) : null}
    </li>
  );
}

const PESO: Record<Severidad, number> = { critica: 0, atencion: 1, info: 2 };

export function VistaFactores({ sim }: { sim: Simulacion }) {
  const activos = sim.estado.factores
    .filter((f) => !f.resuelto)
    .sort((a, b) => PESO[a.severidad] - PESO[b.severidad] || b.registrado - a.registrado);
  const resueltos = sim.estado.factores
    .filter((f) => f.resuelto)
    .sort((a, b) => b.resuelto!.en - a.resuelto!.en);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-8">
        <Seccion
          titulo={`Factores activos (${activos.length})`}
          descripcion="Lo que afecta la emergencia desde fuera (clima, agua, estructura, tránsito) o desde dentro (dotación, material, lesionados). Los activos aparecen en el panel de alertas."
        >
          {activos.length === 0 ? (
            <p className="rounded-md border border-dashed border-linea px-4 py-6 text-tinta-2">
              No hay factores activos. Registra cualquier cambio que el CI deba tener presente.
            </p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {activos.map((f) => (
                <TarjetaFactor key={f.id} factor={f} sim={sim} />
              ))}
            </ul>
          )}
        </Seccion>
        {resueltos.length > 0 ? (
          <Seccion titulo={`Resueltos (${resueltos.length})`}>
            <ul className="grid gap-3 md:grid-cols-2">
              {resueltos.map((f) => (
                <TarjetaFactor key={f.id} factor={f} sim={sim} />
              ))}
            </ul>
          </Seccion>
        ) : null}
      </div>
      <FormularioFactor sim={sim} />
    </div>
  );
}
