// Original conversations. Both the live menu and imported histories use the
// same prerequisites. No new save fields or changes to the "implants" receipt.
export const l2Watch = {
  id: 'l2-watch',
  label: 'Les migraines pendant le quart',
  gate: 'after-eden',
  catalogId: 'DIA-kaidan-implants',
  text: 'Au retour d’Eden Prime, il manquait des lettres sur mon écran. J’ai failli appeler un technicien. Puis j’ai fermé les yeux et j’ai vu les mêmes taches. Une de mes migraines. Avec ces L2, ça arrive. Ce qui m’ennuie, c’est de l’annoncer sur la fréquence commune.',
  choices: [
    {
      id: 'private',
      label: 'Prévenez-moi sur mon canal privé.',
      response:
        'Vous risquez de recevoir un message très court, Shepard. Quand les lettres disparaissent, je tape de mémoire. Mais ça, je peux le faire.',
    },
    {
      id: 'relay',
      label: 'Convenons d’un signe pour passer le relais.',
      response:
        'Deux doigts sur la tempe, alors. Ça marche aussi pour les autres, s’ils ont besoin de souffler. Je leur en parlerai à la relève.',
    },
  ],
};

const debrief = {
  private:
    'J’ai enregistré « Besoin de relève » sur votre canal privé. Une seule touche, juste sous mon pouce. Même les yeux fermés, je la trouve.',
  relay:
    'Deux doigts sur la tempe. Vous savez ce que j’aime dans ce signe ? Le jour où ce sera le quartier-maître qui le fera, ce sera à moi de prendre la relève.',
};

export const l2Followup = {
  id: 'l2-followup',
  label: 'La relève à la Citadelle',
  gate: 'after-citadel',
  catalogId: 'DIA-kaidan-implants',
  text: 'Vous avez vu la lumière de la Citadelle depuis le pont ? Magnifique. Avec une migraine, même son reflet sur la console me fait mal.',
  choices: [
    {
      id: 'training',
      label: 'Comment faisiez-vous pendant votre formation ?',
      response:
        'À la station Gagarine, on apprenait à tenir un champ biotique. Moi, j’apprenais aussi à finir un exercice les yeux fermés pour que personne ne remarque la douleur. J’ai gardé cette habitude un peu trop longtemps.',
    },
    {
      id: 'tech',
      label: 'Votre omni-tech dépend aussi de vos implants ?',
      response:
        'Pour une Surcharge, je me sers de l’omni-tech. Pour une Projection, une Lévitation ou une Barrière, c’est moi qui crée le champ biotique. Mes L2 m’aident à le contrôler. Ce sont deux apprentissages distincts.',
    },
  ],
};

export function l2FollowupText(story) {
  return l2Followup.text + ' ' + debrief[story.choices['kaidan:l2-watch']];
}

export function kaidanTopicPossible(story, topicId) {
  if (topicId !== l2Watch.id && topicId !== l2Followup.id) return true;
  if (topicId === l2Followup.id && !Object.hasOwn(debrief, story.choices['kaidan:l2-watch'])) return false;
  const required = topicId === l2Watch.id ? 'kaidan:implants' : 'kaidan:l2-watch';
  const previous = story.heard.indexOf(required);
  const current = story.heard.indexOf('kaidan:' + topicId);
  return previous >= 0 && (current < 0 || previous < current);
}
