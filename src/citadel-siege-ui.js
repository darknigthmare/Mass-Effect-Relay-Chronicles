import './citadel-siege.css';
import { siegeView, issueSiegeOrder, siegeCapacity } from './citadel-siege.js';

const tau = Math.PI * 2;
const { sin, cos } = Math;

function stars(seed) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function path(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]);
}
function face(ctx, pts, fill) {
  path(ctx, pts);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function line(ctx, pts, color, width = 1) {
  path(ctx, pts);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function glow(ctx, x, y, r, color, alpha = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color + '00');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  ctx.globalAlpha = 1;
}

function sky(ctx, width, height) {
  const rand = stars(28375);
  ctx.fillStyle = '#030b18';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width * 0.5, height * 0.48);
  const size = Math.max(width, height);
  ctx.scale(size / 1000, size / 1000);
  // Low frequency nebula, dust and star clusters behind the station.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 140; i++) {
    const x = rand() * 1200 - 600,
      y = 0.32 * x + rand() * 380 - 265;
    glow(ctx, x, y, 40 + rand() * 200, rand() < 0.5 ? '#1c4473' : '#282053', 0.025 + rand() * 0.17);
  }
  for (let i = 0; i < 1450; i++) {
    const x = rand() * 1200 - 600,
      y = rand() * 1200 - 600,
      r = rand() ** 7;
    if (r > 0.8) glow(ctx, x, y, r * 4, '#6ab6fb', 0.42);
    ctx.fillStyle = rand() > 0.85 ? '#ffe7c3' : '#cef2ff';
    ctx.globalAlpha = rand() * 0.88;
    ctx.fillRect(x, y, 0.46 + r, 0.46 + r);
  }
  ctx.globalAlpha = 1;
  // Dawn on the planet. The disk and its atmosphere are cropped by the horizon.
  const x = -650,
    y = -505,
    r = 532;
  const rim = ctx.createRadialGradient(x, y, r * 0.92, x, y, r * 1.18);
  rim.addColorStop(0, '#131a3900');
  rim.addColorStop(0.35, '#4593fa');
  rim.addColorStop(0.95, '#101c4b00');
  ctx.fillStyle = rim;
  ctx.fillRect(-600, -600, 1260, 1260);
  ctx.globalCompositeOperation = 'source-over';
  const disk = ctx.createRadialGradient(x, y, 170, x, y, r);
  disk.addColorStop(0, '#060b1b');
  disk.addColorStop(0.82, '#0d2044');
  disk.addColorStop(0.93, '#1b4679');
  disk.addColorStop(0.985, '#509bce');
  disk.addColorStop(1, '#c7f5ff');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fillStyle = disk;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 ? '#020f2625' : '#a0cbff14';
    ctx.beginPath();
    ctx.ellipse(rand() * 570 - 593, rand() * 410 - 383, rand() * 130, rand() * 12, -0.35, 0, tau);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, -256, -148, 223, '#ff5120', 0.45);
  glow(ctx, -256, -148, 93, '#ffb472', 0.68);
  glow(ctx, -256, -148, 27, '#fffbd1');
  ctx.scale(1, 0.015);
  glow(ctx, -256, -148 / 0.015, 255, '#ffd281', 0.73);
  ctx.restore();
}

// Tilted local axes for the orbital ring. A positive z is closer to the
// observer. Both the route markers and the city use the same perspective.
function project(x, y, z) {
  const f = 1180 / (1180 - 0.87 * z - 0.49 * y);
  const v = 0.49 * z - 0.87 * y;
  return [(x * 0.956 + v * 0.293) * f, (v * 0.956 - x * 0.293) * f];
}
const ring = (a, r, h) => project(cos(a) * r, h, sin(a) * r);

