// Run from the repository root with Node 24, Python and the spreadsheet runtime.
// node scripts/lot36-main-workbook.mjs --output NEW_DIRECTORY [--prepare-review | --check]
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
const baseCommit = 'a6bcfd6fed58811fb2900d8cdbc4aa92d2f1f2cc';
const reportPath = 'docs/qa/lot36-principal.json';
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
  profil: ['CHC-profil-psychologique'],
  apparence: ['CHC-apparence-de-shepard'],
  tali: ['CHC-donnees-de-tali'],
  wrex: ['CHC-armure-de-wrex', 'CHC-conflit-de-wrex'],
  saren: ['CHC-persuasion-de-saren'],
  asteroide: [
    'SIDE-x57-desactiver-les-propulseurs',
    'SIDE-x57-otages-et-balak',
    'CHC-otages-x57',
    'CHC-traitement-de-balak',
  ],
};
const suite = (name) => 'tests/lot36-' + name + '.test.js';
const browser = (name) => 'scripts/lot36-' + name + '-browser.mjs';
const resultFile = (name) => 'docs/lot36/qa/' + name + '.json';
const fixtures = {
  asteroide: ['tests/helpers/campaign-links.js'],
  tali: ['tests/helpers/campaign-links.js'],
  profil: ['tests/helpers/ship-dispatch.js'],
  wrex: ['tests/helpers/lot36-wrex.js'],
  saren: ['tests/helpers/lot36-saren.js', 'tests/helpers/lot35-decisions.js', 'scripts/helpers/campaign-battle.mjs'],
};
const integrationProofs = [];
// Pin the atlas pixels and crop tables used to examine both appearances.
// They are evidence inputs only. No asset status is promoted by this run.
const atlases = [
  'public/assets/shepard-walk-atlas.png',
  'public/assets/shepard-male-combat-atlas.png',
  'public/assets/shepard-male-animation.json',
  'public/assets/shepard-female-walk-atlas.png',
  'public/assets/shepard-female-combat-atlas.png',
  'public/assets/shepard-female-animation.json',
];
const sources = new Set(['src/main.js', 'src/state.js', 'src/customization.js', ...atlases]);
for (const id of Object.values(domains).flat()) {
  const prior = byID.get(id);
  assert.ok(prior && ['Défini', 'Prototype'].includes(prior.status), id);
  for (const path of prior.implementationPaths || []) sources.add(path);
}
const evidenceByGroup = new Map(),
  reviewed = new Map();
const sourceHashes = {},
  evidenceHashes = {};
