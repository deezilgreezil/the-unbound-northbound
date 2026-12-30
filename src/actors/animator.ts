import * as T from 'three';
import { clamp } from '../core/math';
/** Layered skeletal playback. Every clip is split into legs and torso halves, each half cross-fades on its own, and clip time is driven by hand so feet stay locked to ground speed. */
const LOWER = /^(root|hips|thigh|shin|foot|toe)/;
/** where each gait's own cycle sits against the shared one, so the same foot is down in both while they cross */
const AT: Record<string, number> = { walk: 0.06, n_limp: 0.06 };
const cache = new Map<string, { lo: T.AnimationClip; hi: T.AnimationClip; all: T.AnimationClip }>();
export type ClipSet = Record<string, T.AnimationClip>;
function split(c: T.AnimationClip) {
  let s = cache.get(c.uuid);
  if (!s) {
    const lo = c.tracks.filter((t) => LOWER.test(t.name)),
      hi = c.tracks.filter((t) => !LOWER.test(t.name));
    s = {
      lo: new T.AnimationClip(c.name + '_l', c.duration, lo),
      hi: new T.AnimationClip(c.name + '_h', c.duration, hi),
      all: c,
    };
    cache.set(c.uuid, s);
  }
  return s;
}
interface Lay {
  act: Map<string, T.AnimationAction>;
  w: Map<string, number>;
  /** how fast each weight is moving: a blend eases in as well as out */
  v: Map<string, number>;
  cur: string;
  t: number;
  rate: number;
  loop: boolean;
  fade: number;
  dur: number;
}
export class Animator {
  mx: T.AnimationMixer;
  lo: Lay;
  hi: Lay;
  hips: T.Object3D;
  rest: T.Vector3;
  bones: Record<string, T.Object3D> = {};
  raw = new T.Vector3();
  private saved = new Map<T.Object3D, T.Quaternion>();
  phase = 0;
  useOffset = true;
  hipsY = 0;
  constructor(
    public root: T.Object3D,
    public clips: ClipSet,
    public layered = true,
  ) {
    this.mx = new T.AnimationMixer(root);
    root.traverse((o) => {
      if ((o as any).isBone || o.name) this.bones[o.name] ??= o;
    });
    this.hips = this.bones.hips;
    this.rest = this.hips.position.clone();
    const L = (): Lay => ({ act: new Map(), w: new Map(), v: new Map(), cur: '', t: 0, rate: 1, loop: true, fade: 8, dur: 1 });
    this.lo = L();
    this.hi = L();
  }
  private action(l: Lay, n: string) {
    let a = l.act.get(n);
    if (!a) {
      const c = this.clips[n];
      if (!c) throw new Error('missing clip ' + n);
      const s = this.layered ? split(c)[l === this.lo ? 'lo' : 'hi'] : c;
      a = this.mx.clipAction(s);
      a.play();
      a.paused = true;
      a.setEffectiveWeight(0);
      l.act.set(n, a);
      l.w.set(n, 0);
    }
    return a;
  }
  dur(n: string) {
    return this.clips[n]?.duration || 1;
  }
  /** start or keep a clip on a layer */
  set(
    which: 'lo' | 'hi' | 'both',
    n: string,
    o: { rate?: number; loop?: boolean; fade?: number; t?: number; restart?: boolean } = {},
  ) {
    for (const l of which === 'both'
      ? this.layered
        ? [this.lo, this.hi]
        : [this.lo]
      : [which === 'lo' || !this.layered ? this.lo : this.hi]) {
      this.action(l, n);
      l.rate = o.rate ?? 1;
      l.loop = o.loop ?? true;
      l.fade = o.fade ?? 9;
      l.dur = this.dur(n);
      if (l.cur !== n || o.restart) {
        l.cur = n;
        l.t = o.t ?? 0;
      } else if (o.t !== undefined) l.t = o.t;
    }
  }
  /** blend several looping gaits at one shared phase; keeps weights normalised */
  private mixL: [string, number][] = [];
  private mixH: [string, number][] = [];
  gait(which: 'lo' | 'hi' | 'both', mix: [string, number][]) {
    for (const l of which === 'both' ? (this.layered ? [this.lo, this.hi] : [this.lo]) : [which === 'lo' ? this.lo : this.hi]) {
      for (const [n] of mix) this.action(l, n);
      l.cur = '#gait';
      if (l === this.lo) this.mixL = mix;
      else this.mixH = mix;
    }
  }
  inited = false; /** rotate a bone after the clip has been applied, in its parent's or in root space */
  add(b: T.Object3D | undefined, q: T.Quaternion, local = true) {
    if (!b) return;
    if (!this.saved.has(b)) this.saved.set(b, b.quaternion.clone());
    if (local) b.quaternion.multiply(q);
    else b.quaternion.premultiply(q);
  }
  /** the upper body's clips as they are mixed just now, each value counted by its share */
  share(v: Record<string, number>) {
    const l = this.layered ? this.hi : this.lo;
    let s = 0,
      t = 0;
    for (const [n, w] of l.w) {
      t += w;
      s += w * (v[n] || 0);
    }
    return t > 1e-6 ? s / t : v[l.cur] || 0;
  }
  done(which: 'lo' | 'hi' = 'lo') {
    const l = this[which];
    return !l.loop && l.t >= l.dur - 1e-3;
  }
  update(dt: number) {
    for (const l of this.layered ? [this.lo, this.hi] : [this.lo]) {
      const g = l.cur === '#gait' ? (l === this.lo ? this.mixL : this.mixH) : null;
      if (!g) {
        l.t += dt * l.rate;
        if (l.loop) {
          l.t %= l.dur;
          if (l.t < 0) l.t += l.dur;
        } else l.t = clamp(l.t, 0, l.dur - 1e-4);
      }
      let sum = 0;
      for (const [n, w] of l.w) {
        const tgt = g ? (g.find((m) => m[0] === n)?.[1] ?? 0) : n === l.cur ? 1 : 0;
        // a critically damped spring: no jerk at the start of a move, no overshoot at the end of it
        const om = 1.7 * (g ? 11 : l.fade),
          d = w - tgt,
          q = ((l.v.get(n) || 0) + om * d) * dt,
          e = Math.exp(-om * dt);
        l.v.set(n, ((l.v.get(n) || 0) - om * q) * e);
        let v = clamp(tgt + (d + q) * e);
        if (v < 0.004 && tgt === 0 && d >= 0) {
          v = 0;
          l.v.set(n, 0);
        }
        l.w.set(n, v);
        sum += v;
      }
      for (const [n, w] of l.w) {
        const a = l.act.get(n)!;
        const k = sum > 1e-7 ? w / sum : n === l.cur ? 1 : 0;
        a.enabled = k > 0;
        a.setEffectiveWeight(k);
        if (k > 0) {
          if (g && g.some((m) => m[0] === n)) a.time = ((this.phase + (AT[n] || 0)) % 1) * this.dur(n) * 0.9999;
          else if (n === l.cur) a.time = Math.min(l.t, this.dur(n) - 1e-4);
        }
      }
    }
    /* the mixer skips writes for unchanged values, so put back what we altered last frame first */ for (const [b, q] of this
      .saved)
      b.quaternion.copy(q);
    this.saved.clear();
    if (this.useOffset && this.inited) this.hips.position.copy(this.raw);
    this.mx.update(0);
    this.raw.copy(this.hips.position);
    this.inited = true;
    if (this.useOffset)
      this.hips.position.set(
        this.hips.position.x * this.rest.y + this.rest.x,
        this.hips.position.y * this.rest.y + this.rest.y,
        this.hips.position.z * this.rest.y + this.rest.z,
      );
    this.hipsY = this.hips.position.y;
  }
}
