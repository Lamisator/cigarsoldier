import { PLAYER, GRAVITY, MAX_FALL, TILE } from './config.js';
import { Actions, input } from './input.js';
import { moveAndCollide, isHazard, isConveyor } from './physics.js';
import { audio } from './audio.js';
import { buildPlayerSprites, buildSmokeRing } from './sprites.js';

const SPRITES = buildPlayerSprites();
const SMOKE = buildSmokeRing();

export class Player {
  constructor(x, y) {
    this.w = PLAYER.W;
    this.h = PLAYER.H;
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.onGround = false;
    this.facing = 1;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.jumpHoldT = 0;
    this.jumping = false;
    this.lives = 3;
    this.maxLives = 5;
    this.invuln = 0;
    this.runFrame = 0;
    this.runT = 0;
    this.score = 0;
    this.combo = 1;
    this.comboT = 0;
    this.checkpoint = { x, y };
    this.spawn = { x, y };
    this.deathT = 0;
    this.alive = true;
    this.grenades = 0;
    this.smokeRings = [];

    // Powerup timers (seconds).
    this.fx = {
      cigar: 0,
      boots: 0,
      coffee: 0,
      shield: 0,
      magnet: 0,
      slowmo: 0,
      drunken: 0,
    };
    this.extraHits = 0;        // from helmet powerup
    this.bottlesTouchedRecently = 0;
    this._lastTouchT = 0;
  }

  hasCigar() { return this.fx.cigar > 0; }

  setCheckpoint(cx, cy) {
    this.checkpoint = { x: cx, y: cy };
  }

  respawn() {
    this.x = this.checkpoint.x;
    this.y = this.checkpoint.y;
    this.vx = 0; this.vy = 0;
    this.invuln = PLAYER.INVULN_AFTER_HIT;
    this.alive = true;
    this.deathT = 0;
  }

  applyPickup(type) {
    switch (type) {
      case 'cigar': this.fx.cigar = 10; audio.sfx('cigar'); break;
      case 'helmet': this.extraHits = Math.max(this.extraHits, 1); audio.sfx('pickup'); break;
      case 'boots': this.fx.boots = 15; audio.sfx('pickup'); break;
      case 'coffee': this.fx.coffee = 12; audio.sfx('pickup'); break;
      case 'shield': this.fx.shield = 8; audio.sfx('pickup'); break;
      case 'magnet': this.fx.magnet = 20; audio.sfx('pickup'); break;
      case 'medkit':
        if (this.lives < this.maxLives) this.lives++;
        audio.sfx('pickup');
        break;
      case 'slowmo': this.fx.slowmo = 10; audio.sfx('pickup'); break;
      case 'grenade': this.grenades = Math.min(3, this.grenades + 1); audio.sfx('pickup'); break;
      case 'coin':
        this.score += 100 * this.combo;
        audio.sfx('coin');
        break;
    }
  }

  hit(audioOn = true) {
    if (this.invuln > 0 || !this.alive) return false;
    if (this.fx.shield > 0) {
      this.fx.shield = 0;
      this.invuln = PLAYER.INVULN_AFTER_HIT;
      if (audioOn) audio.sfx('hit');
      return false;
    }
    if (this.extraHits > 0) {
      this.extraHits--;
      this.invuln = PLAYER.INVULN_AFTER_HIT;
      if (audioOn) audio.sfx('hit');
      return false;
    }
    if (this.fx.cigar > 0) {
      // Cigar = full invulnerability; treat as no-hit but flash.
      this.invuln = 0.5;
      return false;
    }
    this.lives--;
    this.alive = false;
    this.deathT = 1.0;
    this.vy = -380; this.vx = 0;
    if (audioOn) audio.sfx('death');
    return true;
  }

  bounceFromStomp() {
    this.vy = -380;
    this.jumping = false;
    this.jumpHoldT = 0;
  }

