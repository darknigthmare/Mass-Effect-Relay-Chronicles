import * as THREE from 'three';
import { convoyRoute } from './convoy-route.js';

// All distances are metres. The entire track, including its markings, bends
// together. The simulation can therefore still work in local (x, s) space.
const bend = (s) => 6 * Math.sin(s / 26) - 3.2 * Math.sin(s / 15);
const modulo = (t, n) => t - n * Math.floor(t / n);
function sequence(seed) {
  let n = seed;
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function paint(w, h, recipe) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  recipe(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function halo(ctx, x, y, r, stops) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [p, c] of stops) light.addColorStop(p, c);
  ctx.fillStyle = light;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// A fixed daylight sky keeps the direction of the sun consistent with the
// light on the ridge, even in the very shallow view of the storm.
function skyline(ice) {
  return paint(1536, 768, (ctx, w, h) => {
    const rnd = sequence(92);
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.42);
    const colours = ice ? ['#133054', '#5795bd', '#dbedf7'] : ['#1e414a', '#e39660', '#ffddb2'];
    colours.forEach((c, i) => sky.addColorStop(i / 2, c));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    const sun = ice ? '#fffbd6' : '#fff2b7';
    halo(ctx, w * 0.68, h * 0.24, 300, [
      [0, sun],
      [0.27, sun + '72'],
      [1, sun + '00'],
    ]);
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(w * 0.68, h * 0.24, ice ? 23 : 44, 0, 2 * Math.PI);
    ctx.fill();
    if (!ice) {
      const x = w * 0.29,
        y = h * 0.085,
        r = 80;
      ctx.fillStyle = '#f7b78395';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#fff1ca82';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 2.1, 12, -0.33, 0, Math.PI);
      ctx.stroke();
    }
    for (let i = 0; i < 850; i++) {
      const x = rnd() * w,
        y = rnd() * h * 0.32;
      ctx.fillStyle = 'rgba(253,250,239,.026)';
      ctx.beginPath();
      ctx.ellipse(x, y + Math.sin(x * 0.013) * 17, 10 + rnd() * 125, 1 + rnd() * 12, -0.06, 0, 2 * Math.PI);
      ctx.fill();
    }
    for (let layer = 0; layer < 3; layer++) {
      ctx.fillStyle = (ice ? ['#91b4d1', '#aecfe1', '#d4e8ef'] : ['#aa7060', '#cf9370', '#efbb8d'])[layer];
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 30; x += 9) {
        const y = 177 + layer * 51 + 53 * Math.sin(x * 0.011 + layer * 2.3) + 22 * Math.sin(x * 0.032) + rnd() * 15;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.fill();
    }
  });
}

