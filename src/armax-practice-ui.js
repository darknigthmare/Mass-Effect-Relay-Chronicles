import { armaxMeleeBounds, armaxShotBounds } from './armax-hitboxes.js';
import { FLOOR } from './armax-view.js';
import { practiceLabel } from './armax-practice.js';
import { createPracticeLab, practiceDummies, practiceLessons } from './armax-practice-lab.js';

const button = (id, label, extra = '') =>
  `<button type="button" class="secondary" data-armax="practice-${id}" ${extra}>${label}</button>`;

function field(key, title, values, selected) {
  return `<label>${title}<select data-practice-field="${key}">${Object.entries(values)
    .map(([v, text]) => `<option value="${v}"${String(selected) === v ? ' selected' : ''}>${text}</option>`)
    .join('')}</select></label>`;
}

function playerFields(index) {
  return `<fieldset><legend>J${index + 1}</legend>
    ${field('hp' + index, 'Vie', { 25: '25 %', 50: '50 %', 100: '100 %' }, 100)}
    ${field('shield' + index, 'Protection', { 0: 'Vide', 50: '50 %', 100: '100 %' }, 100)}
    ${field('meter' + index, 'Jauge', { 0: 0, 100: 100, 200: 200, 300: 300 }, 0)}
    ${field('salvos' + index, 'Salves', [0, 1, 2, 3], 3)}
    ${field('reserves' + index, 'Réserves', [0, 1, 2], 2)}
  </fieldset>`;
}

export function practiceMarkup(dummy) {
  return `<div class="armax-practice">
    <output data-practice aria-live="off"></output>
    <div class="practice-goal" data-practice-goal hidden>
      <span role="status"></span>
      ${button('next', 'Suivant', 'hidden')}${button('free', 'Libre')}
    </div>
    <div class="practice-nav">
      ${button('lessons', 'Exercices')}${button('settings', 'Réglages')}${button('analysis', 'Analyse')}${button('reset', 'Réinitialiser')}
    </div>
    <div class="practice-nav" data-practice-tape>
      ${button('close', 'Au contact')}${button('meter', 'Jauge max')}${button('record', 'Enregistrer')}${button('play', 'Boucle')}${button('stop', 'Arrêter')}
    </div>
    <section class="practice-drawer" data-practice-panel="lessons" hidden>
      <label>Exercice guidé<select data-practice-lesson></select></label>
      ${button('lesson', 'Commencer')}
      <small>Le parcours dépend des deux combattants et des règles. Les exercices ne modifient pas la campagne.</small>
    </section>
    <section class="practice-drawer" data-practice-panel="settings" hidden>
      <div class="practice-layout">
        ${field('side', 'Côté de J1', { left: 'Gauche', right: 'Droite' }, 'left')}
        ${field('position', 'Position', { start: 'Départ', mid: 'Mi-distance', close: 'Au contact', wall: 'Cible au mur' }, 'start')}
        ${field('dummy', 'Mannequin', practiceDummies, dummy)}
      </div>
      <div class="practice-players">${playerFields(0)}${playerFields(1)}</div>
      ${button('apply', 'Appliquer en mode libre')}
      <small>Une protection incomplète commence à se recharger après cinq secondes sans combat.</small>
    </section>
    <section class="practice-drawer" data-practice-panel="analysis" hidden>
      <div class="practice-readout"><strong data-practice-result></strong><span data-practice-distance></span></div>
      ${button('boxes', 'Zones de contact', 'aria-pressed="false"')}
      <ol aria-label="Dernières entrées, de la plus récente à la plus ancienne" data-practice-history></ol>
      <small>Chaque pas dure 1/60 s. Les points marquent les pieds et les centres des tirs. Portée de mêlée en orange, exposition aux projectiles en bleu. Les pointillés indiquent la préparation.</small>
    </section>
  </div>`;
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
  // Match the orthographic camera's centred 16:9 area, with the origin on
  // the floor. Portrait offsets have no effect on the foot collision anchors.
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
        const bounds = armaxShotBounds(state.players[1 - shot.owner], shot);
        return box(bounds, 'target', shot.armed > 0) + point(shot.x, shot.y);
      })
      .join('');
}

export function createPracticeSession(dummy) {
  const lab = createPracticeLab(dummy);
  let tab = '',
    boxes = false,
    choices,
    previousHistory;
  let tick = 0,
    reveal = '';

  function control(action, state, root) {
    const panel = root.querySelector('.armax-practice');
    if (['lessons', 'settings', 'analysis'].includes(action)) {
      tab = tab === action ? '' : action;
      reveal = tab;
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
    const next = lab.control(action, state, data);
    if (next !== state && ['apply', 'lesson', 'free', 'next'].includes(action)) {
      tab = '';
      panel.querySelector('[data-armax="practice-reset"]').focus({ preventScroll: true });
      if (lab.task) reveal = 'goal';
      else root.querySelector('.armax-screen').scrollTop = 0;
    }
    return next;
  }

  function paint(root, state) {
    const panel = root.querySelector('.armax-practice');
    const el = (selector) => panel.querySelector(selector);
    const command = (id) => el(`[data-armax="practice-${id}"]`);
    panel.hidden = state.phase !== 'playing' || state.paused;
    drawBoxes(root, state, boxes && !panel.hidden);
    if (panel.hidden) return;
    if (!choices) {
      choices = practiceLessons(state);
      el('[data-practice-lesson]').innerHTML = choices
        .map((item, index) => `<option value="${item.id}">${index + 1}. ${item.label}</option>`)
        .join('');
      state.players.forEach((p, i) => {
        el(`[data-practice-field="salvos${i}"]`).parentElement.hidden = p.kit?.salvos == null;
        el(`[data-practice-field="reserves${i}"]`).parentElement.hidden = p.specialCharges == null;
      });
    }
    const status =
      lab.mode === 'record' ? 'Enregistrement J2' : lab.mode === 'play' ? 'Boucle J2' : 'Entraînement';
    const labels = state.players.map(
      (p, i) =>
        `J${i + 1} · ${practiceLabel(p)}${p.combo?.count ? ' · ' + p.combo.count + (p.combo.count === 1 ? ' coup / ' : ' coups / ') + p.combo.damage + ' dégâts' : ''}`,
    );
    el('[data-practice]').textContent = [
      status + (lab.length ? ' · ' + (lab.length / 60).toFixed(1) + ' s' : ''),
      ...labels,
    ].join('   |   ');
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
    for (const drawer of panel.querySelectorAll('[data-practice-panel]')) {
      drawer.hidden = drawer.dataset.practicePanel !== tab;
      command(drawer.dataset.practicePanel).setAttribute('aria-expanded', String(!drawer.hidden));
    }
    if (reveal) {
      const block = reveal === 'goal' ? goal : el(`[data-practice-panel="${reveal}"]`);
      block.scrollIntoView({ block: 'nearest' });
      reveal = '';
    }
    if (tab === 'analysis') {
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
      return lab.revision + (boxes || tab === 'analysis' ? tick : 0);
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
