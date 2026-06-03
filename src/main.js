import { TILE, VIEW_W, VIEW_H, GRAVITY } from './config.js';
import { Actions, input } from './input.js';
import { audio } from './audio.js';
import { Level, LEVELS } from './level.js';
import { Player } from './player.js';
import { Bottle, Boss } from './enemies.js';
import { Pickup } from './powerups.js';
import { rectsOverlap, isDestructible } from './physics.js';
import {
  setHudVisible, updateHud, resetComboBanner,
  renderGameOver, renderWin,
} from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// ---------- Game state ----------
const GameState = { TITLE: 0, PLAYING: 1, PAUSED: 2, GAMEOVER: 3, WIN: 4, TRANSITION: 5 };

const state = {
  current: GameState.TITLE,
  levelIdx: 0,
  level: null,
  player: null,
  bottles: [],
  boss: null,
  pickups: [],
  cam: { x: 0, y: 0, viewW: VIEW_W, viewH: VIEW_H },
  transitionT: 0,
  shake: 0,
  toast: { text: '', t: 0 },
};

// ---------- Toast helper ----------
function toast(text, dur = 2.5) {
  state.toast.text = text;
  state.toast.t = dur;
}

// ---------- Level lifecycle ----------
function loadLevel(idx) {
  state.levelIdx = idx;
  const def = LEVELS[idx];
  state.level = new Level(def);

  if (!state.player) {
    state.player = new Player(def.spawn.x, def.spawn.y);
  } else {
    // Preserve lives, score and powerups across level boundaries.
    state.player.x = def.spawn.x;
    state.player.y = def.spawn.y;
    state.player.vx = 0; state.player.vy = 0;
    state.player.checkpoint = { x: def.spawn.x, y: def.spawn.y };
    state.player.invuln = 0.5;
    state.player.smokeRings = [];
  }

  state.bottles = [];
  state.pickups = [];
  state.boss = null;

  for (const e of state.level.entities) {
    if (e.type === 'bottle') state.bottles.push(new Bottle(e.x, e.y, 'normal'));
    else if (e.type === 'bottle-hop') state.bottles.push(new Bottle(e.x, e.y, 'hop'));
    else if (e.type === 'bottle-drunk') state.bottles.push(new Bottle(e.x, e.y, 'drunk'));
    else if (e.type === 'bottle-roll') state.bottles.push(new Bottle(e.x, e.y, 'roll'));
    else if (e.type === 'boss') state.boss = new Boss(e.x, e.y);
  }
  for (const p of state.level.pickups) state.pickups.push(new Pickup(p));

  audio.playMusic(def.musicTrack);
  toast(def.title || '');
  // Hint follows the title.
  if (def.hint) setTimeout(() => toast(def.hint, 3), 1800);
  resetComboBanner();
}

function nextLevel() {
  if (state.levelIdx + 1 < LEVELS.length) {
    state.transitionT = 0.6;
    state.current = GameState.TRANSITION;
  } else {
    win();
  }
}

function win() {
  state.current = GameState.WIN;
  document.getElementById('win-screen').classList.remove('hidden');
  setHudVisible(false);
  renderWin(state.player.score);
  audio.sfx('win');
  audio.stopMusic();
}

function gameOver() {
  state.current = GameState.GAMEOVER;
  document.getElementById('gameover-screen').classList.remove('hidden');
  setHudVisible(false);
  renderGameOver(state.player.score);
  audio.stopMusic();
}

// ---------- Main entry / buttons ----------
function startGame() {
  audio.init();
  audio.resume();
  state.player = null;
  loadLevel(0);
  state.current = GameState.PLAYING;
  document.getElementById('title-screen').classList.add('hidden');
  document.getElementById('gameover-screen').classList.add('hidden');
  document.getElementById('win-screen').classList.add('hidden');
  setHudVisible(true);
  if ('ontouchstart' in window) {
    document.getElementById('touch-controls').classList.remove('hidden');
    document.getElementById('touch-controls').classList.add('during-play');
  }
}

