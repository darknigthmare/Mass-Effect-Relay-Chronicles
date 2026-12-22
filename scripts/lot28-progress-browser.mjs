// Public UI only, no access to private game state. Requires a local Vite server.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { newGame, encodeSave, decodeSave } from '../src/state.js';
import { UNIVERSE_WORKS, UNIVERSE_RECORDS } from '../src/universe-data.js';
import { countProduction, productionRate, PRODUCTION_CATEGORIES } from '../src/production-progress.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4208/';
const dir = process.env.PROGRESS_QA_DIR || 'test-results/lot28-release';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, acceptDownloads: true });
page.setDefaultTimeout(35000);
const result = { url, browser: browser.version(), checks: [], errors: [], views: [], passed: false };
const check = (name) => {
  result.checks.push(name);
  console.log(name);
};
page.on('pageerror', (e) => result.errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) result.errors.push(r.status() + ' ' + r.url());
});
page.on('console', (m) => {
  if (m.type() === 'error' && !m.location().url?.endsWith('/favicon.ico')) result.errors.push(m.text());
});
const on = (selector) => page.locator(selector).first();
const button = (action, id) => on(`[data-do="${action}"]${id ? `[data-id="${id}"]` : ''}`);
const count = async (size) =>
  assert.ok((await on('[data-production-count]').textContent()).startsWith(size + ' fiche'));
