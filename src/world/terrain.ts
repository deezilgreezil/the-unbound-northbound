import * as T from 'three';
import { clamp, distPath, fbm2, lerp, noise2, smooth } from '../core/math';
/** Shared map constants. North is -z: every step the player makes toward freedom lowers z. */
export const WATER = -0.55;
export const PATHS = {
  yard: [
    [-12, 107],
    [-8, 103],
    [-3, 98],
    [0, 84],
    [1, 62],
    [0, 44],
    [0, 28],
  ],
  field: [
    [0, 28],
    [1, 14],
    [6, 4],
    [5, -8],
    [0, -22],
  ],
  wood: [
    [0, -22],
    [-9, -36],
    [4, -50],
    [8, -60],
    [-6, -70],
    [-17, -80],
    [-20, -88],
    [-12, -98],
    [2, -108],
    [4, -118],
  ],
  bog: [
    [8, -60],
    [20, -66],
    [31, -76],
    [36, -88],
  ],
  land: [
    [4, -142],
    [4, -150],
    [2, -156],
  ],
  walk: [
    [2, -156],
    [-3, -164],
    [-9, -171],
    [-10, -178],
  ],
} as Record<string, number[][]>;
export const CREEK = [
  [48, -66],
  [30, -70],
  [16, -76],
  [2, -75],
  [-10, -76.5],
  [-24, -72],
  [-48, -78],
];
export const DITCH = [
  [-48, 3],
  [-20, 1],
  [6, 2],
  [30, 4],
  [48, 2],
];
const flat = (x: number, z: number, cx: number, cz: number, r: number, f: number) =>
  1 - smooth(r, r + f, Math.hypot(x - cx, z - cz));
