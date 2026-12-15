import { getUniverseRecord, getUniverseWork } from './universe-data.js';
import { productionSourceURL } from './continuation-catalogue.js';

// These links identify the segment, not the accuracy of the report. Locators
// are independent of combat, session state and the sorting of the directory.
const issueSources = {
  first: ['RED', 'RED-S-AUTHOR1'],
  second: ['RED', 'RED-S-AUTHOR2'],
  third: ['RED', 'RED-S-AUTHOR3'],
  complete: ['RED', 'RED-S-COMPLETE'],
  aria: ['INV', 'INV-S-AUTHOR1'],
  invasion: ['INV', 'INV-S-BOOK'],
  joker: ['HWB', 'HWB-S-OMNI2'],
  incursion: ['INC', 'INC-S-PAIR'],
  inquisition: ['INQ', 'INQ-S-PAIR'],
};
const publicNotices = {
  shuttle: [
    'Mass Effect Wiki · Invectus, extrait indexé par Yahoo! Japon',
    'https://search.yahoo.co.jp/search?p=%22Invectus%22%20%22Joker%22%20%22shuttle%22',
  ],
  escape: [
    'Mass Effect Wiki · récit de Blasto, extrait indexé par Yahoo! Japon',
    'https://search.yahoo.co.jp/search?p=%22Kronus%22%20%22Blasto%22%20%22escape%22',
  ],
  ashe: [
    'Mass Effect Wiki · Raymond Ashe, extrait indexé par Yahoo! Japon',
    'https://search.yahoo.co.jp/search?p=%22Ashe%22%20%22Aria%22%20%22Adjutant%22%20Mass%20Effect',
  ],
  tazzik: [
    'TheGamer · Jerrad Wyche, rubrique 4 sur Tazzik',
    'https://www.thegamer.com/mass-effect-legendary-edition-best-memorable-salarian-characters/',
  ],
  trilogy: [
    'Mass Effect Universe · dossier des comics de la trilogie',
    'https://masseffectuniverse.fr/univers/comics-saga-shepard/',
  ],
  bailey: [
    'CBR · Jennifer Melzer, portrait de Bailey',
    'https://www.cbr.com/mass-effect-bailey-true-hero/',
  ],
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
    'BLA-SC-ESCAPE-REF',
    [
      'Film fictif · sortie de l’installation',
      ['BLA-REF-SCOPE', 'BLA-ACT-CERULEAN', 'BLA-EN-GUARDS'],
      ['escape'],
      'L’extrait du résumé de film situe la fuite de Blasto et Cerulean Star. Le déroulement exact de cette fin fictive reste à vérifier.',
    ],
  ],
  [
    'HWB-SC-ARRIVAL-REF',
    [
      'He Who Laughs Best · navette avant le vol d’essai',
      ['HWB-ACT-INVECTUS', 'HWB-SC-FLIGHT-REF'],
      ['shuttle'],
      'L’extrait sur Invectus situe Joker aux commandes de la navette avant l’essai du Normandy. Le détail du trajet reste à vérifier.',
    ],
  ],
  [
    'INV-SC-TRAP-REF',
    [
      'Invasion · piège au club Afterlife',
      ['INV-ACT-ASHE', 'INV-WRL-AFTERLIFE', 'INV-EN-ADJ'],
      ['ashe'],
      'L’extrait sur Ashe situe l’Adjutant au club, face à Aria. Le numéro et la chronologie du piège restent à vérifier.',
    ],
  ],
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
    'RED-SC-DOCKS-REF',
    [
      'Redemption · départ de Tazzik d’Oméga',
      ['RED-ACT-TAZZIK', 'RED-WRL-OMEGA', 'RED-WRL-ALINGON'],
      ['tazzik', 'second', 'third'],
      'TheGamer situe le départ de Tazzik avec la dépouille de Shepard. Le scénariste cite Tazzik au nº 2 et le trajet vers la base au nº 3. Le quai et le numéro du transfert restent à vérifier.',
    ],
  ],
  [
    'INC-SC-CHECK-REF',
    [
      'Incursion · intervention d’Aria sur Oméga',
      ['INC-REF-SCOPE', 'INC-ACT-GUARDS'],
      ['incursion', 'trilogy'],
      'La notice situe Aria face aux Récolteurs. Le relevé secondaire signale ses gardes. Le motif du premier contrôle reste à vérifier.',
    ],
  ],
  [
    'INC-SC-RAID-REF',
    [
      'Incursion · intervention auprès des captifs humains',
      ['INC-REF-SCOPE', 'INC-EN-SUNS'],
      ['incursion', 'trilogy'],
      'Le dossier francophone évoque les captifs et les Récolteurs. Seul le relevé du wiki attribue la transaction aux Soleils bleus.',
    ],
  ],
  [
    'INC-SC-REPORT-REF',
    [
      'Incursion · données sur les populations humaines',
      ['INC-REF-INTEL', 'INC-REF-SCOPE'],
      ['incursion'],
      'L’éditeur situe l’attaque. Le document de population provient du relevé secondaire. Le moment et les conditions de sa remise restent à vérifier.',
    ],
  ],
  [
    'INQ-SC-BRIEF-REF',
    [
      'Inquisition · mission confiée par Udina',
      ['INQ-REF-SCOPE', 'INQ-ACT-UDINA'],
      ['inquisition', 'bailey'],
      'La notice situe l’enquête à la Citadelle. CBR relie Udina, Bailey et Pallin. La teneur exacte des accusations reste à vérifier.',
    ],
  ],
  [
    'INQ-SC-OFFICE-REF',
    [
      'Inquisition · confrontation avec Pallin',
      ['INQ-ACT-PALLIN', 'INQ-REF-DOUBT'],
      ['inquisition', 'bailey'],
      'CBR identifie la cible de l’enquête. Le relevé du wiki situe la confrontation. Le lieu précis et le sort des autres agents restent à vérifier.',
    ],
  ],
  [
    'INQ-SC-REPORT-REF',
    [
      'Inquisition · bilan de l’enquête et promotion',
      ['INQ-REF-DOUBT', 'INQ-REF-PROMOTION'],
      ['inquisition', 'bailey'],
      'CBR situe la promotion après l’enquête. Les doutes de Bailey viennent du relevé secondaire. Le détail du rapport reste à vérifier.',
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
    'INV-SC-ALLIANCE-REF',
    [
      'Invasion · aide de Petrovsky pendant la défense d’Oméga',
      ['INV-ACT-ARIA', 'INV-ACT-PETROVSKY', 'INV-EN-ADJ'],
      ['trilogy', 'avernus'],
      'Le dossier francophone situe l’aide de Petrovsky à Aria. Le scénariste les réunit au nº 2. Le numéro et les termes de l’accord restent à vérifier.',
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
