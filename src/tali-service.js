import {
  TALI_DECISIONS,
  TALI_SITES,
  answerTaliData,
  beginTaliData,
  collectTaliFragment,
  taliDataExchange,
  taliDataPOIs,
  taliDataReport,
  taliDataStage,
} from './tali-data.js';

const speaker = 'Tali’Zorah nar Rayya';
const mission = 'Les échos du Rayya';
const stages = {
  offer: 'Parler à Tali',
  collect: 'Revoir les indices',
  delivery: 'Rapporter les relevés',
  review: 'Relire la réponse',
};
const nameList = (ids) => ids.map((id) => TALI_SITES[id].name).join(' et ');
const flightPlan = (state) =>
  Object.entries(TALI_SITES)
    .filter(([id]) => !state.taliData.fragments.includes(id))
    .map(([, site]) => site.place + ' de ' + site.name)
    .join(' · ');
const nextStep = (state) =>
  state.taliData.fragments.length === 2
    ? state.zone === 'normandy'
      ? 'Les deux relevés sont prêts. Retrouvez Tali dans le commando.'
      : 'Revenez à bord du Normandy et ouvrez le commando pour remettre les relevés à Tali.'
    : 'Repérez « Tali · Écho geth » près du premier combat remporté. ' + flightPlan(state) + '.';

export function renderTaliService(state, portraitStyle) {
  const stage = taliDataStage(state);
  if (!stage) return '';
  const count = state.taliData?.fragments.length ?? 0;
  const summary =
    stage === 'offer'
      ? 'Tali cherche un présent pour la Flotte nomade.'
      : stage === 'review'
        ? taliDataReport(state).relationship
        : nextStep(state);
  return `<section class="tali-service" data-tali-stage="${stage}" aria-label="Pèlerinage de Tali">
    <div class="crew-art" role="img" aria-label="${speaker}" style="${portraitStyle('tali')}"></div>
    <div><div class="eyebrow">${speaker} · ${count}/2</div><h3>${mission}</h3><p>${summary}</p></div>
    ${state.zone === 'normandy' ? `<button type="button" class="secondary" data-do="tali-data">${stages[stage]}</button>` : ''}
    </section>`;
}

export function renderTaliReport(state) {
  const report = taliDataReport(state);
  if (!report && !['collect', 'delivery'].includes(taliDataStage(state))) return '';
  const fragments = state.taliData.fragments;
  const summary = report
    ? report.sharedWithTali
      ? 'Tali emportera une copie des deux relevés pour la Flotte nomade.'
      : 'Les relevés restent à bord du Normandy. Tali poursuit son pèlerinage.'
    : nextStep(state);
  return `<section class="decision-report" data-tali-report="${report?.choice ?? 'pending'}" aria-label="Pèlerinage de Tali">
    <h3>Pèlerinage de Tali</h3><article><h4>${mission}</h4>
    <p>${summary}</p><dl><div class="decision-fact"><dt>Relevés · ${fragments.length}/2</dt><dd>${nameList(fragments) || 'En attente'}</dd></div>
    ${report ? `<div class="decision-fact"><dt>Relation</dt><dd>${report.relationship}</dd></div>` : ''}
    </dl></article></section>`;
}

export function openTaliService(
  state,
  { speak, openScreen, autosave, addLog, closeScreen, refreshOperations, getPosition },
  poi = null,
) {
  const stage = taliDataStage(state);
  if (!stage) return false;
  const back = () => (poi ? closeScreen() : openScreen('squad'));
  const exit = { label: poi ? 'Quitter le relais.' : 'Retour au commando.', replyId: 'leave', run: back };
  const source = poi && !state.party.includes('tali') ? speaker + ' · Liaison du Normandy' : speaker;
  const talk = (id, text, options = []) =>
    speak(source, text, [...options, exit], 'tali', { conversationId: 'tali-data', topicId: id });
  const save = (text) => {
    addLog(state, mission, text);
    refreshOperations();
    autosave(true);
  };
  if (poi) {
    if (!taliDataPOIs(state).some((site) => site.id === poi.id)) return false;
    const site = TALI_SITES[state.zone];
    const sample = () =>
      talk(
        'signal',
        site.place + ' · ' + site.clue + ' Quel signal dois-je conserver ?',
        site.signals.map((label, index) => ({
          label,
          replyId: 'signal-' + index,
          run() {
            const result = collectTaliFragment(state, poi, getPosition(), index);
            if (result === 'unavailable') return back();
            if (result === 'mismatch')
              return talk(
                'mismatch',
                'Ce signal appartient à la station. On peut réécouter la séquence sans effacer l’enregistrement.',
                [{ label: 'Réécouter les trois signaux.', replyId: 'retry', run: sample }],
              );
            const text = site.name + ' · ' + site.recovered + ' ' + nextStep(state);
            save(text);
            talk('recovered', text);
          },
        })),
      );
    sample();
    return true;
  }
  if (state.zone !== 'normandy') return false;
  const replay = () => {
    const exchange = taliDataExchange(state);
    if (!exchange) return back();
    speak(speaker, exchange.response, [exit], 'tali', {
      conversationId: 'tali-data',
      topicId: 'review',
      rememberedReply: exchange.label,
    });
  };
  if (stage === 'offer') {
    const heard = state.story.heard.includes('tali:pilgrimage');
    talk(
      'offer',
      (heard
        ? 'Vous vous souvenez de mon pèlerinage ?'
        : 'Pour mon pèlerinage, je dois rapporter quelque chose à la Flotte.') +
        ' Les unités geth se répondent entre les systèmes. Deux relevés sur deux mondes différents me permettraient de reconnaître leur appel.',
      [
        {
          label: 'Repérons les transmissions de ces relais.',
          replyId: 'begin',
          run() {
            if (!beginTaliData(state)) return back();
            save(nextStep(state));
            talk('collect', nextStep(state));
          },
        },
      ],
    );
  } else if (stage === 'collect') {
    talk(
      'collect',
      (state.taliData.fragments.length
        ? 'Le premier signal vient de ' + nameList(state.taliData.fragments) + '. '
        : 'Il nous faut deux relevés distincts. ') + nextStep(state),
    );
  } else if (stage === 'delivery') {
    const ask = () =>
      talk(
        'delivery',
        'J’ai superposé les enregistrements de ' +
          nameList(state.taliData.fragments) +
          '. Même cadence, mêmes pauses ! Une copie aiderait les vigies de la Flotte à reconnaître ces appels. Vous me la confiez ?',
        Object.entries(TALI_DECISIONS).map(([choice, { label }]) => ({
          label,
          replyId: choice,
          run() {
            const prompt =
              choice === 'shared'
                ? 'Une copie partira avec Tali pour la Flotte. Les originaux resteront à bord.'
                : 'Les deux relevés resteront sous la garde de l’Alliance. Tali devra poursuivre son pèlerinage.';
            talk('confirm', prompt + ' Cette décision sera définitive.', [
              {
                label: 'Confirmer mon choix.',
                replyId: 'confirm',
                run() {
                  if (!answerTaliData(state, choice)) return back();
                  save(label + ' · ' + TALI_DECISIONS[choice].relationship + '.');
                  replay();
                },
              },
              { label: 'Reconsidérer ma décision.', replyId: 'back', run: ask },
            ]);
          },
        })),
      );
    ask();
  } else replay();
  return true;
}
