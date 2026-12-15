// Public game controls, without QA hooks. Prepare only the chapter milestones
// through the same campaign transactions as the native tests.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SAVE_KEY, confirmCampaignBriefing, decodeSave, encodeSave, newGame } from '../src/state.js';
import { finishForDispatch } from '../tests/helpers/ship-dispatch.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4337/';
const output = process.env.LOT36_PROFIL_DIR || 'test-results/lot36-profil';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--no-zygote',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-gpu-compositing',
  ],
});
const report = {
  baseCommit: 'a6bcfd6fed58811fb2900d8cdbc4aa92d2f1f2cc',
  url,
  browser: browser.version(),
  node: process.version,
  passed: false,
  errors: [],
  runs: [],
  checks: [],
  captures: [],
  evidence: ['docs/lot36/qa/profil-source.json'],
  setup:
    'Sélecteur de création puis import de parties préparées après la Citadelle et après Virmire. Dialogues de Chakwas pilotés dans les menus publics, sans accès QA. Rechargement de la page après la seconde réponse. Horloge pilotée par Playwright.',
};
const scenarios = [
  ['sole-survivor', 'Rescapé', 'Akuze', 'confide', 'delegate', 'kaidan', /votre nom/, /Joker a déjà/],
  ['war-hero', 'Héros de guerre', 'Elysium', 'decline', 'attend', 'ashley', /dossier fermé/, /votre ronde/],
  ['ruthless', 'Impitoyable', 'Torfan', 'confide', 'attend', 'kaidan', /votre signature/, /entendre le commando/],
];
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
async function play([profile, label, place, choice, command, survivor, expectedRecall, expectedDebrief]) {
  const mobile = profile === 'war-hero';
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(60000);
  await page.routeWebSocket(/\/\?token=/, () => {});
  page.on('pageerror', (e) => report.errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) report.errors.push(String(r.status()) + ' ' + r.url());
  });
  const now = Date.now();
  await page.clock.install({ time: new Date(now) });
  await page.clock.pauseAt(new Date(now + 3600000));
  const select = (selector) => page.locator(selector).first().press('Enter');
  const speakTo = (id) => select('[data-do="conversation"][data-id="' + id + '"]');
  const topic = async (id) => {
    await select('[data-topic-id="' + id + '"]');
    const text = page.locator('.dialogue[data-current-topic="' + id + '"] .dialogue-text');
    await text.waitFor();
    return text.innerText();
  };
  const choose = async (id) => {
    await select('.dialogue [data-reply-id="' + id + '"]');
    await page.locator('.dialogue[data-selected-reply="' + id + '"] .dialogue-note').waitFor();
    return page.locator('.dialogue-text').innerText();
  };
  const back = () => select('[data-conversation-back]');
  const saved = async () => decodeSave(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY));
  const capture = async (key) => {
    const filename = 'profil-' + key + '.jpg';
    await page.clock.fastForward(110);
    const clipped = await page
      .locator('.dialogue-body,.dialogue-text,.dialogue-choices button')
      .evaluateAll((nodes) => nodes.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className));
    assert.deepEqual(clipped, []);
    const image = await page.screenshot({
      path: join(output, filename),
      type: 'jpeg',
      quality: 92,
      animations: 'disabled',
    });
    report.captures.push({ file: 'docs/lot36/qa/' + filename, sha256: hash(image), ...page.viewportSize(), clipped });
  };
  const arrive = async (state) => {
    assert.ok(decodeSave(encodeSave(state)));
    await page
      .locator('#save-import')
      .setInputFiles({ name: 'profil.json', mimeType: 'application/json', buffer: Buffer.from(encodeSave(state)) });
    await page.locator('#transition.active').waitFor({ state: 'attached' });
    await page.clock.fastForward(5200);
    await page.locator('#hud:not(.hidden) .location').waitFor();
    assert.equal(await page.evaluate(() => !!window.__RELAY_TEST__), false);
    await page.keyboard.press('KeyC');
  };
  console.log(profile, 'création');
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await select('[data-do="new"]');
  await page.locator('#new-profile').selectOption(profile);
  assert.equal(await page.locator('#new-profile option:checked').innerText(), label);
  assert.ok((await page.locator('#new-profile-description').innerText()).includes(place));
  const initial = newGame({ psychologicalProfile: profile, appearance: mobile ? 'female' : 'male' });
  initial.settings.sound = false;
  initial.settings.reducedMotion = true;
  assert.ok(confirmCampaignBriefing(initial).ok);
  finishForDispatch(initial, 'eden-prime');
  finishForDispatch(initial, 'citadel');
  await arrive(initial);
  console.log(profile, 'consultation');
  await speakTo('joker');
  const pilot = await topic('eden-prime-report');
  assert.ok(pilot.includes(place));
  await back();
  await select('[data-conversation-end]');
  await page.keyboard.press('KeyC');
  await speakTo('chakwas');
  assert.equal(await page.locator('[data-topic-id="profile-memory"]').count(), 0);
  const dossier = await topic('commander-history');
  assert.ok(dossier.includes(label) && dossier.includes(place));
  await back();
  const memory = await topic('profile-memory');
  assert.equal(await page.locator('.dialogue [data-reply-id]').count(), 2);
  if (profile === 'sole-survivor') await capture('akuze');
  const response = await choose(choice);
  assert.equal((await saved()).story.choices['chakwas:profile-memory'], choice);
  await back();
  const prompt = await topic('profile-command');
  assert.match(prompt, expectedRecall);
  assert.ok(prompt.includes(place));
  if (profile !== 'sole-survivor') await capture(profile === 'ruthless' ? 'torfan' : 'elysium-mobile');
  const answer = await choose(command);
  const first = await saved();
  assert.equal(first.story.choices['chakwas:profile-command'], command);
  assert.equal(first.dialogueResume.view, 'answer');
  console.log(profile, 'reprise');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await select('[data-do="continue"]');
  await page.locator('#transition.active').waitFor({ state: 'attached' });
  await page.clock.fastForward(5200);
  await page.locator('.dialogue[data-current-topic="profile-command"] .dialogue-note').waitFor();
  assert.equal(await page.locator('.dialogue-text').innerText(), answer);
  assert.equal(await page.locator('.dialogue [data-reply-id]').count(), 0);
  assert.deepEqual((await saved()).story, first.story);
  await back();
  await select('[data-conversation-end]');
  const next = await saved();
  assert.equal(next.dialogueResume, undefined);
  assert.equal(next.psychologicalProfile, profile);
  for (const key of ['xp', 'credits', 'paragon', 'renegade', 'medigel']) assert.equal(next[key], initial[key]);
  console.log(profile, 'Virmire');
  finishForDispatch(next, 'therum');
  finishForDispatch(next, 'feros', 'save');
  finishForDispatch(next, 'virmire', 'save-' + survivor);
  await arrive(next);
  await speakTo('chakwas');
  const debrief = await topic('virmire-loss');
  assert.match(debrief, survivor === 'kaidan' ? /le dossier d’Ashley/ : /le dossier de Kaidan/);
  assert.match(debrief, expectedDebrief);
  if (profile === 'ruthless') await capture('virmire');
  report.runs.push({
    profile,
    label,
    place,
    pilot,
    dossier,
    memory,
    choice,
    response,
    prompt,
    command,
    answer,
    resumed: true,
    survivor,
    debrief,
  });
  await page.close();
}
try {
  for (const scenario of scenarios) await play(scenario);
  assert.deepEqual(report.errors, []);
  report.checks.push({
    id: 'CHC-profil-psychologique',
    passed: true,
    complete: true,
    note: 'Trois libellés EA vérifiés. Chakwas se souvient des réponses de Shepard après Virmire.',
    observed:
      'Les trois profils correspondent au manuel PC français, page 9. Trois parties sur Chromium vérifient la création, le rapport de Joker, deux décisions de Chakwas, la reprise et la réaction après Virmire. Le test natif contrôle aussi Nihlus, les neuf dossiers et douze chemins de réponse.',
    limits:
      'Libellés du manuel PC français. Les échanges sont originaux et leurs effets narratifs restent internes à cette campagne. Aucun bonus de réputation ni équivalence audiovisuelle revendiquée.',
    implementationPaths: [
      'src/commander.js',
      'src/profile-reactions.js',
      'src/story-data.js',
      'src/story.js',
      'src/completion-narrative.js',
      'src/ship-conversations.js',
      'src/dialogue-resume.js',
    ],
  });
  report.passed = true;
} finally {
  await browser.close();
  await writeFile(join(output, 'profil.json'), JSON.stringify(report, null, 2) + '\n');
}
