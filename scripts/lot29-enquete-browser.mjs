import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';
import { chronicleStorageKey, decodeChronicle } from '../src/chronicles.js';
import { SAVE_KEY } from '../src/state.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4416/';
const build = process.env.INQUIRY_BUILD || '/tmp/lot29-enquete/build';
const output = process.env.INQUIRY_REPORT || 'test-results/lot29-enquete/report.json';
const images = process.env.INQUIRY_CAPTURES || 'test-results/lot29-enquete';
const hash = value => createHash('sha256').update(value).digest('hex');
const context = { mediaId: 'INQ', periodId: 'inq' };
const id = 'inq-bureau-des-constats';
const key = chronicleStorageKey(context);
const row = JSON.parse(await readFile('docs/universe/catalogs/INQ.json')).entries.find(e => e.id === 'INQ-SC-OFFICE-MAIN');
const report = {
  id: row.id, description: row.description, acceptance: row.acceptance,
  baseCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  passed: false, context, field: id, routes: [], errors: [], captures: [], bundles: {},
  scope: 'Intervention originale. Deux parcours publics, reprise, export, lecture et saut. Aucun verdict sur le récit publié.',
};
await mkdir(images, { recursive: true });
await mkdir(dirname(output), { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
report.browser = browser.version();
const page = await browser.newPage({ viewport: { width: 1100, height: 760 }, acceptDownloads: true });
page.setDefaultTimeout(60000);
const pending = [];
page.on('pageerror', e => report.errors.push(e.message));
page.on('response', response => {
  const path = new URL(response.url()).pathname;
  if (path === '/favicon.ico') return;
  if (response.status() >= 400 || /^\/(src|@vite|@fs)\//.test(path)) report.errors.push(path);
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (response.status() !== 200 || !/\.(?:js|css|html)$/.test(file) || report.bundles[file]) return;
  pending.push(response.body().then(async bytes => {
    assert.equal(hash(bytes), hash(await readFile(join(build, file))), file);
    report.bundles[file] = hash(bytes);
  }).catch(e => report.errors.push(e.message)));
});
const action = (name, value, root = page) => root.locator(`[data-do="${name}"]${value ? `[data-id="${value}"]` : ''}`).first();
const paper = page.locator(`[data-comic-field="${id}"]`);
const click = (name, value) => action('comic-field-' + name, value, paper).click();
const raw = k => page.evaluate(key => localStorage.getItem(key), k);
const stored = async () => decodeChronicle(await raw(key));
const notes = () => paper.locator('[data-field-note]').allInnerTexts();
const team = () => paper.locator('[data-field-team]').innerText();
const baseline = ({ comicFields, ...rest }) => rest;
async function open() {
  await action('chronicles').click();
  await page.locator('#chronicle-media').selectOption('INQ');
  assert.equal(await page.locator('#chronicle-period').inputValue(), 'inq');
  await action('universe-tab', 'reading').click();
  await action('comic-field-open', id).click();
  await paper.waitFor();
  assert.equal(await page.evaluate(() => typeof window.__RELAY_TEST__), 'undefined');
}
async function capture(label) {
  const png = await page.screenshot({ path: join(images, label + '.png') });
  report.captures.push({ label, viewport: page.viewportSize(), sha256: hash(png) });
}
async function reload() {
  const saved = await raw(key);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await open();
  assert.equal(await raw(key), saved);
  return hash(saved);
}
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await action('title-settings').click();
  await page.locator('#completion-quality').selectOption('economy');
  await action('close').click();
  await action('new').click();
  await page.locator('#commander-name').fill('Enquête');
  await action('begin').click();
  await page.locator('.dialogue [data-do="dialogue-choice"]').first().click();
  await action('pause').click();
  await action('quit').click();
  const campaign = await raw(SAVE_KEY);
  assert.ok(campaign);
  report.campaignSha256 = hash(campaign);
  await open();
  let common;
  for (const distance of [false, true]) {
    if (distance) {
      await page.setViewportSize({ width: 320, height: 720 });
      await click('restart');
      const boxes = await paper.locator('[data-comic-node]').evaluateAll(nodes =>
        nodes.map(node => node.getBoundingClientRect().toJSON()));
      assert.equal(boxes.length, 7);
      for (const [i, a] of boxes.entries()) {
        assert.ok(a.width >= 24 && a.left >= 0 && a.right <= 320);
        for (const b of boxes.slice(i + 1))
          assert.ok(a.right <= b.left || b.right <= a.left || a.top >= b.bottom || b.top >= a.bottom);
      }
      report.narrowMap = { width: 320, separateMarkers: boxes.length, markerWidth: boxes[0].width };
      await page.setViewportSize({ width: 390, height: 844 });
    }
    const route = distance ? 'distance' : 'proximite';
    const finish = distance ? 'skip' : 'archive';
    const method = distance ? 'alcove' : 'guichet';
    assert.equal(await paper.getAttribute('data-field-phase'), 'plan');
    const crew = await team();
    await click('route', route);
    const initial = baseline(await stored());
    assert.ok(await action('comic-field-move', 'transmission').isDisabled());
    await click('work', 'entree');
    await click('move', 'registre');
    await click('work', 'registre');
    await click('move', 'bac');
    if (!distance) await click('optional');
    await click('work', 'bac');
    const early = await notes();
    assert.equal(early.length, distance ? 2 : 3);
    await click('move', method);
    await click('work', distance ? 'presence' : 'compte');
    await click('move', 'deposition');
    await paper.locator('.comic-field-replies').scrollIntoViewIfNeeded();
    await capture(route);
    const before = await raw(key);
    await click('work', 'imputer');
    await page.locator('.universe-feedback.error').waitFor();
    assert.equal(await raw(key), before);
    assert.deepEqual(await notes(), early);
    const checkpoint = await reload();
    assert.deepEqual(await notes(), early);
    assert.equal(await team(), crew);
    await click('work', 'reserver');
    await click('move', 'transmission');
    await click('work', 'transmission');
    assert.equal(await paper.getAttribute('data-field-phase'), 'summary');
    const acquired = await notes();
    assert.equal(acquired.length, distance ? 3 : 4);
    if (!distance) await paper.locator('.comic-summary summary').click();
    assert.equal(await paper.locator('[data-field-speaker]:visible').count(), distance ? 0 : 3);
    await click('finish', finish);
    assert.equal(await paper.getAttribute('data-field-phase'), 'resolved');
    const result = await paper.locator('[data-field-result] > p').innerText();
    assert.match(result, /reste à vérifier/);
    if (common) assert.deepEqual({ result, crew, required: acquired }, common);
    else common = { result, crew, required: acquired.slice(0, 3) };
    assert.deepEqual(await notes(), acquired);
    assert.equal(await team(), crew);
    const [download] = await Promise.all([
      page.waitForEvent('download'), action('chronicle-export', null, paper).click(),
    ]);
    const bytes = await readFile(await download.path());
    const final = await stored();
    assert.deepEqual(decodeChronicle(bytes.toString()), final);
    assert.deepEqual(baseline(final), initial);
    assert.deepEqual(final.comicFields[id], { route, position: 5, cleared: 6, extra: !distance, closed: true });
    await action('comic-briefing-open', 'inq-contre-signature', paper).click();
    await page.locator('[data-comic-briefing="inq-contre-signature"][data-comic-phase="select"]').waitFor();
    assert.deepEqual(await stored(), final);
    const resumed = await reload();
    assert.deepEqual(await notes(), acquired);
    assert.equal(await team(), crew);
    assert.equal(await paper.locator('[data-field-result] > p').innerText(), result);
    assert.equal(await raw(SAVE_KEY), campaign);
    assert.ok(await paper.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    report.routes.push({ route, finish, checkpoint, resumed, exportSha256: hash(bytes), crew, acquired, result,
      state: final.comicFields[id], reportOpened: true, campaignUnchanged: true });
    console.log(route, 'ok');
  }
  await Promise.all(pending);
  assert.ok(report.bundles['index.html'] && Object.keys(report.bundles).length > 2);
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.stack;
  await capture('failure').catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  await writeFile(output, JSON.stringify(report, null, 2) + '\n');
  console.log({ passed: report.passed, paths: report.routes.length, failure: report.failure });
}
