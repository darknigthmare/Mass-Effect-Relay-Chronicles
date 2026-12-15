import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createChronicle, decodeChronicle, encodeChronicle, getComicBriefing, getComicField, listComicFields,
  loadChronicle, normalizeChronicle, runChronicleComicAction, runChronicleFieldAction, saveChronicle,
} from '../src/chronicles.js';
import { renderComicFieldWorkspace } from '../src/comic-field-ui.js';
import { SAVE_KEY, encodeSave, newGame } from '../src/state.js';

const context = { mediaId: 'INQ', periodId: 'inq' };
const id = 'inq-bureau-des-constats';
const field = session => getComicField(context, id, session.comicFields?.[id]);
const html = session => renderComicFieldWorkspace(context, id, session.comicFields, { esc: String, journal: () => '' });

test('the original inquiry is scoped to INQ and remains separate from the two archival dossiers', () => {
  assert.deepEqual(listComicFields(context).map(entry => entry.id), [id]);
  const view = getComicField(context, id);
  assert.equal(view.objectiveId, 'INQ-SC-OFFICE-MAIN');
  assert.deepEqual(view.anchors.map(a => a.id), ['INQ-REF-SCOPE', 'INQ-WRL-CITADEL']);
  assert.ok(view.anchors.every(a => a.sources.some(source => source.id === 'INQ-S-PAIR')));
  assert.equal(view.phase, 'plan');
  assert.equal(view.result, undefined);
  assert.equal(view.notes, undefined);
  assert.equal(getComicField({ ...context, periodId: 'inc' }, id), null);
  for (const foreign of [{ mediaId: 'ME1', periodId: 'me1' }, { mediaId: 'INC', periodId: 'inc' }]) {
    assert.equal(getComicField(foreign, id), null);
    assert.equal(runChronicleFieldAction(createChronicle(foreign), id, 'route', 'distance').ok, false);
  }
});

test('both interviews preserve every observation across recovery, optional notes, replay and a skipped closing exchange', () => {
  const campaign = encodeSave(newGame());
  const map = new Map([[SAVE_KEY, campaign]]);
  const store = { getItem: key => map.get(key) ?? null, setItem: (k, v) => map.set(k, v) };
  let initial = createChronicle(context);
  const prior = 'inq-recevoir-les-accusations';
  for (const [action, value] of [['method', 'review'], ['pick', 1], ['finish', 'archive']])
    initial = runChronicleComicAction(initial, prior, action, value).session;
  const outcomes = [];
  for (const route of ['proximite', 'distance']) for (const extra of [true, false]) for (const finish of ['archive', 'skip']) {
    let session = structuredClone(initial);
    const act = (action, value) => {
      const before = structuredClone(session);
      const result = runChronicleFieldAction(session, id, action, value);
      assert.ok(result.ok, result.reason);
      assert.deepEqual(session, before);
      assert.ok(saveChronicle(store, result.session).ok);
      session = loadChronicle(store, context).session;
      assert.deepEqual(session, result.session);
      assert.deepEqual(decodeChronicle(encodeChronicle(session)), session);
      const { comicFields, ...other } = session;
      assert.deepEqual(other, initial);
    };
    const reject = (action, value) => {
      const before = structuredClone(session);
      assert.equal(runChronicleFieldAction(session, id, action, value).ok, false);
      assert.deepEqual(session, before);
    };
    const approach = route === 'distance' ? 'alcove' : 'guichet';
    act('route', route);
    reject('route', route);
    reject('move', 'registre');
    reject('finish', finish);
    reject('optional');
    act('work', 'entree');
    act('move', 'registre');
    act('work', 'registre');
    assert.deepEqual(field(session).notes.map(n => n.id), ['registre']);
    act('move', 'bac');
    if (extra) { act('optional'); reject('optional'); }
    act('work', 'bac');
    const observations = field(session).notes;
    act('move', 'registre');
    assert.deepEqual(field(session).notes, observations);
    reject('work', 'registre');
    act('move', 'bac');
    reject('move', route === 'distance' ? 'guichet' : 'alcove');
    act('move', approach);
    reject('work', approach);
    reject('work', route === 'distance' ? 'oubli' : 'deux-noms');
    reject('work', 'reserver');
    act('work', route === 'distance' ? 'presence' : 'compte');
    act('move', 'deposition');
    assert.match(html(session), /comic-field-replies/);
    for (const claim of ['imputer', 'ecarter', 'deposition']) reject('work', claim);
    reject('move', 'transmission');
    reject('finish', 'skip');
    assert.deepEqual(field(session).notes, observations);
    act('work', 'reserver');
    act('move', 'transmission');
    reject('finish', 'skip');
    assert.equal(field(session).result, undefined);
    act('work', 'transmission');
    assert.equal(field(session).phase, 'summary');
    const { team, result, notes } = field(session);
    assert.equal(notes.length, extra ? 4 : 3);
    assert.equal(result.exchange.length, 3);
    assert.match(result.text, /reste à vérifier/);
    assert.match(html(session), /Lire l’échange et le bilan/);
    act('finish', finish);
    const final = field(session);
    assert.equal(final.phase, 'resolved');
    assert.deepEqual(final.team, team);
    assert.deepEqual(final.result, result);
    assert.deepEqual(final.notes, notes);
    assert.equal(getComicBriefing(context, result.nextBriefing).phase, 'select');
    assert.match(html(session), /Relire l’échange/);
    assert.equal((html(session).match(/data-field-note=/g) || []).length, notes.length);
    outcomes.push({ team, result, facts: notes.filter(n => n.id !== 'extra') });
    reject('finish', finish);
    reject('optional');
    act('restart');
    assert.equal(field(session).phase, 'plan');
    assert.equal(session.comicFields[id], undefined);
  }
  assert.equal(outcomes.length, 8);
  for (const result of outcomes) assert.deepEqual(result, outcomes[0]);
  assert.equal(map.get(SAVE_KEY), campaign);
});

test('an impossible office position, premature closure, added claim or foreign field cannot be imported', () => {
  const initial = createChronicle(context);
  const state = { route: 'distance', position: 0, cleared: 0, extra: false, closed: false };
  const withState = (changes, session = initial) => ({ ...session, comicFields: { [id]: { ...state, ...changes } } });
  for (const changes of [{ position: 2 }, { closed: true }, { extra: true }, { route: 'guichet' },
    { cleared: 7 }, { watch: {} }, { notes: ['verdict'] }, { position: 4, cleared: 6, closed: true }]) {
    assert.equal(getComicField(context, id, { ...state, ...changes }), null);
    assert.equal(normalizeChronicle(withState(changes)), null);
  }
  assert.equal(normalizeChronicle(withState({}, createChronicle({ mediaId: 'INC', periodId: 'inc' }))), null);
});
