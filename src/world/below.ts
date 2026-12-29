import * as T from 'three';
import { World } from './world';
import { WATER, type Land, type PlantTools } from './terrain';
import { Cords } from './accord';
import { Rock } from './deep';
import { dye, lay, loose, sign } from './landing';
import { Rng, clamp, fbm2, lerp, noise2, smooth } from '../core/math';
/**
 * Chapter ten's ground, in two places. The first is the way out: the doctor's workroom on the north side of the Root, the glass ward, the wheel pit,
 * the old culvert, and the Ohio before sunrise. The second is only in Samuel's head: the cabin he was born in, as a boy of nine remembers it.
 * North is -z.
 */
const Q = Math.PI / 2;
export const WORK = { x: 0, z: 104, hx: 13, hz: 14, y: 2.0 };
export const GLASS = { x: 0, z: 70, hx: 8.5, hz: 12, y: 2.0 };
export const PIT = { x: 0, z: 40, hx: 11, hz: 10, y: 1.0 };
export const VAULT = { x: 0, z: 14, hx: 11, hz: 10, y: 0.6 };
/** the culvert, and where it comes out of the hill */
export const DRAIN = { hw: 1.7, z0: 4, z1: -16 };
export const BANK10 = { x: 0, z: -30 };
export const STAGE10 = { x: -4, z: -41.6 };
export const OVER10 = { x: -4, z: -127 };
/** what is only in his head */
const M = -200;
export const ROOMS10 = [
  { id: 'true', x: -51, z: M, hx: 2.7, hz: 2.4, s: 1 },
  { id: 'giant', x: -35, z: M + 2, hx: 6.4, hz: 5.6, s: 2.4 },
  { id: 'long', x: -20, z: M + 2, hx: 1.9, hz: 11, s: 1 },
  { id: 'last', x: -7, z: M, hx: 2.7, hz: 2.4, s: 1 },
] as const;
/** the field outside it: how far it goes, and how wide */
export const FIELD10 = { x0: -4, x1: 50, z: M, hw: 7 };
const MY = 0.4;
function height(x: number, z: number) {
  const n = (noise2(x * 0.5, z * 0.5) - 0.5) * 0.1;
  if (z < -166) {
    if (x > FIELD10.x0 - 1) return MY + n + (fbm2(x * 0.09, z * 0.09, 3) - 0.5) * 0.5 * smooth(-2, 6, x) + 3.2 * smooth(6, 12, Math.abs(z - M));
    return MY;
  }
  if (z > DRAIN.z1 + 0.5) {
    if (z > 54) return WORK.y;
    if (z > 50) return lerp(PIT.y, WORK.y, (z - 50) / 4);
    if (z > 29) return PIT.y;
    if (z > 25) return lerp(VAULT.y, PIT.y, (z - 25) / 4);
    return VAULT.y;
  }
  const rough = (fbm2(x * 0.2 + 3, z * 0.2 + 1, 3) - 0.5) * 0.3;
  let h = 0.62 + rough + 1.6 * smooth(12, 34, Math.abs(x)) + 0.5 * smooth(-30, -18, z);
  h = lerp(h, 0.55, 1 - smooth(1.6, 3.4, Math.abs(x) + Math.max(0, -22 - z) * 0.2));
  const e = z + (noise2(x * 0.15, 7) - 0.5) * 2;
  h = lerp(h, -2.3, smooth(-37.5, -44, e));
  return lerp(h, 0.55 + rough + smooth(-134, -156, z) * 9, smooth(-121, -127, e));
}
function splat(x: number, z: number): [number, number, number, number] {
  const k = noise2(x * 0.4, z * 0.4);
  if (z < -166) return [0, 0.25 + 0.3 * k, 0.1, 0.55 - 0.3 * k];
  if (z > DRAIN.z1 + 0.5) return [0, 0.5 + 0.4 * k, 0.45 - 0.3 * k, 0.02];
  const path = 1 - smooth(1.2, 3, Math.abs(x - lerp(0, STAGE10.x, smooth(-26, -38, z))) + k),
    bank = smooth(-33, -37, z) * (1 - smooth(-124, -128, z)),
    mud = Math.max(path, 0.9 * bank);
  const leaf = (1 - mud) * smooth(9, 16, Math.abs(x)) * 0.9;
  return [leaf, mud, 0, Math.max(0, 1 - leaf - mud)];
}
function trees(o: PlantTools) {
  const { r } = o;
  for (let n = 0; n < 420; n++) {
    const north = n % 2 === 0,
      x = r.range(-48, 48),
      z = north ? r.range(-162, -131) : r.range(-36, -19);
    if (north ? Math.abs(x - OVER10.x) < 4 : Math.abs(x) < 11) continue;
    if (!o.far(x, z, 5)) continue;
    o.place(r.next() < 0.5 ? 'oak' : 'dead', x, z, r.range(0.85, 1.15));
  }
}
function growth(o: PlantTools) {
  const { r } = o,
    N = Math.round(2600 * o.density);
  for (let n = 0; n < N; n++) {
    const k = n % 4,
      x = k === 3 ? r.range(FIELD10.x0 + 1, FIELD10.x1) : r.range(-38, 38),
      z = k === 3 ? r.range(M - 9, M + 9) : k === 0 ? r.range(-156, -122) : r.range(-39, -18);
    if (!o.clear(x, z, 0.35)) continue;
    const h = o.H(x, z),
      t = r.next();
    if (k === 3) {
      // cotton, gone over, and nobody going to pick it
      if (Math.abs(z - M) > 1.5) o.put(t < 0.5 ? 'weed' : 'grass', x, z, r.range(0.5, 0.95));
      continue;
    }
    if (h < WATER + 0.2) {
      if (h > WATER - 0.5 && Math.abs(x - STAGE10.x) > 4 && t < 0.7) o.put('reed', x, z, r.range(0.7, 1.2));
      continue;
    }
    if (Math.abs(x) < 2.4) continue;
    if (t < 0.5) o.put('grass', x, z, r.range(0.6, 1.1));
    else if (t < 0.6) o.put('weed', x, z, r.range(0.6, 1));
    else if (t < 0.7 && Math.abs(x) > 9) o.put('shrub', x, z, r.range(0.6, 1.1));
  }
}
export const BELOW: Land = { id: 'below', height, splat, paths: { out: [[0, 110], [0, 90], [0, 58], [0, 30], [0, 4], [0, -16], [STAGE10.x, -40]] }, trees, growth, deck: 2.6 } as any;