async function shot(name) {
  const size = page.viewportSize();
  const clipped = await on('.screen-body').evaluate((el) =>
    [
      el,
      ...el.querySelectorAll('button, input, select, table, td, [data-production-progress], [data-journal-progress]'),
    ]
      .filter((node) => node.clientWidth && node.scrollWidth > node.clientWidth + 2)
      .map((node) => [node.tagName, node.className, node.scrollWidth - node.clientWidth]),
  );
  await page.screenshot({ path: join(dir, name + '.png'), animations: 'disabled' });
  result.views.push({ name, ...size, clipped });
  assert.deepEqual(clipped, [], name);
}
async function exported() {
  const [download] = await Promise.all([page.waitForEvent('download'), button('export').click()]);
  const value = decodeSave(await readFile(await download.path(), 'utf8'));
  assert.ok(value);
  delete value.playedSeconds;
  return value;
}
async function ready() {
  await on('#hud:not(.hidden)').waitFor();
  await on('#transition.active').waitFor({ state: 'hidden' });
  await on('#overlay .screen, #overlay .dialogue').waitFor({ state: 'hidden' });
}
async function pause() {
  await ready();
  await page.keyboard.press('Escape');
  await on('.pause-screen').waitFor();
}
const overall = countProduction(UNIVERSE_RECORDS);
try {
  await page.goto(url, { waitUntil: 'networkidle' });
  assert.equal(await page.evaluate(() => Object.hasOwn(window, '__RELAY_TEST__')), false);
  await button('production-catalogue').click();
  await on('[data-production-progress]').waitFor();
  assert.ok((await on('.production-validation').textContent()).includes(productionRate(overall)));
  await count(overall.total);
  await shot('registre');
  check('Total et taux dès le titre sans mode QA');
  for (const [kind, entries] of [
    ['work', UNIVERSE_WORKS.map((work) => work.id)],
    ['category', Object.keys(PRODUCTION_CATEGORIES)],
  ]) {
    await on(`[data-production-breakdown="${kind}"] summary`).click();
    assert.deepEqual(
      await page.locator(`[data-do="production-${kind}"]`).evaluateAll((els) => els.map((el) => el.dataset.id)),
      entries,
    );
    const key = kind === 'work' ? 'ME1' : 'main_quests';
    if (kind === 'work') await shot('catalogues');
    await button('production-' + kind, key).press('Enter');
    assert.equal(await on('#production-' + kind).inputValue(), key);
    await count(UNIVERSE_RECORDS.filter((r) => (kind === 'work' ? r.catalogWorkId : r.category) === key).length);
  }
  check('Ventilations complètes, raccourcis clavier par catalogue et catégorie');
  for (const [title, status] of [
    ['En route vers 100 %', 'open'],
    ['À 100 %', 'Validé'],
  ]) {
    const panel = page.locator('details[data-production-breakdown="track"]').filter({ hasText: title });
    await panel.locator('summary').click();
    const first = panel.locator('button').first();
    const [work, category] = (await first.getAttribute('data-id')).split('/');
    await first.press('Enter');
    assert.equal(await on('#production-work').inputValue(), work);
    assert.equal(await on('#production-category').inputValue(), category);
    assert.equal(await on('#production-status').inputValue(), status);
    await count(
      UNIVERSE_RECORDS.filter(
        (r) => r.catalogWorkId === work && r.category === category && (r.status === 'Validé') === (status === 'Validé'),
      ).length,
    );
  }
  check('Raccourcis des domaines les plus avancés et des domaines validés');
  for (const id of ['P2', 'P1', 'P0']) {
    await button('production-priority', id).click();
    await count(overall.priorities[id].open);
    assert.equal(await on('#production-status').inputValue(), 'open');
    assert.equal(await on('#production-priority').inputValue(), id);
    assert.ok((await on('[data-production-selection]').textContent()).includes(productionRate(overall.priorities[id])));
  }
  await on('#production-work').selectOption('ME1');
  await on('#production-category').selectOption('main_quests');
  await count(0);
  await on('#production-status').selectOption('Validé');
  await count(63);
  await on('#production-search').fill('ENC-noveria-1');
  await count(1);
  assert.equal(await on('[data-production-record]').getAttribute('data-production-record'), 'ENC-noveria-1');
  await on('#production-search').fill('route-de-noveria');
  await count(1);
  assert.equal(await on('[data-production-record]').getAttribute('data-production-record'), 'QST-route-de-noveria');
  const scope = await on('[data-production-selection]').textContent();
  await on('#production-status').selectOption('open');
  await count(0);
  assert.equal(await on('[data-production-selection]').textContent(), scope);
  await button('production-reset').click();
  await count(overall.total);
  assert.equal(await on('#production-search').inputValue(), '');
  check('Trois priorités, cinq filtres croisés, taux stable, zéro résultat et réinitialisation');
  await on('#production-search').fill('FÉROS');
  const matches = await on('[data-production-count]').textContent();
  assert.ok(!matches.startsWith('0 '));
  await on('#production-search').fill('feros');
  assert.equal(await on('[data-production-count]').textContent(), matches);
  await button('production-reset').click();
  await button('production-page', '1').click();
  assert.equal(await on('[data-production-record]').getAttribute('data-production-record'), UNIVERSE_RECORDS[12].id);
  await button('production-record', UNIVERSE_RECORDS[13].id).click();
  assert.equal(await on('[data-production-record-priority]').textContent(), UNIVERSE_RECORDS[13].priority);
  check('Accents, pagination et priorité dans le détail');
  await button('production-back').click();
  const fixture = newGame({ name: 'Bilan', origin: 'colonist', classId: 'sentinel', difficulty: 'story' });
  fixture.settings.sound = false;
  fixture.settings.reducedMotion = true;
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button('import').click()]);
  await chooser.setFiles({
    name: 'bilan.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encodeSave(fixture)),
  });
  await pause();
  const before = await exported();
  await page.setViewportSize({ width: 360, height: 800 });
  await button('production-catalogue').click();
  await on('[data-production-progress]').waitFor();
  await shot('registre-mobile');
  await on('[data-production-breakdown="category"] summary').click();
  await shot('categories-mobile');
  await button('production-category', 'systems').click();
  await button('production-back').click();
  await on('.pause-screen').waitFor();
  await page.keyboard.press('Escape');
  await ready();
  await page.keyboard.press('j');
  await button('journal-tab', 'progress').press('Enter');
  await on('[data-journal-progress]').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.dataset.id), 'progress');
  assert.match(await on('[data-progress-kind="quests"]').textContent(), /0 \/ 24/);
  await shot('journal-mobile');
  await page.setViewportSize({ width: 1440, height: 960 });
  await shot('journal');
  await page.keyboard.press('Escape');
  await pause();
  assert.deepEqual(await exported(), before);
  check('Registre depuis la pause, journal et focus sur petit écran, sauvegardes identiques hors temps joué');
  await page.keyboard.press('Escape');
  await ready();
  await button('squad').click();
  await on('[data-ship-exchanges]').scrollIntoViewIfNeeded();
  const unread = Number(await on('[data-ship-unread]').textContent());
  await shot('echanges');
  await button('ship-topic', 'kaidan').click();
  await on('[data-conversation-id="kaidan"][data-current-topic="implants"]').waitFor();
  await on('[data-reply-id="crew-directory"]').click();
  assert.equal(await button('ship-topic', 'kaidan').count(), 0);
  assert.equal(Number(await on('[data-ship-unread]').textContent()), unread - 1);
  await page.keyboard.press('Escape');
  await pause();
  const after = await exported();
  assert.deepEqual({ ...after, story: before.story }, before);
  assert.equal(after.story.heard.filter((id) => id === 'kaidan:implants').length, 1);
  check('Sujet inédit depuis le commando, retour direct et export sans effet sur le reste de la campagne');
  assert.deepEqual(result.errors, []);
  result.passed = true;
} finally {
  if (!result.passed) await page.screenshot({ path: join(dir, 'error-progress.png') }).catch(() => {});
  await writeFile(join(dir, 'progress-browser.json'), JSON.stringify(result, null, 2) + '\n');
  await browser.close();
}
