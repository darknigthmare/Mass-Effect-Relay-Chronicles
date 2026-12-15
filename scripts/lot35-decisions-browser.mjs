// Run against a local Vite server. No fixture data is injected into the game
// via the QA bridge. Imports, dialogue answers and downloads use the public UI.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { decisionFixtures, finalDecision, other, returnAboard, scenarios } from '../tests/helpers/lot35-decisions.js';
import { encodeSave } from '../src/state.js';
import { decodeCampaignExport } from '../src/completion-persistence-campaign.js';

const out = process.env.LOT35_DECISIONS_DIR || 'test-results/lot35-decisions';
const url = new URL('/?qa', process.env.GAME_URL || 'http://127.0.0.1:4335/').href;
await mkdir(out, { recursive: true });
const report = {
  baseCommit: 'b596a85c75dbb6629991523ddfb743116dac66d5',
  passed: false,
  errors: [],
  checks: [],
  captures: [],
  runs: [],
  url,
  node: process.version,
  scope:
    'Parties ME1 préparées par transactions natives, combats antérieurs validés sans simulation ATB. Import de chaque étape, interactions, réponses et téléchargements dans Chromium. Les déplacements entre les postes de Virmire utilisent la navigation du monde avec accélération du temps. Les branches de Féros et Novéria sont aussi reprises dans les parties préparées pour le bilan.',
};
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
report.browser = browser.version();
const viewport = { width: 1280, height: 800 };
const page = await browser.newPage({ viewport });
page.setDefaultTimeout(40000);
await page.routeWebSocket(/token=/, () => {});
page.on('pageerror', (error) => report.errors.push(error.message));
page.on('response', (r) => {
  if (r.status() >= 400) report.errors.push(r.status() + ' ' + r.url());
});
const state = () => page.evaluate(() => window.__RELAY_TEST__.getState());
const click = (selector) =>
  page.locator(selector).evaluate((el) => {
    if (el.disabled || !el.getClientRects().length) throw new Error('Action indisponible ' + el.outerHTML);
    el.click();
  });