document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-retry').addEventListener('click', startGame);
document.getElementById('btn-replay').addEventListener('click', startGame);
document.getElementById('btn-resume').addEventListener('click', () => {
  document.getElementById('pause-screen').classList.add('hidden');
  state.current = GameState.PLAYING;
  audio.resume();
});
document.getElementById('btn-restart').addEventListener('click', startGame);
document.getElementById('btn-mute').addEventListener('click', () => {
  const muted = audio.toggleMute();
  document.getElementById('btn-mute').textContent = muted ? '♪ UNMUTE' : '♪ MUTE';
});

// Allow Enter on title screen to start.
window.addEventListener('keydown', (e) => {
  if (state.current === GameState.TITLE && (e.code === 'Enter' || e.code === 'Space')) {
    startGame();
  }
});

// ---------- Frame loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  input.beginFrame();

  if (state.current === GameState.PLAYING) {
    update(dt);
  } else if (state.current === GameState.TRANSITION) {
    state.transitionT -= dt;
    if (state.transitionT <= 0) {
      loadLevel(state.levelIdx + 1);
      state.current = GameState.PLAYING;
    }
  } else if (state.current === GameState.PAUSED) {
    // nothing
  }

  // Pause toggle
  if (input.pressed(Actions.PAUSE) && (state.current === GameState.PLAYING || state.current === GameState.PAUSED)) {
    if (state.current === GameState.PLAYING) {
      state.current = GameState.PAUSED;
      document.getElementById('pause-screen').classList.remove('hidden');
      audio.sfx('pause');
    } else {
      state.current = GameState.PLAYING;
      document.getElementById('pause-screen').classList.add('hidden');
    }
  }

  render();

  if (state.current === GameState.PLAYING || state.current === GameState.TRANSITION) {
    updateHud(state.player, state.levelIdx, LEVELS.length, state.level && state.level.title);
  }

  requestAnimationFrame(frame);
}

