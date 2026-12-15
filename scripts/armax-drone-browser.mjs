// Exercise the public training controls against either Vite or a served build.
// Wait for Keela's visible resource label so the input follows simulation time.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const url = process.env.GAME_URL || 'http://127.0.0.1:4187/';
const out = resolve(process.env.ARMAX_QA_DIR || 'test-results/armax-drone');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const report = { url, browser: browser.version(), checks: [], captures: [], errors: [], passed: false };
page.on('pageerror', (error) => report.errors.push(error.message));
page.on('response', (response) => {
  if (response.status() >= 400 && !response.url().endsWith('favicon.ico')) report.errors.push(response.url());
});

function check(name) {
  report.checks.push(name);
  console.log('PASS', name);
}

async function capture(name) {
  const overflow = await page.locator('.armax-screen:not([inert])').evaluate((el) => el.scrollWidth - el.clientWidth);
  assert.ok(overflow <= 1, name + ' overflows by ' + overflow);
  const file = 'drone-' + name + '.png';
  const bytes = await page.screenshot({ path: resolve(out, file) });
  report.captures.push({ file, ...page.viewportSize(), sha256: createHash('sha256').update(bytes).digest('hex') });
}

const stored = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
const choose = (name, value) => page.selectOption('[name="' + name + '"]', value);
const button = (name) => page.locator('[data-armax="' + name + '"]:visible');
const click = (name) => button(name).click();
const goal = page.locator('[data-practice-goal]');
const resource = page.locator('[data-resource="1"]');
const meter = (i) => page.locator('[data-meter-value="' + i + '"]');
const shield = (i) => page.locator('[data-shield-value="' + i + '"]');
const value = async (locator) => Number.parseInt(await locator.textContent(), 10);
// Sample the HUD on animation frames. Locator retries can otherwise skip an
// entire 30-step warning on a fast renderer.
const deployed = () =>
  page.waitForFunction(() => document.querySelector('[data-resource="1"]')?.textContent === 'Déployé');

async function reset() {
  await click('practice-toggle');
  await click('practice-reset');
  await resource.filter({ hasText: 'Disponible' }).waitFor();
  assert.equal(await goal.getAttribute('data-complete'), 'false');
  assert.equal(await value(shield(0)), 220);
  assert.equal(await value(meter(0)), 0);
  assert.equal(await value(meter(1)), 0);
}

async function exercise() {
  await choose('mode', 'training');
  await choose('teamMode', 'solo');
  await choose('rules', 'repertoire');
  await choose('player', 'nacre_mara_vey');
  await choose('opponent', 'nacre_keela_vess');
  await page.locator('.armax-launch').click();
  await page.locator('.armax-arena canvas').waitFor();
  await page.locator('.armax-loading[hidden]').waitFor({ state: 'attached' });
  // A slow initial WebGL draw can trigger the interruption pause.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  if (await button('resume').isVisible()) await click('resume');
  await click('practice-toggle');
  await click('practice-lessons');
  await page.selectOption('[data-practice-lesson]', 'drone');
  await click('practice-lesson');
  await goal.filter({ hasText: 'Destruction du drone' }).waitFor();

  // A separate first attempt leaves the whole warning window available for
  // the keyboard input on retry, even when taking a screenshot is slow.
  await deployed();
  await capture('warning');
  await shield(0)
    .filter({ hasText: /^135\b/ })
    .waitFor();
  assert.equal(await goal.getAttribute('data-complete'), 'false');
  check('An uninterrupted drone removes 85 shield and does not complete the exercise');

  await reset();
  await page.keyboard.down('ArrowDown');
  try {
    await deployed();
    await page.keyboard.press('j');
  } finally {
    await page.keyboard.up('ArrowDown');
  }
  await page.locator('[data-practice-goal][data-complete="true"]').waitFor();
  assert.match(await goal.textContent(), /Destruction du drone · Exercice réussi/);
  assert.match(
    await page.locator('.armax-live').textContent(),
    /Drone détruit · Décharge annulée · Récupération de 3 s/,
  );
  assert.match(await resource.textContent(), /Retour [123] s/);
  assert.equal(await value(shield(0)), 220);
  assert.equal(await value(shield(1)), 280);
  assert.equal(await value(meter(0)), 0);
  assert.equal(await value(meter(1)), 0);
  await capture('destroyed');
  check('Down + J destroys the deployed drone with a three-second cooldown, intact shields and no meter gain');

  await click('practice-toggle');
  await click('practice-analysis');
  await page.locator('[data-practice-result]').filter({ hasText: 'Drone adverse détruit' }).waitFor();
  const history = page.locator('[data-practice-history]');
  assert.match(await history.textContent(), /J1 · ↓ \+ Léger/);
  await history.scrollIntoViewIfNeeded();
  await capture('analysis');
  await click('practice-dismiss');
  await reset();
  await click('pause');
  await click('selection');
  await page.locator('.armax-lobby').waitFor();
  check('History records the low strike, retry clears the result and Keela is available again');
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
  await page.locator('[data-do="armax"]').waitFor();
  const initial = await stored();
  await page.locator('[data-do="armax"]').click();
  await page.locator('.armax-lobby').waitFor();
  await exercise();
  assert.deepEqual(await stored(), initial);
  check('No persistent save changed');
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.message;
  await page.screenshot({ path: resolve(out, 'drone-failure.png') }).catch(() => {});
  throw error;
} finally {
  await writeFile(resolve(out, 'drone.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  await server?.close();
}
