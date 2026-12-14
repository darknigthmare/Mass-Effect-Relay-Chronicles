// Run against DEV or a served build. Exercise the public controls in a fresh
// browser profile, without a QA hook, clock override or injected save.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const url = process.env.GAME_URL || 'http://127.0.0.1:4187/';
const out = resolve(process.env.ARMAX_QA_DIR || 'test-results/armax-teams');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const desktop = { width: 1280, height: 850 };
const mobile = { width: 390, height: 844 };
const page = await browser.newPage({ viewport: desktop, hasTouch: true });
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
  await snapshot(name);
}

// Timed presentations last two seconds. Check already loaded images and
// overflow on the result panel, outside the short window for the skip input.
async function snapshot(name) {
  const file = name + '.png';
  const bytes = await page.screenshot({ path: resolve(out, file) });
  report.captures.push({ file, ...page.viewportSize(), sha256: createHash('sha256').update(bytes).digest('hex') });
}

const hp = (i) => '[data-hp="' + i + '"]';
const shield = (i) => '[data-shield-value="' + i + '"]';
const status = (i) => reserve(i) + ' span';
const key = (value) => page.keyboard.press(value);
const goal = '[data-practice-goal]';
async function complete(label) {
  await el(goal + '[data-complete="true"]').waitFor();
  assert.ok((await text(goal)).includes(label + ' · Exercice réussi'), label);
}

async function exercises() {
  await choose('mode', 'training');
  await choose('teamMode', 'hybrid');
  await choose('rules', 'repertoire');
  await choose('player', 'nacre_mara_vey');
  await choose('partner', 'nacre_ilyra_senn');
  await choose('opponent', 'nacre_tavin_rhex');
  await choose('rivalPartner', 'nacre_ghoran_brakk');
  await click('guide');
  assert.match(await text('.armax-partner-guide'), /Écart biotique/);
  assert.equal(await page.locator('.armax-guide-order').count(), 3);
  await capture('hybrid-guide');
  await el('[data-guide-tab="practice"]').click();
  assert.match(await text('.armax-guide [role="tabpanel"]:visible'), /Démo duo J2/);
  await click('guide-close');
  await launch();
  await ready();
  const special = el('[data-armax-attack="S"]'),
    ultimate = el('[data-armax-attack="super"]');
  assert.ok(await special.isVisible());
  assert.equal(await special.getAttribute('title'), 'Tir concussif');
  const lab = async (action) => {
    if (await button('practice-toggle').isVisible()) await click('practice-toggle');
    await click('practice-' + action);
  };
  await lab('record');
  await lab('meter');
  assert.equal(await number(meter(0)), 0);
  assert.equal(await number(meter(1)), 300);
  assert.ok(await ultimate.isEnabled());
  assert.equal(await special.getAttribute('title'), 'Tir de contention');
  await click('practice-halt');
  assert.ok(await ultimate.isDisabled());
  assert.equal(await special.getAttribute('title'), 'Tir concussif');
  check('Training special names and Super button follow J2 while recording and revert to J1 on stop');
  await lab('reset');
  await lab('lessons');
  assert.deepEqual(
    await page.locator('[data-practice-lesson] option').evaluateAll((options) => options.map((option) => option.value)),
    ['tag', 'assist', 'duo'],
  );
  await page.selectOption('[data-practice-lesson]', 'tag');
  await click('practice-lesson');
  assert.equal(await number(meter(0)), 25);
  await key('r');
  await complete('Relais');
  assert.equal(await text(actor(0)), 'Ilyra Senn');
  assert.equal(await text(reserve(0) + ' strong'), 'Mara Vey');
  assert.equal(await number(meter(0)), 0);
  await click('practice-next');
  assert.equal(await text(actor(0)), 'Mara Vey');
  assert.equal(await number(meter(0)), 25);
  await key('e');
  await complete('Assistance');
  assert.equal(await text(actor(0)), 'Mara Vey');
  assert.equal(await number(shield(1)), 280 - 45);
  await capture('hybrid-assistance');
  check('R transfers control, the next exercise restores the lineup and E calls the same reserve for 45 damage');

  await click('practice-next');
  assert.equal(await number(meter(0)), 200);
  assert.equal(await text('[data-power="0"] [data-level]'), '2');
  assert.equal(await el('[data-power="0"]').getAttribute('data-ready'), 'duo');
  await key('y');
  await waitText('.armax-live', 'Offensive coordonnée');
  await page.waitForFunction(() => parseInt(document.querySelector('[data-shield-value="1"]').textContent) <= 100);
  await capture('duo-impact');
  await complete('Super duo');
  assert.equal(await number(meter(0)), 0);
  assert.equal(await number(meter(1)), 0);
  assert.equal(await number(shield(1)), 0);
  assert.equal(await number(hp(1)), 920);
  assert.match(await text(status(0)), /Retour/);
  await capture('duo-complete');
  check('Y spends exactly 200, the two partners deal 360 combined, neither team gains coordination');

  await click('practice-free');
  await lab('demo');
  await page.keyboard.down('Shift');
  try {
    await waitText('.armax-live', 'garde haute');
    assert.equal(await number(hp(0)), 1000);
    assert.equal(await number(shield(0)), 220 - 18);
    assert.equal(await number(meter(1)), 0);
  } finally {
    await page.keyboard.up('Shift');
  }
  await lab('analysis');
  await waitText('[data-practice-history]', 'J2 · Super duo');
  await waitText('[data-practice-result]', 'Garde');
  await capture('duo-guard');
  check('A standing guard stops the demo opener with only 18 chip damage and records the J2 command');
  await lab('reset');

  await lab('settings');
  assert.equal(await page.locator('.practice-players fieldset').count(), 4);
  for (const [field, value] of Object.entries({
    position: 'close',
    hp1: '25',
    shield1: '0',
    hp2: '25',
    hp3: '50',
    shield3: '50',
    meter0: '300',
  }))
    await page.selectOption('[data-practice-field="' + field + '"]', value);
  await capture('hybrid-settings');
  await click('practice-apply');
  assert.equal(await number(hp(1)), 250);
  assert.equal(await number(meter(0)), 300);
  assert.match(await text(reserve(0) + ' small'), /225 PV/);
  await key('y');
  await waitText(actor(1), 'Ghoran Brakk');
  await waitText(status(1), 'KO');
  assert.equal(await number(hp(1)), 650);
  assert.equal(await number(shield(1)), 50);
  assert.equal(await number(meter(0)), 100);
  assert.equal(await number(meter(1)), 0);
  await key('e');
  await waitText('.armax-live', 'Partenaire en récupération');
  assert.equal(await number(meter(0)), 100);
  await capture('hybrid-forced-relay');
  await lab('reset');
  assert.equal(await text(actor(1)), 'Tavin Rhex');
  assert.equal(await number(hp(1)), 250);
  await click('pause');
  await click('selection');
  check('Four independent health settings, free KO replacement, shared cooldown and original lineup on reset');
}

