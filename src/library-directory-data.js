// Dates belong to the cited publication, never to a fictional event or to a
// Library hardcover. Undocumented dates stay null, even for a related edition.
import { UNIVERSE_RECORDS, getUniverseWork } from './universe-data.js';

export const PUBLICATIONS = Object.freeze({
  RED: [
    '2010-01-06',
    'Fascicule nº 1',
    'RED-S-AUTHOR1',
    'J. J. Miller, scénario · Mac Walters, histoire · Omar Francia, dessin',
    'Daryl Mandryk',
  ],
  EVO: [
    '2011-01-19',
    'Fascicule nº 1',
    'EVO-S-AUTHOR1',
    'J. J. Miller, scénario · Mac Walters, histoire · Omar Francia, dessin',
    'Massimo Carnevale et Joe Quinones',
  ],
  INV: [
    '2011-10-19',
    'Fascicule nº 1',
    'INV-S-AUTHOR1',
    'J. J. Miller, scénario · Mac Walters et J. J. Miller, histoire · Omar Francia, dessin',
    'Massimo Carnevale et Paul Renaud',
  ],
  HOM: ['2012-11-20', 'Recueil numérique, volume 4', 'HOM-S-BOOK', 'Mac Walters, crédit du recueil'],
  INC: ['2015-10-06', 'Duo numérique, Apple Books Grèce', 'INC-S-PAIR', 'Mac Walters, crédit de la notice commune'],
  INQ: ['2015-10-06', 'Duo numérique, Apple Books Grèce', 'INQ-S-PAIR', 'Mac Walters, crédit de la notice commune'],
  CON: [null, 'Récit court, rattachement à vérifier', 'CON-S-INVBOOK', null],
  FOU: ['2014-02-04', 'Recueil numérique, volume 1', 'FOU-S-VOL1', 'Mac Walters, crédit du recueil'],
  HWB: ['2017-02-21', 'Omnibus numérique, volume 2', 'HWB-S-OMNI2', 'Jeremy Barlow, crédit de l’omnibus uniquement'],
  BLA: [
    null,
    'Fascicule, notice bibliographique',
    'BLA-S-BOOK',
    'Mac Walters, auteur · Omar Francia et Michael Atiyeh, illustrations',
  ],
});
for (const value of Object.values(PUBLICATIONS)) Object.freeze(value);

// Only confirmed links are grouped. Repeated suffixes like JACK and GUARDS
// are not identity keys. Local functions, periods and evidence remain separate.
const crossReferences = [
  ['Liara T’Soni', 'RED-ACT-LIARA', 'HOM-ACT-LIARA'],
  ['Aria T’Loak', 'RED-ACT-ARIA', 'INC-ACT-ARIA', 'INV-ACT-ARIA'],
  ['James Vega', 'HOM-ACT-VEGA', 'CON-ACT-VEGA'],
  ['Miranda Lawson', 'RED-ACT-MIRANDA', 'FOU-ACT-MIRANDA'],
  ['David Anderson', 'CON-ACT-ANDERSON', 'HWB-ACT-ANDERSON'],
  ['L’Homme trouble', 'RED-ACT-TIM', 'INV-ACT-TIM', 'FOU-ACT-TIM'],
  ['Oméga', 'RED-WRL-OMEGA', 'INV-WRL-OMEGA', 'INC-WRL-OMEGA', 'CON-WRL-OMEGA', 'HOM-WRL-OMEGA'],
  ['Citadelle', 'FOU-WRL-CITADEL', 'HOM-WRL-CITADEL', 'BLA-WRL-CITADEL', 'INQ-WRL-CITADEL'],
  ['Palaven', 'EVO-WRL-PALAVEN', 'HOM-WRL-PALAVEN'],
  ['Station Arcturus', 'EVO-WRL-ARCTURUS', 'HWB-WRL-ARCTURUS'],
  ['Soleils Bleus', 'RED-EN-SUNS', 'INC-EN-SUNS'],
];
const identities = new Map(crossReferences.flatMap(([label, ...ids]) => ids.map((id) => [id, { id: ids[0], label }])));
export const SHELVES = Object.freeze({
  reading: 'Sommaire et crédits',
  people: 'Personnages et rôles',
  worlds: 'Lieux',
  enemies: 'Adversaires',
  powers: 'Pouvoirs et hypothèses',
  lore: 'Repères et commentaires',
  dialogues: 'Dialogues proposés',
});

