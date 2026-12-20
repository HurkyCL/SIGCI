import { describe, expect, it } from 'vitest';
import {
  calcularAlertas,
  centro,
  dentroDe,
  describirViento,
  distanciaM,
  estadoDeGrifo,
  etiquetaConSigla,
  evento,
  generarBitacora,
  grifosCercanos,
  nombrePunto,
  poligono,
  proyectar,
  rumbo,
  siglaPunto,
  vertices,
  vientoActual,
} from '../src';
import { catalogo, eventosBase, min } from './fixtures';

const CUADRADO = [
  { lat: -36.8, lng: -73.05 },
  { lat: -36.8, lng: -73.049 },
  { lat: -36.801, lng: -73.049 },
  { lat: -36.801, lng: -73.05 },
];

describe('geografía del mapa', () => {
  it('mide distancias en metros', () => {
    // Un milésimo de grado de latitud son unos 111 m.
    expect(distanciaM({ lat: -36.8, lng: -73.05 }, { lat: -36.801, lng: -73.05 })).toBeCloseTo(
      111.2,
      0,
    );
  });

  it('arma un polígono GeoJSON cerrado y recupera sus vértices', () => {
    const p = poligono(CUADRADO);
    expect(p.coordinates[0]).toHaveLength(5);
    expect(p.coordinates[0]![0]).toEqual(p.coordinates[0]![4]);
    expect(p.coordinates[0]![0]).toEqual([-73.05, -36.8]);
    expect(vertices(p)).toEqual(CUADRADO);
    expect(centro(p)).toEqual({ lat: -36.8005, lng: -73.0495 });
    expect(() => poligono(CUADRADO.slice(0, 2))).toThrow();
  });

  it('sabe si un punto está dentro de un área', () => {
    const p = poligono(CUADRADO);
    expect(dentroDe({ lat: -36.8005, lng: -73.0495 }, p)).toBe(true);
    expect(dentroDe({ lat: -36.802, lng: -73.0495 }, p)).toBe(false);
  });

  it('nombra el rumbo del viento', () => {
    expect(rumbo(0)).toBe('norte');
    expect(rumbo(225)).toBe('suroeste');
    expect(rumbo(359)).toBe('norte');
    expect(rumbo(-90)).toBe('oeste');
    expect(describirViento({ desdeGrados: 225, kmh: 24.6 })).toBe('Viento del suroeste a 25 km/h');
  });
});

