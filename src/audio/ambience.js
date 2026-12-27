// City sound, after BiomeAmbience: a looping city ambience and background music, both whole-screen
// (not positional). Roblox plays a library city loop (9112819963) and three APM music tracks licensed
// for Roblox only, so none of them can be copied. The web version makes its own in the browser
// (Web Audio, no sound files):
//   - ambience: low traffic hum, cars passing now and then, birds, a far-off horn now and then
//   - music: a bright, bouncy loop in the same spirit as "It's Party Time" / "Happening"
// Volumes follow Roblox: music 0.35; the City ambience 0.5 x 0.4 = 0.2 while music plays.
// Browsers only allow sound after the first tap or key press, so it starts then.
const KEY = 'bf.sound';

export class CityAudio {
  constructor() {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    this.music = saved.music !== false;       // Roblox: MusicMuted attribute
    this.ambience = saved.ambience !== false; // Roblox: AmbienceEnabled attribute
    this.ctx = null;
    const start = () => { this.start(); removeEventListener('pointerdown', start, true); removeEventListener('keydown', start, true); };
    addEventListener('pointerdown', start, true);
    addEventListener('keydown', start, true);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
    });
  }

  save() { localStorage.setItem(KEY, JSON.stringify({ music: this.music, ambience: this.ambience })); this.#levels(); }
  setMusic(on) { this.music = on; this.save(); }
  setAmbience(on) { this.ambience = on; this.save(); }

  start() {
    if (this.ctx) return;
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.out = ctx.createGain(); this.out.connect(ctx.destination);
    this.ambGain = ctx.createGain(); this.ambGain.gain.value = 0; this.ambGain.connect(this.out);
    this.musGain = ctx.createGain(); this.musGain.gain.value = 0; this.musGain.connect(this.out);
    this.noise = this.#noiseBuffer();
    this.#traffic();
    this.#levels();
    this.next = { car: ctx.currentTime + 2, bird: ctx.currentTime + 1, horn: ctx.currentTime + 12 };
    this.beat = 0; this.beatTime = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.#schedule(), 100);
  }

  // the HICOP obby is far from the City: no traffic there
  setAway(away) { if (this.away === away) return; this.away = away; this.#levels(); }

  #levels() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const amb = this.ambience && !this.away ? (this.music ? 0.2 : 0.5) : 0;
    this.ambGain.gain.setTargetAtTime(amb, t, 0.6);              // eases like Roblox's 0.25-a-tick fade
    this.musGain.gain.setTargetAtTime(this.music ? 0.35 * 0.55 : 0, t, 0.6);
  }

  #noiseBuffer() {
    const len = this.ctx.sampleRate * 3, b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } // brown noise
    return b;
  }

  #traffic() {
    const ctx = this.ctx, src = ctx.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    const g = ctx.createGain(); g.gain.value = 0.55;
    src.connect(lp).connect(g).connect(this.ambGain); src.start();
  }

  #car(t) {
    const ctx = this.ctx, src = ctx.createBufferSource();
    src.buffer = this.noise; src.playbackRate.value = 1.6;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
    const pan = ctx.createStereoPanner(), g = ctx.createGain(), dur = 2.5 + Math.random() * 2, dir = Math.random() < 0.5 ? -1 : 1;
    bp.frequency.setValueAtTime(500, t); bp.frequency.linearRampToValueAtTime(900, t + dur / 2); bp.frequency.linearRampToValueAtTime(420, t + dur);
    pan.pan.setValueAtTime(-0.8 * dir, t); pan.pan.linearRampToValueAtTime(0.8 * dir, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + dur / 2); g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(bp).connect(g).connect(pan).connect(this.ambGain);
    src.start(t, Math.random() * 2); src.stop(t + dur);
  }

  #bird(t) {
    const ctx = this.ctx, n = 2 + Math.floor(Math.random() * 4), base = 2600 + Math.random() * 1600;
    const pan = ctx.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(this.ambGain);
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), s = t + i * 0.13;
      o.type = 'sine'; o.frequency.setValueAtTime(base, s); o.frequency.exponentialRampToValueAtTime(base * 1.35, s + 0.07);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.06, s + 0.015); g.gain.linearRampToValueAtTime(0, s + 0.09);
      o.connect(g).connect(pan); o.start(s); o.stop(s + 0.1);
    }
  }

  #horn(t) {
    const ctx = this.ctx, g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1200;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.03); g.gain.setValueAtTime(0.05, t + 0.32); g.gain.linearRampToValueAtTime(0, t + 0.4);
    for (const f of [392, 494]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + 0.42); }
    lp.connect(g).connect(this.ambGain);
  }

  // ---------- music: 120 bpm, 4 chords, bass, plucky melody, light drums ----------
  #note(t, f, len, type, vol, dest = this.musGain) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(g).connect(dest); o.start(t); o.stop(t + len + 0.02);
  }
  // the click when the logo arrives on the loading screen: a crisp tick, a short knock and a soft thump at the same moment
  click() {
    if (!this.ctx || (!this.music && !this.ambience)) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.005;
    const tone = (type, f0, f1, len, vol) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
      o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.02);
    };
    tone('square', 4200, 2600, 0.022, 0.16);
    tone('triangle', 1150, 620, 0.06, 0.34);
    tone('sine', 190, 62, 0.2, 0.6);
    const src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; hp.type = 'highpass'; hp.frequency.value = 2500;
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    src.connect(hp).connect(g).connect(this.out); src.start(t, Math.random()); src.stop(t + 0.04);
  }
  #drum(t, kind) {
    const ctx = this.ctx;
    if (kind === 'kick') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
      g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g).connect(this.musGain); o.start(t); o.stop(t + 0.2);
    } else {
      const src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = this.noise; hp.type = 'highpass'; hp.frequency.value = kind === 'hat' ? 7000 : 1800;
      const len = kind === 'hat' ? 0.04 : 0.14, vol = kind === 'hat' ? 0.12 : 0.3;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
      src.connect(hp).connect(g).connect(this.musGain); src.start(t, Math.random()); src.stop(t + len);
    }
  }

  #schedule() {
    const ctx = this.ctx, now = ctx.currentTime, ahead = now + 0.3;
    if (this.ambience) {
      if (now > this.next.car) { this.#car(now + 0.05); this.next.car = now + 3 + Math.random() * 6; }
      if (now > this.next.bird) { this.#bird(now + 0.05); this.next.bird = now + 2 + Math.random() * 5; }
      if (now > this.next.horn) { this.#horn(now + 0.05); this.next.horn = now + 18 + Math.random() * 25; }
    }
    if (!this.music) { this.beatTime = Math.max(this.beatTime, ahead); return; }
    const step = 0.25;                                    // eighth notes at 120 bpm
    const chords = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]]; // C Am F G
    const melody = [0, 2, 4, 2, 5, 4, 2, 0, 1, 2, 4, 5, 4, 2, 1, -1];
    const scale = [523.3, 587.3, 659.3, 784, 880, 1046.5];
    while (this.beatTime < ahead) {
      const b = this.beat, t = this.beatTime, bar = Math.floor(b / 8) % 4, chord = chords[bar];
      if (b % 8 === 0 || b % 8 === 3 || b % 8 === 6) this.#note(t, chord[0] / 2, 0.35, 'triangle', 0.22);   // bass
      if (b % 2 === 1) for (const f of chord) this.#note(t, f, 0.18, 'square', 0.025);                     // offbeat chords
      const m = melody[b % 16];
      if (m >= 0 && (Math.floor(b / 16) % 2 === 1 || b % 4 !== 3)) this.#note(t, scale[m], 0.2, 'triangle', 0.09);
      if (b % 4 === 0) this.#drum(t, 'kick');
      if (b % 8 === 4) this.#drum(t, 'snare');
      this.#drum(t, 'hat');
      this.beat++; this.beatTime += step;
    }
  }
}
