// One public save import, before the first encounter. No campaign mutation or
// private test bridge in the browser. Ride, fight and extract through the UI.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { getLevelLayout } from '../src/level-layout-data.js';
import { levelMapProjection } from '../src/level-map-render.js';
import { THERUM_GATES } from '../src/therum-route.js';
import {
  completeZone, confirmCampaignBriefing, decodeSave, encodeSave, newGame, recruit,
  travelCampaign, winEncounter, zoneEncounters,
} from '../src/state.js';

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4493/');
const output = process.env.THERUM_OUTPUT || 'test-results/lot29-therum';
const build = process.env.THERUM_BUILD || 'dist';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const report = { passed: false, started: new Date().toISOString(), served: {}, gates: [], captures: [], errors: [] };
await mkdir(output, { recursive: true });
const layout = getLevelLayout('therum');
const radar = levelMapProjection(layout.bounds, { left: 12, top: 12, width: 126, height: 126 });
const fixture = newGame({ name: 'Contrôle Thérum', difficulty: 'story', mode: 'wait', classId: 'soldier' });
fixture.settings.reducedMotion = true;
fixture.settings.sound = false;
assert.ok(confirmCampaignBriefing(fixture).ok);
for (const zone of ['eden-prime', 'citadel']) {
  assert.ok(travelCampaign(fixture, zone).ok);
  if (zone === 'citadel') assert.ok(recruit(fixture, 'tali'));
  for (const id of zoneEncounters(zone)) assert.ok(winEncounter(fixture, id));
  assert.ok(completeZone(fixture, zone));
}
assert.ok(travelCampaign(fixture, 'therum').ok);
fixture.position = { x: layout.vehicleSpawn.x - 2, z: layout.vehicleSpawn.z };
const bytes = Buffer.from(encodeSave(fixture));
const initial = decodeSave(bytes.toString());
assert.equal(initial.cleared.some(id => id.startsWith('therum:')), false);
assert.equal(initial.recruited.includes('liara'), false);
report.fixture = { sha256: sha(bytes), position: initial.position, zone: initial.zone, cleared: initial.cleared };

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
report.chromium = browser.version();
const page = await browser.newPage({ viewport: { width: 1080, height: 620 }, deviceScaleFactor: .45, acceptDownloads: true });
page.setDefaultTimeout(60000);
page.on('pageerror', error => report.errors.push(error.message));
page.on('requestfailed', request => report.errors.push(request.url() + ' ' + request.failure()?.errorText));
const downloads = [];
page.on('response', response => {
  const resource = new URL(response.url());
  if (resource.origin !== url.origin || !['document','script','stylesheet'].includes(response.request().resourceType())) return;
  downloads.push((async () => {
    const name = resource.pathname.slice(1) || 'index.html';
    assert.equal(response.status(), 200);
    const hash = sha(await response.body());
    assert.equal(hash, sha(await readFile(join(build, name))), name);
    report.served[name] = hash;
  })().catch(error => report.errors.push(error.message)));
});
const action = key => page.locator('[data-do="' + key + '"]').first();
const ready = async () => {
  await page.locator('#hud:not(.hidden) .location h2').waitFor();
  await page.locator('#transition.active, #overlay .screen, #overlay .dialogue').waitFor({ state: 'hidden' });
};
async function capture(label) {
  const hash = sha(await page.screenshot({ path: join(output, label + '.png'), scale: 'css' }));
  report.captures.push({ label, sha256: hash });
}
async function vehicle(mounted) {
  await page.locator('#hud [data-do="interact"]').filter({ hasText: /Mako|Descendre/i }).waitFor();
  await page.keyboard.press('KeyE');
  await page.waitForFunction(value => document.querySelector('.controls-hint')?.textContent.includes('M35 MAKO') === value, mounted);
}

// Reconstruct ground coordinates from the public radar. Wait for the camera's
// damped follow to settle before projecting the next road point onto the canvas.
async function position() {
  const point = await page.locator('.minimap svg > circle[r="3.5"]').evaluate(node =>
    ({ x: Number(node.getAttribute('cx')), z: Number(node.getAttribute('cy')) }));
  return {
    x: layout.bounds.minX + (point.x - radar.originX) / radar.scale,
    z: layout.bounds.minZ + (point.z - radar.originZ) / radar.scale,
  };
}
const distance = (a,b) => Math.hypot(a.x - b.x, a.z - b.z);
async function settle() {
  await page.evaluate(() => new Promise(resolve => {
    let previous = performance.now(), time = 0;
    function frame(now) {
      time += Math.min(now - previous, 50);
      previous = now;
      if (time > 930) resolve();
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }));
}
async function go(target, expected = target) {
  for (let attempt = 0; attempt < 4; attempt++) {
    await settle();
    const start = await position();
    if (distance(start, expected) < .45) return start;
    const rect = await page.locator('#world canvas').first().boundingBox();
    const x = target.x - start.x, z = target.z - start.z;
    const unit = rect.height / layout.camera.span / Math.hypot(23, 27);
    const click = {
      x: rect.x + rect.width / 2 + unit * (27 * x - 23 * z),
      y: rect.y + rect.height / 2 + unit * (23 * x + 27 * z) * 29 / Math.hypot(23, 29, 27),
    };
    const element = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, click);
    assert.equal(element, 'CANVAS', JSON.stringify({ start, target, click, element }));
    await page.mouse.click(click.x, click.y);
    let previous = start, moved = Date.now();
    const until = moved + 60000;
    while (Date.now() < until) {
      await page.waitForTimeout(220);
      const current = await position();
      if (distance(current, expected) < .45) {
        console.log('Étape', target, current);
        return current;
      }
      if (distance(current, previous) > .04) moved = Date.now();
      if (Date.now() - moved > 1800) break;
      previous = current;
    }
  }
  throw Error('Déplacement incomplet ' + JSON.stringify({ target, expected, last: await position() }));
}