export function buildBelow(w: World) {
  w.ref.start = { x: 0, z: 108 };
  w.ref.doors10 = {};
  w.ref.anchors10 = [[], [], []];
  workroom(w);
  glass(w);
  pit(w);
  vault(w);
  drain(w);
  hill(w);
  bank(w);
  cabins(w);
  edges(w);
}
type Op = { a: number; b: number; y0: number; y1: number };
/** four brick walls and a lid */
function hall(w: World, R: { x: number; z: number; hx: number; hz: number; y: number }, H: number, n: Op[], s: Op[], mat = 'brick', shade = 1) {
  const b = w.b.at(R.x, R.y, R.z);
  lay(b, mat, -R.hx, R.hx, -R.hz, -0.5, H, n, { uv: 0.8, shade } as any);
  lay(b, mat, -R.hx, R.hx, R.hz, -0.5, H, s, { uv: 0.8, shade } as any);
  for (const q of [-1, 1]) lay(b, mat, -R.hz, R.hz, q * R.hx, -0.5, H, [], { axis: 'z', uv: 0.8, shade } as any);
  w.rain.rooms.push({ x: R.x, z: R.z, hx: R.hx + 0.6, hz: R.hz + 0.6, top: R.y + H + 2 });
  return b;
}
const gap = (c: number, n: number, h: number): Op => ({ a: c - n, b: c + n, y0: 0, y1: h });
/** a joining passage between two halls, with nothing in it but the wall */
function neck(w: World, x: number, z0: number, z1: number, n: number, h: number) {
  const y1 = height(x, z0),
    b = w.b.at(x, 0, 0);
  for (const s of [-1, 1]) lay(b, 'brick', z1, z0, s * n, Math.min(y1, height(x, z1)) - 0.5, y1 + h, [], { axis: 'z', uv: 0.8, shade: 0.85 } as any);
  b.slab('brick', 0, y1 + h + 0.1, (z0 + z1) / 2, n * 2 + 0.4, 0.2, z0 - z1 + 0.4, 0.8, 0.5);
  w.rain.rooms.push({ x, z: (z0 + z1) / 2, hx: n + 0.4, hz: (z0 - z1) / 2 + 0.4, top: y1 + h + 1 });
}
const stone = (w: World, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw = 0, shade = 1) => {
  const b = w.b.at(x, y, z, yaw);
  b.slab('brick', 0, sy / 2, 0, sx, sy, sz, 0.8, shade);
  b.solid(0, 0, sx, sz, 0, sy, { sight: sy > 1.5, surf: 'stone' });
};
function bench(w: World, x: number, y: number, z: number, L: number, yaw: number) {
  const b = w.b.at(x, y, z, yaw);
  dye(b, 0.85);
  b.board('iron', 0, 0.86, 0, L, 0.05, 0.9, { plank: false, shade: 1.2 });
  for (const s of [-1, 1]) for (const v of [-0.36, 0.36]) b.board('iron', s * (L / 2 - 0.12), 0.42, v, 0.07, 0.84, 0.07, { plank: false });
  dye(b);
  b.solid(0, 0, L, 0.9, 0, 0.9, { sight: false, surf: 'iron' });
  return b;
}
function workroom(w: World) {
  const { x: X, z: Z, hx, hz, y } = WORK,
    r = new Rng(1010),
    H = 5.4,
    b = hall(w, WORK, H, [gap(0, 1.35, 2.7)], [gap(0, 3.6, 5)], 'brick', 0.95);
  b.slab('planks', 0, H + 0.12, 0, hx * 2, 0.2, hz * 2, 0.5, 0.42);
  for (let k = 0; k < 6; k++) b.beam('beam', [-hx, H - 0.15, -11.5 + k * 4.6], [hx, H - 0.15, -11.5 + k * 4.6], 0.34);
  b.floor('floor', -hx, hx, -hz, hz, 0.02, { col: false, w: 0.34, along: 'x' });
  // piers, down both sides: what the roof stands on, and what a man can get behind
  for (const s of [-1, 1])
    for (const v of [-8.4, -1.6, 5.2]) {
      stone(w, X + s * 7.2, y, Z + v, 1.0, H, 1.0, 0, 1.1);
      w.cover.push({ x: X + s * 7.2, z: Z + v, r: 1.5 });
    }
  // where it comes in: the wall is gone, and there it is
  const P = new Rock();
  for (let k = 0; k < 26; k++) {
    const u = r.range(-4.6, 4.6),
      h = r.range(0.2, 0.9),
      vz = Z + hz + r.range(-0.9, 1.2);
    if (Math.abs(u) < 2.6 && vz < Z + hz) continue;
    stone(w, X + u, y, vz, r.range(0.4, 1.1), h, r.range(0.4, 0.8), r.range(0, 3), 0.8);
  }
  {
    // a dark place behind it, and it, all the way up
    const zz = Z + hz;
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI,
        c = ((k + 1) / 9) * Math.PI;
      P.quad([X - Math.cos(a) * 7.5, y - 1, zz + 0.6 + Math.sin(a) * 6], [X - Math.cos(c) * 7.5, y - 1, zz + 0.6 + Math.sin(c) * 6], [X - Math.cos(c) * 6.5, y + 8, zz + 0.4 + Math.sin(c) * 5], [X - Math.cos(a) * 6.5, y + 8, zz + 0.4 + Math.sin(a) * 5], r.range(0.1, 0.16));
    }
    P.put(w);
    const c = new Cords();
    for (let i = 0; i < 16; i++) {
      const u = r.range(-3.4, 3.4),
        d = r.range(1.2, 4.6);
      c.add(
        [
          [X + u * 1.5, y - 0.6, zz + d + 0.6],
          [X + u * 0.7 + r.range(-0.6, 0.6), y + 1.6, zz + d],
          [X + u * 0.5 + r.range(-0.6, 0.6), y + 3.6, zz + d + r.range(-0.6, 0.6)],
          [X + u * 1.4, y + 7.6, zz + d + 0.4],
        ],
        r.range(0.2, 0.46),
        0.14,
        i,
        12,
        6,
        0.2,
      );
    }
    c.put(w);
    // and what it has put out across the floor to him
    const reach = new Cords();
    for (let i = 0; i < 7; i++) {
      const s = r.range(-1, 1);
      reach.add(
        [
          [X + s * 2.4, y + r.range(0.1, 1.2), zz + 1.4],
          [X + s * 1.8 + r.range(-0.3, 0.3), y + 0.16, zz - 1.4],
          [X + s * 0.7, y + 0.3, zz - 2.9],
          [X + s * 0.3, y + 0.98, zz - 3.7 - Math.abs(s)],
        ],
        0.13,
        0.03,
        40 + i,
        12,
        5,
        0.2,
      );
    }
    w.ref.hold10 = reach.put(w);
  }
  // tables. Straps on three of them
  for (const [u, v, a] of [
    [-3.4, 3.4, 0.06],
    [3.7, 2.6, -0.05],
    [-3.3, -4.6, 0],
    [3.4, -4.4, 0.03],
  ]) {
    const q = bench(w, X + u, y, Z + v, 2.2, a);
    q.board('linen', 0.1, 0.91, 0, 1.9, 0.05, 0.8, { plank: false, shade: 0.9 });
    for (const s of [-0.5, 0.35]) q.board('burlap', s, 0.95, 0, 0.1, 0.03, 0.94, { plank: false, shade: 0.5 });
    w.cover.push({ x: X + u, z: Z + v, r: 1.9 });
  }
  // the boy's: made up with a proper pillow
  {
    const q = bench(w, X, y, Z + 9.2, 2.2, Q);
    dye(q, 1.1);
    q.board('linen', 0, 0.95, 0, 2.0, 0.12, 0.78, { plank: false });
    q.board('linen', 0.78, 1.06, 0, 0.4, 0.14, 0.6, { plank: false, shade: 1.1 });
    dye(q);
    w.ref.cot10 = { x: X, y: y + 1.02, z: Z + 9.2, head: { x: X, z: Z + 8.45 } };
  }
  // cases of glass along the west wall, a still at the east, and barrels by the way out
  const cab = (u: number, v: number, yaw: number) => {
    const q = w.b.at(X + u, y, Z + v, yaw);
    dye(q, 0.6, 0.1);
    q.board('plankd', 0, 1.05, -0.22, 2.4, 2.1, 0.06, { plank: false });
    for (const s of [-1, 1]) q.board('plankd', s * 1.2, 1.05, 0, 0.07, 2.1, 0.48, { plank: false });
    for (let h = 0; h < 5; h++) q.board('plankd', 0, 0.12 + h * 0.5, 0, 2.36, 0.05, 0.46, { plank: false });
    for (let h = 0; h < 4; h++)
      for (let k = 0; k < 8; k++) {
        if (r.next() < 0.22) continue;
        dye(q, r.range(0.8, 1.3), r.range(-0.2, 0.7));
        const t = r.range(0.12, 0.3);
        q.board(r.next() < 0.7 ? 'glass' : 'cloth', -1.02 + k * 0.29 + r.range(-0.03, 0.03), 0.15 + h * 0.5 + t / 2, 0.02, 0.13, t, 0.13, { plank: false });
      }
    dye(q);
    q.solid(0, 0, 2.5, 0.52, 0, 2.1);
  };
  cab(-hx + 0.4, 6.4, Q);
  cab(-hx + 0.4, 1.4, Q);
  cab(-hx + 0.4, -6.6, Q);
  cab(hx - 0.4, 6.8, -Q);
  w.ref.spirits10 = { x: X - hx + 1.1, y: y + 1.2, z: Z + 1.4 };
  {
    const q = bench(w, X + hx - 0.9, y, Z - 3.4, 3.4, Q);
    for (const [u, h, s] of [
      [-0.9, 1.25, 0.62],
      [0.1, 1.15, 0.46],
      [0.95, 1.1, 0.4],
    ] as number[][])
      for (let k = 0; k < 4; k++) (dye(q, 1.5, 0.8), q.board('iron', u, h - 0.24 + k * 0.17, 0, s * [0.8, 1, 0.9, 0.5][k], 0.18, s * [0.8, 1, 0.9, 0.5][k], { plank: false, ry: k * 0.5 }));
    q.beam('iron', [-0.9, 1.72, 0], [0.1, 1.5, 0], 0.07);
    q.beam('iron', [0.1, 1.55, 0], [0.95, 1.35, 0], 0.06);
    dye(q);
    w.ref.iron10 = { x: X + hx - 1.7, y: y + 1.1, z: Z - 3.4 };
  }
  for (const [u, v] of [
    [-10.8, -11.6],
    [-9.7, -12.2],
    [-10.9, -10.4],
    [10.6, -12],
  ])
    w.prop('props', 'barrel', X + u, Z + v, { y, col: 'cyl' });
  w.ref.salt10 = { x: X - 10, y: y + 0.9, z: Z - 11.2 };
  w.cover.push({ x: X - 10.4, z: Z - 11.4, r: 1.8 });
  for (const [u, v, a] of [
    [8.9, -9.6, 0.3],
    [9.9, -8.6, 1.1],
    [-9.4, -3.4, 0.2],
    [1.9, -9.8, 0.5],
    [-1.8, -8.4, 1.2],
  ]) {
    w.prop('props', 'crate', X + u, Z + v, { y, yaw: a, s: 1.35 });
    w.cover.push({ x: X + u, z: Z + v, r: 1.4 });
  }
  // the desk he wrote it all down at
  b.at(X + 9.4, y, Z + 10.4, -0.6);
  b.board('floor', 0, 0.78, 0, 1.7, 0.06, 0.8);
  for (const s of [-1, 1]) b.board('beam', s * 0.72, 0.38, 0, 0.1, 0.78, 0.7, { plank: false });
  b.solid(0, 0, 1.7, 0.8, 0, 0.82, { sight: false });
  b.board('linen', -0.2, 0.83, 0, 0.5, 0.05, 0.36, { plank: false, ry: 0.2 });
  b.board('linen', 0.4, 0.82, 0.1, 0.32, 0.02, 0.24, { plank: false, ry: -0.3 });
  w.ref.desk10 = { x: X + 9.4, y: y + 0.95, z: Z + 10.4 };
  w.lamp(X + 8.9, y + 0.82, Z + 10.1, 8, 8, 'oillamp');
  for (const [u, v] of [
    [-6.5, 5.2],
    [6.5, 5.2],
    [-6.5, -8.4],
    [6.5, -8.4],
  ])
    w.lamp(X + u, y + 2.4, Z + v, 15, 13);
  // the two leaves of the way out, and the hoist the doctor's people come down by
  w.ref.doors10.work = w.door('work10', X - 1.3, y, Z - hz, 0, 2.6, 2.65, { mat: 'plankd', max: -1.9, locked: 'barred' });
  b.at(X + hx - 2.2, y, Z - 12.2);
  for (const s of [-1, 1]) for (const v of [-1, 1]) b.board('beam', s * 1.3, H / 2, v * 1.2, 0.2, H, 0.2, { plank: false });
  w.ref.hoist10 = { x: X + hx - 2.4, z: Z - 11.4 };
  // the thing itself, coming through where the wall was
  w.ref.maw10 = { x: X, y: y + 2.4, z: Z + hz + 3.4 };
  const L = w.lights.add(X, y + 2.6, Z + hz + 0.4, 0xff8a40, 22, 15, { flicker: 0.1, prio: 6 });
  w.halo(X, y + 2.6, Z + hz + 1.4, 4.2, 0.1, L);
  w.ref.mawL = L;
}
/** a long room of tall glass, each as big as a person. They are all empty, or he hopes so */
function glass(w: World) {
  const { x: X, z: Z, hx, hz, y } = GLASS,
    r = new Rng(77),
    H = 4.6,
    b = hall(w, GLASS, H, [gap(0, 1.3, 2.6)], [gap(0, 1.3, 2.7)], 'brick', 0.9);
  neck(w, 0, WORK.z - WORK.hz, Z + hz, 1.3, 2.7);
  b.at(X, y, Z);
  b.slab('brick', 0, H + 0.1, 0, hx * 2, 0.2, hz * 2, 0.8, 0.45);
  for (let k = 0; k < 5; k++) b.beam('iron', [-hx, H - 0.1, -9.6 + k * 4.8], [hx, H - 0.1, -9.6 + k * 4.8], 0.2);
  for (const s of [-1, 1])
    for (let k = 0; k < 5; k++) {
      const u = s * (hx - 1.5),
        v = -9 + k * 4.5;
      b.at(X + u, y, Z + v);
      b.slab('brick', 0, 0.3, 0, 1.5, 0.6, 1.5, 0.8, 1.05);
      const whole = r.next() > 0.36;
      dye(b, 1, -0.25);
      for (let q = 0; q < 6; q++) {
        const a = (q / 6) * 6.283,
          h = whole ? 2.3 : r.range(0.2, 1.4);
        b.board('glass', Math.sin(a) * 0.6, 0.6 + h / 2, Math.cos(a) * 0.6, 0.66, h, 0.03, { plank: false, ry: a });
      }
      dye(b, 0.8);
      if (whole) b.board('iron', 0, 2.98, 0, 1.4, 0.14, 1.4, { plank: false, ry: 0.3 });
      b.board('iron', 0, 0.63, 0, 1.36, 0.06, 1.36, { plank: false });
      dye(b);
      b.solid(0, 0, 1.4, 1.4, 0, whole ? 3 : 1.05, { sight: false });
      w.cover.push({ x: X + u, z: Z + v, r: 1.7 });
      if (k % 2 === 0) w.lamp(X + s * (hx - 0.1), y + 2.7, Z + v + 2.2, 11, 11);
      b.at(X, y, Z);
    }
  for (const s of [-1, 1]) {
    // something ran down the middle once, in a gutter
    b.slab('brick', s * 0.5, 0.05, 0, 0.12, 0.1, hz * 2 - 3, 0.8, 0.7);
  }
  w.ref.doors10.glass = w.door('glass10', X - 1.25, y, Z - hz, 0, 2.5, 2.55, { mat: 'plankd', max: -1.9, locked: 'barred' });
  w.ref.stand10 = [{ x: X + 0.4, z: Z - hz + 1.7, y }];
  w.ref.anchors10[0] = [
    { x: X - hx + 0.1, y: y + 3.4, z: Z + 4.4 },
    { x: X + hx - 0.1, y: y + 3.3, z: Z + 1.8 },
    { x: X - hx + 0.1, y: y + 3.1, z: Z - 4.8 },
    { x: X + hx - 0.1, y: y + 3.4, z: Z - 6.6 },
    { x: X, y: y + 4.4, z: Z + 7 },
  ];
}
/** where the wheel is that lifts the grate. They used it to let things out into the river */
function pit(w: World) {
  const { x: X, z: Z, hx, hz, y } = PIT,
    H = 6.4,
    b = hall(w, PIT, H, [gap(-5.4, 1.4, 2.8)], [gap(0, 1.3, 2.9)], 'brick', 0.85);
  neck(w, 0, GLASS.z - GLASS.hz, Z + hz, 1.3, 2.6);
  b.at(X, y, Z);
  b.slab('planks', 0, H + 0.1, 0, hx * 2, 0.2, hz * 2, 0.5, 0.36);
  // a sunk place in the middle, railed, with the river moving at the bottom of it
  for (const [u, v, a, L] of [
    [0, -3.6, 0, 5.4],
    [0, 3.6, 0, 5.4],
    [-2.7, 0, Q, 7.2],
    [2.7, 0, Q, 7.2],
  ]) {
    b.at(X + u, y, Z + v, a);
    b.slab('brick', 0, 0.36, 0, L + 0.4, 0.72, 0.4, 0.8, 1.0);
    b.solid(0, 0, L + 0.4, 0.42, 0, 0.74, { sight: false, surf: 'stone' });
  }
  b.at(X, y, Z);
  dye(b, 0.25, -0.3);
  b.slab('iron', 0, 0.06, 0, 5.2, 0.05, 7.0, 0.5, 0.5);
  dye(b);
  w.cover.push({ x: X - 2.7, z: Z, r: 2.6 }, { x: X + 2.7, z: Z, r: 2.6 }, { x: X, z: Z + 3.6, r: 2.4 }, { x: X, z: Z - 3.6, r: 2.4 });
  // four great posts, and the wheel between two of them
  for (const [u, v] of [
    [-6.6, 4.6],
    [6.6, 4.6],
    [6.6, -4.6],
    [-6.6, -3.2],
  ]) {
    b.board('beam', u, H / 2, v, 0.5, H, 0.5, { plank: false, shade: 0.9 });
    b.solid(u, v, 0.52, 0.52, 0, H);
    w.cover.push({ x: X + u, z: Z + v, r: 1.3 });
  }
  for (const v of [-4.6, 0, 4.6]) b.beam('beam', [-hx, H - 0.4, v], [hx, H - 0.4, v], 0.4);
  const wheel = loose(
    w,
    (q) => {
      dye(q, 0.9, 0.2);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * 6.283;
        q.board('beam', Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0, 0.16, 0.54, 0.16, { plank: false, rz: a });
        if (k % 2 === 0) q.board('beam', Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0, 0.95, 0.1, 0.1, { plank: false, rz: a });
      }
      q.board('iron', 0, 0, 0, 0.24, 0.24, 0.5, { plank: false });
    },
    X + 8.6,
    y + 1.25,
    Z - 7.4,
    0,
  );
  for (const s of [-1, 1]) b.board('beam', 8.6, 0.62, -7.4 + s * 0.42, 0.22, 1.3, 0.2, { plank: false });
  b.solid(8.6, -7.4, 1.6, 1.1, 0, 2.0, { sight: false });
  w.ref.wheel10 = { g: wheel, x: X + 7.4, y: y + 1.2, z: Z - 6.6 };
  // the grate, and the chain it hangs by
  const gate = loose(
    w,
    (q) => {
      dye(q, 0.9);
      for (let k = 0; k < 8; k++) q.board('iron', -1.22 + k * 0.35, 1.4, 0, 0.08, 2.8, 0.08, { plank: false, shade: 1.3 });
      for (const h of [0.3, 1.3, 2.4]) q.board('iron', 0, h, 0.02, 2.7, 0.1, 0.06, { plank: false, shade: 1.2 });
    },
    X - 5.4,
    y,
    Z - hz + 0.1,
  );
  b.at(X - 5.4, y, Z - hz + 0.1);
  const col = b.solid(0, 0, 2.8, 0.2, 0, 2.8, { sight: false, shot: false });
  w.ref.grate10 = {
    g: gate,
    col,
    x: X - 5.4,
    y,
    z: Z - hz,
    set: (k: number) => {
      gate.position.y = y + 2.5 * k;
      const was = (col as any).on,
        on = k < 0.9;
      (col as any).on = on;
      if (was !== on) w.nav.bake(X - 8, Z - hz - 3, X - 2.6, Z - hz + 3);
    },
  };
  w.lamp(X - 6.3, y + 2.4, Z - 3.2, 15, 13);
  w.lamp(X + 6.3, y + 2.4, Z - 4.6, 17, 13);
  w.lamp(X + 6.3, y + 2.4, Z + 4.6, 12, 12);
  w.lamp(X - 6.3, y + 2.4, Z + 4.6, 12, 12);
  for (const [u, v, a] of [
    [-9.2, 6.6, 0.3],
    [9.4, 1.2, 0.9],
    [-8.6, -7.2, 0.4],
  ])
    (w.prop('props', 'crate', X + u, Z + v, { y, yaw: a, s: 1.35 }), w.cover.push({ x: X + u, z: Z + v, r: 1.4 }));
  w.ref.stand10.push({ x: X - 5.2, z: Z - hz + 1.7, y });
  w.ref.anchors10[1] = [
    { x: X - hx + 0.1, y: y + 4.2, z: Z + 2.0 },
    { x: X + hx - 0.1, y: y + 4.4, z: Z + 6.0 },
    { x: X + 1.4, y: y + 5.8, z: Z - hz + 0.2 },
    { x: X + hx - 0.1, y: y + 4.0, z: Z - 1.4 },
    { x: X - 3.0, y: y + 5.8, z: Z + hz - 0.2 },
  ];
}
/** the last of the brick: a big low arch, a run of water down the middle, and the mouth of the culvert, with it lying across it */
function vault(w: World) {
  const { x: X, z: Z, hx, hz, y } = VAULT,
    H = 3.4,
    b = hall(w, VAULT, H, [gap(0, DRAIN.hw, 2.9)], [gap(-5.4, 1.4, 2.8)], 'brick', 0.9);
  neck(w, -5.4, PIT.z - PIT.hz, Z + hz, 1.4, 2.6);
  b.at(X, y, Z);
  // the arch of it, in courses
  const n = 14;
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * Math.PI,
      c = Math.cos(a) * hx,
      s = Math.sin(a) * 4.6;
    b.board('brick', c, H + s, 0, Math.hypot((Math.PI / n) * hx * Math.sin(a), (Math.PI / n) * 4.6 * Math.cos(a)) + 0.14, 0.3, hz * 2, { plank: false, uv: 0.8, rz: Math.atan2(4.6 * Math.cos(a), -hx * Math.sin(a)), shade: 0.75 });
  }
  for (const s of [-1, 1])
    for (let k = 0; k < 9; k++) {
      const h = H + Math.sin(Math.acos(clamp((k - 4) / 4.5, -1, 1))) * 4.4;
      b.slab('brick', (k - 4) * 2.45, (H + h) / 2, s * hz, 2.5, h - H, 0.3, 0.8, 0.8);
    }
  for (const [u, v] of [
    [-6.8, 2.4],
    [6.8, 2.8],
    [-6.6, -4.4],
    [6.6, -4.2],
  ]) {
    stone(w, X + u, y, Z + v, 1.1, 1.15, 1.1, 0.1 * u, 1.0);
    w.cover.push({ x: X + u, z: Z + v, r: 1.6 });
    w.torch(X + u, y + 1.95, Z + v, { power: 17 });
  }
  for (const s of [-1, 1]) (stone(w, X + s * 9.6, y, Z - 0.6, 1.6, 0.9, 0.8, s * 0.4, 0.85), w.cover.push({ x: X + s * 9.6, z: Z - 0.6, r: 1.4 }));
  w.ref.heart10 = { x: X, y: y + 2.0, z: Z - hz + 0.9 };
  w.ref.stand10.push({ x: X - 6.2, z: Z + 7.2, y });
  {
    // it has hold of all four sides of the way out, and a good deal of the wall
    const c = new Cords(),
      zz = Z - hz + 0.25,
      hy = y + 2.0,
      r = new Rng(3131);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283 + r.range(-0.1, 0.1),
        L = r.range(2.6, 6.4),
        q = r.range(-0.5, 0.5),
        P = (d: number, t: number, o: number) => {
          const h = hy + Math.sin(a + t) * d * 0.9;
          return h > y + 0.12 ? [X + Math.cos(a + t) * d, Math.min(h, y + H + 2.6), zz + o] : [X + Math.cos(a + t) * d * 1.1, y + 0.12, zz + o + (y + 0.12 - h) * 1.25];
        };
      c.add([P(1.0, 0, 0.45), P(1.9, q * 0.3, 0.5), P(1.9 + L * 0.4, q * 0.7, 0.22), P(1.9 + L * 0.8, q * 0.4, 0.14), P(1.9 + L, q, 0.05)], r.range(0.2, 0.36), 0.03, 70 + i, 16, 5, 0.16);
    }
    w.ref.web10 = c.put(w);
  }
  w.ref.anchors10[2] = [
    { x: X - 4.6, y: y + 5.6, z: Z - hz + 0.3 },
    { x: X + 4.6, y: y + 5.6, z: Z - hz + 0.3 },
    { x: X - hx + 0.1, y: y + 2.9, z: Z - 3.0 },
    { x: X + hx - 0.1, y: y + 2.9, z: Z - 2.0 },
    { x: X + 1.6, y: y + 7.4, z: Z + 1.0 },
    { x: X + hx - 0.1, y: y + 3.0, z: Z + 5.0 },
  ];
}
/** brick, as far as a man can see, and then a grey place that is not brick */
function drain(w: World) {
  const { hw, z0, z1 } = DRAIN,
    y = VAULT.y,
    b = w.b.at(0, y, 0),
    n = 8;
  for (let z = z0; z > z1; z -= 4)
    for (let k = 0; k < n; k++) {
      const a = ((k + 0.5) / n) * Math.PI,
        c = Math.cos(a) * hw,
        s = Math.sin(a) * 1.25;
      b.board('brick', c, 1.6 + s, z - 2, Math.hypot((Math.PI / n) * hw * Math.sin(a), (Math.PI / n) * 1.25 * Math.cos(a)) + 0.1, 0.24, 4.05, { plank: false, uv: 0.8, rz: Math.atan2(1.25 * Math.cos(a), -hw * Math.sin(a)), shade: 0.8 });
    }
  for (const s of [-1, 1]) lay(b, 'brick', z1, z0, s * hw, -0.5, 1.75, [], { axis: 'z', uv: 0.8, shade: 0.9 } as any);
  for (const s of [-1, 1]) b.solid(s * (hw + 0.1), (z0 + z1) / 2, 0.3, z0 - z1, 0, 4);
  w.rain.rooms.push({ x: 0, z: (z0 + z1) / 2, hx: hw + 0.4, hz: (z0 - z1) / 2 + 0.2, top: y + 4 });
  w.torch(-hw + 0.1, y + 1.7, -4, { power: 12 });
}
/** the hill it all comes out of, and what is on top of it */
function hill(w: World) {
  const R = new Rock(),
    r = new Rng(404),
    z = DRAIN.z1,
    N = 58,
    J = 9,
    G: number[][][] = [];
  for (let j = 0; j <= J; j++) {
    const row: number[][] = [];
    for (let i = 0; i <= N; i++) {
      const x = lerp(-62, 62, i / N),
        t = j / J;
      row.push([x + (j % J ? r.range(-0.8, 0.8) : 0), -1 + t * (13 + 5 * noise2(x * 0.07, 2) - 4 * smooth(24, 60, Math.abs(x))) + r.range(-0.3, 0.3), z + 0.3 + t * (4 + 6 * noise2(x * 0.11, 9)) + 1.6 * (noise2(x * 0.3, j * 0.8) - 0.5) + r.range(-0.3, 0.3)]);
    }
    G.push(row);
  }
  for (let j = 0; j < J; j++)
    for (let i = 0; i < N; i++) {
      const c = (G[j][i][0] + G[j][i + 1][0]) / 2;
      if (Math.abs(c) < 2.4 && j < 2) continue;
      R.quad(G[j][i + 1], G[j][i], G[j + 1][i], G[j + 1][i + 1], r.range(0.72, 0.9), 0.25);
    }
  R.put(w);
  // a face of dressed brick round the hole
  const b = w.b.at(0, VAULT.y, z - 0.1);
  lay(b, 'brick', -4.2, 4.2, 0, -1, 5.0, [{ a: -DRAIN.hw, b: DRAIN.hw, y0: 0, y1: 2.75 }], { uv: 0.8, shade: 1.15 } as any);
  b.slab('brick', 0, 5.1, 0, 8.8, 0.3, 0.7, 0.8, 1.2);
  // the works, up there, going
  const g = new T.Group(),
    dark = new T.MeshBasicMaterial({ color: 0x0d0a10, fog: false }),
    box = (x: number, y: number, sx: number, sy: number, sz: number, rz = 0) => {
      const m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), dark);
      m.position.set(x, y + sy / 2, 0);
      m.rotation.z = rz;
      g.add(m);
      return m;
    };
  box(-13, 0, 17, 5.5, 6);
  const roof = box(-13, 5.2, 13, 3.4, 6, 0.06);
  roof.scale.x = 0.8;
  box(6, 0, 11, 8, 6, -0.03);
  box(21, 0, 9, 4.2, 6);
  const stack = box(1.4, 0, 3.4, 18, 3);
  box(29, 0, 0.8, 7, 0.8, 0.2);
  box(-24, 0, 0.8, 8.4, 0.8, -0.16);
  g.position.set(0, 13, z + 9);
  w.group.add(g);
  w.ref.works10 = { g, stack };
  w.ref.blaze10 = [];
  for (const [x, y, s] of [
    [-16, 5, 3.6],
    [-8, 6.4, 3.2],
    [5, 8.2, 4.4],
    [11, 6.6, 3],
    [20, 4.2, 2.8],
    [-21, 3.2, 2.4],
  ])
    w.ref.blaze10.push(w.bigFire(x, 13 + y - 1, z + 7.6, s * 1.5, s * 1.7, 0, 1));
  const L = w.lights.add(0, 19, z - 1, 0xff8238, 60, 46, { flicker: 0.12, prio: 5 });
  w.ref.blazeL = L;
}
/** mud, reeds, a plank stage, and a skiff with somebody in it */
function bank(w: World) {
  const { x: X, z: Z } = STAGE10,
    b = w.b.at(X, 0.1, Z);
  b.floor('planks', -1.3, 1.3, -2.6, 3.2, 0, { along: 'x', w: 0.3, col: false });
  b.solid(0, 0.3, 2.6, 5.8, -0.6, 0.02, { walk: true, solid: false, sight: false, surf: 'wood' });
  for (const s of [-1, 1]) for (const v of [-2.4, 0.4]) b.board('beam', s * 1.25, -0.5, v, 0.18, 2, 0.18, { plank: false });
  w.keep(X, Z, 2, 4);
  w.ref.stage10 = { x: X, y: 0.1, z: Z };
  w.ref.skiff10 = skiff(w, X + 2.3, WATER + 0.02, Z - 1.2);
  w.lamp(X - 1.1, 0.95, Z + 2.8, 9, 10);
  // the other one
  const o = w.b.at(OVER10.x, 0.12, OVER10.z + 5.2);
  o.floor('planks', -1.3, 1.3, -3.4, 1.6, 0, { along: 'x', w: 0.3, col: false });
  o.solid(0, -0.9, 2.6, 5.0, -0.6, 0.02, { walk: true, solid: false, sight: false, surf: 'wood' });
  for (const s of [-1, 1]) o.board('beam', s * 1.25, -0.4, 1.3, 0.18, 2.2, 0.18, { plank: false });
  w.lamp(OVER10.x + 1.2, 1.0, OVER10.z + 5.8, 8, 10);
  w.ref.over10 = { x: OVER10.x, z: OVER10.z };
  // driftwood, for getting down behind
  for (const [x, z, a] of [
    [-9, -27, 0.4],
    [8.4, -30, -0.5],
    [4.6, -24.6, 0.2],
  ]) {
    const y = height(x, z);
    b.at(x, y, z, a);
    b.board('bark', 0, 0.4, 0, 3.4, 0.66, 0.66, { plank: false, rx: 0.3 });
    b.solid(0, 0, 3.4, 0.7, -0.4, 0.8, { sight: false });
    w.cover.push({ x, z, r: 1.9 });
  }
}
function skiff(w: World, x: number, y: number, z: number) {
  const g = loose(
    w,
    (q) => {
      dye(q, 0.95, 0.1);
      q.board('planks', 0, 0.05, 0, 1.15, 0.07, 3.9, { plank: false });
      for (const s of [-1, 1]) {
        q.board('planks', s * 0.72, 0.28, 0, 0.06, 0.46, 3.7, { plank: false, rz: s * -0.26 });
        q.board('planks', s * 0.36, 0.3, 2.15, 0.06, 0.46, 0.98, { plank: false, ry: s * -0.85 });
        q.board('planks', s * 0.36, 0.3, -2.1, 0.06, 0.46, 0.9, { plank: false, ry: s * 0.9 });
      }
      for (const v of [-1.35, 0.05, 1.35]) q.board('floor', 0, 0.42, v, 1.44, 0.05, 0.32, { plank: false });
      for (const s of [-1, 1]) q.board('beam', s * 1.35, 0.5, 0.45, 2.2, 0.06, 0.07, { plank: false, rz: s * -0.22, ry: s * 0.2 });
      dye(q);
    },
    x,
    y,
    z,
  );
  return { g, x, y, z };
}
// ---------------------------------------------------------------- in his head
/** the same cabin every time, near enough. `s`: how big a boy of nine thinks it is */
function cabins(w: World) {
  const r = new Rng(1848);
  w.ref.rooms10 = {};
  for (const C of ROOMS10) {
    const { x: X, z: Z, hx, hz, s } = C,
      y = MY,
      H = 2.5 * (s > 1 ? 2.5 : 1),
      b = w.b.at(X, y, Z),
      dw = 0.62 * (s > 1 ? 1.5 : 1),
      dh = 2.0 * (s > 1 ? 2.0 : 1),
      door = (c: number) => ({ a: c - dw, b: c + dw, y0: 0, y1: dh });
    dye(b, 0.85, 0.1);
    b.floor('floor', -hx, hx, -hz, hz, 0.02, { col: false, w: 0.24 * Math.min(2, s) });
    // where the doors are: one on each of three walls, or down the length of it
    const D: { x: number; z: number; yaw: number; nx: number; nz: number }[] = [];
    let N: Op[] = [],
      E: Op[] = [],
      W: Op[] = [];
    if (C.id === 'last') {
      E = [door(0)];
      D.push({ x: hx, z: 0, yaw: -Q, nx: -1, nz: 0 });
    } else if (C.id === 'long') {
      N = [door(0)];
      W = [door(-3.6)];
      E = [door(3.2)];
      D.push({ x: -hx, z: -3.6, yaw: Q, nx: 1, nz: 0 }, { x: 0, z: -hz, yaw: 0, nx: 0, nz: 1 }, { x: hx, z: 3.2, yaw: -Q, nx: -1, nz: 0 });
    } else {
      N = [door(0)];
      W = [door(0)];
      E = [door(0)];
      D.push({ x: -hx, z: 0, yaw: Q, nx: 1, nz: 0 }, { x: 0, z: -hz, yaw: 0, nx: 0, nz: 1 }, { x: hx, z: 0, yaw: -Q, nx: -1, nz: 0 });
    }
    const wide = 0.24 * Math.min(2.2, s);
    b.wall('plankd', -hx, hx, -hz, 0, H, N, { w: wide });
    b.wall('plankd', -hx, hx, hz, 0, H, [], { w: wide });
    b.wall('plankd', -hz, hz, -hx, 0, H, W, { axis: 'z', w: wide });
    b.wall('plankd', -hz, hz, hx, 0, H, E, { axis: 'z', w: wide });
    dye(b);
    if (C.id !== 'last') b.slab('planks', 0, H + 0.05, 0, hx * 2, 0.1, hz * 2, 0.5, 0.4);
    for (let q = -hz + 0.8; q < hz; q += 1.6 * Math.min(2, s)) b.beam('beam', [-hx, H - 0.1, q], [hx, H - 0.1, q], 0.12 * s);
    w.rain.rooms.push({ x: X, z: Z, hx: hx + 0.2, hz: hz + 0.2, top: y + H + 1 });
    // black, on the other side of every door
    dye(b, 0.02, 0);
    if (C.id !== 'last')
      for (const q of D) b.board('iron', q.x - q.nx * 0.5, dh / 2, q.z - q.nz * 0.5, q.nx ? 0.05 : dw * 5, dh * 1.6, q.nx ? dw * 5 : 0.05, { plank: false }), b.solid(q.x - q.nx * 0.1, q.z - q.nz * 0.1, q.nx ? 0.2 : dw * 2, q.nx ? dw * 2 : 0.2, 0, dh);
    dye(b);
    // what was in it
    const bed = (u: number, v: number, a: number, k: number) => {
      const p = b.world(u, 0, v);
      b.at(p.x, y, p.z, a);
      dye(b, 0.8);
      for (const q of [-1, 1]) b.board('beam', q * 0.5 * k, 0.26 * k, 0, 0.09 * k, 0.12 * k, 1.9 * k, { plank: false });
      for (const q of [-1, 1]) for (const t of [-1, 1]) b.board('beam', q * 0.5 * k, 0.28 * k, t * 0.92 * k, 0.1 * k, 0.56 * k, 0.1 * k, { plank: false });
      dye(b, 0.95, 0.15);
      b.board('burlap', 0, 0.36 * k, 0, 0.96 * k, 0.16 * k, 1.84 * k, { plank: false });
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 5; j++) (dye(b, r.range(0.75, 1.2), r.range(-0.1, 0.4)), b.board((i + j) % 2 ? 'blue' : 'cloth', (-0.36 + i * 0.24) * k, 0.455 * k, (-0.3 + j * 0.24) * k, 0.235 * k, 0.03 * k, 0.235 * k, { plank: false }));
      dye(b);
      b.solid(0, 0, 1.05 * k, 1.95 * k, 0, 0.48 * k, { sight: false });
      b.at(X, y, Z);
    };
    const hearth = (u: number, v: number, a: number, k: number) => {
      const p = b.world(u, 0, v);
      b.at(p.x, y, p.z, a);
      for (const q of [-1, 1]) b.slab('brick', q * 0.62 * k, 0.55 * k, 0, 0.36 * k, 1.1 * k, 0.5 * k, 0.8, 0.9);
      b.slab('brick', 0, 1.24 * k, 0, 1.6 * k, 0.32 * k, 0.5 * k, 0.8, 0.9);
      dye(b, 0.15);
      b.board('beam', 0, 0.55 * k, -0.2 * k, 0.9 * k, 1.1 * k, 0.04, { plank: false });
      dye(b);
      b.solid(0, 0, 1.6 * k, 0.5 * k, 0, 1.4 * k);
      const f = b.world(0, 0, 0.12 * k);
      w.bigFire(f.x, y + 0.04, f.z, 0.4 * k, 0.45 * k, 12, 8 * Math.min(1.8, k));
      b.at(X, y, Z);
    };
    if (C.id === 'long') {
      // the bed, and the bed, and the bed
      for (let k = 0; k < 6; k++) bed(k % 2 ? 1.3 : -1.3, 9.2 - k * 2.9 - (k > 3 ? 0.8 : 0), 0, 0.82);
      hearth(0, hz - 0.35, Math.PI, 1);
      w.lamp(X - 1.0, y + 1.5, Z - 9.6, 9, 9);
    } else {
      const k = s;
      bed(-hx + 0.72 * k, -hz + 1.25 * k, 0, k);
      hearth(0.2 * k, hz - 0.3 * k, Math.PI, k);
      b.board('floor', hx - 0.75 * k, 0.72 * k, hz - 1.0 * k, 0.9 * k, 0.05 * k, 0.7 * k);
      for (const q of [-1, 1]) for (const t of [-1, 1]) b.board('beam', hx - 0.75 * k + q * 0.38 * k, 0.35 * k, hz - 1.0 * k + t * 0.28 * k, 0.07 * k, 0.7 * k, 0.07 * k, { plank: false });
      b.solid(hx - 0.75 * k, hz - 1.0 * k, 0.9 * k, 0.7 * k, 0, 0.75 * k, { sight: false });
      dye(b, 1.1);
      b.board('linen', hx - 0.8 * k, 0.76 * k, hz - 1.0 * k, 0.3 * k, 0.015 * k, 0.22 * k, { plank: false, ry: 0.3 });
      dye(b);
    }
    // each door has a word chalked over it
    const words: any = { true: ['BOY', 'SAMUEL', 'NO. 31'], giant: ['GOLD', 'LOCK', 'IRON'], long: ['THE MASTER', 'THE MOON', 'THE RAIN'], last: [] }[C.id];
    D.forEach((q, i) => {
      if (words[i]) sign(w, X + q.x + q.nx * (0.09 + 0.02 * s), y + dh + 0.24 * Math.min(2, s), Z + q.z + q.nz * (0.09 + 0.02 * s), Math.atan2(q.nx, q.nz), [words[i]], 1.3 * Math.min(2, s), 0.34 * Math.min(2, s), true);
    });
    w.ref.rooms10[C.id] = {
      ...C,
      y,
      H,
      doors: D.map((q) => ({ x: X + q.x + q.nx * 0.5, z: Z + q.z + q.nz * 0.5, wx: X + q.x, wz: Z + q.z })),
      start: C.id === 'long' ? { x: X, z: Z + 8.9, yaw: Math.PI } : { x: X + 0.1 * s, z: Z + 0.35 * hz, yaw: Math.PI },
      bed: C.id === 'long' ? null : { x: X - hx + 0.72 * s, z: Z - hz + 1.25 * s },
      table: { x: X + hx - 0.8 * s, y: y + 0.8 * s, z: Z + hz - 1.0 * s },
    };
  }
  // the field: a row of people down each side of it, one lamp at the far end, and it
  const F = FIELD10;
  w.ref.crowd10 = [];
  for (let k = 0; k < 13; k++)
    for (const s of [-1, 1]) w.ref.crowd10.push({ x: F.x0 + 6.5 + k * 2.7 + (s > 0 ? 1.1 : 0), z: F.z + s * (2.5 + ((k * 7) % 5) * 0.28), yaw: s > 0 ? Math.PI : 0 });
  w.ref.wall10 = { x: F.x1 - 3, z: F.z };
  const L = w.lights.add(F.x1 - 4, MY + 3, F.z, 0xff9a50, 16, 16, { flicker: 0.1, prio: 5 });
  w.halo(F.x1 - 2, MY + 2.6, F.z, 5, 0.1, L);
  w.lights.add(F.x0 + 3, MY + 3.4, F.z, 0xffd9a0, 10, 11, { flicker: 0, prio: 3 });
}
function edges(w: World) {
  const wall = (x: number, z: number, hx: number, hz: number) => w.col.add({ x, z, hx, hz, y0: -8, y1: 40, sight: false, shot: false } as any);
  // nobody goes back past where the wall was
  wall(0, WORK.z + WORK.hz + 0.1, 5, 0.3);
  // the hill, both ways from the hole
  for (const s of [-1, 1]) {
    wall(s * (DRAIN.hw + 0.3 + 30), DRAIN.z1 + 0.6, 30, 0.7);
    wall(s * 30, -28, 0.4, 13);
    wall(s * 34 + OVER10.x, -138, 0.4, 18);
  }
  // the river, but for the stage
  wall(STAGE10.x - 1.5 - 16, -39.4, 16, 0.4);
  wall(STAGE10.x + 1.5 + 18, -39.4, 18, 0.4);
  for (const s of [-1, 1]) wall(STAGE10.x + s * 1.55, -42, 0.18, 2.8);
  wall(STAGE10.x, -44.5, 1.6, 0.2);
  // the far side
  wall(0, -152, 40, 0.5);
  wall(OVER10.x - 1.5 - 16, -123.2, 16, 0.4);
  wall(OVER10.x + 1.5 + 16, -123.2, 16, 0.4);
  // and the field
  const F = FIELD10;
  for (const s of [-1, 1]) wall((F.x0 + F.x1) / 2, F.z + s * 5.4, (F.x1 - F.x0) / 2 + 1, 0.4);
  for (const s of [-1, 1]) wall(F.x0 - 0.1, F.z + s * 3.6, 0.3, 2.3);
  wall(F.x1 + 0.4, F.z, 0.4, 6);
}
