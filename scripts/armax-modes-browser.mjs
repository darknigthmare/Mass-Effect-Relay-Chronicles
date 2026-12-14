// Run against DEV or a served build. Exercise the public controls in a fresh
// browser profile, without a QA hook, clock override or injected save.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ARMAX_RUSH_KEY } from '../src/armax-rush.js';
import { ARMAX_TOURNAMENT_KEY } from '../src/armax-tournament.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4187/';
const out = resolve(process.env.ARMAX_QA_DIR || 'test-results/armax-modes');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const desktop = { width: 1280, height: 850 };
const mobile = { width: 390, height: 844 };
const page = await browser.newPage({ viewport: desktop });
const report = { url, browser: browser.version(), checks: [], captures: [], errors: [], passed: false };
const check = (name) => {
  report.checks.push(name);
  console.log('PASS', name);
};
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) report.errors.push(r.url());
});
const el = (selector) => page.locator(selector).first();
const choose = (name, value) => page.selectOption('[name="' + name + '"]', value);
const button = (name) => el('[data-armax="' + name + '"]:visible');
const click = (name) => button(name).click();
const launch = () => el('.armax-launch').click();
const stored = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
const text = (selector) => el(selector).textContent();
const waitText = (selector, phrase) =>
  page.waitForFunction(([s, value]) => document.querySelector(s)?.textContent.includes(value), [selector, phrase]);
const meter = (i) => '[data-meter-value="' + i + '"]';
const number = async (selector) => parseInt(await text(selector));
const actor = (i) => '[data-player="' + i + '"] .armax-name strong';
const reserve = (i) => '[data-reserve="' + i + '"]';
const openArmax = async () => {
  await el('[data-do="armax"]').click();
  await el('.armax-lobby').waitFor();
};
const ready = async () => {
  await el('.armax-arena canvas').waitFor();
  await el('.armax-loading[hidden]').waitFor({ state: 'attached' });
  // A slow initial WebGL draw can trigger the interruption pause.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  if (await button('resume').isVisible()) await click('resume');
};

async function capture(name) {
  const panel = el('.armax-screen:not([inert])');
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.armax-screen:not([inert]) img')].every(
      (img) => !img.getClientRects().length || img.naturalWidth > 0,
    ),
  );
  const overflow = await panel.evaluate((element) => element.scrollWidth - element.clientWidth);
  assert.ok(overflow <= 1, name + ' overflows by ' + overflow);
  const file = name + '.png';
  const bytes = await page.screenshot({ path: resolve(out, file) });
  report.captures.push({ file, ...page.viewportSize(), sha256: createHash('sha256').update(bytes).digest('hex') });
}

// Wait for the visible clock, not a renderer-specific frame rate. Two clock
// changes ensure a full second has passed even near a second boundary.
async function settle(ticks = 2) {
  const until = (await number('[data-clock]')) - ticks;
  await page.waitForFunction(
    (limit) => Number(document.querySelector('[data-clock]').textContent) <= limit,
    until,
  );
}

async function earnCoordination(side) {
  const direction = side ? 'ArrowLeft' : 'd';
  await page.keyboard.down(direction);
  try {
    await settle(3);
    for (let hit = 1; hit <= 4; hit++) {
      await page.keyboard.press(side ? '1' : 'j');
      await waitText(meter(side), hit * 8 + ' /');
      // Stay in range as the opponent recoils. Wait past recovery and stun.
      await settle();
    }
  } finally {
    await page.keyboard.up(direction);
  }
  assert.equal(await number(meter(side)), 32);
}

