// All interaction is via public controls. The Node model provides the expected
// owner IDs and the unplayed ME1 save imported through the ordinary file picker.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import {
  COMIC_LIBRARY_PREFERENCES_KEY,
  decodeComicLibraryPreferences,
  getComicLibraryIndex,
  getComicLibraryTarget,
} from '../src/comic-library.js';
import { encodeSave, newGame, SAVE_KEY } from '../src/state.js';

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4229/');
const out = resolve(process.env.LOT29_QA_DIR || 'test-results/lot29-library');
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const index = getComicLibraryIndex();
const startup = { width: 720, height: 540 };
const desktop = { width: 1280, height: 900 };
const mobile = { width: 390, height: 844 };
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'],
});
const page = await browser.newPage({ viewport: startup, hasTouch: true, reducedMotion: 'reduce' });
page.setDefaultTimeout(180000);
const report = {
  url: url.href,
  browser: browser.version(),
  generatedAt: new Date().toISOString(),
  passed: false,
  scope: 'Comparaison des catalogues et décompte des renvois. Aucune consultation de volume relié.',
  files: [],
  checks: [],
  captures: [],
  stories: [],
  routes: [],
  errors: [],
};
const served = new Map();
page.on('pageerror', (error) => report.errors.push(error.message));
page.on('response', (response) => {
  const uri = new URL(response.url());
  if (uri.origin !== url.origin) return;
  if (response.status() >= 400 && !uri.pathname.endsWith('/favicon.ico')) report.errors.push(response.url());
  if (response.status() !== 200 || served.has(uri.pathname) || !/\/assets\/[^/]+\.(js|css)$/u.test(uri.pathname))
    return;
  served.set(
    uri.pathname,
    response
      .body()
      .then((bytes) => report.files.push({ path: uri.pathname, sha256: sha(bytes) }))
      .catch((error) => report.errors.push(error.message)),
  );
});
const action = (name, id) => page.locator('[data-do="' + name + '"]' + (id ? '[data-id="' + id + '"]' : '')).first();
const library = page.locator('[data-comic-library]');
const details = library.locator('[data-library-section="appearances"]');
const media = page.locator('#chronicle-media');
const period = page.locator('#chronicle-period');
const openLibrary = async () => {
  await action('chronicles').press('Enter');
  await media.selectOption('LIB');
  await action('universe-tab', 'reading').press('Enter');
  await library.waitFor();
};
const campaign = () => page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);
const preferences = async () =>
  decodeComicLibraryPreferences(await page.evaluate((key) => localStorage.getItem(key), COMIC_LIBRARY_PREFERENCES_KEY));
const pass = (label) => {
  report.checks.push(label);
  console.log('PASS', label);
};
async function capture(name, element) {
  await element.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const overflow = await library.evaluate((el) =>
    Math.max(
      document.documentElement.scrollWidth - innerWidth,
      ...[el, ...el.querySelectorAll('[data-library-story], [data-library-appearance], [data-comic-unit]')].map(
        (node) => node.scrollWidth - node.clientWidth,
      ),
    ),
  );
  assert.ok(overflow <= 1, name + ' · débordement de ' + overflow + ' px');
  const file = 'library-' + name + '.png';
  const bytes = await page.screenshot({ path: resolve(out, file) });
  report.captures.push({ file, viewport: page.viewportSize(), sha256: sha(bytes) });
}

