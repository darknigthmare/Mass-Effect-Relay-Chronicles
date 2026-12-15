// Original short exchanges for the six ME1 squadmates. A prompt is spoken
// by Shepard before committing. Only a confirmed choice receives the reply.
const line = (label, prompt, response) => Object.freeze({ label, prompt, response });

export const BOND_EXCHANGES = Object.freeze({
  kaidan: Object.freeze({
    befriend: line('Proposer mon amitié',
      'Kaidan, ça me fait du bien de parler avec vous. On pourrait se voir en dehors du service, en amis.',
      'Avec plaisir. J’ai une réserve de vrai café et deux tasses. Vous savez où me trouver.'),
    invite: line('Proposer un rendez-vous',
      'J’aimerais que notre prochain café soit un rendez-vous. Est-ce que ça vous dirait ?',
      'Oui. Je me demandais comment vous en parler. Est-ce que vous avez envie qu’on forme un couple, tous les deux ?'),
    'stay-friends': line('Garder une relation amicale',
      'Je tiens à ce qu’on reste amis, Kaidan. Nos pauses ensemble comptent beaucoup pour moi.',
      'Pour moi aussi. J’aime pouvoir vous parler sans peser chaque mot.'),
    accept: line('Accepter de former un couple',
      'Oui, Kaidan. Je veux être avec vous.',
      'Moi aussi. On commence doucement, et on se dit les choses, même quand elles sont difficiles.'),
    decline: line('Rester amis',
      'J’ai réfléchi. Je préfère qu’on reste amis.',
      'D’accord. Merci de me l’avoir dit franchement. Le café tient toujours.'),
    end: line('Mettre fin à la relation',
      'Kaidan, je veux mettre fin à notre relation. Je tenais à vous le dire en personne.',
      'Ça me fait de la peine, mais je respecte votre décision. J’aurai besoin d’un peu de temps.'),
  }),
  ashley: Object.freeze({
    befriend: line('Proposer mon amitié',
      'Williams, j’aimerais qu’on puisse se parler en amis quand on termine notre quart.',
      'Marché conclu. Et entre amis, vous pouvez m’appeler Ashley.'),
    invite: line('Proposer un rendez-vous',
      'Ashley, j’aimerais vous inviter à dîner en tête à tête. Un vrai rendez-vous, si ça vous tente.',
      'Ça me tente. Et je vais vous poser la question franchement. Vous voulez qu’on soit ensemble ?'),
    'stay-friends': line('Garder une relation amicale',
      'Ashley, je tiens à vous comme amie et je voudrais en rester là.',
      'Ça me convient. Et je compte toujours sur vous pour le prochain tour de piste.'),
    accept: line('Accepter de former un couple',
      'Oui, je veux qu’on soit ensemble.',
      'Alors c’est oui pour moi aussi. Pour le dîner, je choisis la musique.'),
    decline: line('Rester amis',
      'J’ai parlé un peu vite. Je préfère qu’on reste amis.',
      'Entendu. Je préfère une réponse honnête à une promesse en l’air.'),
    end: line('Mettre fin à la relation',
      'Ashley, je ne souhaite plus qu’on forme un couple.',
      'D’accord. Je vais faire un tour pour digérer ça. On se retrouve à la relève.'),
  }),
  liara: Object.freeze({
    befriend: line('Proposer mon amitié',
      'Liara, j’aimerais qu’on prenne le temps de se voir en dehors de vos recherches. En amis, tout simplement.',
      'J’aimerais beaucoup. J’ai passé si longtemps à travailler seule que j’en oublie parfois le plaisir de la conversation.'),
    invite: line('Proposer un rendez-vous',
      'Liara, j’éprouve quelque chose de plus que de l’amitié. Aimeriez-vous qu’on ait un rendez-vous ?',
      'Oui. Je ressens la même chose. Souhaitez-vous que nous commencions une relation amoureuse ?'),
    'stay-friends': line('Garder une relation amicale',
      'Je voudrais que notre lien reste une amitié, Liara.',
      'C’est aussi un lien précieux pour moi. J’espère que nous aurons encore beaucoup à partager.'),
    accept: line('Accepter de former un couple',
      'Oui, Liara. J’aimerais construire cette relation avec vous.',
      'J’en ai envie aussi. J’ai tant de questions à vous poser. Pour ce soir, je voudrais simplement rester près de vous.'),
    decline: line('Rester amis',
      'En y réfléchissant, je souhaite que nous restions amis.',
      'Je comprends. Merci de m’avoir laissé poser la question. Notre amitié me tient à cœur.'),
    end: line('Mettre fin à la relation',
      'Liara, les moments passés ensemble ont compté pour moi. Je souhaite mettre fin à notre relation.',
      'Je l’entends. Je garderai ces souvenirs et je prendrai le temps de trouver mes marques.'),
  }),
  garrus: Object.freeze({
    befriend: line('Proposer mon amitié',
      'Garrus, on pourrait se retrouver après le service. Ça me plairait qu’on devienne amis.',
      'Volontiers. J’ai quelques histoires du SSC que je n’ai jamais mises dans mes rapports.'),
    'stay-friends': line('Confirmer notre amitié',
      'Garrus, je compte sur vous pour me dire quand je me trompe. C’est ce que j’attends d’un ami.',
      'Vous pouvez compter sur moi. Je vous demande la même franchise en retour.'),
  }),
  tali: Object.freeze({
    befriend: line('Proposer mon amitié',
      'Tali, j’aimerais qu’on devienne amis. Vous me feriez écouter un morceau de chez vous ?',
      'Bien sûr ! J’ai gardé des enregistrements de la Flotte. En échange, vous me ferez découvrir votre musique.'),
    'stay-friends': line('Confirmer notre amitié',
      'Quand vous voudrez parler du voyage ou simplement penser à autre chose, vous pourrez compter sur moi.',
      'Et vous sur moi. À notre prochaine pause, j’ai un enregistrement à vous faire écouter.'),
  }),
  wrex: Object.freeze({
    befriend: line('Proposer mon amitié',
      'Wrex, j’aime votre franchise. Ça me ferait plaisir de vous compter parmi mes amis.',
      'Ça me va, Shepard. Asseyez-vous. Vous avez le temps pour une longue histoire ?'),
    'stay-friends': line('Confirmer notre amitié',
      'À mon tour de raconter une histoire, Wrex. On a bien gagné une pause entre amis.',
      'Enfin ! Je commençais à croire que j’étais le seul à avoir vécu avant de monter à bord.'),
  }),
});

