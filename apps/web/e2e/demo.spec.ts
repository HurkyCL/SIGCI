import { expect, test, type Page } from '@playwright/test';

/** Abre la demo sin la bienvenida, la pausa y la deja en el minuto indicado. */
async function abrirDemoEn(page: Page, minuto: number) {
  await page.addInitScript(() => window.localStorage.setItem('sigci:bienvenida-v1', 'vista'));
  await page.goto('/demo');
  await page.getByLabel('Pausar la simulación').click();
  await page.getByLabel('Avance de la simulación').fill(String(minuto));
  await expect(page.getByText(`minuto ${Math.floor(minuto)} de 360`)).toBeVisible();
}

const pestana = (page: Page, nombre: string) => page.getByRole('tab', { name: nombre });
const alertas = (page: Page) => page.getByRole('complementary', { name: 'Alertas' });

/** Cuántos píxeles de la página quedan fuera del ancho de la pantalla. */
const sobraAncho = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('la página de inicio lleva a la demo @celular', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'El tablero del Comandante del Incidente',
  );
  await page.getByRole('link', { name: 'Abrir la demo' }).click();
  await expect(
    page.getByRole('heading', { name: 'Incendio en bodega de neumáticos' }),
  ).toBeVisible();
});

test('la emergencia del minuto 58 aparece primero en las alertas', async ({ page }) => {
  await abrirDemoEn(page, 58.5);
  await expect(alertas(page).getByRole('listitem').first()).toContainText('EMERGENCIA');
});

