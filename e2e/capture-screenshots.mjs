import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_DIR = resolve(ROOT, 'docs', 'evidencias', 'screenshots');
const BASE_URL = process.env.BASE_URL ?? `http://localhost:${process.env.APP_PORT ?? '8000'}`;
const importIds = process.argv.slice(2);

const targets = [
  { name: 'produtos', path: '/produtos', heading: 'Produtos' },
  { name: 'fornecedores', path: '/fornecedores', heading: 'Fornecedores' },
  { name: 'importacoes', path: '/importacoes', heading: 'Importações' },
  { name: 'historico', path: '/historico', heading: 'Histórico de preços' },
];

for (const importId of importIds) {
  const summary = await fetch(`${BASE_URL}/api/imports/${importId}`).then(
    (response) => response.json(),
  );
  const slug = `${summary.file_name.replace(/\.pdf$/i, '')}-${summary.status.toLowerCase()}`;
  targets.push({
    name: `importacao-${slug}`,
    path: `/importacoes/${importId}`,
    heading: 'Importação',
  });
}

mkdirSync(OUTPUT_DIR, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

for (const target of targets) {
  await page.goto(`${BASE_URL}${target.path}`);
  await page
    .getByRole('heading', { name: target.heading, exact: true })
    .waitFor();
  await page.waitForLoadState('networkidle');
  const file = resolve(OUTPUT_DIR, `${target.name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log(`saved ${file}`);
}

await browser.close();
