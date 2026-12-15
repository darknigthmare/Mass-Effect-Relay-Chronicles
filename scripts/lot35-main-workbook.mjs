// Run from the repository root with Node 24, Python and the spreadsheet runtime.
// node scripts/lot35-main-workbook.mjs --output NEW_DIRECTORY [--prepare-review | --check]
// --prepare-review creates a draft to review before publishing under docs/qa.
// --check replays the native suites and compares both published files.
// None of these modes writes into the checkout.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { IMMUTABLE_FIELDS, PUBLIC_TARGETS, counts, locations, sha } from './completion-tracking-common.mjs';
import { checkDeclaredProofs, checkedProjectFile } from './universe-workbook-tools.mjs';

const root = process.cwd();
const { values } = parseArgs({
  options: { output: { type: 'string' }, check: { type: 'boolean' }, 'prepare-review': { type: 'boolean' } },
});
const prepare = values['prepare-review'];
assert.ok(values.output && !(values.check && prepare), 'Use --output NEW_DIRECTORY [--prepare-review | --check]');
const requested = resolve(values.output);
const dir = join(await realpath(dirname(requested)), basename(requested));
assert.ok(dir !== root && !dir.startsWith(root + sep), 'Keep candidates outside the repository.');
const baseCommit = 'b596a85c75dbb6629991523ddfb743116dac66d5';
const reportPath = 'docs/qa/lot35-principal.json';
const fromBase = (path) => execFileSync('git', ['show', baseCommit + ':' + path], { maxBuffer: 32 * 1024 * 1024 });
const [catalogPath, xlsxPath] = PUBLIC_TARGETS;
const original = Object.fromEntries(PUBLIC_TARGETS.map((p) => [p, fromBase(p)]));
const candidate = JSON.parse(original[catalogPath]);
const location = locations(candidate);
const byID = new Map(candidate.entries.map((e) => [e.id, e]));
const file = (path) => checkedProjectFile(root, path);
const unique = (list) => [...new Set(list)];
const save = async (name, data) => {
  const raw = JSON.stringify(data, null, 2) + '\n';
  await writeFile(join(dir, name), raw, { flag: 'wx' });
  return { path: name, sha256: sha(raw) };
};
const domains = {
  shepard: ['CHR-shepard', 'SPR-shepard-combat'],
  kaidan: ['CHR-kaidan-alenko'],
  jenkins: ['CHR-jenkins', 'SPR-jenkins-combat'],
  liens: ['CHC-romance-ashley', 'CHC-romance-kaidan', 'CHC-romance-liara', 'CHC-conflit-amoureux'],
  decisions: [
    'CHC-affectation-virmire',
    'CHC-survivant-de-virmire',
    'CHC-sort-du-conseil',
    'CHC-representation-humaine',
    'CHC-affaire-jeong',
    'CHC-temoignage-de-lorik',
  ],
};
const suite = (name) => 'tests/lot35-' + name + '.test.js';
const browser = (name) => 'scripts/lot35-' + name + '-browser.mjs';
const resultFile = (name) => 'docs/lot35/qa/' + name + '.json';
const fixtures = {
  shepard: [
    'tests/helpers/lot34-encounters.js',
    'tests/helpers/campaign-links.js',
    'scripts/helpers/campaign-battle.mjs',
  ],
  kaidan: [
    'tests/helpers/dialogue-resume.js',
    'tests/helpers/ship-dispatch.js',
    'tests/helpers/lot34-encounters.js',
    'tests/helpers/campaign-links.js',
  ],
  jenkins: ['tests/helpers/campaign-links.js', 'scripts/helpers/campaign-battle.mjs'],
  decisions: ['tests/helpers/lot35-decisions.js'],
};
const integrationProofs = [];
const sources = new Set(['src/main.js', 'src/state.js']);
// Pin the pre-existing atlases, animation tables and implementation paths too.
// They are inputs to the checks even if the lot leaves them untouched.
for (const id of Object.values(domains).flat()) {
  for (const path of byID.get(id).implementationPaths || []) sources.add(path);
}
const evidenceByGroup = new Map(),
  reviewed = new Map();
const sourceHashes = {},
  evidenceHashes = {};
