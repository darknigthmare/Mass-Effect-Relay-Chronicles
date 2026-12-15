// The condensed campaign checkpoints are advanced between zones only.
// Every pickup, choice, cancellation, re-read and export uses the game UI.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { campaignLinks } from '../tests/helpers/campaign-links.js';
import {
  setSquad,
  travelCampaign,
  zoneEncounters,
  winEncounter,
  SAVE_KEY,
  decodeSave,
  encodeSave,
} from '../src/state.js';
import { decodeCampaignExport } from '../src/completion-persistence-campaign.js';
import { WORLD_ZONES } from '../src/world-data.js';

const url = new URL('/?qa', process.env.GAME_URL || 'http://127.0.0.1:4337/').href;
const out = process.env.LOT36_TALI_DIR || 'test-results/lot36-tali';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--no-zygote', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const report = {
  baseCommit: 'a6bcfd6fed58811fb2900d8cdbc4aa92d2f1f2cc',
  node: process.version,
  browser: browser.version(),
  url,
  passed: false,
  checks: [],
  captures: [],
  runs: [],
  errors: [],
  scope:
    'Partie préparée après Ilos. Les transactions natives assurent les trajets et les victoires antérieures. Le moteur de navigation avance sans attente. Les relevés, les dialogues, la relecture et les exports passent par le jeu.',
};
const viewport = { width: 1280, height: 800 };
const page = await browser.newPage({ viewport });
page.setDefaultTimeout(45000);
page.on('pageerror', (e) => {
  report.errors.push(e.message);
  console.error(e.message);
});
page.on('response', (r) => {
  if (r.status() >= 400) report.errors.push(r.url());
});
await page.routeWebSocket(/token=/, () => {});
const disk = async () => decodeSave(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY));
const focus = (selector) =>
  page.locator(selector).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
const click = (selector) =>
  page.locator(selector).evaluate((el) => {
    if (el.disabled || !el.getClientRects().length) throw Error('Indisponible ' + el.outerHTML);
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    el.click();
  });
const reply = (key) => click('button[data-reply-id="' + key + '"]');
const topic = async (id) => assert.equal(await page.locator('.dialogue').getAttribute('data-current-topic'), id);
const squad = () => page.keyboard.press('KeyC');
const talk = () => click('button[data-do="tali-data"]');
const capture = async (name, selector) => {
  if (selector) await focus(selector);
  await page.clock.runFor(32);
  const filename = 'tali-' + name + '.jpg';
  const shot = await page.screenshot({ path: out + '/' + filename, type: 'jpeg', quality: 92, animations: 'disabled' });
  report.captures.push({
    file: 'docs/lot36/qa/' + filename,
    ...page.viewportSize(),
    sha256: createHash('sha256').update(shot).digest('hex'),
  });
};
async function load(s) {
  const blob = encodeSave(s);
  assert.ok(decodeSave(blob));
  await page
    .locator('#save-import')
    .setInputFiles({ name: 'partie.json', mimeType: 'application/json', buffer: Buffer.from(blob) });
  await page.locator('#transition.active').waitFor({ state: 'attached' });
  await page.clock.fastForward(5100);
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getState().zone), s.zone);
}

const answers = { therum: 1, feros: 0, noveria: 2 };
async function collect(s, zone, index, illustrate) {
  assert.ok(travelCampaign(s, zone).ok);
  const first = WORLD_ZONES[zone].pois.find((p) => p.id === zone + ':encounter-1');
  s.position = { x: first.x, z: first.z };
  await load(s);
  console.log('Relais', zone);
  const visit = await page.evaluate(() => {
    const w = window.__RELAY_TEST__.getWorld();
    const poi = w.getInteractivePOIs().find((p) => p.taliData);
    if (!poi) throw Error('Relais absent ' + JSON.stringify(w.assetErrors));
    const a = w.getPosition();
    const path = w._pathTo(poi);
    if (!path) throw Error('Relais inaccessible');
    w.targetPath = path;
    for (let i = 0; i < 600 && w.targetPath?.length; i++) w.update(1 / 60, { render: false });
    w.update(0);
    const b = w.getPosition();
    return {
      poi: poi.id,
      nearby: w.getNearby()?.id,
      distance: Math.hypot(a.x - b.x, a.z - b.z),
      remaining: Math.hypot(b.x - poi.x, b.z - poi.z),
      party: w.actors.map((x) => x.key),
      errors: w.assetErrors,
    };
  });
  assert.equal(visit.nearby, 'tali-data:' + zone);
  assert.ok(visit.distance > 1 && visit.remaining < 1);
  assert.deepEqual(visit.errors, []);
  await page.keyboard.press('KeyE');
  await topic('signal');
  visit.source = await page.locator('.speaker').textContent();
  assert.equal(visit.source.includes('Liaison du Normandy'), !illustrate);
  const before = await disk();
  await reply('signal-' + ((answers[zone] + 1) % 3));
  await topic('mismatch');
  assert.deepEqual((await disk()).taliData, before.taliData);
  await reply('retry');
  await topic('signal');
  if (illustrate && index === 0) await capture('signal');
  await reply('signal-' + answers[zone]);
  await topic('recovered');
  await reply('leave');
  const result = await disk();
  assert.equal(result.taliData.fragments.length, index + 1);
  assert.equal(result.taliData.fragments.at(-1), zone);
  assert.ok(
    await page.evaluate(
      () =>
        !window.__RELAY_TEST__
          .getWorld()
          .getInteractivePOIs()
          .some((p) => p.taliData),
    ),
  );
  assert.ok(travelCampaign(result, 'normandy').ok);
  return { result, visit };
}

