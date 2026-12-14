// Original campaign dialogue. Keep the bridge receipts independent of the
// player's private notes, durable chapter decisions and exploration banter.
import { CREW } from './game-data.js';
import { getVirmireConsequence } from './completion-narrative.js';
import { virmireReport } from './resolve-virmire.js';

const campaign = (state) =>
  state &&
  Array.isArray(state.completed) &&
  Array.isArray(state.lost) &&
  Array.isArray(state.recruited) &&
  Array.isArray(state.party) &&
  (!Object.hasOwn(state, 'context') ||
    (state.context?.mediaId === 'ME1' &&
      state.context?.periodId === 'me1' &&
      (!Object.hasOwn(state.context, 'galaxy') || state.context.galaxy === 'milky-way'))) &&
  (!Object.hasOwn(state, 'mediaId') || state.mediaId === 'ME1') &&
  (!Object.hasOwn(state, 'periodId') || state.periodId === 'me1');
const done = (state, id) => state.completed.includes(id);
const exact = (value, keys) =>
  value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.keys(value).length === keys.length &&
  keys.every((key) => Object.hasOwn(value, key));
const investigations = ['therum', 'feros', 'noveria'];
const chapter = (state) => state.completed.at(-1);
const afterVirmire = (state) => {
  const loss = getVirmireConsequence(state);
  return loss &&
    !state.lost.includes(loss.survivor) &&
    !state.party.includes(loss.lost) &&
    state.flags?.spectre === true &&
    investigations.filter((z) => done(state, z)).length >= 2
    ? loss
    : null;
};

// The news desk never discloses the commando's classified findings. The
// reply is spoken by a present squad member, or Shepard when travelling solo.
const news = {
  'eden-prime': [
    'Eden Prime. Les premiers convois de secours ont accosté.',
    'Je vais demander la liste des familles évacuées.',
  ],
  citadel: [
    'Le Conseil confie une mission à son premier Spectre humain.',
    'La discrétion va nous demander quelques efforts.',
  ],
  therum: [
    'Thérum. La compagnie minière attend toujours une expertise du site.',
    'J’espère que les équipes de relève auront un guide.',
  ],
  feros: ['Féros. Les lignes civiles de la colonie restent perturbées.', 'Les familles guettent chaque message.'],
  noveria: [
    'Novéria. Les transports de passagers reprennent à Port Hanshan.',
    'Ces gens ont dû passer la nuit au terminal.',
  ],
  virmire: ['Les noms des militaires tombés en service seront lus ce soir.', 'Gardons une place pour le commando.'],
};
const remembrance = {
  together: 'Retrouvons-nous au mess pour en parler.',
  letter: 'Écrivons à la famille, si vous le souhaitez.',
};
const requests = {
  support: 'Demander une escorte pour poursuivre la mission.',
  objection: 'Contester le classement du rapport sur Sovereign.',
};

export const createShipDispatch = () => ({ version: 1, bulletins: [], memorial: null, reports: [] });

function ordered(values, state, allowed) {
  let last = -1;
  for (const value of values) {
    const index = state.completed.indexOf(value);
    if (index <= last || !allowed(value, index)) return false;
    last = index;
  }
  return true;
}

export function normalizeShipDispatch(raw, state) {
  if (raw === undefined) return createShipDispatch();
  if (
    !campaign(state) ||
    !exact(raw, ['version', 'bulletins', 'memorial', 'reports']) ||
    raw.version !== 1 ||
    !Array.isArray(raw.bulletins) ||
    raw.bulletins.length > Object.keys(news).length ||
    !Array.isArray(raw.reports) ||
    raw.reports.length > 2
  )
    return null;
  if (
    raw.bulletins.length &&
    (!state.story?.visitedZones?.includes('citadel') || !ordered(raw.bulletins, state, (id) => Object.hasOwn(news, id)))
  )
    return null;
  if (raw.memorial !== null || raw.reports.length) {
    const loss = afterVirmire(state);
    if (!loss) return null;
    if (
      raw.memorial !== null &&
      (!exact(raw.memorial, ['survivor', 'reply']) ||
        raw.memorial.survivor !== loss.survivor ||
        typeof raw.memorial.reply !== 'string' ||
        !Object.hasOwn(remembrance, raw.memorial.reply))
    )
      return null;
    if (
      raw.reports.some(
        (r) =>
          !exact(r, ['chapter', 'request']) || typeof r.request !== 'string' || !Object.hasOwn(requests, r.request),
      )
    )
      return null;
    if (
      !ordered(
        raw.reports.map((r) => r.chapter),
        state,
        (id, index) => index >= state.completed.indexOf('virmire') && (id === 'virmire' || investigations.includes(id)),
      )
    )
      return null;
  }
  return {
    version: 1,
    bulletins: [...raw.bulletins],
    memorial: raw.memorial && { ...raw.memorial },
    reports: raw.reports.map((r) => ({ ...r })),
  };
}

