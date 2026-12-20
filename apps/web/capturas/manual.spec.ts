import { test, type Locator, type Page } from '@playwright/test';

/**
 * Capturas comentadas para el manual. Cada marca numerada corresponde a la lista que acompaña a
 * la imagen en docs/manual.md: si cambias el orden aquí, cámbialo también allá.
 */

const DESTINO = 'public/manual';
const COLOR_MARCA = '#7a1fa2';
const ANCHO = 1280;

test.use({ viewport: { width: ANCHO, height: 800 }, deviceScaleFactor: 2 });

async function abrirDemo(page: Page, minuto: number, pestana?: string) {
  await page.addInitScript(() => window.localStorage.setItem('sigci:bienvenida-v1', 'vista'));
  await page.goto('/demo');
  await page.getByLabel('Pausar la simulación').click();
  await page.getByLabel('Avance de la simulación').fill(String(minuto));
  await page.getByText(`minuto ${Math.floor(minuto)} de 360`).waitFor();
  if (pestana) await page.getByRole('tab', { name: pestana }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);
}

type Caja = { x: number; y: number; width: number; height: number };
/** Dónde va el número: a la izquierda del recuadro (por defecto) o encima. */
type Lado = 'izquierda' | 'arriba';
type Marca = [objetivo: Locator | Locator[], numero: number, lado?: Lado];

/** La caja de un elemento, o la que contiene a varios. */
async function caja(objetivo: Locator | Locator[]): Promise<Caja> {
  const cajas: Caja[] = [];
  for (const l of Array.isArray(objetivo) ? objetivo : [objetivo]) {
    const b = await l.boundingBox();
    if (!b) throw new Error(`No se encontró el elemento para la captura: ${l}`);
    cajas.push(b);
  }
  const x = Math.min(...cajas.map((c) => c.x));
  const y = Math.min(...cajas.map((c) => c.y));
  return {
    x,
    y,
    width: Math.max(...cajas.map((c) => c.x + c.width)) - x,
    height: Math.max(...cajas.map((c) => c.y + c.height)) - y,
  };
}

/**
 * Dibuja un recuadro y un número sobre cada elemento y guarda la captura. `region` recorta la
 * imagen a un elemento (por ejemplo, el contenido de la vista); `alto` limita su altura.
 */
async function capturar(
  page: Page,
  nombre: string,
  opciones: {
    region?: Locator;
    alto?: number;
    marcas?: Marca[];
    /** Margen izquierdo que se agrega a la página para que quepan los números. */
    margen?: 'pagina' | 'contenido';
  } = {},
) {
  // El margen se suma al ancho de la ventana para que el contenido conserve su diseño.
  const extra = opciones.margen === 'pagina' ? 44 : opciones.margen === 'contenido' ? 36 : 0;
  if (extra) {
    const v = page.viewportSize()!;
    await page.setViewportSize({ width: v.width + extra, height: v.height });
  }
  if (opciones.margen === 'pagina') {
    await page.addStyleTag({ content: 'body{padding-left:44px!important;background:#dde3e8}' });
  }
  if (opciones.margen === 'contenido') {
    await page.addStyleTag({ content: 'main{padding-left:60px!important}' });
  }
  await page.waitForTimeout(100);
  const vista = page.viewportSize()!;
  const r = opciones.region
    ? await caja(opciones.region)
    : { x: 0, y: 0, width: vista.width, height: vista.height };
  const clip = { ...r, height: Math.min(r.height, opciones.alto ?? r.height) };
  const marcas = await Promise.all(
    (opciones.marcas ?? []).map(async ([l, n, lado = 'izquierda']) => ({
      ...(await caja(l)),
      n,
      lado,
    })),
  );

  await page.evaluate(
    ({ marcas, clip, color }) => {
      const capa = document.createElement('div');
      capa.id = 'marcas-captura';
      capa.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:99999';
      for (const m of marcas) {
        const marco = document.createElement('div');
        marco.style.cssText = `position:absolute;left:${m.x - 4}px;top:${m.y - 4}px;width:${m.width + 8}px;height:${m.height + 8}px;border:2.5px solid ${color};border-radius:8px`;
        const numero = document.createElement('div');
        const izquierda = Math.max(clip.x + 2, m.lado === 'izquierda' ? m.x - 40 : m.x - 4);
        const arriba = Math.max(clip.y + 2, m.lado === 'izquierda' ? m.y - 4 : m.y - 40);
        numero.textContent = String(m.n);
        numero.style.cssText = `position:absolute;left:${izquierda}px;top:${arriba}px;width:30px;height:30px;border-radius:50%;background:${color};color:#fff;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.35);font:700 17px/26px 'Barlow Condensed',sans-serif;text-align:center`;
        capa.append(marco, numero);
      }
      document.body.append(capa);
    },
    { marcas, clip, color: COLOR_MARCA },
  );
  await page.screenshot({
    path: `${DESTINO}/${nombre}.png`,
    clip,
    fullPage: true,
    animations: 'disabled',
  });
  await page.evaluate(() => document.getElementById('marcas-captura')?.remove());
}