function station(ctx) {
  const rand = stars(421);
  // Composite the static plates and towers back to front, once per resize.
  const parts = [];
  function plate(points, fill, depth) {
    parts.push({ points, fill, depth });
  }
  function block(x, y, z, w, d, h, bright) {
    const p = (sx, sy, sz) => project(x + sx * w, y + sy * h, z + sz * d);
    const depth = z * 0.87 + (y + h / 2) * 0.49;
    const a = p(-1, 1, 1),
      b = p(1, 1, 1),
      c = p(-1, 1, -1),
      e = p(1, 1, -1);
    plate([a, b, p(1, 0, 1), p(-1, 0, 1)], bright ? '#27415c' : '#15283d', depth);
    plate(
      x < 0 ? [b, e, p(1, 0, -1), p(1, 0, 1)] : [c, a, p(-1, 0, 1), p(-1, 0, -1)],
      x < 0 ? '#0a1525' : '#45627c',
      depth,
    );
    plate([c, e, b, a], bright ? '#9cb5c8' : '#51708c', depth + 0.1);
    if (h > 8)
      plate(
        [p(-0.67, 0.9, 1), p(-0.33, 0.9, 1), p(-0.33, 0.45, 1), p(-0.67, 0.45, 1)],
        rand() > 0.25 ? '#76d0ee' : '#ffd18d',
        depth + 0.2,
      );
  }
  const sections = 84;
  for (let j = 0; j < sections; j++) {
    const a = (j * tau) / sections,
      b = ((j + 0.975) * tau) / sections;
    const shell = (r, h, r2, h2, fill, offset = 0) => {
      const depth = sin(a) * 0.87 * ((r + r2) / 2) + (0.49 * (h + h2)) / 2 + offset;
      plate([ring(a, r, h), ring(b, r, h), ring(b, r2, h2), ring(a, r2, h2)], fill, depth);
    };
    const lug = j % 7 === 0;
    const light = Math.round(44 + 23 * cos(a + 2.3) + rand() * 24);
    shell(323, -43, 345, -28, '#0a1827');
    shell(346, -28, 346, 1, '#0d1e34');
    shell(346, -18, 346, -16, lug ? '#f89558' : '#4f7990', 3);
    shell(346, -9, 346, -8, '#7ccdff', 3);
    shell(345, 0, 316, 4, `rgb(${light} ${light + 21} ${light + 47})`);
    shell(316, 4, 310, 10, '#6687a2');
    shell(310, 10, 275, 10, '#12283b');
    shell(275, 11, 268, 3, '#78a4ba');
    shell(268, 3, 268, -35, '#162738');
    shell(268, -4, 268, -2, '#53b6d8', 3);
    if (lug) {
      shell(292, 8, 352, 10, '#7391aa', 13);
      shell(353, 10, 353, -23, '#3c4e63', 12);
      shell(354, -2, 354, 3, '#fdc972', 17);
    }
    for (let k = 0; k < 7; k++) {
      const t = a + rand() * (b - a),
        r = 280 + rand() * 29;
      block(cos(t) * r, 8, sin(t) * r, 1 + rand() * 4, 2 + rand() * 4, 4 + rand() ** 4 * (lug ? 68 : 32), rand() > 0.6);
    }
  }
  // Spokes disappear behind the near side of the ring. Two running lights
  // continue from the docks to the station's central transit hub.
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.1) * tau) / 6;
    for (let k = 0; k < 15; k++) {
      const r = 40 + k * 16;
      const t = (u, v, h) => project(cos(a) * u - sin(a) * v, h, sin(a) * u + cos(a) * v);
      const depth = sin(a) * r * 0.87;
      plate([t(r, -14, -6), t(r + 17, -14, -6), t(r + 17, 14, -6), t(r, 14, -6)], '#091829', depth);
      for (const side of [-1, 1]) {
        const v = side * 10;
        plate(
          [t(r, v - 3, 0), t(r + 15, v - 3, 0), t(r + 15, v + 3, 0), t(r, v + 3, 0)],
          side === 1 ? '#506d86' : '#86a7b9',
          depth + 1,
        );
        plate([t(r, 0, 0), t(r + 14, 0, 0), t(r + 14, 1.6, 0), t(r, 1.6, 0)], '#8dd9ee', depth + 2);
      }
    }
  }
  for (let i = 0; i < 56; i++) {
    const a = rand() * tau,
      r = rand() * 68;
    block(cos(a) * r, -28, sin(a) * r, 3 + rand() * 7, 4 + rand() * 5, 38 + (80 - r) * rand(), true);
  }
  block(0, 0, 0, 16, 16, 130, true);
  block(0, 120, 0, 6, 6, 46, true);
  parts.sort((a, b) => a.depth - b.depth);
  for (const p of parts) face(ctx, p.points, p.fill);
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 128; k++) {
    const [x, y] = ring(rand() * tau, 332, rand() * 12);
    glow(ctx, x, y, 1 + rand() * 7, k % 3 ? '#56bfff' : '#fd9f57', 0.69);
  }
  const [tx, ty] = project(0, 166, 0);
  glow(ctx, tx, ty, 21, '#33aefa');
  glow(ctx, tx, ty, 6, '#ffffff');
  ctx.globalCompositeOperation = 'source-over';
}