async function fight(id) {
  await page.keyboard.press('KeyE');
  await page.locator('#battle-ui .battle-shell').waitFor();
  const deadline = Date.now() + 270000;
  let orders = 0;
  const support = [];
  while (!await action('claim-victory').isVisible()) {
    assert.ok(Date.now() < deadline, id);
    assert.equal(await action('retry').isVisible(), false);
    const commands = await page.locator('[data-do="battle-action"]:not(:disabled)').evaluateAll(
      buttons => buttons.map(b => b.dataset.id));
    if (commands.includes('shoot')) {
      await page.keyboard.press('Space');
      orders++;
    } else {
      // If the weapon is sabotaged and no cover is available, spend the
      // turn on a self-targeting action instead of waiting for time to resume.
      const key = ['cover', 'reposition', 'advance', 'withdraw'].find(name => commands.includes(name));
      if (key) {
        await page.locator('[data-do="battle-action"][data-id="' + key + '"]').click();
        support.push(key);
      }
    }
    await page.waitForTimeout(100);
  }
  assert.ok(orders > 0, id);
  const result = await page.locator('.ending-grid').innerText();
  console.log('Victoire', id, orders);
  await action('claim-victory').click();
  await ready();
  return { orders, support, result };
}

try {
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.evaluate(() => typeof window.__RELAY_TEST__), 'undefined');
  await action('title-settings').click();
  await page.locator('#completion-quality').selectOption('economy');
  await action('close').click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), action('import').click()]);
  await chooser.setFiles({ name: 'therum.json', mimeType: 'application/json', buffer: bytes });
  await ready();
  assert.equal(await page.locator('.mission-chip .step.done').count(), 0);
  console.log('Départ au parking');
  await vehicle(true);
  // Stop before each gate on the mining road, then deliberately click beyond it.
  const legs = [
    [[-25, 53], [-28, 42]],
    [[-5, 15], [7, 4], [20, -8], [29, -22]],
    [[18, -53], [13, -61]],
  ];
  for (const [i, gate] of THERUM_GATES.entries()) {
    for (const [x,z] of legs[i]) await go({x,z});
    const stop = await go({ x: gate.x, z: gate.z - 2 }, gate.stop);
    const entry = { id: gate.id, stop };
    assert.ok(distance(stop, gate.stop) < .45);
    report.gates.push(entry);
    await capture('porte-' + gate.number);
    await vehicle(false);
    entry.onFoot = await go(gate.target);
    assert.ok(entry.onFoot.z < gate.z);
    entry.battle = await fight(gate.id);
    assert.equal(await page.locator('.mission-chip .step.done').count(), gate.number);
    await go(gate.stop);
    await vehicle(true);
    entry.crossed = await go(gate.target);
    assert.ok(entry.crossed.z < gate.z);
    await capture('passage-' + gate.number);
  }
  await vehicle(false);
  await go(layout.pois.objective);
  await page.keyboard.press('KeyE');
  await page.locator('#overlay .dialogue').getByText(/Le système de confinement peut enfin être désactivé/).waitFor();
  await capture('liberation');
  await page.getByRole('button', { name: 'Poursuivre.', exact: true }).click();
  await page.getByRole('button', { name: 'Retourner au Normandy.', exact: true }).click();
  await ready();
  assert.equal(await page.locator('#hud .location h2').innerText(), 'Normandy SR-1');
  await page.keyboard.press('Escape');
  await action('save').click();
  const [download] = await Promise.all([page.waitForEvent('download'), action('export').click()]);
  const exported = await readFile(await download.path());
  const saved = decodeSave(exported.toString());
  assert.equal(saved.zone, 'normandy');
  assert.equal(saved.completed.filter(zone => zone === 'therum').length, 1);
  assert.equal(saved.recruited.filter(id => id === 'liara').length, 1);
  const cleared = saved.cleared.filter(id => id.startsWith('therum:'));
  assert.deepEqual(cleared, THERUM_GATES.map(gate => gate.id));
  report.result = { sha256: sha(exported), cleared, zone: saved.zone, liara: true, completed: true };
  await Promise.all(downloads);
  assert.ok(report.served['index.html']);
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.stack;
  await capture('arret').catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  await writeFile(join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ passed: report.passed, failure: report.failure, errors: report.errors }));
}
