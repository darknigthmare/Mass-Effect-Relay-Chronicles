// Optional field report. Neither availability nor the loss itself comes from this record.
const CONTACT = 'eden-prime:encounter-1';

function servicePhase(state) {
  if (!state?.recruited?.includes('jenkins')) return null;
  for (const source of [state, state.context]) {
    if (
      (source?.mediaId !== undefined && source.mediaId !== 'ME1') ||
      (source?.periodId !== undefined && source.periodId !== 'me1')
    )
      return null;
  }
  const assigned = state.party.includes('jenkins');
  const confirmed = state.cleared.includes(CONTACT);
  const lost = state.lost.includes('jenkins');
  if (lost || confirmed || state.flags.jenkinsLost)
    return !assigned && lost && confirmed && state.flags.jenkinsLost === true ? 'lost' : null;
  if (!assigned || state.completed.length || state.cleared.length) return null;
  if (state.zone === 'eden-prime' && state.story.visitedZones.includes('eden-prime')) return 'deployed';
  if (state.zone !== 'normandy') return null;
  return state.story.visitedZones.includes('eden-prime') ? 'standby' : 'aboard';
}

export function validJenkinsService(value, state) {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype || Reflect.ownKeys(value).length !== 2) return false;
  const call = Object.getOwnPropertyDescriptor(value, 'call');
  const memorial = Object.getOwnPropertyDescriptor(value, 'memorial');
  if (
    !call?.enumerable ||
    !memorial?.enumerable ||
    ![null, 'colony', 'orders'].includes(call.value) ||
    ![null, 'name', 'service'].includes(memorial.value)
  )
    return false;
  const phase = servicePhase(state);
  if (call.value && !state.story.visitedZones.includes('eden-prime')) return false;
  if (memorial.value) return phase === 'lost';
  return !!call.value && ['deployed', 'standby', 'lost'].includes(phase);
}

function fieldReport(state) {
  const heard = state.story.heard;
  return [
    {
      id: 'colony',
      label: 'Vous reconnaissez la colonie ?',
      text: heard.includes('jenkins:eden-prime')
        ? 'Sur le Normandy, je vous ai parlé de la découverte prothéenne. De là où je suis, je vois surtout les maisons. On voit de la fumée, mais personne aux fenêtres.'
        : 'Je connais ce paysage par cœur. Là-bas, ce sont des habitations. Avec toute cette fumée, je ne vois pas si les gens ont pu sortir.',
    },
    {
      id: 'orders',
      label: 'Restez avec nous, Jenkins.',
      text: heard.includes('jenkins:deployment')
        ? 'Je vous ai promis de rester avec le groupe, commandant. Je vous vois tous les deux. Je garde le canal ouvert.'
        : 'Reçu, commandant. Je vous ai en vue. Le canal restera ouvert.',
    },
  ];
}

function testimony(call) {
  const memory =
    call === 'colony'
      ? 'Son premier réflexe en voyant la fumée a été de chercher les habitants aux fenêtres.'
      : call === 'orders'
        ? 'Je lui avais demandé de rester avec nous. Sa voix était calme à la radio.'
        : 'Il faisait partie du premier groupe à descendre sur Eden Prime.';
  return [
    {
      id: 'name',
      label: 'Conserver un souvenir personnel.',
      text: `Richard L. Jenkins. ${memory} Je tiens à me souvenir de lui.`,
    },
    {
      id: 'service',
      label: 'Consigner les faits.',
      text: 'Richard L. Jenkins, affecté au Normandy, est tombé sur Eden Prime lors du premier contact avec les Geth.',
    },
  ];
}

function dossier(state) {
  const phase = servicePhase(state);
  if (!phase) return null;
  const { call, memorial } = state.jenkinsService || {};
  if (phase === 'standby')
    return {
      phase,
      status: 'En attente de redéploiement',
      text: 'Jenkins reprendra sa place dans le groupe à votre retour sur Eden Prime.',
      choices: call ? fieldReport(state) : null,
      selection: call,
    };
  if (phase === 'aboard')
    return {
      phase,
      status: 'Affecté au groupe de débarquement',
      text: 'Jenkins accompagne le commando sur Eden Prime. Retrouvez-le au quartier de l’équipage avant le départ.',
    };
  if (phase === 'deployed')
    return {
      phase,
      status: 'En mission sur Eden Prime',
      text: call
        ? 'Transmission enregistrée'
        : 'Jenkins est en ligne. Vous pouvez le contacter avant la première patrouille.',
      choices: fieldReport(state),
      selection: call,
      button: 'Contacter Jenkins',
    };
  return {
    phase,
    status: 'Tombé au combat sur Eden Prime',
    text: memorial
      ? 'Journal de Shepard'
      : 'Le canal de Jenkins est fermé. Vous pouvez ajouter un témoignage à son dossier.',
    choices: testimony(call),
    selection: memorial,
    archive: call && fieldReport(state).find((choice) => choice.id === call)?.text,
    button: 'Écrire un témoignage',
  };
}

export function renderJenkinsService(state, portraitStyle) {
  const entry = dossier(state);
  if (!entry) return '';
  const record = entry.choices?.find((c) => c.id === entry.selection);
  const action =
    entry.button && !record ? `<button class="secondary" data-do="jenkins-service">${entry.button}</button>` : '';
  return `<section class="bond-card bond-report" data-jenkins-service="${entry.phase}" data-relation-status="${entry.phase}">
    <header>
      <div class="bond-portrait" aria-hidden="true" style="${portraitStyle('jenkins')}"></div>
      <div><h3>Richard L. Jenkins</h3><h4>${entry.status}</h4><p class="bond-reason">${entry.text}</p></div>
    </header>
    ${record ? `<blockquote class="bond-reply">${record.text}</blockquote>` : ''}
    ${action ? `<div class="bond-actions">${action}</div>` : ''}
    ${entry.archive ? `<details class="bond-history"><summary>Transmission archivée</summary><blockquote class="bond-reply">${entry.archive}</blockquote></details>` : ''}
  </section>`;
}

export function openJenkinsService(state, { speak, openScreen, autosave, addLog }) {
  const entry = dossier(state);
  if (!entry?.choices || entry.selection) return false;
  const isCall = entry.phase === 'deployed';
  const back = () => openScreen('squad');
  const replies = entry.choices.map(({ id, label, text }) => ({
    label,
    replyId: id,
    run: () => {
      const current = dossier(state);
      if (current?.phase !== entry.phase || current.selection) return;
      const record = { call: state.jenkinsService?.call || null, memorial: null, [isCall ? 'call' : 'memorial']: id };
      if (!validJenkinsService(record, state)) return;
      state.jenkinsService = record;
      addLog(state, isCall ? 'Transmission de Jenkins' : 'En mémoire de Jenkins', text);
      autosave();
      back();
    },
  }));
  replies.push({ label: 'Revenir au commando.', replyId: 'leave', conversationEnd: true, run: back });
  speak(
    isCall ? 'Richard L. Jenkins' : 'Journal de Shepard',
    isCall ? 'Jenkins à l’écoute, commandant. Je vous reçois.' : 'Eden Prime. Que garder de Richard L. Jenkins ?',
    replies,
    isCall ? 'jenkins' : 'shepard',
    { conversationId: 'jenkins-service', topicId: entry.phase },
  );
  return true;
}
