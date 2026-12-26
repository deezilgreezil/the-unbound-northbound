import type { World } from './world';
import { Rng } from '../core/math';
import { dye } from './landing';
import { wagon } from './layout';
import { pigs } from './harrow';
/** Something to get behind, wherever a man with a gun has open ground in front of him. Each place uses what it would have lying about. */
type Kind = 'bales' | 'crates' | 'casks' | 'logs' | 'rank' | 'wall' | 'baskets' | 'wagon' | 'pigs';
const SPOTS: Record<string, [Kind, number, number, number][]> = {
  ashcroft: [
    ['rank', 1, 50.5, 0.12],
    ['casks', 5, 56, -0.42],
    ['bales', -3, 40, -1.4],
    ['crates', -15, 52, 0.14],
    ['rank', -9, 34, 0.45],
    ['logs', 0, 69, -0.12],
    ['bales', 38, 57, 0.51],
    ['wall', 33, 42, 0.13],
    ['casks', 41, 50, 1.47],
    ['crates', 28, 57, -0.56],
    ['baskets', 6, -2, -0.55],
    ['wagon', -4, 7, 1.9],
    ['baskets', -3, -4, -1.4],
    ['wall', -3, -14, 0.19],
    ['bales', 14, 8, -0.93],
    ['baskets', 13, -3, 1.38],
    ['logs', 16, -12, -0.1],
    ['wall', -30, -3, -0.16],
    ['baskets', -26, 13, -1.36],
    ['logs', -23, -6, 0.27],
    ['baskets', -37, -8, -0.86],
  ],
  bayou: [
    ['logs', -5, 78, 0.88],
    ['crates', -19, 72, 1.22],
    ['casks', 0, 87, 0.76],
    ['casks', -6, 71, -0.64],
    ['logs', -13, 75.4, 0.96],
    ['logs', 22, -9, -1.25],
    ['crates', 39, -28, -0.84],
  ],
  piney: [
    ['logs', 20, 79, -0.34],
    ['logs', 17, 94, -0.66],
    ['rank', 8, 86, 0.99],
    ['logs', 24, 101, 0.54],
    ['rank', 12, -81, -0.78],
    ['crates', 17, -96, -0.56],
    ['logs', 27, -90, -1.24],
    ['logs', 13, -73, -1.39],
    ['crates', 11, -101, 0.14],
  ],
  landing: [
    ['casks', -20.4, -49, 0.71],
  ],
  ohio: [
    ['rank', -4.4, 42, 0.59],
    ['wall', 1.6, 47, 0.1],
    ['logs', 1.6, 37.6, 0],
    ['wall', 8.6, 48, -1.17],
    ['casks', 3, 12, -1.54],
    ['bales', 3, 20, -1.47],
    ['crates', -1, 5, -0.76],
    ['crates', -20, 10, 1.22],
    ['casks', -6, 24, 0.29],
  ],
  harrow: [
    ['rank', 6.4, -72, 1.03],
    ['rank', -6.6, -71, -1.03],
    ['logs', 0.4, -65.6, 0.17],
    ['rank', -4.6, -93, 0.52],
    ['rank', 3.4, -94, 0.07],
    ['pigs', 1.6, 19.4, -1.01],
    ['pigs', -4.4, 7.4, 1.56],
    ['casks', 10.6, 6.4, -0.56],
  ],
};
function bales(w: World, x: number, z: number, yaw: number, r: Rng) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  for (const u of [-0.62, 0.62]) w.prop('works', 'bale', x + u * c, z - u * s, { y: w.H(x, z) - 0.03, yaw: yaw + r.range(-0.08, 0.08) });
  w.prop('works', 'bale', x + 0.1 * c, z - 0.1 * s, { y: w.H(x, z) + top(w, 'works', 'bale') - 0.05, yaw: yaw + r.range(-0.25, 0.25), col: false });
}
function top(w: World, a: 'works' | 'props', n: string) {
  const g = w.at[a].geo[n];
  g.computeBoundingBox();
  return g.boundingBox!.max.y;
}
function crates(w: World, x: number, z: number, yaw: number, r: Rng) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    h = w.H(x, z) - 0.02;
  w.prop('props', 'crate', x - 0.55 * c, z + 0.55 * s, { y: h, yaw: yaw + r.range(-0.1, 0.1), s: 1.4 });
  w.prop('props', 'crate', x + 0.5 * c, z - 0.5 * s, { y: h, yaw: yaw + r.range(-0.1, 0.1), s: 1.4 });
  w.prop('props', 'crate', x - 0.4 * c, z + 0.4 * s, { y: h + top(w, 'props', 'crate') * 1.4, yaw: yaw + r.range(-0.5, 0.5), s: 1 });
}
function casks(w: World, x: number, z: number, yaw: number, r: Rng) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    h = w.H(x, z) - 0.02;
  for (const [u, v] of [
    [-0.78, 0],
    [0, 0.06],
    [0.78, -0.03],
  ])
    w.prop('props', 'barrel', x + u * c + v * s, z - u * s + v * c, { y: h, yaw: r.range(0, 6), s: 1.22, col: 'cyl' });
}
function logs(w: World, x: number, z: number, yaw: number, r: Rng) {
  const b = w.b.at(x, w.H(x, z), z, yaw);
  for (const [y, v, n] of [
    [0.2, -0.36, 0],
    [0.2, 0.36, 0],
    [0.2, 0, 0],
    [0.52, -0.18, 0.1],
    [0.52, 0.18, 0.1],
    [0.84, 0.0, 0.2],
  ]) {
    dye(b, r.range(0.7, 1.05), r.range(0, 0.1));
    b.board('bark', r.range(-0.12, 0.12), y, v, 2.9 - n, 0.36, 0.36, { plank: false, rx: r.range(-0.4, 0.4) });
  }
  dye(b);
  b.solid(0, 0, 2.8, 0.95, -0.3, 1.0, { sight: false, vault: true });
}
function rank(w: World, x: number, z: number, yaw: number, r: Rng) {
  const b = w.b.at(x, w.H(x, z), z, yaw);
  for (let k = 0; k < 5; k++)
    for (let j = 0; j < 9; j++) {
      dye(b, r.range(0.65, 1.1), r.range(0, 0.14));
      b.board('bark', -1.12 + j * 0.27 + (k % 2) * 0.1, 0.12 + k * 0.24, r.range(-0.03, 0.03), 0.25, 0.24, 0.62, { plank: false, rz: r.range(-0.3, 0.3) });
    }
  dye(b);
  for (const u of [-1.34, 1.34]) b.board('beam', u, 0.6, 0, 0.1, 1.5, 0.1, { plank: false, rz: r.range(-0.05, 0.05) });
  b.solid(0, 0, 2.7, 0.66, -0.3, 1.24, { sight: false });
}
/** laid dry, out of whatever the field gave up */
function wall(w: World, x: number, z: number, yaw: number, r: Rng) {
  const b = w.b.at(x, w.H(x, z), z, yaw);
  for (let k = 0; k < 5; k++) {
    let u = -1.58 + k * 0.11 - r.range(0, 0.2);
    while (u < 1.45 - k * 0.09) {
      const L = Math.min(r.range(0.24, 0.62), 1.66 - k * 0.09 - u),
        H = r.range(0.19, 0.29);
      if (L > 0.12) {
        dye(b, r.range(0.5, 1.05), r.range(-0.04, 0.1));
        b.board('plaster', u + L / 2, 0.1 + k * 0.212, r.range(-0.08, 0.08), L - 0.01, H, 0.58 - k * 0.05, { plank: false, ry: r.range(-0.22, 0.22), rz: r.range(-0.16, 0.16), rx: r.range(-0.1, 0.1) });
      }
      u += Math.max(L, 0.12);
    }
  }
  dye(b);
  b.solid(0, 0, 3.0, 0.56, -0.3, 1.06, { sight: false, vault: true });
}
/** split oak, and what a day's picking weighs */
function baskets(w: World, x: number, z: number, yaw: number, r: Rng) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    h = w.H(x, z) - 0.03;
  for (const [u, v] of [
    [-0.84, 0],
    [0, 0.12],
    [0.84, -0.05],
  ]) {
    const X = x + u * c + v * s,
      Z = z - u * s + v * c;
    w.col.add({ kind: 1, x: X, z: Z, r: 0.42, y0: h, y1: h + 1.0, sight: false } as any);
    const b = w.b.at(X, h, Z);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.283;
      dye(b, r.range(0.95, 1.35), 0.08);
      b.board('planks', Math.sin(a) * 0.36, 0.45, Math.cos(a) * 0.36, 0.16, 0.92, 0.03, { ry: a, rx: 0.08 });
      for (const [q, R] of [[0.2, 0.36], [0.55, 0.385], [0.9, 0.415]] as const) b.board('beam', Math.sin(a + 0.2) * R, q, Math.cos(a + 0.2) * R, 0.19, 0.05, 0.03, { plank: false, ry: a + 0.2 });
    }
    dye(b, 1.25, 0.02);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * 6.28 * 1.6,
        q = i < 3 ? 0.08 : 0.25;
      b.board('linen', Math.cos(a) * q, 0.93 + (0.3 - q) * 0.5 + r.range(-0.02, 0.03), Math.sin(a) * q, 0.22, 0.17, 0.2, { plank: false, ry: r.range(0, 3), rx: r.range(-0.6, 0.6), rz: r.range(-0.6, 0.6) });
    }
    dye(b);
  }
}
const F: Record<Kind, (w: World, x: number, z: number, yaw: number, r: Rng) => void> = { bales, crates, casks, logs, rank, wall, baskets, wagon, pigs: (w, x, z, yaw) => pigs(w, x, z, yaw, 5) };
export function shelter(w: World, id: string) {
  const r = new Rng(909);
  for (const [k, x, z, yaw] of SPOTS[id] || []) {
    F[k](w, x, z, yaw, r);
    if (k === 'wagon' || k === 'pigs') continue;
    w.keep(x, z, 1.6, 1.6);
    w.cover.push({ x, z, r: 1.4 });
  }
}
