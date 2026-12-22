import { campaignExpeditions } from './lot33-campaign-browser.mjs';
import { execFileSync } from 'node:child_process';
import { fightCampaignBattle } from './helpers/campaign-battle.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const baseCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
  encoding: 'utf8',
  cwd: new URL('../', import.meta.url),
}).trim();
const baseURL = process.env.GAME_URL || 'http://127.0.0.1:4173';
const out = new URL('../test-results/', import.meta.url);
await mkdir(out, { recursive: true });
// Keep renderer and GPU processes separate, as in world-qa.mjs: a software
// WebGL renderer can otherwise stall the browser during a long campaign.
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {}),
  args: ['--no-sandbox', '--no-zygote', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(90000);
const expeditions = campaignExpeditions({ page, out, idle });
const errors = [],
  requests = [],
  encounters = [],
  investigation = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400) requests.push({ url: r.url(), status: r.status() });
});
// Zone readiness is application state, independent of a software-rendered frame.
async function idle() {
  for (let i = 0; i < 20; i++) {
    if (!(await page.evaluate(() => window.__RELAY_TEST__.getUI().busy))) return;
    await page.clock.fastForward(310);
  }
  throw Error('La zone ne répond pas');
}
const available = (selector) => page.evaluate((s) => !!document.querySelector(s), selector);
async function click(selector) {
  await page.evaluate((s) => {
    const button = document.querySelector(s);
    if (!button || button.disabled) throw Error('Commande inaccessible ' + s);
    button.click();
  }, selector);
  await idle();
}
async function replies(...ids) {
  for (const id of ids) await click(`[data-reply-id="${id}"]`);
}
async function travel(zone) {
  if (await page.evaluate((z) => window.__RELAY_TEST__.getState().zone !== z, zone)) {
    await page.evaluate((z) => {
      void window.__RELAY_TEST__.travel(z);
    }, zone);
    if (zone === 'ilos' && (await available('[data-conversation-id="departure-blockade"]')))
      await replies('port', 'signed', 'depart');
  }
  await idle();
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getState().zone), zone);
  console.log('Zone', zone);
}
async function clickChoice(index = 0) {
  await click(`[data-do="dialogue-choice"][data-index="${index}"]`);
}
const hasPoint = (id) =>
  page.evaluate(
    (id) =>
      window.__RELAY_TEST__
        .getWorld()
        .getInteractivePOIs()
        .some((p) => p.id === id),
    id,
  );
