import { TILE } from './config.js';
import { isDestructible } from './physics.js';
import { buildTiles, buildBackground } from './sprites.js';

const TILE_CACHE = new Map();
const BG_CACHE = new Map();

export function getTileSprites(theme) {
  if (!TILE_CACHE.has(theme)) TILE_CACHE.set(theme, buildTiles(theme));
  return TILE_CACHE.get(theme);
}
export function getBackground(theme) {
  if (!BG_CACHE.has(theme)) BG_CACHE.set(theme, buildBackground(theme));
  return BG_CACHE.get(theme);
}

export class Level {
  constructor(def) {
    this.def = def;
    this.theme = def.theme;
    this.width = def.width;
    this.height = def.height;
    // Mutable copy of tiles so we can break destructibles.
    this.grid = def.grid.map((row) => row.slice());
    this.spawn = def.spawn;
    this.exit = def.exit;
    this.checkpoints = def.checkpoints || [];
    this.entities = (def.entities || []).map((e) => ({ ...e }));
    this.pickups = (def.pickups || []).map((p) => ({ ...p }));
    this.hint = def.hint || '';
    this.title = def.title || '';
    this.bossLevel = !!def.boss;
    this.musicTrack = def.musicTrack || 'world1';
    this.tileSprites = getTileSprites(this.theme);
    this.bgLayers = getBackground(this.theme);
    this.pixelWidth = this.width * TILE;
    this.pixelHeight = this.height * TILE;
    this.conveyorTime = 0;
    this.particles = [];
    this.tileEffects = [];
  }

  getTile(x, y) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
    return this.grid[y][x];
  }
  setTile(x, y, id) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.grid[y][x] = id;
  }
  destroyTile(x, y) {
    if (isDestructible(this.getTile(x, y))) {
      this.setTile(x, y, 0);
      for (let i = 0; i < 8; i++) {
        this.particles.push({
          x: x * TILE + TILE / 2,
          y: y * TILE + TILE / 2,
          vx: (Math.random() - 0.5) * 200,
          vy: -200 - Math.random() * 200,
          life: 0.6,
          color: '#caa42a',
        });
      }
      return true;
    }
    return false;
  }

  update(dt) {
    this.conveyorTime += dt;
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 800 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const e of this.tileEffects) e.t -= dt;
    this.tileEffects = this.tileEffects.filter((e) => e.t > 0);
  }

  addParticle(p) { this.particles.push(p); }

  render(ctx, cam) {
    // Background layers
    for (const layer of this.bgLayers) {
      const lw = layer.canvas.width;
      const lh = layer.canvas.height;
      const off = -cam.x * layer.factor;
      const startX = ((off % lw) + lw) % lw - lw;
      const y = Math.max(0, cam.viewH - lh);
      for (let dx = startX; dx < cam.viewW; dx += lw) {
        ctx.drawImage(layer.canvas, dx, y);
      }
    }

    // Tiles
    const x0 = Math.max(0, Math.floor(cam.x / TILE));
    const x1 = Math.min(this.width - 1, Math.ceil((cam.x + cam.viewW) / TILE));
    const y0 = Math.max(0, Math.floor(cam.y / TILE));
    const y1 = Math.min(this.height - 1, Math.ceil((cam.y + cam.viewH) / TILE));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const id = this.grid[y][x];
        if (!id) continue;
        const spr = this.tileSprites[id];
        if (!spr) continue;
        const sx = Math.round(x * TILE - cam.x);
        const sy = Math.round(y * TILE - cam.y);
        if (id === 6 || id === 7) {
          const dir = id === 6 ? 1 : -1;
          const off = ((this.conveyorTime * 40 * dir) % TILE + TILE) % TILE;
          ctx.drawImage(spr, sx - off, sy);
          ctx.drawImage(spr, sx + TILE - off, sy);
          continue;
        }
        ctx.drawImage(spr, sx, sy);
      }
    }

    // Particles
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      const alpha = Math.max(0, Math.min(1, p.life / 0.6));
      ctx.globalAlpha = alpha;
      ctx.fillRect(Math.round(p.x - cam.x - 2), Math.round(p.y - cam.y - 2), 4, 4);
    }
    ctx.globalAlpha = 1;
  }
}

// ---------- Level builder ----------