export function takeLiftBulletin(state, fromZone) {
  if (
    !campaign(state) ||
    fromZone !== 'normandy' ||
    state.zone !== 'citadel' ||
    state.ending ||
    !state.story?.visitedZones?.includes('citadel') ||
    !state.party?.includes('shepard')
  )
    return null;
  const current = normalizeShipDispatch(state.shipDispatch, state),
    id = chapter(state);
  if (!current || !Object.hasOwn(news, id) || current.bulletins.includes(id)) return null;
  const crew =
    state.party.find(
      (member) =>
        member !== 'shepard' &&
        state.recruited.includes(member) &&
        !state.lost.includes(member) &&
        Object.hasOwn(CREW, member),
    ) || 'shepard';
  const [headline, reply] = news[id];
  current.bulletins.push(id);
  state.shipDispatch = current;
  return {
    id: 'lift:' + id,
    catalogId: 'DIA-annonce-d-ascenseur',
    lines: [
      { id: 'lift:' + id + ':1', speakerId: 'station', speaker: 'Ascenseur · Flash', text: headline },
      { id: 'lift:' + id + ':2', speakerId: crew, speaker: CREW[crew].name, text: reply },
    ],
  };
}

function memorial(state, loss, record) {
  const kaidan = loss.survivor === 'kaidan';
  const site = virmireReport(state).extractionSite;
  const detail =
    site === 'aa-tower'
      ? 'Du haut de la tour, je voyais la navette approcher. '
      : site === 'bomb'
        ? 'Dans le bruit des moteurs, j’ai cru entendre la radio. '
        : '';
  const line = kaidan
    ? 'Je viens de préparer deux tasses. J’ai pris l’habitude de partager le premier café du quart.'
    : 'Je connais le quart de nuit par cœur. Pourtant, j’ai vérifié deux fois la liste ce matin.';
  const responses = kaidan
    ? {
        letter: 'Je leur parlerai de ces cafés. Un détail ordinaire, quelque chose que le rapport oubliera.',
        together: 'Je vais garder la deuxième tasse sur la table. Si vous en êtes d’accord, je commencerai.',
      }
    : {
        letter: 'Je veux leur dire combien ces fins de quart comptaient. Vous m’aiderez à choisir les mots ?',
        together: 'Au mess, alors. J’aimerais qu’on raconte une histoire chacun. Même une toute petite.',
      };
  return {
    id: 'memorial',
    catalogId: 'DIA-apres-virmire',
    speaker: loss.survivorName,
    portrait: loss.survivor,
    prompt: detail + line,
    options: { ...remembrance },
    reply: record?.reply ?? null,
    response: record ? responses[record.reply] : null,
  };
}

function council(state, record) {
  const missing = investigations.find((z) => !done(state, z));
  const facts = [
    done(state, 'therum') && 'Thérum, expertise transmise',
    done(state, 'feros') &&
      (state.choices.feros === 'save' ? 'Féros, civils épargnés' : 'Féros, intervention en force'),
    done(state, 'noveria') &&
      (state.choices.noveria === 'release' ? 'Novéria, reine épargnée' : 'Novéria, reine morte'),
  ].filter(Boolean);
  const reply = record?.request ?? null;
  const pending = { therum: 'l’expertise de Thérum', feros: 'le dossier de Féros', noveria: 'les relevés de Novéria' }[
    missing
  ];
  const response =
    reply === 'support'
      ? pending
        ? `Nous maintenons les patrouilles à leur poste. Obtenez ${pending} avant de solliciter une escorte.`
        : 'Vos trois enquêtes sont closes. Nous autorisons la diffusion du signalement de Saren. La flotte restera ici.'
      : pending
        ? `Votre objection est consignée. Le dossier reste incomplet. Nous attendons encore ${pending}.`
        : 'Les trois rapports concordent sur les déplacements de Saren. Le Conseil maintient ses réserves sur Sovereign malgré votre témoignage.';
  return {
    id: 'council',
    catalogId: 'DIA-conseil-apres-virmire',
    speaker: 'Conseil · Liaison sécurisée',
    portrait: null,
    prompt: `Virmire. Votre déposition sur Sovereign est versée au dossier. Pièces reçues — ${facts.join(' · ')}.`,
    options: { ...requests },
    reply,
    response: reply ? response : null,
  };
}

export function getShipDispatch(state) {
  if (!campaign(state) || state.zone !== 'normandy' || state.ending || done(state, 'ilos')) return null;
  const loss = afterVirmire(state);
  if (!loss) return null;
  const records = normalizeShipDispatch(state.shipDispatch, state);
  if (!records) return null;
  const currentReport = records.reports.find((r) => r.chapter === chapter(state));
  return {
    stage: chapter(state),
    survivor: loss.survivor,
    priorReport: !currentReport && records.reports.length > 0,
    memorial: memorial(state, loss, records.memorial),
    council: council(state, currentReport),
  };
}

// Never trust an old UI callback: re-read the authoritative completed missions,
// original party loss and chosen branch before committing the sole receipt.
export function answerShipDispatch(state, stage, topic, reply) {
  const model = getShipDispatch(state);
  if (
    !model ||
    model.stage !== stage ||
    !['memorial', 'council'].includes(topic) ||
    model[topic].reply ||
    typeof reply !== 'string' ||
    !Object.hasOwn(model[topic].options, reply)
  )
    return false;
  const next = normalizeShipDispatch(state.shipDispatch, state);
  if (topic === 'memorial') next.memorial = { survivor: model.survivor, reply };
  else next.reports.push({ chapter: stage, request: reply });
  state.shipDispatch = next;
  return true;
}
