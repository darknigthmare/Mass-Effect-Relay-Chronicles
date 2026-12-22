import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SAVE_KEY, newGame, encodeSave } from '../src/state.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4229/';
const dir = process.env.LOT29_QA_DIR || 'test-results/lot29';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1366, height: 910 }, hasTouch: true });
page.setDefaultTimeout(80000);
const report = { browser: browser.version(), url, checks: [], views: [], files: [], errors: [], passed: false };
const pass = (msg) => {
  console.log(msg);
  report.checks.push(msg);
};
const requests = [];
page.on('pageerror', (error) => report.errors.push(error.message));
page.on('response', (r) => {
  const path = new URL(r.url()).pathname;
  if (r.status() >= 400 && !path.endsWith('/favicon.ico')) report.errors.push(r.status() + ' ' + path);
  if (r.status() === 200 && /^\/assets\/[^/]+\.(?:js|css)$/.test(path))
    requests.push(
      r
        .body()
        .then((body) => report.files.push({ path, sha256: createHash('sha256').update(body).digest('hex') }))
        .catch((e) => report.errors.push(e.message)),
    );
});
const root = page.locator('[data-library-directory]');
const $ = (selector) => root.locator(selector);
const row = (id) => $(`[data-do="library-entry"][data-id="${id}"]`);
const active = () => root.locator('[aria-pressed=true]').getAttribute('data-id');
const click = async (id) => {
  await row(id).press('Enter');
  assert.equal(await active(), id);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.id), id);
};
const filter = async (key, value) => {
  const id = 'ld-' + key;
  await $('#' + id).selectOption(value);
  assert.equal(await page.evaluate(() => document.activeElement.id), id);
  assert.equal(await $('#' + id).inputValue(), value);
};
const save = () => page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);
async function capture(name) {
  await $('.ld-panels').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const clipped = await root.evaluate((el) =>
    [el, ...el.querySelectorAll('.ld-panels,.ld-filters,nav,button,article,dd,select,a')]
      .filter((n) => n.clientWidth && n.scrollWidth > n.clientWidth + 2)
      .map((n) => [n.className, n.textContent.slice(0, 40), n.scrollWidth - n.clientWidth]),
  );
  report.views.push({ name, ...page.viewportSize(), clipped });
  await page.screenshot({ path: join(dir, name + '.png'), animations: 'disabled' });
  assert.deepEqual(clipped, []);
}
try {
  const state = newGame({ name: 'Archives', origin: 'colonist', classId: 'sentinel', difficulty: 'story' });
  const snapshot = encodeSave(state);
  await page.addInitScript(([key, bytes]) => localStorage.setItem(key, bytes), [SAVE_KEY, snapshot]);
  await page.goto(url, { waitUntil: 'networkidle' });
  assert.equal(await page.evaluate(() => Object.hasOwn(window, '__RELAY_TEST__')), false);
  assert.equal(await save(), snapshot);
  await page.locator('[data-do="chronicles"]').first().press('Enter');
  await page.locator('#chronicle-media').selectOption('LIB');
  await page.locator('[data-do="universe-tab"][data-id="reading"]').press('Enter');
  await $('summary').press('Enter');
  await $('#ld-order').waitFor();
  assert.equal(await $('[data-do="library-entry"]').count(), 10);
  const original = await $('[data-do="library-entry"]').evaluateAll((els) => els.map((el) => el.dataset.id));
  await filter('order', 'publication');
  assert.deepEqual(await $('[data-do="library-entry"]').evaluateAll((els) => els.map((el) => el.dataset.id)), [
    'RED',
    'EVO',
    'INV',
    'HOM',
    'FOU',
    'INC',
    'INQ',
    'HWB',
    'CON',
    'BLA',
  ]);
  await click('EVO');
  assert.match(await $('.ld-card').textContent(), /19\/01\/2011/);
  assert.ok((await $('[data-ld-bonus]').count()) > 0);
  assert.match(await $('.ld-card').textContent(), /Fabrication du volume relié/);
  assert.equal(await $('[data-ld-source="EVO-S-AUTHOR1"]').count(), 1);
  await capture('repertoire');
  pass(
    'Les dix récits sont classés par édition. Le fascicule et les crédits, la tranche, le marque-page et les bonus du volume sont distincts.',
  );
  await filter('volume', '2');
  assert.ok((await $('.ld-book').textContent()).startsWith('2'));
  await filter('volume', 'all');
  await filter('section', 'people');
  await click('RED-ACT-ARIA');
  assert.equal(await $('[data-ld-record]').count(), 3);
  await capture('personnages');
  await filter('section', 'worlds');
  await click('RED-WRL-OMEGA');
  assert.equal(await $('[data-ld-record]').count(), 5);
  assert.match(await $('.ld-files').textContent(), /Cadre du récit/);
  await filter('section', 'enemies');
  await click('RED-EN-SUNS');
  assert.equal(await $('[data-ld-record]').count(), 2);
  pass(
    'Trois rôles locaux, cinq fiches de lieu, deux occurrences d’un même adversaire et leur contexte restent distincts.',
  );
  await filter('section', 'powers');
  await filter('nature', 'Établi');
  assert.equal(await $('[data-ld-record]').count(), 0);
  await filter('nature', 'Extrapolation');
  assert.equal(await $('[data-do="library-entry"]').count(), 10);
  await filter('section', 'dialogues');
  assert.match(await $('.ld-files').textContent(), /Adaptation de dialogue/);
  await filter('nature', 'all');
  await filter('section', 'lore');
  await filter('nature', 'À vérifier');
  assert.equal(await row('EVO-SC-MONOLITH-REF').count(), 0);
  await filter('nature', 'Établi');
  await click('EVO-SC-MONOLITH-REF');
  assert.match(await $('.ld-files').textContent(), /John Jackson Miller/);
  assert.match(await $('.ld-files').textContent(), /Evolution #1/);
  assert.match(await $('[data-ld-source="EVO-S-AUTHOR1"]').getAttribute('href'), /^https:\/\/farawaypress\.com\//);
  pass(
    'Faits, données à vérifier, dialogues et pouvoirs proposés sont filtrés. La notice de l’Arca Monolith renvoie au commentaire du premier numéro.',
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 360, height: 800 });
  await click('EVO-SC-MONOLITH-REF');
  assert.equal(await $('.ld-card').evaluate((el) => getComputedStyle(el).animationName), 'none');
  assert.deepEqual(
    await $('[aria-pressed=true]').evaluate((el) => [
      getComputedStyle(el).borderLeftWidth,
      getComputedStyle(el.querySelector('strong')).textDecorationLine,
    ]),
    ['2px', 'underline'],
  );
  await capture('notice-mobile');
  await $('[data-do="library-owner"]').first().tap();
  assert.deepEqual(await page.evaluate(() => [document.activeElement.dataset.do, document.activeElement.dataset.id]), [
    'comic-library-open',
    'EVO',
  ]);
  await $('[data-do="library-reset"]').tap();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'ld-volume');
  assert.deepEqual(await $('[data-do="library-entry"]').evaluateAll((els) => els.map((el) => el.dataset.id)), original);
  await capture('sommaire-mobile');
  pass(
    'En mouvement réduit, bordure et soulignement restent visibles. Le renvoi tactile atteint le bon récit, puis le retour restitue le sommaire et le focus.',
  );
  await $('summary').press('Enter');
  assert.equal(await root.evaluate((el) => el.open), false);
  assert.equal(await save(), snapshot);
  await Promise.all(requests);
  assert.deepEqual(report.errors, []);
  pass('La sauvegarde ME1 reste identique octet par octet, sans erreur Chromium ni accès de test du jeu.');
  report.passed = true;
} finally {
  report.files.sort((a, b) => a.path.localeCompare(b.path));
  await writeFile(join(dir, 'directory.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
