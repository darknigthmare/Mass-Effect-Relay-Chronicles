// Public controls only. Build the friendships with native game transactions,
// then play every declaration, decision and consent through the browser.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { getCompanionBond, changeCompanionBond } from '../src/companion-relations.js';
import { readTopic } from '../src/story.js';
import {
  SAVE_KEY, newGame, confirmCampaignBriefing, travelCampaign, winEncounter, completeZone,
  recruit, zoneEncounters, decodeSave, encodeSave,
} from '../src/state.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4335/';
const output = process.env.LOT35_LIENS_DIR || 'docs/lot35/qa';
const desktop = { width: 1180, height: 820 };
const mobile = { width: 390, height: 844 };
const implementationPaths = [
  'src/companion-relations.js', 'src/companion-bond-data.js',
  'src/completion-narrative-ui.js', 'src/completion-relations.css',
];
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-compositing', '--disable-accelerated-2d-canvas'],
});
const report = {
  baseCommit: 'b596a85c75dbb6629991523ddfb743116dac66d5',
  url, browser: browser.version(), passed: false, errors: [], checks: [], captures: [],
  preparation: 'Horloge navigateur pilotée. Missions, recrutement et amitiés préparés avec les fonctions de campagne. Import public sur le titre. Les déclarations, décisions et réponses sont jouées depuis Commando et relues dans la sauvegarde automatique.',
  runs: [],
};

function finish(state, zone, choice) {
  assert.ok(travelCampaign(state, zone).ok);
  if (zone === 'citadel') assert.ok(recruit(state, 'tali'));
  for (const id of zoneEncounters(zone)) assert.ok(winEncounter(state, id));
  assert.ok(completeZone(state, zone, choice));
  assert.ok(travelCampaign(state, 'normandy').ok);
}
function friendship(state, id, topic) {
  assert.ok(readTopic(state, id, topic).ok);
  assert.ok(changeCompanionBond(state, id, 'befriend').ok);
}
function aboard(appearance) {
  const state = newGame({ appearance });
  friendship(state, 'kaidan', 'implants');
  assert.ok(confirmCampaignBriefing(state).ok);
  finish(state, 'eden-prime');
  friendship(state, 'ashley', 'famille');
  finish(state, 'citadel');
  assert.equal(getCompanionBond(state, 'liara'), null);
  finish(state, 'therum');
  friendship(state, 'liara', 'archaeology');
  assert.deepEqual(getCompanionBond(state, 'liara', { editable: true }).actions, []);
  finish(state, 'noveria', 'release');
  return state;
}

const page = await browser.newPage({ viewport: desktop, hasTouch: true, reducedMotion: 'reduce' });
const card = id => page.locator('#bond-' + id);
const button = (id, action) => card(id).locator(`[data-bond-action="${action}"]`);
const stateOf = (id, stage) => card(id).locator(`[data-bond-stage="${stage}"]`);
const saved = async () => decodeSave(await page.evaluate(key => localStorage.getItem(key), SAVE_KEY));
const focused = async el => assert.ok(await el.evaluate(node => node === document.activeElement));
async function activate(el) {
  if (page.viewportSize().width === mobile.width) {
    // Chromium counts taps close together as one multi-click, even when
    // the DOM changes between them. Honour the game's activation guard.
    await page.waitForTimeout(620);
    await el.tap();
  } else await el.press('Enter');
}

async function load(state, viewport, scenario) {
  console.log(scenario);
  report.runs.push({ scenario, appearance: state.appearance, viewport, lost: [...state.lost], choices: [] });
  await page.setViewportSize(viewport);
  const buffer = Buffer.from(encodeSave(state));
  assert.ok(decodeSave(buffer.toString()));
  await page.locator('#save-import').setInputFiles({ name: 'campagne.json', mimeType: 'application/json', buffer });
  await page.locator('#transition.active').waitFor({ state: 'attached' });
  await page.clock.fastForward(5100);
  await page.locator('#hud:not(.hidden) .location').waitFor();
  await page.locator('#transition.active,#overlay .screen,#overlay .dialogue').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => '__RELAY_TEST__' in window), false);
  await page.keyboard.press('KeyC');
  await page.locator('.bond-shortcuts').waitFor();
  assert.deepEqual((await saved()).companionBonds, state.companionBonds);
}