const roleLabels = {
  characters: 'Personnage',
  npcs: 'Interlocuteur',
  worlds: 'Lieu',
  enemies: 'Profil local',
  powers: 'Mécanique proposée',
  lore: 'Repère documentaire',
  dialogues: 'Adaptation de dialogue',
};
function source(id, work) {
  const match = work.sources.find((s) => s.id === id);
  if (!match) return null;
  return { id, title: match.title, url: match.url };
}
function describe(record, owner) {
  const work = getUniverseWork(owner.id);
  const keys = record.availability.filter((row) => row.mediaId === owner.id).flatMap((row) => row.periodIds);
  const periods = work.periods
    .filter((p) => keys.includes(p.id))
    .map((p) => ({ id: p.id, label: p.label, uncertainty: p.uncertainty }));
  const sources = record.sourceIds.map((id) => source(id, work)).filter(Boolean);
  return {
    id: record.id,
    ownerId: owner.id,
    title: owner.title,
    volume: owner.volume,
    role: roleLabels[record.category],
    category: record.category,
    name: record.name,
    nature: record.nature,
    description: record.description,
    reference: record.reference,
    sources,
    periods,
    documentaryOnly: owner.documentaryOnly,
    context:
      !periods.length && work.periods.length && !owner.documentaryOnly
        ? 'Cadre du récit · ' +
          (work.periods.length === 1 || record.id === 'EVO-SC-MONOLITH-REF'
            ? work.periods[0].label
            : work.periods.length + ' segments, voir le dossier')
        : '',
    periodNote: periods.length
      ? ''
      : owner.documentaryOnly
        ? 'Hors chronologie de campagne'
        : 'Période de la fiche à vérifier · ' + record.reference,
  };
}
const records = UNIVERSE_RECORDS.filter(
  (r) => Object.hasOwn(PUBLICATIONS, r.catalogWorkId) && Object.hasOwn(roleLabels, r.category),
);
export function buildLibraryDirectory(index, filters = {}) {
  const volume = ['1', '2'].includes(filters.volume) ? filters.volume : 'all';
  const section = Object.hasOwn(SHELVES, filters.section) ? filters.section : 'reading';
  const order = section === 'reading' && filters.order === 'publication' ? 'publication' : 'volume';
  const nature =
    section !== 'reading' && ['Établi', 'À vérifier', 'Extrapolation'].includes(filters.nature)
      ? filters.nature
      : 'all';
  const works = index.volumes
    .filter((v) => volume === 'all' || String(v.number) === volume)
    .flatMap((v) =>
      v.works.map((work) => ({ ...work, volume: v.number, bonuses: v.bonuses, binding: v.format, isbn: v.isbn })),
    );
  const owners = new Map(works.map((work) => [work.id, work]));
  const list = [];
  if (section === 'reading') {
    for (const owner of works) {
      const [date, format, key, credit, cover] = PUBLICATIONS[owner.id];
      list.push({
        id: owner.id,
        label: owner.title,
        owner,
        date,
        format,
        credit,
        cover,
        source: source(key, getUniverseWork(owner.id)),
      });
    }
    // Stable sort retains the original order for undated issues and shared releases.
    if (order === 'publication') list.sort((a, b) => (a.date ?? 'z').localeCompare(b.date ?? 'z'));
  } else {
    const grouped = new Map();
    for (const record of records) {
      if (!owners.has(record.catalogWorkId) || (nature !== 'all' && record.nature !== nature)) continue;
      if (section === 'people' ? !['characters', 'npcs'].includes(record.category) : section !== record.category)
        continue;
      const group = identities.get(record.id) ?? { id: record.id, label: record.name };
      if (!grouped.has(group.id)) grouped.set(group.id, { ...group, entries: [] });
      grouped.get(group.id).entries.push(describe(record, owners.get(record.catalogWorkId)));
    }
    list.push(...grouped.values());
    list.sort((a, b) => b.entries.length - a.entries.length || a.label.localeCompare(b.label, 'fr'));
  }
  const selected = list.find((item) => item.id === filters.item) ?? list[0] ?? null;
  return { volume, section, order, nature, list, selected };
}
