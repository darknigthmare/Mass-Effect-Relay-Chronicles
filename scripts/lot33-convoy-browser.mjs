import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const output = process.env.CONVOY_OUTPUT || 'test-results/lot33-commandes';
const url = new URL('/lot33-convoy-controls.html', process.env.GAME_URL || 'http://127.0.0.1:4333/').href;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({
  viewport: { width: 360, height: 800 },
  hasTouch: true,
  isMobile: true,
  reducedMotion: 'reduce',
});
const cdp = await page.context().newCDPSession(page);
const report = {
  passed: false,
  baseCommit: 'b91f4b044ee067667d3505f8e1efba38694a47e0',
  url,
  browser: browser.version(),
  scope:
    'Page de contrôle isolée sur Vite. Tactile Chromium émulé, clavier Playwright, Gamepad API simulée, horloge pilotée. Stockage et perte de focus simulés.',
  checks: [],
  views: [],
  errors: [],
  files: {},
};
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400) report.errors.push(r.url() + ' ' + r.status());
});
const win = page.locator('dialog.convoy-window[open]');
const button = (id) => win.locator('[data-convoy="' + id + '"]:visible');
const read = () =>
  win.evaluate((w) => ({
    ...w.dataset,
    x: Number(w.dataset.x),
    s: Number(w.dataset.s),
    v: Number(w.querySelector('[data-read=velocity]').textContent),
  }));