async function capture(id) {
  const file = join(output, 'liens-' + id + '.png');
  await page.clock.fastForward(340);
  const bytes = await page.screenshot({ path: file, animations: 'disabled' });
  report.captures.push({ file, sha256: createHash('sha256').update(bytes).digest('hex'), viewport: page.viewportSize() });
}
async function inspect(id) {
  await activate(page.locator('#bond-link-' + id));
  assert.ok(await card(id).evaluate(el => el.scrollWidth <= el.clientWidth + 1));
}
async function prompt(id, action) {
  await activate(button(id, action));
  const panel = page.locator(`.dialogue[data-current-topic="bond-${action}"]`);
  await focused(panel.locator('[data-conversation-back]'));
  assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  return panel.locator(`[data-reply-id="${action}"]`);
}
async function play(id, action, stage, second) {
  console.log(id, action, stage);
  const before = await saved();
  const choice = await prompt(id, action);
  if (page.viewportSize().width === mobile.width) await activate(choice);
  else {
    await page.keyboard.press('Tab');
    await focused(choice);
    await page.keyboard.press('Enter');
  }
  const reply = member => page.locator(`.dialogue[data-conversation-id="${member}"][data-selected-reply]`);
  const firstText = await reply(id).locator('.dialogue-text').innerText();
  let secondText;
  if (second) {
    await activate(reply(id).locator('[data-reply-id="listen"]'));
    secondText = await reply(second).locator('.dialogue-text').innerText();
    assert.notEqual(firstText, secondText);
  }
  await activate(reply(second || id).locator('[data-conversation-end]'));
  await stateOf(id, stage).waitFor();
  assert.equal(await card(id).locator('.bond-reply p').innerText(), firstText);
  if (second) assert.equal(await card(second).locator('.bond-reply p').innerText(), secondText);
  const after = await saved();
  assert.equal(after.companionBonds.events.length, before.companionBonds.events.length + 1);
  assert.equal(getCompanionBond(after, id).stage, stage);
  const event = after.companionBonds.events.at(-1);
  assert.equal(event.companion, id);
  assert.equal(event.action, action);
  report.runs.at(-1).choices.push({ ...event, stage, ...(second && { otherStage: getCompanionBond(after, second).stage }) });
  return after;
}

function passed(id, observed, note, limits) {
  report.checks.push({ id: 'CHC-' + id, passed: true, complete: true, observed, note, limits, implementationPaths });
}

