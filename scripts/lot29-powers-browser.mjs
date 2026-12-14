// Vite DEV only. Click the rendered controls and advance the normal battle
// clock. No injection of a profile, shield value, ATB gauge or status.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const output = process.env.LOT29_POWERS_DIR;
const reportPath = process.env.LOT29_POWERS_REPORT || (output && join(output, 'powers.json'));
const sources = ['src/chronicle-biotic-trials.js', 'src/chronicle-tempo.js', 'src/main.js',
  'src/combat.js', 'src/completion-chronicles-powers.js',
  'src/continuation-chronicles-positions.js', 'src/universe-actors.js', 'src/universe-powers.js',
  'src/universe-ui.js', 'scripts/lot29-powers-browser.mjs'];
const fingerprints = () => Promise.all(sources.map(async name =>
  [name, createHash('sha256').update(await readFile(new URL('../' + name, import.meta.url))).digest('hex')])).then(Object.fromEntries);
const sha256 = await fingerprints();
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || undefined,
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.setDefaultTimeout(60000);
const report = {
  baseCommit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  command: 'node scripts/lot29-powers-browser.mjs',
  browser: browser.version(), node: process.version, viewport: page.viewportSize(), sha256,
  scope: 'Vite DEV avec ?qa. Commandes DOM et pas de simulation contrôlés. Aucune validation des ressources artistiques, des valeurs originales ou du temps réel.',
  checks: [], errors: [], passed: false,
};
page.on('pageerror', error => report.errors.push(error.message));
const control = (name, id) => page.locator(`[data-do="${name}"]${id ? `[data-id="${id}"]` : ''}`).first();
const click = (name, id) => control(name, id).evaluate(button => {
  if (button.disabled || !button.getClientRects().length) throw new Error('Inactive control ' + button.dataset.id);
  button.click();
});
const session = () => page.evaluate(() => window.__RELAY_TEST__.getChronicle());
const battle = () => page.evaluate(() => window.__RELAY_TEST__.getChronicleBattle());
const step = seconds => page.evaluate(dt => { window.__RELAY_TEST__.chronicleStep(dt); }, seconds);
const status = id => page.locator(`[data-chronicle-unit="${id}"] [data-chronicle-signature-status]`).textContent();
const mechanical = 'chronicle-enemy-0', organic = 'chronicle-enemy-1';

function record(id, result) {
  report.checks.push({ id, result });
  console.log(id, result);
}
async function snapshot(id, selector = '.chronicle-combat-units') {
  if (!output) return;
  await page.locator(selector).evaluate(node => node.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: join(output, id + '.png') });
}
async function prepare(mediaId, buildId) {
  if (await battle()) await click('chronicle-preparation');
  const actorId = mediaId === 'MEA' ? 'MEA-CHR-RYDER' : mediaId + '-CHR-SHEPARD';
  const periodId = mediaId.toLowerCase(), scenarioId = periodId + '-equipment-workshop';
  const media = page.locator('#chronicle-media'), period = page.locator('#chronicle-period');
  if (await media.inputValue() !== mediaId) await media.selectOption(mediaId);
  if (await period.inputValue() !== periodId) await period.selectOption(periodId);
  await click('universe-tab', 'session');
  await page.locator('#chronicle-scenario').selectOption(scenarioId);
  await click('chronicle-start');
  for (const member of (await session()).party) if (member !== actorId) await click('chronicle-party', member);
  await page.locator(`[data-chronicle-build][data-actor-id="${actorId}"]`).selectOption(buildId);
  const selected = await session();
  assert.equal(selected.scenarioId, scenarioId);
  assert.deepEqual(selected.party, [actorId]);
  assert.equal(selected.builds[actorId], buildId);
  await click('chronicle-battle');
  assert.equal(await page.locator('#chronicle-tempo').inputValue(), '1');
  const actor = (await battle()).actors[0];
  assert.deepEqual(actor.cooldowns, {});
  assert.deepEqual(actor.statuses, {});
  await step(5);
  assert.equal((await battle()).waiting, true);
  return actorId;
}
async function cast(id, targetId) {
  const previous = await battle();
  if (!['cover', 'shockwave', 'incinerate'].includes(id)) assert.match(await control('chronicle-action', id).textContent(), /100 ATB/);
  await click('chronicle-action', id);
  if (targetId) await click('chronicle-target', targetId);
  const result = await battle();
  assert.equal(result.actors[0].atb, 0);
  assert.equal(result.events.slice(previous.events.length).filter(event => event.type === 'action' && event.actionId === id).length, 1);
  return result;
}
async function expose(actionId) {
  assert.equal(await control('chronicle-action', actionId).isDisabled(), true);
  assert.match(await control('chronicle-action', actionId).textContent(), /boucliers/);
  await cast('shockwave', organic);
  await step(5);
  assert.equal(await control('chronicle-action', actionId).isEnabled(), true);
}
async function checkTempoDuringSingularity() {
  const selector = page.getByRole('combobox', { name: 'Vitesse', exact: true });
  report.tempo = [];
  let expectedSeconds = 0;
  for (const value of [0.5, 1.5, 1]) {
    await click('chronicle-pause');
    const frozen = await battle();
    await selector.focus();
    await selector.selectOption(String(value));
    const selection = await selector.evaluate(node => ({
      value: node.value, label: node.selectedOptions[0].textContent, focused: document.activeElement === node,
    }));
    assert.deepEqual(selection, { value: String(value), label: '× ' + String(value).replace('.', ','), focused: true });
    await step(7);
    assert.deepEqual(await battle(), frozen);
    await click('chronicle-pause');
    assert.equal(await selector.inputValue(), String(value));
    await step(1);
    const elapsed = (await battle()).elapsed - frozen.elapsed;
    assert.ok(Math.abs(elapsed - value) < 1e-8, 'Durée ATB incorrecte à ' + selection.label);
    expectedSeconds += value;
    assert.equal(await page.locator('[data-chronicle-singularity]').count(), expectedSeconds < 3 ? 1 : 0);
    report.tempo.push({ ...selection, pauseUnchanged: true, stepSeconds: 1, elapsedATB: Number(elapsed.toFixed(8)) });
  }
}

