// All sprites are procedurally rendered into offscreen canvases on init.
// Each draw function returns an HTMLCanvasElement.
// Style: chunky pixel-art, ~32px-base. Drawn at 1x and scaled in game.

function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// Draw a pixel block, used everywhere to keep edges crisp.
function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// ---------- Player: cigar-smoking soldier (32x48) ----------

export function buildPlayerSprites() {
  const make = (variant = 'idle', frame = 0, mirror = false) => {
    const W = 32, H = 48;
    const c = mkCanvas(W, H);
    const x = c.getContext('2d');
    if (mirror) { x.translate(W, 0); x.scale(-1, 1); }

    const skin = '#e6b48a';
    const skinD = '#b4855e';
    const uniform = '#4a5d2e';
    const uniformD = '#2f3d1c';
    const helmet = '#5a6a40';
    const helmetD = '#384226';
    const boot = '#2a1c12';
    const cigar = '#5a3a18';
    const cigarTip = '#ff6a2a';
    const cigarGlow = '#ffd98a';
    const belt = '#2a1c12';
    const beltBuckle = '#caa42a';

    const bounce = variant === 'run' ? (frame === 1 ? -1 : frame === 3 ? -1 : 0) : 0;
    const legA = variant === 'run' ? frame % 4 : 0;
    const armPunch = variant === 'attack' ? 1 : 0;

    // helmet
    px(x, 8, 4 + bounce, 16, 4, helmetD);
    px(x, 9, 5 + bounce, 14, 6, helmet);
    px(x, 7, 7 + bounce, 2, 4, helmetD);
    px(x, 23, 7 + bounce, 2, 4, helmetD);
    // chinstrap
    px(x, 9, 13 + bounce, 2, 1, helmetD);
    px(x, 21, 13 + bounce, 2, 1, helmetD);
    // face
    px(x, 10, 11 + bounce, 12, 6, skin);
    px(x, 10, 17 + bounce, 12, 1, skinD);
    // eye
    px(x, 13, 13 + bounce, 2, 2, '#1a1208');
    px(x, 18, 13 + bounce, 2, 2, '#1a1208');
    // mustache
    px(x, 11, 16 + bounce, 10, 1, '#2a1c12');
    // cigar
    px(x, 21, 16 + bounce, 5, 1, cigar);
    px(x, 26, 16 + bounce, 1, 1, cigarTip);
    if (variant === 'cigarActive' || variant === 'idle' || variant === 'run' || variant === 'attack') {
      // smoke puff
      px(x, 27, 14 + bounce, 1, 1, '#dcd6c8');
      px(x, 28, 13 + bounce, 1, 1, '#bdb4a4');
    }
    if (variant === 'cigarActive') {
      px(x, 26, 16 + bounce, 1, 1, cigarGlow);
      px(x, 27, 15 + bounce, 2, 2, 'rgba(255,180,60,0.4)');
    }

    // neck
    px(x, 13, 18 + bounce, 6, 2, skinD);
    // body / uniform
    px(x, 8, 20 + bounce, 16, 12, uniform);
    px(x, 8, 31 + bounce, 16, 1, uniformD);
    // chest pocket details
    px(x, 11, 23 + bounce, 3, 2, uniformD);
    px(x, 18, 23 + bounce, 3, 2, uniformD);
    // belt
    px(x, 8, 32 + bounce, 16, 2, belt);
    px(x, 14, 32 + bounce, 4, 2, beltBuckle);

    // arms
    if (armPunch) {
      // attack arm extended forward
      px(x, 22, 22 + bounce, 7, 4, uniform);
      px(x, 28, 23 + bounce, 2, 2, skin);
    } else {
      px(x, 5, 22 + bounce, 4, 8, uniform);
      px(x, 23, 22 + bounce, 4, 8, uniform);
      px(x, 5, 29 + bounce, 4, 2, skin);
      px(x, 23, 29 + bounce, 4, 2, skin);
    }

    // legs (with run cycle)
    let lx1 = 9, lx2 = 17;
    let ly = 34;
    if (variant === 'run') {
      if (legA === 0) { lx1 = 8; lx2 = 18; }
      else if (legA === 1) { lx1 = 10; lx2 = 16; }
      else if (legA === 2) { lx1 = 12; lx2 = 14; }
      else { lx1 = 9; lx2 = 17; }
    } else if (variant === 'jump') {
      lx1 = 10; lx2 = 18;
    }
    px(x, lx1, ly, 5, 10, uniformD);
    px(x, lx2, ly, 5, 10, uniformD);
    // boots
    px(x, lx1 - 1, 44, 7, 4, boot);
    px(x, lx2 - 1, 44, 7, 4, boot);

    return c;
  };

  return {
    idleR: make('idle', 0, false),
    idleL: make('idle', 0, true),
    runR: [0, 1, 2, 3].map((f) => make('run', f, false)),
    runL: [0, 1, 2, 3].map((f) => make('run', f, true)),
    jumpR: make('jump', 0, false),
    jumpL: make('jump', 0, true),
    attackR: make('attack', 0, false),
    attackL: make('attack', 0, true),
    cigarR: make('cigarActive', 0, false),
    cigarL: make('cigarActive', 0, true),
  };
}