const contenido = (page: Page) => page.getByRole('main');
const seccion = (page: Page, titulo: string | RegExp) =>
  page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: titulo }) })
    .first();

test('escena para la página de inicio', async ({ page }) => {
  await abrirDemo(page, 58.5);
  await capturar(page, 'escena');
});

test('cómo está organizada la pantalla', async ({ page }) => {
  await abrirDemo(page, 58.5);
  await capturar(page, 'pantalla', {
    margen: 'pagina',
    marcas: [
      [page.getByRole('region', { name: 'Controles de la demo' }), 1],
      [page.locator('header').first(), 2],
      [page.getByRole('complementary', { name: 'Alertas' }), 3],
      [page.getByRole('tablist', { name: 'Vistas del incidente' }), 4],
      [contenido(page).locator('p').first(), 5],
      [page.getByRole('tabpanel'), 6],
    ],
  });
});

test('alertas', async ({ page }) => {
  await abrirDemo(page, 58.5);
  const panel = page.getByRole('complementary', { name: 'Alertas' });
  await capturar(page, 'alertas', { region: panel, alto: 560 });
});

test('tablero', async ({ page }) => {
  await abrirDemo(page, 58.5);
  const panel = page.getByRole('tabpanel');
  await capturar(page, 'tablero', {
    region: contenido(page),
    margen: 'contenido',
    alto: 760,
    marcas: [
      [panel.locator('dl').first(), 1],
      [panel.locator('section').first(), 2],
      [panel.locator('[id^="equipo-"]').first(), 3],
    ],
  });
});

test('mapa', async ({ page }) => {
  // Más ancho que las demás capturas: el mapa necesita espacio para mostrar toda la escena.
  await page.setViewportSize({ width: 1440, height: 980 });
  await abrirDemo(page, 72.5, 'Mapa');
  await capturar(page, 'mapa', {
    region: contenido(page),
    margen: 'contenido',
    alto: 860,
    marcas: [
      [contenido(page).getByText(/^Viento del/), 1],
      [page.locator('[data-sel="sector:s-b"] polygon'), 2],
      [page.locator('[data-sel="unidad:u-b1"] rect').nth(1), 3],
      [
        [
          page.locator('[data-sel="unidad:u-b5"] rect').nth(1),
          page.locator('[data-sel="grifo:g-04"] circle').nth(1),
        ],
        4,
      ],
      [page.locator('[data-sel="punto:p-comando"] rect'), 5],
      [page.getByRole('button', { name: 'Acercar' }).locator('..'), 6, 'arriba'],
      [page.getByRole('complementary', { name: 'Detalle del mapa' }), 7, 'arriba'],
    ],
  });
});

test('mando', async ({ page }) => {
  await page.setViewportSize({ width: ANCHO, height: 1150 });
  await abrirDemo(page, 125, 'Mando');
  await capturar(page, 'mando', {
    region: contenido(page),
    margen: 'contenido',
    alto: 1060,
    marcas: [
      [seccion(page, 'Mando'), 1],
      [seccion(page, 'Periodo operacional'), 2],
      [seccion(page, /^Sectores/), 3],
      [seccion(page, 'Fase del incidente'), 4],
    ],
  });
});

