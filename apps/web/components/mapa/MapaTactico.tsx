'use client';

import {
  codigoUnidad,
  describirViento,
  estadoDeGrifo,
  ETIQUETA_ESTADO_GRIFO,
  ETIQUETA_ESTADO_RECURSO,
  ETIQUETA_TIPO_PUNTO,
  ingresosAbiertos,
  nombrePunto,
  siglaPunto,
  unidadesEnEscena,
  vertices,
  vientoActual,
  type Coordenadas,
  type EstadoGrifo,
  type EstadoIncidente,
  type TipoPunto,
  type ZonaSector,
} from '@sigci/core';
import type { MapaBase } from '@sigci/simulador';
import { ArrowUp, Maximize, Minus, Plus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cx } from '@/components/ui/estado';
import { cajaDe, crearProyeccion, largoDeEscala, type Caja } from './proyeccion';

export type TipoSeleccion = 'unidad' | 'grifo' | 'sector' | 'punto';
export interface Seleccion {
  tipo: TipoSeleccion;
  id: string;
}

/** Modos del mapa: mirar y elegir, colocar algo con un toque, o dibujar un área punto a punto. */
export type ModoMapa = 'ver' | 'colocar' | 'dibujar';

/** Colores de zona: el borde además cambia de trazo, para no depender solo del color. */
export const ZONA_MAPA: Record<
  ZonaSector,
  { relleno: string; borde: string; trazo?: string; etiqueta: string }
> = {
  caliente: { relleno: '#e4572e', borde: '#b8442a', etiqueta: 'Zona caliente' },
  tibia: { relleno: '#f0a202', borde: '#8f6200', trazo: '8 5', etiqueta: 'Zona tibia' },
  fria: { relleno: '#3d85b8', borde: '#2c628a', trazo: '2 5', etiqueta: 'Zona fría' },
};

export const COLOR_AGUA = '#2f6b8f';
const COLOR_MARCA = '#7a1fa2';
const TINTA = '#1b2836';
const TINTA_2 = '#556270';
const MARCADOR = '#1f4e8c';
const CRITICO = '#dc3c3d';
/** Colores de las instalaciones según el curso SCI: PC naranja, E/B/H amarillos, letras negras. */
const NARANJA_SCI = '#f28c28';
const AMARILLO_SCI = '#ffd23f';
const NEGRO_SCI = '#1a1a1a';

const BASE_COLORES = {
  fondo: '#e8ecef',
  calle: '#ffffff',
  borde_calle: '#cbd3da',
  construccion: '#d4dbe1',
  borde_construccion: '#bcc6cf',
  patio: '#e3e7ea',
  area_verde: '#d6e5ce',
  borde_area_verde: '#b6cdab',
};

interface Props {
  estado: EstadoIncidente;
  base?: MapaBase;
  seleccion?: Seleccion;
  alSeleccionar?: (s: Seleccion | undefined) => void;
  /** En los modos colocar y dibujar, cada toque en el mapa llega aquí. */
  alTocarMapa?: (c: Coordenadas) => void;
  modo?: ModoMapa;
  /** Vértices del área que se está dibujando. */
  trazo?: Coordenadas[];
  /** Texto que explica qué hacer en los modos colocar y dibujar. */
  indicacion?: string;
  /** Sin controles ni interacción, para el informe impreso. */
  estatico?: boolean;
  /**
   * Tamaño de referencia en píxeles en vez de medir el contenedor: el informe impreso está
   * oculto en pantalla y no se puede medir.
   */
  tamanoFijo?: { w: number; h: number };
  className?: string;
}

interface Vista {
  cx: number;
  cy: number;
  ancho: number;
}

const ANCHO_MIN = 60;
const ANCHO_MAX = 3000;

