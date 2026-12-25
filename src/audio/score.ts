import { assets } from '../core/assets';
import { clamp, damp } from '../core/math';
/** Every piece of the score, cut from the two recordings Deezil Greezil made for this game. docs/SOUNDTRACK.md says where each one came from. */
export type Cue =
  | 'title' | 'explore' | 'north' | 'sanctuary' | 'sorrow' | 'dread' | 'stealth' | 'suspicion' | 'pursuit' | 'combat' | 'combat_high' | 'boss' | 'freedom'
  | 'triumph' | 'reveal' | 'coda' | 'last_blow';
export type Want = Cue | 'none';
interface Info {
  gain: number;
  loop?: [number, number];
  start?: number;
}
interface Voice {
  cue: Cue;
  src: AudioBufferSourceNode;
  g: GainNode;
  dying: boolean;
}
/** seconds to fade in, seconds to fade out, how long a wish must last before it is granted, how long the piece then stays */
const FEEL: Record<Want, [number, number, number, number]> = {
  none: [1, 2.6, 1.4, 0],
  title: [0.4, 2.2, 0, 2],
  explore: [3.2, 2.6, 2.2, 10],
  north: [2.4, 3, 0.8, 10],
  sanctuary: [2.4, 3, 0.6, 6],
  sorrow: [1.6, 2.8, 0, 6],
  dread: [2, 1.6, 0.4, 5],
  stealth: [1.2, 1.2, 0.8, 4],
  suspicion: [0.6, 1, 0.25, 3],
  pursuit: [0.22, 1.4, 0.1, 3.5],
  combat: [0.12, 1.8, 0, 4],
  combat_high: [0.35, 1.6, 0.8, 7],
  boss: [0.1, 1.2, 0, 8],
  freedom: [1.2, 3, 0, 8],
  triumph: [0.1, 1.5, 0, 0],
  reveal: [0.1, 1, 0, 0],
  coda: [0.4, 1, 0, 0],
  last_blow: [0.02, 1, 0, 0],
};
/** danger may cut in on anything calmer than itself; calm has to wait its turn */
const HEAT: Record<string, number> = { none: 0, explore: 1, north: 1, sanctuary: 1, sorrow: 1, dread: 2, stealth: 2, suspicion: 3, pursuit: 4, combat: 5, combat_high: 6, boss: 7 };
export class Score {
  info: Partial<Record<Cue, Info>> = {};
  now: Want = 'none';
  private wish: Want = 'none';
  private wishT = 0;
  private heldT = 0;
  private voices: Voice[] = [];
  private bufs = new Map<Cue, AudioBuffer>();
  private wait = new Map<Cue, Promise<AudioBuffer | null>>();
  private sting: { cue: Cue; g: GainNode; src: AudioBufferSourceNode } | null = null;
  private bus: GainNode;
  private tone: BiquadFilterNode;
  private bed: GainNode;
  /** 0 a long way from trouble, 1 in the thick of it: opens the tone and lifts the level a little */
  intensity = 0.5;
  private k = 0.5;
  log: { t: number; cue: string }[] = [];
  constructor(
    private c: AudioContext,
    out: AudioNode,
  ) {
    this.bus = c.createGain();
    this.bed = c.createGain();
    this.tone = c.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 14000;
    this.tone.Q.value = 0.4;
    this.bed.connect(this.tone);
    this.tone.connect(this.bus);
    this.bus.connect(out);
    assets.json('audio/music/soundtrack.json').then((j) => (this.info = j as any));
  }
  /** fetch and decode one piece ahead of need; only a handful stay in memory at once, for the sake of phones */
  ready(cue: Cue): Promise<AudioBuffer | null> {
    const have = this.bufs.get(cue);
    if (have) {
      this.bufs.delete(cue);
      this.bufs.set(cue, have);
      return Promise.resolve(have);
    }
    let p = this.wait.get(cue);
    if (!p) {
      p = fetch(`audio/music/${cue}.mp3`)
        .then((r) => r.arrayBuffer())
        .then((b) => this.c.decodeAudioData(b))
        .then((b) => {
          this.bufs.set(cue, b);
          for (const k of this.bufs.keys()) {
            if (this.bufs.size <= 6) break;
            if (k !== cue && k !== this.now && !this.voices.some((v) => v.cue === k)) this.bufs.delete(k);
          }
          return b;
        })
        .catch(() => null)
        .finally(() => this.wait.delete(cue));
      this.wait.set(cue, p);
    }
    return p;
  }
  /** say what the moment calls for, every frame; the change comes when it has been true for long enough */
  want(cue: Want, dt: number) {
    this.heldT += dt;
    if (cue === this.now) {
      this.wish = cue;
      this.wishT = 0;
      return;
    }
    if (cue !== this.wish) {
      this.wish = cue;
      this.wishT = 0;
    }
    this.wishT += dt;
    const up = (HEAT[cue] ?? 9) > (HEAT[this.now] ?? 9);
    if (this.wishT < FEEL[cue][2]) return;
    if (!up && this.heldT < FEEL[this.now][3]) return;
    this.play(cue);
  }
  /** change now */
  play(cue: Want) {
    if (cue === this.now) return;
    const was = this.now;
    this.now = this.wish = cue;
    this.heldT = this.wishT = 0;
    this.log.push({ t: this.c.currentTime, cue });
    if (this.log.length > 200) this.log.shift();
    const t = this.c.currentTime,
      hot = (HEAT[cue] ?? 0) >= 4,
      out = hot ? 0.7 : FEEL[was][1];
    for (const v of this.voices)
      if (!v.dying) {
        v.dying = true;
        v.g.gain.cancelScheduledValues(t);
        v.g.gain.setTargetAtTime(0, t, out / 3);
        v.src.stop(t + out * 2 + 0.2);
      }
    if (cue === 'none') return;
    this.ready(cue).then((b) => {
      if (b && this.now === cue && !this.voices.some((v) => v.cue === cue && !v.dying)) this.start(cue, b);
    });
  }
  private start(cue: Cue, b: AudioBuffer) {
    const q = this.info[cue] || { gain: -3 },
      c = this.c,
      s = c.createBufferSource(),
      g = c.createGain(),
      t = c.currentTime;
    s.buffer = b;
    if (q.loop) {
      s.loop = true;
      s.loopStart = q.loop[0];
      s.loopEnd = q.loop[1];
    }
    g.gain.value = 0;
    g.gain.setTargetAtTime(Math.pow(10, q.gain / 20), t, FEEL[cue][0] / 3);
    s.connect(g);
    g.connect(this.bed);
    s.start(t, q.start || 0);
    const v: Voice = { cue, src: s, g, dying: false };
    this.voices.push(v);
    s.onended = () => {
      g.disconnect();
      this.voices.splice(this.voices.indexOf(v), 1);
      // a piece that plays once hands over to the quiet one
      if (!v.dying && this.now === cue) this.play(cue === 'freedom' ? 'sorrow' : 'none');
    };
  }
  /** a short piece laid over the top, with everything under it pulled down */
  once(cue: Cue, duck = 0.12) {
    this.ready(cue).then((b) => {
      if (!b) return;
      const c = this.c,
        t = c.currentTime,
        s = c.createBufferSource(),
        g = c.createGain();
      this.hush(0.5);
      s.buffer = b;
      g.gain.value = 0;
      g.gain.setTargetAtTime(Math.pow(10, (this.info[cue]?.gain ?? -2) / 20), t, FEEL[cue][0] / 3);
      s.connect(g);
      g.connect(this.bus);
      s.start(t);
      this.bed.gain.setTargetAtTime(duck, t, 0.25);
      this.bed.gain.setTargetAtTime(1, t + b.duration - 0.8, 0.7);
      const me = (this.sting = { cue, g, src: s });
      this.log.push({ t, cue: '+' + cue });
      s.onended = () => {
        g.disconnect();
        if (this.sting === me) this.sting = null;
      };
    });
  }
  hush(d = 0.8) {
    const t = this.c.currentTime;
    if (this.sting) {
      this.sting.g.gain.cancelScheduledValues(t);
      this.sting.g.gain.setTargetAtTime(0, t, d / 3);
      this.sting.src.stop(t + d * 2);
      this.sting = null;
    }
    this.bed.gain.cancelScheduledValues(t);
    this.bed.gain.setTargetAtTime(1, t, d / 3);
  }
  update(dt: number) {
    this.k = damp(this.k, clamp(this.intensity), 1.6, dt);
    const t = this.c.currentTime,
      calm = (HEAT[this.now] ?? 9) < 5 && this.now !== 'title';
    this.tone.frequency.setTargetAtTime(calm ? 2600 + 11400 * this.k * this.k : 15000, t, 0.2);
    this.bus.gain.setTargetAtTime(calm ? 0.8 + 0.32 * this.k : 1, t, 0.2);
  }
  /** what is sounding right now, for the tests */
  sounding() {
    return this.voices.filter((v) => !v.dying).map((v) => ({ cue: v.cue, gain: v.g.gain.value }));
  }
}
