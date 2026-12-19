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
  await expect(page.getByText(/no se pudo aplicar|no se pudieron aplicar/)).toHaveCount(0);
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
  await expect(capturas).toHaveCount(9);
  for (const img of await capturas.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((e) => (e as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }
});