async function checkReport(data, name) {
  assert.equal(data.baseCommit, baseCommit, name);
  assert.equal(data.passed, true, name);
  assert.ok(!data.failure && !data.selfcheckOnly, name);
  assert.deepEqual(data.errors, [], name);
  // Check gameplay observations independently of the pass marker. A partial
  // review can keep a prototype open, never close an unverified criterion.
  const covers = (actual, expected) => assert.deepEqual(unique(actual).sort(), [...expected].sort(), name);
  if (name === 'profil') {
    const labels = {
      'sole-survivor': 'Rescapé',
      'war-hero': 'Héros de guerre',
      ruthless: 'Impitoyable',
    };
    const places = { 'sole-survivor': 'Akuze', 'war-hero': 'Elysium', ruthless: 'Torfan' };
    // Page 9 of the PC manual, viewed as page 6 in the French EA PDF.
    const reference = 'docs/lot36/qa/profil-source.json';
    assert.ok(data.evidence.includes(reference));
    const manual = JSON.parse((await file(reference)).bytes);
    assert.equal(manual.catalogSourceId, 'ME1-MANUAL');
    assert.equal(manual.url, candidate.sources.find((s) => s.id === manual.catalogSourceId).url);
    assert.equal(manual.sha256, '17fa35a20690481d7b29edaa06c618a7b74ff85bb03fb3ec4b5b9ef9b6f5516c');
    assert.deepEqual([manual.printedPage, manual.pdfPage], [9, 6]);
    assert.deepEqual(manual.labels, ['Impitoyable', 'Héros de guerre', 'Rescapé']);
    covers(
      data.runs.map((r) => r.profile),
      Object.keys(labels),
    );
    covers(
      data.runs.map((r) => r.choice),
      ['confide', 'decline'],
    );
    covers(
      data.runs.map((r) => r.survivor),
      ['ashley', 'kaidan'],
    );
    for (const run of data.runs) {
      assert.equal(run.label, labels[run.profile]);
      assert.equal(run.place, places[run.profile]);
      assert.ok(run.resumed && run.command && run.answer && run.debrief);
      assert.ok(run.prompt.includes(run.place));
      assert.ok(run.debrief.toLowerCase().includes(run.survivor));
    }
  } else if (name === 'apparence') {
    const poses = [
      ...['Face', 'Dos', 'Droite', 'Gauche'].flatMap((direction) =>
        [1, 2, 3, 4].map((step) => direction + ' · ' + step),
      ),
      'Visée',
      'Pouvoir',
      'Impact',
      'Au sol',
    ];
    const fields = ['preset', 'hairStyle', 'eyeColor', 'hairColor', 'skinTone'];
    covers(
      data.scenarios.map((s) => s.appearance),
      ['male', 'female'],
    );
    for (const { appearance, face, original, changes, reloaded, unchangedInventory, frames } of data.scenarios) {
      assert.ok(reloaded && unchangedInventory);
      covers(Object.keys(face), fields);
      covers(
        changes.map((c) => c.field),
        fields,
      );
      const hashes = [original, ...changes.map((c) => c.sha256)];
      assert.equal(unique(hashes).length, fields.length + 1);
      hashes.forEach((value) => assert.match(value, /^[a-f0-9]{64}$/));
      assert.equal(frames.length, poses.length);
      covers(
        frames.map((frame) => frame.name),
        poses,
      );
      for (const frame of frames) {
        assert.ok(frame.painted > 30 && frame.painted <= frame.width * frame.height);
        assert.deepEqual([frame.alpha, frame.mismatch, frame.leak], [0, 0, 0], frame.name);
      }
      assert.ok(data.captures.some((c) => c.file.endsWith('/apparence-' + appearance + '-poses.png')));
    }
  } else if (name === 'tali') {
    covers(
      data.runs.map((r) => r.choice),
      ['shared', 'withheld'],
    );
    covers(
      data.runs.flatMap((r) => r.fragments),
      ['therum', 'feros', 'noveria'],
    );
    for (const run of data.runs) {
      assert.ok(run.resumed && run.bytes > 0);
      assert.equal(unique(run.fragments).length, 2);
      assert.equal(run.fragments.length, 2);
      assert.equal(run.visits.length, 2);
      run.visits.forEach((v, i) => {
        assert.equal(v.nearby, 'tali-data:' + run.fragments[i]);
        assert.ok(v.remaining < 1 && v.distance > 1);
        assert.deepEqual(v.errors, []);
      });
      const shared = run.choice === 'shared';
      assert.equal(run.relation, shared ? 'Confiance renforcée' : 'Réserve sur le partage');
      assert.equal(run.exported.choice, run.choice);
      assert.equal(run.exported.sharedWithTali, shared);
      assert.equal(run.exported.relationship, run.relation);
      assert.deepEqual(run.exported.sources, run.fragments);
    }
  } else if (name === 'wrex') {
    covers(
      data.runs.map((r) => r.outcome),
      ['family', 'fallen', 'short', 'charm', 'intimidate'],
    );
    for (const { outcome, armor, party, lost, ranks, replies, finalReport, finalLosses } of data.runs) {
      assert.equal(replies[outcome], true);
      assert.equal(replies.family, armor === 'returned');
      for (const talent of ['charm', 'intimidate']) assert.equal(replies[talent], ranks[talent] >= 8);
      assert.equal(lost.includes('wrex'), outcome === 'fallen');
      assert.equal(finalLosses.includes('wrex'), outcome === 'fallen');
      assert.equal(finalReport.outcome, outcome);
      if (outcome === 'fallen') {
        assert.ok(!party.includes('wrex'));
        assert.equal(armor, 'recovered');
        assert.equal(ranks.charm, 7);
      }
      if (outcome === 'family') assert.equal(armor, 'returned');
      if (['charm', 'intimidate'].includes(outcome)) assert.equal(ranks[outcome], 8);
    }
  } else if (name === 'saren') {
    const replies = { charm: 'appeal', intimidate: 'pressure', refused: 'refused' };
    covers(
      data.runs.map((r) => r.skill),
      Object.keys(replies),
    );
    const reference = 'docs/lot36/qa/saren-sources.json';
    assert.ok(data.evidence.includes(reference));
    const guide = JSON.parse((await file(reference)).bytes);
    assert.equal(guide.id, domains.saren[0]);
    assert.deepEqual(guide.thresholds, {
      virmire: { charm: 7, intimidate: 7, paragonReward: 2, renegadeReward: 2 },
      citadel: { charm: 9, intimidate: 9, rounds: 3, paragonReward: 24, renegadeReward: 25 },
    });
    const { virmire, citadel } = guide.thresholds;
    for (const run of data.runs) {
      const { skill } = run;
      const refused = skill === 'refused';
      const talent = refused ? 'charm' : skill;
      const reward = talent === 'charm' ? 'paragonReward' : 'renegadeReward';
      assert.equal(run.firstReply, replies[skill]);
      assert.equal(run.firstRank, virmire[talent]);
      assert.equal(run.finalRank, refused ? citadel[talent] - 1 : citadel[talent]);
      assert.equal(run.firstReward, refused ? 0 : virmire[reward]);
      assert.equal(run.finalReward, refused ? 0 : citadel[reward]);
      assert.deepEqual(run.sequence, Array(refused ? 1 : citadel.rounds).fill(replies[skill]));
      assert.equal(run.shield, refused ? 180 : 90);
      assert.ok(run.loaded && run.firstVictory && run.finalVictory);
    }
  } else if (name === 'asteroide') {
    const engines = ['west', 'central', 'east'];
    assert.ok(data.reloaded && data.cancelled && data.keyboardRotation);
    covers(
      data.circuits.map((step) => step.id),
      engines,
    );
    assert.equal(data.circuits.length, engines.length);
    data.circuits.forEach(({ rotations, disabled, orbitSafe }, i) => {
      assert.ok(rotations > 0);
      covers(
        disabled,
        data.circuits.slice(0, i + 1).map((step) => step.id),
      );
      assert.equal(orbitSafe, i === engines.length - 1);
    });
    const statuses = { escaped: 'at-large', custody: 'in-custody', abandoned: 'unconfirmed', dead: 'excluded' };
    covers(
      data.runs.map((r) => r.priority + '/' + r.outcome),
      ['rescue/escaped', 'chase/custody', 'chase/abandoned', 'chase/dead'],
    );
    for (const { outcome, hostages, balakStatus, exportBytes } of data.runs) {
      const survived = outcome === 'escaped';
      assert.deepEqual(hostages, { total: 3, rescued: survived ? 3 : 0, dead: survived ? 0 : 3, pending: 0 });
      assert.equal(balakStatus, statuses[outcome]);
      assert.ok(exportBytes > 0);
    }
  }
}

