import { POWERUP_INFO } from './powerups.js';

const HIGHSCORE_KEY = 'cigar-soldier-highscores';

const livesEl = document.getElementById('lives');
const scoreEl = document.getElementById('score');
const comboEl = document.getElementById('combo');
const worldEl = document.getElementById('world');
const powerupBarEl = document.getElementById('powerup-bar');
const comboBannerEl = document.getElementById('combo-banner');
const hudEl = document.getElementById('hud');

const finalScoreEl = document.getElementById('final-score');
const winScoreEl = document.getElementById('win-score');
const highscoresEl = document.getElementById('highscores');

export function setHudVisible(v) {
  hudEl.classList.toggle('hidden', !v);
}

let lastCombo = 1;
let comboBannerTimer = 0;

export function updateHud(player, levelIndex, totalLevels, levelTitle) {
  livesEl.textContent = '♥ '.repeat(Math.max(0, player.lives)).trim() || '—';
  scoreEl.textContent = String(player.score).padStart(6, '0');
  comboEl.textContent = `×${player.combo}`;
  worldEl.textContent = levelTitle || `${Math.floor(levelIndex / 2) + 1}-${(levelIndex % 2) + 1}`;

  // Powerup bar
  const items = [];
  for (const [k, t] of Object.entries(player.fx)) {
    if (t > 0) items.push({ k, t });
  }
  if (player.extraHits > 0) items.push({ k: 'helmet', t: null });
  if (player.grenades > 0) items.push({ k: 'grenade', t: null, count: player.grenades });

  powerupBarEl.innerHTML = '';
  for (const item of items) {
    const info = POWERUP_INFO[item.k];
    if (!info) continue;
    const pill = document.createElement('div');
    pill.className = 'powerup-pill';
    const img = document.createElement('canvas');
    img.width = 16; img.height = 16;
    img.getContext('2d').drawImage(info.sprite, 0, 0, info.sprite.width, info.sprite.height, 0, 0, 16, 16);
    pill.appendChild(img);
    const span = document.createElement('span');
    span.className = 'timer';
    if (item.count) span.textContent = `×${item.count}`;
    else if (item.t != null) span.textContent = `${Math.ceil(item.t)}s`;
    else span.textContent = info.label;
    pill.appendChild(span);
    pill.style.borderColor = info.color || '#caa42a';
    powerupBarEl.appendChild(pill);
  }

  // Combo banner
  if (player.combo > lastCombo && player.combo >= 2) {
    comboBannerTimer = 1.4;
    comboBannerEl.textContent = player.combo >= 5 ? `RAMPAGE ×${player.combo}!` : `COMBO ×${player.combo}!`;
    comboBannerEl.classList.add('show');
  }
  lastCombo = player.combo;
  if (comboBannerTimer > 0) {
    comboBannerTimer -= 1 / 60;
    if (comboBannerTimer <= 0) comboBannerEl.classList.remove('show');
  }
}

export function resetComboBanner() {
  lastCombo = 1;
  comboBannerEl.classList.remove('show');
}

// ---------- Highscores ----------

export function loadHighscores() {
  try {
    return JSON.parse(localStorage.getItem(HIGHSCORE_KEY) || '[]');
  } catch (_) { return []; }
}

export function saveHighscore(score) {
  const list = loadHighscores();
  list.push({ score, date: new Date().toISOString().slice(0, 10) });
  list.sort((a, b) => b.score - a.score);
  const top = list.slice(0, 5);
  localStorage.setItem(HIGHSCORE_KEY, JSON.stringify(top));
  return top;
}

export function renderGameOver(score) {
  finalScoreEl.textContent = `Score: ${score}`;
  const top = saveHighscore(score);
  highscoresEl.innerHTML = '<div style="color:var(--gold);margin-bottom:6px;">TOP SCORES</div>';
  top.forEach((h, i) => {
    const row = document.createElement('div');
    row.className = 'hs-row';
    row.innerHTML = `<span class="hs-rank">${i + 1}.</span><span>${h.score}</span><span>${h.date}</span>`;
    highscoresEl.appendChild(row);
  });
}

export function renderWin(score) {
  if (winScoreEl) winScoreEl.textContent = `Final Score: ${score}`;
  saveHighscore(score);
}
