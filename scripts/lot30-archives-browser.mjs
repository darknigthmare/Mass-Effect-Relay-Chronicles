import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { newGame, encodeSave, SAVE_KEY } from '../src/state.js';

const url = process.env.GAME_URL || 'http://127.0.0.1:4397/';
const output = process.env.ARCHIVES_OUTPUT || 'test-results/lot30-archives';
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const report = { passed: false, url, views: [], checks: [], markers: [], errors: [], files: {} };
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
report.chromium = browser.version();
const page = await browser.newPage({ viewport: { width: 720, height: 540 }, hasTouch: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(240000);
const pending = [];
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('response', (r) => {
  const path = new URL(r.url()).pathname;
  if (r.status() >= 400 && !path.endsWith('/favicon.ico')) report.errors.push(path);
  if (r.status() === 200 && /^\/assets\/[^/]+\.(js|css)$/.test(path))
    pending.push(
      r
        .body()
        .then((bytes) => (report.files[path] = hash(bytes)))
        .catch((e) => report.errors.push(e.message)),
    );
});
const on = (sel) => page.locator(sel);
const use = (name, id) =>
  on(`[data-do="${name}"]${id ? `[data-id="${id}"]` : ''}`)
    .first()
    .press('Enter');
const pass = (msg) => {
  report.checks.push(msg);
  console.log(msg);
};
async function capture(name, where) {
  await where.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const bytes = await page.screenshot({ path: join(output, name + '.png'), animations: 'disabled' });
  report.views.push({ name, ...page.viewportSize(), sha256: hash(bytes) });
}
const checkFit = async (selector) => {
  const issues = await on(selector).evaluateAll((nodes) =>
    nodes.filter((n) => n.clientWidth && n.scrollWidth > n.clientWidth + 2).map((n) => n.tagName + ' ' + n.className),
  );
  assert.deepEqual(issues, []);
};
try {
  const campaign = encodeSave(newGame());
  await page.addInitScript(([key, bytes]) => localStorage.setItem(key, bytes), [SAVE_KEY, campaign]);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.evaluate(() => typeof window.__RELAY_TEST__), 'undefined');
  await use('chronicles');
  await on('#chronicle-media').selectOption('LIB');
  await use('universe-tab', 'reading');
  await on('[data-comic-library]').waitFor();
  await page.setViewportSize({ width: 1180, height: 800 });
  for (const vol of ['1', '2']) {
    const frame = on(`[data-edition-dates="${vol}"]`);
    await frame.locator('summary').press('Enter');
    const gap = await frame.evaluate((el) => {
      const heading = el.querySelector('summary').getBoundingClientRect();
      return el.querySelector('p').getBoundingClientRect().top - heading.bottom;
    });
    assert.ok(gap >= 8, 'Le focus doit laisser l’ISBN lisible');
    assert.equal(await frame.locator('time').count(), vol === '1' ? 3 : 4);
    assert.equal(await frame.locator('a').count(), vol === '1' ? 3 : 4);
    assert.equal(await frame.locator('[data-date-kind="copy"] time, [data-date-kind="distribution"] time').count(), 0);
    if (vol === '2') await capture('volume-2', frame);
  }
  await checkFit('.ld-dates,.ld-dates dd,.ld-dates a');
  pass(
    'Deux ISBN et sept dates de précision distincte. Aucune date d’exemplaire ou de distribution observée inventée.',
  );
  await on('[data-library-directory] summary').first().press('Enter');
  await on('#ld-section').selectOption('lore');
  await on('#ld-nature').selectOption('À vérifier');
  for (const id of [
    'RED-SC-CONTACT-REF',
    'RED-SC-AFTERLIFE-REF',
    'CON-SC-NEWS-REF',
    'CON-SC-BAR-REF',
    'HWB-SC-DECISION-REF',
    'INV-SC-BREACH-REF',
    'INV-SC-AVERNUS-REF',
    'BLA-SC-TIME-REF',
  ]) {
    await use('library-entry', id);
    const marker = on(`[data-library-marker="${id}"]`);
    await marker.locator('summary').press('Enter');
    assert.match(await marker.innerText(), /À vérifier/);
    const witnesses = await marker
      .locator('[data-library-witness]')
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.libraryWitness));
    assert.ok(witnesses.length);
    report.markers.push({ id, witnesses });
  }
  assert.match(await on('[data-ld-record="BLA-SC-TIME-REF"]').innerText(), /Fiction interne/i);
  await capture('comparaison', on('[data-library-marker]'));
  pass('Huit repères comparables et réserves affichées, dont la fiction interne hors campagne.');
  await page.setViewportSize({ width: 360, height: 800 });
  await checkFit('.ld-dates,.ld-dates dd,.ld-dates a,.ld-cross,.ld-cross div');
  for (const card of await on('[data-comic-work]').all()) {
    await card.locator('.comic-library-units summary').press('Enter');
    for (const selector of ['h5', '.comic-library-work-nature', '.comic-library-work-head p', '.comic-library-units']) {
      const node = card.locator(selector).first();
      assert.ok(await node.isVisible());
      assert.ok((await node.innerText()).trim());
    }
  }
  assert.equal(await on('[data-comic-work]').count(), 10);
  await checkFit(
    '.comic-library-work-head,.comic-library-work h5,.comic-library-work-nature,.comic-library-units,.comic-library-volume h4',
  );
  await capture('sommaire-mobile', on('[data-comic-work="HWB"] .comic-library-work-head'));
  pass('Titres, volumes, portées, unités et mentions de provenance visibles dans les dix dossiers à 360 px.');
  await on('#chronicle-media').selectOption('HOM');
  await on('#chronicle-period').selectOption('hom-2-tali');
  await use('universe-tab', 'reading');
  await use('comic-field-open', 'hom-tali-trace-field');
  await use('comic-field-route', 'diversion');
  for (const [cmd, id] of [
    ['work', 'start'],
    ['move', 'workbench'],
    ['work', 'workbench'],
    ['move', 'emitter'],
    ['work', 'emitter'],
    ['guard', 'survey'],
  ])
    await use('comic-field-' + cmd, id);
  assert.equal(await on('[data-field-risk]').getAttribute('data-field-risk'), 'occupied');
  const locate = async (label, selector) => {
    const text = await on(label).innerText();
    const number = await on(selector).textContent();
    assert.ok(text.includes(number.trim() + ' ·'), text + ' ' + number);
  };
  await locate('[data-field-here]', '.comic-field-marker[aria-current="location"]');
  await locate('[data-field-exit]', '.comic-field-marker[data-field-destination]');
  await locate('[data-field-alert]', '.comic-field-marker[data-field-station]');
  assert.match(await on('[data-field-alert]').innerText(), /Passage surveillé/);
  await checkFit('.field-compass,.field-compass span,.comic-field-map');
  await capture('passage-mobile', on('.comic-field-map'));
  await page.setViewportSize({ width: 1180, height: 800 });
  await capture('passage', on('.comic-field-map'));
  await use('comic-field-guard', 'wait');
  assert.equal(await on('[data-field-risk]').getAttribute('data-field-risk'), 'occupied');
  await use('comic-field-guard', 'wait');
  assert.equal(await on('[data-field-risk]').getAttribute('data-field-risk'), 'clear');
  pass(
    'Sur le plan de Homeworlds, texte et boutons situent la position, la sortie et la ronde. Le passage se libère au deuxième tour d’attente.',
  );
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY), campaign);
  await Promise.all(pending);
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.error = error.stack;
  await page.screenshot({ path: join(output, 'failure.png') }).catch(() => {});
  throw error;
} finally {
  await browser.close();
  await writeFile(join(output, 'browser.json'), JSON.stringify(report, null, 2) + '\n');
}
