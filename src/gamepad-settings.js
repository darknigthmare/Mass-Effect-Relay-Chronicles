import {
  DEFAULT_GAMEPAD_PROFILE, GAMEPAD_ACTIONS, GAMEPAD_BUTTONS, assignGamepadButton,
  gamepadLabels, normalizeGamepadProfile,
} from './gamepad-profile.js';

const TEST_MS = 15000;
const buttonList = GAMEPAD_BUTTONS.map((name, index) => `<option value="${index}">${name}</option>`).join('');

function bindings(title, fields) {
  return `<fieldset><legend>${title}</legend>${fields.map((name) => `
    <label><span>${GAMEPAD_ACTIONS[name]}</span>
      <select data-pad-bind="${name}" id="pad-bind-${name}">${buttonList}</select>
    </label>`).join('')}</fieldset>`;
}

function editorMarkup(labels) {
  return `<div class="pad-editor">
    <header>
      <div><p class="eyebrow">Options · RPG</p><h2 id="pad-editor-title">Configurer la manette</h2></div>
      <button type="button" data-pad-command="cancel" aria-label="Fermer sans appliquer">×</button>
    </header>
    <div class="pad-scroll" data-pad-edit>
      <p>Choisissez un bouton pour chaque action. Deux actions échangent leurs boutons en cas de conflit. Armax garde ses propres commandes.</p>
      <div class="pad-fields">
        ${bindings('Menus et dialogues', ['confirm', 'back', 'pause'])}
        ${bindings('Exploration', ['sprint', 'journal', 'map'])}
        ${bindings('Combat ATB', ['previous', 'next', 'quick'])}
        <fieldset>
          <legend>Confort</legend>
          <label><span>Course</span>
            <select id="pad-sprintMode" data-pad-option="sprintMode">
              <option value="hold">Maintenir</option><option value="toggle">Une pression</option>
            </select>
          </label>
          <label><span>Déplacement et menus</span>
            <select id="pad-swapSticks" data-pad-option="swapSticks">
              <option value="left">Stick gauche</option><option value="right">Stick droit</option>
            </select>
          </label>
          <label><span>Zone morte <b data-pad-percent></b></span>
            <input type="range" id="pad-deadZone" data-pad-option="deadZone" min="5" max="45" step="1">
          </label>
        </fieldset>
      </div>
      <p>L’autre stick fait défiler le texte. Augmentez la zone morte si le personnage se déplace seul. Avec « Une pression », appuyez à nouveau pour arrêter la course.</p>
    </div>
    <div class="pad-scroll pad-test" data-pad-test hidden>
      <h3>Essai libre · <span data-pad-countdown></span></h3>
      <p>Essayez les boutons et les sticks. Pendant ce test, aucune commande n’est transmise au jeu.</p>
      <div class="pad-test-readings">
        <div class="pad-test-stick" aria-hidden="true"><i></i></div>
        <div><p data-pad-motion></p><p data-pad-press></p></div>
      </div>
      <div data-pad-actions></div>
    </div>
    <footer>
      <p role="status" data-pad-status></p>
      <div data-pad-edit>
        <p>Commandes actives jusqu’à l’application · ${labels.confirm} pour valider · ${labels.back} pour annuler</p>
        <div class="pad-buttons">
          <button type="button" class="secondary" data-pad-command="reset">Par défaut</button>
          <button type="button" class="secondary" data-pad-command="test">Tester</button>
          <button type="button" class="secondary" data-pad-command="cancel">Annuler</button>
          <button type="button" class="primary" data-pad-command="apply">Appliquer</button>
        </div>
      </div>
      <button type="button" class="secondary" data-pad-command="end-test" hidden>Terminer le test · Échap</button>
    </footer>
  </div>`;
}

