import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { SAVE_KEY, encodeSave, decodeSave } from '../src/state.js';
import { LAB, BENEZIA, SAREN, laboratoryFixture, sarenFixture } from '../tests/helpers/lot31-mission.js';
import { fightCampaignBattle } from './helpers/campaign-battle.mjs';

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4331/');
url.searchParams.set('qa', '1');
const out = new URL('../test-results/lot31-mission/', import.meta.url);
await mkdir(out, { recursive: true });
const viewport = { width: 800, height: 600 };
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
page.setDefaultTimeout(190000);
const errors = [],
  checks = [],
  battles = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname);
});
const save = async () => decodeSave(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));
const click = (selector) =>
  page.evaluate((selector) => {
    const button = document.querySelector(selector);
    if (!button || button.disabled) throw Error('Commande indisponible ' + selector);
    button.click();
  }, selector);
const reply = (key) => click('[data-reply-id="' + key + '"]');
const inspect = () =>
  page.evaluate(() => ({
    screen: window.__RELAY_TEST__.getUI().screen || null,
    dialogue: document.querySelector('.dialogue')?.dataset.conversationId || null,
    topic: document.querySelector('.dialogue')?.dataset.currentTopic || null,
    battle: !!window.__RELAY_TEST__.getBattle(),
  }));
const expectConversation = async (key, topic) =>
  assert.deepEqual(await inspect(), { screen: 'dialogue', dialogue: 'mission-' + key, topic, battle: false });
const start = (id) => page.evaluate((id) => window.__RELAY_TEST__.startBattle(id), id);
const capture = (name) => page.screenshot({ path: new URL(name + '.png', out).pathname });
async function load(state) {
  if (page.url() === 'about:blank') {
    await page.goto(url.href, { waitUntil: 'domcontentloaded' });
    assert.ok(await page.evaluate(() => !!window.__RELAY_TEST__));
  } else {
    await page.keyboard.press('Escape');
    await click('[data-do=quit]');
  }
  await page
    .locator('#save-import')
    .setInputFiles({ name: 'mission.json', mimeType: 'application/json', buffer: Buffer.from(encodeSave(state)) });
  await page.waitForFunction(
    (zone) =>
      window.__RELAY_TEST__.getState()?.zone === zone &&
      !window.__RELAY_TEST__.getUI().busy &&
      !window.__RELAY_TEST__.getUI().screen,
    state.zone,
    { polling: 100 },
  );
  console.log(state.zone, 'loaded');
}
async function journal(selector) {
  await click('[data-do=journal]');
  const body = await page.evaluate((selector) => document.querySelector(selector)?.textContent || '', selector);
  assert.ok(body, selector);
  await page.evaluate(() => window.__RELAY_TEST__.close());
  return body;
}

