// These are personal recordings, never mission receipts. Save only the selected
// line. The response can be replayed even when the roster changes later.
const memories = {
  spacer:
    'Chez nous, on reconnaissait un vaisseau au bruit de sa ventilation. Il va falloir que je m’habitue au silence du Normandy.',
  earthborn:
    'Sur Terre, ma première règle était de repérer les sorties. En montant à bord, j’ai compté les capsules de sauvetage.',
  colonist:
    'Les balises des colonies jouent toutes la même note. Même ici, derrière la porte de la cabine, j’entends celle de Mindoir.',
};
const records = {
  'war-hero':
    'Depuis Élysium, chaque recrue voudrait savoir à quel moment on comprend qu’on va tenir. Je cherche encore quoi répondre.',
  'sole-survivor': 'Après Akuze, il a fallu écrire toutes les lettres. Chaque fois, je butais sur le premier mot.',
  ruthless:
    'Sur Torfan, j’ai donné l’ordre de continuer. Je peux encore réciter la liste de ceux qui ne sont pas rentrés.',
};
const habits = {
  soldier: 'J’ai vérifié les attaches de chaque siège de la navette.',
  adept: 'Je travaille ma concentration en suivant la vibration du noyau.',
  engineer: 'J’ai mis la télémétrie de la coque sur un écran de la cabine.',
  sentinel: 'J’ai raccordé les capteurs de mon ampli au canal médical.',
  infiltrator: 'J’ai parcouru le pont sans croiser deux fois la même patrouille.',
  vanguard: 'J’ai refait en pensée le trajet de la soute au sas, seconde par seconde.',
};
const entries = [
  {
    title: 'Premier quart',
    prompt: (s) => memories[s.origin] + ' ' + habits[s.classId],
    responses: {
      names: [
        'Faire connaissance avec l’équipage',
        'Je vais commencer par le mess. On apprend plus de noms en dix minutes à table qu’en une heure devant les dossiers.',
      ],
      quiet: ['Profiter du calme', 'Encore cinq minutes à écouter le vaisseau. Après, je reprendrai mon quart.'],
    },
  },
  {
    title: 'Passage de relais',
    prompt: (s) => records[s.psychologicalProfile] + ' Cette fois, le fauteuil du commandant est pour moi.',
    responses: {
      trust: [
        'Confier la relève',
        'Joker aura le quart. Si je veux qu’on me fasse confiance, il faut bien commencer par lui laisser la barre.',
      ],
      watch: [
        'Faire une dernière ronde',
        'Je vais passer par la soute avant de dormir. Il y a des questions qu’on n’ose pas poser sur la passerelle.',
      ],
    },
  },
  {
    title: 'Une place vide',
    prompt: (s) =>
      s.choices.virmire === 'save-ashley'
        ? 'Kaidan aurait entendu le grésillement de ce micro avant tout le monde. Il aurait su le réparer.'
        : 'Ashley savait toujours quand le café était prêt, même depuis la soute. Ce matin, sa tasse était encore là.',
    responses: {
      remember: ['Garder une trace', 'Dans le rapport, il y aura un nom. Ici, je peux au moins laisser un souvenir.'],
      crew: ['Rejoindre le commando', 'Je ne vais pas passer cette nuit dans ma cabine. Je descends.'],
    },
  },
];
const echoes = [
  {
    names: 'Je connais maintenant chaque voix du bord, même sans le retour vidéo.',
    quiet: 'Le silence du Normandy commence à m’être familier.',
  },
  {
    trust: 'Joker a pris le quart sans un mot.',
    watch: 'Je repense à ma première ronde, quand tout le monde était encore là.',
  },
];

function unlocked(state) {
  if (state.completed.includes('virmire') && ['save-ashley', 'save-kaidan'].includes(state.choices?.virmire)) return 2;
  if (state.completed.includes('citadel')) return 1;
  return 0;
}

// Older saves have no recordings. Never fabricate one for an earlier chapter.
export function validShepardLog(raw, state) {
  if (!raw || typeof raw !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(raw))) return false;
  const keys = Reflect.ownKeys(raw);
  return (
    keys.length > 0 &&
    keys.length <= entries.length &&
    keys.every((key) => {
      if (typeof key !== 'string' || !['0', '1', '2'].includes(key) || Number(key) > unlocked(state)) return false;
      const d = Object.getOwnPropertyDescriptor(raw, key);
      return d.enumerable && typeof d.value === 'string' && Object.hasOwn(entries[key].responses, d.value);
    })
  );
}

export function personalLog(state) {
  const current = unlocked(state);
  return entries.map((entry, index) => {
    const choice = state.shepardLog?.[index];
    const saved = entry.responses[choice]?.[1];
    const echo = echoes[index - 1]?.[state.shepardLog?.[index - 1]];
    return {
      index,
      title: entry.title,
      available: (current === index && !state.ending) || !!saved,
      archived: current > index,
      saved,
      prompt: index > current ? '' : [echo, entry.prompt(state)].filter(Boolean).join(' '),
      replies:
        current === index && !saved ? Object.entries(entry.responses).map(([key, [label]]) => ({ key, label })) : [],
    };
  });
}

export function recordPersonalLog(state, index, choice) {
  if (!Number.isInteger(index) || index !== unlocked(state) || state.ending || state.shepardLog?.[index]) return null;
  const next = { ...state.shepardLog, [index]: choice };
  if (!validShepardLog(next, state)) return null;
  state.shepardLog = next;
  return personalLog(state)[index];
}
