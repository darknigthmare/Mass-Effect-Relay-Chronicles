// Chromium, Vite development server only. Drive two attempts per campaign POI.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { encounterFixture, encounterIds } from '../tests/helpers/lot34-encounters.js';
import { ENCOUNTERS } from '../src/game-data.js';
import { SAVE_KEY, decodeSave, encodeSave, encounterIndex } from '../src/state.js';
import { fightCampaignBattle } from './helpers/campaign-battle.mjs';

const url = new URL('/?qa', process.env.GAME_URL || 'http://127.0.0.1:4334/').href;
const out = process.env.LOT34_QA_DIR || 'test-results/lot34-browser';
const ids = process.argv.length > 2 ? process.argv.slice(2) : encounterIds;
assert.ok(ids.every((id) => encounterIds.includes(id)));
assert.equal(new Set(ids).size, ids.length);
const viewport = { width: 1280, height: 720 };
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sources = async () =>
  Object.fromEntries(
    await Promise.all(
      [
        'scripts/lot34-encounters-browser.mjs',
        'scripts/helpers/campaign-battle.mjs',
        'tests/helpers/lot34-encounters.js',
        'src/main.js',
        'src/world.js',
        'src/world-camera.js',
        'src/encounter-direction.js',
        'src/encounter-direction.css',
        'src/encounter-motion.js',
        'src/encounter-stage.js',
        'src/combat.js',
        'src/boss-phases.js',
        'src/boss-phases.js',
        'src/game-data.js',
        'src/state.js',
      ].map(async (path) => [path, sha(await readFile(path))]),
    ),
  );
await mkdir(join(out, 'arenes'), { recursive: true });
const report = {
  passed: false,
  baseCommit: 'e6208ffd6c5c42d5301edf3d5d7a5508d1c8109e',
  checkedAt: new Date().toISOString(),
  url,
  node: process.version,
  sourceHashes: await sources(),
  scope:
    'Parties préparées avant chaque rencontre, importées dans Chromium. Mode actif, difficulté normale, commandes et temps de combat accélérés sur le serveur de développement. Les échantillons de rendu couvrent le déploiement, le premier ordre adverse et les deux issues.',
  checks: [],
  captures: [],
  errors: [],
  requests: [],
  navigations: [],
};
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
report.browser = browser.version();
const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
page.setDefaultTimeout(60000);
page.on('framenavigated', (frame) => {
  if (frame === page.mainFrame()) report.navigations.push(frame.url());
});
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400) report.requests.push({ url: r.url(), status: r.status() });
});
async function capture(id, phase) {
  const name = (phase === 'active' ? id : id + '-' + phase) + '.jpg';
  const bytes = await page.screenshot({ path: join(out, 'arenes', name), type: 'jpeg', quality: 90 });
  const file = 'docs/lot34/qa/arenes/' + name;
  report.captures.push({ id, phase, file, ...viewport, sha256: sha(bytes) });
  return file;
}
async function inspect(poi, phase) {
  const sample = await page.evaluate(() => {
    const qa = window.__RELAY_TEST__,
      b = qa.getBattle(),
      w = qa.getWorld();
    return {
      encounter: b?.encounterId,
      phase: b?.staging?.phase,
      mode: w.mode,
      ui: qa.getUI().screen,
      stage: !!w.encounterStage,
      direction: document.querySelector('[data-direction]')?.dataset.direction,
      cut: document.querySelector('[data-shot]')?.dataset.shot,
      actors: [...w.battleActors.values()]
        .filter((a) => a.group.visible)
        .map((a) => ({
          id: a.id,
          pose: a.motion?.pose,
          family: a.motion?.family,
          order: a.motion?.order?.action,
          frame: a.animationFrame,
          offset: [a.motion?.dx, a.motion?.dz, a.motion?.lift, a.motion?.roll].map((v) => Number(v?.toFixed(3))),
        })),
      effects: w.effects.length,
      errors: w.assetErrors,
    };
  });
  assert.equal(sample.encounter, poi);
  assert.equal(sample.phase, phase);
  assert.equal(sample.mode, 'combat');
  assert.equal(sample.ui, null);
  assert.equal(sample.stage, true);
  assert.equal(sample.direction, phase);
  if (phase !== 'active') assert.equal(sample.cut, phase);
  assert.deepEqual(sample.errors, []);
  assert.ok(sample.actors.length && sample.actors.every((a) => a.pose && a.family && a.offset.every(Number.isFinite)));
  return sample;
}
const click = (selector) =>
  page.evaluate((s) => {
    const button = document.querySelector(s);
    if (!button || !button.getClientRects().length || button.disabled) throw Error('Commande indisponible ' + s);
    button.click();
  }, selector);