function ship(ctx, x, y, angle, size, hostile = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  const tint = hostile ? '#ff522c' : '#27ceff';
  const wing = hostile ? '#965246' : '#617d98';
  ctx.globalCompositeOperation = 'lighter';
  ctx.save();
  ctx.scale(1, 0.15);
  glow(ctx, -24, 0, 28, tint, 0.69);
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  for (const side of [-1, 1]) {
    face(
      ctx,
      [
        [-10, side * 3],
        [-18, side * 8],
        [-6, side * 9],
        [10, side * 3],
      ],
      wing,
    );
    face(
      ctx,
      [
        [-17, side * 6],
        [-16, side * 10],
        [-10, side * 10],
        [4, side * 5],
      ],
      hostile ? '#411926' : '#1f3950',
    );
    line(
      ctx,
      [
        [-17, side * 6],
        [-7, side * 6],
        [0, side * 4],
      ],
      tint,
      1.1,
    );
  }
  face(
    ctx,
    [
      [-14, -3],
      [1, -5],
      [21, 0],
      [5, 4],
      [-10, 5],
    ],
    hostile ? '#902d32' : '#c3d5dd',
  );
  face(
    ctx,
    [
      [-12, 0],
      [21, 0],
      [5, 5],
      [-11, 5],
    ],
    hostile ? '#391c2d' : '#29455b',
  );
  line(
    ctx,
    [
      [-14, -3],
      [-14, 3],
    ],
    '#e8feff',
    2,
  );
  glow(ctx, -14, 0, 10, tint);
  ctx.restore();
}
function blast(ctx, x, y, r, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  const phase = (t / 2.7) % 1;
  const rand = stars(491);
  glow(ctx, 0, 0, r * 2.9, '#c14315', 0.67);
  glow(ctx, 0, 0, r, '#ff6b0b', 0.83);
  glow(ctx, 0, 0, r * 0.43, '#ffd49a', 0.95);
  for (let i = 0; i < 37; i++) {
    const a = rand() * tau;
    const p = (phase + rand()) % 1;
    const d = p * r * (0.4 + rand() * 2);
    const point = (f) => [cos(a) * d * f, sin(a) * d * f + p * p * r * 0.3];
    line(ctx, [point(0.85), point(1)], i % 2 ? '#ffefb6' : '#ff8c38', (1 - p) * 2);
  }
  ctx.restore();
}

function tag(ctx, point, text, dx, dy, color, font) {
  const [x, y] = point;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, tau);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillRect(-2, -2, 4, 4);
  line(
    ctx,
    [
      [0, 0],
      [dx, dy],
      [dx + 12, dy],
    ],
    color,
    1.2,
  );
  ctx.font = `bold ${font}px "Segoe UI",sans-serif`;
  const w = ctx.measureText(text).width + font;
  ctx.fillStyle = '#041222ee';
  ctx.fillRect(dx + 12, dy - font * 0.84, w, font * 1.65);
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, dx + 12 + font * 0.5, dy);
  ctx.restore();
}

function front(ctx, t, view, scale) {
  const { phase, route } = view;
  const attack = phase === 3 && view.reports[2].id === 'cover' ? 0.45 : 1;
  const exits = view.reports[0]?.id === 'escort' ? 2 : 1;
  for (const [i, a] of [2.45, 5.41, 1.22, 3.15, 4.17].entries()) {
    const [x, y] = ring(a, 315, 21);
    blast(ctx, x, y, (i % 2 ? 22 : 12) * attack, t + i * 1.3);
  }
  for (let i = 0; i < 11; i++) {
    const d = (t * 17 + i * 115) % 1300;
    const x = 725 - d;
    const y = -215 + sin(i * 71) * 51 + 0.09 * (d - 500);
    ship(ctx, x, y, Math.PI - 0.09, i % 3 === 0 ? 1.45 : 0.65, true);
  }
  for (let i = 0; i < 10; i++) {
    const x = ((i * 157 + t * 24) % 1200) - 590;
    const y = 220 + sin(2 * i) * 52 - 0.11 * x;
    ship(ctx, x, y, -0.11, i % 4 === 0 ? 2.08 : 0.8);
  }
  // The convoy leaves the foreground docks. Escort and evacuation orders
  // increase the number of transports and the chosen crossing reroutes them.
  const origin = ring(2.11, 322, 24);
  const fork = route === 'spire' ? [120, 30] : [302, -26];
  const end = ring(4.9, 309, 37);
  const points = [origin, ring(1.24, 309, 26), fork, end];
  const completed = points.slice(0, phase + 1);
  line(ctx, completed, '#071220', 6);
  line(ctx, completed, '#a0f1ff', 3);
  ctx.setLineDash([8, 8]);
  line(ctx, points.slice(phase), '#ffe2a0', 2);
  ctx.setLineDash([]);
  const fleet = exits + (view.reports[2]?.id === 'rescue' ? 3 : 1);
  for (let i = 0; i < fleet; i++) {
    const u = (t * 0.046 + i / fleet) % 1;
    const x = points[phase][0] - u * 550,
      y = points[phase][1] + u * 78;
    ship(ctx, x, y, Math.PI - 0.14, 0.54);
  }
  const font = Math.max(15, 10 / scale);
  if (scale > 0.44) tag(ctx, origin, 'QUAIS', -92, -58, '#99f3ff', font);
  tag(ctx, end, 'TOUR', 40, -54, '#fff0bd', font);
  const [x, y] = points[phase];
  const size = scale > 0.6 ? 1 : 1.4;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(t * 0.45);
  ctx.strokeStyle = '#fff5c1';
  ctx.lineWidth = 2 * size;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, (18 + 2 * sin(3 * t)) * size, (i * tau) / 4, (i * tau) / 4 + 0.91);
    ctx.stroke();
  }
  ctx.restore();
  glow(ctx, x, y, 17, '#ffb648');
  glow(ctx, x, y, 7, '#ffffff');
}

