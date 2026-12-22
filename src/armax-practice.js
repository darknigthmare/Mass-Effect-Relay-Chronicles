// Numpad notation is relative to the facing at the start of the motion.
// The direct buttons remain available for touch, keyboard and standard pads.
export function createMotionBuffer() {
  let changes = [],
    last = 5;
  function clear() {
    changes = [];
    last = 5;
  }
  function sample(input, facing, tick, kit) {
    const direction = (input.down ? 2 : 5) + Number(!!input.right) - Number(!!input.left);
    changes = changes.filter((step) => tick - step.tick <= 32);
    if (direction !== last) {
      last = direction;
      if (direction !== 5) changes.push({ direction, facing, tick });
    }
    if (input.attack !== 'S' || !changes.length || !kit) return input;
    const candidates = [kit.super, ...kit.specials]
      .map((move, i) => ({
        digits: move.input.slice(0, -1),
        attack: ['super', 'S', 'S2', 'S3', 'S4'][i],
      }))
      .sort((a, b) => b.digits.length - a.digits.length);
    for (const { digits, attack } of candidates) {
      const steps = changes.slice(-digits.length);
      const sign = steps[0].facing;
      const code = steps.map(({ direction: d }) => (sign > 0 ? d : d <= 3 ? 4 - d : 10 - d)).join('');
      if (code === digits && tick - steps.at(-1).tick <= 7 && tick - steps[0].tick <= digits.length * 6 + 3) {
        changes = [];
        return { ...input, attack, motionFacing: sign };
      }
    }
    changes = [];
    return input;
  }
  return { clear, sample };
}

// Store actual simulation inputs, not DOM events or references to mutable state.
// During capture the player controls the dummy. Playback loops until stopped.
export function createPracticeTape() {
  const frames = [];
  let mode = 'idle',
    cursor = 0;
  function stop() {
    mode = 'idle';
    cursor = 0;
  }
  return {
    get mode() {
      return mode;
    },
    get length() {
      return frames.length;
    },
    record() {
      frames.length = 0;
      mode = 'record';
      cursor = 0;
    },
    play() {
      if (frames.length) {
        mode = 'play';
        cursor = 0;
      }
    },
    stop,
    inputs(input, dummy) {
      if (mode === 'record') {
        frames.push({ ...input });
        if (frames.length === 300) stop();
        return [{}, input];
      }
      if (mode === 'play') {
        const opponent = frames[cursor];
        cursor = (cursor + 1) % frames.length;
        return [input, { ...opponent }];
      }
      return [input, dummy === 'idle' ? {} : { guard: true, down: dummy === 'low' }];
    },
  };
}

export function practiceLabel(player) {
  if (player.hitstun) return 'Impact · ' + player.hitstun;
  if (player.blockstun) return 'Garde · ' + player.blockstun;
  const a = player.action;
  if (!a) return player.guarding ? (player.guarding === 'low' ? 'Garde basse' : 'Garde haute') : 'Libre';
  const remaining = a.startup - a.frame;
  return (
    a.name +
    ' · ' +
    (remaining >= 0
      ? 'début ' + remaining
      : remaining + a.active >= 0
        ? 'actif ' + (remaining + a.active)
        : 'récup. ' + (remaining + a.active + a.recovery))
  );
}
