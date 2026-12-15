// Rebuild the lot 34 principal catalog and its workbook from the pinned lot 33
// revision and reviewed evidence. Never overwrite the checkout or prior reports.
// From the project root with Node 24, Python and the normal spreadsheet runtime:
// node scripts/lot34-main-workbook.mjs --output NEW_TEMPORARY_DIRECTORY [--check]
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { IMMUTABLE_FIELDS, PUBLIC_TARGETS, counts, locations, sha } from './completion-tracking-common.mjs';
import { checkDeclaredProofs, checkedProjectFile } from './universe-workbook-tools.mjs';
import { ENCOUNTERS } from '../src/game-data.js';
import { zoneEncounters } from '../src/state.js';

const root = process.cwd();
const { values } = parseArgs({ options: { output: { type: 'string' }, check: { type: 'boolean' } } });
assert.ok(values.output, 'Use --output NEW_TEMPORARY_DIRECTORY [--check]');
const requested = resolve(values.output);
const dir = join(await realpath(dirname(requested)), basename(requested));
assert.ok(dir !== root && !dir.startsWith(root + sep), 'Keep candidates outside the repository.');
const baseCommit = 'e6208ffd6c5c42d5301edf3d5d7a5508d1c8109e';
const reportPath = 'docs/qa/lot34-principal.json';
const campaignPath = 'docs/lot34/qa/rencontres.json';
const validation = await checkedProjectFile(root, reportPath);
const campaignData = await checkedProjectFile(root, campaignPath);
const report = JSON.parse(validation.bytes);
const campaign = JSON.parse(campaignData.bytes);
const { native, checks, sourceHashes, evidenceHashes } = report;
for (const data of [report, campaign]) {
  assert.equal(data.baseCommit, baseCommit);
  assert.equal(data.passed, true);
  assert.ok(!data.failure && !data.selfcheckOnly);
}
assert.deepEqual(campaign.errors, []);
assert.deepEqual(campaign.requests, []);
assert.deepEqual(campaign.navigations, [campaign.url]);
assert.equal(campaign.sheet.file, 'docs/lot34/qa/arenes/planche.jpg');
assert.equal((await checkedProjectFile(root, campaign.sheet.file)).sha256, campaign.sheet.sha256);

// The 21 catalog IDs refer to exactly seven groups of three campaign points.
// Tie each browser record to its own group, base composition and matching POI.
const cases = Object.entries(ENCOUNTERS).flatMap(([zone, groups]) =>
  groups.map((composition, index) => ({
    id: `ENC-${zone}-${index + 1}`,
    zone,
    index,
    composition,
    poi: zoneEncounters(zone)[index],
  })),
);
const changedIds = cases.map(({ id }) => id);
assert.equal(new Set(changedIds).size, 21);

const implementations = [
  'src/main.js',
  'src/world.js',
  'src/world-camera.js',
  'src/state.js',
  'src/game-data.js',
  'src/combat.js',
  'src/boss-phases.js',
  'src/encounter-stage.js',
  'src/encounter-motion.js',
  'src/encounter-direction.js',
  'src/encounter-direction.css',
];
const suites = ['encounters', 'motion', 'stage', 'direction'].map((name) => 'tests/lot34-' + name + '.test.js');
const simulation = 'scripts/lot34-encounters.mjs';
const browserSources = [
  'tests/helpers/lot34-encounters.js',
  'scripts/helpers/campaign-battle.mjs',
  'scripts/lot34-encounters-browser.mjs',
];
const sharedProofs = [
  ...suites,
  ...browserSources,
  'tests/helpers/completion-world-fixture.js',
  simulation,
  campaignPath,
];
const shotFiles = campaign.captures.map(({ file }) => file);
assert.equal(new Set(shotFiles).size, shotFiles.length);
assert.deepEqual(Object.keys(sourceHashes).sort(), [...implementations].sort());
assert.deepEqual(Object.keys(evidenceHashes).sort(), [...sharedProofs, ...shotFiles].sort());
const hashes = { ...sourceHashes, ...evidenceHashes };
// The files loaded for the browser run must still be the ones under review.
for (const path of [...implementations, ...browserSources]) {
  assert.equal(campaign.sourceHashes[path], hashes[path], path);
}
for (const [path, expected] of Object.entries(hashes)) {
  assert.equal((await checkedProjectFile(root, path)).sha256, expected, path);
}
for (const { id, file, sha256, width, height } of campaign.captures) {
  assert.ok(changedIds.includes(id), id);
  assert.match(file, /^docs\/lot34\/qa\/arenes\/[\w.-]+\.(?:png|jpe?g)$/);
  assert.ok(width > 0 && height > 0, file);
  assert.equal(evidenceHashes[file], sha256, file);
}