async function localControls() {
  await choose('mode', 'local');
  await choose('teamMode', 'hybrid');
  await page.setViewportSize(mobile);
  await click('guide-p2');
  await el('.armax-partner-rules').scrollIntoViewIfNeeded();
  const guide = await text('.armax-partner-guide');
  assert.match(guide, /Hybride · Ghoran Brakk/);
  assert.ok(guide.includes('RT + L3') && guide.includes('RT + R3'));
  await capture('hybrid-p2-mobile');
  await click('guide-close');
  await page.setViewportSize(desktop);
  await launch();
  await ready();
  await key('=');
  await waitText('.armax-live', 'Tavin Rhex · Coordination insuffisante (200)');
  await key('-');
  await waitText('.armax-live', 'Tavin Rhex · Coordination insuffisante (25)');
  assert.equal(await number(meter(1)), 0);
  await click('pause');
  await click('selection');
  check('P2 guide, physical Equal and Minus target only J2, unpaid orders spend nothing');
}

// Win both rounds via public controls. A heavy recovers in under one game
// second. Use the HUD clock so software rendering cannot shorten an interval.
async function winRound() {
  await page.keyboard.down('ArrowLeft');
  try {
    let until = (await number('[data-clock]')) - 3;
    for (let strike = 0; strike <= 15; strike++) {
      const finished = await page.waitForFunction(
        (tick) =>
          parseInt(document.querySelector('[data-hp="0"]').textContent) === 0
            ? 'ko'
            : Number(document.querySelector('[data-clock]').textContent) <= tick && 'ready',
        until,
      );
      if ((await finished.jsonValue()) === 'ko') return;
      until = (await number('[data-clock]')) - 1;
      await key('3');
    }
    assert.fail('J2 could not reach a KO within the expected number of heavy strikes');
  } finally {
    await page.keyboard.up('ArrowLeft');
  }
}

async function finish() {
  await choose('teamMode', 'assist');
  await choose('rules', 'classic');
  await choose('player', 'nacre_neral_vesh');
  await launch();
  await ready();
  await winRound();
  const wins = page.locator('[data-wins="1"] i.won');
  assert.equal(await wins.count(), 1);
  await click('next');
  await winRound();
  assert.equal(await wins.count(), 2);
  await button('finish').waitFor();
  assert.match(await button('finish').textContent(), /Neutralisation coordonnée/);
  await key('f');
  const lowBar = await button('skip').evaluate((button) => {
    const arena = button.closest('.armax-arena-wrap').getBoundingClientRect();
    return (
      document.querySelector('.armax-live').textContent.includes('Neutralisation coordonnée') &&
      button.getBoundingClientRect().top > arena.y + 0.65 * arena.height
    );
  });
  assert.ok(lowBar, 'Skip must sit below the fighters');
  await snapshot('team-finish');
  await button('skip').click({ timeout: 2500 });
  await button('restart').waitFor();
  assert.equal(await button('finish').count(), 0);
  assert.match(await text('.armax-match-overlay h2'), /J2 · Tavin Rhex/);
  assert.match(await text('.armax-match-overlay'), /0 — 2 · KO final/);
  await capture('team-result');
  await click('selection');
  check('Two keyboard wins by J2, coordinated finish on F, skip and unchanged final result');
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
  await exercises();
  await localControls();
  await finish();
  assert.deepEqual(await stored(), initial);
  check('No persistent save changed');
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.message;
  await page.screenshot({ path: resolve(out, 'teams-failure.png') }).catch(() => {});
  throw error;
} finally {
  await writeFile(resolve(out, 'teams.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  await server?.close();
}
