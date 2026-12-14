import * as THREE from 'three';
import { TEAM_RULES } from './armax-team.js';

const { clamp, smoothstep } = THREE.MathUtils;
const colours = ['#72ecff', '#ffb366'];

// Index art by side AND identity. In a mirror match, the same identity may
// start on one side and enter later on the other, with independent textures.
export function prepareArmaxCast(profiles, textures, partners, resources, layoutFor) {
  return profiles.map((lead, side) => {
    const cast = new Map();
    function register(profile, texture) {
      const layout = layoutFor(profile, texture.image);
      texture.repeat.set(...layout.repeat);
      texture.offset.set(...layout.offset);
      resources.add(texture);
      cast.set(profile.id, { profile, texture, layout });
    }
    register(lead, textures[side]);
    const partner = partners[side];
    if (partner) register(partner.profile, partner.texture);
    return cast;
  });
}

export function teamCue(actor, team, compact) {
  if (team?.duo) {
    const text = {
      startup: 'SUPER DUO',
      recovery: 'REPLI',
      partner: 'DUO · APPUI',
      lead: 'DUO · MENEUR',
      exit: 'RETOUR',
    }[team.duo.phase];
    return { text, width: compact ? 4.8 : 4.35, title: true };
  }
  if (actor.action?.kind === 'taunt') {
    return { text: compact ? '…' : actor.action.line, width: compact ? 1.8 : 5.9, speech: true };
  }
  if (team?.tag) {
    const text = team.tag.forced ? 'RELÈVE' : team.tag.frame < TEAM_RULES.tagTransfer ? 'RETRAIT' : 'RELAIS';
    return { text, width: 3.1 };
  }
  if (team?.assist) {
    const text = { entry: 'ARRIVÉE', action: 'SOUTIEN', exit: 'SORTIE' }[team.assist.phase];
    return { text, width: 3.1 };
  }
  return null;
}

// Keep both speakers readable during simultaneous calls, including corner
// positions and cross-ups. These adjustments apply only to captions.
export function cuePositions(cues, positions) {
  const halves = cues.map((cue) => (cue?.width ?? 0) / 2);
  const xs = positions.map((x, i) => clamp(x, halves[i] - 7.87, 7.87 - halves[i]));
  if (!cues[0] || !cues[1]) return xs;
  const left = positions[0] <= positions[1] ? 0 : 1,
    right = 1 - left;
  const gap = halves[0] + halves[1] + 0.12;
  const overlap = gap - (xs[right] - xs[left]);
  if (overlap > 0) {
    xs[left] = clamp(xs[left] - overlap / 2, halves[left] - 7.87, 7.87 - halves[right] - gap);
    xs[right] = xs[left] + gap;
  }
  return xs;
}