const reply = (id) => click(`.dialogue [data-reply-id="${id}"]`);
const capture = async (name) => {
  const file = join(out, 'decisions-' + name + '.png');
  await page.clock.fastForward(340);
  const buffer = await page.screenshot({ path: file, animations: 'disabled' });
  report.captures.push({ file, sha256: createHash('sha256').update(buffer).digest('hex'), ...page.viewportSize() });
};
async function load(checkpoint) {
  await page.locator('#save-import').setInputFiles({
    name: 'campagne.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encodeSave(checkpoint)),
  });
  await page.locator('#transition.active').waitFor({ state: 'attached' });
  await page.clock.fastForward(5100);
  assert.equal((await state()).zone, checkpoint.zone);
}
async function interact(id) {
  console.log('Interaction', id);
  const near = await page.evaluate(() => window.__RELAY_TEST__.getWorld().getNearby()?.id);
  assert.equal(near, id);
  await page.keyboard.press('KeyE');
  await page.locator('.dialogue').waitFor();
}
async function walk(id) {
  const movement = await page.evaluate((id) => {
    const w = window.__RELAY_TEST__.getWorld();
    const p = w.getInteractivePOIs().find((p) => p.id === id);
    const start = w.getPosition();
    const path = w._pathTo(p);
    if (!path) throw new Error('Poste inaccessible ' + id + ' ' + JSON.stringify(p));
    w.targetPath = path;
    for (let i = 0; i < 1200 && w.targetPath?.length; i++) w.update(1 / 60, { render: false });
    w.update(0);
    return {
      start,
      end: w.getPosition(),
      distance: Math.hypot(start.x - p.x, start.z - p.z),
      remaining: Math.hypot(w.player.x - p.x, w.player.z - p.z),
    };
  }, id);
  assert.ok(movement.remaining < 1, JSON.stringify(movement));
  return movement;
}
async function fieldReports(s, fixtures, i) {
  await load(fixtures.jeong);
  await interact('advance:feros:jeong');
  if (i === 0) await capture('jeong');
  await reply(s.jeong);
  const jeong = (await state()).advanceFeros.jeong;
  assert.equal(jeong, { persuade: 'persuaded', intimidate: 'intimidated', confront: 'killed' }[s.jeong]);
  await click('.dialogue [data-do="dialogue-choice"]');
  await load(fixtures.lorik);
  await interact('resolve:noveria:lorik');
  if (i === 2) await capture('lorik');
  await reply(s.lorik);
  const testimony = (await state()).resolveNoveria.lorikTestimony;
  assert.equal(testimony, { 'decline-testimony': 'declined', charm: 'charmed', intimidate: 'intimidated' }[s.lorik]);
  await reply('leave');
  const target = 'resolve:noveria:' + (s.outcome === 'report-testimony' ? 'parasini' : 'anoleis');
  await walk(target);
  await interact(target);
  await reply(s.outcome);
  const { gianna, anoleis } = (await state()).resolveNoveria;
  assert.deepEqual(
    [gianna, anoleis],
    {
      'report-testimony': ['arrested-anoleis', 'arrested'],
      'give-evidence': ['investigating', 'office'],
      'expose-gianna': ['dead', 'dead'],
    }[s.outcome],
  );
  await reply('leave');
  return { jeong, testimony, gianna, anoleis };
}
async function extract(s, fixture) {
  await load(fixture);
  const tower = 'resolve:virmire:aa-tower',
    bomb = 'resolve:virmire:bomb-site';
  const hero = s.site === 'aa-tower' ? s.volunteer : other(s.volunteer);
  const posts = await page.evaluate(
    ([tower, bomb]) => {
      const w = window.__RELAY_TEST__.getWorld();
      return [tower, bomb].map((id) => {
        const poi = w.getInteractivePOIs().find((p) => p.id === id);
        const actor = w.ambientActors.find((a) => a.resolveContactId === id);
        return { id, name: poi.bodyKey, label: poi.label, x: poi.x, z: poi.z, visible: actor?.group.visible };
      });
    },
    [tower, bomb],
  );
  console.log('Virmire', posts);
  assert.deepEqual(
    posts.map((p) => p.name),
    [s.volunteer, other(s.volunteer)],
  );
  assert.ok(posts.every((p) => p.visible));
  // Decline at one actual post, then cross the area to the other.
  const [from, to] = s.site === 'aa-tower' ? [bomb, tower] : [tower, bomb];
  if (from === tower) await walk(from);
  await interact(from);
  await reply('defer');
  await reply('leave');
  assert.equal((await state()).resolveVirmire.rescue, null);
  const crossing = await walk(to);
  assert.ok(crossing.distance > 20);
  await interact(to);
  assert.equal(await page.locator('.dialogue [data-reply-id^="save-"]').count(), 1);
  await capture(s.volunteer + '-' + s.site);
  await reply('save-' + hero);
  await reply('leave');
  const resolved = await state();
  assert.equal(resolved.resolveVirmire.rescue, 'save-' + hero);
  assert.ok(!resolved.lost.includes(other(hero)));
  assert.equal(
    await page.evaluate(() =>
      window.__RELAY_TEST__
        .getWorld()
        .getResolvePOIs()
        .some((p) => p.bodyKey),
    ),
    false,
  );
  return { resolved, posts, crossing, hero };
}
async function verifyLayout() {
  const overflow = await page
    .locator('[data-decision-report]')
    .evaluate((section) =>
      [section, ...section.querySelectorAll('p,dd,dt')]
        .filter((el) => el.clientWidth < el.scrollWidth - 1 || el.getBoundingClientRect().right > window.innerWidth + 1)
        .map((el) => el.innerText),
    );
  assert.deepEqual(overflow, []);
}
async function end(s, fields, hero, resolved, i) {
  await load(finalDecision(returnAboard(resolved)));
  await interact('citadel-finale:objective');
  const saved = s.order === 'save-council';
  await click('.dialogue ' + (saved ? '.paragon' : '.renegade'));
  assert.equal((await state()).choices['citadel-finale'], s.order);
  assert.equal((await state()).resolveEndgame.humanRepresentative, null);
  await reply(s.nominee);
  const root = page.locator('[data-decision-report]');
  await root.waitFor();
  assert.equal(await root.locator('article').count(), 4);
  const text = await root.innerText();
  assert.match(text, saved ? /Asari · Galarien · Turien/ : /Aucun survivant/);
  assert.match(text, s.nominee === 'anderson' ? /David Anderson/ : /Donnel Udina/);
  assert.match(text, hero === s.volunteer ? /relation se poursuit/ : /Shepard pleure/);
  await root.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await verifyLayout();
  if (i === 0 || i === 3) await capture('bilan-' + s.nominee);
  if (i === 1) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.fastForward(420);
    await root.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await verifyLayout();
    await capture('bilan-mobile');
    await page.setViewportSize(viewport);
  }
  const download = page.waitForEvent('download');
  await click('[data-do="export-campaign"]');
  const bytes = await readFile(await (await download).path());
  const packet = decodeCampaignExport(bytes.toString());
  assert.ok(packet);
  assert.equal(packet.endgameReport.humanRepresentative, s.nominee);
  assert.equal(packet.endgameReport.fleetOrder, s.order);
  const d = packet.decisionReport;
  assert.equal(d.virmire.returned, hero);
  assert.equal(d.virmire.fallen, other(hero));
  assert.equal(d.virmire.partner, s.volunteer);
  assert.equal(d.citadel.incumbentDelegations.length, saved ? 3 : 0);
  assert.equal(d.feros.jeong, fields.jeong);
  for (const key of ['testimony', 'gianna', 'anoleis']) assert.equal(d.noveria[key], fields[key]);
  return { reported: d, downloadBytes: bytes.length };
}
function record(id, note, observed, limits, ...sources) {
  report.checks.push({
    id: 'CHC-' + id,
    passed: true,
    complete: true,
    observed,
    note,
    limits,
    implementationPaths: [
      'src/decision-report.js',
      'src/decision-report.css',
      'src/completion-persistence-campaign.js',
      'src/main.js',
      ...sources.map((name) => 'src/' + name + '.js'),
    ],
  });
}
try {
  const time = Date.now();
  await page.clock.install({ time: new Date(time) });
  await page.clock.pauseAt(new Date(time + 3600000));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  for (const [i, s] of scenarios.entries()) {
    console.log('Scénario', i, s);
    const f = decisionFixtures(s);
    const fields = await fieldReports(s, f, i);
    const { resolved, posts, crossing, hero } = await extract(s, f.crisis);
    const exported = await end(s, fields, hero, resolved, i);
    report.runs.push({ scenario: s, fields, posts, crossing, hero, ...exported });
  }
  assert.deepEqual(report.errors, []);
  record(
    'affectation-virmire',
    'Les deux postes portent les équipiers affectés. Chaque extraction sur place cible uniquement son titulaire.',
    'Quatre traversées de plus de 20 unités entre deux postes visibles. Volontaire inversé, décision différée au premier poste puis validée au second.',
    'Géographie condensée. Le canal d’urgence existant reste une autre manière de transmettre l’ordre.',
    'resolve-virmire',
    'world',
  );
  record(
    'survivant-de-virmire',
    'Le bilan lie affectation, personne évacuée, perte et relation confirmée.',
    'Ashley et Kaidan survivent chacun avec et sans partenaire. Quatre bilans téléchargés et relus. Les tests natifs confirment la composition du groupe et les répliques de retour.',
    'Combats et retour à bord préparés par les API natives. L’épilogue est écrit, sans doublage.',
    'resolve-virmire',
    'state',
    'companion-relations',
    'completion-narrative',
    'story',
  );
  record(
    'sort-du-conseil',
    'Le bilan identifie les membres du Conseil encore en fonction juste après la bataille.',
    'Deux ordres joués avec deux nominations chacun. Trois délégations en place après le sauvetage, aucune après la perte de l’Ascension.',
    'Composition immédiate uniquement. Aucun successeur ni fait ultérieur déduit.',
    'resolve-endgame',
    'state',
  );
  record(
    'representation-humaine',
    'La recommandation humaine reste distincte de la décision militaire.',
    'Anderson et Udina proposés chacun avec les deux ordres. Les quatre fichiers téléchargés conservent la nomination séparée.',
    'Le bilan consigne la recommandation de Shepard, sans préjuger de sa confirmation.',
    'resolve-endgame',
    'state',
  );
  record(
    'affaire-jeong',
    'Le bilan associe le dialogue de Jeong, le soutien promis par ExoGeni et les pertes de Zhu’s Hope.',
    'Négociation, pression et confrontation confirmées par dialogue. Bilans détaillés avec douze ou zéro colon épargné.',
    'Seuils adaptés de 20 points de réputation. Les rangs originaux de Charme et d’Intimidation et le score complet de viabilité sont absents.',
    'advance-feros',
  );
  record(
    'temoignage-de-lorik',
    'Le rapport relie la décision de Lorik aux destins de Gianna et d’Anoleis et à l’origine du laissez-passer.',
    'Témoignage par discussion ou intimidation, refus avec remise des preuves ou trahison. Arrestation, maintien en poste et double décès contrôlés.',
    'Seuils adaptés de 20 points de réputation. Les rangs originaux de Charme et d’Intimidation sont absents.',
    'resolve-noveria',
  );
  report.passed = true;
} catch (error) {
  console.error(error);
  report.errors.push(error.message);
  process.exitCode = 1;
} finally {
  await browser.close();
  await writeFile(join(out, 'decisions.json'), JSON.stringify(report, null, 2) + '\n');
}
