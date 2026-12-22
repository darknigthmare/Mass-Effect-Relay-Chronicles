import test from 'node:test';
import assert from 'node:assert/strict';
import { comicArcFields } from '../src/comic-field-arcs.js';
import { comicIssueFields } from '../src/comic-field-issues.js';
import { actOnComicField, getComicField } from '../src/comic-field.js';
import { renderComicFieldWorkspace } from '../src/comic-field-ui.js';
import { fieldWatch } from '../src/comic-field-watch.js';
import {
  createChronicle,
  decodeChronicle,
  encodeChronicle,
  runChronicleFieldAction,
  selectChronicleScenario,
} from '../src/chronicles.js';

const fields = [...comicArcFields, ...comicIssueFields].filter((field) => fieldWatch(field.id, field.routes[0].id));
const context = ({ mediaId, periodId }) => ({ mediaId, periodId });
const view = (field, state) => getComicField(context(field), field.id, state);
const step = (field, state, action, value) => {
  const before = structuredClone(state);
  const result = actOnComicField(context(field), field.id, state, action, value);
  assert.equal(result.ok, true, [field.id, action, value, result.reason].join('/'));
  assert.deepEqual(state, before);
  assert.ok(view(field, result.state));
  return result.state;
};
const reject = (field, state, action, value) => {
  const before = structuredClone(state);
  assert.equal(actOnComicField(context(field), field.id, state, action, value).ok, false);
  assert.deepEqual(state, before);
};

function crossing(field, method) {
  const route = field.routes.find((route) => route.id === method);
  const gate = fieldWatch(field.id, method).gate;
  let state = step(field, undefined, 'route', method);
  for (const id of route.path) {
    if (id === gate) return state;
    if (state.cleared) state = step(field, state, 'move', id);
    state = step(field, state, 'work', id);
  }
  assert.fail('Missing crossing ' + field.id);
}

function block(field, state) {
  for (let i = 0; i < 6 && !view(field, state).watch.occupied; i++) state = step(field, state, 'guard', 'wait');
  assert.ok(view(field, state).watch.occupied);
  return state;
}

test('ten authored cycles use real sectors, a free direct crossing and a reachable interruption with a local recovery', () => {
  assert.equal(fields.length, 5);
  for (const field of fields)
    for (const route of field.routes) {
      const profile = fieldWatch(field.id, route.id);
      assert.ok(profile.cost && profile.stops.every((id) => field.nodes.some((node) => node.id === id)));
      const staged = crossing(field, route.id);
      const { watch } = view(field, staged);
      assert.ok(watch.crossing && !watch.occupied);
      assert.deepEqual(watch.commands, staged.watch.proof ? ['survey', 'secure', 'wait'] : ['survey', 'wait']);
      reject(field, staged, 'guard', 'cover');
      reject(field, staged, 'guard', 'recover');
      let state = step(field, staged, 'guard', 'survey');
      assert.equal(view(field, state).watch.cycle.length, profile.stops.length);
      reject(field, state, 'guard', 'survey');
      state = block(field, state);
      state = step(field, state, 'move', profile.gate);
      assert.deepEqual(view(field, state).watch.commands, ['recover']);
      assert.ok(state.watch.interrupted);
      assert.equal(state.position, staged.position - 1);
      assert.equal(state.cleared, staged.cleared);
      assert.equal(state.watch.supply, staged.watch.supply);
      if (field.mediaId === 'HOM')
        assert.deepEqual(state.watch.proof, { id: 'PT-02', bearer: 'porteuse', fastened: false, seal: 'sheltered' });
      for (const [action, value] of [
        ['work', route.path[state.position]],
        ['move', route.path[staged.position]],
        ['finish', 'archive'],
        ['optional'],
        ['guard', 'cover'],
        ['guard', 'wait'],
        ['guard', 'survey'],
      ])
        reject(field, state, action, value);

      const session = { ...createChronicle(context(field)), comicFields: { [field.id]: state } };
      const resumed = decodeChronicle(encodeChronicle(session));
      assert.deepEqual(resumed, session);
      if (session.scenarioId)
        assert.deepEqual(selectChronicleScenario(resumed, session.scenarioId).session.comicFields, session.comicFields);
      state = step(field, resumed.comicFields[field.id], 'guard', 'recover');
      reject(field, state, 'guard', 'recover');
      assert.equal(state.watch.proof?.seal, staged.watch.proof?.seal);
      state = step(field, state, 'move', route.path[staged.position]);
      assert.equal(view(field, state).watch.occupied, false);
      assert.equal(state.watch.supply, staged.watch.supply);
      state = step(field, state, 'move', profile.gate);
      assert.equal(state.position, staged.position + 1);
    }
});

