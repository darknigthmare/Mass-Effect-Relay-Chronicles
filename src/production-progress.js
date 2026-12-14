// Production counts are independent of campaign saves and runtime availability.
export const PRODUCTION_STATUSES = Object.freeze(['Défini', 'Prototype', 'Intégré', 'Validé']);
export const PRODUCTION_PRIORITIES = Object.freeze(['P0', 'P1', 'P2']);
export const PRODUCTION_CATEGORIES = Object.freeze({
  main_quests: 'Quêtes principales',
  side_quests: 'Quêtes secondaires',
  choices: 'Choix',
  dialogues: 'Dialogues',
  cinematics: 'Cinématiques',
  lore: 'Connaissances',
  links: 'Liens',
  continuity: 'Continuité',
  trilogy: 'Trilogie',
  characters: 'Personnages',
  npcs: 'Personnages secondaires',
  enemies: 'Adversaires',
  ally_moves: 'Actions alliées',
  enemy_moves: 'Actions adverses',
  powers: 'Pouvoirs',
  weapons: 'Armes',
  equipment: 'Équipement',
  worlds: 'Mondes',
  zones: 'Zones',
  scenery: 'Décors',
  props: 'Accessoires',
  sprites: 'Sprites',
  animations: 'Animations',
  vfx: 'Effets visuels',
  audio: 'Audio',
  systems: 'Systèmes',
  qa: 'Contrôles qualité',
});

export function countProduction(records) {
  const statuses = Object.fromEntries(PRODUCTION_STATUSES.map((key) => [key, 0]));
  const priorities = Object.fromEntries(PRODUCTION_PRIORITIES.map((key) => [key, { total: 0, validated: 0, open: 0 }]));
  for (const { id, status, priority, category } of records) {
    if (
      !Object.hasOwn(statuses, status) ||
      !Object.hasOwn(priorities, priority) ||
      !Object.hasOwn(PRODUCTION_CATEGORIES, category)
    ) {
      throw new Error(`Classification de production inconnue pour ${id} (${status}, ${priority}, ${category}).`);
    }
    statuses[status]++;
    priorities[priority].total++;
    priorities[priority][status === 'Validé' ? 'validated' : 'open']++;
  }
  const validated = statuses['Validé'];
  return { total: records.length, validated, open: records.length - validated, statuses, priorities };
}

// Keep the entire scope in the denominator when narrowing results to a status.
export function productionRate({ validated, total }) {
  if (!total) return '—';
  if (validated && validated * 1000 < total) return '< 0,1 %';
  if (validated < total && validated * 1000 > total * 999) return '> 99,9 %';
  return ((100 * validated) / total).toFixed(1).replace('.', ',') + ' %';
}

export function productionBreakdown(records, works) {
  function group(key, labels) {
    const buckets = new Map(labels.map(([id]) => [id, []]));
    for (const record of records) {
      const bucket = buckets.get(record[key]);
      if (!bucket) throw new Error(`Groupe inconnu pour ${record.id} (${key}).`);
      bucket.push(record);
    }
    return labels.map(([id, title]) => ({ id, title, ...countProduction(buckets.get(id)) }));
  }
  return {
    overall: countProduction(records),
    byCatalogue: group(
      'catalogWorkId',
      works.map(({ id, title }) => [id, title]),
    ),
    byCategory: group('category', Object.entries(PRODUCTION_CATEGORIES)),
  };
}
