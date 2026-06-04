# Cigar Soldier vs. Mad Bottles

A pixel-art HTML5 jump'n'run. You play a cigar-smoking soldier; your enemies
are crazy beer bottles. Find hidden cigars for temporary invincibility,
collect powerups, and beat the giant beer-mug boss at the end of world 3.

![title](docs/title.png) <!-- optional -->

- **Repository**: <https://github.com/Lamisator/cigarsoldier>
- **Live build**: deployed via `deploy.sh` to a private server, exposed
  through a reverse proxy on `127.0.0.1:8680`.

## How to run locally

The project ships with a `docker-compose.yml` that serves the game via
Nginx with a **bind-mount** (no rebuild needed when you edit code):

```bash
docker compose up
```

Then open `http://localhost:8080` in your browser.

No build step. No npm install. No external dependencies at runtime —
every sprite, every sound, every music track is synthesized in the browser.

If you don't have Docker, any static webserver works:

```bash
python3 -m http.server 8080
```

## Controls

|              | Keyboard          | Gamepad   | Touch              |
|--------------|-------------------|-----------|--------------------|
| Move         | WASD / Arrows     | Stick / D-Pad | On-screen ◀ ▶  |
| Jump         | Space             | A         | ▲ button           |
| Smoke Ring   | X (needs cigar)   | X         | X button           |
| Grenade      | C                 | B         | ● button           |
| Pause        | P / Esc           | Start     | (browser back)     |

Touch controls auto-appear on touch devices.

## Powerups

| Icon | Name             | Effect                                                              |
|------|------------------|---------------------------------------------------------------------|
| 🚬   | **Cigar** (hidden) | 10 s invincibility + Smoke Ring attack + ×2 score                 |
| ⛑️    | **Steel Helmet** | Absorbs the next hit                                                |
| 👢   | **Spring Boots** | 15 s super-jump + double-jump                                       |
| ☕   | **Field Coffee** | 12 s ×1.55 movement speed                                           |
| 🛡️   | **Beer-Mat Shield** | 8 s damage bubble                                                |
| 🧲   | **Order Magnet** | 20 s pulls nearby pickups & coins                                   |
| ❤️   | **First-Aid Kit** | +1 life (max 5)                                                    |
| 🐌   | **Stale-Hop Potion** | 10 s slow-mo for all bottles                                    |
| 💥   | **Grenade**      | Carried, throw with **C** — area damage, breaks bricks              |
| 🏁   | **Checkpoint**   | Touch the flag to set respawn point                                 |
| 🪙   | **Coin**         | +100 × combo                                                        |

## Game features

- **6 levels in 3 worlds**:
  - World 1: Schwarzwald (forest with parallax mountains & trees)
  - World 2: Brauerei (industrial night with conveyors & spikes)
  - World 3: Oktoberfest (tents, bunting flags, the boss)
- **Combo system**: chain stomps for ×2…×9 score multiplier with on-screen
  "COMBO!" / "RAMPAGE!" banners.
- **Hidden cigars**: tucked inside destructible bricks. Use a grenade to crack
  the bricks open.
- **Multiple enemy types**: patrolling, hopping, rolling, and drunken-staggering
  beer bottles — each with subtly different behaviors and faces.
- **Boss fight**: a giant beer mug that spits foam projectiles, hurls beer
  coasters, and slams the ground. Three smoke rings (or one grenade) at a
  time defeat it.
- **Parallax scrolling** with theme-specific backgrounds.
- **Procedural soundtrack**: each world plays a distinct WebAudio-synthesized
  track (Schwarzwald march, brewery industrial, Oktoberfest fanfare, boss rock).
- **High-score table** stored in `localStorage` (top 5).
- **Pause menu** with mute toggle.

## Project structure

```
.
├── docker-compose.yml      # Local dev: Nginx + bind-mount on port 8080
├── deploy.sh               # Production deploy: rsync + remote docker compose
├── .env.deploy.example     # Template for deploy variables
├── .env.deploy             # Real deploy variables (git-ignored)
├── .claude/skills/deploy/  # /deploy slash-command skill for Claude Code
├── index.html              # Single HTML entry
├── style.css               # HUD, overlays, touch buttons
├── src/
│   ├── main.js             # Game loop, scene state, collisions
│   ├── player.js           # Soldier movement, jumps, smoke rings
│   ├── enemies.js          # Bottles + boss AI
│   ├── powerups.js         # Pickup entities + effect definitions
│   ├── level.js            # Levels (programmatically built), tilemap
│   ├── physics.js          # AABB collision + gravity helpers
│   ├── input.js            # Keyboard + gamepad + touch (unified actions)
│   ├── audio.js            # WebAudio music & SFX synthesis
│   ├── hud.js              # HUD updates, score / highscores
│   ├── sprites.js          # All sprites drawn procedurally to canvases
│   └── config.js           # Tunables (gravity, player speed, tile size)
├── assets/                 # Placeholder dirs (sprites/bg/music/sfx)
├── levels/                 # Reserved for external level data
└── README.md
```

## Deployment

The game is deployed as a static site behind a reverse proxy. The
container itself only listens on the loopback interface of the target
host, so the proxy is responsible for TLS and public exposure.

### One-time setup

1. Copy the template and fill in your values:

   ```bash
   cp .env.deploy.example .env.deploy
   ```

   Variables:

   | Name          | Purpose                                              |
   |---------------|------------------------------------------------------|
   | `DEPLOY_HOST` | SSH hostname of the target server                    |
   | `DEPLOY_USER` | SSH user (the deploy needs `docker` access)          |
   | `DEPLOY_PATH` | Absolute path on the server to sync the game into    |
   | `SSH_KEY`     | Path to the private key used for the SSH connection  |
   | `REMOTE_BIND` | Host interface to bind on the server (`127.0.0.1`)   |
   | `REMOTE_PORT` | Host port to bind on the server (`8680`)             |

   `.env.deploy` is git-ignored — never commit it.

2. Make sure the server has Docker + the `docker compose` plugin, and that
   the SSH user can run `docker compose up -d` without sudo prompting.

### Deploying

From the repo root:

```bash
./deploy.sh
```

…or, inside Claude Code:

```
/deploy
```

The script:

1. `rsync`s the game files (everything except `.git/`, the env files, the
   deploy script, and the local `docker-compose.yml`) to
   `${DEPLOY_USER}@${DEPLOY_HOST}:${DEPLOY_PATH}`.
2. Writes a fresh `docker-compose.yml` on the server that binds nginx to
   `${REMOTE_BIND}:${REMOTE_PORT}`.
3. Runs `docker compose up -d --remove-orphans` on the server.

Point the reverse proxy at `http://${REMOTE_BIND}:${REMOTE_PORT}` (default
`http://127.0.0.1:8680`).

## Credits & licenses

- **Code**: this repository, MIT.
- **Font**: ["Press Start 2P"](https://fonts.google.com/specimen/Press+Start+2P)
  by CodeMan38 — Open Font License (loaded from Google Fonts CDN).
- **Sprites**: none. Every sprite is procedurally rendered to canvases in
  `src/sprites.js`. No external image files. (The original plan was to use
  OpenGameArt.org CC0 assets; the in-code pixel art turned out crisper,
  more cohesive, and offline-friendly.)
- **Music & SFX**: 100 % synthesized at runtime via the WebAudio API in
  `src/audio.js`. No external audio files. Each world has its own
  procedurally-generated chiptune track plus a distinct boss theme.

This makes the entire game a single, self-contained, offline-capable HTML5
app: nothing is downloaded at runtime except the page itself and the Google
Font.
