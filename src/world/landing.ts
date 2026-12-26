import * as T from 'three';
import { World } from './world';
import { Builder } from './builder';
import { Collision } from './collision';
import { WATER, type Land, type PlantTools } from './terrain';
import { fence } from './layout';
import { inkify } from '../render/ink';
import { Rng, distPath, fbm2, lerp, noise2, smooth } from '../core/math';
/** Chapter five's ground: Mercy Landing, one street and a wharf on a river that runs north. All invented; what was sold there was not. North is -z. */
const Q = Math.PI / 2;
export const LANDING_PATHS: Record<string, number[][]> = {
  road: [
    [6, 96],
    [3, 78],
    [-1, 62],
    [0, 48],
    [0, 30],
    [0, 12],
    [0, 3],
  ],
  forge: [
    [0, 24],
    [-7, 22.5],
    [-13, 22],
  ],
  west: [
    [-7, 22],
    [-9.4, 15],
    [-15.4, 7],
    [-16.4, -6],
    [-14, -18.5],
    [-15, -30],
  ],
  pen: [
    [0, 9],
    [8, 8],
    [14, 7.5],
  ],
  wharf: [
    [-14, -50],
    [-5, -50],
    [8, -50],
    [16, -50],
  ],
};
/** the sale house */
export const HALL = { x: 0, z: -11, hx: 10, hz: 10 };
/** the wall between the gallery and the rooms behind it */
export const BACK = -16;
/** where they are kept */
export const LONG = { x: -5, z: -36, hx: 5.6, hz: 11 };
export const SMITHY = { x: -17, z: 22 };
export const PEN = { x: 17.4, z: 8 };
const flat = (x: number, z: number, cx: number, cz: number, hx: number, hz: number, f: number) => {
  const d = Math.max(Math.abs(x - cx) - hx, Math.abs(z - cz) - hz);
  return 1 - smooth(0, f, d);
};
function height(x: number, z: number) {
  const rough = (fbm2(x * 0.2 + 9, z * 0.2, 3) - 0.5) * 0.24;
  let h = 1.0 + (fbm2(x * 0.03 + 4, z * 0.03 + 8, 3) - 0.5) * 1.8 + rough + smooth(48, 92, z) * 3.4;
  // the street and everything built along it stands on one level
  h = lerp(h, 0.62 + rough * 0.35, flat(x, z, 0, 0, 25, 47, 12));
  const p = distPath(x, z, LANDING_PATHS.road).d;
  h = lerp(h, h - 0.1, 1 - smooth(1.6, 3.4, p));
  // and then the river
  h = lerp(h, -2.2, smooth(-50.6, -56, z + (noise2(x * 0.15, 3) - 0.5) * 1.6));
  return h + smooth(29, 40, Math.abs(x)) * 1.7 * smooth(-54, -46, z);
}
function splat(x: number, z: number): [number, number, number, number] {
  const e = (noise2(x * 0.7, z * 0.7) - 0.5) * 1.5;
  const p = Math.min(...Object.values(LANDING_PATHS).map((q) => distPath(x, z, q).d));
  let mud = 1 - smooth(1.4, 3.6, p + e);
  mud = Math.max(
    mud,
    0.85 * flat(x, z, 0, 22, 5, 26, 2.5),
    0.8 * flat(x, z, PEN.x, PEN.z, 6, 5, 2),
    0.75 * flat(x, z, 0, -51, 26, 3, 2.5),
    0.6 * flat(x, z, SMITHY.x + 3, SMITHY.z, 3, 4, 3),
  );
  const wood = Math.max(smooth(25, 31, Math.abs(x)), smooth(56, 62, z));
  const leaf = (1 - mud) * wood * 0.9;
  return [leaf, mud, 0, Math.max(0, 1 - leaf - mud)];
}
const LOTS: [number, number, number, number][] = [
  [HALL.x, HALL.z, HALL.hx + 3, HALL.hz + 3],
  [LONG.x, LONG.z, LONG.hx + 2, LONG.hz + 3],
  [SMITHY.x, SMITHY.z, 5, 4.5],
  [PEN.x, PEN.z, 8, 7],
];
const built = (x: number, z: number) =>
  (Math.abs(x) < 24 && z < 56 && z > -60) || LOTS.some(([a, b, c, d]) => Math.abs(x - a) < c && Math.abs(z - b) < d);
function trees(o: PlantTools) {
  const { r } = o;
  o.place('oak', 13.4, 47.5, 1.15);
  o.place('oak', -20.5, 9.5, 1.05);
  o.place('dead', 22.6, -30, 1.0);
  o.place('oak', -21.4, -40, 1.0);
  for (let n = 0; n < 2400; n++) {
    const x = r.range(-54, 54),
      z = r.range(-52, 112);
    if (built(x, z) || o.onPath(x, z) < 4.4 || !o.clear(x, z, 1.4)) continue;
    if (!o.far(x, z, Math.abs(x) > 40 ? 3.8 : 5)) continue;
    const t = r.next();
    o.place(t < 0.55 ? 'oak' : t < 0.8 ? 'pine' : 'dead', x, z, r.range(0.8, 1.08));
  }
}
function growth(o: PlantTools) {
  const { r } = o,
    N = Math.round(5200 * o.density);
  for (let n = 0; n < N; n++) {
    const x = r.range(-46, 46),
      z = r.range(-57, 104);
    if (!o.clear(x, z, 0.35)) continue;
    const p = o.onPath(x, z),
      h = o.H(x, z);
    if (p < 2.2) continue;
    const t = r.next();
    if (z < -51.5) {
      if (h > WATER - 0.5 && Math.abs(x + 1) > 12 && t < 0.55) o.put(t < 0.4 ? 'reed' : 'fern', x, z, r.range(0.6, 1.1));
      continue;
    }
    if (h < WATER + 0.05) continue;
    const town = Math.abs(x) < 24 && z < 56;
    if (town) {
      if (Math.abs(x) < 7 && z > 0) continue;
      if (t < 0.22) o.put(t < 0.16 ? 'grass' : 'weed', x, z, r.range(0.35, 0.7));
      continue;
    }
    if (t < 0.42) o.put('grass', x, z, r.range(0.7, 1.2));
    else if (t < 0.52) o.put('weed', x, z, r.range(0.6, 1));
    else if (t < 0.62 && p > 3) o.put('shrub', x, z, r.range(0.6, 1.1));
    else if (t < 0.7) o.put('fern', x, z, r.range(0.8, 1.3));
  }
}
export const LANDING: Land = { id: 'landing', height, splat, paths: LANDING_PATHS, trees, growth };

/** one uncovered glass and she has to look */
export interface Mirror {
  i: number;
  x: number;
  y: number;
  z: number;
  /** where he stands to pull the cloth */
  at: { x: number; z: number };
  yaw: number;
  cloth: T.Object3D;
  glass: T.Mesh;
  shards: T.Object3D;
  open: boolean;
  broken: boolean;
  /** how far the cloth has fallen */
  k: number;
}
export interface Cell {
  id: string;
  n: number;
  x: number;
  z: number;
  /** the middle of the room behind the door */
  cx: number;
  cz: number;
  door: any;
  side: number;
}
export function buildLanding(w: World) {
  w.ref.start = { x: 3.2, z: 80 };
  hall(w);
  longRoom(w);
  smithy(w);
  street(w);
  pen(w);
  wharf(w);
  boat(w);
  margins(w);
  for (const [x, z, r] of [
    [5.2, 57, 1.8],
    [-18.6, -12.4, 1.7],
    [-15.8, -40.4, 1.7],
    [12.4, -47.6, 1.6],
  ])
    w.wallow(x, z, r);
}
export type Op = { a: number; b: number; y0: number; y1: number };
/** a wall laid in solid courses, with holes left for doors and windows */
export function lay(
  b: Builder,
  mat: string,
  a0: number,
  a1: number,
  at: number,
  y0: number,
  y1: number,
  ops: Op[],
  o: { axis?: 'x' | 'z'; t?: number; uv?: number; shade?: number; col?: boolean; surf?: string } = {},
) {
  const t = o.t ?? 0.3,
    es = [...new Set([a0, a1, ...ops.flatMap((q) => [q.a, q.b])])].sort((p, q) => p - q);
  const put = (c: number, n: number, p: number, q: number) => {
    if (q - p < 0.02) return;
    if (o.axis === 'z') b.slab(mat, at, (p + q) / 2, c, t, q - p, n, o.uv ?? 0.5, o.shade ?? 1);
    else b.slab(mat, c, (p + q) / 2, at, n, q - p, t, o.uv ?? 0.5, o.shade ?? 1);
    if (o.col === false) return;
    const s = { surf: o.surf || 'brick' };
    o.axis === 'z' ? b.solid(at, c, t, n, p, q, s) : b.solid(c, at, n, t, p, q, s);
  };
  for (let i = 0; i < es.length - 1; i++) {
    const c = (es[i] + es[i + 1]) / 2,
      n = es[i + 1] - es[i],
      q = ops.find((e) => e.a < c && e.b > c);
    if (!q) put(c, n, y0, y1);
    else {
      put(c, n, y0, q.y0);
      put(c, n, q.y1, y1);
    }
  }
}
/** colour for the next pieces: how dark, how far toward red */
export const dye = (b: Builder, tint = 1, warm = 0) => {
  b.tint = tint;
  b.warm = warm;
};
export function loose(w: World, f: (b: Builder) => void, x = 0, y = 0, z = 0, yaw = 0) {
  const b = new Builder(new Collision());
  b.at(0, 0, 0);
  f(b);
  const g = new T.Group(),
    m = b.mesh(w.mats);
  m.children.forEach((c) => (c.matrixAutoUpdate = true));
  g.add(m);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  w.group.add(g);
  return g;
}
let glassTex: T.CanvasTexture | null = null,
  crackTex: T.CanvasTexture | null = null;
