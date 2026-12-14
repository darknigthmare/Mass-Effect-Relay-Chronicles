// Apply only a separately reviewed set of *exact* acceptance checks.
// A passing suite alone never awards any status. With no flag this is read-only.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { checkedProjectFile, checkDeclaredProofs, sha256 } from './universe-workbook-tools.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const batches = {
  enquete: { INQ: ['INQ-SC-OFFICE-MAIN'] },
  repertoire: {
    LIB: [
      ...['EVO', 'INC', 'INQ', 'CON', 'FOU'].map((id) => 'LIB-DEDUP-' + id),
      ...['RED', 'EVO', 'INV', 'HOM', 'INC', 'INQ', 'CON', 'FOU', 'HWB', 'BLA'].map((id) => 'LIB-QA-' + id),
      ...[
        'CHARACTERS',
        'NPCS',
        'WORLDS',
        'PROPS',
        'ENEMIES',
        'CHOICES',
        'DIALOGUES',
        'CINEMATICS',
        'POWERS',
        'ALLY_MOVES',
        'SPRITES',
        'VFX',
        'AUDIO',
      ].map((id) => 'LIB-DOMAIN-' + id),
      'LIB-CNT-NO-CUT',
      'LIB-BONUS-CREDITS',
      'LIB-SYS-CANON',
      'LIB-SYS-ATB',
      'LIB-SYS-GROUP',
    ],
    EVO: ['EVO-SC-MONOLITH-REF'],
  },
};
const [name = 'repertoire', flag, ...extra] = process.argv.slice(2);
assert.ok(
  Object.hasOwn(batches, name) && [undefined, '--apply', '--check'].includes(flag) && !extra.length,
  'Nom de lot et option --check ou --apply attendus.',
);
const batch = batches[name];
const reportPath = 'docs/qa/lot29-' + name + '.json';
const report = await checkedProjectFile(root, reportPath);
const data = JSON.parse(report.bytes);
assert.equal(data.passed, true);
assert.deepEqual(data.checks.map((c) => c.id).sort(), Object.values(batch).flat().sort());
const files = Object.entries(data.sha256);
assert.ok(files.length > 0);
for (const [path, expected] of files) assert.equal((await checkedProjectFile(root, path)).sha256, expected, path);
const pending = [];
for (const [code, ids] of Object.entries(batch)) {
  const path = join(root, 'docs/universe/catalogs', code + '.json');
  const bytes = await readFile(path);
  const book = JSON.parse(bytes);
  assert.equal(book.id, code);
  let changes = 0;
  for (const id of ids) {
    const entry = book.entries.find((e) => e.id === id);
    const check = data.checks.find((c) => c.id === id);
    assert.equal(check.passed, true, id);
    assert.equal(check.exactDescription, entry.description, id);
    assert.equal(check.exactCriterion, entry.acceptance, id);
    assert.ok(check.observation.trim(), id);
    for (const file of [...check.evidence, ...check.implementationPaths])
      assert.ok(Object.hasOwn(data.sha256, file), file);
    const fields = {
      status: 'Validé',
      implementationPaths: check.implementationPaths,
      evidence: [...check.evidence, reportPath],
      validation: { reportPath, sha256: report.sha256 },
    };
    const note = 'Lot 29 · ' + check.observation;
    if (entry.status === 'Validé') {
      for (const [key, value] of Object.entries(fields)) assert.deepEqual(entry[key], value, id);
      assert.ok(entry.notes.endsWith(note), id);
    } else {
      assert.equal(entry.status, 'Défini', id);
      for (const key of ['implementationPaths', 'implementationPath', 'evidence', 'validation'])
        assert.equal(entry[key], undefined, id);
      Object.assign(entry, fields, { notes: [entry.notes, note].filter(Boolean).join(' ') });
      changes++;
    }
    await checkDeclaredProofs(entry, root);
  }
  if (changes) pending.push({ path, hash: sha256(bytes), book });
  console.log(code, ids.length, 'contrôles conformes,', changes, 'fiches à actualiser');
}
if (flag === '--check') assert.equal(pending.length, 0, 'Critères absents du catalogue');
if (flag === '--apply') {
  for (const file of pending) assert.equal(sha256(await readFile(file.path)), file.hash);
  for (const file of pending) await writeFile(file.path, JSON.stringify(file.book, null, 2) + '\n');
}
