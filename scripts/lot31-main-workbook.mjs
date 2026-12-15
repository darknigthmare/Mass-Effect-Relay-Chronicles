// Run from the repository root. Rebuild a separate copy from the pinned lot 30 base.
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
const reportPath = 'docs/qa/lot31-principal.json';
const validation = await checkedProjectFile(root, reportPath);
const report = JSON.parse(validation.bytes);
const { native, baseCommit, checks, prototypes } = report;
assert.equal(baseCommit, '9654988221ea3ad84741be609d9a521a209fed38');
assert.equal(report.passed, true);
assert.notEqual(report.selfcheckOnly, true);
assert.ok(
  native.passed > 0 &&
    native.failed === 0 &&
    native.skipped === 0 &&
    native.cancelled === 0 &&
    native.todo === 0,
);

// Only explicit, complete reviews may close a criterion. An evaluated prototype
// keeps its unresolved limitations, including any unverified visual reference.
const cases = {
  commando: ['QST-quais-d-eden-prime', 'QST-briefing-de-virmire', 'CHC-reponse-aux-survivants-eden-prime'],
  mission: ['QST-investigation-des-laboratoires', 'QST-confrontation-benezia', 'QST-derniere-confrontation'],
  deuil: ['QST-extraction-de-virmire', 'QST-blocus-de-la-citadelle', 'CHC-anderson-et-le-depart'],
  visuels: ['QA-rapport-de-tailles'],
};
const ids = Object.values(cases).flat();
const selections = [...checks, ...prototypes];
const changedIds = selections.map((c) => c.id);
assert.deepEqual([...changedIds].sort(), [...ids].sort());
const explicitPromotions = [];
const testFiles = new Set(native.command.split(' ').filter((part) => part.endsWith('.test.js')));

async function review(entry, check) {
  const id = entry.id;
  const complete = checks.includes(check);
  assert.equal(check.fromStatus, entry.status, id);
  assert.equal(check.toStatus, complete ? 'Validé' : 'Prototype', id);
  assert.equal(check.passed, complete, id);
  assert.equal(check.exactDescription, entry.description, id);
  assert.equal(check.exactCriterion, entry.acceptance, id);
  assert.ok(check.note?.trim() && check.limits?.trim() && check.observed?.trim(), id);
  assert.ok(
    check.implementationPaths.length && check.implementationPaths.every((p) => p.startsWith('src/')),
    id,
  );
  const group = Object.keys(cases).find((key) => cases[key].includes(id));
  const path = 'docs/lot31/qa/' + group + '.json';
  const evidence = check.proofs.map((f) => f.path);
  assert.ok(evidence.includes(path), id);
  assert.equal(new Set(evidence).size, evidence.length, id);
  const tests = evidence.filter((p) => p.startsWith('tests/') && p.endsWith('.test.js'));
  assert.ok(tests.length && tests.every((p) => testFiles.has(p)), id);
  const runner = group === 'visuels' ? 'echelle' : group;
  assert.ok(evidence.includes('scripts/lot31-' + runner + '-browser.mjs'), id);
  for (const file of check.proofs) {
    const data = await checkedProjectFile(root, file.path);
    assert.equal(data.sha256, file.sha256, file.path);
    if (file.path !== path) continue;
    const result = JSON.parse(data.bytes);
    assert.equal(result.passed, true, path);
    assert.deepEqual(result.errors, [], path);
    const revision = result.baseCommit ?? result.base ?? result.baseline;
    assert.match(revision, /^[0-9a-f]{7,40}$/, path);
    assert.equal(revision, baseCommit.slice(0, revision.length), path);
    assert.ok(!result.failure && !result.selfcheckOnly, path);
    const criteria = result.criteria ?? result.checks;
    assert.deepEqual(criteria.map((row) => row.id).sort(), [...cases[group]].sort(), path);
    const run = criteria.find((row) => row.id === id);
    assert.equal(run.passed, true, id);
    assert.equal(run.observed, check.observed, id);
    if (group === 'visuels') assert.equal(run.complete, complete, id);
    if (complete) assert.notEqual(run.complete, false, id);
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
const integrationProofs = [{ path: reportPath, sha256: validation.sha256 }];
const replacements = {},
  acceptanceReviews = {},
  expectedFieldsById = {},
  catalogueChanges = [];
for (const check of selections) {
  const { id, implementationPaths, note, toStatus, fromStatus } = check;
  const record = byID.get(id);
  assert.ok(['Défini', 'Prototype'].includes(record?.status), id);
  const evidence = await review(record, check);
  if (fromStatus !== toStatus) explicitPromotions.push({ id, from: fromStatus, to: toStatus });
  for (const path of record.evidence || []) {
    if (path.startsWith('docs/')) historicalHashes[path] = sha(fromBase(path));
  }
  const before = structuredClone(record);
  record.status = toStatus;
  record.notes = (record.notes ? record.notes + '\n' : '') + 'Lot 31 · ' + note;
  record.implementationPaths = [...new Set([...(record.implementationPaths || []), ...implementationPaths])];
  record.evidence = [...new Set([...(record.evidence || []), ...evidence, reportPath])];
  if (check.passed) record.validation = { reportPath, sha256: validation.sha256 };
  const proofs = await checkDeclaredProofs(record, root);
  for (const file of [...proofs.implementationPaths, ...proofs.evidence])
    featureSourceHashes[file.path] = file.sha256;
  acceptanceReviews[id] = {
    exactCriterion: check.exactCriterion,
    kind: record.category === 'qa' ? 'artistic' : 'functional',
    complete: check.passed,
    coveredClauses: check.passed ? [check.exactDescription, check.exactCriterion] : [check.observed],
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
      file: 'completion-tracking-workbook-lot31-' + id.toLowerCase() + '-' + kind + '.png',
    });
  }
}
previews.push({
  sheetName: 'Dashboard',
  range: 'A1:K39',
  file: 'completion-tracking-workbook-lot31-dashboard.png',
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
