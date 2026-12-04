import {
  TIPOS_UNIDAD_EJEMPLO,
  type Catalogo,
  type Compania,
  type Unidad,
  type Voluntario,
} from '@sigci/core';
import { Aleatorio } from './aleatorio';

/**
 * Cuerpo de Bomberos FICTICIO para la demo. Ningún nombre corresponde a una persona real:
 * se combinan nombres y apellidos frecuentes en Chile de forma aleatoria.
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
  { id: 'c1', numero: 1, nombre: 'Primera Compañía', especialidad: 'Agua' },
  { id: 'c2', numero: 2, nombre: 'Segunda Compañía', especialidad: 'Agua' },
  { id: 'c3', numero: 3, nombre: 'Tercera Compañía', especialidad: 'Escalas' },
  { id: 'c4', numero: 4, nombre: 'Cuarta Compañía', especialidad: 'Agua y abastecimiento' },
  { id: 'c5', numero: 5, nombre: 'Quinta Compañía', especialidad: 'Rescate' },
  { id: 'c6', numero: 6, nombre: 'Sexta Compañía', especialidad: 'Agua' },
  { id: 'c7', numero: 7, nombre: 'Séptima Compañía', especialidad: 'Agua y forestal' },
];

export const UNIDADES_DEMO: Unidad[] = [
  { id: 'u-j1', codigo: 'J-1', tipo: 'J', companiaId: 'cmd', dotacionMaxima: 4 },
  {
    id: 'u-b1',
    codigo: 'B-1',
    tipo: 'B',
    companiaId: 'c1',
    dotacionMaxima: 6,
    capacidadAguaL: 3000,
  },
  {
    id: 'u-b2',
    codigo: 'B-2',
    tipo: 'B',
    companiaId: 'c2',
    dotacionMaxima: 6,
    capacidadAguaL: 3000,
  },
  { id: 'u-m3', codigo: 'M-3', tipo: 'M', companiaId: 'c3', dotacionMaxima: 5 },
  {
    id: 'u-b4',
    codigo: 'B-4',
    tipo: 'B',
    companiaId: 'c4',
    dotacionMaxima: 6,
    capacidadAguaL: 3000,
  },
  {
    id: 'u-a4',
    codigo: 'A-4',
    tipo: 'A',
    companiaId: 'c4',
    dotacionMaxima: 2,
    capacidadAguaL: 15000,
  },
  { id: 'u-r5', codigo: 'R-5', tipo: 'R', companiaId: 'c5', dotacionMaxima: 6 },
  {
    id: 'u-b6',
    codigo: 'B-6',
    tipo: 'B',
    companiaId: 'c6',
    dotacionMaxima: 6,
    capacidadAguaL: 3000,
  },
  {
    id: 'u-b7',
    codigo: 'B-7',
    tipo: 'B',
    companiaId: 'c7',
    dotacionMaxima: 6,
    capacidadAguaL: 4000,
  },
];

/** Cargos por posición dentro de la dotación de cada unidad. */
const CARGOS_UNIDAD = ['Capitán', 'Teniente', 'Maquinista'] as const;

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

  // Comandancia
  const cargosCmd = ['Comandante', 'Segundo Comandante', 'Ayudante de Comandancia'];
  cargosCmd.forEach((cargo, i) => {
    const { nombre, femenino } = nuevoNombre();
    voluntarios.push({
      id: `v-cmd-${i + 1}`,
      nombre,
      companiaId: 'cmd',
      cargo: femenino ? cargo.replace('Comandante', 'Comandanta') : cargo,
      certificaciones: i === 2 ? ['Conductor'] : ['ERA', 'Sistema de Comando de Incidentes'],
    });
  });

  // Compañías: dotación máxima de sus unidades + 2 voluntarios de reserva
  for (const c of COMPANIAS_DEMO.filter((x) => x.numero > 0)) {
    const plazas = UNIDADES_DEMO.filter((u) => u.companiaId === c.id).reduce(
      (s, u) => s + u.dotacionMaxima,
      0,
    );
    for (let i = 0; i < plazas + 2; i++) {
      const { nombre, femenino } = nuevoNombre();
      const cargoBase = i < CARGOS_UNIDAD.length ? CARGOS_UNIDAD[i] : undefined;
      const cargo = cargoBase === 'Capitán' && femenino ? 'Capitana' : (cargoBase ?? 'Voluntario');
      const esMaquinista = cargoBase === 'Maquinista';
      const extra = c.especialidad === 'Rescate' ? ['Rescate vehicular'] : [];
      voluntarios.push({
        id: `v-${c.id}-${String(i + 1).padStart(2, '0')}`,
        nombre,
        companiaId: c.id,
        cargo: cargo === 'Voluntario' && femenino ? 'Voluntaria' : cargo,
        certificaciones: esMaquinista ? ['Conductor'] : ['ERA', ...extra],
      });
    }
  }

  return {
    cuerpo: 'Cuerpo de Bomberos de Ciudad Demo',
    companias: COMPANIAS_DEMO.map((c) => ({ ...c })),
    tiposUnidad: [...TIPOS_UNIDAD_EJEMPLO],
    unidades: UNIDADES_DEMO.map((u) => ({ ...u })),
    voluntarios,
  };
}