// These short replies are recorded for each participant in their own file.
// Who speaks first depends on which dossier Shepard opened.
const DECLARATIONS = {
  ashley: {
    name: 'Ashley',
    confide: 'Moi aussi, j’y pense. Chaque fois que vous passez à l’armurerie, je me surprends à chercher une raison de vous retenir. J’aimerais qu’on soit ensemble. Mais on doit en parler avec Liara.',
    choose: 'J’espérais l’entendre. Prenez le temps de réfléchir à ce que vous voulez vraiment. La question du dîner tient toujours.',
    yield: 'Ça fait un peu mal. Au moins, je sais à quoi m’en tenir. On reste amis, Shepard.',
    neither: 'Entendu. Si vous voulez faire quelques tours de piste demain, vous savez où me trouver.',
  },
  kaidan: {
    name: 'Kaidan',
    confide: 'J’ai déjà refait cette conversation dix fois dans ma tête. J’aimerais qu’on essaie, vous et moi. Avant ça, il faut en parler avec Liara.',
    choose: 'J’en suis heureux. On se retrouve autour d’un café pour décider ensemble de la suite ?',
    yield: 'J’aurais aimé une autre réponse. Je vais prendre un peu de temps pour moi. Vous pouvez compter sur mon amitié.',
    neither: 'D’accord. Ça me fera plaisir de continuer à discuter avec vous, en amis.',
  },
  liara: {
    name: 'Liara',
    confide: 'Je guette le bruit de vos pas dans le couloir du laboratoire. J’aimerais que notre amitié devienne autre chose. Pourrions-nous d’abord en parler tous les trois ?',
    choose: 'J’en suis très heureuse. Quand vous voudrez, retrouvons-nous au laboratoire pour en parler en tête à tête.',
    yield: 'J’avais imaginé un autre avenir. Je vous remercie de m’avoir parlé franchement. Notre amitié compte toujours pour moi.',
    neither: 'Je comprends. J’espère que nous continuerons à nous retrouver au laboratoire après le service.',
  },
};

export function getBondExchange(id, action, other) {
  const direct = BOND_EXCHANGES[id][action];
  if (direct) return direct;
  const speaker = DECLARATIONS[id], rival = DECLARATIONS[other];
  const response = speaker[action];
  if (action === 'confide') return line('Avouer mes sentiments',
    `J’ai proposé un rendez-vous à ${rival.name} et je lui dois une réponse. Mais j’ai aussi des sentiments pour vous, ${speaker.name}. Et vous ?`, response);
  if (action === 'neither') return line('Rester amis tous les trois',
    'Je tiens à notre amitié. Je voudrais que nous en restions là, tous les trois.', response);
  const [chosen, friend] = action === 'choose' ? [speaker, rival] : [rival, speaker];
  return line('Choisir ' + chosen.name,
    `${friend.name}, je souhaite que nous restions amis. ${chosen.name}, si vous en avez toujours envie, j’aimerais qu’on se voie en tête à tête.`, response);
}
