// Development server only. The isolated page mounts the real WorldView.
// It acknowledges encounter IDs at the world boundary, without simulating ATB.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const dir = process.env.THERUM_OUTPUT || 'test-results/therum-route';
const url = new URL('therum-qa', process.env.GAME_URL || 'http://127.0.0.1:4416/');
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const report = { passed: false, errors: [], legs: [] };
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 720 } });
  const view = async (name) => page.screenshot({ path: join(dir, name + '.png') });
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => report.errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text());
  });
  await page.route(url.href, (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html lang="fr"><meta charset="utf-8"><link rel="icon" href="data:,"><title>Thérum</title><body style="margin:0"><div id="world" style="position:relative;width:100vw;height:100vh"></div></body></html>',
    }),
  );
  await page.goto(url.href);
  await page.evaluate(async () => {
    await import('/@vite/env');
    const { WorldView } = await import('/src/world.js');
    const { THERUM_GATES } = await import('/src/therum-route.js');
    globalThis.gates = THERUM_GATES;
    globalThis.visits = [];
    globalThis.w = new WorldView(document.querySelector('#world'), { onEncounter: (p) => visits.push(p.id) });
    w.setZone('therum', { party: ['shepard', 'kaidan', 'ashley'] });
    w.setMode('explore');
    w.setPosition({ x: -20, z: 65 });
    globalThis.tick = (n = 1) => {
      for (let i = 0; i < n; i++) w.update(0.05, { render: false });
      w.update(0);
    };
    globalThis.drive = (point) => {
      if (point) w.targetPath = w._pathTo(point);
      const count = w.targetPath?.length;
      let frames = 0;
      if (!count) throw Error('No route ' + JSON.stringify(point));
      while (w.targetPath?.length && frames < 1400) {
        w.update(0.05, { render: false });
        frames++;
      }
      if (w.targetPath?.length) throw Error('Stuck ' + JSON.stringify([w.player, w.targetPath]));
      tick(30);
      return { frames, count, point: w.getPosition() };
    };
  });
  await page.waitForFunction(() =>
    ['crew', 'mako-directions', 'enemy', 'props', 'vehicles', 'walk'].every((k) => !!w.atlases[k]),
  );
  await page.evaluate(() => tick());
  await view('parking');
  assert.equal(await page.evaluate(() => w.boardVehicle().ok), true);
  await page.keyboard.down('ArrowUp');
  await page.evaluate(() => tick(10));
  await page.keyboard.up('ArrowUp');
  const click = await page.evaluate(() => {
    w.setMode('menu');
    const before = JSON.stringify(w.getPosition());
    tick();
    if (JSON.stringify(w.getPosition()) !== before) throw Error('Pause drift');
    if (Math.hypot(w.player.x + 18, w.player.z - 65) < 0.3) throw Error('Keyboard movement failed');
    w.setMode('explore');
    const p = w.cameraTarget.clone().set(-26, 0, 52).project(w.camera);
    return { x: ((p.x + 1) * w.width) / 2, y: ((1 - p.y) * w.height) / 2 };
  });
  await page.mouse.click(click.x, click.y);
  const arrival = await page.evaluate(() => drive());
  assert.ok(Math.hypot(arrival.point.x + 26, arrival.point.z - 52) < 0.12);
  for (let i = 0; i < 3; i++) {
    const result = await page.evaluate((i) => {
      const gate = gates[i],
        driveInfo = drive(gate.target);
      if (Math.hypot(gate.stop.x - w.player.x, gate.stop.z - w.player.z) > 0.02) throw Error('Missed stop');
      return driveInfo;
    }, i);
    report.legs.push(result);
    await view('gate-' + (i + 1));
    const contact = await page.evaluate((i) => {
      if (!w.leaveVehicle().ok) throw Error('Blocked foot exit');
      drive(gates[i].target);
      w.interact();
      return visits.at(-1);
    }, i);
    assert.equal(contact, ['therum:encounter-1', 'therum:encounter-2', 'therum:boss'][i]);
    await page.evaluate(() => {
      w.setCleared(visits);
      drive(w.makoState.position);
      if (!w.boardVehicle().ok) throw Error('Failed reboard');
      tick(15);
    });
    if (i === 0) {
      await view('open-1');
      await page.evaluate(() => drive({ x: 20, z: -8 }));
      await view('lava');
    }
    if (i === 1) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate(() => {
        w.resize();
        tick();
      });
    }
  }
  report.exit = await page.evaluate(() => {
    const old = w.getPosition();
    w.setZone('therum', { cleared: visits });
    w.setPosition(old);
    tick();
    const result = {
      onFoot: !w.isVehicleMounted(),
      open: gates.every((g) => w.stage.getObjectByName(g.id + '-open').visible),
      cleared: [...w.cleared],
      errors: w.assetErrors,
    };
    w.setZone('eden-prime');
    tick();
    result.absent = !w.therumRoute && !w.stage.getObjectByName('therum-road');
    w.dispose();
    return result;
  });
  assert.equal(report.exit.onFoot, true);
  assert.equal(report.exit.open, true);
  assert.equal(report.exit.absent, true);
  assert.deepEqual(report.exit.errors, []);
  assert.deepEqual(report.errors, []);
  report.passed = true;
} finally {
  await writeFile(join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  console.log(JSON.stringify(report));
}