test('control de ERA', async ({ page }) => {
  await abrirDemo(page, 95, 'Control de ERA');
  const tarjeta = page.locator('[id^="equipo-"]').first();
  const persona = tarjeta.getByRole('listitem').first();
  const formulario = page.locator('form').filter({ hasText: 'Registrar ingreso' });
  await formulario.getByLabel('Integrante 1', { exact: true }).selectOption({ index: 1 });
  await formulario.getByLabel('Integrante 2 (opcional)').selectOption({ index: 1 });
  await formulario.getByLabel('Cilindro del integrante 2').selectOption({ label: '60 min' });
  await capturar(page, 'control-era', {
    region: contenido(page),
    margen: 'contenido',
    alto: 800,
    marcas: [
      [[tarjeta.locator('header'), tarjeta.locator('> p').first()], 1],
      [[persona.locator('> div').first(), persona.locator('> span').first()], 2],
      [persona.locator('> div').last(), 3],
      [formulario, 4, 'arriba'],
    ],
  });
});

test('recursos', async ({ page }) => {
  await page.setViewportSize({ width: ANCHO, height: 1500 });
  await abrirDemo(page, 100, 'Recursos');
  await capturar(page, 'recursos', {
    region: contenido(page),
    margen: 'contenido',
    alto: 1420,
    marcas: [
      [seccion(page, /^Unidades en escena/).locator('table'), 1],
      [page.getByRole('button', { name: 'Registrar llegada' }).locator('..'), 2, 'arriba'],
      [seccion(page, /^Personal/).locator('table'), 3],
    ],
  });
});

test('factores', async ({ page }) => {
  await abrirDemo(page, 72, 'Factores');
  await capturar(page, 'factores', {
    region: contenido(page),
    margen: 'contenido',
    alto: 760,
    marcas: [
      [
        seccion(page, /^Factores activos/)
          .locator('ul')
          .first(),
        1,
      ],
      [page.locator('form').filter({ hasText: 'Registrar factor' }), 2, 'arriba'],
    ],
  });
});

test('bitácora', async ({ page }) => {
  await abrirDemo(page, 100, 'Bitácora');
  const registros = page.getByRole('tabpanel').locator('ol').first();
  await capturar(page, 'bitacora', {
    region: contenido(page),
    margen: 'contenido',
    alto: 760,
    marcas: [
      [page.getByLabel('Nota para la bitácora').locator('..'), 1],
      [page.getByRole('radiogroup', { name: 'Filtrar bitácora' }), 2],
      [registros.locator('abbr').first(), 3, 'arriba'],
      [page.getByRole('button', { name: 'Imprimir informe' }), 4, 'arriba'],
    ],
  });
});

/** Capturas sin marcas para la página de inicio: solo el contenido de cada vista. */
for (const [nombre, minuto, pestana] of [
  ['inicio-tablero', 58.5, undefined],
  ['inicio-era', 95, 'Control de ERA'],
  ['inicio-recursos', 100, 'Recursos'],
  ['inicio-bitacora', 100, 'Bitácora'],
] as const) {
  test(`inicio: ${nombre}`, async ({ page }) => {
    await abrirDemo(page, minuto, pestana);
    await capturar(page, nombre, { region: page.getByRole('tabpanel'), alto: 620 });
  });
}

test('inicio: el mapa solo', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 980 });
  // Minuto 125: ya están el Puesto de Comando, el Área de Espera y la Base.
  await abrirDemo(page, 125, 'Mapa');
  await capturar(page, 'inicio-mapa', { region: page.getByRole('application').locator('..') });
});

test.describe('celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true });

  test('control de ERA en el celular', async ({ page }) => {
    await abrirDemo(page, 95, 'Control de ERA');
    await page.locator('[id^="equipo-"]').first().scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -16));
    await page.screenshot({ path: `${DESTINO}/celular.png`, animations: 'disabled' });
  });
});