// Move the QA camera and squad to an actual live map marker. The domain
// handlers still perform every proximity, dialogue and progression check.
async function interact(id) {
  await page.evaluate((id) => {
    const qa = window.__RELAY_TEST__,
      w = qa.getWorld(),
      p = w.getInteractivePOIs().find((p) => p.id === id);
    if (!p) throw Error('Point absent ' + id);
    w.setPosition({ x: p.x, z: p.z });
    qa.interact(id);
  }, id);
}
async function visit(id, ...choices) {
  await interact(id);
  await replies(...choices);
}
async function mission(id, steps) {
  if (id === 'ilos') {
    await interact('ilos:objective');
    if (await available('[data-conversation-id="resolve-vigil"]')) await replies('questions', 'data', 'receive');
  } else {
    const gate = id === 'noveria' ? 'noveria:encounter-2' : 'eden-prime:boss';
    await page.evaluate((gate) => window.__RELAY_TEST__.startBattle(gate), gate);
  }
  await click('[data-mission-choice=start]');
  for (const step of steps) {
    await interact('mission:' + id + ':' + step);
    await clickChoice();
    if (id === 'eden-prime') {
      for (
        let n = 0;
        n < 6 &&
        (await page.evaluate(() => !!window.__RELAY_TEST__.getState().missionProgress.records['eden-prime'].channel));
        n++
      )
        await page.clock.fastForward(1550);
    }
    assert.ok(
      await page.evaluate(
        ([id, step]) => window.__RELAY_TEST__.getState().missionProgress.records[id].steps.includes(step),
        [id, step],
      ),
      id + ' ' + step,
    );
  }
}
async function feros(key, ...choices) {
  await visit('advance:feros:' + key, ...choices);
  await clickChoice();
}
async function prepare(zone, suffix) {
  if (zone === 'eden-prime') {
    if (suffix === 'encounter-2') await visit('eden-prime:dig-report', 'record');
    if (suffix === 'boss') {
      if (await hasPoint('eden-prime:rail-quay'))
        await visit('eden-prime:rail-quay', 'private', 'dispatch', 'kaidan', 'leave');
      await mission(zone, ['charge-1', 'charge-2', 'charge-3', 'charge-4']);
    }
  }
  if (zone === 'noveria') {
    if (suffix === 'encounter-1')
      for (const [key, pick] of [
        ['anoleis', 'request'],
        ['lorik', 'accept'],
        ['evidence', 'retrieve'],
        ['lorik', 'give-evidence'],
      ])
        await visit('resolve:noveria:' + key, pick, 'leave');
    if (suffix === 'encounter-2') await mission(zone, ['memory', 'power', 'uplink']);
    if (suffix === 'boss' && (await hasPoint('mission-lab:security')))
      await visit('mission-lab:security', 'escort', 'witness', 'sheltered', 'leave');
  }
  if (zone === 'virmire') {
    if (suffix === 'encounter-1') {
      await visit('resolve:virmire:briefing', 'send-kaidan');
      await replies('contact-wrex', 'ask', 'family', 'leave');
      assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getState().missionDialogues.wrex), 'family');
    }
    if (suffix === 'boss')
      for (const [key, pick] of [
        ['rana', 'release'],
        ['beacon', 'activate'],
        ['sovereign', 'confront'],
        ['bomb', 'acknowledge'],
        ['rescue', 'save-ashley'],
      ])
        await visit('resolve:virmire:' + key, pick, 'leave');
  }
  if (zone === 'feros') {
    if (suffix === 'encounter-2') {
      await feros('defense', 'coordinate');
      await feros('lizbeth', 'listen');
    }
    if (suffix === 'boss') {
      await feros('investigation', 'research');
      await feros('pressure', 'valve-1', 'valve-3', 'valve-4', 'release');
      await feros('jeong', 'confront');
      await feros('juliana', 'prepare');
      const civilians = await page.evaluate(() =>
        window.__RELAY_TEST__
          .getWorld()
          .getInteractivePOIs()
          .map((p) => p.id)
          .filter((id) => id.startsWith('advance:feros:colonist-')),
      );
      assert.equal(civilians.length, 16);
      for (const id of civilians) {
        await visit(id, 'gas');
        await clickChoice();
      }
      await feros('freighter', 'open');
    }
  }
}
async function validateSave() {
  return page.evaluate(async () => {
    const { decodeSave, encodeSave } = await import('/src/state.js');
    const s = window.__RELAY_TEST__.getState();
    const loaded = decodeSave(encodeSave(s));
    if (!loaded) throw Error('State is no longer serializable after ' + s.zone);
    return { zone: loaded.zone, completed: loaded.completed.length, cleared: loaded.cleared.length };
  });
}
async function battle(id) {
  await page.evaluate((p) => window.__RELAY_TEST__.startBattle(p), id);
  await expeditions.beforeBattle(id);
  const reply = { 'virmire:encounter-1': 'family', 'noveria:boss': 'influence', 'virmire:boss': 'refused', 'citadel-finale:boss': 'refused' }[id];
  if (reply && (await page.locator('[data-conversation-id^="mission-"]').count())) {
    await page.locator(`[data-reply-id="${reply}"]`).press('Enter');
    await page.locator('[data-reply-id=start]').press('Enter');
  }
  if (id === 'feros:boss' && (await available('.dialogue'))) await clickChoice(1);
  await resolveBattle(id, encounters);
  if (id === 'eden-prime:encounter-1') await clickChoice();
  if (id === 'noveria:boss' && (await available('[data-current-topic=aftermath]'))) await replies('return');
  await validateSave();
}
async function resolveBattle(id, list) {
  const result = await fightCampaignBattle(page);
  assert.equal(result.winner, 'party', `Legitimate victory at ${id}`);
  list.push({ id, winner: result.winner, seconds: Math.round(result.elapsed), actions: result.actionCount });
  await click('[data-do="claim-victory"]');
  await validateSave();
  console.log(JSON.stringify(list.at(-1)));
}
async function citadel() {
  await visit('citadel:arrival', 'continue', 'continue', 'cooperate', 'continue', 'finish');
  for (const [point, battleId, choice] of [
    ['clinic', 'clinic', 'testimony'],
    ['fist', 'fist', 'spare'],
    ['tali-rescue', 'ambush', 'receive'],
  ]) {
    await visit('resolve-citadel:' + point, 'battle');
    await resolveBattle('resolve-citadel:' + battleId + '-battle', investigation);
    await replies(choice, 'leave');
    if (point === 'clinic') await visit('citadel:encounter-1', 'accept', 'leave');
  }
  await visit('citadel:boss', 'accept', 'leave');
  assert.equal(investigation.length, 3);
  await validateSave();
}
async function finish(zone, choice = 0) {
  if (zone === 'feros') await feros('shiala', 'receive', 'spare');
  if (zone === 'ilos') await mission(zone, ['vigil', 'conduit']);
  const objective =
    zone === 'noveria' && (await hasPoint('resolve:noveria:queen')) ? 'resolve:noveria:queen' : zone + ':objective';
  if (zone === 'ilos' && !(await hasPoint(objective))) await page.evaluate(() => window.__RELAY_TEST__.ready());
  else await interact(objective);
  if (zone === 'virmire') {
    if (!(await available('[data-conversation-id="departure-extraction"]'))) await clickChoice(choice);
    await replies('coast', 'roll', 'depart');
    await idle();
  } else {
    if (zone === 'citadel') await replies('continue', 'duty', 'continue', 'ready', 'finish');
    else if (zone === 'noveria') await replies('decision', 'release');
    else await clickChoice(choice);
    if (zone !== 'citadel-finale') await clickChoice();
  }
  assert.ok(await page.evaluate((z) => window.__RELAY_TEST__.getState().completed.includes(z), zone), zone);
  await validateSave();
}
try {
  const time = Date.now();
  await page.clock.install({ time: new Date(time) });
  await page.clock.pauseAt(new Date(time + 3600000));
  await page.goto(new URL('/?qa', baseURL).href, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => window.__RELAY_TEST__.begin({ difficulty: 'normal', classId: 'soldier', mode: 'wait' }));
  await idle();
  await clickChoice();
  await visit('normandy:briefing', 'questions', 'ready', 'deploy');
  await click('[data-do=close]');
  for (const topic of ['colony', 'evaluation']) {
    await page.keyboard.press('KeyC');
    await click('[data-do=conversation][data-id=nihlus]');
    await replies('resolve-report', topic, 'leave');
  }
  await travel('eden-prime');
  for (const suffix of ['encounter-1', 'encounter-2', 'boss']) {
    await prepare('eden-prime', suffix);
    await battle(`eden-prime:${suffix}`);
  }
  await finish('eden-prime');
  await travel('citadel');
  await citadel();
  await page.screenshot({ path: new URL('06-citadel.png', out).pathname });
  await finish('citadel');
  // A normal UI purchase, then normal squad selection at the Normandy.
  await click('[data-do="equipment"]');
  await click('[data-do="eq-tab"][data-id="calibrations"]');
  const beforeCredits = await page.evaluate(() => window.__RELAY_TEST__.getState().credits);
  await click('[data-do="buy"][data-id="rifle"]');
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getState().credits), beforeCredits - 180);
  await click('[data-do="close"]');
  await click('[data-do="squad"]');
  for (const id of ['kaidan', 'ashley', 'garrus', 'wrex']) await click(`[data-do="crew-select"][data-id="${id}"]`);
  await click('[data-do="crew-confirm"]');
  assert.deepEqual(await page.evaluate(() => window.__RELAY_TEST__.getState().party), ['shepard', 'garrus', 'wrex']);
  await click('[data-do="squad"]');
  await click('[data-do="wrex-mission"]');
  await replies('accept', 'archive', 'heirloom', 'return', 'back');
  await click('[data-do="close"]');
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getState().wrexMission?.armor), 'returned');
  for (const zone of ['noveria', 'therum', 'virmire', 'feros', 'ilos', 'citadel-finale']) {
    await travel(zone);
    for (const suffix of ['encounter-1', 'encounter-2', 'boss']) {
      await prepare(zone, suffix);
      await battle(`${zone}:${suffix}`);
    }
    if (['therum', 'virmire', 'ilos'].includes(zone))
      await page.screenshot({ path: new URL(`07-${zone}.png`, out).pathname });
    await finish(zone, zone === 'virmire' ? 1 : 0);
  }
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getState().ending), true);
  assert.equal(encounters.length, 21);
  const ending = await page.evaluate(() => structuredClone(window.__RELAY_TEST__.getState()));
  assert.equal(ending.completed.length, 8);
  assert.ok(ending.lost.includes('kaidan'));
  assert.equal(ending.missionDialogues.wrex, 'family');
  assert.equal(ending.lost.includes('wrex'), false);
  assert.ok(!ending.party.includes('kaidan'));
  await page.screenshot({ path: new URL('08-ending.png', out).pathname });
  // Reload the real autosave through the title-screen button.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page
    .getByRole('button', { name: /Reprendre/ })
    .first()
    .evaluate((b) => b.click());
  await idle();
  const restored = await page.evaluate(() => window.__RELAY_TEST__.getState());
  assert.deepEqual(restored.choices, ending.choices);
  assert.deepEqual(restored.completed, ending.completed);
  assert.equal(restored.ending, true);
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  const report = {
    passed: true,
    baseCommit,
    browser: browser.version(),
    node: process.version,
    url: page.url(),
    checkedAt: new Date().toISOString(),
    ...expeditions.verifyEnding(ending, restored),
    mode: 'Real UI progression with accelerated combat simulation; no stat or progression overrides',
    difficulty: 'normal',
    classId: 'soldier',
    route: ['eden-prime', 'citadel', 'noveria', 'therum', 'virmire', 'feros', 'ilos', 'citadel-finale'],
    encounters,
    investigation,
    completed: ending.completed,
    choices: ending.choices,
    saveReload: true,
    errors,
    requests,
  };
  await writeFile(new URL('campaign-report.json', out), JSON.stringify(report, null, 2));
  console.log(
    JSON.stringify({ passed: true, encounters: encounters.length, ending: true, choices: ending.choices }, null, 2),
  );
} catch (e) {
  const diagnostic = await page
    .evaluate(() => ({
      zone: window.__RELAY_TEST__?.getState()?.zone,
      busy: window.__RELAY_TEST__?.getUI()?.busy,
      snapshot: document.body.innerText.slice(-700),
      buttons: [...document.querySelectorAll('.dialogue button')].map((b) => b.dataset.replyId),
      points: window.__RELAY_TEST__
        ?.getWorld()
        ?.getInteractivePOIs()
        .map((p) => p.id),
      screen: window.__RELAY_TEST__?.getUI()?.screen,
    }))
    .catch(() => null);
  await page.screenshot({ path: new URL('campaign-failure.png', out).pathname }).catch(() => {});
  console.error({ errors, requests, diagnostic });
  throw e;
} finally {
  await browser.close();
}