export function MapaTactico({
  estado,
  base,
  seleccion,
  alSeleccionar,
  alTocarMapa,
  modo = 'ver',
  trazo,
  indicacion,
  estatico = false,
  tamanoFijo,
  className,
}: Props) {
  const origen = base?.encuadre
    ? {
        lat: (base.encuadre[0].lat + base.encuadre[1].lat) / 2,
        lng: (base.encuadre[0].lng + base.encuadre[1].lng) / 2,
      }
    : (estado.incidente?.ubicacion ?? { lat: 0, lng: 0 });
  const proy = useMemo(() => crearProyeccion(origen), [origen.lat, origen.lng]);

  // ---- Lo que hay que dibujar ----
  const unidades = unidadesEnEscena(estado).filter((u) => u.ubicacion);
  const equiposPorSector = useMemo(() => {
    const m = new Map<string, { equipos: Set<string>; emergencia: boolean }>();
    for (const i of ingresosAbiertos(estado)) {
      const s = m.get(i.sectorId) ?? { equipos: new Set<string>(), emergencia: false };
      s.equipos.add(i.equipo);
      if (i.emergencia && !i.emergencia.resueltaEn) s.emergencia = true;
      m.set(i.sectorId, s);
    }
    return m;
  }, [estado]);

  // ---- Encuadre inicial: el del mapa base o el que contiene todo lo dibujado ----
  const encuadre: Caja = useMemo(() => {
    if (base) {
      const a = proy.aPlano(base.encuadre[0]);
      const b = proy.aPlano(base.encuadre[1]);
      return cajaDe([a, b], 0)!;
    }
    const puntos = [
      ...estado.sectores.flatMap((s) => (s.geometria ? vertices(s.geometria) : [])),
      ...estado.catalogo.grifos.map((g) => g.ubicacion),
      ...unidades.map((u) => u.ubicacion!),
      ...estado.puntos.map((p) => p.ubicacion),
    ].map(proy.aPlano);
    return cajaDe(puntos) ?? { x: -200, y: -150, ancho: 400, alto: 300 };
    // El encuadre se calcula una vez por mapa base, no en cada cambio del incidente.
  }, [base, proy]);

  const contenedor = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [tamanoMedido, setTamano] = useState({ w: 900, h: 560 });
  const tamano = tamanoFijo ?? tamanoMedido;
  const [vista, setVista] = useState<Vista | undefined>(undefined);

  useEffect(() => {
    const el = contenedor.current;
    if (!el || tamanoFijo) return;
    const medir = () => setTamano({ w: el.clientWidth || 900, h: el.clientHeight || 560 });
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [tamanoFijo]);

  // El mapa abre con al menos 1,5 píxeles por metro para que carros y nombres no se encimen.
  // Si así no cabe casi toda la escena (un celular), se centra en el incidente; el resto queda
  // a un arrastre.
  const centroIncidente = estado.incidente?.ubicacion
    ? proy.aPlano(estado.incidente.ubicacion)
    : undefined;
  const vistaInicial = useCallback((): Vista => {
    const completa = Math.max(encuadre.ancho, (encuadre.alto * tamano.w) / tamano.h);
    const ancho = estatico ? completa : Math.min(completa, tamano.w / 1.5);
    if (ancho < completa * 0.8 && centroIncidente) {
      return { cx: centroIncidente.x, cy: centroIncidente.y, ancho };
    }
    return { cx: encuadre.x + encuadre.ancho / 2, cy: encuadre.y + encuadre.alto / 2, ancho };
  }, [encuadre, tamano.w, tamano.h, estatico, centroIncidente?.x, centroIncidente?.y]);
  const encuadrar = () => setVista(vistaInicial());
  const v: Vista = vista ?? vistaInicial();
  const alto = (v.ancho * tamano.h) / tamano.w;
  const caja = { x: v.cx - v.ancho / 2, y: v.cy - alto / 2, ancho: v.ancho, alto };
  /** Píxeles por metro: sirve para que textos y marcas tengan siempre el mismo tamaño en pantalla. */
  const k = tamano.w / v.ancho;
  const px = (n: number) => n / k;

  const zoom = (factor: number) =>
    setVista({ ...v, ancho: Math.min(ANCHO_MAX, Math.max(ANCHO_MIN, v.ancho / factor)) });
  const mover = (dx: number, dy: number) =>
    setVista({ ...v, cx: v.cx + dx * v.ancho, cy: v.cy + dy * alto });

  // ---- Arrastrar para mover, tocar para elegir o colocar ----
  const gesto = useRef<{
    x: number;
    y: number;
    cx: number;
    cy: number;
    arrastrado: boolean;
    objetivo: Element | null;
  } | null>(null);

  const aPlanoDesdePantalla = (clienteX: number, clienteY: number) => {
    const el = svg.current;
    const m = el?.getScreenCTM();
    if (!el || !m) return undefined;
    const p = new DOMPoint(clienteX, clienteY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const alPresionar = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    gesto.current = {
      x: e.clientX,
      y: e.clientY,
      cx: v.cx,
      cy: v.cy,
      arrastrado: false,
      objetivo: (e.target as Element).closest('[data-sel]'),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const alMover = (e: React.PointerEvent<SVGSVGElement>) => {
    const g = gesto.current;
    if (!g) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.arrastrado && Math.hypot(dx, dy) < 5) return;
    g.arrastrado = true;
    setVista({ ancho: v.ancho, cx: g.cx - dx / k, cy: g.cy - dy / k });
  };
  const alSoltar = (e: React.PointerEvent<SVGSVGElement>) => {
    const g = gesto.current;
    gesto.current = null;
    if (!g || g.arrastrado) return;
    if (modo !== 'ver') {
      const p = aPlanoDesdePantalla(e.clientX, e.clientY);
      if (p) alTocarMapa?.(proy.aCoordenadas(p));
      return;
    }
    const sel = g.objetivo?.getAttribute('data-sel');
    if (sel) {
      const [tipo, id] = sel.split(':') as [TipoSeleccion, string];
      alSeleccionar?.({ tipo, id });
    } else {
      alSeleccionar?.(undefined);
    }
  };

  const teclaMapa = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    const acciones: Record<string, () => void> = {
      '+': () => zoom(1.4),
      '=': () => zoom(1.4),
      '-': () => zoom(1 / 1.4),
      ArrowLeft: () => mover(-0.15, 0),
      ArrowRight: () => mover(0.15, 0),
      ArrowUp: () => mover(0, -0.15),
      ArrowDown: () => mover(0, 0.15),
    };
    const accion = acciones[e.key];
    if (accion) {
      e.preventDefault();
      accion();
    }
  };

  const elegible = (tipo: TipoSeleccion, id: string, etiqueta: string) =>
    estatico
      ? { 'aria-label': etiqueta, role: 'img' as const }
      : {
          'data-sel': `${tipo}:${id}`,
          role: 'button' as const,
          tabIndex: 0,
          'aria-label': etiqueta,
          'aria-pressed': seleccion?.tipo === tipo && seleccion.id === id,
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              alSeleccionar?.({ tipo, id });
            }
          },
          className: 'cursor-pointer outline-none focus-visible:[&>*:first-child]:stroke-[#1f4e8c]',
        };

  const esSel = (tipo: TipoSeleccion, id: string) =>
    seleccion?.tipo === tipo && seleccion.id === id;

  // Texto con un halo blanco para que se lea sobre cualquier fondo.
  const halo = {
    stroke: 'white',
    strokeWidth: px(3.5),
    strokeLinejoin: 'round' as const,
    paintOrder: 'stroke' as const,
  };

  const viento = vientoActual(estado);
  const escala = largoDeEscala(v.ancho * 0.22);

  return (
    <div
      ref={contenedor}
      className={cx(
        'relative overflow-hidden rounded-lg border border-linea bg-[#e8ecef] select-none',
        className,
      )}
    >
      <svg
        ref={svg}
        viewBox={`${caja.x} ${caja.y} ${caja.ancho} ${caja.alto}`}
        className={cx(
          'block h-full w-full touch-none',
          !estatico && (modo === 'ver' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'),
        )}
        role={estatico ? 'img' : 'application'}
        aria-roledescription="mapa"
        aria-label={`Mapa táctico${base ? ` de ${base.nombre}` : ''}. ${
          estatico ? '' : 'Usa las flechas para moverte y + o − para acercar o alejar.'
        }`}
        tabIndex={estatico ? undefined : 0}
        onKeyDown={estatico ? undefined : teclaMapa}
        onPointerDown={estatico ? undefined : alPresionar}
        onPointerMove={estatico ? undefined : alMover}
        onPointerUp={estatico ? undefined : alSoltar}
        onPointerCancel={() => (gesto.current = null)}
      >
        <defs>
          <pattern
            id="rayado-fuera"
            patternUnits="userSpaceOnUse"
            width={px(6)}
            height={px(6)}
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2={px(6)} stroke={TINTA_2} strokeWidth={px(1.5)} />
          </pattern>
        </defs>

        {/* ---- Mapa base ---- */}
        <rect x={-5000} y={-5000} width={10000} height={10000} fill={BASE_COLORES.fondo} />
        {base?.construcciones.map((c, i) => {
          const puntos = c.area
            .map(proy.aPlano)
            .map((p) => `${p.x},${p.y}`)
            .join(' ');
          const verde = c.tipo === 'area_verde';
          const patio = c.tipo === 'patio';
          return (
            <polygon
              key={i}
              points={puntos}
              fill={
                verde
                  ? BASE_COLORES.area_verde
                  : patio
                    ? BASE_COLORES.patio
                    : BASE_COLORES.construccion
              }
              stroke={
                c.tipo === 'incidente'
                  ? TINTA
                  : verde
                    ? BASE_COLORES.borde_area_verde
                    : BASE_COLORES.borde_construccion
              }
              strokeWidth={px(c.tipo === 'incidente' ? 2.5 : 1)}
              strokeDasharray={patio ? `${px(4)} ${px(3)}` : undefined}
            />
          );
        })}
        {base?.calles.map((c) => {
          const puntos = c.eje.map(proy.aPlano);
          const d = puntos.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
          return (
            <g key={c.nombre}>
              <path
                d={d}
                fill="none"
                stroke={BASE_COLORES.borde_calle}
                strokeWidth={c.anchoM + px(2)}
              />
              <path d={d} fill="none" stroke={BASE_COLORES.calle} strokeWidth={c.anchoM} />
            </g>
          );
        })}
        {base?.calles.map((c) => {
          const [a, b] = [proy.aPlano(c.eje[0]!), proy.aPlano(c.eje.at(-1)!)];
          const vertical = Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
          const p = proy.aPlano(c.etiqueta);
          return (
            <text
              key={`n-${c.nombre}`}
              x={p.x}
              y={p.y}
              transform={vertical ? `rotate(-90 ${p.x} ${p.y})` : undefined}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={px(11)}
              fill="#8b97a2"
              className="pointer-events-none"
            >
              {c.nombre}
            </text>
          );
        })}
        {base?.construcciones
          // El nombre de la bodega del incidente lo da su sector.
          .filter((c) => c.nombre && (c.tipo === 'expuesta' || c.tipo === 'patio'))
          .map((c) => {
            // Abajo y al centro: arriba suele ir el nombre del sector.
            const ps = c.area.map(proy.aPlano);
            const abajo = {
              x: ps.reduce((s, p) => s + p.x, 0) / ps.length,
              y: Math.max(...ps.map((p) => p.y)) - px(10),
            };
            return (
              <text
                key={`c-${c.nombre}`}
                x={abajo.x}
                y={abajo.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={px(11)}
                fill="#7c8792"
                className="pointer-events-none"
                {...halo}
              >
                {c.nombre}
              </text>
            );
          })}

        {/* ---- Sectores ---- */}
        {estado.sectores
          .filter((s) => s.geometria)
          .map((s) => {
            const z = ZONA_MAPA[s.zona];
            const ps = vertices(s.geometria!).map(proy.aPlano);
            const enSector = equiposPorSector.get(s.id);
            const equipos = enSector?.equipos.size ?? 0;
            const emergencia = enSector?.emergencia ?? false;
            // El nombre va en el centro del área, donde no suele haber carros.
            const centroArea = {
              x: ps.reduce((s, p) => s + p.x, 0) / ps.length,
              y: ps.reduce((s, p) => s + p.y, 0) / ps.length,
            };
            const detalle = `${z.etiqueta}${
              equipos ? `, ${equipos} ${equipos === 1 ? 'equipo dentro' : 'equipos dentro'}` : ''
            }`;
            return (
              <g
                key={s.id}
                {...elegible(
                  'sector',
                  s.id,
                  `Sector ${s.nombre}, ${detalle}${emergencia ? ', con una emergencia' : ''}`,
                )}
              >
                <polygon
                  points={ps.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill={z.relleno}
                  fillOpacity={0.14}
                  stroke={emergencia ? CRITICO : z.borde}
                  strokeWidth={px(esSel('sector', s.id) ? 4 : emergencia ? 3.5 : 2)}
                  strokeDasharray={
                    z.trazo && !emergencia
                      ? z.trazo
                          .split(' ')
                          .map((n) => px(Number(n)))
                          .join(' ')
                      : undefined
                  }
                  className={emergencia ? 'animate-pulse' : undefined}
                />
                <text
                  x={centroArea.x}
                  y={centroArea.y - px(4)}
                  textAnchor="middle"
                  fontSize={px(15)}
                  fontWeight={700}
                  fill={TINTA}
                  style={{ fontFamily: 'var(--font-rotulo)' }}
                  {...halo}
                >
                  {s.nombre}
                </text>
                <text
                  x={centroArea.x}
                  y={centroArea.y + px(11)}
                  textAnchor="middle"
                  fontSize={px(11.5)}
                  fill={emergencia ? '#b8292a' : TINTA_2}
                  fontWeight={emergencia ? 700 : 400}
                  {...halo}
                >
                  {emergencia ? `Emergencia. ${detalle}` : detalle}
                </text>
              </g>
            );
          })}

        {/* ---- Mangueras: carro conectado a su grifo ---- */}
        {unidades
          .filter((u) => u.grifoId)
          .map((u) => {
            const g = estado.catalogo.grifos.find((x) => x.id === u.grifoId);
            if (!g) return null;
            const a = proy.aPlano(u.ubicacion!);
            const b = proy.aPlano(g.ubicacion);
            return (
              <line
                key={`m-${u.unidadId}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={COLOR_AGUA}
                strokeWidth={px(2.5)}
                strokeDasharray={`${px(6)} ${px(4)}`}
                className="pointer-events-none"
              />
            );
          })}

        {/* ---- Grifos ---- */}
        {estado.catalogo.grifos.map((g) => {
          const p = proy.aPlano(g.ubicacion);
          const e = estadoDeGrifo(estado, g.id);
          return (
            <g
              key={g.id}
              {...elegible(
                'grifo',
                g.id,
                `Grifo ${g.codigo}, ${g.direccion}: ${ETIQUETA_ESTADO_GRIFO[e]}`,
              )}
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={px(esSel('grifo', g.id) ? 12 : 10)}
                fill="transparent"
                stroke={esSel('grifo', g.id) ? MARCADOR : 'transparent'}
                strokeWidth={px(3)}
              />
              <MarcaGrifo x={p.x} y={p.y} estado={e} px={px} />
              <text
                x={p.x + px(10)}
                y={p.y - px(7)}
                fontSize={px(11.5)}
                fontWeight={700}
                fill={COLOR_AGUA}
                style={{ fontFamily: 'var(--font-rotulo)' }}
                {...halo}
              >
                {g.codigo}
              </text>
            </g>
          );
        })}

        {/* ---- Puntos marcados ---- */}
        {estado.puntos.map((pt) => {
          const p = proy.aPlano(pt.ubicacion);
          return (
            <g
              key={pt.id}
              {...elegible(
                'punto',
                pt.id,
                `${nombrePunto(estado.puntos, pt)}${pt.nota ? `: ${pt.nota}` : ''}`,
              )}
            >
              <MarcaPunto
                x={p.x}
                y={p.y}
                tipo={pt.tipo}
                sigla={siglaPunto(estado.puntos, pt)}
                px={px}
                seleccionado={esSel('punto', pt.id)}
              />
              <text
                x={p.x}
                y={p.y + px(pt.tipo === 'peligro' ? 20 : 22)}
                textAnchor="middle"
                fontSize={px(11.5)}
                fontWeight={600}
                fill={pt.tipo === 'peligro' ? '#b8292a' : TINTA}
                {...halo}
              >
                {pt.tipo === 'peligro' && pt.nota ? pt.nota : ETIQUETA_TIPO_PUNTO[pt.tipo]}
              </text>
            </g>
          );
        })}

        {/* ---- Carros ---- */}
        {unidades.map((u) => {
          const p = proy.aPlano(u.ubicacion!);
          const codigo = codigoUnidad(estado.catalogo, u.unidadId);
          const sector = estado.sectores.find((s) => s.id === u.sectorId)?.nombre;
          const asignado = u.estado === 'asignado';
          const fuera = u.estado === 'fuera_de_servicio';
          const w = px(38);
          const h = px(21);
          return (
            <g
              key={u.unidadId}
              {...elegible(
                'unidad',
                u.unidadId,
                `${codigo}, ${ETIQUETA_ESTADO_RECURSO[u.estado].toLowerCase()}${
                  sector ? ` en ${sector}` : ''
                }`,
              )}
            >
              <rect
                x={p.x - w / 2 - px(4)}
                y={p.y - h / 2 - px(4)}
                width={w + px(8)}
                height={h + px(8)}
                rx={px(6)}
                fill="transparent"
                stroke={esSel('unidad', u.unidadId) ? MARCADOR : 'transparent'}
                strokeWidth={px(3)}
              />
              <rect
                x={p.x - w / 2}
                y={p.y - h / 2}
                width={w}
                height={h}
                rx={px(3.5)}
                fill={asignado ? TINTA : fuera ? 'url(#rayado-fuera)' : 'white'}
                stroke={TINTA}
                strokeWidth={px(1.5)}
                strokeDasharray={fuera ? `${px(3)} ${px(2)}` : undefined}
              />
              {fuera ? (
                <rect
                  x={p.x - px(15)}
                  y={p.y - px(7.5)}
                  width={px(30)}
                  height={px(15)}
                  fill="white"
                  rx={px(2)}
                />
              ) : null}
              <text
                x={p.x}
                y={p.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={px(14)}
                fontWeight={700}
                fill={asignado ? 'white' : TINTA}
                style={{ fontFamily: 'var(--font-rotulo)' }}
              >
                {codigo}
              </text>
            </g>
          );
        })}

        {/* ---- Área en dibujo ---- */}
        {trazo && trazo.length > 0 ? (
          <g className="pointer-events-none">
            {trazo.length >= 3 ? (
              <polygon
                points={trazo
                  .map(proy.aPlano)
                  .map((p) => `${p.x},${p.y}`)
                  .join(' ')}
                fill={COLOR_MARCA}
                fillOpacity={0.12}
                stroke="none"
              />
            ) : null}
            <polyline
              points={trazo
                .map(proy.aPlano)
                .map((p) => `${p.x},${p.y}`)
                .join(' ')}
              fill="none"
              stroke={COLOR_MARCA}
              strokeWidth={px(2.5)}
            />
            {trazo.map(proy.aPlano).map((p, i) => (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={px(5)}
                fill="white"
                stroke={COLOR_MARCA}
                strokeWidth={px(2.5)}
              />
            ))}
          </g>
        ) : null}
      </svg>

      {/* ---- Controles y referencias ---- */}
      {viento && modo === 'ver' ? (
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-md bg-white/90 px-2.5 py-1.5 text-[0.8125rem] font-semibold shadow-sm">
          {/* La flecha apunta hacia donde va el humo. */}
          <ArrowUp
            aria-hidden
            className="size-4 text-tinta"
            style={{ transform: `rotate(${viento.desdeGrados + 180}deg)` }}
          />
          {describirViento(viento)}
        </div>
      ) : null}

      {!estatico ? (
        <div className="absolute top-3 right-3 flex flex-col overflow-hidden rounded-md border border-linea bg-white shadow-sm">
          <BotonMapa etiqueta="Acercar" onClick={() => zoom(1.4)}>
            <Plus className="size-4" />
          </BotonMapa>
          <BotonMapa etiqueta="Alejar" onClick={() => zoom(1 / 1.4)}>
            <Minus className="size-4" />
          </BotonMapa>
          <BotonMapa etiqueta="Ver toda la escena" onClick={encuadrar}>
            <Maximize className="size-4" />
          </BotonMapa>
        </div>
      ) : null}

      {indicacion && modo !== 'ver' ? (
        <p
          role="status"
          className="absolute top-3 left-1/2 max-w-[80%] -translate-x-1/2 rounded-md px-3 py-1.5 text-center text-[0.875rem] font-semibold text-white shadow"
          style={{ background: COLOR_MARCA }}
        >
          {indicacion}
        </p>
      ) : null}

      <div className="pointer-events-none absolute bottom-3 left-3 flex items-end gap-3 rounded-md bg-white/90 px-2.5 py-1.5 text-[0.75rem] text-tinta-2">
        <span className="flex flex-col items-center leading-none font-bold text-tinta">
          <ArrowUp aria-hidden className="size-3.5" strokeWidth={3} />N
        </span>
        <span className="flex flex-col gap-1">
          <span
            className="block h-1.5 border-x-2 border-b-2 border-tinta"
            style={{ width: escala * k }}
          />
          <span className="cifras">{escala} m</span>
        </span>
      </div>
      {base ? (
        <p className="pointer-events-none absolute right-3 bottom-3 rounded bg-white/80 px-2 py-0.5 text-[0.75rem] text-tinta-2">
          {base.nombre}
        </p>
      ) : null}
    </div>
  );
}

function BotonMapa({
  etiqueta,
  onClick,
  children,
}: {
  etiqueta: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      onClick={onClick}
      className="flex size-9 items-center justify-center border-b border-linea text-tinta last:border-b-0 hover:bg-pizarra"
    >
      {children}
    </button>
  );
}

/** Símbolo de un grifo: la forma y el relleno cambian con el estado, no solo el color. */
function MarcaGrifo({
  x,
  y,
  estado,
  px,
}: {
  x: number;
  y: number;
  estado: EstadoGrifo;
  px: (n: number) => number;
}) {
  const r = px(6.5);
  const borde = px(2);
  switch (estado) {
    case 'operativo':
      return <circle cx={x} cy={y} r={r} fill={COLOR_AGUA} stroke="white" strokeWidth={borde} />;
    case 'baja_presion':
      return (
        <g>
          <circle cx={x} cy={y} r={r} fill="#fbb315" stroke="#8f6200" strokeWidth={px(1.5)} />
          <text
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={px(10)}
            fontWeight={800}
            fill={TINTA}
          >
            !
          </text>
        </g>
      );
    case 'sin_agua':
    case 'danado': {
      const d = r * 0.6;
      return (
        <g>
          <circle cx={x} cy={y} r={r} fill="white" stroke={TINTA_2} strokeWidth={px(1.8)} />
          <line
            x1={x - d}
            y1={y + d}
            x2={x + d}
            y2={y - d}
            stroke={TINTA_2}
            strokeWidth={px(1.8)}
          />
          {estado === 'sin_agua' ? (
            <line
              x1={x - d}
              y1={y - d}
              x2={x + d}
              y2={y + d}
              stroke={TINTA_2}
              strokeWidth={px(1.8)}
            />
          ) : null}
        </g>
      );
    }
    case 'desconocido':
      return (
        <g>
          <circle
            cx={x}
            cy={y}
            r={r}
            fill="white"
            stroke={TINTA_2}
            strokeWidth={px(1.5)}
            strokeDasharray={`${px(2.5)} ${px(2)}`}
          />
          <text
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={px(9)}
            fontWeight={700}
            fill={TINTA_2}
          >
            ?
          </text>
        </g>
      );
  }
}

/**
 * Símbolo de un punto marcado. Las instalaciones siguen el curso SCI de Bomberos de Chile:
 * el Puesto de Comando es un rectángulo naranja con «PC»; el Área de Espera, la Base y los
 * helipuntos son círculos amarillos con su letra. El curso no define símbolo para el ACV: se
 * dibuja con el mismo estilo amarillo y sus siglas.
 */
export function MarcaPunto({
  x,
  y,
  tipo,
  sigla,
  px,
  seleccionado,
}: {
  x: number;
  y: number;
  tipo: TipoPunto;
  /** Texto dentro del símbolo, por ejemplo «H2». */
  sigla?: string;
  px: (n: number) => number;
  seleccionado: boolean;
}) {
  const ancho = tipo === 'puesto_comando' || tipo === 'acv';
  const anillo = seleccionado ? (
    <circle
      cx={x}
      cy={y}
      r={px(ancho ? 23 : 18)}
      fill="none"
      stroke={MARCADOR}
      strokeWidth={px(3)}
    />
  ) : null;
  const letra = (texto: string, color: string, tamano = 12) => (
    <text
      x={x}
      y={y + px(0.5)}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={px(tamano)}
      fontWeight={700}
      fill={color}
      style={{ fontFamily: 'var(--font-rotulo)' }}
    >
      {texto}
    </text>
  );
  const s = px(11);
  switch (tipo) {
    case 'puesto_comando':
      return (
        <g>
          {anillo}
          <rect
            x={x - px(17)}
            y={y - s}
            width={px(34)}
            height={2 * s}
            rx={px(2)}
            fill={NARANJA_SCI}
            stroke={NEGRO_SCI}
            strokeWidth={px(1.5)}
          />
          {letra(sigla ?? 'PC', NEGRO_SCI, 13)}
        </g>
      );
    case 'acv':
      return (
        <g>
          {anillo}
          <rect
            x={x - px(18)}
            y={y - s}
            width={px(36)}
            height={2 * s}
            rx={s}
            fill={AMARILLO_SCI}
            stroke={NEGRO_SCI}
            strokeWidth={px(1.5)}
          />
          {letra(sigla ?? 'ACV', NEGRO_SCI, 11)}
        </g>
      );
    case 'area_espera':
    case 'base':
    case 'helipunto':
      return (
        <g>
          {anillo}
          <circle
            cx={x}
            cy={y}
            r={px(12.5)}
            fill={AMARILLO_SCI}
            stroke={NEGRO_SCI}
            strokeWidth={px(1.5)}
          />
          {letra(sigla ?? '', NEGRO_SCI, sigla && sigla.length > 1 ? 11 : 13)}
        </g>
      );
    case 'acceso':
      return (
        <g>
          {anillo}
          <polygon
            points={`${x},${y - s} ${x + s},${y} ${x},${y + s} ${x - s},${y}`}
            fill={TINTA_2}
          />
          {letra('A', 'white')}
        </g>
      );
    case 'peligro':
      return (
        <g>
          {anillo}
          <polygon
            points={`${x},${y - s * 1.1} ${x + s * 1.1},${y + s * 0.8} ${x - s * 1.1},${y + s * 0.8}`}
            fill={CRITICO}
            stroke="white"
            strokeWidth={px(1.5)}
          />
          <text
            x={x}
            y={y + px(2)}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={px(12)}
            fontWeight={800}
            fill="white"
          >
            !
          </text>
        </g>
      );
  }
}
