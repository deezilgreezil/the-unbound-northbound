import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { World } from './world';
import { Builder } from './builder';
import { Collision } from './collision';
import { WATER, type Land, type PlantTools } from './terrain';
import { Rng, dist2, distPath, fbm2, lerp, noise2, smooth } from '../core/math';
import { inkify } from '../render/ink';
/** Chapter two's ground: cypress swamp, a fishing place on stilts that is on nobody's map, and the channel north of it. All invented. North is -z. */
const Q = Math.PI / 2;
const DECK = 0.36;
const rot = (yaw: number, x: number, z: number): [number, number] => [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)];
export const BAYOU_PATHS: Record<string, number[][]> = {
  trail: [
    [2, 118],
    [-3, 106],
    [3, 95],
    [-1, 84],
    [-9, 74],
    [-8, 64],
    [0, 55],
    [3, 48],
  ],
  // the way round, through the water's edge
  slip: [
    [3, 95],
    [14, 88],
    [21, 77],
    [19, 65],
    [11, 56],
    [3, 48],
  ],
  walk: [
    [3, 48],
    [9, 40],
    [4, 31],
    [-3, 25],
    [1, 15],
  ],
  road: [
    [20, -8],
    [28, -11],
    [35, -18],
    [40, -30],
  ],
  landing: [
    [3, -27],
    [2, -36],
    [0, -47],
  ],
  far: [
    [0, -108],
    [-1, -118],
    [3, -130],
    [1, -142],
  ],
};
export const FERRY = { x: 0, z: -78, hx: 4.7, hz: 5.8, y: -0.1 };
const LANDS: [number, number, number, number, number][] = [
  // x, z, r, falloff, height
  [2, 116, 10, 7, 0.25],
  [-22, 66, 8.5, 5, 0.3],
  [-9, 74, 5, 5, 0.25],
  [3, 50, 5, 4, 0.2],
  [33, -16, 9, 5, 0.3],
  [2, -30, 5, 4, 0.2],
  [0, -45, 6, 3, 0.15],
  [0, -128, 20, 8, 0.45],
];
const lane = (x: number, z: number, k: string, w: number, f: number) => 1 - smooth(w, w + f, distPath(x, z, BAYOU_PATHS[k]).d);
function bed(x: number, z: number) {
  let h = -1.02 + (fbm2(x * 0.07 + 31, z * 0.07, 3) - 0.5) * 0.62 + (noise2(x * 0.45, z * 0.45) - 0.5) * 0.12;
  // here and there the mud comes up to the air
  h += smooth(0.6, 0.78, fbm2(x * 0.05 + 4, z * 0.05 + 11, 3)) * 0.75;
  return Math.max(h, -1.32);
}
function height(x: number, z: number) {
  let h = bed(x, z);
  const rough = (fbm2(x * 0.16, z * 0.16, 3) - 0.5) * 0.34;
  const trail = Math.max(lane(x, z, 'trail', 2.4, 3.4), lane(x, z, 'landing', 2.4, 3), lane(x, z, 'road', 3, 3.4), lane(x, z, 'far', 4, 6));
  h = lerp(h, 0.16 + rough, trail);
  // the slip runs ankle deep
  h = lerp(h, Math.max(h, -0.74 + rough * 0.3), lane(x, z, 'slip', 1.8, 2.4));
  for (const [cx, cz, r, f, y] of LANDS) h = lerp(h, y + rough * 0.7, 1 - smooth(r, r + f, Math.hypot(x - cx, z - cz)));
  // the channel: no bottom worth looking for
  const ch = smooth(-49.5, -53, z) * (1 - smooth(-103, -108, z));
  h = lerp(h, -4.2, ch);
  if (z < -112) h = Math.max(h, lerp(-1, 0.3 + rough, smooth(-112, -118, z)));
  const edge = smooth(42, 52, Math.abs(x)) * (1 - ch);
  return h + edge * 0.7;
}
function splat(x: number, z: number): [number, number, number, number] {
  const p = Math.min(distPath(x, z, BAYOU_PATHS.trail).d, distPath(x, z, BAYOU_PATHS.road).d, distPath(x, z, BAYOU_PATHS.landing).d, distPath(x, z, BAYOU_PATHS.far).d);
  const h = height(x, z);
  let mud = Math.max(1 - smooth(-0.35, -0.02, h), 1 - smooth(0.9, 2.4, p + (noise2(x * 0.7, z * 0.7) - 0.5) * 1.4));
  mud = Math.max(mud, 0.25);
  const leaf = (1 - mud) * (0.55 + 0.45 * smooth(0.4, 0.6, fbm2(x * 0.1, z * 0.1, 2)));
  return [leaf, mud, 0, Math.max(0, 1 - leaf - mud)];
}
/** nothing grows where people have built, or where the ferry has to pass */
const built = (x: number, z: number) =>
  (Math.abs(x - 3) < 19 && z < 17 && z > -27) || (z < -49 && z > -108 && Math.abs(x) < 38) || dist2(x, z, -22, 66) < 8 || dist2(x, z, 13, 34) < 7.5 || dist2(x, z, 34, -17) < 6.5;
