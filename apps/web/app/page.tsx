import { CONFIG_POR_DEFECTO, buscarSector, proyectar } from '@sigci/core';
import { generarIncidenteDemo } from '@sigci/simulador';
import Link from 'next/link';
import { TarjetaEquipo } from '@/components/tablero/TarjetaEquipo';
import { equiposDentro } from '@/lib/equipos';

const REPOSITORIO = 'https://github.com/HurkyCL/SIGCI';

function muestraDeEquipos() {
  const demo = generarIncidenteDemo();
  const ahora = demo.inicio + 100 * 60_000;
  const estado = proyectar(demo.eventos, demo.catalogo, ahora);
  const equipos = equiposDentro(estado, ahora, CONFIG_POR_DEFECTO);
  const elegidos = [equipos[0], equipos.at(-1)].filter((e, i, a) => e && a.indexOf(e) === i);
  return elegidos.map((e) => ({
    equipo: e!,
    sector: buscarSector(estado, e!.sectorId)?.nombre,
    estado,
    ahora,
  }));
}

const CAPACIDADES = [
  {
    titulo: 'Control de ERA',
    texto:
      'Cada ingreso queda con su presión y su hora. SIGCI estima cuándo debe salir cada equipo, recalcula con el consumo real de cada reporte y avisa si alguien deja de reportar.',
  },
  {
    titulo: 'Recursos y relevos',
    texto:
      'Unidades por sector, personal disponible, descansos y relevos. Avisa cuando alguien acumula cilindros seguidos o demasiadas horas en la escena.',
  },
  {
    titulo: 'Factores y bitácora',
    texto:
      'Clima, agua, estructura, lesionados: lo que cambia la emergencia queda a la vista del CI. Cada acción entra a una bitácora que no se puede editar, lista para el informe.',
  },
];

const TECNICA = [
  'TypeScript de punta a punta: el mismo dominio corre en la tablet, en el servidor y en las pruebas.',
  'La bitácora de eventos es la fuente de verdad. El estado se reconstruye a partir de ella, lo que permite auditar cada decisión y sincronizar sin conexión.',
  'Postgres con PostGIS para la geografía de la escena y seguridad por filas según el rol de cada usuario.',
  'Pruebas automáticas del cálculo de aire, las alertas, el simulador y el esquema de base de datos.',
];

export default function Inicio() {
  const muestras = muestraDeEquipos();

  return (
    <div className="min-h-dvh">
      <header className="flex items-center justify-between gap-4 px-5 py-4 lg:px-10">
        <span className="rotulo text-[1.75rem] font-bold tracking-wide text-marcador">SIGCI</span>
        <nav className="flex items-center gap-1 text-[0.9375rem] font-semibold">
          <Link href="/demo" className="rounded-md px-3 py-2 text-marcador hover:bg-marcador-suave">
            Demo
          </Link>
          <Link
            href="/manual"
            className="rounded-md px-3 py-2 text-marcador hover:bg-marcador-suave"
          >
            Manual
          </Link>
          <a
            href={REPOSITORIO}
            className="rounded-md px-3 py-2 text-marcador hover:bg-marcador-suave"
          >
            Código
          </a>
        </nav>
      </header>

      <main>
        <section className="grid items-center gap-10 px-5 pt-8 pb-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:px-10 lg:pt-14">
          <div className="flex max-w-[38rem] flex-col gap-6">
            <h1 className="rotulo text-[3.25rem] leading-[0.95] font-bold text-balance sm:text-[4.5rem]">
              El tablero del Comandante del Incidente
            </h1>
            <p className="text-[1.1875rem] leading-relaxed text-tinta-2">
              Para emergencias que duran horas: quién está dentro y cuánto aire le queda, qué
              unidades hay y dónde, y qué está cambiando en la escena. Todo en una pantalla y todo
              registrado.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/demo"
                className="inline-flex min-h-12 items-center rounded-md bg-marcador px-5 text-[1.0625rem] font-semibold text-white hover:bg-[#183f72]"
              >
                Abrir la demo
              </Link>
              <a
                href={REPOSITORIO}
                className="inline-flex min-h-12 items-center rounded-md border border-linea bg-tarjeta px-5 text-[1.0625rem] font-semibold hover:bg-pizarra"
              >
                Ver el código
              </a>
            </div>
            <p className="text-sm text-tinta-2">
              La demo reproduce un incendio ficticio de seis horas en una bodega de neumáticos.
              Puedes pausarla, adelantarla y registrar tus propias acciones. El{' '}
              <Link href="/manual" className="font-semibold text-marcador hover:underline">
                manual de uso
              </Link>{' '}
              explica cada vista.
            </p>
          </div>

          <div className="rounded-lg bg-[#e5eaee] p-4 sm:p-5">
            <p className="mb-3 text-sm text-tinta-2">
              Así ve el CI a los equipos bajo ERA, minuto 100 de la demo:
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {muestras.map((m) => (
                <TarjetaEquipo
                  key={m.equipo.codigo}
                  equipo={m.equipo}
                  catalogo={m.estado.catalogo}
                  ahora={m.ahora}
                  nombreSector={m.sector}
                />
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-linea bg-tarjeta px-5 py-14 lg:px-10">
          <h2 className="rotulo mb-8 text-[2.25rem] font-semibold">Qué resuelve</h2>
          <div className="grid gap-8 md:grid-cols-3">
            {CAPACIDADES.map((c) => (
              <div
                key={c.titulo}
                className="flex max-w-[34rem] flex-col gap-2 border-l-[3px] border-marcador pl-4"
              >
                <h3 className="rotulo text-[1.5rem] font-semibold">{c.titulo}</h3>
                <p className="leading-relaxed text-tinta-2">{c.texto}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="px-5 py-14 lg:px-10">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <h2 className="rotulo text-[2.25rem] font-semibold">Cómo está hecho</h2>
            <ul className="flex max-w-[44rem] flex-col gap-3">
              {TECNICA.map((t) => (
                <li key={t} className="leading-relaxed text-tinta-2">
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-linea px-5 py-6 text-sm text-tinta-2 lg:px-10">
        <p className="max-w-[80ch]">
          Proyecto independiente de portafolio, sin relación con VIPER ni con Bomberos de Chile. Los
          nombres y datos de la demo son ficticios. Los parámetros por defecto del control de ERA
          deben validarse con un instructor antes de cualquier uso real.
        </p>
      </footer>
    </div>
  );
}
