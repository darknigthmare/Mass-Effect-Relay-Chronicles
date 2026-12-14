// Only the RPG consumes a stored profile. Other Gamepad API clients, including
// Armax, keep the standard layout unless they explicitly pass a different one.
export const GAMEPAD_PROFILE_KEY = 'relay-chronicles.gamepad.v1';
export const GAMEPAD_BUTTONS = Object.freeze([
  'A / Croix', 'B / Rond', 'X / Carré', 'Y / Triangle', 'LB', 'RB', 'LT', 'RT', 'View', 'Start', 'L3', 'R3',
]);

export const GAMEPAD_ACTIONS = Object.freeze({
  confirm: 'Valider et interagir', back: 'Retour et annulation', pause: 'Pause',
  sprint: 'Courir et accélérer', journal: 'Journal', map: 'Carte',
  previous: 'Équipier précédent', next: 'Équipier suivant', quick: 'Tir rapide',
});

export const DEFAULT_GAMEPAD_PROFILE = Object.freeze({
  version: 1,
  bindings: Object.freeze({ confirm: 0, back: 1, pause: 9, sprint: 7, journal: 3, map: 8, previous: 4, next: 5, quick: 2 }),
  deadZone: 20, swapSticks: false, sprintMode: 'hold',
});

function plainData(value, shape) {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return false;
  const keys = Reflect.ownKeys(value);
  return keys.length === Object.keys(shape).length && keys.every((key) => {
    const field = Object.getOwnPropertyDescriptor(value, key);
    return Object.hasOwn(shape, key) && field.enumerable && Object.hasOwn(field, 'value');
  });
}

// The d-pad, platform button and non-standard indices cannot become actions.
// Keep the two layers immutable so a draft cannot change live input in place.
function validButton(value) {
  return Number.isInteger(value) && value >= 0 && value < GAMEPAD_BUTTONS.length;
}
export function normalizeGamepadProfile(raw) {
  if (raw === undefined) return DEFAULT_GAMEPAD_PROFILE;
  if (typeof raw === 'string') {
    if (raw.length > 2048) return null;
    try { raw = JSON.parse(raw); } catch { return null; }
  }
  if (!plainData(raw, DEFAULT_GAMEPAD_PROFILE) || !plainData(raw.bindings, GAMEPAD_ACTIONS)) return null;
  const { version, bindings, deadZone, swapSticks, sprintMode } = raw;
  const indices = Object.values(bindings);
  if (version !== 1 || !indices.every(validButton) || new Set(indices).size !== indices.length ||
      !Number.isInteger(deadZone) || deadZone < 5 || deadZone > 45 ||
      typeof swapSticks !== 'boolean' || !['hold', 'toggle'].includes(sprintMode)) return null;
  return Object.freeze({ version, bindings: Object.freeze({ ...bindings }), deadZone, swapSticks, sprintMode });
}

export function assignGamepadButton(profile, action, button) {
  if (!Object.hasOwn(GAMEPAD_ACTIONS, action) || !validButton(button)) return null;
  const bindings = { ...profile.bindings };
  if (bindings[action] === button) return { profile, swapped: null };
  const swapped = Object.keys(bindings).find((key) => bindings[key] === button) ?? null;
  if (swapped) bindings[swapped] = bindings[action];
  bindings[action] = button;
  return { profile: normalizeGamepadProfile({ ...profile, bindings }), swapped };
}

export function gamepadLabels(profile) {
  const labels = Object.fromEntries(Object.entries(profile.bindings).map(([key, index]) => [key, GAMEPAD_BUTTONS[index]]));
  return Object.freeze({
    ...labels,
    stick: profile.swapSticks ? 'STICK DROIT' : 'STICK GAUCHE',
    scroll: profile.swapSticks ? 'Stick gauche' : 'Stick droit',
    sprintMode: profile.sprintMode,
    signature: JSON.stringify(profile),
  });
}

export function gamepadHelp(labels) {
  const sprint = labels.sprintMode === 'toggle' ? 'Une pression sur ' + labels.sprint + ' active ou arrête la course.' : 'Maintenez ' + labels.sprint + ' pour courir.';
  return `Manette standard. Déplacez-vous avec le ${labels.stick.toLowerCase()} ou la croix directionnelle. ${sprint} ${labels.confirm} confirme, interagit ou ouvre le clavier à l’écran. ${labels.back} revient en arrière. ${labels.pause} ouvre la pause. ${labels.journal} ouvre le journal et ${labels.map} la carte en exploration. Dans les menus, utilisez gauche et droite pour changer une valeur et le ${labels.scroll.toLowerCase()} pour faire défiler le texte. En combat, ${labels.previous} et ${labels.next} changent d’équipier. ${labels.quick} déclenche le tir rapide. Pour modifier ces commandes, ouvrez Options puis Configurer la manette.`;
}

export function createGamepadProfileStore(storage) {
  let profile = DEFAULT_GAMEPAD_PROFILE;
  let status = '';
  try {
    const value = storage?.getItem?.(GAMEPAD_PROFILE_KEY);
    if (value != null) {
      const loaded = normalizeGamepadProfile(value);
      if (loaded) profile = loaded;
      else status = 'Réglages illisibles. La configuration standard est active.';
    }
  } catch {
    status = 'Lecture impossible sur cet appareil. La configuration standard est active.';
  }
  function apply(draft) {
    const checked = normalizeGamepadProfile(draft);
    if (!checked || draft === undefined) return false;
    profile = checked;
    try {
      storage.setItem(GAMEPAD_PROFILE_KEY, JSON.stringify(profile));
      status = 'Configuration enregistrée sur cet appareil.';
    } catch {
      status = 'Configuration appliquée pour cette session. Le stockage local est indisponible.';
    }
    return true;
  }
  return { apply, get profile() { return profile; }, get status() { return status; } };
}
