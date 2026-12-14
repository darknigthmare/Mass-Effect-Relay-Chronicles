import { armaxMeleeBounds, armaxShotBounds } from './armax-hitboxes.js';
import { FLOOR } from './armax-view.js';
import { canTag } from './armax-team.js';
import { practiceLabel } from './armax-practice.js';
import { createPracticeLab, practiceDummies, practiceLessons, practiceLineup } from './armax-practice-lab.js';

const button = (id, label, extra = '') =>
  `<button type="button" class="secondary" data-armax="practice-${id}" ${extra}>${label}</button>`;

const tabButton = (id, label) => button(id, label, `aria-controls="practice-${id}" aria-expanded="false"`);

function field(key, title, values, selected) {
  return `<label>${title}<select data-practice-field="${key}">${Object.entries(values)
    .map(([v, text]) => `<option value="${v}"${String(selected) === v ? ' selected' : ''}>${text}</option>`)
    .join('')}</select></label>`;
}

function playerFields(index, teamMode) {
  const reserve = index >= 2;
  const hp = { 25: '25 %', 50: '50 %', 100: '100 %' };
  if (reserve) hp[0] = 'KO';
  const meter = teamMode
    ? { 0: 0, 25: 25, 50: 50, 100: 100, 200: 200, 300: 300 }
    : { 0: 0, 100: 100, 200: 200, 300: 300 };
  return `<fieldset><legend>J${1 + (index % 2)}${reserve ? ' · Réserve' : ''}</legend>
    ${field('hp' + index, 'Vie', hp, 100)}
    ${field('shield' + index, 'Protection', { 0: 'Vide', 50: '50 %', 100: '100 %' }, 100)}
    ${reserve ? '' : field('meter' + index, teamMode ? 'Coordination' : 'Jauge', meter, 0)}
    ${field('salvos' + index, 'Salves', [0, 1, 2, 3], 3)}
    ${field('reserves' + index, 'Réserves', [0, 1, 2], 2)}
  </fieldset>`;
}

export function practiceMarkup(dummy) {
  return `<div class="armax-practice">
    <div class="practice-overlay">
      <div class="practice-goal" data-practice-goal hidden>
        <span role="status"></span>
        ${button('next', 'Suivant', 'hidden')}${button('free', 'Libre')}
      </div>
      <div class="practice-signal" data-practice-signal hidden>
        <span></span>${button('halt', 'Arrêter')}
      </div>
    </div>
    ${button('toggle', '<svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4h16M2 10h16M2 16h16M7 1v6m6 0v6m-6 0v6" stroke="currentColor" stroke-width="2"/></svg>Labo<kbd>F2</kbd>', 'aria-controls="armax-lab" aria-expanded="false" aria-keyshortcuts="F2" title="Laboratoire · F2" aria-label="Ouvrir le laboratoire"')}
    <section class="practice-menu" data-practice-menu id="armax-lab" aria-label="Laboratoire d’entraînement" hidden>
      <div class="practice-bar">
        <strong>Entraînement</strong>
        ${button('reset', 'Réinitialiser')}${button('dismiss', 'Fermer')}
      </div>
      <div class="practice-nav">
        ${tabButton('lessons', 'Exercices')}${tabButton('settings', 'Réglages')}${tabButton('analysis', 'Analyse')}
      </div>
      <div class="practice-body">
        <div class="practice-context"></div>
        <section class="practice-drawer" id="practice-lessons" data-practice-panel="lessons" hidden>
          <label>Exercice guidé<select data-practice-lesson></select></label>
          ${button('lesson', 'Commencer')}
        </section>
        <section class="practice-drawer" id="practice-settings" data-practice-panel="settings" hidden>
          <div class="practice-layout">
            ${field('side', 'Côté de J1', { left: 'Gauche', right: 'Droite' }, 'left')}
            ${field('position', 'Position', { start: 'Départ', mid: 'Mi-distance', close: 'Au contact', wall: 'Cible au mur' }, 'start')}
            ${field('dummy', 'Mannequin', practiceDummies, dummy)}
          </div>
          <div class="practice-players"></div>
          ${button('apply', 'Appliquer en mode libre')}
          <small data-practice-reset-info>La protection revient après cinq secondes sans combat.</small>
        </section>
        <section class="practice-drawer" id="practice-analysis" data-practice-panel="analysis" hidden>
          <div class="practice-readout"><strong data-practice-result></strong><span data-practice-distance></span></div>
          ${button('boxes', 'Zones de contact', 'aria-pressed="false"')}
          <ol aria-label="Entrées, les plus récentes en premier" data-practice-history></ol>
          <small>1 pas = 1/60 s. Points aux pieds et au centre des tirs. Orange pour la mêlée, bleu pour les tirs, pointillés pendant la préparation.</small>
        </section>
        <output data-practice aria-live="off"></output>
        <div class="practice-tape" data-practice-tape>
          ${button('close', 'Au contact')}${button('meter', 'Jauge max')}${button('demo', 'Démo duo J2', 'hidden')}
          ${button('record', 'Enregistrer')}${button('play', 'Boucle')}${button('stop', 'Arrêter')}
        </div>
      </div>
    </section>
  </div>`;
}

