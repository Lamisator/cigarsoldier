// Procedural audio via WebAudio. No external files needed — every sound is
// synthesized on the fly. Music is a layered loop unique per world.

const ctxClass = window.AudioContext || window.webkitAudioContext;

class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this._musicNodes = [];
    this._musicTimer = null;
    this._currentMusic = null;
  }

  init() {
    if (this.ctx) return;
    this.ctx = new ctxClass();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.32;
    this.musicGain.connect(this.master);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.7;
    this.sfxGain.connect(this.master);
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }
  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  // ---------- Music ----------

  // Tracks are arrays of {note, dur, vel}. note=MIDI; dur in beats.
  static SCALES = {
    minor: [0, 2, 3, 5, 7, 8, 10, 12],
    major: [0, 2, 4, 5, 7, 9, 11, 12],
    dorian: [0, 2, 3, 5, 7, 9, 10, 12],
  };

  playMusic(name) {
    if (this._currentMusic === name) return;
    this.stopMusic();
    this._currentMusic = name;
    if (!this.ctx) return;

    const config = MUSIC[name];
    if (!config) return;
    const bpm = config.bpm;
    const beat = 60 / bpm;
    const loopBeats = config.loopBeats;
    const loopSec = loopBeats * beat;

    const startLoop = () => {
      const t0 = this.ctx.currentTime + 0.05;
      // Drums.
      for (let b = 0; b < loopBeats; b += 0.5) {
        const t = t0 + b * beat;
        if (b % 2 === 0) this._kick(t);
        if (b % 2 === 1) this._snare(t);
        if (config.hihat) this._hat(t, 0.05);
      }
      // Bass.
      config.bass.forEach(({ note, beat: bt, dur }) => {
        this._bassNote(t0 + bt * beat, note, dur * beat);
      });
      // Lead melody.
      config.lead.forEach(({ note, beat: bt, dur }) => {
        this._leadNote(t0 + bt * beat, note, dur * beat, config.leadWave || 'square');
      });
      // Pad.
      if (config.pad) {
        config.pad.forEach(({ notes, beat: bt, dur }) => {
          this._padChord(t0 + bt * beat, notes, dur * beat);
        });
      }
    };

    startLoop();
    this._musicTimer = setInterval(startLoop, loopSec * 1000);
  }

  stopMusic() {
    if (this._musicTimer) clearInterval(this._musicTimer);
    this._musicTimer = null;
    this._musicNodes.forEach((n) => { try { n.stop(); } catch (_) {} });
    this._musicNodes = [];
    this._currentMusic = null;
  }

  _midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  _kick(t) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.6, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g); g.connect(this.musicGain);
    o.start(t); o.stop(t + 0.2);
  }
  _snare(t) {
    if (!this.ctx) return;
    const buffer = this.ctx.createBuffer(1, 0.15 * this.ctx.sampleRate, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = 0.25;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 1500;
    src.connect(f); f.connect(g); g.connect(this.musicGain);
    src.start(t);
  }
  _hat(t, vol) {
    if (!this.ctx) return;
    const buffer = this.ctx.createBuffer(1, 0.05 * this.ctx.sampleRate, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 6000;
    src.connect(f); f.connect(g); g.connect(this.musicGain);
    src.start(t);
  }

  _bassNote(t, midi, dur) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = this._midiToFreq(midi);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 600;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.01);
    g.gain.linearRampToValueAtTime(0.16, t + dur * 0.5);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(f); f.connect(g); g.connect(this.musicGain);
    o.start(t); o.stop(t + dur + 0.05);
  }

  _leadNote(t, midi, dur, wave = 'square') {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = wave;
    o.frequency.value = this._midiToFreq(midi);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.02);
    g.gain.linearRampToValueAtTime(0.10, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(this.musicGain);
    o.start(t); o.stop(t + dur + 0.05);
  }

  _padChord(t, notes, dur) {
    if (!this.ctx) return;
    notes.forEach((midi) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = this._midiToFreq(midi);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.3);
      g.gain.linearRampToValueAtTime(0.04, t + dur * 0.7);
      g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g); g.connect(this.musicGain);
      o.start(t); o.stop(t + dur + 0.05);
    });
  }

  // ---------- SFX ----------

  sfx(name) {
    if (!this.ctx) return;
    const fn = SFX[name];
    if (fn) fn(this);
  }

  _tone({ freq, freq2, dur = 0.12, type = 'square', vol = 0.3, attack = 0.005, release = 0.05 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freq2 != null) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.linearRampToValueAtTime(0, t + dur + release);
    o.connect(g); g.connect(this.sfxGain);
    o.start(t); o.stop(t + dur + release + 0.02);
  }

  _noise({ dur = 0.15, vol = 0.3, hp = 0, lp = 20000 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, dur * this.ctx.sampleRate, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    let node = src;
    if (hp > 0) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = hp;
      node.connect(f); node = f;
    }
    if (lp < 20000) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = lp;
      node.connect(f); node = f;
    }
    node.connect(g); g.connect(this.sfxGain);
    src.start(t);
  }
}

