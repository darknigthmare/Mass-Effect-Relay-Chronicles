// Public controls on a Vite server or served build. No injected match state,
// artificial clock or test hook. Only the viewer itself uses fast playback.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const url = process.env.GAME_URL || 'http://127.0.0.1:4187/';
const out = resolve(process.env.ARMAX_QA_DIR || 'test-results/armax-replay');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const desktop = { width: 1024, height: 720 };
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
const button = (name) => page.locator('[data-armax="' + name + '"]:visible').first();
const click = (name) => button(name).click();
const field = (name) => page.locator('[name="' + name + '"]');
const choose = (name, value) => field(name).selectOption(value);
const position = async () => Number(await field('replay-position').inputValue());
const stored = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
const text = (selector) => page.locator(selector).textContent();

async function capture(name) {
  const frame = await page.locator('.armax-replay').evaluate((screen) => {
    const arena = screen.querySelector('.armax-arena-wrap').getBoundingClientRect();
    const panel = screen.querySelector('.armax-replay-controls');
    const rect = panel.getBoundingClientRect();
    const gauges = [...screen.querySelectorAll('.armax-power')].filter(
      (e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible',
    );
    return {
      fullscreen: arena.left === 0 && arena.top === 0 && arena.width === innerWidth && arena.height === innerHeight,
      inBounds: rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth,
      overflow: Math.max(panel.scrollWidth - panel.clientWidth, screen.scrollWidth - screen.clientWidth),
      overlap: gauges.some((gauge) => {
        const r = gauge.getBoundingClientRect();
        return r.top < rect.bottom && r.bottom > rect.top && r.right > rect.left && r.left < rect.right;
      }),
      gauges: gauges.length,
    };
  });
  assert.ok(frame.fullscreen && frame.inBounds && frame.overflow <= 1 && !frame.overlap, name + ' ' + JSON.stringify(frame));
  if (page.viewportSize().height > 585 || name.includes('folded')) assert.equal(frame.gauges, 2);
  const file = name + '.png';
  const bytes = await page.screenshot({ path: resolve(out, file) });
  report.captures.push({ file, ...page.viewportSize(), sha256: createHash('sha256').update(bytes).digest('hex') });
}

async function duel(mode) {
  const local = mode === 'local';
  await choose('mode', mode);
  await choose('teamMode', local ? 'assist' : 'solo');
  await choose('player', 'nacre_mara_vey');
  await choose('opponent', 'nacre_dalo_ruun');
  await choose('rules', 'classic');
  await page.locator('.armax-launch').click();
  await page.locator('.armax-loading[hidden]').waitFor({ state: 'attached' });
  let interruptions = 0;
  for (let round = 1; round <= 4; round++) {
    await page.keyboard.down('d');
    try {
      let approach = local;
      const deadline = Date.now() + 125000;
      while (true) {
        assert.ok(Date.now() < deadline, 'No result for ' + mode + ', round ' + round);
        // On a busy software renderer, a suspended animation frame may put
        // the game into its real pause menu while compiling the first scene.
        if (await button('resume').isVisible()) {
          assert.ok(++interruptions <= 3, 'Repeated automatic pause');
          await click('resume');
          await page.keyboard.down('d');
          continue;
        }
        if (await button('next').isVisible() || await button('replay').isVisible()) break;
        if (approach) {
          if (Number(await text('[data-clock]')) > 96) {
            await page.waitForTimeout(150);
            continue;
          }
          approach = false;
          if (round === 1) {
            await page.keyboard.press('Escape');
            await click('resume');
            await page.keyboard.down('d');
          }
        }
        await page.keyboard.press('l');
        await page.waitForTimeout(145);
      }
    } finally {
      await page.keyboard.up('d');
    }
    if (!(await button('next').isVisible())) break;
    await click('next');
  }
  await button('replay').waitFor();
  const result = await text('.armax-match-overlay h2 + p');
  if (local) assert.equal(result, '2 — 0 · KO final');
  check(mode + (local ? ' with pause' : ' without manual pause') + ' · ' + interruptions + ' interruptions · ' + result);
  return result.replace(' — ', ' – ');
}

async function playback(mode, score) {
  await click('replay');
  await page.locator('.armax-replay-controls').waitFor();
  assert.equal(await page.locator('.armax-touch').isVisible(), false);
  // Seek to a paused pose after the new WebGL scene has loaded. Autoplay
  // can already be paused if the page was suspended during shader setup.
  await click('replay-step');
  const ready = await position();
  assert.equal(await button('replay-toggle').getAttribute('aria-label'), 'Lire');
  await click('replay-toggle');
  await page.waitForFunction((start) => Number(document.querySelector('[name=replay-position]').value) > start, ready);
  await click('replay-toggle');
  assert.equal(await button('replay-toggle').getAttribute('aria-label'), 'Lire');
  const paused = await position();
  await page.waitForTimeout(250);
  await click('replay-fold');
  assert.equal(await field('replay-position').isVisible(), false);
  assert.equal(await button('selection').isVisible(), true);
  assert.equal(await button('replay-fold').evaluate((b) => b === document.activeElement), true);
  await page.keyboard.press('Enter');
  assert.equal(await field('replay-position').isVisible(), true);
  assert.equal(await position(), paused);
  await click('replay-step');
  assert.equal(await position(), paused + 1);
  await click('replay-next');
  assert.equal(await text('[data-round]'), 'Manche 2');
  await capture('replay-' + mode + '-round');
  await click('replay-prev');
  assert.equal(await position(), 0);
  await choose('replay-speed', '4');
  await page.keyboard.press('h');
  assert.equal(await button('replay-fold').getAttribute('aria-expanded'), 'false');
  await capture('replay-' + mode + '-folded');
  await click('replay-toggle');
  await page.locator('[data-replay-result]:not(:empty)').waitFor({ timeout: 125000 });
  assert.equal(await button('replay-fold').getAttribute('aria-expanded'), 'true');
  const summary = await text('[data-replay-result]');
  assert.match(summary, /État final identique/);
  assert.ok(summary.includes(score), summary);
  assert.equal(await position(), Number(await field('replay-position').getAttribute('max')));
  check(mode + ' playback, pause, single tick, next/previous round, folded at ×4, automatic report · ' + summary);
  await click('replay-start');
  assert.equal(await position(), 0);
  await click('selection');

  // Load this match from a different selection and jump straight to the end.
  await choose('mode', 'training');
  await choose('player', 'nacre_ilyra_senn');
  await page.setViewportSize(mobile);
  await click('replay');
  await page.locator('.armax-replay-controls').waitFor();
  await button('replay-fold').tap();
  assert.equal(await field('replay-position').isVisible(), false);
  await page.setViewportSize({ width: 844, height: 390 });
  await capture('replay-' + mode + '-landscape-folded');
  await button('replay-fold').tap();
  assert.equal(await field('replay-position').isVisible(), true);
  await capture('replay-' + mode + '-landscape');
  await page.setViewportSize(mobile);
  await field('replay-position').press('End');
  assert.equal(await text('[data-replay-result]'), summary);
  assert.match(await text('[data-player="0"] .armax-name strong'), /Mara Vey/);
  assert.equal(await page.locator('.armax-replay.armax-team').count(), mode === 'local' ? 1 : 0);
  await capture('replay-' + mode + '-mobile-end');
  await page.keyboard.press('Escape');
  await page.locator('.armax-lobby').waitFor();
  assert.equal(await field('mode').inputValue(), 'training');
  assert.equal(await field('player').inputValue(), 'nacre_ilyra_senn');
  await page.setViewportSize(desktop);
  check(mode + ' mobile seek, same verified result, previous lobby selection preserved');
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
  await page.locator('[data-do="armax"]').first().click();
  await page.locator('.armax-lobby').waitFor();
  const initial = await stored();
  assert.equal(await button('replay').count(), 0);
  for (const mode of ['local', 'cpu']) {
    await playback(mode, await duel(mode));
    assert.deepEqual(await stored(), initial);
  }
  await click('exit');
  await page.locator('[data-do="armax"]').first().click();
  await page.locator('.armax-lobby').waitFor();
  assert.equal(await button('replay').count(), 0);
  assert.deepEqual(await stored(), initial);
  check('Closing Armax clears the replay without changing persistent storage');
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.message;
  await page.screenshot({ path: resolve(out, 'replay-failure.png') }).catch(() => {});
  throw error;
} finally {
  await writeFile(resolve(out, 'replay.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  await server?.close();
}