const disk = async () => decodeSave(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY));
// WorldView clamps each actor and particle tick to 50 ms. Let the effects
// produced by the accelerated simulation settle before rendering the shot.
const advance = (dt, render = true) =>
  page.evaluate(
    ([t, render]) => {
      const qa = window.__RELAY_TEST__,
        w = qa.getWorld();
      for (let i = 1; i < Math.ceil(t / 0.05); i++) w.update(0.05, { render: false });
      qa.stageStep(t, render);
    },
    [dt, render],
  );
const readParty = () =>
  page.evaluate(() => {
    const battle = window.__RELAY_TEST__.getBattle();
    return battle.actors.map(({ id, hp, shield }) => ({ id, hp, shield }));
  });
async function engage(poi, state) {
  await page
    .locator('#save-import')
    .setInputFiles({ name: 'mission.json', mimeType: 'application/json', buffer: Buffer.from(encodeSave(state)) });
  // The save is parsed asynchronously before the game schedules the transition.
  await page.locator('#transition.active').waitFor({ state: 'attached' });
  // Let the transition and import confirmation finish before taking any samples.
  await page.clock.fastForward(5100);
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getWorld().getNearby()?.id), poi);
  await page.keyboard.press('KeyE');
  if (poi === 'feros:boss' && (await page.locator('.dialogue').count()))
    await click('[data-do="dialogue-choice"][data-index="1"]');
  const start = await page.evaluate(() => {
    const b = window.__RELAY_TEST__.getBattle();
    return {
      mode: b?.mode,
      difficulty: b?.difficulty,
      id: b?.encounterId,
      elapsed: b?.elapsed,
      deployed: b?.actors.filter((a) => a.team === 'enemy').map((a) => a.id),
    };
  });
  assert.equal(start.id, poi);
  assert.equal(start.elapsed, 0);
  assert.equal(start.mode, 'active');
  assert.equal(start.difficulty, 'normal');
  return start.deployed;
}
async function result(poi, id, phase) {
  await advance(0.67);
  const sample = await inspect(poi, phase);
  const defeated = phase === 'defeat';
  const summary = await page.evaluate(() => {
    const b = window.__RELAY_TEST__.getBattle();
    return {
      winner: b.winner,
      actions: b.actionCount,
      seconds: Number(b.elapsed.toFixed(2)),
      phases: b.bossPhases?.phaseIndex,
    };
  });
  assert.equal(summary.winner, defeated ? 'enemy' : 'party');
  assert.ok(sample.actors.some((a) => a.pose === 'down'));
  assert.ok(sample.actors.some((a) => a.pose === phase));
  assert.ok(summary.actions > 0 && summary.seconds > 0);
  if (id === 'ENC-eden-prime-1') await capture(id, phase);
  await advance(0.55, false);
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getUI().screen), phase);
  return { sample, summary };
}
// The standard campaign driver batches the orders. For the two wave fights,
// render each new boss phase separately and allow reinforcements to act.
async function fightWaves(poi) {
  const result = await page.evaluate(async () => {
    const qa = window.__RELAY_TEST__,
      b = qa.getBattle(),
      w = qa.getWorld();
    const { getActions } = await import('/src/combat.js');
    const waves = [];
    for (let i = 0; i < 1200 && !b.winner; i++) {
      const targets = b.actors.filter((a) => a.team === 'enemy' && a.hp > 0 && !a.bossPhaseRetired);
      const target = targets.find((a) => !a.boss) || targets[0];
      if (waves.length === b.bossPhases.phaseIndex) {
        w.update(0.05);
        waves.push([...w.battleActors.values()].filter((a) => a.enemy && a.alive && a.group.visible).map((a) => a.id));
      }
      if (
        !targets.some(
          (a) =>
            a.bossPhaseRole === 'reinforcement' && !b.events.some((e) => e.type === 'damage' && e.actorId === a.id),
        )
      ) {
        for (const actor of b.actors.filter((a) => a.team === 'party' && a.hp > 0 && a.atb >= 99.999)) {
          const moves = getActions(b, actor.id).filter((a) => a.available);
          if (
            ['overload', 'signature', 'burst', 'warp', 'shoot', 'throw', 'advance', 'cover'].some((actionId) => {
              if (!moves.some((a) => a.id === actionId)) return false;
              const targetId = ['advance', 'cover'].includes(actionId) ? actor.id : target.id;
              return qa.action({ actorId: actor.id, actionId, targetId }).ok;
            })
          )
            break;
        }
      }
      qa.step(0.5);
      w.update(0.05, { render: false });
    }
    return { winner: b.winner, waves };
  });
  assert.equal(result.waves.length, poi === 'feros:boss' ? 6 : 4);
  assert.ok(result.waves.every((w) => w.length > 0));
  return result;
}

