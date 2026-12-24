import { assets } from '../core/assets';
import { settings } from '../core/settings';
import { bus } from '../core/events';
import { clamp } from '../core/math';
type Loop = { src: AudioBufferSourceNode; g: GainNode; to: number; pan?: PannerNode };
const MUS = ['title', 'explore', 'suspense', 'pursuit', 'combat', 'boss', 'sanctuary'] as const;
export type Track = (typeof MUS)[number] | 'none';
/** Web Audio mixer: positional effects with muffling through walls, crossfading score layers, ambient beds, generated reverb. */
export class Sound {
  ctx: AudioContext | null = null;
  buf = new Map<string, AudioBuffer>();
  idx: Record<string, [number, number, number]> = {};
  bin: ArrayBuffer | null = null;
  master!: GainNode;
  sfx!: GainNode;
  mus!: GainNode;
  amb!: GainNode;
  voice!: GainNode;
  rev!: ConvolverNode;
  revG!: GainNode;
  loops = new Map<string, Loop>();
  music = new Map<string, Loop>();
  track: Track = 'none';
  ears = { x: 0, y: 0, z: 0 };
  occl: (x: number, y: number, z: number) => boolean = () => false;
  log: string[] = [];
  private last = new Map<string, number>();
  private dec = new Map<string, Promise<AudioBuffer | null>>();
  indoor = 0;
  duck = 1;
  muted = false;
  async load() {
    const [j, b] = await Promise.all([assets.json('audio/sfx.json'), assets.bin('audio/sfx.bin')]);
    this.idx = j as any;
    this.bin = b as ArrayBuffer;
  }
  /** must be called from a tap or key press */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    let c: AudioContext;
    try {
      c = new AC();
    } catch {
      return;
    }
    this.ctx = c;
    const G = (to: AudioNode, v = 1) => {
      const g = c.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -10;
    lim.ratio.value = 6;
    lim.attack.value = 0.003;
    lim.release.value = 0.2;
    lim.connect(c.destination);
    this.master = G(lim, settings.master);
    this.sfx = G(this.master, settings.sfx);
    this.mus = G(this.master, settings.music);
    this.amb = G(this.master, settings.ambience);
    this.voice = G(this.master, 1);
    this.rev = c.createConvolver();
    const n = c.sampleRate * 1.7,
      ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        lp += (Math.random() * 2 - 1 - lp) * (0.5 - 0.4 * t);
        d[i] = lp * Math.pow(1 - t, 3.2);
      }
    }
    this.rev.buffer = ir;
    this.revG = G(this.master, 0.35);
    this.rev.connect(this.revG);
    bus.on('settings', () => this.levels());
    this.levels();
    this.prime();
    bus.emit('audio-ready');
  }
  levels() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : settings.master, t, 0.05);
    this.sfx.gain.setTargetAtTime(settings.sfx, t, 0.05);
    this.mus.gain.setTargetAtTime(settings.music * 0.62 * this.duck, t, 0.3);
    this.amb.gain.setTargetAtTime(settings.ambience * 0.75, t, 0.1);
  }
  mute(v: boolean) {
    this.muted = v;
    this.levels();
  }
  private decode(n: string) {
    if (this.buf.has(n)) return Promise.resolve(this.buf.get(n)!);
    let p = this.dec.get(n);
    if (!p) {
      const e = this.idx[n];
      if (!e || !this.bin || !this.ctx) return Promise.resolve(null);
      p = this.ctx
        .decodeAudioData(this.bin.slice(e[0], e[0] + e[1]))
        .then((b) => {
          this.buf.set(n, b);
          return b;
        })
        .catch(() => null);
      this.dec.set(n, p);
    }
    return p;
  }
  private async prime() {
    for (const n of Object.keys(this.idx)) {
      await this.decode(n);
    }
  }
  names(p: string) {
    return Object.keys(this.idx).filter((k) => k === p || (k.startsWith(p) && /^\d+$/.test(k.slice(p.length))));
  }
  private fam = new Map<string, string[]>();
  /** play a sound or a random member of its numbered family */
  play(
    n: string,
    o: {
      x?: number;
      y?: number;
      z?: number;
      v?: number;
      r?: number;
      ref?: number;
      gap?: number;
      wet?: number;
      delay?: number;
    } = {},
  ) {
    if (this.log.push(n) > 400) this.log.splice(0, 200);
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    let f = this.fam.get(n);
    if (!f) this.fam.set(n, (f = this.names(n)));
    if (!f.length) return;
    const now = c.currentTime;
    if (o.gap && now - (this.last.get(n) ?? -9) < o.gap) return;
    this.last.set(n, now);
    const nm = f[(Math.random() * f.length) | 0];
    const b = this.buf.get(nm);
    if (!b) {
      this.decode(nm);
      return;
    }
    const s = c.createBufferSource();
    s.buffer = b;
    s.playbackRate.value = (o.r ?? 1) * (0.95 + Math.random() * 0.1);
    const g = c.createGain();
    g.gain.value = o.v ?? 1;
    let out: AudioNode = g;
    if (o.x !== undefined) {
      const d = Math.hypot(o.x - this.ears.x, o.z! - this.ears.z);
      if (d > 75) return;
      const p = c.createPanner();
      p.panningModel = 'equalpower';
      p.distanceModel = 'inverse';
      p.refDistance = o.ref ?? 3;
      p.rolloffFactor = 1.25;
      p.maxDistance = 90;
      p.positionX.value = o.x;
      p.positionY.value = o.y ?? 1;
      p.positionZ.value = o.z!;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = this.occl(o.x, o.y ?? 1.2, o.z!) ? 900 : clamp(19000 - d * 330, 1800, 19000);
      g.connect(lp);
      lp.connect(p);
      out = p;
    }
    s.connect(g);
    out.connect(this.sfx);
    const wet = o.wet ?? 0.12 + this.indoor * 0.2;
    if (wet > 0) {
      const w = c.createGain();
      w.gain.value = wet;
      out.connect(w);
      w.connect(this.rev);
    }
    s.start(now + (o.delay || 0));
  }
  /** ambient bed; volume glides to v */
  async loop(id: string, n: string, v: number, pos?: { x: number; y: number; z: number; ref?: number }) {
    const c = this.ctx;
    if (!c) return;
    const e = this.loops.get(id);
    if (e) {
      if (e.to !== v) {
        e.to = v;
        e.g.gain.setTargetAtTime(v, c.currentTime, 0.6);
      }
      return;
    }
    if (v <= 0) return;
    const ph: Loop = { src: null as any, g: c.createGain(), to: v };
    ph.g.gain.value = 0;
    this.loops.set(id, ph);
    const b = await this.decode(n);
    if (!b) return;
    const s = c.createBufferSource();
    s.buffer = b;
    s.loop = true;
    s.loopStart = 0.03;
    s.loopEnd = Math.max(0.1, b.duration - 0.05);
    s.connect(ph.g);
    if (pos) {
      const p = c.createPanner();
      p.panningModel = 'equalpower';
      p.distanceModel = 'inverse';
      p.refDistance = pos.ref ?? 2.2;
      p.rolloffFactor = 1.5;
      p.positionX.value = pos.x;
      p.positionY.value = pos.y;
      p.positionZ.value = pos.z;
      ph.g.connect(p);
      p.connect(this.amb);
    } else ph.g.connect(this.amb);
    ph.src = s;
    s.start(0, Math.random() * b.duration * 0.5);
    ph.g.gain.setTargetAtTime(ph.to, c.currentTime, 0.8);
  }
  stopLoops() {
    const c = this.ctx;
    if (!c) return;
    for (const [k, l] of this.loops) {
      l.g.gain.setTargetAtTime(0, c.currentTime, 0.3);
      const s = l.src;
      setTimeout(() => {
        try {
          s?.stop();
        } catch {
          /* done */
        }
      }, 1500);
      this.loops.delete(k);
    }
  }
  /** the score: one track fades up, the rest fall away and are freed */
  async setTrack(t: Track, fade = 1.6) {
    if (this.track === t) return;
    this.track = t;
    const c = this.ctx;
    if (!c) return;
    for (const [k, m] of this.music)
      if (k !== t && m.to !== 0) {
        m.to = 0;
        m.g.gain.setTargetAtTime(0, c.currentTime, fade / 3);
      }
    if (t === 'none') return;
    const have = this.music.get(t);
    if (have) {
      have.to = 1;
      have.g.gain.setTargetAtTime(1, c.currentTime, fade / 3);
      return;
    }
    const m: Loop = { src: null as any, g: c.createGain(), to: 1 };
    m.g.gain.value = 0;
    m.g.connect(this.mus);
    this.music.set(t, m);
    let b = this.buf.get('m_' + t);
    if (!b) {
      try {
        const r = await fetch(`audio/m_${t}.mp3`);
        b = await c.decodeAudioData(await r.arrayBuffer());
        this.buf.set('m_' + t, b);
      } catch {
        this.music.delete(t);
        return;
      }
    }
    const s = c.createBufferSource();
    s.buffer = b;
    s.loop = true;
    s.loopStart = 0.025;
    s.loopEnd = b.duration - 0.03;
    s.connect(m.g);
    s.start();
    m.src = s;
    m.g.gain.setTargetAtTime(m.to, c.currentTime, fade / 3);
  }
  update(cam: { x: number; y: number; z: number }, fx: number, fz: number) {
    this.ears = cam;
    const c = this.ctx;
    if (!c) return;
    const l = c.listener as any;
    if (l.positionX) {
      l.positionX.value = cam.x;
      l.positionY.value = cam.y;
      l.positionZ.value = cam.z;
      l.forwardX.value = fx;
      l.forwardY.value = 0;
      l.forwardZ.value = fz;
    } else {
      l.setPosition(cam.x, cam.y, cam.z);
      l.setOrientation(fx, 0, fz, 0, 1, 0);
    }
  }
}
export const sound = new Sound();
