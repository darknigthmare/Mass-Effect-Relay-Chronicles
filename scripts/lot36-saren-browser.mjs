// Chromium + Vite dev. The checkpoints prepare previous missions. Rank buys,
// the two dialogues and both ATB victories use the current game and save code.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { SAVE_KEY, decodeSave, encodeSave } from '../src/state.js';
import { first, last, approach, finale } from '../tests/helpers/lot36-saren.js';
import { fightCampaignBattle } from './helpers/campaign-battle.mjs';

const url = new URL('/?qa', process.env.GAME_URL || 'http://127.0.0.1:4337/').href;
const out = process.env.LOT36_SAREN_DIR || 'test-results/lot36-saren';
await mkdir(out, { recursive: true });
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
  node: process.version,
  browser: browser.version(),
  url,
  passed: false,
  errors: [],
  runs: [],
  checks: [],
  captures: [],
  evidence: ['docs/lot36/qa/saren-sources.json'],
  scope:
    'Parties préparées par transactions de campagne. Achats et répliques par les menus, relecture après chaque étape. Simulations ATB accélérées, sans changement de statistiques ni de PV.',
};
const viewport = { width: 1280, height: 800 };
const page = await browser.newPage({ viewport });
await page.routeWebSocket(/\/?\?token=/, () => {});
page.setDefaultTimeout(75000);
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400) report.errors.push([r.status(), r.url()]);
});
const click = (selector) =>
  page
    .locator(selector)
    .first()
    .evaluate((n) => {
      if (n.disabled || !n.getClientRects().length) throw Error('Unavailable ' + n.outerHTML);
      n.scrollIntoView({ block: 'center', behavior: 'instant' });
      n.click();
    });