// ---------- Beer bottle enemy ----------

export function buildBottleSprites() {
  const make = (mood = 'normal', frame = 0) => {
    const W = 28, H = 36;
    const c = mkCanvas(W, H);
    const x = c.getContext('2d');

    const glass = mood === 'angry' ? '#3a6a2a' : mood === 'drunk' ? '#5e7a3a' : '#4a8033';
    const glassD = '#264220';
    const glassL = '#7ab84a';
    const cork = '#caa42a';
    const corkD = '#6e5a18';
    const label = '#f5e9c8';
    const text = '#a3331f';

    const wob = frame === 1 ? -1 : frame === 3 ? 1 : 0;

    // cork
    px(x, 11, 0, 6, 3, corkD);
    px(x, 11, 2, 6, 2, cork);
    // neck
    px(x, 12, 4, 4, 6, glass);
    px(x, 11, 5, 1, 5, glassD);
    px(x, 16, 5, 1, 5, glassL);
    // shoulder
    px(x, 9, 10, 10, 3, glass);
    px(x, 8, 11, 1, 2, glassD);
    px(x, 19, 11, 1, 2, glassL);
    // body
    px(x, 7, 13, 14, 18, glass);
    px(x, 6, 13, 1, 18, glassD);
    px(x, 21, 13, 1, 18, glassL);
    // bottom
    px(x, 7, 31, 14, 2, glassD);

    // label
    px(x, 9, 17, 10, 8, label);
    px(x, 9, 17, 10, 1, '#caa42a');
    px(x, 9, 24, 10, 1, '#caa42a');
    px(x, 11, 19, 6, 1, text);
    px(x, 11, 21, 6, 1, text);
    px(x, 12, 22, 4, 1, text);

    // angry face on label
    if (mood === 'angry' || mood === 'drunk') {
      px(x, 10, 19, 1, 1, '#000');
      px(x, 17, 19, 1, 1, '#000');
      px(x, 11, 22, 6, 1, '#000');
    }
    // arms (little stubby)
    px(x, 4 + wob, 16, 3, 6, glass);
    px(x, 21 - wob, 16, 3, 6, glass);
    // feet
    px(x, 8, 33, 4, 3, '#3a2a1a');
    px(x, 16, 33, 4, 3, '#3a2a1a');

    return c;
  };

  return {
    normal: [0, 1, 2, 3].map((f) => make('normal', f)),
    angry: [0, 1, 2, 3].map((f) => make('angry', f)),
    drunk: [0, 1, 2, 3].map((f) => make('drunk', f)),
    foam: makeFoam(),
  };
}

function makeFoam() {
  const W = 32, H = 32;
  const c = mkCanvas(W, H);
  const x = c.getContext('2d');
  x.fillStyle = '#f5e9c8';
  for (let i = 0; i < 12; i++) {
    const cx = 4 + Math.random() * 24;
    const cy = 4 + Math.random() * 24;
    const r = 2 + Math.random() * 4;
    x.fillRect(cx | 0, cy | 0, r | 0, r | 0);
  }
  return c;
}

// ---------- Powerups (24x24 icons) ----------

