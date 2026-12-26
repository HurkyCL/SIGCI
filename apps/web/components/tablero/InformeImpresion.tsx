'use client';

import {
  ETIQUETA_CATEGORIA_FACTOR,
  formatearDuracion,
  formatearHora,
  generarBitacora,
  nombreClave,
  nombreVoluntario,
} from '@sigci/core';
import { MAPA_BASE_DEMO } from '@sigci/simulador';
import { MapaTactico } from '@/components/mapa/MapaTactico';
import type { Simulacion } from '@/lib/useSimulacion';
import { ETIQUETA_AUTOR } from './autores';

/** Informe que solo aparece al imprimir (o guardar como PDF) desde la bitácora. */
export function InformeImpresion({ sim }: { sim: Simulacion }) {
  const { estado, resumen, ahora } = sim;
  const inc = estado.incidente;
  if (!inc) return null;
  const bitacora = generarBitacora(estado);
  const cat = estado.catalogo;

  return (
    <section className="hidden text-[10.5pt] leading-snug print:block" aria-hidden>
      <h1 className="rotulo text-[22pt] font-bold">Informe del incidente</h1>
      <p className="mb-4">
        {inc.clave} {nombreClave(inc.clave)}: {inc.nombre}, {inc.direccion}. Alarma a las{' '}
        {formatearHora(inc.inicio)}; informe emitido a las {formatearHora(ahora)} (
        {formatearDuracion(resumen.minutosTranscurridos)} de operación). Fase: {inc.fase}.
      </p>

      <h2 className="rotulo mt-4 text-[14pt] font-semibold">Mando</h2>
      <ul className="mb-3">
        {estado.mandos.map((m) => (
          <li key={m.desde}>
            {formatearHora(m.desde)} a {m.hasta ? formatearHora(m.hasta) : 'la fecha'}:{' '}
            {nombreVoluntario(cat, m.voluntarioId)}
            {m.motivo ? ` (${m.motivo})` : ''}
          </li>
        ))}
      </ul>

      <h2 className="rotulo mt-4 text-[14pt] font-semibold">Periodos operacionales</h2>
      {estado.periodos.map((p) => (
        <div key={p.numero} className="mb-2">
          <p className="font-semibold">
            Periodo {p.numero}, de {formatearHora(p.inicio)} a {formatearHora(p.fin)}
          </p>
          <ul className="list-disc pl-5">
            {p.objetivos.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </div>
      ))}

      <h2 className="rotulo mt-4 text-[14pt] font-semibold">Recursos</h2>
      <p className="mb-3">
        {estado.unidades.length} unidades y {estado.personal.length} voluntarios participaron. Se
        registraron {estado.ingresosERA.length} ingresos con ERA y {resumen.cilindrosConsumidos}{' '}
        cilindros consumidos.
      </p>

      <h2 className="rotulo mt-4 text-[14pt] font-semibold">Croquis de la escena</h2>
      <p className="mb-2">
        Sectores, carros, grifos y puntos marcados a las {formatearHora(ahora)}.
      </p>
      <MapaTactico
        estado={estado}
        base={MAPA_BASE_DEMO}
        estatico
        tamanoFijo={{ w: 1000, h: 620 }}
        className="aspect-[1000/620] w-full break-inside-avoid"
      />

      <h2 className="rotulo mt-4 text-[14pt] font-semibold">Factores</h2>
      <ul className="mb-3">
        {estado.factores.map((f) => (
          <li key={f.id}>
            {formatearHora(f.registrado)} {ETIQUETA_CATEGORIA_FACTOR[f.categoria]}: {f.descripcion}
            {f.resuelto
              ? `. Resuelto a las ${formatearHora(f.resuelto.en)}${f.resuelto.nota ? `: ${f.resuelto.nota}` : ''}`
              : '. Sigue activo'}
          </li>
        ))}
      </ul>

      <h2 className="rotulo mt-4 text-[14pt] font-semibold">Bitácora completa</h2>
      <table className="w-full">
        <tbody>
          {bitacora.map((e) => (
            <tr key={e.id} className="align-top">
              <td className="cifras w-14 pr-2">{formatearHora(e.en)}</td>
              <td className="cifras w-16 pr-2">{e.clave?.codigo ?? ''}</td>
              <td>
                {e.titulo}
                {e.detalle ? `. ${e.detalle}` : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {estado.avisos.length > 0 ? (
        <>
          <h2 className="rotulo mt-4 text-[14pt] font-semibold">Registros por revisar</h2>
          <p className="mb-2">
            No calzan con los demás o llegaron con datos dañados: no se aplicaron, o solo en parte.
          </p>
          <ul>
            {estado.avisos.map((a, i) => (
              <li key={`${a.eventoId}-${i}`}>
                {formatearHora(a.en)} {a.registro} ({ETIQUETA_AUTOR[a.autor]}): {a.motivo}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="mt-4 text-[9pt]">Generado por SIGCI con datos ficticios de demostración.</p>
    </section>
  );
}