for (const [name, ids] of Object.entries(domains)) {
  const path = resultFile(name);
  const { bytes, sha256 } = await file(path);
  const data = JSON.parse(bytes);
  await checkReport(data, name);
  for (const [path, expected] of Object.entries(data.sourceHashes ?? {})) {
    assert.equal((await file(path)).sha256, expected, path);
  }
  assert.deepEqual(data.checks.map((c) => c.id).sort(), [...ids].sort(), name);
  integrationProofs.push({ path, sha256 });
  const evidence = [path, suite(name), browser(name), ...(fixtures[name] ?? [])];
  for (const extra of data.evidence ?? []) {
    assert.match(extra, /^docs\/lot36\/qa\/[\w./-]+\.(?:json|md)$/);
    evidence.push(extra);
  }
  assert.ok(Array.isArray(data.captures) && data.captures.length, name);
  for (const shot of data.captures) {
    assert.match(shot.file, /^docs\/lot36\/qa\/[\w./-]+\.(?:png|jpg|jpeg)$/);
    const image = await file(shot.file);
    assert.equal(image.sha256, shot.sha256, shot.file);
    const signature = shot.file.endsWith('.png') ? '89504e470d0a1a0a' : 'ffd8ff';
    assert.equal(image.bytes.subarray(0, signature.length / 2).toString('hex'), signature, shot.file);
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
    assert.doesNotMatch(item.note, /[\r\n]/, id);
    assert.ok(Array.isArray(item.implementationPaths) && item.implementationPaths.length, id);
    assert.ok(
      item.implementationPaths.some((p) => p.startsWith('src/') && p.endsWith('.js')),
      id,
    );
    for (const path of item.implementationPaths) {
      if (!atlases.includes(path) && !byID.get(id).implementationPaths?.includes(path))
        assert.match(path, /^src\/[\w./-]+\.(?:js|css)$/);
      assert.notEqual(path, 'src/universe-data.js');
      sources.add(path);
    }
    reviewed.set(id, { name, item });
  }
}
for (const path of [...sources].sort()) {
  sourceHashes[path] = (await file(path)).sha256;
  if (atlases.includes(path)) assert.equal(sourceHashes[path], sha(fromBase(path)), path);
}
for (const path of unique([...evidenceByGroup.values()].flat()).sort())
  evidenceHashes[path] = (await file(path)).sha256;

