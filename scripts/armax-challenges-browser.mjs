// Play all four challenges against a normal build via the visible UI.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const url = process.env.GAME_URL || 'http://127.0.0.1:4187/';
const out = resolve(process.env.ARMAX_QA_DIR || 'test-results/armax-challenges');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const desktop = { width: 1280, height: 850 };
const page = await browser.newPage({ viewport: desktop, hasTouch: true });
const report = { url, browser: browser.version(), checks: [], captures: [], errors: [], passed: false };
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) report.errors.push(r.url());
});
function pass(message) {
  report.checks.push(message);
  console.log('PASS', message);
}
const el = (s) => page.locator(s).first();
const btn = (name) => el('[data-armax="' + name + '"]:visible');
const text = (s) => el(s).textContent();
const prompt = '[data-trial-prompt]';
const score = '[data-trial-score]';
const result = '.armax-match-overlay h2';
const stored = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
const choose = (field, value) => page.selectOption('[name="' + field + '"]', value);

async function capture(file) {
  const panel = el('.armax-screen:not([inert])');
  assert.ok(await panel.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), file);
  const bytes = await page.screenshot({ path: resolve(out, file) });
  report.captures.push({ file, ...page.viewportSize(), sha256: createHash('sha256').update(bytes).digest('hex') });
}
async function ready(id) {
  await el('[data-challenge="' + id + '"] canvas').waitFor();
  await el('.armax-loading[hidden]').waitFor({ state: 'attached' });
  if (await btn('resume').isVisible()) await btn('resume').click();
  assert.equal(await text(score), '0');
}
async function waitPrompt(pattern) {
  await page.waitForFunction(
    ([s, phrase]) => document.querySelector(s)?.textContent.includes(phrase),
    [prompt, pattern],
    { timeout: 45000 },
  );
}
async function next(id) {
  await btn('challenge-next').click();
  await ready(id);
}
async function verify(n) {
  await btn('challenge-next').waitFor();
  assert.match(await text(result), /Défi réussi/);
  assert.equal(await text(score), String(n));
}
try {
  await page.goto(url);
  await el('[data-do="armax"]').waitFor();
  const initial = await stored();
  await el('[data-do="armax"]').click();
  await choose('mode', 'challenge');
  assert.equal(await page.locator('[name="challenge"] option').count(), 4);
  await choose('rules', 'repertoire');
  await choose('player', 'nacre_mara_vey');
  await choose('opponent', 'nacre_tavin_rhex');
  await el('.armax-launch').click();
  await ready('guard');
  await btn('pause').click();
  const value = await el('progress[data-trial-progress]').evaluate((p) => p.value);
  await page.waitForTimeout(500);
  assert.equal(await el('[data-trial-progress]').evaluate((p) => p.value), value);
  await btn('restart').click();
  await ready('guard');
  await page.keyboard.down('ShiftLeft');
  let low = false;
  for (let i = 0; i < 400 && !(await btn('challenge-next').isVisible()); i++) {
    const p = await text(prompt);
    if (p.startsWith('Garde') && low !== p.includes('basse')) {
      low = !low;
      if (low) await page.keyboard.down('ArrowDown');
      else await page.keyboard.up('ArrowDown');
    }
    if (i === 5) await capture('challenge-guard.png');
    await page.waitForTimeout(105);
  }
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('ArrowDown');
  await btn('challenge-next').waitFor();
  assert.match(await text(result), /Défi réussi/);
  assert.ok(Number(await text(score)) >= 6);
  await capture('challenge-score.png');
  pass('Pause, nouvelle tentative et six gardes réussies ou plus sur huit');
  await next('moving');
  await waitPrompt('Touchez la cible 2 ');
  assert.equal(await el('.armax-trial-outcomes i').getAttribute('data-state'), 'miss');
  assert.equal(await btn('next').count(), 0);
  await capture('challenge-moving.png');
  for (let i = 0; i < 500 && !(await btn('challenge-next').isVisible()); i++) {
    await page.keyboard.press('l');
    await page.waitForTimeout(150);
  }
  await verify(11);
  pass('Une expiration, puis onze contacts sur des cibles mobiles');
  await page.setViewportSize({ width: 390, height: 844 });
  await next('escape');
  await el('[data-beacon]').waitFor();
  await capture('challenge-mobile.png');
  // Hold the right touch control. On the first reversal the player is over
  // the target. Jump and follow the displayed directions for each beacon.
  const cdp = await page.context().newCDPSession(page);
  const box = await el('[data-armax-hold="right"]').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
  });
  await waitPrompt('gauche');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await btn('jump').tap();
  await waitPrompt('Balise 2');
  for (const n of [2, 3, 4]) {
    const direction = n === 3 ? 'ArrowRight' : 'ArrowLeft';
    await page.keyboard.down(direction);
    if (n === 3) await waitPrompt('gauche');
    else if (n === 2) await waitPrompt('Balise 3');
    else await waitPrompt('atteint');
    await page.keyboard.up(direction);
    if (n === 3) {
      await btn('jump').tap();
      await waitPrompt('Sortie');
      await capture('challenge-exit.png');
    }
  }
  await verify(4);
  pass('Écran mobile, mouvement tactile, saut, trois balises puis sortie');
  await page.setViewportSize(desktop);
  await next('relay');
  assert.ok(await btn('partner').isDisabled());
  await page.keyboard.press('e');
  await waitPrompt('Partenaire de retour');
  await capture('challenge-relay.png');
  await waitPrompt('Passez le relais');
  await page.keyboard.press('r');
  await waitPrompt('Touchez la cible');
  await page.keyboard.down('ArrowRight');
  for (let i = 0; i < 80 && !(await btn('challenge-next').isVisible()); i++) {
    await page.keyboard.press('j');
    await page.waitForTimeout(140);
  }
  await page.keyboard.up('ArrowRight');
  await verify(3);
  pass('Soutien, récupération, relais et frappe du nouveau combattant');
  await next('guard');
  await btn('pause').click();
  await btn('selection').click();
  await el('[name="challenge"]').waitFor();
  assert.equal(await el('[name="challenge"]').inputValue(), 'guard');
  assert.deepEqual(await stored(), initial);
  pass('Retour au premier défi et sauvegardes intactes');
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.message;
  await page.screenshot({ path: resolve(out, 'challenges-failure.png') }).catch(() => {});
  throw error;
} finally {
  await writeFile(resolve(out, 'challenges.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
