import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../docs/content-catalog.json' with { type: 'json' };
import { GEAR_CATALOG, ITEMS } from '../src/loadout.js';
import { newGame } from '../src/state.js';
import { createCustomizationDraft, CUSTOMIZATION_OPTIONS } from '../src/customization.js';
import { CUSTOMIZATION_FIELDS, renderCustomizationScreen } from '../src/customization-ui.js';
import { armorVisualOrigin, visualChangeScope } from '../src/customization-visuals.js';

const suits = GEAR_CATALOG.filter((item) => item.slot === 'armor');
const workshop = (state, draft, customItem) =>
  renderCustomizationScreen(state, {
    customTab: customItem ? 'armor' : 'character',
    customSlot: 'armor',
    customItem,
    customizationDraft: draft,
  });

test('all 16 fitted suit records point to one ME1 reference each across game, catalog and inspector', () => {
  const state = newGame(),
    draft = createCustomizationDraft(state);
  const before = structuredClone({ state, draft });
  assert.equal(suits.length, 16);
  const sources = new Set();
  for (const item of suits) {
    const { episode, catalogId, sourceId } = armorVisualOrigin(item);
    assert.equal(episode, 'ME1');
    sources.add(sourceId);
    const entries = catalog.entries.filter((row) => row.id === catalogId);
    assert.equal(entries.length, 1);
    const [entry] = entries;
    assert.equal(entry.episode, episode);
    assert.equal(entry.gameKey, 'ITEMS.' + item.id);
    assert.equal(entry.name, item.name);
    assert.equal(entry.sourceId, sourceId);
    assert.equal(entry.sourceUrl, item.sourceUrl);
    const source = catalog.sources.filter((row) => row.id === sourceId);
    assert.deepEqual(
      source.map((row) => row.url),
      [item.sourceUrl],
    );
    const html = workshop(state, draft, item.id);
    assert.equal(html.match(/data-armor-source=/g).length, 1);
    assert.ok(html.includes(`data-armor-source="${sourceId}"`));
    assert.match(html, item.armorSpecies === 'human' ? /conserve la silhouette N7/ : /réservé à un équipier/);
  }
  assert.equal(sources.size, 5);
  assert.deepEqual({ state, draft }, before);
});

test('untrusted lookalikes, later episodes, modules and empty slots do not acquire a suit reference', () => {
  const item = ITEMS['onyx-human-i'];
  for (const invalid of [
    null,
    {},
    { ...item },
    { ...item, episode: 'ME3' },
    { ...item, id: 'onyx-human-v' },
    ...GEAR_CATALOG.filter((entry) => entry.slot !== 'armor'),
  ])
    assert.equal(armorVisualOrigin(invalid), null);
  const state = newGame(),
    draft = createCustomizationDraft(state);
  draft.equipment.armor = null;
  assert.doesNotMatch(workshop(state, draft, 'missing'), /data-armor-source/);
});

test('the workshop explains pending changes with the original value until the player reverts them', () => {
  const state = newGame(),
    draft = createCustomizationDraft(state);
  for (const [field, key] of Object.entries(CUSTOMIZATION_FIELDS)) {
    const [section, name] = field.split('.');
    const options = CUSTOMIZATION_OPTIONS[key];
    const before = options.find((o) => o.id === draft.customization[section][name]);
    const after = options.find((o) => o.id !== before.id);
    const render = () => workshop(state, draft, section === 'armor' ? draft.equipment.armor : null);
    draft.customization[section][name] = after.id;
    const html = render();
    assert.ok(html.includes(`data-visual-change="${field}"`));
    assert.ok(html.includes('Actuel · ' + before.label));
    const scope = visualChangeScope(field, before.id, after.id);
    assert.ok(scope && html.includes(scope));
    assert.equal(scope === 'Portrait uniquement', ['face.preset', 'face.eyeColor', 'face.hairStyle'].includes(field));
    draft.customization[section][name] = before.id;
    assert.doesNotMatch(render(), /data-visual-change/);
  }
  assert.deepEqual(draft, createCustomizationDraft(state));
});

test('all helmet transitions tell the player which context will actually change', () => {
  for (const [a, b, label] of [
    ['hidden', 'visible', 'Terrain et combat'],
    ['hidden', 'combat', 'Combat uniquement'],
    ['combat', 'visible', 'Terrain uniquement'],
  ]) {
    assert.equal(visualChangeScope('armor.helmet', a, b), label);
    assert.equal(visualChangeScope('armor.helmet', b, a), label);
    assert.equal(visualChangeScope('armor.helmet', b, b), null);
  }
  assert.equal(visualChangeScope('__proto__', 0, 1), null);
});

test('other episodes keep their own documented references outside the ME1 workshop', async () => {
  const { otherEpisodes } = await import('../scripts/lot30-visuels-checks.mjs');
  assert.deepEqual(otherEpisodes(), { ME2: 7, ME3: 7, MEA: 11 });
});

test('contact shadows win coplanar depth ties on roads without bleeding through higher geometry', async () => {
  const { WorldView } = await import('../src/world.js');
  const { Group } = await import('three');
  const world = Object.assign(Object.create(WorldView.prototype), {
    characters: new Group(),
    _spriteTexture: () => null,
    _groundHeightAt: () => 0,
  });
  let road;
  world._mesh = (geometry) => {
    road = geometry;
  };
  world._road(
    [
      [0, -1],
      [0, 1],
    ],
    3.4,
    null,
    0.005,
  );
  const actor = world._makeActor('wrex', 'wrex');
  const roadY = road.getAttribute('position').getY(0);
  for (const lift of [0, 0.8]) {
    world._groundActor(actor, lift);
    assert.ok(Math.abs(actor.group.position.y + actor.shadow.position.y - roadY) < 1e-6);
  }
  const material = actor.shadow.material;
  assert.equal(material.polygonOffset, true);
  assert.ok(material.polygonOffsetUnits < 0);
  assert.ok(material.polygonOffsetFactor < 0);
  assert.equal(material.depthTest, true);
  assert.equal(material.depthWrite, false);
  assert.equal(actor.body.material.polygonOffset, false);
});
