// Real journal UI and a fresh Chromium storage context. The two starting
// saves use ordinary state transitions, with no live mutation or QA hook.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  SAVE_KEY, newGame, encodeSave, decodeSave, winEncounter, completeZone,
  zoneEncounters, recruit, travelCampaign, confirmCampaignBriefing,
} from '../src/state.js';
import { advanceOperation } from '../src/operations.js';

function citadel() {
  const state = newGame();
  assert.ok(confirmCampaignBriefing(state).ok);
  assert.ok(travelCampaign(state, 'eden-prime').ok);
  for (const id of zoneEncounters(state.zone)) assert.ok(winEncounter(state, id));
  assert.ok(completeZone(state, state.zone));
  assert.ok(travelCampaign(state, 'normandy').ok);
  assert.ok(travelCampaign(state, 'citadel').ok);
  assert.ok(recruit(state, 'tali'));
  assert.ok(completeZone(state, 'citadel'));
  assert.ok(advanceOperation(state, 'citadel-consort', 'reception', 'accept').ok);
  return state;
}

const out = resolve(process.env.JOURNAL_QA_DIR || 'test-results/mission-progress-journal');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: {width: 1280, height: 820}, hasTouch: true });
page.setDefaultTimeout(90000);
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const button = (name, id) => page.locator('[data-do="' + name + '"]' + (id ? '[data-id="' + id + '"]' : '')).first();
const panel = page.locator('[data-journal-progress]');
const save = async () => decodeSave(await page.evaluate(k => localStorage.getItem(k), SAVE_KEY));
const tab = button('journal-tab', 'progress');
let server, url;

async function open(state) {
  if (state) {
    const data = encodeSave(state);
    assert.ok(decodeSave(data));
    // Let any previous campaign finish its normal beforeunload autosave.
    await page.goto(new URL('journal-setup.html', url).href);
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [SAVE_KEY, data]);
    await page.goto(url);
  } else await page.reload();
  await button('continue').click();
  await button('journal').click();
  await tab.click();
  await panel.waitFor();
  assert.ok(await tab.evaluate(b => b === document.activeElement));
}

async function inspect(id, width, height) {
  if (width) await page.setViewportSize({ width, height });
  const overflow = await panel.evaluate(el => {
    const frame = el.closest('.screen');
    return Math.max(...[frame, el.closest('.screen-body'), el].map(e => e.scrollWidth - e.clientWidth));
  });
  assert.ok(overflow <= 1, id + ' overflows by ' + overflow);
  await page.screenshot({ path: resolve(out, id + '.png') });
  console.log('PASS', id, page.viewportSize());
}

try {
  url = process.env.GAME_URL;
  if (!url) {
    server = await createServer({ server: {host: '127.0.0.1', port: 4398, hmr: false} });
    await server.listen();
    url = server.resolvedUrls.local[0];
  }
  await page.route('**/journal-setup.html', route => route.fulfill({status: 200, contentType: 'text/html', body: '<!doctype html>'}));
  await open(newGame({guidedPrologue: true}));
  await inspect('start');
  assert.match(await panel.textContent(), /0 \/ 24/);
  await button('track-campaign', 'QST-briefing-normandy').click();
  assert.equal((await save()).campaignProgress.trackedMilestone, 'QST-briefing-normandy');
  await button('track', 'normandy:medbay').click();
  assert.equal((await save()).campaignProgress.trackedMilestone, null);

  const state = citadel();
  await open(state);
  await inspect('citadel');
  assert.match(await panel.textContent(), /2 \/ 24/);
  const follow = button('track-operation', 'citadel-consort');
  await follow.click();
  assert.equal((await save()).trackedOperation, 'citadel-consort');
  await open();
  assert.equal(await follow.getAttribute('aria-pressed'), 'true');
  await follow.click();
  assert.equal((await save()).trackedOperation, null);
  await inspect('mobile', 390, 844);
  await panel.locator('.jp-here summary').tap();
  await inspect('contacts');
  await panel.locator('.jp-history summary').click();
  assert.equal(await panel.locator('.jp-history li:visible').count(), 2);
  await inspect('small', 320, 568);

  state.settings.largeText = true;
  await open(state);
  await panel.locator('header').scrollIntoViewIfNeeded();
  await inspect('large-text', 320, 568);
  await inspect('landscape', 667, 320);
  await panel.locator('[data-do="codex"]').click();
  await page.locator('.codex-item').first().waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS tracking, restoration, exploration and codex');
} catch (error) {
  await page.screenshot({path: resolve(out, 'failure.png')}).catch(() => {});
  throw error;
} finally {
  await browser.close();
  await server?.close();
}
