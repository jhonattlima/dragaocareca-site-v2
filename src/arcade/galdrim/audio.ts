// Sound made on the fly with Web Audio: the hiss of the skis, effects for every event, and music that follows the place.
// Each region has a root, a scale and a tempo (biomes.ts); combos and speed bring in more layers.
import type { Biome } from './biomes.ts';

type Voice = { o: OscillatorNode; g: GainNode };
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export class Audio {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private hiss: { f: BiquadFilterNode; g: GainNode } | null = null;
  private grind: { f: BiquadFilterNode; g: GainNode } | null = null;
  private rumble: { f: BiquadFilterNode; g: GainNode } | null = null;
  private bridgeVoice: Voice | null = null;
  sound = true;
  music = true;

  // Music state
  private biome: Biome | null = null;
  private intensity = 0;          // 0 menu, 0.4 descent, up to 1 with combos, speed and danger
  private danger = 0;
  private nextBeat = 0;
  private beat = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private crystalStreak = 0;
  private lastCrystal = 0;

  init() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.7;
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4;
        this.master.connect(comp).connect(this.ctx.destination);
        this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 0.8; this.sfxBus.connect(this.master);
        this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.32; this.musicBus.connect(this.master);
      } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.loops();
    if (!this.timer) this.timer = setInterval(() => this.schedule(), 40);
    this.apply();
  }
  private ready() { return !!this.ctx && this.ctx.state === 'running'; }
  setSound(on: boolean) { this.sound = on; this.apply(); }
  setMusic(on: boolean) { this.music = on; this.apply(); }
  private apply() {
    if (!this.ctx || !this.sfxBus || !this.musicBus) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(this.sound ? 0.8 : 0, t, 0.05);
    this.musicBus.gain.setTargetAtTime(this.sound && this.music ? 0.32 : 0, t, 0.2);
  }
  suspend() { this.ctx?.suspend().catch(() => {}); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); }

  private buffer() {
    if (!this.noiseBuf && this.ctx) {
      const c = this.ctx, len = c.sampleRate * 2;
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuf!;
  }
  private loop(type: BiquadFilterType, freq: number, q: number) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.buffer(); s.loop = true;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.value = 0;
    s.connect(f).connect(g).connect(this.sfxBus!);
    s.start();
    return { f, g };
  }
  private loops() {
    if (!this.ctx || this.hiss) return;
    this.hiss = this.loop('bandpass', 900, 0.7);
    this.grind = this.loop('bandpass', 3200, 6);
    this.rumble = this.loop('lowpass', 120, 0.8);
  }

  tone(freq: number, dur: number, type: OscillatorType, vol: number, toFreq = 0, delay = 0, bus: 'sfx' | 'music' = 'sfx') {
    if (!this.ready()) return;
    const c = this.ctx!, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (toFreq) o.frequency.exponentialRampToValueAtTime(toFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(bus === 'sfx' ? this.sfxBus! : this.musicBus!);
    o.start(t);
    o.stop(t + dur + 0.03);
  }
  noise(dur: number, vol: number, freq: number, q: number, attack = 0.005, type: BiquadFilterType = 'bandpass', toFreq = 0, delay = 0) {
    if (!this.ready()) return;
    const c = this.ctx!, t = c.currentTime + delay;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.buffer();
    s.loop = true;
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (toFreq) f.frequency.exponentialRampToValueAtTime(toFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f).connect(g).connect(this.sfxBus!);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  /** Every frame: skis on the snow, grinding, the avalanche behind. */
  frame(o: { speed: number; ground: boolean; ice: boolean; rail: string | null; avalancheNear: number; paused: boolean }) {
    if (!this.ctx || !this.hiss || !this.grind || !this.rumble) return;
    const t = this.ctx.currentTime, on = !o.paused;
    const level = on && o.ground ? Math.min(0.2, 0.025 + o.speed / 5200) : on ? 0.015 + Math.min(0.05, o.speed / 20000) : 0;
    this.hiss.g.gain.setTargetAtTime(level, t, 0.06);
    this.hiss.f.frequency.setTargetAtTime(o.ice ? 2600 + o.speed : 600 + o.speed * 0.9, t, 0.1);
    this.grind.g.gain.setTargetAtTime(on && o.rail ? 0.09 : 0, t, 0.03);
    this.grind.f.frequency.setTargetAtTime(o.rail === 'gelo' ? 4200 : o.rail === 'tronco' || o.rail === 'varal' ? 1400 : 2800, t, 0.05);
    this.rumble.g.gain.setTargetAtTime(on ? o.avalancheNear * 0.55 : 0, t, 0.2);
    this.danger = o.avalancheNear;
  }

  // ---------- Effects ----------
  jump() { this.noise(0.18, 0.12, 1800, 0.8, 0.01); this.tone(260, 0.16, 'sine', 0.1, 420); }
  land(impact: number, perfect: boolean) {
    const v = Math.min(0.42, 0.14 + impact / 3000);
    this.tone(120, 0.14, 'sine', v, 55); this.noise(0.12, v * 0.6, 2400, 1, 0.004);
    if (perfect) { this.tone(1318, 0.22, 'triangle', 0.07, 0, 0.02); this.tone(1976, 0.3, 'sine', 0.05, 0, 0.07); }
  }
  stumble() { this.tone(160, 0.2, 'triangle', 0.18, 90); this.noise(0.25, 0.2, 800, 0.8); }
  crash() { this.tone(90, 0.35, 'sine', 0.45, 40); this.noise(0.6, 0.32, 700, 0.6, 0.01); this.tone(220, 0.5, 'sawtooth', 0.05, 110, 0.05); }
  pickup(kind: string) {
    const now = this.ctx?.currentTime ?? 0;
    if (kind === 'cristal') {
      // Crystals in quick succession climb the scale of the place.
      this.crystalStreak = now - this.lastCrystal < 0.6 ? this.crystalStreak + 1 : 0;
      this.lastCrystal = now;
      const n = this.note(2 + Math.min(this.crystalStreak, 9), 2);
      this.tone(midi(n), 0.26, 'sine', 0.1); this.tone(midi(n + 7), 0.3, 'sine', 0.05, 0, 0.04);
    } else if (kind === 'raro') { [0, 4, 7, 12].forEach((s, i) => this.tone(midi(this.root() + 24 + s), 0.5, 'triangle', 0.07, 0, i * 0.05)); }
    else { this.tone(midi(this.root() + 12), 0.6, 'sine', 0.12); this.tone(midi(this.root() + 19), 0.7, 'sine', 0.06, 0, 0.08); }
  }
  trick(pts: number, chain: number) {
    const n = this.note(chain + 3, 2);
    this.tone(midi(n), 0.2, 'triangle', 0.08);
    if (pts >= 250) [0, 4, 7].forEach((s, i) => this.tone(midi(n + s + 12), 0.3, 'triangle', 0.06, 0, 0.05 + i * 0.06));
  }
  combo(mult: number) { for (let i = 0; i < Math.min(6, mult + 1); i++) this.tone(midi(this.note(i * 2, 3)), 0.32, 'triangle', 0.08, 0, i * 0.065); }
  comboLost() { [0, -3, -7].forEach((s, i) => this.tone(midi(this.root() + 12 + s), 0.22, 'square', 0.035, 0, i * 0.08)); }
  cast() { this.tone(2200, 0.25, 'triangle', 0.07, 900); this.noise(0.2, 0.08, 5000, 2, 0.005, 'highpass'); }
  shatter() {
    this.noise(0.4, 0.22, 4200, 1.5, 0.002, 'bandpass', 1800);
    for (let i = 0; i < 5; i++) this.tone(2400 + Math.random() * 2600, 0.14 + Math.random() * 0.2, 'sine', 0.04, 0, i * 0.025);
  }
  fizzle() { this.tone(180, 0.14, 'square', 0.04, 120); }
  bridge(on: boolean) {
    if (!this.ready()) return;
    const c = this.ctx!;
    if (on && !this.bridgeVoice) {
      const o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'triangle'; o.frequency.value = midi(this.root() + 24);
      lfo.frequency.value = 9; lg.gain.value = 18; lfo.connect(lg).connect(o.frequency); lfo.start();
      g.gain.value = 0.0001; g.gain.exponentialRampToValueAtTime(0.06, c.currentTime + 0.05);
      o.frequency.linearRampToValueAtTime(midi(this.root() + 31), c.currentTime + 2);
      o.connect(g).connect(this.sfxBus!); o.start();
      this.bridgeVoice = { o, g };
      this.noise(0.3, 0.1, 5200, 3, 0.005, 'highpass');
    } else if (!on && this.bridgeVoice) {
      const { o, g } = this.bridgeVoice;
      g.gain.setTargetAtTime(0.0001, c.currentTime, 0.05);
      o.stop(c.currentTime + 0.3);
      this.bridgeVoice = null;
    }
  }
  aura(on: boolean) { if (on) [0, 4, 7, 11, 14].forEach((s, i) => this.tone(midi(this.root() + 12 + s), 0.9, 'sine', 0.06, 0, i * 0.04)); }
  nearMiss() { this.noise(0.25, 0.14, 1200, 1.2, 0.01, 'bandpass', 3800); }
  region() { [0, 4, 7, 12].forEach((s, i) => this.tone(midi(this.root() + 12 + s), 0.6, 'triangle', 0.07, 0, i * 0.12)); }
  bear(phase: string) {
    if (phase === 'start') { this.noise(0.9, 0.3, 160, 3, 0.05, 'bandpass', 90); this.tone(70, 0.9, 'sawtooth', 0.12, 45); }
    else if (phase === 'frozen') { this.shatter(); this.tone(midi(this.root() + 24), 0.8, 'sine', 0.08); }
  }
  avalanche() { this.noise(2.2, 0.35, 90, 0.7, 0.4, 'lowpass', 60); }
  gust() { this.noise(1.4, 0.16, 500, 0.8, 0.3, 'bandpass', 1400); }
  click() { this.tone(880, 0.06, 'triangle', 0.05); }

  // ---------- Music ----------
  setBiome(b: Biome) { this.biome = b; }
  setIntensity(v: number) { this.intensity = Math.max(0, Math.min(1, v)); }
  private root() { return this.biome?.music.root ?? 62; }
  /** The n-th note of the scale of this place, `oct` octaves up. */
  private note(n: number, oct = 1) {
    const sc = this.biome?.music.scale ?? [0, 2, 4, 7, 9];
    return this.root() + 12 * (oct + Math.floor(n / sc.length)) + sc[((n % sc.length) + sc.length) % sc.length];
  }
  private schedule() {
    if (!this.ready() || !this.biome) return;
    const c = this.ctx!, ahead = c.currentTime + 0.14;
    const tempo = this.biome.music.tempo * (1 + this.danger * 0.12);
    const eighth = 60 / tempo / 2;
    if (this.nextBeat < c.currentTime - 0.2) this.nextBeat = c.currentTime + 0.05;
    while (this.nextBeat < ahead) { this.play(this.beat, this.nextBeat, eighth); this.nextBeat += eighth; this.beat++; }
  }
  private play(b: number, t: number, eighth: number) {
    if (!this.music || !this.sound) return;
    const I = this.intensity, bar = Math.floor(b / 8) % 4, step = b % 8;
    const chord = [0, 3, 4, 2][bar];
    // Pad: two soft voices per bar.
    if (step === 0) for (const k of [0, 2, 4]) this.pluck(midi(this.note(chord + k, 0)), eighth * 7.5, 'sine', 0.05, t, 0.4);
    // Arpeggio once the descent is on.
    if (I >= 0.3) {
      const pattern = [0, 2, 4, 2, 5, 4, 2, 4];
      if (step % (I > 0.7 ? 1 : 2) === 0) this.pluck(midi(this.note(chord + pattern[step], 1)), eighth * 1.6, 'triangle', 0.035 + I * 0.02, t, 0.005);
    }
    // Bass and a soft beat with combos, speed or danger.
    if (I >= 0.55) {
      if (step === 0 || step === 4) this.pluck(midi(this.note(chord, -1)), eighth * 3, 'triangle', 0.09, t, 0.005);
      if (step === 0 || step === 4) this.kick(t);
      if (step === 2 || step === 6) this.hat(t, 0.05);
      if (I > 0.8 && step % 2 === 1) this.hat(t, 0.025);
    }
  }
  private pluck(freq: number, dur: number, type: OscillatorType, vol: number, t: number, attack: number) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    o.connect(g).connect(this.musicBus!);
    o.start(t); o.stop(t + dur + 0.05);
  }
  private kick(t: number) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
    o.connect(g).connect(this.musicBus!); o.start(t); o.stop(t + 0.25);
  }
  private hat(t: number, vol: number) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.buffer(); f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0006, t + 0.05);
    s.connect(f).connect(g).connect(this.musicBus!); s.start(t, Math.random()); s.stop(t + 0.07);
  }
}