function roadSurface(ice) {
  const tex = paint(1024, 1024, (ctx, w, h) => {
    const rnd = sequence(971);
    const rect = (c, x, y, a, b) => {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, a, b);
    };
    rect(ice ? '#a2bfd1' : '#544942', 0, 0, w, h);
    // Scoured grooves, dark shoulders, frost or sediment between the slabs.
    for (let i = 0; i < 36; i++) {
      const x = rnd() * w,
        y = rnd() * h;
      for (const dy of [-h, 0, h])
        halo(ctx, x, y + dy, 80 + rnd() * 125, [
          [0, ice ? '#efffff62' : '#e5b47634'],
          [1, '#fffffe00'],
        ]);
    }
    for (let x = 0; x < w; x += 256) {
      rect('#0b203730', x, 0, 2, h);
      rect('#e9f7fe52', x + 2, 0, 1, h);
      for (let y = 0; y < h; y += 128) {
        rect('#0e1e3544', x, y, 256, 2);
        rect('#dafffc35', x, y + 2, 256, 1);
        for (let n = 0; n < 5; n++) rect('#0b203736', x + 10 + 6 * n, y + 8, 3, 9);
      }
    }
    for (const x of [237, 361, 663, 787]) {
      rect('#112e4716', x - 10, 0, 20, h);
      for (let y = 0; y < h; y += 8) rect('#112e4723', x - 8, y, 16, 3);
    }
    for (let i = 0; i < 1600; i++)
      rect(rnd() < 0.5 ? '#130b0914' : '#ecefff21', rnd() * w, rnd() * h, rnd() * 2, rnd() * 80);
    const pixels = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const q = (rnd() - 0.5) * 19;
      for (let j = 0; j < 3; j++) pixels.data[i + j] += q;
    }
    ctx.putImageData(pixels, 0, 0);
    for (const side of [-1, 1]) {
      const x = side === 1 ? w : 0;
      const shade = ctx.createLinearGradient(x, 0, x - side * 125, 0);
      shade.addColorStop(0, '#001324ad');
      shade.addColorStop(1, '#0f233700');
      rect(shade, x, 0, -side * 125, h);
      rect(ice ? '#20516a' : '#2c302b', x - side * 29, 0, -side * 12, h);
      rect(ice ? '#f7c65a' : '#91efc1', x - side * 33, 0, -side * 4, h);
      for (let y = 0; y < h; y += 128) {
        for (let j = 0; j < 4; j++) rect('#f7ffffad', x - side * 55, y + 10 * j, -side * 24, 5);
      }
    }
    for (let i = 0; i < h; i += 128) {
      rect('#18273762', 507, i, 10, 59);
      rect('#ffedba', 509, i, 6, 59);
    }
  });
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// Bake the shadow of checkpoint lintels, the covered lane and the ruins
// into the road. The same light level follows the vehicle as it moves.
function shade(route, ice, s, x) {
  for (const gate of route.checkpoints) {
    if (!gate.s) continue;
    if (Math.abs(s - gate.s + x * 0.12 + 1) < 2.2) return 0.63;
  }
  const lane = x < 0 ? 0 : 1;
  const fork = route.forks[lane];
  if (s < fork.start || s > fork.end) return 1;
  if (ice) return lane ? 0.56 : 1;
  return modulo(s - fork.start + x * 0.16 + 3, 12) < 4.5 ? 0.56 : 1;
}

