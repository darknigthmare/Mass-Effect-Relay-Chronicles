import test from 'node:test';
import assert from 'node:assert/strict';
import { closeSync, openSync, readSync } from 'node:fs';
import roster from '../DLC/LesDettesDeNacre/nacre_roster_design.json' with { type: 'json' };
import world from '../DLC/LesDettesDeNacre/nacre-world.json' with { type: 'json' };
import { armaxArchive } from '../src/armax-archive.js';

test('les six collections reprennent les 110 identités de Nacre avec leurs images sélectionnées', () => {
  const groups = armaxArchive();
  assert.deepEqual(groups.map(group => group.id), ['fighters', 'stages', 'enemies', 'bosses', 'props', 'fx']);
  const images = new Set();
  const ids = new Set();
  for (const { id, items } of groups) {
    const source = id === 'fighters' ? roster.fighters : id === 'fx' ? world.projectilesVfx : world[id];
    assert.equal(items.length, source.length);
    for (const entry of items) {
      const expected = source.find(row => row.id === entry.id);
      assert.equal(entry.name, expected.name);
      assert.ok(entry.role && entry.text);
      assert.ok(entry.image.startsWith('assets/armax/lot22/originals/' + id + '/' + expected.id));
      const image = openSync(new URL('../public/' + entry.image, import.meta.url), 'r');
      try {
        const signature = Buffer.alloc(8);
        assert.equal(readSync(image, signature), 8);
        assert.equal(signature.toString('hex'), '89504e470d0a1a0a');
      } finally {
        closeSync(image);
      }
      images.add(entry.image);
      ids.add(entry.id);
    }
  }
  assert.equal(images.size, 110);
  assert.equal(ids.size, 110);
});

test('les conseils utilisent les ouvertures jouables sans révéler les issues de route', () => {
  const groups = armaxArchive();
  const bosses = groups.find(group => group.id === 'bosses').items;
  assert.match(bosses[2].hint, /Contrôle croisé/);
  assert.match(bosses[16].hint, /Capsule de refroidissement/);
  const text = JSON.stringify(groups);
  for (const fighter of roster.fighters) {
    assert.ok(!text.includes(fighter.campaign.ending));
    assert.ok(!text.includes(fighter.campaign.rivalOutcome));
  }
  for (const boss of world.bosses) assert.ok(!text.includes(boss.victory));
});
