// Keyboard input for two players on one keyboard, plus a CPU autopilot so
// one player can fight the computer, the title screen can demo itself, and
// the screenshot scenes can play a real match without a human.
//
// P1: A/D move, W jump, S block, F jab, G kick, H special.
// P2: arrows move/jump/block, , jab, . kick, / special (numpad 1/2/3 too).
// Enter/Space confirm, P pause, C toggles CPU for P2, M mute.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_TOGGLE_CPU = 4;
export const ACTION_MUTE = 8;

const P1_KEYS = {
  left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], block: ['KeyS'],
  jab: ['KeyF'], kick: ['KeyG'], special: ['KeyH'],
};
const P2_KEYS = {
  left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], block: ['ArrowDown'],
  jab: ['Comma', 'Numpad1'], kick: ['Period', 'Numpad2'], special: ['Slash', 'Numpad3'],
};

function blankPad() {
  return { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
}

export function createInput() {
  const held = new Set();
  const pressed = new Set();
  let actions = 0;
  let cpuP2 = false;

  function keyMatches(code, map) {
    for (const name of Object.keys(map)) if (map[name].includes(code)) return name;
    return null;
  }

  function onKeyDown(event) {
    if (event.repeat) { event.preventDefault(); return; }
    const code = event.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) event.preventDefault();
    held.add(code);
    pressed.add(code);
    if (code === 'Enter' || code === 'Space') actions |= ACTION_CONFIRM;
    if (code === 'KeyP') actions |= ACTION_PAUSE;
    if (code === 'KeyC') actions |= ACTION_TOGGLE_CPU;
    if (code === 'KeyM') actions |= ACTION_MUTE;
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function padFrom(map) {
    const pad = blankPad();
    for (const name of Object.keys(map)) {
      for (const code of map[name]) if (held.has(code)) { pad[name] = true; break; }
    }
    return pad;
  }

  function pressedPad(map) {
    const pad = blankPad();
    for (const name of Object.keys(map)) {
      for (const code of map[name]) if (pressed.has(code)) { pad[name] = true; break; }
    }
    return pad;
  }

  return {
    get cpuP2() { return cpuP2; },
    toggleCpu() { cpuP2 = !cpuP2; return cpuP2; },
    setCpu(value) { cpuP2 = value; },
    // Held + newly-pressed state for both players this frame. Pressed edges
    // are consumed here, so an attack fires exactly once per key press.
    read() {
      const p1 = padFrom(P1_KEYS);
      const p1Pressed = pressedPad(P1_KEYS);
      const p2 = cpuP2 ? null : padFrom(P2_KEYS);
      const p2Pressed = cpuP2 ? null : pressedPad(P2_KEYS);
      pressed.clear();
      return { p1, p1Pressed, p2, p2Pressed };
    },
    takeActions() {
      const value = actions;
      actions = 0;
      return value;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}

/**
 * The CPU brain: reads the world, returns a pad for one side. It walks into
 * range, picks the move whose reach fits the gap, blocks sometimes when the
 * foe winds up, jumps out of corners, and fires its special when the meter
 * is full and the foe is far. `skill` 0..1 tunes how often it does the
 * smart thing instead of wandering; the seeded rng keeps it deterministic.
 */
export function cpuPad(me, foe, rng, skill) {
  const pad = blankPad();
  if (!me || !foe || me.hp <= 0) return pad;
  const dist = Math.abs(foe.x - me.x);
  // Screen-space direction toward the foe: facing flips, so never use
  // facing-space here, or the walker drifts to one wall.
  const toward = foe.x > me.x ? 1 : -1;
  const decide = rng();
  if (decide < skill) {
    if (foe.state === 'special' && foe.stateTime < 0.25 && dist < 420 && rng() < 0.6) {
      pad.block = true;
      return pad;
    }
    if (foe.state === 'kick' && foe.stateTime < 0.12 && dist < 150 && rng() < 0.5) {
      pad.block = true;
      return pad;
    }
    // Fire the special when the meter can pay for it; a full meter fires
    // eagerly. Brawls keep the fighters close, so the range bar is low.
    if (me.meter >= 50 && dist > 120 && rng() < (me.meter >= 100 ? 0.7 : 0.45)) {
      pad.special = true;
      return pad;
    }
    if (dist > 118) {
      // Walk toward the foe in screen space.
      pad.left = toward < 0;
      pad.right = toward > 0;
      if (dist > 520 && rng() < 0.08) pad.jump = true;
    } else if (dist > 78) {
      pad.left = toward < 0;
      pad.right = toward > 0;
      if (rng() < 0.45) pad.kick = true;
    } else if (rng() < 0.6) {
      pad.jab = rng() < 0.6;
      pad.kick = !pad.jab && rng() < 0.5;
    }
    if ((me.x < 140 || me.x > 1140) && rng() < 0.3) pad.jump = true;
  } else {
    if (rng() < 0.3) { pad.left = rng() < 0.5; pad.right = !pad.left; }
    if (rng() < 0.05) pad.jump = true;
    if (rng() < 0.05) pad.block = true;
  }
  return pad;
}