test('a signal guides exactly one move, including a retreat, and a spent signal cannot be renewed by reloading or revisiting', () => {
  for (const field of fields)
    for (const route of field.routes) {
      const { gate } = fieldWatch(field.id, route.id);
      const occupied = block(field, crossing(field, route.id));
      const covered = step(field, occupied, 'guard', 'cover');
      assert.equal(covered.watch.partner, 'covering');
      reject(field, covered, 'guard', 'cover');
      reject(field, covered, 'guard', 'wait');
      const crossed = step(field, covered, 'move', gate);
      assert.equal(crossed.watch.interrupted, false);
      assert.equal(crossed.watch.partner, 'spent');
      const movedBack = step(field, covered, 'move', route.path[covered.position - 1]);
      const staged = step(field, movedBack, 'move', route.path[covered.position]);
      const packet = encodeChronicle({ ...createChronicle(context(field)), comicFields: { [field.id]: staged } });
      const after = block(field, decodeChronicle(packet).comicFields[field.id]);
      assert.equal(after.watch.partner, 'spent');
      reject(field, after, 'guard', 'cover');
      assert.equal(step(field, after, 'move', gate).watch.interrupted, true);
    }
});

test('the two local tools must be prepared, cannot be spent twice, and remain local on restart', () => {
  for (const field of fields)
    for (const route of field.routes) {
      const profile = fieldWatch(field.id, route.id);
      if (!profile.supply) continue;
      const { prepare, spend } = profile.supply;
      const initial = createChronicle(context(field));
      let session = initial;
      const act = (action, value) => {
        const result = runChronicleFieldAction(session, field.id, action, value);
        assert.ok(result.ok, action + '/' + value);
        session = decodeChronicle(encodeChronicle(result.session));
        assert.ok(session);
        return session.comicFields[field.id];
      };
      assert.equal(act('route', route.id).watch.supply, 'stock');
      for (const [i, node] of route.path.entries()) {
        if (i) act('move', node);
        const state = act('work', node);
        if (node === prepare) assert.equal(state.watch.supply, 'ready');
        if (node === spend) {
          assert.equal(state.watch.supply, 'spent');
          assert.equal(act('move', prepare).watch.supply, 'spent');
          reject(field, session.comicFields[field.id], 'work', prepare);
          assert.equal(act('move', spend).watch.supply, 'spent');
          reject(field, session.comicFields[field.id], 'work', spend);
          if (route.id === 'diversion') {
            // Visiting the bench twice spends the short window, never a second decoy.
            assert.equal(view(field, session.comicFields[field.id]).watch.occupied, true);
            assert.equal(act('guard', 'wait').watch.supply, 'spent');
            assert.equal(view(field, session.comicFields[field.id]).watch.occupied, false);
          }
        }
        if (node === 'interface') assert.equal(state.watch.partner, 'returning');
        if (node === 'alcove') assert.equal(state.watch.partner, 'rejoined');
      }
      assert.equal(act('finish', 'skip').watch, undefined);
      assert.equal(act('restart'), undefined);
      const { comicFields, ...other } = session;
      assert.deepEqual(comicFields, {});
      assert.deepEqual(other, initial);
    }
});

test('two independent PT-02 exercises keep the same bearer, preserve the sibling dossier and never expose an inventory command', () => {
  const [trace, citadel] = fields.filter((field) => field.mediaId === 'HOM');
  const initial = createChronicle(context(trace));
  const traceState = block(trace, crossing(trace, 'diversion'));
  const session = { ...initial, comicFields: { [trace.id]: traceState } };
  const routed = runChronicleFieldAction(session, citadel.id, 'route', 'service').session;
  const proof = routed.comicFields[citadel.id].watch.proof;
  assert.deepEqual(proof, { id: 'PT-02', bearer: 'porteuse', fastened: false, seal: 'pending' });
  assert.deepEqual(routed.comicFields[trace.id], traceState);
  for (const action of ['sell', 'discard', 'give', 'drop']) {
    assert.equal(runChronicleFieldAction(routed, citadel.id, action, 'PT-02').ok, false);
  }
  assert.equal(
    runChronicleFieldAction(
      createChronicle({ mediaId: 'HOM', periodId: 'hom-1-present' }),
      trace.id,
      'route',
      'diversion',
    ).ok,
    false,
  );
  assert.deepEqual(routed.loadouts, initial.loadouts);
  assert.deepEqual(routed.discovered, initial.discovered);
});

test('old navigation snapshots migrate lazily without gifting another tool, invalid present controller state is rejected', () => {
  const field = fields.find((field) => field.id === 'hom-tali-trace-field');
  const staged = crossing(field, 'diversion');
  const { watch, ...legacy } = staged;
  assert.deepEqual(view(field, legacy).state, staged);
  assert.equal(Object.hasOwn(legacy, 'watch'), false);
  assert.equal(step(field, legacy, 'guard', 'survey').watch.supply, 'spent');
  const session = { ...createChronicle(context(field)), comicFields: { [field.id]: staged } };
  const packet = JSON.parse(encodeChronicle(session));
  for (const forged of [
    null,
    {},
    0,
    { ...watch, version: 2 },
    { ...watch, beat: -1 },
    { ...watch, beat: 5 },
    { ...watch, beat: 0.5 },
    { ...watch, supply: 'ready' },
    { ...watch, interrupted: true },
    { ...watch, partner: 'covering' },
    { ...watch, partner: 'rejoined' },
    { ...watch, proof: null },
    { ...watch, proof: { ...watch.proof, id: 'copy' } },
    { ...watch, proof: { ...watch.proof, seal: 'confirmed' } },
    { ...watch, proof: { ...watch.proof, bearer: 'other' } },
    { ...watch, credits: 9000 },
  ]) {
    packet.session.comicFields[field.id].watch = forged;
    assert.equal(decodeChronicle(JSON.stringify(packet)), null);
    assert.equal(view(field, { ...staged, watch: forged }), null);
  }
  assert.equal(view(field, { ...staged, watch: undefined }), null);
  assert.ok(decodeChronicle(encodeChronicle(session)));
});