export function buildPowerupSprites() {
  const sprites = {};
  const W = 24, H = 24;

  // cigar
  {
    const c = mkCanvas(W, H);
    const x = c.getContext('2d');
    px(x, 4, 11, 14, 4, '#5a3a18');
    px(x, 4, 11, 14, 1, '#7a4a18');
    px(x, 4, 14, 14, 1, '#3a2a10');
    px(x, 18, 12, 2, 2, '#ff7a2a');
    px(x, 16, 11, 1, 1, '#caa42a');
    // smoke puff
    px(x, 20, 9, 2, 2, '#e8e2d4');
    px(x, 22, 8, 1, 1, '#bdb4a4');
    sprites.cigar = c;
  }

  // helmet
  {
    const c = mkCanvas(W, H);
    const x = c.getContext('2d');
    px(x, 4, 10, 16, 4, '#384226');
    px(x, 5, 8, 14, 4, '#5a6a40');
    px(x, 3, 11, 2, 3, '#384226');
    px(x, 19, 11, 2, 3, '#384226');
    px(x, 11, 9, 2, 2, '#caa42a');
    sprites.helmet = c;
  }

  // boots
  {
    const c = mkCanvas(W, H);
    const x = c.getContext('2d');
    px(x, 6, 14, 4, 6, '#2a1c12');
    px(x, 14, 14, 4, 6, '#2a1c12');
    px(x, 5, 18, 6, 3, '#1a1208');
    px(x, 13, 18, 6, 3, '#1a1208');
    // springs
    px(x, 7, 11, 2, 1, '#caa42a');
    px(x, 7, 9, 2, 1, '#caa42a');
    px(x, 7, 7, 2, 1, '#caa42a');
    px(x, 15, 11, 2, 1, '#caa42a');
    px(x, 15, 9, 2, 1, '#caa42a');
    px(x, 15, 7, 2, 1, '#caa42a');
    sprites.boots = c;
  }

  // coffee
  {
    const c = mkCanvas(W, H);
    const x = c.getContext('2d');
    px(x, 5, 9, 12, 11, '#f5e9c8');
    px(x, 5, 9, 12, 1, '#caa42a');
    px(x, 7, 11, 8, 6, '#3a1c08');
    px(x, 17, 12, 3, 5, '#f5e9c8');
    px(x, 17, 13, 1, 3, '#caa42a');
    // steam
    px(x, 8, 5, 1, 2, '#dcd6c8');
    px(x, 11, 4, 1, 3, '#dcd6c8');
    px(x, 14, 5, 1, 2, '#dcd6c8');
    sprites.coffee = c;
  }

  // beer-mat shield
  {
    const c = mkCanvas(W, H);
    const x = c.getContext('2d');
    px(x, 4, 4, 16, 16, '#3a8a3a');
    px(x, 6, 6, 12, 12, '#5ab84a');
    px(x, 8, 9, 8, 6, '#f5e9c8');
    px(x, 10, 11, 4, 2, '#a3331f');
    sprites.shield = c;
  }

  // magnet
  {
    const c = mkCanvas(W, H);
    const x = c.getContext('2d');
    px(x, 5, 5, 4, 11, '#a3331f');
    px(x, 15, 5, 4, 11, '#a3331f');
    px(x, 5, 5, 14, 3, '#a3331f');
    px(x, 5, 16, 4, 3, '#caa42a');
    px(x, 15, 16, 4, 3, '#caa42a');
    px(x, 11, 4, 2, 2, '#ffd84a');
    sprites.magnet = c;
  }

  // medkit
  {
    const c = mkCanvas(W, H);
    const x = c.getContext('2d');
    px(x, 4, 6, 16, 14, '#f5e9c8');
    px(x, 4, 6, 16, 2, '#caa42a');
    px(x, 4, 18, 16, 2, '#caa42a');
    px(x, 10, 9, 4, 8, '#d4453a');
    px(x, 8, 11, 8, 4, '#d4453a');
    sprites.medkit = c;
  }

  // slow-mo potion (green flask)
  {
    const c = mkCanvas(W, H);
    const x = c.getContext('2d');
    px(x, 10, 3, 4, 3, '#caa42a');
    px(x, 9, 6, 6, 3, '#dcd6c8');
    px(x, 6, 9, 12, 11, '#3a8a3a');
    px(x, 6, 9, 12, 1, '#7ab84a');
    px(x, 6, 19, 12, 1, '#264220');
    px(x, 9, 12, 6, 5, '#f5e9c8');
    sprites.slowmo = c;
  }

  // grenade
  {
    const c = mkCanvas(W, H);
    const x = c.getContext('2d');
    px(x, 7, 8, 10, 12, '#3a4a26');
    px(x, 7, 8, 10, 2, '#5a6a40');
    px(x, 6, 10, 1, 8, '#264220');
    px(x, 17, 10, 1, 8, '#264220');
    // pin
    px(x, 11, 4, 2, 4, '#caa42a');
    px(x, 9, 4, 6, 1, '#caa42a');
    // texture
    px(x, 9, 12, 2, 2, '#264220');
    px(x, 13, 12, 2, 2, '#264220');
    px(x, 11, 15, 2, 2, '#264220');
    sprites.grenade = c;
  }

  // checkpoint flag
  {
    const c = mkCanvas(W, H * 2);
    const x = c.getContext('2d');
    px(x, 11, 4, 2, 40, '#caa42a');
    px(x, 13, 4, 9, 7, '#d4453a');
    px(x, 22, 8, 1, 3, '#d4453a');
    sprites.checkpoint = c;
  }

  // coin
  {
    const c = mkCanvas(20, 20);
    const x = c.getContext('2d');
    px(x, 5, 4, 10, 12, '#caa42a');
    px(x, 4, 6, 12, 8, '#caa42a');
    px(x, 6, 5, 8, 10, '#ffd84a');
    px(x, 9, 7, 2, 6, '#caa42a');
    sprites.coin = c;
  }

  return sprites;
}