async function run(choice, fragments) {
  console.log('Choix', choice);
  const shared = choice === 'shared';
  const { ship } = campaignLinks();
  assert.ok(setSquad(ship, [shared ? 'tali' : 'liara', 'kaidan']));
  await load(ship);
  await squad();
  await talk();
  await topic('offer');
  await reply('leave');
  assert.equal((await disk()).taliData, undefined);
  await talk();
  await reply('begin');
  await topic('collect');
  await reply('leave');
  let s = await disk();
  assert.deepEqual(s.taliData, { fragments: [], choice: null, after: null });
  const visits = [];
  for (const [index, zone] of fragments.entries()) {
    const { result, visit } = await collect(s, zone, index, shared);
    s = result;
    visits.push(visit);
    assert.equal(visit.party.includes('tali'), shared);
  }
  await load(s);
  await squad();
  if (!shared) {
    await page.setViewportSize({ width: 390, height: 844 });
    const box = page.locator('.tali-service');
    assert.ok(
      await box.evaluate(
        (e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= window.innerWidth,
      ),
    );
    await capture('mobile', '.tali-service');
    await page.setViewportSize(viewport);
  }
  await talk();
  await topic('delivery');
  if (shared) await capture('choix');
  await reply(shared ? 'withheld' : 'shared');
  await topic('confirm');
  await reply('back');
  await topic('delivery');
  await reply(choice);
  await topic('confirm');
  await reply('leave');
  assert.equal((await disk()).taliData.choice, null);
  await talk();
  await reply(choice);
  await reply('confirm');
  await topic('review');
  const response = await page.locator('.dialogue-text').innerText();
  assert.match(response, shared ? /deux signatures/ : /archives du Normandy/);
  const committed = await disk();
  assert.equal(committed.taliData.choice, choice);
  assert.deepEqual(committed.taliData.fragments, fragments);
  for (const key of ['credits', 'xp', 'inventory', 'story', 'companionBonds', 'companionRelations'])
    assert.deepEqual(committed[key], ship[key]);
  await load(committed);
  await squad();
  const bond = page.locator('[data-companion-bond="tali"]');
  assert.match(await bond.innerText(), shared ? /Confiance renforcée/i : /Réserve sur le partage/i);
  assert.ok((await bond.innerText()).includes(response));
  if (shared) await capture('lien', '#bond-tali');
  await talk();
  await topic('review');
  assert.equal(await page.locator('.dialogue-text').innerText(), response);
  assert.equal(await page.locator('.dialogue-choices button').count(), 1);
  await reply('leave');
  assert.deepEqual((await disk()).logs, committed.logs);
  await click('.screen-head [data-do="close"]');
  await page.keyboard.press('KeyJ');
  await click('[data-do="journal-tab"][data-id="reports"]');
  const reportElement = '[data-tali-report="' + choice + '"]';
  const journal = await page.locator(reportElement).innerText();
  assert.match(journal, shared ? /Confiance renforcée/i : /Réserve sur le partage/i);
  if (!shared) await capture('rapport', reportElement);
  assert.ok(travelCampaign(committed, 'citadel-finale').ok);
  for (const id of zoneEncounters('citadel-finale')) assert.ok(winEncounter(committed, id));
  const objective = WORLD_ZONES['citadel-finale'].pois.find((p) => p.type === 'objective');
  committed.position = { x: objective.x, z: objective.z };
  await load(committed);
  await page.keyboard.press('KeyE');
  await click('.dialogue .paragon');
  await reply('anderson');
  assert.equal(await page.locator(reportElement).innerText(), journal);
  const download = page.waitForEvent('download');
  await click('[data-do="export-campaign"]');
  const bytes = await readFile(await (await download).path());
  const record = decodeCampaignExport(bytes.toString());
  assert.ok(record);
  const evidence = record.taliDataReport;
  assert.equal(evidence.choice, choice);
  assert.equal(evidence.sharedWithTali, shared);
  assert.equal(evidence.relationship, shared ? 'Confiance renforcée' : 'Réserve sur le partage');
  assert.deepEqual(evidence.sources, fragments);
  assert.deepEqual(record.save.state.taliData, committed.taliData);
  return {
    choice,
    fragments,
    visits,
    relation: evidence.relationship,
    response,
    exported: evidence,
    resumed: true,
    bytes: bytes.length,
  };
}

try {
  const now = Date.now();
  await page.clock.install({ time: new Date(now) });
  await page.clock.pauseAt(new Date(now + 3600000));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  report.runs.push(await run('shared', ['therum', 'feros']));
  report.runs.push(await run('withheld', ['noveria', 'therum']));
  assert.deepEqual(report.errors, []);
  report.checks.push({
    id: 'CHC-donnees-de-tali',
    passed: true,
    complete: true,
    note: 'Deux relevés sur trois mondes. Le partage ou le refus modifie le lien de Tali et le rapport de campagne.',
    observed:
      'Quatre visites sur trois cartes, erreurs de transcription corrigées et validation différée. Les deux réponses se relisent dans le commando après import. Les deux exports téléchargés gardent le choix, la relation et les deux sources.',
    limits:
      'Parcours et dialogues originaux de la campagne condensée. Les relevés remplacent les avant-postes de l’affectation originale. La suite ME2 et la comparaison de la tenue avec une capture du jeu restent ouvertes.',
    implementationPaths: [
      'src/tali-data.js',
      'src/tali-service.js',
      'src/tali-service.css',
      'src/companion-relations.js',
      'src/main.js',
      'src/state.js',
      'src/completion-persistence-campaign.js',
    ],
  });
  report.passed = true;
} finally {
  if (!report.passed) await page.screenshot({ path: out + '/error.png' }).catch(() => {});
  await browser.close();
  await writeFile(out + '/tali.json', JSON.stringify(report, null, 2) + '\n');
}
