// Public build. The starting saves place the party beside the first encounter
// of each chapter using campaign transactions. No development hooks or position
// overrides are used in the browser.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { campaignLinks, point } from '../tests/helpers/campaign-links.js';
import { dispatchFixture } from '../tests/helpers/ship-dispatch.js';
import { travelCampaign, encodeSave, decodeSave, SAVE_KEY } from '../src/state.js';
import { listResolveNoveriaPOIs, transitionResolveNoveria } from '../src/resolve-noveria.js';
import { WORLD_ZONES } from '../src/world-data.js';
function startingSave(zone) {
  const state =
    zone === 'citadel-finale'
      ? campaignLinks().conduit
      : dispatchFixture({ survivor: zone === 'ilos' ? 'ashley' : null, pending: zone === 'ilos' ? null : 'noveria' });
  assert.ok(travelCampaign(state, zone).ok);
  if (zone === 'noveria') {
    for (const [key, choice] of [
      ['anoleis', 'request'],
      ['lorik', 'accept'],
      ['evidence', 'retrieve'],
      ['lorik', 'give-evidence'],
    ]) {
      const id = 'resolve:noveria:' + key;
      state.position = point(listResolveNoveriaPOIs(state).find((p) => p.id === id));
      const result = transitionResolveNoveria(state, id, choice);
      assert.ok(result.ok);
      state.resolveNoveria = result.progress;
    }
  }
  state.position = point(WORLD_ZONES[zone].pois.find((p) => p.id === zone + ':encounter-1'));
  const saved = encodeSave(state);
  assert.ok(decodeSave(saved));
  return Buffer.from(saved);
}

const out = process.env.EXPEDITION_OUTPUT || 'test-results/lot33-release';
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
const touch = process.argv.includes('--touch');
const page = await browser.newPage(
  touch
    ? { hasTouch: true, reducedMotion: 'reduce', viewport: { width: 360, height: 800 } }
    : { viewport: { width: 1080, height: 660 } },
);
page.setDefaultTimeout(60000);
const report = {
  url,
  browser: browser.version(),
  passed: false,
  errors: [],
  checks: [],
  screens: [],
  source:
    'Sauvegardes de départ préparées à pied avant le premier contact de chaque chapitre, serveur de production, reprise par Continuer.',
};
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) report.errors.push([r.status(), r.url()]);
});
const press = (s) => page.locator(s).first().press('Enter');
const disk = async () => decodeSave(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));
const drive = page.locator('.convoy-window[open]');
async function capture(name) {
  const data = await page.screenshot({ path: join(out, name + '.png') });
  report.screens.push({ name, ...page.viewportSize(), sha256: createHash('sha256').update(data).digest('hex') });
}
async function enter(zone, load = false) {
  console.log(zone, load ? 'Continuer' : 'Importer');
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.evaluate(() => Object.hasOwn(window, '__RELAY_TEST__')), false);
  if (load) await press('[data-do=continue]');
  else
    await page
      .locator('#save-import')
      .setInputFiles({ name: 'expedition.json', mimeType: 'application/json', buffer: startingSave(zone) });
  await page.locator('#hud:not(.hidden)').waitFor();
  await page.locator('#transition.active').waitFor({ state: 'hidden' });
  await page.keyboard.press('KeyE');
  await page.locator('dialog[open]').waitFor({ timeout: 18000 });
}
async function goTo(marker) {
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('ShiftLeft');
  await page.locator(`.convoy-window[data-checkpoint="${marker}"]`).waitFor({ timeout: 95000 });
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('ArrowUp');
}
async function fight() {
  await page.locator('#battle-ui:not(.hidden)').waitFor();
  assert.equal(await page.locator('.convoy-window,.siege-window').count(), 0);
}
async function desktopTrip() {
  for (const zone of ['noveria', 'ilos']) {
    await enter(zone);
    const start = await disk();
    assert.equal(start.zone, zone);
    assert.equal(await drive.getAttribute('data-zone'), zone);
    await press('[data-convoy=start]');
    await goTo(1);
    await page.keyboard.press('Escape');
    await page.locator('.convoy-window[data-status=paused]').waitFor();
    const middle = await disk();
    assert.equal(middle.expeditions[zone].checkpoint, 1);
    await enter(zone, true);
    assert.equal(await drive.getAttribute('data-checkpoint'), '1');
    assert.equal(Number(await drive.getAttribute('data-hull')), middle.expeditions[zone].hull);
    await press('[data-convoy=start]');
    await capture('reprise-' + zone);
    await goTo(2);
    const end = await disk();
    const saved = end.expeditions[zone];
    assert.equal(saved.checkpoint, 2);
    assert.deepEqual(saved.branches, ['left', 'right']);
    assert.deepEqual(end.cleared, start.cleared);
    assert.deepEqual(end.party, start.party);
    assert.equal(end.credits, start.credits);
    await press('[data-convoy=continue]');
    await fight();
    report.checks.push({ zone, middle: middle.expeditions[zone], saved, returnToBattle: true });
  }
  const zone = 'citadel-finale';
  await enter(zone);
  await press('[data-siege-order=relay]');
  await press('[data-siege-order=spire]');
  const second = await disk();
  assert.deepEqual(second.expeditions[zone].orders, ['relay', 'spire']);
  await enter(zone, true);
  await capture('reprise-citadelle');
  await press('[data-siege-order=cover]');
  const saved = (await disk()).expeditions[zone];
  assert.deepEqual(saved.orders, ['relay', 'spire', 'cover']);
  await press('[data-siege=finish]');
  await fight();
  report.checks.push({ zone, middle: second.expeditions[zone], saved, returnToBattle: true });
}

