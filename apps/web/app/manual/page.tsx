import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Marked } from 'marked';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Manual de uso' };
export const dynamic = 'force-static';

const REPOSITORIO = 'https://github.com/HurkyCL/SIGCI';
/** Las imágenes viven en apps/web/public: así se ven tanto en GitHub como en esta página. */
const CARPETA_PUBLICA = '../apps/web/public';
/** Los enlaces a la demo publicada se vuelven relativos, para que funcionen en cualquier entorno. */
const SITIO = 'https://sigci-iota.vercel.app';

const escapar = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Ancho y alto de un PNG de public/, leídos de su cabecera, para reservar su espacio. */
function medidas(ruta: string): { ancho: number; alto: number } | undefined {
  if (!ruta.endsWith('.png')) return undefined;
  try {
    const b = readFileSync(join(process.cwd(), 'public', ruta));
    return { ancho: b.readUInt32BE(16), alto: b.readUInt32BE(20) };
  } catch {
    return undefined;
  }
}

/**
 * Mismo criterio que GitHub para las anclas de los títulos, así los enlaces internos del manual
 * funcionan igual en el repositorio y en esta página: "Control de ERA" → "control-de-era".
 */
function anclaDe(texto: string): string {
  return texto
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s/g, '-');
}

/**
 * El manual se escribe una sola vez en docs/manual.md (se lee en GitHub) y esta página lo
 * convierte a HTML al compilar. Los enlaces a otros documentos de docs/ apuntan al repositorio.
 */
function cargarManual(): {
  titulo: string;
  html: string;
  secciones: { id: string; texto: string }[];
} {
  const ruta = join(process.cwd(), '..', '..', 'docs', 'manual.md');
  const fuente = readFileSync(ruta, 'utf8');
  const secciones: { id: string; texto: string }[] = [];
  let titulo = 'Manual de uso';

  const marked = new Marked({
    renderer: {
      heading({ tokens, depth, text }) {
        const contenido = this.parser.parseInline(tokens);
        if (depth === 1) {
          titulo = text;
          return '';
        }
        const id = anclaDe(text);
        if (depth === 2) secciones.push({ id, texto: text });
        return `<h${depth} id="${id}">${contenido}</h${depth}>`;
      },
      link({ href, tokens }) {
        const contenido = this.parser.parseInline(tokens);
        let destino = href;
        if (href.endsWith('.md') && !href.startsWith('http')) {
          destino = `${REPOSITORIO}/blob/main/docs/${href}`;
        } else if (href.startsWith(SITIO)) {
          destino = href.slice(SITIO.length) || '/';
        }
        return `<a href="${destino}">${contenido}</a>`;
      },
      image({ href, text }) {
        const src = href.startsWith(CARPETA_PUBLICA) ? href.slice(CARPETA_PUBLICA.length) : href;
        const m = medidas(src);
        const tamano = m ? ` width="${m.ancho}" height="${m.alto}"` : '';
        const clase = m && m.alto > m.ancho ? ' class="vertical"' : '';
        return `<figure${clase}><a href="${src}" title="Abrir la imagen en tamaño completo"><img src="${src}" alt="${escapar(text)}"${tamano} loading="lazy" decoding="async"></a></figure>`;
      },
      paragraph({ tokens }) {
        const contenido = this.parser.parseInline(tokens);
        // Una imagen sola no va dentro de un párrafo: es una figura.
        if (tokens.length === 1 && tokens[0]?.type === 'image') return contenido;
        return `<p>${contenido}</p>\n`;
      },
    },
  });

  const html = marked.parse(fuente, { async: false });
  return { titulo, html, secciones };
}

export default function PaginaManual() {
  const { titulo, html, secciones } = cargarManual();

  return (
    <div className="min-h-dvh">
      <header className="flex items-center justify-between gap-4 border-b border-linea bg-tarjeta px-5 py-4 lg:px-10">
        <Link href="/" className="rotulo text-[1.75rem] font-bold tracking-wide text-marcador">
          SIGCI
        </Link>
        <nav className="flex items-center gap-1 text-[0.9375rem] font-semibold">
          <Link href="/demo" className="rounded-md px-3 py-2 text-marcador hover:bg-marcador-suave">
            Demo
          </Link>
          <a
            href={REPOSITORIO}
            className="rounded-md px-3 py-2 text-marcador hover:bg-marcador-suave"
          >
            Código
          </a>
        </nav>
      </header>

      <div className="px-5 pt-10 lg:px-10">
        <h1 className="rotulo text-[2.75rem] leading-none font-bold">{titulo}</h1>
      </div>

      <div className="grid gap-8 px-5 pt-6 pb-10 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 lg:px-10">
        <nav aria-label="Contenido del manual" className="lg:sticky lg:top-6 lg:self-start">
          <p className="mb-2 text-sm font-semibold text-tinta-2">En este manual</p>
          <ul className="flex flex-col gap-1 text-[0.9375rem]">
            {secciones.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-marcador hover:underline">
                  {s.texto}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <main className="manual min-w-0 max-w-[60rem]">
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </main>
      </div>
    </div>
  );
}
