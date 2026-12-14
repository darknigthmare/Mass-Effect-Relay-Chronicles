import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { dialogueFixture } from '../tests/helpers/dialogue-resume.js';
import { encodeSave, decodeSave, SAVE_KEY } from '../src/state.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4230/';
const output = process.env.LOT30_RESUME_DIR || 'test-results/lot30-resume';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: [
    '--disable-gpu-compositing',
    '--disable-accelerated-2d-canvas',
    '--no-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, hasTouch: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(120000);
const report = {
  passed: false,
  browser: browser.version(),
  url,
  baseCommit: '816ce2368c714c0ab3fc8b2091c97c766b5f7628',
  fixture:
    'Sauvegarde de retour à bord après la Citadelle, préparée par les transactions du moteur. Les interactions passent ensuite par les commandes publiques.',
  checks: [],
  observations: [],
  errors: [],
  captures: [],
  files: {},
};
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const pass = (message) => {
  report.observations.push(message);
  console.log(message);
};
const pending = [];
page.on('pageerror', (err) => report.errors.push(err.message));
page.on('response', (response) => {
  const path = new URL(response.url()).pathname;
  if (response.status() >= 400 && path !== '/favicon.ico') report.errors.push(response.status() + ' ' + path);
  if (response.status() === 200 && /^\/assets\/[^/]+\.(css|js)$/.test(path) && !report.files[path])
    pending.push(
      response
        .body()
        .then((bytes) => {
          report.files[path] = sha(bytes);
        })
        .catch((e) => report.errors.push(e.message)),
    );
});
const action = (id, value) =>
  page.locator('[data-do="' + id + '"]' + (value ? '[data-id="' + value + '"]' : '')).first();
const saved = async () => decodeSave(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));
const dialogue = page.locator('[data-conversation-id="garrus"][data-current-topic="procedure"]');
const answer = (id) => dialogue.locator('[data-reply-id="' + id + '"]');
const start = dialogueFixture();
const untouched = ({ playedSeconds, position, story, dialogueResume, ...state }) => state;
async function capture(name) {
  const clipping = await page
    .locator(
      '.dialogue-body, .dialogue-break, .dialogue-checkpoint, .dialogue-checkpoint button, .dialogue-break button',
    )
    .evaluateAll((nodes) => nodes.filter((el) => el.scrollWidth > el.clientWidth + 2).map((el) => el.className));
  const bytes = await page.screenshot({ path: join(output, name + '.png'), animations: 'disabled' });
  report.captures.push({ name, ...page.viewportSize(), sha256: sha(bytes), clipping });
  assert.deepEqual(clipping, []);
}
async function load() {
  await action('continue').press('Enter');
  await dialogue.waitFor();
  assert.equal(await page.evaluate(() => Object.hasOwn(window, '__RELAY_TEST__')), false);
}
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await action('title-settings').click();
  await page.locator('#completion-quality').selectOption('economy');
  await action('close').click();
  const [file] = await Promise.all([page.waitForEvent('filechooser'), action('import').click()]);
  await file.setFiles({ name: 'prologue.json', mimeType: 'application/json', buffer: Buffer.from(encodeSave(start)) });
  await page.locator('#hud:not(.hidden) .location h2').waitFor();
  await page.locator('#overlay .screen,#transition.active').waitFor({ state: 'hidden' });
  await page.keyboard.press('c');
  await action('ship-topic', 'garrus').press('Enter');
  await answer('results').waitFor();
  const first = await saved();
  assert.equal(first.dialogueResume.view, 'topic');
  assert.equal(first.dialogueResume.reply, null);
  assert.deepEqual(untouched(first), untouched(start));
  await capture('question');
  await page.keyboard.press('Escape');
  await action('dialogue-resume').waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.dataset.do), 'dialogue-resume');
  await action('manual-saves').click();
  await page.locator('#manual-save-name-1').fill('Conseil en attente');
  await action('manual-save', '1').click();
  await page.locator('[data-save-slot="1"][data-status="saved"]').waitFor();
  await action('manual-back').click();
  await action('dialogue-resume').waitFor();
  await action('dialogue-quit').click();
  await load();
  assert.deepEqual((await saved()).story, first.story);
  assert.equal(await answer('procedure').count(), 1);
  pass('Question non tranchée conservée après suspension, copie manuelle et retour au titre.');
  await answer('results').press('Enter');
  await dialogue.locator('[data-conversation-back]').waitFor();
  const before = await saved();
  assert.equal(before.dialogueResume.reply, 'results');
  const text = await dialogue.locator('.dialogue-text').innerText();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await load();
  assert.equal(await dialogue.locator('.dialogue-text').innerText(), text);
  assert.equal(await answer('procedure').count(), 0);
  assert.equal(await answer('results').count(), 0);
  assert.deepEqual((await saved()).story, before.story);
  assert.deepEqual(untouched(await saved()), untouched(start));
  pass(
    'La réponse enregistrée revient mot pour mot après rechargement de la page. Aucun second choix ou gain de ressources.',
  );
  await page.setViewportSize({ width: 360, height: 800 });
  await action('dialogue-suspend').tap();
  await capture('pause-mobile');
  const [download] = await Promise.all([page.waitForEvent('download'), action('export').tap()]);
  const exported = decodeSave((await readFile(await download.path())).toString());
  assert.deepEqual(exported.dialogueResume, before.dialogueResume);
  await action('manual-saves').tap();
  await action('manual-load', '1').tap();
  await answer('procedure').waitFor();
  await capture('reprise-mobile');
  await answer('procedure').tap();
  assert.equal((await saved()).story.choices['garrus:procedure'], 'procedure');
  await answer('crew-directory').tap();
  await action('conversation', 'garrus').waitFor();
  const after = await saved();
  assert.equal(Object.hasOwn(after, 'dialogueResume'), false);
  assert.deepEqual(untouched(after), untouched(start));
  assert.equal(after.story.heard.filter((key) => key === 'garrus:procedure').length, 1);
  pass(
    'Export depuis la pause, reprise tactile du point manuel antérieur, seconde branche indépendante et effacement du repère en revenant au commando.',
  );
  await Promise.all(pending);
  assert.deepEqual(report.errors, []);
  report.checks.push({ id: 'DIA-reponse-au-joueur-inactif', passed: true, observed: report.observations.join(' ') });
  report.passed = true;
} catch (error) {
  report.failure = error.message.slice(0, 750);
  await page.screenshot({ path: join(output, 'failure.png') }).catch(() => {});
  throw error;
} finally {
  await writeFile(join(output, 'reprise.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
