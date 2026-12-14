import { getUniverseRecord, getUniverseWork } from './universe-data.js';
import { productionSourceURL } from './continuation-catalogue.js';

// These links identify the segment, not the accuracy of the report. Locators
// are independent of combat, session state and the sorting of the directory.
const issueSources = {
  first: ['RED', 'RED-S-AUTHOR1'],
  complete: ['RED', 'RED-S-COMPLETE'],
  aria: ['INV', 'INV-S-AUTHOR1'],
  invasion: ['INV', 'INV-S-BOOK'],
  joker: ['HWB', 'HWB-S-OMNI2'],
};
const publicNotices = {
  blasto: [
    'Dark Horse · récit numérique du 7 novembre 2012',
    'https://www.darkhorse.com/comics/22-887/mass-effect-blasto-eternity-is-forever-digital-exclusive/',
  ],
  omega: [
    'Dark Horse · Invasion nº 2',
    'https://www.darkhorse.com/comics/17-569/mass-effect-invasion-2-massimo-carnevale-cover/',
  ],
  avernus: [
    'John Jackson Miller · Invasion nº 2',
    'https://farawaypress.com/comics/masseffectinvasion/masseffectinvasion2/',
  ],
};
const locators = new Map([
  [
    'BLA-SC-TIME-REF',
    [
      'Film fictif · confrontation avec Kronus',
      ['BLA-REF-KRONUS', 'BLA-EN-KRONUS-FIGHT'],
      ['blasto'],
      'La notice éditeur situe la mission. Le dispositif et son effet sont rapportés par le wiki.',
    ],
  ],
  [
    'RED-SC-CONTACT-REF',
    [
      'Redemption nº 1 · recherche de Shepard',
      ['RED-REF-FERON'],
      ['first', 'complete'],
      'Le scénariste rattache le duo au nº 1 et l’éditeur confirme leur association. Les circonstances du premier échange restent à vérifier.',
    ],
  ],
  [
    'RED-SC-AFTERLIFE-REF',
    [
      'Redemption · recherche sur Oméga',
      ['RED-ACT-ARIA', 'RED-WRL-OMEGA'],
      ['aria'],
      'Dans ses notes sur Invasion, le scénariste confirme la présence d’Aria dans Redemption. Le lieu de l’entretien et le numéro exact restent à vérifier.',
    ],
  ],
  [
    'CON-SC-NEWS-REF',
    [
      'Conviction · annonce sur Oméga, avant l’incident',
      ['CON-REF-OMEGA', 'CON-REF-ANDERSON'],
      [],
      'Le relevé du récit court situe l’annonce avant l’arrivée d’Anderson. Le contenu exact de la diffusion reste à contrôler.',
    ],
  ],
  [
    'CON-SC-BAR-REF',
    [
      'Conviction · incident au bar d’Oméga',
      ['CON-REF-OMEGA', 'CON-WRL-OMEGA', 'CON-EN-BRAWL'],
      [],
      'Le lieu et l’incident sont repérés ensemble. L’identité des personnes impliquées reste à vérifier.',
    ],
  ],
  [
    'HWB-SC-DECISION-REF',
    [
      'Récit du Free Comic Book Day · décision après l’essai',
      ['HWB-SC-FLIGHT-REF', 'HWB-ACT-ANDERSON', 'HWB-REF-PILOT'],
      ['joker'],
      'La notice du recueil identifie le récit. La décision concernant le pilote relève du compte rendu secondaire.',
    ],
  ],
  [
    'INV-SC-BREACH-REF',
    [
      'Invasion · attaque initiale sur Oméga',
      ['INV-EN-ADJ', 'INV-WRL-OMEGA'],
      ['omega'],
      'Le nº 2 décrit déjà l’attaque en cours. Le transport et le numéro du premier incident restent à vérifier.',
    ],
  ],
  [
    'INV-SC-AVERNUS-REF',
    [
      'Invasion nº 2 · repère d’Avernus',
      ['INV-WRL-AVERNUS'],
      ['avernus'],
      'Le scénariste commente le nom dans ses notes du nº 2. Seul le relevé secondaire associe ce lieu aux Adjutants.',
    ],
  ],
]);
export function libraryMarker(id) {
  const marker = locators.get(id);
  if (!marker) return null;
  const [label, links, notices, limit] = marker;
  const anchors = links
    .map((ref) => getUniverseRecord(ref))
    .map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      nature: r.nature,
      sources: r.sourceIds.map((s) => getUniverseWork(r.catalogWorkId).sources.find((a) => a.id === s)).filter(Boolean),
    }));
  const sources = notices.map((key) => {
    const lookup = issueSources[key];
    if (lookup) return getUniverseWork(lookup[0]).sources.find((s) => s.id === lookup[1]);
    const [title, url] = publicNotices[key];
    return { title, url };
  });
  return { label, limit, anchors, sources };
}
export function renderLibraryMarker(id, esc) {
  const marker = libraryMarker(id);
  if (!marker) return '';
  const citation = (source) => {
    const url = productionSourceURL(source.url);
    return url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a>` : '';
  };
  return `<aside class="ld-cross" data-library-marker="${esc(id)}">
 <h6>${esc(marker.label)}</h6>
 <p>${esc(marker.limit)}</p>
 <p class="small">À vérifier · Le relevé du wiki provient d’extraits indexés. L’exemplaire reste à consulter.</p>
 ${marker.sources.map(citation).join(' · ')}
 <details><summary>Comparer les repères du dossier</summary>
 ${marker.anchors
   .map(
     (a) => `<div data-library-witness="${esc(a.id)}"><b>${esc(a.name)}</b> · ${esc(a.nature)}
 <p>${esc(a.description)}</p>${a.sources.map(citation).join(' · ')}</div>`,
   )
   .join('')}
 </details></aside>`;
}