// Build an empty grid filled with id 0.
function emptyGrid(w, h) {
  const grid = new Array(h);
  for (let y = 0; y < h; y++) grid[y] = new Array(w).fill(0);
  return grid;
}

// In-place: fill rect [x0..x1] × [y0..y1] (inclusive) with id.
function rect(grid, x0, y0, x1, y1, id) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (y >= 0 && y < grid.length && x >= 0 && x < grid[0].length) grid[y][x] = id;
  }
}

function row(grid, y, x0, x1, id) { rect(grid, x0, y, x1, y, id); }
function col(grid, x, y0, y1, id) { rect(grid, x, y0, x, y1, id); }

// Helpers for build-time entity / pickup placement (tile coords -> px).
const enemy = (type, tx, ty) => ({ type, x: tx * TILE, y: ty * TILE });
const pickup = (type, tx, ty, extra = {}) => ({
  type, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, ...extra,
});

// Convenience: ground block (grass tile on top, dirt below to floor).
function ground(grid, x0, x1, topY, floorY = grid.length - 1) {
  row(grid, topY, x0, x1, 2);                    // grass
  rect(grid, x0, topY + 1, x1, floorY, 1);       // dirt
}

// ---------- World 1-1: Schwarzwald ----------
function buildWorld1_1() {
  const W = 110, H = 15;
  const grid = emptyGrid(W, H);
  // Floor segments with gaps
  ground(grid, 0, 14, 11);
  ground(grid, 17, 28, 11);
  ground(grid, 32, 50, 11);
  ground(grid, 54, 68, 11);
  ground(grid, 72, 84, 11);
  ground(grid, 88, W - 1, 11);

  // Platforms
  row(grid, 8, 22, 25, 3);
  row(grid, 7, 36, 39, 3);
  row(grid, 6, 42, 45, 3);    // upper
  row(grid, 9, 58, 61, 3);
  row(grid, 7, 74, 77, 3);
  row(grid, 8, 90, 93, 3);

  // Destructible bricks (hidden cigar)
  row(grid, 7, 44, 46, 5);

  // Decoration
  grid[10][20] = 9; grid[10][33] = 9; grid[10][66] = 9; grid[10][95] = 9;

  return {
    theme: 'world1',
    title: '1-1  Schwarzwald',
    musicTrack: 'world1',
    width: W, height: H, grid,
    spawn: { x: 64, y: 200 },
    exit: { x: (W - 4) * TILE, y: 11 * TILE - 40 },
    checkpoints: [{ x: 50 * TILE, y: 10 * TILE }],
    entities: [
      enemy('bottle', 20, 10),
      enemy('bottle', 38, 10),
      enemy('bottle-hop', 48, 10),
      enemy('bottle', 60, 9),
      enemy('bottle', 78, 10),
      enemy('bottle-hop', 95, 10),
    ],
    pickups: [
      pickup('coin', 6, 10),
      pickup('coin', 8, 10),
      pickup('coin', 22, 7), pickup('coin', 24, 7),
      pickup('helmet', 38, 6),
      pickup('cigar', 45, 6, { hidden: true }),
      pickup('coin', 58, 8), pickup('coin', 60, 8),
      pickup('boots', 74, 6),
      pickup('coffee', 90, 7),
      pickup('coin', 96, 10), pickup('coin', 98, 10),
      pickup('medkit', 100, 10),
    ],
  };
}

// ---------- World 1-2 ----------
function buildWorld1_2() {
  const W = 105, H = 15;
  const grid = emptyGrid(W, H);
  ground(grid, 0, 10, 11);
  ground(grid, 14, 26, 11);
  ground(grid, 30, 42, 11);
  ground(grid, 46, 60, 11);
  ground(grid, 64, 78, 11);
  ground(grid, 82, W - 1, 11);

  row(grid, 7, 18, 21, 3);
  row(grid, 8, 34, 37, 3);
  row(grid, 6, 50, 53, 3);
  row(grid, 9, 66, 69, 3);
  row(grid, 7, 88, 91, 3);

  // Destructible bricks
  row(grid, 8, 38, 41, 5);

  return {
    theme: 'world1',
    title: '1-2  Hill & Hollow',
    musicTrack: 'world1',
    width: W, height: H, grid,
    spawn: { x: 64, y: 200 },
    exit: { x: (W - 4) * TILE, y: 11 * TILE - 40 },
    checkpoints: [{ x: 46 * TILE, y: 10 * TILE }],
    entities: [
      enemy('bottle-hop', 16, 10),
      enemy('bottle', 32, 10),
      enemy('bottle-drunk', 48, 10),
      enemy('bottle', 66, 10),
      enemy('bottle-hop', 84, 10),
      enemy('bottle-roll', 95, 10),
    ],
    pickups: [
      pickup('shield', 18, 5),
      pickup('coin', 30, 10), pickup('coin', 32, 10),
      pickup('cigar', 40, 7, { hidden: true }),
      pickup('coin', 50, 5), pickup('coin', 52, 5),
      pickup('grenade', 66, 8),
      pickup('coffee', 88, 5),
      pickup('magnet', 95, 10),
      pickup('medkit', 100, 10),
    ],
  };
}

