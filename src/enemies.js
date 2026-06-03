import { TILE, GRAVITY, MAX_FALL } from './config.js';
import { moveAndCollide, isSolid } from './physics.js';
import { audio } from './audio.js';
import { buildBottleSprites, buildBoss } from './sprites.js';

const BOTTLES = buildBottleSprites();
const BOSS = buildBoss();

export class Bottle {
  constructor(x, y, kind = 'normal') {
    this.x = x; this.y = y;
    this.w = 22; this.h = 30;
    this.kind = kind;
    this.vx = (kind === 'drunk' ? 30 : 55) * (Math.random() < 0.5 ? -1 : 1);
    this.vy = 0;
    this.onGround = false;
    this.frame = 0; this.frameT = 0;
    this.alive = true;
    this.death = 0;
    this.dir = this.vx > 0 ? 1 : -1;
    this.hopT = 0;
    this.staggerT = 0;
    this.foamSprite = BOTTLES.foam;
  }

  update(dt, level, player) {
    if (!this.alive) {
      this.death -= dt;
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
      this.x += this.vx * dt;
      return;
    }

    const slowFactor = player.fx.slowmo > 0 ? 0.4 : 1;

    if (this.kind === 'hop') {
      this.hopT -= dt * slowFactor;
      if (this.onGround && this.hopT <= 0) {
        this.vy = -360;
        this.hopT = 1.0 + Math.random() * 0.3;
      }
    }

    if (this.kind === 'drunk') {
      this.staggerT -= dt * slowFactor;
      if (this.staggerT <= 0) {
        this.dir = Math.random() < 0.5 ? -1 : 1;
        this.vx = this.dir * (20 + Math.random() * 50);
        this.staggerT = 0.6 + Math.random() * 0.9;
      }
    } else if (this.kind === 'roll') {
      // accelerates downhill
      this.vx = this.dir * 130;
    } else {
      this.vx = this.dir * 55;
    }

    this.vy += GRAVITY * dt * slowFactor;
    if (this.vy > MAX_FALL) this.vy = MAX_FALL;

    // Apply slowmo to horizontal too
    this.x += this.vx * dt * slowFactor;
    this.y += this.vy * dt * slowFactor;

    // Manual collision in tiles (we don't want vx zeroed by moveAndCollide's
    // single-axis style, so do similar inline).
    const tilesInside = (rect) => {
      const x0 = Math.max(0, Math.floor(rect.x / TILE));
      const x1 = Math.min(level.width - 1, Math.floor((rect.x + rect.w - 0.01) / TILE));
      const y0 = Math.max(0, Math.floor(rect.y / TILE));
      const y1 = Math.min(level.height - 1, Math.floor((rect.y + rect.h - 0.01) / TILE));
      const out = [];
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) out.push({ x: xx, y: yy, id: level.grid[yy][xx] });
      return out;
    };

    // Vertical collision
    {
      const tiles = tilesInside(this);
      let landed = false;
      for (const t of tiles) {
        if (!isSolid(t.id)) continue;
        if (this.vy > 0) {
          this.y = t.y * TILE - this.h - 0.01;
          this.vy = 0;
          landed = true;
        } else if (this.vy < 0) {
          this.y = (t.y + 1) * TILE + 0.01;
          this.vy = 0;
        }
      }
      this.onGround = landed;
    }
    // Horizontal collision + edge detection
    {
      const tiles = tilesInside(this);
      let blocked = false;
      for (const t of tiles) {
        if (!isSolid(t.id)) continue;
        if (this.vx > 0) {
          this.x = t.x * TILE - this.w - 0.01;
          blocked = true;
        } else if (this.vx < 0) {
          this.x = (t.x + 1) * TILE + 0.01;
          blocked = true;
        }
      }
      if (blocked) this.dir = -this.dir;

      // Don't walk off ledges for the simple patrollers.
      if (this.kind === 'normal' && this.onGround) {
        const aheadX = this.x + (this.dir > 0 ? this.w + 2 : -2);
        const floorY = this.y + this.h + 4;
        const tx = Math.floor(aheadX / TILE);
        const ty = Math.floor(floorY / TILE);
        if (!isSolid(level.getTile(tx, ty))) {
          this.dir = -this.dir;
        }
      }
    }

