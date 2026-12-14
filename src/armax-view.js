import * as THREE from 'three';
import { createArmaxTeamView, prepareArmaxCast } from './armax-team-view.js';
import { armaxSequence } from './armax-sequence.js';
import { createSequenceView } from './armax-sequence-view.js';
import { createDroneView } from './armax-drone-view.js';
import { createArmaxFraming, FLOOR } from './armax-framing.js';
import { createArmaxStage } from './armax-stage.js';
import { createEncounterView } from './armax-encounter-view.js';
import { armaxShotKind, paintArmaxEffects } from './armax-fx.js';

export { armaxEffectDefinitions } from './armax-fx.js';

export { FLOOR };
const EDGE = 7.9;
const clamp = THREE.MathUtils.clamp;

// The artist's alpha bounds exclude the transparent border. Leave a small
// sampling gutter around them, but anchor the feet at the last opaque row.
export function armaxSpriteLayout(profile, image) {
  const { width: w, height: h } = image;
  const [l, t, r, b] = profile.visualBounds || [0, 0, w, h];
  const left = Math.max(0, l - 8), top = Math.max(0, t - 8);
  const right = Math.min(w, r + 8), bottom = Math.min(h, b + 8);
  // Wide machinery (notably Murène-2) can otherwise span the whole arena.
  const maxWidth = profile.encounter?.stationary ? 5.6 : 3.2;
  const unit = Math.min(profile.height / (b - t), maxWidth / (right - left));
  return {
    width: (right - left) * unit, height: (bottom - top) * unit,
    foot: (bottom - b) * unit, repeat: [(right - left) / w, (bottom - top) / h],
    offset: [left / w, 1 - bottom / h],
  };
}

// A physical pushbox is narrower than a static three-quarter portrait. Ease
// the artwork apart at close range, fading the offset before an aerial pass.
// This projection never changes the actors, their facing or collision tests.
export function armaxPortraitPositions(players, layouts) {
  const [a, b] = players, [wa, wb] = layouts.map(layout => layout.width / 2);
  const sign = a.x <= b.x ? 1 : -1;
  const distance = Math.abs(a.x - b.x);
  const overlap = Math.max(0, wa + wb - distance);
  const spread = overlap * .86 * (1 - THREE.MathUtils.smoothstep(Math.abs(a.y - b.y), 0, 1.3));
  const share = a.profile.encounter?.stationary ? 0 : b.profile.encounter?.stationary ? 1 : .5;
  let ax = a.x - sign * spread * share, bx = b.x + sign * spread * (1 - share);
  // At a wall, transfer any excess displacement to the other portrait.
  const clippedA = clamp(ax, -EDGE + wa, EDGE - wa);
  bx = clamp(bx + clippedA - ax, -EDGE + wb, EDGE - wb);
  ax = clamp(bx - sign * (distance + spread), -EDGE + wa, EDGE - wa);
  return [ax, bx];
}

// A utility channel must not look like a live melee hit. Keep the progress
// cue through recovery only when that is where the engine grants the benefit.
export function armaxActionCue(move) {
  if (!move || move.kind === 'taunt' || move.thermal || move.reactive || move.area) return null;
  if (move.effect === 'reload' || move.effect === 'shield') return 'channel';
  if (move.frame > move.startup + move.active) return null;
  if (move.effect === 'drone' || move.effect === 'marker') return move.emitted ? null : 'target';
  if (move.ranged || move.shieldRestore || move.effect === 'stasis') return move.emitted ? null : 'focus';
  if (move.trap || move.effect === 'remote_trigger' || move.damage === 0) return move.emitted ? null : 'device';
  if (move.level === 'throw') return 'grip';
  return 'slash';
}

