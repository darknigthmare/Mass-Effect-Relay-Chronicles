import './field-ui.css';
import { fieldRenderer } from './field-renderer.js';
import {
  OPERATIONS,
  operationIds,
  startField,
  stations,
  availableAction,
  fieldRank,
  nextField,
  fieldPath,
  loadField,
  saveField,
  pillars,
} from './field-operations.js';

const arrows = {
  ArrowUp: 'north',
  ArrowDown: 'south',
  ArrowLeft: 'west',
  ArrowRight: 'east',
  w: 'north',
  z: 'north',
  s: 'south',
  a: 'west',
  q: 'west',
  d: 'east',
};
const compass = { north: 'Nord', south: 'Sud', west: 'Ouest', east: 'Est' };

export function openField(context, trigger) {
  const ids = operationIds(context);
  if (!ids.length || document.querySelector('.field-window')) return;
  const win = document.createElement('dialog');
  win.className = 'field-window';
  win.setAttribute('aria-label', 'Opération de terrain');
  win.innerHTML = `<div class="field-head">
  <div><small>Opération de terrain · Simulation</small><h2></h2></div>
  <button data-field="leave" autofocus>Fermer</button></div>
  ${ids.length > 1 ? `<nav aria-label="Dossiers">${ids.map((id) => `<button data-field="switch-${id}">${OPERATIONS[id].title}</button>`).join('')}</nav>` : ''}
  <div class="field-deck">
   <section class="field-scene" aria-label="Déplacements">
    <div class="field-radar"></div>
    <div class="field-stage"><canvas aria-label="Sol quadrillé avec trois piliers. Sélectionnez une case ou un repère."></canvas><div class="field-points"></div></div>
    <div class="field-steer">
     <div class="field-pad">${Object.entries({ west: '←', north: '↑', south: '↓', east: '→' })
       .map(([key, arrow]) => `<button data-field="step-${key}" aria-label="${compass[key]}">${arrow}</button>`)
       .join('')}</div>
     <button class="field-use" data-field="use"></button>
    </div>
    <p class="field-help">Touchez une case ou un repère pour le rejoindre. Flèches ou ZQSD pour marcher, E pour interagir.</p>
   </section>
   <section class="field-log" aria-label="Journal de terrain" tabindex="-1"></section>
  </div>
  <footer><span role="status"></span><div class="field-erase"></div></footer>`;
  document.body.append(win);
  const $ = (selector) => win.querySelector(selector);
  const canvas = $('canvas'),
    log = $('.field-log'),
    stage = $('.field-scene'),
    use = $('[data-field=use]'),
    status = $('[role=status]');
  let id,
    op,
    s,
    scene,
    frame = 0,
    stored = true,
    storage = null,
    confirm = false;
  try {
    storage = window.localStorage;
  } catch {
    /* The browser locked local storage. */
  }
  const resize = new ResizeObserver(() => {
    if (s && !frame) scene?.draw(s);
  });
  win.addEventListener(
    'close',
    () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      scene?.dispose();
      win.remove();
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    },
    { once: true },
  );
  win.showModal();
  resize.observe(canvas);

  function saveStatus(message = '') {
    status.textContent =
      message ||
      (!stored
        ? 'Sauvegarde impossible. La progression de cette session est temporaire.'
        : s?.steps
          ? 'Sauvegarde locale · Progression séparée de la campagne.'
          : 'Sauvegarde locale indépendante pour chaque opération.');
  }
  function eraseControls() {
    $('.field-erase').innerHTML = confirm
      ? 'Effacer ce parcours ? <button data-field="cancel">Annuler</button><button data-field="reset">Confirmer</button>'
      : '<button data-field="ask">Recommencer</button>';
  }
  function select(next, restart = false) {
    id = next;
    op = OPERATIONS[id];
    confirm = false;
    eraseControls();
    $('h2').textContent = op.title;
    for (const b of win.querySelectorAll('nav button'))
      b.setAttribute('aria-pressed', String(b.dataset.field === 'switch-' + id));
    win.dataset.operation = id;
    scene?.dispose();
    scene = null;
    s = restart || !storage ? startField(id) : loadField(storage, id);
    stage.hidden = !s;
    if (!s) {
      log.innerHTML =
        '<p role="alert">Reprise illisible ou stockage inaccessible. Le fichier local est conservé. Vous pouvez recommencer ce parcours.</p>';
      saveStatus('Aucune modification.');
      return;
    }
    scene = fieldRenderer(canvas, id);
    stored = restart ? saveField(storage, s) : !!storage;
    render();
  }
  function journal() {
    const decision = op.choices.find(([key]) => key === s.decision);
    const clues = s.clues
      .map((idx) => `<details open><summary>${op.clues[idx][0]}</summary><p>${op.clues[idx][1]}</p></details>`)
      .join('');
    const prompt = availableAction(s) === 'decision';
    log.innerHTML = `<small>${s.done ? 'Extraction réussie' : `Rapport · ${s.clues.length} / 2 relevés`}</small>
   ${s.done ? `<h3>Rang ${fieldRank(s)} · ${s.steps} pas</h3><p>${op.end}</p><p class="field-help">Or jusqu’à 32 pas · Argent jusqu’à 44 pas</p>` : ''}
   ${decision ? `<h3>${decision[1]}</h3><p>${decision[2]}</p>` : s.room ? `<p>${op.decision}</p>${prompt ? op.choices.map(([key, label]) => `<button data-field="answer-${key}">${label}</button>`).join('') : ''}` : `<p>${op.intro}</p>`}
   ${
     s.done
       ? ''
       : `<div class="field-routes">${stations(s)
           .map((p) => {
             const blocked = p.checked || (p.id === 'exit' && (s.room ? !s.decision : s.clues.length !== 2));
             return `<button data-field="go-${p.id}" ${blocked ? 'disabled' : ''}><b>${p.checked ? '✓' : p.symbol}</b>${p.label}<span></span></button>`;
           })
           .join('')}</div>`
   }
   ${!s.clues.length ? `<div class="field-rank"><small>Rang de parcours</small><p>Or · 32 pas maximum<br>Argent · 44 pas maximum<br>Bronze · au-delà</p></div>` : ''}
   ${clues}
   ${
     s.clues.length
       ? `<div class="field-kit"><small>${op.reward} × ${s.credits}</small>
   ${s.upgraded ? `<strong>${op.upgrade} · actif</strong>` : s.done ? '' : `<button data-field="upgrade">Installer · ${op.upgrade} (1)</button>`}
   ${s.upgraded || !s.done ? `<p>${op.effect}</p>` : ''}</div>`
       : ''
   }`;
  }
  function render(refresh = true) {
    scene.draw(s);
    const at = availableAction(s);
    const hidden = pillars.some(([x, z]) => s.x === x && s.z === z - 1);
    $('.field-radar').innerHTML =
      `<span>${op.code} / 0${s.room + 1} · ${op.rooms[s.room]}</span><span>${s.steps} pas · ${compass[s.direction]}</span>`;
    const previous = document.activeElement?.dataset.field;
    const points = stations(s);
    if (refresh) {
      $('.field-points').innerHTML = s.done
        ? ''
        : points
            .map((p) => {
              const pos = scene.project(p.x, p.z);
              const locked = p.id === 'exit' && (s.room ? !s.decision : s.clues.length < 2);
              return `<button style="left:${pos.left}%;top:${pos.top}%" data-field="to-${p.id}" title="${p.label}" aria-label="Rejoindre · ${p.label}" ${p.checked || locked ? 'disabled' : ''}>${p.checked ? '✓' : p.symbol}</button>`;
            })
            .join('');
    }
    const instruction = s.done
      ? 'Terminé'
      : s.room
        ? s.decision
          ? 'Rejoindre la sortie ↑'
          : 'Rejoindre C'
        : s.clues.length === 2
          ? 'Rejoindre le sas ↑'
          : s.clues.length
            ? 'Rejoindre ' + (s.clues[0] ? 'A' : 'B')
            : 'Rejoindre A ou B';
    use.textContent = at
      ? { a: 'Lire A', b: 'Lire B', decision: 'Décider', exit: s.room ? 'Extraire' : 'Passer le sas' }[at]
      : instruction;
    use.disabled = !at;
    for (const b of win.querySelectorAll('.field-pad button')) b.disabled = s.done;
    if (refresh || at === 'decision' || log.querySelector('[data-field^=answer]')) journal();
    if (!s.done)
      for (const p of points) {
        const here = s.x === p.x && s.z === p.z;
        $(`[data-field="to-${p.id}"]`).classList.toggle('field-here', here);
        const route = $(`[data-field="go-${p.id}"]`);
        route.querySelector('span').textContent = p.checked
          ? 'Lu'
          : route.disabled
            ? 'Fermé'
            : at === p.id
              ? 'Utiliser'
              : fieldPath(s, p.x, p.z).length + ' pas';
      }
    saveStatus(hidden ? 'Derrière le pilier · ' + compass[s.direction] + ' · Avancez pour réapparaître.' : '');
    if (previous && !document.activeElement?.closest('.field-window'))
      (win.querySelector(`[data-field="${previous}"]:enabled`) || (!use.disabled ? use : log)).focus({
        preventScroll: true,
      });
  }
  function act(action) {
    const next = nextField(s, action);
    if (!next) return;
    s = next;
    stored = saveField(storage, s);
    render();
  }
  function move(path) {
    if (!path?.length) {
      if (!path) saveStatus('Passage bloqué. Essayez une autre case.');
      return;
    }
    const instant =
      document.body.classList.contains('reduced-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    let start = null;
    function step(now) {
      if (!win.open) return;
      start ??= now;
      while (path.length) {
        const next = nextField(s, path[0]);
        if (!next) {
          saveStatus('Passage bloqué. Essayez une autre case.');
          break;
        }
        const t = instant ? 1 : Math.min(1, (now - start) / 125);
        if (t < 1) {
          scene.draw(s, {
            direction: next.direction,
            x: s.x + (next.x - s.x) * t,
            z: s.z + (next.z - s.z) * t,
            stride: t < 0.2 || t > 0.85 ? 0 : next.steps % 2 ? 1 : -1,
          });
          frame = requestAnimationFrame(step);
          return;
        }
        s = next;
        path.shift();
        start = now;
        if (!instant || !path.length) stored = saveField(storage, s);
      }
      frame = 0;
      render(false);
    }
    step(performance.now());
  }
  function interact() {
    const at = availableAction(s);
    if (at === 'decision') log.querySelector('[data-field^=answer]').focus();
    else if (at) act(at);
  }
  win.addEventListener('click', (e) => {
    const key = e.target.closest('button')?.dataset.field;
    if (key === 'leave') {
      win.close();
      return;
    }
    if (frame) return;
    if (key === 'ask' || key === 'cancel') {
      confirm = key === 'ask';
      eraseControls();
      $('.field-erase button').focus();
      return;
    }
    if (confirm && key === 'reset') {
      select(id, true);
      return;
    }
    if (key?.startsWith('switch-') && ids.includes(key.slice(7))) {
      select(key.slice(7));
      return;
    }
    if (!s || confirm || s.done) return;
    if (e.target === canvas || key?.startsWith('to-') || key?.startsWith('go-')) {
      const p = e.target === canvas ? scene.pick(e) : stations(s).find((pt) => pt.id === key.slice(3));
      if (p && p.id === availableAction(s)) interact();
      else if (p) move(fieldPath(s, p.x, p.z));
    } else if (key?.startsWith('step-')) move([key.slice(5)]);
    else if (key === 'use') interact();
    else if (key === 'upgrade') act(key);
    else if (key?.startsWith('answer-')) act(key.slice(7));
  });
  win.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.ctrlKey || e.altKey || e.metaKey || confirm || !s || s.done) return;
    const dir = Object.hasOwn(arrows, e.key) ? arrows[e.key] : null;
    if (dir || e.key === 'e') {
      e.preventDefault();
      if (!frame) {
        if (dir) move([dir]);
        else if (!e.repeat) interact();
      }
    }
  });
  try {
    select(ids[0]);
  } catch (error) {
    win.close();
    throw error;
  }
}
