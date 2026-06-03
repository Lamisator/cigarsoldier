// Global tunables. Tile size drives the whole grid.
export const TILE = 32;
export const GRAVITY = 1500;        // px/s^2
export const MAX_FALL = 900;
export const VIEW_W = 960;
export const VIEW_H = 540;

export const PLAYER = {
  W: 22,
  H: 36,
  RUN_ACCEL: 1500,
  RUN_MAX: 240,
  RUN_FRICTION: 1400,
  AIR_FRICTION: 350,
  JUMP_VY: -540,
  JUMP_HOLD_BOOST: -900,    // extra accel applied while jump held
  JUMP_HOLD_TIME: 0.18,
  COYOTE: 0.10,
  JUMP_BUFFER: 0.12,
  INVULN_AFTER_HIT: 1.4,
};

export const COLORS = {
  sky: ['#87b4d6', '#cae4f0'],
  world1: { sky: ['#7eb9dd', '#dbe9f2'], ground: '#5b3a1e', grass: '#3b8a3a', accent: '#7ab84a' },
  world2: { sky: ['#3a3340', '#615466'], ground: '#3b2820', grass: '#5a4030', accent: '#a8552a' },
  world3: { sky: ['#ffd082', '#ffa05a'], ground: '#8c4a18', grass: '#c97a2a', accent: '#f7c63a' },
};