function layRoad(scene, route, ice) {
  const points = [],
    texCoords = [],
    colours = [],
    indices = [];
  const grid = [-route.width / 2, -7, -1, 1, 7, route.width / 2];
  const stride = grid.length;
  for (let s = -28; s <= route.length + 70; s++) {
    for (const x of grid) {
      const i = points.length / 3;
      if (i >= stride && x !== grid.at(-1)) indices.push(i - stride, i - stride + 1, i, i, i - stride + 1, i + 1);
      points.push(bend(s) + x, 0, -s);
      texCoords.push(0.5 + x / route.width, s / 24);
      const level = shade(route, ice, s, x);
      colours.push(level, level, 0.33 + level * 0.67);
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  mesh.setAttribute('uv', new THREE.Float32BufferAttribute(texCoords, 2));
  mesh.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  mesh.setIndex(indices);
  scene.add(new THREE.Mesh(mesh, new THREE.MeshBasicMaterial({ map: roadSurface(ice), vertexColors: true })));
}

// Bake static pieces into one vertex-coloured mesh per stretch. Only visible
// stretches are drawn. The local axes of each primitive follow the road.
function buildStretch(scene, ice) {
  const positions = [],
    colours = [];
  const cube = new THREE.BoxGeometry(),
    rock = new THREE.IcosahedronGeometry(0.5),
    peak = new THREE.ConeGeometry(0.5, 1, 6);
  const tint = new THREE.Color(),
    p = new THREE.Vector3(),
    normal = new THREE.Vector3();
  const sun = new THREE.Vector3(0.65, 0.7, -0.3).normalize();
  const rot = new THREE.Euler();
  function add(shape, x, y, s, w, h, d, c, tilt = 0, yaw = 0, glow = false) {
    const { position, normal: n } = shape.attributes;
    const order = shape.index;
    tint.set(c);
    rot.set(0, yaw, tilt);
    for (let j = 0; j < (order?.count ?? position.count); j++) {
      const i = order ? order.getX(j) : j;
      p.set(position.getX(i) * w, position.getY(i) * h, position.getZ(i) * d).applyEuler(rot);
      normal
        .set(n.getX(i) / w, n.getY(i) / h, n.getZ(i) / d)
        .normalize()
        .applyEuler(rot);
      const z = s - p.z;
      positions.push(x + p.x + bend(z), y + p.y, -z);
      const light = glow ? 1 : (ice ? 0.59 : 0.42) + 0.22 * normal.y + Math.max(0, normal.dot(sun)) * 0.92;
      colours.push(tint.r * light, tint.g * light, tint.b * light);
    }
  }
  return {
    box: (...args) => add(cube, ...args),
    rock: (...args) => add(rock, ...args),
    peak: (...args) => add(peak, ...args),
    bar: (x, y, s, w, h, d, c, angle = 0) => add(cube, x, y, s, w, h, d, c, angle, 0, true),
    commit() {
      const mesh = new THREE.BufferGeometry();
      mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      mesh.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
      const piece = new THREE.Mesh(mesh, new THREE.MeshBasicMaterial({ vertexColors: true }));
      scene.add(piece);
      for (const g of [cube, rock, peak]) g.dispose();
      return piece;
    },
  };
}

// Novéria: reinforced snow walls, wind fences, relay masts and ice shelves.
// Ilos: interrupted stone colonnades, hanging gardens and sunken archives.
function landscape(scene, route, ice) {
  const rnd = sequence(73);
  const pieces = [];
  const steel = ice ? 0x3a5e77 : 0x434841;
  const line = ice ? 0x76e1ff : 0x69ffbb;
  const stone = ice ? 0x7498b1 : 0x857460;
  const top = ice ? 0xe5f6ff : 0xbe9e72;
  const edge = route.width / 2;
  for (let start = -24; start < route.length + 48; start += 48) {
    const { box, rock, peak, bar, commit } = buildStretch(scene, ice);
    for (let s = start; s < start + 48; s += 6) {
      for (const side of [-1, 1]) {
        const x = edge * side;
        // Pavers cast a low retaining wall. No vertical detail intrudes into
        // the player's space, even along the inside of a bend.
        box(x + side * 9, -1, s, 18, 1.85, 6.1, ice ? 0xc0dceb : 0x526445);
        box(x + side * 0.38, 0.25, s, 0.78, 0.68, 6.05, steel);
        box(x + side * 0.38, 0.61, s, 0.9, 0.13, 6.04, top);
        box(x + side * 0.15, 0.42, s, 0.38, 0.25, 4.9, 0x19252d);
        bar(x, 0.45, s, 0.07, 0.1, 3.65, line);
        box(x + side * 0.67, 0.56, s - 2.8, 1.22, 1.18, 0.35, steel);
        bar(x + side * 0.67, 1.1, s - 2.8, 1.21, 0.18, 0.38, 0xffc25a);
        if (s % 12 === 0) {
          box(x + side * 1.1, 1.48, s, 0.34, 3, 0.4, steel);
          bar(x + side * 1.1, 2.57, s, 0.38, 0.6, 0.44, line);
        }
        const distant = side * (38 + rnd() * 20),
          altitude = 13 + 34 * rnd();
        if (ice) {
          if (s % 12 === 0) {
            peak(distant, altitude * 0.35, s, 46, altitude * 1.32, 49, 0x789db5, side * 0.13, rnd());
            peak(distant, altitude * 0.8, s, 19, altitude * 0.52, 19, 0xe7f5ff, side * 0.13, rnd());
          }
          const xRock = side * (21 + rnd() * 8);
          const height = 4 + rnd() * 14;
          rock(xRock, height * 0.3 - 1, s, 13, height * 1.35, 17, 0x8bacc6, side * 0.42, rnd());
          rock(xRock, height * 0.58 - 1, s, 12, height, 12, top, side * 0.42, rnd());
          for (let k = 0; k < 4; k++)
            rock(side * (16 + rnd() * 3), rnd() * 0.5, s + rnd() * 6, 5, 1 + rnd() * 4, 4, top, rnd() * 0.4, rnd());
          if (s % 48 === 0) {
            const mast = side * 15.2;
            box(mast, 5.5, s, 1.15, 11, 1.8, steel);
            box(mast, 11, s, 0.26, 8, 0.35, 0x314b63);
            bar(mast, 15, s, 0.33, 0.47, 0.44, 0xff8453);
            for (let tier = 0; tier < 3; tier++) {
              box(mast, 8 + tier, s, 4, 0.2, 1, 0xbbdbef);
              bar(mast - side * 1.96, 8 + tier, s, 0.21, 0.22, 1.05, 0xffb556);
            }
            for (let l = 0; l < 6; l++) {
              const pos = s + 2 + l * 1.2;
              box(side * 14.7, 2.1, pos, 0.58, 4, 1.1, 0x486782, side * -0.27);
              box(side * 14.7, 4.01, pos, 0.86, 0.2, 1.15, top);
            }
          }
        } else {
          const column = side * (17 + rnd() * 4),
            h = 8 + rnd() * 16;
          if (s % 12 === 0) {
            box(distant, altitude * 0.37, s, 14, altitude, 18, 0x72685e, side * -0.14);
            box(distant, altitude * 0.67, s, 18, altitude * 0.12, 18, 0xb59678, side * -0.14);
            // The isolated slabs sit above the front layer of vegetation.
            const fall = rnd() < 0.35 ? side * 0.22 : 0;
            box(column, h * 0.43, s, 4, h, 3.7, stone, fall);
            box(column + side * 0.1, 2.3, s, 5.8, 5, 5.4, steel);
            box(column, 4.9, s, 6.3, 0.46, 5.9, top);
            box(column - Math.sin(fall) * h * 0.42, h * 0.87, s, 5.1, 2.1, 4.9, top, fall);
            for (let j = -1; j <= 1; j++) {
              box(column + side * 1.83, h * 0.44, s + j, 1, h * 0.94, 0.52, 0x45423b, fall);
              bar(column + side * 1.45, h * 0.47, s + j, 0.33, h * 0.7, 0.64, 0x57d9a1, fall);
            }
            for (let j = 0; j < 10; j++) {
              const leaf = column + side * (rnd() * 5 - 3);
              rock(leaf, h * 0.9, s + rnd() * 3, 3, 3, 4, 0x748941);
              const depth = 0.9 + 5 * rnd();
              box(leaf, h * 0.91 - depth / 2, s + 1.9, 0.47, depth, 0.64, 0x384932);
            }
          }
          for (let j = 0; j < 4; j++) {
            const near = side * (17 + rnd() * 7);
            rock(near, 0.3, s + 2 * j, 6, 4 + rnd() * 3, 5, j % 2 ? 0x62684e : 0x496346, rnd() * 0.4, rnd());
            peak(
              side * (13.8 + rnd()),
              0.95,
              s + j * 0.98,
              1.2,
              3.7,
              1.1,
              j % 2 ? 0x899449 : 0x59743c,
              side * (rnd() - 0.32) * 0.92,
            );
          }
        }
      }
    }
    pieces.push({ start, mesh: commit() });
  }
  for (const [index, cp] of route.checkpoints.entries()) {
    if (!index) continue;
    const s = cp.s,
      last = index === route.checkpoints.length - 1;
    const { box, bar, commit } = buildStretch(scene, ice);
    const light = last ? 0xffe085 : line;
    // Pilots can still see the full driving corridor below the lintel.
    for (const side of [-1, 1]) {
      box(side * (edge + 1.4), 4, s, 3.1, 9, 4.2, steel);
      box(side * (edge + 1.4), 2, s, 3.6, 4, 5, stone);
      box(side * (edge + 1), 8.5, s, 2.15, 7, 4.2, steel, side * 0.69);
      box(side * (edge + 3.1), 8, s, 2.32, 17, 3.2, stone);
      box(side * (edge + 3.1), 15.7, s, 3.45, 2, 4.3, top);
      bar(side * (edge + 0.2), 4, s - 2.45, 0.33, 7.9, 0.47, light);
      bar(side * (edge + 3.1), 12, s - 1.62, 0.33, 5.2, 0.22, light);
      bar(side * 4.9, 10.53, s - 1.87, 5.9, 0.21, 0.3, light);
      bar(side * 0.63, 10.12, s - 2.35, 1.7, 0.41, 0.18, light, side * 0.48);
    }
    box(0, 10.1, s, 22, 1.6, 3.7, steel);
    box(0, 11.38, s, 24, 0.94, 4, stone);
    box(0, 11.98, s, 24.4, 0.26, 4.25, top);
    box(0, 10.43, s, 3.95, 3.1, 4.4, 0x213942);
    for (let j = 0; j < 3; j++) bar(0, 0.026, s + j * 0.55, route.width, 0.034, 0.17, light);
    if (last) {
      // An opaque destination closes the road behind the last crossing.
      box(0, 9, s + 13, 54, 24, 5.3, steel);
      box(0, 5, s + 10, 19, 13, 1.5, 0x22383f);
      for (let n = -1; n <= 1; n++) bar(n * 8.5, 5, s + 9.1, 0.21, 10, 0.3, light);
      for (let n = 0; n < 4; n++) bar(0, 11 + n, s + 9.1, 18, 0.24, 0.3, light);
    }
    pieces.push({ start: s - 18, mesh: commit() });
  }
  for (const fork of route.forks) {
    const { box, bar, commit } = buildStretch(scene, ice);
    const count = Math.ceil((fork.end - fork.start) / 3);
    const spacing = (fork.end - fork.start) / count;
    for (let i = 0; i < count; i++) {
      const s = fork.start + spacing * (i + 0.5);
      box(0, 0.48, s, 4, 0.96, spacing, steel);
      box(0, 1.15, s, 3, 0.4, spacing, stone);
      for (const side of [-1, 1]) bar(1.94 * side, 0.68, s, 0.15, 0.2, spacing * 0.8, 0xffab53);
    }
    // A low median is never tall enough to occlude the chase camera.
    box(0, 1.34, fork.start + 0.7, 3.7, 2.7, 1.4, steel);
    for (const side of [-1, 1]) {
      for (const y of [-1, 1])
        bar(side * 1, 1.34 + y * 0.34, fork.start - 0.06, 1.03, 0.22, 0.09, 0xffce65, -side * y * 0.78);
    }
    pieces.push({ start: fork.start, mesh: commit(), span: fork.end - fork.start });
  }
  return pieces;
}

// The second pass has a gallery on the right and an exposed shelf on the left.
// On Ilos, garden arches frame the aqueduct and the archive entrance.
function passages(scene, route, ice) {
  const { box, bar, rock, commit } = buildStretch(scene, ice);
  for (const [i, fork] of route.forks.entries()) {
    for (let s = fork.start; s < fork.end; s += 4) {
      if (ice && i === 1) {
        box(7.5, 8, s + 2, 13, 0.42, 4.1, 0x6087a3);
        box(7.5, 8.44, s + 2, 13, 0.54, 4.1, 0xc9ebfa);
        bar(7.5, 7.76, s + 2, 0.21, 0.12, 4, 0xc3f7ff);
        box(12.4, 3.8, s, 1.2, 8, 1.3, 0x284a67);
        box(1, 3.8, s, 0.91, 8, 1, 0x284a67);
        box(7, 7.6, s, 12.8, 0.52, 0.72, 0x284a67);
        bar(1.4, 4, s, 0.25, 4, 1.12, 0x50f5ff);
      } else if (!ice && (s - fork.start) % 12 === 0) {
        const side = i === 0 ? -1 : 1;
        box(7 * side, 13.5, s, 17, 2.2, 4, 0x826755);
        box(7 * side, 14.8, s, 18, 0.55, 4.4, 0xb79d77);
        box(7 * side, 13.2, s - 2, 16, 0.47, 0.2, 0x523d39);
        box(0.37 * side, 6.35, s, 1.9, 12.7, 3.27, 0x524845);
        bar(0.37 * side, 5, s - 1.64, 0.23, 9, 0.16, 0x87dba8);
        for (const edge of [-1, 1]) {
          box(7 * side + edge * 5.9, 10.4, s, 2.1, 6.7, 3.58, 0x9d845f, edge * 0.71);
          rock(7 * side + edge * 4, 15.55, s, 8, 4.5, 6.2, 0x52733b);
        }
      }
    }
  }
  commit();
}

function forks(scene, route) {
  const signs = [];
  for (const fork of route.forks)
    for (const side of [-1, 1]) {
      const mark = side < 0 ? 'left' : 'right';
      const tex = paint(512, 144, (ctx, w, h) => {
        ctx.fillStyle = '#0b1a29';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#d5f5ff';
        ctx.lineWidth = 10;
        ctx.strokeRect(0, 0, w, h);
        ctx.fillStyle = '#f4fcff';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.font = 'bold 56px sans-serif';
        ctx.fillText(fork[mark].toUpperCase(), w / 2, h / 2 + 1, w - 48);
      });
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
      const x = bend(fork.start) + side * 7;
      sprite.position.set(x, 4, -fork.start);
      sprite.scale.set(8.15, 2.3, 1);
      scene.add(sprite);
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(3.3, 6),
        new THREE.MeshBasicMaterial({
          map: paint(256, 384, (ctx) => {
            ctx.lineWidth = 25;
            ctx.strokeStyle = 'white';
            for (let y = 20; y < 350; y += 112) {
              ctx.beginPath();
              ctx.moveTo(15, y + 80);
              ctx.lineTo(128, y);
              ctx.lineTo(241, y + 80);
              ctx.stroke();
            }
          }),
          transparent: true,
          depthWrite: false,
        }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(x, 0.055, 4 - fork.start);
      scene.add(floor);
      signs.push({ sprite, floor, mark, s: fork.start });
    }
  return (state, time) => {
    for (const { sprite, floor, mark, s } of signs) {
      const selected = state.aim === mark;
      const distance = s - state.s;
      floor.visible = distance > 1 && distance < state.visibility;
      sprite.visible = distance > 5 && distance < state.visibility;
      const fade = Math.min(1, (state.visibility - distance) / 8);
      sprite.material.color.set(selected ? 0x6cfff2 : 0xf6f5e8);
      sprite.material.opacity = fade * (selected ? 1 : 0.72) * Math.min(1, (distance - 5) * 0.4);
      floor.material.color.set(selected ? 0x00fff3 : 0xf6f5e8);
      floor.material.opacity = fade * (selected ? 0.8 + 0.18 * Math.cos(time * 7) : 0.35);
    }
  };
}

function dangers(scene, route, ice) {
  const icon = paint(160, 160, (ctx) => {
    ctx.translate(80, 80);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#491512';
    ctx.fillRect(-53, -53, 106, 106);
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#ffab3c';
    ctx.strokeRect(-48, -48, 96, 96);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = '#fff1ac';
    ctx.fillRect(-8, -37, 16, 47);
    ctx.fillRect(-8, 19, 16, 16);
  });
  const { box, rock, bar, commit } = buildStretch(scene, ice);
  const discs = new THREE.MeshBasicMaterial({ color: 0xff7227, side: THREE.DoubleSide });
  const warnings = route.hazards.map(({ s, x, kind, radius }) => {
    const lane = bend(s) + x;
    const pulse = kind === 'pulse';
    // Radius includes the whole vehicle footprint; the planar border marks
    // the unsafe range for the centre of the vehicle.
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.25, radius, 36), discs);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(lane, 0.065, -s);
    const region = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 36),
      new THREE.MeshBasicMaterial({
        color: pulse ? 0xff5925 : 0xff8e29,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
    );
    region.rotation.x = -Math.PI / 2;
    region.position.set(lane, 0.062, -s);
    const flag = new THREE.Sprite(new THREE.SpriteMaterial({ map: icon, depthWrite: false }));
    flag.scale.set(1.83, 1.83, 1);
    flag.position.set(lane, 3, -s);
    scene.add(region, ring, flag);
    if (pulse) {
      box(x, 0.23, s, 2.65, 0.54, 2.65, 0x37242b, 0, 0.68);
      box(x, 0.76, s, 1.5, 0.91, 1.5, 0x512b25);
      for (let i = 0; i < 4; i++) {
        bar(x, 0.59 + i * 0.35, s, 1.85, 0.13, 1.85, 0xff572c);
      }
      bar(x, 1.42, s, 0.94, 0.63, 0.94, 0xffda80);
    } else {
      rock(x, 0.49, s, 2.68, 2.51, 2.44, 0x564639, 0.58, 0.21);
      rock(x - 0.99, 0.22, s + 0.38, 1.74, 1.18, 1.65, 0x8b7466, 0.41, 0.77);
      rock(x + 0.98, 0.19, s - 0.17, 1.48, 1.51, 1.77, 0x957b5c, 0.71, 0.36);
      box(x, 0.9, s, 0.53, 1.74, 1.52, 0x653c28, 0.91, -0.32);
      bar(x, 0.8, s - 1, 1.45, 0.27, 0.29, 0xffac42, -0.4);
    }
    return { s, region, flag, pulse };
  });
  commit();
  return (state, t) => {
    for (const { s, region, flag, pulse } of warnings) {
      const d = s - state.s;
      flag.visible = d > 1 && d < state.visibility;
      flag.material.opacity = Math.min(1, (state.visibility - d) / 5, (d - 1) * 0.6);
      region.material.opacity = 0.29 + (pulse ? 0.16 * Math.cos(t * 7) : 0);
      flag.position.y = (pulse ? 3.4 : 3.1) + 0.12 * Math.sin(t * 4);
    }
  };
}

function weather(scene, ice) {
  const rnd = sequence(8686);
  const count = ice ? 1240 : 164;
  const points = new Float32Array(count * 3);
  const origins = Float32Array.from(points, () => rnd());
  const geometry = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(points, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attr);
  const cloud = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: ice ? 0xffffff : 0xffda89,
      transparent: true,
      depthWrite: false,
      size: ice ? 0.085 : 0.11,
      map: paint(32, 32, (ctx) =>
        halo(ctx, 16, 16, 16, [
          [0, '#fff'],
          [0.45, '#ffffffd9'],
          [1, '#ffffff00'],
        ]),
      ),
    }),
  );
  cloud.frustumCulled = false;
  scene.add(cloud);
  return (state, t, storm, covered) => {
    const x = bend(state.s) + state.x;
    cloud.visible = !covered;
    if (covered) return;
    const visible = ice ? Math.floor(count * (0.24 + storm * 0.76)) : count;
    cloud.material.opacity = ice ? 0.68 + 0.24 * storm : 0.83;
    geometry.setDrawRange(0, visible);
    const wind = (ice ? 2.5 : 0.72) * t + state.s * 0.17;
    for (let i = 0; i < visible * 3; i += 3) {
      points[i] = modulo(origins[i] * 32 + wind - x + 16, 32) + x - 16;
      points[i + 1] = modulo(origins[i + 1] * 15 - t * (ice ? 3 : 1) * (0.4 + origins[i]), 15);
      points[i + 2] = modulo(origins[i + 2] * 45 + state.s + 37, 45) - 37 - state.s;
    }
    attr.needsUpdate = true;
  };
}

