import assert from 'node:assert/strict';
import { UNIVERSE_EQUIPMENT } from '../src/universe-equipment.js';
import { getUniverseRecord } from '../src/universe-data.js';
import { armorVisualOrigin } from '../src/customization-visuals.js';

export function otherEpisodes() {
  const counts = {};
  for (const item of UNIVERSE_EQUIPMENT.filter((item) => item.kind === 'armor')) {
    const source = getUniverseRecord(item.id);
    assert.equal(item.mediaId, source.mediaId);
    assert.notEqual(item.mediaId, 'ME1');
    assert.deepEqual(item.sourceIds, source.sourceIds);
    assert.ok(item.sourceIds.length > 0);
    assert.equal(armorVisualOrigin(item), null);
    counts[item.mediaId] = (counts[item.mediaId] || 0) + 1;
  }
  return counts;
}

// Project regression tolerances. These world units do not measure canon heights.
// Check the visible image after cropping, never the size of an empty quad.
export function verifyScale(arenas) {
  assert.deepEqual(
    arenas.map((row) => row.zone),
    ['noveria', 'feros'],
  );
  for (const { appearance, crates, measurements } of arenas) {
    const human = appearance === 'male' ? 'shepard' : 'femshep';
    assert.equal(measurements.length, 20);
    assert.ok(crates.length > 0);
    const height = (key, pose) => {
      const row = measurements.find((item) => item.key === key && item.pose === pose);
      assert.ok(row, key + '/' + pose);
      assert.equal(row.frame, key + '-combat-' + (pose === 'cover' ? 'aim' : pose));
      assert.ok(Math.abs(row.groundClearance - 0.05) < 0.01, 'Ancrage au sol de ' + row.frame);
      assert.ok(row.visibleHeight > 0 && Number.isFinite(row.visibleHeight));
      return row.visibleHeight;
    };
    for (const key of [human, 'garrus', 'wrex', 'geth-destroyer']) {
      const standing = height(key, 'aim');
      assert.ok(Math.abs(height(key, 'power') / standing - 1) < 0.05);
      assert.ok(Math.abs(height(key, 'cover') / standing - 0.88) < 0.001);
      const hit = height(key, 'hit'),
        down = height(key, 'down');
      assert.ok(hit < standing && hit > down && down < standing / 2);
    }
    for (const pose of ['aim', 'power', 'cover']) {
      const reference = height(human, pose);
      assert.ok(Math.abs(height('garrus', pose) / reference - 1) < 0.05);
      for (const key of ['wrex', 'geth-destroyer']) {
        const ratio = height(key, pose) / reference;
        assert.ok(ratio > 1.05 && ratio < 1.25);
      }
    }
    assert.ok(crates.every((crate) => crate.height > 0 && crate.height < height(human, 'aim')));
  }
}

export function reviewCriteria(report) {
  verifyScale(report.arenas);
  assert.deepEqual(
    report.arenas.map((row) => row.appearance),
    ['male', 'female'],
  );
  assert.deepEqual(report.otherEpisodes, { ME2: 7, ME3: 7, MEA: 11 });
  assert.equal(report.origins.length, 16);
  assert.equal(new Set(report.origins.map((item) => item.catalogId)).size, 16);
  assert.equal(new Set(report.origins.map((item) => item.sourceId)).size, 5);
  assert.equal(report.previews.length, 16);
  assert.deepEqual(report.errors, []);
  return [
    {
      id: 'QA-rapport-de-tailles',
      passed: true,
      complete: false,
      observed:
        '40 mesures sur les quatre poses et la couverture de deux groupes à Novéria et Féros. Hauteurs visibles, ancrage au sol, rapports entre silhouettes et trois caisses proches par arène.',
      limits:
        'Deux compositions imposées dans WorldView. Aucun étalon commun aux cinq silhouettes et au décor dans les références consultées.',
    },
    {
      id: 'QA-source-de-costume',
      passed: true,
      complete: false,
      observed:
        'Les 16 fiches de protection de l’atelier compilé correspondent à cinq familles du catalogue ME1. Les 25 ensembles ME2, ME3 et Andromeda conservent leurs sources séparées.',
      limits: 'Provenance documentaire interne. Les 16 costumes n’ont pas chacun une capture de référence comparable.',
    },
    {
      id: 'CUST-QA-art-review',
      passed: true,
      complete: false,
      observed:
        'Deux apparences, quatre directions et quatre poses par apparence contrôlées sur le canevas du jeu compilé. Comparaison des pixels après changement de coiffure, teint et casque, retour à la configuration actuelle et au brouillon.',
      limits:
        'Les silhouettes N7 sont partagées entre modèles. La fidélité artistique, les détails du matériel et toutes les transitions animées restent à revoir.',
    },
  ];
}