async function touchTrip() {
  report.source = 'Écran et toucher émulés, animations réduites, clavier pour activer la rencontre, ordres au toucher.';
  const zone = 'citadel-finale';
  const dialog = page.locator('dialog.siege-window[open]');
  const tap = (selector) => page.locator(selector).tap();
  async function inspect(name) {
    await dialog.waitFor();
    assert.equal(await page.locator('[data-siege=motion]').textContent(), 'Animer la vue');
    const bounds = await dialog.evaluate((d) => ({
      width: d.clientWidth,
      height: d.clientHeight,
      contentHeight: d.scrollHeight,
      overflow: d.scrollWidth - d.clientWidth,
      orders: [...d.querySelectorAll('[data-siege-order]')].map((b) => {
        const { top, bottom, left, right } = b.getBoundingClientRect();
        return { top, bottom, left, right };
      }),
    }));
    assert.equal(bounds.overflow, 0);
    assert.equal(bounds.orders.length, 2);
    if (bounds.width > bounds.height) {
      assert.equal(bounds.height, bounds.contentHeight);
      for (const rect of bounds.orders) {
        assert.ok(rect.top >= 0 && rect.bottom <= bounds.height && rect.left >= 0 && rect.right <= bounds.width);
      }
    }
    report.checks.push({ name, ...bounds });
    await capture(name);
  }
  await enter(zone);
  await inspect('siege-portrait');
  await tap('[data-siege-order=relay]');
  await tap('[data-siege=close]');
  await dialog.waitFor({ state: 'hidden' });
  assert.deepEqual((await disk()).expeditions[zone].orders, ['relay']);
  await page.setViewportSize({ width: 740, height: 360 });
  await page.keyboard.press('KeyE');
  await inspect('siege-paysage');
  await tap('[data-siege-order=spire]');
  await page.setViewportSize({ width: 320, height: 568 });
  await inspect('siege-compact');
  await tap('[data-siege-order=cover]');
  assert.deepEqual((await disk()).expeditions[zone].orders, ['relay', 'spire', 'cover']);
  await tap('[data-siege=finish]');
  await fight();
  report.returnToBattle = true;
}

try {
  if (touch) await touchTrip();
  else await desktopTrip();
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (e) {
  report.failure = e.message;
  console.error(await page.evaluate(() => document.body.innerText.slice(-520)));
  await capture('diagnostic');
  throw e;
} finally {
  await writeFile(
    join(out, touch ? 'production-touch.json' : 'production-browser.json'),
    JSON.stringify(report, null, 2) + '\n',
  );
  await browser.close();
}