// ---------- Update ----------
function update(dt) {
  const lvl = state.level;
  const p = state.player;

  p.update(dt, lvl);
  lvl.update(dt);

  // Checkpoint at spawn
  if (lvl.checkpoints) {
    for (const cp of lvl.checkpoints) {
      const dx = Math.abs(p.x - cp.x);
      const dy = Math.abs(p.y - cp.y);
      if (dx < 40 && dy < 60) p.setCheckpoint(cp.x, cp.y);
    }
  }

  // Pickups
  for (const pu of state.pickups) {
    pu.update(dt, p);
    if (pu.taken) continue;
    if (pu.hidden) continue;
    const r = { x: pu.x - 14, y: pu.y - 14, w: 28, h: 28 };
    if (rectsOverlap({ x: p.x, y: p.y, w: p.w, h: p.h }, r)) {
      pu.taken = true;
      p.applyPickup(pu.type);
      if (pu.type === 'cigar') {
        toast('CIGAR! 10s smoking power.', 1.6);
        state.shake = 0.2;
      }
    }
  }

  // Reveal hidden cigars when destructible blocks are broken nearby
  for (const pu of state.pickups) {
    if (!pu.hidden || pu.taken) continue;
    const tx = Math.floor(pu.x / TILE);
    const ty = Math.floor(pu.y / TILE);
    // Check all 9 neighboring tiles for missing destructible
    let blockedByBrick = false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (isDestructible(lvl.getTile(tx + dx, ty + dy))) blockedByBrick = true;
      }
    }
    if (!blockedByBrick) pu.hidden = false;
  }

  // Bottles
  for (const b of state.bottles) {
    b.update(dt, lvl, p);
    if (!b.alive) continue;
    if (rectsOverlap({ x: p.x, y: p.y, w: p.w, h: p.h }, b)) {
      // Stomp if player coming down from above.
      const playerBottom = p.y + p.h;
      const playerPrevBottom = playerBottom - p.vy * dt;
      if (p.vy > 80 && playerPrevBottom <= b.y + 6) {
        b.kill(p.facing);
        p.bounceFromStomp();
        p.score += 200 * p.combo;
        p.combo = Math.min(9, p.combo + 1);
        p.comboT = 3;
        audio.sfx('stomp');
        if (p.combo >= 3) audio.sfx('combo');
      } else {
        if (p.hit()) {
          state.shake = 0.4;
          if (p.lives <= 0) { gameOver(); return; }
        }
      }
    }
  }
  state.bottles = state.bottles.filter((b) => b.alive || b.death > 0);

  // Smoke rings vs bottles & boss
  for (const sr of p.smokeRings) {
    for (const b of state.bottles) {
      if (!b.alive) continue;
      if (sr.x > b.x - 14 && sr.x < b.x + b.w + 14 &&
          sr.y > b.y - 14 && sr.y < b.y + b.h + 14) {
        b.kill(Math.sign(sr.vx));
        sr.life = 0;
        p.score += 250 * p.combo;
        p.combo = Math.min(9, p.combo + 1);
        p.comboT = 3;
        audio.sfx('bottleSmash');
      }
    }
    if (state.boss && state.boss.hitBySmokeRing(sr)) {
      sr.life = 0;
      p.score += 500;
      state.shake = 0.3;
    }
  }

  // Grenades (level.entities are recycled for this)
  for (let i = lvl.entities.length - 1; i >= 0; i--) {
    const e = lvl.entities[i];
    if (e.type !== 'grenade') continue;
    e.vy += GRAVITY * dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    // bounce on ground
    const tx = Math.floor(e.x / TILE);
    const ty = Math.floor((e.y + 8) / TILE);
    if (lvl.getTile(tx, ty) > 0) {
      e.y = ty * TILE - 8;
      e.vy = -Math.abs(e.vy) * 0.4;
      e.vx *= 0.6;
    }
    e.fuse -= dt;
    if (e.fuse <= 0) {
      audio.sfx('grenade');
      state.shake = 0.6;
      // Particles
      for (let k = 0; k < 30; k++) {
        lvl.addParticle({
          x: e.x, y: e.y,
          vx: (Math.random() - 0.5) * 600,
          vy: (Math.random() - 0.5) * 600,
          life: 0.8,
          color: ['#ff7a2a', '#ffd84a', '#caa42a'][k % 3],
        });
      }
      // Damage in radius: destructible bricks + bottles + boss
      const r2 = e.radius * e.radius;
      const tx0 = Math.max(0, Math.floor((e.x - e.radius) / TILE));
      const tx1 = Math.min(lvl.width - 1, Math.floor((e.x + e.radius) / TILE));
      const ty0 = Math.max(0, Math.floor((e.y - e.radius) / TILE));
      const ty1 = Math.min(lvl.height - 1, Math.floor((e.y + e.radius) / TILE));
      for (let ty2 = ty0; ty2 <= ty1; ty2++) {
        for (let tx2 = tx0; tx2 <= tx1; tx2++) {
          const cx = tx2 * TILE + TILE / 2;
          const cy = ty2 * TILE + TILE / 2;
          const dd = (cx - e.x) ** 2 + (cy - e.y) ** 2;
          if (dd < r2) lvl.destroyTile(tx2, ty2);
        }
      }
      for (const b of state.bottles) {
        if (!b.alive) continue;
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        const dd = (cx - e.x) ** 2 + (cy - e.y) ** 2;
        if (dd < r2) {
          b.kill(Math.sign(cx - e.x));
          p.score += 300;
        }
      }
      if (state.boss) {
        const cx = state.boss.x + state.boss.w / 2;
        const cy = state.boss.y + state.boss.h / 2;
        const dd = (cx - e.x) ** 2 + (cy - e.y) ** 2;
        if (dd < r2 * 1.5) state.boss.hit();
      }
      lvl.entities.splice(i, 1);
    }
  }

  // Boss
  if (state.boss) {
    state.boss.update(dt, lvl, p);
    if (state.boss.alive && state.boss.hitsPlayer(p)) {
      if (p.hit()) {
        state.shake = 0.5;
        if (p.lives <= 0) { gameOver(); return; }
      }
    }
    if (!state.boss.alive && state.boss.death <= 0) {
      // Win the game
      win();
      return;
    }
  }

  // Death cycle
  if (!p.alive && p.deathT <= 0) {
    if (p.lives <= 0) { gameOver(); return; }
    p.respawn();
    state.shake = 0;
  }

  // Reached exit?
  if (lvl.exit && !state.boss) {
    const dx = Math.abs(p.x - lvl.exit.x);
    const dy = Math.abs(p.y - lvl.exit.y);
    if (dx < 30 && dy < 60) {
      p.score += 1000;
      nextLevel();
    }
  }

  // Easter egg: 5 bottle touches resets player movement (drunken mode).
  // Triggered passively when player.invuln from non-fatal hits accumulate.
  // (kept minimal — just a fun flag toggle.)

  // Toast countdown
  if (state.toast.t > 0) state.toast.t -= dt;
  if (state.shake > 0) state.shake -= dt;

  // Camera
  const targetX = p.x + p.w / 2 - state.cam.viewW / 2;
  const targetY = p.y + p.h / 2 - state.cam.viewH / 2;
  state.cam.x = Math.max(0, Math.min(lvl.pixelWidth - state.cam.viewW, targetX));
  state.cam.y = Math.max(0, Math.min(lvl.pixelHeight - state.cam.viewH, targetY));
}

