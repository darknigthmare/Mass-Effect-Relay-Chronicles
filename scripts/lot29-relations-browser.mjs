// Only regular controls, downloads and the public save picker in the browser.
// The chapter jumps are prepared from those downloads via native transactions.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import {
  applyResolveCitadel, applyResolveVirmireInteraction, completeZone, confirmCampaignBriefing,
  confirmEdenSupport, decodeSave, encodeSave, recordEdenDigClue,
  recruit, travelCampaign, winEncounter, zoneEncounters,
} from '../src/state.js';
import { RESOLVE_VIRMIRE_POIS } from '../src/resolve-virmire.js';

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4229/');
const output = process.env.LOT29_QA_DIR || 'test-results/lot29-relations';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const report = {
  passed: false, url: url.href, generatedAt: new Date().toISOString(),
  scope: 'SYS-relations, campagne ME1, Shepard femme et Kaidan',
  preparation: 'Les missions intercalées et les issues de Virmire sont préparées dans Node à partir des exports publics. Tous les choix de relation sont joués dans le navigateur.',
  checks: [], files: [], captures: [], transfers: [], errors: [],
};
const desktop = { width: 1060, height: 800 };
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
report.browser = browser.version();
const page = await browser.newPage({ viewport: desktop, acceptDownloads: true });
page.setDefaultTimeout(90000);
const served = new Map();
page.on('pageerror', error => report.errors.push(error.message));
page.on('response', response => {
  const uri = new URL(response.url());
  if (uri.origin !== url.origin) return;
  if (response.status() >= 400 && !uri.pathname.endsWith('/favicon.ico')) report.errors.push(response.url());
  if (response.status() !== 200 || served.has(uri.pathname) ||
    !/\/assets\/[^/]+\.(?:css|js)$/.test(uri.pathname)) return;
  served.set(uri.pathname, response.body().then(bytes => {
    report.files.push({ path: uri.pathname, sha256: sha(bytes) });
  }).catch(error => report.errors.push(error.message)));
});
const action = name => page.locator('[data-do="' + name + '"]').first();
const card = page.locator('#bond-kaidan');
const link = page.locator('#bond-link-kaidan');
const stage = id => card.locator('[data-bond-stage="' + id + '"]');
const choice = id => card.locator('[data-bond-action="' + id + '"]');
const focused = async locator => assert.ok(await locator.evaluate(el => el === document.activeElement));
const check = label => { report.checks.push(label); console.log(label); };
async function capture(file) {
  const bytes = await page.screenshot({ path: resolve(output, file), animations: 'disabled' });
  report.captures.push({ file, sha256: sha(bytes), viewport: page.viewportSize() });
}
async function ready() {
  await page.locator('#hud:not(.hidden) .location').waitFor();
  await page.locator('#transition.active,#overlay .screen,#overlay .dialogue').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => '__RELAY_TEST__' in window), false);
}
async function readDossier(label) {
  await ready();
  await page.keyboard.press('KeyC');
  await link.click();
  await stage(label).waitFor();
  assert.ok(await card.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
}
async function close() {
  await action('close').click();
  await ready();
}
async function exported() {
  await close();
  await page.keyboard.press('Escape');
  const [download] = await Promise.all([page.waitForEvent('download'), action('export').click()]);
  const bytes = await readFile(await download.path());
  const state = decodeSave(bytes.toString());
  assert.ok(state);
  report.transfers.push({ direction: 'export', zone: state.zone, actions: state.companionBonds.events.map(e => e.action), sha256: sha(bytes) });
  await close();
  return state;
}
async function imported(state) {
  const buffer = Buffer.from(encodeSave(state));
  assert.ok(decodeSave(buffer.toString()), 'Sauvegarde préparée invalide');
  await ready();
  await page.keyboard.press('Escape');
  await action('quit').click();
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), action('import').click()]);
  await picker.setFiles({ name: 'campagne.json', mimeType: 'application/json', buffer });
  report.transfers.push({ direction: 'import', zone: state.zone, completed: state.completed, lost: state.lost, sha256: sha(buffer) });
  await ready();
}
function finish(state, zone, outcome) {
  const destination = travelCampaign(state, zone);
  assert.ok(destination.ok, destination.reason);
  if (zone === 'citadel') assert.ok(recruit(state, 'tali'));
  for (const id of zoneEncounters(zone)) {
    assert.ok(winEncounter(state, id), id);
    if (id === 'eden-prime:encounter-1') {
      assert.ok(confirmEdenSupport(state).ok);
      assert.ok(recordEdenDigClue(state).ok);
    }
  }
  assert.ok(completeZone(state, zone, outcome), zone);
  assert.ok(travelCampaign(state, 'normandy').ok);
}
async function confirm(id, next) {
  await choice(id).click();
  const prompt = page.locator('.dialogue[data-current-topic="bond-' + id + '"]');
  await focused(prompt.locator('[data-conversation-back]'));
  await page.keyboard.press('Tab');
  await focused(prompt.locator('[data-reply-id="' + id + '"]'));
  await page.keyboard.press('Enter');
  const answer = page.locator('.dialogue[data-selected-reply="' + id + '"]');
  const response = await answer.locator('.dialogue-text').innerText();
  assert.match(await answer.locator('.speaker').innerText(), /kaidan/i);
  if (id === 'invite') await capture('invitation.png');
  await answer.locator('[data-conversation-end]').click();
  assert.equal(await stage(next).locator('.bond-reply p').innerText(), response);
}