function ashcroft(x: number, z: number) {
  const forest = smooth(-20, -34, z) * (1 - smooth(-112, -122, z));
  let h = (fbm2(x * 0.045 + 7, z * 0.045, 4) - 0.5) * lerp(0.7, 3.4, forest) + (fbm2(x * 0.3, z * 0.3, 2) - 0.5) * 0.16;
  h += forest * 0.25;
  const wp = distPath(x, z, PATHS.wood).d;
  h = lerp(h, h * 0.55, forest * (1 - smooth(1.5, 6, wp)));
  const edge = smooth(36, 48, Math.abs(x));
  h += edge * edge * (z > -120 ? 2.2 : 0.4);
  for (const [cx, cz, r, f, y] of [
    [-14, 112, 7, 4, 0],
    [22, 40, 8, 4, 0],
    [-34, 50, 5, 3, 0],
    [4, -134, 15, 5, 0.1],
    [0, 28, 4, 5, 0],
    [-20, -88, 6, 4, 0.2],
  ] as number[][])
    h = lerp(h, y, flat(x, z, cx, cz, r, f));
  if (z > 28) h *= 0.55;
  if (z < 28 && z > -20)
    h =
      h * 0.4 +
      0.07 *
        Math.sin((x * Math.PI * 2) / 1.6) *
        smooth(26, 23, z) *
        smooth(-19, -16, z) *
        smooth(43, 40, Math.abs(x)) *
        smooth(2.2, 3.2, distPath(x, z, PATHS.field).d);
  h = Math.max(h, -0.38);
  const c = distPath(x, z, CREEK).d;
  h = lerp(h, -1.0, 1 - smooth(1.5, 4.4, c));
  const d = distPath(x, z, DITCH).d;
  h = lerp(h, -0.95, 1 - smooth(0.9, 2.3, d));
  if (z < -146) {
    const isl = flat(x, z, -10, -188, 11, 7),
      lnd = 1 - smooth(-151, -158, z);
    const b = -1.75 + fbm2(x * 0.09, z * 0.09, 3) * 1.0;
    h = Math.max(lerp(b, 0.12 + (h - 0) * 0.3, Math.max(isl, lnd)), b);
    if (Math.abs(x) > 40) h = Math.max(h, lerp(b, 0.4, smooth(40, 47, Math.abs(x))));
  }
  const bog = flat(x, z, 34, -86, 7, 6);
  h = lerp(h, -0.85 + 0.35 * noise2(x * 0.5, z * 0.5), bog);
  return h;
}
export type Surf = 'mud' | 'leaf' | 'soil' | 'grass' | 'water' | 'wood';
/** blend weights: leaf litter, mud, tilled soil, grass */
function ashSplat(x: number, z: number): [number, number, number, number] {
  let leaf = smooth(-14, -26, z),
    soil = smooth(30, 24, z) * smooth(-22, -16, z),
    mud = 0;
  for (const k in PATHS)
    mud = Math.max(mud, 1 - smooth(0.9, 2.6, distPath(x, z, PATHS[k]).d + (noise2(x * 0.7, z * 0.7) - 0.5) * 1.6));
  if (z > 28)
    mud = Math.max(mud, smooth(0.5, 0.68, fbm2(x * 0.12 + 3, z * 0.12, 3)) * 0.9, 1 - smooth(5, 10, Math.hypot(x + 14, z - 112)));
  mud = Math.max(
    mud,
    1 - smooth(2, 4.5, distPath(x, z, CREEK).d),
    1 - smooth(1.2, 2.8, distPath(x, z, DITCH).d),
    z < -112 && z > -152 ? 0.55 * smooth(24, 14, Math.abs(x - 4)) : 0,
  );
  if (z < -150) {
    mud = Math.max(mud, 0.6);
    leaf *= 0.6;
  }
  leaf *= 1 - mud;
  soil *= 1 - mud;
  const grass = Math.max(0, 1 - leaf - mud - soil);
  return [leaf, mud, soil, grass];
}
/** One chapter's ground: its shape, what covers it, and what stands and grows there. */
export interface Land {
  id: string;
  height(x: number, z: number): number;
  splat(x: number, z: number): [number, number, number, number];
  paths: Record<string, number[][]>;
  /** null leaves the planting to the first chapter's own rules */
  trees?: (o: PlantTools) => void;
  growth?: (o: PlantTools) => void;
  /** how far above the earth there may be something to stand on */
  deck?: number;
  /** how much further than usual can be seen from it */
  vista?: number;
}
export interface PlantTools {
  r: { range(a: number, b: number): number; next(): number; sign(): number };
  place(k: 'oak' | 'pine' | 'cypress' | 'dead', x: number, z: number, s?: number): void;
  far(x: number, z: number, d: number): boolean;
  clear(x: number, z: number, r: number): boolean;
  onPath(x: number, z: number): number;
  H(x: number, z: number): number;
  put(k: string, x: number, z: number, s?: number): void;
  density: number;
}
export const ASHCROFT: Land = { id: 'ashcroft', height: ashcroft, splat: ashSplat, paths: PATHS };
let land: Land = ASHCROFT;
export const useLand = (l: Land) => {
  land = l;
};
export const landNow = () => land;
export const height = (x: number, z: number) => land.height(x, z);
export const splat = (x: number, z: number) => land.splat(x, z);
export function surfaceAt(x: number, z: number, y: number): Surf {
  if (y < WATER + 0.02) return 'water';
  const [l, m, s, g] = land.splat(x, z);
  const b = Math.max(l, m, s, g);
  return b === m ? 'mud' : b === l ? 'leaf' : b === s ? 'soil' : 'grass';
}
export function buildTerrain(mat: T.Material, b: { x0: number; x1: number; z0: number; z1: number }) {
  const g = new T.Group(),
    S = 34,
    st = 1.0;
  for (let z0 = b.z0 - 14; z0 < b.z1 + 14; z0 += S)
    for (let x0 = b.x0 - 22; x0 < b.x1 + 22; x0 += S) {
      const n = S / st,
        geo = new T.BufferGeometry();
      const P: number[] = [],
        N: number[] = [],
        C: number[] = [],
        I: number[] = [];
      for (let j = 0; j <= n; j++)
        for (let i = 0; i <= n; i++) {
          const x = x0 + i * st,
            z = z0 + j * st,
            h = height(x, z);
          P.push(x, h, z);
          const e = 0.6;
          const nx = height(x - e, z) - height(x + e, z),
            nz = height(x, z - e) - height(x, z + e),
            L = Math.hypot(nx, 2 * e, nz);
          N.push(nx / L, (2 * e) / L, nz / L);
          const s = splat(x, z);
          C.push(s[0], s[1], s[2], clamp(0.62 + 0.6 * fbm2(x * 0.2 + 50, z * 0.2, 3)));
        }
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const a = j * (n + 1) + i;
          I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
        }
      geo.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      geo.setAttribute('splat', new T.Float32BufferAttribute(C, 4));
      geo.setIndex(I);
      geo.computeBoundingSphere();
      const J: number[] = [];
      for (let j = 0; j < n; j += 2)
        for (let i = 0; i < n; i += 2) {
          const a = j * (n + 1) + i,
            d = 2 * (n + 1);
          J.push(a, a + d, a + 2, a + 2, a + d, a + d + 2);
        }
      const lo = geo.clone();
      for (const k in geo.attributes) lo.setAttribute(k, geo.attributes[k]);
      lo.setIndex(J);
      const m = new T.Mesh(geo, mat);
      m.userData = { hi: geo, lo, x: x0 + S / 2, z: z0 + S / 2 };
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.name = 'terrain';
      g.add(m);
    }
  return g;
}
/** cached heights: gameplay samples the ground thousands of times a frame */
export class HeightCache {
  st = 0.5;
  nx: number;
  nz: number;
  a: Float32Array;
  constructor(
    public x0: number,
    public z0: number,
    x1: number,
    z1: number,
  ) {
    this.nx = Math.ceil((x1 - x0) / this.st) + 2;
    this.nz = Math.ceil((z1 - z0) / this.st) + 2;
    this.a = new Float32Array(this.nx * this.nz);
    for (let j = 0; j < this.nz; j++)
      for (let i = 0; i < this.nx; i++) this.a[j * this.nx + i] = height(x0 + i * this.st, z0 + j * this.st);
  }
  get = (x: number, z: number) => {
    const u = clamp((x - this.x0) / this.st, 0, this.nx - 1.001),
      v = clamp((z - this.z0) / this.st, 0, this.nz - 1.001),
      i = u | 0,
      j = v | 0,
      f = u - i,
      g = v - j,
      k = j * this.nx + i,
      a = this.a;
    return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + this.nx] * (1 - f) + a[k + this.nx + 1] * f) * g;
  };
}
