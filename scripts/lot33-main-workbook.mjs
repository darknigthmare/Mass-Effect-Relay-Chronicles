// Run from the repository root. Rebuild a separate copy from the pinned lot 32 base.
// --check also compares both candidates with the published files, byte for byte.
// Neither mode writes into the checkout. Native review and import use the existing tools.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { IMMUTABLE_FIELDS, PUBLIC_TARGETS, counts, locations, sha } from './completion-tracking-common.mjs';
import { checkDeclaredProofs, checkedProjectFile } from './universe-workbook-tools.mjs';

const root = process.cwd();
const { values } = parseArgs({ options: { output: { type: 'string' }, check: { type: 'boolean' } } });
assert.ok(values.output, 'Use --output NEW_TEMPORARY_DIRECTORY [--check]');
const requested = resolve(values.output);
const dir = join(await realpath(dirname(requested)), basename(requested));
assert.ok(dir !== root && !dir.startsWith(root + sep), 'Keep candidates outside the repository.');
const reportPath = 'docs/qa/lot33-principal.json';
const validation = await checkedProjectFile(root, reportPath);
const report = JSON.parse(validation.bytes);
const { native, baseCommit, checks, sourceHashes } = report;
assert.equal(baseCommit, 'b91f4b044ee067667d3505f8e1efba38694a47e0');
const campaignPath = 'docs/lot33/qa/campagne.json';
const campaignData = await checkedProjectFile(root, campaignPath);
const campaign = JSON.parse(campaignData.bytes);
for (const data of [report, campaign]) {
  assert.equal(data.baseCommit, baseCommit);
  assert.equal(data.passed, true);
  assert.ok(!data.failure && !data.selfcheckOnly);
}
assert.deepEqual(campaign.errors, []);
assert.deepEqual(campaign.requests, []);
assert.equal(campaign.saveReload, true);
assert.deepEqual(campaign.completed, campaign.route);
assert.equal(campaign.captures.length, 4);
for (const { file, sha256 } of campaign.captures) {
  assert.equal((await checkedProjectFile(root, 'docs/lot33/qa/' + file)).sha256, sha256, file);
}

// A new route cannot validate an ATB encounter or a separate asset review.
const cases = {
  'QST-route-de-noveria': { feature: 'routes', capture: 'noveria' },
  'QST-poursuite-sur-ilos': { feature: 'routes', capture: 'ilos' },
  'QST-assaut-final-citadelle': { feature: 'siege', capture: 'citadelle' },
};
const ids = Object.keys(cases).sort();
const changedIds = checks.map((c) => c.id);
assert.deepEqual([...changedIds].sort(), ids);
assert.deepEqual(campaign.checks.map((c) => c.id).sort(), ids);
const explicitPromotions = [];
const suites = ['routes', 'siege', 'expeditions'].map((name) => 'tests/lot33-' + name + '.test.js');
const testArgs = ['--test', '--test-reporter=tap', '--test-concurrency=1', ...suites];
assert.equal(native.command, ['node', ...testArgs].join(' '));
assert.ok(
  native.passed > 0 && native.failed === 0 && native.skipped === 0 && native.cancelled === 0 && native.todo === 0,
);
assert.deepEqual(Object.keys(sourceHashes).sort(), [...new Set(checks.flatMap((c) => c.implementationPaths))].sort());
for (const [path, expected] of Object.entries(sourceHashes)) {
  assert.ok(path.startsWith('src/'), path);
  assert.equal((await checkedProjectFile(root, path)).sha256, expected, path);
}

async function review(entry, check) {
  const id = entry.id;
  const { feature, capture } = cases[id];
  assert.equal(entry.category, 'main_quests', id);
  assert.equal(entry.priority, 'P0', id);
  assert.equal(entry.status, 'Défini', id);
  assert.equal(check.fromStatus, entry.status, id);
  assert.equal(check.toStatus, 'Validé', id);
  assert.equal(check.passed, true, id);
  assert.equal(check.exactDescription, entry.description, id);
  assert.equal(check.exactCriterion, entry.acceptance, id);
  assert.ok(check.note?.trim() && check.limits?.trim() && check.observed?.trim(), id);
  const observation = campaign.checks.find((r) => r.id === id);
  assert.equal(observation.passed, true, id);
  assert.notEqual(observation.complete, false, id);
  assert.equal(observation.observed, check.observed, id);
  assert.ok(campaign.completed.includes(observation.zone), id);
  if (feature === 'routes') {
    assert.equal(observation.zone, capture, id);
    assert.equal(observation.snapshot.checkpoint, 2, id);
    assert.equal(observation.snapshot.branches.length, 2, id);
    if (capture === 'noveria') {
      assert.ok(observation.storm.visibility < observation.frames[0].visibility, id);
      assert.ok(observation.resumed.hull < observation.frames[0].hull, id);
      assert.ok(observation.snapshot.hull <= observation.resumed.hull, id);
    }
  } else {
    assert.equal(observation.zone, 'citadel-finale', id);
    assert.equal(observation.snapshot.orders.length, 3, id);
    assert.equal(observation.reports.length, 4, id);
  }
  const evidence = check.proofs.map((f) => f.path);
  assert.equal(new Set(evidence).size, evidence.length, id);
  for (const required of [
    campaignPath,
    'scripts/campaign-browser.mjs',
    'scripts/lot33-campaign-browser.mjs',
    ...(capture === 'noveria' ? ['docs/lot33/qa/parcours-blizzard.png'] : []),
    'tests/lot33-expeditions.test.js',
    'tests/lot33-' + feature + '.test.js',
    'docs/lot33/qa/parcours-' + capture + '.png',
  ])
    assert.ok(evidence.includes(required), id + ' · ' + required);
  for (const file of check.proofs) {
    assert.equal((await checkedProjectFile(root, file.path)).sha256, file.sha256, file.path);
  }
  return evidence;
}

