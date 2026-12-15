// Import prepared campaign checkpoints through the public UI only. The rescue
// itself, the two saves reused at its forks and all four outcomes come from DOM
// commands. The native campaign API then tests carrying each branch to export.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { campaignLinks } from '../tests/helpers/campaign-links.js';
import {
  SAVE_KEY,
  decodeSave,
  encodeSave,
  travelCampaign,
  zoneEncounters,
  winEncounter,
  completeZone,
} from '../src/state.js';
import { asteroidReport } from '../src/asteroid-rescue.js';
import { decodeCampaignExport } from '../src/completion-persistence-campaign.js';

const out = process.env.LOT36_ASTEROIDE_DIR || 'test-results/lot36-asteroide';
await mkdir(out, { recursive: true });
const url = process.env.GAME_URL || 'http://127.0.0.1:4337/';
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
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
page.setDefaultTimeout(75000);
const report = {
  baseCommit: 'a6bcfd6fed58811fb2900d8cdbc4aa92d2f1f2cc',
  passed: false,
  errors: [],
  checks: [],
  captures: [],
  runs: [],
  url,
  browser: browser.version(),
  node: process.version,
  scope:
    'Sauvegardes ME1 préparées par les transactions natives. Partie au Normandy après Ilos. Les 3 circuits, la reprise et les 4 conclusions se jouent dans le navigateur sans accès QA. Les rencontres de la Citadelle sont validées par API avant la relecture et le téléchargement public des quatre bilans.',
};
await page.routeWebSocket(/token=/, () => {});
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400) report.errors.push(r.url());
});
const click = (selector) =>
  page
    .locator(selector)
    .first()
    .evaluate((b) => {
      if (b.disabled || !b.getClientRects().length) throw Error('Indisponible ' + b.outerHTML);
      b.click();
    });
const action = (id) => click(`[data-do="asteroid"][data-id="${id}"]`);
const saved = async () => decodeSave(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY));
const stage = async (id) =>
  assert.equal(await page.locator('[data-asteroid-stage]').getAttribute('data-asteroid-stage'), id);
