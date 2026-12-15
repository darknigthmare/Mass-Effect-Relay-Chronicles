// Imports use the same file input as the game. The QA bridge is read-only.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { beach, wrexAboard, finish } from '../tests/helpers/lot36-wrex.js';
import { encodeSave, decodeSave, SAVE_KEY } from '../src/state.js';
import { createCampaignExport, decodeCampaignExport } from '../src/completion-persistence-campaign.js';
import { trainPersuasion } from '../src/saren-persuasion.js';
import { STG_BRIEFING } from '../src/virmire-camp.js';
const out = process.env.LOT36_WREX_DIR || 'test-results/lot36-wrex';
const url = new URL('/?qa', process.env.GAME_URL || 'http://127.0.0.1:4337/').href;
await mkdir(out, { recursive: true });
const report = {
  baseCommit: 'a6bcfd6fed58811fb2900d8cdbc4aa92d2f1f2cc',
  passed: false,
  errors: [],
  checks: [],
  captures: [],
  runs: [],
  url,
  node: process.version,
  scope:
    'Chapitres, combats et affectations préalables préparés avec les transactions natives. Import, quête de bord, briefing, confrontation et journal joués dans Chromium. Après reprise de chaque sauvegarde locale, progression au dénouement et export vérifiés avec les API natives.',
};
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--no-zygote', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
report.browser = browser.version();
const viewport = { width: 1280, height: 800 };
const page = await browser.newPage({ viewport });
page.setDefaultTimeout(18000);
await page.routeWebSocket(/token=/, () => {});
page.on('pageerror', (error) => report.errors.push(error.message));
page.on('response', (r) => {
  if (r.status() >= 400) report.errors.push(r.status() + ' ' + r.url());
});
async function saved() {
  const state = decodeSave(await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY));
  assert.ok(state, 'Sauvegarde locale');
  return state;
}
const click = (selector) =>
  page.locator(selector).evaluate((el) => {
    if (el.disabled || !el.getClientRects().length) throw new Error('Action indisponible ' + el.outerHTML);
    el.scrollIntoView({ block: 'nearest' });
    el.click();
  });