// ---------- World 2-1: Brauerei ----------
function buildWorld2_1() {
  const W = 110, H = 15;
  const grid = emptyGrid(W, H);
  ground(grid, 0, 12, 11);
  ground(grid, 16, 30, 11);
  ground(grid, 34, 52, 11);
  ground(grid, 56, 72, 11);
  ground(grid, 76, 92, 11);
  ground(grid, 96, W - 1, 11);

  // Conveyors
  row(grid, 11, 18, 23, 6);   // right
  row(grid, 11, 38, 43, 6);
  row(grid, 11, 60, 65, 7);   // left
  row(grid, 11, 78, 83, 6);

  // Spike pits
  grid[11][32] = 8; grid[11][33] = 8;
  grid[11][54] = 8;
  grid[11][94] = 8; grid[11][95] = 8;

  // Bricks
  row(grid, 8, 26, 28, 4);
  row(grid, 7, 46, 49, 4);
  row(grid, 6, 66, 69, 5);   // destructible

  // Platforms
  row(grid, 7, 22, 25, 3);
  row(grid, 5, 38, 41, 3);
  row(grid, 8, 80, 83, 3);

  return {
    theme: 'world2',
    title: '2-1  Brauerei',
    musicTrack: 'world2',
    width: W, height: H, grid,
    spawn: { x: 64, y: 200 },
    exit: { x: (W - 4) * TILE, y: 11 * TILE - 40 },
    checkpoints: [{ x: 50 * TILE, y: 10 * TILE }],
    entities: [
      enemy('bottle', 18, 10),
      enemy('bottle-roll', 36, 10),
      enemy('bottle-hop', 48, 10),
      enemy('bottle', 60, 10),
      enemy('bottle-drunk', 80, 10),
      enemy('bottle', 96, 10),
    ],
    pickups: [
      pickup('coin', 6, 10), pickup('coin', 8, 10),
      pickup('boots', 22, 6),
      pickup('coffee', 38, 4),
      pickup('cigar', 68, 5, { hidden: true }),
      pickup('shield', 80, 7),
      pickup('grenade', 88, 10),
      pickup('slowmo', 96, 10),
      pickup('medkit', 100, 10),
    ],
  };
}

// ---------- World 2-2: Deep Cellar ----------
function buildWorld2_2() {
  const W = 105, H = 15;
  const grid = emptyGrid(W, H);
  ground(grid, 0, 12, 11);
  ground(grid, 14, 30, 11);
  ground(grid, 32, 52, 11);
  ground(grid, 56, 76, 11);
  ground(grid, 80, W - 1, 11);

  // Spike pits
  grid[11][20] = 8; grid[11][21] = 8;
  grid[11][62] = 8;

  // Bricks
  rect(grid, 26, 7, 28, 8, 4);
  rect(grid, 44, 6, 46, 6, 5);  // destructible (above)
  rect(grid, 64, 6, 66, 6, 4);
  rect(grid, 82, 6, 84, 6, 5);

  // Conveyor in cellar
  row(grid, 11, 36, 43, 7);  // left
  row(grid, 11, 68, 73, 6);  // right

  // Platforms
  row(grid, 8, 18, 21, 3);
  row(grid, 7, 36, 39, 3);
  row(grid, 5, 50, 53, 3);
  row(grid, 9, 64, 67, 3);
  row(grid, 7, 84, 87, 3);

  return {
    theme: 'world2',
    title: '2-2  Deep Cellar',
    musicTrack: 'world2',
    width: W, height: H, grid,
    spawn: { x: 64, y: 200 },
    exit: { x: (W - 4) * TILE, y: 11 * TILE - 40 },
    checkpoints: [{ x: 50 * TILE, y: 10 * TILE }],
    entities: [
      enemy('bottle', 18, 10),
      enemy('bottle-hop', 28, 10),
      enemy('bottle-roll', 42, 10),
      enemy('bottle', 58, 10),
      enemy('bottle-hop', 72, 10),
      enemy('bottle-drunk', 84, 10),
      enemy('bottle', 96, 10),
    ],
    pickups: [
      pickup('coin', 6, 10),
      pickup('cigar', 45, 5, { hidden: true }),
      pickup('helmet', 38, 9),
      pickup('shield', 50, 4),
      pickup('grenade', 60, 9),
      pickup('slowmo', 72, 9),
      pickup('magnet', 86, 5),
      pickup('coin', 96, 10),
      pickup('medkit', 100, 10),
    ],
  };
}

