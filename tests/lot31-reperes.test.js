import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getUniverseRecord } from '../src/universe-data.js';
import { getComicLibraryIndex } from '../src/comic-library.js';
import { libraryMarker, renderLibraryMarker } from '../src/comic-library-markers.js';
import { buildLibraryDirectory } from '../src/library-directory-data.js';

const notices = JSON.parse(readFileSync(new URL('../docs/lot31/qa/sources-reperes.json', import.meta.url)));
const index = getComicLibraryIndex();
const segments = {
  'HWB-SC-ARRIVAL-REF': ['HWB-ACT-INVECTUS', /navette avant le vol/, /détail du trajet/],
  'BLA-SC-ESCAPE-REF': ['BLA-ACT-CERULEAN', /sortie de l’installation/, /fin fictive/],
  'INV-SC-TRAP-REF': ['INV-WRL-AFTERLIFE', /piège au club Afterlife/, /chronologie du piège/],
  'RED-SC-DOCKS-REF': ['RED-ACT-TAZZIK', /départ de Tazzik d’Oméga/, /quai et le numéro du transfert/],
  'INV-SC-ALLIANCE-REF': ['INV-ACT-PETROVSKY', /aide de Petrovsky/, /termes de l’accord/],
  'INC-SC-CHECK-REF': ['INC-ACT-GUARDS', /intervention d’Aria/, /motif du premier contrôle/],
  'INC-SC-RAID-REF': ['INC-EN-SUNS', /captifs humains/, /Seul le relevé du wiki/],
  'INC-SC-REPORT-REF': ['INC-REF-INTEL', /populations humaines/, /conditions de sa remise/],
  'INQ-SC-BRIEF-REF': ['INQ-ACT-UDINA', /mission confiée par Udina/, /teneur exacte des accusations/],
  'INQ-SC-OFFICE-REF': ['INQ-ACT-PALLIN', /confrontation avec Pallin/, /sort des autres agents/],
  'INQ-SC-REPORT-REF': ['INQ-REF-PROMOTION', /bilan de l’enquête et promotion/, /détail du rapport/],
};

test('Les dix consultations publiques distinguent la portée de chaque source des réserves', () => {
  assert.equal(notices.length, 10);
  assert.equal(new Set(notices.map((s) => s.url)).size, notices.length);
  assert.equal(new Set(notices.map((s) => s.id)).size, notices.length);
  for (const source of notices) {
    assert.equal(source.code, 200);
    assert.ok(source.locator && source.kind && source.scope && source.limit && source.checkedOn);
    assert.match(source.sha256, /^[0-9a-f]{64}$/);
    assert.equal(source.url, source.checkedUrl);
    assert.equal(new URL(source.url).protocol, 'https:');
    assert.ok(source.markers.length && source.markers.every((id) => Object.hasOwn(segments, id)));
  }
});

for (const [id, [related, segment, limit]] of Object.entries(segments)) {
  test(id + ' · le répertoire conserve le segment et sa réserve dans le bon récit', () => {
    const item = getUniverseRecord(id);
    assert.equal(item.nature, 'À vérifier');
    assert.equal(item.category, 'lore');
    assert.ok(item.description.trim().length > 0 && item.description.length <= 120);
    const show = (volume, nature) => buildLibraryDirectory(index, { section: 'lore', item: id, volume, nature });
    const volume = ['BLA', 'HWB'].includes(item.catalogWorkId) ? '2' : '1';
    const view = show(volume, 'À vérifier');
    assert.equal(view.selected.id, id);
    assert.equal(view.selected.entries[0].description, item.description);
    assert.ok(!show(volume, 'Établi').list.some((s) => s.id === id));
    assert.ok(!show(volume === '1' ? '2' : '1', 'all').list.some((s) => s.id === id));
    const m = libraryMarker(id);
    assert.match(m.label, segment);
    assert.match(m.limit, limit);
    const html = renderLibraryMarker(id, String);
    assert.match(html, /À vérifier/);
    assert.ok(html.includes(m.label) && html.includes(m.limit));
    assert.ok(m.anchors.some((a) => a.id === related));
    for (const anchor of m.anchors) {
      assert.equal(getUniverseRecord(anchor.id).catalogWorkId, item.catalogWorkId);
      assert.ok(anchor.sources.length && anchor.id !== id);
      assert.ok(html.includes(`data-library-witness="${anchor.id}"`));
    }
    const expected = notices.filter((n) => n.markers.includes(id)).map((n) => n.url);
    assert.ok(expected.length);
    assert.deepEqual(m.sources.map((s) => s.url).sort(), expected.sort());
    for (const source of m.sources) assert.ok(html.includes(`href="${source.url}"`) && html.includes(source.title));
  });
}

test('Les résultats indexés identifient la fiche d’origine sans attester une lecture directe', () => {
  const results = notices.filter((n) => n.indexedPage);
  assert.equal(results.length, 3);
  for (const n of results) {
    assert.equal(new URL(n.indexedPage).hostname, 'masseffect.fandom.com');
    assert.equal(new URL(n.url).hostname, 'search.yahoo.co.jp');
    assert.match(renderLibraryMarker(n.markers[0], String), /extrait indexé/);
  }
});