const selector = (id) => `.dialogue [data-reply-id="${id}"]`;
const reply = (id) => click(selector(id));
async function capture(name) {
  const file = join(out, 'wrex-' + name + '.jpg');
  await page.clock.fastForward(390);
  const buffer = await page.screenshot({ path: file, quality: 90, animations: 'disabled' });
  report.captures.push({ file, sha256: createHash('sha256').update(buffer).digest('hex'), ...page.viewportSize() });
}
async function load(checkpoint) {
  await page.locator('#save-import').setInputFiles({
    name: 'campagne.json',
    mimeType: 'application/json',
    buffer: Buffer.from(encodeSave(checkpoint)),
  });
  await page.locator('#transition.active').waitFor({ state: 'attached' });
  await page.clock.fastForward(5100);
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getState().zone), checkpoint.zone);
}
async function findArmor() {
  await load(wrexAboard());
  await page.keyboard.press('KeyC');
  await click('[data-do="wrex-mission"]');
  await reply('accept');
  await reply('signal');
  await reply('tools');
  assert.match(await page.locator('.dialogue').innerText(), /roulements/);
  assert.equal((await saved()).wrexMission.armor, 'located');
  await capture('tuntau');
  await reply('heirloom');
  await reply('back');
  const recovered = await saved();
  assert.equal(recovered.wrexMission.armor, 'recovered');
  await click('[data-do="close"]');
  await load(recovered);
  await page.keyboard.press('KeyC');
  await click('[data-do="wrex-mission"][data-stage="recovered"]');
  await capture('restitution');
  await reply('return');
  await reply('back');
  const returned = await saved();
  assert.equal(returned.wrexMission.armor, 'returned');
  assert.equal(returned.xp, recovered.xp);
  await click('[data-do="close"]');
  return { recovered, returned };
}
async function conflict(outcome, state) {
  console.log('Camp', outcome);
  await load(beach(state, true));
  assert.equal(await page.evaluate(() => window.__RELAY_TEST__.getWorld().getNearby()?.id), STG_BRIEFING);
  await page.keyboard.press('KeyE');
  if (outcome === 'fallen') {
    assert.match(await page.locator('.dialogue').innerText(), /Sa vie est en jeu/);
    await capture('avertissement');
    await reply('prepare');
    assert.equal(await page.locator('.dialogue').count(), 0);
    assert.ok(!(await saved()).resolveVirmire.briefed);
    await page.keyboard.press('KeyE');
  }
  await reply('send-ashley');
  await reply('contact-wrex');
  await reply('ask');
  const replies = await page
    .locator('.dialogue [data-reply-id]')
    .evaluateAll((els) => Object.fromEntries(els.map((el) => [el.dataset.replyId, !el.disabled])));
  for (const id of ['family', 'charm', 'intimidate']) assert.equal(replies[id], outcome === id, id);
  assert.equal(replies.short, outcome === 'short' || undefined);
  assert.equal(replies.fallen, outcome !== 'short' || undefined);
  if (outcome === 'family' || outcome === 'charm') await capture(outcome);
  if (outcome === 'intimidate') {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.fastForward(340);
    const overflow = await page
      .locator('.dialogue [data-reply-id]')
      .evaluateAll((els) =>
        els
          .filter(
            (el) => el.clientWidth < el.scrollWidth - 1 || el.getBoundingClientRect().right > window.innerWidth + 1,
          )
          .map((el) => el.dataset.replyId),
      );
    assert.deepEqual(overflow, []);
    await capture('mobile');
    await page.setViewportSize(viewport);
  }
  await reply(outcome);
  if (outcome === 'fallen') {
    await capture('confirmation');
    await reply('cancel-loss');
    const before = await saved();
    assert.ok(!before.lost.includes('wrex'));
    assert.equal(before.missionDialogues.wrex, null);
    await reply('fallen');
    await reply('confirm-loss');
  }
  await reply('leave');
  const current = await saved();
  assert.equal(current.missionDialogues.wrex, outcome);
  assert.equal(current.lost.includes('wrex'), outcome === 'fallen');
  assert.ok(!current.party.includes('ashley'));
  if (outcome === 'fallen') {
    assert.ok(!current.party.includes('wrex'));
    await load(current);
    await page.keyboard.press('KeyJ');
    await click('[data-do="journal-tab"][data-id="reports"]');
    const section = page.locator('[data-wrex-report]');
    await section.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    assert.match(await section.innerText(), /mort au camp/);
    await capture('journal');
    await click('[data-do="close"]');
  }
  const record = decodeCampaignExport(createCampaignExport(finish(current)).record);
  assert.equal(record?.wrexMissionReport?.outcome, outcome);
  report.runs.push({
    outcome,
    armor: current.wrexMission.armor,
    route: current.wrexMission.route,
    party: current.party,
    lost: current.lost,
    ranks: { charm: current.persuasion.charm, intimidate: current.persuasion.intimidate },
    replies,
    finalReport: record.wrexMissionReport,
    finalLosses: record.save.state.lost,
  });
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
      'src/wrex-mission.js',
      'src/main.js',
      'src/state.js',
      'src/completion-persistence-campaign.js',
      ...sources.map((name) => 'src/' + name + '.js'),
    ],
  });
}
try {
  const time = Date.now();
  await page.clock.install({ time: new Date(time) });
  await page.clock.pauseAt(new Date(time + 3600000));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  const { returned, recovered } = await findArmor();
  await conflict('family', returned);
  await conflict('charm', wrexAboard({ skill: 'charm', rank: 8, direct: false }));
  await conflict('intimidate', wrexAboard({ skill: 'intimidate', rank: 8 }));
  await conflict('short', wrexAboard({ short: true }));
  // A crate on board has not yet been given to Wrex.
  for (let i = 0; i < 7; i++) assert.ok(trainPersuasion(recovered, 'charm'));
  await conflict('fallen', recovered);
  assert.deepEqual(report.errors, []);
  record(
    'armure-de-wrex',
    'La remise de l’armure à Wrex ouvre une réponse à Virmire. Sa seule récupération ne suffit pas.',
    'Piste de la balise, erreur de caisse, récupération et reprise avant restitution. Réponse familiale active après remise et bloquée avec la caisse encore à bord.',
    'Tuntau est une intervention radio dirigée à bord. Les décors, le combat et le décryptage de la base ne sont pas simulés.',
    'wrex-conflict',
    'mission-dialogues',
  );
  record(
    'conflit-de-wrex',
    'Armure rendue, Charme 8, Intimidation 8, commando réduit ou perte confirmée. Le groupe et le bilan suivent la décision.',
    'Cinq issues depuis le camp, dont une par liaison. Refus au rang 7, annulation puis confirmation de la perte, reprise et journal. Cinq exports finaux relus.',
    'Confrontation écrite. Les différentes mises en scène de la mort sont réunies en une décision irréversible. Les anciens dialogues restent lisibles.',
    'virmire-camp',
    'field-interviews',
    'wrex-conflict',
    'mission-dialogues',
    'saren-persuasion',
    'companion-relations',
    'advance-continuity',
  );
  report.passed = true;
} catch (e) {
  console.error(e);
  console.error(
    await page
      .locator('body')
      .innerText({ timeout: 2000 })
      .then((t) => t.slice(-1200))
      .catch(() => null),
  );
  report.errors.push(e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
  await writeFile(join(out, 'wrex.json'), JSON.stringify(report, null, 2) + '\n');
}
