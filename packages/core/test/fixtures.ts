import {
  CILINDRO_EN_300,
  CONFIG_POR_DEFECTO,
  TIPOS_UNIDAD_REFERENCIA,
  evento,
  type Catalogo,
  type Cilindro,
  type ConfigOperativa,
} from '../src';

export const T0 = Date.UTC(2026, 0, 15, 17, 0); // 14:00 en Chile (verano, UTC-3)
export const min = (m: number) => T0 + m * 60_000;

export const CILINDRO_EN: Cilindro = CILINDRO_EN_300;

/** Las pruebas usan 40 L/min para que los números coincidan con el ejemplo de docs/calculo-de-aire.md. */
export const CONFIG_40: ConfigOperativa = { ...CONFIG_POR_DEFECTO, consumoSupuestoLmin: 40 };

export const catalogo: Catalogo = {
  cuerpo: 'Cuerpo de Bomberos de Prueba',
  companias: [
    { id: 'c1', numero: 1, nombre: 'Primera Compañía' },
    { id: 'c3', numero: 3, nombre: 'Tercera Compañía' },
  ],
  tiposUnidad: [...TIPOS_UNIDAD_REFERENCIA],
  unidades: [
    { id: 'u-b1', codigo: 'B-1', tipo: 'B', companiaId: 'c1', dotacionMaxima: 6 },
    { id: 'u-b3', codigo: 'B-3', tipo: 'B', companiaId: 'c3', dotacionMaxima: 6 },
  ],
  grifos: [
    {
      id: 'g-1',
      codigo: 'G-01',
      ubicacion: { lat: -36.8, lng: -73.05 },
      direccion: 'Calle Uno con Calle Dos',
      estado: 'operativo',
    },
    {
      id: 'g-2',
      codigo: 'G-02',
      ubicacion: { lat: -36.803, lng: -73.05 },
      direccion: 'Calle Uno 600',
      estado: 'desconocido',
    },
  ],
  voluntarios: [
    {
      id: 'v1',
      nombre: 'Ana Rojas',
      companiaId: 'c1',
      cargo: 'Capitana',
      certificaciones: ['ERA'],
    },
    { id: 'v2', nombre: 'Luis Soto', companiaId: 'c1', certificaciones: ['ERA'] },
    { id: 'v3', nombre: 'Marta Díaz', companiaId: 'c3', certificaciones: ['ERA'] },
    { id: 'v4', nombre: 'Pedro Vera', companiaId: 'c3', certificaciones: ['ERA'] },
  ],
};

export const eventosBase = () => [
  evento('INCIDENTE_CREADO', T0, 'comandante', {
    incidente: {
      id: 'inc1',
      nombre: 'Bodega de prueba',
      clave: '10-0-4',
      direccion: 'Calle Falsa 123',
    },
  }),
  evento('SECTOR_DEFINIDO', min(1), 'comandante', {
    sector: { id: 's-int', nombre: 'Interior', zona: 'caliente' },
  }),
  evento('UNIDAD_LLEGO', min(5), 'recursos', { unidadId: 'u-b1', dotacion: ['v1', 'v2'] }),
  evento('MANDO_ASUMIDO', min(5), 'comandante', {
    voluntarioId: 'v1',
    motivo: 'Primera unidad en llegar',
  }),
];
