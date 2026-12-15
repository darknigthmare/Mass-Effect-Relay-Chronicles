// The escort's crossing precedes the final confrontation. No fleet or Council
// outcome is decided here. Only the legal sequence of local orders is saved.
const stages = [
  {
    title: 'Le dernier quai',
    radio: 'Les Geths encerclent les quais. Trois navettes civiles attendent le départ. La tour ne répond plus.',
    options: [
      {
        id: 'escort',
        label: 'Escorter les navettes',
        detail: 'Deux frégates ouvrent une sortie. Le quai reste exposé.',
        saved: 78,
        hull: -18,
        seconds: 50,
        result: 'Le premier convoi a quitté les quais sous escorte.',
      },
      {
        id: 'relay',
        label: 'Rétablir les balises',
        detail: 'Une équipe réactive le guidage pour la prochaine vague.',
        saved: 36,
        hull: -5,
        seconds: 25,
        result: 'Balises en ligne. Les pilotes voient les deux passages.',
      },
    ],
  },
  {
    title: 'La brèche',
    radio: 'Une section de l’anneau vient de céder. Le commando doit franchir la brèche pour rejoindre la tour.',
    options: [
      {
        id: 'arc',
        label: 'Longer l’anneau',
        detail: 'Rallier les survivants des galeries et dégager un second quai.',
        saved: 42,
        hull: -10,
        seconds: 38,
        result: 'Le second quai est ouvert. Les équipes médicales y convergent.',
      },
      {
        id: 'spire',
        label: 'Traverser la flèche',
        detail: 'Prendre la passerelle centrale pour gagner du temps.',
        saved: 22,
        hull: -16,
        seconds: 15,
        result: 'Passerelle franchie. Le commando atteint le pied de la tour.',
      },
    ],
  },
  {
    title: 'Dernière rotation',
    radio: 'Les secours signalent des blessés près des docks. Une seule frégate peut encore quitter la formation.',
    options: [
      {
        id: 'rescue',
        label: 'Recueillir les blessés',
        detail: 'Retarder la relève pour évacuer le dernier groupe accessible.',
        saved: 48,
        hull: -25,
        seconds: 55,
        result: 'Les blessés sont à bord. Les navettes gagnent la zone de repli.',
      },
      {
        id: 'cover',
        label: 'Renforcer les quais',
        detail: 'Rétablir les cloisons et maintenir un refuge dans la station.',
        saved: 22,
        hull: 18,
        seconds: 26,
        result: 'Les cloisons tiennent. Un poste de secours reste en service.',
      },
    ],
  },
  {
    title: 'Accès à la tour',
    radio:
      'Les couloirs sont ouverts. Saren est plus haut dans la tour. La flotte attendra vos ordres sur le sort du Conseil.',
    options: [],
  },
];

export const siegeCapacity = 190;

function data(obj, key) {
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d?.enumerable && Object.hasOwn(d, 'value') ? d.value : undefined;
}

// Never invoke an accessor or trust a derived total when decoding a save.
export function validSiegeSnapshot(raw) {
  try {
    if (
      !raw ||
      typeof raw !== 'object' ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(raw)) ||
      Reflect.ownKeys(raw).length !== 2 ||
      data(raw, 'version') !== 1
    )
      return false;
    const orders = data(raw, 'orders');
    if (
      !Array.isArray(orders) ||
      Object.getPrototypeOf(orders) !== Array.prototype ||
      orders.length > 3 ||
      Reflect.ownKeys(orders).length !== orders.length + 1
    )
      return false;
    for (let i = 0; i < orders.length; i++) {
      const id = data(orders, i);
      if (!stages[i].options.some((o) => o.id === id)) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function issueSiegeOrder(snapshot, id) {
  if (!validSiegeSnapshot(snapshot) || !stages[snapshot.orders.length].options.some((o) => o.id === id)) return null;
  return { version: 1, orders: [...snapshot.orders, id] };
}

function optionView(option, orders) {
  const o = { ...option };
  if (orders[0] === 'relay' && o.id === 'arc') {
    o.saved += 18;
    o.detail = 'Les balises guident une navette de plus vers le second quai.';
  }
  if (orders[0] === 'relay' && o.id === 'spire') {
    o.saved += 8;
    o.hull += 8;
    o.detail = 'Les balises sécurisent le raccourci par la passerelle centrale.';
  }
  if (orders[1] === 'arc' && o.id === 'rescue') {
    o.saved += 18;
    o.detail = 'Le second quai permet d’embarquer une équipe médicale de plus.';
  }
  if (orders[1] === 'spire' && o.id === 'cover') {
    o.seconds -= 8;
    o.detail = 'Déployer les secours depuis la passerelle centrale toute proche.';
  }
  return o;
}

export function siegeView(snapshot) {
  if (!validSiegeSnapshot(snapshot)) return null;
  const orders = snapshot.orders;
  const phase = orders.length;
  const { title, radio, options } = stages[phase];
  const reports = orders.map((id, i) =>
    optionView(
      stages[i].options.find((o) => o.id === id),
      orders,
    ),
  );
  const total = (key) => reports.reduce((a, b) => a + b[key], 0);
  return {
    phase,
    title,
    radio,
    reports,
    options: options.map((o) => optionView(o, orders)),
    saved: total('saved'),
    hull: 74 + total('hull'),
    seconds: total('seconds'),
    route: orders[1] || null,
    complete: phase === 3,
  };
}