// Reuse the measured rear drawing, including the original pivot, UVs and
// width-to-height ratio. A puddle of shadow and wheel dust tie it to the road.
function vehicle(scene, route, ice, loaded) {
  const config = __RELAY_MAKO_DIRECTIONS__;
  const frame = config.frames.back;
  const [left, top, w, h] = frame.rect;
  const height = config.displayHeight * frame.heightScale;
  const texture = new THREE.TextureLoader().load(
    (import.meta.env.BASE_URL || './') + 'assets/' + config.file,
    loaded,
    undefined,
    () => loaded(null),
  );
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.repeat.set(w / config.width, h / config.height);
  texture.offset.set(left / config.width, 1 - (top + h) / config.height);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      depthWrite: false,
      depthTest: false,
      alphaTest: 0.16,
      fog: false,
    }),
  );
  sprite.renderOrder = 5;
  sprite.center.set(frame.pivot[0] / w, 1 - frame.pivot[1] / h);
  sprite.scale.set((height * w) / h, height, 1);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.7, 4.8),
    new THREE.MeshBasicMaterial({
      color: 0x091921,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
      map: paint(96, 96, (ctx) =>
        halo(ctx, 48, 48, 48, [
          [0, 'white'],
          [0.46, '#ffffffe0'],
          [1, '#ffffff00'],
        ]),
      ),
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow, sprite);
  const particles = 72;
  const dustGeometry = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(new Float32Array(particles * 3), 3).setUsage(THREE.DynamicDrawUsage);
  dustGeometry.setAttribute('position', attr);
  const dirt = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      map: paint(64, 64, (ctx) =>
        halo(ctx, 32, 32, 32, [
          [0, 'white'],
          [1, '#ffffff00'],
        ]),
      ),
      transparent: true,
      depthWrite: false,
      color: ice ? 0xeffaff : 0xfce7ab,
      size: 1.3,
    }),
  );
  dirt.renderOrder = 6;
  dirt.frustumCulled = false;
  scene.add(dirt);

  return (state, t, motion) => {
    const s = state.s;
    const x = bend(s) + state.x;
    const v = motion ? state.speed / 24 : 0;
    // Hold the last steering direction through small lane corrections.
    if (Math.abs(state.vx) > 2.5 || !s) {
      const facingRight = state.vx > 2.5;
      texture.repeat.x = (facingRight ? -w : w) / config.width;
      texture.offset.x = (left + (facingRight ? w : 0)) / config.width;
    }
    sprite.position.set(x, 0.052 + 0.026 * Math.sin(s * 1.4) * v, -s);
    sprite.material.rotation = motion ? -state.vx * 0.004 : 0;
    sprite.material.color.setRGB(1.02, 1 - state.hit * 0.67, 1 - state.hit * 0.77);
    const light =
      (shade(route, ice, s - 1, state.x) + shade(route, ice, s, state.x) + shade(route, ice, s + 1, state.x)) / 3;
    sprite.material.color.multiplyScalar(0.4 + 0.6 * light);
    shadow.position.set(x - 0.09, 0.1, -s - 0.83);
    dirt.visible = v > 0.05;
    if (!dirt.visible) return;
    dirt.material.opacity = 0.22 * v;
    for (let i = 0; i < particles; i++) {
      const life = modulo(t * 1.45 + i * 0.223, 1);
      const side = i % 2 === 0 ? -1 : 1;
      attr.setXYZ(
        i,
        x + side * (1.42 + life * (0.7 + Math.cos(i))) - 0.22 * state.vx * life,
        0.14 + life * (0.43 + 0.38 * Math.sin(i)),
        -s + life * 3.71 + 0.2,
      );
    }
    attr.needsUpdate = true;
  };
}