    this.frameT += dt;
    if (this.frameT > 0.12) {
      this.frameT = 0;
      this.frame = (this.frame + 1) % 4;
    }

    // Out of world
    if (this.y > level.height * TILE + 100) {
      this.alive = false; this.death = 0;
    }
  }

  kill(direction = 0) {
    if (!this.alive) return;
    this.alive = false;
    this.death = 0.6;
    this.vy = -260;
    this.vx = direction * 200;
  }

  render(ctx, cam) {
    const sx = Math.round(this.x - cam.x - 3);
    const sy = Math.round(this.y - cam.y - 6);
    if (!this.alive) {
      // foam burst
      const t = Math.max(0, this.death);
      ctx.globalAlpha = t / 0.6;
      ctx.drawImage(this.foamSprite, sx, sy);
      ctx.globalAlpha = 1;
      return;
    }
    const set = this.kind === 'drunk' ? BOTTLES.drunk : this.kind === 'hop' || this.kind === 'roll' ? BOTTLES.angry : BOTTLES.normal;
    const img = set[this.frame];
    if (this.dir < 0) {
      ctx.save();
      ctx.translate(sx + img.width, sy);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    } else {
      ctx.drawImage(img, sx, sy);
    }
  }
}

// ---------- Boss: giant beer mug ----------
export class Boss {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.w = 110; this.h = 110;
    this.vx = 60;
    this.vy = 0;
    this.hp = 5;
    this.maxHp = 5;
    this.alive = true;
    this.attackT = 1.5;
    this.phase = 0;          // 0=walking, 1=jumping
    this.hurtT = 0;
    this.projectiles = [];   // beer-coaster projectiles
    this.foamSpills = [];
    this.death = 0;
  }

  hit() {
    if (this.hurtT > 0 || !this.alive) return false;
    this.hp--;
    this.hurtT = 0.6;
    audio.sfx('bossHit');
    if (this.hp <= 0) {
      this.alive = false;
      this.death = 2.0;
      audio.sfx('death');
    }
    return true;
  }

  update(dt, level, player) {
    if (!this.alive) {
      this.death -= dt;
      this.y += 60 * dt;
      return;
    }
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.attackT -= dt;

    // bounce between walls of the arena
    this.x += this.vx * dt;
    const minX = 2 * TILE;
    const maxX = (level.width - 2) * TILE - this.w;
    if (this.x < minX) { this.x = minX; this.vx = Math.abs(this.vx); }
    if (this.x > maxX) { this.x = maxX; this.vx = -Math.abs(this.vx); }

    // Gravity for occasional jumps
    if (this.phase === 1) {
      this.vy += 1200 * dt;
      this.y += this.vy * dt;
      const floorY = 11 * TILE - this.h;
      if (this.y >= floorY) {
        this.y = floorY;
        this.vy = 0;
        this.phase = 0;
        // foam splash on landing
        for (let i = 0; i < 6; i++) {
          this.foamSpills.push({
            x: this.x + this.w / 2 + (i - 3) * 20,
            y: this.y + this.h - 10,
            vx: (i - 3) * 90,
            vy: -200,
            life: 1.0,
          });
        }
      }
    }

    // Attack patterns
    if (this.attackT <= 0) {
      const choice = Math.random();
      if (choice < 0.45) {
        // throw two coasters at player
        const dx = player.x - this.x;
        const aim = dx > 0 ? 1 : -1;
        for (let i = 0; i < 2; i++) {
          this.projectiles.push({
            x: this.x + this.w / 2, y: this.y + 40,
            vx: aim * (240 + i * 60),
            vy: -120 - i * 20,
            life: 4, kind: 'coaster',
            spin: Math.random() * Math.PI * 2,
          });
        }
        this.attackT = 1.6;
      } else if (choice < 0.8) {
        // spit foam blobs
        for (let i = -2; i <= 2; i++) {
          this.projectiles.push({
            x: this.x + this.w / 2, y: this.y + 70,
            vx: i * 90, vy: -300 + Math.abs(i) * 40,
            life: 2.5, kind: 'foam',
          });
        }
        this.attackT = 2.0;
      } else {
        // jump
        this.phase = 1;
        this.vy = -680;
        this.attackT = 2.4;
      }
    }

    // update projectiles
    for (const p of this.projectiles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 700 * dt;
      p.life -= dt;
      if (p.spin != null) p.spin += dt * 14;
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0 && p.y < (level.height + 2) * TILE);

    for (const f of this.foamSpills) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 800 * dt;
      f.life -= dt;
    }
    this.foamSpills = this.foamSpills.filter((f) => f.life > 0);
  }

  hitsPlayer(player) {
    const pr = { x: player.x, y: player.y, w: player.w, h: player.h };
    if (this.alive) {
      if (player.x + player.w > this.x && player.x < this.x + this.w &&
          player.y + player.h > this.y && player.y < this.y + this.h) {
        return true;
      }
    }
    for (const p of this.projectiles) {
      const r = p.kind === 'coaster' ? 14 : 12;
      if (pr.x + pr.w > p.x - r && pr.x < p.x + r &&
          pr.y + pr.h > p.y - r && pr.y < p.y + r) {
        return true;
      }
    }
    return false;
  }

  // Returns true if the smoke ring hit and damaged us this call.
  hitBySmokeRing(sr) {
    if (!this.alive || this.hurtT > 0) return false;
    if (sr.x > this.x && sr.x < this.x + this.w &&
        sr.y > this.y && sr.y < this.y + this.h) {
      this.hit();
      return true;
    }
    return false;
  }

  render(ctx, cam) {
    const sx = Math.round(this.x - cam.x);
    const sy = Math.round(this.y - cam.y);
    if (!this.alive) {
      ctx.save();
      ctx.translate(sx + this.w / 2, sy + this.h / 2);
      ctx.rotate((2 - this.death) * 0.6);
      ctx.globalAlpha = Math.max(0, this.death / 2);
      ctx.drawImage(BOSS, -this.w / 2 - 6, -this.h / 2 - 6, this.w + 12, this.h + 12);
      ctx.restore();
      ctx.globalAlpha = 1;
      return;
    }
    if (this.hurtT > 0 && Math.floor(this.hurtT * 12) % 2 === 0) {
      // red tint
      ctx.save();
      ctx.filter = 'hue-rotate(-40deg) saturate(2.2)';
      ctx.drawImage(BOSS, sx - 6, sy - 6, this.w + 12, this.h + 12);
      ctx.restore();
    } else {
      ctx.drawImage(BOSS, sx - 6, sy - 6, this.w + 12, this.h + 12);
    }
    // HP bar
    const bw = 200;
    const px = (cam.viewW - bw) / 2;
    const py = 16;
    ctx.fillStyle = '#1a1208'; ctx.fillRect(px - 2, py - 2, bw + 4, 14);
    ctx.fillStyle = '#5a2010'; ctx.fillRect(px, py, bw, 10);
    ctx.fillStyle = '#d4453a'; ctx.fillRect(px, py, bw * (this.hp / this.maxHp), 10);

    // projectiles
    for (const p of this.projectiles) {
      const px2 = Math.round(p.x - cam.x);
      const py2 = Math.round(p.y - cam.y);
      if (p.kind === 'coaster') {
        ctx.save();
        ctx.translate(px2, py2);
        ctx.rotate(p.spin || 0);
        ctx.fillStyle = '#3a8a3a'; ctx.fillRect(-12, -12, 24, 24);
        ctx.fillStyle = '#f5e9c8'; ctx.fillRect(-8, -8, 16, 16);
        ctx.fillStyle = '#a3331f'; ctx.fillRect(-4, -2, 8, 4);
        ctx.restore();
      } else {
        ctx.fillStyle = '#f5e9c8';
        ctx.beginPath(); ctx.arc(px2, py2, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#dcd6c8';
        ctx.beginPath(); ctx.arc(px2 - 3, py2 - 2, 5, 0, Math.PI * 2); ctx.fill();
      }
    }

    // foam spills
    for (const f of this.foamSpills) {
      const alpha = Math.max(0, Math.min(1, f.life));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#f5e9c8';
      ctx.fillRect(Math.round(f.x - cam.x - 3), Math.round(f.y - cam.y - 3), 6, 6);
      ctx.globalAlpha = 1;
    }
  }
}
