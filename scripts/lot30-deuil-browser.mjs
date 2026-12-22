import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { dispatchFixture, finishForDispatch } from '../tests/helpers/ship-dispatch.js';
import { decodeSave, encodeSave, SAVE_KEY, travelCampaign } from '../src/state.js';

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4460/');
const out = process.env.LOT30_DISPATCH_DIR || 'test-results/lot30-deuil';
const build = process.env.LOT30_DISPATCH_BUILD || 'dist';
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 800, height: 600 }, acceptDownloads: true });
page.setDefaultTimeout(160000);
const report = {
  passed: false,
  errors: [],
  criteria: [],
  captures: [],
  served: {},
  journeys: [],
  checks: [],
  baseCommit: '816ce2368c714c0ab3fc8b2091c97c766b5f7628',
  generatedAt: new Date().toISOString(),
  browser: browser.version(),
  url: url.href,
  scope:
    'Campagne ME1, compilation Vite sans accès de test. États de départ et progression intermédiaire par transactions natives. Choix de dialogue et trajets vers la Citadelle par commandes publiques. Bulletin textuel, son désactivé. Écran étroit simulé.',
};
const pending = [];
page.on('pageerror', (error) => report.errors.push(error.message));
page.on('response', (res) => {
  const u = new URL(res.url());
  if (u.origin !== url.origin) return;
  if (res.status() >= 400 && !u.pathname.endsWith('/favicon.ico')) report.errors.push(res.url() + ' ' + res.status());
  const path = u.pathname === '/' ? 'index.html' : u.pathname.slice(1);
  if (res.status() !== 200 || !/\.(js|html|css)$/.test(path)) return;
  pending.push(
    Promise.all([res.body(), readFile(resolve(build, path))])
      .then(([served, file]) => {
        assert.equal(sha(served), sha(file), path);
        report.served[path] = sha(served);
      })
      .catch((e) => report.errors.push(e.message)),
  );
});
const action = (key, id) => page.locator(`[data-do="${key}"]` + (id ? `[data-id="${id}"]` : '')).first();
const button = (id) => page.locator(`.dialogue[data-conversation-id="ship-dispatch"] [data-reply-id="${id}"]`);
const entry = page.locator('.dialogue[data-conversation-id="ship-dispatch"]');
const speaker = () => entry.locator('.speaker').textContent();
const phrase = () => entry.locator('.dialogue-text').textContent();
const pass = (name) => {
  report.checks.push(name);
  console.log(name);
};
const ready = async () => {
  await page.locator('#hud:not(.hidden) .location').waitFor();
  await page.locator('#transition.active,#overlay .screen,#overlay .dialogue').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => Object.hasOwn(window, '__RELAY_TEST__')), false);
};
const save = async () => decodeSave(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));
async function capture(name) {
  const file = name + '.png',
    bytes = await page.screenshot({ path: resolve(out, file), animations: 'disabled' });
  report.captures.push({ file, sha256: sha(bytes), viewport: page.viewportSize() });
}
async function load(state, first = false) {
  if (!first) {
    await ready();
    await page.keyboard.press('Escape');
    await action('quit').press('Enter');
  }
  const buffer = Buffer.from(encodeSave(state));
  assert.ok(decodeSave(buffer.toString()));
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), action('import').click()]);
  await picker.setFiles({ name: 'passerelle.json', mimeType: 'application/json', buffer });
  await ready();
  report.journeys.push({ import: sha(buffer), completed: state.completed, party: state.party });
}
async function open() {
  await page.keyboard.press('KeyC');
  await action('ship-dispatch').press('Enter');
  await button('memorial').waitFor();
}
async function exit() {
  await button('exit').press('Enter');
  await action('ship-dispatch').waitFor();
  await action('close').press('Enter');
  await ready();
}
async function depart() {
  await page.keyboard.press('KeyG');
  await page.locator('.planet-dot[data-id="citadel"]').press('Enter');
  await action('travel', 'citadel').press('Enter');
  console.log('Départ vers la Citadelle.');
  await ready();
}
try {
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  await action('title-settings').press('Enter');
  await page.locator('#completion-quality').selectOption('economy');
  await action('close').press('Enter');
  const first = dispatchFixture();
  await load(first, true);
  console.log('Import après Virmire.');
  await open();
  await button('memorial').press('Enter');
  assert.match(await speaker(), /Ashley/);
  assert.doesNotMatch(await phrase(), /Kaidan/);
  await button('menu').press('Enter');
  assert.deepEqual((await save()).shipDispatch, first.shipDispatch);
  await button('memorial').press('Enter');
  await button('letter').press('Enter');
  assert.match(await phrase(), /mots/);
  assert.equal((await save()).shipDispatch.memorial.reply, 'letter');
  await button('menu').press('Enter');
  await button('council').press('Enter');
  assert.match(await phrase(), /Féros/);
  assert.doesNotMatch(await phrase(), /Novéria/);
  await button('support').press('Enter');
  assert.match(await phrase(), /Novéria/);
  await capture('liaison');
  await button('hang-up').press('Enter');
  assert.equal(await speaker(), 'Shepard');
  assert.match(await phrase(), /sans renfort/);
  await exit();
  pass('Retour sans engagement, lettre à la famille, dossier incomplet et réaction de Shepard au refus.');
  const completed = await save();
  assert.deepEqual(completed.party, first.party);
  assert.deepEqual(completed.inventory, first.inventory);
  assert.equal(completed.shipDispatch.reports.length, 1);
  finishForDispatch(completed, 'noveria', 'release');
  await load(completed);
  console.log('Dossier complété.');
  await page.setViewportSize({ width: 390, height: 844 });
  await open();
  await button('memorial').press('Enter');
  assert.equal(await button('letter').count(), 0);
  assert.match(await phrase(), /mots/);
  await button('menu').press('Enter');
  await button('council').press('Enter');
  assert.match(await phrase(), /reine épargnée/);
  await button('objection').press('Enter');
  assert.match(await phrase(), /trois rapports/);
  assert.ok(await entry.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await capture('complement');
  await exit();
  assert.equal((await save()).shipDispatch.reports.length, 2);
  pass('La reprise conserve la lettre. Après Novéria, un complément distinct tient compte des trois enquêtes.');
  report.criteria.push({
    id: 'DIA-conseil-apres-virmire',
    passed: true,
    observed:
      'Deux rapports joués dans le même parcours avant et après Novéria. Le Conseil réclame d’abord le dossier absent puis se prononce sur les trois enquêtes. Frustration de Shepard visible.',
  });
  await page.setViewportSize({ width: 800, height: 600 });
  await load(dispatchFixture({ survivor: 'kaidan', pending: 'therum' }));
  await open();
  await button('memorial').press('Enter');
  assert.match(await speaker(), /Kaidan/);
  assert.doesNotMatch(await phrase(), /Ashley/);
  await button('together').press('Enter');
  assert.match(await phrase(), /tasse/);
  await exit();
  pass('Les deux survivants peuvent s’exprimer au retour. Le disparu n’est jamais proposé comme interlocuteur.');
  report.criteria.push({
    id: 'DIA-apres-virmire',
    passed: true,
    observed:
      'Deux extractions alternatives et deux réponses distinctes, relecture et refus d’une nouvelle décision après import. Groupe et inventaire conservés.',
  });
  await depart();
  const lift = page.locator('#exploration-banter[data-banter-id="lift:virmire"]:not(.hidden)');
  await lift.waitFor();
  assert.equal(await lift.locator('p').count(), 2);
  assert.match(await lift.textContent(), /Ascenseur/);
  assert.doesNotMatch(await lift.textContent(), /Ashley/);
  await capture('ascenseur');
  const arrived = await save();
  assert.deepEqual(arrived.shipDispatch.bulletins, ['virmire']);
  assert.equal(arrived.settings.sound, false);
  assert.equal(arrived.zone, 'citadel');
  assert.ok(travelCampaign(arrived, 'normandy').ok);
  await load(arrived);
  await depart();
  await page.waitForTimeout(1100);
  assert.equal(await lift.count(), 0);
  assert.deepEqual((await save()).shipDispatch.bulletins, ['virmire']);
  pass('Deux arrivées réelles à la Citadelle séparées par une reprise produisent une seule annonce sans son.');
  report.criteria.push({
    id: 'DIA-annonce-d-ascenseur',
    passed: true,
    observed:
      'Actualité et réplique sur le canal unique de sous-titres. Le trajet rejoué après import ne répète pas le bulletin. Aucun son dédié.',
  });
  await Promise.all(pending);
  assert.deepEqual(report.errors, []);
  assert.ok(report.served['index.html']);
  report.passed = true;
} catch (error) {
  report.errors.push(String(error.stack));
  await capture('failure').catch(() => {});
  throw error;
} finally {
  await writeFile(resolve(out, 'deuil.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