// Reuse an offscreen background, keeping only the mobile formations, course
// and fires on the animation clock. No game-world camera changes are needed.
function panorama(canvas, reduced) {
  const ctx = canvas.getContext('2d');
  const skybox = document.createElement('canvas');
  const bg = skybox.getContext('2d');
  let width = 0,
    height = 0,
    pixel = 1,
    scale = 1,
    view = null,
    elapsed = 0,
    raf = 0,
    last = 0;
  let paused = reduced;
  function axes(c) {
    c.translate(width * 0.47, height * 0.4);
    c.scale(scale, scale);
  }
  function paint() {
    if (!view || !width || !height) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(skybox, 0, 0);
    ctx.setTransform(pixel, 0, 0, pixel, 0, 0);
    axes(ctx);
    front(ctx, elapsed, view, scale);
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    pixel = Math.min(devicePixelRatio || 1, 2);
    scale = Math.min(width / 900, height / 776);
    canvas.width = skybox.width = Math.ceil(width * pixel);
    canvas.height = skybox.height = Math.ceil(height * pixel);
    bg.setTransform(pixel, 0, 0, pixel, 0, 0);
    sky(bg, width, height);
    axes(bg);
    station(bg);
    paint();
  }
  function animate(now) {
    if (!paused && !document.hidden && now - last > 32) {
      elapsed += Math.min(80, now - last) / 1000;
      last = now;
      paint();
    }
    if (!paused) raf = requestAnimationFrame(animate);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  if (!paused) raf = requestAnimationFrame(animate);
  return {
    update(next) {
      view = next;
      paint();
    },
    toggle() {
      paused = !paused;
      cancelAnimationFrame(raf);
      if (!paused) raf = requestAnimationFrame(animate);
      return paused;
    },
    dispose() {
      paused = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
    },
  };
}

function clock(seconds) {
  const pair = (n) => String(n).padStart(2, '0');
  return pair(Math.floor(seconds / 60)) + ':' + pair(seconds % 60);
}

function decision(view) {
  const { phase, title, radio, options, reports } = view;
  const content = view.complete
    ? `<ol>${reports.map((o) => `<li>${o.label} <strong>+${o.saved} évacués</strong></li>`).join('')}</ol>
   <button data-siege="finish" class="siege-finish">Rejoindre la tour <span aria-hidden="true">→</span></button>`
    : options
        .map(
          (o) => `<button data-siege-order="${o.id}">
   <strong>${o.label}</strong><span>${o.detail}</span>
   <small>+${o.saved} évacués <span>Quai ${o.hull > 0 ? '+' : ''}${o.hull} %</span> +${o.seconds} s</small>
   </button>`,
        )
        .join('');
  return `<div class="siege-track" aria-hidden="true">${[0, 1, 2].map((i) => `<span class="${i < phase ? 'done' : i === phase ? 'current' : ''}"></span>`).join('')}</div>
 <div class="siege-kicker">${phase === 3 ? 'Couloir dégagé' : `Ordre ${phase + 1} sur 3`}</div>
 <h2 tabindex="-1" id="siege-step">${title}</h2>
 <p>${radio}</p>
 ${content}`;
}

function status(view) {
  const report = view.reports.at(-1);
  return `<div class="siege-log"><span>${report ? 'Transmission' : 'Objectif'}</span> ${report?.result || 'Franchir les quais assiégés pour rejoindre Saren dans la tour.'}</div>
 <dl>
 <div><dt>Évacués</dt><dd><b data-siege-saved>${view.saved}</b> <span>/ ${siegeCapacity}</span></dd></div>
 <div><dt>Intégrité du quai</dt><dd><b data-siege-hull>${view.hull}</b> <span>%</span></dd></div>
 <div><dt>Temps de trajet</dt><dd><b data-siege-time="${view.seconds}">${clock(view.seconds)}</b></dd></div>
 </dl>`;
}

export function openCitadelSiege({ snapshot, onSave, onFinish, onClose, reducedMotion = false }) {
  let current = snapshot ?? { version: 1, orders: [] };
  if (!siegeView(current) || document.querySelector('dialog.siege-window')) return false;
  const previous = document.activeElement;
  const win = document.createElement('dialog');
  win.className = 'siege-window';
  win.setAttribute('aria-labelledby', 'siege-title');
  win.innerHTML = `<header>
   <div class="siege-emblem" aria-hidden="true"><svg viewBox="0 0 48 48">
    <path d="M6 25 24 4l18 21-18-10Z" fill="currentColor"/>
    <path d="M6 28 24 19l18 9-18-3Z" fill="currentColor"/>
    <path d="M15 31 24 28l9 3-9 12Z" fill="currentColor"/>
   </svg></div>
   <div><div class="siege-kicker">Alliance · Front orbital</div><h1 id="siege-title">Citadelle assiégée</h1></div>
   <button data-siege="close">Suspendre <kbd>Échap</kbd></button>
 </header>
 <div class="siege-body">
  <div class="siege-view">
   <canvas data-siege-panorama role="img" aria-label="La station encerclée par des vaisseaux geths. Des navettes de secours quittent les quais."></canvas>
   <button data-siege="motion"></button>
   <div class="siege-status" role="status"></div>
  </div>
  <section aria-labelledby="siege-step">
   <div class="siege-action"></div>
   <div class="siege-error" role="alert"></div>
   <div class="siege-note">Les ordres sont locaux à cette traversée. Vous choisissez le sort du Conseil après la confrontation.</div>
  </section>
 </div>`;
  document.body.append(win);
  const find = (sel) => win.querySelector(sel);
  const motion = find('[data-siege=motion]');
  const pauseLabel = (paused) => {
    motion.textContent = paused ? 'Animer la vue' : 'Figer la vue';
  };
  const paused = reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  pauseLabel(paused);
  win.showModal();
  const scene = panorama(find('canvas'), paused);
  let closed = false;
  function show() {
    const view = siegeView(current);
    win.dataset.siegePhase = String(view.phase);
    win.dataset.siegeRoute = view.route || '';
    find('.siege-status').innerHTML = status(view);
    find('.siege-action').innerHTML = decision(view);
    find('.siege-error').textContent = '';
    scene.update(view);
    win.scrollTop = 0;
    find('section').scrollTop = 0;
    find('h2').focus({ preventScroll: true });
  }
  function close(done) {
    if (closed) return;
    closed = true;
    scene.dispose();
    win.close();
    win.remove();
    if (previous?.isConnected) previous.focus({ preventScroll: true });
    if (done) onFinish(current);
    else onClose();
  }
  win.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const choices = [...win.querySelectorAll('.siege-action button')];
      const i = choices.indexOf(e.target);
      choices[i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length].focus();
    }
  });
  win.addEventListener('cancel', (e) => {
    e.preventDefault();
    close(false);
  });
  win.addEventListener('close', () => close(false));
  win.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || closed) return;
    if (button === motion) {
      pauseLabel(scene.toggle());
      return;
    }
    if (button.dataset.siege === 'close') {
      close(false);
      return;
    }
    if (button.dataset.siege === 'finish' && siegeView(current).complete) {
      close(true);
      return;
    }
    const next = issueSiegeOrder(current, button.dataset.siegeOrder);
    if (!next) return;
    let ok = false;
    try {
      ok = onSave(next);
    } catch {
      /* Keep the previous checkpoint. */
    }
    if (ok !== true && ok !== 'memory') {
      const error = find('.siege-error');
      error.textContent = 'Ordre non enregistré. Réessayez ou suspendez pour revenir au dernier ordre confirmé.';
      error.scrollIntoView({ block: 'nearest' });
      return;
    }
    current = next;
    show();
    if (ok === 'memory') {
      find('.siege-error').textContent =
        'Ordre conservé en mémoire. Stockage indisponible, sauvegardez depuis la pause dès que possible.';
    }
  });
  show();
  return true;
}