async function advance(n = 1) {
  for (let i = 0; i < n; i++) await page.clock.fastForward(240);
  return read();
}
async function touch(type, ...ids) {
  const points = await win.evaluate(
    (w, ids) =>
      ids.map((name) => {
        const b = w.querySelector('[data-drive="' + name + '"]');
        const r = b.getBoundingClientRect();
        return {
          x: r.left + r.width / 2,
          y: r.top + r.height / 2,
          id: ['left', 'right', 'brake', 'boost', 'throttle'].indexOf(name) + 1,
        };
      }),
    ids,
  );
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
}
async function inspect(label) {
  const result = await win.evaluate((w) => {
    const visible = (selector) => [...w.querySelectorAll(selector)].filter((el) => el.getClientRects().length);
    const boxes = visible('.drive-dash header,.drive-dash footer,.drive-banners,.drive-pads').map((el) =>
      el.getBoundingClientRect(),
    );
    const blocked = [];
    for (const b of visible('.drive-dash button')) {
      const r = b.getBoundingClientRect();
      if (
        r.width < 43.9 ||
        r.height < 43.9 ||
        !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      )
        blocked.push(b.outerHTML);
    }
    const regions = boxes.map(({ x, y, right, bottom }) => [x, y, right, bottom].map(Math.round));
    return {
      width: innerWidth,
      height: innerHeight,
      regions,
      blocked,
      overflow: w.scrollWidth - w.clientWidth,
      controls: visible('.drive-dash button').length,
      canvas: w.querySelector('canvas').clientWidth,
    };
  });
  console.log(label, JSON.stringify(result));
  report.views.push({ label, ...result });
  assert.equal(result.overflow, 0);
  assert.equal(result.controls, 7);
  assert.deepEqual(result.blocked, []);
  assert.equal(result.canvas, result.width);
  for (const [x, y, r, b] of result.regions) assert.ok(x >= 0 && y >= 0 && r <= result.width && b <= result.height);
  const [header, banners, footer, pads] = result.regions;
  assert.ok(header[3] <= banners[1] && banners[3] <= pads[1] && pads[3] <= footer[1]);
}
async function pad(buttons = [], axis = 0) {
  await page.evaluate(
    ([buttons, axis]) => {
      window.padState = {
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: buttons.includes(i) })),
        mapping: 'standard',
        axes: [axis, 0],
      };
    },
    [buttons, axis],
  );
  return advance();
}
async function check(label, details) {
  report.checks.push({ label, ...details });
  console.log(label);
}
try {
  const sourcePaths = [
    'src/convoy-route.js',
    'src/convoy-scene.js',
    'src/convoy-ui.js',
    'src/convoy.css',
    'scripts/lot33-convoy-browser.mjs',
  ];
  for (const path of sourcePaths) report.files[path] = sha(await readFile(path));
  await page.route(url, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="fr"><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>Contrôle M35</title><body></body></html>',
    }),
  );
  await page.goto(url);
  await page.evaluate(async () => {
    await import('/src/style.css');
    const { openConvoy } = await import('/src/convoy-ui.js');
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.padState || null] });
    window.control = { closes: 0, finishes: 0, memory: null, stored: null, attempts: [], writable: true };
    window.mount = () =>
      openConvoy({
        zone: 'noveria',
        reducedMotion: true,
        snapshot: control.memory,
        onSave: (value) => {
          control.memory = structuredClone(value);
          control.attempts.push([value.checkpoint, control.writable]);
          if (control.writable) control.stored = structuredClone(value);
          return control.writable;
        },
        onFinish: () => control.finishes++,
        onClose: () => control.closes++,
      });
  });
  const now = Date.now();
  await page.clock.install({ time: new Date(now) });
  await page.clock.pauseAt(new Date(now + 30000));
  await page.evaluate(() => window.mount());
  assert.equal((await read()).status, 'ready');
  await button('start').tap();
  assert.equal((await read()).status, 'driving');
  await inspect('Départ portrait');
  await touch('touchStart', 'boost');
  const accelerated = await advance(5);
  assert.ok(accelerated.s > 5 && accelerated.v > 50);
  await touch('touchStart', 'boost', 'right');
  const turning = await advance(4);
  assert.ok(turning.s > accelerated.s && turning.x > 3 && turning.v > 60);
  await touch('touchEnd');
  const coasting = await advance(2);
  assert.ok(coasting.v < turning.v);
  await check('Départ, turbo et direction simultanés, relâchement', { accelerated, turning, coasting });
  await touch('touchStart', 'brake');
  assert.equal((await advance(4)).v, 0);
  await touch('touchEnd');
  await touch('touchStart', 'throttle');
  await advance(3);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const paused = await read();
  assert.equal(paused.status, 'paused');
  await touch('touchEnd');
  assert.deepEqual(await advance(2), paused);
  await button('resume').tap();
  assert.equal((await read()).s, paused.s);
  assert.equal((await advance(7)).v, 0);
  await check('Freinage, pause sur perte de focus et purge des contacts', { paused });
  await touch('touchStart', 'boost');
  await advance(6);
  await touch('touchEnd');
  await inspect('Bifurcation portrait');
  report.capture = sha(await page.screenshot({ path: join(output, 'conduite-mobile.png') }));
  await page.setViewportSize({ width: 844, height: 390 });
  await advance();
  await inspect('Bifurcation paysage');
  await page.screenshot({ path: join(output, 'paysage.png') });
  await page.keyboard.press('Escape');
  assert.equal((await read()).status, 'paused');
  await page.screenshot({ path: join(output, 'pause.png') });
  await button('resume').press('Enter');
  await page.evaluate(() => {
    control.writable = false;
  });
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('Shift');
  let reached = await read();
  for (let i = 0; i < 40 && reached.checkpoint === '0'; i++) reached = await advance();
  await page.keyboard.up('Shift');
  await page.keyboard.up('ArrowUp');
  assert.equal(reached.checkpoint, '1');
  await page.keyboard.press('Escape');
  assert.match(await win.locator('[role=alert]').innerText(), /Stockage indisponible/);
  const disk = await page.evaluate(() => control);
  assert.equal(disk.memory.checkpoint, 1);
  assert.equal(disk.stored.checkpoint, 0);
  await button('exit').press('Enter');
  assert.equal(await win.count(), 0);
  await page.evaluate(() => window.mount());
  const saved = await read();
  assert.equal(saved.s, 150);
  assert.equal(saved.checkpoint, '1');
  assert.equal(Number(saved.hull), disk.memory.hull);
  assert.equal(saved.branches, disk.memory.branches.join(','));
  assert.equal(saved.v, 0);
  await check('Clavier, refus de sauvegarde, sortie et reprise en mémoire', { reached, saved, disk });
  await page.evaluate(() => {
    control.writable = true;
  });
  assert.equal((await pad([0])).status, 'driving');
  assert.equal((await pad([2])).assist, 'false');
  const axis = await pad([7], -1);
  assert.ok(axis.v > 0 && axis.x < 0);
  assert.equal((await pad([9])).status, 'paused');
  await pad([]);
  assert.equal((await pad([9])).status, 'driving');
  await pad([]);
  await pad([1]);
  await pad([]);
  await page.evaluate(() => {
    window.padState.buttons[1].pressed = true;
  });
  await page.clock.fastForward(240);
  assert.equal(await win.count(), 0);
  const final = await page.evaluate(() => control);
  assert.deepEqual(final.stored, disk.memory);
  assert.equal(final.finishes, 0);
  assert.equal(final.closes, 2);
  await check('Manette simulée, direction, guidage, pause, reprise et sortie', { axis, final });
  assert.deepEqual(report.errors, []);
  for (const path of sourcePaths) assert.equal(sha(await readFile(path)), report.files[path], path);
  report.passed = true;
} catch (error) {
  report.failure = error.message;
  await page.screenshot({ path: join(output, 'diagnostic.png') }).catch(() => {});
  throw error;
} finally {
  await writeFile(join(output, 'commandes.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
}