// ---------- Smoke ring projectile ----------

export function buildSmokeRing() {
  const c = mkCanvas(20, 20);
  const x = c.getContext('2d');
  x.strokeStyle = 'rgba(220,214,200,0.85)';
  x.lineWidth = 3;
  x.beginPath(); x.arc(10, 10, 7, 0, Math.PI * 2); x.stroke();
  x.strokeStyle = 'rgba(220,214,200,0.4)';
  x.lineWidth = 1;
  x.beginPath(); x.arc(10, 10, 9, 0, Math.PI * 2); x.stroke();
  return c;
}

// ---------- Boss: giant beer mug ----------

export function buildBoss() {
  const W = 128, H = 128;
  const c = mkCanvas(W, H);
  const x = c.getContext('2d');
  // mug body
  x.fillStyle = '#d4ad4a'; x.fillRect(20, 36, 76, 80);
  x.fillStyle = '#a3801f'; x.fillRect(20, 110, 76, 8);
  x.fillStyle = '#e5cb7a'; x.fillRect(24, 40, 4, 70);
  x.fillStyle = '#7e6118'; x.fillRect(92, 40, 4, 70);
  // handle
  x.fillStyle = '#caa42a'; x.fillRect(96, 56, 14, 8); x.fillRect(96, 88, 14, 8);
  x.fillRect(110, 56, 8, 40);
  // foam top
  x.fillStyle = '#f5e9c8';
  x.fillRect(16, 20, 84, 22);
  x.fillRect(12, 26, 8, 14);
  x.fillRect(98, 26, 8, 14);
  x.fillRect(28, 14, 14, 12);
  x.fillRect(52, 10, 18, 14);
  x.fillRect(78, 14, 14, 12);
  // eyes
  x.fillStyle = '#1a1208'; x.fillRect(40, 64, 8, 12); x.fillRect(68, 64, 8, 12);
  x.fillStyle = '#fff'; x.fillRect(42, 66, 4, 4); x.fillRect(70, 66, 4, 4);
  // angry brow
  x.fillStyle = '#7e6118'; x.fillRect(36, 58, 14, 4); x.fillRect(66, 58, 14, 4);
  // mouth
  x.fillStyle = '#1a1208'; x.fillRect(48, 88, 22, 6);
  x.fillStyle = '#a3331f'; x.fillRect(50, 90, 18, 4);
  return c;
}

// ---------- Tiles ----------

