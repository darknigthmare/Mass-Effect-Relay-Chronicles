// Public UI only. No save injection, synthetic clock or development hooks.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const url = process.env.GAME_URL || 'http://127.0.0.1:4187/';
const out = resolve(process.env.ARMAX_QA_DIR || 'test-results/armax-hud');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: false });
page.setDefaultTimeout(20000);
const report = { url, browser: browser.version(), checks: [], captures: [], errors: [], passed: false };
const check = (label) => {
  console.log('PASS', label);
  report.checks.push(label);
};
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) report.errors.push(r.url());
});
const stored = () => page.evaluate(() => JSON.stringify({ ...localStorage }));
const select = (name, value) => page.selectOption('[name="' + name + '"]', value);
const btn = (id) => page.locator('[data-armax="' + id + '"]:visible').first();
const click = (id) => btn(id).click();
const key = (name) => page.keyboard.press(name);
const focus = () => page.evaluate(() => document.activeElement?.dataset.armax);
const clock = () => page.locator('[data-clock]').textContent();
async function shot(name) {
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  const file = 'hud-' + name + '.png';
  const bytes = await page.screenshot({ path: resolve(out, file) });
  report.captures.push({ file, ...page.viewportSize(), sha256: createHash('sha256').update(bytes).digest('hex') });
}
async function layout(width, height, touch) {
  await page.setViewportSize({ width, height });
  await page.waitForFunction(() => {
    const arena = document.querySelector('.armax-arena canvas');
    return (
      arena &&
      arena.clientWidth === innerWidth &&
      arena.clientHeight === innerHeight &&
      [...document.querySelectorAll('.armax-portrait img')].every((img) => img.naturalWidth > 0)
    );
  });
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  const data = await page.evaluate(() => {
    const match = document.querySelector('.armax-match');
    const bounds = (selector) => match.querySelector(selector).getBoundingClientRect();
    const rect = bounds('.armax-arena canvas');
    const controls = bounds('.armax-touch');
    const boxes = [
      ...match.querySelectorAll(
        '.armax-health,.armax-power,.armax-portrait,.armax-clock,.armax-reserve,.armax-pause-key,.armax-touch button',
      ),
    ].filter((el) => el.getClientRects().length);
    const outside = boxes
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.top < -1 || r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1;
      })
      .map((el) => el.outerHTML.slice(0, 120));
    const dpad = bounds('.armax-dpad'),
      attacks = bounds('.armax-attacks');
    return {
      viewport: [rect.x, rect.y, rect.width, rect.height],
      overflow: [match.scrollWidth - match.clientWidth, match.scrollHeight - match.clientHeight],
      outside,
      touch: !!controls.width,
      collision: dpad.right > attacks.left + 0.5,
      active: match.dataset.phase,
      paused: match.querySelector('.armax-paused') !== null,
      buttons: match.querySelectorAll('.armax-touch button').length,
      loadedFont: document.fonts.check('700 16px Oxanium'),
      ready: match.querySelectorAll('.armax-health[data-actor] img').length,
    };
  });
  assert.deepEqual(data.viewport, [0, 0, width, height]);
  assert.ok(
    data.overflow.every((n) => n <= 1),
    JSON.stringify(data),
  );
  assert.deepEqual(data.outside, []);
  assert.equal(data.touch, touch);
  assert.equal(data.collision, false);
  assert.equal(data.active, 'playing');
  assert.equal(data.paused, false);
  assert.ok(data.loadedFont);
  assert.equal(data.ready, 4);
  assert.equal(data.buttons, 18);
}
try {
  await page.goto(url);
  await page.locator('[data-do=armax]').click();
  const initial = await stored();
  await select('mode', 'local');
  await select('rules', 'repertoire');
  await select('teamMode', 'hybrid');
  await page.locator('.armax-launch').click();
  await btn('pause').waitFor();
  assert.equal(await focus(), 'pause');
  await page.waitForFunction(() => Number(document.querySelector('[data-clock]').textContent) <= 96);
  await layout(1440, 900, false);
  assert.equal(await page.locator('[data-round]').count(), 1);
  assert.equal(await page.locator('.armax-clock [data-round]').textContent(), 'Manche 1');
  await shot('hybrid');
  check(
    'Le duel hybride occupe la fenêtre avec les deux équipes et la pause, sans commandes permanentes sur ordinateur.',
  );
  await key('Escape');
  await btn('resume').waitFor();
  const frozen = await clock();
  assert.equal(await focus(), 'resume');
  await key('Shift+Tab');
  assert.equal(await focus(), 'exit');
  await key('Tab');
  assert.equal(await focus(), 'resume');
  await shot('pause');
  check('Le clavier reste dans le menu Pause, y compris en revenant en arrière.');
  for (const [i, name] of ['Mara Vey', 'Tavin Rhex'].entries()) {
    const action = i ? 'guide-p2' : 'guide';
    await click(action);
    assert.equal(await page.locator('.armax-guide h1').textContent(), name);
    assert.equal(await page.locator('.armax-match').evaluate((m) => m.inert), true);
    await key('Tab');
    await key('ArrowRight');
    const tab = page.locator('[data-guide-tab="special"]');
    assert.equal(await tab.getAttribute('aria-selected'), 'true');
    const special = page.locator('[role="tabpanel"]:visible [data-guide-move]');
    assert.equal(await special.count(), 5);
    await special.first().click();
    assert.equal(await special.first().getAttribute('aria-expanded'), 'true');
    if (!i) await shot('guide');
    await page.locator('[data-guide-tab="combos"]').click();
    await page.locator('#armax-page-combos:visible').waitFor();
    await key('Escape');
    assert.equal(await focus(), action);
  }
  assert.equal(await clock(), frozen);
  check(
    'Les guides de J1 et J2 ouvrent les cinq techniques et les combos, puis rendent le focus sans avancer la manche.',
  );
  for (const active of [true, false]) {
    await click('fullscreen');
    await page.waitForFunction(
      (want) =>
        !!document.fullscreenElement === want &&
        document.querySelector('[data-armax="fullscreen"]')?.getAttribute('aria-pressed') === String(want),
      active,
    );
    assert.equal(await clock(), frozen);
  }
  check('Le plein écran natif entre et sort depuis la pause, sans relancer le chronomètre.');
  await click('resume');
  await layout(1024, 768, false);
  await layout(1920, 800, false);
  await shot('wide');
  check('Le cadre 4/3 et le format ultralarge gardent les deux barres et les réserves dans le champ.');
  await click('pause');
  await click('toggle-touch');
  await click('resume');
  for (const [name, width, height] of [
    ['mobile', 390, 844],
    ['small', 320, 640],
    ['landscape', 844, 390],
    ['compact', 568, 320],
  ]) {
    await layout(width, height, true);
    await shot(name);
  }
  check(
    'Les 18 commandes restent accessibles du portrait 320 × 640 au paysage 844 × 390, avec des zones distinctes pour les deux pouces.',
  );
  await click('pause');
  await click('fullscreen');
  await page.waitForFunction(() => !!document.fullscreenElement);
  await click('exit');
  await page.waitForFunction(() => !document.fullscreenElement && !document.querySelector('.armax-match'));
  assert.equal(await stored(), initial);
  check('Quitter Armax rend la fenêtre au RPG sans modifier les sauvegardes.');
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.message;
  await page.screenshot({ path: resolve(out, 'hud-failure.png') }).catch(() => {});
  throw error;
} finally {
  await writeFile(resolve(out, 'hud.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