const testArgs = ['--test', '--test-reporter=tap', '--test-concurrency=1', ...suites];
assert.equal(native.command, ['node', ...testArgs].join(' '));
assert.equal(report.replay, 'node ' + simulation);
assert.ok(native.passed >= cases.length);
for (const metric of ['failed', 'skipped', 'cancelled', 'todo']) assert.equal(native[metric], 0, metric);
for (const rows of [checks, campaign.checks]) {
  assert.deepEqual(rows.map((row) => row.id).sort(), [...changedIds].sort());
}

// A normal build checks the recorded native and browser evidence. --check
// independently replays every native case and compares its detailed results.
// Run only the fixed test suite, never an executable or flags from the report.
await mkdir(dir);
if (values.check) {
  const nativeFile = join(dir, 'native.json');
  const tap = execFileSync(process.execPath, testArgs, {
    env: { ...process.env, LOT34_NATIVE_REPORT: nativeFile },
    encoding: 'utf8',
  }).split('\n');
  assert.ok(tap.includes('# tests ' + native.passed) && tap.includes('# pass ' + native.passed));
  const replay = JSON.parse(await readFile(nativeFile, 'utf8'));
  assert.equal(replay.baseCommit, baseCommit);
  assert.equal(replay.passed, true);
  assert.deepEqual(
    replay.checks,
    checks.map((check) => check.native),
  );
}

function review(entry, { id, poi, zone, index, composition }) {
  const check = checks.find((row) => row.id === id);
  const browser = campaign.checks.find((row) => row.id === id);
  const result = check.native;
  assert.equal(entry.gameKey, `ENCOUNTERS.${zone}[${index}]`, id);
  assert.equal(entry.category, 'main_quests', id);
  assert.equal(entry.priority, 'P0', id);
  assert.equal(entry.status, 'Prototype', id);
  assert.equal(entry.assetStatus, 'Prototype', id);
  assert.equal(check.fromStatus, entry.status, id);
  assert.equal(check.toStatus, 'Validé', id);
  assert.equal(check.exactDescription, entry.description, id);
  assert.equal(check.exactCriterion, entry.acceptance, id);
  assert.ok(check.note?.trim() && check.observed?.trim(), id);
  assert.equal(check.observed, browser.observed, id);
  assert.equal(result.id, id);
  assert.deepEqual(result.profiles, composition, id);
  assert.equal(result.saved, true, id);
  assert.equal(result.exploration, true, id);
  assert.equal(result.victory.winner, 'party', id);
  assert.equal(result.defeat.winner, 'enemy', id);
  assert.ok(result.defeat.enemyHits > 0, id);
  assert.deepEqual(result.uniqueReward, browser.rewards, id);
  for (const row of [check, browser, result]) {
    assert.equal(row.poi, poi, id);
    assert.equal(row.passed, true, id);
  }
  assert.deepEqual(browser.composition, composition, id);
  assert.deepEqual(
    browser.deployed,
    composition.map((profile, n) => profile + '-' + n),
    id,
  );
  assert.equal(browser.win.winner, 'party', id);
  assert.equal(browser.loss.winner, 'enemy', id);
  if (poi === 'feros:boss' || poi === 'noveria:boss') {
    const phases = poi === 'feros:boss' ? 6 : 3;
    assert.equal(browser.win.phases, phases, id);
    assert.deepEqual(
      result.victory.phases,
      Array.from({ length: phases + 1 }, (_, i) => i),
      id,
    );
    assert.equal(browser.waves.length, poi === 'feros:boss' ? 6 : 4, id);
    assert.ok(
      browser.waves.every((wave) => wave.length > 0),
      id,
    );
  }
  for (const flag of ['victory', 'defeat', 'exploration', 'animations'])
    assert.equal(browser[flag], true, id + ' · ' + flag);
  assert.ok(browser.enemyActions.length > 0, id);
  for (const action of browser.enemyActions)
    assert.ok(browser.deployed.includes(action.actorId) && action.actionId, id);
  assert.deepEqual(browser.staging, ['entry', 'active', 'defeat', 'victory'], id);
  assert.deepEqual(
    browser.samples.map((sample) => sample.phase),
    browser.staging,
    id,
  );
  const [opening, active, loss, win] = browser.samples;
  assert.ok(
    opening.actors.some((a) => a.pose === 'entry' && a.offset.some((v) => v !== 0)),
    id,
  );
  assert.ok(
    active.actors.some((a) => browser.enemyActions.some((e) => e.actorId === a.id && e.actionId === a.order)),
    id,
  );
  for (const sample of [loss, win]) {
    assert.ok(
      sample.actors.some((a) => a.pose === 'down'),
      id,
    );
    assert.ok(
      sample.actors.some((a) => a.pose === sample.phase),
      id,
    );
  }
  const shots = campaign.captures.filter((shot) => shot.id === id);
  assert.deepEqual(
    shots.map((shot) => shot.phase),
    id === 'ENC-eden-prime-1' ? browser.staging : ['active'],
    id,
  );
  assert.equal(shots.find((shot) => shot.phase === 'active').file, browser.capture, id);
  assert.equal(check.capture, browser.capture, id);
  const captures = shots.map((shot) => shot.file);
  return { check, evidence: [...sharedProofs, ...captures, reportPath] };
}