// The panel owns a draft. Its controls always use the current profile, including
// after swapping Confirm and Back. The preview samples a second, isolated input.
export function createGamepadSettings({ doc, store, createSampler, isDown, focus, reset }) {
  let panel = null, source = null, draft, trial = null;
  const find = (selector) => panel.querySelector(selector);
  function status(text) { find('[data-pad-status]').textContent = text; }
  function paint(message) {
    for (const select of panel.querySelectorAll('[data-pad-bind]')) {
      select.value = String(draft.bindings[select.dataset.padBind]);
    }
    find('#pad-deadZone').value = String(draft.deadZone);
    find('[data-pad-percent]').textContent = draft.deadZone + ' %';
    find('#pad-deadZone').setAttribute('aria-valuetext', draft.deadZone + ' %');
    find('#pad-swapSticks').value = draft.swapSticks ? 'right' : 'left';
    find('#pad-sprintMode').value = draft.sprintMode;
    status(message);
  }
  function input(event) {
    if (trial) return;
    const { padBind, padOption } = event.target.dataset;
    const { value } = event.target;
    if (padBind) {
      const result = assignGamepadButton(draft, padBind, Number(value));
      if (!result || result.profile === draft) return;
      draft = result.profile;
      const swapped = result.swapped;
      const feedback = swapped ? ` Échange avec « ${GAMEPAD_ACTIONS[swapped]} » (${GAMEPAD_BUTTONS[draft.bindings[swapped]]}).` : '';
      paint(`${GAMEPAD_ACTIONS[padBind]} · ${GAMEPAD_BUTTONS[draft.bindings[padBind]]}.${feedback}`);
    } else if (padOption) {
      const next = padOption === 'deadZone' ? Number(value) : padOption === 'swapSticks' ? value === 'right' : value;
      if (draft[padOption] === next) return;
      const checked = normalizeGamepadProfile({ ...draft, [padOption]: next });
      if (!checked) return;
      draft = checked;
      paint('Réglage préparé. Testez-le ou appliquez-le.');
    }
  }
  function showTrial(on) {
    for (const area of panel.querySelectorAll('[data-pad-edit]')) area.hidden = on;
    find('[data-pad-test]').hidden = !on;
    find('[data-pad-command="end-test"]').hidden = !on;
    find('header button').hidden = on;
    reset();
  }
  function beginTrial() {
    trial = { sampler: createSampler(draft), until: null, device: null };
    showTrial(true);
    find('[data-pad-countdown]').textContent = '15 s';
    find('[data-pad-actions]').innerHTML = Object.entries(draft.bindings).map(([action, index]) =>
      `<div data-pad-index="${index}"><strong>${GAMEPAD_BUTTONS[index]}</strong>${GAMEPAD_ACTIONS[action]}</div>`).join('');
    status('Relâchez les commandes pour commencer.');
    focus(find('[data-pad-command="end-test"]'));
  }
  function endTrial() {
    if (!trial) return;
    trial = null;
    showTrial(false);
    status('Essai terminé. Vos changements attendent votre validation.');
    focus(find('[data-pad-command="test"]'));
  }
  function testInput(pads, now) {
    if (!trial) return;
    if (trial.until === null) trial.until = now + TEST_MS;
    if (now >= trial.until) return endTrial();
    const input = trial.sampler.sample(pads, now, 'explore');
    const pad = Array.from(pads || []).find((item) => item?.index === input.index && input.connected);
    const device = !pad ? 'Aucune manette standard détectée. Appuyez sur un bouton pour la connecter.'
      : input.ready ? 'Manette connectée. Le test utilise vos réglages préparés.' : 'Relâchez les boutons et les sticks.';
    if (trial.device !== device) { status(device); trial.device = device; }
    const remaining = Math.ceil((trial.until - now) / 1000) + ' s';
    const { right, forward, sprint } = input.movement;
    const x = Math.round(right * 100), y = Math.round(forward * 100);
    const pressed = Array.from(pad?.buttons || [], (value, index) => isDown(value) && GAMEPAD_BUTTONS[index]).filter(Boolean);
    const labels = gamepadLabels(draft);
    const scroll = input.ready ? Math.round((pad.axes?.[draft.swapSticks ? 1 : 3] || 0) * 100) : 0;
    const readout = [remaining, x, y, sprint, scroll, pressed.join(' + ')].join('/');
    if (trial.readout === readout) return;
    trial.readout = readout;
    find('[data-pad-countdown]').textContent = remaining;
    const dot = find('.pad-test-stick i');
    dot.style.left = 50 + x * .44 + '%';
    dot.style.top = 50 - y * .44 + '%';
    find('[data-pad-motion]').textContent = `${labels.stick} · X ${x} % · Y ${y} % · Course ${sprint ? 'active' : 'inactive'}`;
    find('[data-pad-press]').textContent = `${labels.scroll} · Axe vertical ${scroll} % · ${pressed.join(' + ') || 'Aucun bouton'}`;
    for (const action of panel.querySelectorAll('[data-pad-index]')) {
      action.classList.toggle('pressed', isDown(pad?.buttons?.[action.dataset.padIndex]));
    }
  }
  function close(apply = false) {
    if (!panel) return;
    if (apply && !store.apply(draft)) return status('Configuration invalide. Vérifiez les boutons.');
    const trigger = source;
    panel.close();
    panel.remove();
    panel = source = trial = null;
    reset();
    if (trigger?.isConnected) {
      focus(trigger);
      const note = doc.querySelector('[data-gamepad-saved]');
      if (note) note.textContent = apply ? store.status : 'Modifications annulées.';
    }
  }
  function click(event) {
    const command = event.target.closest('[data-pad-command]')?.dataset.padCommand;
    if (command === 'end-test') return endTrial();
    if (trial) return;
    if (command === 'cancel' || command === 'apply') close(command === 'apply');
    if (command === 'reset') {
      draft = DEFAULT_GAMEPAD_PROFILE;
      paint('Configuration standard préparée. Appliquez pour la conserver.');
    }
    if (command === 'test') beginTrial();
  }
  function back() { if (trial) endTrial(); else close(); }
  function open(event) {
    const trigger = event.target.closest?.('[data-gamepad-options]');
    if (!trigger || panel) return;
    source = trigger;
    draft = store.profile;
    panel = doc.createElement('dialog');
    panel.className = 'gamepad-settings';
    panel.setAttribute('aria-labelledby', 'pad-editor-title');
    panel.innerHTML = editorMarkup(gamepadLabels(draft));
    panel.addEventListener('input', input);
    panel.addEventListener('change', input);
    panel.addEventListener('click', click);
    panel.addEventListener('cancel', (event) => { event.preventDefault(); back(); });
    doc.body.appendChild(panel);
    paint(store.status || 'Ces réglages sont propres à cet appareil.');
    panel.showModal();
    focus(find('#pad-bind-confirm'));
    reset();
  }
  doc?.addEventListener?.('click', open);
  return {
    back, testInput, endTrial,
    get panel() { return panel; },
    get testing() { return !!trial; },
    dispose() { doc?.removeEventListener?.('click', open); close(); },
  };
}
