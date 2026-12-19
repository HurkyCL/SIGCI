import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/**
 * Genera las capturas del manual, del README y de la página de inicio en public/manual.
 * Uso: `pnpm build && pnpm capturas`. No es parte de las pruebas del CI.
 */
export default defineConfig({
  ...base,
  testDir: './capturas',
  retries: 0,
  reporter: 'list',
  projects: [{ name: 'capturas' }],
});
