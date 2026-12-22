// Public controls, auto-save readback and visible radar. No QA hook.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { getLevelLayout } from '../src/level-layout-data.js';
import { levelMapProjection } from '../src/level-map-render.js';
import { decodeSave, encodeSave, SAVE_KEY, travelCampaign } from '../src/state.js';
import { getWorldArrival, WORLD_ZONES } from '../src/world-data.js';
import { campaignLinks, point } from './helpers/campaign-links.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4416/';
const output = process.env.LINKS_OUTPUT || 'test-results/campaign-links';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true, executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const report = { url, chromium: browser.version(), passed: false, arrivals: [], checks: [], captures: [], errors: [] };
const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
page.setDefaultTimeout(60000);
page.on('pageerror', error => report.errors.push(error.message));
page.on('requestfailed', r => report.errors.push(r.url() + ' ' + r.failure()?.errorText));
page.on('response', r => {
  if (r.status() >= 400 && new URL(r.url()).pathname !== '/favicon.ico') report.errors.push(r.url() + ' ' + r.status());
});

const action = (name, id) => page.locator(`[data-do="${name}"]${id ? `[data-id="${id}"]` : ''}`).first();
const dialogue = page.locator('#overlay .dialogue');
const hud = page.locator('#hud:not(.hidden) .location h2');
const confirm = page.locator('[data-conversation-id="advance-feros"] [data-reply-id="cross"]');
async function ready() {
  await hud.waitFor();
  await page.locator('#transition.active, #overlay .screen, #overlay .dialogue').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => typeof window.__RELAY_TEST__), 'undefined');
}
async function load(state) {
  if (!await action('import').isVisible()) {
    await ready();
    await page.keyboard.press('Escape');
    await action('quit').click();
  }
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), action('import').click()]);
  await chooser.setFiles({ name: state.zone + '.json', mimeType: 'application/json', buffer: Buffer.from(encodeSave(state)) });
  await ready();
  assert.equal(await hud.innerText(), WORLD_ZONES[state.zone].label);
}
async function capture(label) {
  const file = label + '.png';
  const png = await page.screenshot({ path: join(output, file) });
  report.captures.push({ file, sha256: createHash('sha256').update(png).digest('hex') });
}
async function observe(zone, expected) {
  const bounds = WORLD_ZONES[zone].bounds;
  const radar = getLevelLayout(zone) ? levelMapProjection(bounds, { left: 12, top: 12, width: 126, height: 126 }) : {
    x: v => 12 + (v - bounds.minX) * 126 / (bounds.maxX - bounds.minX),
    z: v => 12 + (v - bounds.minZ) * 126 / (bounds.maxZ - bounds.minZ),
  };
  const sample = await page.evaluate(key => {
    const player = document.querySelector('#hud .minimap circle[fill="#fff"]');
    return {
      automatic: localStorage.getItem(key),
      label: document.querySelector('#hud .location h2')?.innerText,
      x: Number(player?.getAttribute('cx')), y: Number(player?.getAttribute('cy')),
      pending: !!document.querySelector('#transition.active, #overlay .screen, #overlay .dialogue'),
    };
  }, SAVE_KEY);
  assert.equal(sample.pending, false);
  assert.equal(sample.label, WORLD_ZONES[zone].label);
  assert.ok(Math.abs(sample.x - radar.x(expected.x)) < 1e-5 && Math.abs(sample.y - radar.z(expected.z)) < 1e-5, zone);
  const saved = decodeSave(sample.automatic);
  assert.equal(saved?.zone, zone);
  assert.deepEqual(saved.position, expected);
  return saved;
}
async function arrival(from, to, expected = getWorldArrival(to, from)) {
  await ready();
  await observe(to, expected);
  await page.waitForTimeout(500);
  const saved = await observe(to, expected);
  report.arrivals.push({ from, to, position: saved.position, radarAndAutosaveStableAfterMs: 500 });
  console.log(from, '→', to, saved.position);
  return saved;
}

try {
  const { conduit, ship, passage } = campaignLinks();
  const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(response.status(), 200);
  report.environment = await page.locator('script[src*="/@vite/client"]').count() ? 'vite-dev' : 'static';
  await action('title-settings').click();
  await page.locator('#completion-quality').selectOption('economy');
  await action('close').click();
  await load(passage.locked);
  await page.keyboard.press('KeyE');
  await confirm.waitFor();
  assert.ok(await confirm.isDisabled());
  await capture('feros-closed');
  await dialogue.getByRole('button', { name: 'Revenir sur le terrain.' }).click();
  await ready();
  await observe('feros', passage.locked.position);
  report.checks.push('feros-locked');

  await load(passage.open);
  for (const [from, to] of [[passage.exogeni, passage.skyway], [passage.skyway, passage.exogeni]]) {
    await page.keyboard.press('KeyE');
    await page.locator(`[data-current-topic="${from.id}"]`).waitFor();
    await confirm.click();
    const saved = await arrival(from.id, 'feros', point(to));
    assert.deepEqual(saved.advanceFeros, passage.open.advanceFeros);
    await capture(to.id.split(':').at(-1));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await action('continue').click();
    await ready();
    await observe('feros', point(to));
    report.checks.push('resume-' + to.id);
  }

  await load(conduit);
  await page.keyboard.press('KeyE');
  const finale = await arrival('ilos', 'citadel-finale');
  await capture('conduit-arrival');
  await page.keyboard.press('KeyG');
  await page.locator('#toasts .toast').filter({ hasText: /carte galactique.*Normandy/ }).last().waitFor();
  assert.equal(await page.locator('.starmap').count(), 0);
  await page.keyboard.press('KeyM');
  await page.locator('.map-player').waitFor();
  assert.equal(await page.locator('[data-map-position="mission:ilos:exit"], [data-map-position*="conduit"]').count(), 0);
  await action('close').click();
  await ready();
  await observe('citadel-finale', finale.position);
  // The public interface supplies no reverse action. Test the rejection on
  // the actual arrival save in Node, without injecting an action into the UI.
  const before = structuredClone(finale);
  const refusal = travelCampaign(finale, 'ilos');
  assert.equal(refusal.ok, false);
  assert.match(refusal.reason, /sens unique/);
  assert.deepEqual(finale, before);
  report.reverseConduit = { portalInUI: false, refusalOnDecodedSave: refusal.reason };

  const destinations = Object.values(WORLD_ZONES).filter(zone => zone.id !== 'normandy');
  for (const zone of destinations) {
    const fixture = structuredClone(ship);
    assert.ok(travelCampaign(fixture, zone.id).ok);
    fixture.position = point(zone.pois.find(p => p.type === 'exit'));
    await load(fixture);
    await page.keyboard.press('KeyE');
    await dialogue.getByRole('button', { name: 'Extraction.', exact: true }).click();
    await arrival(zone.id, 'normandy');
    if (zone.id === 'eden-prime') await capture('normandy-return');
    await page.keyboard.press('KeyG');
    await page.locator(`.starmap [data-do="planet"][data-id="${zone.id}"]`).click();
    await action('travel', zone.id).click();
    await arrival('normandy', zone.id);
  }
  assert.equal(report.arrivals.length, 19);
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.stack;
  await capture('failure').catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log({ passed: report.passed, count: report.arrivals.length, failure: report.failure });
}
