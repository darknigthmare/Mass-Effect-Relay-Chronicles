// Public controls on the Vite server. All assertions use the original catalogue
// as an independent oracle for the data actually presented by the UI.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { SAVE_KEY, decodeSave } from '../src/state.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4335/';
const dir = process.env.CUT_QA_DIR || 'test-results/lot35-coupes';
const catalogue = JSON.parse(await readFile(new URL('../docs/universe/catalogs/CUT.json', import.meta.url)));
const cases = catalogue.entries.filter((e) => e.id.startsWith('CUT-CASE-'));
assert.equal(cases.length, 31);
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
// Concurrent edits on the shared Vite server must not replace the page mid-run.
await page.routeWebSocket(/\/\?token=/, () => {});
page.setDefaultTimeout(60000);
const result = { url, browser: browser.version(), errors: [], checks: [], views: [], cases: [] };
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const check = (name) => {
  result.checks.push(name);
  console.log(name);
};
page.on('pageerror', (error) => result.errors.push(error.message));
page.on('console', (entry) => {
  if (entry.type() === 'error') result.errors.push(entry.text());
});
const on = (selector) => page.locator(selector);
const action = (name) => on(`[data-do="${name}"]`);
const witness = () => page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);
const search = on('#production-search');
const article = on('[data-production-record]');
const card = on('[data-cut-case]');
const urls = async (node) => node.locator('a').evaluateAll((links) => links.map((a) => [a.href, a.rel, a.target]));
const link = (source) => [source.url, 'noopener noreferrer', '_blank'];

async function shot(name) {
  await card.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const clipped = await on('.screen-body').evaluate((body) =>
    [
      body,
      ...body.querySelectorAll(
        '.production-detail, .production-detail *, .production-records, .production-records button',
      ),
    ]
      .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 2)
      .map((el) => [el.tagName, el.className, el.scrollWidth - el.clientWidth]),
  );
  const image = await page.screenshot({ path: join(dir, name + '.png'), animations: 'disabled' });
  result.views.push({ name, ...page.viewportSize(), sha256: hash(image), clipped });
  assert.deepEqual(clipped, [], name);
}

async function inspect(entry, qa = false) {
  const id = qa ? entry.id.replace('CASE', 'QA') : entry.id;
  await search.fill(id);
  await on(`[data-production-record="${id}"]`).waitFor();
  assert.equal(await card.getAttribute('data-cut-case'), entry.id);
  const source = catalogue.sources.find((s) => s.id === entry.sourceIds[0]);
  const label = await card.locator('[data-cut-label]').innerText();
  const limit = await card.locator('[data-cut-limit]').innerText();
  const locator = await card.locator('[data-cut-locator]').innerText();
  assert.ok(label && limit && locator);
  assert.equal(await card.locator('[data-cut-proposal]').innerText(), entry.adaptation);
  assert.match(await card.innerText(), /Proposition du projet · non officielle/i);
  assert.match(
    await card.locator('[data-cut-version]').innerText(),
    /Campagne de référence · ME1[\s\S]*Aucune variante active/i,
  );
  assert.equal(
    await article.locator('[data-production-record-nature]').innerText(),
    qa ? 'Extrapolation' : entry.nature,
  );
  assert.match(await article.locator('[data-production-archive-scope]').innerText(), /hors de la continuité publiée/);
  assert.doesNotMatch(await article.innerText(), /Activation facultative/);
  assert.equal(await article.locator('[data-do]').count(), 0);
  assert.deepEqual(await urls(article), [link(source), link(source)]);
  if (!qa && !result.cases.some((item) => item.id === id))
    result.cases.push({ id, source: source.id, label, locator, limit });
}