async function contactSheet() {
  const images = await Promise.all(
    report.captures
      .filter((c) => c.phase === 'active')
      .map(async (c) => ({
        id: c.id,
        src: 'data:image/jpeg;base64,' + (await readFile(join(out, 'arenes', c.id + '.jpg'))).toString('base64'),
      })),
  );
  const width = 1344,
    height = Math.ceil(images.length / 3) * 282;
  const board = await browser.newPage({ viewport: { width, height } });
  await board.setContent(
    '<style>body{margin:0;display:grid;grid-template-columns:repeat(3,448px);font:14px/30px sans-serif;background:#071622;color:#9debf6}img{width:448px;display:block}header{margin-left:12px}</style>',
  );
  await board.evaluate(async (rows) => {
    await Promise.all(
      rows.map(async ({ id, src }) => {
        const cell = document.createElement('article'),
          header = document.createElement('header'),
          img = new Image();
        header.textContent = id;
        cell.append(header, img);
        document.body.append(cell);
        img.src = src;
        await img.decode();
      }),
    );
  }, images);
  const bytes = await board.screenshot({ path: join(out, 'arenes', 'planche.jpg'), type: 'jpeg', quality: 92 });
  report.sheet = { file: 'docs/lot34/qa/arenes/planche.jpg', width, height, sha256: sha(bytes) };
  await board.close();
}