// ---------- Music definitions ----------

// Helper: convert a beat-sequenced array of notes.
function seq(notes, baseBeat = 0) {
  return notes.map(([note, beat, dur], i) => ({ note, beat: baseBeat + beat, dur }));
}

const MUSIC = {
  // Welt 1 – Schwarzwald: leichter Marsch, A-Moll.
  world1: {
    bpm: 132,
    loopBeats: 16,
    hihat: true,
    leadWave: 'square',
    bass: seq([
      [33, 0, 1], [33, 1, 1], [40, 2, 1], [33, 3, 1],
      [36, 4, 1], [36, 5, 1], [43, 6, 1], [36, 7, 1],
      [38, 8, 1], [38, 9, 1], [45, 10, 1], [38, 11, 1],
      [33, 12, 1], [33, 13, 1], [40, 14, 1], [43, 15, 1],
    ]),
    lead: seq([
      [69, 0, 0.5], [72, 0.5, 0.5], [76, 1, 1], [72, 2, 0.5], [69, 2.5, 0.5], [67, 3, 1],
      [72, 4, 0.5], [76, 4.5, 0.5], [79, 5, 1], [76, 6, 0.5], [72, 6.5, 0.5], [69, 7, 1],
      [74, 8, 0.5], [77, 8.5, 0.5], [81, 9, 1], [77, 10, 0.5], [74, 10.5, 0.5], [72, 11, 1],
      [69, 12, 0.5], [72, 12.5, 0.5], [76, 13, 1], [79, 14, 1], [81, 15, 1],
    ]),
    pad: [
      { notes: [57, 60, 64], beat: 0, dur: 4 },
      { notes: [60, 64, 67], beat: 4, dur: 4 },
      { notes: [62, 65, 69], beat: 8, dur: 4 },
      { notes: [57, 60, 64], beat: 12, dur: 4 },
    ],
  },

  // Welt 2 – Brauerei: dunkler, industriell, D-Moll.
  world2: {
    bpm: 118,
    loopBeats: 16,
    hihat: false,
    leadWave: 'sawtooth',
    bass: seq([
      [38, 0, 1.5], [38, 1.5, 0.5], [45, 2, 1.5], [38, 3.5, 0.5],
      [36, 4, 1.5], [36, 5.5, 0.5], [43, 6, 1.5], [36, 7.5, 0.5],
      [33, 8, 1.5], [33, 9.5, 0.5], [40, 10, 1.5], [33, 11.5, 0.5],
      [38, 12, 1.5], [41, 13.5, 0.5], [45, 14, 1], [48, 15, 1],
    ]),
    lead: seq([
      [62, 0, 1], [65, 1, 1], [69, 2, 1], [65, 3, 1],
      [60, 4, 1], [63, 5, 1], [67, 6, 1], [63, 7, 1],
      [57, 8, 1], [60, 9, 1], [64, 10, 1], [60, 11, 1],
      [62, 12, 2], [69, 14, 1], [72, 15, 1],
    ]),
    pad: [
      { notes: [50, 53, 57], beat: 0, dur: 4 },
      { notes: [48, 51, 55], beat: 4, dur: 4 },
      { notes: [45, 48, 52], beat: 8, dur: 4 },
      { notes: [50, 53, 57], beat: 12, dur: 4 },
    ],
  },

  // Welt 3 – Oktoberfest: zünftig, Dur-3/4-feeling in 4/4 verpackt.
  world3: {
    bpm: 144,
    loopBeats: 16,
    hihat: true,
    leadWave: 'square',
    bass: seq([
      [36, 0, 0.5], [48, 0.5, 0.5], [55, 1, 0.5], [48, 1.5, 0.5],
      [41, 2, 0.5], [53, 2.5, 0.5], [60, 3, 0.5], [53, 3.5, 0.5],
      [43, 4, 0.5], [55, 4.5, 0.5], [62, 5, 0.5], [55, 5.5, 0.5],
      [36, 6, 0.5], [48, 6.5, 0.5], [55, 7, 0.5], [48, 7.5, 0.5],
      [36, 8, 0.5], [48, 8.5, 0.5], [55, 9, 0.5], [48, 9.5, 0.5],
      [41, 10, 0.5], [53, 10.5, 0.5], [60, 11, 0.5], [53, 11.5, 0.5],
      [43, 12, 0.5], [55, 12.5, 0.5], [62, 13, 0.5], [55, 13.5, 0.5],
      [38, 14, 0.5], [50, 14.5, 0.5], [43, 15, 0.5], [36, 15.5, 0.5],
    ]),
    lead: seq([
      [72, 0, 0.5], [76, 0.5, 0.5], [79, 1, 1], [76, 2, 0.5], [72, 2.5, 0.5], [74, 3, 1],
      [77, 4, 0.5], [81, 4.5, 0.5], [84, 5, 1], [81, 6, 0.5], [77, 6.5, 0.5], [79, 7, 1],
      [79, 8, 0.5], [83, 8.5, 0.5], [86, 9, 1], [83, 10, 0.5], [79, 10.5, 0.5], [81, 11, 1],
      [76, 12, 0.5], [79, 12.5, 0.5], [84, 13, 1], [83, 14, 0.5], [81, 14.5, 0.5], [79, 15, 1],
    ]),
    pad: [
      { notes: [48, 52, 55], beat: 0, dur: 2 },
      { notes: [53, 57, 60], beat: 2, dur: 2 },
      { notes: [55, 59, 62], beat: 4, dur: 2 },
      { notes: [48, 52, 55], beat: 6, dur: 2 },
      { notes: [48, 52, 55], beat: 8, dur: 2 },
      { notes: [53, 57, 60], beat: 10, dur: 2 },
      { notes: [55, 59, 62], beat: 12, dur: 2 },
      { notes: [50, 53, 57], beat: 14, dur: 2 },
    ],
  },

  // Boss: schneller, treibender Rock.
  boss: {
    bpm: 160,
    loopBeats: 16,
    hihat: true,
    leadWave: 'sawtooth',
    bass: seq([
      [33, 0, 0.5], [33, 0.5, 0.5], [33, 1, 0.5], [40, 1.5, 0.5],
      [33, 2, 0.5], [33, 2.5, 0.5], [40, 3, 0.5], [43, 3.5, 0.5],
      [36, 4, 0.5], [36, 4.5, 0.5], [36, 5, 0.5], [43, 5.5, 0.5],
      [36, 6, 0.5], [36, 6.5, 0.5], [43, 7, 0.5], [46, 7.5, 0.5],
      [38, 8, 0.5], [38, 8.5, 0.5], [38, 9, 0.5], [45, 9.5, 0.5],
      [38, 10, 0.5], [38, 10.5, 0.5], [45, 11, 0.5], [48, 11.5, 0.5],
      [33, 12, 0.5], [33, 12.5, 0.5], [40, 13, 0.5], [43, 13.5, 0.5],
      [33, 14, 0.5], [36, 14.5, 0.5], [40, 15, 0.5], [43, 15.5, 0.5],
    ]),
    lead: seq([
      [69, 0, 1], [72, 1, 1], [76, 2, 1], [72, 3, 1],
      [72, 4, 1], [76, 5, 1], [79, 6, 1], [76, 7, 1],
      [74, 8, 1], [77, 9, 1], [81, 10, 1], [77, 11, 1],
      [69, 12, 0.5], [72, 12.5, 0.5], [76, 13, 1], [79, 14, 1], [81, 15, 1],
    ]),
  },
};