async function load(s) {
  await page
    .locator('#save-import')
    .setInputFiles({ name: 'liaison.json', mimeType: 'application/json', buffer: Buffer.from(encodeSave(s)) });
  await page.locator('#transition.active').waitFor({ state: 'attached' });
  await page.clock.fastForward(5300);
}
async function open(s) {
  await load(s);
  await page.keyboard.press('KeyG');
  await action('open');
}
async function capture(id) {
  const name = 'asteroide-' + id + '.jpg';
  console.log(id);
  const clipped = await page
    .locator('.x57-screen,.x57-console,.x57-grid,.x57-station,.x57-choice,.x57-report')
    .evaluateAll((nodes) => nodes.filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.className));
  assert.deepEqual(clipped, []);
  const bytes = await page.screenshot({ path: join(out, name), type: 'jpeg', quality: 92, animations: 'disabled' });
  report.captures.push({
    file: 'docs/lot36/qa/' + name,
    ...page.viewportSize(),
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
}
const taps = { west: [2, 3, 8, 10], central: [0, 2, 4, 4, 5, 10, 11], east: [1, 3, 3, 3, 4, 7, 7, 9, 10] };
async function prepare(base) {
  await open(base);
  await stage('distress');
  await capture('appel');
  assert.equal((await saved()).asteroidRescue, undefined);
  await action('start');
  await stage('cooling');
  for (let n = 0; n < 2; n++) await page.keyboard.press('Tab');
  const active = () => page.evaluate(() => document.activeElement?.dataset.id);
  assert.equal(await active(), 'turn-west-2');
  const prior = (await saved()).asteroidRescue.west;
  await page.keyboard.press('Enter');
  assert.equal(await active(), 'turn-west-2');
  const first = await saved();
  assert.notEqual(first.asteroidRescue.west, prior);
  report.keyboardRotation = true;
  assert.ok(first.asteroidRescue);
  await page.keyboard.press('Escape');
  await open(first);
  await stage('cooling');
  assert.deepEqual((await saved()).asteroidRescue, first.asteroidRescue);
  const positions = await page.locator('.x57-cell').evaluateAll((list) =>
    list.map((node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height };
    }),
  );
  assert.equal(positions.length, 12);
  for (const [index, p] of positions.entries()) {
    assert.ok(Math.abs(p.x - positions[index % 4].x) < 1 && Math.abs(p.y - positions[index - (index % 4)].y) < 1);
    assert.ok(p.width >= 42 && p.height >= 42);
  }
  await capture('circuit');
  report.reloaded = true;
  const order = ['west', 'east', 'central'];
  report.circuits = [];
  for (const id of order) {
    await action('view-' + id);
    const rotations = id === 'west' ? taps[id].slice(1) : taps[id];
    for (const tile of rotations) await action('turn-' + id + '-' + tile);
    const r = asteroidReport(await saved());
    report.circuits.push({ id, rotations: taps[id].length, disabled: r.disabled, orbitSafe: r.orbitSafe });
    assert.ok(r.disabled.includes(id));
    assert.equal(r.orbitSafe, id === 'central');
    assert.equal(await page.locator('.x57-station:disabled').count(), r.disabled.length);
    assert.equal(
      await page.locator('.x57-map figcaption').textContent(),
      r.orbitSafe ? 'Terra Nova hors de danger' : 'Risque de collision avec Terra Nova',
    );
    if (id === 'west') {
      await page.setViewportSize({ width: 390, height: 844 });
      await capture('mobile');
      await page.setViewportSize({ width: 1280, height: 800 });
    }
  }
  await stage('evacuation');
  const fork = await saved();
  await action('select-chase');
  await action('cancel');
  assert.deepEqual((await saved()).asteroidRescue, fork.asteroidRescue);
  await action('select-rescue');
  await action('back');
  await action('open');
  assert.equal(await page.locator('[data-id="commit-rescue"]').count(), 0);
  assert.deepEqual((await saved()).asteroidRescue, fork.asteroidRescue);
  assert.equal(await active(), 'select-rescue');
  await capture('priorite');
  report.cancelled = true;
  return fork;
}
async function confirm(id) {
  await action('select-' + id);
  await action('commit-' + id);
}
async function final(base, outcome) {
  await stage('complete');
  const value = await saved(),
    r = asteroidReport(value);
  assert.equal(r.outcome, outcome);
  for (const k of ['choices', 'completed', 'party', 'lost', 'xp', 'credits', 'paragon', 'renegade'])
    assert.deepEqual(value[k], base[k]);
  assert.equal(r.hostages.dead, outcome === 'escaped' ? 0 : 3);
  assert.equal(r.hostages.rescued, outcome === 'escaped' ? 3 : 0);
  await capture(outcome);
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyJ');
  await click('[data-do="journal-tab"][data-id="reports"]');
  const section = page.locator('[data-asteroid-report="complete"]');
  const journal = await section.innerText();
  assert.match(journal, outcome === 'escaped' ? /3 otages secourus/ : /3 otages décédés/);
  if (outcome === 'escaped') {
    await section.evaluate((n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await capture('journal');
  }
  assert.ok(travelCampaign(value, 'citadel-finale').ok);
  for (const id of zoneEncounters(value.zone)) assert.ok(winEncounter(value, id));
  assert.ok(completeZone(value, 'citadel-finale', 'save-council'));
  await load(value);
  if (!(await page.locator('[data-do="export-campaign"]').count())) await page.keyboard.press('Escape');
  const download = page.waitForEvent('download');
  await click('[data-do="export-campaign"]');
  const bytes = await readFile(await (await download).path());
  const record = decodeCampaignExport(bytes.toString());
  assert.deepEqual(record.asteroidReport, r);
  assert.equal(record.continuationImplemented, false);
  report.runs.push({
    priority: r.priority,
    outcome,
    hostages: r.hostages,
    balakStatus: r.balakStatus,
    exportBytes: bytes.length,
    journal,
  });
}
function check(id, note, observed, limits) {
  report.checks.push({
    id,
    passed: true,
    complete: true,
    note,
    observed,
    limits,
    implementationPaths: [
      'src/asteroid-rescue.js',
      'src/asteroid-ui.js',
      'src/asteroid-ui.css',
      'src/main.js',
      'src/state.js',
      'src/completion-persistence-campaign.js',
    ],
  });
}
try {
  const time = Date.now();
  await page.clock.install({ time: new Date(time) });
  await page.clock.pauseAt(new Date(time + 3600000));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.evaluate(() => !!window.__RELAY_TEST__), false);
  const { ship } = campaignLinks();
  const fork = await prepare(ship);
  await confirm('rescue');
  await final(ship, 'escaped');
  await open(fork);
  await confirm('chase');
  await stage('detention');
  const caught = await saved();
  await capture('poursuite');
  for (const outcome of ['custody', 'abandoned', 'dead']) {
    await open(caught);
    await stage('detention');
    await action('select-' + outcome);
    await action('cancel');
    assert.deepEqual((await saved()).asteroidRescue, caught.asteroidRescue);
    await confirm(outcome);
    await final(ship, outcome);
  }
  assert.deepEqual(report.errors, []);
  const scope =
    'Mission de liaison depuis le Normandy. Circuits et textes originaux du projet. Aucune visite libre de la surface.';
  check(
    'CHC-otages-x57',
    'Ordres de sauvetage et de poursuite confirmés séparément. Le journal décompte les otages secourus et décédés.',
    'Trois otages secourus si la navette rejoint le refuge. Trois décès si elle intercepte Balak. Annulation sans effet et reprise entre les ordres.',
    scope,
  );
  check(
    'CHC-traitement-de-balak',
    'Le rapport du DLC sépare fuite, détention, abandon et décès. Chaque cas précise si un retour reste possible.',
    'Les quatre conclusions persistent dans la sauvegarde et le rapport X57 téléchargé. La survie après abandon reste inconnue.',
    'Le bilan déclare les conditions du retour. Aucun épisode ultérieur ni transfert jouable vers ME3.',
  );
  check(
    'SIDE-x57-desactiver-les-propulseurs',
    'Trois circuits de refroidissement sur le plan de X57, avec reprise en cours de rotation.',
    'Les circuits ouest, est et central sont résolus en 20 rotations. La menace orbitale demeure jusqu’au troisième arrêt. Le plan se met à jour à chaque arrêt.',
    scope,
  );
  check(
    'SIDE-x57-otages-et-balak',
    'La navette ne peut rejoindre qu’une des deux cibles. Le choix de poursuite ouvre trois issues pour Balak.',
    'Une partie rejouée aux deux embranchements produit quatre fins et quatre bilans distincts. Aucune modification du groupe, des choix de campagne ou des récompenses.',
    scope,
  );
  report.passed = true;
} catch (error) {
  report.failure = error.message;
  await page.screenshot({ path: join(out, 'debug.png') }).catch(() => {});
  throw error;
} finally {
  await browser.close();
  await writeFile(join(out, 'asteroide.json'), JSON.stringify(report, null, 2) + '\n');
}