export function buildTiles(theme) {
  const T = 32;
  const out = {};

  const palette = {
    world1: { dirt: '#6b4527', dirtD: '#4a2e18', grass: '#3b8a3a', grassL: '#5cad4a', accent: '#7ab84a' },
    world2: { dirt: '#3b2820', dirtD: '#241612', grass: '#5a4030', grassL: '#7a5840', accent: '#a8552a' },
    world3: { dirt: '#8c4a18', dirtD: '#5a2e0d', grass: '#c97a2a', grassL: '#e09a3a', accent: '#f7c63a' },
  };
  const p = palette[theme] || palette.world1;

  // ground tile (id 1)
  {
    const c = mkCanvas(T, T);
    const x = c.getContext('2d');
    x.fillStyle = p.dirt; x.fillRect(0, 0, T, T);
    x.fillStyle = p.dirtD;
    x.fillRect(0, T - 2, T, 2);
    x.fillRect(T - 2, 0, 2, T);
    // pebbles
    x.fillStyle = p.dirtD;
    x.fillRect(6, 8, 2, 2); x.fillRect(20, 14, 3, 2); x.fillRect(10, 22, 2, 2);
    x.fillStyle = '#000';
    x.fillRect(0, 0, T, 1);
    out[1] = c;
  }
  // grass top (id 2)
  {
    const c = mkCanvas(T, T);
    const x = c.getContext('2d');
    x.fillStyle = p.dirt; x.fillRect(0, 0, T, T);
    x.fillStyle = p.grass; x.fillRect(0, 0, T, 8);
    x.fillStyle = p.grassL; x.fillRect(0, 0, T, 3);
    x.fillStyle = p.dirtD; x.fillRect(0, 8, T, 1);
    // grass tufts
    x.fillStyle = p.grassL;
    x.fillRect(4, -1, 2, 4); x.fillRect(14, -1, 2, 4); x.fillRect(24, -1, 2, 4);
    out[2] = c;
  }
  // platform (id 3) – wooden plank
  {
    const c = mkCanvas(T, T);
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(0,0,0,0)';
    x.fillRect(0, 0, T, T);
    x.fillStyle = '#7a4a20'; x.fillRect(0, 0, T, 10);
    x.fillStyle = '#5a3210'; x.fillRect(0, 9, T, 1);
    x.fillStyle = '#9a6a30';
    for (let i = 4; i < T; i += 8) x.fillRect(i, 2, 1, 6);
    out[3] = c;
  }
  // brick (id 4)
  {
    const c = mkCanvas(T, T);
    const x = c.getContext('2d');
    x.fillStyle = '#a3331f'; x.fillRect(0, 0, T, T);
    x.fillStyle = '#6e1e10';
    x.fillRect(0, 0, T, 2); x.fillRect(0, T - 2, T, 2);
    x.fillRect(0, T / 2 - 1, T, 2);
    x.fillRect(T / 2 - 1, 0, 2, T / 2);
    x.fillRect(T / 4 - 1, T / 2, 2, T / 2);
    x.fillRect((T * 3) / 4 - 1, T / 2, 2, T / 2);
    out[4] = c;
  }
  // destructible brick (id 5) – with crack
  {
    const c = mkCanvas(T, T);
    const x = c.getContext('2d');
    x.fillStyle = '#caa42a'; x.fillRect(0, 0, T, T);
    x.fillStyle = '#7e6118';
    x.fillRect(0, 0, T, 2); x.fillRect(0, T - 2, T, 2);
    x.fillRect(T - 2, 0, 2, T); x.fillRect(0, 0, 2, T);
    x.fillStyle = '#5a4a18';
    x.fillRect(14, 6, 1, 6); x.fillRect(13, 12, 3, 2); x.fillRect(16, 14, 2, 6);
    x.fillStyle = '#000';
    x.fillRect(10, 10, 1, 1); x.fillRect(20, 18, 1, 1);
    out[5] = c;
  }
  // conveyor right (id 6)
  {
    const c = mkCanvas(T, T);
    const x = c.getContext('2d');
    x.fillStyle = '#2a2a2e'; x.fillRect(0, 0, T, T);
    x.fillStyle = '#494a52'; x.fillRect(0, 0, T, 12);
    x.fillStyle = '#caa42a';
    x.fillRect(2, 4, 4, 2); x.fillRect(10, 4, 4, 2); x.fillRect(18, 4, 4, 2); x.fillRect(26, 4, 4, 2);
    x.fillStyle = '#1a1a1e'; x.fillRect(0, 12, T, 1);
    out[6] = c;
  }
  // conveyor left (id 7) – same look, animation handled in render
  {
    const c = mkCanvas(T, T);
    const x = c.getContext('2d');
    x.fillStyle = '#2a2a2e'; x.fillRect(0, 0, T, T);
    x.fillStyle = '#494a52'; x.fillRect(0, 0, T, 12);
    x.fillStyle = '#a3331f';
    x.fillRect(2, 4, 4, 2); x.fillRect(10, 4, 4, 2); x.fillRect(18, 4, 4, 2); x.fillRect(26, 4, 4, 2);
    x.fillStyle = '#1a1a1e'; x.fillRect(0, 12, T, 1);
    out[7] = c;
  }
  // hazard (id 8) – spikes
  {
    const c = mkCanvas(T, T);
    const x = c.getContext('2d');
    x.fillStyle = '#3a3a3e'; x.fillRect(0, T - 8, T, 8);
    x.fillStyle = '#dcd6c8';
    for (let i = 0; i < 4; i++) {
      const bx = i * 8;
      x.beginPath();
      x.moveTo(bx, T - 8);
      x.lineTo(bx + 4, T - 24);
      x.lineTo(bx + 8, T - 8);
      x.fill();
    }
    out[8] = c;
  }
  // decoration (id 9) – a flower/sign
  {
    const c = mkCanvas(T, T);
    const x = c.getContext('2d');
    x.fillStyle = p.accent;
    x.fillRect(14, 16, 4, 14);
    x.fillRect(10, 12, 12, 4);
    x.fillRect(12, 8, 8, 8);
    out[9] = c;
  }

  return out;
}

