import { MEDIA_PERIODS } from './continuity-data.js';

// Scope comes from the manifest's work ID and the period registry, never from a
// kind or an ID supplied by the catalogue being checked.
export const comicClaimWorks = Object.freeze(
  MEDIA_PERIODS.filter((work) => ['comic', 'anthology', 'in-universe-fiction'].includes(work.kind)).map(
    (work) => work.id,
  ),
);

const cuts = new Set(['Coupé attesté', 'Concept abandonné']);
const ordinary = new Set(['Établi', 'À vérifier', 'Extrapolation', 'Allégation écartée']);

// Only add a record here after reading the specific primary material. A
// catalogue entry cannot register its own evidence. No claim has been accepted.
const reviews = [];

const filled = (value) => typeof value === 'string' && value.trim().length > 0;
const sameFields = (review, record, keys) => keys.every((key) => filled(review[key]) && review[key] === record[key]);

export function matchesComicReview(book, entry, review) {
  if (!review || review.workId !== book.id || !filled(review.workTitle) || review.workTitle !== book.title)
    return false;
  if (!cuts.has(entry.nature) || (entry.canonLevel !== undefined && entry.canonLevel !== entry.nature)) return false;
  if (!sameFields(review, entry, ['id', 'name', 'nature', 'description']) || !entry.id.startsWith(book.id + '-'))
    return false;
  if (!filled(review.locator) || review.locator !== entry.reference) return false;

  const proof = review.primary;
  if (!proof || !filled(proof.id) || !proof.id.startsWith(book.id + '-')) return false;
  const sources = book.sources.filter((s) => s.id === proof.id);
  if (sources.length !== 1 || !sameFields(proof, sources[0], ['url', 'title', 'kind', 'scope'])) return false;
  if (!URL.canParse(proof.url) || new URL(proof.url).protocol !== 'https:') return false;
  return (
    Array.isArray(entry.sourceIds) &&
    entry.sourceIds.includes(proof.id) &&
    (entry.sourceId === undefined || entry.sourceId === proof.id) &&
    (entry.sourceUrl === undefined || entry.sourceUrl === proof.url)
  );
}

// Flag explicit assertions under a misleading label as well. This small
// vocabulary only covers text exposed in the registry, not editorial intent.
function mentionsCut(value) {
  if (!filled(value)) return false;
  const words = value
    .normalize('NFKD')
    .replace(/[\p{M}\p{Cf}]/gu, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, ' ');
  return /\b(?:scenes? (?:coupees?|supprimees?|retirees?)|concepts? abandonnes?|coupes? attestes?|deleted scenes?|cut content)\b/.test(
    words,
  );
}

export function checkComicClaims(workId, book) {
  if (book.id !== workId) throw new Error('Catalogue de BD incohérent pour ' + workId);
  const rule = workId + '-CNT-NO-CUT';
  const title = MEDIA_PERIODS.find((work) => work.id === workId).title;
  const disclaimer = 'Aucune rumeur de scène coupée n’est intégrée à ' + title.replace(/^Mass Effect: /, '') + '.';
  for (const entry of book.entries) {
    if (typeof entry.id !== 'string' || !entry.id.startsWith(workId + '-'))
      throw new Error('Fiche étrangère à ' + workId + ' : ' + entry.id);
    const policy = entry.id === rule && entry.nature === 'Extrapolation' && entry.description === disclaimer;
    const ambiguous = entry.canonLevel !== undefined && entry.canonLevel !== entry.nature;
    if (
      ordinary.has(entry.nature) &&
      !ambiguous &&
      ![entry.name, policy ? '' : entry.description, entry.reference, entry.conditions, entry.notes].some(mentionsCut)
    )
      continue;
    if (reviews.some((r) => matchesComicReview(book, entry, r))) continue;
    throw new Error('Preuve primaire spécifique requise pour ' + entry.id + ' (' + entry.nature + ').');
  }
}
