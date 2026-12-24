import * as T from 'three';
export const V3 = T.Vector3;
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** frame-rate independent approach */
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrap = (a: number) => {
  a = (a + Math.PI) % (Math.PI * 2);
  return a < 0 ? a + Math.PI : a - Math.PI;
};
export const dampAngle = (a: number, b: number, k: number, dt: number) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
export const turnTo = (a: number, b: number, max: number) => {
  const d = wrap(b - a);
  return Math.abs(d) <= max ? b : a + Math.sign(d) * max;
};
export const dist2 = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
/** heading such that yaw 0 looks along +z */
export const yawOf = (dx: number, dz: number) => Math.atan2(dx, dz);
export class Rng {
  s: number;
  constructor(seed = 1) {
    this.s = seed >>> 0 || 1;
  }
  next() {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) {
    return a + (b - a) * this.next();
  }
  int(a: number, b: number) {
    return Math.floor(this.range(a, b + 1));
  }
  pick<A>(a: A[]) {
    return a[Math.floor(this.next() * a.length)];
  }
  sign() {
    return this.next() < 0.5 ? -1 : 1;
  }
}
/** gameplay randomness, reseedable so automated runs repeat */
export const rnd = new Rng(1857);
export function hash2(x: number, y: number) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise2(x: number, y: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  let fx = x - ix,
    fy = y - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(ix, iy), hash2(ix + 1, iy), fx), lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), fx), fy);
}
export function fbm2(x: number, y: number, o = 4) {
  let a = 0.5,
    r = 0,
    t = 0;
  for (let i = 0; i < o; i++) {
    r += a * noise2(x, y);
    t += a;
    a *= 0.5;
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
  }
  return r / t;
}
/** distance from a point to a polyline, with the parameter along it */
export function distPath(x: number, z: number, pts: number[][]) {
  let best = 1e9,
    along = 0,
    acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i],
      [bx, bz] = pts[i + 1];
    const dx = bx - ax,
      dz = bz - az,
      L2 = dx * dx + dz * dz;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / L2);
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) {
      best = d;
      along = acc + t * Math.sqrt(L2);
    }
    acc += Math.sqrt(L2);
  }
  return { d: best, s: along };
}