function trees(o: PlantTools) {
  const { r } = o;
  for (let n = 0; n < 3600; n++) {
    const x = r.range(-56, 56),
      z = r.range(-160, 132);
    if (built(x, z) || o.onPath(x, z) < 2.7 || !o.clear(x, z, 1.6)) continue;
    const edge = Math.abs(x) > 40,
      h = o.H(x, z);
    if (h < -2) continue;
    const wet = h < -0.2;
    if (!o.far(x, z, edge ? 2.5 : z < -112 ? 4 : 3.7 + 2.6 * fbm2(x * 0.07, z * 0.07, 2))) continue;
    o.place(wet ? (r.next() < 0.86 ? 'cypress' : 'dead') : r.next() < 0.6 ? 'oak' : 'cypress', x, z, wet ? 1.12 : 1);
  }
}
function growth(o: PlantTools) {
  const { r } = o;
  const N = Math.round(13000 * o.density);
  for (let n = 0; n < N; n++) {
    const x = r.range(-50, 50),
      z = r.range(-156, 128);
    if (!o.clear(x, z, 0.35)) continue;
    const h = o.H(x, z);
    if (h < WATER - 0.75) continue;
    const p = o.onPath(x, z);
    if (p < 1.2) continue;
    const t = r.next();
    if (h < WATER + 0.22) {
      // reeds keep to the shallows, thickest at the margins
      if (t < (h > WATER - 0.4 ? 0.55 : 0.16)) o.put('reed', x, z, r.range(0.7, 1.3));
      continue;
    }
    if (h < 0 && t < 0.4) o.put('reed', x, z, r.range(0.6, 1));
    else if (t < 0.34) o.put('fern', x, z, r.range(0.8, 1.4));
    else if (t < 0.6) o.put('grass', x, z, r.range(0.6, 1.1));
    else if (t < 0.7 && p > 2.2) o.put('shrub', x, z, r.range(0.6, 1.1));
  }
}
export const BAYOU: Land = { id: 'bayou', height, splat, paths: BAYOU_PATHS, trees, growth };

