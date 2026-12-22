import './convoy.css';
import { convoyRoute, startConvoy, stepConvoy, convoySnapshot } from './convoy-route.js';
import { createConvoyScene } from './convoy-scene.js';

const directions = {
  ArrowUp: 'throttle',
  KeyW: 'throttle',
  KeyZ: 'throttle',
  ArrowLeft: 'left',
  KeyA: 'left',
  KeyQ: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowDown: 'brake',
  KeyS: 'brake',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
  Space: 'brake',
};
const action = (key, label, primary = false) =>
  `<button type="button" data-convoy="${key}" class="${primary ? 'drive-primary' : ''}">${label}</button>`;
const pad = (id, label, title) => `<button type="button" data-drive="${id}" aria-label="${title}">${label}</button>`;
const gauge = (label, name) =>
  `<div class="drive-gauge ${name}"><span>${label}</span><meter data-meter="${name}" min="0" max="100" value="100" aria-label="${label}"></meter><strong data-read="${name}">100</strong></div>`;
function template(road) {
  return `<canvas aria-hidden="true"></canvas><div class="drive-flash"></div>
 <div class="drive-dash">
 <header><div class="drive-where"><small>M35 Mako &nbsp; / &nbsp; ${road.title.split(' · ')[0]}</small><h2>${road.destination} <span data-read="remaining"></span></h2></div>
 <div class="drive-track"><div><span data-read="marker"></span><span data-read="percent"></span></div><progress aria-label="Trajet" value="0" max="${road.length}"></progress></div>
 <div class="drive-weather"><small>Visibilité</small><strong data-read="visibility"></strong></div>
 ${action('pause', '<i class="drive-pause-icon" aria-hidden="true"></i> <span>Pause</span>')}</header>
 <div class="drive-banners"><div class="drive-fork"></div><div class="drive-report" role="status"></div></div>
 <footer><div class="drive-telemetry"><div class="drive-speed"><b data-read="velocity">0</b> km/h</div>
 <div class="drive-health">${gauge('Coque', 'hull')}${gauge('Bouclier', 'shield')}</div></div>
 <div class="drive-keys"><span>↑ Accélérer</span> <span>← → Diriger</span> <span>↓ Freiner</span> <span>Maj Turbo</span></div>
 <button type="button" data-convoy="assist" aria-pressed="true">Guidage actif</button></footer>
 <div class="drive-pads"><div>${pad('left', '←', 'Gauche')}${pad('right', '→', 'Droite')}</div>
 <div>${pad('brake', '↓', 'Freiner')}${pad('boost', '⇈', 'Accélérer avec le turbo')}${pad('throttle', '↑', 'Accélérer')}</div></div></div>
 <div class="drive-screen"></div>`;
}
function briefing(road, state, mode, stored, assist) {
  const marker = road.checkpoints[state.checkpoint].name;
  const arrival = mode === 'arrived';
  const blizzard = road.zone === 'noveria';
  const path = state.branches.map((b, i) => road.forks[i][b]).join(' → ');
  const title = {
    ready: road.title.split(' · ')[1],
    paused: 'Trajet en pause',
    wrecked: 'Mako immobilisé',
    arrived: road.destination + ' en vue',
  }[mode];
  const subtitle = arrival
    ? path + ' · Coque ' + state.hull + ' %'
    : marker + ' · ' + Math.ceil(road.length - road.checkpoints[state.checkpoint].s) + ' m';
  const description = {
    ready: blizzard
      ? 'Franchissez les deux fronts neigeux pour rallier le Pic 15. La galerie de droite protège du second blizzard.'
      : 'Suivez la trace de Saren jusqu’à l’accès à Vigil. Les deux voies de chaque passage se rejoignent après les ruines.',
    paused:
      'La reprise immédiate conserve votre position. Si vous quittez le trajet, vous repartirez de la dernière balise.',
    wrecked:
      'Repartez de la dernière balise. Le bouclier se recharge après un moment sans impact. Il réduit les dégâts sur la coque.',
    arrived: blizzard
      ? 'Le garage du Pic 15 répond sur le canal du commando. Sécurisez le secteur à pied.'
      : 'La piste s’arrête aux portes du complexe. Rejoignez Vigil à pied pour retrouver la route du Conduit.',
  }[mode];
  const key = { ready: 'start', paused: 'resume', wrecked: 'retry', arrived: 'continue' }[mode];
  const label = {
    ready: state.checkpoint ? 'Repartir de la balise' : 'Prendre le volant',
    paused: 'Reprendre',
    wrecked: 'Repartir de la balise',
    arrived: 'Rejoindre le commando',
  }[mode];
  return `<section class="drive-brief"><small>${blizzard ? 'Novéria' : 'Ilos'} &nbsp; / &nbsp; M35 Mako</small>
 <h2>${title}</h2><strong>${subtitle}</strong><p>${description}</p>
 ${
   arrival
     ? ''
     : `<div class="drive-manual">
 <p><b>↑</b> Accélérer &nbsp; <b>← →</b> Diriger &nbsp; <b>↓</b> Freiner &nbsp; <b>Maj</b> Turbo</p>
 <p>Évitez les anneaux orange. Choisissez une voie à l’approche de chaque bifurcation. Échap ouvre la pause.</p>
 ${
   mode === 'ready' || mode === 'paused'
     ? `<button type="button" data-convoy="assist" aria-pressed="${assist}">${assist ? 'Guidage actif' : 'Conduite libre'}</button>
 <span>${assist ? 'Le guidage centre le Mako dans la voie choisie.' : 'Gardez le contrôle de la direction en continu.'}</span>`
     : ''
 }</div>`
 }
 ${stored ? '' : '<p role="alert">Dernière balise en mémoire uniquement. Stockage indisponible.</p>'}
 <div class="drive-buttons">${action(key, label, true)}${!arrival ? action('exit', 'Retour au terrain') : ''}</div>
 </section>`;
}

