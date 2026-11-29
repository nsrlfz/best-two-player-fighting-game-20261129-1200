// Ember & Tide — Sunset Dock Brawl: every number the game shares.
// A two-player fighting game: two fighters on one screen, health bars,
// moves with different reach, best-of-3 rounds, a timer, and a winner.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const GROUND_Y = 600;
export const ARENA = { left: 70, right: 1210 };
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const GRAVITY = 2400;
export const WALK_SPEED = 270;
export const JUMP_SPEED = 880;
export const FIGHTER_HALF_WIDTH = 40;
export const FIGHTER_HEIGHT = 208;

// Moves: each has a reach in pixels, damage, and its timing in frames at 60 fps.
// Jab is fast and short, kick reaches further and hits harder, the special
// throws a projectile across the whole arena but costs meter and is slow.
export const MOVES = {
  jab: { range: 78, damage: 5, startup: 4, active: 4, recovery: 10, knockback: 90, meterGain: 7, hitstop: 3, sound: 'jab' },
  kick: { range: 118, damage: 9, startup: 8, active: 5, recovery: 16, knockback: 220, meterGain: 10, hitstop: 5, sound: 'kick' },
  special: { range: 0, damage: 12, startup: 14, active: 2, recovery: 24, knockback: 260, meterGain: 0, meterCost: 50, hitstop: 6, sound: 'special' },
};
export const BLOCK_CHIP = 1;
export const PROJECTILE_SPEED = 560;
export const PROJECTILE_RADIUS = 16;

// The two fighters: original characters, drawn as vectors, never sprites.
export const FIGHTER_DEFS = [
  {
    key: 'kora',
    name: 'KORA',
    title: 'the Ember Brawler',
    skin: '#e8a06a',
    skinDark: '#b96a3a',
    cloth: '#e2482e',
    clothDark: '#8f1f12',
    accent: '#ffb03a',
    glow: '#ff7a1a',
    hair: '#ff5a1f',
    // Short, wide, heavy: a brawler's silhouette.
    build: { height: 208, shoulder: 68, hip: 56, head: 36, bulk: 1.15 },
    specialName: 'EMBER BOLT',
    specialColor: '#ff7a1a',
  },
  {
    key: 'nim',
    name: 'NIM',
    title: 'the Tide Striker',
    skin: '#7fb8c9',
    skinDark: '#4a7d8c',
    cloth: '#1f7fa8',
    clothDark: '#0d4a66',
    accent: '#4fe0c8',
    glow: '#35b6ff',
    hair: '#2fb7c9',
    // Tall, slim, long-limbed: a striker's silhouette.
    build: { height: 224, shoulder: 54, hip: 46, head: 33, bulk: 0.9 },
    specialName: 'TIDE BOLT',
    specialColor: '#35b6ff',
  },
];

export const SCREENS = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSED: 'paused',
  WIN: 'win',
};
