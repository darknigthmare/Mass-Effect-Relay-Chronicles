import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pillars, stations } from './field-operations.js';

// Original survey suit. Four readable silhouettes and two strides, drawn
// locally so a visit never fetches a texture from outside the game.
function suit(direction, stride) {
  const canvas = document.createElement('canvas');
  canvas.width = 144;
  canvas.height = 200;
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  if (direction === 'west') {
    c.translate(72, 0);
    c.scale(-1, 1);
  }
  const side = direction === 'west' || direction === 'east',
    back = direction === 'north';
  function rect(x, y, w, h, col, r = 3) {
    c.fillStyle = col;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  const shell = '#f6aa37',
    edge = '#ffe4a1',
    steel = '#33445b',
    ink = '#101729',
    visor = '#63f6ff';
  for (const sign of [-1, 1]) {
    const x = 30 + sign * (side ? 4 : 9) + stride * sign * 4,
      y = 60 + (stride === sign ? -3 : 0);
    rect(x - 2, y, 16, 33, ink, 6);
    rect(x, y + 3, 12, 11, steel);
    rect(x, y + 16, 12, 9, shell);
    rect(x - 2 + (side ? 3 : 0), y + 26, 16, 9, ink);
    rect(x - 1 + (side ? 3 : 0), y + 27, 14, 3, '#809db4');
  }
  rect(17, 32, 38, 36, ink, 10);
  rect(20, 33, 32, 24, shell, 8);
  rect(20, 55, 32, 7, steel);
  rect(30, 56, 12, 4, edge);
  if (back || side) {
    const x = side ? 10 : 24;
    rect(x, 35, side ? 15 : 24, 28, ink, 5);
    rect(x + 2, 37, side ? 11 : 20, 22, steel, 4);
    rect(x + 4, 41, side ? 7 : 16, 3, visor);
  } else {
    rect(25, 41, 22, 10, steel);
    rect(28, 44, 9, 3, visor);
  }
  for (const x of side ? [30] : [10, 48]) {
    rect(x, 36, 14, 29, ink, 7);
    rect(x - 1, 35, 16, 12, shell, 5);
    rect(x + 1, 36, 11, 3, edge);
    rect(x + 1, 52, 12, 8, '#aabac5');
  }
  rect(16, 4, 40, 33, ink, 15);
  rect(18, 5, 36, 28, shell, 12);
  rect(24, 6, 23, 3, edge);
  if (back) {
    rect(21, 23, 30, 6, steel);
    rect(29, 24, 14, 2, edge);
  } else {
    const x = side ? 34 : 20;
    rect(x, 12, side ? 22 : 32, 18, ink, 8);
    rect(x + 3, 14, side ? 18 : 26, 9, '#297690', 6);
    rect(x + 5, 15, side ? 13 : 20, 4, visor);
  }
  if (side) {
    rect(23, 15, 10, 13, steel);
    rect(25, 17, 6, 6, edge);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function fieldRenderer(canvas, id) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-6.45, 6.45, 4.3, -4.3, 0.1, 80);
  camera.position.set(0, 14, 17);
  camera.lookAt(0, 0.6, 0);
  camera.updateMatrixWorld();
  const palette = { gal: 0x2be3dd, inf: 0xb5c7ff, rescue: 0xe1a2fd };
  const accent = palette[id],
    industrial = id !== 'gal',
    hot = 0xffaa4e;
  const sky = new THREE.HemisphereLight(0xf2fdff, 0x677e99, 1.65);
  const key = new THREE.DirectionalLight(0xdaeeff, 2.1);
  key.position.set(-4, 9, 6);
  const rim = new THREE.DirectionalLight(accent, 1.8);
  rim.position.set(6, 4, -6);
  scene.add(sky, key, rim);
  const batches = new Map();
  function box(x, y, z, w, h, d, color, lit = false, ry = 0) {
    const k = color + ':' + lit;
    if (!batches.has(k)) batches.set(k, { color, lit, parts: [] });
    const part = new THREE.BoxGeometry(w, h, d);
    if (ry) part.rotateY(ry);
    batches.get(k).parts.push(part.translate(x, y, z));
  }
  const tint = industrial ? 0x394b69 : 0x24465a;
  box(0, -0.39, 0, 11.75, 0.65, 7.62, 0x0c1525);
  for (let x = -5; x <= 5; x++)
    for (let z = -3; z <= 3; z++) {
      box(x, -0.055, z, 0.973, 0.11, 0.973, (Math.abs(x) + z) % 2 === 0 ? tint : industrial ? 0x30425f : 0x213c51);
      box(x - 0.4, 0.008, z + 0.4, 0.067, 0.012, 0.067, 0x9cb1b7);
      if (Math.abs(x) === 2 || Math.abs(z) === 3) {
        box(x, 0.012, z + 0.29, 0.72, 0.009, 0.036, 0x101e30);
        box(x - 0.26, 0.016, z + 0.29, 0.15, 0.012, 0.028, 0x88b5c3);
      }
    }
  for (const sign of [-1, 1]) {
    box(5.73 * sign, 0.16, 0, 0.34, 0.48, 7.68, 0x1c3347);
    for (let n = -3; n <= 3; n++) {
      box(sign * 5.72, 0.6, n, 0.22, 0.96, 0.13, tint);
      box(sign * 5.72, 1.05, n, 0.24, 0.08, 0.32, accent, true);
      box(sign * (3 + 0.36), 0.012, n, 0.037, 0.014, 0.94, 0x8eb4bb);
    }
    box(5.72 * sign, 0.87, 0, 0.14, 0.1, 7.48, 0x8095a9);
    box(3.32 * sign, 1.03, -3.73, 5.05, 2.25, 0.48, 0x13243a);
    for (let i = 0; i < 6; i++) {
      const x = sign * (1.3 + i * 0.79);
      box(x, 1.02, -3.43, 0.7, 1.92, 0.2, tint);
      box(x, 1.03, -3.3, 0.56, 1.4, 0.1, 0x0c2033);
      for (let h = 0; h < 4; h++)
        box(
          x,
          0.62 + 0.23 * h,
          -3.21,
          0.48,
          0.052,
          0.07,
          h === 3 && i % 2 === 0 ? accent : 0x44627b,
          h === 3 && i % 2 === 0,
        );
    }
    box(sign * 3.36, 2.14, -3.66, 5.03, 0.13, 0.73, 0x506780);
    box(sign * 3.36, 1.95, -3.31, 4.83, 0.05, 0.07, accent, true);
    box(sign * 0.82, 1.21, -3.58, 0.31, 2.42, 0.55, 0x486783);
    box(sign * 0.65, 1.06, -3.33, 0.065, 1.99, 0.08, hot, true);
    for (let x = 1; x <= 5; x++) {
      box(sign * x, -0.06, 3.63, 0.89, 0.22, 0.29, tint);
      box(sign * x, 0.07, 3.65, 0.53, 0.04, 0.05, industrial ? hot : accent, true);
    }
  }
  box(0, 2.35, -3.63, 2, 0.34, 0.74, 0x5e7989);
  box(0, 2.2, -3.23, 1.19, 0.085, 0.05, accent, true);
  for (const [x, z] of pillars) {
    const h = x === 0 ? 2.69 : 2.15;
    box(x, 0.12, z, 1.22, 0.24, 1.18, 0x101c2b);
    box(x, h / 2, z, 1, h, 0.91, 0x182d40);
    for (const sign of [-1, 1]) {
      box(x + sign * 0.43, h / 2, z, 0.16, h - 0.06, 1.02, 0x557185);
      box(x + sign * 0.32, h / 2, z + 0.48, 0.052, h * 0.6, 0.04, accent, true);
    }
    for (let j = 0; j < 4; j++) box(x, 0.48 + 0.19 * j, z + 0.48, 0.46, 0.07, 0.1, 0x416177);
    box(x, h - 0.2, z, 1.1, 0.13, 1.03, 0x101c2b);
    box(x, h, z, 1.18, 0.2, 1.1, 0x637986);
    box(x, h + 0.108, z, 0.9, 0.038, 0.82, 0x122437);
    for (let j = -1; j <= 1; j++) box(x + 0.21 * j, h + 0.14, z, 0.085, 0.03, 0.43, hot, true, -0.42);
  }
  for (const { lit, color, parts } of batches.values()) {
    const material = lit
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.79 });
    scene.add(new THREE.Mesh(mergeGeometries(parts), material));
    for (const p of parts) p.dispose();
  }
  batches.clear();
  const art = new Map();
  const surveyor = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.46),
    new THREE.MeshBasicMaterial({ alphaTest: 0.45, side: THREE.DoubleSide, depthTest: true, depthWrite: true }),
  );
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.36, 24),
    new THREE.MeshBasicMaterial({ color: 0x07111e, transparent: true, opacity: 0.62 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(surveyor, shadow);
  const pads = Array.from({ length: 3 }, () => {
    const obj = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.46, 32),
      new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide }),
    );
    obj.rotation.x = -Math.PI / 2;
    scene.add(obj);
    return obj;
  });
  const project = (x, z, y = 0) => {
    const point = new THREE.Vector3(x, y, z).project(camera);
    return { left: 50 + 50 * point.x, top: 50 - 50 * point.y };
  };
  const ray = new THREE.Raycaster(),
    plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      { x: (2 * (e.clientX - r.left)) / r.width - 1, y: 1 - (2 * (e.clientY - r.top)) / r.height },
      camera,
    );
    const p = ray.ray.intersectPlane(plane, new THREE.Vector3());
    return p && { x: Math.round(p.x), z: Math.round(p.z) };
  }
  let width = 0,
    height = 0;
  function draw(s, pose = s) {
    if (width !== canvas.clientWidth || height !== canvas.clientHeight) {
      width = Math.max(1, canvas.clientWidth);
      height = Math.max(1, canvas.clientHeight);
      renderer.setSize(width, height, false);
    }
    const name = pose.direction + '/' + (pose.stride || 0);
    if (!art.has(name)) art.set(name, suit(pose.direction, pose.stride || 0));
    surveyor.material.map = art.get(name);
    surveyor.position.set(pose.x, 0.76, pose.z);
    shadow.position.set(pose.x, 0.024, pose.z);
    const terminals = stations(s);
    pads.forEach((pad, i) => {
      const p = terminals[i];
      pad.visible = !!p;
      if (!p) return;
      pad.position.set(p.x, 0.026, p.z);
      pad.material.color.set(
        p.checked ? 0x718494 : p.id === 'exit' && (s.room ? !s.decision : s.clues.length !== 2) ? hot : accent,
      );
    });
    renderer.render(scene, camera);
  }
  function dispose() {
    for (const texture of art.values()) texture.dispose();
    scene.traverse((item) => {
      if (item.isMesh) {
        item.geometry.dispose();
        item.material.dispose();
      }
    });
    renderer.dispose();
  }
  return { project, draw, pick, dispose };
}
