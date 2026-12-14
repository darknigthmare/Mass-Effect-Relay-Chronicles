import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioDirector } from '../src/audio.js';
import { createArmaxAudio } from '../src/armax-audio.js';
import { ARMAX_FIGHTERS } from '../src/armax-data.js';
import { ARMAX_BOSSES } from '../src/armax-expansion-data.js';
import {
  createArmaxMatch, stepArmaxMatch, armaxCPUInput, pauseArmaxMatch, nextArmaxRound,
} from '../src/armax-engine.js';

const duel = (opponent = ARMAX_FIGHTERS[1]) => createArmaxMatch({ fighters: [ARMAX_FIGHTERS[0], opponent] });

// Real engine steps, with a recorder in place of the Web Audio sink.
function fixture(opponent, teamMode) {
  const state = teamMode ? createArmaxMatch({
    fighters: ARMAX_FIGHTERS.slice(0, 2), partners: [ARMAX_FIGHTERS[1], ARMAX_FIGHTERS[0]],
    mode: 'local', teamMode,
  }) : duel(opponent);
  const notes = [], voices = new Set();
  const group = {
    enabled: true,
    audible: () => group.enabled,
    tone: (frequency, duration, options) => notes.push({ frequency, duration, options, frame: state.frame }),
    hold(frequency) {
      const voice = { frequency, stop: () => voices.delete(voice), playing: () => voices.has(voice) };
      voices.add(voice);
      return voice;
    },
    stop: () => voices.clear(),
  };
  const audio = createArmaxAudio({ createEffectGroup: () => group });
  const sync = () => audio.sync(state);
  const step = (input = {}, enemy = {}) => {
    stepArmaxMatch(state, [input, enemy]);
    sync();
  };
  sync();
  return { audio, group, state, sync, step, notes, held: () => [...voices].map((voice) => voice.frequency) };
}

function halek(phase) {
  const f = fixture(ARMAX_BOSSES[2]);
  f.state.players[1].hp = [1350, 750, 400][phase];
  for (let i = 0; i < 200; i++) {
    f.step({}, armaxCPUInput(f.state));
    const action = f.state.players[1].action;
    if (action?.triage) return { ...f, action };
  }
  assert.fail('Halek should reach the warning');
}

test('Armax stays optional before audio unlock, shares the effects bus and releases only its own voices', () => {
  const director = new AudioDirector();
  const first = director.createEffectGroup(), other = director.createEffectGroup();
  assert.equal(first.hold(440), null);
  assert.equal(first.tone(440, 0.2), false);
  createArmaxAudio().sync(duel());
  assert.equal(director._context, null);

  const param = () => ({
    setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
    cancelScheduledValues() {}, setTargetAtTime() {},
  });
  const node = () => ({ connect(target) { this.target = target; }, disconnect() { this.target = null; } });
  director._context = {
    state: 'running', currentTime: 1,
    createOscillator: () => ({ ...node(), frequency: param(), start() {}, stop(at) { this.stopAt = at; } }),
    createGain: () => ({ ...node(), gain: param() }),
    async close() {},
  };
  director._effects = node();
  director._master = director._context.createGain();
  director._unlocked = true;
  const live = first.hold(220), independent = other.hold(440);
  assert.equal(first.tone(660, 0.1, { delay: 0.2 }), true);
  assert.equal(director.play('ui'), true);
  for (const voice of director._voices) assert.equal(voice.envelope.target, director._effects);
  first.stop();
  assert.equal(live.playing(), false);
  assert.equal(independent.playing(), true);
  assert.equal([...director._voices].filter((v) => v.released).length, 2);
  director.setVolume(0);
  assert.equal(independent.playing(), false);
  assert.equal(first.tone(440, 0.2), false);
  assert.equal(first.hold(220), null);
  director.setVolume(0.3);
  assert.equal(independent.playing(), false);
  for (let i = 0; i < 40; i++) first.hold(220);
  assert.equal(director._voices.size, 16);
  director.dispose();
  assert.equal(first.audible(), false);
  assert.equal(director._voices.size, 0);
});