// ---------- Parallax backgrounds ----------

export function buildBackground(theme) {
  const W = 960, H = 540;
  const layers = [];

  if (theme === 'world1') {
    // Sky
    const sky = mkCanvas(W, H);
    let sx = sky.getContext('2d');
    const grad = sx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#7eb9dd'); grad.addColorStop(1, '#dbe9f2');
    sx.fillStyle = grad; sx.fillRect(0, 0, W, H);
    // sun
    sx.fillStyle = '#fff8d0'; sx.beginPath(); sx.arc(780, 110, 50, 0, Math.PI * 2); sx.fill();
    sx.fillStyle = 'rgba(255,255,255,0.4)'; sx.beginPath(); sx.arc(780, 110, 70, 0, Math.PI * 2); sx.fill();
    layers.push({ canvas: sky, factor: 0.0 });

    // distant mountains
    const m = mkCanvas(W * 2, H);
    const mx = m.getContext('2d');
    mx.fillStyle = '#5a7a8a';
    for (let i = 0; i < 20; i++) {
      const bx = i * 110;
      const bh = 80 + (i * 37) % 90;
      mx.beginPath();
      mx.moveTo(bx, H * 0.6);
      mx.lineTo(bx + 60, H * 0.6 - bh);
      mx.lineTo(bx + 120, H * 0.6);
      mx.fill();
    }
    mx.fillStyle = '#7a9aaa';
    for (let i = 0; i < 16; i++) {
      const bx = i * 130 + 40;
      const bh = 60 + (i * 41) % 70;
      mx.beginPath();
      mx.moveTo(bx, H * 0.7);
      mx.lineTo(bx + 70, H * 0.7 - bh);
      mx.lineTo(bx + 140, H * 0.7);
      mx.fill();
    }
    layers.push({ canvas: m, factor: 0.2 });

    // forest trees
    const f = mkCanvas(W * 2, H);
    const fx = f.getContext('2d');
    for (let i = 0; i < 40; i++) {
      const tx = i * 50 + ((i * 13) % 30);
      const ty = H * 0.78 - ((i * 23) % 30);
      fx.fillStyle = '#3a2410'; fx.fillRect(tx - 2, ty, 4, 30);
      fx.fillStyle = '#2c5a26';
      fx.beginPath();
      fx.moveTo(tx - 20, ty + 5);
      fx.lineTo(tx, ty - 35);
      fx.lineTo(tx + 20, ty + 5);
      fx.fill();
      fx.fillStyle = '#3b8a3a';
      fx.beginPath();
      fx.moveTo(tx - 16, ty - 5);
      fx.lineTo(tx, ty - 30);
      fx.lineTo(tx + 16, ty - 5);
      fx.fill();
    }
    layers.push({ canvas: f, factor: 0.5 });
  }

  if (theme === 'world2') {
    const sky = mkCanvas(W, H);
    let sx = sky.getContext('2d');
    const grad = sx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#3a3340'); grad.addColorStop(1, '#615466');
    sx.fillStyle = grad; sx.fillRect(0, 0, W, H);
    // moon
    sx.fillStyle = '#f5e9c8'; sx.beginPath(); sx.arc(800, 110, 40, 0, Math.PI * 2); sx.fill();
    sx.fillStyle = '#615466'; sx.beginPath(); sx.arc(815, 100, 35, 0, Math.PI * 2); sx.fill();
    // stars
    sx.fillStyle = '#fff';
    for (let i = 0; i < 60; i++) sx.fillRect((i * 73) % W, (i * 113) % (H / 2), 2, 2);
    layers.push({ canvas: sky, factor: 0.0 });

    // brewery skyline
    const sk = mkCanvas(W * 2, H);
    const skx = sk.getContext('2d');
    skx.fillStyle = '#2a2026';
    for (let i = 0; i < 14; i++) {
      const bx = i * 140;
      const bh = 120 + (i * 53) % 140;
      skx.fillRect(bx, H * 0.7 - bh, 100, bh);
      // chimney
      skx.fillRect(bx + 70, H * 0.7 - bh - 50, 14, 50);
      // smoke
      skx.fillStyle = 'rgba(180,170,160,0.5)';
      skx.beginPath();
      skx.arc(bx + 77, H * 0.7 - bh - 60, 20, 0, Math.PI * 2);
      skx.fill();
      skx.fillStyle = '#2a2026';
      // windows
      skx.fillStyle = '#caa42a';
      for (let wy = H * 0.7 - bh + 20; wy < H * 0.7 - 20; wy += 24) {
        for (let wx = bx + 16; wx < bx + 90; wx += 22) {
          if (Math.random() > 0.4) skx.fillRect(wx, wy, 8, 12);
        }
      }
      skx.fillStyle = '#2a2026';
    }
    layers.push({ canvas: sk, factor: 0.3 });

    // pipes foreground
    const pp = mkCanvas(W * 2, H);
    const ppx = pp.getContext('2d');
    ppx.fillStyle = '#3a3a40';
    for (let i = 0; i < 8; i++) {
      const bx = i * 240 + ((i * 31) % 80);
      ppx.fillRect(bx, H * 0.78, 30, H);
      ppx.fillRect(bx - 8, H * 0.78, 46, 14);
    }
    layers.push({ canvas: pp, factor: 0.55 });
  }

  if (theme === 'world3') {
    const sky = mkCanvas(W, H);
    let sx = sky.getContext('2d');
    const grad = sx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#ffb47a'); grad.addColorStop(1, '#ffd082');
    sx.fillStyle = grad; sx.fillRect(0, 0, W, H);
    sx.fillStyle = '#ffe9b0'; sx.beginPath(); sx.arc(180, 140, 60, 0, Math.PI * 2); sx.fill();
    layers.push({ canvas: sky, factor: 0.0 });

    // bunting flags
    const bn = mkCanvas(W * 2, H);
    const bnx = bn.getContext('2d');
    bnx.strokeStyle = '#3a2410'; bnx.lineWidth = 2;
    bnx.beginPath();
    for (let i = 0; i < W * 2; i += 6) {
      const sag = Math.sin(i / 80) * 12;
      bnx.lineTo(i, 30 + sag);
    }
    bnx.stroke();
    for (let i = 0; i < W * 2; i += 30) {
      const sag = Math.sin(i / 80) * 12 + 30;
      bnx.fillStyle = ['#d4453a', '#f7c63a', '#3a8a3a', '#fff', '#3a6ad6'][((i / 30) | 0) % 5];
      bnx.beginPath();
      bnx.moveTo(i, sag);
      bnx.lineTo(i + 12, sag);
      bnx.lineTo(i + 6, sag + 22);
      bnx.fill();
    }
    layers.push({ canvas: bn, factor: 0.1 });

    // tents
    const t = mkCanvas(W * 2, H);
    const tx = t.getContext('2d');
    for (let i = 0; i < 8; i++) {
      const bx = i * 240 + ((i * 41) % 80);
      const by = H * 0.55;
      tx.fillStyle = i % 2 ? '#d4453a' : '#3a6ad6';
      tx.beginPath();
      tx.moveTo(bx, by + 120);
      tx.lineTo(bx + 90, by);
      tx.lineTo(bx + 180, by + 120);
      tx.fill();
      tx.fillStyle = '#fff';
      tx.fillRect(bx + 6, by + 30, 8, 90);
      tx.fillRect(bx + 30, by + 30, 8, 90);
      tx.fillRect(bx + 70, by + 30, 8, 90);
      tx.fillRect(bx + 110, by + 30, 8, 90);
      tx.fillRect(bx + 150, by + 30, 8, 90);
    }
    layers.push({ canvas: t, factor: 0.4 });
  }

  return layers;
}