describe('carros, grifos y puntos en el mapa', () => {
  const ubicarB1 = (grifoId?: string) =>
    evento('UNIDAD_UBICADA', min(8), 'recursos', {
      unidadId: 'u-b1',
      ubicacion: { lat: -36.8001, lng: -73.0501 },
      grifoId,
    });

  it('ubica una unidad y la conecta a un grifo', () => {
    const estado = proyectar([...eventosBase(), ubicarB1('g-1')], catalogo);
    const b1 = estado.unidades.find((u) => u.unidadId === 'u-b1');
    expect(b1?.ubicacion).toEqual({ lat: -36.8001, lng: -73.0501 });
    expect(b1?.grifoId).toBe('g-1');
    expect(generarBitacora(estado).at(-1)?.titulo).toBe('B-1 se conecta al grifo G-01');
  });

  it('desconecta el grifo cuando la unidad se retira', () => {
    const estado = proyectar(
      [
        ...eventosBase(),
        ubicarB1('g-1'),
        evento('UNIDAD_ESTADO', min(30), 'recursos', { unidadId: 'u-b1', estado: 'retirado' }),
      ],
      catalogo,
    );
    expect(estado.unidades[0]?.grifoId).toBeUndefined();
  });

  it('describe en la bitácora cada cambio de posición o de grifo', () => {
    const ubicar = (en: number, grifoId?: string) =>
      evento('UNIDAD_UBICADA', min(en), 'recursos', {
        unidadId: 'u-b1',
        ubicacion: { lat: -36.8, lng: -73.05 },
        grifoId,
      });
    const estado = proyectar(
      [
        ...eventosBase(),
        ubicar(8),
        ubicar(9),
        ubicar(10, 'g-1'),
        evento('UNIDAD_ESTADO', min(11), 'recursos', {
          unidadId: 'u-b1',
          estado: 'fuera_de_servicio',
        }),
        ubicar(20, 'g-1'),
        ubicar(30),
      ],
      catalogo,
    );
    const titulos = generarBitacora(estado, { agruparERA: false })
      .map((e) => e.titulo)
      .filter((t) => t.startsWith('B-1'));
    expect(titulos).toEqual([
      'B-1 se ubica en el mapa',
      'B-1 cambia de posición',
      'B-1 se conecta al grifo G-01',
      'B-1: fuera de servicio',
      'B-1 se conecta al grifo G-01',
      'B-1 se desconecta del grifo G-01',
    ]);
  });

  it('informa grifos que no están en el catálogo sin descartar el evento', () => {
    const estado = proyectar(
      [
        ...eventosBase(),
        ubicarB1('g-99'),
        evento('GRIFO_ESTADO', min(9), 'recursos', { grifoId: 'g-99', estado: 'sin_agua' }),
      ],
      catalogo,
    );
    expect(estado.inconsistencias).toHaveLength(2);
    expect(estado.eventos).toHaveLength(eventosBase().length + 2);
  });

  it('el estado informado de un grifo reemplaza al conocido antes del incidente', () => {
    const base = proyectar(eventosBase(), catalogo);
    expect(estadoDeGrifo(base, 'g-1')).toBe('operativo');
    const estado = proyectar(
      [
        ...eventosBase(),
        evento('GRIFO_ESTADO', min(9), 'recursos', {
          grifoId: 'g-1',
          estado: 'baja_presion',
          nota: 'Menos de 2 bar',
        }),
      ],
      catalogo,
    );
    expect(estadoDeGrifo(estado, 'g-1')).toBe('baja_presion');
    expect(generarBitacora(estado).at(-1)).toMatchObject({
      titulo: 'Grifo G-01: baja presión',
      detalle: 'Calle Uno con Calle Dos. Menos de 2 bar',
    });
  });

  it('ordena los grifos cercanos por distancia y dice qué carros usan cada uno', () => {
    const estado = proyectar([...eventosBase(), ubicarB1('g-2')], catalogo);
    const cercanos = grifosCercanos(estado, { lat: -36.8, lng: -73.05 }, 500);
    expect(cercanos.map((g) => g.grifo.codigo)).toEqual(['G-01', 'G-02']);
    expect(cercanos[0]?.distanciaM).toBe(0);
    expect(cercanos[1]?.unidades).toEqual(['u-b1']);
    expect(grifosCercanos(estado, { lat: -36.8, lng: -73.05 }, 100)).toHaveLength(1);
  });

  it('marca puntos y los reemplaza si se vuelven a marcar', () => {
    const punto = (lat: number) =>
      evento('PUNTO_MARCADO', min(10), 'comandante', {
        punto: { id: 'pc', tipo: 'puesto_comando' as const, ubicacion: { lat, lng: -73.05 } },
      });
    const estado = proyectar([...eventosBase(), punto(-36.8), punto(-36.81)], catalogo);
    expect(estado.puntos).toEqual([
      { id: 'pc', tipo: 'puesto_comando', ubicacion: { lat: -36.81, lng: -73.05 } },
    ]);
    const titulos = generarBitacora(estado).map((e) => e.titulo);
    expect(titulos.at(-2)).toBe('Se marca el Puesto de Comando (PC) en el mapa');
    expect(titulos.at(-1)).toBe('Se mueve el Puesto de Comando (PC) en el mapa');
  });

  it('nombra las instalaciones con su sigla SCI y numera los helipuntos', () => {
    const marcar = (id: string, tipo: 'area_espera' | 'base' | 'helipunto' | 'peligro') =>
      evento('PUNTO_MARCADO', min(10), 'comandante', {
        punto: { id, tipo, ubicacion: { lat: -36.8, lng: -73.05 } },
      });
    const estado = proyectar(
      [
        ...eventosBase(),
        marcar('e', 'area_espera'),
        marcar('h-a', 'helipunto'),
        marcar('b', 'base'),
        marcar('h-b', 'helipunto'),
        marcar('x', 'peligro'),
      ],
      catalogo,
    );
    const [e, h1, b, h2, x] = estado.puntos;
    expect([e, h1, b, h2, x].map((p) => p && siglaPunto(estado.puntos, p))).toEqual([
      'E',
      'H1',
      'B',
      'H2',
      undefined,
    ]);
    expect(h2 && nombrePunto(estado.puntos, h2)).toBe('Helipunto H2');
    expect(etiquetaConSigla('acv')).toBe('Área de Concentración de Víctimas (ACV)');
    expect(
      generarBitacora(estado)
        .map((x) => x.titulo)
        .slice(-5),
    ).toEqual([
      'Se marca el Área de Espera (E) en el mapa',
      'Se marca el helipunto H1 en el mapa',
      'Se marca la Base (B) en el mapa',
      'Se marca el helipunto H2 en el mapa',
      'Se marca un peligro en el mapa',
    ]);
  });

  it('dibujar el área de un sector existente queda en la bitácora como tal', () => {
    const estado = proyectar(
      [
        ...eventosBase(),
        evento('SECTOR_DEFINIDO', min(12), 'comandante', {
          sector: {
            id: 's-int',
            nombre: 'Interior',
            zona: 'caliente',
            geometria: poligono(CUADRADO),
          },
        }),
      ],
      catalogo,
    );
    expect(estado.sectores[0]?.geometria?.coordinates[0]).toHaveLength(5);
    const titulos = generarBitacora(estado).map((e) => e.titulo);
    expect(titulos).toContain('Sector definido: Interior');
    expect(titulos.at(-1)).toBe('Se dibuja el área del sector Interior');
  });

  it('toma el viento del factor de clima activo más reciente', () => {
    const viento = (id: string, desdeGrados: number, en: number) =>
      evento('FACTOR_REGISTRADO', en, 'comandante', {
        factor: {
          id,
          categoria: 'clima' as const,
          origen: 'externo' as const,
          severidad: 'atencion' as const,
          descripcion: 'Viento',
          viento: { desdeGrados, kmh: 20 },
        },
      });
    const estado = proyectar(
      [
        ...eventosBase(),
        viento('f1', 225, min(10)),
        viento('f2', 180, min(20)),
        evento('FACTOR_RESUELTO', min(30), 'comandante', { factorId: 'f2' }),
      ],
      catalogo,
    );
    expect(vientoActual(estado)?.desdeGrados).toBe(225);
  });
});

