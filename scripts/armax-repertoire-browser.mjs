import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  ARMAX_CAMPAIGN_KEY,
  createArmaxCampaign,
  beginArmaxCampaignBattle,
  commitArmaxCampaignResult,
} from '../src/armax-campaign.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4187/';
const out = resolve(process.env.ARMAX_QA_DIR || 'test-results/armax-repertoire');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 850 }, hasTouch: true });
const report = { url, browser: browser.version(), checks: [], errors: [], passed: false };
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
const button = (name) => el('[data-armax="' + name + '"]');
const launch = () => el('.armax-launch').click();
const ready = async () => {
  await page.waitForSelector('.armax-arena canvas');
  await page.waitForSelector('.armax-loading[hidden]', { state: 'attached' });
  // A slow initial WebGL draw can trigger the interruption pause.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  if (await button('resume').isVisible()) await button('resume').click();
};
async function capture(name) {
  const overflow = await el('.armax-screen').evaluate((panel) => panel.scrollWidth - panel.clientWidth);
  assert.ok(overflow <= 1, name + ' overflows by ' + overflow);
  await page.screenshot({ path: out + '/' + name + '.png' });
}
const stored = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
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
  await el('[data-do="armax"]').click();
  await el('.armax-lobby').waitFor();
  assert.equal(await page.locator('[name="mode"] option:enabled').count(), 9);
  await choose('mode', 'local');
  assert.ok(!(await el('.armax-local-keys').textContent()).includes('4 · 5 · 6 · 7'));
  await choose('rules', 'repertoire');
  assert.ok((await el('.armax-local-keys').textContent()).includes('4 · 5 · 6 · 7'));
  await button('guide-p2').click();
  assert.equal(await el('.armax-guide h1').textContent(), 'Tavin Rhex');
  assert.match(await el('.armax-guide .armax-eyebrow').textContent(), /JOUEUR 2/);
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.armax), 'guide-p2');
  await capture('local-selection');
  await launch();
  await ready();
  assert.match(await el('[data-player="1"] .armax-name strong').textContent(), /^J2/);
  const shieldBelow = (seat, value) =>
    page.waitForFunction(
      ([i, limit]) => parseInt(document.querySelector('[data-shield-value="' + i + '"]').textContent) < limit,
      [seat, value],
    );
  await page.keyboard.press('4');
  await shieldBelow(0, 220);
  assert.match(await el('[data-shield-value="1"]').textContent(), /^280 /);
  await page.keyboard.press('Escape');
  await button('guide-p2').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await capture('local-guide-mobile');
  await button('guide-close').click();
  assert.ok(await button('resume').isVisible());
  await capture('local-pause-mobile');
  const fits = await el('.armax-match-overlay > div').evaluate(
    (panel) => panel.scrollHeight <= panel.clientHeight + 1 && panel.scrollWidth <= panel.clientWidth + 1,
  );
  assert.ok(fits, 'The controls and the two guides must fit the mobile pause menu');
  await page.setViewportSize({ width: 1280, height: 850 });
  await button('resume').click();
  // Wait out the previous hit stun before launching J1's projectile.
  await page.waitForFunction(
    (clock) => Number(document.querySelector('[data-clock]').textContent) <= clock - 2,
    Number(await el('[data-clock]').textContent()),
  );
  await page.keyboard.press('u');
  await shieldBelow(1, 280);
  await capture('local-duel');
  await button('pause').click();
  await button('selection').click();
  assert.deepEqual(await stored(), initial);
  check('Local duel, independent J1 and J2 keyboard projectiles, guide focus and mobile pause');

  // Only the external Gamepad API is simulated. Armax runs its normal poll and clock.
  await page.evaluate(() => {
    const pads = [0, 1].map((index) => ({
      id: 'Standard ' + index,
      index,
      mapping: 'standard',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ value: 0, pressed: false })),
    }));
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
  });
  await launch();
  await ready();
  await page.waitForFunction(() => document.querySelector('[data-clock]').textContent === '98');
  await page.evaluate(() => {
    for (const pad of navigator.getGamepads()) pad.buttons[0].pressed = true;
  });
  await Promise.all([shieldBelow(1, 280), shieldBelow(0, 220)]);
  await page.evaluate(() => {
    navigator.getGamepads()[0] = null;
  });
  await button('resume').waitFor();
  await page.evaluate(() => {
    delete navigator.getGamepads;
  });
  await button('selection').click();
  check('Two simulated gamepads confirm simultaneous hits and automatic pause on disconnect');
  await choose('mode', 'training');
  await choose('rules', 'repertoire');
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.armax-versus img')].every((x) => x.naturalWidth > 0),
  );
  await capture('training-selection');
  await button('guide').click();
  assert.equal(await page.locator('.armax-guide li').count(), 16);
  await el('[data-guide-tab="special"]').click();
  const commands = page.locator('[data-guide-move]:visible');
  assert.equal(await commands.count(), 5);
  await capture('guide');
  await page.keyboard.press('ArrowRight');
  assert.equal(await el('[data-guide-tab="strikes"]').getAttribute('aria-selected'), 'true');
  assert.equal(await commands.count(), 11);
  const first = commands.first();
  const timings = (await first.locator('.armax-move-time b').textContent()).split(' / ');
  await first.click();
  assert.equal(await first.getAttribute('aria-expanded'), 'true');
  const legend = page.locator('.armax-frame-detail:visible .armax-frame-legend span');
  assert.deepEqual(await legend.allTextContents(), [
    'Préparation ' + timings[0],
    'Activité ' + timings[1],
    'Retour ' + timings[2],
  ]);
  await capture('guide-phases');
  await first.click();
  assert.equal(await first.getAttribute('aria-expanded'), 'false');
  check('Guide tabs expose five specials and eleven attacks with expandable frame data');
  await page.keyboard.press('Escape');
  await launch();
  await ready();
  const lab = async (action) => {
    await button('practice-toggle').click();
    await button('practice-' + action).click();
  };
  await lab('close');
  await page.keyboard.press('p');
  await page.waitForFunction(() => document.querySelector('[data-shield-value="1"]').textContent.startsWith('175 '));
  await lab('meter');
  await page.waitForFunction(() => document.querySelector('[data-meter-value="0"]').textContent.startsWith('300 '));
  await page.keyboard.press('Escape');
  await button('guide').click();
  await button('guide-close').click();
  assert.ok(await button('resume').isVisible());
  await button('resume').click();
  await lab('close');
  await lab('record');
  await page.keyboard.press('j');
  await page.waitForFunction(() => parseInt(document.querySelector('[data-shield-value="0"]').textContent) < 220);
  await lab('stop');
  await lab('close');
  await lab('play');
  await page.waitForFunction(() => parseInt(document.querySelector('[data-shield-value="0"]').textContent) < 220);
  await lab('stop');
  await page.setViewportSize({ width: 390, height: 844 });
  await capture('training-mobile');
  check('Enabled modes, 16 commands, S2 impact, meter, guide over pause, recording and playback');
  await button('pause').click();
  await button('selection').click();
  await choose('mode', 'tournament');
  await launch();
  await button('tournament-fight').waitFor();
  assert.equal(await page.locator('.armax-pair').count(), 7);
  await capture('tournament-mobile');
  await button('tournament-fight').click();
  await ready();
  await button('pause').click();
  assert.equal(await button('restart').count(), 0);
  await button('selection').click();
  assert.deepEqual(await stored(), initial);
  check('Bracket, match and pause without rematch or storage');
  await page.setViewportSize({ width: 1280, height: 850 });
  await choose('mode', 'boss');
  await choose('opponent', 'nacre_boss_03');
  await page.waitForFunction(() => document.querySelector('[data-sprite="opponent"]').naturalWidth === 1024);
  await capture('halek-selection');
  await launch();
  await ready();
  await page.waitForFunction(() => document.querySelector('[data-encounter-status]')?.textContent.includes('ANNONCE'));
  await capture('halek-warning');
  await page.waitForFunction(() => document.querySelector('[data-shield-value="0"]').textContent.startsWith('100 '));
  await button('pause').click();
  await button('selection').click();
  check('Halek selected on stage 03, announced and resolved the first pulse');
  await launch();
  await ready();
  await page.waitForFunction(() => document.querySelector('[data-encounter-status]')?.textContent.includes('ANNONCE'));
  await page.keyboard.down('ArrowDown');
  await page.keyboard.press('j');
  await page.keyboard.up('ArrowDown');
  await page.waitForFunction(() => document.querySelector('.armax-live').textContent.includes('Balise détruite'));
  await capture('halek-break');
  assert.match(await el('[data-shield-value="0"]').textContent(), /^220 /);
  await button('pause').click();
  await button('selection').click();
  check('A crouching strike destroys the connected beacon without losing protection');
  await choose('opponent', 'nacre_boss_17');
  await launch();
  await ready();
  await page.waitForFunction(() => document.querySelector('[data-valve]')?.textContent === 'Marche ralentie');
  assert.equal(await el('[data-heat]').evaluate((node) => node.value), 50);
  assert.match(await el('[data-shield-value="0"]').textContent(), /^100 /);
  await capture('iven-frost');
  await page.waitForFunction(() => document.querySelector('[data-valve]').textContent === '');
  await button('pause').click();
  await button('selection').click();
  assert.deepEqual(await stored(), initial);
  check('Iven locks his capsule, lands one hit and the cold field expires');
  await choose('mode', 'campaign');
  await choose('player', 'nacre_selek_dhan');
  await launch();
  await button('campaign-fight').click();
  await ready();
  await button('pause').click();
  await button('exit').click();
  const after = await stored();
  const save = JSON.parse(after[ARMAX_CAMPAIGN_KEY]);
  assert.equal(save.stage03, 'nacre_boss_03');
  assert.equal(save.repertoire, true);
  delete after[ARMAX_CAMPAIGN_KEY];
  assert.deepEqual(after, initial);
  await page.reload();
  await el('[data-do="armax"]').click();
  await button('campaign-resume').click();
  assert.equal(await el('.armax-story h2').textContent(), 'Halek Orr');
  await button('campaign-fight').click();
  await ready();
  assert.ok(await el('[data-armax-attack="S4"]').isVisible());
  await button('pause').click();
  await button('exit').click();
  await el('.title-screen').waitFor();
  check('Selek route and repertoire survive reload without disturbing other saves');
  // A completed fixture exercises only the conclusion, not the preceding duels.
  const completed = createArmaxCampaign('nacre_selek_dhan', { stage03: 'nacre_boss_03' });
  for (let i = 0; i < 8; i++)
    commitArmaxCampaignResult(completed, beginArmaxCampaignBattle(completed), { winner: 0, reason: 'KO_final' });
  await page.evaluate(
    ([key, route]) => localStorage.setItem(key, JSON.stringify(route)),
    [ARMAX_CAMPAIGN_KEY, completed],
  );
  await el('[data-do="armax"]').click();
  await button('campaign-resume').click();
  await el('[data-decision="b"]').click();
  const ending = await el('.armax-story h2').textContent();
  assert.equal(JSON.parse((await stored())[ARMAX_CAMPAIGN_KEY]).decision, 'b');
  await page.reload();
  await el('[data-do="armax"]').click();
  await button('campaign-resume').click();
  assert.equal(await el('.armax-story h2').textContent(), ending);
  assert.equal(await page.locator('[data-decision]').count(), 0);
  await page.waitForFunction(() => document.querySelector('.armax-confirmed img')?.naturalWidth > 0);
  await capture('decision');
  check('Completed fixture keeps its chosen outcome across reload');
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.failure = error.message;
  await page.screenshot({ path: out + '/failure.png' }).catch(() => {});
  throw error;
} finally {
  await writeFile(out + '/repertoire.json', JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  await server?.close();
}