try {
  page.setDefaultTimeout(25000);
  // Keep this single-page run on the sources loaded at the start when
  // developers edit unrelated modules on the local Vite server.
  await page.routeWebSocket('**/?token=*', () => {});
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('response', res => {
    if (res.status() >= 400 && !res.url().endsWith('/favicon.ico')) report.errors.push(res.status() + ' ' + res.url());
  });
  const time = Date.now();
  await page.clock.install({ time: new Date(time) });
  await page.clock.pauseAt(new Date(time + 3600000));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await load(aboard('male'), desktop, 'Ashley puis Liara · réponse à Ashley');
  await inspect('ashley');
  assert.equal(await button('kaidan', 'invite').count(), 0);
  await play('ashley', 'invite', 'invited');
  await inspect('liara');
  assert.equal(await button('liara', 'invite').count(), 0);
  const ashleyPending = await play('liara', 'confide', 'interested');
  for (const id of ['ashley', 'liara']) {
    assert.equal(await card(id).locator('[data-bond-action]').count(), 3);
    assert.equal(await button(id, 'accept').count(), 0);
  }
  await capture('declarations');
  await prompt('liara', 'yield');
  await page.keyboard.press('Escape');
  await button('liara', 'yield').waitFor();
  assert.deepEqual((await saved()).companionBonds, ashleyPending.companionBonds);
  await play('liara', 'yield', 'platonic', 'ashley');
  await focused(button('ashley', 'accept'));
  const couple = await play('ashley', 'accept', 'partners');
  finish(couple, 'virmire', 'save-kaidan');
  await load(couple, desktop, 'Décès d’Ashley après engagement');
  await inspect('ashley');
  assert.equal(await card('ashley').locator('[data-bond-action]').count(), 0);
  assert.match(await card('ashley').innerText(), /En deuil/i);
  assert.deepEqual(getCompanionBond(await saved(), 'ashley').history.map(item => item.id), ['befriend', 'invite', 'choose', 'accept']);
  await capture('ashley');
  passed('romance-ashley',
    'Shepard homme invite Ashley, entend Liara et choisit Ashley. Le couple exige une réponse distincte. Après sa mort sur Virmire, Ashley garde quatre échanges en mémoire et aucune action.',
    'Invitation d’Ashley, décision à trois et deuil vérifiés après import.',
    'Scènes écrites pour le jeu et étapes de sa campagne ME1. Aucune cinématique reproduite.');

  await load(aboard('female'), mobile, 'Liara puis Kaidan · choix de Kaidan au toucher');
  await inspect('liara');
  assert.equal(await button('ashley', 'invite').count(), 0);
  await play('liara', 'invite', 'invited');
  await inspect('kaidan');
  const kaidanPending = await play('kaidan', 'confide', 'interested');
  await capture('kaidan');
  await play('kaidan', 'choose', 'invited', 'liara');
  await play('kaidan', 'accept', 'partners');
  await play('kaidan', 'end', 'ended');
  assert.equal(await card('kaidan').locator('[data-bond-action]').count(), 0);
  passed('romance-kaidan',
    'Avec Shepard femme, Kaidan déclare ses sentiments après l’invitation de Liara. Sa sélection laisse une invitation à confirmer. Le couple puis la rupture sont relus dans la sauvegarde.',
    'Parcours de Kaidan, choix exclusif, consentement et rupture vérifiés au toucher.',
    'Les profils sont ceux de la campagne ME1 du dépôt. Les répliques sont originales.');

  await load(kaidanPending, desktop, 'Reprise de la décision · choix de Liara');
  await inspect('liara');
  await play('liara', 'choose', 'invited', 'kaidan');
  await play('liara', 'accept', 'partners');
  assert.equal(await card('kaidan').locator('[data-bond-action]').count(), 0);
  await capture('liara');

  await load(ashleyPending, desktop, 'Autre issue · conserver les deux amitiés');
  await inspect('ashley');
  await play('ashley', 'neither', 'platonic', 'liara');
  await stateOf('liara', 'platonic').waitFor();
  assert.equal(await page.locator('[data-bond-action="accept"]').count(), 0);

  finish(kaidanPending, 'virmire', 'save-ashley');
  await load(kaidanPending, desktop, 'Décès de Kaidan avant le choix · Liara garde sa propre réponse');
  await inspect('liara');
  assert.equal(await page.locator('[data-bond-other]').count(), 0);
  assert.equal(await card('kaidan').locator('[data-bond-action]').count(), 0);
  await play('liara', 'decline', 'platonic');
  passed('romance-liara',
    'Liara rejoint le groupe à Thérum. Une mission sépare son amitié et l’invitation. Deux reprises du même choix montrent son engagement explicite ou un refus après la mort de Kaidan.',
    'Recrutement, progression et décision avec chacun des deux profils vérifiés.',
    'La progression utilise les étapes de mission du dépôt et ses dialogues originaux.');
  passed('conflit-amoureux',
    'Les deux ordres de déclaration, les trois issues et l’annulation sont joués. Chaque décision reçoit deux répliques et une écriture. Après la perte de Kaidan, aucune discussion à trois ne subsiste.',
    'Arbitrage partagé, mémorisé et distinct du consentement final.',
    'Discussion facultative entre Liara et un équipier humain présent. Les notes personnelles restent privées.');
  for (const { lost, choices } of report.runs) {
    for (const { companion, other } of choices) {
      assert.ok(!lost.includes(companion) && !lost.includes(other), 'Un interlocuteur était indisponible au début de la scène.');
    }
  }
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  console.log((await page.locator('#overlay').innerText()).slice(0,480));
  await capture('failure');
  report.errors.push(error.message);
  throw error;
} finally {
  await browser.close();
  await writeFile(join(output, 'liens.json'), JSON.stringify(report, null, 2) + '\n');
}
