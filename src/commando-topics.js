// Original branches for the conversations in the Normandy hub. Each ID is a
// story receipt, not an approval score or a recruitment flag.
export const medicalFollowup = {
  id: 'vision',
  label: 'La vision de la balise',
  gate: 'after-eden',
  codex: ['protheans'],
  catalogId: 'DIA-chakwas-etat-de-shepard',
  text: 'À votre arrivée à l’infirmerie, vous étiez sans connaissance. Votre pouls est régulier maintenant. Fermez les yeux un instant, Shepard. Que reste-t-il de la vision ?',
  choices: [
    {
      id: 'images',
      label: 'Les images reviennent par à-coups.',
      response: 'Je le note dans votre dossier. Essayez de décrire chaque fragment séparément. On cherchera le lien quand vous aurez repris des forces.',
    },
    {
      id: 'silence',
      label: 'Dès que j’essaie de raconter, tout se brouille.',
      response: 'Alors on s’arrête là pour aujourd’hui. Vos examens me renseignent sur votre état, mais ils ne me disent pas ce que la balise vous a montré.',
    },
  ],
};

const serviceReplies = new Map([
  ['support', 'Sur Eden Prime, vous m’avez promis de me ramener à bord. En montant la passerelle, j’ai failli me retourner pour compter les autres. Un vieux réflexe.'],
  ['comfort', 'Sur Eden Prime, vous avez attendu avec moi. Ça m’a laissé le temps de dire leurs noms avant de partir. J’avais peur de les oublier dans la panique.'],
  ['report', 'Sur Eden Prime, vous m’avez demandé un rapport en marchant. J’ai tenu jusqu’à la dernière ligne. Pour les pertes, j’ai dû m’arrêter.'],
]);

export const unitLoss = {
  id: 'service',
  label: 'Votre unité sur Eden Prime',
  catalogId: 'DIA-ashley-apres-recrutement',
  text: 'Depuis Eden Prime, au début de chaque quart, je cherche les visages de mon unité. Je sais que personne ne va répondre à l’appel. Je les cherche quand même.',
  choices: [
    {
      id: 'remember',
      label: 'Parlez-moi de ceux que vous avez perdus.',
      response: 'Il y avait toujours quelqu’un pour prendre le quart d’un autre. C’est ça que je voudrais raconter à leurs familles.',
    },
    {
      id: 'space',
      label: 'On peut remettre cette conversation à plus tard.',
      response: 'Merci. Pour l’instant, ça m’aide de reprendre un quart. Même si les voix autour de moi ont changé.',
    },
  ],
};

export function unitLossText(prologue) {
  return serviceReplies.get(prologue?.supportTone) ?? unitLoss.text;
}

export const familyLetters = {
  id: 'famille',
  label: 'Votre famille et l’Alliance',
  catalogId: 'DIA-ashley-famille',
  text: 'Mes sœurs s’y mettent à trois pour m’écrire. Chacune corrige la version des deux autres. Je garde leurs messages pour les fins de quart où le silence me pèse.',
  choices: [
    {
      id: 'letters',
      label: 'Et vous, qu’est-ce que vous leur racontez ?',
      response: 'Que le café est mauvais et que je dors très bien. Elles savent que je mens sur le sommeil. Elles m’envoient du café quand même.',
    },
    {
      id: 'uniform',
      label: 'Elles comprennent ce que le service vous demande ?',
      response: 'Chez nous, l’Alliance, c’était aussi une chaise vide aux anniversaires. Maintenant, c’est la mienne. Alors j’essaie de leur enregistrer un mot, même de loin.',
    },
  ],
};

export const clanDebate = {
  id: 'genophage',
  label: 'Le génophage et les Krogans',
  catalogId: 'DIA-wrex-genophage',
  codex: ['krogan'],
  text: 'Le génophage laisse très peu de petits krogans en vie. Et les clans trouvent encore le moyen de se battre entre eux. Quand on ne croit plus à demain, à quoi bon bâtir quelque chose ?',
  choices: [
    {
      id: 'clans',
      label: 'Les clans pourraient s’unir pour ceux qui restent.',
      response: 'J’ai déjà défendu cette idée. Les chefs préféraient régler leurs vieilles querelles. Aujourd’hui, je travaille comme mercenaire. Au moins, je sais pourquoi on m’envoie me battre.',
    },
    {
      id: 'hope',
      label: 'Un remède pourrait-il leur rendre espoir ?',
      response: 'Ça donnerait une chance à nos enfants. Encore faudrait-il que les clans cessent de les sacrifier. Si je me fichais du sort des miens, Shepard, on n’aurait pas cette conversation.',
    },
  ],
};
