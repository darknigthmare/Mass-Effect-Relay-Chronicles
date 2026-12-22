import { chromium } from 'playwright';
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { encodeSave, newGame, SAVE_KEY } from '../src/state.js';
import { libraryMarker } from '../src/comic-library-markers.js';

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4331/');
assert.equal(url.search, '');
const output = process.env.REPERES_OUTPUT || 'test-results/lot31-reperes';
await mkdir(output, { recursive: true });
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const manifest = 'docs/lot31/qa/sources-reperes.json';
const sources = JSON.parse(await readFile(manifest, 'utf8'));
const folders = [
  [
    '1',
    [
      'RED-SC-DOCKS-REF',
      'INV-SC-ALLIANCE-REF',
      'INV-SC-TRAP-REF',
      'INC-SC-CHECK-REF',
      'INC-SC-RAID-REF',
      'INC-SC-REPORT-REF',
      'INQ-SC-BRIEF-REF',
      'INQ-SC-OFFICE-REF',
      'INQ-SC-REPORT-REF',
    ],
  ],
  ['2', ['HWB-SC-ARRIVAL-REF', 'BLA-SC-ESCAPE-REF']],
];
assert.deepEqual(new Set(folders.flatMap(([, ids]) => ids)), new Set(sources.flatMap((n) => n.markers)));
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
const page = await browser.newPage({ viewport: { width: 720, height: 540 }, reducedMotion: 'reduce' });
page.setDefaultTimeout(150000);
const report = {
  passed: false,
  baseCommit: '9654988221ea3ad84741be609d9a521a209fed38',
  generatedAt: new Date().toISOString(),
  browser: browser.version(),
  url: url.href,
  command: `GAME_URL=${url.href} REPERES_OUTPUT=${output} node scripts/lot31-reperes-browser.mjs`,
  scope:
    'Serveur Vite de développement, depuis le titre et sans mode de test. Les renvois sont vérifiés dans le répertoire. Les destinations externes ne sont pas ouvertes dans ce parcours. Les consultations documentaires figurent dans le relevé séparé.',
  files: {},
  checks: [],
  captures: [],
  errors: [],
};
for (const file of [
  'scripts/lot31-reperes-browser.mjs',
  'src/comic-library-markers.js',
  'src/library-directory.js',
  'src/library-directory-data.js',
  manifest,
])
  report.files[file] = digest(await readFile(file));
page.on('pageerror', (error) => report.errors.push(error.message));
page.on('response', (r) => {
  const path = new URL(r.url()).pathname;
  if (r.status() >= 400 && path !== '/favicon.ico') report.errors.push(path + ' ' + r.status());
});
const locate = (selector) => page.locator(selector);
const action = (name, id) =>
  locate(`[data-do="${name}"]${id ? '[data-id="' + id + '"]' : ''}`)
    .first()
    .press('Enter');
const select = (id, value) => locate('#ld-' + id).selectOption(value);
const saved = () => page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);
const links = (locator) =>
  locator.evaluateAll((nodes) =>
    nodes.map((a) => ({
      url: a.href,
      title: a.textContent.trim(),
      safe:
        a.protocol === 'https:' &&
        a.target === '_blank' &&
        a.relList.contains('noopener') &&
        a.relList.contains('noreferrer'),
    })),
  );
