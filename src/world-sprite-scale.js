// Alpha >= 51, [first visible row, row after the last], relative to each
// crop in the shipped walking sheet. Keep the original front-facing height.
// scripts/lot31-echelle-browser.mjs checks these bounds against decoded pixels.
const WALK_ROWS = [
  {
    y: 1,
    height: 313,
    bounds: [
      [7, 311],
      [7, 310],
      [5, 310],
      [7, 309],
    ],
  },
  {
    y: 316,
    height: 304,
    bounds: [
      [1, 301],
      [1, 301],
      [0, 301],
      [1, 300],
    ],
  },
  {
    y: 622,
    height: 297,
    bounds: [
      [3, 292],
      [3, 291],
      [3, 291],
      [3, 291],
    ],
  },
  {
    y: 921,
    height: 318,
    bounds: [
      [5, 291],
      [5, 293],
      [5, 294],
      [5, 292],
    ],
  },
];

export function fitCommanderWalk(actor, image, x, y, width, height) {
  if (image.width !== 1269 || image.height !== 1240 || width !== 298) return false;
  const index = (x - 46) / 300;
  const row = WALK_ROWS.find((candidate) => candidate.y === y && candidate.height === height);
  const bounds = row?.bounds[index];
  if (!bounds) return false;
  const { body } = actor;
  const unit = (actor.height * (304 / 313)) / (bounds[1] - bounds[0]);
  body.scale.x = (width * unit) / body.geometry.parameters.width;
  body.scale.y = (height * unit) / body.geometry.parameters.height;
  // The walking poses already contain the stride. Adding a second synthetic
  // bob and rotation would detach their planted foot from the ground.
  body.position.y = 0.05 + (bounds[1] - height / 2) * unit;
  body.rotation.z = 0;
  return true;
}

// These two corrected crew crops have different amounts of clear space
// below the feet. Keep the exploration pulse and the source aspect ratio.
export function fitCrewCrop(actor) {
  if (actor.key !== 'garrus' && actor.key !== 'wrex') return;
  const { body, height } = actor;
  const image = body.material.map?.image;
  if (image?.width !== 384 || image.height !== 512) return;
  const margin = actor.key === 'garrus' ? 6 : 2;
  body.position.y -= (margin * height) / image.height;
  body.scale.x = (height * (image.width / image.height)) / body.geometry.parameters.width;
}
