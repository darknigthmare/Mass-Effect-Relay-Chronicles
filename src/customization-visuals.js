import { ITEMS } from './loadout.js';

// These references identify an equipment family, never the painted sprite.
// New lines stay unclassified until their own episode and source have been checked.
const sourceIds = new Map(
  [
    ['Onyx', 'ME1-GEAR-ONYX-ARMOR'],
    ['Phoenix', 'ME1-GEAR-PHOENIX-ARMOR'],
    ['Colossus', 'ME1-GEAR-COLOSSUS-ARMOR'],
    ['Predator_L/M/H', 'ME1-GEAR-H-ARMOR'],
    ['Liberator', 'ME1-GEAR-LIBERATOR-ARMOR'],
  ].map(([page, id]) => [`https://masseffect.fandom.com/wiki/${page}_Armor`, id]),
);

export function armorVisualOrigin(item) {
  if (item?.kind !== 'armor' || item.slot !== 'armor' || ITEMS[item.id] !== item) return null;
  const sourceId = sourceIds.get(item.sourceUrl);
  if (!sourceId || (item.episode && item.episode !== 'ME1')) return null;
  return { episode: 'ME1', sourceId, catalogId: `GEAR-${item.id}` };
}

const scopes = {
  'face.preset': 'Portrait et zones visibles en jeu',
  'face.eyeColor': 'Portrait et zones visibles en jeu',
  'face.hairStyle': 'Portrait et zones visibles en jeu',
  'face.skinTone': 'Portrait et zones visibles en jeu',
  'face.hairColor': 'Portrait et zones visibles en jeu',
  'armor.primary': 'Tenue en jeu',
  'armor.secondary': 'Tenue en jeu',
  'armor.accent': 'Tenue en jeu',
  'armor.pattern': 'Tenue en jeu',
  'armor.finish': 'Tenue en jeu',
};

export function visualChangeScope(field, before, after) {
  if (before === after) return null;
  if (field === 'armor.helmet') {
    // Compare visibility rather than the label. Visible → combat changes
    // exploration only, hidden → combat changes battle only.
    if (before === 'hidden' || after === 'hidden') {
      return before === 'visible' || after === 'visible' ? 'Terrain et combat' : 'Combat uniquement';
    }
    return 'Terrain uniquement';
  }
  return Object.hasOwn(scopes, field) ? scopes[field] : null;
}