try {
  // Block the documentary JS at the network boundary until after saving ME1.
  const modules = /\/src\/(?:continuation-catalogue|cut-archive)\.js(?:\?|$)/;
  let attempted = 0;
  await page.route(modules, (route) => {
    attempted++;
    return route.abort();
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.evaluate(() => '__RELAY_TEST__' in window), false);
  await action('title-settings').click();
  await on('#completion-quality').selectOption('economy');
  await action('close').click();
  await action('new').click();
  await on('#commander-name').fill('Archiviste');
  await action('begin').click();
  await on('.dialogue [data-do="dialogue-choice"]').first().click();
  await action('pause').click();
  await action('quit').click();
  const campaign = await witness();
  assert.ok(campaign && decodeSave(campaign));
  assert.equal(attempted, 0);
  result.saveSha256 = hash(campaign);
  check('Nouvelle partie, premier choix et sauvegarde ME1 avec le module des archives bloqué.');
  await page.unroute(modules);
  await action('production-catalogue').click();
  await on('#production-work').selectOption('CUT');
  for (const entry of cases) {
    await inspect(entry);
    if (entry.id === 'CUT-CASE-MISERY') await shot('coupes-misery');
    await inspect(entry, true);
  }
  check('31 dossiers et 31 contrôles associés, classement, renvoi HTTPS, réserves et proposition exacte.');
  for (const id of ['CUT-CNT-SCOPE', 'CUT-CNT-FLAGS']) {
    await search.fill(id);
    await on(`[data-production-record="${id}"]`).waitFor();
    assert.match(await article.locator('[data-cut-version]').innerText(), /Aucune variante active/);
  }
  await search.fill('KARPysHYn');
  assert.equal(await action('production-record').count(), 2);
  await on('[data-do="production-record"][data-id="CUT-QA-DARK"]').press('Enter');
  await on('[data-production-record="CUT-QA-DARK"]').waitFor();
  await search.fill('concept abandonne');
  assert.equal(await action('production-record').count(), 4);
  check('Version visible, recherche par auteur et nature, sélection clavier du contrôle lié.');
  await page.setViewportSize({ width: 390, height: 844 });
  await inspect(cases.find((e) => e.id === 'CUT-CASE-CHANDANA'));
  await shot('coupes-chandana');
  await page.setViewportSize({ width: 360, height: 850 });
  await inspect(cases.find((e) => e.id === 'CUT-CASE-PINNACLE'));
  await shot('coupes-pinnacle');
  check('Fiches sur ordinateur et mobile, sans débordement horizontal.');
  await page.setViewportSize({ width: 1440, height: 960 });
  await action('production-back').click();
  await action('credits').click();
  await on('#production-source-work').selectOption('CUT');
  const credits = on('[data-production-credits]');
  assert.match(await credits.innerText(), /Adaptation de fan indépendante et non officielle/);
  assert.match(await credits.locator('[data-cut-version]').innerText(), /hors de l’histoire publiée/);
  assert.deepEqual(await urls(credits), catalogue.sources.map(link));
  assert.equal(await credits.locator('[data-cut-alert]').count(), 7);
  await action('production-back').click();
  await action('chronicles').click();
  await on('#chronicle-media').selectOption('CUT');
  assert.ok(await on('#chronicle-period').isDisabled());
  assert.equal(await action('chronicle-battle').count(), 0);
  await action('chronicle-back').click();
  assert.equal(await witness(), campaign);
  check(
    'Crédits, 12 sources et 7 réserves, période désactivée, aucun combat et sauvegarde inchangée octet pour octet.',
  );
  await action('continue').click();
  await on('#hud:not(.hidden)').waitFor();
  await on('#transition.active').waitFor({ state: 'hidden' });
  await page.keyboard.press('j');
  for (const tab of ['missions', 'assignments', 'reports', 'progress']) {
    await on(`[data-do="journal-tab"][data-id="${tab}"]`).click();
    const text = await on('.screen-body').innerText();
    assert.doesNotMatch(text, /CUT-(CASE|QA)-/);
    for (const entry of cases) assert.equal(text.includes(entry.adaptation), false, entry.id);
  }
  await page.keyboard.press('Escape');
  await action('pause').click();
  const [download] = await Promise.all([page.waitForEvent('download'), action('export').click()]);
  const save = decodeSave(await readFile(await download.path(), 'utf8'));
  assert.ok(save);
  assert.doesNotMatch(JSON.stringify(save), /CUT-(CASE|QA)-/);
  check('Reprise en jeu, quatre vues du journal et export sans dossier CUT.');
  assert.equal(result.cases.length, 31);
  assert.deepEqual(result.errors, []);
  result.passed = true;
} finally {
  await writeFile(join(dir, 'coupes-browser.json'), JSON.stringify(result, null, 2) + '\n');
  await browser.close();
}