// ---------- World 3-1: Oktoberfest ----------
function buildWorld3_1() {
  const W = 110, H = 15;
  const grid = emptyGrid(W, H);
  ground(grid, 0, 14, 11);
  ground(grid, 18, 32, 11);
  ground(grid, 36, 54, 11);
  ground(grid, 58, 76, 11);
  ground(grid, 80, 94, 11);
  ground(grid, 98, W - 1, 11);

  // Carousel-style stacked platforms
  row(grid, 8, 22, 25, 3);
  row(grid, 6, 40, 43, 3);
  row(grid, 7, 60, 63, 3);
  row(grid, 5, 80, 83, 3);
  row(grid, 8, 96, 99, 3);

  // Bricks
  rect(grid, 28, 7, 30, 8, 4);
  rect(grid, 46, 6, 49, 6, 5);  // destructible
  rect(grid, 68, 7, 71, 7, 4);
  rect(grid, 88, 6, 91, 6, 5);

  return {
    theme: 'world3',
    title: '3-1  Oktoberfest',
    musicTrack: 'world3',
    width: W, height: H, grid,
    spawn: { x: 64, y: 200 },
    exit: { x: (W - 4) * TILE, y: 11 * TILE - 40 },
    checkpoints: [{ x: 56 * TILE, y: 10 * TILE }],
    entities: [
      enemy('bottle-hop', 14, 10),
      enemy('bottle-drunk', 26, 10),
      enemy('bottle', 40, 10),
      enemy('bottle-roll', 50, 10),
      enemy('bottle-hop', 64, 10),
      enemy('bottle-drunk', 80, 10),
      enemy('bottle', 92, 10),
      enemy('bottle-hop', 100, 10),
    ],
    pickups: [
      pickup('coin', 8, 10), pickup('coin', 10, 10), pickup('coin', 12, 10),
      pickup('boots', 40, 5),
      pickup('cigar', 47, 5, { hidden: true }),
      pickup('shield', 60, 6),
      pickup('grenade', 72, 10),
      pickup('coffee', 80, 4),
      pickup('slowmo', 92, 10),
      pickup('magnet', 100, 10),
      pickup('medkit', 104, 10),
    ],
  };
}

// ---------- World 3-2: Boss arena ----------
function buildBossArena() {
  const W = 50, H = 15;
  const grid = emptyGrid(W, H);
  ground(grid, 0, W - 1, 11);
  // side platforms
  row(grid, 7, 6, 9, 3);
  row(grid, 7, 40, 43, 3);
  row(grid, 5, 22, 27, 3);

  return {
    theme: 'world3',
    title: '3-2  The Giant Mug',
    musicTrack: 'boss',
    boss: true,
    width: W, height: H, grid,
    spawn: { x: 64, y: 200 },
    exit: { x: (W - 4) * TILE, y: 11 * TILE - 40 },
    checkpoints: [],
    entities: [{ type: 'boss', x: 30 * TILE, y: 11 * TILE - 110 }],
    pickups: [
      pickup('cigar', 4, 10),
      pickup('medkit', 7, 10),
      pickup('grenade', 10, 10),
      pickup('cigar', 44, 10),
      pickup('shield', 38, 10),
    ],
  };
}

export const LEVELS = [
  buildWorld1_1(),
  buildWorld1_2(),
  buildWorld2_1(),
  buildWorld2_2(),
  buildWorld3_1(),
  buildBossArena(),
];