try {
  if (output) await mkdir(output, { recursive: true });
  // Detached simulation steps avoid losing a short status to software WebGL latency.
  const start = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
  await page.goto((process.env.GAME_URL || 'http://127.0.0.1:4173') + '/?qa', { waitUntil: 'domcontentloaded' });
  await click('chronicles');

  await prepare('ME3', 'trial-dominate');
  await expose('dominate');
  await click('chronicle-action', 'dominate');
  assert.equal(await control('chronicle-target', mechanical).isDisabled(), true);
  assert.match(await control('chronicle-target', mechanical).textContent(), /organique/);
  await snapshot('ME3-POW-DOMINATE-refus');
  await click('chronicle-target', organic);
  assert.equal((await battle()).actors[0].atb, 0);
  assert.match(await status(organic), /Domination.*8 s/);
  await snapshot('ME3-POW-DOMINATE');
  await step(5);
  assert.ok((await battle()).events.some(event => event.type === 'action' && event.actorId === organic && event.targetId === mechanical));
  await cast('cover');
  await step(3);
  assert.doesNotMatch(await status(organic), /Domination/);
  record('ME3-POW-DOMINATE', 'Refus des boucliers et du synthétique, inversion de cible et retour après 8 s.');

  await prepare('MEA', 'trial-singularity');
  await expose('singularity');
  await click('chronicle-action', 'singularity');
  assert.match(await control('chronicle-target', organic).textContent(), /7.6 \/ 9.0.*2 cible/);
  await click('chronicle-target', organic);
  assert.equal((await battle()).actors[0].atb, 0);
  for (const id of [mechanical, organic]) assert.match(await status(id), /suspension.*3 s/);
  assert.equal(await page.locator('[data-chronicle-singularity]').count(), 1);
  await snapshot('MEA-POW-SINGULARITY', '.chronicle-position-map');
  await checkTempoDuringSingularity();
  for (const id of [mechanical, organic]) assert.doesNotMatch(await status(id), /suspension/);
  record('MEA-POW-SINGULARITY', 'Centre choisi à 7,6 unités, deux suspensions, vitesses × 0,5, × 1,5 et × 1 en pause, focus conservé et fin du champ à 3 s ATB.');

  for (const media of ['ME2', 'ME3']) {
    const id = await prepare(media, 'infiltrator');
    await cast('tacticalCloak');
    await step(4);
    const concealed = await battle();
    assert.equal(concealed.waiting, true);
    assert.match(await status(id), /Camouflage.*1 s.*25 %/);
    await snapshot(media + '-POW-TACTICAL');
    await cast('incinerate', mechanical);
    assert.doesNotMatch(await status(id), /Camouflage/);
    record(media + '-POW-TACTICAL', 'Jauge disponible à 4 s, révélation par une capacité offensive.');

    await prepare(media, 'sentinel');
    await cast('techArmor');
    assert.match(await status(id), new RegExp('Technoblindage ' + media));
    await snapshot(media + '-POW-TECH-ARMOR');
    await step(5);
    if (media === 'ME3') {
      const result = await cast('techArmorDetonate', organic);
      assert.ok(result.events.some(event => event.type === 'damage' && event.actionId === 'techArmorDetonate'));
    } else {
      await cast('cover');
      await step(5);
      await cast('cover');
      await step(2);
    }
    assert.doesNotMatch(await status(id), /Technoblindage/);
    record(media + '-POW-TECH-ARMOR', media === 'ME2' ? 'Activation et expiration naturelle à 12 s.' : 'Protection puis détonation manuelle.');

    await prepare(media, 'vanguard');
    const before = await battle(), charged = await cast('bioticCharge', mechanical);
    assert.notDeepEqual(charged.chroniclePositions.positions[id], before.chroniclePositions.positions[id]);
    assert.match(await status(id), /exposition/);
    await snapshot(media + '-POW-CHARGE');
    await step(5);
    assert.doesNotMatch(await status(id), /exposition/);
    record(media + '-POW-CHARGE', 'Déplacement ATB, exposition et expiration.');
    if (media === 'ME3') {
      await click('chronicle-action', 'nova');
      assert.match(await page.locator('.chronicle-action-description').textContent(), /restera 0 point/);
      await snapshot('ME3-POW-NOVA');
      await click('chronicle-target', organic);
      const wave = await battle();
      assert.equal(wave.actors[0].shield, 0);
      assert.ok(wave.events.some(event => event.actionId === 'nova' && event.type === 'shieldSpent' && event.amount > 0));
      record('ME3-POW-NOVA', 'Prévisualisation du risque et dépense intégrale du bouclier.');
    }
  }
  assert.equal(report.checks.length, 9);
  assert.deepEqual(report.errors, []);
  assert.deepEqual(await fingerprints(), report.sha256);
  report.passed = true;
  if (reportPath) {
    await mkdir(dirname(reportPath), { recursive: true });
    await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n');
  }
} finally {
  await browser.close();
}
