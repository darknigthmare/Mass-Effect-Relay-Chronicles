// Original, self-contained field exercises. A route is replayed from a small
// trusted vocabulary. No reward, rank, gear or checkpoint comes from the file.
export const OPERATIONS = {
  gal: {
    mediaId: 'GAL',
    periodId: 'gal',
    title: 'Les balises muettes',
    code: 'QUAI 07',
    rooms: ['Portique de fret', 'Anneau de transit'],
    intro: 'Deux balises déclarent le même départ. Vérifiez leurs horloges avant de libérer le quai.',
    clues: [
      ['Registre des départs', 'Le même numéro de convoi apparaît à deux minutes d’intervalle.'],
      ['Horloge du quai', 'La seconde balise retarde de deux minutes. Un seul convoi a décollé.'],
    ],
    reward: 'Circuit de synchronisation',
    upgrade: 'Horloge de précision',
    effect: 'Auxiliaire · vous pouvez lire une console depuis la case voisine.',
    decision: 'Les autres quais dépendent de ces horloges. Comment rétablir le trafic ?',
    choices: [
      ['sync', 'Recaler les horloges', 'Les deux balises repartent ensemble. Les pilotes retrouvent leur créneau.'],
      [
        'hold',
        'Isoler la balise en retard',
        'Le quai reste ouvert sur une seule balise. Une équipe intervient sur la seconde.',
      ],
    ],
    station: 'Balise de contrôle',
    end: 'Le contrôle du port confirme un seul départ. Aucun signalement contre le pilote.',
  },
  inf: {
    mediaId: 'INF',
    periodId: 'inf',
    title: 'Le dernier quart',
    code: 'AILE 12',
    rooms: ['Salle des pompes', 'Passerelle de service'],
    intro: 'Une alarme a isolé une équipe de relève. Reconstituez son trajet avant d’ouvrir le sas.',
    clues: [
      ['Sonde thermique', 'La tuyauterie a gelé après la fermeture des portes, sans fuite détectée.'],
      ['Tableau des équipes', 'Trois personnes attendent à l’abri, au-delà de la deuxième passerelle.'],
    ],
    reward: 'Cellule de secours',
    upgrade: 'Relais de proximité',
    effect: 'Auxiliaire · vous pouvez lire une console depuis la case voisine.',
    decision: 'Une seule passerelle peut être réchauffée à temps. Quelle sortie indiquez-vous à l’équipe ?',
    choices: [
      ['bridge', 'Chauffer la passerelle nord', 'La relève traverse le sas de maintenance au pas.'],
      ['lift', 'Alimenter le monte-charge', 'Le monte-charge redescend avec les trois techniciens.'],
    ],
    station: 'Distribution électrique',
    end: 'Trois signatures rejoignent le refuge. La circulation reste suspendue.',
  },
  rescue: {
    mediaId: 'INF',
    periodId: 'inf',
    title: 'Le signal du détenu',
    code: 'ANNEXE 02',
    rooms: ['Consigne', 'Galerie des signaux'],
    intro:
      'Un détenu turien attend le signal convenu. Comparez les deux relais pour lui transmettre la bonne séquence.',
    clues: [
      ['Signal court', 'Un retour bref confirme que l’antenne intérieure fonctionne.'],
      ['Signal long', 'Le circuit de secours répète le dernier appel avec un temps de retard.'],
    ],
    reward: 'Condensateur',
    upgrade: 'Écho local',
    effect: 'Auxiliaire · vous pouvez lire une console depuis la case voisine.',
    decision: 'Comment guider le détenu sans lui envoyer le même signal deux fois ?',
    choices: [
      ['lamp', 'Allumer les repères au sol', 'Le détenu suit les repères sans attendre un nouvel appel.'],
      ['tone', 'Couper la répétition', 'Un seul signal traverse la galerie. Le détenu répond.'],
    ],
    station: 'Signal de départ',
    end: 'Le détenu atteint le point de rendez-vous. Le canal se referme.',
  },
};
export function operationIds(context) {
  return Object.keys(OPERATIONS).filter((id) => {
    const op = OPERATIONS[id];
    return (
      context?.mediaId === op.mediaId &&
      context.periodId === op.periodId &&
      (!Object.hasOwn(context, 'galaxy') || context.galaxy === 'milky-way')
    );
  });
}
export const operationKey = (id) => 'relay-chronicles.field.v1.' + id;
export const directions = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
export const pillars = [
  [0, 0],
  [-3, 1],
  [3, 1],
];
export function canStand(x, z) {
  return (
    Number.isInteger(x) &&
    Number.isInteger(z) &&
    Math.abs(x) <= 5 &&
    Math.abs(z) <= 3 &&
    !pillars.some(([a, b]) => x === a && z === b)
  );
}
export function startField(id) {
  if (typeof id !== 'string' || !Object.hasOwn(OPERATIONS, id)) return null;
  return {
    version: 1,
    id,
    room: 0,
    x: 0,
    z: 3,
    direction: 'north',
    steps: 0,
    events: [],
    clues: [],
    upgraded: false,
    credits: 0,
    decision: null,
    done: false,
  };
}
export function stations(s) {
  const op = OPERATIONS[s.id];
  const local = s.room
    ? [{ x: -4, z: -2, id: 'decision', symbol: 'C', label: op.station, checked: !!s.decision }]
    : op.clues.map(([label], i) => ({
        id: i ? 'b' : 'a',
        label,
        symbol: i ? 'B' : 'A',
        x: i ? 4 : -4,
        z: -2,
        checked: s.clues.includes(i),
      }));
  return [...local, { x: 0, z: -3, id: 'exit', symbol: '↑', label: s.room ? 'Extraction' : 'Sas', checked: false }];
}
export function availableAction(s) {
  if (s.done) return null;
  const nearby = stations(s).find(
    (p) => !p.checked && Math.abs(p.x - s.x) + Math.abs(p.z - s.z) <= (s.upgraded && p.id !== 'exit' ? 1 : 0),
  );
  if (!nearby || (nearby.id === 'exit' && !(s.room ? s.decision : s.clues.length === 2))) return null;
  return nearby.id;
}
export function fieldRank(s) {
  if (!s.done) return null;
  return s.steps <= 32 ? 'Or' : s.steps <= 44 ? 'Argent' : 'Bronze';
}
export function nextField(s, action) {
  if (!s || s.done || typeof action !== 'string') return null;
  if (Object.hasOwn(directions, action)) {
    const [dx, dz] = directions[action];
    if (s.steps >= Number.MAX_SAFE_INTEGER || !canStand(s.x + dx, s.z + dz)) return null;
    return { ...s, x: s.x + dx, z: s.z + dz, direction: action, steps: s.steps + 1 };
  }
  const op = OPERATIONS[s.id];
  const here = availableAction(s);
  const events = [...s.events, { x: s.x, z: s.z, steps: s.steps, direction: s.direction, action }];
  if (action === 'upgrade' && !s.upgraded && s.credits > 0)
    return { ...s, upgraded: true, credits: s.credits - 1, events };
  if ((here === 'a' || here === 'b') && action === here)
    return { ...s, clues: [...s.clues, here === 'a' ? 0 : 1], credits: s.credits + 1, events };
  if (here === 'decision' && op.choices.some(([id]) => action === id)) return { ...s, decision: action, events };
  if (here === 'exit' && action === 'exit') {
    if (s.room) return { ...s, done: true, events };
    return { ...s, room: 1, x: 0, z: 3, events };
  }
  return null;
}
export function fieldPath(s, x, z) {
  if (!canStand(x, z) || s.done) return null;
  const queue = [{ x: s.x, z: s.z, path: [] }],
    seen = new Set();
  for (let i = 0; i < queue.length; i++) {
    const pt = queue[i],
      key = pt.x + ',' + pt.z;
    if (seen.has(key)) continue;
    seen.add(key);
    if (pt.x === x && pt.z === z) return pt.path;
    for (const [name, [dx, dz]] of Object.entries(directions)) {
      if (canStand(pt.x + dx, pt.z + dz)) queue.push({ x: pt.x + dx, z: pt.z + dz, path: [...pt.path, name] });
    }
  }
  return null;
}
export function encodeField(s) {
  const { version, id, x, z, direction, steps, events } = s;
  return JSON.stringify({ version, id, x, z, direction, steps, events });
}
export function decodeField(bytes, id) {
  try {
    if (typeof bytes !== 'string' || bytes.length > 1800) return null;
    const v = JSON.parse(bytes);
    let s = startField(id);
    if (
      !s ||
      !v ||
      v.version !== 1 ||
      v.id !== id ||
      !Number.isSafeInteger(v.steps) ||
      v.steps < 0 ||
      typeof v.direction !== 'string' ||
      !Object.hasOwn(directions, v.direction) ||
      !Array.isArray(v.events) ||
      v.events.length > 6 ||
      Object.keys(v).length !== 7
    )
      return null;
    function go({ x, z, direction, steps }) {
      if (
        !Number.isSafeInteger(steps) ||
        steps < s.steps ||
        typeof direction !== 'string' ||
        !Object.hasOwn(directions, direction)
      )
        return false;
      if (steps === s.steps) return x === s.x && z === s.z && direction === s.direction;
      if (s.done || !canStand(x, z)) return false;
      const [dx, dz] = directions[direction],
        prior = fieldPath(s, x - dx, z - dz);
      if (!prior) return false;
      const extra = steps - s.steps - prior.length - 1;
      if (extra < 0 || extra % 2 !== 0) return false;
      s = { ...s, x, z, direction, steps };
      return true;
    }
    for (const e of v.events) {
      if (
        !e ||
        Object.keys(e).length !== 5 ||
        s.done ||
        !go(e) ||
        typeof e.action !== 'string' ||
        Object.hasOwn(directions, e.action)
      )
        return null;
      s = nextField(s, e.action);
      if (!s) return null;
    }
    return go(v) ? s : null;
  } catch {
    return null;
  }
}
export function loadField(storage, id) {
  try {
    const bytes = storage.getItem(operationKey(id));
    return bytes === null ? startField(id) : decodeField(bytes, id);
  } catch {
    return null;
  }
}
export function saveField(storage, s) {
  try {
    const bytes = encodeField(s);
    if (!decodeField(bytes, s.id)) return false;
    storage.setItem(operationKey(s.id), bytes);
    return true;
  } catch {
    return false;
  }
}