// ---------- Render ----------
function render() {
  ctx.save();
  // Camera shake
  if (state.shake > 0) {
    const s = state.shake * 8;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }

  ctx.fillStyle = '#87b4d6';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (state.level) {
    state.level.render(ctx, state.cam);
    // Exit marker (flag)
    if (state.level.exit && !state.level.bossLevel) {
      const ex = Math.round(state.level.exit.x - state.cam.x);
      const ey = Math.round(state.level.exit.y - state.cam.y);
      ctx.fillStyle = '#caa42a'; ctx.fillRect(ex + 11, ey + 4, 2, 40);
      ctx.fillStyle = '#d4453a'; ctx.fillRect(ex + 13, ey + 4, 12, 9);
    }
    for (const pu of state.pickups) pu.render(ctx, state.cam);
    for (const b of state.bottles) b.render(ctx, state.cam);
    state.player && state.player.render(ctx, state.cam);
    if (state.boss) state.boss.render(ctx, state.cam);

    // Grenades (entity list)
    for (const e of state.level.entities) {
      if (e.type !== 'grenade') continue;
      const ex = Math.round(e.x - state.cam.x);
      const ey = Math.round(e.y - state.cam.y);
      ctx.fillStyle = '#3a4a26';
      ctx.fillRect(ex - 6, ey - 6, 12, 12);
      // blinking when about to explode
      if (e.fuse < 0.5 && Math.floor(e.fuse * 16) % 2 === 0) {
        ctx.fillStyle = '#ff7a2a';
        ctx.fillRect(ex - 4, ey - 4, 8, 8);
      } else {
        ctx.fillStyle = '#5a6a40';
        ctx.fillRect(ex - 4, ey - 4, 8, 8);
      }
    }
  }

  ctx.restore();

  // Toast
  if (state.toast.t > 0) {
    const a = Math.min(1, state.toast.t);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, VIEW_H * 0.42, VIEW_W, 56);
    ctx.fillStyle = '#f7c63a';
    ctx.font = 'bold 24px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.toast.text, VIEW_W / 2, VIEW_H * 0.42 + 28);
    ctx.restore();
  }

  // Transition fade
  if (state.current === GameState.TRANSITION) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#f7c63a';
    ctx.font = 'bold 28px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NEXT', VIEW_W / 2, VIEW_H / 2);
  }
}

// Ensure the audio context can resume on first interaction (browsers block autoplay).
window.addEventListener('pointerdown', () => audio.resume(), { once: true });

// Debug hook for headless tests. Harmless in production; gated by a hash.
if (location.hash === '#debug') {
  window.__game = { state, loadLevel, startGame };
}

requestAnimationFrame((t) => { last = t; frame(t); });
