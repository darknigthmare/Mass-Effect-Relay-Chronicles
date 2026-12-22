// No private QA interface. Drive real controls and decode the saved chronicle
// and public export to compare the checkpoint before and after a full reload.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { chronicleStorageKey, decodeChronicle, getComicField } from '../src/chronicles.js';
import { SAVE_KEY } from '../src/state.js';

const focusOnly = process.env.COMIC_FIELD_FOCUS_ONLY === '1';
const url = process.env.GAME_URL || 'http://127.0.0.1:4318/';
const out = resolve(process.env.COMIC_FIELD_QA_DIR || 'test-results/comic-field-watch');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
const page = await browser.newPage({ viewport: { width: 720, height: 540 }, hasTouch: true, acceptDownloads: true });
page.setDefaultTimeout(180_000);
const report = { url, browser: browser.version(), checks: [], captures: [], errors: [], passed: false };
page.on('pageerror', (error) => report.errors.push(error.message));
page.on('response', (response) => {
  if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) report.errors.push(response.url());
});
const button = (name, id) => page.locator(`[data-do="${name}"]${id ? `[data-id="${id}"]` : ''}`);
const fieldButton = (name, id) => button('comic-field-' + name, id);
const use = async (name, id) => {
  const element = fieldButton(name, id);
  assert.ok(await element.isEnabled(), name + ' ' + id);
  await element.press('Enter');
};
const paper = page.locator('[data-comic-field]');
const risk = () => paper.locator('[data-field-risk]').getAttribute('data-field-risk');
const read = (key) => page.evaluate((key) => localStorage.getItem(key), key);
const stored = async (field) => decodeChronicle(await read(chronicleStorageKey(field.context)));
const progress = async (field) => (await stored(field)).comicFields[field.id];
const pass = (label) => {
  report.checks.push(label);
  console.log('PASS', label);
};

