import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { afterBeacon, beforeHandoff, beforeSupport } from '../tests/helpers/commando-topics.js';
import { decodeSave, encodeSave, SAVE_KEY } from '../src/state.js';
import { edenFieldPOIs } from '../src/eden-prologue.js';
import { WORLD_ZONES } from '../src/world-data.js';
import { CHAPTERS } from '../src/game-data.js';
import { getNormandyCommand } from '../src/continuation-dialogues.js';

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4530/');
const dir = process.env.COMMANDO_OUTPUT || 'test-results/lot30-commando';
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const supportOnly = process.argv.includes('--support-only');
const fromAudience = process.argv.includes('--from-audience');
const desktop = supportOnly || fromAudience ? { width: 820, height: 620 } : { width: 1120, height: 810 };
await mkdir(dir, { recursive: true });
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
const page = await browser.newPage({ viewport: desktop, reducedMotion: 'no-preference' });
page.setDefaultTimeout(180000);
const report = {
  passed: false,
  fromAudience,
  baseCommit: '816ce2368c714c0ab3fc8b2091c97c766b5f7628',
  browser: browser.version(),
  url: url.href,
  scope:
    'Compilation Vite du lot 30. Sauvegardes préparées par les transactions publiques de campagne pour les étapes intermédiaires et les positions. Choix par les contrôles de jeu. Aucune comparaison de script officiel ni nouvelle pose de personnage.',
  criteria: [],
  captures: [],
  files: [],
  transfers: [],
  errors: [],
};
const served = new Map();
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('response', (r) => {
  const path = new URL(r.url()).pathname;
  if (r.status() >= 400 && !path.endsWith('/favicon.ico')) report.errors.push(r.url());
  if (r.status() === 200 && !served.has(path) && (/^\/assets\/[^/]+\.(js|css)$/.test(path) || path === '/')) {
    served.set(
      path,
      r
        .body()
        .then((bytes) => report.files.push({ path, sha256: hash(bytes) }))
        .catch((e) => report.errors.push(e.message)),
    );
  }
});
const check = (id, observed) => {
  report.criteria.push({ id, passed: true, observed });
  console.log(id, observed);
};
const button = (name, id) => page.locator('[data-do="' + name + '"]' + (id ? '[data-id="' + id + '"]' : '')).first();
const dialog = (who, topic) =>
  page.locator('.dialogue[data-conversation-id="' + who + '"]' + (topic ? '[data-current-topic="' + topic + '"]' : ''));
const reply = (who, id) =>
  dialog(who)
    .locator('[data-reply-id="' + id + '"]')
    .press('Enter');