// ---------- SFX definitions ----------

const SFX = {
  jump: (a) => a._tone({ freq: 440, freq2: 880, dur: 0.12, type: 'square', vol: 0.25 }),
  doublejump: (a) => a._tone({ freq: 660, freq2: 1100, dur: 0.1, type: 'triangle', vol: 0.22 }),
  land: (a) => a._noise({ dur: 0.08, vol: 0.18, hp: 200, lp: 1200 }),
  coin: (a) => {
    a._tone({ freq: 988, dur: 0.05, type: 'square', vol: 0.18 });
    setTimeout(() => a._tone({ freq: 1319, dur: 0.1, type: 'square', vol: 0.2 }), 50);
  },
  pickup: (a) => {
    a._tone({ freq: 660, freq2: 1320, dur: 0.18, type: 'triangle', vol: 0.25 });
  },
  cigar: (a) => {
    a._tone({ freq: 440, freq2: 880, dur: 0.08, type: 'square', vol: 0.22 });
    setTimeout(() => a._tone({ freq: 660, freq2: 1100, dur: 0.1, type: 'square', vol: 0.22 }), 80);
    setTimeout(() => a._tone({ freq: 880, freq2: 1760, dur: 0.18, type: 'triangle', vol: 0.25 }), 160);
  },
  smokering: (a) => a._noise({ dur: 0.18, vol: 0.22, hp: 100, lp: 800 }),
  bottleSmash: (a) => {
    a._noise({ dur: 0.22, vol: 0.32, hp: 800, lp: 8000 });
    a._tone({ freq: 1200, freq2: 200, dur: 0.18, type: 'sawtooth', vol: 0.15 });
  },
  hit: (a) => {
    a._tone({ freq: 220, freq2: 80, dur: 0.28, type: 'sawtooth', vol: 0.32 });
    a._noise({ dur: 0.16, vol: 0.22, hp: 100, lp: 2400 });
  },
  death: (a) => {
    a._tone({ freq: 660, freq2: 60, dur: 0.6, type: 'sawtooth', vol: 0.32 });
  },
  stomp: (a) => a._tone({ freq: 220, freq2: 110, dur: 0.12, type: 'sine', vol: 0.3 }),
  grenade: (a) => {
    a._noise({ dur: 0.35, vol: 0.45, hp: 100, lp: 1200 });
    a._tone({ freq: 90, freq2: 40, dur: 0.4, type: 'sawtooth', vol: 0.32 });
  },
  bossHit: (a) => {
    a._tone({ freq: 80, freq2: 40, dur: 0.25, type: 'sawtooth', vol: 0.4 });
    a._noise({ dur: 0.18, vol: 0.3, hp: 400, lp: 3000 });
  },
  win: (a) => {
    [60, 64, 67, 72].forEach((n, i) => setTimeout(() => {
      a._tone({ freq: a._midiToFreq(n), dur: 0.2, type: 'square', vol: 0.3 });
    }, i * 130));
  },
  pause: (a) => a._tone({ freq: 220, dur: 0.06, type: 'square', vol: 0.2 }),
  combo: (a) => a._tone({ freq: 880, freq2: 1760, dur: 0.1, type: 'square', vol: 0.22 }),
};

export const audio = new Audio();