const save = async (file, data) => {
  const raw = JSON.stringify(data, null, 2) + '\n';
  await writeFile(join(dir, file), raw, { flag: 'wx' });
  return { path: file, sha256: sha(raw) };
};
const fromBase = (path) => execFileSync('git', ['show', baseCommit + ':' + path], { maxBuffer: 32 * 1024 * 1024 });
const original = {};
for (const target of PUBLIC_TARGETS) {
  original[target] = fromBase(target);
  await writeFile(join(dir, 'before-' + basename(target)), original[target], { flag: 'wx' });
}
const [catalogPath, xlsxPath] = PUBLIC_TARGETS;
const candidate = JSON.parse(original[catalogPath]);
const location = locations(candidate);
const byID = new Map(candidate.entries.map((row) => [row.id, row]));
const featureSourceHashes = {},
  previews = [],
  explicitPromotions = [];
const integrationProofs = [validation, campaignData].map(({ path, sha256 }) => ({ path, sha256 }));
const replacements = {},
  acceptanceReviews = {},
  expectedFieldsById = {},
  catalogueChanges = [];
for (const item of cases) {
  const { id } = item;
  const entry = byID.get(id);
  const { check, evidence } = review(entry, item);
  const fields = {
    status: check.toStatus,
    notes: entry.notes + '\nLot 34 · ' + check.note,
    implementationPaths: implementations,
    evidence,
    validation: { reportPath, sha256: validation.sha256 },
  };
  explicitPromotions.push({ id, from: entry.status, to: fields.status });
  expectedFieldsById[id] = Object.keys(fields);
  replacements[id] = fields;
  for (const [field, after] of Object.entries(fields))
    catalogueChanges.push({ id, field, before: entry[field] ?? null, after });
  Object.assign(entry, fields);
  const proofs = await checkDeclaredProofs(entry, root);
  for (const file of [...proofs.implementationPaths, ...proofs.evidence]) featureSourceHashes[file.path] = file.sha256;
  acceptanceReviews[id] = {
    exactCriterion: entry.acceptance,
    kind: 'functional',
    complete: true,
    coveredClauses: [entry.description, entry.acceptance],
    evidence: [reportPath, campaignPath, check.capture],
  };
}
const quests = candidate.entries.filter((e) => e.category === 'main_quests');
assert.equal(quests.length, 63);
assert.ok(quests.every((e) => e.status === 'Validé'));