export function openConvoy({ zone, snapshot, onSave, onFinish, onClose, reducedMotion }) {
  const road = convoyRoute(zone);
  let state = startConvoy(zone, snapshot);
  if (!road || !state) throw new Error('Point de passage invalide');
  const win = document.createElement('dialog');
  win.className = 'convoy-window';
  win.setAttribute('aria-label', road.title);
  win.innerHTML = template(road);
  const find = (selector) => win.querySelector(selector);
  const screen = find('.drive-screen'),
    dash = find('.drive-dash'),
    canvas = find('canvas');
  find('[data-convoy=pause]').setAttribute('aria-label', 'Pause');
  const scene = createConvoyScene(canvas, zone, reducedMotion);
  const inputs = new Set(),
    touch = new Map(),
    abort = new AbortController();
  const listen = (target, key, action) => target.addEventListener(key, action, { signal: abort.signal });
  const read = Object.fromEntries([...win.querySelectorAll('[data-read]')].map((n) => [n.dataset.read, n]));
  const meters = Object.fromEntries([...win.querySelectorAll('meter')].map((n) => [n.dataset.meter, n]));
  const write = (node, value) => {
    const text = String(value);
    if (node.textContent !== text) node.textContent = text;
  };
  const clear = () => {
    inputs.clear();
    touch.clear();
  };
  let frame = 0,
    previous = 0,
    mode = 'ready',
    assist = true,
    stored = true,
    notice = '',
    ttl = 0,
    lastFork = '',
    lastPad = [];
  const note = (text, time = 2) => {
    notice = text;
    ttl = time;
  };
  function hud() {
    const round = Math.round;
    Object.assign(win.dataset, {
      status: mode,
      zone,
      s: String(round(state.s * 10) / 10),
      x: String(round(state.x * 10) / 10),
      hull: String(state.hull),
      shield: String(round(state.shield)),
      visibility: String(round(state.visibility)),
      checkpoint: String(state.checkpoint),
      branches: state.branches.join(','),
      assist: String(assist),
    });
    if (mode !== 'driving') return;
    write(read.remaining, Math.ceil(road.length - state.s) + ' m');
    write(read.percent, Math.floor((state.s * 100) / road.length) + ' %');
    write(read.marker, road.checkpoints[state.checkpoint + 1]?.name || road.destination);
    find('progress').value = state.s;
    write(read.velocity, round(state.speed * 3.6));
    for (const key of ['hull', 'shield']) {
      write(read[key], round(state[key]));
      meters[key].value = state[key];
    }
    write(read.visibility, round(state.visibility) + ' m');
    find('.drive-weather').classList.toggle('storm', state.visibility < 50);
    const guide = find('.drive-dash [data-convoy=assist]');
    guide.setAttribute('aria-pressed', String(assist));
    write(guide, assist ? 'Guidage actif' : 'Conduite libre');
    const fork = road.forks.find((f) => state.s >= f.start - 40 && state.s <= f.end);
    const pick = state.aim || state.branches[road.forks.indexOf(fork)];
    const banner = fork
      ? `<span class="${pick === 'left' ? 'chosen' : ''}">← ${fork.left}</span><span class="${pick === 'right' ? 'chosen' : ''}">${fork.right} →</span>`
      : '';
    if (banner !== lastFork) {
      find('.drive-fork').innerHTML = banner;
      lastFork = banner;
    }
    write(
      find('.drive-report'),
      ttl > 0
        ? notice
        : !stored
          ? 'Balise en mémoire uniquement'
          : state.visibility < 45
            ? 'Blizzard · portée réduite'
            : '',
    );
    find('.drive-flash').style.opacity = reducedMotion ? '0' : String(state.hit * 0.8);
  }
  function render() {
    const live = mode === 'driving';
    dash.hidden = !live;
    dash.inert = !live;
    screen.hidden = live;
    screen.innerHTML = live ? '' : briefing(road, state, mode, stored, assist);
    if (!live) find('.drive-primary').focus({ preventScroll: true });
    else win.focus({ preventScroll: true });
    hud();
    scene.draw(state, 0);
  }
  function suspend(next = 'paused') {
    clear();
    mode = next;
    render();
  }
  function run() {
    clear();
    if (mode === 'wrecked') state = startConvoy(zone, convoySnapshot(state));
    if (mode === 'ready' || !stored) stored = onSave(convoySnapshot(state));
    mode = 'driving';
    previous = performance.now();
    render();
  }
  function leave(finished = false) {
    if (!win.isConnected) return;
    clear();
    abort.abort();
    cancelAnimationFrame(frame);
    win.close();
    win.remove();
    scene.dispose();
    if (finished) onFinish(convoySnapshot(state));
    else onClose();
  }
  function command(id) {
    if (id === 'exit' && mode !== 'driving') return leave();
    if (id === 'continue' && mode === 'arrived') return leave(true);
    if (id === 'pause' && mode === 'driving') return suspend();
    if (id === 'assist') {
      assist = !assist;
      render();
      if (mode !== 'driving') find('.drive-screen [data-convoy=assist]')?.focus({ preventScroll: true });
      return;
    }
    if (
      (id === 'start' && mode === 'ready') ||
      (id === 'resume' && mode === 'paused') ||
      (id === 'retry' && mode === 'wrecked')
    )
      run();
  }
  const pause = () => {
    if (mode === 'driving') suspend();
  };
  listen(win, 'cancel', (e) => {
    e.preventDefault();
    pause();
  });
  listen(window, 'blur', pause);
  listen(document, 'visibilitychange', () => {
    if (document.hidden) pause();
  });
  listen(win, 'keydown', (e) => {
    e.stopPropagation();
    if (e.code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) pause();
      return;
    }
    if (mode === 'driving' && directions[e.code]) {
      e.preventDefault();
      inputs.add(e.code);
    }
  });
  listen(win, 'keyup', (e) => {
    e.stopPropagation();
    inputs.delete(e.code);
  });
  listen(win, 'click', (e) => {
    const b = e.target.closest('[data-convoy]');
    if (b) command(b.dataset.convoy);
  });
  listen(win, 'pointerdown', (e) => {
    const b = e.target.closest('[data-drive]');
    if (!b || mode !== 'driving') return;
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    touch.set(e.pointerId, b.dataset.drive);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    listen(win, type, (e) => touch.delete(e.pointerId));
  function tick(now) {
    const dt = Math.min(0.25, Math.max(0, (now - previous) / 1000));
    previous = now;
    let gamepad;
    try {
      gamepad = Array.from(navigator.getGamepads?.() || []).find((p) => p?.mapping === 'standard');
    } catch {
      /* Embedded views can forbid the Gamepad API. */
    }
    const held = gamepad?.buttons.map((b) => b.pressed) || [];
    const pressed = (i) => held[i] && !lastPad[i];
    if (gamepad) {
      if (mode === 'driving') {
        if (pressed(9) || pressed(1)) pause();
        else if (pressed(2)) command('assist');
      } else if (pressed(0) || pressed(9)) find('.drive-primary')?.click();
      else if (pressed(1) && mode !== 'arrived') command('exit');
      else if (pressed(2)) command('assist');
    }
    lastPad = held;
    if (!win.open) return;
    if (mode === 'driving') {
      const down = new Set([...Array.from(inputs, (k) => directions[k]), ...touch.values()]);
      const axis = gamepad?.axes[0] || 0;
      const steer =
        Number(down.has('right') || held[15] || axis > 0.2) - Number(down.has('left') || held[14] || axis < -0.2);
      const before = state;
      ttl -= dt;
      state = stepConvoy(
        state,
        {
          steer,
          assist,
          brake: down.has('brake') || held[6],
          throttle: down.has('throttle') || touchHasBoost() || held[7] || held[12],
          boost: down.has('boost') || held[0],
        },
        dt,
      );
      if (state.hull < before.hull) note('Impact · −' + (before.hull - state.hull) + ' % coque', 1.25);
      if (state.checkpoint !== before.checkpoint) {
        stored = onSave(convoySnapshot(state));
        note(stored ? 'Balise enregistrée · bouclier rétabli' : 'Balise en mémoire uniquement');
      }
      if (state.status !== 'driving') suspend(state.status);
      else {
        hud();
        scene.draw(state, dt);
      }
    }
    frame = requestAnimationFrame(tick);
  }
  function touchHasBoost() {
    return Array.from(touch.values()).includes('boost');
  }
  listen(window, 'resize', () => {
    if (win.open) scene.draw(state, 0);
  });
  document.body.append(win);
  try {
    win.showModal();
    render();
    frame = requestAnimationFrame(tick);
  } catch (err) {
    abort.abort();
    win.remove();
    scene.dispose();
    throw err;
  }
}
