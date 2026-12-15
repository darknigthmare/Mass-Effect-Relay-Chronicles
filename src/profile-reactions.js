// Original conversations for this campaign. The public comments use only the
// service record. Chakwas alone recalls what Shepard told her in confidence.
const reactions = {
  'sole-survivor': {
    observer: 'Votre rapport sur Akuze s’arrête au dernier appel de votre unité. J’aimerais voir comment vous réagissez quand la radio se tait.',
    pilot: 'Je sais que vous avez déjà attendu un signal sur Akuze. Cette fois, je laisserai la fréquence de retour ouverte.',
    memory: 'Après Akuze, vous avez demandé la liste des disparus trois fois. Il manquait un nom ?',
    confide: ['Je cherchais le mien.', 'Vous aviez passé des heures sans savoir si on vous retrouverait. Je comprends que votre absence sur cette liste vous ait paru étrange.'],
    decline: ['Je préfère laisser cette liste dans le dossier.', 'Très bien. Je referme le dossier d’Akuze.'],
    recall: 'Vous m’avez dit avoir cherché votre nom parmi les disparus d’Akuze.',
    command: 'Depuis la Citadelle, c’est vous qui signez les ordres de départ. Après Akuze, comment saurez-vous que tout le monde est rentré ?',
    delegate: ['Joker fera l’appel dès l’approche du sas.', 'Je lui transmettrai mes entrées à l’infirmerie. Personne ne manquera à son appel parce qu’on l’a débarqué sur une civière.'],
    attend: ['Je serai au sas pour les accueillir.', 'Alors je vous garderai une place à côté de mon équipe. On pourra vous faire un signe dès qu’on aura reconnu le dernier visage.'],
    relief: 'Joker a déjà fait l’appel. Il sait qui manque.',
    presence: 'Je vous attends au sas pour le retour du prochain groupe. On comptera ensemble.',
  },
  'war-hero': {
    observer: 'J’ai lu la citation d’Elysium. Elle parle de votre courage. Je voudrais aussi savoir qui vous avez écouté avant de prendre position.',
    pilot: 'Vous savez, sur Elysium aussi, il a fallu du temps pour retrouver tous les civils. Je garde une oreille sur le relais de la colonie.',
    memory: 'Sur la photo de la remise de votre médaille, vous regardez quelqu’un hors du cadre. Un proche ?',
    confide: ['La civile qui nous a ouvert son abri sur Elysium.', 'Son nom ne figure pas sur la citation. Si vous voulez me dire ce qu’elle a fait ce jour-là, j’ai le temps.'],
    decline: ['Je préfère garder ce souvenir pour moi.', 'Bien sûr. Je range la photo avec vos effets personnels.'],
    recall: 'Vous m’avez parlé de cette femme qui a ouvert son abri sur Elysium.',
    command: 'Après votre nomination à la Citadelle, une recrue m’a demandé si on apprend à tenir une position comme sur Elysium. Vous lui diriez quoi ?',
    delegate: ['Qu’elle apprenne les noms de son équipe.', 'Je l’enverrai au mess. Elle y trouvera les gens dont vous dépendez autant qu’ils dépendent de vous.'],
    attend: ['Qu’elle vienne avec moi à ma prochaine ronde.', 'Je lui donnerai l’heure. J’espère que vous lui montrerez aussi où vous allez quand vous avez un doute.'],
    relief: 'La recrue connaît tous les noms, désormais. Elle a demandé à lire celui qui manque.',
    presence: 'La recrue vous attend pour votre ronde. Elle sait déjà que vous passerez par ici.',
  },
  ruthless: {
    observer: 'Sur Torfan, vous avez poursuivi la mission malgré les pertes. Je regarderai de près ce que vous faites si la situation change sur Eden Prime.',
    pilot: 'On m’a raconté qu’au retour de Torfan, personne n’avait osé prononcer les noms des morts. Ici, on parlera de Jenkins.',
    memory: 'Après Torfan, vous avez demandé à relire chaque avis de décès avant son envoi. Qu’est-ce que vous avez changé ?',
    confide: ['J’ai remplacé « le commandement » par mon nom.', 'Les familles ont donc su à qui poser leurs questions. Et vous, à qui avez-vous pu poser les vôtres ?'],
    decline: ['Ce courrier appartient aux familles.', 'Je respecte ça. Les lettres de Torfan resteront scellées.'],
    recall: 'Vous m’avez parlé de votre signature au bas des lettres de Torfan.',
    command: 'À la Citadelle, on vous a donné une grande liberté de décision. Si un ordre risque de coûter autant de vies que sur Torfan, qui pourra vous le dire ?',
    delegate: ['Je veux votre avis avant de décider.', 'Alors vous l’aurez, même si les autres officiers préfèrent se taire. Je vous donnerai le nombre de blessés qu’on peut encore évacuer.'],
    attend: ['Je demanderai moi-même l’avis du commando.', 'Faites-le avant de donner vos instructions. Après, il est difficile de dire à son supérieur que l’on doute du plan.'],
    relief: 'Vous vouliez mon avis. Aucun de mes rapports ne pouvait faire apparaître une seconde navette.',
    presence: 'Vous vouliez entendre le commando. La porte est ouverte pour vous aussi.',
  },
};

// These are stable reply identifiers. The player-facing wording is resolved
// from the selected profile on every visit, including restored checkpoints.
export const profileMemory = {
  id: 'profile-memory',
  label: 'Ce que le dossier oublie',
  catalogId: 'CHC-profil-psychologique',
  choices: [{ id: 'confide' }, { id: 'decline' }],
};

export const profileCommand = {
  id: 'profile-command',
  label: 'Prendre le commandement',
  gate: 'after-citadel',
  catalogId: 'CHC-profil-psychologique',
  choices: [{ id: 'delegate' }, { id: 'attend' }],
};

// A topic may be read without answering. Keep the chain available to players
// who have chosen to leave a question pending. Never infer their reply.
export function profileTopicPossible(story, topicId) {
  if (topicId !== profileMemory.id && topicId !== profileCommand.id) return true;
  const previous = story.heard.indexOf(topicId === profileMemory.id ? 'chakwas:commander-history' : 'chakwas:profile-memory');
  const current = story.heard.indexOf('chakwas:' + topicId);
  return previous >= 0 && (current < 0 || previous < current);
}

export function profileReaction(state, story, speaker, topic) {
  const profile = reactions[state.psychologicalProfile] ?? reactions['sole-survivor'];
  if (speaker === 'nihlus' && topic.id === 'mission') return { ...topic, text: topic.text + ' ' + profile.observer };
  if (speaker === 'joker' && topic.id === 'eden-prime-report') return { ...topic, text: topic.text + ' ' + profile.pilot };
  if (speaker !== 'chakwas') return topic;
  const command = story.choices['chakwas:profile-command'];
  if (topic.id === 'virmire-loss' && command) {
    return { ...topic, text: topic.text + ' ' + (command === 'delegate' ? profile.relief : profile.presence) };
  }
  if (topic.id !== profileMemory.id && topic.id !== profileCommand.id) return topic;
  const reply = story.choices['chakwas:profile-memory'];
  const recall = reply === 'confide' ? profile.recall + ' ' : reply === 'decline' ? 'Nous laisserons votre dossier fermé. ' : '';
  return {
    ...topic,
    text: topic.id === profileMemory.id ? profile.memory : recall + profile.command,
    choices: topic.choices.map(({ id }) => {
      const [label, response] = profile[id];
      return { id, label, response };
    }),
  };
}
