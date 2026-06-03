// Unified input layer: keyboard + gamepad + touch -> abstract action state.
// Edge events (`pressed`) fire once per press; held actions live in `down`.

export const Actions = Object.freeze({
  LEFT: 'left',
  RIGHT: 'right',
  UP: 'up',
  DOWN: 'down',
  JUMP: 'jump',
  ATTACK: 'attack',
  GRENADE: 'grenade',
  PAUSE: 'pause',
  CONFIRM: 'confirm',
});

const KEY_MAP = {
  ArrowLeft: Actions.LEFT, KeyA: Actions.LEFT,
  ArrowRight: Actions.RIGHT, KeyD: Actions.RIGHT,
  ArrowUp: Actions.UP, KeyW: Actions.UP,
  ArrowDown: Actions.DOWN, KeyS: Actions.DOWN,
  Space: Actions.JUMP,
  KeyX: Actions.ATTACK,
  KeyC: Actions.GRENADE,
  KeyP: Actions.PAUSE, Escape: Actions.PAUSE,
  Enter: Actions.CONFIRM,
};

// Standard gamepad mapping (Xbox-like).
const PAD_BUTTON = {
  0: Actions.JUMP,      // A
  1: Actions.GRENADE,   // B
  2: Actions.ATTACK,    // X
  9: Actions.PAUSE,     // Start
  12: Actions.UP,
  13: Actions.DOWN,
  14: Actions.LEFT,
  15: Actions.RIGHT,
};

class Input {
  constructor() {
    this.down = new Set();
    this._pressedThisFrame = new Set();
    this._releasedThisFrame = new Set();
    this._previousDown = new Set();
    this._touchActive = new Set();
    this._padIndex = null;
    this._padPrev = new Set();
    this.hasGamepad = false;
    this.hasTouch = false;
    this._attach();
  }

  _attach() {
    window.addEventListener('keydown', (e) => {
      const a = KEY_MAP[e.code];
      if (a) {
        this.down.add(a);
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => {
      const a = KEY_MAP[e.code];
      if (a) {
        this.down.delete(a);
        e.preventDefault();
      }
    });

    window.addEventListener('gamepadconnected', (e) => {
      this._padIndex = e.gamepad.index;
      this.hasGamepad = true;
    });
    window.addEventListener('gamepaddisconnected', () => {
      this._padIndex = null;
      this.hasGamepad = false;
    });

    // Touch buttons (data-action) in the DOM.
    document.querySelectorAll('.tbtn').forEach((btn) => {
      const action = btn.dataset.action;
      const press = (e) => {
        e.preventDefault();
        this.down.add(action);
        this._touchActive.add(action);
        this.hasTouch = true;
      };
      const release = (e) => {
        e.preventDefault();
        this.down.delete(action);
        this._touchActive.delete(action);
      };
      btn.addEventListener('touchstart', press, { passive: false });
      btn.addEventListener('touchend', release, { passive: false });
      btn.addEventListener('touchcancel', release, { passive: false });
      btn.addEventListener('mousedown', press);
      btn.addEventListener('mouseup', release);
      btn.addEventListener('mouseleave', release);
    });
  }

  _pollGamepad() {
    if (this._padIndex === null) return;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[this._padIndex];
    if (!pad) return;

    const current = new Set();
    pad.buttons.forEach((b, i) => {
      if (b.pressed && PAD_BUTTON[i]) current.add(PAD_BUTTON[i]);
    });
    // Stick / D-Pad axes.
    const ax = pad.axes[0] || 0;
    const ay = pad.axes[1] || 0;
    if (ax < -0.35) current.add(Actions.LEFT);
    if (ax > 0.35) current.add(Actions.RIGHT);
    if (ay < -0.35) current.add(Actions.UP);
    if (ay > 0.35) current.add(Actions.DOWN);

    // Diff against previous frame, but only touch what the pad owns.
    const padActions = new Set(Object.values(PAD_BUTTON));
    padActions.add(Actions.LEFT); padActions.add(Actions.RIGHT);
    padActions.add(Actions.UP); padActions.add(Actions.DOWN);
    padActions.forEach((a) => {
      if (current.has(a)) this.down.add(a);
      else if (this._padPrev.has(a) && !this._touchActive.has(a) && !this._keyHas(a)) {
        this.down.delete(a);
      }
    });
    this._padPrev = current;
  }

  // Returns true if a key currently maps to action a.
  _keyHas(a) {
    return Object.values(KEY_MAP).includes(a) && this._keyDownActions.has(a);
  }

  // Snapshot edges. Call once per frame, before consuming `pressed`.
  beginFrame() {
    this._keyDownActions = new Set(this.down);
    this._pollGamepad();
    this._pressedThisFrame.clear();
    this._releasedThisFrame.clear();
    this.down.forEach((a) => { if (!this._previousDown.has(a)) this._pressedThisFrame.add(a); });
    this._previousDown.forEach((a) => { if (!this.down.has(a)) this._releasedThisFrame.add(a); });
    this._previousDown = new Set(this.down);
  }

  isDown(action) { return this.down.has(action); }
  pressed(action) { return this._pressedThisFrame.has(action); }
  released(action) { return this._releasedThisFrame.has(action); }
}

export const input = new Input();
