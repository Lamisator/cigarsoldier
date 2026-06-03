import { buildPowerupSprites } from './sprites.js';
import { audio } from './audio.js';

const SPRITES = buildPowerupSprites();

export const POWERUP_INFO = {
  cigar: { label: 'CIGAR', sprite: SPRITES.cigar, duration: 10, color: '#ff7a2a' },
  helmet: { label: 'HELMET', sprite: SPRITES.helmet, color: '#5a6a40' },
  boots: { label: 'BOOTS', sprite: SPRITES.boots, duration: 15, color: '#caa42a' },
  coffee: { label: 'COFFEE', sprite: SPRITES.coffee, duration: 12, color: '#a3331f' },
  shield: { label: 'SHIELD', sprite: SPRITES.shield, duration: 8, color: '#7ab84a' },
  magnet: { label: 'MAGNET', sprite: SPRITES.magnet, duration: 20, color: '#d4453a' },
  medkit: { label: '+LIFE', sprite: SPRITES.medkit, color: '#d4453a' },
  slowmo: { label: 'SLOW-MO', sprite: SPRITES.slowmo, duration: 10, color: '#3a8a3a' },
  grenade: { label: 'GRENADE', sprite: SPRITES.grenade, color: '#5a6a40' },
  coin: { label: 'COIN', sprite: SPRITES.coin },
  checkpoint: { label: 'CHECKPOINT', sprite: SPRITES.checkpoint },
};

// Pickup entity in the world.
export class Pickup {
  constructor(def) {
    this.type = def.type;
    this.x = def.x; this.y = def.y;
    this.w = 22; this.h = 22;
    if (this.type === 'checkpoint') { this.w = 24; this.h = 48; }
    this.taken = false;
    this.bobT = Math.random() * Math.PI * 2;
    this.hidden = !!def.hidden;
    this.spawnedFromBlock = false;
  }

  update(dt, player) {
    this.bobT += dt * 4;
    if (this.taken) return;

    // Magnet attraction
    if (player.fx.magnet > 0 && !this.hidden && this.type !== 'checkpoint') {
      const dx = (player.x + player.w / 2) - this.x;
      const dy = (player.y + player.h / 2) - this.y;
      const d = Math.hypot(dx, dy);
      if (d < 180) {
        const speed = 360;
        this.x += (dx / d) * speed * dt;
        this.y += (dy / d) * speed * dt;
      }
    }
  }

  render(ctx, cam) {
    if (this.taken) return;
    if (this.hidden) return; // hidden until block is broken
    const info = POWERUP_INFO[this.type];
    if (!info) return;
    const bob = Math.sin(this.bobT) * 3;
    const sx = Math.round(this.x - info.sprite.width / 2 - cam.x);
    const sy = Math.round(this.y - info.sprite.height / 2 - cam.y + bob);

    // glow
    if (this.type === 'cigar') {
      ctx.save();
      ctx.globalAlpha = 0.4 + Math.sin(this.bobT * 2) * 0.2;
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath();
      ctx.arc(this.x - cam.x, this.y - cam.y + bob, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.drawImage(info.sprite, sx, sy);
  }
}