const reply = (key) => click('.dialogue [data-reply-id="' + key + '"]');
const disabled = (key) => page.locator('.dialogue [data-reply-id="' + key + '"]').evaluate((n) => n.disabled);
const read = async () => {
  const s = decodeSave(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY));
  assert.ok(s);
  return s;
};
const shot = async (label) => {
  await page.clock.runFor(48);
  const name = 'saren-' + label + '.jpg';
  const bytes = await page.screenshot({ path: out + '/' + name, type: 'jpeg', quality: 92 });
  report.captures.push({
    file: 'docs/lot36/qa/' + name,
    ...page.viewportSize(),
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
};
async function load(s) {
  const serialized = encodeSave(s);
  assert.ok(decodeSave(serialized));
  await page
    .locator('#save-import')
    .setInputFiles({ name: 'partie.json', mimeType: 'application/json', buffer: Buffer.from(serialized) });
  await page.locator('#transition.active').waitFor({ state: 'attached' });
  await page.clock.fastForward(5100);
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getState().zone), s.zone);
  assert.deepEqual((await read()).persuasion, s.persuasion);
}
async function train(skill, count, illustrate = false) {
  await page.keyboard.press('Escape');
  await click('[data-do="talents"]');
  for (let i = 0; i < count; i++) await click('[data-do="persuasion-train"][data-id="' + skill + '"]');
  if (illustrate) await shot('talents');
  await click('.screen-head [data-do="close"]');
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getUI().screen), null);
}
async function contact(id) {
  await page.evaluate((id) => window.__RELAY_TEST__.startBattle(id), id);
  await page.locator('.dialogue [data-reply-id="ask"]').waitFor({ state: 'attached' });
}
async function win(id) {
  const before = await read();
  assert.ok(!before.cleared.includes(id));
  await reply('start');
  const opening = await page.evaluate(() => {
    const qa = window.__RELAY_TEST__,
      b = qa.getBattle(),
      boss = b.actors.find((a) => a.boss);
    return { id: b.encounterId, shield: boss.shield, maxShield: boss.maxShield, early: qa.claim() };
  });
  assert.equal(opening.id, id);
  assert.equal(opening.early, false);
  const won = await fightCampaignBattle(page);
  assert.equal(won.winner, 'party');
  await click('[data-do="claim-victory"]');
  const after = await read();
  assert.ok(after.cleared.includes(id));
  assert.deepEqual(after.persuasion, before.persuasion);
  return { ...opening, after, actions: won.iterations };
}
async function run(skill) {
  const refused = skill === 'refused',
    talent = refused ? 'charm' : skill;
  const key = refused ? 'refused' : skill === 'charm' ? 'appeal' : 'pressure';
  const opposite = talent === 'charm' ? 'pressure' : 'appeal';
  const stat = talent === 'charm' ? 'paragon' : 'renegade';
  const result = { skill };
  report.runs.push(result);
  const s = approach();
  console.log(skill, 'Virmire');
  await load(s);
  if (refused) {
    await contact(first);
    assert.ok((await disabled('appeal')) && (await disabled('pressure')));
    await reply('leave');
  }
  await train(talent, 6, skill === 'charm');
  await contact(first);
  assert.ok((await disabled('appeal')) && (await disabled('pressure')));
  await reply('ask');
  await reply('leave');
  assert.equal((await read()).persuasion.virmire, null);
  await train(talent, 1);
  await contact(first);
  assert.equal(await disabled(talent === 'charm' ? 'appeal' : 'pressure'), false);
  assert.ok(await disabled(opposite));
  if (skill === 'charm') await shot('virmire');
  await reply(key);
  const checkpoint = await read();
  assert.equal(checkpoint.persuasion.virmire, key);
  assert.equal(checkpoint[stat], s[stat] + (refused ? 0 : 2));
  result.firstReply = key;
  result.firstRank = checkpoint.persuasion[talent];
  result.firstReward = checkpoint[stat] - s[stat];
  const initial = await win(first);
  result.firstVictory = true;
  const final = finale(initial.after);
  console.log(skill, 'Citadelle');
  await load(final);
  await train(talent, 1);
  await contact(last);
  assert.ok((await disabled('appeal')) && (await disabled('pressure')));
  if (refused) await shot('seuil');
  await reply('leave');
  if (!refused) await train(talent, 1);
  await contact(last);
  const sequence = [];
  for (let i = 0; i < (refused ? 1 : 3); i++) {
    assert.ok(await disabled(opposite));
    const text = await page.locator('.dialogue-text').innerText();
    assert.ok(text.startsWith(i + 1 + '/3'));
    if (!i && !refused) assert.match(text, skill === 'charm' ? /changer d’avis/ : /contre-ordre/);
    if (!i) await reply('ask');
    if (i === 2 && skill === 'intimidate') await shot('decision');
    await reply(key);
    sequence.push(key);
    const saved = await read();
    assert.deepEqual(saved.persuasion.sequence, sequence);
    if (i < 2 && !refused) {
      assert.equal(saved.missionDialogues.saren, null);
      assert.equal(saved[stat], final[stat]);
      assert.equal(await page.evaluate(() => !!window.__RELAY_TEST__.getBattle()), false);
      if (i === 0) {
        await load(saved);
        await contact(last);
        result.loaded = true;
      }
    } else {
      assert.equal(saved.missionDialogues.saren, key);
      assert.equal(saved[stat], final[stat] + (refused ? 0 : skill === 'charm' ? 24 : 25));
      result.sequence = sequence;
      result.finalRank = saved.persuasion[talent];
      result.finalReward = saved[stat] - final[stat];
      if (skill === 'charm') await shot('rupture');
    }
  }
  const end = await win(last);
  assert.equal(end.shield, refused ? 180 : 90);
  assert.equal(end.maxShield, 180);
  result.shield = end.shield;
  result.finalVictory = true;
  if (refused) {
    await load(end.after);
    assert.deepEqual((await read()).persuasion.sequence, sequence);
    result.loaded = true;
  }
  await page.keyboard.press('KeyJ');
  await click('[data-do="journal-tab"][data-id="reports"]');
  const journal = page.locator('[aria-label="Persuasion de Saren"]');
  assert.match(await journal.innerText(), refused ? /Lien intact/ : /Lien perturbé/);
  if (skill === 'intimidate') {
    await journal.evaluate((n) => n.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await shot('rapport');
  }
  console.log('Validé', result);
}
try {
  const time = Date.now();
  await page.clock.install({ time: new Date(time) });
  await page.clock.pauseAt(new Date(time + 3600000));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  for (const skill of ['charm', 'intimidate', 'refused']) await run(skill);
  assert.deepEqual(report.errors, []);
  report.checks.push({
    id: 'CHC-persuasion-de-saren',
    passed: true,
    complete: true,
    note: 'Virmire au rang 7, trois réponses finales au rang 9, reprise des échanges et effet unique sur le bouclier.',
    observed:
      'Les deux talents sont testés sous le seuil et au seuil, puis après reprise. Six victoires ATB, trois issues de dialogue. Le lien perturbé réduit le bouclier initial de 180 à 90. Le refus conserve 180.',
    limits:
      'Seuils de Gamer Guides et GameFAQs. Prima ne chiffre pas le bénéfice du doute de Virmire. Dialogues, réserve de points et rencontre synthétique adaptés au projet. Les parties historiques non guidées conservent leurs anciens critères.',
    implementationPaths: [
      'src/saren-persuasion.js',
      'src/saren-persuasion.css',
      'src/mission-dialogues.js',
      'src/mission-confrontations.js',
      'src/main.js',
      'src/state.js',
      'src/completion-persistence-campaign.js',
    ],
  });
  report.passed = true;
} finally {
  await browser.close();
  await writeFile(out + '/saren.json', JSON.stringify(report, null, 2) + '\n');
}