async function capture(marker, id, file) {
  await marker.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const bytes = await page.screenshot({ path: join(output, file), animations: 'disabled' });
  report.captures.push({ id, file, ...page.viewportSize(), sha256: digest(bytes) });
}
try {
  const campaign = encodeSave(newGame());
  await page.addInitScript(([key, bytes]) => localStorage.setItem(key, bytes), [SAVE_KEY, campaign]);
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.evaluate(() => typeof window.__RELAY_TEST__), 'undefined');
  report.campaignBefore = digest(await saved());
  await action('chronicles');
  await locate('#chronicle-media').selectOption('LIB');
  await action('universe-tab', 'reading');
  await locate('[data-library-directory] summary').first().press('Enter');
  await page.setViewportSize({ width: 1180, height: 940 });
  await select('section', 'lore');
  for (const [volume, ids] of folders) {
    await select('volume', volume);
    await select('nature', 'Établi');
    for (const id of ids) assert.equal(await locate(`[data-do="library-entry"][data-id="${id}"]`).count(), 0);
    await select('nature', 'À vérifier');
    for (const id of ids) {
      if (id === 'BLA-SC-ESCAPE-REF') await page.setViewportSize({ width: 360, height: 800 });
      await action('library-entry', id);
      const selected = locate('[data-library-directory] nav [aria-pressed="true"]');
      assert.equal(await selected.getAttribute('data-id'), id);
      const article = locate(`[data-ld-record="${id}"]`);
      const heading = await article.locator('.eyebrow').textContent();
      assert.ok(heading.includes('Volume ' + volume) && heading.includes('À vérifier'), heading);
      if (id.startsWith('BLA-')) assert.match(heading, /Fiction interne · hors campagne/);
      const marker = article.locator(`[data-library-marker="${id}"]`);
      const model = libraryMarker(id);
      const label = await marker.locator('h6').textContent();
      assert.equal(label, model.label);
      const reservation = await marker.locator('p').first().innerText();
      assert.equal(reservation, model.limit);
      assert.match(await marker.locator('.small').innerText(), /À vérifier.*extraits indexés/);
      const notices = await links(marker.locator(':scope > a'));
      const evidence = sources.filter((n) => n.markers.includes(id));
      assert.deepEqual(notices.map((n) => n.url).sort(), evidence.map((n) => n.url).sort());
      assert.ok(notices.every((n) => n.safe && n.title));
      const details = marker.locator('details');
      assert.equal(await details.evaluate((el) => el.open), false);
      await details.locator('summary').press('Enter');
      const witnesses = [];
      for (const anchor of model.anchors) {
        const card = marker.locator(`[data-library-witness="${anchor.id}"]`);
        assert.ok(await card.isVisible());
        const text = await card.innerText();
        assert.ok(text.includes(anchor.name) && text.includes(anchor.nature));
        const refs = await links(card.locator('a'));
        assert.ok(refs.length && refs.every((n) => n.safe && n.title));
        assert.deepEqual(
          refs.map((n) => n.url),
          anchor.sources.map((s) => new URL(s.url).href),
        );
        witnesses.push({ id: anchor.id, sourceIds: anchor.sources.map((s) => s.id) });
      }
      assert.equal(await marker.locator('[data-library-witness]').count(), witnesses.length);
      assert.ok(witnesses.length);
      assert.ok(await marker.evaluate((el) => el.scrollWidth <= el.clientWidth + 2));
      if (id === 'INV-SC-ALLIANCE-REF') await capture(marker, id, 'reperes-omega.png');
      report.checks.push({
        id,
        passed: true,
        observed: label + ' · ' + reservation,
        volume: Number(volume),
        heading,
        sources: evidence.map((n) => n.id),
        witnesses,
        ...page.viewportSize(),
      });
      console.log(id, notices.length, witnesses.length);
      await details.locator('summary').press('Enter');
      assert.equal(await details.evaluate((el) => el.open), false);
    }
  }
  await action('library-owner', 'BLA');
  assert.equal(await page.evaluate(() => document.activeElement?.dataset?.id), 'BLA');
  assert.equal(await saved(), campaign);
  report.campaignAfter = digest(await saved());
  assert.equal(report.checks.length, 11);
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (e) {
  report.error = e.stack;
  await page.screenshot({ path: join(output, 'echec-reperes.png') }).catch(() => {});
  throw e;
} finally {
  await browser.close();
  await writeFile(join(output, 'reperes.json'), JSON.stringify(report, null, 2) + '\n');
}
