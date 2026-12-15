// Exercise the compiled game with real public controls and a generated chapter save.
// Advancing the browser clock by less than the suspension threshold keeps the
// normal fixed simulation steps but avoids submitting hundreds of identical frames.
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { encounterFixture } from '../tests/helpers/lot34-encounters.js';
import { decodeSave, encodeSave, SAVE_KEY } from '../src/state.js';

const out = process.env.LOT34_OUTPUT || 'test-results/lot34-release';
const url = process.env.GAME_URL || 'http://127.0.0.1:4234/';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-gpu-compositing',
  ],
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true });
const report = {
  url,
  passed: false,
  browser: browser.version(),
  screens: [],
  views: [],
  checks: [],
  errors: [],
  scope:
    'Serveur de production local. Import à proximité du deuxième contact à Eden Prime, mode Attente. Horloge navigateur pilotée. Clavier et toucher émulés.',
};
const log = (s) => {
  report.checks.push(s);
  console.log(s);
};
page.setDefaultTimeout(40000);
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) report.errors.push([r.status(), r.url()]);
});
const clock = (ms) => page.clock.fastForward(ms);
const key = (k) => page.keyboard.press(k);
const save = async () => decodeSave(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY));
const active = () => page.locator('[data-direction]').getAttribute('data-direction');
async function shot(name) {
  const data = await page.screenshot({ path: join(out, name + '.png') });
  report.screens.push({ name, ...page.viewportSize(), sha256: createHash('sha256').update(data).digest('hex') });
}
async function measure(width, height) {
  await page.setViewportSize({ width, height });
  await clock(185);
  const view = await page.evaluate(() => {
    const panel = document.querySelector('#battle-ui'),
      head = document.querySelector('.enc-head');
    const box = (s) => document.querySelector(s).getBoundingClientRect();
    const excess = (e) => Math.max(0, e.scrollWidth - e.clientWidth);
    return {
      width: innerWidth,
      height: innerHeight,
      headOverflow: excess(head),
      bottomOverflow: excess(panel),
      space: Math.floor(box('#battle-ui').top - box('.enc-head').bottom),
      controls: ['.party-list', '.actions-panel', '.target-list'].map((selector) => ({
        selector,
        top: Math.round(box(selector).top),
        bottom: Math.round(box(selector).bottom),
      })),
    };
  });
  report.views.push(view);
  assert.equal(view.headOverflow, 0);
  assert.equal(view.bottomOverflow, 0);
  assert.ok(view.space > 0);
  if (width === 960) assert.ok(view.controls.every((e) => e.bottom <= height + 1));
  await shot('atb-' + width);
}
try {
  const poi = 'eden-prime:encounter-2',
    start = encounterFixture(poi);
  start.mode = 'wait';
  const now = Date.now();
  await page.clock.install({ time: new Date(now) });
  await page.clock.pauseAt(new Date(now + 3600000));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.evaluate(() => Object.hasOwn(window, '__RELAY_TEST__')), false);
  await page
    .locator('#save-import')
    .setInputFiles({ name: 'contact.json', mimeType: 'application/json', buffer: Buffer.from(encodeSave(start)) });
  await clock(5100);
  await page.locator('#hud:not(.hidden)').waitFor();
  await key('KeyE');
  await clock(220);
  assert.equal(await active(), 'entry');
  const cut = page.locator('.enc-cut');
  const progress = () => cut.evaluate((e) => e.style.getPropertyValue('--enc-progress'));
  const initial = await progress();
  await key('Escape');
  await page.locator('#overlay .primary[data-do=close]').waitFor();
  await clock(1500);
  assert.equal(await progress(), initial);
  await key('Escape');
  await clock(400);
  assert.equal(await active(), 'entry');
  assert.notEqual(await progress(), initial);
  await shot('approche');
  log('La pause fige le déploiement, qui reprend sans rattrapage.');
  const rect = await page.locator('[data-do=enc-skip]').boundingBox();
  await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
  assert.equal(await active(), 'active');
  assert.equal(await page.locator('#hud .hud-nav').count(), 0);
  for (let i = 0; i < 8 && !(await page.locator('.battle-member.ready').count()); i++) await clock(1300);
  assert.ok(await page.locator('.battle-member.ready').count());
  const stamp = await page.locator('.enc-head time').textContent();
  await clock(1200);
  assert.equal(await page.locator('.enc-head time').textContent(), stamp);
  log('Le bouton tactile engage le contact. Le mode Attente fige le compteur à la première jauge pleine.');
  for (const [w, h] of [
    [960, 540],
    [390, 844],
    [740, 360],
    [1280, 720],
  ])
    await measure(w, h);
  log('Quatre résolutions contrôlées, du portrait à la vue large.');
  const before = await save();
  let presses = 0;
  for (let i = 0; i < 75 && (await active()) === 'active'; i++) {
    if (await page.locator('.battle-member.ready').count()) {
      await key('Space');
      presses++;
    }
    await clock(680);
  }
  assert.equal(await active(), 'victory');
  assert.ok(presses > 0);
  assert.equal((await save()).credits, before.credits);
  await shot('fin-contact');
  await clock(1300);
  const claim = page.locator('[data-do=claim-victory]');
  await claim.waitFor();
  assert.equal(await page.locator('.enc-report li').count(), start.party.length);
  const recap = page.locator('.enc-report');
  await recap.evaluate((el) => el.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
  const visible = await recap.evaluate((el) => {
    const r = el.getBoundingClientRect(),
      body = el.closest('.screen-body').getBoundingClientRect();
    return r.top >= body.top - 1 && r.bottom <= body.bottom + 1;
  });
  assert.ok(visible);
  await shot('bilan');
  await claim.press('Enter');
  assert.equal(await page.locator('.enc-head,.battle-shell,.enc-cut,.enc-report').count(), 0);
  const won = await save();
  assert.equal(won.cleared.filter((x) => x === poi).length, 1);
  assert.equal(won.credits, before.credits + 85);
  assert.equal(won.xp, before.xp + 65);
  report.outcome = { poi, presses, credits: won.credits - before.credits, xp: won.xp - before.xp };
  log('Victoire au clavier, bilan, retour sur le terrain et versement unique à la confirmation.');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-do=continue]').press('Enter');
  await clock(5100);
  await page.locator('#hud:not(.hidden) .hud-nav').waitFor();
  const restored = await save();
  assert.deepEqual(restored.cleared, won.cleared);
  assert.equal(restored.credits, won.credits);
  assert.equal(restored.xp, won.xp);
  assert.equal(await page.locator('.enc-head,.battle-shell,.enc-cut,.enc-report').count(), 0);
  log('Continuer retrouve le terrain et la récompense sans rejouer la rencontre.');
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (e) {
  report.failure = e.message;
  console.error(await page.evaluate(() => document.body.innerText.slice(-490)));
  await shot('diagnostic');
  throw e;
} finally {
  await writeFile(join(out, 'production.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
