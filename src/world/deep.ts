import * as T from 'three';
import { World } from './world';
import { WATER, type Land } from './terrain';
import { dye, lay } from './landing';
import { Cords } from './accord';
import { inkify } from '../render/ink';
import { Rng, clamp, distPath, lerp, noise2, smooth } from '../core/math';
/**
 * Chapter nine's ground, and none of it has a sky. An old ore drift in the Kentucky hills; a round brick ward built to be watched from the middle;
 * the front parlour of a house in Louisiana, put up again underground, board by board; and the hole it was all dug to reach. Way on is north, -z.
 */
const Q = Math.PI / 2;
export const DEEP = 7;
export const WARD = { x: 0, z: 24, r0: 2.2, r1: 9, r2: 15 };
export const PARLOR9 = { x: 0, z: -12, hx: 7, hz: 7 };
export const HEART9 = { x: 0, z: -64, floor: 0.2 };
/** where the thing itself stands */
export const TRUNK9 = { x: 0, z: -76 };
/** the place that is not a place */
export const MIND9 = { x: 0, z: -160, y: -0.62, r: 25, ring: 13.5 };
/** old workings: how each heading runs, half its width, and how high it was cut */
export interface Heading {
  id: string;
  pts: number[][];
  hw: number;
  h: number;
  /** a blind end */
  shut?: boolean;
}
export const HEADINGS: Heading[] = [
  { id: 'main', pts: [[0, 119], [0, 107], [2, 99], [-3, 91], [-4, 80], [1, 72], [4, 64], [0, 55], [0, 38.6]], hw: 1.55, h: 2.75 },
  { id: 'wrong1', pts: [[2, 99], [9, 95.5], [14.5, 91]], hw: 1.5, h: 2.6, shut: true },
  { id: 'room', pts: [[-4.5, 87.5], [-4.5, 75.5]], hw: 5.2, h: 4.3 },
  { id: 'wrong2', pts: [[-4, 81], [-13, 78], [-19, 73.5]], hw: 1.5, h: 2.6, shut: true },
  { id: 'kibble', pts: [[4.5, 67.2], [4.5, 60.6]], hw: 3.5, h: 4.4 },
  { id: 'wrong3', pts: [[4, 64], [12, 62.5], [17.5, 58.5]], hw: 1.5, h: 2.6, shut: true },
  { id: 'throat', pts: [[0, -18.6], [0, -40]], hw: 2.0, h: 3.0 },
];
export const FORKS9 = [
  { x: 2, z: 99, r: 4, right: [-1.2, 93], wrong: [8, 96] },
  { x: -4, z: 80, r: 5, right: [-0.6, 74.4], wrong: [-10.6, 78.8] },
  { x: 4, z: 64, r: 4, right: [1.2, 57.8], wrong: [10.6, 62.8] },
];
export const DEEP_PATHS: Record<string, number[][]> = { main: HEADINGS[0].pts };
/** the ramp: how far out it is at each angle, and how high. 0 is south, a quarter turn is east */
export const RAMP = { a1: Q };
const ramp = (a: number) => {
  const k = clamp(a / RAMP.a1);
  return { r: lerp(23.4, 17, k), y: lerp(DEEP, HEART9.floor, k) };
};
export function rampAt(a: number): [number, number, number] {
  const q = ramp(a);
  return [HEART9.x + Math.sin(a) * q.r, q.y, HEART9.z + Math.cos(a) * q.r];
}
/** how far the floor of the cavern runs before the wall of it, at each angle */
const reach = (a: number) => (a > 0 ? (a < Q ? lerp(22.6, 14, a / Q) + 0.6 : lerp(19, 16.5, smooth(Q, Q + 0.5, a))) : lerp(16.5, 22.6, smooth(-1.1, -0.1, a)));
function height(x: number, z: number) {
  const n = (noise2(x * 0.6, z * 0.6) - 0.5) * 0.12;
  if (z > -34) {
    let h = z > 46 ? lerp(DEEP, DEEP + 2, smooth(46, 118, z)) + n : DEEP;
    if (z < -20) h = DEEP + n * 0.6;
    return h;
  }
  if (z < -112) return MIND9.y + n * 0.3 + islands(x, z);
  const dx = x - HEART9.x,
    dz = z - HEART9.z,
    r = Math.hypot(dx, dz),
    a = Math.atan2(dx, dz);
  let h = lerp(HEART9.floor + n, 9.5 + n * 6, smooth(0.4, 3.2, r - reach(a)));
  // the pool it drinks from
  const p = Math.hypot(x - TRUNK9.x, z - TRUNK9.z - 0.8);
  h = lerp(h, -1.25, 1 - smooth(4.0, 6.4, p + n * 6));
  if (a > -0.35 && a < Q + 0.12) {
    const q = ramp(Math.max(0, a)),
      d = r - q.r;
    if (d > 1.7) h = lerp(q.y, 9.5 + n * 6, smooth(1.7, 3.0, d));
    else h = lerp(q.y + n * 0.5, h, smooth(1.7, 2.7, -d));
  }
  // the lip where the hall comes out over it
  if (z > -44) {
    if (Math.abs(x) < 2.7) h = lerp(h, DEEP, smooth(-42.9, -42.2, z));
    else {
      const d = x > 0 && a < 1 ? Math.abs(r - ramp(a).r) : 9;
      h = lerp(h, 9.5, smooth(-44, -39.5, z) * smooth(1.7, 2.6, d));
    }
  }
  return h;
}
export const ISLES = [
  { id: 'child', a: Math.PI * 0.25 },
  { id: 'father', a: Math.PI * 0.75 },
  { id: 'yard', a: -Math.PI * 0.75 },
  { id: 'home', a: -Math.PI * 0.25 },
].map((q) => ({ ...q, x: MIND9.x + Math.sin(q.a) * MIND9.ring, z: MIND9.z + Math.cos(q.a) * MIND9.ring, yaw: q.a + Math.PI }));
function islands(x: number, z: number) {
  let h = 0;
  for (const i of ISLES) h = Math.max(h, 0.74 * (1 - smooth(3.3, 5.2, Math.hypot(x - i.x, z - i.z))));
  return h;
}
function splat(x: number, z: number): [number, number, number, number] {
  const k = noise2(x * 0.35, z * 0.35);
  if (z < -112) return [0, 0.35, 0.65, 0.02];
  return [0, 0.42 + 0.4 * k, 0.55 - 0.3 * k, 0.02];
}
export const DEEPLAND: Land = { id: 'deep', height, splat, paths: DEEP_PATHS, trees: () => {}, growth: () => {}, deck: 2.6, vista: 1.2 } as any;
export function buildDeep(w: World) {
  w.ref.start = { x: 0, z: 114.6 };
  drift(w);
  ward(w);
  parlour(w);
  cavern(w);
  mind(w);
  edges(w);
}
let RM: T.Material | null = null;
const rockMat = () => (RM ??= inkify(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: T.DoubleSide }), 'prop') as T.Material);
/** cut stone: big flat faces, no two the same way up */
export class Rock {
  p: number[] = [];
  c: number[] = [];
  tri(a: number[], b: number[], c: number[], k: number, warm = 0) {
    this.p.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.c.push(k * (0.092 + warm * 0.05), k * 0.071, k * (0.066 - warm * 0.022));
  }
  quad(a: number[], b: number[], c: number[], d: number[], k: number, warm = 0) {
    this.tri(a, b, c, k, warm);
    this.tri(a, c, d, k * 1.04, warm);
  }
  put(w: World) {
    w.col.shell(this.p);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, rockMat());
    m.receiveShadow = true;
    m.castShadow = false;
    w.group.add(m);
    return m;
  }
}
/** the points along a heading, close together, with the way it is going at each */
function walk(pts: number[][], step: number) {
  const o: { x: number; z: number; dx: number; dz: number }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i],
      [bx, bz] = pts[i + 1],
      L = Math.hypot(bx - ax, bz - az),
      n = Math.max(1, Math.round(L / step));
    for (let k = 0; k < n; k++) o.push({ x: lerp(ax, bx, k / n), z: lerp(az, bz, k / n), dx: (bx - ax) / L, dz: (bz - az) / L });
    if (i === pts.length - 2) o.push({ x: bx, z: bz, dx: (bx - ax) / L, dz: (bz - az) / L });
  }
  // round the bends
  for (let i = 1; i < o.length - 1; i++) {
    const dx = o[i + 1].x - o[i - 1].x,
      dz = o[i + 1].z - o[i - 1].z,
      l = Math.hypot(dx, dz) || 1;
    o[i].dx = dx / l;
    o[i].dz = dz / l;
  }
  return o;
}
const inside = (H: Heading, x: number, z: number, y: number, k: number) => {
  if (distPath(x, z, H.pts).d > H.hw * k) return false;
  if (y - height(x, z) > H.h * 0.93) return false;
  // past the ends of it is not in it
  const [a, b] = H.pts,
    [c, d] = [H.pts[H.pts.length - 1], H.pts[H.pts.length - 2]];
  if ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1]) < 0) return false;
  return (x - c[0]) * (d[0] - c[0]) + (z - c[1]) * (d[1] - c[1]) >= 0;
};
function drift(w: World) {
  const R = new Rock(),
    r = new Rng(909);
  for (const H of HEADINGS) {
    const S = walk(H.pts, 1.25),
      N = 9,
      big = H.hw > 3;
    // over the crown and down both sides
    const ring = S.map((s, i) => {
      const y = height(s.x, s.z),
        P: number[][] = [];
      for (let j = 0; j < N; j++) {
        const t = j / (N - 1),
          a = Math.PI * t,
          sx = -Math.cos(a) * H.hw * (1.05 + 0.12 * Math.sin(a)),
          sy = Math.pow(Math.sin(a), 0.62) * H.h,
          e = j === 0 || j === N - 1 ? 0 : big ? 0.34 : 0.17,
          q = sx + r.range(-e, e) * 1.1;
        P.push([s.x + s.dz * q, y + (j === 0 || j === N - 1 ? -0.4 : sy + r.range(-e, e) * 0.8), s.z - s.dx * q]);
      }
      void i;
      return P;
    });
    const others = HEADINGS.filter((o) => o !== H);
    for (let i = 0; i < ring.length - 1; i++)
      for (let j = 0; j < N - 1; j++) {
        const [a, b, c, d] = [ring[i][j], ring[i + 1][j], ring[i + 1][j + 1], ring[i][j + 1]],
          x = (a[0] + b[0] + c[0] + d[0]) / 4,
          y = (a[1] + b[1] + c[1] + d[1]) / 4,
          z = (a[2] + b[2] + c[2] + d[2]) / 4;
        if (others.some((o) => inside(o, x, z, y, 0.99))) continue;
        R.quad(a, b, c, d, r.range(0.72, 1.18) * (j < 1 || j > N - 3 ? 0.8 : 1), noise2(x * 0.3, z * 0.3) > 0.62 ? 1 : 0);
      }
    // the faces where they stopped digging
    const cap = (P: number[][], s: { x: number; z: number }) => {
      const m = [s.x, height(s.x, s.z) + H.h * 0.4, s.z];
      for (let j = 0; j < N - 1; j++) {
        const x = (P[j][0] + P[j + 1][0] + m[0]) / 3,
          z = (P[j][2] + P[j + 1][2] + m[2]) / 3,
          y = (P[j][1] + P[j + 1][1] + m[1]) / 3;
        if (big && others.some((o) => inside(o, x, z, y, 1.35))) continue;
        R.tri(P[j], P[j + 1], m, r.range(0.8, 1.15));
      }
    };
    if (H.shut || big) cap(ring[ring.length - 1], S[S.length - 1]);
    if (big) cap(ring[0], S[0]);
    // what he can lean on
    for (let i = 0; i < S.length - 1; i++) {
      const a = S[i],
        c = S[i + 1],
        L = Math.hypot(c.x - a.x, c.z - a.z),
        dx = (c.x - a.x) / L,
        dz = (c.z - a.z) / L,
        mx = (a.x + c.x) / 2,
        mz = (a.z + c.z) / 2,
        y = height(mx, mz);
      for (const s of [-1, 1]) {
        const o = H.hw + 0.02,
          x = mx + dz * s * o,
          z = mz - dx * s * o;
        if (others.some((q) => inside(q, x, z, y + 1, 1.02))) continue;
        w.col.add({ x: x + dz * s * 0.25, z: z - dx * s * 0.25, hx: L / 2 + 0.22, hz: 0.25, yaw: Math.atan2(-dz, dx), y0: y - 1, y1: y + 4.6, surf: 'stone' } as any);
      }
    }
    for (const [e, k] of [
      [S.length - 1, 1],
      [0, -1],
    ]) {
      if (!(H.shut && k > 0) && !big) continue;
      const s = S[e],
        y = height(s.x, s.z);
      for (let u = -H.hw; u <= H.hw + 0.01; u += 0.7) {
        const x = s.x + s.dz * u,
          z = s.z - s.dx * u;
        if (others.some((q) => inside(q, x - s.dx * k * 0.4, z - s.dz * k * 0.4, y + 1, 1.1))) continue;
        w.col.add({ x: x + s.dx * k * 0.2, z: z + s.dz * k * 0.2, hx: 0.36, hz: 0.25, yaw: Math.atan2(-(-s.dx), s.dz), y0: y - 1, y1: y + 4.6, surf: 'stone' } as any);
      }
    }
    // timber
    if (!big)
      S.forEach((s, i) => {
        if (i % 3 !== 1 || others.some((o) => o.hw > 3 && inside(o, s.x, s.z, height(s.x, s.z) + 1, 1.05))) return;
        if (H.id === 'main' && FORKS9.some((f) => Math.hypot(f.x - s.x, f.z - s.z) < 1.8)) return;
        const b = w.b.at(s.x, height(s.x, s.z), s.z, Math.atan2(s.dx, s.dz));
        dye(b, r.range(0.7, 1), 0.04);
        for (const q of [-1, 1]) b.board('beam', q * (H.hw - 0.16), H.h * 0.42, 0, 0.2, H.h * 0.86, 0.22, { plank: false, rz: q * -0.05 + r.range(-0.03, 0.03) });
        b.board('beam', 0, H.h * 0.86, 0, H.hw * 2 - 0.05, 0.22, 0.26, { plank: false, rz: r.range(-0.03, 0.03) });
        dye(b);
      });
    const xs = H.pts.map((q) => q[0]),
      zs = H.pts.map((q) => q[1]);
    const pad = H.hw + 0.6;
    if (H.id !== 'throat')
      w.rain.rooms.push({
        x: (Math.min(...xs) + Math.max(...xs)) / 2,
        z: (Math.min(...zs) + Math.max(...zs)) / 2,
        hx: (Math.max(...xs) - Math.min(...xs)) / 2 + pad,
        hz: (Math.max(...zs) - Math.min(...zs)) / 2 + pad,
        top: 16,
      });
  }
  R.put(w);
  // a tramway, down the middle of the one that was still paying
  const rail = walk(HEADINGS[0].pts.slice(1), 0.9);
  rail.forEach((s, i) => {
    if (s.z < 42) return;
    const b = w.b.at(s.x, height(s.x, s.z), s.z, Math.atan2(s.dx, s.dz));
    dye(b, 0.75);
    b.board('beam', 0, 0.02, 0, 1.15, 0.09, 0.16, { plank: false });
    dye(b);
    if (i % 1 === 0) for (const q of [-0.4, 0.4]) b.board('iron', q, 0.1, 0.45, 0.05, 0.07, 0.96, { plank: false, shade: 1.5 });
  });
  // the back of the room he came through
  const b = w.b.at(0, height(0, 118), 118);
  for (const s of [-1, 1]) lay(b, 'brick', -3, 3, 0.9, 0, 3.4, [], { uv: 0.8, shade: 1.1 });
  for (let k = 0; k < 26; k++) {
    const x = r.range(-1.6, 1.6),
      z = r.range(-3.4, 0.6);
    b.board('brick', x, 0.06 + r.range(0, 0.14) + (z > -0.6 ? 0.3 : 0), z, 0.26, 0.12, 0.14, { plank: false, ry: r.range(0, 3), rx: r.range(-0.5, 0.5), rz: r.range(-0.5, 0.5) });
  }
  b.solid(0, 0.7, 4, 0.8, 0, 3.4);
  // tubs, stood where the shift left them; a man can get down behind any of them
  for (const [x, z, a] of [
    [-6.8, 85.4, 0.35],
    [-1.4, 83.6, 1.2],
    [-7.4, 78.6, 1.5],
    [-2.2, 77.4, 0.2],

    [1.7, 65.5, 1.5],
  ])
    tub(w, x, z, a);
  for (const [x, z, a] of [
    [-8.6, 81.8, 1.5],
    [0.2, 86.4, 0.5],
    [7.1, 60.7, 1.4],
    [-0.95, 49.4, 0.1],
  ])
    props(w, x, z, a);
  for (const [x, z, y] of [
    [-1.2, 110, 2],
    [3.1, 100.8, 2],
    [-0.4, 95.4, 2],
    [-8.9, 85, 2.1],
    [0.1, 79, 2.1],
    [-15, 77.6, 1.9],
    [12.2, 93.8, 1.9],
    [1.6, 70.4, 2],
    [7.5, 66.4, 2.1],
    [15, 61, 1.9],
    [-1.2, 53, 2],
    [1.2, 44, 2],
  ])
    miner(w, x, z, y);
  // the hoist: a wheel, a rope and a bucket a man can stand in, going up farther than the light does
  kibble(w, 6.2, 65.9, 'kibble9');
}
function tub(w: World, x: number, z: number, yaw: number) {
  const b = w.b.at(x, w.H(x, z), z, yaw),
    r = new Rng(Math.round(x * 31 + z * 7 + 500));
  dye(b, 0.95, 0.03);
  b.floor('planks', -0.85, 0.85, -0.5, 0.5, 0.36, { col: false });
  for (const s of [-1, 1]) b.wall('planks', -0.9, 0.9, s * 0.52, 0.34, 1.12, [], { horiz: true, col: false });
  for (const s of [-1, 1]) b.wall('planks', -0.52, 0.52, s * 0.88, 0.34, 1.12, [], { axis: 'z', horiz: true, col: false });
  dye(b);
  for (const s of [-1, 1]) {
    b.board('iron', s * 0.9, 0.72, 0, 0.05, 0.84, 1.1, { plank: false });
    for (const e of [-1, 1]) b.board('iron', s * 0.55, 0.2, e * 0.46, 0.36, 0.36, 0.07, { plank: false, rz: 0.78 });
  }
  dye(b, 0.6, 0.1);
  for (let i = 0; i < 12; i++) b.board('plaster', r.range(-0.6, 0.6), 1.02 + r.range(-0.04, 0.12), r.range(-0.3, 0.3), r.range(0.2, 0.36), 0.24, 0.26, { plank: false, ry: r.range(0, 3), rx: r.range(-0.5, 0.5) });
  dye(b);
  b.solid(0, 0, 1.86, 1.12, -0.2, 1.16, { sight: false, surf: 'wood' });
  w.keep(x, z, 1.2, 1);
  w.cover.push({ x, z, r: 1.5 });
}
/** pit props, stacked for a roof nobody put up */
function props(w: World, x: number, z: number, yaw: number) {
  const b = w.b.at(x, w.H(x, z), z, yaw),
    r = new Rng(Math.round(x * 13 + z * 5 + 300));
  for (let k = 0; k < 4; k++)
    for (let j = 0; j < 4 - (k > 1 ? 1 : 0); j++) {
      dye(b, r.range(0.7, 1.05), r.range(0, 0.1));
      b.board('bark', r.range(-0.1, 0.1), 0.14 + k * 0.27, -0.42 + j * 0.28 + (k > 1 ? 0.14 : 0), 2.3, 0.26, 0.26, { plank: false, rx: r.range(-0.4, 0.4) });
    }
  dye(b);
  b.solid(0, 0, 2.3, 1.1, -0.2, 1.12, { sight: false });
  w.cover.push({ x, z, r: 1.5 });
}
function miner(w: World, x: number, z: number, y: number) {
  const h = w.H(x, z);
  w.lamp(x, h + y - 0.5, z, 8, 9);
  const b = w.b.at(x, h, z);
  b.board('iron', 0, y + 0.1, 0, 0.025, 0.5, 0.025, { plank: false });
}
/** the same again, on a rope that runs */
function hoist(w: World, x: number, z: number, ref: string) {
  const h = w.H(x, z),
    g = new T.Group(),
    M = w.mats as any,
    wood = new T.MeshStandardMaterial({ map: M.planks.map, color: 0x8a6c50, roughness: 0.9, side: T.DoubleSide }),
    iron = new T.MeshStandardMaterial({ color: 0x3c3a40, roughness: 0.7 });
  const add = (geo: T.BufferGeometry, m: T.Material, y: number) => {
    const o = new T.Mesh(geo, m);
    o.position.y = y;
    o.castShadow = o.receiveShadow = true;
    g.add(o);
  };
  add(new T.CylinderGeometry(0.66, 0.58, 1.1, 14, 1, true), wood, 0.6);
  add(new T.CylinderGeometry(0.58, 0.58, 0.06, 14), wood, 0.1);
  for (const q of [0.25, 0.95]) add(new T.CylinderGeometry(0.69, 0.68, 0.08, 14, 1, true), iron, q);
  add(new T.CylinderGeometry(0.03, 0.03, 18, 5), iron, 10.2);
  for (const s of [-1, 1]) {
    const o = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 1.7, 5), iron);
    o.position.set(s * 0.33, 1.95, 0);
    o.rotation.z = s * 0.38;
    g.add(o);
  }
  g.position.set(x, h, z);
  w.group.add(g);
  w.col.add({ kind: 1, x, z, r: 0.75, y0: h - 0.5, y1: h + 1.15, sight: false } as any);
  w.ref[ref] = { x, y: h, z, g };
}
function kibble(w: World, x: number, z: number, ref: string) {
  const h = w.H(x, z),
    b = w.b.at(x, h, z);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    dye(b, 0.9 + (i % 3) * 0.1, 0.03);
    b.board('planks', Math.sin(a) * 0.62, 0.6, Math.cos(a) * 0.62, 0.33, 1.1, 0.05, { ry: a });
  }
  dye(b);
  for (const q of [0.25, 0.95])
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283;
      b.board('iron', Math.sin(a) * 0.655, q, Math.cos(a) * 0.655, 0.35, 0.07, 0.03, { plank: false, ry: a });
    }
  b.board('iron', 0, 5.4, 0, 0.05, 8.6, 0.05, { plank: false });
  b.solid(0, 0, 1.3, 1.3, 0, 1.15, { sight: false });
  w.ref[ref] = { x, y: h, z };
}
/** where a thing is, going round the ward: angle from south, turning east */
const at = (a: number, r: number): [number, number] => [WARD.x + Math.sin(a) * r, WARD.z + Math.cos(a) * r];
export const WEDGE = { se: Math.PI / 4, samuel: Q, records: (Math.PI * 3) / 4, isaiah: (-Math.PI * 3) / 4, sarah: -Q, sw: -Math.PI / 4 };
function ward(w: World) {
  const { x: X, z: Z, r0, r1, r2 } = WARD,
    y = DEEP + 0.06,
    H = 4.1,
    b = w.b.at(X, y, Z);
  w.keep(X, Z, 17, 17);
  w.rain.rooms.push({ x: X, z: Z, hx: 15.6, hz: 15.6, top: y + H + 2 });
  b.slab('brick', 0, -0.05, 0, 32, 0.1, 32, 0.8, 0.72);
  b.solid(0, 0, 32, 32, -1, 0, { walk: true, solid: false, sight: false, surf: 'brick' });
  b.slab('brick', 0, H + 0.05, 0, 32, 0.1, 32, 0.8, 0.5);
  const seg = Math.PI / 4;
  const arc = (a: number, r: number, W: number, h0: number, h1: number, mat: string, t: number, o: any = {}) => {
    const p = at(a, r);
    b.at(p[0], y, p[1], a);
    dye(b, o.tint ?? 1, o.warm ?? 0);
    b.slab(mat, o.u ?? 0, (h0 + h1) / 2, 0, W, h1 - h0, t, o.uv ?? 0.8, o.shade ?? 1.1);
    dye(b);
    if (o.col !== false) b.solid(o.u ?? 0, 0, W, t + 0.02, h0, h1, { surf: 'brick', sight: o.sight, shot: o.shot });
  };
  const cells: Record<string, any> = {};
  for (let k = 0; k < 8; k++) {
    const a = k * seg - (k > 4 ? Math.PI * 2 : 0),
      way = k % 4 === 0,
      W1 = 2 * r1 * Math.tan(seg / 2),
      W2 = 2 * r2 * Math.tan(seg / 2);
    // the walls between, running out from the middle like the ribs of a fan
    const e = a + seg / 2,
      m = at(e, (r1 + r2) / 2 + 0.2);
    b.at(m[0], y, m[1], e);
    b.slab('brick', 0, H / 2, 0, 0.36, H, r2 - r1 + 1.2, 0.8, 1.05);
    b.solid(0, 0, 0.36, r2 - r1 + 1.2, 0, H, { surf: 'brick' });
    // a pier at the head of each, and a lamp on every other one
    const c = at(e, r1 - 0.1);
    b.at(c[0], y, c[1], e);
    b.slab('brick', 0, H / 2, 0, 0.75, H, 0.75, 0.8, 1.2);
    b.solid(0, 0, 0.76, 0.76, 0, H, { surf: 'brick' });
    w.cover.push({ x: c[0], z: c[1], r: 1.3 });
    if (k % 2) {
      const l = at(e, r1 - 0.66);
      w.lamp(l[0], y + 2.15, l[1], 7, 8);
      b.at(l[0], y, l[1], e).board('iron', 0, 2.12, 0.14, 0.2, 0.03, 0.4, { plank: false });
    }
    if (way) {
      // in from the drift; out to the hall
      for (const s of [-1, 1]) {
        const g = at(a, (r1 + r2) / 2 + 0.2);
        b.at(g[0], y, g[1], a);
        b.slab('brick', s * 1.75, H / 2, 0, 0.4, H, r2 - r1 + 0.8, 0.8, 1.05);
        b.solid(s * 1.75, 0, 0.4, r2 - r1 + 0.8, 0, H, { surf: 'brick' });
        const f = (W1 / 2 - 1.55) / 2 + 1.55;
        arc(a, r1, W1 / 2 - 1.55, 0, H, 'brick', 0.36, { u: s * f });
      }
      arc(a, r1, 3.2, 2.6, H, 'brick', 0.36, { col: false });
      continue;
    }
    arc(a, r2, W2 + 0.2, 0, H, 'brick', 0.4, {});
    // the front of it: bars from wall to wall, and a gate in them
    const p = at(a, r1);
    b.at(p[0], y, p[1], a);
    for (let u = -W1 / 2 + 0.3; u < W1 / 2 - 0.2; u += 0.24) if (Math.abs(u) > 0.68) b.board('iron', u, 1.4, 0, 0.045, 2.8, 0.045, { plank: false });
    for (const h of [0.08, 1.1, 2.72]) for (const s of [-1, 1]) b.board('iron', s * (W1 / 4 + 0.32), h, 0, W1 / 2 - 0.72, 0.08, 0.07, { plank: false });
    b.board('iron', 0, 2.72, 0, 1.5, 0.12, 0.09, { plank: false });
    for (const s of [-1, 1]) {
      b.board('iron', s * 0.7, 1.4, 0, 0.09, 2.8, 0.09, { plank: false });
      b.solid(s * (W1 / 4 + 0.34), 0, W1 / 2 - 0.68, 0.12, 0, 2.8, { sight: false, shot: false });
    }
    b.slab('brick', 0, (2.8 + H) / 2, 0, W1, H - 2.8, 0.3, 0.8, 1.0);
    const id = Object.entries(WEDGE).find((q) => Math.abs(q[1] - a) < 0.01)![0];
    // the floor inside: boards, which is more than most of them had at home
    const g = at(a, 12.1);
    cells[id] = { id, a, x: g[0], z: g[1], gate: { x: p[0], z: p[1] }, y };
  }
  w.ref.ward = { cells, y, in: at(0, 13), out: at(Math.PI, 13) };
  fittings(w, cells, y);
  // the middle: a round box on legs, glazed all the way round, so that nobody could tell which way he was looking
  b.at(X, y, Z);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    b.at(X, y, Z, a);
    b.slab('brick', 0, 0.6, r0 - 0.1, 1.24, 1.2, 0.24, 0.8, 1.1);
    b.board('beam', 0.6, 2.0, r0 - 0.08, 0.1, 1.7, 0.1, { plank: false });
    b.board('pane', 0, 2.0, r0 - 0.1, 1.14, 1.6, 0.02, { plank: false });
    b.board('beam', 0, 2.86, r0 - 0.05, 1.3, 0.18, 0.3, { plank: false });
    b.board('plankd', 0, 3.5, r0 * 0.52, 1.16, 0.08, r0 * 1.12, { rx: 0.5 });
  }
  b.at(X, y, Z);
  b.solid(0, 0, r0 * 1.9, r0 * 1.9, 0, 2.9, { surf: 'brick', sight: false });
  b.solid(0, 0, r0 * 1.42, r0 * 1.42, 0, 2.9, { surf: 'brick', yaw: Math.PI / 4 });
  // the lamp that goes round
  const lens = new T.Group();
  const bar = new T.Mesh(new T.CylinderGeometry(0.3, 0.36, 0.5, 12), w.mats.iron);
  bar.rotation.z = Q;
  bar.rotation.y = Q;
  const eye = new T.Mesh(new T.CircleGeometry(0.3, 18), new T.MeshBasicMaterial({ color: 0xffe2a4 }));
  eye.position.z = 0.27;
  const beam = new T.Mesh(
    new T.ConeGeometry(2.1, 9.6, 20, 1, true),
    new T.MeshBasicMaterial({ color: 0xffd58a, transparent: true, opacity: 0.045, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }),
  );
  beam.rotation.x = -Q;
  beam.position.z = 5;
  const pool = new T.Mesh(new T.CircleGeometry(1, 28), new T.MeshBasicMaterial({ color: 0xffcf80, transparent: true, opacity: 0.17, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  pool.rotation.x = -Q;
  pool.scale.set(2.0, 3.0, 1);
  pool.position.set(0, -2.42, 7.2);
  const head = new T.Group();
  head.add(bar, eye, beam);
  head.rotation.x = 0.28;
  lens.add(head, pool);
  lens.position.set(X, y + 2.45, Z);
  w.group.add(lens);
  const glow = w.lights.add(X, y + 1.2, Z, 0xffcf8a, 7, 9, { flicker: 0, prio: 6 });
  w.ref.eye9 = { g: lens, head, light: glow, y: y + 2.45, set: (v: boolean) => ((head.visible = pool.visible = v), (glow.on = v)) };
  // things that have been left in the ring, which is as well for him
  const ring: [string, number, number][] = [
    ['screen', 0.42, 6.6],
    ['screen', 1.2, 6.2],
    ['cart', 1.95, 6.7],
    ['screen', 2.72, 6.4],
    ['cart', -2.6, 6.2],
    ['screen', -1.9, 6.6],
    ['cart', -1.15, 6.3],
    ['screen', -0.45, 6.7],
  ];
  for (const [k, a, r] of ring) {
    const p = at(a, r);
    k === 'cart' ? trolley(w, p[0], y, p[1], a) : screen(w, p[0], y, p[1], a);
  }
  // the gate north, with three empty places on it the size of a hand
  const n = at(Math.PI, r1);
  const d = w.door('ward9', n[0] - 0.95, y, n[1], 0, 1.9, 2.6, { mat: 'plankd', max: 1.8, locked: 'barred' });
  b.at(n[0], y, n[1]);
  w.ref.gate9 = { x: n[0], y, z: n[1], door: d };
  for (const s of [-1, 1]) b.slab('brick', s * 1.28, 1.3, 0, 0.6, 2.6, 0.36, 0.8, 1.05), b.solid(s * 1.28, 0, 0.6, 0.36, 0, 2.6, {});
}
function screen(w: World, x: number, y: number, z: number, a: number) {
  const b = w.b.at(x, y, z, a);
  for (const k of [-1, 0, 1]) {
    const u = k * 0.72,
      v = k ? -0.12 : 0.06;
    dye(b, 0.95);
    b.board('linen', u, 0.92, v, 0.68, 1.36, 0.02, { plank: false, ry: k * 0.32 });
    dye(b);
    for (const h of [0.2, 1.62]) b.board('iron', u, h, v, 0.72, 0.04, 0.04, { plank: false, ry: k * 0.32 });
    for (const s of [-1, 1]) b.board('iron', u + s * 0.35, 0.84, v - s * k * 0.11, 0.035, 1.66, 0.035, { plank: false });
  }
  b.solid(0, -0.04, 2.16, 0.24, 0, 1.64, { surf: 'cloth' });
  w.cover.push({ x: x + Math.sin(a) * 0.6, z: z + Math.cos(a) * 0.6, r: 1.1 });
}
/** a bed on wheels, with straps */
function trolley(w: World, x: number, y: number, z: number, a: number) {
  const b = w.b.at(x, y, z, a);
  b.board('iron', 0, 0.78, 0, 2.0, 0.06, 0.78, { plank: false });
  b.board('linen', 0, 0.9, 0, 1.92, 0.18, 0.72, { plank: false });
  b.board('linen', -0.74, 1.02, 0, 0.36, 0.12, 0.56, { plank: false, shade: 1.1 });
  dye(b, 0.6, 0.1);
  for (const u of [-0.3, 0.25, 0.7]) b.board('beam', u, 1.0, 0, 0.09, 0.03, 0.8, { plank: false });
  dye(b);
  b.board('linen', 0, 0.45, 0.4, 1.9, 0.62, 0.02, { plank: false, shade: 0.85 });
  b.board('linen', 0, 0.45, -0.4, 1.9, 0.62, 0.02, { plank: false, shade: 0.85 });
  for (const u of [-0.9, 0.9]) for (const v of [-0.34, 0.34]) b.board('iron', u, 0.4, v, 0.05, 0.8, 0.05, { plank: false });
  b.solid(0, 0, 2.0, 0.84, 0, 1.04, { sight: false });
  w.cover.push({ x: x + Math.sin(a) * 0.8, z: z + Math.cos(a) * 0.8, r: 1.2 });
}
/** what is in each of the six */
function fittings(w: World, C: Record<string, any>, y: number) {
  const r = new Rng(63);
  const bed = (b: any, u: number, v: number, quilt?: string) => {
    b.board('iron', u, 0.4, v, 0.95, 0.07, 1.95, { plank: false });
    b.board('linen', u, 0.52, v, 0.9, 0.17, 1.86, { plank: false });
    b.board('linen', u, 0.66, v + 0.74, 0.62, 0.12, 0.34, { plank: false, shade: 1.12 });
    if (quilt)
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 5; j++) {
          dye(b, r.range(0.7, 1.2), r.range(-0.1, 0.25));
          b.board((i + j) % 2 ? 'blue' : quilt, u - 0.36 + i * 0.24, 0.63, v - 0.78 + j * 0.24, 0.235, 0.05, 0.235, { plank: false });
        }
    dye(b);
    for (const s of [-1, 1]) for (const e of [-0.95, 0.95]) b.board('iron', u + s * 0.46, 0.5, v + e, 0.05, 1.0, 0.05, { plank: false });
    b.solid(u, v, 0.95, 1.95, 0, 0.66, { sight: false });
  };
  const table = (b: any, u: number, v: number, L = 1.3, h = 0.76) => {
    b.board('floor', u, h, v, L, 0.06, 0.7);
    for (const s of [-1, 1]) b.board('beam', u + s * (L / 2 - 0.1), h / 2, v, 0.09, h, 0.56, { plank: false });
    b.solid(u, v, L, 0.7, 0, h + 0.02, { sight: false });
  };
  for (const c of Object.values(C)) {
    const b = w.b.at(c.x, y, c.z, c.a);
    // local z runs out to the wall, local x across
    dye(b, 0.95);
    b.floor('floor', -2.6, 2.6, -2.2, 2.4, 0.02, { col: false });
    dye(b);
    const ca = Math.cos(c.a),
      sa = Math.sin(c.a),
      P = (u: number, v: number) => ({ x: c.x + u * ca + v * sa, y, z: c.z - u * sa + v * ca });
    c.at = P;
    if (c.id === 'samuel') {
      // small things, all of them the right size for him, and none of them his
      bed(b, -2.9, 1.2);
      table(b, 1.6, 1.7, 1.2, 0.58);
      b.board('floor', 1.6, 0.34, 0.9, 0.6, 0.05, 0.34);
      for (const s of [-1, 1]) b.board('beam', 1.6 + s * 0.24, 0.17, 0.9, 0.05, 0.34, 0.3, { plank: false });
      b.board('plankd', 0, 1.6, 2.66, 1.9, 1.1, 0.06, { plank: false, shade: 0.5 });
      for (const [u, h] of [[-0.98, 1.6], [0.98, 1.6]]) b.board('beam', u, h, 2.62, 0.07, 1.2, 0.08, { plank: false });
      for (let i = 0; i < 6; i++) {
        dye(b, r.range(0.8, 1.3), r.range(-0.1, 0.3));
        b.board(i % 2 ? 'white' : 'floor', 3.0 + r.range(-0.3, 0.3), 0.08 + (i > 3 ? 0.15 : 0), 0.3 + (i % 4) * 0.2, 0.15, 0.15, 0.15, { plank: false, ry: r.range(0, 2) });
      }
      dye(b);
      c.spot = P(0.2, 1.4);
      c.plate = P(-1.5, 2.2);
    } else if (c.id === 'sarah') {
      bed(b, -2.9, 1.2, 'cloth');
      table(b, 2.2, 1.5, 1.4);
      b.board('linen', 2.2, 0.84, 1.5, 0.6, 0.1, 0.4, { plank: false, ry: 0.3, shade: 1.1 });
      // she took the bars off the window that was not there and put up a line
      b.beam('beam', [-1.2, 1.9, 2.5], [1.6, 1.86, 2.5], 0.02);
      for (let i = 0; i < 4; i++) {
        dye(b, r.range(0.85, 1.15), r.range(-0.05, 0.12));
        b.board(i % 2 ? 'linen' : 'blue', -0.9 + i * 0.68, 1.56, 2.5, 0.46, 0.6, 0.02, { plank: false, rz: r.range(-0.04, 0.04) });
      }
      dye(b);
      c.spot = P(0.4, 1.5);
      c.plate = P(-1.6, 2.3);
    } else if (c.id === 'isaiah') {
      // never slept in. The straps are the only thing on it that is worn, and that is from being tested
      bed(b, 0, 1.0);
      for (const v of [0.3, 0.9, 1.5]) b.board('beam', 0, 0.64, v, 1.04, 0.05, 0.1, { plank: false });
      for (const s of [-1, 1]) for (const v of [0.3, 1.5]) b.board('iron', s * 0.62, 0.16, v, 0.12, 0.3, 0.12, { plank: false });
      b.board('iron', 0, 2.0, 2.6, 0.9, 0.06, 0.1, { plank: false });
      for (const s of [-1, 1]) b.beam('iron', [s * 0.4, 2.0, 2.5], [s * 0.4, 1.3, 2.46], 0.03);
      c.spot = P(1.4, 1.0);
      c.plate = P(2.2, 1.9);
    } else if (c.id === 'records') {
      table(b, 0, 0.9, 2.0, 0.82);
      for (const s of [-1, 1]) {
        b.board('plankd', s * 2.6, 1.15, 2.0, 1.9, 2.3, 0.4, { plank: false, shade: 0.7 });
        for (let h = 0; h < 4; h++)
          for (let k = 0; k < 9; k++) {
            dye(b, 0.4 + r.range(0, 0.5), r.range(0.05, 0.3));
            b.board('cloth', s * 2.6 - 0.8 + k * 0.2, 0.36 + h * 0.52, 1.76, 0.12, 0.34 + r.range(-0.05, 0.05), 0.16, { plank: false });
          }
        dye(b);
        b.solid(s * 2.6, 2.0, 1.9, 0.44, 0, 2.3);
      }
      b.board('linen', -0.4, 0.88, 0.9, 0.5, 0.05, 0.36, { plank: false, ry: 0.2 });
      b.board('linen', 0.4, 0.88, 0.8, 0.44, 0.07, 0.32, { plank: false, ry: -0.3, shade: 0.9 });
      const q = P(0.86, 0.9);
      w.lamp(q.x, y + 0.86, q.z, 9, 8, 'oillamp');
      c.spot = P(0, 0.2);
    } else {
      // three beds a side, and a person strapped to every one that was not wanted for anything else
      for (const u of [-2.9, 0, 2.9]) bed(b, u, u ? 1.0 : 1.5);
      const lp = P(-0.2, -1.5);
      w.lamp(lp.x, y + 2.15, lp.z, 8, 8);
      b.board('iron', -0.2, 3.1, -1.5, 0.025, 1.9, 0.025, { plank: false });
      c.held = [P(-1.9, 0.6), P(0.95, 1.5), P(1.95, 0.2)].map((q, i) => ({ ...q, id: c.id + i, yaw: c.a + Math.PI }));
      c.spot = P(0, 0);
    }
  }
}
/** Providence, by a man who has never missed it for a day: the drive, the oaks, the white fence, and nobody working */
function view(i: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const g = c.getContext('2d')!,
    r = new Rng(40 + i),
    s = g.createLinearGradient(0, 0, 0, 230);
  s.addColorStop(0, '#6f9ac0');
  s.addColorStop(1, '#f0d9a6');
  g.fillStyle = s;
  g.fillRect(0, 0, 256, 384);
  g.fillStyle = '#8c9a5a';
  g.fillRect(0, 226, 256, 160);
  g.fillStyle = '#e3c98e';
  g.beginPath();
  g.moveTo(110 + i * 10, 226);
  g.lineTo(136 + i * 10, 226);
  g.lineTo(210, 384);
  g.lineTo(60, 384);
  g.fill();
  for (let k = 0; k < 5; k++) {
    const x = r.range(-10, 260),
      h = r.range(90, 160);
    g.fillStyle = '#4d3a2a';
    g.fillRect(x, 230 - h * 0.4, 9, h * 0.45);
    g.fillStyle = ['#4f6a3a', '#5d7a42', '#42592f'][k % 3];
    for (let j = 0; j < 7; j++) {
      g.beginPath();
      g.arc(x + r.range(-44, 48), 230 - h * 0.55 + r.range(-34, 20), r.range(18, 34), 0, 7);
      g.fill();
    }
  }
  g.fillStyle = '#f7f1e0';
  for (let x = 0; x < 256; x += 22) g.fillRect(x, 262, 5, 34);
  g.fillRect(0, 270, 256, 4);
  g.fillRect(0, 284, 256, 4);
  // it is only canvas; it has begun to come away at the corner
  g.fillStyle = '#2a201c';
  g.beginPath();
  g.moveTo(256, 384);
  g.lineTo(256, 384 - 30 - i * 12);
  g.lineTo(256 - 26 - i * 9, 384);
  g.fill();
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
function parlour(w: World) {
  const { x: X, z: Z, hx, hz } = PARLOR9,
    y = DEEP + 0.1,
    H = 3.7,
    b = w.b.at(0, y, 0),
    r = new Rng(12);
  // ---- the hall. It begins as brick and thinks better of it
  w.keep(0, 0, 8, 22);
  w.rain.rooms.push({ x: 0, z: 2, hx: 1.6, hz: 8, top: y + 5 });
  b.slab('floor', 0, -0.05, 2, 3.2, 0.1, 14.6, 0.5, 0.9);
  b.solid(0, 2, 3.2, 14.6, -1, 0, { walk: true, solid: false, sight: false, surf: 'wood' });
  dye(b, 0.9, 0.5);
  b.board('cloth', 0, 0.02, 2, 1.5, 0.03, 14.4, { plank: false });
  dye(b);
  for (const s of [-1, 1]) {
    for (let z = 8.6; z > -4.9; z -= 1.8) {
      const k = clamp((8.6 - z) / 10);
      dye(b, lerp(1, 1.15, k));
      b.slab(k < 0.28 ? 'brick' : 'white', s * 1.5, 1.45, z - 0.9, 0.2, 2.9, 1.8, 0.6, 1.1);
      dye(b);
      if (k > 0.28) {
        b.board('beam', s * 1.38, 0.95, z - 0.9, 0.06, 0.08, 1.8, { plank: false });
        dye(b, 0.65, 0.12);
        b.board('blue', s * 1.395, 1.95, z - 0.9, 0.02, 1.9, 1.78, { plank: false });
        dye(b);
        // the family: somebody cut from a frame, every other one
        const pz = z - 0.9;
        b.board('beam', s * 1.36, 1.9, pz, 0.05, 0.9, 0.7, { plank: false, shade: 1.25 });
        dye(b, r.range(0.35, 0.7), 0.2);
        b.board('plaster', s * 1.325, 1.9, pz, 0.02, 0.74, 0.54, { plank: false });
        dye(b);
      }
    }
    b.solid(s * 1.52, 2, 0.24, 14.6, 0, 2.9);
  }
  b.slab('white', 0, 2.95, 2, 3.2, 0.1, 14.6, 0.5, 0.8);
  for (const z of [6, 0]) {
    const l = w.lamp(0.0, y + 2.2, z, 8, 9);
    void l;
    b.at(0, y, 0).board('iron', 0, 2.8, z, 0.03, 0.5, 0.03, { plank: false });
  }
  // ---- the room
  b.at(X, y, Z);
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + H + 1 });
  b.floor('floor', -hx, hx, -hz, hz, 0, { col: false });
  b.solid(0, 0, hx * 2, hz * 2, -1, 0, { walk: true, solid: false, sight: false, surf: 'wood' });
  b.slab('white', 0, H + 0.05, 0, hx * 2, 0.1, hz * 2, 0.5, 0.85);
  dye(b, 1.1, 0.55);
  b.board('cloth', 0, 0.015, 0.4, 7.2, 0.03, 5.6, { plank: false });
  dye(b, 0.8, 0.35);
  b.board('cloth', 0, 0.025, 0.4, 6.4, 0.03, 4.8, { plank: false });
  dye(b);
  const skin = (ax: 'x' | 'z', at_: number, a0: number, a1: number, ops: { a: number; b: number; y0: number; y1: number }[]) => {
    dye(b, 0.62, 0.02);
    lay(b, 'blue', a0, a1, at_, 0, H, ops, { axis: ax === 'z' ? 'z' : undefined, t: 0.24, uv: 0.6, shade: 1.25, surf: 'wood' });
    dye(b);
    const s = -Math.sign(at_) * 0.14;
    const put = (h: number, sy: number, t: number, mat = 'white') => {
      const cuts = ops.filter((q) => q.y0 < h);
      const es = [a0, ...cuts.flatMap((q) => [q.a, q.b]), a1];
      for (let i = 0; i < es.length; i += 2) {
        const L = es[i + 1] - es[i],
          c = (es[i] + es[i + 1]) / 2;
        if (L > 0.05) ax === 'x' ? b.board(mat, c, h, at_ + s, L, sy, t, { plank: false }) : b.board(mat, at_ + s, h, c, t, sy, L, { plank: false });
      }
    };
    put(0.46, 0.92, 0.06);
    put(0.95, 0.07, 0.1);
    put(H - 0.1, 0.2, 0.16);
  };
  skin('x', hz, -hx, hx, [{ a: -1.0, b: 1.0, y0: 0, y1: 2.5 }]);
  skin('x', -hz, -hx, hx, [{ a: -1.0, b: 1.0, y0: 0, y1: 2.5 }]);
  skin('z', hx, -hz, hz, []);
  skin('z', -hx, -hz, hz, []);
  // windows with a painted morning in them, and a lamp behind each to make it so
  w.ref.views9 = [];
  [
    [-hx + 0.16, -3.6, Q],
    [-hx + 0.16, 0, Q],
    [-hx + 0.16, 3.6, Q],
  ].forEach(([u, v, a], i) => {
    const m = new T.MeshBasicMaterial({ map: view(i), color: 0xc9b795, fog: false }),
      q = new T.Mesh(new T.PlaneGeometry(1.5, 2.25), m);
    q.position.set(X + u, y + 1.98, Z + v);
    q.rotation.y = a;
    w.group.add(q);
    for (const s of [-1, 1]) b.board('white', u + 0.03, 1.98, v + s * 0.8, 0.09, 2.45, 0.12, { plank: false });
    for (const h of [0.82, 1.98, 3.14]) b.board('white', u + 0.03, h, v, 0.09, h === 1.98 ? 0.05 : 0.13, 1.7, { plank: false });
    b.board('white', u + 0.03, 1.98, v, 0.07, 2.3, 0.05, { plank: false });
    dye(b, 1.15, 0.6);
    for (const s of [-1, 1]) b.board('cloth', u + 0.14, 1.85, v + s * 1.02, 0.12, 2.8, 0.42, { plank: false });
    b.board('cloth', u + 0.16, 3.2, v, 0.16, 0.34, 2.5, { plank: false });
    dye(b);
    const L = w.lights.add(X + u + 0.9, y + 2.1, Z + v, 0xffe0a8, 9, 7, { flicker: 0 });
    w.halo(X + u + 0.4, y + 2, Z + v, 2.4, 0.05, L);
    w.ref.views9.push({ m, L });
  });
  // the hearth, with a fire in it. There is no chimney
  b.slab('brick', hx - 0.38, 1.0, 0, 0.56, 2.0, 1.56, 0.8, 1.0);
  dye(b, 0.12);
  b.board('beam', hx - 0.67, 0.56, 0, 0.02, 1.06, 1.1, { plank: false });
  dye(b);
  for (const s of [-1, 1]) b.slab('white', hx - 0.4, 0.72, s * 0.95, 0.66, 1.44, 0.42, 0.6, 1.15);
  b.slab('white', hx - 0.42, 1.55, 0, 0.76, 0.26, 2.7, 0.6, 1.2);
  b.solid(hx - 0.4, 0, 0.75, 2.4, 0, 1.7, {});
  const f = w.bigFire(X + hx - 0.95, y + 0.05, Z, 0.7, 0.8, 16, 11);
  dye(b, 0.8, 0.1);
  b.board('beam', hx - 0.2, 2.6, 0, 0.08, 1.3, 1.7, { plank: false, shade: 1.4 });
  dye(b, 0.45, 0.12);
  b.board('plaster', hx - 0.255, 2.6, 0, 0.02, 1.1, 1.5, { plank: false });
  dye(b);
  // the table, laid for four
  b.board('floor', 0, 0.8, 1.0, 3.2, 0.07, 1.25);
  dye(b, 1.1);
  b.board('linen', 0, 0.845, 1.0, 3.26, 0.02, 1.3, { plank: false });
  for (const s of [-1, 1]) b.board('linen', 0, 0.7, 1.0 + s * 0.655, 3.26, 0.3, 0.015, { plank: false, shade: 0.95 });
  dye(b);
  for (const s of [-1, 1]) for (const v of [0.5, 1.5]) b.board('beam', s * 1.45, 0.4, v, 0.1, 0.8, 0.1, { plank: false });
  b.solid(0, 1.0, 3.26, 1.3, 0, 0.86, { sight: false });
  for (const [u, v, a] of [
    [-0.8, 0.52, 0],
    [0.8, 0.52, 0],
    [-0.8, 1.48, 0],
    [0.8, 1.48, 0],
  ]) {
    b.board('white', u, 0.865, v, 0.3, 0.02, 0.3, { plank: false, ry: 0.4 });
    b.board('white', u, 0.88, v, 0.2, 0.02, 0.2, { plank: false, ry: 0.2, shade: 0.9 });
    void a;
  }
  w.lamp(X, y + 0.86, Z + 1.0, 10, 9, 'oillamp');
  for (const [u, v, a] of [
    [-0.8, -0.05, 0],
    [0.8, -0.05, 0],
    [-0.8, 2.05, Math.PI],
    [0.8, 2.05, Math.PI],
  ])
    chair(w, X + u, y, Z + v, a);
  b.at(X, y, Z);
  // where he sits: a writing table across the far door, and two chairs by the fire
  b.board('floor', 3.9, 0.78, -4.4, 2.1, 0.07, 0.95);
  for (const s of [-1, 1]) b.board('beam', 3.9 + s * 0.8, 0.39, -4.4, 0.42, 0.74, 0.84, { plank: false });
  b.solid(3.9, -4.4, 2.1, 0.95, 0, 0.82, { sight: false });
  b.board('linen', 3.6, 0.83, -4.35, 0.5, 0.03, 0.36, { plank: false, ry: 0.15 });
  b.board('linen', 4.2, 0.84, -4.45, 0.44, 0.05, 0.32, { plank: false, ry: -0.2 });
  w.lamp(X + 4.75, y + 0.82, Z - 4.5, 8, 7, 'oillamp');
  b.at(X, y, Z);
  for (const s of [-1, 1]) {
    dye(b, 0.9, 0.45);
    b.board('cloth', 4.7, 0.42, s * 1.75, 0.85, 0.26, 0.8, { plank: false });
    b.board('cloth', 4.7, 0.82, s * 2.12, 0.85, 0.9, 0.18, { plank: false });
    for (const e of [-1, 1]) b.board('cloth', 4.7 + e * 0.42, 0.62, s * 1.75, 0.13, 0.3, 0.76, { plank: false });
    dye(b);
    b.solid(4.7, s * 1.85, 0.98, 0.94, 0, 1.24, { sight: false });
  }
  // a case of books, and the clock from the front hall
  b.board('plankd', -4.6, 1.3, -hz + 0.35, 2.2, 2.6, 0.42, { plank: false, shade: 0.6 });
  for (let h = 0; h < 5; h++)
    for (let k = 0; k < 13; k++) {
      dye(b, r.range(0.4, 1), r.range(0, 0.6));
      b.board('cloth', -5.5 + k * 0.15, 0.34 + h * 0.48, -hz + 0.58, 0.1, 0.32 + r.range(-0.04, 0.05), 0.14, { plank: false });
    }
  dye(b);
  b.solid(-4.6, -hz + 0.35, 2.2, 0.46, 0, 2.6);
  b.board('plankd', 2.0, 1.1, -hz + 0.34, 0.5, 2.2, 0.38, { plank: false, shade: 0.7 });
  b.board('white', 2.0, 1.86, -hz + 0.54, 0.32, 0.32, 0.02, { plank: false });
  b.solid(2.0, -hz + 0.34, 0.5, 0.4, 0, 2.2);
  const far = w.door('far9', X - 0.95, y, Z - hz, 0, 1.9, 2.45, { mat: 'white', max: 1.8, locked: 'barred' });
  w.ref.parlor9 = { x: X, y, z: Z, desk: { x: X + 3.9, z: Z - 4.4 }, his: { x: X + 3.4, z: Z - 5.3, yaw: 0 }, fire: f, far, papers: { x: X + 3.6, y: y + 0.86, z: Z - 4.35 } };
}
function chair(w: World, x: number, y: number, z: number, a: number) {
  const b = w.b.at(x, y, z, a);
  b.board('beam', 0, 0.46, 0, 0.46, 0.05, 0.44, { plank: false, shade: 1.2 });
  for (const s of [-1, 1]) {
    for (const v of [-0.19, 0.19]) b.board('beam', s * 0.2, 0.23, v, 0.04, 0.46, 0.04, { plank: false });
    b.board('beam', s * 0.2, 0.78, -0.2, 0.04, 0.62, 0.04, { plank: false });
  }
  for (const h of [0.72, 0.9, 1.06]) b.board('beam', 0, h, -0.2, 0.4, 0.07, 0.03, { plank: false });
  b.solid(0, 0, 0.42, 0.42, 0, 0.48, { sight: false, shot: false });
}
function cavern(w: World) {
  const { x: X, z: Z } = HEART9,
    R = new Rock(),
    r = new Rng(640);
  w.rain.rooms.push({ x: X, z: Z + 2, hx: 32, hz: 34, top: 40 });
  // the roof and the walls of it, all one shell
  const N = 46,
    M = 13,
    G: number[][][] = [];
  for (let j = 0; j <= M; j++) {
    const t = j / M,
      row: number[][] = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * 6.283,
        q = Math.cos(t * Q),
        s = Math.sin(t * Q),
        e = j && j < M ? r.range(-0.75, 0.75) + Math.sin(i * 0.9 + j) * 0.7 : 0;
      row.push([X + Math.sin(a) * (31 * Math.pow(q, 0.75) + e), 6.5 + s * 17 + (j === 0 ? -8 : e * 0.8), Z + Math.cos(a) * (31 * Math.pow(q, 0.75) + e)]);
    }
    G.push(row);
  }
  for (let j = 0; j < M; j++)
    for (let i = 0; i < N; i++) {
      const k = (i + 1) % N,
        a = G[j][i],
        c = G[j + 1][k];
      if (Math.abs((a[0] + c[0]) / 2) < 3.4 && (a[2] + c[2]) / 2 > Z + 24 && (a[1] + c[1]) / 2 < 10.4) continue;
      R.quad(G[j][i], G[j][k], G[j + 1][k], G[j + 1][i], r.range(0.86, 1.0) * (1.05 - 0.45 * (j / M)), 0.35);
    }
  // teeth, down and up
  const spike = (x: number, y0: number, z: number, y1: number, rad: number) => {
    const n = 6,
      P: number[][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + x;
      P.push([x + Math.sin(a) * rad * r.range(0.8, 1.15), y0, z + Math.cos(a) * rad * r.range(0.8, 1.15)]);
    }
    const tip = [x + r.range(-0.1, 0.1), y1, z + r.range(-0.1, 0.1)];
    for (let i = 0; i < n; i++) R.tri(P[i], P[(i + 1) % n], tip, r.range(0.8, 1.35), i % 3 === 0 ? 1 : 0);
  };
  for (let k = 0; k < 34; k++) {
    const a = r.range(0, 6.283),
      d = r.range(6, 25),
      L = r.range(1.2, 4.6),
      top = 7 + Math.sqrt(Math.max(0.05, 1 - (d / 31) ** 2)) * 16.5;
    spike(X + Math.sin(a) * d, top + 0.8, Z + Math.cos(a) * d, top - L, L * 0.17);
  }
  // the ones on the floor are what a man gets behind when it starts to throw things
  w.ref.stones9 = [];
  for (const [x, z, h, q] of [
    [-7.5, -58, 2.2, 0.75],
    [7.6, -56.5, 1.9, 0.8],
    [-10.8, -66.8, 2.6, 0.85],
    [10.6, -68.4, 2.3, 0.8],
    [-5.4, -46.8, 1.8, 0.75],
    [-12.4, -53, 2.0, 0.8],
    [9.4, -47.6, 2.1, 0.85],
  ]) {
    const y = height(x, z);
    spike(x, y - 0.3, z, y + h + 1.2, q * 1.25);
    spike(x + q * 0.9, y - 0.3, z + 0.3, y + h * 0.7, q * 0.7);
    w.col.add({ kind: 1, x, z, r: q, y0: y - 0.4, y1: y + h, surf: 'stone' } as any);
    w.cover.push({ x, z, r: q + 0.9 });
    w.ref.stones9.push({ x, z });
  }
  // rubble along the foot of the wall
  for (let k = 0; k < 60; k++) {
    const a = -Math.PI + (k / 60) * 6.283,
      d = (a > 0 && a < Q ? ramp(a).r + 2.3 : reach(a) + 0.6) + r.range(-0.3, 0.6),
      x = X + Math.sin(a) * d,
      z = Z + Math.cos(a) * d;
    if (z > -40) continue;
    const y = height(x, z);
    spike(x, y - 0.6, z, y + r.range(0.4, 1.5), r.range(0.4, 1.0));
  }
  R.put(w);
  // a rail along the outside of the drop, where they brought visitors
  const b = w.b;
  for (let k = -2; k <= 15; k++) {
    const a = 0.12 + (k / 15) * (Q - 0.2),
      q = rampAt(a),
      ix = q[0] - Math.sin(a) * 1.62,
      iz = q[2] - Math.cos(a) * 1.62;
    b.at(ix, q[1], iz, a);
    b.board('beam', 0, 0.45, 0, 0.12, 1.3, 0.12, { plank: false, rz: r.range(-0.06, 0.06) });
    if (k < 15) {
      const a2 = 0.12 + ((k + 1) / 15) * (Q - 0.2),
        q2 = rampAt(a2),
        jx = q2[0] - Math.sin(a2) * 1.62,
        jz = q2[2] - Math.cos(a2) * 1.62;
      b.at(0, 0, 0);
      if (k !== 6 && k !== 7) for (const h of [0.5, 0.98]) b.beam('beam', [ix, q[1] + h, iz], [jx, q2[1] + h, jz], 0.075);
      const L = Math.hypot(jx - ix, jz - iz);
      w.col.add({ x: (ix + jx) / 2, z: (iz + jz) / 2, hx: L / 2 + 0.05, hz: 0.12, yaw: Math.atan2(-(jz - iz), jx - ix), y0: Math.min(q[1], q2[1]) - 7, y1: q[1] + 1.05, sight: false, shot: false } as any);
    }
  }
  for (const a of [0.2, 0.62, 1.1, 1.5]) {
    const q = rampAt(a);
    w.torch(q[0] + Math.sin(a) * 1.5, q[1] + 1.95, q[2] + Math.cos(a) * 1.5, { post: true, power: 15 });
  }
  for (const [x, z] of [
    [-14.2, -59],
    [13.6, -71.6],
    [-3.4, -44.8],
  ])
    w.torch(x, height(x, z) + 1.95, z, { post: true, power: 16 });
  // ---- the thing itself
  const { x: tx, z: tz } = TRUNK9,
    k = new Cords();
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * 6.283,
      e = r.range(0.8, 2.2),
      f = 0.4 + (i % 3) * 0.12;
    k.add(
      [
        [tx + Math.sin(a) * (3.6 + e), -1.3, tz + Math.cos(a) * (3.4 + e)],
        [tx + Math.sin(a + 0.25) * 2.2, 0.7, tz + Math.cos(a + 0.25) * 2.1],
        [tx + Math.sin(a + 0.8) * 1.45, 4.4, tz + Math.cos(a + 0.8) * 1.45],
        [tx + Math.sin(a + 1.5) * 1.6, 9, tz + Math.cos(a + 1.5) * 1.6],
        [tx + Math.sin(a + 2.1) * 3.6, 14.4, tz + Math.cos(a + 2.1) * 3.6],
        [tx + Math.sin(a + 2.4) * (10 + e * 2), 18.5 - e, tz + 6 + Math.cos(a + 2.4) * (10 + e * 2)],
      ],
      f + 0.12,
      0.16,
      i,
      22,
      8,
      0.13,
    );
  }
  // and the ones that go off across the floor, into the rock, under the river, home
  for (let i = 0; i < 15; i++) {
    const a = -2.6 + (i / 14) * 5.2 + r.range(-0.1, 0.1),
      d = r.range(15, 19);
    k.add(
      [
        [tx + Math.sin(a) * 3.2, 0.4, tz + Math.cos(a) * 3.2],
        [tx + Math.sin(a) * 6.8, 0.12, tz + Math.cos(a) * 6.8],
        [tx + Math.sin(a + 0.12) * (d * 0.66), 0.16, tz + Math.cos(a + 0.12) * (d * 0.66)],
        [tx + Math.sin(a - 0.06) * d, 0.1, tz + Math.cos(a - 0.06) * d],
      ],
      0.3,
      0.06,
      i + 40,
      16,
      6,
      0.14,
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = r.range(-3.1, 3.1),
      d = r.range(15, 24);
    k.add(
      [
        [tx + Math.sin(a) * 4, 15.4, tz + 3 + Math.cos(a) * 4],
        [X + Math.sin(a) * d * 0.7, 17.5, Z + Math.cos(a) * d * 0.7],
        [X + Math.sin(a + 0.1) * d, 13, Z + Math.cos(a + 0.1) * d],
        [X + Math.sin(a + 0.16) * 28, 6 + r.range(-2, 3), Z + Math.cos(a + 0.16) * 28],
      ],
      0.34,
      0.1,
      i + 70,
      18,
      6,
      0.12,
    );
  }
  const mass = k.put(w);
  // the way it comes for him: hair, first
  const t = new Cords();
  for (let i = 0; i < 9; i++) {
    const s = i % 2 ? 1 : -1,
      z = -20 - i * 2.1;
    t.add(
      [
        [s * 1.5, 7.3 + (i % 4) * 0.5, z],
        [s * 1.62, 7.9 + (i % 3) * 0.6, z - 2.2],
        [s * 1.4, 8.6 + (i % 2) * 0.5, z - 4.6],
      ],
      0.08,
      0.03,
      i,
      10,
      5,
      0.2,
    );
  }
  t.put(w);
  w.col.add({ kind: 1, x: tx, z: tz, r: 2.7, y0: -2, y1: 14, surf: 'wood' } as any);
  const g = [
    w.lights.add(tx, 3.4, tz + 3.4, 0xff6a30, 34, 20, { flicker: 0.07, prio: 8 }),
    w.lights.add(tx, 10, tz + 5, 0xff8a4a, 26, 24, { flicker: 0.05, prio: 6 }),
    w.lights.add(X, 12, Z + 10, 0x7f96c8, 14, 26, { flicker: 0, prio: 4 }),
  ];
  w.halo(tx, 2.4, tz + 3.6, 4.4, 0.05, g[0]);
  w.halo(tx, 11, tz + 2, 7, 0.07, g[1]);
  // the three it feeds him through. Each comes up out of the floor by itself
  const feeders = [
    [-12.2, -73.4],
    [12.4, -74.6],
    [-3.6, -53.2],
  ].map(([x, z], i) => {
    const c = new Cords(),
      y = height(x, z);
    for (let q = 0; q < 5; q++) {
      const a = (q / 5) * 6.283;
      c.add(
        [
          [x + Math.sin(a) * 0.75, y - 0.4, z + Math.cos(a) * 0.75],
          [x + Math.sin(a + 0.9) * 0.3, y + 0.7, z + Math.cos(a + 0.9) * 0.3],
          [x + Math.sin(a + 2) * 0.34, y + 1.7, z + Math.cos(a + 2) * 0.34],
          [x + Math.sin(a + 3) * 0.1 + (tx - x) * 0.05, y + 2.7, z + Math.cos(a + 3) * 0.1 + (tz - z) * 0.05],
        ],
        0.2,
        0.05,
        q + i * 9,
        10,
        6,
        0.42,
      );
    }
    const m = c.put(w),
      col = w.col.add({ kind: 1, x, z, r: 0.42, y0: y - 1, y1: y + 2.2, surf: 'wood' } as any) as any,
      L = w.lights.add(x, y + 1.6, z, 0xff5a24, 0, 7, { flicker: 0.1, prio: 7 });
    m.visible = false;
    col.on = false;
    return { x, y, z, m, col, L };
  });
  // what it has grown between itself and the door. It draws back when there is nobody left telling it to stay shut
  const hedge: { m: T.Mesh; col: any; a: number }[] = [];
  for (let q = 0; q < 13; q++) {
    const a = -1.5 + (q / 12) * 3.0,
      c = new Cords(),
      hx = tx + Math.sin(a) * 6.5,
      hz = tz + 0.8 + Math.cos(a) * 6.5,
      y = height(hx, hz);
    for (let i = 0; i < 4; i++) {
      const e = a + (i - 1.5) * 0.075,
        f = i % 2 ? 1 : -1,
        d = 6.5 + f * 0.22;
      c.add(
        [
          [tx + Math.sin(e) * d, y - 0.5, tz + 0.8 + Math.cos(e) * d],
          [tx + Math.sin(e + f * 0.1) * (d - 0.1), y + 0.7, tz + 0.8 + Math.cos(e + f * 0.1) * (d - 0.1)],
          [tx + Math.sin(e - f * 0.06) * d, y + 1.35 + (i % 3) * 0.16, tz + 0.8 + Math.cos(e - f * 0.06) * d],
          [tx + Math.sin(e + f * 0.16) * (d + 0.25), y + 1.9 + ((q + i) % 3) * 0.2, tz + 0.8 + Math.cos(e + f * 0.16) * (d + 0.25)],
        ],
        0.15,
        0.03,
        q * 4 + i,
        9,
        5,
        0.2,
      );
    }
    hedge.push({ m: c.put(w), a, col: w.col.add({ x: hx, z: hz, hx: 0.95, hz: 0.28, yaw: a, y0: y - 1, y1: y + 2.6, sight: false, shot: false, surf: 'wood' } as any) });
  }
  w.ref.hedge9 = {
    set: (k: number) => {
      for (const q of hedge) {
        const mid = Math.abs(q.a) < 0.7,
          o = mid ? k : 0;
        q.m.position.y = -2.9 * o;
        q.m.visible = o < 0.99;
        (q.col as any).on = o < 0.5;
      }
    },
  };
  hoist(w, -15.2, -62.4, 'lift9');
  // boards, out over the pool, so that visitors might be brought up close and not wet their feet
  {
    const jy = 0.32,
      q = w.b.at(-0.9, jy, tz + 4.8);
    dye(q, 0.8, 0.05);
    q.floor('planks', -2.1, 2.1, -1.7, 1.7, 0, { col: false });
    for (const s of [-1, 1]) for (const v of [-1.5, 1.5]) q.board('beam', s * 1.95, -0.6, v, 0.2, 1.3, 0.2, { plank: false });
    dye(q);
    q.solid(0, 0, 4.2, 3.4, -0.4, 0, { walk: true, solid: false, sight: false, surf: 'wood' });
  }
  w.ref.heart9 = { x: X, y: HEART9.floor, z: Z, trunk: { x: tx, z: tz }, mass, glow: g, feeders, samuel: { x: tx, y: 0.62, z: tz + 2.86 } };
}
function mind(w: World) {
  const { x: X, z: Z, ring } = MIND9;
  void ring;
  w.ref.isles9 = {};
  const r = new Rng(1833);
  for (const i of ISLES) {
    const y = height(i.x, i.z),
      b = w.b.at(i.x, y, i.z, i.yaw);
    const P = (u: number, v: number) => {
      const q = b.world(u, 0, v);
      return { x: q.x, y, z: q.z };
    };
    // the front of each looks in toward the middle, and that is +z here
    if (i.id === 'child') {
      // a step, a door with nobody's house behind it, a bucket, a row of corn he was let to call his
      b.wall('planks', -1.3, 1.3, -1.6, 0, 2.5, [{ a: -0.5, b: 0.5, y0: 0, y1: 2.0 }], { ragged: 0.4 });
      for (const [k, h] of [[0, 0.3], [1, 0.15]]) b.board('planks', 0, h, -1.1 + k * 0.4, 1.4, 0.08, 0.42);
      w.prop('props', 'bucket', P(1.6, -0.4).x, P(1.6, -0.4).z, { y, col: false });
      w.prop('props', 'stool', P(-1.7, -0.2).x, P(-1.7, -0.2).z, { y, col: false });
      for (let k = 0; k < 7; k++) b.board('beam', -2.4 + k * 0.8, 0.9, -2.5, 0.05, 1.8, 0.05, { plank: false, rz: r.range(-0.1, 0.1) });
    } else if (i.id === 'father') {
      b.slab('brick', 0, 0.5, -1.8, 1.8, 1.0, 1.0, 0.8, 1.2);
      b.solid(0, -1.8, 1.8, 1.0, 0, 1.0, { sight: false });
      for (const s of [-1, 1]) b.slab('brick', s * 0.75, 1.5, -2.1, 0.3, 1.1, 0.4, 0.8, 1.1);
      const f = P(0, -1.8);
      w.bigFire(f.x, y + 0.95, f.z, 0.5, 0.6, 14, 9);
      const q = P(0, 0.1);
      w.prop('works', 'anvil', q.x, q.z, { y: y + 0.45, yaw: i.yaw + Q, col: false });
      b.at(i.x, y, i.z, i.yaw).board('bark', 0, 0.23, 0.1, 0.55, 0.46, 0.55, { plank: false });
      b.solid(0, 0.1, 0.9, 0.5, 0, 0.9, { sight: false, surf: 'iron' });
    } else if (i.id === 'home') {
      b.floor('floor', -1.8, 1.8, -2.2, 0.8, 0.03, { col: false });
      b.board('floor', 0, 0.76, -1.0, 1.5, 0.06, 0.8);
      for (const s of [-1, 1]) b.board('beam', s * 0.62, 0.38, -1.0, 0.09, 0.76, 0.6, { plank: false });
      b.solid(0, -1.0, 1.5, 0.8, 0, 0.8, { sight: false });
      for (const [u, v, a] of [
        [-1.1, -1.0, Q],
        [1.1, -1.0, -Q],
        [0, -1.75, 0],
      ]) {
        const q = P(u, v);
        chair(w, q.x, y, q.z, i.yaw + a);
        b.at(i.x, y, i.z, i.yaw);
      }
      for (let u = 0; u < 5; u++)
        for (let v = 0; v < 4; v++) {
          dye(b, r.range(0.7, 1.2), r.range(-0.1, 0.35));
          b.board((u + v) % 2 ? 'blue' : 'cloth', -1.0 + u * 0.4, 1.0 + v * 0.36, -2.3, 0.39, 0.35, 0.04, { plank: false });
        }
      dye(b);
      const q = P(0.2, -1.0);
      w.lamp(q.x, y + 0.8, q.z, 9, 8, 'oillamp');
      b.at(i.x, y, i.z, i.yaw);
    } else {
      // the bell, and the rows it called them to
      for (const s of [-1, 1]) b.board('beam', s * 0.62, 1.5, -1.4, 0.16, 3.0, 0.16, { plank: false }), b.solid(s * 0.62, -1.4, 0.18, 0.18, 0, 3);
      b.board('beam', 0, 3.0, -1.4, 1.7, 0.18, 0.2, { plank: false });
      for (let k = 0; k < 5; k++) b.board('iron', 0, 2.72 - k * 0.1, -1.4, 0.16 + k * 0.075, 0.105, 0.16 + k * 0.075, { plank: false, ry: k * 0.4, shade: 1.3 });
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) b.board('beam', s * (1.7 + (k % 2) * 0.3), 0.4, -2.6 + k * 1.0, 0.05, 0.9, 0.05, { plank: false, rz: r.range(-0.2, 0.2) }), dye(b, 1.4), b.board('linen', s * (1.7 + (k % 2) * 0.3), 0.86, -2.6 + k * 1.0, 0.24, 0.2, 0.22, { plank: false, ry: k }), dye(b);
    }
    w.ref.isles9[i.id] = { ...i, y, front: P(0, 1.6), who: P(i.id === 'father' ? 1.1 : 0, i.id === 'father' ? -0.4 : 0.3) };
    const L = w.lights.add(i.x, y + 3.2, i.z, 0xffc88a, 7, 9, { flicker: 0.04, prio: 4 });
    w.halo(i.x, y + 1.4, i.z, 3.2, 0.14, L);
    w.ref.isles9[i.id].L = L;
  }
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * 6.283,
      R = MIND9.r;
    w.col.add({ x: X + Math.sin(a) * R, z: Z + Math.cos(a) * R, hx: 2.1, hz: 0.4, yaw: a, y0: -4, y1: 20, sight: false, shot: false } as any);
  }
}
function edges(w: World) {
  const wall = (x: number, z: number, hx: number, hz: number) => w.col.add({ x, z, hx, hz, y0: -8, y1: 40, sight: false, shot: false } as any);
  wall(0, 119.6, 8, 0.4);
  // the foot of the cavern wall: nobody climbs it
  for (let k = 0; k < 64; k++) {
    const a = -Math.PI + ((k + 0.5) / 64) * 6.283;
    if (a > -0.14 && a < Q + 0.12) continue;
    const d = reach(a) + 1.5,
      x = HEART9.x + Math.sin(a) * d,
      z = HEART9.z + Math.cos(a) * d;
    w.col.add({ x, z, hx: 1.3, hz: 0.4, yaw: a, y0: -2, y1: 20, sight: false, shot: true, surf: 'stone' } as any);
  }
  for (let k = 0; k <= 24; k++) {
    const a = -0.1 + (k / 24) * (Q + 0.25),
      q = rampAt(clamp(a, 0, Q)),
      d = Math.hypot(q[0] - HEART9.x, q[2] - HEART9.z) + 2.0;
    w.col.add({ x: HEART9.x + Math.sin(a) * d, z: HEART9.z + Math.cos(a) * d, hx: 1.1, hz: 0.3, yaw: a, y0: -2, y1: 20, sight: false, surf: 'stone', on: !(Math.abs(Math.sin(a) * d) < 2.4 && a < 0.12) } as any);
  }
}
void WATER;
