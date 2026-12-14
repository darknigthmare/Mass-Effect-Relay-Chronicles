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
  }
}