// One reusable texture per side, updated only when its text changes. The
// HUD retains the full line when the narrow view uses a speech pictogram.
function caption(side, mesh, plane, resources) {
  let panel, ctx, lastText;
  return (cue, x) => {
    if (!cue) {
      if (panel) panel.visible = false;
      return;
    }
    if (!panel) {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 160;
      ctx = canvas.getContext('2d');
      if (!ctx) return;
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      resources.add(map);
      panel = mesh(plane, 1, { map });
    }
    if (lastText !== cue.text) {
      lastText = cue.text;
      ctx.clearRect(0, 0, 640, 160);
      ctx.fillStyle = 'rgba(3,15,27,.94)';
      ctx.strokeStyle = colours[side];
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(5, 6, 630, 130, 25);
      ctx.fill();
      ctx.stroke();
      if (cue.speech) {
        ctx.beginPath();
        ctx.moveTo(299, 133);
        ctx.lineTo(320, 159);
        ctx.lineTo(341, 133);
        ctx.fillStyle = colours[side];
        ctx.fill();
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = cue.speech ? '#f5f8ff' : colours[side];
      if (cue.text === '…') {
        for (const dot of [190, 320, 450]) {
          ctx.beginPath();
          ctx.ellipse(dot, 71, 38, 18, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.font = cue.speech ? '600 42px system-ui' : cue.title ? 'bold 64px system-ui' : 'bold 80px system-ui';
        const words = cue.text.split(' ');
        let first = words.shift();
        while (words.length && (cue.title || ctx.measureText(first + ' ' + words[0]).width <= 584))
          first += ' ' + words.shift();
        ctx.fillText(first, 320, words.length ? 47 : 71, 588);
        if (words.length) ctx.fillText(words.join(' '), 320, 96, 588);
      }
      panel.material.map.needsUpdate = true;
    }
    panel.visible = true;
    panel.position.set(x, 7.18, 0.18);
    panel.scale.set(cue.width, cue.width === 1.8 ? 0.95 : cue.width / 4, 1);
  };
}

function createPartner({ mesh, body, plane, ring, disk, crescent, floor, layer }, side) {
  const color = colours[side];
  const sprite = mesh(body, 1, { alphaTest: 32 / 255 });
  const shadow = mesh(disk, 1, { color: '#030910' });
  const marker = mesh(ring, 4, { color });
  const screen = mesh(plane, 4, { color, opacity: 0.42 });
  const edge = mesh(plane, 4, { color });
  const trail = mesh(plane, 4, { color });
  const windup = mesh(crescent, 4, { color });
  return (team, lead, x, art, reduced) => {
    layer.clear();
    const { tag, assist, partner, duo } = team;
    screen.visible = edge.visible = !!team.screen;
    if (screen.visible) {
      screen.position.set(team.screen.x, floor + 1.13, 0.45);
      screen.scale.set(0.38, 2.26, 1);
      edge.position.set(team.screen.x, floor + 1.13, 0.46);
      edge.scale.set(0.055, 2.34, 1);
    }
    // The outgoing fighter is only a presentation after the hand-off at 18.
    // A KO replacement never displays a defeated member standing up.
    const retiring = tag && !tag.forced && tag.frame >= TEAM_RULES.tagTransfer && !reduced;
    sprite.visible = shadow.visible = !!assist || !!retiring;
    marker.visible = !!tag || !!assist || duo?.phase === 'startup';
    trail.visible = windup.visible = false;
    if (!marker.visible) return;
    const progress = duo
      ? Math.min(1, duo.frame / TEAM_RULES.duoStartup)
      : tag
        ? tag.frame / TEAM_RULES.tagDuration
        : assist.frame / TEAM_RULES.assistDuration;
    marker.position.set(assist ? partner.x : lead.x, floor + 0.035, 0.4);
    marker.scale.set(reduced ? 0.68 : 0.42 + progress * 0.54, 0.135, 1);
    if (!sprite.visible) return;
    const { layout, texture } = art;
    const dir = assist ? partner.facing : lead.facing;
    const leave = retiring
      ? smoothstep(tag.frame, TEAM_RULES.tagTransfer, TEAM_RULES.tagDuration)
      : smoothstep(assist.frame, 36, TEAM_RULES.assistDuration);
    const scale = retiring ? 0.93 : 0.9;
    const w = layout.width * scale,
      h = layout.height * scale;
    // Give the second silhouette room behind the lead. The ring stays on
    // the actual collision centre even when a support runs past its ally.
    const behind = smoothstep((x - partner.x) * dir, 0, 0.8);
    const offset = behind * (1 - smoothstep(Math.abs(x - partner.x), 0.8, 2)) * 0.64;
    const sx = clamp(
      retiring ? x - dir * (w * 0.8 + leave * 1.35) : partner.x - dir * offset,
      -7.9 + w / 2,
      7.9 - w / 2,
    );
    const sy = floor + 0.25 + (assist ? partner.y : 0);
    sprite.material.map = texture;
    sprite.material.opacity = retiring ? (1 - leave) * 0.78 : reduced ? 0.94 : 0.94 - 0.42 * leave;
    sprite.position.set(sx, sy - layout.foot * scale, 0.1);
    sprite.scale.set(dir * w, h, 1);
    shadow.position.set(sx, floor + 0.24, 0.04);
    shadow.scale.set(w * 0.36, 0.095, 1);
    shadow.material.opacity = sprite.material.opacity * 0.48;
    if (!assist) return;
    // Neral and Ghoran keep a visible direction cue even on reduced motion.
    if (assist.effect === 'dash' || assist.effect === 'charge') {
      trail.visible = assist.phase !== 'exit';
      trail.position.set(sx - dir * 0.56, sy + 0.13, 0.14);
      trail.scale.set(1.2, 0.064, 1);
    }
    const hand = sx + dir * w * 0.36,
      y = sy + h * 0.49;
    if (assist.phase === 'action') {
      windup.visible = true;
      const reach = reduced ? 0.58 : 0.28 + 0.54 * smoothstep(assist.frame, 19, 36);
      const low = assist.effect === 'beacon' || assist.effect === 'relay';
      windup.position.set(hand, low ? sy + 0.42 : y, 0.42);
      windup.scale.set(dir * reach, low ? 0.36 : 0.69, 1);
    }
    if (reduced || assist.frame < 19 || assist.frame > 40) return;
    if (assist.effect === 'shield') layer.show('recharge', x, floor + 1.1, 1.28, 0.84);
    if (assist.effect === 'screen') layer.show('guard', hand, y, 1.2, 0.68, dir);
    if (assist.effect === 'push') layer.show('biotic', hand, y, 1.4, 0.85, dir);
    if (assist.effect === 'shot' && assist.emitted) layer.show('flare', hand, y, 0.8, 0.8, dir);
  };
}

export function createArmaxTeamView({ cast, mesh, body, plane, ring, disk, crescent, floor, resources, overlayLayer }) {
  const captions = cast.map((_, side) => caption(side, mesh, plane, resources));
  const supports = cast.map((members, side) =>
    members.size > 1
      ? createPartner({ mesh, body, plane, ring, disk, crescent, floor, layer: overlayLayer() }, side)
      : null,
  );
  let hadCaption = false;
  return (state, positions, reduced, compact, sequence) => {
    function cue(side) {
      if (sequence && sequence.owner !== side) return null;
      if (sequence && sequence.kind !== 'duo') {
        const text = { locate: 'REPÉRAGE', secure: 'PROTECTION', clear: 'ZONE SÛRE' }[sequence.phase];
        return { text, width: 4.4, title: true };
      }
      return teamCue(state.players[side], state.teams?.[side], compact);
    }
    const first = cue(0),
      second = cue(1);
    if (first || second || hadCaption) {
      hadCaption = !!(first || second);
      const xs = sequence ? [0, 0] : cuePositions([first, second], positions);
      captions[0](first, xs[0]);
      captions[1](second, xs[1]);
    }
    state.teams?.forEach((team, i) => {
      supports[i]?.(team, state.players[i], positions[i], cast[i].get(team.partner.profile.id), reduced);
    });
  };
}