function checkReport(data, name) {
  assert.equal(data.baseCommit, baseCommit, name);
  assert.equal(data.passed, true, name);
  assert.ok(!data.failure && !data.selfcheckOnly, name);
  assert.deepEqual(data.errors, [], name);
  // Cross-check the observations behind the verdicts. A generic success
  // marker cannot stand in for a missing branch or a skipped pose.
  const covers = (actual, expected) => assert.deepEqual(unique(actual).sort(), [...expected].sort(), name);
  const poses = (rows) => rows.map((step) => step.frame.split('-').at(-1));
  if (name === 'shepard') {
    covers(
      data.scenarios.map((s) => s.appearance),
      ['female', 'male'],
    );
    for (const scenario of data.scenarios) {
      assert.ok(scenario.replayed && scenario.portrait && scenario.prompt);
      assert.deepEqual(poses(scenario.poses), ['aim', 'power', 'hit', 'down', 'down', 'hit', 'aim', 'aim']);
      assert.ok(scenario.poses.every((p) => p.zeroRoll && p.cropped && p.aspect && p.tinted));
      assert.ok(scenario.exit.cancelled && scenario.exit.still);
      assert.deepEqual(scenario.exit.errors, []);
    }
  } else if (name === 'kaidan') {
    covers(
      data.branches.map((b) => b.watch),
      ['private', 'relay'],
    );
    assert.ok(data.restored);
    for (const key of ['overload', 'throw', 'lift', 'barrier']) assert.ok(data.battleActions.includes(key));
  } else if (name === 'jenkins') {
    assert.deepEqual(poses(data.samples), ['aim', 'power', 'aim', 'hit', 'aim', 'down', 'aim']);
    assert.ok(data.samples.every((p) => p.visible && p.frame === p.rendered && p.borderPixels === 0));
    assert.deepEqual(data.atKO.lost, []);
    assert.ok(data.beforeClaim.jenkinsHP > 0 && data.restored.flag);
    assert.deepEqual(data.restored.loss, ['jenkins']);
  } else if (name === 'liens') {
    const events = data.runs.flatMap((r) => r.choices);
    for (const { lost, choices } of data.runs) {
      for (const event of choices) {
        assert.ok(!lost.includes(event.companion) && !lost.includes(event.other), event.companion);
      }
    }
    covers(
      events.filter((e) => e.stage === 'partners').map((e) => e.companion),
      ['ashley', 'kaidan', 'liara'],
    );
    for (const key of ['choose', 'yield', 'neither']) assert.ok(events.some((e) => e.action === key));
  } else if (name === 'decisions') {
    const pairs = (left, right) => left.flatMap((a) => right.map((b) => a + '/' + b));
    const crew = ['ashley', 'kaidan'];
    covers(
      data.runs.map((r) => r.scenario.volunteer + '/' + r.hero),
      pairs(crew, crew),
    );
    covers(
      data.runs.map((r) => r.scenario.order + '/' + r.scenario.nominee),
      pairs(['save-council', 'focus-sovereign'], ['anderson', 'udina']),
    );
    covers(
      data.runs.map((r) => r.fields.jeong),
      ['persuaded', 'intimidated', 'killed'],
    );
    covers(
      data.runs.map((r) => r.fields.testimony),
      ['declined', 'charmed', 'intimidated'],
    );
    for (const { scenario, hero, fields, posts, crossing, reported, downloadBytes } of data.runs) {
      assert.ok(downloadBytes > 0);
      assert.ok(crossing.distance > 20 && crossing.remaining < 1);
      covers(
        posts.filter((p) => p.visible).map((p) => p.name),
        crew,
      );
      assert.equal(posts.find((p) => p.id === 'resolve:virmire:' + scenario.site)?.name, hero);
      assert.equal(reported.virmire.tower, scenario.volunteer);
      assert.equal(reported.virmire.partner, scenario.volunteer);
      assert.equal(reported.virmire.returned, hero);
      assert.equal(reported.citadel.order, scenario.order);
      assert.equal(reported.citadel.incumbentDelegations.length, scenario.order === 'save-council' ? 3 : 0);
      assert.equal(reported.feros.jeong, fields.jeong);
      for (const key of ['testimony', 'gianna', 'anoleis']) assert.equal(reported.noveria[key], fields[key]);
    }
  }
}
for (const [name, ids] of Object.entries(domains)) {
  const path = resultFile(name);
  const { bytes, sha256 } = await file(path);
  const data = JSON.parse(bytes);
  checkReport(data, name);
  for (const [path, expected] of Object.entries(data.sourceHashes ?? {})) {
    assert.equal((await file(path)).sha256, expected, path);
  }
  assert.deepEqual(data.checks.map((c) => c.id).sort(), [...ids].sort(), name);
  integrationProofs.push({ path, sha256 });
  const evidence = [path, suite(name), browser(name), ...(fixtures[name] ?? [])];
  assert.ok(Array.isArray(data.captures) && data.captures.length, name);
  for (const shot of data.captures) {
    assert.match(shot.file, /^docs\/lot35\/qa\/[\w./-]+\.(?:png|jpg|jpeg)$/);
    assert.equal((await file(shot.file)).sha256, shot.sha256, shot.file);
    evidence.push(shot.file);
  }
  assert.equal(unique(evidence).length, evidence.length, name);
  evidenceByGroup.set(name, evidence);
  for (const item of data.checks) {
    const id = item.id;
    assert.ok(!reviewed.has(id), id);
    assert.equal(item.passed, true, id);
    assert.equal(typeof item.complete, 'boolean', id);
    for (const k of ['observed', 'note', 'limits']) assert.ok(item[k]?.trim(), id + ' ' + k);
    assert.ok(Array.isArray(item.implementationPaths) && item.implementationPaths.length, id);
    assert.ok(
      item.implementationPaths.some((p) => p.startsWith('src/') && p.endsWith('.js')),
      id,
    );
    for (const path of item.implementationPaths) {
      if (!byID.get(id).implementationPaths?.includes(path)) assert.match(path, /^src\/[\w./-]+\.(?:js|css)$/);
      assert.notEqual(path, 'src/universe-data.js');
      sources.add(path);
    }
    reviewed.set(id, { name, item });
  }
}
for (const path of [...sources].sort()) {
  sourceHashes[path] = (await file(path)).sha256;
  if (path.startsWith('public/assets/')) assert.equal(sourceHashes[path], sha(fromBase(path)), path);
}
for (const path of unique([...evidenceByGroup.values()].flat()).sort())
  evidenceHashes[path] = (await file(path)).sha256;

