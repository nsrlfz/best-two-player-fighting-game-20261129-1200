// One fighter: position, health, meter, and a small state machine.
// States: idle, walk, jump, block, jab, kick, special, hit, ko.
// Attacks run on frame timers from config MOVES: startup, active, recovery.
import { ARENA, FIGHTER_HALF_WIDTH, GRAVITY, JUMP_SPEED, MOVES, WALK_SPEED } from './config.js';

export function createFighter(def, index) {
  return {
    def,
    index,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: index === 0 ? 1 : -1,
    hp: 100,
    meter: 0,
    state: 'idle',
    stateTime: 0,
    attack: null,
    attackHasHit: false,
    roundsWon: 0,
    walkPhase: 0,
    blockStun: 0,
    onGround: true,
  };
}

export function resetFighter(f, x, y) {
  f.x = x;
  f.y = y;
  f.vx = 0;
  f.vy = 0;
  f.hp = 100;
  f.meter = 0;
  f.state = 'idle';
  f.stateTime = 0;
  f.attack = null;
  f.attackHasHit = false;
  f.blockStun = 0;
  f.onGround = true;
  f.facing = f.index === 0 ? 1 : -1;
}

function isBusy(f) {
  return ['jab', 'kick', 'special', 'hit', 'ko'].includes(f.state);
}

/** Start an attack if the fighter is free and (for the special) can pay. */
export function tryAttack(f, moveId) {
  if (!f.onGround || isBusy(f) || f.state === 'block') return false;
  const move = MOVES[moveId];
  if (!move) return false;
  if (move.meterCost && f.meter < move.meterCost) return false;
  if (move.meterCost) f.meter -= move.meterCost;
  f.state = moveId;
  f.attack = moveId;
  f.attackHasHit = false;
  f.stateTime = 0;
  f.vx = 0;
  return true;
}

/** Apply a landed hit: damage, knockback, meter for both sides. Returns 'hit' or 'blocked'. */
export function applyHit(defender, move, attacker) {
  const blocking = defender.state === 'block' && defender.onGround;
  if (blocking) {
    defender.hp = Math.max(0, defender.hp - 1);
    defender.meter = Math.min(100, defender.meter + 4);
    defender.blockStun = 0.22;
    attacker.meter = Math.min(100, attacker.meter + 2);
    return 'blocked';
  }
  defender.hp = Math.max(0, defender.hp - move.damage);
  defender.meter = Math.min(100, defender.meter + 5);
  attacker.meter = Math.min(100, attacker.meter + move.meterGain);
  defender.vx = attacker.facing * move.knockback;
  if (defender.hp <= 0) {
    defender.state = 'ko';
    defender.stateTime = 0;
    defender.vx = attacker.facing * 320;
  } else {
    defender.state = 'hit';
    defender.stateTime = 0;
  }
  return 'hit';
}

function attackFrame(f) {
  if (!f.attack) return 0;
  return Math.floor(f.stateTime * 60);
}

export function attackIsActive(f) {
  if (!f.attack) return false;
  const move = MOVES[f.attack];
  const frame = attackFrame(f);
  return frame >= move.startup && frame < move.startup + move.active;
}

export function attackIsDone(f) {
  if (!f.attack) return true;
  const move = MOVES[f.attack];
  return attackFrame(f) >= move.startup + move.active + move.recovery;
}

/** Advance one fighter a fixed step. `pad` is this frame's held keys, `pressed` the fresh edges. */
export function updateFighter(f, foe, pad, pressed, dt) {
  f.stateTime += dt;
  if (f.state === 'ko') {
    f.x += f.vx * dt;
    f.vx *= 0.86;
    f.x = Math.max(ARENA.left, Math.min(ARENA.right, f.x));
    return;
  }

  // Face the foe whenever free.
  if (!isBusy(f)) f.facing = foe.x >= f.x ? 1 : -1;

  // Hit stun and block stun tick down on their own.
  if (f.state === 'hit') {
    f.x += f.vx * dt;
    f.vx *= 0.86;
    f.x = Math.max(ARENA.left, Math.min(ARENA.right, f.x));
    if (f.stateTime >= 0.28) { f.state = 'idle'; f.stateTime = 0; f.vx = 0; }
    return;
  }
  if (f.blockStun > 0) {
    f.blockStun -= dt;
    f.state = 'block';
    return;
  }

  // Attacks play out on their frame timers, then release.
  if (f.attack) {
    if (attackIsDone(f)) {
      f.attack = null;
      f.state = 'idle';
      f.stateTime = 0;
    }
    return;
  }

  // Fresh attack presses.
  if (pressed.special && tryAttack(f, 'special')) return;
  if (pressed.kick && tryAttack(f, 'kick')) return;
  if (pressed.jab && tryAttack(f, 'jab')) return;

  // Block: hold, rooted, facing the foe.
  if (pad.block && f.onGround) {
    f.state = 'block';
    f.vx = 0;
    return;
  }

  // Jump.
  if (pressed.jump && f.onGround) {
    f.vy = -JUMP_SPEED;
    f.onGround = false;
    f.state = 'jump';
    f.stateTime = 0;
  }

  // Walk.
  let move = 0;
  if (pad.left) move -= 1;
  if (pad.right) move += 1;
  if (!f.onGround) {
    // A little air control: a jump can still steer.
    f.vx = move * WALK_SPEED * 0.6;
  } else if (move !== 0) {
    f.vx = move * WALK_SPEED;
    f.state = 'walk';
    f.walkPhase += dt * 11;
  } else if (f.onGround) {
    f.vx = 0;
    f.state = 'idle';
  }

  // Gravity and the floor.
  if (!f.onGround) {
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y >= 0) {
      f.y = 0;
      f.vy = 0;
      f.onGround = true;
      f.state = 'idle';
      f.stateTime = 0;
    }
  }
  f.x += f.vx * dt;
  // The fighters cannot pass through each other or leave the dock.
  const minGap = FIGHTER_HALF_WIDTH * 2 + 6;
  if (Math.abs(f.x - foe.x) < minGap && f.y === 0 && foe.y === 0) {
    f.x = foe.x + (f.x < foe.x ? -minGap : minGap);
  }
  f.x = Math.max(ARENA.left, Math.min(ARENA.right, f.x));
}
