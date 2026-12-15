// Each locator describes the piece actually available to the project. A wiki
// index is a lead only. The article or public notice is not the work itself.
function lead(source, missing) {
  return { source, nature: 'À vérifier', label: 'Piste à vérifier', limit: missing };
}

function concept(source, label, locator, limit) {
  return { source, nature: 'Concept abandonné', label, locator, limit };
}

export const cutCases = {
  CALESTON: lead(
    'CUT-CALESTON',
    'Il manque un plan daté de Throw Down. Les lieux des jeux suivants ne suffisent pas à restituer ce site.',
  ),
  MISERY: lead(
    'CUT-ME1',
    'Il manque un plan attribué à Misery. On ignore comment cet avant-poste aurait été organisé.',
  ),
  GLOBAL1: lead('CUT-ME1', 'Aucun journal de mission contrôlé ne précise le sort des sujets biotiques.'),
  GLOBAL2: lead('CUT-ME1', 'Le rôle du système automatisé reste à retrouver dans un document de mission.'),
  GLOBAL3: lead('CUT-ME1', 'Les parties au conflit et les issues de la médiation restent à documenter.'),
  REFINERY: lead('CUT-CALESTON', 'Le nombre de réparations et leur ordre ne sont étayés par aucun plan contrôlé.'),
  GANGS: lead(
    'CUT-CALESTON',
    'Il manque un déroulé attribué à cette enquête. La composition des groupes reste incertaine.',
  ),
  MARS: lead(
    'CUT-ME1',
    'Cette piste de DLC pour ME1 est distincte de la mission de Mars publiée dans ME3. Son plan reste inconnu.',
  ),
  BRAIN: lead('CUT-ME1', 'La place de Cerberus dans ce projet de DLC reste à établir sur une version datée.'),
  CORP: lead('CUT-ME1', 'Un nom de travail ne renseigne ni sur les sociétés en cause ni sur le déroulé de la mission.'),
  X57: lead('CUT-ME1', 'Il manque une version antérieure datée pour comparer ses objectifs avec ceux du DLC publié.'),
  INTERRUPT: lead('CUT-ME1', 'On ne connaît ni les commandes ni la fenêtre de réponse de cet essai de dialogue.'),
  ROUT: lead('CUT-ME1', 'Aucune définition de talent contrôlée ne confirme un effet sur le moral.'),
  CAMO: lead('CUT-ME1', 'La durée et les effets du camouflage restent à vérifier sur une version de ME1.'),
  LILITH: lead(
    'CUT-ME2',
    'Aucune séquence contrôlée ne précise quelles actions civiles auraient été jouables à Horizon.',
  ),
  CHANDANA: lead(
    'CUT-ME2',
    'Il manque un document de rencontre ou une séquence datée. Les phases du combat restent inconnues.',
  ),
  KASUMI: lead(
    'CUT-ME2',
    'Il manque un tracé daté du recrutement sur Illium. Le passage par les toits reste hypothétique.',
  ),
  ZAEED: lead('CUT-ME2', 'Le lieu exact de la rencontre sur Korlus et le trajet d’extraction restent à documenter.'),
  NIKET: lead(
    'CUT-ME2',
    'Il manque une branche de dialogue datée et ses conditions. Une réplique isolée ne prouverait pas une issue jouable.',
  ),
  LEGION: lead('CUT-LEGION', 'Des réactions isolées ne suffiraient pas à établir un ordre de recrutement jouable.'),
  MORDINGRUNT: lead(
    'CUT-ME2',
    'Il manque une scène attribuable à une version précise. Les paroles et les conséquences restent inconnues.',
  ),
  MAKO: lead(
    'CUT-ME2',
    'La présence d’un véhicule dans un inventaire ne prouverait pas une phase de conduite jouable.',
  ),
  JACK: concept(
    'CUT-JACK',
    'Intention rapportée',
    'GameSpot · Ty Galiz-Rowe, 22 janvier 2021 · passage sur Brian Kindregan et la conception de la romance.',
    'Le témoignage rapporté décrit une orientation envisagée. Il ne permet pas de restituer une branche complète.',
  ),
  DARK: concept(
    'CUT-DARK',
    'Idée de scénario',
    'PC Gamer · Phil Savage, 20 juin 2013 · passage sur l’entretien de Drew Karpyshyn avec VGS.',
    'L’auteur évoque une piste encore peu développée. Aucune fin achevée ne peut en être déduite.',
  ),
  TIM: concept(
    'CUT-FINAL',
    'Combat abandonné',
    'The Final Hours · notice publique de Geoff Keighley, quatrième élément de la liste des révélations.',
    'La notice mentionne un combat abandonné. Elle ne détaille ni ses phases ni ses règles.',
  ),
  TEAM: concept(
    'CUT-FINAL',
    'Prototype inachevé',
    'The Final Hours · notice publique de Geoff Keighley, deuxième élément de la liste des révélations.',
    'La notice mentionne un prototype en vue subjective. Ses cartes et ses règles restent hors du périmètre vérifié.',
  ),
  ANDERSON: lead(
    'CUT-ANDERSON',
    'Il manque la vidéo originale du chapitre 10. La transcription ne permet pas de dater les coupes au montage.',
  ),
  PINNACLE: {
    source: 'CUT-PINNACLE',
    nature: 'Établi',
    label: 'Différence entre éditions',
    locator: 'GameSpot · Steve Watts, 3 février 2021 · entretien avec Mac Walters, passage sur les données corrompues.',
    limit:
      'Le DLC est sorti dans l’édition d’origine. Son absence du remaster ne permet pas de le classer parmi les prototypes abandonnés.',
  },
  ARK: {
    source: 'CUT-ARK',
    nature: 'Établi',
    label: 'Référence historique',
    limit:
      'Le dossier cite la fin du suivi solo en 2017. Il ne permet pas de conclure à l’existence d’un DLC jouable consacré à l’arche.',
  },
  INDOC: {
    source: 'CUT-INDOC',
    nature: 'Allégation écartée',
    label: 'Théorie de fans',
    locator: 'GamesRadar+ · Jack Webb, 12 février 2021 · passage rapportant la réponse de Chris Hepler.',
    limit: 'Le témoignage attribue cette lecture aux fans. Elle est exclue de la liste des fins coupées attestées.',
  },
  ME4: {
    source: 'CUT-STOP',
    nature: 'Établi',
    label: 'Classement contesté',
    limit:
      'La mention « Établi » appartient au catalogue historique. Le dossier ME4 laisse cette annonce à vérifier. Aucun scénario ni contenu inédit ne peut en être déduit.',
  },
};