  update(dt, level) {
    // tick powerup timers
    for (const k of Object.keys(this.fx)) if (this.fx[k] > 0) this.fx[k] = Math.max(0, this.fx[k] - dt);
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 1;
    }

    if (!this.alive) {
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
      this.deathT -= dt;
      return;
    }

    this.invuln = Math.max(0, this.invuln - dt);

    // Horizontal input
    let ax = 0;
    const leftKey = input.isDown(Actions.LEFT);
    const rightKey = input.isDown(Actions.RIGHT);
    const drunken = this.fx.drunken > 0;
    if (leftKey && !rightKey) ax = drunken ? +1 : -1;
    if (rightKey && !leftKey) ax = drunken ? -1 : +1;

    const speedMul = this.fx.coffee > 0 ? 1.55 : 1;
    const maxV = PLAYER.RUN_MAX * speedMul;
    if (ax !== 0) {
      this.vx += ax * PLAYER.RUN_ACCEL * dt;
      this.vx = Math.max(-maxV, Math.min(maxV, this.vx));
      this.facing = ax > 0 ? 1 : -1;
    } else {
      const fric = this.onGround ? PLAYER.RUN_FRICTION : PLAYER.AIR_FRICTION;
      if (this.vx > 0) this.vx = Math.max(0, this.vx - fric * dt);
      else if (this.vx < 0) this.vx = Math.min(0, this.vx + fric * dt);
    }

    // Jump
    if (this.onGround) this.coyote = PLAYER.COYOTE;
    else this.coyote = Math.max(0, this.coyote - dt);

