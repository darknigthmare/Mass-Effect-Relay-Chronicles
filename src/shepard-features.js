// Landmarks measured on the project's two walking and two battle sheets.
// Pixel coordinates are relative to the pose crop. The first point is the
// visible near eye (the nape in rear views). Roll refers only to these local
// paint coordinates, never to the sprite plane, its UVs or its pivot.
const walk = {
  male: {
    front: [
      [167, 30],
      [160, 30],
      [157, 28],
      [161, 30],
    ],
    back: [
      [155, 21],
      [148, 21],
      [145, 21],
      [158, 21],
    ],
    right: [
      [171, 26],
      [159, 26],
      [179, 26],
      [186, 26],
    ],
    left: [
      [111, 29],
      [123, 29],
      [137, 29],
      [143, 29],
    ],
  },
  female: {
    front: [
      [93, 30],
      [62, 29],
      [91, 30],
      [59, 30],
    ],
    back: [
      [75, 28],
      [59, 28],
      [71, 28],
      [60, 28],
    ],
    right: [
      [116, 28],
      [65, 28],
      [117, 28],
      [54, 27],
    ],
    left: [
      [82, 27],
      [34, 27],
      [82, 27],
      [34, 26],
    ],
  },
};
// x, y, local scale, angle in degrees, separation of the visible irises.
// A value of zero means the second eye is occluded.
const combat = {
  'shepard-combat-aim': [218, 52, 2, 0, 15],
  'shepard-combat-power': [197, 53, 2, 0, 12],
  'shepard-combat-hit': [98, 39, 1.9, -12, 0],
  'shepard-combat-down': [52, 38, 2, -86, 0],
  'femshep-combat-aim': [207, 58, 2, 4, 18],
  'femshep-combat-power': [187, 56, 2, 5, 19],
  'femshep-combat-hit': [115, 47, 1.9, 11, 15],
  'femshep-combat-down': [69, 28, 2, -82, 0],
};

export function faceLandmark(appearance, { frameId, direction, frameIndex, inCombat } = {}) {
  if (!Object.hasOwn(walk, appearance)) return null;
  let point;
  if (inCombat) {
    const prefix = appearance === 'female' ? 'femshep-combat-' : 'shepard-combat-';
    if (typeof frameId !== 'string' || !frameId.startsWith(prefix) || !Object.hasOwn(combat, frameId)) return null;
    point = combat[frameId];
  } else {
    if (!Object.hasOwn(walk[appearance], direction) || !Number.isInteger(frameIndex)) return null;
    const pos = walk[appearance][direction][frameIndex];
    if (!pos) return null;
    point = [...pos, 1, 0, direction === 'front' ? 9 : 0];
  }
  const [x, y, scale, degrees, gap] = point;
  const angle = (degrees * Math.PI) / 180;
  return {
    x,
    y,
    scale,
    gap,
    cos: Math.cos(angle),
    sin: Math.sin(angle),
    back: !inCombat && direction === 'back',
    mirror: !inCombat && direction === 'left' ? -1 : 1,
  };
}

// Keep the original edge pixels, expression and micro-shading. All strokes
// are restricted to the native body alpha. No atlas, hitbox or save is edited.
export function facePainter(mark, face, base, palette, female, paint) {
  const { x: ox, y: oy, gap, scale, cos, sin, back, mirror } = mark;
  const hairStyle = face.hairStyle,
    styleChanged = hairStyle !== base.hairStyle;
  const tintHair = face.hairColor !== base.hairColor;
  const tintSkin = face.skinTone !== base.skinTone;
  const fringe = { cropped: -13, short: -9, swept: -7, tied: -12 }[hairStyle];
  const eyeSpacing = gap / scale;
  const hairLuma = 54;
  return (i, x, y, r, g, b, light) => {
    const dx = (x - ox) / scale,
      dy = (y - oy) / scale;
    const u = (dx * cos + dy * sin) * mirror,
      v = dy * cos - dx * sin;
    const profile = !gap && !back;
    if (v < -29 || v > 22 || u < (back ? -25 : female ? -37 : -32) || u > (back ? 25 : profile ? 8 : 16)) return false;
    const warm = r > g * 1.065 && r > b * 1.04;
    const ruddy = female && (back || v < -4 || u < (profile ? -11 : -8)) && r > g * 1.65 && r > b * 1.58 && g < 82;
    const darkHair = light < 80 && r >= g * 0.98 && r >= b * 0.92;
    const temple = back ? 0 : profile ? -12 : -10;
    const edge = fringe + (hairStyle === 'swept' ? 4 * Math.sin((u + 13) * 0.14) : Math.max(0, temple - u) * 0.65);
    const naturalHair = back
      ? ruddy || (darkHair && (female ? v < 12 && u < 15 : v < 8 - Math.max(0, u - 1) * 1.3))
      : ruddy || (darkHair && (v < -8 || (u < temple - 3 && v < 2)));
    const skin = warm && light > 46 && !ruddy;
    const lock = styleChanged && !back && v < edge && v < -3 && u < (profile ? 5 : 12) && (skin || naturalHair);

    if (!back && face.eyeColor !== base.eyeColor && Math.abs(v) < 1.17) {
      const offset = gap ? Math.min(Math.abs(u), Math.abs(u - eyeSpacing)) : Math.abs(u);
      if (offset * offset + v * v * 1.25 < 1.38) {
        paint(i, palette.eyes, Math.max(77, light), 116, 0.84);
        return true;
      }
    }
    if (naturalHair || lock) {
      if (styleChanged || tintHair) {
        let lum = lock && !naturalHair ? Math.min(1, light / 185) * hairLuma : light;
        if (styleChanged) {
          // A comb line follows the part. Short cuts have a graded nape,
          // while tied hair converges into a dark band behind the ear.
          if (hairStyle === 'swept') lum *= 0.95 + 0.13 * Math.cos(v * 0.8 + Math.sin(u * 0.13) * 2);
          if (hairStyle === 'cropped') lum *= v > 0 ? 0.48 : 1.04 + 0.14 * Math.sin(x * 5 + y * 7);
          if (hairStyle === 'short') lum *= 0.91 + 0.14 * Math.cos(u * 1.1 + v * 0.45);
          if (hairStyle === 'tied') {
            const band = back ? Math.hypot(u, v - 1) : Math.hypot(u + (female ? 26 : 21), v + 4);
            if (band > 3.2 && band < 5.4) {
              paint(i, palette.secondary, light + 40, 130, 0.85);
              return true;
            }
            lum *= 0.82 + 0.19 * Math.cos(Math.atan2(v + 4, u + 23) * 27);
          }
        }
        paint(i, palette.hair, lum, hairLuma, 0.87);
      }
      return true;
    }
    if (!skin) return false;
    if (tintSkin) paint(i, palette.skin, light, 176);
    if (!back && face.preset !== base.preset) {
      const cheek = Math.abs(u + 5);
      if (face.preset === 'veteran' && v > 2 && v < 10 && Math.abs(u + 7 - 0.43 * v) < 0.78)
        paint(i, palette.skin, Math.abs(u + 7 - 0.43 * v) < 0.4 ? 236 : 91, 170, 0.82);
      if (face.preset === 'colonist' && v > 2 && v < 15 && cheek < 11)
        paint(i, palette.skin, light * (v > 7 ? 0.68 : 1.12), 174, 0.56);
      if (face.preset === 'spacer' && v < 17 && v > -10 && cheek < 14)
        paint(i, palette.skin, light * 1.13 + 10, 170, 0.36);
    }
    return true;
  };
}