describe('alerta por grifo con problemas', () => {
  const conGrifo = (estadoGrifo: 'baja_presion' | 'sin_agua' | 'operativo') => [
    ...eventosBase(),
    evento('UNIDAD_UBICADA', min(8), 'recursos', {
      unidadId: 'u-b1',
      ubicacion: { lat: -36.8, lng: -73.05 },
      grifoId: 'g-1',
    }),
    evento('GRIFO_ESTADO', min(9), 'recursos', { grifoId: 'g-1', estado: estadoGrifo }),
  ];

  it('avisa si un carro conectado se queda con poca presión, y es crítica sin agua', () => {
    const baja = calcularAlertas(proyectar(conGrifo('baja_presion'), catalogo), min(10));
    expect(baja.find((a) => a.tipo === 'grifo')).toMatchObject({
      severidad: 'atencion',
      titulo: 'B-1 usa un grifo con baja presión',
      referencia: { tipo: 'grifo', id: 'g-1' },
    });
    const sinAgua = calcularAlertas(proyectar(conGrifo('sin_agua'), catalogo), min(10));
    expect(sinAgua.find((a) => a.tipo === 'grifo')?.severidad).toBe('critica');
  });

  it('no avisa si el grifo está operativo', () => {
    const alertas = calcularAlertas(proyectar(conGrifo('operativo'), catalogo), min(10));
    expect(alertas.some((a) => a.tipo === 'grifo')).toBe(false);
  });
});