export function cutSourceNote(source) {
  if (source.id === 'CUT-ARK')
    return 'Le lien de 2017 redirige vers un autre communiqué. La page d’origine reste à retrouver.';
  if (source.id === 'CUT-STOP') return 'Le dossier ME4 conserve cette mention à vérifier, hors continuité.';
  if (source.kind === 'Wiki indexé' || source.kind === 'Transcription wiki')
    return 'Source secondaire. La page était inaccessible lors du dernier contrôle.';
  return '';
}

function caseInfo(id) {
  const key = id.replace(/^CUT-(?:CASE|QA)-/, '');
  return Object.hasOwn(cutCases, key) ? cutCases[key] : null;
}

export function cutSearchTerms(record) {
  if (record.catalogWorkId !== 'CUT') return '';
  const info = caseInfo(record.id);
  return [record.nature, record.proposal, info?.label, info?.locator, info?.limit].join(' ');
}

export function cutVersion() {
  return `<p class="cut-version" data-cut-version>
    <strong>Campagne de référence · ME1</strong>
    <span>Consultation seule. Aucune variante active. Les propositions du projet sont hors de l’histoire publiée.</span>
  </p>`;
}

export function renderCutArchive(work, record, getRecord, sourceURL, esc) {
  if (work.id !== 'CUT') return '';
  const info = caseInfo(record.id);
  if (!info) return cutVersion();
  const claim = record.category === 'qa' ? getRecord(record.dependencies[0]) : record;
  const source = work.sources.find((item) => item.id === info.source);
  if (!claim || !source || claim.sourceIds[0] !== info.source || !claim.proposal) return cutVersion();
  const url = sourceURL(source.url);
  const locator = info.locator || cutSourceNote(source);
  return `<section class="cut-archive" data-cut-case="${esc(claim.id)}" aria-label="Lecture du dossier">
    ${cutVersion()}
    <div class="cut-evidence">
      <h4 data-cut-label>${esc(info.label)}</h4>
      <p data-cut-limit>${esc(info.limit)}</p>
      ${url ? `<a data-cut-citation href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a>` : ''}
      <p data-cut-locator>${esc(locator)}</p>
    </div>
    <div class="cut-proposal">
      <h4>Proposition du projet · non officielle</h4>
      <p data-cut-proposal>${esc(claim.proposal)}</p>
    </div>
  </section>`;
}
