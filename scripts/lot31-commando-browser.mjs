import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { decodeSave, encodeSave, SAVE_KEY } from '../src/state.js';
import { rescue, quay, camp } from '../tests/helpers/lot31-commando.js';
import { EDEN_SUPPORT } from '../src/eden-prologue.js';
import { EDEN_QUAY, QUAY_QUEST } from '../src/eden-quay.js';
import { STG_BRIEFING, CAMP_WREX, STG_QUEST } from '../src/virmire-camp.js';

const output = process.env.COMMANDO_OUTPUT || 'test-results/lot31-commando';
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4331/');
url.searchParams.set('qa', '1');
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const report = {
  passed: false,
  errors: [],
  checks: [],
  base: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  url: url.href,
  viewport: { width: 800, height: 600 },
  at: new Date().toISOString(),
  imports: [],
  markers: [],
  captures: [],
  scope:
    'Vite de développement avec horloge Playwright suspendue entre les chargements. Import des étapes intermédiaires préparées par les transactions natives. Touche E et boutons du jeu. Lecture des marqueurs via le mode QA et des sauvegardes automatiques via le décodeur du jeu.',
};
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--disable-accelerated-2d-canvas',
    '--disable-gpu-compositing',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--mute-audio',
  ],
});
report.browser = browser.version();
const page = await browser.newPage({ viewport: report.viewport, reducedMotion: 'reduce' });
page.setDefaultTimeout(90000);
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('response', (res) => {
  if (res.status() >= 400 && !res.url().endsWith('/favicon.ico'))
    report.errors.push(res.status() + ' ' + new URL(res.url()).pathname);
});
const check = (id, observed, details) => {
  report.checks.push({ id, passed: true, observed, ...details });
  console.log(id, observed);
};
async function capture(file) {
  // Let the real import notifications expire with the conversation open.
  await page.clock.fastForward(4600);
  assert.equal(await page.locator('#toasts .toast').count(), 0);
  const bytes = await page.screenshot({ path: join(output, file) });
  report.captures.push({ file, sha256: hash(bytes) });
}
async function saved() {
  const state = decodeSave(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));
  assert.ok(state, 'Sauvegarde lisible après le choix');
  return state;
}
async function press(id) {
  const btn = page.locator('[data-reply-id="' + id + '"]');
  assert.equal(await btn.count(), 1, id);
  assert.equal(await btn.isDisabled(), false, id);
  await btn.press('Enter');
}
async function dialog(id, topic) {
  const model = await page
    .locator('.dialogue')
    .evaluate((el) => ({
      id: el.dataset.conversationId,
      topic: el.dataset.currentTopic,
      text: el.querySelector('.dialogue-text').innerText,
      speaker: el.querySelector('.speaker').innerText,
      choices: [...el.querySelectorAll('[data-reply-id]')].map((b) => ({
        id: b.dataset.replyId,
        label: b.innerText,
        disabled: b.disabled,
      })),
    }));
  assert.equal(model.id, id);
  if (topic) assert.equal(model.topic, topic);
  return model;
}
async function interact(id) {
  const marker = await page.evaluate(() => {
    const w = window.__RELAY_TEST__.getWorld();
    const p = w.getNearby();
    return p && { id: p.id, zone: p.zone, x: p.x, z: p.z, distance: p.distance };
  });
  assert.equal(marker?.id, id, JSON.stringify(marker));
  report.markers.push(marker);
  await page.keyboard.press('KeyE');
}
async function load(state) {
  if (report.imports.length) {
    await page.keyboard.press('Escape');
    await page.locator('[data-do="quit"]').first().press('Enter');
  }
  const buffer = Buffer.from(encodeSave(state));
  await page.locator('#save-import').setInputFiles({ name: 'campagne.json', mimeType: 'application/json', buffer });
  await page.locator('#transition.active').waitFor({ state: 'attached' });
  await page.clock.runFor(18);
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getUI().busy), false);
  assert.equal((await saved()).zone, state.zone);
  report.imports.push({ zone: state.zone, sha256: hash(buffer) });
  console.log('Import', state.zone, state.position);
}
async function journal(selector) {
  await page.keyboard.press('KeyJ');
  const item = page.locator(selector);
  assert.equal(await item.count(), 1, selector);
  const text = await item.innerText();
  await page.keyboard.press('Escape');
  return text;
}
try {
  const time = Date.now();
  await page.clock.install({ time: new Date(time) });
  await page.clock.pauseAt(new Date(time + 60000));
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  assert.ok(await page.evaluate(() => !!window.__RELAY_TEST__), 'Mode QA de développement requis');
  await load(rescue());
  await interact(EDEN_SUPPORT);
  const support = await dialog('eden-prologue', EDEN_SUPPORT);
  assert.deepEqual(
    support.choices.map((o) => o.id),
    ['support', 'comfort', 'report', 'leave'],
  );
  await press('report');
  const helped = await saved();
  assert.equal(helped.campaignProgress.prologue.supportTone, 'report');
  await load(quay(helped));
  await interact(EDEN_QUAY);
  const greeting = await dialog('eden-quay', 'witness');
  assert.match(greeting.text, /faits/);
  await press('private');
  const witness = await dialog('eden-quay', 'dispatch');
  assert.match(witness.text, /Saren/);
  assert.match(witness.text, /Nihlus était mort/);
  check(
    'CHC-reponse-aux-survivants-eden-prime',
    'Les trois tons du secours restent proposés. Après le rapport, le témoin protégé révèle la mort de Nihlus et le nom entendu.',
    { tone: 'report', greeting: greeting.text },
  );
  await capture('commando-quai.png');
  await press('leave');
  assert.deepEqual((await saved()).edenQuay, { witness: 'private', dispatch: false, review: null });
  await interact(EDEN_QUAY);
  assert.equal((await dialog('eden-quay', 'dispatch')).text, witness.text);
  await press('dispatch');
  const register = await dialog('eden-quay', 'review');
  assert.match(register.text, /ne peux pas vous le confirmer/);
  await press('kaidan');
  assert.match((await dialog('eden-quay', 'response')).text, /preuve indépendante/);
  await press('leave');
  const evidence = await saved();
  assert.equal(evidence.edenQuay.review, 'kaidan');
  assert.equal(evidence.resolveCitadel.proof, false);
  const record = await journal('[data-quay="complete"]');
  assert.match(record, /Saren/);
  check(
    QUAY_QUEST,
    'Déposition privée reprise au quai, second récit de la régulatrice, recoupement de Kaidan et rapport au journal. La preuve de Tali reste à acquérir.',
    { witness: witness.text, dispatcher: register.text, review: evidence.edenQuay },
  );
  await load(camp({ state: evidence, trust: true }));
  await interact(STG_BRIEFING);
  const plan = await dialog('resolve-virmire', STG_BRIEFING);
  assert.match(plan.choices.find((o) => o.id === 'send-ashley').label, /Kaidan.*Tali/);
  await press('send-ashley');
  const formation = await saved();
  assert.equal(formation.resolveVirmire.stgVolunteer, 'ashley');
  assert.deepEqual(formation.party, ['shepard', 'kaidan', 'tali']);
  await press('contact-wrex');
  const channel = await dialog('mission-wrex', 'intro');
  assert.match(channel.speaker, /liaison/i);
  const options = Object.fromEntries(channel.choices.map((c) => [c.id, !c.disabled]));
  assert.equal(options.pressure, false);
  assert.equal(options.appeal, true);
  assert.equal(options.trust, true);
  assert.equal(options.truce, true);
  await press('leave');
  assert.equal((await saved()).missionDialogues.wrex, null);
  await interact(CAMP_WREX);
  await press('ask');
  await dialog('mission-wrex', 'detail');
  await capture('commando-camp.png');
  await press('trust');
  const response = await dialog('mission-wrex', 'response');
  await press('leave');
  const final = await saved();
  assert.equal(final.missionDialogues.wrex, 'trust');
  assert.deepEqual(final.party, formation.party);
  assert.deepEqual(final.edenQuay, evidence.edenQuay);
  assert.equal(final.cleared.includes('virmire:encounter-1'), false);
  assert.match(await journal('[data-camp-wrex="settled"]'), /confiance/);
  check(
    STG_QUEST,
    'Kirrahe présente les deux formations. Ashley rejoint le STG. Wrex, en réserve, répond par liaison après une interruption. La pression reste verrouillée et la confiance acquise à bord règle le conflit sans valider le combat.',
    { formation: final.party, options, answer: response.text, record: final.missionDialogues.wrex },
  );
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.stack;
  console.error(await page.evaluate(() => document.body.innerText.slice(-1250)).catch(() => null));
  throw error;
} finally {
  await writeFile(join(output, 'commando.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