test('entry, impact and guard have distinct cues without replay on hitstop, pause or a repeated sync', () => {
  for (const guard of [false, true]) {
    const { state, notes, step, sync } = fixture();
    assert.deepEqual(notes.map((n) => n.frequency), [110, 330]);
    state.players[1].x = state.players[0].x + 0.68;
    for (let i = 0; i < 6; i++) step(i ? {} : { attack: 'L' }, { guard });
    assert.ok(state.hitstop > 0);
    const before = structuredClone(state);
    sync();
    assert.deepEqual(state, before);
    pauseArmaxMatch(state);
    sync();
    pauseArmaxMatch(state, false);
    for (let i = 0; i < 25; i++) step();
    assert.deepEqual(notes.slice(2).map((n) => n.frequency), guard ? [880, 1320] : [180, 1080]);
  }
});

test('one conclusion per round, with a separate cue for the next round and no late sound after exit', () => {
  const { state, notes, step, sync, audio } = fixture();
  for (let i = 0; i < 2; i++) {
    state.roundFrames = 1;
    state.players[1].hp--;
    step();
    for (let j = 0; j < 10; j++) step();
    assert.deepEqual(notes.splice(0).map((n) => n.frequency), [110, 330, 330, 440, 660]);
    if (!i) {
      assert.equal(nextArmaxRound(state), true);
      sync();
    }
  }
  assert.equal(state.phase, 'match-over');
  audio.dispose();
  audio.sync(duel());
  assert.equal(notes.length, 0);
});

test('the connected beacon and probe sustain once, pause silently and follow the reconnection', () => {
  const { state, held, sync, step, action, notes, group, audio } = halek(1);
  assert.deepEqual(held(), [165, 880]);
  pauseArmaxMatch(state);
  sync();
  assert.deepEqual(held(), []);
  pauseArmaxMatch(state, false);
  sync();
  assert.deepEqual(held(), [165, 880]);
  group.enabled = false;
  step();
  assert.deepEqual(held(), []);
  group.enabled = true;
  step();
  assert.deepEqual(held(), [165, 880]);
  assert.equal(notes.filter((n) => n.frequency === 1320).length, 1);
  state.players[0].x = action.triage[1].x;
  while (action.frame <= action.startup + action.active) step();
  assert.deepEqual(held(), []);
  for (let i = 0; i < 200 && !held().length; i++) step({}, armaxCPUInput(state));
  assert.deepEqual(held(), [220, 880]);
  audio.reset();
  assert.deepEqual(held(), []);
});

test('breaking the active device stops the continuous signal and cancels its discharge', () => {
  for (const phase of [0, 1]) {
    const { step, notes, held, action } = halek(phase);
    assert.deepEqual(held(), phase ? [165, 880] : [165]);
    notes.length = 0;
    step({ attack: 'L', down: !phase });
    for (let i = 0; i < 55; i++) step();
    assert.equal(action.beaconBroken, true);
    assert.deepEqual(held(), []);
    assert.deepEqual(notes.map((n) => n.frequency), [760]);
  }
});

test('three warning pitches and their three discharges track the actual frames before ejection', () => {
  const { state, step, notes, held } = halek(2);
  const start = state.frame;
  state.players[0].x = -6;
  for (let i = 0; i < 90; i++) step();
  assert.deepEqual(held(), []);
  const cues = notes.slice(2);
  assert.deepEqual(cues.slice(0, 3).map((n) => [n.frame - start, n.frequency]), [[0, 440], [18, 554.37], [36, 659.26]]);
  assert.deepEqual(cues.filter((n) => n.options.to === 155).map((n) => [n.frame - start, n.frequency]),
    [[54, 880], [66, 1108.74], [78, 1318.52]]);
  assert.deepEqual(cues.slice(-2).map((n) => [n.frame - start, n.frequency]), [[82, 1100], [82, 690]]);
});

test('Iven alternates valve notes, ejects only on overheat and never repeats a cue through hitstop', () => {
  for (const [hp, expectedValves] of [[1350, []], [750, [294, 392]], [400, []]]) {
    const { step, sync, notes, state } = fixture(ARMAX_BOSSES[16]);
    const boss = state.players[1];
    boss.hp = hp;
    const ejections = [];
    for (let i = 0; i < 400; i++) {
      step({}, armaxCPUInput(state));
      sync();
      if (boss.action?.ejectionFrame === 1) ejections.push(state.frame);
    }
    const valves = notes.filter((n) => n.options.delay === 0.045);
    assert.deepEqual(valves.map((n) => n.frequency), expectedValves);
    const actual = notes.filter((n) => n.frequency === 730).map((n) => n.frame);
    assert.equal(actual.length, hp === 400 ? 2 : 1);
    assert.deepEqual(actual, ejections);
    assert.deepEqual(notes.filter((n) => n.frequency === 285).map((n) => n.frame), ejections);
  }
});