export function practicePanelOpen(root) {
  return !!root.querySelector('.armax-practice:not([hidden]) [data-practice-menu]:not([hidden])');
}

// Keep a single set of lesson controls. Inside the open panel they belong to
// its tab order. During combat they stay directly reachable on the HUD.
export function togglePracticePanel(root, open = !practicePanelOpen(root)) {
  const panel = root.querySelector('.armax-practice');
  if (!panel || (open && panel.hidden)) return false;
  const menu = panel.querySelector('[data-practice-menu]');
  if (open === !menu.hidden) return open;
  const read = (key) => panel.querySelector(`[data-armax="practice-${key}"]`);
  const trigger = read('toggle');
  panel.closest('.armax-match').classList.toggle('armax-lab-open', open);
  menu.hidden = !open;
  trigger.hidden = open;
  trigger.setAttribute('aria-expanded', String(open));
  read('halt').hidden = open || read('stop').disabled;
  const slot = panel.querySelector(open ? '.practice-context' : '.practice-overlay');
  slot.append(panel.querySelector('[data-practice-goal]'), panel.querySelector('[data-practice-signal]'));
  if (open) {
    menu.querySelector('.practice-body').scrollTop = 0;
    const focus = read('stop').disabled ? read('lessons') : read('stop');
    focus.focus({ preventScroll: true });
    if (focus === read('stop')) focus.scrollIntoView({ block: 'nearest' });
  } else {
    for (const drawer of menu.querySelectorAll('[data-practice-panel]')) {
      drawer.hidden = true;
      read(drawer.dataset.practicePanel).setAttribute('aria-expanded', 'false');
    }
    if (!panel.hidden) trigger.focus({ preventScroll: true });
  }
  return open;
}

function drawBoxes(root, state, show) {
  let overlay = root.querySelector('[data-practice-boxes]');
  if (!show) {
    overlay?.remove();
    return;
  }
  if (!overlay) {
    overlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    overlay.setAttribute('viewBox', '-8 0 16 9');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.setAttribute('data-practice-boxes', '');
    root.querySelector('.armax-arena-wrap').append(overlay);
  }
  // The arena view adapts this SVG's viewBox to the camera on each render.
  // Portrait offsets have no effect on the foot collision anchors.
  const floor = 9 - FLOOR;
  const point = (x, y) => `<circle cx="${x}" cy="${floor - y}" r=".105"/>`;
  function box({ left, right, bottom, top }, kind, pending = false) {
    return `<rect class="${kind}" x="${left}" y="${floor - top}" width="${right - left}" height="${top - Math.max(0, bottom)}"${pending ? ' stroke-dasharray=".13 .09"' : ''}/>`;
  }
  overlay.innerHTML =
    state.players
      .map((p) => {
        const a = p.action;
        const melee =
          a &&
          !a.trap &&
          !a.ranged &&
          !a.reactive &&
          !a.utility &&
          (a.damage > 0 || a.effect === 'stasis') &&
          a.frame <= a.startup + a.active;
        return (melee ? box(armaxMeleeBounds(p, a), 'reach', a.frame <= a.startup) : '') + point(p.x, p.y);
      })
      .join('') +
    state.projectiles
      .map((shot) => {
        const side = 1 - shot.owner,
          team = state.teams?.[side];
        const bounds = armaxShotBounds(state.players[side], shot);
        const support = team?.assist && !shot.trap ? box(armaxShotBounds(team.partner, shot), 'target') : '';
        return box(bounds, 'target', shot.armed > 0) + support + point(shot.x, shot.y);
      })
      .join('');
}

