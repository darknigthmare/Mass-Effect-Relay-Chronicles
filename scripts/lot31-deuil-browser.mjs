import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from 'playwright';
import { beforeVirmireDuel } from '../tests/helpers/lot31-departures.js';
import { SAVE_KEY, decodeSave, encodeSave } from '../src/state.js';
import { fightCampaignBattle } from './helpers/campaign-battle.mjs';

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4331/');
url.searchParams.set('qa', '1');
const out = process.env.LOT31_DEUIL_DIR || 'test-results/lot31-deuil';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--mute-audio',
  ],
});
const viewport = { width: 800, height: 600 };
const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
page.setDefaultTimeout(50000);
const report = {
  passed: false,
  errors: [],
  checks: [],
  actors: [],
  scenes: [],
  captures: [],
  baseCommit: '9654988221ea3ad84741be609d9a521a209fed38',
  browser: browser.version(),
  viewport,
  url: url.href,
  scope:
    'Vite de développement, horloge Playwright suspendue, transitions avancées par pas. Import natif avant Saren. Point de rencontre et objectif par le mode QA. Combat ATB accéléré et interactions au clavier avec les commandes du jeu. Mouvement réduit activé.',
};
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400 && !r.url().endsWith('/favicon.ico'))
    report.errors.push(r.status() + ' ' + new URL(r.url()).pathname);
});
const click = async (selector) => {
  const button = page.locator(selector).first();
  await button.evaluate((el) => {
    if (!el.getClientRects().length || el.disabled)
      throw Error('Commande inaccessible ' + el.outerHTML.slice(0, 160));
    el.scrollIntoView({ block: 'nearest' });
  });
  await button.press('Enter');
};
const choose = (id) => click(`[data-reply-id="${id}"]`);
const save = async () => {
  const s = decodeSave(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY));
  assert.ok(s, 'Sauvegarde automatique invalide');
  return s;
};
async function ready(zone, screen = null) {
  for (let i = 0; i < 100; i++) {
    await page.clock.fastForward(2);
    const ui = await page.evaluate(() => {
      const qa = window.__RELAY_TEST__,
        ui = qa.getUI();
      return { zone: qa.getState()?.zone, busy: ui.busy, screen: ui.screen };
    });
    if (!ui.busy && ui.zone === zone && ui.screen === screen) return;
    await wait(30);
  }
  throw Error('Transition inachevée pour ' + zone + ' / ' + screen);
}
async function load(state, first = false) {
  if (!first) {
    await page.keyboard.press('Escape');
    await click('[data-do="quit"]');
  }
  await page.locator('#save-import').setInputFiles({
    name: 'navette.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encodeSave(state)),
  });
  await ready('virmire', first ? null : 'dialogue');
}
async function capture(file) {
  if (process.env.LOT31_DEUIL_SKIP_CAPTURES === '1') return;
  const data = await page.screenshot({
    path: join(out, file + '.png'),
    animations: 'disabled',
    timeout: 45000,
  });
  report.captures.push({ file: file + '.png', sha256: createHash('sha256').update(data).digest('hex') });
}
async function actors(phase) {
  const sample = await page.evaluate(() => {
    const qa = window.__RELAY_TEST__,
      world = qa.getWorld(),
      s = qa.getState();
    const crew = new Set(['shepard', ...s.recruited]);
    return {
      zone: s.zone,
      party: s.party,
      world: world.actors.map((a) => a.id),
      lost: s.lost,
      crew: world.characters.children.map((c) => c.userData.key).filter((key) => crew.has(key)),
      combatants: world.battleActors.size,
    };
  });
  assert.deepEqual(sample.world, sample.party);
  assert.equal(sample.combatants, 0);
  assert.equal(sample.crew.length, new Set(sample.crew).size);
  assert.ok(sample.crew.every((key) => !sample.lost.includes(key)));
  assert.equal(sample.crew.filter((id) => id === 'shepard').length, 1);
  if (sample.zone === 'normandy') assert.equal(sample.crew.filter((id) => id === 'ashley').length, 1);
  report.actors.push({ phase, ...sample });
}
async function scene(key, stage, method) {
  const sample = await page.evaluate(() => {
    const frame = document.querySelector('.departure-stage'),
      panel = document.querySelector('.dialogue');
    const svg = frame?.querySelector('svg'),
      line = frame?.querySelector('[data-course]');
    if (!frame || !panel || !svg) throw Error('Présentation absente');
    const route = svg.getBoundingClientRect(),
      readout = frame.querySelector('.departure-readout').getBoundingClientRect(),
      dialogue = panel.getBoundingClientRect();
    return {
      key: frame.dataset.departure,
      stage: panel.dataset.currentTopic,
      method: frame.dataset.corridor,
      heading: frame.querySelector('header span').textContent,
      path: line?.getAttribute('d'),
      text: panel.querySelector('.dialogue-text').textContent,
      speaker: panel.querySelector('.speaker').textContent,
      status: frame.querySelector('.departure-readout strong').textContent,
      visible: route.height > 0 && readout.bottom <= dialogue.top + 1 && dialogue.bottom <= innerHeight + 1,
    };
  });
  assert.equal(sample.key, key);
  assert.equal(sample.stage, stage);
  assert.equal(sample.method, method);
  assert.equal(sample.visible, true, JSON.stringify(sample));
  report.scenes.push(sample);
  return sample;
}
async function ilos() {
  await page.keyboard.press('KeyG');
  await click('.planet-dot[data-id="ilos"]');
  await click('[data-do="travel"][data-id="ilos"]');
  await scene('blockade', 'method', 'pending');
}
try {
  const clock = Date.now();
  await page.clock.install({ time: new Date(clock) });
  await page.clock.pauseAt(new Date(clock + 3600000));
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  assert.ok(
    await page.evaluate(() => !!window.__RELAY_TEST__),
    'Le parcours nécessite Vite en développement.',
  );
  await load(beforeVirmireDuel(), true);
  console.log('Virmire · Saren');
  await page.evaluate(() => window.__RELAY_TEST__.startBattle('virmire:boss'));
  const encounter = await page.evaluate(() =>
    window.__RELAY_TEST__
      .getBattle()
      ?.actors.filter((a) => a.team === 'enemy')
      .map((a) => a.key || a.sprite || a.id),
  );
  assert.ok(
    encounter?.some((id) => id.includes('saren')),
    JSON.stringify(encounter),
  );
  const battle = await fightCampaignBattle(page);
  assert.equal(battle.winner, 'party');
  report.battle = {
    encounter,
    winner: battle.winner,
    actions: battle.actionCount,
    iterations: battle.iterations,
  };
  await click('[data-do="claim-victory"]');
  await page.evaluate(() => window.__RELAY_TEST__.interact('virmire:objective'));
  await scene('extraction', 'method', 'pending');
  await choose('coast');
  const firstFrame = await scene('extraction', 'reaction', 'coast');
  const checkpoint = await save();
  assert.deepEqual(checkpoint.departures.extraction, { method: 'coast', reaction: null });
  assert.deepEqual(checkpoint.lost, ['jenkins', 'kaidan']);
  assert.equal(checkpoint.choices.virmire, 'save-ashley');
  await actors('embarquement');
  await capture('extraction');
  const variants = [];
  for (const [method, reaction, response] of [
    ['port', 'signed', 'roll'],
    ['office', 'protect', 'care'],
  ]) {
    if (method === 'office') {
      await load(checkpoint);
      assert.deepEqual(await scene('extraction', 'reaction', 'coast'), firstFrame);
      await actors('reprise');
    }
    await choose(response);
    const final = await scene('extraction', 'ready', 'coast');
    assert.match(final.speaker, /Ashley/);
    assert.doesNotMatch(final.text, /Kaidan/);
    await choose('depart');
    await ready('normandy');
    await actors('arrivée-' + method);
    const boarded = await save();
    assert.deepEqual(boarded.departures.extraction, { method: 'coast', reaction: response });
    for (const field of ['party', 'lost', 'recruited', 'xp', 'credits', 'inventory', 'choices'])
      assert.deepEqual(boarded[field], checkpoint[field]);
    console.log('Blocus · ' + method);
    await ilos();
    if (method === 'port') {
      await choose('later');
      assert.equal((await save()).departures.blockade, null);
      await ilos();
    }
    await choose(method);
    const line = await scene('blockade', 'reaction', method);
    assert.match(line.speaker, /Anderson/);
    assert.match(line.text, method === 'port' ? /chef de quart/ : /Udina/);
    assert.deepEqual((await save()).departures.blockade, { method, reaction: null });
    await capture(method);
    await choose(reaction);
    const answer = await scene('blockade', 'ready', method);
    assert.match(answer.text, method === 'port' ? /voie de service/ : /dérogation/);
    variants.push({ method, path: line.path, text: line.text, answer: answer.text });
    await choose('depart');
    await ready('ilos');
    const left = await save();
    assert.equal(left.zone, 'ilos');
    assert.deepEqual(left.departures.blockade, { method, reaction });
    assert.deepEqual(left.party, boarded.party);
    await actors('ilos-' + method);
  }
  for (const field of ['path', 'text', 'answer']) assert.notEqual(variants[0][field], variants[1][field]);
  report.checks.push(
    {
      id: 'QST-extraction-de-virmire',
      passed: true,
      observed:
        'Victoire ATB contre Saren, trajet du littoral, reprise pendant l’embarquement et deux retours au Normandy. Aucun membre du commando en double dans le monde, le groupe ou la sauvegarde. Le personnage perdu reste absent.',
    },
    {
      id: 'QST-blocus-de-la-citadelle',
      passed: true,
      observed:
        'Départ différé sans engagement, puis deux départs vers Ilos par le contrôle portuaire et le bureau d’Udina. Les méthodes et les deux réactions choisies sont conservées à destination.',
    },
    {
      id: 'CHC-anderson-et-le-depart',
      passed: true,
      observed:
        'Les deux tracés de départ, les explications d’Anderson et les confirmations de Joker diffèrent selon la méthode. Chaque branche atteint Ilos.',
    },
  );
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.errors.push(String(error.stack));
  console.error(await page.evaluate(() => document.body.innerText.slice(-800)).catch(() => null));
  throw error;
} finally {
  await writeFile(join(out, 'deuil.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
