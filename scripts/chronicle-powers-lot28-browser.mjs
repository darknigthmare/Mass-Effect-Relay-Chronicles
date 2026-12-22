// Run against a local Vite DEV server. Only the ordinary simulation clock is
// advanced through the QA API. No actors, targets, cooldowns or saves are patched.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const url = process.env.GAME_URL || 'http://127.0.0.1:4173';
const screenshots = process.env.CHRONICLE_POWER_SCREENSHOTS;
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.setDefaultTimeout(60000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const button = (name, id) => page.locator(`[data-do="${name}"]${id ? `[data-id="${id}"]` : ''}`).first();
const orderButton = id => button('chronicle-action', id);
const battle = () => page.evaluate(() => window.__RELAY_TEST__.getChronicleBattle());
const session = () => page.evaluate(() => window.__RELAY_TEST__.getChronicle());
const step = seconds => page.evaluate(dt => { window.__RELAY_TEST__.chronicleStep(dt); }, seconds);
const organic = 'chronicle-enemy-1', mechanical = 'chronicle-enemy-0';
const status = id => page.locator(`[data-chronicle-unit="${id}"] [data-chronicle-signature-status]`);
async function capture(name) {
  if (!screenshots) return;
  await mkdir(screenshots, { recursive: true });
  await page.locator('.chronicle-combat-units').evaluate(element => element.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: join(screenshots, name + '.png') });
}

async function prepare(id) {
  const mediaId = id.split('-')[0], periodId = mediaId.toLowerCase();
  const media = page.locator('#chronicle-media');
  if (await media.inputValue() !== mediaId) await media.selectOption(mediaId);
  const period = page.locator('#chronicle-period');
  if (await period.inputValue() !== periodId) await period.selectOption(periodId);
  await button('universe-tab', 'session').click();
  await page.locator('#chronicle-scenario').selectOption(periodId + '-equipment-workshop');
  await button('chronicle-start').click();
  const current = await session();
  // Keep one member selected until the requested solo character joins.
  const remove = current.party.filter(member => member !== id);
  const last = current.party.includes(id) ? null : remove.pop();
  for (const member of remove) await button('chronicle-party', member).click();
  if (last) {
    await button('chronicle-party', id).click();
    await button('chronicle-party', last).click();
  }
  assert.deepEqual((await session()).party, [id]);
  if (id.endsWith('SHEPARD')) await page.locator(`[data-chronicle-build][data-actor-id="${id}"]`).selectOption('soldier');
  await button('chronicle-battle').click();
  await step(6);
  assert.equal((await battle()).waiting, true);
}

async function issue(actionId, targetId) {
  const command = orderButton(actionId);
  assert.equal(await command.isEnabled(), true, `${actionId}: ${await command.textContent()}`);
  if (actionId !== 'burst' && actionId !== 'shoot') {
    assert.match(await command.textContent(), /100 ATB/);
    assert.match(await command.getAttribute('title'), /100 ATB/);
  }
  const before = await battle();
  await command.click();
  if (targetId) await button('chronicle-target', targetId).click();
  const after = await battle();
  assert.equal(after.events.slice(before.events.length).filter(event =>
    event.type === 'action' && event.actionId === actionId && event.actorId === before.actors[0].id).length, 1);
  return after;
}

async function soldier(media) {
  const id = media + '-CHR-SHEPARD';
  await prepare(id);
  const before = await battle();
  await issue('adrenalineRush');
  await step(4);
  const ready = await battle();
  assert.equal(ready.waiting, true);
  assert.ok(Math.abs(ready.elapsed - before.elapsed - 2.5) < .06);
  assert.match(await status(id).textContent(), /ATB ×2/);
  await capture(media + '-adrenaline');
  const fired = await issue('shoot', organic);
  assert.equal(fired.actors[0].statuses.adrenalineRush, undefined);
  assert.equal(fired.actors[0].ammo, before.actors[0].ammo - 1);
  assert.ok(fired.events.some(event => event.type === 'adrenalineEnd' && event.actorId === id));
  await button('chronicle-preparation').click();
  console.log(media, 'Soldat, jauge personnelle et tir unique vérifiés.');
}