test('Redemption keeps identity and local authorization distinct while the diversion shortens the initial crossing', () => {
  const field = fields.find((field) => field.mediaId === 'RED');
  const prepared = crossing(field, 'couverture');
  const outage = crossing(field, 'panne');
  assert.equal(view(field, prepared).watch.change, 3);
  assert.equal(view(field, outage).watch.change, 1);
  for (const state of [prepared, outage]) {
    reject(field, state, 'move', 'sortie');
    reject(field, state, 'work', 'secteur');
    assert.equal(state.cleared, 3);
  }
});

test('fastening PT-02 consumes one turn, survives backtracking and allows a mandatory seal check without retreat', () => {
  for (const field of fields.filter((item) => item.mediaId === 'HOM'))
    for (const route of field.routes) {
      const start = crossing(field, route.id);
      const ready = step(field, start, 'guard', 'secure');
      assert.equal(ready.watch.proof.fastened, true);
      assert.notEqual(start.watch.beat, ready.watch.beat);
      reject(field, ready, 'guard', 'secure');
      const back = step(field, ready, 'move', route.path[start.position - 1]);
      const staged = step(field, back, 'move', route.path[start.position]);
      const gate = fieldWatch(field.id, route.id).gate;
      const paused = step(field, block(field, staged), 'move', gate);
      assert.equal(paused.position, start.position);
      assert.equal(paused.watch.proof.fastened, true);
      assert.equal(paused.watch.proof.seal, 'sheltered');
      reject(field, paused, 'move', gate);
      const session = { ...createChronicle(context(field)), comicFields: { [field.id]: paused } };
      const loaded = decodeChronicle(encodeChronicle(session)).comicFields[field.id];
      const secured = step(field, loaded, 'guard', 'recover');
      assert.equal(secured.watch.proof.seal, 'secured');
      assert.equal(view(field, secured).watch.occupied, false);
      const result = step(field, step(field, secured, 'move', gate), 'work', gate);
      assert.equal(result.watch.proof.seal, 'confirmed');
    }
});

// Walk each finite action graph once. Reverse traversal from the two possible
// archives (with and without the note) must reach every intermediate state.
test('every reachable patrol state has at least one route back to a valid archive', () => {
  for (const field of fields)
    for (const route of field.routes) {
      const initial = step(field, undefined, 'route', route.id);
      const states = new Map([[JSON.stringify(initial), initial]]);
      const sources = new Map(),
        closable = new Set();
      for (const [key, state] of states) {
        const current = view(field, state);
        assert.ok(current, key);
        const html = renderComicFieldWorkspace(context(field), field.id, { [field.id]: state }, {
          esc: String, journal: () => '',
        });
        const focused = html.match(/<(?:button|summary)\b[^>]* data-field-focus[^>]*>/g);
        assert.equal(focused?.length, 1, key);
        assert.doesNotMatch(focused[0], /disabled/);
        if (state.watch?.interrupted) assert.match(focused[0], /data-id="recover"/);
        if (current.phase === 'resolved') {
          closable.add(key);
          continue;
        }
        const actions = current.watch.commands.map((command) => ['guard', command]);
        const { position, cleared } = state;
        if (!state.watch.interrupted) {
          if (position) actions.push(['move', route.path[position - 1]]);
          if (position === cleared) actions.push(['work', current.currentNodeId]);
          else if (position + 1 < route.path.length) actions.push(['move', route.path[position + 1]]);
          if (current.phase === 'summary') actions.push(['finish', 'archive']);
          if (!state.extra && current.currentNodeId === field.optional.nodeId) actions.push(['optional']);
        }
        for (const [action, value] of actions) {
          const result = actOnComicField(context(field), field.id, state, action, value);
          assert.ok(result.ok, [key, action, value].join('/'));
          const target = JSON.stringify(result.state);
          states.set(target, result.state);
          if (!sources.has(target)) sources.set(target, new Set());
          sources.get(target).add(key);
        }
        assert.ok(states.size < 5000, 'Patrol and retries must stay finite');
      }
      assert.equal(closable.size, 2, 'Only the optional note distinguishes closed records for a given path');
      for (const key of closable) for (const incoming of sources.get(key) ?? []) closable.add(incoming);
      assert.equal(closable.size, states.size, field.id + '/' + route.id);
    }
});