// For each tested row only a complete review may close its original criterion.
// Virmire also depends on the separate relationship scenarios.
const checks = [],
  prototypes = [];
const changedIds = candidate.entries.filter((e) => reviewed.has(e.id)).map((e) => e.id);
assert.equal(changedIds.length, reviewed.size);
for (const id of changedIds) {
  const entry = byID.get(id);
  const { name, item } = reviewed.get(id);
  assert.ok(['Défini', 'Prototype'].includes(entry.status), id);
  const related = id === 'CHC-survivant-de-virmire' ? [name, 'liens'] : [name];
  const implementationPaths = unique([
    ...item.implementationPaths,
    ...(related.includes('liens') && name !== 'liens'
      ? domains.liens.flatMap((key) => reviewed.get(key).item.implementationPaths)
      : []),
  ]);
  const evidence = unique(related.flatMap((domain) => evidenceByGroup.get(domain)));
  const complete = item.complete;
  const check = {
    id,
    domain: name,
    fromStatus: entry.status,
    toStatus: complete ? 'Validé' : 'Prototype',
    exactDescription: entry.description,
    exactCriterion: entry.acceptance,
    observed: item.observed,
    note: item.note,
    limits: item.limits,
    implementationPaths,
    evidence,
    passed: complete,
  };
  (complete ? checks : prototypes).push(check);
}
assert.ok(checks.length > 0);
for (const check of checks) {
  for (const dep of byID.get(check.id).dependencies) {
    assert.ok(byID.get(dep).status === 'Validé' || checks.some((c) => c.id === dep), check.id + ' needs ' + dep);
  }
}
const suites = Object.keys(domains).map(suite);
const testArgs = ['--test', '--test-reporter=tap', '--test-concurrency=1', ...suites];
const command = ['node', ...testArgs].join(' ');
function nativeResults() {
  // No command or executable path is taken from an input report.
  const lines = execFileSync(process.execPath, testArgs, { encoding: 'utf8' }).split('\n');
  const count = (k) =>
    Number(
      lines
        .find((s) => s.startsWith('# ' + k + ' '))
        ?.split(' ')
        .at(-1),
    );
  const passed = count('pass');
  assert.ok(passed >= changedIds.length && passed === count('tests'));
  for (const key of ['fail', 'cancelled', 'skipped', 'todo']) assert.equal(count(key), 0, key);
  return { command, version: process.version, passed, failed: 0, skipped: 0, cancelled: 0, todo: 0 };
}
await mkdir(dir);
const review = {
  baseCommit,
  passed: true,
  scope:
    'Critères des personnages, des poses de combat et des décisions du lot 35. Les rapports Chromium décrivent les situations jouées et les limites des sauvegardes employées.',
  limits:
    'Les essais vérifient les critères du catalogue. Ils ne certifient ni une campagne intégrale ni la ressemblance avec une édition commerciale. Les ressources visuelles conservent leur statut et les critères partiels restent ouverts.',
  sourceHashes,
  evidenceHashes,
  checks,
  prototypes,
};
if (prepare) {
  const native = nativeResults();
  await save(basename(reportPath), { verifiedAt: new Date().toISOString(), native, ...review });
  console.log({ native, validated: checks.length, prototypes: prototypes.length });
  process.exit(0);
}
const validation = await file(reportPath);
const { verifiedAt, native, ...published } = JSON.parse(validation.bytes);
assert.equal(new Date(verifiedAt).toISOString(), verifiedAt);
assert.deepEqual(published, review);
assert.equal(native.command, command);
assert.ok(native.passed >= changedIds.length);
for (const key of ['failed', 'skipped', 'cancelled', 'todo']) assert.equal(native[key], 0, key);
if (values.check) assert.deepEqual(nativeResults(), { ...native, version: process.version });
integrationProofs.push({ path: reportPath, sha256: validation.sha256 });
for (const path of PUBLIC_TARGETS) {
  await writeFile(join(dir, 'before-' + basename(path)), original[path], { flag: 'wx' });
}

