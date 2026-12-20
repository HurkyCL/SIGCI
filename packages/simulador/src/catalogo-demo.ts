import {
  TIPOS_UNIDAD_REFERENCIA,
  type Catalogo,
  type Compania,
  type Unidad,
  type Voluntario,
} from '@sigci/core';
import { Aleatorio } from './aleatorio';
import { GRIFOS_DEMO } from './ciudad-demo';

/**
 * Cuerpo de Bomberos FICTICIO para la demo.
 *
 * Su estructura (10 compañías con sus especialidades y sus 28 carros con la nomenclatura de
 * material mayor) está basada en la del Cuerpo de Bomberos de Concepción, según información
 * pública. El nombre del Cuerpo, los nombres de las personas y las direcciones son inventados, y
 * la demo no representa a ese Cuerpo ni a ninguna emergencia real.
 */

const NOMBRES_F = [
  'Camila',
  'Valentina',
  'Javiera',
  'Catalina',
  'Fernanda',
  'Daniela',
  'Constanza',
  'Francisca',
  'Antonia',
  'Carolina',
  'Paula',
  'Macarena',
  'Isidora',
  'Trinidad',
  'Josefa',
];
const NOMBRES_M = [
  'Diego',
  'Matías',
  'Felipe',
  'Sebastián',
  'Nicolás',
  'Tomás',
  'Benjamín',
  'Ignacio',
  'Joaquín',
  'Cristóbal',
  'Vicente',
  'Gonzalo',
  'Rodrigo',
  'Andrés',
  'Martín',
];
const APELLIDOS = [
  'González',
  'Muñoz',
  'Rojas',
  'Díaz',
  'Pérez',
  'Soto',
  'Contreras',
  'Silva',
  'Martínez',
  'Sepúlveda',
  'Morales',
  'Rodríguez',
  'López',
  'Fuentes',
  'Hernández',
  'Torres',
  'Araya',
  'Flores',
  'Espinoza',
  'Valenzuela',
  'Castillo',
  'Tapia',
  'Reyes',
  'Gutiérrez',
  'Castro',
  'Pizarro',
  'Álvarez',
  'Vásquez',
  'Sánchez',
  'Fernández',
];

export const COMPANIAS_DEMO: Compania[] = [
  { id: 'cmd', numero: 0, nombre: 'Comandancia' },
  { id: 'c1', numero: 1, nombre: 'Primera Compañía', especialidad: 'Agua y materiales peligrosos' },
  { id: 'c2', numero: 2, nombre: 'Segunda Compañía', especialidad: 'Escalas y rescate' },
  {
    id: 'c3',
    numero: 3,
    nombre: 'Tercera Compañía',
    especialidad: 'Escalas, rescate vehicular y técnico',
  },
  {
    id: 'c4',
    numero: 4,
    nombre: 'Cuarta Compañía',
    especialidad: 'Agua, altura, espacios confinados y rescate',
  },
  { id: 'c5', numero: 5, nombre: 'Quinta Compañía', especialidad: 'Agua e incendios forestales' },
  { id: 'c6', numero: 6, nombre: 'Sexta Compañía', especialidad: 'Agua y materiales peligrosos' },
  { id: 'c7', numero: 7, nombre: 'Séptima Compañía', especialidad: 'Agua y rescate vehicular' },
  {
    id: 'c8',
    numero: 8,
    nombre: 'Octava Compañía',
    especialidad: 'Escalas e incendios forestales',
  },
  {
    id: 'c9',
    numero: 9,
    nombre: 'Novena Compañía',
    especialidad: 'Agua, materiales peligrosos y forestal',
  },
  { id: 'c10', numero: 10, nombre: 'Décima Compañía', especialidad: 'Agua' },
];

/** Dotación y agua por tipo de carro (valores de referencia para la demo). */
const PERFIL: Record<string, { dotacion: number; agua?: number }> = {
  B: { dotacion: 6, agua: 3000 },
  BX: { dotacion: 6, agua: 3000 },
  Q: { dotacion: 6 },
  M: { dotacion: 4 },
  R: { dotacion: 6 },
  RX: { dotacion: 6 },
  RH: { dotacion: 6 },
  H: { dotacion: 6 },
  Z: { dotacion: 2, agua: 12000 },
  F: { dotacion: 4, agua: 1500 },
  K: { dotacion: 4 },
  X: { dotacion: 4 },
  UT: { dotacion: 4 },
};

