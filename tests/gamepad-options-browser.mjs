// Public RPG controls only. A virtual standard controller replaces the browser
// Gamepad API, with taps visible for exactly one sample at any renderer speed.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { GAMEPAD_PROFILE_KEY, DEFAULT_GAMEPAD_PROFILE } from '../src/gamepad-profile.js';

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: .75 });
page.setDefaultTimeout(90000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const read = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), GAMEPAD_PROFILE_KEY);
const capture = (name) => process.env.GAMEPAD_QA_DIR && page.screenshot({ scale: 'css', path: process.env.GAMEPAD_QA_DIR + '/' + name + '.png' });
async function device(change, polls = 2) {
  const start = await page.evaluate((values) => {
    Object.assign(window.testPad, values);
    return window.testPad.polls;
  }, change);
  await page.waitForFunction((end) => window.testPad.polls >= end, start + polls);
}
async function press(button) {
  await device({}, 1);
  await device({ tap: button });
}
const command = (name) => page.locator(`[data-pad-command="${name}"]`).last();
async function geometry(selectors) {
  const failures = await page.locator(selectors).evaluateAll((elements) => elements.flatMap((el) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && (box.x < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1)
      ? [el.className || el.id || el.tagName] : [];
  }));
  assert.deepEqual(failures, []);
}
async function configure() {
  await page.locator('[data-do="title-settings"]').click();
  await page.locator('#completion-quality').selectOption('economy');
  await page.locator('[data-gamepad-options]').click();
  await device({});
  const select = page.locator('#pad-bind-confirm');
  assert.equal(await select.inputValue(), '0');
  await press(15);
  assert.equal(await select.inputValue(), '1');
  assert.equal(await page.locator('#pad-bind-back').inputValue(), '0');
  assert.match(await page.locator('[data-pad-status]').innerText(), /Échange/);
  await press(13);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'pad-bind-back');
  await press(1);
  assert.equal(await read(), null);
  assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-gamepad-options')), true);
  await press(0);
  await page.locator('.gamepad-settings').waitFor();
  await page.locator('#pad-bind-confirm').selectOption('4');
  await page.locator('#pad-bind-back').selectOption('5');
  await page.locator('#pad-bind-map').selectOption('2');
  await page.locator('#pad-bind-pause').selectOption('0');
  await page.locator('#pad-sprintMode').selectOption('toggle');
  await page.locator('#pad-swapSticks').selectOption('right');
  await page.locator('#pad-deadZone').focus();
  await press(15);
  assert.equal(await page.locator('#pad-deadZone').inputValue(), '21');
  await capture('gamepad-edit');
  await command('test').click();
  await device({ buttons: [] });
  await device({ axes: [0, 0, .9, 0], buttons: [7, 4, 9] });
  assert.match(await page.locator('[data-pad-motion]').innerText(), /STICK DROIT.*Course active/);
  assert.equal(await page.locator('[data-pad-index].pressed').count(), 3);
  await device({ axes: [0, 0, 0, 0], buttons: [] });
  assert.match(await page.locator('[data-pad-motion]').innerText(), /Course active/);
  await capture('gamepad-preview');
  await page.keyboard.press('Escape');
  assert.equal(await read(), null);
  await command('apply').click();
  const profile = await read();
  assert.equal(profile.bindings.confirm, 4);
  assert.equal(profile.bindings.back, 5);
  assert.equal(profile.bindings.quick, 8);
  assert.equal(profile.deadZone, 21);
  await press(5);
  await page.locator('[data-do="new"]').waitFor();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-do="new"]').waitFor();
  await device({});
  assert.deepEqual(await read(), profile);
}
async function campaign() {
  await page.locator('[data-do="new"]').click();
  await page.locator('#commander-name').focus();
  await press(4);
  assert.match(await page.locator('.gamepad-keyboard .small').innerText(), /LB.*RB/);
  await press(5);
  await page.locator('[data-do="begin"]').click();
  await page.locator('.dialogue .choice').first().waitFor();
  await device({});
  await page.locator('.dialogue .choice').first().focus();
  await press(4);
  await page.locator('.dialogue').waitFor({ state: 'hidden' });
  await device({ axes: [0, 0, .6, 0] });
  await device({ axes: [0, 0, 0, 0] });
  await page.waitForFunction(() => document.querySelector('.hud-nav [data-do="pause"] b')?.textContent === 'A / Croix');
  for (const [width, height] of [[1280, 800], [768, 1024], [390, 844], [320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await geometry('.hud-nav, .hud-nav button, .hud-nav b');
    for (const [name, label] of [['journal', 'Y / Triangle'], ['map', 'X / Carré'], ['pause', 'A / Croix']]) {
      const button = page.locator('.hud-nav [data-do="' + name + '"] b');
      assert.equal(await button.innerText(), label);
      const visible = await button.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest('button') === el.closest('button');
      });
      assert.ok(visible, name + ' ' + width);
    }
    await capture('gamepad-hud-' + width);
  }
  await page.setViewportSize({ width: 844, height: 540 });
  await device({}, 3);
  await press(3);
  await page.locator('.screen').waitFor();
  await press(5);
  await page.locator('.screen').waitFor({ state: 'hidden' });
  await press(2);
  await page.locator('.screen').waitFor();
  await press(5);
  await page.locator('.screen').waitFor({ state: 'hidden' });
  await press(0);
  await page.locator('.pause-screen [data-do="settings"]').click();
  await page.locator('#text-setting').check();
  await page.locator('#completion-contrast').check();
  await page.locator('[data-gamepad-options]').click();
  await page.setViewportSize({ width: 320, height: 568 });
  await geometry('.gamepad-settings, .pad-editor, .pad-fields, .pad-buttons');
  await capture('gamepad-large-mobile');
  await command('reset').click();
  await page.keyboard.press('Escape');
  assert.equal((await read()).bindings.confirm, 4);
  await page.locator('[data-gamepad-options]').click();
  await command('reset').click();
  await command('apply').click();
  assert.deepEqual(await read(), DEFAULT_GAMEPAD_PROFILE);
}
try {
  await page.addInitScript(() => {
    const input = window.testPad = { polls: 0, tap: null, buttons: [], axes: [0, 0, 0, 0] };
    Object.defineProperty(navigator, 'getGamepads', { value() {
      input.polls++;
      const buttons = input.tap === null ? input.buttons : [input.tap];
      input.tap = null;
      return [{ index: 0, id: 'Simulated standard controller', connected: true, mapping: 'standard', axes: input.axes,
        buttons: Array.from({ length: 17 }, (_, index) => ({ pressed: buttons.includes(index), value: +buttons.includes(index) })) }];
    } });
  });
  await page.goto(process.env.GAME_URL || 'http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' });
  assert.equal(await page.evaluate(() => typeof window.__RELAY_TEST__), 'undefined');
  await configure();
  console.log('RPG controller profile persisted and restored.');
  await campaign();
  assert.deepEqual(errors, []);
  console.log('RPG controller profile checked through title, preview, reload, campaign, five HUD sizes and pause.');
} catch (error) {
  await capture('gamepad-error');
  console.error(await page.evaluate(() => ({
    title: document.querySelector('h2')?.textContent, active: document.activeElement?.id,
    overlay: document.querySelector('#overlay')?.textContent?.slice(0, 150), polls: window.testPad.polls,
  })));
  throw error;
} finally {
  if (errors.length) console.error(errors);
  await browser.close();
}
