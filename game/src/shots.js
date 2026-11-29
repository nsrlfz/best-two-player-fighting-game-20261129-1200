// The screenshot scenes behind ?shot=title|fight|special|ko. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by the same CPU brain the title demo uses, so every frame is what
// a short game really looks like and the same seed always gives the same
// frame. The page paints the staged scene twice and sets window.__shotReady.
import { STEP } from './config.js';
import { cpuPad } from './input.js';
import { EVENT_HIT, EVENT_KO } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

function blankPad() {
  return { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
}

/** Step the world with both sides on CPU for `seconds`, or until `stop` says so. */
function spar(world, seconds, skillA, skillB, stop) {
  const rng = world.random;
  const limit = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < limit; i += 1) {
    const [a, b] = world.state.fighters;
    const pa = cpuPad(a, b, rng, skillA);
    const pb = cpuPad(b, a, rng, skillB);
    const events = world.step(SAMPLE, pa, pa, pb, pb);
    if (stop && stop(events, i)) return events;
  }
  return 0;
}

function startFight(world) {
  world.reset();
  world.state.phase = 'fight';
  world.state.phaseTime = 0;
  world.state.timer = 60;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * title: the demo fight behind the title card. fight: the first clean hit
 * of a CPU match, frozen on the spark. special: both bolts crossing
 * mid-arena. ko: a finished round, K.O. banner up, loser on the dock.
 */
export function stageShot(name, world) {
  if (name === 'fight') {
    startFight(world);
    let hitAt = -1;
    spar(world, 30, 0.85, 0.85, (events, i) => {
      if (events & EVENT_HIT) { hitAt = i; return true; }
      return false;
    });
    if (hitAt >= 0) {
      // Four more steps: the spark is still in the air, the pose still reads.
      spar(world, 4 * SAMPLE + 0.001, 0.85, 0.85);
    }
    return { screen: SCREEN_PLAY };
  }

  if (name === 'special') {
    startFight(world);
    const [a, b] = world.state.fighters;
    a.x = 380;
    b.x = 900;
    a.meter = 100;
    b.meter = 100;
    // Both fire on the same step; the bolts meet near the middle.
    const pa = blankPad(); pa.special = true;
    const pb = blankPad(); pb.special = true;
    world.step(SAMPLE, pa, pa, pb, pb);
    spar(world, 0.55, 0.85, 0.85);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'ko') {
    startFight(world);
    const [a, b] = world.state.fighters;
    b.hp = 6;
    a.meter = 60;
    // KORA presses the attack; NIM stands still and takes it.
    const idle = blankPad();
    const limit = Math.floor(20 / SAMPLE);
    for (let i = 0; i < limit; i += 1) {
      const pa = cpuPad(a, b, world.random, 0.95);
      const events = world.step(SAMPLE, pa, pa, idle, idle);
      if (events & EVENT_KO) break;
    }
    // Let the K.O. banner come up and the loser settle on the dock.
    spar(world, 1.4, 0.85, 0.85);
    return { screen: SCREEN_PLAY };
  }

  // title (and anything else): the demo fight behind the title card, kept
  // near the middle of the dock so the card stays composed.
  startFight(world);
  const [a, b] = world.state.fighters;
  a.x = 470;
  b.x = 810;
  spar(world, 1.5, 0.8, 0.8);
  return { screen: SCREEN_TITLE };
}