/** Los 28 carros, como "letra-compañía". */
const CODIGOS = [
  'B-1',
  'H-1',
  'Z-1',
  'Q-2',
  'M-2',
  'K-2',
  'RH-2',
  'Q-3',
  'R-3',
  'B-4',
  'R-4',
  'Z-4',
  'X-4',
  'B-5',
  'F-5',
  'M-5',
  'H-6',
  'B-6',
  'K-6',
  'B-7',
  'RX-7',
  'UT-7',
  'Q-8',
  'F-8',
  'H-9',
  'F-9',
  'B-10',
  'BX-10',
];

export const UNIDADES_DEMO: Unidad[] = CODIGOS.map((codigo) => {
  const [tipo, numero] = codigo.split('-') as [string, string];
  const perfil = PERFIL[tipo] ?? { dotacion: 4 };
  return {
    id: `u-${codigo.toLowerCase().replace('-', '')}`,
    codigo,
    tipo,
    companiaId: `c${numero}`,
    dotacionMaxima: perfil.dotacion,
    ...(perfil.agua ? { capacidadAguaL: perfil.agua } : {}),
  };
});

/** Voluntarios por compañía: alcanza para las dos primeras dotaciones y deja reserva. */
const VOLUNTARIOS_POR_COMPANIA = 14;

/** Cargos por posición dentro de cada compañía. */
const CARGOS = ['Capitán', 'Teniente', 'Maquinista'] as const;

export function crearCatalogoDemo(semilla = 2026): Catalogo {
  const rnd = new Aleatorio(semilla);
  const usados = new Set<string>();
  const voluntarios: Voluntario[] = [];

  const nuevoNombre = (): { nombre: string; femenino: boolean } => {
    for (;;) {
      const femenino = rnd.probabilidad(0.4);
      const nombre = `${rnd.elegir(femenino ? NOMBRES_F : NOMBRES_M)} ${rnd.elegir(APELLIDOS)}`;
      if (!usados.has(nombre)) {
        usados.add(nombre);
        return { nombre, femenino };
      }
    }
  };

  ['Comandante', 'Segundo Comandante', 'Ayudante de Comandancia'].forEach((cargo, i) => {
    const { nombre, femenino } = nuevoNombre();
    voluntarios.push({
      id: `v-cmd-${i + 1}`,
      nombre,
      companiaId: 'cmd',
      cargo: femenino ? cargo.replace('Comandante', 'Comandanta') : cargo,
      certificaciones: i === 2 ? ['Conductor'] : ['ERA', 'Sistema de Comando de Incidentes'],
    });
  });

  for (const c of COMPANIAS_DEMO.filter((x) => x.numero > 0)) {
    const especialidad = c.especialidad ?? '';
    const extras = [
      ...(/rescate/i.test(especialidad) ? ['Rescate vehicular'] : []),
      ...(/peligrosos/i.test(especialidad) ? ['Materiales peligrosos'] : []),
      ...(/forestal/i.test(especialidad) ? ['Incendios forestales'] : []),
    ];
    for (let i = 0; i < VOLUNTARIOS_POR_COMPANIA; i++) {
      const { nombre, femenino } = nuevoNombre();
      const base = i < CARGOS.length ? CARGOS[i] : undefined;
      let cargo: string = base ?? (femenino ? 'Voluntaria' : 'Voluntario');
      if (base === 'Capitán' && femenino) cargo = 'Capitana';
      voluntarios.push({
        id: `v-${c.id}-${String(i + 1).padStart(2, '0')}`,
        nombre,
        companiaId: c.id,
        cargo,
        certificaciones: base === 'Maquinista' ? ['Conductor'] : ['ERA', ...extras],
      });
    }
  }

  return {
    cuerpo: 'Cuerpo de Bomberos de Ciudad Demo',
    companias: COMPANIAS_DEMO.map((c) => ({ ...c })),
    tiposUnidad: [...TIPOS_UNIDAD_REFERENCIA],
    unidades: UNIDADES_DEMO.map((u) => ({ ...u })),
    voluntarios,
    grifos: GRIFOS_DEMO.map((g) => ({ ...g, ubicacion: { ...g.ubicacion } })),
  };
}
