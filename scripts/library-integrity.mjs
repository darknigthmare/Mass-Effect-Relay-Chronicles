import { getEntryContinuity } from '../src/continuity-data.js';

// Five bibliographic statements are established. They describe what a specific
// notice announced, never what a particular copy contains. Keep this review
// outside the incoming catalogue so a record cannot approve its own changes.
const reviewNote = 'Consulté le 22 octobre 2026; les faits sont paraphrasés brièvement.';
const spring2015 = {
  id: 'LIB-S-CAT2015',
  title: 'Random House — catalogue Dark Horse, printemps 2015',
  url: 'https://edelweiss-assets.abovethetreeline.com/RH/uploads/RHBlueClientSpring15.pdf',
  scope: 'Page PDF 103 (index 102) : Library Edition Volume 2, ISBN 9781616556365, annotations et Foundation.',
  kind: 'source officielle — catalogue distributeur',
};
const page103 = 'Catalogue Random House printemps 2015, page PDF 103 (index 102)';
const separateEdition =
  'Correspondance éditoriale seulement; aucune progression narrative ni récompense de campagne déclenchée.';
const notices = new Map([
  [
    'LIB-REF-VOL2',
    {
      name: 'Volume 2 dans le catalogue officiel',
      description:
        'Le catalogue officiel 2015 annonce Library Edition Volume 2, ISBN 9781616556365, Foundation et annotations.',
      conditions: 'Vérifier toute précision non contenue dans cette notice avant de la déclarer canon.',
      reference: page103,
      source: spring2015,
    },
  ],
  [
    'LIB-BONUS-ANNOTATIONS',
    {
      name: 'Annotations des créateurs',
      description: 'Le catalogue officiel de 2015 annonce des annotations de créateurs pour le volume 2.',
      conditions: 'Aucun bonus complet reproduit ou livré dans ce catalogue.',
      reference: page103,
      source: spring2015,
    },
  ],
  [
    'LIB-EDITION-OMNI1',
    {
      name: 'Omnibus 1 : édition distincte',
      description: 'La notice officielle Omnibus 1 rassemble les quatre premiers arcs.',
      conditions: separateEdition,
      reference: 'Notice Dark Horse / Penguin Random House Omnibus 1',
      source: {
        id: 'LIB-S-OMNI1',
        title: 'Dark Horse — Omnibus Volume 1',
        url: 'https://www.penguinrandomhouse.com/books/552808/mass-effect-omnibus-volume-1-by-various/',
        scope: 'Quatre premiers arcs; édition distincte du hardcover.',
        kind: 'source officielle — notice Dark Horse via Penguin Random House',
      },
    },
  ],
  [
    'LIB-EDITION-OMNI2',
    {
      name: 'Omnibus 2 : récits annoncés',
      description: 'La notice officielle Omnibus 2 réunit Foundation #1–13, Blasto et le récit FCBD.',
      conditions: separateEdition,
      reference: 'Notice Dark Horse / Penguin Random House Omnibus 2',
      source: {
        id: 'LIB-S-OMNI2',
        title: 'Dark Horse — Mass Effect Omnibus Volume 2',
        url: 'https://www.penguinrandomhouse.com/books/556082/mass-effect-omnibus-volume-2-by-jeremy-barlow/',
        scope: 'Foundation #1–13, Blasto et He Who Laughs Best rassemblés.',
        kind: 'source officielle — notice Dark Horse via Penguin Random House',
      },
    },
  ],
  [
    'LIB-EDITION-COMPLETE',
    {
      name: 'The Complete Comics : collection séparée',
      description: 'Dark Horse Digital présente The Complete Comics comme une autre compilation incluant Discovery.',
      conditions: separateEdition,
      reference: 'Notice officielle The Complete Comics',
      source: {
        id: 'LIB-S-COMPLETE',
        title: 'Dark Horse Digital — The Complete Comics',
        url: 'https://digital.darkhorse.com/books/7bcdbde713b746338287bb0d74350bac/mass-effect-the-complete-comics',
        scope: 'Prémisses, personnages centraux et compilation; ne remplace pas les numéros individuels.',
        kind: 'source officielle — éditeur',
      },
    },
  ],
]);

function matchesNotice(book, entry) {
  const reviewed = notices.get(entry.id);
  if (!reviewed || book.id !== 'LIB' || book.title !== 'Mass Effect Library Edition') return false;
  if (entry.nature !== 'Établi' || (entry.canonLevel !== undefined && entry.canonLevel !== 'Établi')) return false;
  if (['name', 'description', 'conditions', 'reference'].some((key) => entry[key] !== reviewed[key])) return false;
  const { source } = reviewed;
  if (!Array.isArray(entry.sourceIds) || entry.sourceIds.length !== 1 || entry.sourceIds[0] !== source.id) return false;
  if (entry.sourceId !== undefined && entry.sourceId !== source.id) return false;
  if (entry.sourceUrl !== undefined && entry.sourceUrl !== source.url) return false;
  const matches = book.sources.filter((s) => s.id === source.id);
  return (
    matches.length === 1 &&
    matches[0].note === reviewNote &&
    Object.entries(source).every(([field, value]) => matches[0][field] === value)
  );
}

// A reviewed claim is keyed to its exact wording, locator and primary source.
// No lost scene or abandoned concept has primary documentation in this edition.
// Add a review here only after inspecting that primary source. A generic book
// listing, a cover or a field in the incoming catalog is insufficient.
const reviewedClaims = new Map();

export function checkLibraryClaims(book) {
  for (const entry of book.entries) {
    for (const nature of new Set([entry.nature, entry.canonLevel])) {
      if (!['Coupé attesté', 'Concept abandonné'].includes(nature)) continue;
      const proof = reviewedClaims.get(entry.id);
      const source = proof && book.sources.find((s) => s.id === proof.sourceId);
      if (
        !proof ||
        proof.nature !== nature ||
        !source ||
        !proof.url?.startsWith('https://') ||
        source.url !== proof.url ||
        ![entry.sourceId, ...(entry.sourceIds || [])].includes(source.id) ||
        !proof.locator?.trim() ||
        entry.reference !== proof.locator ||
        entry.description !== proof.description
      )
        throw new Error('Preuve primaire spécifique requise pour ' + entry.id + ' (' + nature + ').');
    }
    // The runtime also treats the legacy canonLevel « Confirmé » as a fact.
    if (getEntryContinuity('LIB', entry).fact || ['Établi', 'Confirmé'].includes(entry.canonLevel)) {
      if (!matchesNotice(book, entry)) throw new Error('Notice éditoriale vérifiée requise pour ' + entry.id + '.');
    }
  }
}