let rootMat: T.Material | null = null;
const flesh = () => (rootMat ??= inkify(new T.MeshStandardMaterial({ color: 0x93402f, roughness: 0.62 }), 'prop'));
/** ropes of root, thick at the base and splitting as they climb */
export function tangle(w: World, pts: number[][][], r0 = 0.12) {
  const g: T.BufferGeometry[] = [];
  const rg = new Rng(Math.abs(Math.round(pts[0][0][0] * 31 + pts[0][0][2] * 17)) + 5);
  for (const p of pts) {
    const c = new T.CatmullRomCurve3(p.map((q) => new T.Vector3(q[0], q[1], q[2])));
    const n = Math.max(6, p.length * 5),
      t = new T.TubeGeometry(c, n, 1, 6, false);
    const P = t.attributes.position as T.BufferAttribute,
      v = new T.Vector3(),
      m = new T.Vector3();
    const k = r0 * rg.range(0.7, 1.3);
    for (let i = 0; i <= n; i++) {
      c.getPointAt(i / n, m);
      const s = k * (1 - 0.72 * (i / n)) * (0.85 + 0.35 * Math.abs(Math.sin(i * 1.7)));
      for (let j = 0; j <= 6; j++) {
        const q = i * 7 + j;
        v.fromBufferAttribute(P, q).sub(m).multiplyScalar(s).add(m);
        P.setXYZ(q, v.x, v.y, v.z);
      }
    }
    t.computeVertexNormals();
    g.push(t);
  }
  const m = new T.Mesh(mergeGeometries(g)!, flesh());
  m.castShadow = m.receiveShadow = true;
  w.group.add(m);
  return m;
}
/** a knot of root round a spot: strands out over the boards and down into the water */
function knot(w: World, x: number, y: number, z: number, n: number, R: number, seed: number, up = 0) {
  const r = new Rng(seed),
    P: number[][][] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.283 + r.range(-0.3, 0.3),
      l = R * r.range(0.6, 1.15),
      q: number[][] = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5,
        b = a + Math.sin(i * 1.3 + k) * 0.45;
      const px = x + Math.cos(b) * l * t,
        pz = z + Math.sin(b) * l * t;
      q.push([px, y + 0.06 + Math.sin(t * 3.1) * (0.1 + up * 0.5) + (k % 3 === 0 ? up * t : 0) + r.range(-0.03, 0.05), pz]);
    }
    P.push(q);
  }
  return tangle(w, P, 0.085);
}
export interface Dock {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
/** nobody walks about underneath, and a man in the water can haul himself up by the edge */
const skirt = (w: World, x: number, z: number, hx: number, hz: number, y: number, yaw = 0) =>
  w.col.add({ x, z, hx: hx - 0.05, hz: hz - 0.05, y0: y - 3, y1: y - 0.03, sight: false, shot: false, vault: true, tag: 'deck', yaw } as any);
/** treads nailed down a pair of stringers, into the water */
function steps(w: World, x: number, z: number, yaw: number, top = DECK, n = 5) {
  const b = w.b.at(x, 0, z, yaw);
  for (let k = 0; k < n; k++) {
    const y = top - 0.3 * (k + 1),
      q = 0.24 + k * 0.42;
    b.board('planks', 0, y - 0.03, q, 1.5, 0.06, 0.46);
    b.solid(0, q, 1.7, 0.52, y - 0.3, y, { walk: true, solid: false, sight: false, surf: 'wood' });
    const [sx, sz] = rot(yaw, 0, q);
    if (y > -0.7) skirt(w, x + sx, z + sz, 0.8, 0.26, y, yaw);
  }
  for (const s of [-0.62, 0.62]) b.beam('beam', [s, top - 0.12, 0], [s, top - 0.12 - 0.3 * n, 0.24 + n * 0.42], 0.09);
}
/** a plank deck on piles */
function deck(w: World, x0: number, x1: number, z0: number, z1: number, along: 'x' | 'z' = 'x', y = DECK) {
  const b = w.b.at(0, 0, 0);
  b.floor('planks', x0, x1, z0, z1, y, { along });
  const W = x1 - x0,
    D = z1 - z0;
  for (let x = x0 + 0.2; x <= x1 - 0.1; x += Math.max(1.2, (W - 0.4) / Math.max(1, Math.round((W - 0.4) / 2.6))))
    for (let z = z0 + 0.2; z <= z1 - 0.1; z += Math.max(1.2, (D - 0.4) / Math.max(1, Math.round((D - 0.4) / 2.6))))
      b.board('beam', x, y - 1.25, z, 0.16, 2.3, 0.16, { plank: false });
  if (along === 'x') for (const x of [x0 + 0.2, x1 - 0.2]) b.beam('beam', [x, y - 0.12, z0], [x, y - 0.12, z1], 0.13);
  else for (const z of [z0 + 0.2, z1 - 0.2]) b.beam('beam', [x0, y - 0.12, z], [x1, y - 0.12, z], 0.13);
  w.keep((x0 + x1) / 2, (z0 + z1) / 2, W / 2 + 0.4, D / 2 + 0.4);
  skirt(w, (x0 + x1) / 2, (z0 + z1) / 2, W / 2, D / 2, y);
}
/** plank walk laid along a line of points */
function walk(w: World, p: number[][], y = 0.24, gaps: number[] = []) {
  const b = w.b;
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, az] = p[i],
      [bx, bz] = p[i + 1],
      L = Math.hypot(bx - ax, bz - az) + 0.5,
      yaw = Math.atan2(bx - ax, bz - az);
    for (let q = -L / 2; q < L / 2; q += 1.5) {
      const [a, c] = rot(yaw, 0, q);
      w.keep((ax + bx) / 2 + a, (az + bz) / 2 + c, 1, 1);
    }
    b.at((ax + bx) / 2, y, (az + bz) / 2, yaw);
    if (gaps.includes(i)) {
      // this length has gone into the water
      b.floor('planks', -0.95, 0.95, -L / 2, -L / 2 + L * 0.28, 0, { along: 'x', w: 0.24 });
      b.floor('planks', -0.95, 0.95, L / 2 - L * 0.24, L / 2, 0, { along: 'x', w: 0.24 });
      for (let k = 0; k < 5; k++) b.board('planks', -0.6 + k * 0.32, -0.72 - (k % 2) * 0.12, -0.3 + k * 0.2, 0.24, 0.04, 1.9, { rx: 0.14 - k * 0.05, ry: k * 0.5 - 1, rz: 0.1 * (k % 2 ? 1 : -1) });
      const [a0, c0] = rot(yaw, 0, -L / 2 + L * 0.28),
        [a1, c1] = rot(yaw, 0, L / 2 - L * 0.24),
        mx = (ax + bx) / 2,
        mz = (az + bz) / 2;
      const [s0, t0] = rot(yaw, 0, -L * 0.36),
        [s1, t1] = rot(yaw, 0, L * 0.38);
      skirt(w, mx + s0, mz + t0, 0.95, L * 0.14, y, yaw);
      skirt(w, mx + s1, mz + t1, 0.95, L * 0.12, y, yaw);
      steps(w, mx + a0, mz + c0, yaw, y);
      steps(w, mx + a1, mz + c1, yaw + Math.PI, y);
      b.at(mx, y, mz, yaw);
    } else {
      b.floor('planks', -0.95, 0.95, -L / 2, L / 2, 0, { along: 'x', w: 0.24 });
      skirt(w, (ax + bx) / 2, (az + bz) / 2, 0.95, L / 2, y, yaw);
    }
    for (const s of [-0.8, 0.8]) for (let q = -L / 2 + 0.4; q < L / 2; q += 2.2) b.board('beam', s * 1.1, -0.8, q, 0.14, 2.6, 0.14, { plank: false });
  }
}
/** a one-room place on stilts, open at the front */
function hut(w: World, id: string, X: number, Z: number, yaw: number, o: { hx?: number; hz?: number; lit?: boolean; porch?: boolean } = {}) {
  const hx = o.hx ?? 2.4,
    hz = o.hz ?? 2.1,
    y = DECK + 0.02;
  const sw = Math.abs(Math.sin(yaw)) > 0.5;
  w.rain.rooms.push({ x: X, z: Z, hx: sw ? hz : hx, hz: sw ? hx : hz, top: y + 4 });
  w.keep(X, Z, (sw ? hz : hx) + 0.6, (sw ? hx : hz) + 0.6);
  const b = w.b.at(X, y, Z, yaw);
  const g = (t: number) => 1.35 * (1 - Math.abs(t * 2 - 1));
  b.wall('planks', -hx, hx, hz, -0.05, 2.25, [{ a: -0.62, b: 0.62, y0: 0, y1: 2.0 }]);
  b.wall('planks', -hx, hx, -hz, -0.05, 2.25, [{ a: -0.6, b: 0.4, y0: 0.95, y1: 1.6 }]);
  b.wall('planks', -hz, hz, hx, -0.05, 2.25, [], { axis: 'z', gable: g });
  b.wall('planks', -hz, hz, -hx, -0.05, 2.25, [], { axis: 'z', gable: g });
  b.floor('floor', -hx, hx, -hz, hz, 0, { along: 'x' });
  skirt(w, X, Z, sw ? hz : hx, sw ? hx : hz, y);
  b.gable('cane', -hx, hx, -hz, hz, 2.28, 1.35, { ridge: 'x', over: 0.5 });
  for (const x of [-hx, hx]) for (const z of [-hz, hz]) b.post('beam', x, z, -1.9, 2.25, 0.15, false);
  if (o.lit) {
    const [a, c] = rot(yaw, 1.3, hz + 0.35);
    w.lamp(X + a, y + 1.7, Z + c, 7, 9);
  }
  const at = (x: number, z: number, h = 0) => {
    const [a, c] = rot(yaw, x, z);
    return { x: X + a, y: y + h, z: Z + c };
  };
  w.ref['hut_' + id] = { x: X, y, z: Z, yaw, hx, hz, at };
  return at;
}
export function buildBayou(w: World) {
  const b = w.b;
  // --- where they come out of the fence line
  w.ref.start = { x: 2, z: 114 };
  for (const [x, z, s, yaw] of [
    [-5.5, 101, 1.3, 0.5],
    [8, 92, 1.2, 1.9],
    [-14, 78, 1.35, 2.5],
    [4, 60, 1.2, 0.9],
    [15, 71, 1.2, 1.2],
  ])
    w.prop('props', 'log', x, z, { yaw, s, vault: true, walk: true }), w.keep(x, z, 1.4, 1.4);
  camp(w);
  // --- the plank walk; the third length has fallen in
  walk(w, [[3, 49], ...BAYOU_PATHS.walk.slice(1)], 0.26, [1]);
  settlement(w);
  road(w);
  landing(w);
  farBank(w);
  margins(w);
  void b;
}
/** the catchers' fire, on the one dry rise south of the water */
function camp(w: World) {
  const X = -22,
    Z = 66,
    y = w.H(X, Z);
  w.keep(X, Z, 6.5, 6);
  const f = w.bigFire(X, y + 0.05, Z, 0.75, 0.8, 15, 13);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * 6.283;
    w.b.at(X + Math.cos(a) * 0.3, y + 0.06, Z + Math.sin(a) * 0.3, -a).board('beam', 0, 0, 0, 0.7, 0.12, 0.12, { plank: false, rz: 0.12 });
  }
  w.col.add({ kind: 1, x: X, z: Z, r: 0.5, y0: y, y1: y + 0.6, sight: false });
  w.prop('props', 'log', X - 0.4, Z + 2.2, { yaw: 0.1, s: 1.05, vault: true });
  w.prop('props', 'log', X - 2.4, Z - 0.6, { yaw: 1.45, s: 0.95, vault: true });
  w.prop('props', 'crate', X + 3.6, Z - 2.4, { yaw: 0.4 });
  w.prop('props', 'barrel', X + 4.4, Z - 1.5, { col: 'cyl' });
  w.prop('props', 'pot', X + 0.9, Z + 0.7, { s: 1.1, col: false });
  w.prop('works', 'shackles', X + 3.6, Z - 2.4, { y: y + 0.5, col: false });
  // two lean-tos
  for (const [cx, cz, ya] of [
    [X - 4.6, Z + 2.6, 0.9],
    [X - 3.2, Z - 4.4, 2.3],
  ]) {
    const h = w.H(cx, cz),
      b = w.b.at(cx, h, cz, ya);
    for (const s of [-1.3, 1.3]) {
      b.beam('beam', [s, -0.2, 0.9], [s, 1.7, 0.9], 0.09);
      b.beam('beam', [s, 1.65, 0.9], [s, 0.05, -1.3], 0.07);
    }
    b.beam('beam', [-1.4, 1.66, 0.9], [1.4, 1.66, 0.9], 0.08);
    for (let k = 0; k < 7; k++) b.board('cloth', 0, 1.62 - k * 0.235, 0.78 - k * 0.32, 2.7, 0.02, 0.42, { plank: false, rx: -0.63, shade: 0.9 + (k % 3) * 0.12 });
    b.solid(0, -0.35, 2.7, 1.5, 0, 0.9, { sight: false });
    w.keep(cx, cz, 1.8, 1.8);
  }
  w.ref.camp = { x: X, y, z: Z, fire: f };
}
function settlement(w: World) {
  // the long dock, and the arms off it
  deck(w, -0.6, 3.6, -26, 15.5, 'x');
  deck(w, -12.6, -0.6, 2.2, 4.6, 'z');
  deck(w, 3.6, 15.2, 6.6, 9.0, 'z');
  deck(w, 3.6, 21, -9.2, -6.8, 'z');
  deck(w, -10, -0.6, -18.6, -16.2, 'z');
  const net = hut(w, 'net', -12.6, 6.6, Math.PI, { hx: 2.6, hz: 2.0 });
  const boat = hut(w, 'boat', 14.6, 11.2, Math.PI, { hx: 3.0, hz: 2.2, lit: false });
  const home = hut(w, 'home', 12.6, -12.1, 0, { hx: 2.6, hz: 2.4 });
  const last = hut(w, 'last', -10.6, -21, 0, { hx: 2.4, hz: 2.0 });
  for (const [x0, x1, z0, z1] of [
    [-15.4, -9.8, 3.6, 4.6],
    [11.4, 17.8, 8.0, 9.0],
    [9.8, 15.4, -9.8, -8.6],
    [-13.2, -8, -19.2, -18.2],
  ])
    deck(w, x0, x1, z0, z1, 'x', DECK + 0.005);
  steps(w, -0.6, -2, -Q);
  steps(w, 3.6, -3.2, Q);
  steps(w, -6, 2.2, Math.PI);
  steps(w, 18, 6.6, Math.PI);
  // a rail along the open side, broken where something came up
  const b = w.b.at(0, 0, 0);
  for (const [x, z0, z1] of [
    [-0.5, 5.2, 15],
    [-0.5, -15.6, 1.6],
    [3.5, -6.2, 6],
    [3.5, -25, -10],
  ]) {
    for (let z = z0; z < z1; z += 2.4) {
      if (Math.abs(z + 2.6) < 2) continue;
      b.board('beam', x, DECK + 0.45, z, 0.09, 0.95, 0.09, { plank: false });
      if (z + 2.4 < z1 + 0.2 && Math.abs(z + 1.4) > 3) {
        b.beam('beam', [x, DECK + 0.86, z], [x, DECK + 0.86, z + 2.4], 0.06);
        w.col.add({ x, z: z + 1.2, hx: 0.06, hz: 1.2, y0: DECK, y1: DECK + 0.95, sight: false, shot: false, vault: true, tag: 'deck' } as any);
      }
    }
  }
  // what they left
  const P = (h: any, n: string, x: number, z: number, yy = 0, q: any = {}) => {
    const p = h(x, z);
    return w.prop('props', n, p.x, p.z, { y: p.y + yy, ...q });
  };
  P(net, 'barrel', 1.9, -1.3, 0, { col: 'cyl' });
  P(net, 'basket', 0.9, -1.4, 0, { col: false });
  P(net, 'crate', -1.8, -1.2);
  P(home, 'table', 1.3, -1.3, 0, { s: 0.85 });
  P(home, 'stool', 0.4, -0.9, 0, {});
  P(home, 'pot', -1.8, -1.6, 0, { s: 1.2, col: false });
  P(last, 'jug', 1.5, -1.3, 0, { col: false });
  P(last, 'crate', -1.6, -1.2);
  P(boat, 'barrel', 2.4, 1.2, 0, { col: 'cyl' });
  P(boat, 'crate', -2.3, -1.3);
  P(boat, 'wheel', -2.6, 1.2, 0, { col: false });
  // racks of nets, a lamp still burning by nobody's hand
  for (const [x, z] of [
    [-6, 5.2],
    [8.4, 5.9],
  ]) {
    b.at(x, DECK, z);
    for (const s of [-1.4, 1.4]) b.beam('beam', [s, -1.6, 0], [s, 1.9, 0], 0.09);
    b.beam('beam', [-1.6, 1.85, 0], [1.6, 1.85, 0], 0.08);
    for (let k = 0; k < 15; k++) b.beam('cloth', [-1.35 + k * 0.193, 1.84, 0], [-1.35 + k * 0.193 + 0.1 * Math.sin(k), 0.5 + 0.2 * Math.sin(k * 1.7), 0.1 * Math.cos(k)], 0.012);
    for (let k = 0; k < 6; k++) b.beam('cloth', [-1.4, 1.7 - k * 0.2, 0], [1.4, 1.66 - k * 0.21, 0.05], 0.01);
  }
  w.lamp(1.4, DECK + 1.75, 9.2, 6, 9);
  b.at(1.4, DECK, 9.5).beam('beam', [0, 0, 0], [0, 2.1, 0], 0.1);
  w.lamp(1.4, DECK + 1.75, -13.2, 6, 9);
  b.at(1.4, DECK, -13.5).beam('beam', [0, 0, 0], [0, 2.1, 0], 0.1);
  // the boat shed: a sheet-iron stove, a block of iron to beat on
  const s = boat(0.9, -1.3),
    a = boat(-0.45, -0.75);
  b.at(s.x, s.y, s.z);
  b.slab('iron', 0, 0.42, 0, 0.66, 0.6, 0.56, 0.6, 0.9);
  for (const [i, j] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    b.board('iron', i * 0.26, 0.06, j * 0.2, 0.05, 0.14, 0.05, { plank: false });
  b.beam('iron', [0.0, 0.7, -0.22], [0.0, 3.4, -0.3], 0.12);
  w.col.add({ x: s.x, z: s.z, hx: 0.36, hz: 0.31, y0: s.y, y1: s.y + 0.8, sight: false });
  const fire = w.fires.add(s.x, s.y + 0.74, s.z, 0.45, 0.4),
    light = w.lights.add(s.x, s.y + 1.1, s.z + 0.2, 0xff8a40, 11, 9, { flicker: 0.35, prio: 1.6 });
  fire.visible = false;
  const cb = new Builder(new Collision());
  cb.at(s.x, s.y, s.z).board('coal', 0, 0.74, 0, 0.5, 0.04, 0.4, { plank: false });
  const coals = cb.mesh(w.mats);
  coals.visible = false;
  w.group.add(coals);
  light.on = false;
  b.at(a.x, a.y, a.z).slab('beam', 0, 0.27, 0, 0.44, 0.54, 0.4, 1, 1);
  w.col.add({ kind: 1, x: a.x, z: a.z, r: 0.28, y0: a.y, y1: a.y + 0.7, sight: false });
  b.at(a.x, a.y, a.z).slab('iron', 0, 0.62, 0, 0.34, 0.16, 0.22, 0.6, 1.1);
  w.ref.stove = { x: s.x, y: s.y + 0.76, z: s.z, fire, light, coals };
  // somebody's lantern, on the crate: dark until there is a reason
  const q = boat(-2.3, -1.3);
  w.one('props', 'lantern', q.x, q.y + 0.5, q.z, 0.4, 0.5);
  w.ref.shed = w.lights.add(q.x - 0.7, q.y + 1.5, q.z - 0.7, 0xffb060, 10, 9, { flicker: 0.08, prio: 2 });
  w.ref.shed.on = false;
  w.ref.anvil = { x: a.x, y: a.y + 0.7, z: a.z };
  // the Root, up through the boards and over everything
  knot(w, 1.4, DECK, 1.2, 11, 4.2, 11, 0.5);
  knot(w, -6.5, DECK, 3.4, 8, 3.2, 12, 0.3);
  knot(w, 12.4, DECK, -9.4, 9, 3.6, 13, 0.7);
  knot(w, -7.4, DECK, -17.4, 10, 3.8, 14, 0.6);
  knot(w, 2.0, DECK, -20.5, 9, 3.4, 15, 0.4);
  for (const [h, sd] of [
    [home, 1],
    [last, 2],
    [net, 3],
  ] as [any, number][]) {
    const rr = new Rng(90 + sd),
      L: number[][][] = [];
    for (let k = 0; k < 7; k++) {
      const x0 = -2.2 + k * 0.7,
        q: number[][] = [];
      for (let i = 0; i <= 6; i++) {
        const p = h(x0 + Math.sin(i * 0.9 + k) * 0.28, 2.12 + (sd === 1 ? 0.3 : 0.05), -0.9 + i * 0.52);
        q.push([p.x + rr.range(-0.05, 0.05), p.y, p.z]);
      }
      if (k !== 3 && k !== 2) L.push(q);
    }
    tangle(w, L, 0.1);
  }
  for (const [x, z, sc, ya] of [
    [-0.1, 0.4, 0.62, 0.3],
    [-9.7, -16.4, 0.55, 1.2],
    [11.2, -8.6, 0.7, 2.2],
    [3.2, -21.4, 0.6, 0.4],
  ])
    w.prop('works', 'rootmass', x, z, { y: DECK - 0.05, s: sc, yaw: ya, vault: false });
  w.ref.rack = { x: 8.4, z: 5.9 };
}
/** the east road ends here, and so did the wagon */
function road(w: World) {
  const X = 34,
    Z = -17,
    y = w.H(X, Z);
  const g = new T.Group();
  const bb = new Builder(new Collision());
  bb.at(0, 0, 0);
  bb.floor('planks', -1.0, 1.0, -2.1, 2.1, 0.9, { col: false });
  bb.wall('siding', -2.1, 2.1, -1.0, 0.9, 2.75, [{ a: -0.5, b: 0.3, y0: 1.9, y1: 2.25 }], { axis: 'z', col: false } as any);
  bb.wall('siding', -2.1, 2.1, 1.0, 0.9, 2.75, [{ a: -0.5, b: 0.3, y0: 1.9, y1: 2.25 }], { axis: 'z', col: false } as any);
  bb.wall('siding', -1.0, 1.0, 2.1, 0.9, 2.75, [], { col: false } as any);
  for (const x of [-1, 1]) bb.board('beam', x, 1.8, -2.1, 0.1, 1.9, 0.1, { plank: false });
  bb.board('plankd', 0, 2.8, 0, 2.3, 0.08, 4.5);
  for (const x of [-1.0, 1.0]) for (let k = 0; k < 3; k++) bb.board('iron', x * 1.02, 2.08, -0.36 + k * 0.26, 0.03, 0.42, 0.03, { plank: false });
  g.add(bb.mesh(w.mats));
  g.position.set(X, y - 0.1, Z);
  g.rotation.set(0, 0.5, 0.13);
  w.group.add(g);
  for (const [x, z] of [
    [-1.12, 1.35],
    [1.12, 1.35],
    [-1.12, -1.35],
  ]) {
    const [a, c] = rot(0.5, x, z);
    w.prop('props', 'wheel', X + a, Z + c, { y: y - 0.05, yaw: 0.5, col: false, s: 1.05 });
  }
  w.prop('props', 'wheel', X + 3, Z - 2.3, { y: y + 0.08, tilt: Q, col: false, s: 1.05 });
  w.b.at(X, y, Z, 0.5).solid(0, 0.1, 2.2, 4.3, 0, 2.8);
  // its door: slats and a hasp
  const door = new T.Group();
  const db = new Builder(new Collision());
  db.at(0, 0, 0);
  for (let k = 0; k < 5; k++) db.board('plankd', 0.18 + k * 0.38, 0.9, 0, 0.3, 1.75, 0.05);
  db.board('iron', 0.95, 1.2, -0.04, 1.8, 0.09, 0.03, { plank: false });
  db.board('iron', 0.95, 0.5, -0.04, 1.8, 0.09, 0.03, { plank: false });
  door.add(db.mesh(w.mats));
  door.position.set(-0.95, 0.9, -2.16);
  g.add(door);
  const lock = w.one('guns', 'padlock', 0, 0, 0, 0, 1.6);
  lock.removeFromParent();
  lock.position.set(1.5, 1.05, -0.09);
  door.add(lock);
  const [dx, dz] = rot(0.5, 0, -2.9),
    [ix, iz] = rot(0.5, 0, -0.6);
  w.ref.wagon = { x: X, y, z: Z, yaw: 0.5, g, door, lock, at: { x: X + dx, z: Z + dz }, inside: { x: X + ix, z: Z + iz }, open: 0 };
  w.keep(X, Z, 3.4, 3.6);
  w.lamp(X - 2.7, y + 1.5, Z - 3.4, 8, 11);
  w.b.at(X - 2.7, y, Z - 3.6).beam('beam', [0, -0.3, 0], [0, 1.95, 0], 0.09);
  w.prop('props', 'crate', X + 2.7, Z + 3, { yaw: 0.7 });
  w.prop('props', 'crate', X + 3.4, Z + 2.2, { yaw: 0.1, s: 0.9 });
  w.prop('works', 'cage', X - 4.6, Z + 2.8, { yaw: 0.4, s: 0.8 });
  w.prop('props', 'log', X - 5.4, Z - 4.6, { yaw: 0.8, s: 1.1, vault: true });
}
/** a flat raft on a cable, and the windlass that walks it over */
export function raft(w: World) {
  const g = new T.Group(),
    b = new Builder(new Collision()),
    { hx, hz } = FERRY;
  b.at(0, 0, 0);
  b.floor('planks', -hx, hx, -hz, hz, 0, { along: 'x', w: 0.3, col: false });
  for (const x of [-hx + 0.4, 0, hx - 0.4]) b.board('beam', x, -0.26, 0, 0.4, 0.4, hz * 2 + 0.3, { plank: false });
  for (const s of [-1, 1]) {
    for (let z = -hz + 0.2; z <= hz; z += (hz * 2 - 0.4) / 4) b.board('beam', s * (hx - 0.1), 0.5, z, 0.11, 1.0, 0.11, { plank: false });
    b.beam('beam', [s * (hx - 0.1), 0.95, -hz + 0.2], [s * (hx - 0.1), 0.95, hz - 0.2], 0.08);
  }
  // the cable frame, down the upstream side
  for (const z of [-3.6, 3.6]) {
    b.board('beam', -hx + 0.75, 0.95, z, 0.16, 1.9, 0.16, { plank: false });
    b.board('iron', -hx + 0.75, 1.82, z, 0.24, 0.2, 0.2, { plank: false });
  }
  b.board('beam', -hx + 0.75, 0.5, -0.55, 0.14, 1.0, 0.14, { plank: false });
  b.board('beam', -hx + 0.75, 0.5, 0.55, 0.14, 1.0, 0.14, { plank: false });
  g.add(b.mesh(w.mats));
  const drum = new T.Group();
  const d = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 1.0, 12).rotateX(Q), w.mats.bark);
  drum.add(d);
  const wh = new T.Mesh(w.at.works.geo.gear, w.at.works.mat);
  wh.position.z = 0.75;
  drum.add(wh);
  drum.position.set(-hx + 0.75, 1.0, 0);
  g.add(drum);
  // an iron basket of burning pine at the south-east corner
  const br = new Builder(new Collision());
  br.at(0, 0, 0);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 6.283;
    br.board('iron', Math.cos(a) * 0.3, 1.12, Math.sin(a) * 0.3, 0.035, 0.5, 0.035, { plank: false, rz: Math.cos(a) * -0.22, rx: Math.sin(a) * 0.22 });
  }
  br.board('iron', 0, 0.45, 0, 0.09, 0.95, 0.09, { plank: false });
  br.board('coal', 0, 0.98, 0, 0.44, 0.1, 0.44, { plank: false });
  const basket = new T.Group();
  basket.add(br.mesh(w.mats));
  basket.position.set(hx - 0.9, 0, hz - 1.0);
  g.add(basket);
  g.position.set(0, FERRY.y, -49.4 - hz + 0.6);
  w.group.add(g);
  return { g, drum, basket };
}
function landing(w: World) {
  const b = w.b;
  deck(w, -2.2, 2.2, -51.2, -44.5, 'x', 0.16);
  // cable posts either side of the water
  for (const z of [-46.4, -113]) {
    const y = w.H(-4, z);
    b.at(-4, y, z);
    b.board('beam', 0, 1.0, 0, 0.42, 3.2, 0.42, { plank: false });
    b.board('iron', 0, 2.0, 0, 0.5, 0.1, 0.5, { plank: false });
    b.beam('beam', [0, 1.9, 0], [0, -0.2, z > -80 ? 2.2 : -2.2], 0.16);
    w.col.add({ kind: 1, x: -4, z, r: 0.3, y0: y - 1, y1: y + 2.6, sight: false, tag: 'post' } as any);
    w.keep(-4, z, 1.4, 2.6);
  }
  const pts: T.Vector3[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push(new T.Vector3(-4 + 0.05 * Math.sin(i), 1.98 - Math.sin(t * Math.PI) * 0.28, -46.4 - t * 66.6));
  }
  const cable = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, 0.035, 5), w.mats.bark);
  w.group.add(cable);
  w.ref.cable = cable;
  // two heads of the Root have hold of it
  const heads: any[] = [];
  for (const [x, z, s] of [
    [-3.6, -44.6, 0.62],
    [3.4, -41.2, 0.7],
  ]) {
    const y = w.H(x, z);
    const m = w.one('works', 'rootmass', x, y - 0.1, z, x, s);
    // fingers of it, shut round something that glows
    const rr = new Rng(Math.round(x * 10) + 77),
      claw: number[][][] = [];
    for (let k = 0; k < 13; k++) {
      const a = (k / 13) * 6.283 + rr.range(-0.15, 0.15),
        R = s * rr.range(1.35, 2.1),
        q: number[][] = [];
      const top = y + rr.range(1.15, 1.6);
      for (let i = 0; i <= 7; i++) {
        const t = i / 7,
          r1 = R * (1 - t) ** 1.6 + s * 0.62 * Math.sin(t * Math.PI) + 0.05,
          b1 = a + t * 1.5;
        q.push([x + Math.cos(b1) * r1, lerp(y - 0.15, top, t ** 1.3), z + Math.sin(b1) * r1]);
      }
      claw.push(q);
    }
    const fist = tangle(w, claw, 0.15);
    const pod = w.one('works', 'rootpod', x, y + 0.72, z, 0, 3.1);
    const glow = w.lights.add(x, y + 1.5, z + 0.9, 0xff5a30, 7, 7, { flicker: 0.12, prio: 1.4 });
    pod.material = (pod.material as any).clone();
    (pod.material as any).emissive = new T.Color(0.8, 0.09, 0.02);
    const vines = tangle(
      w,
      [0, 1, 2, 3, 4].map((k) => {
        const tx = -4 + 0.05 * k,
          tz = -46.6 - k * 0.5;
        const q: number[][] = [];
        for (let i = 0; i <= 6; i++) {
          const t = i / 6;
          q.push([lerp(x, tx, t) + Math.sin(i + k) * 0.2, lerp(y + 0.3, 1.95, t * t) + 0.1 * Math.sin(i * 2 + k), lerp(z, tz, t) + Math.cos(i * 1.4 + k) * 0.2]);
        }
        return q;
      }),
      0.09,
    );
    const col = w.col.add({ kind: 1, x, z, r: s, y0: y - 0.5, y1: y + 2.1, sight: false, tag: 'roothead' } as any);
    heads.push({ x, y, z, m, pod, vines, fist, glow, col, hp: 5 });
    w.keep(x, z, 1.4, 1.4);
  }
  w.ref.heads = heads;
  w.ref.raft = raft(w);
  w.ref.landing = { x: 0, y: 0.16, z: -46.5 };
  w.lamp(1.95, 1.7, -45.2, 7, 10);
  b.at(1.95, 0.1, -45.4).beam('beam', [0, 0, 0], [0, 2.0, 0], 0.1);
  // mid-channel: the deck as solid ground, switched on only when the raft is there
  const y = FERRY.y;
  const on: any[] = [w.col.add({ x: FERRY.x, z: FERRY.z, hx: FERRY.hx, hz: FERRY.hz, y0: y - 0.6, y1: y + 0.01, walk: true, solid: false, sight: false, surf: 'wood' } as any)];
  const rim = (x: number, z: number, hx: number, hz: number) => on.push(w.col.add({ x, z, hx, hz, y0: y - 1, y1: y + 6, sight: false, shot: false } as any));
  rim(FERRY.x - FERRY.hx - 0.15, FERRY.z, 0.25, FERRY.hz + 0.4);
  rim(FERRY.x + FERRY.hx + 0.15, FERRY.z, 0.25, FERRY.hz + 0.4);
  rim(FERRY.x, FERRY.z - FERRY.hz - 0.15, FERRY.hx + 0.4, 0.25);
  rim(FERRY.x, FERRY.z + FERRY.hz + 0.15, FERRY.hx + 0.4, 0.25);
  on.push(w.col.add({ x: FERRY.x - FERRY.hx + 0.75, z: FERRY.z, hx: 0.24, hz: 0.7, y0: y, y1: y + 1.2, sight: false } as any));
  for (const z of [-3.6, 3.6]) on.push(w.col.add({ kind: 1, x: FERRY.x - FERRY.hx + 0.75, z: FERRY.z + z, r: 0.13, y0: y, y1: y + 1.9, sight: false } as any));
  on.push(w.col.add({ kind: 1, x: FERRY.x + FERRY.hx - 0.9, z: FERRY.z + FERRY.hz - 1.0, r: 0.3, y0: y, y1: y + 1.4, sight: false } as any));
  for (const c of on) c.on = false;
  w.ref.afloat = (v: boolean) => {
    for (const c of on) c.on = v;
    w.nav.bake(FERRY.x - 6, FERRY.z - 7, FERRY.x + 6, FERRY.z + 7);
  };
}
function farBank(w: World) {
  deck(w, -2.2, 2.2, -114, -107.4, 'x', 0.16);
  w.ref.far = { x: 0, z: -118 };
  const X = 5,
    Z = -127,
    y = w.H(X, Z);
  w.keep(X, Z, 4, 4);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * 6.283;
    w.b.at(X + Math.cos(a) * 0.22, y + 0.06, Z + Math.sin(a) * 0.22, -a).board('beam', 0, 0, 0, 0.55, 0.1, 0.1, { plank: false, rz: 0.12 });
  }
  const f = w.bigFire(X, y + 0.05, Z, 0.55, 0.6, 14, 12);
  f.set(false);
  w.prop('props', 'log', X - 0.2, Z + 1.9, { yaw: 0.1, s: 1.0, vault: true });
  w.prop('props', 'log', X - 2, Z - 0.5, { yaw: 1.4, s: 0.95, vault: true });
  w.ref.rest = { x: X, y, z: Z, fire: f };
}
function margins(w: World) {
  const wall = (x: number, z: number, hx: number, hz: number) => w.col.add({ x, z, hx, hz, y0: -6, y1: 12, sight: false, shot: false } as any);
  for (const x of [-46.5, 46.5]) for (let z = -152; z < 130; z += 10) wall(x, z + 5, 0.5, 5.1);
  wall(0, 123, 48, 0.5);
  wall(0, -146, 48, 0.5);
  // the channel's two edges: nobody wades this
  wall(-25.2, -50.4, 23, 0.4);
  wall(25.2, -50.4, 23, 0.4);
  wall(0, -51.6, 3, 0.3);
  wall(0, -107.2, 48, 0.4);
}