async function capture(file) {
  console.log('capture', file);
  const bytes = await page.screenshot({ path: join(dir, file + '.png'), animations: 'disabled' });
  report.captures.push({ file: file + '.png', sha256: hash(bytes), viewport: page.viewportSize() });
}
async function ready() {
  await page.locator('#hud:not(.hidden) .location').waitFor();
  await page.locator('#transition.active,#overlay .dialogue,#overlay .screen').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => Object.hasOwn(window, '__RELAY_TEST__')), false);
}
async function load(state, position, first = false) {
  console.log('import', state.zone, position?.id);
  if (!first) {
    await ready();
    await page.keyboard.press('Escape');
    await button('quit').press('Enter');
  }
  assert.ok(position?.id, 'Le point demandé doit exister dans la zone.');
  if (position) state.position = { x: position.x, z: position.z };
  const bytes = Buffer.from(encodeSave(state));
  assert.ok(decodeSave(bytes.toString()));
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), button('import').press('Enter')]);
  await picker.setFiles({ name: state.zone + '.json', mimeType: 'application/json', buffer: bytes });
  report.transfers.push({ action: 'import', zone: state.zone, sha256: hash(bytes) });
  await ready();
  assert.equal(await page.locator('#hud .location h2').innerText(), WORLD_ZONES[state.zone].label);
}
async function saved() {
  const raw = await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);
  const state = decodeSave(raw);
  assert.ok(state);
  report.transfers.push({ action: 'lecture', zone: state.zone, sha256: hash(raw) });
  return state;
}
async function topic(who, id) {
  await ready();
  await page.keyboard.press('KeyC');
  await button('conversation', who).press('Enter');
  await dialog(who)
    .locator('[data-topic-id="' + id + '"]')
    .press('Enter');
  await dialog(who, id).waitFor();
  return dialog(who, id).locator('.dialogue-text').innerText();
}
async function leave(who) {
  await dialog(who).locator('[data-conversation-back]').press('Enter');
  await dialog(who).locator('[data-conversation-end]').press('Enter');
  await ready();
}
async function enter() {
  console.log('interaction');
  await ready();
  await page.keyboard.press('KeyE');
}
async function replyThenLeave(who, id) {
  await reply(who, id);
  await dialog(who).locator('.dialogue-note').waitFor();
  const response = await dialog(who).locator('.dialogue-text').innerText();
  await leave(who);
  return response;
}
async function exercise() {
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.locator('script[src*="/@vite/client"]').count(), 0);
  await button('title-settings').press('Enter');
  await page.locator('#completion-quality').selectOption('economy');
  await button('close').press('Enter');
  if (fromAudience) return exerciseAudience(beforeHandoff(), true);
  const first = beforeSupport();
  await load(first, edenFieldPOIs(first)[0], true);
  await enter();
  const opening = dialog('eden-prologue', 'eden-prime:support');
  await opening.waitFor();
  for (const id of ['support', 'comfort', 'report'])
    assert.equal(await opening.locator('[data-reply-id="' + id + '"]').count(), 1);
  const firstPortrait = await opening.locator('.dialogue-portrait').evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  });
  assert.ok(Math.abs(firstPortrait.width / firstPortrait.height - 0.75) < 0.02);
  report.firstPortrait = firstPortrait;
  await capture('soutien');
  if (supportOnly) return;
  await reply('eden-prologue', 'leave');
  await ready();
  assert.equal((await saved()).recruited.includes('ashley'), false);
  await enter();
  await reply('eden-prologue', 'comfort');
  await ready();
  const helped = await saved();
  assert.equal(helped.campaignProgress.prologue.supportTone, 'comfort');
  const aboard = afterBeacon(helped);
  await load(
    aboard,
    WORLD_ZONES.normandy.conversationPois.find((p) => p.id === 'normandy:talk-chakwas'),
  );
  await enter();
  await dialog('chakwas').locator('[data-topic-id="vision"]').press('Enter');
  const medical = dialog('chakwas', 'vision');
  await medical.waitFor();
  assert.match(await medical.locator('.dialogue-text').innerText(), /infirmerie/);
  const inspect = () =>
    medical.evaluate((el) => {
      const p = el.querySelector('.dialogue-portrait'),
        art = getComputedStyle(p),
        display = getComputedStyle(el.querySelector('.speaker'), '::after');
      return {
        atlas: art.backgroundImage.split('/').at(-1).split('"')[0],
        frame: art.backgroundPosition,
        ratio: p.clientWidth / p.clientHeight,
        animation: display.animationName,
      };
    });
  const presentation = await inspect();
  console.log(presentation);
  report.monitor = presentation;
  assert.equal(presentation.atlas, 'npc-atlas.png');
  assert.equal(presentation.frame, '100% 0%');
  assert.ok(Math.abs(presentation.ratio - 0.75) < 0.02);
  assert.equal(presentation.animation, 'infirmary-monitor');
  await capture('infirmerie');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal((await inspect()).animation, 'none');
  await replyThenLeave('chakwas', 'images');
  check(
    'DIA-chakwas-etat-de-shepard',
    'Après la balise, la consultation sur le pont médical affiche la case de Chakwas au bon ratio et un tracé de constantes animé, désactivé en mouvement réduit. Le portrait reste fixe.',
  );
  const unit = await topic('ashley', 'service');
  assert.match(unit, /attendu avec moi/);
  await replyThenLeave('ashley', 'remember');
  assert.equal((await saved()).story.choices['ashley:service'], 'remember');
  check(
    'DIA-ashley-apres-recrutement',
    'Après annulation et reprise du soutien, le ton choisi sur Eden Prime est reconnu à bord. Les tests natifs comparent les trois tons et les anciennes sauvegardes.',
  );
  await page.setViewportSize({ width: 390, height: 844 });
  const family = await topic('ashley', 'famille');
  assert.match(family, /sœurs/);
  await capture('lettres');
  const answer = await replyThenLeave('ashley', 'uniform');
  assert.match(answer, /anniversaires/);
  assert.ok((await topic('ashley', 'famille')).includes(answer));
  await leave('ashley');
  check(
    'DIA-ashley-famille',
    'Le sujet sur les messages de ses sœurs mène à une confidence sur les absences aux anniversaires. La réponse persiste à la relecture sur écran étroit.',
  );
  await page.setViewportSize(desktop);
  await page.keyboard.press('KeyG');
  await page.locator('[data-normandy-command="anderson"]').waitFor();
  await button('close').press('Enter');
  await ready();
  await exerciseAudience(beforeHandoff(await saved()), false);
}
async function exerciseAudience(audience, first) {
  await load(
    audience,
    WORLD_ZONES.citadel.pois.find((p) => p.id === 'citadel:objective'),
    first,
  );
  await enter();
  const flow = 'campaign:investiture';
  for (const id of ['continue', 'duty', 'continue', 'orders', 'back', 'thanks', 'continue']) await reply(flow, id);
  await dialog(flow, 'ready').waitFor();
  const pending = await saved();
  assert.equal(pending.flags.spectre, undefined);
  assert.equal(pending.completed.includes('citadel'), false);
  if (!fromAudience) await capture('passation');
  await reply(flow, 'finish');
  await page
    .locator('.dialogue:not([data-conversation-id="campaign:investiture"]) [data-do="dialogue-choice"]')
    .first()
    .press('Enter');
  await ready();
  const command = await saved();
  assert.equal(command.zone, 'normandy');
  assert.equal(command.xp, pending.xp + CHAPTERS.citadel.reward);
  assert.equal(command.credits, pending.credits + 180);
  assert.ok(getNormandyCommand(command));
  await load(
    command,
    WORLD_ZONES.normandy.pois.find((p) => p.id === 'normandy:briefing'),
  );
  await enter();
  await dialog('normandy-command').waitFor();
  if (!fromAudience) await capture('ordres');
  await reply('normandy-command', 'feros');
  await page.locator('[data-normandy-command="shepard"]').waitFor();
  await page.locator('[data-destination="feros"]').waitFor();
  const staged = await saved();
  assert.equal(staged.campaignProgress.commandDestination, null);
  assert.equal(staged.zone, 'normandy');
  report.orders = {
    beforeConfirmation: pending.flags.spectre === true,
    afterConfirmation: command.flags.spectre,
    rewardXP: command.xp - pending.xp,
    rewardCredits: command.credits - pending.credits,
    projectedPlanet: await page.locator('[data-destination="feros"]').getAttribute('data-destination'),
    departed: staged.campaignProgress.commandDestination,
  };
  await button('close').press('Enter');
  await ready();
  check(
    'DIA-anderson-transmission',
    'La confirmation finale transfère le commandement, ramène le commando à bord et ouvre le poste de briefing de Joker. Préparer Féros ne décide pas encore de la destination.',
  );
  const krogan = await topic('wrex', 'genophage');
  assert.match(krogan, /clans/);
  if (!fromAudience) await capture('clans');
  const position = await replyThenLeave('wrex', 'hope');
  assert.match(position, /enfants/);
  const finished = await saved();
  assert.equal(finished.story.choices['wrex:genophage'], 'hope');
  report.clans = { opening: krogan, response: position, answer: finished.story.choices['wrex:genophage'] };
  if (!fromAudience) {
    assert.equal(finished.story.choices['ashley:famille'], 'uniform');
    assert.equal(finished.story.choices['chakwas:vision'], 'images');
  }
  check(
    'DIA-wrex-genophage',
    'Le constat démographique et la critique des clans mènent à une réponse sur la survie du peuple. L’autre voie aborde le passé de mercenaire. Réécriture originale.',
  );
}
try {
  await exercise();
  await Promise.all(served.values());
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.stack;
  await capture('failure').catch(() => {});
  throw error;
} finally {
  await writeFile(
    join(dir, supportOnly ? 'commando-soutien.json' : fromAudience ? 'commando-audience.json' : 'commando.json'),
    JSON.stringify(report, null, 2) + '\n',
  );
  await browser.close();
}
