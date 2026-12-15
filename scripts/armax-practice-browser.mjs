// Exercise the laboratory over the public combat HUD. No game state injection,
// fabricated pointer events or simulation clock override.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const url = process.env.GAME_URL || 'http://127.0.0.1:4187/';
const out = resolve(process.env.ARMAX_QA_DIR || 'test-results/armax-practice');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 850 }, hasTouch: true });
const report = { url, browser: browser.version(), checks: [], captures: [], errors: [], passed: false };
page.on('pageerror', (error) => report.errors.push(error.message));
page.on('response', (response) => {
  if (response.status() >= 400 && !response.url().endsWith('favicon.ico')) report.errors.push(response.url());
});
const check = (name) => {
  report.checks.push(name);
  console.log('PASS', name);
};
const button = (name) => page.locator('[data-armax="' + name + '"]:visible');
const action = (name) => button('practice-' + name);
const menu = page.locator('[data-practice-menu]');
const stored = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
const value = async (selector) => Number.parseInt(await page.locator(selector).textContent(), 10);
const choose = (name, v) => page.selectOption('[name="' + name + '"]', v);

async function capture(name) {
  const bounds = await page.locator('.armax-match').evaluate((match) => {
    const pageScroll = [match.scrollLeft, match.scrollTop, window.scrollX, window.scrollY];
    const arena = match.querySelector('.armax-arena-wrap').getBoundingClientRect();
    const overflow = [];
    const pause = match.querySelector('[data-armax="pause"]').getBoundingClientRect();
    for (const item of match.querySelectorAll(
      '[data-practice-menu],.practice-overlay [data-practice-goal] :is(span,button),.practice-overlay [data-practice-signal],[data-armax="practice-toggle"]',
    )) {
      if (!item.getClientRects().length) continue;
      const { left, right, top, bottom } = item.getBoundingClientRect();
      if (
        (left < pause.right && right > pause.left && top < pause.bottom && bottom > pause.top) ||
        left < -1 ||
        top < -1 ||
        right > innerWidth + 1 ||
        bottom > innerHeight + 1 ||
        item.scrollWidth > item.clientWidth + 1
      )
        overflow.push(item.className);
    }
    return { pageScroll, overflow, width: Math.round(arena.width), height: Math.round(arena.height) };
  });
  assert.deepEqual(bounds, { pageScroll: [0, 0, 0, 0], overflow: [], ...page.viewportSize() }, name);
  const file = 'practice-hud-' + name + '.png';
  const bytes = await page.screenshot({ path: resolve(out, file) });
  report.captures.push({ file, ...page.viewportSize(), sha256: createHash('sha256').update(bytes).digest('hex') });
}

async function begin() {
  await page.locator('[data-do="armax"]').tap();
  await choose('mode', 'training');
  await choose('teamMode', 'solo');
  await choose('rules', 'repertoire');
  await choose('player', 'nacre_mara_vey');
  await choose('opponent', 'nacre_tavin_rhex');
  await page.locator('.armax-launch').tap();
  await page.locator('.armax-arena canvas').waitFor();
  await page.locator('.armax-loading[hidden]').waitFor({ state: 'attached' });
  // A slow initial WebGL draw can trigger the interruption pause.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  if (await button('resume').isVisible()) await button('resume').tap();
  assert.ok(await menu.isHidden());
  assert.equal(await page.locator('.armax-practice button:visible').count(), 1);
  await capture('closed');
}

async function guided() {
  await button('pause').tap();
  await action('panel').tap();
  await menu.waitFor();
  assert.equal(await action('lessons').evaluate((el) => el === document.activeElement), true);
  await page.keyboard.press('Enter');
  await page.selectOption('[data-practice-lesson]', 'high');
  await capture('lessons');
  await action('lesson').tap();
  await page.keyboard.down('Shift');
  try {
    await page.locator('[data-practice-goal][data-complete="true"]').waitFor();
  } finally {
    await page.keyboard.up('Shift');
  }
  assert.ok(await menu.isHidden());
  await capture('success');
  await action('next').tap();
  await page.locator('[data-practice-goal][data-complete="false"]').waitFor();
  assert.match(await page.locator('[data-practice-goal]').textContent(), /Garde basse/);
  await page.setViewportSize({ width: 844, height: 390 });
  await capture('objective');
  await action('free').tap();
  check('Pause opens the lab with keyboard focus, a real guard validates the exercise and next stays on the HUD');
}

async function mobile() {
  await page.setViewportSize({ width: 390, height: 844 });
  await action('toggle').tap();
  await action('settings').tap();
  await page.selectOption('[data-practice-field="position"]', 'close');
  await page.selectOption('[data-practice-field="meter0"]', '100');
  await capture('portrait');
  await action('apply').tap();
  await action('toggle').waitFor();
  assert.equal(await value('[data-meter-value="0"]'), 100);
  await action('toggle').tap();
  await action('record').tap();
  await page.locator('[data-armax-attack="L"]').tap();
  await page.waitForFunction(() => parseInt(document.querySelector('[data-shield-value="0"]').textContent) < 220);
  await action('halt').tap();
  assert.ok(await page.locator('[data-practice-signal]').isHidden());
  await action('toggle').tap();
  await action('analysis').tap();
  await action('boxes').tap();
  await page.locator('svg[data-practice-boxes]').waitFor();
  assert.match(await page.locator('[data-practice-history]').textContent(), /J2 · Léger/);
  await capture('analysis');
  await page.keyboard.press('Escape');
  await action('toggle').waitFor();
  assert.ok(await button('resume').isHidden());
  assert.ok(await page.locator('svg[data-practice-boxes]').isVisible());
  check(
    'Portrait touch controls apply settings, capture an actual J2 attack and expose diagnostics without scrolling the page',
  );

  await page.setViewportSize({ width: 844, height: 390 });
  await action('toggle').tap();
  await action('settings').tap();
  await action('apply').scrollIntoViewIfNeeded();
  await capture('landscape');
  await action('dismiss').tap();
  await page.keyboard.press('F2');
  await menu.waitFor();
  await button('pause').tap();
  await button('resume').waitFor();
  assert.ok(await menu.isHidden());
  await button('resume').tap();
  await action('toggle').waitFor();
  assert.ok(await menu.isHidden());
  await button('pause').tap();
  await button('selection').tap();
  await page.locator('.armax-lobby').waitFor();
  check('Landscape settings scroll inside the panel and pause closes the lab until explicitly reopened');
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
  await begin();
  await guided();
  await mobile();
  assert.deepEqual(await stored(), initial);
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.message;
  await page.screenshot({ path: resolve(out, 'practice-hud-failure.png') }).catch(() => {});
  throw error;
} finally {
  await writeFile(resolve(out, 'practice-hud.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  await server?.close();
}