const historicalHashes = {},
  featureSourceHashes = {},
  previews = [],
  explicitPromotions = [];
const replacements = {},
  acceptanceReviews = {},
  expectedFieldsById = {},
  catalogueChanges = [];
for (const check of [...checks, ...prototypes]) {
  const { id, fromStatus, toStatus } = check;
  const record = byID.get(id);
  const before = structuredClone(record);
  if (fromStatus !== toStatus) explicitPromotions.push({ id, from: fromStatus, to: toStatus });
  for (const path of record.evidence || []) {
    if (path.startsWith('docs/')) historicalHashes[path] = sha(fromBase(path));
  }
  record.status = toStatus;
  record.notes = (record.notes ? record.notes + '\n' : '') + 'Lot 35 · ' + check.note;
  record.implementationPaths = unique([...(record.implementationPaths || []), ...check.implementationPaths]);
  record.evidence = unique([...(record.evidence || []), ...check.evidence, reportPath]);
  if (check.passed) record.validation = { reportPath, sha256: validation.sha256 };
  const proofs = await checkDeclaredProofs(record, root);
  for (const file of [...proofs.implementationPaths, ...proofs.evidence]) featureSourceHashes[file.path] = file.sha256;
  acceptanceReviews[id] = {
    exactCriterion: record.acceptance,
    kind: id.startsWith('SPR-') ? 'artistic' : 'functional',
    complete: check.passed,
    coveredClauses: check.passed ? [record.description, record.acceptance] : [check.observed],
    evidence: [reportPath, ...check.evidence.filter((path) => path.endsWith('.json'))],
  };
  const fields = Object.keys(record).filter((k) => JSON.stringify(record[k]) !== JSON.stringify(before[k]));
  expectedFieldsById[id] = fields;
  replacements[id] = Object.fromEntries(fields.map((k) => [k, record[k]]));
  for (const field of fields) catalogueChanges.push({ id, field, before: before[field] ?? null, after: record[field] });
}
// Adjacent, touched rows can share the same three views. No hidden columns are
// used to infer the criterion or the note. Both are rendered at full width.
const panels = [];
for (const id of changedIds) {
  const { sheetName, row } = location[id];
  let panel = panels.at(-1);
  if (!panel || panel.sheetName !== sheetName || row !== panel.end + 1 || panel.ids.length >= 3) {
    panel = { sheetName, start: row, end: row, ids: [] };
    panels.push(panel);
  }
  panel.ids.push(id);
  panel.end = row;
}
for (const { sheetName, start, end, ids } of panels) {
  for (const [kind, a, b] of [
    ['status', 'A', 'D'],
    ['criterion', 'H', 'I'],
    ['notes', 'Q', 'Q'],
  ]) {
    previews.push({
      ids,
      sheetName,
      range: a + start + ':' + b + end,
      file: 'completion-tracking-workbook-lot35-' + ids[0].toLowerCase() + '-' + kind + '.png',
    });
  }
}
previews.push({ sheetName: 'Dashboard', range: 'A1:K39', file: 'completion-tracking-workbook-lot35-dashboard.png' });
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
const probe = location[checks[0].id];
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
    id: checks[0].id,
    sheet: probe.sheetName,
    cell: 'C' + probe.row,
    dashboardRow: probe.dashboardRow,
    totalRow: 37,
    fromStatus: byID.get(checks[0].id).status,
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