// Render three adjacent rows per chapter. The status, original criterion and
// append-only notes remain legible without shrinking full-width spreadsheets.
for (const zone of Object.keys(ENCOUNTERS)) {
  const ids = cases.filter((item) => item.zone === zone).map((item) => item.id);
  const { row, sheetName } = location[ids[0]];
  assert.deepEqual(
    ids.map((id) => location[id].row),
    [row, row + 1, row + 2],
  );
  for (const [kind, a, b] of [
    ['status', 'A', 'D'],
    ['criterion', 'H', 'I'],
    ['notes', 'Q', 'Q'],
  ]) {
    previews.push({
      ids,
      sheetName,
      range: a + row + ':' + b + (row + 2),
      file: `completion-tracking-workbook-lot34-${zone}-${kind}.png`,
    });
  }
}
previews.push({ sheetName: 'Dashboard', range: 'A1:K39', file: 'completion-tracking-workbook-lot34-dashboard.png' });
// Only the principal is being edited. The other workbooks and their
// generated manifest have an independent publication and verification cycle.
const baselineProof = await save('baseline.json', {
  baseCommit,
  catalogues: [{ id: 'ME1', catalogPath, workbookPath: xlsxPath }],
  publicInputHashes: {
    [catalogPath]: sha(original[catalogPath]),
    [xlsxPath]: sha(original[xlsxPath]),
    'public/assets/manifest.json': sha(fromBase('public/assets/manifest.json')),
  },
  preservation: { publicPngs: 0, otherWorkbooks: 0 },
  historicalHashes: {},
});
const scopeProof = await save('scope.json', {
  baseCommit,
  baselineProof,
  changedIds,
  newIds: [],
  immutableExistingFields: IMMUTABLE_FIELDS,
  allowedFieldsById: expectedFieldsById,
  allowedAdvancedPromotions: [],
  replacements,
  promoteIfProved: changedIds,
  acceptanceReviews,
});
await save('plan.json', { baseCommit, changedIds, newIds: [], expectedFieldsById });
const xlsx = join(dir, basename(xlsxPath)),
  catalog = join(dir, basename(catalogPath));
const result = await save(basename(catalogPath), candidate);
const common = [
  '--before',
  join(dir, 'before-' + basename(xlsxPath)),
  '--catalog-before',
  join(dir, 'before-' + basename(catalogPath)),
  '--catalog-after',
  catalog,
];
const py = (script, args) =>
  execFileSync('python3', ['-B', 'scripts/completion-tracking-' + script + '-workbook.py', ...common, ...args], {
    stdio: 'inherit',
  });
py('patch', ['--plan', join(dir, 'plan.json'), '--output', xlsx, '--report', join(dir, 'author.json')]);
const nativeAuthoring = JSON.parse(await readFile(join(dir, 'author.json')));
const probe = location[changedIds[0]];
await save('update.json', {
  baseCommit,
  changedIds,
  newIds: [],
  catalogueChanges,
  nativeAuthoring,
  cellChanges: nativeAuthoring.cellChanges,
  explicitPromotions,
  outputHashes: { workbook: sha(await readFile(xlsx)), catalogue: result.sha256 },
  integrationProofs,
  featureSourceHashes,
  scopeProof,
  previews,
  catalogueEntries: candidate.entries.length,
  afterStatuses: counts(candidate.entries),
  counterProbe: {
    id: changedIds[0],
    sheet: probe.sheetName,
    cell: 'C' + probe.row,
    dashboardRow: probe.dashboardRow,
    totalRow: 37,
    fromStatus: byID.get(changedIds[0]).status,
    temporaryStatus: 'Prototype',
  },
});
py('verify', [
  '--after',
  xlsx,
  '--changes',
  join(dir, 'update.json'),
  '--scope',
  join(dir, 'scope.json'),
  '--baseline',
  join(dir, 'baseline.json'),
  '--output',
  join(dir, 'verification.json'),
]);
execFileSync(
  process.execPath,
  [
    join(root, 'scripts/completion-tracking-render-workbook.mjs'),
    '--input',
    xlsx,
    '--update-report',
    join(dir, 'update.json'),
    '--output-dir',
    join(dir, 'images'),
    '--report',
    join(dir, 'render.json'),
  ],
  { cwd: dir, stdio: 'inherit' },
);
if (values.check) {
  for (const path of PUBLIC_TARGETS) {
    assert.equal(sha(await readFile(path)), sha(await readFile(join(dir, basename(path)))), path);
  }
  console.log('Catalogue and workbook match the verified candidate.');
}
console.log('Review the rendered panels in', join(dir, 'images'));