try {
  if (process.env.CHRONICLE_POWER_STEP === '1') {
    // Advance only via chronicleStep on machines where a slow background
    // WebGL frame could swallow a short status between two DOM interactions.
    const start = new Date('2026-01-01T00:00:00Z');
    await page.clock.install({ time: start });
    await page.clock.pauseAt(new Date(start.getTime() + 1000));
  }
  await page.goto(url + '/?qa', { waitUntil: 'domcontentloaded' });
  await button('chronicles').click();
  await soldier('ME2');

  await prepare('ME2-CHR-MORDIN');
  assert.equal(await orderButton('neuralShock').isDisabled(), true);
  assert.match(await orderButton('neuralShock').textContent(), /bouclier/);
  await issue('burst', organic);
  await step(6);
  await orderButton('neuralShock').click();
  assert.equal(await button('chronicle-target', mechanical).isDisabled(), true);
  assert.match(await button('chronicle-target', mechanical).textContent(), /synthétique/i);
  assert.equal(await button('chronicle-target', organic).isEnabled(), true);
  await capture('ME2-cibles');
  // Pause in the same browser task, before another rendered frame can
  // advance the short target status on a slow software WebGL worker.
  await button('chronicle-target', organic).evaluate(target => {
    target.click();
    document.querySelector('[data-do="chronicle-pause"]').click();
  });
  assert.match(await status(organic).textContent(), /désorientation/);
  const frozen = await battle();
  await step(8);
  assert.deepEqual(await battle(), frozen);
  await capture('ME2-choc');
  await button('chronicle-pause').click();
  await step(6);
  assert.equal(await status(organic).isVisible(), false);
  await button('chronicle-preparation').click();
  console.log('ME2 Mordin, refus, désorientation, pause et expiration vérifiés.');

  const legion = 'ME2-CHR-LEGION';
  await prepare(legion);
  assert.equal(await orderButton('gethShieldBoost').isDisabled(), true);
  await issue('shoot', organic);
  await step(6);
  const shield = (await battle()).actors[0].shield;
  const reinforced = await issue('gethShieldBoost');
  assert.ok(reinforced.actors[0].shield > shield);
  assert.match(await status(legion).textContent(), /Renfort geth/);
  await capture('ME2-renfort');
  await button('chronicle-preparation').click();
  console.log('ME2 Légion, bouclier plein puis renfort vérifiés.');

  await soldier('ME3');
  const edi = 'ME3-CHR-EDI';
  await prepare(edi);
  assert.equal(await orderButton('purgeDefenseMatrix').isDisabled(), true);
  await issue('defenseMatrix');
  await step(7);
  const protectedState = await battle();
  assert.equal(protectedState.waiting, true);
  assert.match(await status(edi).textContent(), /ATB −20 %/);
  await capture('ME3-matrice');
  const purged = await issue('purgeDefenseMatrix');
  assert.ok(purged.actors[0].shield > protectedState.actors[0].shield);
  assert.equal(purged.actors[0].statuses.defenseMatrix, undefined);
  assert.ok(purged.actors[0].cooldowns.defenseMatrix > 0);
  await button('chronicle-preparation').click();
  await button('chronicle-battle').click();
  const fresh = (await battle()).actors[0];
  assert.deepEqual(fresh.cooldowns, {});
  assert.deepEqual(fresh.statuses, {});
  assert.deepEqual(errors, []);
  console.log('ME3 EDI, matrice, purge et reprise sans état résiduel vérifiées.');
} catch (error) {
  console.error(errors, await page.locator('body').innerText().then(text => text.slice(0, 500)));
  throw error;
} finally {
  await browser.close();
}
