import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { dialogueFixture } from '../tests/helpers/dialogue-resume.js';
import { encounterFixture } from '../tests/helpers/lot34-encounters.js';
import { SAVE_KEY, decodeSave, encodeSave } from '../src/state.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4335/';
const output = process.env.LOT35_KAIDAN_DIR || 'docs/lot35/qa';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-gpu-compositing',
    '--disable-accelerated-2d-canvas',
  ],
});
const report = {
  baseCommit: 'b596a85c75dbb6629991523ddfb743116dac66d5',
  url,
  browser: browser.version(),
  clock: 'Horloge de Chromium pilotée par Playwright pour les transitions et les captures.',
  passed: false,
  errors: [],
  checks: [],
  captures: [],
  fixtures:
    'Retours à bord après la Citadelle et deuxième rencontre sur Eden Prime. Sauvegardes préparées par le moteur puis importées depuis le titre. Aucun choix de dialogue de Kaidan préenregistré.',
  branches: [],
};
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

let page;
const action = (id, value) =>
  page.locator('[data-do="' + id + '"]' + (value ? '[data-id="' + value + '"]' : '')).first();
const dialogue = (id) => page.locator('.dialogue[data-conversation-id="kaidan"][data-current-topic="' + id + '"]');
const reply = (id) => page.locator('.dialogue [data-reply-id="' + id + '"]');
const saved = async () => decodeSave(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));

async function openSave(state, viewport) {
  await page?.close();
  page = await browser.newPage({ viewport, hasTouch: true, reducedMotion: 'reduce' });
  page.setDefaultTimeout(40000);
  const now = Date.now();
  await page.clock.install({ time: new Date(now) });
  await page.clock.pauseAt(new Date(now + 3600000));
  page.on('pageerror', (e) => report.errors.push(e.message));
  page.on('response', (res) => {
    const path = new URL(res.url()).pathname;
    if (res.status() >= 400 && path !== '/favicon.ico') report.errors.push(res.status() + ' ' + path);
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page
    .locator('#save-import')
    .setInputFiles({ name: 'kaidan.json', mimeType: 'application/json', buffer: Buffer.from(encodeSave(state)) });
  await page.clock.fastForward(5100);
  await page.clock.fastForward(100);
  await page.locator('#hud:not(.hidden) .location').waitFor();
  await page.locator('#transition.active,#overlay .screen,#overlay .dialogue').waitFor({ state: 'hidden' });
  await page.locator('#toasts .toast').first().waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => Object.hasOwn(window, '__RELAY_TEST__')), false);
}

async function capture(name) {
  await page.clock.fastForward(100);
  const file = join(output, 'kaidan-' + name + '.png');
  const overflow = await page
    .locator('.dialogue-body,.dialogue-text,.dialogue-choices button')
    .evaluateAll((nodes) => nodes.filter((e) => e.scrollWidth > e.clientWidth + 2).map((e) => e.className));
  assert.deepEqual(overflow, []);
  const bytes = await page.screenshot({ path: file, animations: 'disabled' });
  report.captures.push({ file, ...page.viewportSize(), sha256: hash(bytes) });
}

async function next(id) {
  await page.locator('[data-do="ship-topic"][data-id="kaidan"][data-topic="' + id + '"]').press('Enter');
  await dialogue(id).waitFor();
  console.log('Dialogue', id);
  return dialogue(id).locator('.dialogue-text').innerText();
}

