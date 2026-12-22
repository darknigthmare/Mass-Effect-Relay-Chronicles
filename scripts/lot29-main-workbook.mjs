// Run at the repository root. Builds a candidate outside the checkout and
// invokes the existing native verifier and spreadsheet renderer before review.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { IMMUTABLE_FIELDS, PUBLIC_TARGETS, counts, locations, sha } from './completion-tracking-common.mjs';
import { checkDeclaredProofs, checkedProjectFile } from './universe-workbook-tools.mjs';

const root = process.cwd();
const { values } = parseArgs({ options: { output: { type: 'string' }, check: { type: 'boolean' } } });
assert.ok(values.output, 'Use --output NEW_TEMPORARY_DIRECTORY [--check]');
const dir = resolve(values.output);
assert.ok(dir !== root && !dir.startsWith(root + sep), 'Keep candidates outside the repository.');
const reportPath = 'docs/qa/lot29-principal.json';
const validation = await checkedProjectFile(root, reportPath);
const report = JSON.parse(validation.bytes);
assert.equal(report.passed, true);
assert.notEqual(report.selfcheckOnly, true);
assert.ok(report.native.passed > 0 && report.native.failed === 0 && report.native.skipped === 0);
const { baseCommit, checks: changes } = report;
assert.equal(baseCommit, '06a3dc20732506213d69cbdc59f27cd68739392b');
const expected = {
  'SYS-relations': 'docs/lot29/qa/relations.json',
  'QA-sortie-bidirectionnelle': 'docs/lot29/qa/liaisons.json',
  'QST-atterrissage-therum': 'docs/lot29/qa/therum.json',
};
// The report records the reviewed criteria. Check its underlying
// observations as well as the hashes, before building a candidate workbook.
function verifyRun(id, result) {
  assert.equal(result.passed, true, id);
  assert.deepEqual(result.errors, [], id);
  assert.ok(!result.failure, id);
  if (id === 'SYS-relations') {
    assert.ok(result.checks.length >= 5);
    assert.ok(
      result.transfers.some(
        (t) => t.direction === 'export' && t.actions.join(',') === 'befriend,invite,accept',
      ),
    );
    assert.ok(result.transfers.some((t) => t.direction === 'import' && t.lost.includes('kaidan')));
  } else if (id === 'QA-sortie-bidirectionnelle') {
    const routes = new Set(result.arrivals.map((a) => a.from + '>' + a.to));
    assert.equal(result.arrivals.length, 19);
    assert.equal(routes.size, 19);
    assert.ok(result.arrivals.every((a) => a.radarAndAutosaveStableAfterMs >= 500));
    assert.ok(routes.has('ilos>citadel-finale') && !routes.has('citadel-finale>ilos'));
    assert.equal(result.reverseConduit.portalInUI, false);
    assert.match(result.reverseConduit.refusalOnDecodedSave, /sens unique/);
  } else {
    const gates = result.gates.map((g) => g.id);
    assert.deepEqual(gates, ['therum:encounter-1', 'therum:encounter-2', 'therum:boss']);
    assert.ok(
      result.gates.every((g) => g.battle.orders > 0 && g.onFoot.z < g.stop.z && g.crossed.z < g.stop.z),
    );
    assert.ok(!result.fixture.cleared.some((key) => gates.includes(key)));
    assert.deepEqual(result.result.cleared, gates);
    assert.equal(result.result.zone, 'normandy');
    assert.ok(result.result.liara && result.result.completed);
  }
}

const changedIds = changes.map((change) => change.id);
assert.deepEqual([...changedIds].sort(), Object.keys(expected).sort());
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
const integrationProofs = [{ path: reportPath, sha256: validation.sha256 }];
const replacements = {},
  acceptanceReviews = {},
  expectedFieldsById = {},
  catalogueChanges = [];
for (const check of changes) {
  const { id, implementationPaths, proofs: files, note, limits } = check;
  // Confirm positive, unchanged files before creating any replacement fields.
  assert.ok(files.length && implementationPaths.length && limits?.trim(), id);
  const evidence = [];
  for (const { path, sha256 } of files) {
    const proof = await checkedProjectFile(root, path);
    assert.equal(proof.sha256, sha256, path);
    if (path === expected[id]) verifyRun(id, JSON.parse(proof.bytes));
    evidence.push(path);
  }
  const record = byID.get(id);
  assert.equal(record.status, 'Prototype', id);
  assert.ok(note?.trim(), id);
  assert.equal(check.passed, true, id);
  assert.equal(check.exactDescription, record.description, id);
  assert.equal(check.exactCriterion, record.acceptance, id);
  assert.ok(evidence.includes(expected[id]), id);
  assert.ok(
    evidence.some((path) => path.startsWith('tests/') && path.endsWith('.test.js')),
    id,
  );
  assert.ok(
    evidence.some((path) => path.endsWith('-browser.mjs')),
    id,
  );
  for (const path of record.evidence || []) {
    if (path.startsWith('docs/qa/')) historicalHashes[path] = sha(fromBase(path));
  }
  const before = structuredClone(record);
  record.status = 'Validé';
  record.notes = (record.notes ? record.notes + '\n' : '') + 'Lot 29 · ' + note;
  record.implementationPaths = [
    ...new Set([...(record.implementationPaths || []), ...implementationPaths]),
  ];
  record.evidence = [...new Set([...(record.evidence || []), ...evidence, reportPath])];
  record.validation = { reportPath, sha256: validation.sha256 };
  const proofs = await checkDeclaredProofs(record, root);
  for (const file of [...proofs.implementationPaths, ...proofs.evidence])
    featureSourceHashes[file.path] = file.sha256;
  acceptanceReviews[id] = {
    exactCriterion: check.exactCriterion,
    kind: 'functional',
    complete: true,
    coveredClauses: [check.exactDescription, check.exactCriterion],
    evidence: [reportPath],
  };
  const fields = Object.keys(record).filter(
    (key) => JSON.stringify(record[key]) !== JSON.stringify(before[key]),
  );
  expectedFieldsById[id] = fields;
  replacements[id] = Object.fromEntries(fields.map((key) => [key, record[key]]));
  for (const field of fields)
    catalogueChanges.push({ id, field, before: before[field] ?? null, after: record[field] });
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
      file: 'completion-tracking-workbook-lot29-' + id.toLowerCase() + '-' + kind + '.png',
    });
  }
}
previews.push({
  sheetName: 'Dashboard',
  range: 'A1:K39',
  file: 'completion-tracking-workbook-lot29-dashboard.png',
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
  execFileSync(
    'python3',
    ['-B', 'scripts/completion-tracking-' + script + '-workbook.py', ...common, ...args],
    { stdio: 'inherit' },
  );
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
  explicitPromotions: changes.map(({ id }) => ({ id, from: 'Prototype', to: 'Validé' })),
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
    fromStatus: 'Validé',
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
