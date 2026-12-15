import test, { after } from 'node:test';
import { realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { ENEMIES } from '../src/game-data.js';
import { encounterIds, encounterFixture } from './helpers/lot34-encounters.js';
import { encounterId, encounterRecords, encounterReport, reviewEncounter } from '../scripts/lot34-encounters.mjs';

// Optional single-pass evidence for the workbook review. Never overwrite a
// previous run or write under the checkout. A partial run cannot emit a report.
const checks = [];
if (process.env.LOT34_NATIVE_REPORT)
  after(() => {
    const path = process.env.LOT34_NATIVE_REPORT;
    assert.ok(isAbsolute(path) && path.endsWith('.json'));
    const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
    const parent = realpathSync(dirname(path));
    assert.ok(parent !== root && !parent.startsWith(root + sep));
    writeFileSync(join(parent, basename(path)), JSON.stringify(encounterReport(checks), null, 2) + '\n', {
      flag: 'wx',
    });
  });

test('Lot 34 · bijection entre les 21 contacts de campagne et les fiches ENC', () => {
  assert.equal(encounterIds.length, 21);
  assert.equal(new Set(encounterIds).size, 21);
  assert.deepEqual(encounterIds.map(encounterId).sort(), encounterRecords.map((row) => row.id).sort());
  for (const invalid of ['citadel:boss', 'feros:encounter-3', 'ilos:boss:extra', '__proto__:encounter-2']) {
    assert.throws(() => encounterFixture(invalid), assert.AssertionError);
  }
});

for (const poi of encounterIds) {
  test(encounterId(poi) + ' · ' + poi + ' · composition, IA, défaite, reprise, victoire unique et exploration', () => {
    const review = reviewEncounter(poi);
    assert.ok(review.passed);
    if (poi === 'citadel-finale:boss') assert.equal(review.startShield, ENEMIES['saren-final'].shield);
    checks.push(review);
  });
}

test('Lot 34 · dernière confrontation après persuasion, le bouclier réduit ne se cumule pas à la reprise', () => {
  const profile = structuredClone(ENEMIES['saren-final']);
  const review = reviewEncounter('citadel-finale:boss', { sarenReply: 'appeal' });
  assert.equal(review.startShield, profile.shield / 2);
  assert.deepEqual(ENEMIES['saren-final'], profile);
});