/** old silver: a pale sky at the top, a dark room at the bottom, two strokes of light */
function silver(cracked: boolean) {
  if (cracked ? crackTex : glassTex) return (cracked ? crackTex : glassTex)!;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d')!,
    q = g.createLinearGradient(0, 0, 40, 256);
  q.addColorStop(0, '#b9c8d8');
  q.addColorStop(0.5, '#5f7590');
  q.addColorStop(1, '#1b2436');
  g.fillStyle = q;
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = 'rgba(240,248,255,.55)';
  for (const [x, n] of [
    [30, 16],
    [58, 7],
  ]) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + n, 0);
    g.lineTo(x + n - 62, 256);
    g.lineTo(x - 62, 256);
    g.fill();
  }
  if (cracked) {
    const r = new Rng(4);
    g.lineCap = 'round';
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * 6.283 + r.range(-0.15, 0.15);
      let x = 66,
        y = 104;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += Math.cos(a) * 28 + r.range(-9, 9);
        y += Math.sin(a) * 28 + r.range(-9, 9);
        g.lineTo(x, y);
      }
      g.strokeStyle = '#0b0d14';
      g.lineWidth = 3.4;
      g.stroke();
      g.strokeStyle = '#eef4fa';
      g.lineWidth = 1;
      g.stroke();
    }
    g.fillStyle = '#0b0d14';
    for (let i = 0; i < 9; i++) {
      const x = r.range(8, 120),
        y = r.range(20, 236);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + r.range(9, 26), y + r.range(-14, 14));
      g.lineTo(x + r.range(-9, 14), y + r.range(14, 34));
      g.fill();
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  if (cracked) crackTex = t;
  else glassTex = t;
  return t;
}
export const crackedGlass = () => silver(true);
export const wholeGlass = () => silver(false);
function hall(w: World) {
  const { x: X, z: Z, hx, hz } = HALL,
    y = w.H(X, Z) + 0.5,
    b = w.b.at(X, y, Z),
    top = 5.1,
    N = -hz,
    F = hz,
    M = BACK - Z; // the dividing wall, in the house's own measure
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + top + 1 });
  w.keep(X, Z, hx + 1.6, hz + 3.4);
  // ---- outside: brick below, plaster front, a cornice, six columns
  const win = (c: number, n = 0.62): Op => ({ a: c - n, b: c + n, y0: 0.95, y1: 3.4 });
  lay(b, 'white', -hx, hx, F, -0.9, top + 0.7, [{ a: -1.0, b: 1.0, y0: 0, y1: 2.9 }, win(-7), win(-4), win(4), win(7)], {
    uv: 0.35,
    shade: 0.92,
  });
  lay(b, 'brick', -hz, hz, -hx, -0.9, top + 0.7, [{ a: -8.05, b: -6.95, y0: 0, y1: 2.15 }, win(-1.2), win(2.4), win(6)], {
    axis: 'z',
    uv: 0.8,
  });
  lay(b, 'brick', -hz, hz, hx, -0.9, top + 0.7, [win(-7.5, 0.5), win(-1.2), win(2.4), win(6)], { axis: 'z', uv: 0.8 });
  lay(b, 'brick', -hx, hx, N, -0.9, top + 0.7, [{ a: -5.6, b: -4.4, y0: 0, y1: 2.15 }], { uv: 0.8 });
  lay(b, 'planks', -hx, hx, M, 0, top, [{ a: -0.7, b: 0.7, y0: 0, y1: 2.35 }], { t: 0.18, uv: 0.5, shade: 0.8, surf: 'wood' });
  // the wall between the service passage and the office
  lay(b, 'planks', -hz, M, 3, 0, top, [{ a: -8.1, b: -7.0, y0: 0, y1: 2.1 }], {
    axis: 'z',
    t: 0.14,
    uv: 0.5,
    shade: 0.8,
    surf: 'wood',
  });
  b.slab('plankd', 0, top + 0.72, 0, hx * 2 + 0.3, 0.12, hz * 2 + 0.3, 0.4, 0.5);
  b.slab('white', 0, top + 0.55, F + 0.5, hx * 2 + 0.7, 0.34, 1.4, 0.4, 0.95);
  b.slab('white', 0, top + 0.95, F + 0.2, hx * 2 + 0.4, 0.5, 0.5, 0.4, 0.9);
  for (const x of [-8.6, -5.5, -2.2, 2.2, 5.5, 8.6]) {
    const n = 8;
    for (let k = 0; k < n / 2; k++)
      b.board('white', x, 2.45, F + 0.95, 0.5, 4.9, 0.5, { plank: false, ry: (k / n) * Math.PI, uv: 0.4, shade: 1.15 });
    b.board('white', x, 0.12, F + 0.95, 0.78, 0.26, 0.78, { plank: false });
    b.board('white', x, 4.98, F + 0.95, 0.78, 0.2, 0.78, { plank: false });
    b.solid(x, F + 0.95, 0.56, 0.56, -0.9, 5, { surf: 'wood' });
  }
  // a temple front, for a house that calls itself a charity
  for (let k = 0; k < 9; k++) b.slab('white', 0, top + 1.72 + k * 0.24, F + 0.45, 13.6 - k * 1.5, 0.25, 0.9, 0.4, 0.85);
  for (const s of [-1, 1]) b.beam('white', [s * 7.4, top + 1.6, F + 0.75], [0, top + 3.95, F + 0.75], 0.24);
  b.slab('white', 0, top + 1.5, F + 0.6, 15, 0.22, 1.5, 0.4, 1);
  // porch and steps
  b.slab('planks', 0, -0.25, F + 0.85, hx * 2, 0.4, 1.6, 0.5, 0.9);
  b.solid(0, F + 0.85, hx * 2, 1.6, -1, -0.05, { walk: true, solid: false, sight: false, surf: 'wood' });
  for (let k = 0; k < 3; k++) {
    b.slab('white', 0, -0.2 - k * 0.17, F + 1.85 + k * 0.36, 4.4, 0.16, 0.42, 0.5, 0.9);
    b.solid(0, F + 1.85 + k * 0.36, 4.4, 0.42, -1, -0.12 - k * 0.17, { walk: true, solid: false, sight: false, surf: 'wood' });
  }
  // what the front says it is
  sign(w, X, y + top + 1.0, Z + F + 0.5, 0, ['LADIES\u2019 BENEVOLENT SOCIETY', 'FOR THE RELIEF OF THE AFFLICTED'], 9.6, 0.62);
  // ---- windows: tall, lit, curtained from inside
  const pane = (px: number, pz: number, ax: 'x' | 'z', n = 0.62) => {
    const s = ax === 'x' ? [n * 2, 2.45, 0.05] : [0.05, 2.45, n * 2];
    b.board('pane', px, 2.17, pz, s[0], s[1], s[2], { plank: false });
    for (const k of [-1, 0, 1])
      ax === 'x'
        ? b.board('white', px, 2.17 + k * 0.82, pz, n * 2 + 0.1, 0.06, 0.12, { plank: false })
        : b.board('white', px, 2.17 + k * 0.82, pz, 0.12, 0.06, n * 2 + 0.1, { plank: false });
    ax === 'x'
      ? b.board('white', px, 2.17, pz, 0.06, 2.5, 0.12, { plank: false })
      : b.board('white', px, 2.17, pz, 0.12, 2.5, 0.06, { plank: false });
    ax === 'x'
      ? b.solid(px, pz, n * 2, 0.1, 0.95, 3.4, { sight: false })
      : b.solid(px, pz, 0.1, n * 2, 0.95, 3.4, { sight: false });
  };
  for (const x of [-7, -4, 4, 7]) pane(x, F, 'x');
  for (const z of [-1.2, 2.4, 6]) for (const x of [-hx, hx]) pane(x, z, 'z');
  pane(hx, -7.5, 'z', 0.5);
  // ---- floors, and the gallery's green walls
  b.slab('floor', 0, -0.06, (F + M) / 2, hx * 2 - 0.3, 0.12, F - M, 0.5, 0.78);
  b.slab('floor', 0, -0.06, (N + M) / 2, hx * 2 - 0.3, 0.12, M - N, 0.5, 0.62);
  b.solid(0, 0, hx * 2, hz * 2, -0.9, 0, { walk: true, solid: false, sight: false, surf: 'wood' });
  b.slab('white', 0, top + 0.06, (F + M) / 2, hx * 2 - 0.3, 0.1, F - M, 0.3, 0.62);
  b.slab('plankd', 0, 3.2, (N + M) / 2, hx * 2 - 0.3, 0.1, M - N, 0.5, 0.6);
  const skin = (a: number, c: number, at: number, ax: 'x' | 'z', ops: Op[], s: number) => {
    lay(b, 'green', a, c, at + s * 0.17, 1.15, top, ops, { axis: ax, t: 0.03, uv: 0.3, col: false });
    lay(b, 'white', a, c, at + s * 0.18, 0, 1.12, ops, { axis: ax, t: 0.05, uv: 0.4, col: false, shade: 0.74 });
    lay(b, 'white', a, c, at + s * 0.2, 1.1, 1.18, ops, { axis: ax, t: 0.09, uv: 0.4, col: false, shade: 0.9 });
    lay(b, 'white', a, c, at + s * 0.21, top - 0.26, top, [], { axis: ax, t: 0.13, uv: 0.4, col: false, shade: 0.9 });
  };
  skin(-hx + 0.15, hx - 0.15, F, 'x', [{ a: -1.0, b: 1.0, y0: 0, y1: 2.9 }, win(-7), win(-4), win(4), win(7)], -1);
  skin(M + 0.1, F - 0.15, -hx, 'z', [win(-1.2), win(2.4), win(6)], 1);
  skin(M + 0.1, F - 0.15, hx, 'z', [win(-1.2), win(2.4), win(6)], -1);
  skin(-hx + 0.15, hx - 0.15, M - 0.06, 'x', [{ a: -0.7, b: 0.7, y0: 0, y1: 2.35 }], 1);
  // red curtains, drawn
  for (const x of [-7, -4, 4, 7]) curtain(b, x, F - 0.32, 'x');
  for (const z of [-1.2, 2.4, 6]) {
    curtain(b, -hx + 0.32, z, 'z');
    curtain(b, hx - 0.32, z, 'z');
  }
  // the block. They have put a carpet on it
  b.slab('planks', 0, 0.17, M + 1.35, 5.4, 0.34, 2.3, 0.5, 0.8);
  b.solid(0, M + 1.35, 5.4, 2.3, -0.2, 0.34, { walk: true, solid: false, sight: false, surf: 'wood' });
  dye(b, 0.8);
  b.board('velvet', 0, 0.355, M + 1.35, 4.9, 0.03, 2.0, { plank: false });
  b.board('velvet', 0, 0.012, 3.0, 2.3, 0.025, 11.6, { plank: false });
  dye(b);
  b.board('white', 0, 0.36, M + 2.44, 5.4, 0.05, 0.12, { plank: false });
  // a desk for whoever calls the numbers
  const desk = loose(
    w,
    (q) => {
      q.board('plankd', 0, 0.55, 0, 0.9, 1.1, 0.5, { plank: false });
      q.board('planks', 0, 1.13, 0, 1.05, 0.06, 0.62, { rx: 0.24 });
    },
    X + 1.75,
    y + 0.34,
    Z + M + 1.5,
    -0.35,
  );
  // twelve little gilt chairs
  const seats: T.Object3D[] = [desk];
  const sc: any[] = [b.solid(1.75, M + 1.5, 0.95, 0.6, 0.3, 1.4, { sight: false })];
  const at: number[][] = [];
  for (let r = 0; r < 3; r++)
    for (const x of [-5.2, -3.9, -2.6, 2.6, 3.9, 5.2]) {
      const z = 0.6 + r * 1.75;
      at.push([x, z]);
      sc.push(b.solid(x, z, 0.46, 0.46, 0, 0.9, { sight: false, vault: true }));
    }
  seats.push(
    loose(
      w,
      (q) => {
        for (const [x, z] of at) {
          q.board('velvet', x, 0.47, z, 0.42, 0.07, 0.42, { plank: false });
          for (const a of [-0.18, 0.18]) {
            q.board('gilt', x + a, 0.22, z - 0.18, 0.035, 0.44, 0.035, { plank: false });
            q.board('gilt', x + a, 0.47, z + 0.19, 0.035, 0.94, 0.035, { plank: false, rx: 0.06 });
          }
          for (const h of [0.66, 0.9]) q.board('gilt', x, h, z + 0.2, 0.4, 0.06, 0.03, { plank: false });
        }
      },
      X,
      y,
      Z,
    ),
  );
  // chandeliers
  for (const [x, z] of [
    [-4.4, 0.4],
    [4.4, 0.4],
  ]) {
    const n = 8,
      cy = 3.75;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.283,
        c = ((k + 1) / n) * 6.283;
      b.beam(
        'iron',
        [x + Math.cos(a) * 0.75, cy, z + Math.sin(a) * 0.75],
        [x + Math.cos(c) * 0.75, cy, z + Math.sin(c) * 0.75],
        0.05,
      );
      b.board('white', x + Math.cos(a) * 0.75, cy + 0.12, z + Math.sin(a) * 0.75, 0.05, 0.2, 0.05, { plank: false });
      b.board('glow', x + Math.cos(a) * 0.75, cy + 0.27, z + Math.sin(a) * 0.75, 0.045, 0.1, 0.045, { plank: false });
      if (k % 2) b.beam('iron', [x + Math.cos(a) * 0.75, cy, z + Math.sin(a) * 0.75], [x, cy + 0.7, z], 0.022);
    }
    b.beam('iron', [x, cy + 0.65, z], [x, top, z], 0.04);
    w.halo(X + x, y + cy + 0.2, Z + z, 1.9, 0.34);
  }
  const gl = [
    w.lights.add(X - 4.4, y + 2.5, Z + 0.6, 0xffc27a, 26, 15, { flicker: 0.05, prio: 6 }),
    w.lights.add(X + 4.4, y + 2.5, Z + 0.6, 0xffc27a, 26, 15, { flicker: 0.05, prio: 6 }),
  ];
  // ---- six tall glasses, every one with a cloth over it
  const L: Mirror[] = [];
  const gold = inkify(new T.MeshStandardMaterial({ color: 0xc08a36, roughness: 0.6 }), 'prop');
  (
    [
      [-hx + 0.34, 0.6, Q],
      [-hx + 0.34, 4.2, Q],
      [hx - 0.34, 0.6, -Q],
      [hx - 0.34, 4.2, -Q],
      [-5.6, M + 0.36, 0],
      [5.6, M + 0.36, 0],
    ] as [number, number, number][]
  ).forEach(([x, z, yaw], i) => {
    const g = new T.Group();
    g.position.set(X + x, y, Z + z);
    g.rotation.y = yaw;
    const part = (a: number, c: number, e: number, sx: number, sy: number, sz: number, m: T.Material) => {
      const o = new T.Mesh(new T.BoxGeometry(sx, sy, sz), m);
      o.position.set(a, c, e);
      o.castShadow = true;
      g.add(o);
      return o;
    };
    part(-0.72, 1.6, 0, 0.13, 2.9, 0.13, gold);
    part(0.72, 1.6, 0, 0.13, 2.9, 0.13, gold);
    part(0, 3.06, 0, 1.6, 0.16, 0.16, gold);
    part(0, 0.2, 0, 1.6, 0.16, 0.16, gold);
    part(0, 3.26, 0, 0.7, 0.28, 0.1, gold);
    const glass = new T.Mesh(
      new T.PlaneGeometry(1.34, 2.76),
      new T.MeshBasicMaterial({ map: silver(false), color: 0xa8a8a8, toneMapped: true }),
    );
    glass.position.set(0, 1.62, 0.02);
    g.add(glass);
    w.group.add(g);
    const [nx, nz] = [Math.sin(yaw), Math.cos(yaw)];
    const cloth = loose(
      w,
      (q) => {
        for (let k = 0; k < 9; k++)
          q.board('linen', -0.72 + k * 0.18, -1.42 + (k % 2) * 0.03, (k % 2) * 0.05, 0.2, 2.9, 0.05, {
            plank: false,
            rz: (k - 4) * 0.006,
          });
        q.board('linen', 0, 0.08, -0.03, 1.72, 0.14, 0.3, { plank: false });
      },
      X + x + nx * 0.14,
      y + 3.2,
      Z + z + nz * 0.14,
      yaw,
    );
    const shards = loose(
      w,
      (q) => {
        const r = new Rng(i + 3);
        for (let k = 0; k < 9; k++)
          q.board('glass', r.range(-0.9, 0.9), 0.012, r.range(0.2, 1.2), r.range(0.06, 0.24), 0.012, r.range(0.05, 0.2), {
            plank: false,
            ry: r.range(0, 3),
            shade: 1,
          });
      },
      X + x,
      y,
      Z + z,
      yaw,
    );
    shards.visible = false;
    b.at(X, y, Z);
    w.b.solid(x, z, yaw ? 0.3 : 1.6, yaw ? 1.6 : 0.3, 0, 3.2, { sight: false });
    L.push({
      i,
      x: X + x,
      y,
      z: Z + z,
      at: { x: X + x + nx * 0.95, z: Z + z + nz * 0.95 },
      yaw,
      cloth,
      glass,
      shards,
      open: false,
      broken: false,
      k: 0,
    });
  });
  b.at(X, y, Z);
  // ---- doors
  const front = [
    w.door('hall_l', X - 1.0, y, Z + F, 0, 1.0, 2.85, { mat: 'planks', max: -1.7, locked: 'barred' }),
    w.door('hall_r', X + 1.0, y, Z + F, Math.PI, 1.0, 2.85, { mat: 'planks', max: 1.7, locked: 'barred' }),
  ];
  b.at(X, y, Z);
  const side = w.door('service', X - hx, y, Z - 6.95, Q, 1.1, 2.12, { mat: 'plankd', max: 1.7, locked: 'barred' });
  const rear = w.door('rear', X - 5.6, y, Z + N, 0, 1.2, 2.12, { mat: 'plankd', max: 1.8, locked: 'barred' });
  const office = w.door('office', X + 3, y, Z - 7.0, Q, 1.1, 2.08, { mat: 'planks', max: 1.7, locked: 'barred' });
  const stage = w.door('stage', X - 0.7, y, Z + M, 0, 1.4, 2.32, { mat: 'plankd', max: 1.8, locked: 'barred' });
  b.at(X, y, Z);
  // a step up to each of the back doors
  for (const [x, z, sx, sz] of [
    [-5, N - 0.45, 1.7, 0.7],
    [-hx - 0.45, -7.5, 0.7, 1.7],
  ]) {
    b.slab('planks', x, -0.32, z, sx, 0.14, sz, 0.5, 0.85);
    b.solid(x, z, sx, sz, -0.9, -0.25, { walk: true, solid: false, sight: false, surf: 'wood' });
  }
  // ---- the passage: where the plate and the coal are kept, and a slit in the boards to watch from
  for (const h of [0.6, 1.2, 1.8]) b.board('planks', -8.4, h, M - 0.38, 2.2, 0.04, 0.44);
  b.solid(-8.4, M - 0.38, 2.2, 0.44, 0, 1.9, { sight: false });
  for (let k = 0; k < 8; k++)
    w.prop('props', k % 3 ? 'jug' : 'pot', X - 9.3 + (k % 4) * 0.55, Z + M - 0.4, {
      y: y + 0.62 + Math.floor(k / 4) * 0.6,
      s: 0.7,
      col: false,
      yaw: k,
    });
  w.prop('props', 'crate', X - 2.0, Z + N + 0.65, { y, yaw: 0.1 });
  w.prop('props', 'crate', X - 2.1, Z + N + 0.7, { y: y + 0.62, yaw: 0.4, s: 0.8, col: false });
  w.prop('props', 'barrel', X - 0.9, Z + N + 0.6, { y, col: 'cyl', s: 0.9 });
  w.ref.stash = { x: X - 2.0, y: y + 0.8, z: Z + N + 0.8 };
  w.lamp(X - 6.4, y + 1.95, Z + M - 0.3, 5, 9);
  w.lamp(X + 0.9, y + 1.95, Z + M - 0.3, 5, 9);
  for (const x of [-6.4, 0.9]) b.board('beam', x, 1.92, M - 0.22, 0.26, 0.05, 0.36, { plank: false });
  w.ref.slit = { x: X - 4.4, y: y + 1.55, z: Z + M - 0.4 };
  dye(b, 0.7);
  for (const x of [-5.1, -4.7, -4.1, -3.7]) b.board('velvet', x, 1.25, M - 0.16, 0.42, 2.4, 0.05, { plank: false, ry: 0.2 });
  dye(b);
  // ---- the office
  w.prop('props', 'table', X + 6.6, Z - 7.4, { y, s: 1.25, yaw: 0 });
  w.lamp(X + 7.3, y + 1.0, Z - 7.5, 9, 9, 'oillamp');
  w.prop('props', 'chair', X + 6.6, Z - 6.5, { y, yaw: Math.PI });
  w.ref.desk5 = { x: X + 6.6, y: y + 1.05, z: Z - 7.4 };
  // ledgers, floor to ceiling: every spine a year or a county
  for (let h = 0; h < 5; h++) {
    b.board('planks', 6.5, 0.32 + h * 0.52, N + 0.36, 5.6, 0.05, 0.38);
    const r = new Rng(20 + h);
    let x = 3.85;
    while (x < 9.1) {
      const n = r.range(0.07, 0.15),
        t = r.range(0.28, 0.4);
      dye(b, r.range(0.3, 0.75), r.range(0.05, 0.5));
      b.board('cloth', x + n / 2, 0.35 + h * 0.52 + t / 2, N + 0.34, n * 0.92, t, 0.26, {
        plank: false,
        rz: r.next() < 0.1 ? 0.12 : 0,
      });
      x += n;
    }
    dye(b);
  }
  b.solid(6.5, N + 0.36, 5.6, 0.42, 0, 2.7, { sight: false });
  w.ref.shelves = { x: X + 6.5, y: y + 1.3, z: Z + N + 0.8 };
  b.slab('iron', 9.2, 0.65, -4.9, 0.8, 1.3, 0.8, 1);
  b.solid(9.2, -4.9, 0.85, 0.85, 0, 1.3, { sight: false });
  w.ref.safe = { x: X + 9.0, y: y + 0.9, z: Z - 5.2 };
  w.ref.officeLight = w.lights.add(X + 6.4, y + 2.6, Z - 6, 0xffb36a, 16, 9, { flicker: 0.05, prio: 3 });
  // ---- where it takes hold, when it is burnt
  const Fz: any[] = [];
  for (const [x, z, s] of [
    [7.6, N + 0.9, 1.1],
    [5.0, N + 0.9, 1.2],
    [8.9, 3.6, 1.2],
    [-8.9, 1.4, 1.2],
    [4.4, -2.2, 1.4],
    [-3.2, 4.4, 1.4],
    [1.6, -7.8, 0.9],
  ]) {
    const f = w.bigFire(X + x, y, Z + z, s, s * 1.35, 15, 12);
    f.set(false);
    Fz.push({ ...f, x: X + x, y, z: Z + z });
  }
  for (const [x, z, h] of [
    [6.4, -4, 2.6],
    [-2.5, 1, 2.2],
    [3.2, 5.4, 2.4],
  ]) {
    const f = w.bigFire(X + x, y + top + 0.8, Z + z, h, h * 1.5, 22, 22);
    f.set(false);
    Fz.push({ ...f, x: X + x, y: y + top, z: Z + z, up: true });
  }
  w.ref.hall = {
    x: X,
    y,
    z: Z,
    hx,
    hz,
    mirrors: L,
    doors: { front, side, rear, office, stage },
    lights: gl,
    fires: Fz,
    /** the chairs are carried out of the way, or thrown */
    seats: (v: boolean) => {
      for (const s of seats) s.visible = v;
      for (const c of sc) c.on = v;
      w.nav?.bake(X - hx, Z + M, X + hx, Z + F);
    },
    at: (x: number, z: number, h = 0) => ({ x: X + x, y: y + h, z: Z + z }),
  };
  for (const x of [-1.6, 1.6]) w.torch(X + x, y + 2.3, Z + F + 0.3, { power: 24 });
}
function curtain(b: Builder, x: number, z: number, ax: 'x' | 'z') {
  dye(b, 0.85);
  for (let k = 0; k < 7; k++) {
    const a = -0.9 + k * 0.3,
      d = (k % 2) * 0.06;
    ax === 'x'
      ? b.board('velvet', x + a, 2.0, z + d, 0.32, 3.5, 0.06, { plank: false })
      : b.board('velvet', x + d, 2.0, z + a, 0.06, 3.5, 0.32, { plank: false });
  }
  dye(b, 1.05);
  ax === 'x'
    ? b.board('velvet', x, 3.8, z, 2.3, 0.4, 0.2, { plank: false })
    : b.board('velvet', x, 3.8, z, 0.2, 0.4, 2.3, { plank: false });
  dye(b);
}
const signs = new Map<string, T.Material>();
/** painted boards. Anybody who can read could have read them */
export function sign(w: World, x: number, y: number, z: number, yaw: number, t: string[], W: number, H: number, dark = false) {
  const k = t.join('|');
  let m = signs.get(k);
  if (!m) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = Math.round((1024 * H) / W);
    const g = c.getContext('2d')!;
    g.fillStyle = dark ? '#241d1a' : '#d9cfb8';
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = dark ? '#b08d4c' : '#3a2c22';
    g.lineWidth = 6;
    g.strokeRect(10, 10, c.width - 20, c.height - 20);
    g.fillStyle = dark ? '#d8b56a' : '#2b2019';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    t.forEach((s, i) => {
      let n = (c.height / (t.length + 0.5)) * 0.82;
      g.font = `700 ${n}px Georgia, serif`;
      const q = g.measureText(s).width;
      if (q > c.width - 70) {
        n *= (c.width - 70) / q;
        g.font = `700 ${n}px Georgia, serif`;
      }
      g.fillText(s, c.width / 2, (c.height * (i + 0.72)) / (t.length + 0.44));
    });
    const tx = new T.CanvasTexture(c);
    tx.colorSpace = T.SRGBColorSpace;
    tx.anisotropy = 4;
    m = new T.MeshStandardMaterial({ map: tx, roughness: 0.9 });
    signs.set(k, m);
  }
  const o = new T.Mesh(new T.BoxGeometry(W, H, 0.05), m);
  o.position.set(x, y, z);
  o.rotation.y = yaw;
  o.castShadow = true;
  w.group.add(o);
}
/** a brick shed built for cotton, and what they made of it */
function longRoom(w: World) {
  const { x: X, z: Z, hx, hz } = LONG,
    y = w.H(X, Z) + 0.32,
    b = w.b.at(X, y, Z),
    H = 3.0;
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + H + 1 });
  w.keep(X, Z, hx + 1.4, hz + 1.6);
  const slot = (c: number): Op => ({ a: c - 0.4, b: c + 0.4, y0: 2.0, y1: 2.4 });
  const N = 5,
    P = (hz * 2) / N,
    at = (k: number) => -hz + P * (k + 0.5);
  const S = Array.from({ length: N }, (_, k) => slot(at(k)));
  for (const s of [-1, 1]) lay(b, 'brick', -hz, hz, s * hx, -0.7, H + 0.5, S, { axis: 'z', uv: 0.8 });
  lay(b, 'brick', -hx, hx, hz, -0.7, H + 0.5, [{ a: -0.65, b: 0.65, y0: 0, y1: 2.15 }], { uv: 0.8 });
  lay(b, 'brick', -hx, hx, -hz, -0.7, H + 0.5, [{ a: -0.85, b: 0.85, y0: 0, y1: 2.3 }], { uv: 0.8 });
  b.slab('plankd', 0, H + 0.2, 0, hx * 2, 0.12, hz * 2, 0.5, 0.45);
  b.slab('tin', 0, H + 0.55, 0, hx * 2 + 0.7, 0.08, hz * 2 + 0.7, 0.4, 0.7);
  b.slab('brick', 0, -0.05, 0, hx * 2 - 0.3, 0.1, hz * 2 - 0.3, 0.55, 0.62);
  b.solid(0, 0, hx * 2, hz * 2, -0.7, 0, { walk: true, solid: false, sight: false, surf: 'brick' });
  for (let k = 0; k <= N; k++) b.beam('beam', [-hx, H + 0.02, -hz + P * k], [hx, H + 0.02, -hz + P * k], 0.2);
  // cells down both sides. Doors of plank and strap, each with a wicket and a card in a brass frame
  const cells: Cell[] = [],
    cw = 1.7;
  for (const s of [-1, 1]) {
    const ops = Array.from({ length: N }, (_, k) => ({ a: at(k) - 0.52, b: at(k) + 0.52, y0: 0, y1: 2.05 }));
    lay(b, 'plankd', -hz + 0.15, hz - 0.15, s * cw, 0, H, ops, { axis: 'z', t: 0.16, uv: 0.5, shade: 0.85, surf: 'wood' });
    for (let k = 1; k < N; k++)
      lay(b, 'plankd', s > 0 ? cw : -hx, s > 0 ? hx : -cw, -hz + P * k, 0, H, [], { t: 0.12, uv: 0.5, shade: 0.8, surf: 'wood' });
    for (let k = 0; k < N; k++) {
      const n = cells.length + 1,
        cx = X + (s * (cw + hx)) / 2,
        cz = Z + at(k);
      // a shelf to lie on, a bucket, straw
      b.board('planks', s * (hx - 0.62), 0.42, at(k) - 0.2, 0.86, 0.06, 2.4);
      b.solid(s * (hx - 0.62), at(k) - 0.2, 0.86, 2.4, 0, 0.45, { sight: false });
      b.board('cloth', s * (hx - 0.62), 0.48, at(k) - 0.2, 0.76, 0.07, 2.2, { plank: false, shade: 0.8 });
      w.prop('props', 'bucket', X + s * (cw + 0.5), Z + at(k) + 1.5, { y, s: 0.8, col: false });
      const d = w.door('cell' + n, X + s * cw, y, Z + at(k) + 0.52, Q, 1.04, 2.03, {
        mat: 'planks',
        max: s * 1.75,
        locked: 'barred',
      });
      const tr = loose(w, (q) => {
        for (const [h, t] of [
          [0.5, 0.09],
          [1.5, 0.09],
        ])
          q.board('iron', 0.52, h, 0, 1.0, t, 0.07, { plank: false });
        q.board('iron', 0.52, 1.72, 0, 0.36, 0.26, 0.05, { plank: false, shade: 0.35 });
        for (let j = 0; j < 3; j++) q.board('iron', 0.42 + j * 0.1, 1.72, 0, 0.02, 0.26, 0.07, { plank: false });
        q.board('iron', 0.9, 1.0, -s * 0.05, 0.14, 0.2, 0.05, { plank: false });
      });
      tr.removeFromParent();
      d.g.add(tr);
      b.at(X, y, Z);
      b.board('cloth', s * (cw - 0.1), 1.62, at(k) + 0.78, 0.015, 0.2, 0.26, { plank: false, shade: 1.4 });
      cells.push({ id: 'cell' + n, n, x: X + s * cw, z: cz, cx, cz, door: d, side: s });
      b.at(X, y, Z);
    }
  }
  const south = w.door('long', X - 0.65, y, Z + hz, 0, 1.3, 2.13, { mat: 'plankd', max: 1.8, locked: 'barred' });
  const north = w.door('water', X - 0.85, y, Z - hz, 0, 1.7, 2.28, { mat: 'plankd', max: -1.8, locked: 'barred' });
  b.at(X, y, Z);
  for (const [x, z] of [
    [-1.45, at(4) - P / 2],
    [1.45, at(3) - P / 2],
    [-1.45, at(2) - P / 2],
    [1.45, at(1) - P / 2],
  ]) {
    w.lamp(X + x, y + 1.95, Z + z, 7, 8);
    b.at(X, y, Z);
    b.board('beam', x, 1.92, z, 0.4, 0.05, 0.2, { plank: false });
  }
  w.lights.add(X, y + 2.6, Z + 5, 0x9fb2d8, 9, 11, { prio: 2 });
  w.lights.add(X, y + 2.6, Z - 5, 0x9fb2d8, 9, 11, { prio: 2 });
  // Six has a stub of candle. She asked for it to read by, and somebody was ashamed enough to bring it
  w.lamp(X + hx - 0.5, y + 0.52, Z + at(0) + 1.35, 9, 6);
  w.lights.add(X + 3.4, y + 2.5, Z + at(0), 0xb8c4e0, 10, 6, { prio: 3 });
  b.at(X, y, Z);
  // his table: scales, a row of needles, a book open at a number
  w.ref.long = {
    x: X,
    y,
    z: Z,
    hx,
    hz,
    cells,
    south,
    north,
    cw,
    at: (x: number, z: number, h = 0) => ({ x: X + x, y: y + h, z: Z + z }),
  };
  // ---- the covered yard between the two houses
  const y2 = w.H(X, -23) + 0.05;
  w.b.at(X, y2, -23);
  w.b.slab('dirtfloor', 0, 0, 0, 7, 0.06, 4, 0.4, 1);
  for (const x of [-3.2, 3.2]) for (const z of [-1.7, 1.7]) w.b.post('beam', x, z, -0.4, 2.7, 0.16);
  w.b.slab('tin', 0, 2.8, 0, 7.4, 0.07, 4.4, 0.4, 0.7);
  w.lamp(X + 2.9, y2 + 1.75, -23, 6, 9);
}
function smithy(w: World) {
  const { x: X, z: Z } = SMITHY,
    y = Math.max(w.H(X, Z), w.H(X + 2, Z + 2), w.H(X - 2, Z - 2)) + 0.05,
    b = w.b.at(X, y, Z);
  w.rain.rooms.push({ x: X, z: Z, hx: 3.2, hz: 3, top: y + 4 });
  w.keep(X, Z, 3.8, 3.6);
  const g = (t: number) => 1.5 * (1 - Math.abs(t * 2 - 1));
  b.wall('planks', -3, 3, -3.2, -0.3, 2.6, [{ a: -0.6, b: 0.5, y0: 1.2, y1: 1.9 }], { axis: 'z', gable: g });
  b.wall('planks', -3.2, 0.2, -3, -0.3, 2.6, []);
  b.wall('planks', -3.2, 0.2, 3, -0.3, 2.6, []);
  for (const z of [-2.9, 0, 2.9]) b.post('beam', 3.1, z, -0.3, 2.6, 0.17);
  b.beam('beam', [3.1, 2.6, -3.1], [3.1, 2.6, 3.1], 0.16);
  b.gable('plankd', -3.2, 3.2, -3, 3, 2.65, 1.5, { ridge: 'x', over: 0.4 } as any);
  b.slab('dirtfloor', 0, 0.0, 0, 6.4, 0.06, 6, 0.4, 1);
  b.solid(0, 0, 6.4, 6, -0.4, 0.03, { walk: true, solid: false, sight: false, surf: 'dirt' });
  b.slab('brick', -2.3, 0.42, -1.3, 1.4, 0.84, 1.5, 0.8);
  b.board('coal', -2.3, 0.87, -1.3, 1.1, 0.05, 1.2, { plank: false });
  for (const [x, z, sx, sz] of [
    [-2.3, -1.98, 1.4, 0.14],
    [-2.3, -0.62, 1.4, 0.14],
    [-2.94, -1.3, 0.14, 1.5],
  ])
    b.slab('brick', x, 0.94, z, sx, 0.2, sz, 0.8, 0.9);
  b.slab('brick', -2.6, 2.6, -1.3, 1.0, 1.3, 1.2, 0.8, 0.7);
  b.slab('brick', -2.65, 4.2, -1.3, 0.62, 2.2, 0.62, 0.8, 0.85);
  b.solid(-2.3, -1.3, 1.4, 1.5, 0, 1, { sight: false, surf: 'brick' });
  w.ref.forge5 = { x: X - 2.0, y: y + 0.95, z: Z - 1.3 };
  const L = w.lights.add(X - 1.9, y + 1.4, Z - 1.1, 0xff9448, 14, 10, { flicker: 0.35, prio: 1.6 });
  w.fires.add(X - 2.3, y + 0.9, Z - 1.3, 0.85, 0.7);
  w.halo(X - 2.3, y + 1.15, Z - 1.3, 1.2, 0.45, L);
  w.prop('works', 'bellows', X - 2.5, Z + 0.5, { y, yaw: 0, s: 0.9 });
  w.prop('props', 'stump', X - 0.2, Z - 0.4, { y: y - 0.02, s: 0.82, col: false });
  w.prop('works', 'anvil', X - 0.2, Z - 0.4, { y: y + 0.36, yaw: Q });
  w.ref.anvil = w.ref.anvil5 = { x: X - 0.2, y: y + 0.8, z: Z - 0.4 };
  w.prop('props', 'barrel', X - 1.0, Z - 2.4, { y, col: 'cyl', s: 0.9 });
  w.prop('props', 'crate', X - 2.6, Z + 2.3, { y, yaw: 0.15 });
  b.at(X, y, Z);
  b.board('floor', 0.9, 0.86, 2.5, 1.7, 0.06, 0.6);
  for (const x of [0.15, 1.65]) b.board('beam', x, 0.42, 2.5, 0.09, 0.84, 0.5, { plank: false });
  b.solid(0.9, 2.5, 1.7, 0.6, 0, 0.9, { sight: false });
  w.ref.bench5 = { x: X + 0.9, y: y + 0.95, z: Z + 2.4 };
  // what this shop has been making
  for (let k = 0; k < 3; k++) w.prop('works', 'shackles', X + 0.3 + k * 0.45, Z + 2.5, { y: y + 0.9, col: false, yaw: k });
  w.lamp(X + 1.4, y + 0.89, Z + 2.65, 6, 7);
  w.prop('props', 'wheel', X + 3.5, Z + 2.2, { y: y + 0.1, tilt: -0.12, col: false });
}
/** a false front, two lit windows, a porch, and a door that is not for him */
function shop(w: World, X: number, Z: number, yaw: number, n: number, t: string[], mat: string, tint: number, lit = true) {
  const y = w.H(X, Z) + 0.3,
    b = w.b.at(X, y, Z, yaw),
    h = 4.6,
    D = 3.2;
  const c = Math.abs(Math.cos(yaw)) > 0.5;
  w.keep(X, Z, (c ? n : D + 1) + 1, (c ? D + 1 : n) + 1);
  dye(b, tint);
  b.wall(
    mat,
    -n,
    n,
    D,
    -0.5,
    h,
    [
      { a: -0.5, b: 0.5, y0: 0, y1: 2.1 },
      { a: -n + 0.5, b: -1.0, y0: 0.8, y1: 2.2 },
      { a: 1.0, b: n - 0.5, y0: 0.8, y1: 2.2 },
    ],
    {
      horiz: true,
      w: 0.24,
    },
  );
  for (const s of [-1, 1]) b.slab(mat, s * n, 1.6, 0, 0.12, 4.2, D * 2, 0.5, 0.8);
  b.slab(mat, 0, 1.6, -D, n * 2, 4.2, 0.12, 0.5, 0.8);
  dye(b);
  b.slab('plankd', 0, 3.75, 0, n * 2 + 0.2, 0.1, D * 2, 0.5, 0.5);
  b.board('beam', 0, h + 0.05, D + 0.04, n * 2 + 0.3, 0.16, 0.22, { plank: false });
  b.board('plankd', 0, 1.05, D - 0.03, 1.0, 2.1, 0.05, { plank: false, shade: 0.7 });
  for (const s of [-1, 1]) {
    const a = (s * (n + 0.5)) / 2,
      k = n - 1.5;
    b.board(lit ? 'pane' : 'glass', a, 1.5, D - 0.02, k, 1.4, 0.04, { plank: false });
    b.board('white', a, 1.5, D + 0.02, 0.05, 1.4, 0.06, { plank: false });
    b.board('white', a, 1.5, D + 0.02, k, 0.05, 0.06, { plank: false });
  }
  b.solid(0, 0, n * 2, D * 2, -1, h, {});
  b.slab('planks', 0, -0.16, D + 0.95, n * 2, 0.16, 1.8, 0.5, 0.85);
  b.solid(0, D + 0.95, n * 2, 1.8, -1, -0.08, { walk: true, solid: false, sight: false, surf: 'wood' });
  for (const s of [-1, 1]) b.post('beam', s * (n - 0.15), D + 1.75, -0.5, 2.6, 0.12);
  b.board('plankd', 0, 2.72, D + 0.95, n * 2 + 0.3, 0.06, 2.0, { rx: 0.1 });
  const q = b.world(0, 3.6, D + 0.09);
  sign(w, q.x, q.y, q.z, yaw, t, n * 1.7, 0.72);
  if (lit) {
    const l = b.world(0, 1.7, D + 1.4);
    w.lights.add(l.x, l.y, l.z, 0xffa650, 9, 9, { flicker: 0.06 });
  }
}
function street(w: World) {
  shop(w, -14.2, 37.5, Q, 3.6, ['H. GAUNT & CO.', 'CLOTHING FOR THE TRADE'], 'planks', 0.95);
  shop(w, 14.2, 36.5, -Q, 3.9, ['RIVER & INLAND', 'LIFE ASSURANCE'], 'planks', 1.05);
  shop(w, 14.4, 23.5, -Q, 3.6, ['MERCY HOUSE', 'ROOMS. STABLING'], 'white', 0.62);
  shop(w, -14.6, 50, Q, 3.2, ['FREIGHT'], 'planks', 0.8, false);
  // the notice board, where the road becomes a street
  const x = -4.6,
    z = 44,
    y = w.H(x, z),
    b = w.b.at(x, y, z, 0.5);
  for (const s of [-0.9, 0.9]) b.post('beam', s, 0, -0.4, 2.1, 0.12);
  b.board('plankd', 0, 1.45, 0, 1.9, 1.1, 0.05, { plank: false });
  const r = new Rng(6);
  for (let k = 0; k < 7; k++)
    b.board('cloth', -0.72 + (k % 4) * 0.47, 1.7 - Math.floor(k / 4) * 0.5, 0.035, 0.36, 0.44, 0.01, {
      plank: false,
      rz: r.range(-0.07, 0.07),
      shade: 1.4,
    });
  w.ref.board5 = { x, y: y + 1.4, z };
  w.ref.assure = { x: 9.0, y: w.H(9, 36.5) + 1.3, z: 34.4 };
  for (const [a, c] of [
    [5.4, 45.5],
    [-5.4, 30],
    [5.6, 15.4],
    [-7.2, 13],
    [-14.4, -13],
    [-12.4, -46],
    [10, -48],
  ])
    w.torch(a, w.H(a, c) + 1.9, c, { post: true, power: 15 });
  // hitching rails, barrels, a wagon with nothing in it
  for (const [a, c] of [
    [6.6, 27.5],
    [-6.6, 34.5],
  ]) {
    const h = w.H(a, c);
    w.b.at(a, h, c).beam('beam', [0, 0.95, -1.6], [0, 0.95, 1.6], 0.1);
    for (const s of [-1.5, 1.5]) w.b.beam('beam', [0, -0.4, s], [0, 1.05, s], 0.13);
    w.b.solid(0, 0, 0.16, 3.2, 0, 1.05, { sight: false, vault: true });
  }
  for (const [a, c] of [
    [-9.0, 29.4],
    [-9.6, 30.2],
    [8.4, 18.2],
    [-20.2, 2.4],
    [-19.4, -5.4],
    [-12.4, -5.2],
    [-12.2, -27.4],
    [-13.0, -34.5],
  ])
    w.prop('props', 'barrel', a, c, { y: w.H(a, c), col: 'cyl', s: 1 });
  for (const [a, c, e] of [
    [-19.6, -14.8, 0.2],
    [-12.3, -9.4, 0.1],
    [-19, -25.4, 0.7],
    [-13.6, -22.4, 0.3],
    [-19.8, -34.6, 0.1],
    [8.8, -46.8, 0.4],
  ]) {
    w.prop('props', 'crate', a, c, { y: w.H(a, c), yaw: e, s: 1.3 });
    w.cover.push({ x: a, z: c, r: 1.4 });
  }
  for (const [a, c] of [
    [-20.4, -21],
    [-20.6, -30],
    [9.6, -26.6],
    [11.4, -30.2],
  ])
    w.prop('works', 'bale', a, c, { y: w.H(a, c), yaw: a * 0.3, s: 1 });
}
/** the ordinary house next door. In the daytime it is only business */
function pen(w: World) {
  const { x: X, z: Z } = PEN,
    y = w.H(X, Z);
  w.keep(X, Z, 7.4, 6.6);
  const b = w.b.at(X, y, Z);
  // boards eleven feet high, and a gate that opens on the street
  const P = 6.2,
    R = 5.4;
  b.wall('plankd', -P, P, -R, -0.4, 3.1, [], { w: 0.3 });
  b.wall('plankd', -P, P, R, -0.4, 3.1, [], { w: 0.3 });
  b.wall('plankd', -R, R, P, -0.4, 3.1, [], { axis: 'z', w: 0.3 });
  b.wall('plankd', -R, R, -P, -0.4, 3.1, [{ a: -1.7, b: 0.7, y0: -0.4, y1: 3.1 }], { axis: 'z', w: 0.3 });
  for (const [x, z] of [
    [-P, -1.8],
    [-P, 0.8],
    [-P, -R],
    [-P, R],
    [P, R],
    [P, -R],
  ])
    b.post('beam', x, z, -0.5, 3.3, 0.18, false);
  sign(w, X - P - 0.05, y + 3.6, Z - 0.5, -Q, ['WYTHE & SONS', 'COMMISSION MERCHANTS'], 3.9, 0.8);
  b.at(X, y, Z);
  // two steps up to nothing
  b.slab('planks', 3.6, 0.2, -0.4, 1.7, 0.4, 1.7, 0.6, 0.9);
  b.slab('planks', 3.8, 0.52, -0.4, 1.1, 0.28, 1.1, 0.6, 0.95);
  b.solid(3.6, -0.4, 1.7, 1.7, 0, 0.4, { walk: true, sight: false, solid: false, surf: 'wood' });
  b.solid(3.8, -0.4, 1.1, 1.1, 0, 0.66, { walk: true, sight: false, solid: false, surf: 'wood' });
  // a rope with a dozen blue suits on it, all the one size, and calico dresses after them
  b.beam('beam', [-3.6, -0.4, -4.4], [-3.6, 2.2, -4.4], 0.12);
  b.beam('beam', [4.4, -0.4, -4.4], [4.4, 2.2, -4.4], 0.12);
  b.beam('cloth', [-3.6, 2.05, -4.4], [4.4, 2.05, -4.4], 0.03);
  for (let k = 0; k < 11; k++) {
    const x = -3.1 + k * 0.7,
      m = k < 7;
    const M = m ? 'blue' : k % 2 ? 'velvet' : 'linen';
    dye(b, m ? 0.9 : 0.6);
    b.board(M, x, 1.62, -4.4, 0.46, 0.72, 0.09, { plank: false, rz: Math.sin(k * 5) * 0.03 });
    for (const s of [-1, 1]) b.board(M, x + s * 0.28, 1.6, -4.4, 0.13, 0.66, 0.08, { plank: false, rz: s * 0.1 });
    if (m) for (const s of [-1, 1]) b.board(M, x + s * 0.11, 0.85, -4.4, 0.17, 0.86, 0.08, { plank: false });
    else b.board(M, x, 0.86, -4.4, 0.62, 0.86, 0.1, { plank: false });
  }
  dye(b);
  // shoes, in pairs, down to very small
  b.board('planks', -1.2, 0.42, 4.55, 6.6, 0.06, 0.5);
  for (const x of [-4.2, -1.2, 1.8]) b.board('beam', x, 0.2, 4.55, 0.1, 0.42, 0.44, { plank: false });
  b.solid(-1.2, 4.55, 6.6, 0.5, 0, 0.48, { sight: false });
  for (let k = 0; k < 13; k++) {
    const x = -4.2 + k * 0.5,
      s = 1 - k * 0.045;
    dye(b, 0.45, 0.12);
    for (const a of [-0.08, 0.08]) {
      b.board('cloth', x + a * s, 0.49, 4.5, 0.1 * s, 0.08 * s, 0.28 * s, { plank: false });
      b.board('cloth', x + a * s, 0.55, 4.6, 0.1 * s, 0.16 * s, 0.11 * s, { plank: false });
    }
  }
  dye(b);
  w.ref.shoes = { x: X + 1.8, y: y + 0.6, z: Z + 4.3 };
  w.ref.suits = { x: X, y: y + 1.5, z: Z - 4.2 };
  w.ref.block5 = { x: X + 3.6, y: y + 0.8, z: Z - 0.4 };
  w.lamp(X - 4.4, y + 0.46, Z + 4.55, 6, 9);
  w.torch(X + 0.5, y + 2.6, Z - 4.9, { power: 13 });
  w.prop('props', 'barrel', X + 5.2, Z + 4.2, { y, col: 'cyl' });
  w.prop('props', 'bucket', X + 4.4, Z + 4.4, { y, col: false });
}
function wharf(w: World) {
  const X = -1,
    y = 0.72,
    b = w.b.at(X, y, 0);
  w.keep(X, -57, 13, 7);
  b.slab('planks', 0, -0.08, -55.4, 24, 0.14, 8.4, 0.5, 0.85);
  for (let k = 0; k < 30; k++) b.board('planks', -11.8 + k * 0.81, 0.005, -55.4, 0.74, 0.03, 8.4);
  b.solid(0, -55.4, 24, 8.4, -0.4, 0.02, { walk: true, solid: false, sight: false, surf: 'wood' });
  for (let k = 0; k < 7; k++)
    for (const z of [-59.4, -55]) b.beam('beam', [-11.6 + k * 3.87, -4, z], [-11.6 + k * 3.87, z < -58 ? 0.75 : 0, z], 0.26);
  b.solid(0, -59.75, 24, 0.3, 0, 1.2, { sight: false, shot: false });
  for (const s of [-1, 1]) b.solid(s * 12, -57, 0.3, 5.4, 0, 1.2, { sight: false, shot: false });
  for (const [x, z] of [
    [6.4, -57.4],
    [7.6, -56.6],
    [7.2, -58.2],
  ])
    w.prop('works', 'bale', X + x, z, { y, yaw: x, s: 1 });
  w.prop('props', 'crate', X - 8.6, -57.6, { y, yaw: 0.3, s: 1.3 });
  w.prop('props', 'barrel', X - 9.8, -56.4, { y, col: 'cyl' });
  w.torch(X - 6, y + 1.9, -58.9, { post: true, power: 15 });
  w.torch(X + 4.4, y + 1.9, -58.9, { post: true, power: 15 });
  w.ref.wharf = { x: X - 4, y, z: -57 };
  // two flatboats for cotton, and nobody has loaded any
  const boats: T.Object3D[] = [];
  for (const [x, z, yw] of [
    [-8.4, -62.4, 0.03],
    [-1.8, -62.7, -0.04],
  ]) {
    const g = loose(
      w,
      (q) => {
        q.slab('planks', 0, -0.05, 0, 5.4, 0.16, 3.0, 0.5, 0.9);
        for (const s of [-1, 1]) {
          q.board('plankd', 0, 0.22, s * 1.5, 5.6, 0.5, 0.1, { plank: false });
          q.board('plankd', s * 2.75, 0.24, 0, 0.12, 0.5, 3.0, { plank: false });
        }
        q.beam('beam', [2.4, 0.5, 0.2], [5.2, 0.9, 0.6], 0.09);
      },
      X + x,
      WATER + 0.2,
      z,
      yw,
    );
    boats.push(g);
  }
  w.ref.boats = boats;
}
/** the packet Clemency, up from Memphis for one night. The buyers sleep aboard */
function boat(w: World) {
  const X = 24,
    Z = -68;
  loose(
    w,
    (b) => {
      b.slab('white', 0, 0.35, 0, 30, 1.0, 7, 0.4, 0.8);
      b.slab('planks', 0, 0.9, 0, 32, 0.12, 8, 0.4, 0.8);
      for (const [y, n, m] of [
        [2.0, 23, 5.2],
        [4.7, 19, 4.8],
      ]) {
        b.slab('white', 0, y, 0, n, 2.1, m, 0.4, 0.85);
        b.slab('white', 0, y + 1.35, 0, n + 4, 0.12, m + 2.2, 0.4, 0.9);
        for (let k = 0; k < Math.floor(n / 2.2); k++)
          for (const s of [-1, 1]) {
            b.board(
              (k * 7 + s + y * 3) % 5 < 3.2 ? 'pane' : 'glass',
              -n / 2 + 1.4 + k * 2.2,
              y + 0.1,
              s * (m / 2 + 0.03),
              0.8,
              0.9,
              0.05,
              { plank: false },
            );
            b.board('white', -n / 2 + 0.3 + k * 2.2, y, s * (m / 2 + 1.0), 0.09, 2.7, 0.09, { plank: false });
          }
        for (const s of [-1, 1]) b.board('white', 0, y - 0.45, s * (m / 2 + 1.0), n + 3.8, 0.06, 0.06, { plank: false });
      }
      b.slab('white', -3, 7.1, 0, 3.2, 2, 3, 0.4, 0.9);
      b.slab('pane', -4.62, 7.2, 0, 0.05, 0.9, 2.4);
      for (const s of [-1, 1])
        for (let k = 0; k < 4; k++)
          b.board('iron', -8, 5.6, s * 1.6, 0.8, 9, 0.8, { plank: false, ry: (k / 8) * Math.PI, shade: 0.7 });
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * 6.283;
        b.board('planks', 17.4 + Math.cos(a) * 2.3, 1.5 + Math.sin(a) * 2.3, 0, 0.9, 0.08, 6.4, { rz: a });
      }
      for (const z of [-3, 0, 3])
        for (let k = 0; k < 5; k++)
          b.beam(
            'beam',
            [17.4 - Math.cos((k / 5) * 3.14) * 2.4, 1.5 - Math.sin((k / 5) * 3.14) * 2.4, z],
            [17.4 + Math.cos((k / 5) * 3.14) * 2.4, 1.5 + Math.sin((k / 5) * 3.14) * 2.4, z],
            0.12,
          );
    },
    X,
    WATER - 0.35,
    Z,
    0.06,
  );
  sign(w, X, WATER + 5.4, Z + 3.5, 0.06, ['CLEMENCY'], 7, 0.8, true);
  for (const x of [-8, 0, 8]) w.halo(X + x, 2.4, Z + 3.6, 2.4, 0.3);
}
function margins(w: World) {
  const wall = (x: number, z: number, hx: number, hz: number) =>
    w.col.add({ x, z, hx, hz, y0: -6, y1: 14, sight: false, shot: false } as any);
  for (const s of [-1, 1]) for (let z = -62; z < 96; z += 10) wall(s * 26.5, z + 5, 0.5, 5.1);
  wall(0, 94, 28, 0.5);
  for (const s of [-1, 1]) wall(s * 19.6, -53.2, 7.4, 0.4);
  // boards across the lane on the east side: carriages only
  fence(
    w,
    [
      [10.2, -1.2],
      [26, -1.2],
    ],
    { tall: true },
  );
  fence(
    w,
    [
      [1, -30],
      [26, -34],
    ],
    { tall: true },
  );
  fence(
    w,
    [
      [-22.6, 12],
      [-23.4, -8],
      [-23, -46],
    ],
    { tall: true },
  );
  fence(
    w,
    [
      [-20.6, 17.4],
      [-24.4, 14],
    ],
    { tall: true },
  );
}
