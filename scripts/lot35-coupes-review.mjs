// Apply a reviewed list of evidence only. Running tests never awards statuses.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { cutCases } from '../src/cut-archive.js';
import { checkedProjectFile, checkDeclaredProofs, sha256 } from './universe-workbook-tools.mjs';
import { checkCutClaims } from './lot35-coupes-integrity.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const [flag, ...extra] = process.argv.slice(2);
assert.ok(
  [undefined, '--check', '--apply'].includes(flag) && !extra.length,
  'node scripts/lot35-coupes-review.mjs [--check|--apply]',
);
const reportPath = 'docs/qa/lot35-coupes.json';
const report = await checkedProjectFile(root, reportPath);
const data = JSON.parse(report.bytes);
const history = ['CALESTON', 'LEGION', 'DARK', 'TIM', 'ARK', 'INDOC'];
const documented = ['PINNACLE', 'DARK', 'JACK', 'TEAM', 'TIM'];
const expected = [
  ...Object.keys(cutCases)
    .filter((key) => !history.includes(key))
    .map((key) => 'CUT-CASE-' + key),
  ...documented.map((key) => 'CUT-QA-' + key),
  'CUT-CNT-SCOPE',
  'CUT-CNT-FLAGS',
  'CUT-QA-SCOPE',
];
assert.equal(data.passed, true);
assert.deepEqual(data.checks.map((c) => c.id).sort(), expected.sort());
const checked = await checkedProjectFile(root, 'docs/universe/catalogs/CUT.json');
const book = JSON.parse(checked.bytes);
checkCutClaims(book);
for (const [file, digest] of Object.entries(data.sha256))
  assert.equal((await checkedProjectFile(root, file)).sha256, digest, file);
assert.deepEqual(data.citations.map((c) => c.id).sort(), book.sources.map((s) => s.id).sort());
for (const source of book.sources) {
  const citation = data.citations.find((c) => c.id === source.id);
  assert.equal(citation.url, source.url);
  assert.equal(citation.title, source.title);
  assert.match(citation.sha256, /^[0-9a-f]{64}$/);
  assert.ok(citation.result.trim(), source.id);
  if (source.id === 'CUT-ARK') assert.notEqual(citation.effective, source.url);
  if (source.kind === 'Wiki indexé' || source.kind === 'Transcription wiki')
    assert.equal(citation.status, 402, source.id);
}
const browserPath = 'docs/lot35/qa/coupes-browser.json';
const browser = JSON.parse((await checkedProjectFile(root, browserPath)).bytes);
assert.ok(Object.hasOwn(data.sha256, browserPath));
assert.equal(browser.passed, true);
assert.deepEqual(browser.errors, []);
assert.deepEqual(browser.checks, data.browserChecks);
assert.equal(browser.views.length, 3);
assert.match(browser.saveSha256, /^[0-9a-f]{64}$/);
assert.deepEqual(
  browser.cases.map((c) => c.id).sort(),
  Object.keys(cutCases)
    .map((key) => 'CUT-CASE-' + key)
    .sort(),
);
for (const view of browser.views) {
  assert.deepEqual(view.clipped, []);
  assert.equal(data.sha256['docs/lot35/qa/' + view.name + '.png'], view.sha256);
}
for (const c of browser.cases) {
  const info = cutCases[c.id.slice(9)];
  assert.equal(c.source, info.source, c.id);
  assert.equal(c.limit, info.limit, c.id);
  if (info.locator) assert.equal(c.locator, info.locator, c.id);
}

let pending = 0;
for (const check of data.checks) {
  const id = check.id;
  const entry = book.entries.find((e) => e.id === id);
  assert.equal(check.passed, true, id);
  assert.equal(check.exactDescription, entry.description, id);
  assert.equal(check.exactCriterion, entry.acceptance, id);
  assert.equal(check.nature, entry.nature, id);
  assert.ok(check.observation.trim(), id);
  for (const file of [...check.evidence, ...check.implementationPaths])
    assert.ok(Object.hasOwn(data.sha256, file), file);
  assert.ok(check.evidence.includes(browserPath));
  if (entry.sourceIds.length) {
    const source = book.sources.find((s) => s.id === entry.sourceIds[0]);
    const consultation = data.citations.find((c) => c.id === source.id);
    assert.equal(check.source, source.id, id);
    assert.equal(consultation.url, source.url, id);
    if (entry.category === 'qa') {
      assert.ok(documented.includes(id.slice(7)));
      assert.equal(consultation.status, 200, id);
      assert.equal(consultation.effective, source.url, id);
      assert.match(consultation.sha256, /^[0-9a-f]{64}$/);
      assert.equal(check.locator, cutCases[id.slice(7)].locator, id);
      assert.ok(check.conclusion.trim() && check.limit.trim(), id);
    }
  }
  const fields = {
    status: 'Validé',
    implementationPaths: check.implementationPaths,
    evidence: [...check.evidence, reportPath],
    validation: { reportPath, sha256: report.sha256 },
  };
  if (entry.status === 'Validé') {
    for (const [key, value] of Object.entries(fields)) assert.deepEqual(entry[key], value, id);
  } else {
    assert.equal(entry.status, 'Défini', id);
    for (const key of ['implementationPaths', 'implementationPath', 'evidence', 'validation'])
      assert.equal(entry[key], undefined, id);
    Object.assign(entry, fields);
    pending++;
  }
  await checkDeclaredProofs(entry, root);
}
checkCutClaims(book);
if (flag === '--check') assert.equal(pending, 0, 'Critères absents du catalogue');
if (flag === '--apply' && pending) {
  const filename = join(root, checked.path);
  assert.equal(sha256(await readFile(filename)), checked.sha256);
  await writeFile(filename, JSON.stringify(book, null, 2) + '\n');
}
console.log(JSON.stringify({ reviewed: data.checks.length, pending, updated: flag === '--apply' ? pending : 0 }));