try {
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.locator('script[src*="/@vite/client"]').count(), 0);
  await action('title-settings').click();
  await page.locator('#completion-quality').selectOption('economy');
  await page.locator('#motion-setting').check();
  await page.locator('#sound-setting').uncheck();
  await action('close').click();
  await action('new').click();
  await page.locator('#new-appearance').selectOption('female');
  await action('begin').click();
  await page.getByRole('button', { name: 'Je rejoins le briefing.' }).click();

  await readDossier('none');
  assert.equal(await card.locator('[data-bond-action],[data-do="companion-note"]').count(), 0);
  await focused(card.locator('[data-bond-target="talk"]'));
  await page.keyboard.press('Enter');
  await page.locator('.dialogue [data-topic-id="implants"]').click();
  await page.locator('.dialogue [data-conversation-back]').click();
  await page.locator('.dialogue [data-conversation-end]').click();
  await readDossier('none');
  await card.locator('[data-choice="friendship"]').click();
  await card.locator('[data-choice="romantic-interest"]').press('Enter');
  await card.locator('[data-companion-note="romantic-interest"]').waitFor();
  await choice('befriend').click();
  await page.keyboard.press('Escape');
  await focused(choice('befriend'));
  await stage('none').waitFor();
  check('Un vrai sujet ouvre les deux parcours. La note et une proposition annulée ne créent aucun lien.');

  await confirm('befriend', 'friends');
  assert.equal(await choice('invite').count(), 0);
  const initial = await exported();
  assert.deepEqual(initial.companionBonds.events.map(e => e.action), ['befriend']);
  assert.ok(confirmCampaignBriefing(initial).ok);
  assert.ok(applyResolveCitadel(initial, 'nihlus', 'colony').ok);
  for (const zone of ['eden-prime', 'citadel', 'therum']) finish(initial, zone);
  await imported(initial);
  await readDossier('friends');
  await focused(choice('invite'));
  await confirm('invite', 'invited');
  assert.equal(await choice('decline').count(), 1);
  await confirm('accept', 'partners');
  await focused(choice('end'));
  await choice('end').click();
  assert.match(await page.locator('[data-reply-id="end"] small').innerText(), /définitive/);
  await page.locator('[data-conversation-back]').click();
  await focused(choice('end'));
  await stage('partners').waitFor();
  await capture('couple.png');
  check('Après Thérum, invitation, réponse distincte au clavier, puis rupture annulée sans perte du couple.');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await action('continue').click();
  await readDossier('partners');
  await card.locator('.bond-history summary').click();
  assert.equal(await card.locator('.bond-history li').count(), 2);
  await card.locator('[data-bond-target="directory"]').click();
  await focused(link);
  await close();
  await page.keyboard.press('KeyJ');
  await page.locator('[data-do="journal-tab"][data-id="reports"]').click();
  const journal = page.locator('[data-bond-report="kaidan"]');
  assert.match(await journal.innerText(), /En couple/);
  assert.doesNotMatch(await page.locator('[data-narrative-summary]').innerText(), /Note privée|Intérêt romantique/);
  const couple = await exported();
  assert.deepEqual(couple.companionBonds.events.map(e => e.action), ['befriend', 'invite', 'accept']);
  assert.equal(couple.companionRelations.kaidan, 'romantic-interest');
  for (const key of ['inventory', 'party', 'recruited', 'lost', 'xp', 'credits', 'choices', 'story'])
    assert.deepEqual(couple[key], initial[key], key);
  check('La reprise conserve réponses et note séparées. Le journal indique le couple sans exposer la note.');

  await page.setViewportSize({ width: 390, height: 844 });
  await readDossier('partners');
  await focused(choice('end'));
  for (const control of [card.locator('h3'), choice('end')]) {
    assert.ok(await control.evaluate(el => {
      const r = el.getBoundingClientRect(), area = el.closest('.screen-body').getBoundingClientRect();
      return r.top >= area.top && r.bottom <= area.bottom;
    }));
  }
  await capture('mobile.png');
  await confirm('end', 'ended');
  assert.equal(await card.locator('[data-bond-action]').count(), 0);
  await close();
  await page.setViewportSize(desktop);
  check('Sur 390 × 844, la commande reste visible et la rupture demande une confirmation.');

  // Two branches of the same public export, before the separate break-up test.
  finish(couple, 'feros', 'save');
  const away = structuredClone(couple);
  assert.ok(travelCampaign(away, 'virmire').ok);
  const { x, z } = RESOLVE_VIRMIRE_POIS.briefing;
  away.position = { x, z };
  assert.ok(applyResolveVirmireInteraction(away, 'resolve:virmire:briefing', 'send-kaidan').ok);
  await imported(away);
  await readDossier('partners');
  assert.equal(await stage('partners').getAttribute('data-bond-status'), 'away');
  assert.equal(await card.locator('[data-bond-action],[data-do="companion-note"]').count(), 0);
  await close();
  finish(couple, 'virmire', 'save-ashley');
  await imported(couple);
  await readDossier('partners');
  assert.equal(await stage('partners').getAttribute('data-bond-status'), 'lost');
  assert.match(await card.innerText(), /En deuil/);
  assert.equal(await card.locator('[data-bond-action],[data-do="companion-note"]').count(), 0);
  assert.equal(await page.locator('[data-do="conversation"][data-id="kaidan"]').count(), 0);
  await capture('deuil.png');
  check('Affectation ailleurs, puis perte sur Virmire. Historique lisible sans action ni conversation avec la personne disparue.');
  await Promise.all(served.values());
  assert.ok(report.files.some(file => /\/assets\/index-.+\.js$/.test(file.path)));
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.errors.push(error.message);
  await capture('erreur.png').catch(() => {});
  throw error;
} finally {
  await browser.close();
  await writeFile(resolve(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
}