await mkdir(dir);
const save = async (file, data) => {
  const raw = JSON.stringify(data, null, 2) + '\n';
  await writeFile(join(dir, file), raw, { flag: 'wx' });
  return { path: file, sha256: sha(raw) };
};
const fromBase = (path) =>
  execFileSync('git', ['show', baseCommit + ':' + path], {
    maxBuffer: 32 * 1024 * 1024,
  });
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
  historicalHashes = {},
  previews = [];
const integrationProofs = [validation, campaignData].map(({ path, sha256 }) => ({ path, sha256 }));
const replacements = {},
  acceptanceReviews = {},
  expectedFieldsById = {},
  catalogueChanges = [];
for (const check of checks) {
  const { id, implementationPaths, note, toStatus, fromStatus } = check;
  const record = byID.get(id);
  const evidence = await review(record, check);
  if (fromStatus !== toStatus) explicitPromotions.push({ id, from: fromStatus, to: toStatus });
  for (const path of record.evidence || []) {
    if (path.startsWith('docs/')) historicalHashes[path] = sha(fromBase(path));
  }
  const before = structuredClone(record);
  record.status = toStatus;
  record.notes = (record.notes ? record.notes + '\n' : '') + 'Lot 33 · ' + note;
  record.implementationPaths = [...new Set([...(record.implementationPaths || []), ...implementationPaths])];
  record.evidence = [...new Set([...(record.evidence || []), ...evidence, reportPath])];
  if (check.passed) record.validation = { reportPath, sha256: validation.sha256 };
  const proofs = await checkDeclaredProofs(record, root);
  for (const file of [...proofs.implementationPaths, ...proofs.evidence]) featureSourceHashes[file.path] = file.sha256;
  acceptanceReviews[id] = {
    exactCriterion: check.exactCriterion,
    kind: 'functional',
    complete: check.passed,
    coveredClauses: [check.exactDescription, check.exactCriterion],
    evidence: [reportPath, campaignPath],
  };
  const fields = Object.keys(record).filter((key) => JSON.stringify(record[key]) !== JSON.stringify(before[key]));
  expectedFieldsById[id] = fields;
  replacements[id] = Object.fromEntries(fields.map((key) => [key, record[key]]));
  for (const field of fields) catalogueChanges.push({ id, field, before: before[field] ?? null, after: record[field] });
  const { sheetName, row } = location[id];
  for (const [kind, a, b] of [
    ['status', 'A', 'D'],
    ['criterion', 'H', 'I'],
    ['notes', 'Q', 'Q'],
  ]) {
    previews.push({
      ids: [id],
      sheetName,
      range: a + row + ':' + b + row,
      file: 'completion-tracking-workbook-lot33-' + id.toLowerCase() + '-' + kind + '.png',
    });
  }
}
assert.equal(explicitPromotions.length, ids.length);
const quests = candidate.entries.filter((e) => e.id.startsWith('QST-'));
assert.equal(quests.length, 42);
assert.ok(quests.every((e) => e.status === 'Validé'));

// Re-run only the reviewed, pinned native suites. Never execute a report-provided command.
const tap = execFileSync(process.execPath, testArgs, { encoding: 'utf8' });
for (const [metric, count] of Object.entries({ pass: native.passed, fail: 0, skipped: 0, cancelled: 0, todo: 0 })) {
  assert.ok(tap.split('\n').includes('# ' + metric + ' ' + count), metric);
}
previews.push({
  sheetName: 'Dashboard',
  range: 'A1:K39',
  file: 'completion-tracking-workbook-lot33-dashboard.png',
});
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
  historicalHashes,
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
    temporaryStatus: 'Défini',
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