export function createConvoyScene(
  canvas,
  zone,
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches,
) {
  const route = convoyRoute(zone);
  if (!route) throw new Error('Parcours Mako indisponible.');
  const ice = zone === 'noveria';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  const camera = new THREE.PerspectiveCamera(55, 1, 0.2, 200);
  const scene = new THREE.Scene();
  const fog = new THREE.Fog(ice ? 0xd4e8ef : 0xefbb8d, 25, 108);
  scene.background = fog.color;
  scene.fog = fog;
  scene.add(camera);
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: skyline(ice),
      fog: false,
      transparent: true,
      depthWrite: false,
    }),
  );
  sky.position.z = -170;
  sky.renderOrder = -100;
  camera.add(sky);
  layRoad(scene, route, ice);
  const pieces = landscape(scene, route, ice);
  passages(scene, route, ice);
  const indicate = forks(scene, route);
  const warn = dangers(scene, route, ice);
  const drift = weather(scene, ice);
  let disposed = false,
    previous = null,
    width = 0,
    height = 0,
    elapsed = 0;
  let signal;
  const ready = new Promise((resolve) => {
    signal = resolve;
  });
  const drive = vehicle(scene, route, ice, (tex) => {
    if (!disposed && previous) draw(previous, 0);
    signal(!!tex && !disposed);
  });
  function draw(state, dt = 0) {
    if (disposed) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (w !== width || h !== height) {
      width = w;
      height = h;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.65, Math.sqrt(1750000 / (w * h)));
      renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
      camera.aspect = w / h;
      camera.fov = 55 + Math.max(0, 1 - camera.aspect) * 44;
      camera.updateProjectionMatrix();
      const size = 340 * Math.tan((camera.fov * Math.PI) / 360);
      sky.scale.set(size * Math.max(1.5, camera.aspect), size, 1);
    }
    previous = state;
    elapsed += reducedMotion ? 0 : THREE.MathUtils.clamp(dt, 0, 0.1);
    const s = state.s;
    const distance = 12;
    const x = bend(s) + state.x;
    const storm = (96 - state.visibility) / 74;
    fog.near = distance + state.visibility * 0.12;
    fog.far = distance + state.visibility;
    sky.material.opacity = 1 - storm;
    const roof = route.forks[1];
    const covered = ice && state.x > 0 && s > roof.start && s < roof.end;
    camera.position.set(bend(s - distance) + state.x, 7, -s + distance);
    camera.lookAt(x + (bend(s + 22) - bend(s)) * 0.75 - state.x * 0.32, 0.58, -s - 19);
    for (const { start, mesh, span = 48 } of pieces)
      mesh.visible = s + state.visibility + 32 >= start && s - distance - 25 <= start + span;
    drive(state, elapsed, !reducedMotion);
    drift(state, elapsed, storm, covered);
    indicate(state, elapsed);
    warn(state, elapsed);
    renderer.render(scene, camera);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    previous = null;
    signal(false);
    const resources = new Set();
    scene.traverse((node) => {
      // Sprite geometry belongs to Three.js and is shared across renderers.
      if (node.geometry && !node.isSprite) resources.add(node.geometry);
      if (node.material) {
        if (node.material.map) resources.add(node.material.map);
        resources.add(node.material);
      }
    });
    for (const r of resources) r.dispose();
    scene.clear();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { ready, draw, dispose };
}
