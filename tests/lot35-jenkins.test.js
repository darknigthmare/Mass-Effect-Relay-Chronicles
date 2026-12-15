import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  newGame,
  confirmCampaignBriefing,
  applyResolveCitadel,
  travelCampaign,
  winEncounter,
  confirmEdenSupport,
  addLog,
  decodeSave,
  encodeSave,
  availableCrew,
  setSquad,
  canStartEncounter,
} from '../src/state.js';
import { getConversation, readTopic } from '../src/story.js';
import { frontierNPCVisible } from '../src/frontier-characters.js';
import { openJenkinsService, renderJenkinsService, validJenkinsService } from '../src/jenkins-service.js';
import { normalizeCompanionAnimation } from '../src/companion-animation-data.js';
import { campaignLinks } from './helpers/campaign-links.js';

const EDEN = 'eden-prime';
const FIRST = 'eden-prime:encounter-1';
const render = (state) => renderJenkinsService(state, (id) => id);
const reload = (state) => {
  const loaded = decodeSave(encodeSave(state));
  assert.deepEqual(loaded, state);
  return loaded;
};
const parse = (state) => decodeSave({ format: 'relay-chronicles', version: state.version, state });
function land(topic, guidedPrologue = true) {
  const state = newGame({ guidedPrologue });
  if (topic) assert.ok(readTopic(state, 'jenkins', topic).ok);
  assert.ok(confirmCampaignBriefing(state).ok);
  if (guidedPrologue) assert.ok(applyResolveCitadel(state, 'nihlus', 'colony').ok);
  assert.ok(travelCampaign(state, EDEN).ok);
  assert.ok(canStartEncounter(state, FIRST).ok);
  return reload(state);
}

function talk(state) {
  const log = { saves: 0, screens: [] };
  log.opened = openJenkinsService(state, {
    speak: (speaker, text, replies, portrait, context) =>
      Object.assign(log, {
        speaker,
        text,
        portrait,
        context,
        answer: (id) => replies.find((c) => c.replyId === id).run(),
      }),
    openScreen: (screen) => log.screens.push(screen),
    autosave: () => {
      ++log.saves;
      reload(state);
    },
    addLog,
  });
  return log;
}

test('The Normandy conversation ends at first deployment and the field link follows the actual party', () => {
  const fresh = newGame({ guidedPrologue: true });
  assert.match(render(fresh), /data-jenkins-service="aboard"/);
  assert.doesNotMatch(render(fresh), /data-do/);
  assert.equal(talk(fresh).opened, false);
  assert.deepEqual(
    getConversation(fresh, 'jenkins').topics.map((t) => t.id),
    ['deployment', 'eden-prime'],
  );
  const state = land();
  assert.equal(getConversation(state, 'jenkins'), null);
  assert.equal(frontierNPCVisible(state, 'jenkins'), false);
  assert.match(render(state), /Contacter Jenkins/);
  const pending = talk(state);
  assert.ok(travelCampaign(state, 'normandy').ok);
  assert.equal(getConversation(state, 'jenkins'), null);
  assert.match(render(state), /data-jenkins-service="standby"/);
  assert.equal(talk(state).opened, false);
  pending.answer('orders');
  assert.equal(Object.hasOwn(state, 'jenkinsService'), false);
  assert.ok(travelCampaign(state, EDEN).ok);
  assert.equal(talk(state).opened, true);
  for (const change of [
    { mediaId: 'ME2' },
    { context: { periodId: 'me3' } },
    { lost: ['jenkins'] },
    { party: ['shepard', 'kaidan'] },
    { flags: { jenkinsLost: true } },
    { cleared: [FIRST] },
  ]) {
    assert.equal(talk({ ...state, ...change }).opened, false);
    assert.equal(render({ ...state, ...change }), '');
  }
});

for (const [topic, call, echo, memory] of [
  ['eden-prime', 'colony', /découverte prothéenne/, /habitants aux fenêtres/],
  ['deployment', 'orders', /promis de rester/, /voix était calme/],
])
  test('One field call on ' + topic + ' survives a return to the ship, loss, support and the journal limit', () => {
    const state = land(topic);
    const before = structuredClone(state);
    const leave = talk(state);
    leave.answer('leave');
    assert.deepEqual(state, before);
    assert.equal(leave.saves, 0);
    const contact = talk(state);
    assert.equal(contact.portrait, 'jenkins');
    contact.answer(call);
    contact.answer(call === 'orders' ? 'colony' : 'orders');
    assert.equal(contact.saves, 1);
    assert.deepEqual(contact.screens, ['squad']);
    assert.deepEqual(state.jenkinsService, { call, memorial: null });
    assert.match(state.logs[0].text, echo);
    assert.match(render(state), echo);
    assert.deepEqual(
      { ...state, logs: before.logs, jenkinsService: undefined },
      { ...before, jenkinsService: undefined },
    );
    assert.equal(talk(state).opened, false);
    assert.ok(travelCampaign(state, 'normandy').ok);
    assert.match(render(reload(state)), echo);
    assert.equal(talk(state).opened, false);
    assert.ok(travelCampaign(state, EDEN).ok);
    assert.ok(winEncounter(state, FIRST));
    assert.deepEqual(state.party, ['shepard', 'kaidan']);
    assert.deepEqual(state.lost, ['jenkins']);
    assert.equal(state.flags.jenkinsLost, true);
    const saved = reload(state);
    const tribute = talk(saved);
    assert.equal(tribute.portrait, 'shepard');
    assert.equal(tribute.context.topicId, 'lost');
    tribute.answer('name');
    tribute.answer('service');
    assert.equal(tribute.saves, 1);
    assert.deepEqual(saved.jenkinsService, { call, memorial: 'name' });
    assert.match(saved.logs[0].text, memory);
    assert.equal(talk(saved).opened, false);
    assert.deepEqual(
      [state.xp, state.credits, state.paragon, state.renegade],
      [saved.xp, saved.credits, saved.paragon, saved.renegade],
    );
    assert.equal(winEncounter(saved, FIRST), false);
    assert.ok(confirmEdenSupport(saved, 'comfort').ok);
    assert.deepEqual(saved.party, ['shepard', 'kaidan', 'ashley']);
    for (let i = 0; i < 101; i++) addLog(saved, 'Note', String(i));
    const record = render(reload(saved));
    assert.match(record, memory);
    assert.match(record, echo);
    assert.doesNotMatch(record, /data-do/);
  });

