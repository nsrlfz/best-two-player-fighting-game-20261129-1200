// The match: two fighters, projectiles, hit sparks, a round timer, best of 3.
// Phases: intro (ROUND n, then FIGHT!) -> fight -> roundEnd (K.O. banner)
// -> matchEnd (winner screen). The world steps in fixed 1/60 s steps and
// reports events so the main loop can play sounds and announce them.
import { ARENA, FIGHTER_DEFS, FIGHTER_HALF_WIDTH, GROUND_Y, MOVES, PROJECTILE_RADIUS, PROJECTILE_SPEED, ROUND_TIME, ROUNDS_TO_WIN, STEP } from './config.js';
import { applyHit, attackIsActive, createFighter, resetFighter, updateFighter } from './fighter.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCKED = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_TIME_UP = 16;
export const EVENT_SPECIAL = 32;

export function createWorld(random) {
  const state = {
    fighters: [createFighter(FIGHTER_DEFS[0], 0), createFighter(FIGHTER_DEFS[1], 1)],
    projectiles: [],
    particles: [],
    round: 1,
    timer: ROUND_TIME,
    phase: 'intro',
    phaseTime: 0,
    winner: null,
    roundWinner: null,
    hitstop: 0,
    shake: 0,
    time: 0,
  };
  const world = { state, random, reset, step };
  reset();
  return world;

  function reset() {
    state.round = 1;
    state.timer = ROUND_TIME;
    state.phase = 'intro';
    state.phaseTime = 0;
    state.winner = null;
    state.roundWinner = null;
    state.projectiles = [];
    state.particles = [];
    state.hitstop = 0;
    state.shake = 0;
    state.time = 0;
    for (const f of state.fighters) {
      f.roundsWon = 0;
      resetFighter(f, f.index === 0 ? 420 : 860, 0);
    }
  }

  function startRound() {
    state.timer = ROUND_TIME;
    state.phase = 'intro';
    state.phaseTime = 0;
    state.roundWinner = null;
    state.projectiles = [];
    for (const f of state.fighters) resetFighter(f, f.index === 0 ? 420 : 860, 0);
  }

  function spark(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 60,
        life: 0, maxLife: 0.28 + random() * 0.22, kind: 'spark', color,
      });
    }
  }

  function dust(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        x: x + (random() - 0.5) * 40, y, vx: (random() - 0.5) * 120, vy: -random() * 90,
        life: 0, maxLife: 0.4 + random() * 0.25, kind: 'dust', color: '#c9a37e',
      });
    }
  }

  function burst(x, y, color) {
    spark(x, y, color, 22, 420);
    state.particles.push({ x, y, vx: 0, vy: 0, life: 0, maxLife: 0.3, kind: 'ring', color });
  }

  function step(dt, p1, p1Pressed, p2, p2Pressed) {
    let events = 0;
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);

    // Hit-stop freezes the fighters for a beat so hits land on screen.
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      updateParticles(dt);
      return events;
    }

    if (state.phase === 'intro') {
      state.phaseTime += dt;
      if (state.phaseTime >= 2.0) {
        state.phase = 'fight';
        state.phaseTime = 0;
        events |= EVENT_ROUND;
      }
      updateParticles(dt);
      return events;
    }

    if (state.phase === 'roundEnd') {
      state.phaseTime += dt;
      updateParticles(dt);
      if (state.phaseTime >= 2.2) {
        if (state.winner) {
          state.phase = 'matchEnd';
          state.phaseTime = 0;
        } else {
          state.round += 1;
          startRound();
        }
      }
      return events;
    }

    if (state.phase === 'matchEnd') {
      state.phaseTime += dt;
      updateParticles(dt);
      return events;
    }

    // --- fight phase ---
    state.phaseTime += dt;
    state.timer -= dt;
    if (state.timer <= 0) {
      state.timer = 0;
      events |= EVENT_TIME_UP;
      endRoundByTime();
      return events;
    }

    const [a, b] = state.fighters;
    updateFighter(a, b, p1, p1Pressed, dt);
    updateFighter(b, a, p2, p2Pressed, dt);
    resolveAttacks(a, b);
    resolveAttacks(b, a);
    updateProjectiles(dt);
    updateParticles(dt);
    return events;

    function resolveAttacks(attacker, defender) {
      if (!attacker.attack || attacker.attackHasHit) return;
      if (!attackIsActive(attacker)) return;
      const move = MOVES[attacker.attack];
      if (attacker.attack === 'special') {
        // The special fires on its active frame: a bolt leaves the hands.
        state.projectiles.push({
          x: attacker.x + attacker.facing * 55,
          y: GROUND_Y - 105,
          vx: attacker.facing * PROJECTILE_SPEED,
          owner: attacker.index,
          color: attacker.def.specialColor,
          damage: move.damage,
          radius: PROJECTILE_RADIUS,
        });
        burst(attacker.x + attacker.facing * 60, GROUND_Y - 105, attacker.def.specialColor);
        attacker.attackHasHit = true;
        events |= EVENT_SPECIAL;
        return;
      }
      const reach = attacker.x + attacker.facing * (FIGHTER_HALF_WIDTH + move.range);
      const inFront = defender.x * attacker.facing >= attacker.x * attacker.facing - 10;
      const close = Math.abs(defender.x - attacker.x) <= FIGHTER_HALF_WIDTH + move.range + 10;
      const vertical = Math.abs(defender.y - attacker.y) < 120;
      if (inFront && close && vertical && defender.state !== 'ko') {
        attacker.attackHasHit = true;
        const result = applyHit(defender, move, attacker);
        const hx = defender.x - defender.facing * 30;
        const hy = GROUND_Y - 110 + defender.y;
        if (result === 'blocked') {
          spark(hx, hy, '#9fd8ff', 8, 260);
          state.hitstop = 0.05;
          events |= EVENT_BLOCKED;
        } else {
          spark(hx, hy, '#ffd23a', 22, 520);
          dust(defender.x, GROUND_Y, 4);
          state.hitstop = move.hitstop / 60;
          state.shake = 0.5;
          events |= EVENT_HIT;
          if (defender.hp <= 0) {
            events |= EVENT_KO;
            endRound(attacker);
          }
        }
      }
    }

    function updateProjectiles(dt) {
      const [f0, f1] = state.fighters;
      for (let i = state.projectiles.length - 1; i >= 0; i -= 1) {
        const p = state.projectiles[i];
        p.x += p.vx * dt;
        // Bolts clash and cancel each other out.
        let clashed = false;
        for (let j = state.projectiles.length - 1; j >= 0; j -= 1) {
          if (j === i) continue;
          const q = state.projectiles[j];
          if (q.owner !== p.owner && Math.abs(q.x - p.x) < 30) {
            burst((p.x + q.x) / 2, p.y, '#ffffff');
            state.projectiles.splice(Math.max(i, j), 1);
            state.projectiles.splice(Math.min(i, j), 1);
            clashed = true;
            break;
          }
        }
        if (clashed) continue;
        const target = p.owner === 0 ? f1 : f0;
        const hit = Math.abs(p.x - target.x) < FIGHTER_HALF_WIDTH + 8 && Math.abs((GROUND_Y - 105) - (GROUND_Y + target.y - 105)) < 130 && target.state !== 'ko';
        if (hit) {
          const result = applyHit(target, { damage: p.damage, knockback: 240, meterGain: 10, hitstop: 5 }, state.fighters[p.owner]);
          burst(p.x, p.y, p.color);
          state.hitstop = 0.08;
          state.shake = 0.5;
          events |= result === 'blocked' ? EVENT_BLOCKED : EVENT_HIT;
          if (target.hp <= 0) {
            events |= EVENT_KO;
            endRound(state.fighters[p.owner]);
          }
          state.projectiles.splice(i, 1);
          continue;
        }
        if (p.x < ARENA.left - 40 || p.x > ARENA.right + 40) state.projectiles.splice(i, 1);
      }
    }

    function updateParticles(dt) {
      for (let i = state.particles.length - 1; i >= 0; i -= 1) {
        const p = state.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) { state.particles.splice(i, 1); continue; }
        if (p.kind === 'spark' || p.kind === 'dust') {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += p.kind === 'spark' ? 300 * dt : -40 * dt;
        }
      }
    }

    function endRoundByTime() {
      const [f0, f1] = state.fighters;
      const winner = f0.hp === f1.hp ? null : f0.hp > f1.hp ? f0 : f1;
      if (winner) {
        winner.roundsWon += 1;
        state.roundWinner = winner;
        if (winner.roundsWon >= ROUNDS_TO_WIN) state.winner = winner;
      }
      state.phase = 'roundEnd';
      state.phaseTime = 0;
    }

    function endRound(winner) {
      winner.roundsWon += 1;
      state.roundWinner = winner;
      if (winner.roundsWon >= ROUNDS_TO_WIN) state.winner = winner;
      state.phase = 'roundEnd';
      state.phaseTime = 0;
    }
  }
}