export function createPracticeSession(dummy) {
  const lab = createPracticeLab(dummy);
  let boxes = false,
    choices,
    previousHistory;
  let tick = 0,
    analyzing = false;

  function control(action, state, root) {
    const panel = root.querySelector('.armax-practice');
    if (action === 'toggle' || action === 'dismiss') {
      togglePracticePanel(root, action === 'toggle' ? undefined : false);
      return state;
    }
    if (['lessons', 'settings', 'analysis'].includes(action)) {
      for (const drawer of panel.querySelectorAll('[data-practice-panel]')) {
        const key = drawer.dataset.practicePanel;
        drawer.hidden = key !== action || !drawer.hidden;
        panel
          .querySelector(`[data-armax="practice-${key}"]`)
          .setAttribute('aria-expanded', String(!drawer.hidden));
      }
      panel.querySelector('.practice-body').scrollTop = 0;
      return state;
    }
    if (action === 'boxes') {
      boxes = !boxes;
      return state;
    }
    let data;
    if (action === 'lesson') data = { lesson: panel.querySelector('[data-practice-lesson]').value };
    if (action === 'apply')
      data = Object.fromEntries(
        [...panel.querySelectorAll('[data-practice-field]')].map((el) => [
          el.dataset.practiceField,
          el.value,
        ]),
      );
    const next = lab.control(action === 'halt' ? 'stop' : action, state, data);
    if (next !== state || ['meter', 'record', 'play', 'stop', 'halt'].includes(action)) {
      togglePracticePanel(root, false);
      if (['next', 'free', 'halt'].includes(action))
        panel.querySelector('[data-armax="practice-toggle"]').focus({ preventScroll: true });
    }
    return next;
  }

  function paint(root, state) {
    const panel = root.querySelector('.armax-practice');
    const el = (selector) => panel.querySelector(selector);
    const command = (id) => el(`[data-armax="practice-${id}"]`);
    panel.hidden = state.phase !== 'playing' || state.paused;
    drawBoxes(root, state, boxes && !panel.hidden && !state.duo);
    if (panel.hidden) {
      togglePracticePanel(root, false);
      analyzing = false;
      return;
    }
    if (!choices) {
      choices = practiceLessons(state);
      el('[data-practice-lesson]').innerHTML = choices
        .map((item, index) => `<option value="${item.id}">${index + 1}. ${item.label}</option>`)
        .join('');
      const lineup = practiceLineup(state);
      const fields = el('.practice-players');
      fields.innerHTML = lineup.map((p, i) => playerFields(i, state.teamMode)).join('');
      command('demo').hidden = !canTag(state.teamMode);
      if (state.teams) {
        const dummy = el('[data-practice-field="dummy"]');
        for (const item of choices) dummy.add(new Option(item.label + ' J2', item.id));
        el('[data-practice-reset-info]').textContent =
          'Les actions du mannequin utilisent la coordination de J2. Réinitialiser rétablit les meneurs de départ et les réglages des réserves.';
      }
      lineup.forEach((p, i) => {
        if (state.teams) fields.children[i].querySelector('legend').append(' · ' + p.profile.name);
        el(`[data-practice-field="salvos${i}"]`).parentElement.hidden = p.kit?.salvos == null;
        el(`[data-practice-field="reserves${i}"]`).parentElement.hidden = p.specialCharges == null;
      });
    }
    const status =
      lab.mode === 'record'
        ? 'Enregistrement J2'
        : lab.mode === 'play'
          ? 'Boucle J2'
          : lab.demo
            ? 'Démo duo J2 · Garde pour bloquer · Réinitialiser pour quitter'
            : 'Entraînement';
    const labels = state.players.map(
      (p, i) =>
        `J${i + 1} · ${practiceLabel(p)}${p.combo?.count ? ' · ' + p.combo.count + (p.combo.count === 1 ? ' coup / ' : ' coups / ') + p.combo.damage + ' dégâts' : ''}`,
    );
    const duration = (lab.length / 60).toFixed(1).replace('.', ',') + ' s';
    const summary = el('[data-practice]');
    const summaryText = [lab.length ? status + ' · ' + duration : lab.demo ? status : '', ...labels]
      .filter(Boolean)
      .join('\n');
    if (summary.textContent !== summaryText) summary.textContent = summaryText;
    const signal = el('[data-practice-signal]');
    signal.hidden = lab.mode === 'idle' && !lab.demo;
    if (!signal.hidden) {
      signal.firstElementChild.textContent =
        lab.mode === 'idle' ? 'Démo duo · Garde pour bloquer' : status + ' · ' + duration;
      command('halt').hidden = lab.mode === 'idle' || practicePanelOpen(root);
    }
    const goal = el('[data-practice-goal]');
    goal.hidden = !lab.task;
    el('[data-practice-tape]').hidden = !!lab.task;
    if (lab.task) {
      const index = choices.findIndex((c) => c.id === lab.task.id);
      goal.dataset.complete = String(lab.complete);
      const text = `${index + 1}/${choices.length} · ${lab.task.label} · ${lab.complete ? 'Exercice réussi' : lab.task.hint}`;
      if (goal.firstElementChild.textContent !== text) goal.firstElementChild.textContent = text;
      command('next').hidden = !lab.complete || index === choices.length - 1;
    }
    command('play').disabled = !lab.length;
    command('stop').disabled = lab.mode === 'idle';
    command('record').disabled = lab.mode === 'record';
    analyzing = !el('[data-practice-panel="analysis"]').hidden;
    if (analyzing) {
      command('boxes').setAttribute('aria-pressed', String(boxes));
      el('[data-practice-result]').textContent = lab.diagnosis || 'En attente d’un coup';
      el('[data-practice-distance]').textContent =
        'Distance · ' +
        Math.abs(state.players[0].x - state.players[1].x)
          .toFixed(2)
          .replace('.', ',');
      const history = el('[data-practice-history]');
      if (previousHistory !== lab.history[0]) {
        previousHistory = lab.history[0];
        history.replaceChildren(
          ...lab.history.map((entry) => {
            const li = document.createElement('li');
            li.textContent = `${entry.tick} · ${entry.side} · ${entry.command}`;
            return li;
          }),
        );
      }
    }
  }

  return {
    get revision() {
      return lab.revision + (boxes || analyzing ? tick : 0);
    },
    get mode() {
      return lab.mode;
    },
    get length() {
      return lab.length;
    },
    stop: lab.stop,
    inputs: lab.inputs,
    control,
    paint,
    observe(state, inputs) {
      lab.observe(state, inputs);
      tick = state.ticks;
    },
  };
}
