import './comic-atb.css';
import {
  drillsFor,
  localStudio,
  studioKey,
  newDrill,
  loadDrill,
  storeDrill,
  signal,
  tempos,
  drillOrders,
  commitOrder,
  chargeOrder,
  drillOutcome,
  edits,
  studioCues,
  lockStudioEdit,
} from './comic-atb.js';

const speeds = (pace) => '× ' + String(pace).replace('.', ',');
const sec = (ticks) => (ticks / 10).toFixed(1).replace('.', ',') + ' s';
const outcome = { perfect: 'Sans faute', won: 'Objectif atteint', lost: 'Liaison rompue' };
const selected = (a, b) => (a === b ? 'selected' : '');
const disabled = (flag) => (flag ? 'disabled' : '');
const arrow =
  '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M16 1 30 28 16 22 2 28Z" fill="currentColor"/><path d="M16 10 20 20 16 18 12 20Z" fill="#072539"/></svg>';
function steps(def, s) {
  const pulse = s.ended ? null : signal(def, s);
  const incoming = signal(def, s, 1);
  return `<div class="drill-label"><span>${s.ended ? 'Bilan' : `Signal ${pulse.round + 1} / 5`}</span>
 <span>${s.success} acquis · ${s.history.length - s.success} manqué${s.history.length - s.success > 1 ? 's' : ''}</span></div>
 <div class="drill-strip">${Array.from({ length: 5 }, (_, i) => {
   const finished = s.history[i];
   return `<span class="${finished ? (finished.secured ? 'good' : 'lost') : i === pulse?.round ? 'now' : ''}">${finished ? (finished.secured ? '✓' : '×') : i + 1}</span>`;
 }).join('')}</div>
 ${
   s.ended
     ? `<h3>${outcome[drillOutcome(s)]} · ${s.success}/5</h3><p>${s.success < 4 ? 'Deux signaux ont été perdus. Recommencez en gardant une réserve pour les traversées longues.' : 'Exercice terminé. Le dossier de lecture conserve ses choix et sa conclusion.'}</p>`
     : `<h3>${pulse.alert} · ${def.lanes[pulse.lane]}</h3>
 <p>Intervenir en ${sec(pulse.limit)} ou moins. ${incoming ? `Ensuite, ${incoming.alert.toLowerCase()} vers ${def.lanes[incoming.lane]}.` : 'Dernier signal.'}</p>`
 }`;
}
function sector(def, s) {
  const target = s.ended ? null : signal(def, s)?.lane;
  return `<div class="drill-sector" aria-label="Positions du groupe">
 ${def.lanes
   .map((lane, i) => {
     const actor = def.crew[s.positions.indexOf(i)];
     return `<div class="drill-lane ${i === target ? 'target' : ''}">
   <span>0${i + 1} · ${lane}</span>
   <div class="drill-locator">${i === target ? '<b>Signal</b>' : ''}
   ${actor ? `<div>${arrow}<strong>${actor.name}</strong></div>` : '<i></i>'}</div>
   </div>`;
   })
   .join('')}</div>`;
}
function orders(def, s) {
  if (s.ended) return '';
  const moves = drillOrders(def, s);
  const detail = (m) => {
    if (m.action === 'relay') return 'Signal cédé · +2 en réserve';
    if (!m.enabled) return 'Réserve vide';
    const timing = m.secured ? 'À temps' : 'Trop tard';
    return [timing, m.cost ? '−1 réserve' : m.gain ? '+1 réserve' : '', m.fatigue ? 'Relève +0,4 s' : '']
      .filter(Boolean)
      .join(' · ');
  };
  if (s.pending) {
    const m = s.pending;
    return `<div class="drill-active"><small>${def.crew[m.index].name} · ${def.lanes[m.lane]}</small><h3>${m.label}</h3>
  <div class="drill-label"><span>Préparation</span><span data-drill-clock></span></div>
  <progress aria-label="Préparation" max="${m.duration}" value="${s.charge}"></progress>
  <p>${detail(m)}</p><button class="drill-cta" data-drill="pause"></button></div>`;
  }
  return `<div class="drill-label"><span>Ordres</span><span>Réserve ${s.reserve}/3</span></div>
 ${def.crew
   .map(
     (a, i) => `<section class="drill-role">
 <div><strong>${a.name}</strong> · ${def.lanes[s.positions[i]]}</div>
 ${moves
   .filter((m) => m.index === i)
   .map(
     (
       m,
     ) => `<button data-drill="order" data-index="${i}" data-move="${m.action}" ${disabled(!m.enabled)} class="${!m.secured ? 'risk' : ''}">
 <span>${m.label}</span><b>${sec(m.ticks)}</b><small>${detail(m)}</small></button>`,
   )
   .join('')}
 </section>`,
   )
   .join('')}`;
}
function ledger(def, s) {
  return `<ol class="drill-ledger">${s.history.map((m, i) => `<li><strong>${m.secured ? 'Acquis' : 'Manqué'} · ${def.crew[m.index].name}</strong> · ${m.label} → ${def.lanes[m.lane]} · ${sec(m.duration)}</li>`).join('')}</ol>`;
}
function montage(s) {
  const cue = studioCues(s);
  if (!cue) return '';
  const review =
    s.cut === 'freeze'
      ? `Le plan se fige sur ${cue.lead}. Le décor repart au signal de la régie.`
      : `La caméra suit le mouvement depuis le poste ${cue.entrance}. ${cue.lead} termine le plan au poste ${cue.exit}.`;
  return `<section class="drill-cut" tabindex="-1" aria-live="polite">
  <small>Fiction interne · Montage</small>
  <h3>${s.cut ? edits[s.cut] : 'Choisir le raccord final'}</h3>
  <p>Indices de montage · Entrée ${cue.entrance} · Sortie ${cue.exit} avec ${cue.lead}.</p>
  ${
    s.cut
      ? `<p data-drill-cut>${review}</p>`
      : Object.entries(edits)
          .map(([id, label]) => `<button data-drill="edit" data-value="${id}">${label}</button>`)
          .join(' ')
  }
  </section>`;
}
export function openComicDrills({ context, studio = false, currentId, snapshots = {}, save, trigger }) {
  const options = studio ? [localStudio()] : drillsFor(context);
  if (!options.length || document.querySelector('.drill-window')) return;
  const win = document.createElement('dialog');
  win.className = 'drill-window';
  win.setAttribute('aria-label', 'Exercice de coordination ATB');
  let stored = true,
    broken = false;
  if (studio) {
    try {
      const bytes = localStorage.getItem(studioKey);
      if (bytes !== null) snapshots = { [options[0].id]: JSON.parse(bytes) };
    } catch {
      broken = true;
    }
  }
  const latest = Object.keys(snapshots).at(-1);
  let def = options.find((o) => o.id === currentId) || options.find((o) => o.id === latest) || options[0];
  let s,
    paused = true,
    frame = 0,
    last = 0,
    fraction = 0,
    confirm = false,
    closingFailed = false;
  const find = (selector) => win.querySelector(selector);
  const focus = (selector) => {
    const target = find(selector);
    if (!target) return;
    target.focus({ preventScroll: true });
    const rect = target.getBoundingClientRect();
    const bounds = win.getBoundingClientRect();
    if (rect.top < bounds.top || rect.top + Math.min(144, rect.height) > bounds.bottom)
      target.scrollIntoView({ block: 'start' });
  };
  const saveNotice = () =>
    !stored
      ? 'Sauvegarde indisponible. Gardez cette fenêtre ouverte.'
      : studio
        ? 'Reprise locale au studio. Aucun export de personnage.'
        : 'La chronique du chapitre conserve chaque ordre.';
  const paceBar = () =>
    tempos
      .map((p) => `<button data-drill="pace" data-value="${p}" aria-pressed="${p === s.pace}">${speeds(p)}</button>`)
      .join('');
  function saveState() {
    if (!s) return;
    const record = storeDrill(s);
    try {
      if (studio) localStorage.setItem(studioKey, JSON.stringify(record));
      else if (!save(record)) {
        stored = false;
        return;
      }
      snapshots = { ...snapshots, [def.id]: record };
      stored = true;
      closingFailed = false;
    } catch {
      stored = false;
    } finally {
      const status = find('[role=status]');
      if (status) status.textContent = saveNotice();
      if (stored) find('.drill-save-error')?.remove();
    }
  }
  function choose(next) {
    cancelAnimationFrame(frame);
    frame = 0;
    paused = true;
    fraction = 0;
    confirm = false;
    def = next;
    s = broken ? null : Object.hasOwn(snapshots, def.id) ? loadDrill(def, snapshots[def.id]) : newDrill(def);
    render();
  }
  function drawTime() {
    if (!s?.pending) return;
    find('progress').value = s.charge;
    find('[data-drill-clock]').textContent = sec(s.charge) + ' / ' + sec(s.pending.duration);
    find('[data-drill=pause]').textContent = paused ? 'Reprendre' : 'Pause';
  }
  function render() {
    const header = `<header><div><small>${studio ? 'Fiction interne · répétition hors campagne' : 'Coordination ATB · simulation indépendante'}</small>
  ${options.length > 1 ? `<select data-drill-episode aria-label="Dossier de l’exercice">${options.map((o) => `<option value="${o.id}" ${selected(o, def)}>${o.title}</option>`).join('')}</select>` : `<h2>${def.title}</h2>`}</div>
  <button data-drill="close" autofocus>Fermer</button></header>`;
    const failure = closingFailed
      ? '<div class="drill-save-error" role="alert">Derniers changements non enregistrés. <button data-drill="close">Réessayer</button> <button data-drill="discard">Quitter sans enregistrer</button></div>'
      : '';
    const reset = confirm
      ? 'Effacer cet essai ? <button data-drill="cancel">Annuler</button><button data-drill="restart">Effacer</button>'
      : '<button data-drill="ask">Recommencer</button>';
    win.innerHTML =
      header +
      failure +
      (s
        ? `<div class="drill-layout">
   <section><p class="drill-goal" tabindex="-1">${def.goal}</p>
   <div aria-live="polite">${steps(def, s)}</div>
   ${sector(def, s)}
   <div class="drill-tempo" role="group" aria-label="Vitesse de préparation"><span>Vitesse</span>${paceBar()}</div>
   <details><summary>Règles · 4 signaux requis sur 5</summary>
   <p>Le temps s’arrête à chaque ordre. Atteignez le poste marqué avant la limite. Le trajet et deux actions successives du même équipier dans un duo ralentissent la préparation. Les partenaires échangent leurs places si nécessaire.</p>
   <p>Gagnez une réserve avec au moins 0,3 s d’avance sur une action personnelle. La couverture en dépense une. Anticiper cède un signal pour gagner deux réserves et se placer sur le suivant. Deux échecs terminent l’essai.</p>
   <p>Les durées sont données en temps de simulation. Espace met en pause la préparation. La lecture et les récompenses de campagne restent indépendantes.</p></details>
   ${s.ended ? '' : ledger(def, s)}
   </section>
   <section tabindex="-1" class="drill-orders">${s.ended ? `${studio ? montage(s) : ''}<small>Journal des ordres</small>${ledger(def, s)}<button data-drill="close">Retour aux Chroniques</button>` : orders(def, s)}</section>
   </div>`
        : '<p role="alert">Données de répétition illisibles. Vous pouvez effacer cet essai pour repartir du début.</p>') +
      `<footer><span role="status">${saveNotice()}</span>
   <div>${reset}</div></footer>`;
    win.dataset.drillId = def.id;
    win.dataset.result = (s && drillOutcome(s)) || '';
    drawTime();
  }
  function update(now) {
    if (!s?.pending || paused || !win.open) return;
    fraction += (Math.min(250, Math.max(0, now - last)) * s.pace) / 100;
    last = now;
    const ticks = Math.floor(fraction);
    if (ticks > 0) {
      fraction -= ticks;
      s = chargeOrder(def, s, ticks);
      if (!s.pending) {
        paused = true;
        frame = 0;
        fraction = 0;
        saveState();
        render();
        focus(s.ended ? '.drill-goal' : '.drill-orders');
        return;
      }
      drawTime();
    }
    frame = requestAnimationFrame(update);
  }
  function toggle(pause) {
    if (!s?.pending || confirm) return;
    cancelAnimationFrame(frame);
    frame = 0;
    paused = pause;
    if (paused) saveState();
    else {
      last = performance.now();
      frame = requestAnimationFrame(update);
    }
    drawTime();
  }
  const pauseOnLeave = () => {
    if (s?.pending) toggle(true);
  };
  const visibility = () => {
    if (document.hidden) pauseOnLeave();
  };
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('blur', pauseOnLeave);
  window.addEventListener('pagehide', pauseOnLeave);
  function tryClose() {
    if (!paused) toggle(true);
    else saveState();
    if (stored || !s) {
      win.close();
      return;
    }
    closingFailed = true;
    confirm = false;
    render();
    focus('.drill-save-error button');
  }
  win.addEventListener('cancel', (e) => {
    e.preventDefault();
    tryClose();
  });
  win.addEventListener(
    'close',
    () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('blur', pauseOnLeave);
      window.removeEventListener('pagehide', pauseOnLeave);
      win.remove();
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    },
    { once: true },
  );
  win.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.code === 'Space' && s?.pending && e.target.tagName !== 'SELECT' && !confirm) {
      e.preventDefault();
      if (!e.repeat) toggle(!paused);
    }
  });
  win.addEventListener('change', (e) => {
    if (!e.target.matches('[data-drill-episode]')) return;
    const option = options.find((o) => o.id === e.target.value);
    if (!option) return;
    if (!paused) toggle(true);
    else saveState();
    if (!stored) {
      e.target.value = def.id;
      render();
      return;
    }
    choose(option);
    focus('select');
  });
  win.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-drill]');
    if (!b || b.disabled) return;
    const key = b.dataset.drill;
    if (key === 'close') {
      tryClose();
      return;
    }
    if (key === 'discard' && closingFailed && !stored) {
      win.close();
      return;
    }
    if (key === 'ask') {
      pauseOnLeave();
      confirm = true;
      render();
      focus('[data-drill=cancel]');
      return;
    }
    if (key === 'cancel') {
      confirm = false;
      render();
      focus('[data-drill=ask]');
      return;
    }
    if (key === 'restart' && confirm) {
      s = newDrill(def);
      confirm = false;
      broken = false;
      fraction = 0;
      saveState();
      render();
      focus('.drill-orders');
      return;
    }
    if (!s || confirm) return;
    if (key === 'edit' && studio) {
      const next = lockStudioEdit(s, b.dataset.value);
      if (!next) return;
      s = next;
      saveState();
      render();
      focus('.drill-cut');
      return;
    }
    if (key === 'pace') {
      const pace = Number(b.dataset.value);
      if (!tempos.includes(pace)) return;
      s = { ...s, pace };
      saveState();
      for (const button of win.querySelectorAll('[data-drill=pace]'))
        button.setAttribute('aria-pressed', String(button === b));
    }
    if (key === 'pause') toggle(!paused);
    if (key === 'order') {
      const next = commitOrder(def, s, Number(b.dataset.index), b.dataset.move);
      if (!next) return;
      s = next;
      saveState();
      render();
      toggle(false);
      focus('[data-drill=pause]');
    }
  });
  document.body.append(win);
  choose(def);
  win.showModal();
}
