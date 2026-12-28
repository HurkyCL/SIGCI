import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { enlaceDemo, MOMENTOS_CLAVE, type MomentoClave } from '@/lib/momentos';
import { cx } from '@/components/ui/estado';
import escena from '../public/manual/escena.png';
import tablero from '../public/manual/inicio-tablero.png';
import mapa from '../public/manual/inicio-mapa.png';
import controlEra from '../public/manual/inicio-era.png';
import recursos from '../public/manual/inicio-recursos.png';
import bitacora from '../public/manual/inicio-bitacora.png';

const REPOSITORIO = 'https://github.com/HurkyCL/SIGCI';

/** La alarma de la demo suena a las 14:40 y el incidente dura seis horas. */
const ALARMA_MIN = 14 * 60 + 40;
const DURACION_MIN = 360;
const hora = (minuto: number) => {
  const t = ALARMA_MIN + Math.floor(minuto);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
const HORAS = [15, 16, 17, 18, 19, 20].map((h) => ({ h, minuto: h * 60 - ALARMA_MIN }));

const ROLES: {
  titulo: string;
  texto: string;
  imagen: StaticImageData;
  alt: string;
  ancla: string;
  vista: string;
}[] = [
  {
    titulo: 'El CI ve la escena completa',
    texto:
      'Cada sector con sus carros y los equipos bajo ERA, de la zona caliente a la fría. Lo urgente queda arriba en las alertas, y un toque lleva a donde se resuelve.',
    imagen: tablero,
    alt: 'El tablero durante la emergencia: cifras de la escena, sectores con sus carros y equipos bajo ERA',
    ancla: 'tablero',
    vista: 'Tablero',
  },
  {
    titulo: 'El mapa muestra dónde está cada cosa',
    texto:
      'Sectores por zona, cada carro con el grifo que usa, las instalaciones del SCI como el Puesto de Comando y la Base, y los peligros. Si un grifo pierde presión, el carro que lo usa aparece en las alertas.',
    imagen: mapa,
    alt: 'El mapa táctico: sectores por zona, carros, grifos con su estado y el peligro marcado en la bodega',
    ancla: 'mapa',
    vista: 'Mapa',
  },
  {
    titulo: 'El control de ERA lleva la cuenta del aire',
    texto:
      'Ingresos, reportes y salidas, con cilindros de 45 o 60 minutos. SIGCI estima la hora de retorno de cada bombero con su consumo real y avisa si un equipo deja de reportar.',
    imagen: controlEra,
    alt: 'El control de ERA: tarjetas de equipos con la presión de cada bombero y el formulario de ingreso',
    ancla: 'control-de-era',
    vista: 'Control de ERA',
  },
  {
    titulo: 'Recursos sabe quién descansa y quién releva',
    texto:
      'Carros por sector, llegadas y retiros, y el personal con sus cilindros seguidos y sus horas continuas en escena.',
    imagen: recursos,
    alt: 'La vista Recursos: tabla de carros en escena con su estado, sector, tarea y hora de llegada',
    ancla: 'recursos',
    vista: 'Recursos',
  },
  {
    titulo: 'Todo queda en la bitácora, con su clave',
    texto:
      'Cada registro lleva la hora, quién lo hizo y la clave radial del Cuerpo. No se edita ni se borra, y sale como informe impreso.',
    imagen: bitacora,
    alt: 'La bitácora: registros con hora, autor y clave radial',
    ancla: 'bitácora',
    vista: 'Bitácora',
  },
];

const TECNICA = [
  'TypeScript de punta a punta: el mismo dominio corre en la tablet, en el servidor y en las pruebas.',
  'La bitácora de eventos es la fuente de verdad. El estado se reconstruye a partir de ella, lo que permite auditar cada decisión y sincronizar sin conexión.',
  'Postgres con PostGIS para la geografía de la escena y seguridad por filas según el rol de cada usuario.',
  'Mapa táctico dibujado en SVG y en metros: funciona sin conexión, se usa con teclado y sale en el informe impreso.',
  'Pruebas automáticas del cálculo de aire, las alertas, el simulador, el esquema de base de datos y la interfaz en un navegador real.',
];

function Momento({ m, abajo }: { m: MomentoClave; abajo: boolean }) {
  const posicion = (m.minuto / DURACION_MIN) * 100;
  const alDerecha = posicion > 75;
  return (
    <li
      className={cx('absolute flex', abajo ? 'top-1/2 flex-col' : 'bottom-1/2 flex-col-reverse')}
      style={{ left: `${posicion}%` }}
    >
      <span
        aria-hidden
        className={cx(
          'absolute -left-[7px] size-3.5 rounded-full ring-4 ring-tarjeta',
          abajo ? '-top-[7px]' : '-bottom-[7px]',
          m.critico ? 'bg-critico' : 'bg-tinta',
        )}
      />
      <span aria-hidden className="h-10 w-px bg-tinta-3" />
      <Link
        href={enlaceDemo(m)}
        className={cx(
          'group flex w-52 flex-col gap-0.5 rounded-md py-1',
          alDerecha ? '-translate-x-full items-end text-right' : '-translate-x-0',
        )}
      >
        <span
          className={cx(
            'rotulo cifras text-[1.75rem] font-bold',
            m.critico ? 'text-critico-fuerte' : 'text-tinta',
          )}
        >
          {hora(m.minuto)}
        </span>
        <span className="font-semibold group-hover:text-marcador group-hover:underline">
          {m.nombre}
        </span>
        <span className="text-sm text-tinta-2">{m.descripcion}</span>
      </Link>
    </li>
  );
}

function LineaDeTiempo() {
  return (
    <>
      {/* Escritorio: el incidente sobre un eje de seis horas. */}
      <div className="relative hidden h-[25rem] xl:block">
        <div aria-hidden className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 bg-tinta" />
        <ol aria-hidden className="absolute inset-x-0 top-1/2">
          {HORAS.map(({ h, minuto }) => (
            <li
              key={h}
              className="absolute -translate-x-1/2"
              style={{ left: `${(minuto / DURACION_MIN) * 100}%` }}
            >
              <span className="mx-auto block h-2 w-0.5 bg-tinta" />
              <span className="rotulo cifras mt-1 block text-[0.875rem] text-tinta-3">{h}:00</span>
            </li>
          ))}
        </ol>
        <ol aria-label="Momentos clave del incidente">
          {MOMENTOS_CLAVE.map((m, i) => (
            <Momento key={m.minuto} m={m} abajo={i % 2 === 1} />
          ))}
        </ol>
      </div>

      {/* Celular y tablet: la misma historia, de arriba hacia abajo. */}
      <ol aria-label="Momentos clave del incidente" className="flex flex-col xl:hidden">
        {MOMENTOS_CLAVE.map((m) => (
          <li key={m.minuto} className="relative border-l-4 border-tinta pb-7 pl-6 last:pb-0">
            <span
              aria-hidden
              className={cx(
                'absolute top-3 -left-[11px] size-4.5 rounded-full ring-4 ring-tarjeta',
                m.critico ? 'bg-critico' : 'bg-tinta',
              )}
            />
            <Link href={enlaceDemo(m)} className="group flex max-w-[34rem] flex-col gap-0.5">
              <span
                className={cx(
                  'rotulo cifras text-[1.75rem] font-bold',
                  m.critico ? 'text-critico-fuerte' : 'text-tinta',
                )}
              >
                {hora(m.minuto)}
              </span>
              <span className="font-semibold group-hover:text-marcador group-hover:underline">
                {m.nombre}
              </span>
              <span className="text-tinta-2">{m.descripcion}</span>
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}

export default function Inicio() {
  return (
    <div className="min-h-dvh overflow-x-clip">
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
        <section className="grid items-center gap-12 px-5 pt-6 pb-16 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:px-10 lg:pt-12 lg:pb-24">
          <div className="flex max-w-[36rem] flex-col gap-6">
            <h1 className="rotulo text-[3.25rem] leading-[0.95] font-bold text-balance sm:text-[4.5rem]">
              El tablero del Comandante del Incidente
            </h1>
            <p className="text-[1.1875rem] leading-relaxed text-tinta-2">
              Para emergencias que duran horas: quién está dentro y cuánto aire le queda, qué carros
              hay y dónde, quién necesita descanso y qué está cambiando en la escena. Todo en una
              pantalla y todo registrado.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/demo"
                className="inline-flex min-h-12 items-center rounded-md bg-marcador px-5 text-[1.0625rem] font-semibold text-white hover:bg-[#183f72]"
              >
                Abrir la demo
              </Link>
              <Link
                href="/manual"
                className="inline-flex min-h-12 items-center rounded-md border border-linea bg-tarjeta px-5 text-[1.0625rem] font-semibold hover:bg-pizarra"
              >
                Leer el manual
              </Link>
            </div>
          </div>

          <figure className="flex flex-col gap-3">
            <div className="rounded-[1.75rem] bg-tinta p-3 shadow-[0_30px_60px_-28px_rgb(27_40_54/0.55)] sm:p-4">
              <Image
                src={escena}
                alt="SIGCI en una tablet durante la demo: el equipo E-20 declara emergencia en el interior y aparece primero en las alertas"
                sizes="(min-width: 1024px) 56vw, 100vw"
                className="h-auto w-full rounded-[0.9rem]"
                preload
              />
            </div>
            <figcaption className="text-sm text-tinta-2">
              15:38, minuto 58 de la demo: un bombero se desorienta en el interior y su equipo pasa
              primero en todas las vistas.
            </figcaption>
          </figure>
        </section>

        <section className="border-y border-linea bg-tarjeta px-5 py-14 lg:px-10 lg:py-20">
          <div className="mb-10 flex max-w-[44rem] flex-col gap-3 xl:mb-4">
            <h2 className="rotulo text-[2.5rem] leading-none font-semibold">
              Seis horas en una pantalla
            </h2>
            <p className="text-[1.0625rem] leading-relaxed text-tinta-2">
              La demo reproduce un incendio ficticio en una bodega de neumáticos, de la alarma a la
              remoción de escombros. Cada momento abre la demo en ese minuto.
            </p>
          </div>
          <LineaDeTiempo />
          <p className="mt-2 hidden justify-between text-sm text-tinta-2 xl:flex">
            <span>14:40, alarma</span>
            <span>20:40, seis horas después</span>
          </p>
        </section>

        <section className="px-5 py-16 lg:px-10 lg:py-24">
          <h2 className="rotulo mb-12 text-[2.5rem] leading-none font-semibold">
            Una vista para cada tarea
          </h2>
          <div className="flex flex-col gap-16 lg:gap-24">
            {ROLES.map((r, i) => (
              <article
                key={r.ancla}
                className={cx(
                  'grid items-center gap-6 lg:gap-14',
                  i % 2 === 1
                    ? 'lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]'
                    : 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]',
                )}
              >
                <div
                  className={cx('flex max-w-[30rem] flex-col gap-3', i % 2 === 1 && 'lg:order-2')}
                >
                  <h3 className="rotulo text-[1.875rem] leading-tight font-semibold">{r.titulo}</h3>
                  <p className="text-[1.0625rem] leading-relaxed text-tinta-2">{r.texto}</p>
                  <Link
                    href={`/manual#${r.ancla}`}
                    className="font-semibold text-marcador hover:underline"
                  >
                    {r.vista} en el manual
                  </Link>
                </div>
                <Image
                  src={r.imagen}
                  alt={r.alt}
                  sizes="(min-width: 1024px) 58vw, 100vw"
                  className="h-auto w-full rounded-lg border border-linea [mask-image:linear-gradient(to_bottom,black_80%,transparent)]"
                />
              </article>
            ))}
          </div>
        </section>

        <section className="border-t border-linea bg-tarjeta px-5 py-14 lg:px-10">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div className="flex flex-col gap-3">
              <h2 className="rotulo text-[2.25rem] font-semibold">Cómo está hecho</h2>
              <a href={REPOSITORIO} className="font-semibold text-marcador hover:underline">
                Ver el código en GitHub
              </a>
            </div>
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
          nombres y datos de la demo son ficticios; la estructura de compañías, la nomenclatura de
          los carros y las claves se basan en las del Cuerpo de Bomberos de Concepción. Los
          parámetros por defecto del control de ERA deben validarse con un instructor antes de
          cualquier uso real.
        </p>
      </footer>
    </div>
  );
}