async function encounter(poi) {
  const state = encounterFixture(poi),
    index = encounterIndex(poi),
    id = `ENC-${state.zone}-${index + 1}`;
  const composition = ENCOUNTERS[state.zone][index];
  const deployed = await engage(poi, state);
  assert.deepEqual(
    deployed,
    composition.map((key, i) => key + '-' + i),
  );
  const before = await readParty();
  await advance(0.48);
  const opening = await inspect(poi, 'entry');
  assert.ok(opening.actors.some((a) => a.pose === 'entry' && a.offset.some((n) => n !== 0)));
  if (id === 'ENC-eden-prime-1') await capture(id, 'entry');
  await advance(0.8, false);
  // Leave the party idle. Sample an actual autonomous order before accelerating to defeat.
  const first = await page.evaluate(() => {
    const qa = window.__RELAY_TEST__,
      b = qa.getBattle();
    for (let n = 0; n < 250; n++) {
      qa.step(0.1);
      const action = b.events.find((e) => e.type === 'action');
      if (action) return { actorId: action.actorId, actionId: action.actionId };
    }
  });
  assert.ok(deployed.includes(first.actorId));
  await page.clock.fastForward(175);
  const active = await inspect(poi, 'active');
  assert.ok(active.actors.some((a) => a.id === first.actorId && a.order === first.actionId));
  const captureFile = await capture(id, 'active');
  const enemyActions = await page.evaluate(() => {
    const qa = window.__RELAY_TEST__,
      b = qa.getBattle();
    qa.step(720);
    const seen = new Map();
    for (const { type, actorId, actionId, targetId } of b.events) {
      if (type === 'action') seen.set(actorId + ':' + actionId, { actorId, actionId, targetId });
    }
    return [...seen.values()];
  });
  assert.ok(enemyActions.length && enemyActions.every((e) => deployed.includes(e.actorId)));
  const loss = await result(poi, id, 'defeat');
  const previous = await disk();
  assert.deepEqual(previous.cleared, state.cleared);
  assert.equal(previous.credits, state.credits);
  assert.equal(previous.xp, state.xp);
  await click('[data-do=retry]');
  assert.deepEqual(await readParty(), before);
  await advance(1.3, false);
  const won = ['feros:boss', 'noveria:boss'].includes(poi) ? await fightWaves(poi) : await fightCampaignBattle(page);
  assert.equal(won.winner, 'party', poi);
  const win = await result(poi, id, 'victory');
  await click('[data-do=claim-victory]');
  if (poi === 'eden-prime:encounter-1') await click('[data-do=dialogue-choice]');
  if (poi === 'noveria:boss') await click('[data-reply-id=return]');
  const end = await page.evaluate(() => {
    const qa = window.__RELAY_TEST__,
      world = qa.getWorld();
    return {
      mode: world.mode,
      actors: world.battleActors.size,
      stage: !!world.encounterStage,
      battle: !!qa.getBattle(),
      effects: world.effects.length,
      screen: qa.getUI().screen,
      credit: qa.getState().credits,
      xp: qa.getState().xp,
    };
  });
  assert.equal(end.mode, 'explore');
  assert.equal(end.actors, 0);
  assert.equal(end.effects, 0);
  assert.ok(!end.battle && !end.screen && !end.stage);
  const after = await disk();
  assert.deepEqual(after.cleared, [...state.cleared, poi]);
  assert.equal(after.credits, end.credit);
  assert.equal(after.xp, end.xp);
  const samples = [opening, active, loss.sample, win.sample];
  return {
    id,
    poi,
    passed: true,
    composition,
    deployed,
    enemyActions,
    victory: true,
    defeat: true,
    exploration: true,
    staging: samples.map((s) => s.phase),
    animations: true,
    capture: captureFile,
    observed: `${composition.length} ${composition.length === 1 ? 'adversaire' : 'adversaires'} au départ. Premier ordre ennemi · ${first.actionId}. Défaite en ${loss.summary.seconds.toLocaleString('fr-FR')} s, reprise puis victoire en ${win.summary.seconds.toLocaleString('fr-FR')} s et retour à l’exploration.`,
    loss: loss.summary,
    win: win.summary,
    waves: won.waves,
    rewards: { credits: end.credit - state.credits, xp: end.xp - state.xp },
    samples: samples.map(({ phase, actors, effects }) => ({ phase, actors, effects })),
  };
}
try {
  const time = Date.now();
  await page.clock.install({ time: new Date(time) });
  await page.clock.pauseAt(new Date(time + 3600000));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  for (const poi of ids) {
    console.log(poi);
    const check = await encounter(poi);
    report.checks.push(check);
    console.log(check.observed);
  }
  await contactSheet();
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.requests, []);
  assert.deepEqual(report.navigations, [url]);
  assert.deepEqual(await sources(), report.sourceHashes, 'Les sources ont changé en cours de parcours.');
  report.passed = true;
} catch (error) {
  report.failure = error.message;
  console.error(await page.evaluate(() => document.body.innerText.slice(-580)).catch(() => null));
  await page.screenshot({ path: join(out, 'diagnostic.png') }).catch(() => {});
  throw error;
} finally {
  await writeFile(join(out, 'rencontres.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
