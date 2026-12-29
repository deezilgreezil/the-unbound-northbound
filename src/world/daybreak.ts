import * as T from 'three';
import { World } from './world';
import { WATER, type Land, type PlantTools } from './terrain';
import { Cords } from './accord';
import { fence } from './layout';
import { dye, lay, loose, sign, type Op } from './landing';
import { Rng, distPath, fbm2, lerp, noise2, smooth } from '../core/math';
/**
 * The epilogue's ground: Daybreak, Canada West, in the spring of 1858. A road, a creek, a school on the rise, and eleven houses, each with the same
 * number of rooms and a different coloured gate. Invented, and built after the way people did build at Buxton. North is -z.
 * A long way off behind it is a room in Washington that nobody in Daybreak will ever be asked into.
 */
const Q = Math.PI / 2;
export const DAY_PATHS: Record<string, number[][]> = {
  road: [[-60, 10], [-42, 6], [-24, 3], [-8, 4], [8, 1], [24, 4], [42, 0], [60, 4]],
  school: [[6, 1], [9, -12], [5, -26], [8, -38]],
  mill: [[-24, 3], [-29, 18], [-24, 33], [-30, 44]],
  house: [[-8, 4], [-13, -3], [-15, -9]],
};
export const SHOP11 = { x: -3, z: -5, hx: 4.4, hz: 3.6 };
export const HOME11 = { x: -17, z: -13 };
export const SCHOOL11 = { x: 8, z: -45, hx: 4.6, hz: 6.6 };
export const MILL11 = { x: -33, z: 40 };
/** the room in Washington */
export const ROOM11 = { x: 0, z: -190, hx: 5.2, hz: 4.2, y: 0.4 };
export const CREEK11 = [[-62, 52], [-46, 47], [-28, 51], [-10, 47], [10, 52], [32, 48], [62, 53]];
const FIELDS: [number, number, number, number, number][] = [
  // x, z, half width, half depth, which way the furrows run
  [-44, -20, 10, 12, 0],
  [36, -26, 13, 13, 1],
  [22, 34, 16, 8, 1],
  [-4, 31, 7, 9, 0],
];
const inF = (x: number, z: number) => FIELDS.find((f) => Math.abs(x - f[0]) < f[2] && Math.abs(z - f[1]) < f[3]);
const flat = (x: number, z: number, cx: number, cz: number, r: number, f: number) => 1 - smooth(r, r + f, Math.hypot(x - cx, z - cz));
const near = (x: number, z: number) => Math.min(...Object.values(DAY_PATHS).map((p) => distPath(x, z, p).d));
function height(x: number, z: number) {
  if (z < -160) return ROOM11.y;
  let h = 0.7 + (fbm2(x * 0.03 + 9, z * 0.03 + 4, 3) - 0.5) * 2.2 + (fbm2(x * 0.24, z * 0.24, 2) - 0.5) * 0.16;
  // the rise the school stands on
  h = lerp(h, 3.3, flat(x, z, SCHOOL11.x, SCHOOL11.z, 9, 17));
  h = lerp(h, 0.8, 0.8 * flat(x, z, SHOP11.x, SHOP11.z, 7, 6));
  h = lerp(h, 1.1, 0.8 * flat(x, z, HOME11.x, HOME11.z, 6, 5));
  h = lerp(h, 0.55, 0.9 * flat(x, z, MILL11.x, MILL11.z, 6, 5));
  const f = inF(x, z);
  if (f) h += 0.07 * Math.sin(((f[4] ? z : x) * Math.PI * 2) / 1.3) * smooth(f[2], f[2] - 1.5, Math.abs(x - f[0])) * smooth(f[3], f[3] - 1.5, Math.abs(z - f[1]));
  h = lerp(h, h * 0.96 - 0.05, 1 - smooth(1, 3, near(x, z)));
  const c = distPath(x, z, CREEK11).d;
  h = lerp(h, 0.05, 0.6 * (1 - smooth(4, 9, c)));
  h = lerp(h, -1.15, 1 - smooth(1.4, 3.8, c));
  return h + smooth(44, 60, Math.abs(x)) * 2.4 + smooth(-62, -80, z) * 3 + smooth(58, 72, z) * 2.6;
}
function splat(x: number, z: number): [number, number, number, number] {
  if (z < -160) return [0, 1, 0, 0];
  const e = (noise2(x * 0.6, z * 0.6) - 0.5) * 1.4,
    c = distPath(x, z, CREEK11).d;
  let mud = 1 - smooth(0.9, 2.3, near(x, z) + e);
  mud = Math.max(mud, 1 - smooth(1.6, 3.4, c), 0.75 * flat(x, z, SHOP11.x, SHOP11.z + 4, 3, 3), 0.7 * flat(x, z, SCHOOL11.x, SCHOOL11.z + 10, 3, 4));
  const soil = inF(x, z) ? 1 - mud : 0,
    leaf = (1 - mud) * (1 - soil) * Math.max(smooth(48, 56, Math.abs(x)), smooth(-60, -66, z), smooth(57, 62, z)) * 0.8;
  return [leaf, Math.max(mud, soil * 0.9), 0, Math.max(0, 1 - mud - soil - leaf)];
}
function trees(o: PlantTools) {
  const { r } = o;
  for (const [x, z, s] of [[-24, -5, 1.2], [15, -9, 1.05], [-8, 13, 1.1], [26, 12, 1.15], [-1, -37, 1.25], [-40, 26, 1.1], [44, 14, 1.0], [18, -50, 1.1]]) o.place('oak', x, z, s);
  for (let n = 0; n < 420; n++) {
    const x = r.range(-62, 62),
      z = r.range(-90, 78);
    if (Math.abs(x) < 50 && z > -62 && z < 58) continue;
    if (o.far(x, z, 4.6)) o.place(r.next() < 0.75 ? 'oak' : 'pine', x, z, r.range(0.8, 1.2));
  }
}
function growth(o: PlantTools) {
  const { r } = o,
    N = Math.round(6200 * o.density);
  for (let n = 0; n < N; n++) {
    const x = r.range(-54, 54),
      z = r.range(-62, 60);
    if (near(x, z) < 1.7 || !o.clear(x, z, 0.35)) continue;
    const f = inF(x, z),
      t = r.next();
    if (f) {
      // the first green of it, in the rows
      if (t < 0.5 && Math.sin(((f[4] ? z : x) * Math.PI * 2) / 1.3) > 0.4) o.put('grass', x, z, r.range(0.28, 0.42));
      continue;
    }
    const c = distPath(x, z, CREEK11).d;
    if (c < 4) {
      if (c > 2 && t < 0.6) o.put('reed', x, z, r.range(0.5, 0.9));
      continue;
    }
    o.put(t < 0.93 ? 'grass' : 'weed', x, z, r.range(0.45, 0.85));
  }
}
export const DAYBREAK: Land = { id: 'daybreak', height, splat, paths: DAY_PATHS, trees, growth } as any;
export function buildDaybreak(w: World) {
  w.ref.start = { x: SHOP11.x + 0.4, z: SHOP11.z + 0.4 };
  shop(w);
  // ours, and everybody else's
  const G: [string, number, number, number, number, number, number][] = [
    ['own', HOME11.x, HOME11.z, 0, 0.9, 0.35, 1],
    ['tully', 25, -10, 0, 1.1, -0.1, 1],
    ['ida', 40, 14, Math.PI, 0.8, 0.5, 0],
    ['ruby', 12, 15.5, Math.PI, 1.05, 0.15, 1],
    ['gab', -36, -7, 0, 0.95, 0.2, 0],
    ['far1', -46, 17, Math.PI, 0.85, 0.3, 1],
    ['far2', 46, -12, 0, 1.0, 0.0, 0],
  ];
  G.forEach(([id, x, z, yaw, t, warm, lit], i) => house(w, id, x, z, yaw, t, warm, !!lit, i));
  school(w);
  mill(w);
  things(w);
  washington(w);
  margins(w);
}
const rot = (yaw: number, x: number, z: number): [number, number] => [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)];
const GATE: [number, number][] = [[1.3, 1.4], [0.7, -0.6], [1.5, 0.3], [0.6, 0.9], [1.2, -0.3], [0.9, 1.1], [1.4, 0.8]];
/** hewn logs, white in the joints; four rooms, a chimney, a porch, and a fence that is only there to be pretty */
function house(w: World, id: string, X: number, Z: number, yaw: number, tint: number, warm: number, lit: boolean, n: number) {
  const L = 3.9,
    D = 2.9,
    H = 2.6;
  let y = -9;
  for (const a of [-L, 0, L]) for (const c of [-D, 0, D + 1.4]) y = Math.max(y, w.H(X + rot(yaw, a, c)[0], Z + rot(yaw, a, c)[1]));
  y += 0.28;
  const b = w.b.at(X, y, Z, yaw),
    r = new Rng(300 + n);
  w.keep(X, Z, L + 1.4, D + 2.4);
  w.rain.rooms.push({ x: X, z: Z, hx: L, hz: D, top: y + 5 });
  const dr = { a: -0.5, b: 0.5, y0: 0, y1: 2.05 },
    wf: Op[] = [
      { a: -2.8, b: -1.8, y0: 0.85, y1: 1.9 },
      { a: 1.8, b: 2.8, y0: 0.85, y1: 1.9 },
    ],
    ws: Op[] = [{ a: -0.5, b: 0.5, y0: 0.9, y1: 1.85 }];
  // the white between the logs
  dye(b, 1.12, 0.05);
  lay(b, 'linen', -L, L, D, -0.6, H, [dr, ...wf], { t: 0.12, col: true } as any);
  lay(b, 'linen', -L, L, -D, -0.6, H, [wf[0], wf[1]], { t: 0.12, col: true } as any);
  for (const s of [-1, 1]) lay(b, 'linen', -D, D, s * L, -0.6, H, ws, { axis: 'z', t: 0.12, col: true } as any);
  // and the logs
  const logs = (at: number, a0: number, a1: number, ax: 'x' | 'z', ops: Op[], out: number) => {
    for (let k = 0; k < 9; k++) {
      const h = -0.42 + k * 0.345;
      let S: [number, number][] = [[a0 - 0.16, a1 + 0.16]];
      for (const q of ops) if (h + 0.14 > q.y0 && h - 0.14 < q.y1) S = S.flatMap(([p, e]) => (q.a > p && q.b < e ? [[p, q.a], [q.b, e]] : [[p, e]]) as any);
      dye(b, tint * r.range(0.86, 1.1), warm);
      for (const [p, e] of S) ax === 'x' ? b.board('beam', (p + e) / 2, h, at + out * 0.05, e - p, 0.285, 0.2, { plank: false }) : b.board('beam', at + out * 0.05, h + 0.17, (p + e) / 2, 0.2, 0.285, e - p, { plank: false });
    }
  };
  logs(D, -L, L, 'x', [dr, ...wf], 1);
  logs(-D, -L, L, 'x', wf, -1);
  logs(L, -D, D, 'z', ws, 1);
  logs(-L, -D, D, 'z', ws, -1);
  // windows, with a light in some of them
  const pane = (x: number, z: number, ax: 'x' | 'z') => {
    dye(b, lit ? 2.6 : 0.5, lit ? 1.4 : -0.3);
    ax === 'x' ? b.board('glass', x, 1.38, z, 1.0, 1.0, 0.03, { plank: false }) : b.board('glass', x, 1.38, z, 0.03, 0.96, 1.0, { plank: false });
    dye(b, 1.35);
    for (const q of [-0.52, 0, 0.52]) ax === 'x' ? b.board('linen', x + q, 1.38, z, 0.06, 1.12, 0.09, { plank: false }) : b.board('linen', x, 1.38, z + q, 0.09, 1.06, 0.06, { plank: false });
    for (const q of [-0.54, 0, 0.54]) ax === 'x' ? b.board('linen', x, 1.38 + q, z, 1.14, 0.06, 0.09, { plank: false }) : b.board('linen', x, 1.38 + q, z, 0.09, 0.06, 1.14, { plank: false });
  };
  for (const q of wf) (pane((q.a + q.b) / 2, D + 0.12, 'x'), pane((q.a + q.b) / 2, -D - 0.12, 'x'));
  for (const s of [-1, 1]) pane(s * (L + 0.12), 0, 'z');
  dye(b, 0.8, 0.1);
  b.gable('plankd', -L, L, -D, D, H, 1.75, { ridge: 'x', over: 0.4 });
  for (const s of [-1, 1]) b.wall('planks', -D, D, s * L, H, H, [], { axis: 'z', gable: (t) => 1.7 * (1 - Math.abs(t * 2 - 1)), col: false });
  // porch
  dye(b, 0.95, 0.1);
  b.floor('floor', -L, L, D + 0.1, D + 1.7, -0.05, { along: 'z' });
  for (const x of [-3.6, -1.1, 1.1, 3.6]) b.post('beam', x, D + 1.55, -0.9, 2.1, 0.12);
  for (let k = 0; k < 6; k++) b.board('plankd', 0, 2.5 - k * 0.07, D + 0.16 + k * 0.31, 2 * L + 0.4, 0.025, 0.36, { rx: 0.22 });
  b.board('beam', 0, -0.22, D + 1.95, 1.5, 0.1, 0.36, { plank: false });
  b.solid(0, D + 1.95, 1.5, 0.4, -0.6, -0.17, { walk: true, solid: false, sight: false, surf: 'wood' });
  dye(b, 0.95);
  b.slab('brick', L + 0.5, 1.4, 0.0, 0.8, 4.2, 1.4, 0.8, 0.95);
  b.slab('brick', L + 0.5, 4.2, 0.0, 0.62, 1.7, 0.8, 0.8, 0.9);
  b.solid(L + 0.5, 0, 0.8, 1.4, -0.6, 3);
  dye(b);
  // the door, painted
  dye(b, ...GATE[n % GATE.length]);
  b.board('blue', 0, 1.0, D + 0.02, 0.98, 2.0, 0.07, { plank: false });
  b.solid(0, D, 1, 0.16, 0, 2.05);
  dye(b);
  // pickets, and what is coming up behind them
  const F = D + 5.0,
    base = (u: number, v: number) => w.H(X + rot(yaw, u, v)[0], Z + rot(yaw, u, v)[1]) - y;
  for (let u = -L - 0.6; u <= L + 0.6; u += 0.21) {
    if (Math.abs(u) < 0.62) continue;
    dye(b, 1.25);
    b.board('linen', u, base(u, F) + 0.42, F, 0.1, 0.9, 0.03, { plank: false });
  }
  for (const s of [-1, 1]) {
    dye(b, 1.15);
    b.board('linen', s * (L + 1.2) * 0.5 + s * 0.02, base(s * 2, F) + 0.55, F - 0.03, L - 0.1, 0.07, 0.03, { plank: false });
    b.solid(s * (L + 1.2) * 0.5, F, L, 0.12, base(s * 2, F) - 0.4, base(s * 2, F) + 0.9, { sight: false, vault: true });
    for (let k = 0; k < 16; k++) {
      const u = s * r.range(0.9, L + 0.3),
        v = F - r.range(0.3, 0.9),
        c = r.next();
      dye(b, r.range(0.5, 0.8), -0.9);
      b.board('blue', u, base(u, v) + 0.14, v, 0.05, 0.3, 0.05, { plank: false });
      dye(b, 1.7, c < 0.4 ? 1.8 : c < 0.7 ? 0.9 : -0.2);
      b.board(c < 0.7 ? 'cloth' : 'linen', u, base(u, v) + 0.32, v, 0.12, 0.09, 0.12, { plank: false, ry: k });
    }
  }
  dye(b);
  const at = (u: number, v: number, h = 0) => ({ x: X + rot(yaw, u, v)[0], y: y + h, z: Z + rot(yaw, u, v)[1] });
  w.ref['h11_' + id] = { x: X, y, z: Z, yaw, at };
  if (lit) {
    const p = at(1.5, D + 0.8);
    w.lamp(p.x, y + 1.75, p.z, 6, 8);
  }
  // somebody is cooking
  const s = at(L + 0.5, 0, 5.1);
  (w.ref.smoke11 ||= []).push(s);
}
/** his own: open to the road, and he can shut it when he likes */
function shop(w: World) {
  const { x: X, z: Z, hx, hz } = SHOP11;
  let y = -9;
  for (const a of [-hx, hx]) for (const c of [-hz, hz]) y = Math.max(y, w.H(X + a, Z + c));
  y += 0.04;
  const b = w.b.at(X, y, Z);
  w.keep(X, Z, hx + 1, hz + 2);
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + 6 });
  const g = (t: number) => 1.9 * (1 - Math.abs(t * 2 - 1));
  dye(b, 1.15, 0.25);
  b.slab('dirtfloor', 0, -0.02, 0, hx * 2, 0.08, hz * 2, 0.4, 1.1);
  b.solid(0, 0, hx * 2, hz * 2, -0.5, 0.03, { walk: true, solid: false, sight: false, surf: 'dirt' });
  b.wall('planks', -hx, hx, -hz, -0.4, 2.9, [{ a: 1.0, b: 2.2, y0: 1.1, y1: 2.0 }]);
  b.wall('planks', -hz, hz, -hx, -0.4, 2.9, [], { axis: 'z', gable: g });
  b.wall('planks', -hz, hz, hx, -0.4, 2.9, [{ a: -1.2, b: 0.2, y0: 1.1, y1: 2.0 }], { axis: 'z', gable: g });
  // the front: posts, and two wide leaves folded back
  for (const u of [-hx, -1.9, 1.9, hx]) b.post('beam', u, hz, -0.4, 2.9, 0.22);
  b.wall('planks', -hx, -1.9, hz, -0.4, 2.9, []);
  b.wall('planks', 1.9, hx, hz, -0.4, 2.9, []);
  b.beam('beam', [-hx - 0.2, 2.9, hz], [hx + 0.2, 2.9, hz], 0.22);
  for (const s of [-1, 1]) {
    b.board('plankd', s * 3.0, 1.25, hz + 0.12, 1.8, 2.5, 0.07, { plank: false });
    for (const h of [0.4, 2.1]) b.board('iron', s * 3.0, h, hz + 0.17, 1.7, 0.09, 0.03, { plank: false });
  }
  dye(b, 0.95, 0.15);
  b.gable('plankd', -hx, hx, -hz, hz, 2.95, 1.9, { ridge: 'x', over: 0.55 });
  for (const u of [-2.4, 0, 2.4]) b.beam('beam', [u, 2.85, -hz], [u, 2.85, hz], 0.16);
  dye(b);
  // the forge
  b.slab('brick', -2.9, 0.42, -2.1, 1.7, 0.84, 1.7, 0.8, 1.1);
  b.board('coal', -2.9, 0.87, -2.1, 1.3, 0.05, 1.3, { plank: false });
  for (const [u, v, p, q] of [[-2.9, -2.9, 1.7, 0.14], [-2.9, -1.3, 1.7, 0.14], [-3.68, -2.1, 0.14, 1.7]]) b.slab('brick', u, 0.95, v, p, 0.22, q, 0.8, 1.0);
  for (let k = 0; k < 17; k++) b.slab('brick', -3.2, 2.0 + k * 0.07, -2.1, 1.3 - k * 0.035, 0.07, 1.6 - k * 0.05, 0.8, 0.9);
  b.slab('brick', -3.3, 4.5, -2.1, 0.7, 3.2, 0.7, 0.8, 1.0);
  b.solid(-2.9, -2.1, 1.7, 1.7, 0, 1.05, { sight: false, surf: 'brick' });
  const L = w.lights.add(X - 2.5, y + 1.5, Z - 1.8, 0xff9448, 16, 10, { flicker: 0.3, prio: 3 });
  w.ref.fire11 = { x: X - 2.6, y: y + 0.95, z: Z - 1.6, L, f: w.fires.add(X - 2.9, y + 0.9, Z - 2.1, 0.95, 0.75), h: w.halo(X - 2.9, y + 1.2, Z - 2.1, 1.3, 0.4, L) };
  w.prop('works', 'bellows', X - 2.9, Z + 0.2, { y, yaw: 0, s: 1.0 });
  w.ref.bell11 = { x: X - 2.5, y: y + 0.9, z: Z + 0.2 };
  w.prop('props', 'stump', X - 0.5, Z - 0.9, { y: y - 0.02, s: 0.85, col: false });
  w.prop('works', 'anvil', X - 0.5, Z - 0.9, { y: y + 0.38, yaw: Q });
  w.ref.anvil11 = w.ref.anvil = { x: X - 0.5, y: y + 0.84, z: Z - 0.9 };
  b.solid(-0.5, -0.9, 0.7, 0.5, 0, 0.9, { sight: false, surf: 'iron' });
  w.prop('props', 'barrel', X + 0.9, Z - 2.7, { y, col: 'cyl', s: 0.95 });
  w.ref.tub11 = { x: X + 0.9, y: y + 1.0, z: Z - 2.3 };
  // a bench, and what he has made
  b.board('floor', 3.7, 0.88, -0.3, 0.8, 0.07, 3.4);
  for (const v of [-1.8, 1.2]) b.board('beam', 3.7, 0.43, v, 0.6, 0.86, 0.1, { plank: false });
  b.solid(3.7, -0.3, 0.8, 3.4, 0, 0.92, { sight: false });
  for (let k = 0; k < 6; k++) b.board('iron', 3.6, 0.95, -1.6 + k * 0.28, 0.34, 0.03, 0.07, { plank: false, ry: 0.1 * k });
  w.ref.bench11 = { x: X + 3.4, y: y + 1.0, z: Z + 0.7 };
  // hung along the back wall: hinges, hooks, trivets, a row of horseshoes. No collars
  for (let k = 0; k < 9; k++) {
    const u = -1.4 + k * 0.42;
    b.board('iron', u, 2.35, -hz + 0.07, 0.03, 0.5 - (k % 3) * 0.12, 0.03, { plank: false });
    b.board('iron', u, 2.35 - (0.5 - (k % 3) * 0.12) / 2, -hz + 0.1, 0.16, 0.05, 0.04, { plank: false, rz: (k % 2) * 0.6 });
  }
  b.beam('beam', [-1.7, 2.62, -hz + 0.08], [2.3, 2.62, -hz + 0.08], 0.07);
  // a table out in the sun, and a stool to it
  const tz = 5.4,
    ty = w.H(X + 3.4, Z + tz) - y;
  b.board('floor', 3.4, ty + 0.62, tz, 1.2, 0.05, 0.7);
  for (const u of [2.9, 3.9]) for (const v of [-0.25, 0.25]) b.board('beam', u, ty + 0.3, tz + v, 0.07, 0.62, 0.07, { plank: false });
  b.solid(3.4, tz, 1.2, 0.7, ty, ty + 0.66, { sight: false });
  dye(b, 0.3);
  b.board('iron', 3.3, ty + 0.66, tz + 0.02, 0.42, 0.02, 0.3, { plank: false, ry: 0.12 });
  dye(b);
  b.board('floor', 3.4, ty + 0.36, tz + 0.75, 0.42, 0.05, 0.34);
  for (const u of [-0.14, 0.14]) b.board('beam', 3.4 + u, ty + 0.17, tz + 0.75, 0.06, 0.36, 0.28, { plank: false });
  w.ref.desk11 = { x: X + 3.4, y: y + ty, z: Z + tz + 0.72, top: y + ty + 0.68 };
  // the sign, when there is one
  w.ref.sign11 = null;
  const m = new T.Group();
  m.position.set(X, y + 3.42, Z + hz + 0.62);
  w.group.add(m);
  const before = w.group.children.length;
  sign(w, 0, 0, 0, 0, ['FREEMAN & SON', 'BLACKSMITHS'], 3.5, 0.98, false);
  const o = w.group.children[before];
  if (o) m.add(o);
  m.visible = false;
  w.ref.sign11 = m;
  // where it is lettered: on two trestles, at the side
  const t = new T.Group();
  t.position.set(X + 6.4, w.H(X + 6.4, Z + 1.6) + 0.72, Z + 1.6);
  w.group.add(t);
  const n2 = w.group.children.length;
  sign(w, 0, 0, 0, 0, ['FREEMAN & SON', 'BLACKSMITHS'], 3.5, 0.98, false);
  const o2 = w.group.children[n2];
  if (o2) {
    t.add(o2);
    o2.rotation.set(-Q, 0, 0);
  }
  const bare = loose(w, (q) => (dye(q, 1.1), q.board('linen', 0, 0, 0, 3.5, 0.05, 0.98, { plank: false }), dye(q)), X + 6.4, w.H(X + 6.4, Z + 1.6) + 0.72, Z + 1.6);
  b.at(X + 6.4, w.H(X + 6.4, Z + 1.6), Z + 1.6);
  for (const u of [-1.2, 1.2]) for (const v of [-0.35, 0.35]) b.beam('beam', [u, 0, v * 1.4], [u, 0.68, v * 0.6], 0.08);
  b.solid(0, 0, 3.5, 1, 0, 0.75, { sight: false });
  bare.position.y += 0.012;
  t.visible = bare.visible = false;
  w.ref.trestle11 = { x: X + 6.4, y: w.H(X + 6.4, Z + 1.6) + 0.8, z: Z + 1.6, done: t, bare, x0: X + 6.4 };
  w.lamp(X + 1.95, y + 2.2, Z + hz + 0.2, 8, 9);
  // a rail for the horses
  b.at(X - 6.6, w.H(X - 6.6, Z + 5), Z + 5);
  b.beam('beam', [0, 0.95, -1.5], [0, 0.95, 1.5], 0.1);
  for (const v of [-1.4, 1.4]) b.beam('beam', [0, -0.4, v], [0, 1.05, v], 0.13);
  b.solid(0, 0, 0.16, 3.0, 0, 1.05, { sight: false, vault: true });
}
/** one room, white, with a bell on it, and every window clean */
function school(w: World) {
  const { x: X, z: Z, hx, hz } = SCHOOL11,
    y = w.H(X, Z) + 0.45,
    b = w.b.at(X, y, Z),
    H = 3.5;
  w.keep(X, Z, hx + 1, hz + 3);
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + 8 });
  const win = [-4.4, -1.5, 1.4].map((v) => ({ a: v, b: v + 1.3, y0: 1.0, y1: 2.8 })),
    door = { a: -0.8, b: 0.8, y0: 0, y1: 2.6 },
    g = (t: number) => 2.4 * (1 - Math.abs(t * 2 - 1));
  dye(b, 1.25, 0.02);
  b.wall('linen', -hx, hx, hz, -0.7, H, [door], { horiz: true, w: 0.3 });
  b.wall('linen', -hx, hx, -hz, -0.7, H, [], { horiz: true, w: 0.3 });
  for (const s of [-1, 1]) b.wall('linen', -hz, hz, s * hx, -0.7, H, win, { axis: 'z', horiz: true, w: 0.3 });
  for (const s of [-1, 1]) for (let k = 0; k < 13; k++) b.board('linen', 0, H + 0.1 + k * 0.185, s * hz, 2 * hx * (1 - k / 13), 0.19, 0.04, { plank: false });
  void g;
  dye(b, 0.75, 0.1);
  b.gable('plankd', -hx, hx, -hz, hz, H, 2.4, { ridge: 'z', over: 0.45 });
  dye(b);
  b.floor('floor', -hx, hx, -hz, hz, 0, { along: 'z', w: 0.3 });
  for (const s of [-1, 1])
    for (const q of win) {
      const v = (q.a + q.b) / 2;
      dye(b, 1.5, 0.5);
      b.board('glass', s * hx, 1.9, v, 0.03, 1.8, 1.3, { plank: false });
      dye(b, 1.6);
      for (const k of [-0.65, 0, 0.65]) b.board('linen', s * (hx + 0.03), 1.9, v + k, 0.07, 1.9, 0.07, { plank: false });
      for (const k of [-0.9, -0.3, 0.3, 0.9]) b.board('linen', s * (hx + 0.03), 1.9 + k, v, 0.07, 0.05, 1.36, { plank: false });
    }
  dye(b);
  // the bell
  b.slab('brick', 0, 0.1, -hz + 0.7, 1.0, 1.0, 0.8, 0.8);
  dye(b, 1.55, -0.05);
  for (const u of [-0.6, 0.6]) for (const v of [-0.6, 0.6]) b.board('linen', u, H + 3.1, hz - 1.3 + v, 0.14, 1.7, 0.14, { plank: false });
  b.slab('linen', 0, H + 2.3, hz - 1.3, 1.5, 0.5, 1.5, 0.5);
  dye(b, 0.75, 0.1);
  for (let k = 0; k < 5; k++) b.slab('plankd', 0, H + 4.05 + k * 0.22, hz - 1.3, 1.8 - k * 0.36, 0.23, 1.8 - k * 0.36, 0.5);
  dye(b);
  w.prop('works', 'bell', X, Z + hz - 1.3, { y: y + H + 2.75, s: 0.8, col: false });
  w.ref.bell11s = { x: X + 0.4, y: y + 1.4, z: Z + hz + 0.5 };
  b.beam('cloth', [0.45, 2.4, hz + 0.12], [0.45, 1.1, hz + 0.16], 0.03);
  // steps
  for (let k = 0; k < 3; k++) {
    b.board('floor', 0, -0.1 - k * 0.17, hz + 0.3 + k * 0.36, 2.2, 0.08, 0.4, { plank: false });
    b.solid(0, hz + 0.3 + k * 0.36, 2.2, 0.38, -0.8, -0.06 - k * 0.17, { walk: true, solid: false, sight: false, surf: 'wood' });
  }
  // benches in it, and a stove, and the board
  for (let r = 0; r < 4; r++)
    for (const s of [-1, 1]) {
      const v = 3.2 - r * 1.7;
      b.board('floor', s * 2.2, 0.72, v, 2.6, 0.05, 0.42);
      b.board('floor', s * 2.2, 0.42, v + 0.55, 2.6, 0.05, 0.28);
      for (const u of [-1.1, 1.1]) (b.board('beam', s * 2.2 + u, 0.36, v, 0.07, 0.72, 0.34, { plank: false }), b.board('beam', s * 2.2 + u, 0.2, v + 0.55, 0.07, 0.42, 0.22, { plank: false }));
      b.solid(s * 2.2, v + 0.2, 2.6, 0.9, 0, 0.75, { sight: false });
    }
  dye(b, 0.25, -0.1);
  b.board('iron', 0, 1.75, -hz + 0.12, 4.0, 1.4, 0.05, { plank: false });
  dye(b);
  sign(w, X, y + 2.05, Z - hz + 0.18, 0, ['A B C D E F G H I J K L M', 'I am not a number.', 'I am a free man.'].slice(0, 1), 3.6, 0.3, true);
  sign(w, X, y + 1.5, Z - hz + 0.18, 0, ['My name is'], 2.4, 0.4, true);
  b.board('floor', 1.9, 0.78, -hz + 1.6, 1.5, 0.06, 0.7);
  for (const u of [1.3, 2.5]) b.board('beam', u, 0.38, -hz + 1.6, 0.09, 0.78, 0.6, { plank: false });
  b.solid(1.9, -hz + 1.6, 1.5, 0.7, 0, 0.82, { sight: false });
  w.ref.paint11 = { x: X + 1.9, y: y + 0.95, z: Z - hz + 1.9 };
  w.prop('props', 'bucket', X + 1.9, Z - hz + 1.55, { y: y + 0.8, s: 0.55, col: false });
  w.ref.school11 = { x: X, y, z: Z };
  const n = w.lights.add(X, y + 2.6, Z, 0xffe6bc, 13, 12, { flicker: 0, prio: 2 });
  void n;
}
/** a saw in a frame over the creek, and the planks everything here is made of */
function mill(w: World) {
  const { x: X, z: Z } = MILL11,
    y = w.H(X, Z) + 0.1,
    b = w.b.at(X, y, Z),
    r = new Rng(9);
  w.keep(X, Z, 6, 4.4);
  w.rain.rooms.push({ x: X, z: Z, hx: 5.4, hz: 3, top: y + 6 });
  for (const u of [-5.2, -1.7, 1.7, 5.2]) for (const v of [-2.8, 2.8]) b.post('beam', u, v, -1.4, 3.1, 0.24);
  for (const v of [-2.8, 2.8]) b.beam('beam', [-5.4, 3.1, v], [5.4, 3.1, v], 0.22);
  dye(b, 0.9, 0.1);
  b.gable('plankd', -5.4, 5.4, -2.8, 2.8, 3.15, 1.7, { ridge: 'x', over: 0.5 });
  dye(b, 1.05, 0.3);
  b.floor('floor', -5.4, 5.4, -2.8, 2.8, 0.02, { along: 'x', w: 0.32 });
  // a log on the carriage, half way through being a door
  for (const v of [-0.55, 0.55]) b.board('beam', 0, 0.42, v, 9.6, 0.16, 0.12, { plank: false });
  b.board('bark', -0.8, 0.78, 0, 5.2, 0.62, 0.62, { plank: false, rx: 0.3 });
  b.solid(-0.4, 0, 6.4, 1.2, 0, 1.1, { sight: false });
  b.board('iron', 2.0, 1.4, 0, 0.16, 2.2, 0.03, { plank: false, shade: 1.6 });
  for (const v of [-0.7, 0.7]) b.board('beam', 2.0, 1.55, v, 0.18, 3.1, 0.16, { plank: false });
  dye(b);
  // the wheel, going round
  const wheel = loose(
    w,
    (q) => {
      dye(q, 0.85, 0.1);
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * 6.283;
        q.board('beam', Math.cos(a) * 1.65, Math.sin(a) * 1.65, 0, 0.1, 0.78, 0.9, { plank: false, rz: a });
        q.board('planks', Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0, 0.5, 0.04, 0.9, { plank: false, rz: a });
        if (k % 2 === 0) for (const s of [-0.42, 0.42]) q.board('beam', Math.cos(a) * 0.8, Math.sin(a) * 0.8, s, 1.6, 0.1, 0.08, { plank: false, rz: a });
      }
      dye(q);
    },
    X + 1.0,
    y + 0.5,
    Z + 4.2,
  );
  w.ref.wheel11 = wheel;
  b.beam('beam', [1.0, 0.5, 2.7], [1.0, 0.5, 5.0], 0.16);
  // sawn, and stacked to dry
  for (let k = 0; k < 3; k++)
    for (let h = 0; h < 6; h++)
      for (let q = 0; q < 4; q++) {
        dye(b, r.range(1.0, 1.4), r.range(0.1, 0.5));
        b.board('planks', -7.4 - k * 0.02, h * 0.13 - 0.1, -3.2 + k * 2.4 + q * 0.32, 3.2, 0.06, 0.28, { plank: false });
      }
  dye(b);
  for (let k = 0; k < 3; k++) b.solid(-7.4, -2.7 + k * 2.4, 3.2, 1.3, -0.4, 0.75, { sight: false });
  w.ref.stack11 = { x: X - 5.6, y: y + 0.8, z: Z - 0.4 };
}
function things(w: World) {
  // lanes, fenced
  fence(w, [[-34, -8 - 0.2], [-34, -31], [-54, -31]]);
  fence(w, [[23, -14.4], [23, -39], [49, -39]]);
  fence(w, [[6, 26], [38, 26]]);
  fence(w, [[-11, 23], [3, 23], [3, 40]]);
  // the well, in the middle where the two roads meet
  const X = 1.6,
    Z = 6.4,
    y = w.H(X, Z);
  w.keep(X, Z, 1.8, 1.8);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 6.283;
    w.b.at(X + Math.cos(a) * 0.72, y, Z + Math.sin(a) * 0.72, -a).slab('brick', 0, 0.35, 0, 0.24, 0.9, 0.4, 0.8, 1.0 + (k % 3) * 0.08);
  }
  const b = w.b.at(X, y, Z, 0.3);
  dye(b, 0.1);
  b.board('beam', 0, 0.3, 0, 1.2, 0.02, 1.2, { plank: false });
  dye(b, 1.1, 0.2);
  for (const s of [-0.95, 0.95]) b.beam('beam', [s, -0.3, 0], [s, 2.2, 0], 0.13);
  b.beam('beam', [-1.1, 1.75, 0], [1.1, 1.75, 0], 0.13);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.board('plankd', 0, 2.42 - k * 0.13, s * (0.14 + k * 0.26), 2.4, 0.03, 0.3, { rx: s * 0.46 });
  dye(b);
  w.prop('props', 'bucket', X + 0.1, Z, { y: y + 0.8, col: false, s: 0.8 });
  w.col.add({ kind: 1, x: X, z: Z, r: 0.9, y0: y - 1, y1: y + 0.85, sight: false } as any);
  // washing, out in the wind at Ruby's
  const H = w.ref.h11_ruby,
    p = H.at(7.2, -1),
    q = H.at(7.2, 5),
    hy = w.H(p.x, p.z);
  const c = w.b.at(0, 0, 0);
  for (const e of [p, q]) c.beam('beam', [e.x, w.H(e.x, e.z) - 0.2, e.z], [e.x, w.H(e.x, e.z) + 2.1, e.z], 0.1);
  c.beam('cloth', [p.x, hy + 2.0, p.z], [q.x, hy + 2.0, q.z], 0.02);
  for (let k = 0; k < 5; k++) {
    const t = 0.14 + k * 0.18;
    dye(c, [1.4, 1.0, 1.3, 0.9, 1.4][k], [0, 1.2, 0.4, -0.6, 0][k]);
    c.board(k % 2 ? 'cloth' : 'linen', lerp(p.x, q.x, t), hy + 1.52, lerp(p.z, q.z, t), 0.03, 0.9, 0.78, { plank: false, rz: 0.12 });
  }
  dye(c);
  // a bridge at the mill lane, and the way in
  const m = w.b.at(-30, 0.1, 50.6);
  m.floor('planks', -1.4, 1.4, -4.6, 4.6, 0, { along: 'x', w: 0.3, col: false });
  m.solid(0, 0, 2.8, 9.2, -0.7, 0.02, { walk: true, solid: false, sight: false, surf: 'wood' });
  sign(w, -50, w.H(-50, 5) + 1.7, 5, Q, ['DAYBREAK'], 2.6, 0.5);
  const s = w.b.at(-50.05, w.H(-50, 5), 5);
  for (const v of [-1.1, 1.1]) s.beam('beam', [0, -0.4, v], [0, 2.1, v], 0.14);
  s.solid(0, 0, 0.2, 2.6, 0, 2, { sight: false });
}
/** a private room, and the curtains drawn */
function washington(w: World) {
  const { x: X, z: Z, hx, hz, y } = ROOM11,
    b = w.b.at(X, y, Z),
    H = 3.9;
  w.keep(X, Z, hx + 1, hz + 1);
  w.rain.rooms.push({ x: X, z: Z, hx: hx + 0.5, hz: hz + 0.5, top: y + 6 });
  dye(b, 0.5, 0.5);
  for (const s of [-1, 1]) {
    lay(b, 'plankd', -hx, hx, s * hz, 0, H, [], { t: 0.2 } as any);
    lay(b, 'plankd', -hz, hz, s * hx, 0, H, [], { axis: 'z', t: 0.2 } as any);
  }
  b.floor('floor', -hx, hx, -hz, hz, 0.02, { along: 'x', w: 0.26 });
  dye(b, 0.3, 0.12);
  b.slab('plankd', 0, H + 0.1, 0, hx * 2, 0.2, hz * 2, 0.5, 0.5);
  // panelling, in frames
  dye(b, 0.42, 0.22);
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) (b.board('beam', -hx + 0.75 + k * 1.45, 1.7, s * (hz - 0.12), 0.1, 3.2, 0.06, { plank: false }), b.board('beam', -hx + 0.75 + k * 1.45, 1.05, s * (hz - 0.12), 1.4, 0.08, 0.06, { plank: false }));
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) b.board('beam', s * (hx - 0.12), 1.7, -hz + 0.7 + k * 1.4, 0.06, 3.2, 0.1, { plank: false });
  // a carpet, a table as long as the room, and eight chairs
  dye(b, 0.36, 0.2);
  b.board('cloth', 0, 0.05, 0, 8.6, 0.02, 5.6, { plank: false });
  dye(b, 0.42, 0.3);
  b.board('floor', 0, 0.8, 0, 5.6, 0.09, 1.7);
  b.board('beam', 0, 0.72, 0, 5.2, 0.1, 1.4, { plank: false });
  for (const u of [-2.3, 2.3]) for (const v of [-0.5, 0.5]) b.board('beam', u, 0.38, v, 0.16, 0.72, 0.16, { plank: false });
  b.solid(0, 0, 5.6, 1.7, 0, 0.85, { sight: false });
  const chair = (u: number, v: number, a: number) => {
    const [px, pz] = [X + u, Z + v];
    b.at(px, y, pz, a);
    dye(b, 0.4, 0.25);
    b.board('beam', 0, 0.45, 0, 0.52, 0.08, 0.5, { plank: false });
    b.board('beam', 0, 0.98, -0.26, 0.52, 1.0, 0.06, { plank: false });
    for (const p of [-0.22, 0.22]) for (const q of [-0.21, 0.21]) b.board('beam', p, 0.22, q, 0.06, 0.45, 0.06, { plank: false });
    b.at(X, y, Z);
  };
  const seat: any[] = [];
  for (const u of [-1.7, 0, 1.7]) (chair(u, -1.35, 0), seat.push({ x: X + u, z: Z - 1.3, yaw: 0 }), chair(u, 1.35, Math.PI), seat.push({ x: X + u, z: Z + 1.3, yaw: Math.PI }));
  chair(-3.4, 0, Q);
  seat.push({ x: X - 3.35, z: Z, yaw: Q });
  dye(b);
  w.ref.seats11 = seat;
  w.lamp(X - 1.4, y + 0.86, Z - 0.1, 11, 8, 'oillamp');
  w.lamp(X + 1.9, y + 0.86, Z + 0.35, 9, 7, 'oillamp');
  // curtains, and a map of the country nobody has unrolled yet
  dye(b, 0.36, 0.25);
  for (let k = 0; k < 12; k++) b.board('cloth', hx - 0.3, 1.85, -2.2 + k * 0.38, 0.14 + (k % 2) * 0.1, 3.3, 0.36, { plank: false });
  dye(b);
  const map = new T.Group();
  map.position.set(X + 0.4, y + 0.86, Z - 0.1);
  w.group.add(map);
  map.add(chart());
  map.visible = false;
  w.ref.map11 = map;
  // the folder, and the jar
  const f = loose(w, (q) => (dye(q, 1.1, 0.3), q.board('linen', 0, 0, 0, 0.36, 0.03, 0.46, { plank: false }), dye(q, 0.4, 0.8), q.board('cloth', 0, 0.017, 0, 0.05, 0.01, 0.47, { plank: false })), X - 0.9, y + 0.865, Z + 0.45);
  f.visible = false;
  w.ref.folder11 = f;
  const j = new T.Group();
  j.position.set(X + 0.15, y + 0.85, Z + 0.15);
  w.group.add(j);
  const gl = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.42, 18, 1, true), new T.MeshStandardMaterial({ color: 0xbfe0dc, transparent: true, opacity: 0.22, roughness: 0.1, side: T.DoubleSide, depthWrite: false }));
  gl.position.y = 0.23;
  const lid = new T.MeshStandardMaterial({ color: 0x7d5f2c, roughness: 0.4, metalness: 0.7 });
  for (const h of [0.02, 0.45]) {
    const m = new T.Mesh(new T.CylinderGeometry(0.17, 0.17, 0.05, 18), lid);
    m.position.y = h;
    j.add(m);
  }
  const c = new Cords();
  for (let i = 0; i < 5; i++) c.add([[0, 0.05, 0], [0.06 * Math.sin(i * 1.3), 0.16, 0.06 * Math.cos(i * 1.3)], [0.05 * Math.sin(i * 2.1 + 1), 0.28, 0.05 * Math.cos(i * 2.1 + 1)], [0.09 * Math.sin(i * 1.7 + 2), 0.38, 0.09 * Math.cos(i * 1.7 + 2)]], 0.022, 0.006, i, 10, 5, 0.3);
  const k = w.group.children.length;
  const live = (c as any).put(w) as T.Object3D;
  void k;
  j.add(live, gl);
  j.visible = false;
  const L = w.lights.add(X + 0.15, y + 1.15, Z + 0.15, 0xff7a34, 0, 5, { flicker: 0.05, prio: 6 });
  w.ref.jar11 = { g: j, live, L };
}
/** the eastern half of the country, and what has been marked on it */
function chart() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 720;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d8c79c';
  g.fillRect(0, 0, 1024, 720);
  g.strokeStyle = '#4a3a28';
  g.lineWidth = 5;
  g.strokeRect(16, 16, 992, 688);
  // the coast, and the Gulf, and the lakes
  const coast = [[930, 60], [900, 120], [860, 150], [870, 190], [810, 230], [780, 290], [760, 350], [700, 420], [680, 480], [720, 590], [690, 630], [650, 560], [600, 520], [520, 530], [470, 560], [400, 545], [330, 580], [290, 640]];
  g.beginPath();
  coast.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.lineWidth = 6;
  g.stroke();
  g.lineWidth = 3;
  for (const r of [[[640, 150], [560, 200], [520, 250], [450, 280], [420, 330]], [[380, 90], [400, 180], [410, 270], [420, 330], [400, 420], [410, 500], [430, 550]], [[180, 220], [300, 260], [410, 300]]]) {
    g.beginPath();
    r.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }
  for (const [x, y, a, b] of [[520, 110, 60, 22], [610, 120, 26, 44], [690, 150, 46, 18]]) {
    g.beginPath();
    g.ellipse(x, y, a, b, 0.3, 0, 6.283);
    g.stroke();
  }
  g.fillStyle = '#4a3a28';
  g.font = '700 38px Georgia, serif';
  g.fillText('THE UNITED STATES', 70, 90);
  // eleven of them, and one crossed out
  const M = [[460, 420], [430, 400], [440, 380], [500, 370], [380, 480], [560, 440], [620, 400], [350, 330], [690, 340], [760, 260], [610, 300]];
  M.forEach(([x, y], i) => {
    g.strokeStyle = '#8f1d14';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(x, y, 15, 0, 6.283);
    g.stroke();
    if (i === 10) {
      g.beginPath();
      g.moveTo(x - 24, y - 24);
      g.lineTo(x + 24, y + 24);
      g.moveTo(x + 24, y - 24);
      g.lineTo(x - 24, y + 24);
      g.stroke();
    }
  });
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(1.75, 1.23), new T.MeshStandardMaterial({ map: t, roughness: 0.95 }));
  m.rotation.x = -Q;
  return m;
}
function margins(w: World) {
  const wall = (x: number, z: number, hx: number, hz: number) => w.col.add({ x, z, hx, hz, y0: -8, y1: 30, sight: false, shot: false } as any);
  for (const s of [-1, 1]) wall(s * 53, 0, 0.5, 66);
  wall(0, -58, 54, 0.5);
  wall(0, 56.5, 54, 0.5);
}
void WATER;