// For each tested row only a complete review may close its original criterion.
const checks = [],
  prototypes = [];
const changedIds = candidate.entries.filter((e) => reviewed.has(e.id)).map((e) => e.id);
assert.equal(changedIds.length, reviewed.size);
for (const id of changedIds) {
  const entry = byID.get(id);
  const { name, item } = reviewed.get(id);
  const implementationPaths = unique(item.implementationPaths);
  const evidence = evidenceByGroup.get(name);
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
assert.equal(checks.length + prototypes.length, Object.values(domains).flat().length);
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
// The timestamp identifies this review only. The execution inputs are
// immutable across preparation, assembly and independent reproduction.
async function verifyInputs() {
  for (const [path, digest] of Object.entries({ ...sourceHashes, ...evidenceHashes })) {
    assert.equal((await file(path)).sha256, digest, path);
  }
}
const review = {
  baseCommit,
  passed: true,
  scope:
    'Décisions de campagne et missions de l’astéroïde X57 dans le lot 36. Les rapports Chromium décrivent les situations jouées et les limites des sauvegardes employées.',
  limits:
    'Les essais vérifient les critères du catalogue. Ils ne certifient ni une campagne intégrale ni la ressemblance avec une édition commerciale. Les ressources visuelles conservent leur statut et les critères partiels restent ouverts.',
  sourceHashes,
  evidenceHashes,
  checks,
  prototypes,
};
if (prepare) {
  const native = nativeResults();
  await verifyInputs();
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
await verifyInputs();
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
  record.notes = (record.notes ? record.notes + '\n' : '') + 'Lot 36 · ' + check.note;
  record.implementationPaths = unique([...(record.implementationPaths || []), ...check.implementationPaths]);
  record.evidence = unique([...(record.evidence || []), ...check.evidence, reportPath]);
  if (check.passed) record.validation = { reportPath, sha256: validation.sha256 };
  const proofs = await checkDeclaredProofs(record, root);
  for (const file of [...proofs.implementationPaths, ...proofs.evidence]) featureSourceHashes[file.path] = file.sha256;
  acceptanceReviews[id] = {
    exactCriterion: record.acceptance,
    kind: id === 'CHC-apparence-de-shepard' ? 'artistic' : 'functional',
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
      file: 'completion-tracking-workbook-lot36-' + ids[0].toLowerCase() + '-' + kind + '.png',
    });
  }
}
previews.push({ sheetName: 'Dashboard', range: 'A1:K39', file: 'completion-tracking-workbook-lot36-dashboard.png' });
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
const probeID = (checks[0] ?? prototypes[0]).id;
const probe = location[probeID];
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
    id: probeID,
    sheet: probe.sheetName,
    cell: 'C' + probe.row,
    dashboardRow: probe.dashboardRow,
    totalRow: 37,
    fromStatus: byID.get(probeID).status,
    temporaryStatus: checks.length ? 'Prototype' : 'Défini',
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