async function teams() {
  await choose('mode', 'local');
  await choose('teamMode', 'tag');
  await choose('rules', 'classic');
  await choose('player', 'nacre_mara_vey');
  await choose('opponent', 'nacre_tavin_rhex');
  await choose('partner', 'nacre_ghoran_brakk');
  await choose('rivalPartner', 'nacre_ilyra_senn');
  assert.ok(await el('[name="partner"] [value="nacre_mara_vey"]').evaluate((option) => option.disabled));
  await capture('tag-selection');
  await launch();
  await ready();
  await page.keyboard.press('r');
  await waitText('.armax-live', 'Coordination insuffisante');
  assert.equal(await number(meter(0)), 0);
  await page.keyboard.press('t');
  await waitText('.armax-live', 'Cette fois, tout le monde arrive.');
  await page.keyboard.press('Backspace');
  await waitText('.armax-live', 'La sortie est derrière moi.');
  await capture('local-taunts');
  await settle();
  for (const i of [0, 1]) assert.equal(await number(meter(i)), 0);
  check('Two local taunts without meter gain and rejection of an unpaid relay');
  await earnCoordination(0);
  await page.keyboard.press('r');
  await waitText(actor(0), 'Ghoran Brakk');
  await waitText(reserve(0) + ' strong', 'Mara Vey');
  assert.equal(await number(meter(0)), 7);
  await capture('tag-transfer');
  await page.keyboard.press('Escape');
  await click('guide');
  assert.equal(await text('.armax-guide h1'), 'Ghoran Brakk');
  assert.match(await text('.armax-partner-guide'), /Relais · Mara Vey/);
  await click('guide-close');
  await click('selection');
  check('Four real P1 light hits, 32 to 7 coordination, swapped HUD and guide');

  await choose('teamMode', 'assist');
  await choose('rivalPartner', 'nacre_ilyra_senn');
  await page.setViewportSize(mobile);
  await click('guide-p2');
  await waitText('.armax-partner-guide', 'Écart biotique');
  assert.match(await text('.armax-partner-guide'), /0 ou L3/);
  await el('.armax-partner-guide').scrollIntoViewIfNeeded();
  await capture('assist-guide-mobile');
  await click('guide-close');
  await page.setViewportSize(desktop);
  await launch();
  await ready();
  await earnCoordination(1);
  const hpBefore = await number('[data-hp="0"]');
  await page.keyboard.press('0');
  await waitText(meter(1), '7 /');
  await capture('assist-call');
  await waitText(reserve(1) + ' span', 'Retour');
  assert.equal(await number(meter(1)), 32 - 25 + 4);
  assert.match(await text(actor(1)), /Tavin Rhex/);
  assert.equal(await number('[data-hp="0"]'), hpBefore - 45);
  await capture('assist-recovery');
  await click('pause');
  await click('selection');
  check('P2 support guide, 25-point call, 45 damage and cooldown without changing the active fighter');
}

async function bracket() {
  await choose('mode', 'tournament');
  await choose('tournamentSize', '16');
  await launch();
  await button('tournament-redraw').waitFor();
  const pair = '.armax-pair';
  assert.equal(await page.locator(pair).count(), 15);
  const before = await text('.armax-bracket');
  await click('tournament-redraw');
  const draw = await text('.armax-bracket');
  assert.notEqual(draw, before);
  assert.equal(draw.match(/Miroir/g)?.length, 6);
  await click('tournament-save');
  const save = JSON.parse((await stored())[ARMAX_TOURNAMENT_KEY]);
  assert.equal(save.size, 16);
  assert.equal(save.seed, 1);
  await page.reload();
  await openArmax();
  await click('tournament-resume');
  await button('tournament-forfeit').waitFor();
  assert.equal(await text('.armax-bracket'), draw);
  await capture('tournament-16');
  page.once('dialog', async (dialog) => {
    report.forfeit = dialog.message();
    await dialog.accept();
  });
  await click('tournament-forfeit');
  assert.match(report.forfeit, /forfait/);
  await waitText('.armax-fixture h2', 'remporte le tournoi');
  assert.match(await text('.armax-fixture'), /Forfait/);
  assert.equal(await page.locator(pair + ' .won').count(), 15);
  assert.equal(await button('tournament-fight').count(), 0);
  await capture('tournament-forfeit');
  await click('selection');
  check('16 seats, six mirrors, redraw, explicit save, reload and forfeit through the final');
}

async function series() {
  await choose('mode', 'rush');
  await choose('rushSize', '5');
  await launch();
  await button('rush-fight').waitFor();
  assert.equal(await page.locator('.armax-rush-route li').count(), 5);
  const boss = await text('.armax-rush-banner h2');
  await capture('rush-5');
  await click('rush-fight');
  await ready();
  assert.match(await text(actor(1)), /Odran Kell/);
  assert.equal(JSON.parse((await stored())[ARMAX_RUSH_KEY]).status, 'in-battle');
  // Closing the tab mid-fight forfeits exactly the current attempt.
  await page.reload();
  await openArmax();
  await click('rush-resume');
  await waitText('.armax-rush-banner .armax-kicker', 'Abandon');
  assert.equal(await text('.armax-rush-banner h2'), boss);
  assert.deepEqual(await page.locator('.armax-rush-stats dd').allTextContents(), [
    '0 / 5',
    '2 / 3',
    '0',
    '00:00,00',
  ]);
  await page.setViewportSize(mobile);
  await capture('rush-resume-mobile');
  await click('selection');
  await page.reload();
  await openArmax();
  await click('rush-resume');
  assert.equal(await page.locator('.armax-rush-stats dd').nth(1).textContent(), '2 / 3');
  await page.setViewportSize(desktop);
  await click('rush-fight');
  await ready();
  const save = JSON.parse((await stored())[ARMAX_RUSH_KEY]);
  assert.equal(save.history.length, 1);
  assert.equal(save.history[0].reason, 'abandon');
  assert.equal(save.attemptsLeft, 2);
  assert.equal(await number(meter(0)), 0);
  check('Five-boss route, an interrupted attempt counted once over two reloads and restart at the same boss');
  await page.keyboard.press('Escape');
  await button('resume').waitFor();
  await el('.armax-match-overlay [data-armax="selection"]').click();
  await click('rush-resume');
  assert.equal(await text('.armax-rush-banner h2'), boss);
  assert.equal(await page.locator('.armax-rush-stats dd').nth(1).textContent(), '1 / 3');
  check('Leaving through the pause menu costs just one more attempt');
}