async function investigate() {
  await load(laboratoryFixture());
  await start(BENEZIA);
  assert.deepEqual(await inspect(), { screen: null, battle: false, dialogue: null, topic: null });
  const visit = () => page.evaluate((id) => window.__RELAY_TEST__.interact(id), LAB);
  await visit();
  await expectConversation('laboratory', 'security');
  await reply('escort');
  await expectConversation('laboratory', 'staff');
  await reply('leave');
  const checkpoint = await save();
  assert.equal(checkpoint.laboratory.quarantine, 'held');
  assert.equal(checkpoint.laboratory.security, 'escort');
  await journal('[data-lab-quarantine="held"]');
  await visit();
  await expectConversation('laboratory', 'staff');
  await reply('records');
  await expectConversation('laboratory', 'decision');
  assert.match(await page.locator('.dialogue-text').innerText(), /contamination/);
  await capture('laboratoires');
  await reply('relocated');
  await expectConversation('laboratory', 'complete');
  await reply('leave');
  const completed = await save();
  assert.deepEqual(completed.laboratory, {
    version: 1,
    security: 'escort',
    testimony: 'records',
    quarantine: 'relocated',
  });
  assert.equal(
    await page.evaluate(
      (id) =>
        window.__RELAY_TEST__
          .getWorld()
          .getInteractivePOIs()
          .some((p) => p.id === id),
      LAB,
    ),
    false,
  );
  assert.match(await journal('[data-lab-quarantine="relocated"]'), /refuge/);
  checks.push({
    id: 'QST-investigation-des-laboratoires',
    passed: true,
    observed:
      'Accès à Bénézia bloqué avant enquête. Escorte, quarantaine confirmée dans le journal puis reprise au personnel, lecture des transferts et déplacement au refuge. Le point disparaît et le bilan enregistré reflète le choix.',
    checkpoint: checkpoint.laboratory,
    completed: completed.laboratory,
  });
  console.log('Laboratoires validés');
}
async function fight(id, key, choice) {
  await start(id);
  await expectConversation(key, 'intro');
  await reply('ask');
  await expectConversation(key, 'detail');
  await reply(choice);
  await expectConversation(key, 'response');
  const before = await save();
  assert.equal(before.missionDialogues[key], choice);
  assert.ok(!before.cleared.includes(id));
  const opening = await page.evaluate(() => {
    const q = window.__RELAY_TEST__;
    document.querySelector('[data-reply-id=start]').click();
    const b = q.getBattle(),
      boss = b.actors.find((actor) => actor.boss);
    return {
      dialogue: !!document.querySelector('.dialogue'),
      shield: boss.shield,
      maxShield: boss.maxShield,
      phase: b.bossPhases?.phaseIndex ?? null,
      earlyClaim: q.claim(),
    };
  });
  assert.equal(opening.dialogue, false);
  assert.equal(opening.earlyClaim, false);
  if (key === 'benezia') assert.equal(opening.phase, 0);
  else assert.equal(opening.shield, choice === 'refused' ? 180 : 90);
  const result = await fightCampaignBattle(page);
  assert.equal(result.winner, 'party');
  assert.deepEqual(await inspect(), { screen: 'victory', dialogue: null, topic: null, battle: true });
  const final = await page.evaluate(() => window.__RELAY_TEST__.getBattle().bossPhases?.phaseIndex ?? null);
  if (key === 'benezia') assert.equal(final, 3);
  await click('[data-do=claim-victory]');
  const won = await save();
  assert.ok(won.cleared.includes(id));
  assert.equal((await inspect()).battle, false);
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.claim()), false);
  battles.push({ id, choice, opening, winner: result.winner, actions: result.actionCount, finalPhase: final });
  console.log('Victoire', id, choice, result.actionCount);
}

try {
  await investigate();
  await fight(BENEZIA, 'benezia', 'records');
  await expectConversation('benezia', 'aftermath');
  assert.match(await page.locator('.dialogue-text').innerText(), /relais Mu/);
  await capture('transmission');
  await reply('relay');
  await expectConversation('benezia', 'relay');
  await reply('return');
  assert.match(await journal('[data-confrontation="benezia"]'), /relais Mu/);
  assert.equal((await save()).choices.noveria, undefined);
  checks.push({
    id: 'QST-confrontation-benezia',
    passed: true,
    observed:
      'L’entretien se ferme avant le combat. Les phases de renforts et la phase directe sont franchies avant la victoire. Bénézia révèle le relais Mu après la fermeture du combat. La précision supplémentaire et le journal sont accessibles sans décider du sort de la reine.',
  });
  for (const choice of ['appeal', 'refused']) {
    await load(sarenFixture());
    await fight(SAREN, 'saren', choice);
    const report = await journal('[data-confrontation="saren"]');
    assert.match(report, /Saren est vaincu/);
    assert.match(report, choice === 'appeal' ? /moitié/ : /complet/);
    await page.evaluate(() => window.__RELAY_TEST__.ready());
    assert.match(await page.locator('.dialogue-text').innerText(), /flotte/i);
    assert.equal((await save()).ending, false);
    await page.evaluate(() => window.__RELAY_TEST__.close());
  }
  checks.push({
    id: 'QST-derniere-confrontation',
    passed: true,
    observed:
      'Deux victoires ATB après persuasion et refus. Boucliers initiaux de 90 et 180 sur 180. Le bilan et les ordres à la flotte restent distincts de chaque victoire.',
  });
  assert.deepEqual(errors, []);
  const report = {
    baseCommit: '9654988',
    passed: true,
    errors,
    checks,
    battles,
    browser: browser.version(),
    viewport,
    generatedAt: new Date().toISOString(),
    command:
      'GAME_URL=' +
      url.origin +
      '/ PLAYWRIGHT_EXECUTABLE_PATH=/usr/bin/chromium node scripts/lot31-mission-browser.mjs',
    scope:
      'Vite dev avec QA. Import de jalons préparés par les transactions du jeu. Interactions de la carte et ouverture des rencontres par QA, réponses et validation des victoires par les boutons du jeu, simulation ATB par commandes du moteur. Les trajets à pied et la production ne sont pas couverts.',
  };
  await writeFile(new URL('mission.json', out), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
} catch (error) {
  console.error(errors, await page.evaluate(() => document.body.innerText.slice(-850)));
  throw error;
} finally {
  await browser.close();
}