export function createView(container, profiles, textures, effects = {}, stage, propTexture, partners = []) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-8, 8, 9, 0, .1, 50);
  camera.position.z = 15;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-label', 'Arène de duel latéral');
  container.append(renderer.domElement);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const intensity = clamp(Number(document.body.dataset.effectIntensity ?? 1), 0, 1);
  const resources = new Set([...textures, ...Object.values(effects).map(effect => effect.texture)]);
  const plane = new THREE.PlaneGeometry(1, 1);
  const body = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
  const disk = new THREE.CircleGeometry(1, 48);
  const ring = new THREE.RingGeometry(.88, 1, 48);
  const crescent = new THREE.RingGeometry(.92, 1, 32, 1, -1.12, 2.24);
  const hexagon = new THREE.RingGeometry(.86, 1, 6);
  const slash = new THREE.ShapeGeometry(new THREE.Shape()
    .moveTo(.15, -1).quadraticCurveTo(1.85, -.18, .15, 1)
    .quadraticCurveTo(1.56, -.26, .15, -1));
  const pointer = new THREE.ShapeGeometry(new THREE.Shape()
    .moveTo(-.13, 0).lineTo(0, .16).lineTo(.13, 0).lineTo(0, .04));
  const field = new THREE.ShapeGeometry(new THREE.Shape()
    .moveTo(-.18, 0).lineTo(-.18, 1.95).lineTo(0, 2.2).lineTo(.18, 1.95).lineTo(.18, 0));

  const composition = { portraits: [], captions: [] };
  function mesh(geometry, order, options) {
    const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...options });
    const object = new THREE.Mesh(geometry, material);
    if (geometry === body) composition.portraits.push(object);
    if (geometry === plane && order === 1) {
      if (options?.map?.isCanvasTexture) composition.captions.push(object);
      else composition.shade = object;
    }
    object.renderOrder = order;
    scene.add(object);
    resources.add(geometry);
    resources.add(material);
    return object;
  }
  const backdrop = mesh(plane, 0, { map: textures[2], transparent: false });
  const aspect = textures[2].image.width / textures[2].image.height;
  backdrop.position.set(0, 4.5, -2);
  const scenery = createArmaxStage({stageId: stage?.id, propTexture, mesh, backdrop, resources});
  const framing = createArmaxFraming({camera, container, backdrop, aspect, composition});
  let compact = false, lastState = null, disposed = false, replayControls;
  let oldWidth, oldHeight, oldReplayTop;
  function resize() {
    if (disposed) return;
    const { width, height, top } = container.getBoundingClientRect();
    if (!width || !height) return;
    const replayTop = replayControls ? replayControls.getBoundingClientRect().top - top : height;
    // ResizeObserver also reports the already measured initial dimensions.
    const resized = width !== oldWidth || height !== oldHeight;
    if (!resized && replayTop === oldReplayTop) return;
    oldWidth = width;
    oldHeight = height;
    oldReplayTop = replayTop;
    compact = Math.min(width, height * 16 / 9) < 580;
    framing.resize(width, height, replayTop);
    if (resized) renderer.setSize(width, height, false);
    // A paused replay has no running paint loop. Redraw the same pose when
    // the browser clears the drawing buffer on rotation or resize.
    if (lastState) paint(lastState);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  // Single-frame overlays. Leave the guard arc, floor marks and contact
  // shapes readable when art is absent, effects are off or motion is reduced.
  function overlayLayer() {
    const layers = new Map();
    return {
      clear() {
        for (const layer of layers.values()) layer.visible = false;
      },
      show(kind, x, y, width, opacity, facing = 1, rotation = 0) {
        const fx = effects[kind];
        if (!fx) return;
        let layer = layers.get(kind);
        if (!layer) {
          layer = mesh(plane, 6, { map: fx.texture });
          layers.set(kind, layer);
        }
        layer.visible = true;
        layer.position.set(x, y, .75);
        layer.scale.set(width * facing * fx.facingSign, width / fx.aspect, 1);
        layer.rotation.z = rotation;
        layer.material.opacity = opacity * intensity;
      },
    };
  }

  const cast = prepareArmaxCast(profiles, textures, partners, resources, armaxSpriteLayout);
  const layouts = profiles.map((profile, i) => cast[i].get(profile.id).layout);
  const fighters = textures.slice(0, 2).map((texture, i) => {
    const colour = i === 0 ? '#72ecff' : '#ffb366';
    return {
      overlays: overlayLayer(),
      pointer: mesh(pointer, 4, { color: colour }),
      link: mesh(plane, 4, { color: colour, opacity: .74 }),
      shadow: mesh(disk, 1, { color: '#020609' }),
      sprite: mesh(body, 2 + i, { map: texture, alphaTest: 32 / 255 }),
      warning: mesh(disk, 4, { color: '#ffc66d', opacity: .56 }),
      marker: mesh(ring, 4, { color: '#ffcf60' }),
      field: mesh(field, 4, { color: '#56cfff', opacity: .33 }),
      cover: mesh(plane, 4, { color: '#69e7ff', opacity: .8 }),
      stasis: mesh(hexagon, 4, { color: '#b7a6ff', opacity: .68 }),
      guard: mesh(crescent, 5, { color: '#9befff' }),
      action: mesh(slash, 5, {}),
      impact: mesh(ring, 7, { color: '#ffe194' }),
      block: mesh(hexagon, 7, { color: '#b7f8ff' }),
    };
  });

  const paintTeams = createArmaxTeamView({cast, mesh, body, plane, ring, disk, crescent, floor: FLOOR, resources, overlayLayer});
  const paintSequence = createSequenceView({mesh, body, plane, disk, floor: FLOOR, overlayLayer});
  const paintDrones = createDroneView({mesh, plane, ring, floor: FLOOR});
  const encounter = createEncounterView({
    profile: profiles[1], effects, mesh, plane, disk, ring, resources, floor: FLOOR, layer: overlayLayer(),
  });

  function paintFighter(p, index, x, opponentX, reduced, staged) {
    const { width, height, foot } = layouts[index];
    const { sprite, shadow, warning, marker, cover, field, guard, action, impact, block, link, pointer, stasis } = fighters[index];
    const y = FLOOR + (staged ? 0 : p.y), direction = staged ? (x < opponentX ? 1 : -1) : p.facing;
    const hit = !staged && p.effectFrames > 0, defended = p.lastHit === 'block';
    sprite.position.set(x, y - foot, .2 + index * .05);
    sprite.scale.set(width * direction, height, 1);
    sprite.material.opacity = !staged && p.kit?.cloak > 0 ? .38 : 1;
    sprite.material.color.set(!hit || reduced ? '#ffffff' : defended ? '#93d9ff' : '#ffd7bd');
    shadow.position.set(x, FLOOR - .015, 0);
    shadow.scale.set(width * .36, .105, 1);
    shadow.material.opacity = staged ? .43 : Math.max(.12, .43 - p.y * .10);
    pointer.visible = !staged;
    if (staged) {
      for (const item of [warning,marker,cover,field,guard,action,impact,block,link,stasis]) item.visible = false;
      fighters[index].overlays.clear();
      return;
    }

    // The small floor pointers always indicate collision centres, so a
    // locked area or device stays readable even beside an oversized boss.
    pointer.position.set(p.x, FLOOR - .39, .6);
    link.visible = Math.abs(x - p.x) > .16;
    if (link.visible) {
      link.position.set((x + p.x) / 2, FLOOR - .39, .6);
      link.scale.set(Math.abs(x - p.x), .028, 1);
    }

    const move = p.action;
    stasis.visible = p.kit?.stasis > 0;
    if (stasis.visible) {
      stasis.position.set(x, y + height * .5, .44);
      stasis.scale.set(width * .6, height * .62, 1);
    }
    warning.visible = !!move?.area && !move.triage && move.frame <= move.startup;
    if (warning.visible) {
      warning.material.color.set(move.thermal ? '#6cd8ff' : '#ffc66d');
      warning.position.set(move.targetX, FLOOR + .02, .6);
      warning.scale.set(move.areaRadius, .11, 1);
    }
    marker.visible = p.kit?.marker?.frames > 0;
    if (marker.visible) {
      marker.position.set(p.kit.marker.x, FLOOR + .04, .6);
      marker.scale.set(.62, .16, 1);
    }
    field.visible = cover.visible = p.kit?.cover?.frames > 0;
    if (cover.visible) {
      field.position.set(p.kit.cover.x, FLOOR, .6);
      cover.position.set(p.kit.cover.x, FLOOR + 1.1, .61);
      cover.scale.set(.05, 2.2, 1);
    }

    // Distinguish guard heights and blocked hits by shape as well as colour.
    const low = p.guarding === 'low';
    const active = move && move.frame > move.startup && move.frame <= move.startup + move.active;
    guard.visible = !!p.guarding || !!(active && move.reactive);
    if (guard.visible) {
      guard.position.set(x + direction * width * .14, y + height * (low ? .24 : .58), .7);
      guard.scale.set(direction * width * .37, height * (low ? .25 : .38), 1);
    }
    const cue = armaxActionCue(move);
    action.visible = !!cue;
    if (cue === 'slash') {
      action.geometry = slash;
      const progress = reduced ? 1 : Math.min(1, move.frame / Math.max(1, move.startup));
      const reach = width * .46 + (move.ranged ? 0 : .36) * progress;
      const level = move.level === 'low' ? .2 : move.level === 'overhead' ? .72 : .49;
      action.position.set(x, y + height * level, .7);
      action.scale.set(direction * reach, height * (level === .2 ? .18 : .28), 1);
      action.rotation.z = reduced ? 0 : direction * (progress - .8) * .65;
      action.material.color.set(move.kind === 'super' ? '#bca6ff' : active ? '#ffedb9' : '#ffae57');
      action.material.opacity = active ? 1 : .48 + progress * .3;
    } else if (cue) {
      const channel = cue === 'channel', grip = cue === 'grip', target = cue === 'target';
      const duration = channel ? move.startup + move.active + move.recovery : move.startup;
      const progress = reduced ? 1 : Math.min(1, move.frame / Math.max(duration, 1));
      const radius = grip ? .36 : target ? .46 - progress * .16 : .14 + progress * .19;
      action.geometry = channel || cue === 'focus' ? ring : hexagon;
      action.position.set(target ? move.targetX : x + direction * width * .35, target ? FLOOR + .27 : y + height * .47, .72);
      action.scale.setScalar(radius);
      action.rotation.z = reduced || grip ? 0 : direction * progress * Math.PI / 3;
      action.material.color.set(grip ? '#ff9061' : target ? '#ffcf60' : move.kind === 'super' ? '#c7aaff' : '#87edff');
      action.material.opacity = .58 + progress * .37;
    }
    block.visible = hit && defended;
    impact.visible = hit && !defended;
    if (hit) {
      const pulse = defended ? block : impact;
      const life = p.effectFrames / (defended ? 12 : 14);
      const radius = reduced ? .36 : .23 + (1 - life) * .52 * intensity;
      pulse.position.set(x + direction * width * .24, y + height * (low ? .24 : .52), .8);
      pulse.scale.setScalar(radius);
      pulse.material.opacity = reduced ? .82 : life;
    }

    const overlays = fighters[index].overlays;
    overlays.clear();
    if (reduced) return;
    paintArmaxEffects(p, overlays, x, FLOOR, width, height);
    if (guard.visible) {
      overlays.show('guard', x + direction * width * .35, guard.position.y, low ? 1.08 : 1.68, .62, direction);
    }
    if (impact.visible) {
      overlays.show('impact', impact.position.x, impact.position.y, 1.46, .9 * p.effectFrames / 14);
    }
    if (move?.shieldRestore && (move.effect === 'shield' || !move.emitted)) {
      overlays.show('recharge', x + direction * width * .27, y + height * .45, 1.26, .82);
    }
    if (active && move.effect === 'shield_disrupt') {
      // Stop the arc at the contact point, or show the attempted reach on a miss.
      const span = move.contacted ? Math.abs(opponentX - x) : move.range;
      overlays.show('overload', x + direction * span / 2, y + height * .48, span, .96, direction);
    }
    if (p.kit?.slow) overlays.show('frost', x, y + .32, 1.27, .9);
    if (marker.visible) overlays.show('anchor', p.kit.marker.x, FLOOR + .28, 1.46, .9);
    if (active && move.effect === 'stance') overlays.show('anchor', x, FLOOR + .29, 1.86, .8);
  }

  // FX are optional. Retain geometric fallbacks when an image fails to load.
  const shots = new Map();
  function removeShot(id, object) {
    scene.remove(object);
    object.material.dispose();
    resources.delete(object.material);
    shots.delete(id);
  }
  function paint(state) {
    if (disposed) return;
    // The replay controls are mounted after loading the scene. Folding the
    // player changes the usable height even when playback is paused.
    if (!lastState) {
      replayControls = container.closest('.armax-match')?.querySelector('.armax-replay-controls');
      if (replayControls) {
        observer.observe(replayControls);
        resize();
      }
    }
    lastState = state;
    const reduced = motion.matches || document.body.classList.contains('reduced-motion') || intensity === 0;
    backdrop.position.x = 0;
    scenery.paint(state, reduced, intensity);
    // Select both the projection and the texture atomically on a tag or round reset.
    state.players.forEach((p, i) => {
      const current = cast[i].get(p.profile.id);
      layouts[i] = current.layout;
      fighters[i].sprite.material.map = current.texture;
    });
    const sequence = armaxSequence(state);
    const reserve = sequence && sequence.kind !== 'solo' && state.teams?.[sequence.owner].partner;
    const partner = reserve?.hp > 0 ? cast[sequence.owner].get(reserve.profile.id) : null;
    const original = armaxPortraitPositions(state.players, layouts);
    const staged = paintSequence(sequence, original, layouts, partner, reduced, intensity);
    const positions = staged?.xs ?? original;
    paintTeams(state, positions, reduced, compact, sequence);
    paintDrones(state, reduced);
    state.players.forEach((p, i) => paintFighter(p, i, positions[i], positions[1 - i], reduced, staged));
    encounter?.paint(state.players[1], positions[1], reduced);
    const live = new Set(state.projectiles.map(shot => shot.id));
    for (const [id, object] of shots) if (!live.has(id)) removeShot(id, object);
    for (const shot of state.projectiles) {
      const profile = cast[shot.owner].get(shot.ownerFighterId)?.profile ?? state.players[shot.owner].profile;
      const effect = effects[armaxShotKind(shot, profile)];
      let object = shots.get(shot.id);
      if (!object) {
        object = effect ? mesh(plane, 6, { map: effect.texture, alphaTest: 32 / 255 })
          : mesh(disk, 6, { color: profile.color });
        shots.set(shot.id, object);
      }
      object.position.set(shot.x, FLOOR + shot.y, .5);
      if (effect) {
        const width = shot.area ? shot.radius * 2 : shot.trap ? .75 : 1.05;
        object.scale.set(width * (shot.vx < 0 ? -1 : 1) * effect.facingSign, width / effect.aspect, 1);
      } else object.scale.set(shot.area ? shot.radius : .25, shot.trap ? .065 : .06, 1);
      object.material.opacity = shot.armed ? .4 : .95;
    }
    framing.paint(state, sequence, reduced);
    renderer.render(scene, camera);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    lastState = null;
    replayControls = null;
    observer.disconnect();
    framing.dispose();
    renderer.setAnimationLoop(null);
    for (const resource of resources) resource.dispose();
    resources.clear();
    shots.clear();
    renderer.dispose();
    renderer.domElement.remove();
  }
  return { renderer, paint, dispose };
}