async function select(context) {
  await page.selectOption('#chronicle-media', context.mediaId);
  await page.selectOption('#chronicle-period', context.periodId);
  await button('universe-tab', 'reading').click();
}
async function open(field) {
  await select(field.context);
  await use('open', field.id);
  await paper.waitFor();
}
async function resume(field) {
  const saved = await stored(field);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    paper.locator('[data-do="chronicle-export"]').click(),
  ]);
  assert.deepEqual(decodeChronicle(await readFile(await file.path(), 'utf8')), saved);
  if (field.id === 'hom-tali-trace-field') {
    await page.setViewportSize({ width: 720, height: 540 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await button('chronicles').press('Enter');
    await open(field);
  } else {
    await use('back');
    await use('open', field.id);
  }
  assert.deepEqual(await stored(field), saved);
}
async function capture(name) {
  if (page.viewportSize().width === 720) await page.setViewportSize({ width: 1280, height: 900 });
  const board = paper.locator('.field-board');
  await board.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const overflow = await paper.evaluate((el) =>
    Math.max(
      document.documentElement.scrollWidth - innerWidth,
      el.scrollWidth - el.clientWidth,
      ...[...el.querySelectorAll('.field-board, .field-watch, .field-orders, .field-cycle')].map(
        (x) => x.scrollWidth - x.clientWidth,
      ),
    ),
  );
  assert.ok(overflow <= 1, name + ' overflows by ' + overflow);
  const file = 'comic-field-' + name + '.png';
  const bytes = await page.screenshot({ path: resolve(out, file) });
  report.captures.push({ file, ...page.viewportSize(), sha256: createHash('sha256').update(bytes).digest('hex') });
}
async function toCrossing(field, route) {
  assert.ok(await fieldButton('route', route.id).locator('.field-cost').isVisible());
  await use('route', route.id);
  for (let i = 0; i < route.path.length; i++) {
    if (i) await use('move', route.path[i]);
    await use('work', route.path[i]);
    if (await fieldButton('guard', 'survey').isVisible()) {
      assert.equal(await risk(), 'clear');
      assert.equal(await paper.locator('button[data-field-station]').count(), 1);
      return i;
    }
  }
  assert.fail('No patrol on ' + field.id + '/' + route.id);
}
async function confrontation(field, route, mode) {
  const index = await toCrossing(field, route);
  const before = await progress(field);
  if (route.id === 'diversion') {
    assert.equal(before.watch.supply, 'spent');
    await capture('emitter');
  }
  if (route.id === 'service' && field.mediaId === 'HOM') await use('guard', 'secure');
  await fieldButton('guard', 'survey').focus();
  await page.keyboard.press('Enter');
  await paper.locator('.field-cycle').waitFor();
  for (let i = 0; i < 6 && (await risk()) !== 'occupied'; i++) await use('guard', 'wait');
  assert.equal(await risk(), 'occupied');
  const gate = route.path[index + 1];
  if (mode === 'retry') {
    await use('move', gate);
    assert.equal(await risk(), 'stopped');
    assert.equal(await paper.locator('[data-do="comic-field-move"]:enabled').count(), 0);
    const paused = await progress(field);
    assert.equal(paused.position, index - (paused.watch.proof?.fastened ? 0 : 1));
    assert.equal(paused.cleared, before.cleared);
    if (paused.watch.proof) assert.equal(paused.watch.proof.seal, 'sheltered');
    await resume(field);
    assert.equal(await risk(), 'stopped');
    if (paused.watch.proof?.fastened) await capture('fastened');
    if (route.id === 'diversion') {
      await capture('shelter');
      await page.setViewportSize({ width: 390, height: 844 });
      await capture('shelter-mobile');
    }
    await fieldButton('guard', 'recover').tap();
    if (!paused.watch.proof?.fastened) await use('move', route.path[index]);
    assert.equal(await risk(), 'clear');
    assert.equal((await progress(field)).watch.supply, before.watch.supply);
    if (route.id === 'diversion') {
      await capture('return-mobile');
      await page.setViewportSize({ width: 1280, height: 900 });
    }
  } else if (mode === 'signal') {
    if (route.id === 'observation') await capture('partner');
    await use('guard', 'cover');
    assert.equal((await progress(field)).watch.partner, 'covering');
    assert.equal(await fieldButton('guard', 'cover').count(), 0);
  } else {
    if (route.id === 'panne') await capture('patrol');
    for (let i = 0; i < 6 && (await risk()) === 'occupied'; i++) await use('guard', 'wait');
    assert.equal(await risk(), 'clear');
  }
  for (const node of route.path.slice(index + 1)) {
    await use('move', node);
    if (mode === 'signal' && node === gate) assert.equal((await progress(field)).watch.partner, 'spent');
    if (node === field.optional.nodeId && mode === 'retry') await use('optional');
    await use('work', node);
  }
  assert.equal(await paper.getAttribute('data-field-phase'), 'summary');
  const end = await progress(field);
  if (end.watch.proof)
    assert.deepEqual(end.watch.proof, { id: 'PT-02', bearer: 'porteuse', fastened: false, seal: 'confirmed' });
  if (end.watch.supply) assert.equal(end.watch.supply, 'spent');
  assert.equal(end.watch.partner, 'rejoined');
  if (mode !== 'signal') await paper.locator('.comic-summary summary').click();
  await use('finish', mode === 'signal' ? 'skip' : 'archive');
  assert.equal(await paper.getAttribute('data-field-phase'), 'resolved');
  assert.equal((await progress(field)).watch, undefined);
  pass(`${field.id} · ${route.id} · ${mode}`);
  return paper.locator('[data-field-result] p').textContent();
}

async function keyboardRoute() {
  const field = getComicField({ mediaId: 'HOM', periodId: 'hom-2-tali' }, 'hom-tali-trace-field');
  await open(field);
  const press = async (target, code = 'Enter') => {
    const focused = await page.evaluate(() => {
      const node = document.activeElement;
      return node.tagName === 'SUMMARY'
        ? 'summary'
        : [node.dataset.do?.replace('comic-field-', ''), node.dataset.id].filter(Boolean).join('/');
    });
    assert.equal(focused, target);
    await page.keyboard.press(code);
  };
  await press('route/dissimulation', 'Tab');
  for (const control of [
    'route/diversion',
    'work/start',
    'move/workbench',
    'work/workbench',
    'move/emitter',
    'work/emitter',
  ])
    await press(control);
  await press('move/checkpoint', 'Tab');
  await press('guard/survey');
  assert.equal(await risk(), 'occupied');
  await capture('keyboard');
  await press('guard/wait', 'Shift+Tab');
  await press('guard/secure', 'Shift+Tab');
  await press('move/checkpoint');
  assert.equal(await risk(), 'stopped');
  for (const control of [
    'guard/recover',
    'move/emitter',
    'move/checkpoint',
    'work/checkpoint',
    'move/finish',
    'work/finish',
    'summary',
  ])
    await press(control);
  await press('summary', 'Tab');
  await press('finish/archive');
  await press('back');
  await page.locator('[data-comic-field-list]').waitFor();
  assert.equal((await progress(field)).closed, true);
  pass('Keyboard focus follows controls from route selection to a forced interruption, recovery, summary and archive');
}

try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await button('chronicles').press('Enter');
  assert.equal(await page.evaluate(() => typeof window.__RELAY_TEST__), 'undefined');
  const campaign = await read(SAVE_KEY);
  await keyboardRoute();
  assert.equal(await read(SAVE_KEY), campaign);
  if (!focusOnly) {
    const foreign = { mediaId: 'ME2', periodId: 'me2' };
    await select(foreign);
    await button('universe-tab', 'session').click();
    await button('chronicle-start').click();
    await button('chronicle-save').click();
    const other = await read(chronicleStorageKey(foreign));
    assert.ok(other);
    for (const [mediaId, periodId, fieldId, modes] of [
      ['HOM', 'hom-2-tali', 'hom-tali-trace-field', ['signal', 'retry']],
      ['HOM', 'hom-2-tali', 'hom-tali-citadel-field', ['retry', 'signal']],
      ['FOU', 'fou-1', 'fou-themis-field', ['wait', 'signal']],
      ['FOU', 'fou-10', 'fou-kasumi-field', ['signal', 'retry']],
      ['RED', 'red', 'red-acces-local', ['signal', 'wait']],
    ]) {
      const field = getComicField({ mediaId, periodId }, fieldId);
      await open(field);
      if (field.id === 'hom-tali-trace-field') await use('restart');
      if (mediaId === 'RED') await capture('routes');
      const first = await confrontation(field, field.routes[0], modes[0]);
      await use('restart');
      assert.equal(first, await confrontation(field, field.routes[1], modes[1]));
      await use('back');
      assert.equal(await read(SAVE_KEY), campaign);
      assert.equal(await read(chronicleStorageKey(foreign)), other);
    }
    pass('Five pairs converge, foreign Chronicle and campaign unchanged');
  }
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.message;
  await page.screenshot({ path: resolve(out, 'comic-field-failure.png') }).catch(() => {});
  throw error;
} finally {
  await writeFile(
    resolve(out, focusOnly ? 'comic-field-focus.json' : 'comic-field-watch.json'),
    JSON.stringify(report, null, 2) + '\n',
  );
  await browser.close();
}