function teamFixture(mode) {
  const f = fixture(undefined, mode);
  f.notes.length = 0;
  f.state.players.forEach(p => { p.meter = 25; });
  return f;
}

test('simultaneous support calls answer only on arrival, with no replay after pause or hitstop', () => {
  const { state, notes, step, sync } = teamFixture('assist');
  step({ team: 'assist' }, { team: 'assist' });
  assert.deepEqual(notes.map(n => n.frequency), [523.25, 392]);
  pauseArmaxMatch(state);
  sync();
  pauseArmaxMatch(state, false);
  sync();
  state.hitstop = 4;
  for (let i = 0; i < 22; i++) { step(); sync(); }
  assert.deepEqual(notes.map(n => n.frame), [1, 1, 19, 19]);
  assert.deepEqual(notes.slice(2).map(n => n.frequency), [523.25 * 1.25, 490]);
});

test('a real interruption cancels the second note of a support call or voluntary tag', () => {
  for (const team of ['assist', 'tag']) {
    const { state, notes, step } = teamFixture(team);
    state.players[1].x = state.players[0].x + 0.7;
    step({ team }, { attack: 'H' });
    for (let i = 0; i < 42; i++) step();
    assert.equal(state.teams[0][team], null);
    assert.deepEqual(notes.map(n => n.frequency), [team === 'tag' ? 523.25 * 1.5 : 523.25, 180, 1080]);
  }
});

test('mirror tags descend on withdrawal and rise on actual transfer without reviving old contacts', () => {
  const { state, step, notes } = teamFixture('tag');
  step({ team: 'tag' }, { team: 'tag' });
  for (let i = 0; i < 16; i++) step();
  for (const { partner } of state.teams) Object.assign(partner, { effectFrames: 4, lastHit: 'hit' });
  step();
  assert.deepEqual(notes.map(n => [n.frame, n.frequency, n.options.to]), [
    [1, 523.25 * 1.5, 523.25], [1, 588, 392], [18, 523.25, 523.25 * 1.5], [18, 392, 588],
  ]);
});

test('a KO replacement has a separate low cue exactly once on the hitstop boundary', () => {
  const { state, notes, step, sync } = teamFixture('tag');
  const victim = state.players[1];
  Object.assign(victim, { hp: 1, shield: 0, shieldDelay: 60, x: state.players[0].x + 0.7 });
  step({ attack: 'L' });
  for (let i = 0; i < 6; i++) step();
  assert.ok(state.hitstop > 0);
  assert.equal(state.teams[1].tag.forced, true);
  for (let i = 0; i < 32; i++) { step(); sync(); }
  assert.deepEqual(notes.map(n => n.frequency), [196, 588]);
});

test('a real hit on the transfer step uses the arriving fighter’s shield for the impact', () => {
  const { state, notes, step } = teamFixture('tag');
  state.players[1].x = state.players[0].x + 0.7;
  Object.assign(state.players[0], { shield: 0, shieldDelay: 60 });
  step({ team: 'tag' });
  for (let i = 0; i < 11; i++) step();
  step({}, { attack: 'L' });
  for (let i = 0; i < 5; i++) step();
  assert.equal(state.teams[0].tag.frame, 18);
  assert.deepEqual(notes.filter(n => n.frame === 18).map(n => n.frequency), [523.25, 180, 1080]);
});

test('muted phases stay consumed on unmute, including forced replacements', () => {
  for (const team of ['assist', 'tag', 'forced']) {
    const { state, group, notes, sync, step } = teamFixture(team === 'assist' ? 'assist' : 'tag');
    group.enabled = false;
    if (team === 'forced') state.players[0].hp = 0;
    step(team === 'forced' ? {} : { team });
    for (let i = 0; i < 18; i++) step();
    group.enabled = true;
    sync();
    step();
    assert.deepEqual(notes, []);
  }
});
