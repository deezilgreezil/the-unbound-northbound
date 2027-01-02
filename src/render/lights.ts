import * as T from 'three';
import { clamp, damp, noise2 } from '../core/math';
export interface Src {
  x: number;
  y: number;
  z: number;
  color: T.Color;
  power: number;
  range: number;
  flicker: number;
  on: boolean;
  prio: number;
  k: number;
  seed: number;
  /** carried by somebody, so it outlives the ground they stand on */
  keep?: boolean;
  /** put it out for good */
  out?: () => void;
}
/** Many fires and lanterns, few GPU lights: the strongest nearby sources borrow a fixed pool, cross-fading so nothing pops. */
export class Lights {
  src: Src[] = [];
  pool: { l: T.PointLight; s: Src | null; f: number }[] = [];
  time = 0;
  constructor(
    public scene: T.Scene,
    public n = 5,
  ) {
    for (let i = 0; i < n; i++) {
      const l = new T.PointLight(0xffffff, 0, 10, 1.7);
      scene.add(l);
      this.pool.push({ l, s: null, f: 0 });
    }
  }
  add(x: number, y: number, z: number, color: number, power: number, range: number, o: Partial<Src> = {}): Src {
    const s: Src = {
      x,
      y,
      z,
      color: new T.Color(color),
      power,
      range,
      flicker: 0.25,
      on: true,
      prio: 1,
      k: 0,
      seed: this.src.length * 7.13,
      ...o,
    };
    this.src.push(s);
    return s;
  }
  remove(s: Src) {
    s.on = false;
    const i = this.src.indexOf(s);
    if (i >= 0) this.src.splice(i, 1);
  }
  update(dt: number, cam: T.Vector3, px: number, pz: number) {
    this.time += dt;
    for (const s of this.src) {
      if (!s.on || s.power <= 0) {
        s.k = 0;
        continue;
      }
      const d = Math.min(Math.hypot(s.x - px, s.z - pz), Math.hypot(s.x - cam.x, s.z - cam.z) + 1);
      s.k = d > s.range + 26 ? 0 : (s.prio * s.power * s.range) / (4 + d * d);
    }
    const best = this.src
      .filter((s) => s.k > 0)
      .sort((a, b) => b.k - a.k)
      .slice(0, this.n);
    const held = new Set(this.pool.map((p) => p.s));
    for (const p of this.pool)
      if (p.s && (!best.includes(p.s) || !p.s.on)) {
        p.f = damp(p.f, 0, 9, dt);
        if (p.f < 0.03 || !p.s.on) {
          p.s = null;
          p.f = 0;
        }
      }
    for (const s of best)
      if (!held.has(s)) {
        const p = this.pool.find((q) => !q.s);
        if (p) {
          p.s = s;
          p.f = 0;
        }
      }
    for (const p of this.pool) {
      const s = p.s;
      if (!s) {
        p.l.intensity = 0;
        continue;
      }
      if (best.includes(s)) p.f = damp(p.f, 1, 8, dt);
      const t = this.time;
      const fl = 1 - s.flicker * (0.5 * noise2(t * 7 + s.seed, 1) + 0.5 * noise2(t * 17 + s.seed, 5));
      p.l.position.set(
        s.x + s.flicker * 0.05 * (noise2(t * 5, s.seed) - 0.5),
        s.y + s.flicker * 0.06 * (noise2(t * 6, s.seed + 3) - 0.5),
        s.z,
      );
      p.l.color.copy(s.color);
      p.l.intensity = s.power * 2.4 * fl * clamp(p.f);
      p.l.distance = s.range;
    }
  }
  /** how well lit a spot is by placed lights, 0..1; stealth uses it */
  at(x: number, y: number, z: number) {
    let a = 0;
    for (const s of this.src)
      if (s.on) {
        const d = Math.hypot(s.x - x, s.y - y, s.z - z);
        if (d < s.range) a += (s.power / 14) * (1 - d / s.range) ** 2;
      }
    return clamp(a);
  }
}