async function compareCatalogues() {
  const counts = await details.evaluate((el) => ({
    total: Number(el.dataset.libraryAppearanceCount),
    pending: Number(el.dataset.libraryPendingCount),
    documented: Number(el.dataset.libraryDocumentedCount),
  }));
  assert.deepEqual(counts, { total: 31, pending: 16, documented: 15 });
  const works = await library.locator('[data-comic-work]').evaluateAll((cards) =>
    cards.map((card) => ({
      id: card.dataset.comicWork,
      owner: card.querySelector('[data-library-owner]').dataset.libraryOwner,
      volume: Number(card.closest('[data-comic-volume]').dataset.comicVolume),
      title: card.querySelector('.comic-library-work-head h5').textContent,
      range: card.querySelector('.comic-library-work-head p').textContent,
      units: [...card.querySelectorAll('[data-comic-unit]')].map((unit) => ({
        id: unit.dataset.comicUnit,
        editions: unit.querySelector('[data-library-unit-editions]').dataset.libraryUnitEditions.split(' '),
      })),
      unverified: card.querySelector('.comic-library-work-nature').textContent.includes('À vérifier'),
      noPagination: card
        .querySelector('.comic-library-units p')
        .textContent.includes('Pagination de l’exemplaire à relever'),
    })),
  );
  const stories = await details.locator('[data-library-story]').evaluateAll((rows) =>
    rows.map((row) => ({
      key: row.dataset.libraryStory,
      appearances: [...row.querySelectorAll('[data-library-appearance]')].map((entry) => ({
        edition: entry.dataset.libraryAppearance,
        link: entry.querySelector('button').dataset.id,
        title: entry.querySelector('button').textContent,
        nature: entry.dataset.libraryCertainty,
        sources: [...entry.querySelectorAll('[data-library-source]')].map((source) => source.dataset.librarySource),
      })),
    })),
  );
  const units = works.flatMap((work) => work.units);
  assert.equal(works.length, 10);
  assert.equal(new Set(works.map((work) => work.id)).size, 10);
  assert.equal(units.length, 34);
  assert.equal(new Set(units.map((unit) => unit.id)).size, 34);
  assert.equal(units.flatMap((unit) => unit.editions).length, 101);
  assert.equal(stories.length, 10);
  assert.equal(stories.flatMap((story) => story.appearances).length, 31);
  report.totals = { works: works.length, units: units.length, ...counts };
  const lib = JSON.parse(await readFile(new URL('../docs/universe/catalogs/LIB.json', import.meta.url)));
  for (const work of works) {
    const path = 'docs/universe/catalogs/' + (work.id === 'CON' ? 'CONVICTION' : work.id) + '.json';
    const catalogue = JSON.parse(await readFile(new URL('../' + path, import.meta.url)));
    const source = catalogue.entries.find((entry) => entry.id === work.owner);
    const qa = 'LIB-QA-' + work.id,
      dedup = 'LIB-DEDUP-' + work.id;
    assert.equal(source.id, work.id + '-REF-SCOPE');
    assert.equal(catalogue.title, 'Mass Effect: ' + work.title);
    const range = work.range.replace(/^Récit/u, 'récit');
    assert.equal(
      lib.entries.find((entry) => entry.id === qa).description,
      'Comparer l’intitulé ' +
        work.title +
        ' et la portée ' +
        range +
        ' dans le volume ' +
        work.volume +
        ' avec le catalogue propriétaire.',
    );
    assert.ok(work.unverified && work.noPagination);
    const row = stories.find((row) => row.key === 'story:' + work.id);
    const expected = index.report.rows.find((entry) => entry.workId === work.id);
    assert.deepEqual(
      row.appearances.map((a) => a.edition),
      expected.appearances.map((a) => a.editionId),
    );
    const owner = index.volumes[work.volume - 1].works.find((entry) => entry.id === work.id);
    assert.deepEqual(
      work.units.map((u) => u.id),
      owner.units.map((u) => u.id),
    );
    for (const unit of work.units) {
      assert.deepEqual(
        unit.editions,
        expected.appearances.filter((a) => a.unitIds.includes(unit.id)).map((a) => a.editionId),
      );
    }
    for (const appearance of row.appearances) {
      const ref = expected.appearances.find((a) => a.linkId === appearance.link);
      assert.equal(appearance.nature, ref.nature);
      assert.ok(appearance.title.includes(ref.range));
      assert.deepEqual(
        appearance.sources,
        ref.sources.map((source) => source.id),
      );
      assert.equal(ref.startPage, null);
      assert.equal(ref.endPage, null);
    }
    report.stories.push({ ...work, ...row, qa, dedup, path });
    const unitsLabel = work.units.length === 1 ? '1 unité' : work.units.length + ' unités';
    pass(qa + ' / ' + dedup + ' · ' + unitsLabel + ', ' + row.appearances.length + ' renvois.');
  }
  assert.equal(await library.locator('[data-comic-work="DIS"]').count(), 0);
  assert.equal(await library.locator('[data-comic-related-work="DIS"]').count(), 1);
  const bonuses = await library.locator('.comic-library-bonuses [data-comic-document]').evaluateAll((items) =>
    items.map((row) => ({
      id: row.dataset.comicDocument,
      sources: [...row.querySelectorAll('[data-comic-source]')].map((source) => source.dataset.comicSource),
    })),
  );
  assert.deepEqual(
    bonuses,
    index.volumes.flatMap((volume) =>
      volume.bonuses.map((bonus) => ({ id: bonus.id, sources: bonus.sources.map((s) => s.id) })),
    ),
  );
  report.bonuses = bonuses;
  pass('Quatre notices de bonus séparées, Discovery hors décompte.');
}

