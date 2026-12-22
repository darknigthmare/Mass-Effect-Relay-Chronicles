// Apply only a separately reviewed set of *exact* acceptance checks.
// A passing suite alone never awards any status. With no flag this is read-only.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { checkComicClaims, comicClaimWorks } from '../src/comic-integrity.js';
import { universeJsonFilename } from './universe-paths.mjs';
import { checkedProjectFile, checkDeclaredProofs, sha256 } from './universe-workbook-tools.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const [name = 'continuite', flag, ...extra] = process.argv.slice(2);
assert.ok(
  name === 'continuite' && [undefined, '--apply', '--check'].includes(flag) && !extra.length,
  'Utilisation : node scripts/lot33-reviews.mjs continuite [--check|--apply]',
);
const reportPath = 'docs/qa/lot33-continuite.json';
const report = await checkedProjectFile(root, reportPath);
const data = JSON.parse(report.bytes);
assert.equal(data.passed, true);
assert.deepEqual(data.checks.map((c) => c.id).sort(), comicClaimWorks.map((code) => code + '-CNT-NO-CUT').sort());
const files = Object.entries(data.sha256);
assert.ok(files.length > 0);
for (const [path, expected] of files) assert.equal((await checkedProjectFile(root, path)).sha256, expected, path);
const pending = [];
for (const code of comicClaimWorks) {
  const path = join(root, 'docs/universe/catalogs', universeJsonFilename(code));
  const bytes = await readFile(path);
  const book = JSON.parse(bytes);
  checkComicClaims(code, book);
  const id = code + '-CNT-NO-CUT';
  const entry = book.entries.find((e) => e.id === id);
  const check = data.checks.find((c) => c.id === id);
  assert.equal(check.passed, true, id);
  assert.equal(book.entries.length, check.entries, id);
  assert.equal(book.sources.length, check.sources, id);
  assert.equal(entry.nature, 'Extrapolation', id);
  assert.equal(entry.category, 'continuity', id);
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
  const note = 'Lot 33 · ' + check.observation;
  if (entry.status === 'Validé') {
    for (const [key, value] of Object.entries(fields)) assert.deepEqual(entry[key], value, id);
    assert.ok(entry.notes.endsWith(note), id);
  } else {
    assert.equal(entry.status, 'Défini', id);
    for (const key of ['implementationPaths', 'implementationPath', 'evidence', 'validation'])
      assert.equal(entry[key], undefined, id);
    Object.assign(entry, fields, { notes: [entry.notes, note].filter(Boolean).join(' ') });
    checkComicClaims(code, book);
    pending.push({ path, hash: sha256(bytes), book });
  }
  await checkDeclaredProofs(entry, root);
  console.log(id, check.entries, 'fiches vérifiées.');
}
console.log(pending.length, 'statuts à actualiser.');
if (flag === '--check') assert.equal(pending.length, 0, 'Critères absents du catalogue');
if (flag === '--apply') {
  for (const file of pending) assert.equal(sha256(await readFile(file.path)), file.hash);
  for (const file of pending) await writeFile(file.path, JSON.stringify(file.book, null, 2) + '\n');
}
