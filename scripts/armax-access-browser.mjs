import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { teamProfile } from '../src/armax-team.js';
import { ARMAX_RUSH_KEY } from '../src/armax-rush.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4187/';
const out = resolve(process.env.ARMAX_QA_DIR || 'test-results/armax-access');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
const report = { url, browser: browser.version(), checks: [], errors: [], passed: false };
page.on('pageerror', (e) => {
  console.error(e.message);
  report.errors.push(e.message);
});
page.on('response', (r) => {
  if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) report.errors.push(r.url());
});
const check = (name) => {
  console.log('PASS', name);
  report.checks.push(name);
};
const elem = (css) => page.locator(css).first();
const button = (name) => elem('[data-armax="' + name + '"]:visible');
const tap = (name) => button(name).tap();
const select = (name, value) => page.selectOption('[name="' + name + '"]', value);
const stored = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
const ready = async () => {
  await elem('.armax-arena canvas').waitFor();
  await elem('.armax-loading[hidden]').waitFor({ state: 'attached' });
  // Wait for WebGL's first upload on a software renderer before tapping.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  if (await button('resume').isVisible()) await tap('resume');
};
const launch = async () => {
  await elem('.armax-launch').tap();
  await ready();
};
const message = (text) =>
  page.waitForFunction((t) => document.querySelector('.armax-live').textContent.includes(t), text);
const screenshot = async (name) => {
  const overflow = await elem('.armax-screen:not([inert])').evaluate((s) => s.scrollWidth - s.clientWidth);
  assert.ok(overflow <= 1, name + ' overflows by ' + overflow);
  await page.screenshot({ path: resolve(out, name + '.png') });
};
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
  await elem('[data-do="armax"]').tap();
  await elem('.armax-lobby').waitFor();
  const initial = await stored();
  await tap('archive');
  const seen = new Set();
  for (const group of ['fighters', 'bosses', 'enemies', 'stages', 'props', 'fx']) {
    await select('archive-category', group);
    const items = await elem('[name="archive-item"]').evaluate((s) => [...s.options].map((o) => o.value));
    assert.equal(items.length, group === 'fighters' ? 10 : 20);
    for (const id of items) {
      await select('archive-item', id);
      const src = await elem('.armax-archive-visual img').evaluate(async (img) => {
        await img.decode();
        return img.src;
      });
      assert.ok(!seen.has(src), src);
      seen.add(src);
      assert.equal(
        await elem('[data-archive-name]').textContent(),
        await elem('[name="archive-item"] option:checked').textContent(),
      );
    }
    await tap('archive-next');
    assert.equal(await elem('[name="archive-item"]').inputValue(), items[0]);
    await tap('archive-prev');
    assert.equal(await elem('[name="archive-item"]').inputValue(), items.at(-1));
    if (group === 'bosses') {
      await elem('.armax-archive-visual img').evaluate((img) => img.decode());
      await screenshot('archives-mobile');
    }
  }
  assert.equal(seen.size, 110);
  await page.keyboard.press('Escape');
  await elem('.armax-lobby').waitFor();
  check('110 images distinctes décodées, six collections, navigation tactile en boucle et fermeture au clavier');
  await select('mode', 'local');
  await select('rules', 'repertoire');
  await select('teamMode', 'assist');
  await select('partner', 'nacre_ghoran_brakk');
  await select('player', 'nacre_ghoran_brakk');
  assert.notEqual(await elem('[name="partner"]').inputValue(), 'nacre_ghoran_brakk');
  await select('player', 'nacre_mara_vey');
  await select('partner', 'nacre_ghoran_brakk');
  await select('opponent', 'nacre_tavin_rhex');
  await select('rivalPartner', 'nacre_ghoran_brakk');
  await page.evaluate(() => {
    const pads = [0, 1].map((index) => ({
      id: 'Test ' + index,
      index,
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ value: 0, pressed: false })),
    }));
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
  });
  await launch();
  assert.ok(await elem('.armax-touch [data-armax-hold="right"]').isVisible());
  assert.equal(await button('selection').count(), 0);
  await tap('partner');
  await message('Coordination insuffisante');
  await tap('taunt');
  await message(teamProfile('nacre_mara_vey').taunt.line);
  await screenshot('assistance-mobile');
  const padKey = (side, index, value) =>
    page.evaluate(
      ([side, index, value]) => {
        const b = navigator.getGamepads()[side].buttons[index];
        b.value = Number(value);
        b.pressed = value;
      },
      [side, index, value],
    );
  await padKey(1, 10, true);
  await message('Tavin Rhex · Coordination insuffisante');
  await padKey(1, 10, false);
  await padKey(1, 11, true);
  await message(teamProfile('nacre_tavin_rhex').taunt.line);
  await padKey(1, 11, false);
  await padKey(1, 9, true);
  await button('resume').waitFor();
  await padKey(1, 9, false);
  const pause = elem('.armax-pause-menu');
  assert.match(await pause.textContent(), /Duel local · Assistance/);
  assert.deepEqual(await pause.locator('.armax-pause-info strong').allTextContents(), ['Mara Vey', 'Tavin Rhex']);
  await tap('selection');
  await page.evaluate(() => {
    delete navigator.getGamepads;
  });
  assert.deepEqual(await stored(), initial);
  check(
    'Réserve corrigée après doublon, miroir entre équipes, tactile J1, L3, R3 et Start simulés de J2, aucun enregistrement',
  );
  await select('mode', 'cpu');
  for (const [level, format] of [
    ['easy', 'tag'],
    ['veteran', 'assist'],
  ]) {
    await select('difficulty', level);
    await select('teamMode', format);
    assert.equal(await elem('[name="difficulty"]').inputValue(), level);
    await launch();
    await page.waitForFunction(() => parseInt(document.querySelector('[data-shield-value="0"]').textContent) < 220);
    await tap('pause');
    await tap('selection');
  }
  assert.deepEqual(await stored(), initial);
  check('Duels libres joués en Découverte avec relais et en Vétéran avec assistance');
  await select('mode', 'rush');
  await select('rushSize', '20');
  await elem('.armax-launch').tap();
  assert.equal(await page.locator('.armax-rush-route li').count(), 20);
  await elem('.armax-rush-portrait').evaluate((img) => img.decode());
  await screenshot('rush-mobile');
  await tap('rush-fight');
  await ready();
  await tap('pause');
  await button('resume').waitFor();
  assert.equal(await button('restart').count(), 0);
  await page.reload();
  await elem('[data-do="armax"]').tap();
  await tap('rush-resume');
  assert.match(await elem('.armax-rush-stats').textContent(), /2 \/ 3/);
  await tap('selection');
  await tap('rush-resume');
  assert.match(await elem('.armax-rush-stats').textContent(), /2 \/ 3/);
  const after = await stored();
  delete after[ARMAX_RUSH_KEY];
  assert.deepEqual(after, initial);
  check('Série de 20 boss en fenêtre mobile, abandon par rechargement décompté une seule fois et sauvegarde isolée');
  assert.deepEqual(report.errors, []);
  report.passed = true;
} finally {
  await writeFile(resolve(out, 'access.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  await server?.close();
}
