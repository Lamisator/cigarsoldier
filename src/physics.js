import { TILE } from './config.js';

// AABB rectangle helpers.
export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Resolve an entity's movement against the level's solid tiles, axis at a time.
// `entity` needs { x, y, w, h, vx, vy }. Calls `onHit({axis, side, tile})` for
// each blocked move. Returns { hitGround: bool, hitCeil: bool, hitWall: bool }.
export function moveAndCollide(entity, dt, level, onHit) {
  const dx = entity.vx * dt;
  const dy = entity.vy * dt;
  const res = { hitGround: false, hitCeil: false, hitWall: false };

  entity.x += dx;
  if (level) {
    const tiles = tilesIntersecting(entity, level);
    for (const t of tiles) {
      if (!isSolid(t.id)) continue;
      if (dx > 0) {
        entity.x = t.x * TILE - entity.w - 0.01;
        entity.vx = 0;
        res.hitWall = true;
        onHit && onHit({ axis: 'x', side: 'right', tile: t });
      } else if (dx < 0) {
        entity.x = (t.x + 1) * TILE + 0.01;
        entity.vx = 0;
        res.hitWall = true;
        onHit && onHit({ axis: 'x', side: 'left', tile: t });
      }
    }
  }

  entity.y += dy;
  if (level) {
    const tiles = tilesIntersecting(entity, level);
    for (const t of tiles) {
      if (!isSolid(t.id)) continue;
      // Platform-only (one-way) tiles: allow passing upwards.
      if (isPlatform(t.id)) {
        if (dy <= 0) continue;
        // Only catch if the entity was previously above the tile.
        const prevBottom = entity.y - dy + entity.h;
        if (prevBottom > t.y * TILE + 4) continue;
      }
      if (dy > 0) {
        entity.y = t.y * TILE - entity.h - 0.01;
        entity.vy = 0;
        res.hitGround = true;
        onHit && onHit({ axis: 'y', side: 'bottom', tile: t });
      } else if (dy < 0) {
        entity.y = (t.y + 1) * TILE + 0.01;
        entity.vy = 0;
        res.hitCeil = true;
        onHit && onHit({ axis: 'y', side: 'top', tile: t });
      }
    }
  }
  return res;
}

export function tilesIntersecting(rect, level) {
  const x0 = Math.max(0, Math.floor(rect.x / TILE));
  const x1 = Math.min(level.width - 1, Math.floor((rect.x + rect.w - 0.01) / TILE));
  const y0 = Math.max(0, Math.floor(rect.y / TILE));
  const y1 = Math.min(level.height - 1, Math.floor((rect.y + rect.h - 0.01) / TILE));
  const result = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      result.push({ x, y, id: level.getTile(x, y) });
    }
  }
  return result;
}

// Tile id table:
// 0 empty
// 1 solid ground
// 2 grass-top solid
// 3 one-way platform
// 4 brick
// 5 destructible brick (grenade)
// 6 conveyor right
// 7 conveyor left
// 8 hazard (instant damage)
// 9 decoration (non-solid)
export function isSolid(id) { return id === 1 || id === 2 || id === 3 || id === 4 || id === 5 || id === 6 || id === 7; }
export function isPlatform(id) { return id === 3; }
export function isDestructible(id) { return id === 5; }
export function isConveyor(id) { return id === 6 || id === 7; }
export function isHazard(id) { return id === 8; }