async function conversation(watch, followup, mobile) {
  console.log('Kaidan', watch, followup);
  const initial = dialogueFixture();
  const press = (node) => (mobile ? node.tap() : node.press('Enter'));
  await openSave(initial, mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 });
  await page.keyboard.press('c');
  assert.match(await next('implants'), /L2.*migraines/);
  await press(reply('crew-directory'));
  assert.match(await next('l2-watch'), /Eden Prime/);
  await reply(watch).waitFor();
  if (!mobile) await capture('quart');
  await press(reply(watch));
  await dialogue('l2-watch').locator('.dialogue-note').waitFor();
  const first = await saved();
  assert.equal(first.story.choices['kaidan:l2-watch'], watch);
  if (!mobile) {
    const text = await dialogue('l2-watch').locator('.dialogue-text').innerText();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await action('continue').press('Enter');
    await page.clock.fastForward(5100);
    await dialogue('l2-watch').waitFor();
    assert.equal(await dialogue('l2-watch').locator('.dialogue-text').innerText(), text);
    assert.equal(await reply('relay').count(), 0);
    assert.deepEqual((await saved()).story, first.story);
    report.restored = text;
  }
  await press(reply('crew-directory'));
  const text = await next('l2-followup');
  assert.match(text, watch === 'private' ? /canal privé/ : /Deux doigts/);
  await reply(followup).waitFor();
  await capture(watch);
  await press(reply(followup));
  await dialogue('l2-followup').locator('.dialogue-note').waitFor();
  const answer = await dialogue('l2-followup').locator('.dialogue-text').innerText();
  assert.match(answer, followup === 'tech' ? /Surcharge.*Projection.*Lévitation.*Barrière/ : /Gagarine/);
  await press(reply('crew-directory'));
  await action('conversation', 'kaidan').waitFor();
  assert.equal(await action('ship-topic', 'kaidan').count(), 0);
  const end = await saved();
  assert.deepEqual(
    end.story.heard.filter((id) => id.startsWith('kaidan:')),
    ['kaidan:implants', 'kaidan:l2-watch', 'kaidan:l2-followup'],
  );
  assert.equal(end.story.choices['kaidan:l2-followup'], followup);
  assert.equal(end.story.choices['kaidan:l2-watch'], watch);
  assert.ok(end.story.codex.includes('human-l2') && end.story.codex.includes('biotic'));
  assert.deepEqual(end.party, initial.party);
  assert.deepEqual(end.lost, initial.lost);
  report.branches.push({ watch, followup, text, answer });
}

async function powers() {
  console.log('Kaidan · combat');
  const mission = encounterFixture('eden-prime:encounter-2');
  mission.mode = 'wait';
  await openSave(mission, { width: 1366, height: 850 });
  await page.keyboard.press('e');
  await page.clock.fastForward(220);
  await action('enc-skip').press('Enter');
  await action('battle-actor', 'kaidan').waitFor();
  await page.keyboard.press('Digit2');
  await page.clock.fastForward(100);
  await page.locator('.battle-member.active[data-id="kaidan"]').waitFor();
  const buttons = page.locator('[data-do="battle-action"]');
  report.battleActions = await buttons.evaluateAll((nodes) => nodes.map((el) => el.dataset.id));
  const common = new Set(['shoot', 'burst', 'cover', 'reposition', 'advance', 'withdraw', 'medigel', 'signature']);
  assert.deepEqual(
    report.battleActions.filter((id) => !common.has(id)),
    ['overload', 'throw', 'lift', 'barrier'],
  );
  await capture('sentinelle');
}

try {
  await conversation('private', 'tech', false);
  await conversation('relay', 'training', true);
  await powers();
  assert.deepEqual(report.errors, []);
  report.checks.push({
    id: 'CHR-kaidan-alenko',
    passed: true,
    complete: true,
    observed:
      'Deux parcours à bord après la Citadelle, trois sujets chacun. La reprise restaure le canal privé. Le signe de relève mène à un autre échange sur écran étroit. Les quatre pouvoirs de Kaidan apparaissent dans la deuxième rencontre sur Eden Prime.',
    note: 'Les migraines liées aux L2 donnent lieu à deux décisions mémorisées. Kaidan distingue les capacités biotiques de la Surcharge ou revient sur sa formation.',
    limits:
      'Dialogues français originaux. Le contrôle couvre le profil L2 et la sélection de pouvoirs ME1 du projet, sans validation des scènes, des voix ou des valeurs du jeu commercial.',
    implementationPaths: [
      'src/continuation-banter.js',
      'src/kaidan-l2.js',
      'src/story-data.js',
      'src/story.js',
      'src/character-data.js',
      'src/game-data.js',
      'src/combat.js',
    ],
  });
  report.passed = true;
} catch (error) {
  report.errors.push(error.message.slice(0, 800));
  throw error;
} finally {
  await browser.close();
  await writeFile(join(output, 'kaidan.json'), JSON.stringify(report, null, 2) + '\n');
}