async function practice() {
  await choose('mode', 'training');
  await choose('rules', 'repertoire');
  await choose('player', 'nacre_mara_vey');
  await choose('opponent', 'nacre_tavin_rhex');
  await launch();
  await ready();
  const start = async (lesson) => {
    await click('practice-toggle');
    await click('practice-lessons');
    await page.selectOption('[data-practice-lesson]', lesson);
    await click('practice-lesson');
    await el('[data-practice-goal][data-complete="false"]').waitFor();
  };
  const complete = async (name) => {
    await el('[data-practice-goal][data-complete="true"]').waitFor();
    assert.ok((await text('[data-practice-goal]')).includes(name + ' · Exercice réussi'), name);
  };
  await start('high');
  await page.keyboard.down('Shift');
  await complete('Garde haute');
  await page.keyboard.up('Shift');
  await click('practice-next');
  await page.keyboard.down('Shift');
  await page.keyboard.down('ArrowDown');
  await complete('Garde basse');
  await page.keyboard.up('ArrowDown');
  await page.keyboard.up('Shift');
  await click('practice-next');
  await page.keyboard.press('o');
  await complete('Prise');
  check('Standing guard, crouch guard and throw through the guided lessons');
  await start('super');
  assert.equal(await number(meter(0)), 100);
  await page.keyboard.press('i');
  await complete('Dépense de jauge');
  assert.ok((await number(meter(0))) < 100);
  await start('reload');
  await waitText('[data-resource="0"]', 'Salves 0/3');
  await page.keyboard.press('h');
  await complete('Rechargement');
  await waitText('[data-resource="0"]', 'Salves 3/3');
  await el('[data-practice-goal]').scrollIntoViewIfNeeded();
  await capture('practice-reload');
  check('Super connects and Mara replenishes her empty salvos in two further lessons');
  await click('practice-free');
  await click('practice-toggle');
  await click('practice-settings');
  for (const [field, value] of Object.entries({
    side: 'right',
    position: 'close',
    meter0: '100',
    salvos0: '0',
    dummy: 'low',
  }))
    await page.selectOption('[data-practice-field="' + field + '"]', value);
  await click('practice-apply');
  assert.equal(await number(meter(0)), 100);
  await waitText('[data-resource="0"]', 'Salves 0/3');
  await click('practice-toggle');
  await click('practice-analysis');
  await click('practice-boxes');
  await el('svg[data-practice-boxes]').waitFor();
  await click('practice-dismiss');
  await page.keyboard.press('o');
  await click('practice-toggle');
  await click('practice-analysis');
  await el('[data-practice-history] li').waitFor();
  await waitText('[data-practice-history]', 'Prise');
  await waitText('[data-practice-result]', 'Touche reçue');
  await capture('practice-analysis');
  await click('practice-dismiss');
  await click('pause');
  await click('selection');
  check('Custom free practice, collision boxes and input log');
}

let server;
try {
  if (process.env.ARMAX_SELF_HOST === '1') {
    const { createServer } = await import('vite');
    server = await createServer({
      server: { host: '127.0.0.1', port: Number(new URL(url).port) || 4187, strictPort: true },
    });
    await server.listen();
  }
  await page.goto(url);
  await el('[data-do="armax"]').waitFor();
  const initial = await stored();
  await openArmax();
  await practice();
  await teams();
  assert.deepEqual(await stored(), initial);
  await bracket();
  const savedBracket = (await stored())[ARMAX_TOURNAMENT_KEY];
  await series();
  const final = await stored();
  assert.equal(final[ARMAX_TOURNAMENT_KEY], savedBracket);
  delete final[ARMAX_RUSH_KEY];
  delete final[ARMAX_TOURNAMENT_KEY];
  assert.deepEqual(final, initial);
  check('Tournament and rush saves remain independent and no RPG save changes');
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.message;
  await page.screenshot({ path: resolve(out, 'modes-failure.png') }).catch(() => {});
  throw error;
} finally {
  await writeFile(resolve(out, 'modes.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  await server?.close();
}