async function visit(entry) {
  const origin = action('comic-library-open', entry.linkId);
  assert.ok(await origin.isVisible(), entry.linkId);
  if (entry.linkId === 'appearance:foundation-2/FOU') await origin.tap();
  else await origin.press('Enter');
  const target = getComicLibraryTarget(entry.target);
  await page.locator('[data-comic-archive][data-media-id="' + target.mediaId + '"]').waitFor();
  const observed = { mediaId: await media.inputValue(), periodId: await period.inputValue() };
  assert.deepEqual(observed, target);
  const state = await preferences();
  assert.equal(state.lastTarget, entry.target);
  assert.deepEqual(state.bookmarks, ['INC']);
  assert.equal(state.consultation.INC, 'consulted');
  assert.ok(Object.keys(state.consultation).every((key) => !key.includes('/')));
  await action('comic-library-back').press('Enter');
  await library.waitFor();
  assert.equal(await origin.evaluate((el) => document.activeElement === el), true, entry.linkId);
  assert.equal(await details.getAttribute('open'), '');
  report.routes.push({ link: entry.linkId, ...observed, lastTarget: state.lastTarget, focusRestored: true });
}

try {
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  const fixture = encodeSave(newGame({ name: 'Témoin bibliothèque' }));
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), action('import').click()]);
  await picker.setFiles({ name: 'library-me1.json', mimeType: 'application/json', buffer: Buffer.from(fixture) });
  await page.locator('#hud:not(.hidden) .location h2').waitFor();
  await page.locator('#transition.active').waitFor({ state: 'hidden' });
  await action('pause').click();
  await openLibrary();
  assert.equal(await page.evaluate(() => Object.hasOwn(window, '__RELAY_TEST__')), false);
  const before = await campaign();
  assert.ok(before);
  report.campaignBefore = sha(before);
  await page.setViewportSize(desktop);
  await details.locator('summary').press('Enter');
  await details.locator('[data-library-story="story:EVO"]').waitFor();
  await compareCatalogues();
  await capture('apparitions', details.locator('summary'));
  await capture('recueils', details.locator('[data-library-story="story:INC"]'));
  await action('comic-library-bookmark', 'INC').press('Enter');
  await library.locator('[data-library-consultation][data-id="INC"]').selectOption('consulted');
  await page.setViewportSize(startup);
  const entries = index.report.rows.flatMap((row) => row.appearances);
  for (const entry of entries.filter((entry) => entry.editionId !== 'foundation-2')) await visit(entry);
  await page.setViewportSize(mobile);
  await capture('foundation-mobile', details.locator('[data-library-story="story:FOU"]'));
  await visit(entries.find((entry) => entry.editionId === 'foundation-2'));
  assert.equal(report.routes.length, 31);
  pass('31 destinations et retours au bon renvoi, avec un seul marque-page.');
  await library.locator('[data-library-section="units:FOU"] > summary').tap();
  await library.locator('[data-comic-unit="FOU:5"]').waitFor();
  await capture('numero-mobile', library.locator('[data-comic-unit="FOU:5"]'));
  assert.equal(await campaign(), before);
  await page.setViewportSize(startup);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await openLibrary();
  assert.equal(await details.getAttribute('open'), '');
  assert.equal(await action('comic-library-bookmark', 'INC').getAttribute('aria-pressed'), 'true');
  assert.equal(await library.locator('[data-library-bookmark-count]').getAttribute('data-library-bookmark-count'), '1');
  assert.equal(
    await library.locator('[data-library-consulted-work-count]').getAttribute('data-library-consulted-work-count'),
    '1',
  );
  assert.equal(await library.locator('[data-library-section="units:FOU"]').getAttribute('open'), '');
  await action('comic-library-resume', 'FOU:5').press('Enter');
  assert.equal(await period.inputValue(), 'fou-5');
  await action('comic-library-back').press('Enter');
  report.campaignAfter = sha(await campaign());
  assert.equal(report.campaignAfter, report.campaignBefore);
  pass('Reprise après rechargement sur Foundation #5, préférences restaurées et sauvegarde ME1 intacte.');
  await Promise.all(served.values());
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  process.exitCode = 1;
  report.failure = error.stack || String(error);
  await page.screenshot({ path: resolve(out, 'library-failure.png') }).catch(() => {});
} finally {
  await browser.close();
  await writeFile(resolve(out, 'library.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(
    JSON.stringify({
      passed: report.passed,
      checks: report.checks.length,
      routes: report.routes.length,
      out,
      failure: report.failure,
    }),
  );
}