test('A stale field reply cannot resurrect Jenkins or invent a previous call', () => {
  const state = land();
  const stale = talk(state);
  assert.ok(winEncounter(state, FIRST));
  const before = structuredClone(state);
  stale.answer('orders');
  assert.deepEqual(state, before);
  assert.equal(stale.saves, 0);
  talk(state).answer('name');
  assert.deepEqual(state.jenkinsService, { call: null, memorial: 'name' });
  assert.match(render(reload(state)), /premier groupe/);
  assert.doesNotMatch(render(state), /Transmission archivée/);
});

test('Legacy first contact recruits Ashley immediately and previous discussion is never fabricated', () => {
  const legacy = land(undefined, false);
  talk(legacy).answer('orders');
  assert.doesNotMatch(render(legacy), /promis de rester/);
  assert.ok(winEncounter(legacy, FIRST));
  assert.deepEqual(legacy.party, ['shepard', 'kaidan', 'ashley']);
  talk(legacy).answer('service');
  assert.match(render(reload(legacy)), /premier contact avec les Geth/);
  const other = land();
  talk(other).answer('colony');
  assert.doesNotMatch(render(other), /Sur le Normandy/);
});

test('A veteran save can remember Jenkins even after another loss with no unavailable witness or selectable slot', () => {
  const state = reload(campaignLinks().ship);
  assert.deepEqual(state.lost, ['jenkins', 'ashley']);
  assert.equal(Object.hasOwn(state, 'jenkinsService'), false);
  assert.equal(getConversation(state, 'jenkins'), null);
  assert.equal(availableCrew(state).includes('jenkins'), false);
  assert.equal(setSquad(state, ['jenkins', 'kaidan']), false);
  const tribute = talk(state);
  assert.equal(tribute.portrait, 'shepard');
  tribute.answer('service');
  assert.match(render(reload(state)), /Tombé au combat/);
  assert.ok(!state.party.includes('jenkins'));
});

test('Only historical receipts with known own data fields survive loading', () => {
  const fresh = newGame({ guidedPrologue: true });
  const state = land();
  const valid = { call: 'orders', memorial: null };
  assert.equal(parse({ ...fresh, jenkinsService: valid }), null);
  assert.equal(parse({ ...state, party: ['shepard', 'kaidan'] }), null);
  let reads = 0;
  for (const value of [
    undefined,
    null,
    {},
    [],
    { call: null, memorial: null },
    { call: 'orders' },
    { ...valid, call: '__proto__' },
    { ...valid, memorial: 'name' },
    { ...valid, extra: true },
    { ...valid, call: ['orders'] },
    Object.create(valid),
    {
      get call() {
        reads++;
        return 'orders';
      },
      memorial: null,
    },
    Object.defineProperty({ ...valid }, 'call', { enumerable: false }),
  ]) {
    assert.equal(validJenkinsService(value, state), false);
    assert.equal(parse({ ...state, jenkinsService: value }), null);
  }
  assert.equal(reads, 0);
  const decoded = parse({ ...state, jenkinsService: valid });
  valid.call = 'colony';
  assert.equal(decoded.jenkinsService.call, 'orders');
  assert.ok(winEncounter(decoded, FIRST));
  for (const mutation of [
    { lost: [] },
    { party: ['shepard', 'jenkins'] },
    { flags: { briefed: true } },
    { cleared: [] },
  ]) {
    assert.equal(parse({ ...decoded, ...mutation }), null);
  }
});

test('The current Jenkins atlas has four distinct non-overlapping rectangles and pivots inside each crop', () => {
  const manifest = JSON.parse(
    readFileSync(new URL('../public/assets/companion-jenkins-animation.json', import.meta.url)),
  );
  const atlas = normalizeCompanionAnimation('jenkins', manifest).combat;
  assert.deepEqual(Object.keys(atlas.frames).sort(), ['aim', 'down', 'hit', 'power']);
  const png = readFileSync(new URL('../public/assets/' + atlas.file, import.meta.url));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [atlas.width, atlas.height]);
  const seen = [];
  for (const [
    pose,
    {
      id,
      rect: [x, y, w, h],
      pivot: [px, py],
    },
  ] of Object.entries(atlas.frames)) {
    assert.equal(id, 'jenkins-combat-' + pose);
    assert.ok(px > 0 && py > 0 && px < w && py < h);
    assert.ok(x >= 0 && y >= 0 && x + w <= atlas.width && y + h <= atlas.height);
    assert.ok(seen.every(([left, top, right, bottom]) => x >= right || y >= bottom || x + w <= left || y + h <= top));
    seen.push([x, y, x + w, y + h]);
  }
});