    if (input.pressed(Actions.JUMP)) this.jumpBuffer = PLAYER.JUMP_BUFFER;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    const jumpVy = this.fx.boots > 0 ? PLAYER.JUMP_VY * 1.4 : PLAYER.JUMP_VY;
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = jumpVy;
      this.jumping = true;
      this.jumpHoldT = PLAYER.JUMP_HOLD_TIME;
      this.coyote = 0;
      this.jumpBuffer = 0;
      audio.sfx('jump');
    }
    // Double jump (boots only).
    if (this.fx.boots > 0 && input.pressed(Actions.JUMP) && this.coyote <= 0 && !this._doubleJumped && !this.onGround) {
      this.vy = jumpVy * 0.9;
      this._doubleJumped = true;
      audio.sfx('doublejump');
    }
    if (this.onGround) this._doubleJumped = false;

    if (this.jumping && input.isDown(Actions.JUMP) && this.jumpHoldT > 0) {
      this.vy += PLAYER.JUMP_HOLD_BOOST * dt;
      this.jumpHoldT -= dt;
    } else {
      this.jumping = false;
      this.jumpHoldT = 0;
    }

    // Smoke ring attack
    if (this.fx.cigar > 0 && input.pressed(Actions.ATTACK)) {
      this.smokeRings.push({
        x: this.x + this.w / 2,
        y: this.y + this.h / 2 - 6,
        vx: this.facing * 360,
        life: 1.2,
        r: 14,
      });
      audio.sfx('smokering');
    }
    for (const sr of this.smokeRings) {
      sr.x += sr.vx * dt;
      sr.life -= dt;
      sr.r += 18 * dt;
    }
    this.smokeRings = this.smokeRings.filter((s) => s.life > 0);

    // Grenade
    if (this.grenades > 0 && input.pressed(Actions.GRENADE)) {
      this.grenades--;
      level.entities.push({
        type: 'grenade',
        x: this.x + this.w / 2,
        y: this.y + this.h / 2,
        vx: this.facing * 380,
        vy: -260,
        fuse: 1.2,
        radius: 90,
      });
      audio.sfx('jump');
    }

    // Gravity
    this.vy += GRAVITY * dt;
    if (this.vy > MAX_FALL) this.vy = MAX_FALL;

    // Move
    const beforeOnGround = this.onGround;
    const collide = moveAndCollide(this, dt, level);
    this.onGround = collide.hitGround;

    if (this.onGround && !beforeOnGround && this.vy === 0) {
      audio.sfx('land');
    }

    // Out of bounds = death
    if (this.y > level.height * TILE + 200) {
      this.lives--;
      this.alive = false;
      this.deathT = 0.3;
      audio.sfx('death');
    }

    // Hazard tile damage
    const cx = Math.floor((this.x + this.w / 2) / TILE);
    const cy = Math.floor((this.y + this.h) / TILE);
    if (isHazard(level.getTile(cx, cy))) this.hit();

    // Conveyors push
    const undery = Math.floor((this.y + this.h + 1) / TILE);
    const underx = Math.floor((this.x + this.w / 2) / TILE);
    const tileBelow = level.getTile(underx, undery);
    if (isConveyor(tileBelow) && this.onGround) {
      const push = tileBelow === 6 ? 70 : -70;
      this.x += push * dt;
    }

    // Animations
    if (this.onGround && Math.abs(this.vx) > 5) {
      this.runT += dt * (Math.abs(this.vx) / PLAYER.RUN_MAX) * 10;
      this.runFrame = Math.floor(this.runT) % 4;
    } else {
      this.runT = 0; this.runFrame = 0;
    }

    // Smoke trail when cigar active
    if (this.fx.cigar > 0 && Math.random() < 0.5) {
      level.addParticle({
        x: this.x + this.w / 2 + (Math.random() - 0.5) * 10,
        y: this.y + 4 + Math.random() * 4,
        vx: (Math.random() - 0.5) * 30,
        vy: -20 - Math.random() * 30,
        life: 0.6,
        color: 'rgba(220,214,200,0.7)',
      });
    }
  }

  render(ctx, cam) {
    if (!this.alive) {
      const sx = Math.round(this.x - cam.x);
      const sy = Math.round(this.y - cam.y);
      ctx.save();
      ctx.translate(sx + this.w / 2, sy + this.h / 2);
      ctx.rotate((1 - this.deathT) * Math.PI * 1.4);
      ctx.drawImage(SPRITES.idleR, -16, -24);
      ctx.restore();
      return;
    }
    // Blink during invuln.
    if (this.invuln > 0 && Math.floor(this.invuln * 10) % 2 === 0) return;

    let img;
    if (this.fx.cigar > 0) img = this.facing > 0 ? SPRITES.cigarR : SPRITES.cigarL;
    else if (!this.onGround) img = this.facing > 0 ? SPRITES.jumpR : SPRITES.jumpL;
    else if (Math.abs(this.vx) > 5) img = (this.facing > 0 ? SPRITES.runR : SPRITES.runL)[this.runFrame];
    else img = this.facing > 0 ? SPRITES.idleR : SPRITES.idleL;

    const sx = Math.round(this.x - cam.x - 5);
    const sy = Math.round(this.y - cam.y - 12);
    ctx.drawImage(img, sx, sy);

    // Helmet overlay
    if (this.extraHits > 0) {
      ctx.fillStyle = '#5a6a40';
      ctx.fillRect(sx + 8, sy + 2, 16, 4);
      ctx.fillStyle = '#384226';
      ctx.fillRect(sx + 7, sy + 3, 2, 4);
      ctx.fillRect(sx + 23, sy + 3, 2, 4);
    }

    // Shield bubble
    if (this.fx.shield > 0) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#7ab84a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx + 16, sy + 24, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#7ab84a';
      ctx.fill();
      ctx.restore();
    }

    // Smoke ring projectiles
    for (const sr of this.smokeRings) {
      const alpha = Math.min(1, sr.life / 0.6);
      ctx.globalAlpha = alpha;
      ctx.drawImage(SMOKE, Math.round(sr.x - cam.x - 10), Math.round(sr.y - cam.y - 10));
      ctx.globalAlpha = 1;
    }
  }
}
