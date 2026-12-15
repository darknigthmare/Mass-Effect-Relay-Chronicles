import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { OPERATIONS, operationKey, startField, decodeField } from '../src/field-operations.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4231/';
const output = process.env.LOT30_OPS_DIR || 'test-results/lot30-operations';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: [
    '--disable-gpu-compositing',
    '--disable-accelerated-2d-canvas',
    '--no-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, hasTouch: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(180000);
const report = { passed: false, url, browser: browser.version(), checks: [], captures: [], saves: [], errors: [] };
const sha = (buf) => createHash('sha256').update(buf).digest('hex');
page.on('pageerror', (err) => report.errors.push(err.message));
page.on('response', (res) => {
  if (res.status() >= 400 && !res.url().endsWith('/favicon.ico'))
    report.errors.push(res.status() + ' ' + new URL(res.url()).pathname);
});
const win = page.locator('dialog.field-window');
const control = (key) => win.locator(`[data-field="${key}"]`);
const press = async (key) => control(key).press('Enter');
const bytes = (id) => page.evaluate((key) => localStorage.getItem(key), operationKey(id));
const state = async (id) => decodeField(await bytes(id), id);
async function launch(media) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.evaluate(() => Object.hasOwn(window, '__RELAY_TEST__')), false);
  await page.locator('[data-do=chronicles]').first().press('Enter');
  await page.locator('#chronicle-media').selectOption(media);
  await open();
}
async function open() {
  await page.locator('[data-do=field-operation]').press('Enter');
  await win.waitFor();
  await win.locator('.field-radar span').first().waitFor();
}
async function shot(name) {
  const clipping = await win.evaluate((el) =>
    [el, ...el.querySelectorAll('button,section,.field-stage,.field-radar')]
      .filter((n) => n.scrollWidth > n.clientWidth + 2)
      .map((n) => n.dataset.field || n.className),
  );
  const img = await page.screenshot({ path: join(output, name + '.png'), animations: 'disabled' });
  report.captures.push({ name, ...page.viewportSize(), sha256: sha(img), clipping });
  assert.deepEqual(clipping, []);
}
async function suit(name) {
  const png = await win.locator('canvas').screenshot({ path: join(output, name + '.png') });
  // Colour of the unlit orange survey suit. The lights use a different shade.
  const rgb = execFileSync('convert', ['png:-', '-depth', '8', 'rgb:-'], { input: png, maxBuffer: 16 * 1024 * 1024 });
  let orange = 0;
  for (let i = 0; i < rgb.length; i += 3)
    if (Math.abs(rgb[i] - 246) < 4 && Math.abs(rgb[i + 1] - 170) < 4 && Math.abs(rgb[i + 2] - 55) < 4) orange++;
  report.captures.push({ name, sha256: sha(png), orange });
  return orange;
}
async function checkDepth(id) {
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']) await page.keyboard.press(key);
  const before = await state(id);
  assert.deepEqual([before.x, before.z], [-1, -1]);
  const outside = await suit(id + '-visible');
  await page.keyboard.press('ArrowRight');
  const behind = await state(id);
  assert.deepEqual([behind.x, behind.z], [0, -1]);
  const hidden = await suit(id + '-masque');
  await page.keyboard.press('ArrowRight');
  const again = await suit(id + '-retour');
  console.log(id, 'pixels orange', outside, hidden, again);
  assert.ok(outside > 25 && hidden === 0 && again > 25);
  report.checks.push({
    id: OPERATIONS[id].mediaId + '-SYS-CAMERA',
    passed: true,
    observed: `Dalle arrière à z = −1. Combinaison orange mesurée sur les captures WebGL pour x = −1, 0 et 1. Mesures en pixels · ${outside}, ${hidden}, ${again}.`,
  });
}
async function approach(key, touch = false) {
  if (touch) await control('to-' + key).tap();
  else await press((key === 'b' ? 'go-' : 'to-') + key);
  await win.locator('[data-field=use]:enabled').waitFor();
  if (key !== 'decision') await press('use');
}
async function roundTrip(id, phase) {
  const before = await bytes(id);
  const header = await win.locator('.field-radar').innerText(),
    journal = await win.locator('.field-log').innerText();
  await page.keyboard.press('Escape');
  await win.waitFor({ state: 'detached' });
  await open();
  if (id === 'rescue') await press('switch-rescue');
  assert.equal(await bytes(id), before);
  assert.equal(await win.locator('.field-radar').innerText(), header);
  assert.equal(await win.locator('.field-log').innerText(), journal);
  report.saves.push({ id, phase, sha256: sha(before), state: await state(id) });
}
async function play(id) {
  const op = OPERATIONS[id];
  if (id !== 'rescue') {
    if (id === 'gal') await launch(op.mediaId);
    else {
      await press('leave');
      await win.waitFor({ state: 'detached' });
      await page.locator('#chronicle-media').selectOption(op.mediaId);
      await open();
    }
    console.log(id, 'opération chargée');
    await shot(id + '-arrivee');
    await checkDepth(id);
  } else {
    await page.setViewportSize({ width: 390, height: 844 });
    await control('switch-rescue').tap();
    await shot('rescue-mobile');
  }
  const touch = id === 'rescue';
  for (const key of ['a', 'b']) {
    await approach(key, touch);
    if (key === 'a') await press('upgrade');
  }
  await approach('exit', touch);
  await approach('decision', touch);
  assert.equal((await state(id)).decision, null);
  await roundTrip(id, 'avant');
  const selected = op.choices[id === 'inf' ? 1 : 0][0];
  await press('answer-' + selected);
  assert.equal((await state(id)).decision, selected);
  await roundTrip(id, 'après');
  await approach('exit', touch);
  assert.equal((await state(id)).done, true);
  await shot(id + '-extraction');
  const done = await bytes(id);
  await press('ask');
  await press('cancel');
  assert.equal(await bytes(id), done);
  if (!touch)
    report.checks.push({
      id: op.mediaId + '-SYS-SAVE',
      passed: true,
      observed:
        'Fermeture puis rechargement de l’opération avant et après décision. État sérialisé, journal et position identiques. Extraction et annulation de remise à zéro vérifiées.',
    });
  console.log(id, 'reprise et extraction vérifiées');
}
try {
  await play('gal');
  const gal = await bytes('gal');
  await play('inf');
  const inf = await bytes('inf');
  await play('rescue');
  assert.equal(await bytes('inf'), inf);
  assert.equal(await bytes('gal'), gal);
  await press('ask');
  await press('reset');
  assert.deepEqual(await state('rescue'), startField('rescue'));
  assert.equal(await bytes('inf'), inf);
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (e) {
  report.failure = e.message.slice(0, 650);
  await page.screenshot({ path: join(output, 'failure.png') }).catch(() => {});
  throw e;
} finally {
  await writeFile(join(output, 'operations.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