test('la hora de las alertas se lee con contraste AA, también con el mouse encima', async ({
  page,
}) => {
  await abrirDemoEn(page, 58.5);
  const critica = alertas(page).getByRole('listitem').first().getByRole('button');
  await expect(critica).toContainText('EMERGENCIA');

  // Contraste WCAG de cada «hace X min» contra el primer fondo opaco que tiene detrás.
  const contrastes = () =>
    alertas(page)
      .getByText(/^(hace \d|recién)/)
      .evaluateAll((textos) => {
        const lienzo = document.createElement('canvas').getContext('2d')!;
        const rgba = (color: string) => {
          lienzo.clearRect(0, 0, 1, 1);
          lienzo.fillStyle = color;
          lienzo.fillRect(0, 0, 1, 1);
          return [...lienzo.getImageData(0, 0, 1, 1).data];
        };
        const luminancia = (color: string) => {
          const [r, g, b] = rgba(color).map((v) => {
            const c = v / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        return textos.map((texto) => {
          let detras: Element | null = texto;
          while (detras && rgba(getComputedStyle(detras).backgroundColor)[3] !== 255) {
            detras = detras.parentElement;
          }
          const fondo = detras ? getComputedStyle(detras).backgroundColor : 'white';
          const [claro, oscuro] = [getComputedStyle(texto).color, fondo]
            .map(luminancia)
            .sort((a, b) => b - a);
          return (claro! + 0.05) / (oscuro! + 0.05);
        });
      });

  expect((await contrastes()).length).toBeGreaterThan(0);
  expect(Math.min(...(await contrastes()))).toBeGreaterThanOrEqual(4.5);
  await critica.hover();
  expect(Math.min(...(await contrastes()))).toBeGreaterThanOrEqual(4.5);
});

test('si una vista falla, las alertas y las demás vistas siguen funcionando', async ({ page }) => {
  await abrirDemoEn(page, 58.5);
  // El mapa mide su espacio con ResizeObserver: se rompe a propósito para que falle solo esa vista.
  await page.evaluate(() => {
    const ventana = window as unknown as { original: unknown; ResizeObserver: unknown };
    ventana.original = ventana.ResizeObserver;
    ventana.ResizeObserver = class {
      constructor() {
        throw new Error('Falla simulada del mapa');
      }
    };
  });
  await pestana(page, 'Mapa').click();
  const aviso = page.getByRole('tabpanel').getByRole('alert');
  await expect(aviso).toContainText('La vista Mapa no se pudo mostrar');
  await expect(alertas(page).getByRole('listitem').first()).toContainText('EMERGENCIA');

  await pestana(page, 'Control de ERA').click();
  await expect(aviso).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Registrar ingreso' })).toBeVisible();

  // Resuelta la causa, «Reintentar» recupera la vista sin recargar la página.
  await pestana(page, 'Mapa').click();
  await expect(aviso).toBeVisible();
  await page.evaluate(() => {
    const ventana = window as unknown as { original: unknown; ResizeObserver: unknown };
    ventana.ResizeObserver = ventana.original;
  });
  await aviso.getByRole('button', { name: 'Reintentar' }).click();
  await expect(aviso).toHaveCount(0);
  await expect(page.locator('[data-sel="unidad:u-b1"]')).toBeVisible();
});

test('una falla general muestra un aviso en vez de una pantalla en blanco', async ({ page }) => {
  // Sin formato de horas no se puede calcular ni una alerta: falla el tablero completo.
  await page.addInitScript(() => {
    Intl.DateTimeFormat = class {
      constructor() {
        throw new Error('Falla simulada del cálculo');
      }
    } as unknown as typeof Intl.DateTimeFormat;
  });
  await page.goto('/demo');
  await expect(page.getByRole('heading', { name: 'Esta página no se pudo mostrar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reintentar' })).toBeVisible();
});

test('el control de ERA registra un ingreso y queda en la bitácora', async ({ page }) => {
  await abrirDemoEn(page, 30);
  await pestana(page, 'Control de ERA').click();

  const codigo = await page.getByLabel('Equipo', { exact: true }).getAttribute('placeholder');
  expect(codigo).toMatch(/^E-\d+$/);
  await page.getByLabel('Integrante 1', { exact: true }).selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Registrar ingreso' }).click();

  await expect(page.locator(`#equipo-${codigo}`)).toBeVisible();
  await pestana(page, 'Bitácora').click();
  await expect(page.getByRole('main').getByText(`(equipo ${codigo})`).first()).toBeVisible();
});

test('un binomio puede entrar con cilindros de 45 y de 60 minutos', async ({ page }) => {
  await abrirDemoEn(page, 30);
  await pestana(page, 'Control de ERA').click();

  const codigo = await page.getByLabel('Equipo', { exact: true }).getAttribute('placeholder');
  await page.getByLabel('Integrante 1', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Integrante 2 (opcional)').selectOption({ index: 1 });
  await expect(page.getByLabel('Cilindro del integrante 2')).toHaveValue('0');
  await page.getByLabel('Cilindro del integrante 2').selectOption({ label: '60 min' });
  await page.getByRole('button', { name: 'Registrar ingreso' }).click();

  const tarjeta = page.locator(`#equipo-${codigo}`);
  await expect(tarjeta.getByText(/^Cilindro de 45 min/)).toBeVisible();
  await expect(tarjeta.getByText(/^Cilindro de 60 min/)).toBeVisible();
});

test('el CI traspasa el mando, inicia un periodo y define un sector', async ({ page }) => {
  await abrirDemoEn(page, 30);
  await pestana(page, 'Mando').click();

  const selector = page.getByLabel('Traspasar el mando a');
  await selector.selectOption({ index: 1 });
  const elegido = (await selector.locator('option:checked').textContent()) ?? '';
  const nombre = elegido.split(',')[0]!.trim();
  await page.getByRole('button', { name: 'Registrar traspaso' }).click();
  await expect(page.locator('dt:has-text("Comandante del Incidente") + dd')).toContainText(nombre);

  await page
    .getByLabel('Objetivos')
    .fill('Proteger la bodega vecina\nMantener el abastecimiento de agua');
  await page.getByRole('button', { name: 'Iniciar el periodo 2' }).click();
  await expect(page.locator('dt:has-text("Periodo operacional") + dd')).toContainText(
    '2, hasta las',
  );

  await page.getByLabel('Nombre del sector').fill('Patio poniente');
  await page.getByRole('button', { name: 'Agregar sector' }).click();
  await pestana(page, 'Tablero').click();
  await expect(page.getByRole('heading', { name: 'Patio poniente' })).toBeVisible();
});

test('sacar antes a un bombero no deja registros imposibles en la bitácora', async ({ page }) => {
  await abrirDemoEn(page, 60);
  await pestana(page, 'Control de ERA').click();

  await page.getByRole('button', { name: 'Salida', exact: true }).first().click();
  await page.getByPlaceholder('bar').fill('150');
  await page.getByRole('button', { name: 'Registrar salida' }).click();

  // Avanza dos horas: el guion habría seguido reportando por ese bombero.
  await page.getByLabel('Avance de la simulación').fill('180');
  await pestana(page, 'Bitácora').click();
  await expect(page.getByRole('heading', { name: 'Bitácora' })).toBeVisible();
  await expect(page.getByText(/registros? por revisar/)).toHaveCount(0);
});

test('la dotación de un carro pasa a «Con su unidad» cuando el carro trabaja', async ({ page }) => {
  await abrirDemoEn(page, 45);
  await pestana(page, 'Recursos').click();
  const personas = page.getByRole('table').nth(1).getByRole('row');
  const filtro = (nombre: string) => page.getByRole('radio', { name: nombre, exact: true }).click();

  // El H-1 trabaja en la exposición oriente: su dotación no está en el Área de Espera.
  await filtro('Con su unidad');
  const delH1 = personas.filter({ hasText: 'H-1' });
  const cuantos = await delH1.count();
  expect(cuantos).toBeGreaterThan(0);
  await filtro('En espera');
  await expect(delH1).toHaveCount(0);

  // Al dejar el carro en espera, su gente queda disponible sin registrar a cada persona.
  await page.getByLabel('Estado de H-1').selectOption({ label: 'En espera' });
  await expect(delH1).toHaveCount(cuantos);
});

test('quien vuelve antes de completar el descanso queda avisado, pero puede entrar', async ({
  page,
}) => {
  await abrirDemoEn(page, 101.5);
  const aviso = alertas(page).getByRole('listitem').filter({ hasText: 'requieren descanso' });
  await expect(aviso).toContainText('que volvió tras descansar 14 min de 20');

  await pestana(page, 'Recursos').click();
  const apurado = page.getByRole('row').filter({ hasText: 'Descansó 14 min de 20' });
  await expect(apurado).toHaveCount(1);
  await expect(page.getByText(/^Le faltan \d+ min de descanso$/).first()).toBeVisible();

  await pestana(page, 'Control de ERA').click();
  const formulario = page.locator('form').filter({ hasText: 'Registrar ingreso' });
  const integrante = formulario.getByLabel('Integrante 1', { exact: true });
  await expect(formulario.getByRole('status')).toHaveCount(0);
  const opcion = integrante.locator('option', { hasText: 'debe descansar' }).first();
  await integrante.selectOption((await opcion.getAttribute('value'))!);
  await expect(formulario.getByRole('status')).toContainText('descansar 20 min');

  // Avisa, no bloquea: decide el CI.
  await formulario.getByRole('button', { name: 'Registrar ingreso' }).click();
  await expect(page.getByRole('heading', { name: 'Equipos dentro (4)' })).toBeVisible();
});

test('la emergencia de quien figura fuera es crítica hasta que se resuelve @celular', async ({
  page,
}) => {
  await abrirDemoEn(page, 96);
  await pestana(page, 'Control de ERA').click();
  const irA = (m: number) => page.getByLabel('Avance de la simulación').fill(String(m));
  const integrantes = page.locator('[id^="equipo-"]').getByRole('listitem');
  const nombre = (await integrantes.first().locator('span').first().innerText())
    .replace(/\s*(\d+ª|Comandancia)$/, '')
    .trim();
  const bombero = integrantes.filter({ hasText: nombre });

  // Declara la emergencia a los 96 minutos y alguien registra por error su salida a los 95.
  await bombero.getByRole('button', { name: 'Emergencia', exact: true }).click();
  await irA(95);
  await bombero.getByRole('button', { name: 'Salida', exact: true }).click();
  await page.getByPlaceholder('bar').fill('150');
  await page.getByRole('button', { name: 'Registrar salida' }).click();
  await irA(97);

  const alerta = alertas(page).getByRole('listitem').first();
  await expect(alerta).toContainText(`EMERGENCIA: ${nombre}`);
  await expect(alerta).toContainText('Figura fuera desde las 16:15: confirma dónde está');

  await pestana(page, 'Tablero').click();
  await alerta.getByRole('button').click();
  const aviso = page.getByRole('region', { name: `Emergencia de ${nombre}` });
  await expect(aviso).toBeInViewport();
  // Con un registro por revisar, la pestaña Bitácora lleva un contador.
  expect(await sobraAncho(page)).toBe(0);
  await aviso.getByRole('button', { name: 'Resolver emergencia' }).click();
  await expect(aviso).toHaveCount(0);
  const criticas = alertas(page).getByRole('listitem').filter({ hasText: 'EMERGENCIA' });
  await expect(criticas).toHaveCount(0);
});

test('dos salidas del mismo bombero quedan a la vista como registro por revisar', async ({
  page,
}) => {
  const registrarSalida = async () => {
    await page.getByRole('button', { name: 'Salida', exact: true }).first().click();
    await page.getByPlaceholder('bar').fill('150');
    await page.getByRole('button', { name: 'Registrar salida' }).click();
  };
  // Dos tablets registran la misma salida: aquí, una a las 60 y otra a los 59 minutos.
  await abrirDemoEn(page, 60);
  await pestana(page, 'Control de ERA').click();
  await registrarSalida();
  await page.getByLabel('Avance de la simulación').fill('59');
  await registrarSalida();
  await page.getByLabel('Avance de la simulación').fill('61');

  await expect(pestana(page, 'Bitácora')).toContainText('1 por revisar');
  await pestana(page, 'Bitácora').click();
  const avisos = page.getByRole('region', { name: '1 registro por revisar' });
  await expect(avisos).toContainText('Salida con ERA');
  await expect(avisos).toContainText(/ya tenía registrada su salida a las \d{2}:\d{2}/);
});

test('ninguna vista obliga a desplazarse hacia el lado en un celular @celular', async ({
  page,
}) => {
  await abrirDemoEn(page, 61);
  for (const vista of await page.getByRole('tab').all()) {
    await vista.click();
    expect(await sobraAncho(page), await vista.innerText()).toBe(0);
  }
});

test('el tablero se puede usar en un celular @celular', async ({ page }) => {
  await abrirDemoEn(page, 58.5);
  await expect(
    page.getByRole('heading', { name: 'Incendio en bodega de neumáticos' }),
  ).toBeVisible();
  await pestana(page, 'Control de ERA').click();
  await expect(page.getByRole('heading', { name: /Equipos dentro/ })).toBeVisible();
});

test('la bienvenida aparece solo la primera vez y deja la demo en pausa @celular', async ({
  page,
}) => {
  await page.goto('/demo');
  const dialogo = page.getByRole('dialog', { name: 'Así se lee el tablero' });
  await expect(dialogo).toBeVisible();
  await expect(page.getByLabel('Reanudar la simulación')).toBeAttached();

  await dialogo.getByRole('button', { name: 'Empezar la demo' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByLabel('Pausar la simulación')).toBeAttached();

  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Incendio en bodega de neumáticos' }),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('cada vista se describe y enlaza a su sección del manual', async ({ page }) => {
  await abrirDemoEn(page, 30);
  await pestana(page, 'Control de ERA').click();
  await expect(page.getByText(/La usa el control de ERA/)).toBeVisible();
  await page.getByRole('link', { name: 'Ver en el manual' }).click();

  await expect(page).toHaveURL(/\/manual#control-de-era$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Manual de uso de SIGCI');
  await expect(page.locator('#control-de-era')).toBeInViewport();
  for (const seccion of [
    'Tablero',
    'Mando',
    'Recursos',
    'Factores',
    'Bitácora',
    'Alertas',
    'Glosario',
  ]) {
    await expect(page.getByRole('heading', { level: 2, name: seccion, exact: true })).toBeVisible();
  }
});

test('la línea de tiempo del inicio abre la demo en ese momento y en esa vista', async ({
  page,
}) => {
  await page.addInitScript(() => window.localStorage.setItem('sigci:bienvenida-v1', 'vista'));
  await page.goto('/');
  await page
    .getByRole('list', { name: 'Momentos clave del incidente' })
    .getByRole('link', { name: /Incendio controlado/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/demo\?minuto=150\.5&vista=bitacora$/);
  await expect(pestana(page, 'Bitácora')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText(/minuto 15\d de 360/)).toBeVisible();
});

test('la bitácora muestra la clave radial de cada registro', async ({ page }) => {
  await abrirDemoEn(page, 30);
  await pestana(page, 'Bitácora').click();
  const registros = page.getByRole('tabpanel').locator('ol').first();
  await expect(registros.getByTitle('Material mayor en el lugar').first()).toBeVisible();
  await expect(registros.getByTitle('Carabineros').first()).toBeVisible();
});

test('el manual muestra las capturas de cada vista', async ({ page }) => {
  await page.goto('/manual');
  const capturas = page.getByRole('main').locator('figure img');
  await expect(capturas).toHaveCount(10);
  for (const img of await capturas.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((e) => (e as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }
});

test.describe('mapa táctico', () => {
  test('un carro se mueve en el mapa y se conecta a un grifo', async ({ page }) => {
    await abrirDemoEn(page, 30);
    await pestana(page, 'Mapa').click();
    await page.locator('[data-sel="unidad:u-b5"]').click();
    const detalle = page.getByRole('complementary', { name: 'Detalle del mapa' });
    await expect(detalle.getByRole('heading', { name: 'B-5' })).toBeVisible();

    await detalle.getByRole('button', { name: 'Mover en el mapa' }).click();
    const mapa = page.getByRole('application');
    const caja = (await mapa.boundingBox())!;
    await page.mouse.click(caja.x + caja.width * 0.2, caja.y + caja.height * 0.75);

    await detalle.getByLabel('Conectar a un grifo').selectOption({ index: 1 });
    await detalle.getByRole('button', { name: 'Conectar', exact: true }).click();

    await pestana(page, 'Bitácora').click();
    const registros = page.getByRole('tabpanel').locator('ol').first();
    await expect(registros.getByText('B-5 cambia de posición')).toBeVisible();
    await expect(registros.getByText(/^B-5 se conecta al grifo G-0\d$/).first()).toBeVisible();
  });

  test('un grifo sin agua genera una alerta crítica que lleva al mapa', async ({ page }) => {
    await abrirDemoEn(page, 30);
    await pestana(page, 'Mapa').click();
    await page.getByRole('button', { name: /^G-04/ }).click();
    const detalle = page.getByRole('complementary', { name: 'Detalle del mapa' });
    await detalle.getByLabel('Informar estado').selectOption('sin_agua');
    await detalle.getByRole('button', { name: 'Registrar estado' }).click();
    await detalle.getByRole('button', { name: 'Cerrar' }).click();

    await pestana(page, 'Tablero').click();
    await alertas(page)
      .getByRole('button', { name: /B-5 usa un grifo sin agua/ })
      .click();
    await expect(pestana(page, 'Mapa')).toHaveAttribute('aria-selected', 'true');
    await expect(detalle.getByRole('heading', { name: 'Grifo G-04' })).toBeVisible();
  });

  test('el CI dibuja el área de un sector', async ({ page }) => {
    await abrirDemoEn(page, 30);
    await pestana(page, 'Mapa').click();
    await page.locator('[data-sel="sector:s-d"] polygon').click();
    await page.getByRole('button', { name: 'Dibujar el área de nuevo' }).click();

    const mapa = page.getByRole('application');
    const caja = (await mapa.boundingBox())!;
    const terminar = page.getByRole('button', { name: 'Terminar el área' });
    for (const [x, y] of [
      [0.1, 0.3],
      [0.3, 0.3],
      [0.3, 0.8],
    ]) {
      await expect(terminar).toBeDisabled();
      await page.mouse.click(caja.x + caja.width * x!, caja.y + caja.height * y!);
    }
    await terminar.click();

    await pestana(page, 'Bitácora').click();
    await expect(
      page.getByRole('tabpanel').getByText('Se dibuja el área del sector Abastecimiento'),
    ).toBeVisible();
  });

  test('el CI marca instalaciones del SCI con su sigla', async ({ page }) => {
    await abrirDemoEn(page, 30);
    await pestana(page, 'Mapa').click();
    const detalle = page.getByRole('complementary', { name: 'Detalle del mapa' });
    const formulario = page.locator('form', { hasText: 'Marcar un punto' });
    // El formulario queda bajo el mapa: al usarlo la página se desplaza, así que la posición
    // del mapa se mide justo antes de tocarlo.
    const tocarMapa = async (x: number, y: number) => {
      const mapa = page.getByRole('application');
      await mapa.scrollIntoViewIfNeeded();
      const caja = (await mapa.boundingBox())!;
      await page.mouse.click(caja.x + caja.width * x, caja.y + caja.height * y);
    };

    // El Área de Espera ya existe: hay una por incidente, así que marcarla de nuevo la mueve.
    await formulario.getByLabel('Qué marcar').selectOption('area_espera');
    await expect(formulario.getByText(/Ya está en el mapa/)).toBeVisible();
    await formulario.getByRole('button', { name: 'Mover en el mapa' }).click();
    await tocarMapa(0.12, 0.7);
    await expect(detalle.getByRole('heading', { name: 'Área de Espera (E)' })).toBeVisible();
    await detalle.getByRole('button', { name: 'Cerrar' }).click();

    // Los helipuntos pueden ser varios y se numeran.
    for (const [x, nombre] of [
      [0.5, 'Helipunto H1'],
      [0.62, 'Helipunto H2'],
    ] as const) {
      await formulario.getByLabel('Qué marcar').selectOption('helipunto');
      await formulario.getByRole('button', { name: 'Marcar en el mapa' }).click();
      await tocarMapa(x, 0.72);
      await expect(detalle.getByRole('heading', { name: nombre })).toBeVisible();
      await detalle.getByRole('button', { name: 'Cerrar' }).click();
    }
    await expect(page.locator('[data-sel^="punto:"]', { hasText: 'H2' })).toBeVisible();

    await pestana(page, 'Bitácora').click();
    const registros = page.getByRole('tabpanel');
    await expect(registros.getByText('Se mueve el Área de Espera (E) en el mapa')).toBeVisible();
    await expect(registros.getByText('Se marca el helipunto H2 en el mapa')).toBeVisible();
  });

  test('el mapa se usa en un celular @celular', async ({ page }) => {
    await abrirDemoEn(page, 60);
    await pestana(page, 'Mapa').click();
    await page.locator('[data-sel="unidad:u-b1"]').click();
    await expect(
      page
        .getByRole('complementary', { name: 'Detalle del mapa' })
        .getByRole('heading', { name: 'B-1' }),
    ).toBeVisible();
  });
});
