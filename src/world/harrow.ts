import * as T from 'three';
import { World } from './world';
import { WATER, type Land, type PlantTools } from './terrain';
import { dye, lay, loose, sign } from './landing';
import { Rng, distPath, fbm2, lerp, noise2, smooth } from '../core/math';
import type { Builder } from './builder';
/** Chapter eight's ground: Harrow Furnace, a cold-blast ironworks built down the side of a hill in northern Kentucky. The hill, the charging bridge and the casting house are how such places were laid out. The works and everybody in it are invented. He comes to it from the north, so here the way on is +z. */
const Q = Math.PI / 2;
export const HARROW_PATHS: Record<string, number[][]> = {
  ridge: [
    [3, -98],
    [-4, -89],
    [4, -79],
    [-2, -68],
    [0, -56],
    [0, -43],
  ],
  yard: [
    [-10.3, -17],
    [-12, -8],
    [-12, 4],
    [-9, 12],
    [4, 14.4],
    [11, 15],
  ],
  bunk: [
    [-12, -9],
    [-18, -9],
  ],
  cook: [
    [-12, 7],
    [-18, 9],
  ],
  road: [
    [-9, 12],
    [-20, 17],
    [-36, 19],
  ],
};
export const TOP = 8.4;
export const STACK = { x: 0, z: -30 };
export const CAST = { x: 2.5, z: -11, hx: 10.5, hz: 14 };
export const BUNK = { x: -24, z: -9, hx: 6, hz: 4.4 };
export const COOK = { x: -23, z: 9, hx: 4.6, hz: 3.6 };
export const COUNT = { x: 17.5, z: 15, hx: 6, hz: 5 };
/** the brick room under the hill. It stands by itself, a long way south, where nobody can see the outside of it */
export const CELL8 = { x: 0, z: 84, hx: 4.2, hz: 14 };
/** iron runs: from, to, and when the front of it gets there */
export const RUNS: { a: [number, number]; b: [number, number]; t0: number; t1: number }[] = [
  { a: [0, -24.2], b: [0, -5.4], t0: 0, t1: 2.6 },
  { a: [0, -17], b: [-6.4, -17], t0: 1.0, t1: 2.2 },
  { a: [0, -17], b: [5.8, -17], t0: 1.0, t1: 2.2 },
  { a: [0, -9], b: [-6.4, -9], t0: 2.1, t1: 3.3 },
  { a: [0, -9], b: [5.8, -9], t0: 2.1, t1: 3.3 },
];
/** under the great hammer, and under the spout */
export const HELVE = { x: 9.0, z: -13.4 };
export const SPOUT = { x: 9.0, z: -3.6 };
const box = (x: number, z: number, cx: number, cz: number, hx: number, hz: number, f: number) =>
  1 - smooth(0, f, Math.max(Math.abs(x - cx) - hx, Math.abs(z - cz) - hz));
const RACE = [
  [-60, -38],
  [12, -38],
  [17.4, -34],
  [17.6, -20],
  [17.6, -4],
  [22, 1],
  [60, 3],
];
function height(x: number, z: number) {
  const rough = (fbm2(x * 0.2 + 3, z * 0.2 + 2, 3) - 0.5) * 0.24;
  // the works
  let h = 0.06 + rough * box(x, z, 0, 0, 90, 30, 6) * 0.5;
  // the bench above it, and the ridge above that
  const up = TOP - 0.12 + rough * 0.5 + smooth(-68, -98, z) * 6.2 + (fbm2(x * 0.04 + 8, z * 0.04, 3) - 0.5) * 2.4 * smooth(-62, -76, z);
  h = lerp(h, up, smooth(-40.4, -42.4, z + (noise2(x * 0.2, 4) - 0.5) * 0.7 * smooth(2, 6, Math.abs(x))));
  h += smooth(30, 46, Math.abs(x)) * 6 * smooth(-44, -34, z);
  // the hill they dug into
  h += smooth(23, 40, z) * 11;
  h = lerp(h, 0.3, box(x, z, CELL8.x, CELL8.z, 9, 19, 5));
  // water let in at the top, and out past the wheel
  const d = distPath(x, z, RACE).d;
  h = lerp(h, -2.3, 1 - smooth(1.5, 2.9, d));
  return h;
}
function splat(x: number, z: number): [number, number, number, number] {
  const e = (noise2(x * 0.7, z * 0.7) - 0.5) * 1.4,
    p = Math.min(...Object.values(HARROW_PATHS).map((q) => distPath(x, z, q).d));
  // cinders, trodden black, everywhere a barrow has been
  const works = box(x, z, 0, -6, 28, 24, 6) * (0.75 + 0.35 * noise2(x * 0.3, z * 0.3)),
    top = box(x, z, 0, -52, 18, 9, 6) * 0.85;
  const soil = Math.min(1, Math.max(works, top)) * 0.9;
  const mud = Math.max(0, (1 - smooth(1.2, 3, p + e)) * (1 - 0.35 * soil));
  const leaf = Math.max(0, 1 - mud - soil) * smooth(-62, -74, z) * 0.35;
  return [leaf, mud, Math.min(1 - mud, soil), 0.62 + 0.3 * noise2(x * 0.11, z * 0.11)];
}
function trees(o: PlantTools) {
  const { r } = o;
  // two hundred acres a year, for twenty-two years: there is nothing left standing that a man could get his arms round
  for (let n = 0; n < 240; n++) {
    const x = r.range(-54, 54),
      z = r.range(-126, -74);
    if (Math.abs(x) < 27 && z > -101) continue;
    if (o.onPath(x, z) < 6 || !o.clear(x, z, 1.4) || !o.far(x, z, 9)) continue;
    o.place(r.next() < 0.75 ? 'dead' : 'pine', x, z, r.range(0.6, 0.95));
  }
  for (let n = 0; n < 260; n++) {
    const x = r.range(-56, 56),
      z = r.range(26, 60);
    if ((Math.abs(x) < 26 && z < 31) || !o.far(x, z, 6)) continue;
    o.place(r.next() < 0.6 ? 'dead' : 'oak', x, z, r.range(0.75, 1.05));
  }
}
function growth(o: PlantTools) {
  const { r } = o,
    N = Math.round(1700 * o.density);
  for (let n = 0; n < N; n++) {
    const x = r.range(-46, 46),
      z = r.next() < 0.7 ? r.range(-104, -62) : r.range(18, 44);
    if (!o.clear(x, z, 0.35) || o.onPath(x, z) < 1.8) continue;
    const t = r.next();
    o.put(t < 0.55 ? 'weed' : t < 0.9 ? 'grass' : 'shrub', x, z, r.range(0.45, 0.95));
  }
}
export const HARROW: Land = { id: 'harrow', height, splat, paths: HARROW_PATHS, trees, growth, deck: 11.4, vista: 1.45 };

export function buildHarrow(w: World) {
  w.ref.start = { x: 2.6, z: -95.5 };
  stack(w);
  bridge(w);
  bench(w);
  casting(w);
  wheel(w);
  bunk(w);
  cook(w);
  counting(w);
  yard(w);
  cell(w);
  margins(w);
}
/** dressed stone, laid dry and drawn block by block */
function stone(b: Builder, r: Rng, ax: 'x' | 'z', at: number, a0: number, a1: number, y0: number, y1: number, face: number, hole?: (u: number, y: number) => boolean) {
  const h = 0.6;
  for (let y = y0, k = 0; y < y1 - 0.05; y += h, k++) {
    let u = a0 - (k % 2) * 0.45;
    while (u < a1 - 0.02) {
      const L = r.range(0.85, 1.5),
        p = Math.max(a0, u),
        q = Math.min(a1, u + L);
      u += L;
      if (q - p < 0.08) continue;
      const c = (p + q) / 2,
        yy = y + h / 2;
      if (hole?.(c, yy)) continue;
      dye(b, r.range(0.8, 1.12), r.range(-0.02, 0.07));
      const j = r.range(-0.035, 0.05) * face;
      ax === 'x'
        ? b.board('plaster', c, yy, at + j, q - p - 0.015, Math.min(h, y1 - y) - 0.015, 0.5, { plank: false, skip: face > 0 ? '-z' : '+z' })
        : b.board('plaster', at + j, yy, c, 0.5, Math.min(h, y1 - y) - 0.015, q - p - 0.015, { plank: false, skip: face > 0 ? '-x' : '+x' });
    }
  }
  dye(b);
}
/** thirty feet of sandstone with a fire in it that has not been out since 1835 */
function stack(w: World) {
  const { x: X, z: Z } = STACK,
    r = new Rng(8),
    b = w.b.at(X, 0, Z),
    n = 7,
    H = TOP - 0.25;
  w.keep(X, Z, 6, 6);
  for (let k = 0; k < n; k++) {
    const y0 = k === 0 ? -0.6 : (k * H) / n,
      y1 = ((k + 1) * H) / n,
      s = lerp(4.9, 4.25, k / (n - 1));
    const arch = (u: number, y: number) => Math.abs(u) < 1.75 && y < 2.4 + 0.9 * Math.cos((u / 1.75) * 1.4);
    stone(b, r, 'x', s, -s, s, y0, y1, 1, arch);
    stone(b, r, 'x', -s, -s, s, y0, y1, -1);
    stone(b, r, 'z', s, -s, s, y0, y1, 1);
    stone(b, r, 'z', -s, -s, s, y0, y1, -1);
    if (k) b.slab('plaster', 0, y0, 0, s * 2 + 0.42, 0.05, s * 2 + 0.42, 0.4, 0.6);
  }
  // iron straps, keyed at the corners
  for (const y of [2.9, 5.2, 7.3]) {
    const s = lerp(4.9, 4.25, y / H) + 0.36;
    for (const e of [-1, 1]) {
      b.board('iron', 0, y, e * s, s * 2 + 0.3, 0.14, 0.06, { plank: false, shade: 0.8 });
      b.board('iron', e * s, y, 0, 0.06, 0.14, s * 2 + 0.3, { plank: false, shade: 0.8 });
    }
  }
  for (const e of [-1, 1]) b.solid(e * 3.35, 0, 3.4, 10.2, -1, H, { surf: 'brick' });
  b.solid(0, -0.9, 3.4, 8.2, -1, H, { surf: 'brick' });
  b.solid(0, 0, 9.9, 9.9, 3.4, H, { surf: 'brick' });
  // the casting arch: a black throat, the breast of the hearth, and the hole it is let out by
  for (const s of [-1, 1]) b.slab('brick', s * 1.6, 1.5, 4.0, 0.3, 3.2, 1.9, 0.6, 0.5);
  b.slab('brick', 0, 3.1, 4.0, 3.4, 0.4, 1.9, 0.6, 0.4);
  b.slab('brick', 0, 1.6, 3.1, 3.2, 3.4, 0.2, 0.6, 0.35);
  b.slab('plaster', 0, 0.45, 3.9, 2.0, 1.0, 0.8, 0.5, 0.45);
  b.board('glow', 0, 1.18, 3.35, 1.5, 0.42, 0.06, { plank: false });
  const eye = new T.Mesh(new T.BoxGeometry(0.34, 0.26, 0.1), new T.MeshBasicMaterial({ color: new T.Color(3.4, 1.5, 0.4) }));
  eye.position.set(X, 0.32, Z + 4.33);
  w.group.add(eye);
  const glow = w.lights.add(X, 1.5, Z + 5.4, 0xff7a2c, 46, 19, { flicker: 0.16, prio: 3 });
  w.ref.tap8 = { x: X, y: 0.7, z: Z + 5.4, eye, glow };
  // ---- the top of it
  b.at(0, TOP, 0);
  b.floor('plankd', -5.4, 5.4, -35.8, -25.0, 0, { along: 'x', w: 0.34, col: false });
  b.solid(0, -30.4, 10.8, 10.8, -0.3, 0, { walk: true, solid: false, sight: false, surf: 'wood' });
  for (const s of [-1, 1]) for (const z of [-34.8, -30.4, -26]) b.beam('beam', [s * 4.3, -2.2, z], [s * 5.3, -0.1, z], 0.2);
  // the tunnel head: a stone ring to lean the barrow on, and the fire
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * 6.283;
    dye(b, r.range(0.6, 0.85), 0.06);
    b.board('plaster', X + Math.cos(a) * 1.45, 0.42, Z + Math.sin(a) * 1.45, 0.5, 0.9, 0.62, { plank: false, ry: -a });
  }
  dye(b);
  b.board('iron', X, 0.9, Z - 1.55, 1.9, 0.08, 0.5, { plank: false });
  w.col.add({ kind: 1, x: X, z: Z, r: 1.8, y0: TOP - 0.4, y1: TOP + 0.95, sight: false } as any);
  const pit = new T.Mesh(new T.CircleGeometry(1.3, 24).rotateX(-Q), new T.MeshBasicMaterial({ color: new T.Color(2.6, 0.95, 0.2) }));
  pit.position.set(X, TOP + 0.5, Z);
  w.group.add(pit);
  w.ref.throat = w.bigFire(X, TOP + 0.45, Z, 2.5, 3.8, 46, 24);
  w.halo(X, TOP + 2.4, Z, 7.5, 0.55, w.ref.throat.s);
  w.ref.top8 = { x: X, y: TOP, z: Z };
  // rails, but for the bridge and the gallery
  const rail = (x0: number, z0: number, x1: number, z1: number, y = TOP) => {
    const L = Math.hypot(x1 - x0, z1 - z0),
      m = Math.max(1, Math.round(L / 1.9)),
      along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    b.at(0, y, 0);
    for (let k = 0; k <= m; k++) b.board('beam', lerp(x0, x1, k / m), 0.55, lerp(z0, z1, k / m), 0.12, 1.15, 0.12, { plank: false });
    for (const h of [0.55, 1.06]) b.board('beam', (x0 + x1) / 2, h, (z0 + z1) / 2, along ? L : 0.08, 0.1, along ? 0.08 : L, { plank: false });
    b.solid((x0 + x1) / 2, (z0 + z1) / 2, along ? L : 0.16, along ? 0.16 : L, -0.4, 1.5, { sight: false, shot: false });
  };
  rail(-5.3, -35.7, -1.8, -35.7);
  rail(1.8, -35.7, 5.3, -35.7);
  rail(5.3, -35.7, 5.3, -25.1);
  rail(-5.3, -25.1, 5.3, -25.1);
  rail(-5.3, -35.7, -5.3, -31.4);
  rail(-5.3, -29.2, -5.3, -25.1);
  // ---- the gallery, and the long stair down
  b.at(0, TOP, 0);
  b.floor('plankd', -11.6, -5.4, -31.3, -29.3, 0, { along: 'z', w: 0.3, col: false });
  b.solid(-8.5, -30.3, 6.4, 2, -0.3, 0, { walk: true, solid: false, sight: false, surf: 'wood' });
  rail(-11.5, -31.2, -5.4, -31.2);
  rail(-9.4, -29.3, -5.4, -29.3);
  rail(-11.5, -31.2, -11.5, -29.3);
  const S = 32,
    run = 11.6;
  b.at(0, 0, 0);
  for (let k = 0; k < S; k++) {
    const y = TOP - ((k + 1) * TOP) / (S + 0),
      z = -29.3 + ((k + 0.5) * run) / S;
    b.board('plankd', -10.5, y - 0.04, z, 1.9, 0.07, run / S + 0.05, { plank: false });
    b.solid(-10.5, z, 2, run / S + 0.02, y - 0.35, y, { walk: true, solid: false, sight: false, surf: 'wood' });
    if (y > 1.0) b.solid(-10.5, z, 2, run / S + 0.02, -0.6, y - 0.5, { sight: false });
  }
  for (const s of [-1, 1]) {
    b.beam('beam', [-10.5 + s * 1.0, TOP - 0.25, -29.3], [-10.5 + s * 1.0, -0.2, -29.3 + run], 0.26);
    b.beam('beam', [-10.5 + s * 1.0, TOP + 0.95, -29.3], [-10.5 + s * 1.0, 0.95, -29.3 + run], 0.09);
    for (let k = 0; k <= 6; k++) {
      const t = k / 6,
        y = TOP * (1 - t),
        z = -29.3 + run * t;
      b.board('beam', -10.5 + s * 1.0, (y + 0.95 - 0.4) / 2 + (y > 0.4 ? 0 : 0.1), z, 0.16, y + 1.35, 0.16, { plank: false });
    }
    for (let k = 0; k < 8; k++) {
      const y = TOP * (1 - (k + 0.5) / 8);
      b.solid(-10.5 + s * 1.08, -29.3 + ((k + 0.5) * run) / 8, 0.14, run / 8, y - 1.6, y + 1.7, { sight: false, shot: false });
    }
  }
  w.torch(-9.2, TOP + 1.9, -31.0, { post: true, power: 13 });
  w.torch(4.7, TOP + 1.9, -35.2, { post: true, power: 13 });
}
/** a roof of rolled sheets, which they had plenty of */
function tin(b: Builder, r: Rng, x0: number, x1: number, z0: number, z1: number, y: number, rise: number, ridge: 'x' | 'z', gap = 0) {
  const rz = ridge === 'z',
    half = (rz ? x1 - x0 : z1 - z0) / 2,
    mid = rz ? (x0 + x1) / 2 : (z0 + z1) / 2,
    ang = Math.atan2(rise, half),
    sl = (half + 0.5) / Math.cos(ang),
    rows = Math.max(1, Math.round(sl / 2.6)),
    a0 = (rz ? z0 : x0) - 0.4,
    a1 = (rz ? z1 : x1) + 0.4,
    m = Math.round((a1 - a0) / 1.3);
  for (const s of [-1, 1]) {
    for (let k = 0; k < rows; k++) {
      const d = ((k + 0.5) / rows) * sl;
      if (d * Math.cos(ang) < gap) continue;
      const off = d * Math.cos(ang),
        yy = y + rise - d * Math.sin(ang) + 0.1;
      for (let j = 0; j < m; j++) {
        const c = a0 + ((j + 0.5) / m) * (a1 - a0),
          rust = r.next();
        dye(b, r.range(0.55, 0.95), rust < 0.3 ? 0.28 : 0.04);
        rz
          ? b.board('tin', mid + s * off, yy + r.range(0, 0.02), c, sl / rows + 0.1, 0.03, (a1 - a0) / m - 0.02, { rz: -s * ang, plank: false })
          : b.board('tin', c, yy + r.range(0, 0.02), mid + s * off, (a1 - a0) / m - 0.02, 0.03, sl / rows + 0.1, { rx: s * ang, plank: false });
      }
    }
    dye(b);
    for (let q = a0 + 0.4; q < a1; q += 2.4) {
      const A = [mid + s * gap, y + rise - gap * Math.tan(ang), q],
        B = [mid + s * (half + 0.4), y + rise - (half + 0.4) * Math.tan(ang), q];
      rz ? b.beam('beam', A, B, 0.14) : b.beam('beam', [A[2], A[1], A[0]], [B[2], B[1], B[0]], 0.14);
    }
  }
}
/** covered, so that rain would not get at the charge */
function bridge(w: World) {
  const b = w.b.at(0, TOP, 0),
    r = new Rng(21),
    z0 = -43.2,
    z1 = -35.7;
  w.keep(0, -39, 2.4, 5);
  b.floor('plankd', -1.7, 1.7, z0, z1, 0, { along: 'x', w: 0.32, col: false });
  b.solid(0, (z0 + z1) / 2, 3.4, z1 - z0, -0.35, 0, { walk: true, solid: false, sight: false, surf: 'wood' });
  for (const s of [-1, 1]) {
    b.wall('planks', z0, z1, s * 1.72, 0, 1.15, [], { axis: 'z', w: 0.26, col: false });
    b.solid(s * 1.74, (z0 + z1) / 2, 0.14, z1 - z0, -0.4, 2.6, { sight: false, shot: false });
    for (let z = z0; z <= z1 + 0.1; z += 1.86) b.board('beam', s * 1.72, 1.35, z, 0.16, 2.8, 0.16, { plank: false });
    b.beam('beam', [s * 1.72, 2.7, z0], [s * 1.72, 2.7, z1], 0.16);
    b.board('iron', s * 0.62, 0.03, (z0 + z1) / 2 + 2, 0.07, 0.06, z1 - z0 + 5, { plank: false });
    // trestles, down into the race
    for (const z of [-41.2, -38.4, -36]) b.beam('beam', [s * 1.4, -0.3, z], [s * 2.6, -10.4, z], 0.3);
  }
  for (const z of [-41.2, -38.4, -36]) for (const y of [-3.4, -6.8]) b.beam('beam', [-2, y, z], [2, y, z], 0.2);
  tin(b, r, -2, 2, z0, z1, 2.7, 0.9, 'z');
  w.lamp(0, TOP + 2.0, -39.4, 9, 9);
}
/** the charging bench: charcoal, ore and limestone, and where the charge is weighed */
function bench(w: World) {
  const r = new Rng(33),
    X = -11.5,
    Z = -53,
    hx = 5.2,
    hz = 6,
    y = w.H(X + 3, Z) + 0.1,
    b = w.b.at(X, y, Z);
  w.keep(X, Z, hx + 1, hz + 1);
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + 5.4 });
  dye(b, 0.62, 0.02);
  b.wall('plankd', -hz, hz, -hx, -0.6, 3.6, [], { axis: 'z', w: 0.34 });
  b.wall('plankd', -hz, hz, hx, -0.6, 3.6, [{ a: -1.7, b: 1.7, y0: 0, y1: 2.9 }], { axis: 'z', w: 0.34 });
  for (const s of [-1, 1])
    b.wall('plankd', -hx, hx, s * hz, -0.6, 3.6, [], { w: 0.34, gable: (t: number) => 2 * (1 - Math.abs(t * 2 - 1)) });
  dye(b);
  tin(b, r, -hx, hx, -hz, hz, 3.6, 2, 'z');
  heap(w, X - 2.4, y, Z - 2.6, 2.6, 1.7, 0.2, 41);
  heap(w, X - 2.6, y, Z + 2.8, 2.3, 1.5, 0.2, 42);
  w.lamp(X + 3.6, y + 2.2, Z + 5.7, 10, 10);
  w.ref.coal8 = { x: X + 1.5, y, z: Z };
  // ore, red as a cut; and lime
  heap(w, 11.4, w.H(11.4, -55), -55, 3.4, 2.1, 0.7, 43, 0.3);
  heap(w, 13, w.H(13, -48.4), -48.4, 2.4, 1.4, 1.5, 44, 0.05);
  w.cover.push({ x: 11.4, z: -55, r: 3.8 }, { x: 13, z: -48.4, r: 2.8 });
  // the scale house, open on two sides
  const q = w.b.at(4.4, w.H(4.4, -47.4), -47.4);
  for (const x of [-1, 1]) for (const z of [-1, 1]) q.post('beam', x * 1.3, z * 1.1, 0, 2.6, 0.16);
  tin(q, r, -1.4, 1.4, -1.3, 1.3, 2.6, 0.7, 'x');
  q.board('iron', 0, 0.6, 0, 1.2, 0.08, 0.9, { plank: false });
  q.board('beam', 0, 0.3, 0, 0.3, 0.6, 0.3, { plank: false });
  q.solid(0, 0, 1.2, 0.9, 0, 0.66, { sight: false });
  w.ref.scale8 = { x: 4.4, y: w.H(4.4, -47.4) + 1, z: -47.4 };
  w.torch(-3.4, w.H(-3.4, -44.4) + 1.95, -44.4, { post: true, power: 14 });
  w.torch(5.8, w.H(5.8, -58) + 1.95, -58, { post: true, power: 13 });
  // cordwood, stacked by the hundred
  for (const [x, z, yw] of [
    [18.5, -61, 0.1],
    [-18.5, -64, -0.15],
    [7.5, -66, 1.3],
    [-7.5, -64.6, 0.3],
  ])
    cords(w, x, z, yw, r);
  // ---- charcoal burning: turf and ash over thirty cords of wood, let to smoulder a fortnight
  w.ref.pits8 = [];
  for (const [x, z, s] of [
    [-11, -83, 3.3],
    [11.5, -80, 3.6],
    [-12.5, -72.5, 2.9],
  ]) {
    const h = w.H(x, z);
    w.keep(x, z, s + 0.4, s + 0.4);
    const g = new T.SphereGeometry(s, 22, 9, 0, 6.2832, 0, Q),
      P = g.attributes.position as T.BufferAttribute;
    for (let i = 0; i < P.count; i++) {
      const k = 1 + (noise2(P.getX(i) * 1.6 + x, P.getZ(i) * 1.6 + P.getY(i)) - 0.5) * 0.16;
      P.setXYZ(i, P.getX(i) * k, P.getY(i) * k * 0.72 - 0.1, P.getZ(i) * k);
    }
    g.computeVertexNormals();
    const col = new Float32Array(P.count * 3).fill(0.5);
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    const m = new T.Mesh(g, w.mats.dirtfloor);
    m.position.set(x, h, z);
    m.castShadow = m.receiveShadow = true;
    w.group.add(m);
    w.col.add({ kind: 1, x, z, r: s * 0.96, y0: h - 1, y1: h + s * 0.7 } as any);
    w.cover.push({ x, z, r: s + 0.7 });
    // the vents, round the foot
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9 + x,
        px = x + Math.cos(a) * s * 0.98,
        pz = z + Math.sin(a) * s * 0.98,
        v = new T.Mesh(new T.BoxGeometry(0.34, 0.2, 0.34), new T.MeshBasicMaterial({ color: new T.Color(2.4, 0.8, 0.16) }));
      v.position.set(px, w.H(px, pz) + 0.14, pz);
      v.rotation.y = -a;
      w.group.add(v);
    }
    const src = w.lights.add(x, h + 1.2, z, 0xff6a22, 13, s + 6, { flicker: 0.2 });
    w.burn.push({ x, y: h + s * 0.72, z, r: 0.7, k: 1.3, src });
    w.ref.pits8.push({ x, z, r: s });
  }
  // the collier's hut: poles and sod, and room for one man to be woken every two hours
  const hx0 = 5.6,
    hz0 = -89.4,
    hy = w.H(hx0, hz0),
    c = w.b.at(hx0, hy, hz0);
  w.keep(hx0, hz0, 2.4, 2.4);
  for (let k = 0; k < 15; k++) {
    const a = (k / 15) * 6.283 + 0.2;
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < 0.5) continue;
    dye(c, r.range(0.6, 0.9), 0.08);
    c.beam('bark', [Math.cos(a) * 1.9, -0.1, Math.sin(a) * 1.9], [Math.cos(a) * 0.12, 3.1, Math.sin(a) * 0.12], 0.3);
  }
  dye(c);
  w.col.add({ kind: 1, x: hx0 + 0.5, z: hz0, r: 1.5, y0: hy, y1: hy + 2.6 } as any);
  w.lamp(hx0 - 1.9, hy + 0.1, hz0 + 1.1, 9, 9);
  w.prop('props', 'stump', hx0 - 2.7, hz0 + 0.4, { s: 0.9 });
  w.ref.hut8 = { x: hx0 - 2.4, y: hy, z: hz0 };
  // stumps, as far as anybody can see
  for (let n = 0; n < 150; n++) {
    const x = r.range(-30, 30),
      z = r.range(-100, -62);
    if (!w.isClear(x, z, 0.9) || Math.min(...Object.values(HARROW_PATHS).map((q) => distPath(x, z, q).d)) < 1.9) continue;
    w.prop('props', 'stump', x, z, { y: w.H(x, z) - 0.06, yaw: r.range(0, 6), s: r.range(0.55, 1.15), col: r.next() < 0.6 ? 'cyl' : false });
    w.keep(x, z, 0.5, 0.5);
  }
}
/** a pile of something, with the shape a shovel leaves */
function heap(w: World, x: number, y: number, z: number, r0: number, h: number, tint: number, seed: number, warm = 0) {
  const r = new Rng(seed),
    b = w.b.at(x, y, z);
  w.keep(x, z, r0, r0);
  for (let k = 0; k < 64; k++) {
    const a = r.range(0, 6.28),
      q = Math.sqrt(r.next()),
      s = r.range(0.42, 0.75);
    dye(b, tint * r.range(0.75, 1.25), warm);
    b.board('ash', Math.cos(a) * q * r0, h * (1 - q) * r.range(0.72, 1) + 0.05, Math.sin(a) * q * r0, s, s * 0.8, s * 0.9, { plank: false, ry: a * 3, rx: q * 0.9, rz: r.range(-0.5, 0.5) });
  }
  dye(b);
  const c = b.world(0, 0, 0);
  w.col.add({ kind: 1, x: c.x, z: c.z, r: r0 * 0.9, y0: y - 0.5, y1: y + h * 0.8, sight: h > 1.6 } as any);
}
function cords(w: World, x: number, z: number, yaw: number, r: Rng) {
  const y = Math.min(w.H(x, z), w.H(x + 1.4, z), w.H(x - 1.4, z)),
    b = w.b.at(x, y, z, yaw);
  w.keep(x, z, 2, 2);
  for (let k = 0; k < 6; k++)
    for (let j = 0; j < 9; j++) {
      dye(b, r.range(0.65, 1.1), r.range(0, 0.14));
      b.board('bark', -1.62 + j * 0.4 + (k % 2) * 0.12, 0.13 + k * 0.26, 0, 0.35, 0.27, 1.25, { plank: false, rz: r.range(-0.3, 0.3) });
    }
  dye(b);
  b.solid(0, 0, 3.6, 1.25, -0.4, 1.6, {});
  w.cover.push({ x, z, r: 2.3 });
}
/** pigs: what comes out of the sand, broken off the sow and stacked */
export function pigs(w: World, x: number, z: number, yaw: number, n = 5, y = w.H(x, z)) {
  const b = w.b.at(x, y, z, yaw),
    r = new Rng(Math.round(x * 7 + z * 3 + 90));
  w.keep(x, z, 1.3, 1);
  for (let k = 0; k < n; k++)
    for (let j = 0; j < 5; j++) {
      dye(b, r.range(0.9, 1.4), 0.03);
      k % 2
        ? b.board('iron', 0, 0.1 + k * 0.19, -0.46 + j * 0.23, 1.5, 0.17, 0.19, { plank: false })
        : b.board('iron', -0.6 + j * 0.3, 0.1 + k * 0.19, 0, 0.2, 0.17, 1.2, { plank: false });
    }
  dye(b);
  b.solid(0, 0, 1.55, 1.2, -0.3, 0.05 + n * 0.19, { sight: false, vault: n < 6, surf: 'iron' });
  w.cover.push({ x, z, r: 1.5 });
}
/** the casting house: sand on the floor, and everything in it that can kill you */
function casting(w: World) {
  const { x: X, z: Z, hx, hz } = CAST,
    b = w.b.at(X, 0.04, Z),
    r = new Rng(5),
    H = 5.6,
    rise = 3.6;
  w.keep(X, Z, hx + 1, hz + 1);
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: H + 2 });
  dye(b, 0.78, 0.05);
  const slots = (a: number, c: number, o: any[]) => {
    for (let q = a; q < c; q += 3.1) if (!o.some((e) => q > e.a - 1.2 && q < e.b + 0.2)) o.push({ a: q, b: q + 1.0, y0: 2.7, y1: 4.1 });
    return o;
  };
  const west = slots(-13, 13, [{ a: -1.6, b: 1.2, y0: 0, y1: 3.2 }]),
    south = slots(-9.6, 9, [{ a: -1.8, b: 1.8, y0: 0, y1: 3.4 }]);
  b.wall('plankd', -hz, hz, -hx, -0.5, H, west, { axis: 'z', w: 0.42 });
  b.wall('plankd', -hz, hz, hx, -0.5, H, slots(-6, 13, [{ a: -4.6, b: -0.2, y0: 0.6, y1: 3 }]), { axis: 'z', w: 0.42 });
  b.wall('plankd', -hx, hx, hz, -0.5, H, south, { w: 0.42, gable: (t: number) => rise * (1 - Math.abs(t * 2 - 1)) });
  for (const [a, c] of [
    [-hx, -7.3],
    [2.3, hx],
  ])
    b.wall('plankd', a, c, -hz, -0.5, H, [], { w: 0.42 });
  dye(b);
  tin(b, r, -hx, hx, -hz, hz, H, rise, 'z', 1.7);
  // the louvre, for the heat to go out by
  for (const s of [-1, 1]) b.wall('plankd', -hz, hz, s * 1.7, H + 2.7, H + 3.7, [], { axis: 'z', w: 0.5, col: false });
  const l = w.b.at(X, H + 3.7, Z);
  tin(l, r, -2.1, 2.1, -hz, hz, 0, 0.8, 'z');
  b.at(X, 0.04, Z);
  b.slab('dirtfloor', 0, -0.02, 0, hx * 2, 0.06, hz * 2, 0.35, 0.72);
  b.solid(0, 0, hx * 2, hz * 2, -0.5, 0.02, { walk: true, solid: false, sight: false, surf: 'dirt' });
  // four posts a man could hide behind, and a bigger thing could run into
  w.ref.posts8 = [];
  for (const [x, z] of [
    [-4.6, -13],
    [6.2, -19.6],
    [-4.6, -4],
    [5.2, -4.2],
  ]) {
    b.at(0, 0, 0);
    b.board('beam', x, H / 2 + 0.6, z, 0.46, H + 1.4, 0.46, { plank: false });
    for (const s of [-1, 1]) b.beam('beam', [x, H - 0.8, z], [x, H + 0.4, z + s * 1.5], 0.2);
    b.board('iron', x, 0.6, z, 0.52, 0.12, 0.52, { plank: false });
    b.solid(x, z, 0.5, 0.5, 0, H, { surf: 'wood' });
    w.ref.posts8.push({ x, z });
    w.cover.push({ x, z, r: 1.1 });
  }
  b.at(0, 0, 0);
  for (const z of [-22, -15.5, -9, -2.5]) b.beam('beam', [X - hx, H - 0.1, z], [X + hx, H - 0.1, z], 0.26);
  // ---- the sand, and the beds pressed in it
  const bed = (a: number[], c: number[], wd = 0.42) => {
    const along = a[0] === c[0],
      L = along ? Math.abs(c[1] - a[1]) : Math.abs(c[0] - a[0]);
    dye(b, 0.42, 0.12);
    b.board('dirtfloor', (a[0] + c[0]) / 2, 0.075, (a[1] + c[1]) / 2, along ? wd : L, 0.03, along ? L : wd, { plank: false });
    dye(b, 1.25, 0.14);
    for (const s of [-1, 1])
      b.board('dirtfloor', (a[0] + c[0]) / 2 + (along ? s * (wd / 2 + 0.08) : 0), 0.1, (a[1] + c[1]) / 2 + (along ? 0 : s * (wd / 2 + 0.08)), along ? 0.16 : L, 0.1, along ? L : 0.16, { plank: false });
    dye(b);
  };
  for (const q of RUNS) bed(q.a, q.b);
  // rows of short moulds off the cross runs: the sow, and her pigs
  for (const z0 of [-17, -9])
    for (const s of [-1, 1])
      for (let k = 0; k < 7; k++) {
        const x = s * (1.2 + k * 0.72);
        if (Math.abs(x) > 5.7) continue;
        dye(b, 0.5, 0.12);
        b.board('dirtfloor', x, 0.07, z0 + 1.05, 0.3, 0.03, 1.5, { plank: false });
        if (r.next() < 0.45) {
          dye(b, 1.15, 0.02);
          b.board('iron', x, 0.1, z0 + 1.05, 0.22, 0.08, 1.4, { plank: false });
        }
      }
  dye(b);
  // the iron itself, when it runs
  const hot = new T.MeshBasicMaterial({ color: new T.Color(3.6, 1.55, 0.35) }),
    strips = RUNS.map((q) => {
      const m = new T.Mesh(new T.BoxGeometry(1, 0.05, 1), hot.clone());
      m.visible = false;
      w.group.add(m);
      return m;
    }),
    glows = [
      [0, -20],
      [0, -12],
      [-4, -17],
      [3.4, -9],
    ].map(([x, z]) => w.lights.add(x, 0.9, z, 0xff8a30, 0, 9, { flicker: 0.12, prio: 3 }));
  w.ref.iron8 = {
    strips,
    glows,
    /** t: seconds since it was let go; k: how bright, 0 to 1 */
    set(t: number, k: number) {
      RUNS.forEach((q, i) => {
        const f = smooth(0, 1, (t - q.t0) / (q.t1 - q.t0)),
          m = strips[i];
        m.visible = k > 0.02 && f > 0.01;
        if (!m.visible) return;
        const ex = lerp(q.a[0], q.b[0], f),
          ez = lerp(q.a[1], q.b[1], f),
          al = q.a[0] === q.b[0];
        m.position.set((q.a[0] + ex) / 2, 0.11, (q.a[1] + ez) / 2);
        m.scale.set(al ? 0.4 : Math.abs(ex - q.a[0]) + 0.02, 1, al ? Math.abs(ez - q.a[1]) + 0.02 : 0.4);
        (m.material as T.MeshBasicMaterial).color.setRGB(0.25 + 3.4 * k, 0.03 + 1.55 * k * k, 0.02 + 0.4 * k * k * k);
      });
      glows.forEach((s, i) => (s.power = 17 * k * smooth(0, 1, t - [0.3, 1.2, 1.7, 2.8][i])));
    },
  };
  // ---- the smith's hearth, in the south-west corner
  const fx = -5.9,
    fz = 0.6;
  b.at(fx, 0.04, fz);
  b.slab('brick', 0, 0.42, 0, 1.5, 0.84, 1.5, 0.8, 0.8);
  b.slab('brick', -0.5, 1.7, 0, 0.5, 1.8, 1.5, 0.8, 0.7);
  b.slab('brick', -0.6, 4.2, 0, 0.9, 3.6, 1.0, 0.8, 0.6);
  b.board('coal', 0.2, 0.87, 0, 0.9, 0.1, 1.1, { plank: false });
  b.solid(0, 0, 1.5, 1.5, 0, 0.9, { sight: false });
  b.solid(-0.5, 0, 0.6, 1.5, 0, 5, {});
  w.prop('works', 'bellows', fx - 0.1, fz - 1.75, { y: 0.04, yaw: 0, s: 0.9 });
  w.prop('works', 'anvil', fx + 1.9, fz - 0.4, { y: 0.04, yaw: 0.5, s: 1.0 });
  const fl = w.lights.add(fx + 0.4, 1.5, fz, 0xff7a30, 15, 8, { flicker: 0.2 });
  w.burn.push({ x: fx + 0.2, y: 1, z: fz, r: 0.3, k: 0.7, src: fl });
  w.ref.forge8 = { x: fx + 1.0, y: 1.0, z: fz };
  w.ref.anvil8 = { x: fx + 1.9, y: 0.9, z: fz - 0.4 };
  helve(w);
  spout(w);
  // the two big doors, on rollers. Shut, they are dropped on their pins from outside
  const leaf = (x: number, z: number, wd: number, along: 'x' | 'z') => {
    const g = loose(
      w,
      (q) => {
        const n = Math.round(wd / 0.36);
        for (let k = 0; k < n; k++) {
          const u = -wd / 2 + ((k + 0.5) * wd) / n;
          along === 'x' ? q.board('plankd', u, 1.65, 0, wd / n - 0.02, 3.3, 0.09) : q.board('plankd', 0, 1.65, u, 0.09, 3.3, wd / n - 0.02);
        }
        for (const h of [0.5, 1.7, 2.9]) along === 'x' ? q.board('iron', 0, h, 0.07, wd, 0.13, 0.04, { plank: false }) : q.board('iron', 0.07, h, 0, 0.04, 0.13, wd, { plank: false });
      },
      x,
      0.05,
      z,
    );
    const col = w.col.add(along === 'x' ? ({ x, z, hx: wd / 2, hz: 0.14, y0: -0.5, y1: 3.6 } as any) : ({ x, z, hx: 0.14, hz: wd / 2, y0: -0.5, y1: 3.6 } as any));
    return { g, col, x, z, wd, along };
  };
  const L = [leaf(X, Z + hz + 0.32, 4.0, 'x'), leaf(X - hx - 0.32, Z - 0.2, 3.2, 'z')];
  w.ref.shut8 = {
    set(k: number) {
      for (const d of L) {
        d.col.on = k > 0.5;
        d.g.position.set(d.x + (d.along === 'x' ? (1 - k) * (d.wd + 0.1) : 0), 0.05, d.z + (d.along === 'z' ? (1 - k) * (d.wd + 0.1) : 0));
        w.nav?.bake(d.x - 2.6, d.z - 2.6, d.x + 2.6, d.z + 2.6);
      }
    },
  };
  w.ref.shut8.set(0);
  for (const [x, z, y, n] of [
    [11.4, -21.4, 0.1, 7],
    [-6.6, -21.6, 0, 6],
    [11.6, -8.4, 0, 5],
  ] as number[][])
    pigs(w, x, z, y, n, 0.05);
  w.prop('props', 'bucket', 1.9, -22.6, { y: 0.05, s: 1.1, col: false });
  w.prop('props', 'bucket', -3.2, -2.4, { y: 0.05, s: 1.1, col: false });
  w.torch(-7.6, 2.1, -20.4, { power: 17 });
  w.torch(12.6, 2.1, -1.0, { power: 17 });
  w.torch(12.6, 2.1, -22.6, { power: 17 });
  w.torch(-7.6, 2.1, -8.4, { power: 15 });
  w.lamp(-4.2, 2.2, -12.6, 13, 11);
  w.lamp(5.6, 2.2, -4.0, 13, 11);
  w.lamp(HELVE.x + 2.3, 2.2, HELVE.z - 1.1, 13, 10);
}
/** four hundredweight on the end of a tree, lifted by water and let fall */
function helve(w: World) {
  const { x: X, z: Z } = HELVE,
    b = w.b.at(X, 0.04, Z);
  // the anvil, sunk to its waist
  b.board('iron', 0, 0.16, 0, 1.5, 0.36, 1.5, { plank: false, shade: 0.9 });
  b.board('iron', 0, 0.42, 0, 0.95, 0.24, 0.95, { plank: false, shade: 1.5 });
  b.solid(0, 0, 1.4, 1.4, -0.3, 0.36, { walk: true, solid: false, sight: false, surf: 'iron' });
  // the two standards it swings between
  for (const s of [-1, 1]) {
    b.board('beam', 2.5, 1.35, s * 0.62, 0.42, 2.8, 0.34, { plank: false });
    b.beam('beam', [3.4, 0, s * 0.62], [2.6, 2.3, s * 0.62], 0.24);
    b.solid(2.6, s * 0.62, 0.6, 0.4, 0, 2.7, { sight: false });
  }
  b.solid(3.1, 0, 1.6, 1.5, 0, 1.6, { sight: false });
  const g = loose(
    w,
    (q) => {
      q.board('beam', -0.9, 0, 0, 4.4, 0.42, 0.42, { plank: false });
      for (const x of [-0.6, 0.4]) q.board('iron', x, 0, 0, 0.12, 0.48, 0.48, { plank: false });
      q.board('iron', -2.5, -0.12, 0, 0.85, 1.0, 0.8, { plank: false, shade: 1.25 });
      q.board('iron', -2.5, -0.72, 0, 0.62, 0.3, 0.6, { plank: false, shade: 1.6 });
      q.board('iron', 0, 0, 0, 0.26, 0.26, 1.5, { plank: false });
    },
    X + 2.5,
    2.2,
    Z,
  );
  // the cam wheel that lifts the tail of it
  const cam = loose(
    w,
    (q) => {
      q.board('beam', 0, 0, 0, 0.6, 0.6, 1.0, { plank: false });
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + 0.4;
        q.board('iron', Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0, 0.6, 0.18, 0.5, { plank: false, rz: a });
      }
    },
    X + 4.0,
    1.4,
    Z,
  );
  // the gate chain: a ring to pull, on the north side of it
  const chain = loose(w, (q) => {
    for (let k = 0; k < 14; k++) q.board('iron', 0, -k * 0.16, 0, k % 2 ? 0.05 : 0.11, 0.18, k % 2 ? 0.11 : 0.05, { plank: false });
    q.board('iron', 0, -2.4, 0, 0.26, 0.05, 0.05, { plank: false });
    q.board('iron', 0, -2.16, 0, 0.26, 0.05, 0.05, { plank: false });
    for (const s of [-1, 1]) q.board('iron', s * 0.12, -2.28, 0, 0.05, 0.26, 0.05, { plank: false });
  }, X + 2.7, 3.9, Z + 1.6);
  w.ref.helve8 = {
    x: X,
    z: Z,
    pull: { x: X + 2.6, y: 1.6, z: Z + 1.9 },
    g,
    cam,
    chain,
    /** 1 raised, 0 on the anvil */
    set(k: number) {
      g.rotation.z = 0.3 - 0.62 * k;
    },
  };
  w.ref.helve8.set(0.9);
}
/** the flume comes in through the east wall and is let down over the bosh */
function spout(w: World) {
  const { x: X, z: Z } = SPOUT,
    b = w.b.at(0, 0, 0);
  for (const s of [-1, 1]) b.board('plankd', (X + 14.4) / 2, 4.55, Z + s * 0.42, 14.4 - X + 0.5, 0.5, 0.08, { plank: false });
  b.board('plankd', (X + 14.4) / 2, 4.32, Z, 14.4 - X + 0.5, 0.08, 0.84, { plank: false });
  for (const x of [X + 0.6, X + 3.2]) for (const s of [-1, 1]) b.beam('beam', [x, 4.3, Z + s * 0.6], [x, 5.6, Z + s * 0.6], 0.1);
  // the gate, and the pole that works it
  const gate = loose(w, (q) => q.board('iron', 0, 0, 0, 0.06, 0.7, 0.84, { plank: false }), X - 0.2, 4.6, Z);
  const pole = loose(w, (q) => {
    for (let k = 0; k < 13; k++) q.board('iron', 0, -k * 0.17, 0, k % 2 ? 0.05 : 0.11, 0.19, k % 2 ? 0.11 : 0.05, { plank: false });
    q.board('iron', 0, -2.3, 0, 0.3, 0.06, 0.06, { plank: false });
  }, X + 2.5, 3.9, Z + 1.7);
  // the wet place under it
  b.board('plankd', X, 0.08, Z, 3.0, 0.05, 3.0, { plank: false, shade: 0.45 });
  w.prop('props', 'barrel', X + 3.2, Z - 1.2, { y: 0.05, col: 'cyl' });
  const mt = new T.MeshBasicMaterial({ color: 0x9cc4dc, transparent: true, opacity: 0.5, depthWrite: false }),
    fall = new T.Group();
  for (let k = 0; k < 5; k++) {
    const m = new T.Mesh(new T.BoxGeometry(0.32, 4.3, 0.1), mt);
    m.position.set((k - 2) * 0.17, 2.15, Math.sin(k * 2.2) * 0.22);
    fall.add(m);
  }
  fall.position.set(X - 0.35, 0.05, Z);
  fall.visible = false;
  w.group.add(fall);
  w.ref.spout8 = { x: X, z: Z, pull: { x: X + 2.4, y: 1.6, z: Z + 1.9 }, gate, pole, fall };
}
/** eighteen feet of overshot wheel in the race behind the casting house */
function wheel(w: World) {
  const X = 15.8,
    Z = -13.4,
    R = 2.8;
  const g = loose(
    w,
    (q) => {
      for (const s of [-1, 1])
        for (let k = 0; k < 16; k++) {
          const a = ((k + 0.5) / 16) * 6.283;
          q.board('plankd', s * 0.62, Math.sin(a) * R, Math.cos(a) * R, 0.1, 0.42, 1.16, { rx: -a + Q, plank: false });
        }
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * 6.283;
        q.board('planks', 0, Math.sin(a) * (R - 0.05), Math.cos(a) * (R - 0.05), 1.2, 0.05, 0.62, { rx: -a + 0.5, plank: false });
      }
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) q.board('beam', s * 0.62, 0, 0, 0.12, R * 2, 0.2, { rx: (k * Math.PI) / 4, plank: false });
      q.board('beam', -1.0, 0, 0, 4.4, 0.44, 0.44, { plank: false });
    },
    X,
    1.4,
    Z,
  );
  w.ref.wheel8 = g;
  let v = 0;
  w.ref.turn8 = { on: true };
  w.movers.push((dt) => {
    v += ((w.ref.turn8.on ? 0.55 : 0) - v) * Math.min(1, dt * 0.8);
    g.rotation.x -= v * dt;
  });
  // the flume, on stilts, from the cut to the wheel and on to the spout
  const b = w.b.at(0, 0, 0);
  for (const s of [-1, 1]) b.board('plankd', X + s * 0.55, 4.72, -20.2, 0.09, 0.6, 34, { plank: false });
  b.board('plankd', X, 4.45, -20.2, 1.1, 0.08, 34, { plank: false });
  b.board('blue', X, 4.62, -20.2, 1.0, 0.04, 34, { plank: false, shade: 0.5 });
  for (let z = -36; z < -2; z += 4.4) for (const s of [-1, 1]) b.beam('beam', [X + s * 0.6, 4.4, z], [X + s * 1.3, -2.4, z], 0.2);
  b.solid(X, -20, 1, 34, 4.2, 5, { sight: false });
}
/** where they lock up a hundred and six people at night. The bolt is on the outside */
function bunk(w: World) {
  const { x: X, z: Z, hx, hz } = BUNK,
    y = 0.22,
    b = w.b.at(X, y, Z),
    r = new Rng(13),
    H = 3.1;
  w.keep(X, Z, hx + 1.2, hz + 1.2);
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + H + 1 });
  const logs = (a0: number, a1: number, at: number, ax: 'x' | 'z', op?: [number, number, number]) => {
    for (let k = 0; k < 10; k++) {
      const yy = -0.1 + k * 0.33;
      let S: [number, number][] = [[a0 - 0.25, a1 + 0.25]];
      if (op && yy < op[2]) S = [[a0 - 0.25, op[0]], [op[1], a1 + 0.25]];
      for (const [p, q] of S) {
        dye(b, r.range(0.7, 1.0), r.range(0.02, 0.1));
        ax === 'x' ? b.board('bark', (p + q) / 2, yy, at, q - p, 0.33, 0.3, { plank: false }) : b.board('bark', at, yy, (p + q) / 2, 0.3, 0.33, q - p, { plank: false });
      }
    }
    const S: [number, number][] = op ? [[a0, op[0]], [op[1], a1]] : [[a0, a1]];
    for (const [p, q] of S) ax === 'x' ? b.solid((p + q) / 2, at, q - p, 0.3, -0.5, H, {}) : b.solid(at, (p + q) / 2, 0.3, q - p, -0.5, H, {});
  };
  logs(-hx, hx, -hz, 'x');
  logs(-hx, hx, hz, 'x');
  logs(-hz, hz, -hx, 'z');
  logs(-hz, hz, hx, 'z', [-0.7, 0.7, 2.2]);
  dye(b);
  for (const s of [-1, 1])
    b.wall('plankd', -hz, hz, s * hx, H, H + 0.02, [], { axis: 'z', gable: (t: number) => 1.7 * (1 - Math.abs(t * 2 - 1)), w: 0.3, col: false });
  b.gable('ash', -hx, hx, -hz, hz, H, 1.7, { ridge: 'x', over: 0.4, holes: 0.04 } as any);
  b.slab('dirtfloor', 0, -0.03, 0, hx * 2, 0.08, hz * 2, 0.4, 0.8);
  b.solid(0, 0, hx * 2, hz * 2, -0.5, 0, { walk: true, solid: false, sight: false, surf: 'dirt' });
  // three tiers down each side, eighteen inches a man
  for (const s of [-1, 1])
    for (const h of [0.5, 1.3, 2.1]) {
      dye(b, 0.85, 0.04);
      b.board('planks', -1.0, h, s * (hz - 0.85), hx * 2 - 2.6, 0.06, 1.35, { plank: false });
      for (let k = 0; k < 6; k++) {
        if (r.next() < 0.25) continue;
        dye(b, r.range(0.6, 1), 0.08);
        b.board(r.next() < 0.3 ? 'blue' : 'burlap', -5.2 + k * 1.55, h + 0.09, s * (hz - 0.85), 1.25, 0.12, 1.1, { plank: false, ry: r.range(-0.1, 0.1) });
      }
      dye(b);
    }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) b.board('beam', -5.6 + k * 2.3, 1.3, s * (hz - 1.5), 0.12, 2.6, 0.12, { plank: false });
    b.solid(-1.0, s * (hz - 0.85), hx * 2 - 2.6, 1.4, 0, 2.3, { sight: false });
  }
  // a stove, a bench, a shelf with nineteen tin cups
  b.board('iron', 0.2, 0.45, 0, 0.7, 0.8, 0.6, { plank: false });
  b.board('iron', 0.2, 2.3, 0, 0.16, 3.2, 0.16, { plank: false });
  b.board('glow', 0.56, 0.42, 0, 0.02, 0.22, 0.3, { plank: false });
  b.solid(0.2, 0, 0.7, 0.6, 0, 0.9, { sight: false });
  w.lights.add(X + 0.9, y + 0.8, Z, 0xff7a30, 8, 6, { flicker: 0.2 });
  w.lamp(X + 3.6, y + 2.1, Z - 1.4, 12, 11);
  w.lamp(X - 4.6, y + 2.1, Z + 1.0, 8, 8);
  w.ref.bunk8 = { x: X, y, z: Z, door: { x: X + hx + 0.6, z: Z } };
  w.door('bunk8', X + hx, y, Z - 0.7, -Q, 1.4, 2.15, { max: 1.9 });
  b.at(X, y, Z);
  b.board('iron', hx + 0.22, 1.1, -0.95, 0.06, 0.12, 0.8, { plank: false });
  b.slab('plankd', hx + 0.55, -0.1, 0, 0.8, 0.14, 1.6, 0.5, 0.9);
  b.solid(hx + 0.55, 0, 0.8, 1.6, -0.5, -0.03, { walk: true, solid: false, sight: false, surf: 'wood' });
  // a slate by the door: who has done over, and what is owed them for it
  b.board('ash', hx - 0.2, 1.55, 1.9, 0.05, 0.9, 1.4, { plank: false, shade: 0.35 });
  w.ref.slate8 = { x: X + hx - 0.7, y: y + 1.5, z: Z + 1.9 };
}
function cook(w: World) {
  const { x: X, z: Z, hx, hz } = COOK,
    y = 0.24,
    b = w.b.at(X, y, Z),
    H = 2.9;
  w.keep(X, Z, hx + 1.4, hz + 1.2);
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + H + 1 });
  const win = (c: number) => ({ a: c - 0.45, b: c + 0.45, y0: 1.05, y1: 2 });
  b.wall('siding', -hx, hx, -hz, -0.5, H, [win(-2), win(1.6)], {});
  b.wall('siding', -hx, hx, hz, -0.5, H, [win(0.4)], {});
  b.wall('siding', -hz, hz, -hx, -0.5, H, [], { axis: 'z' });
  b.wall('siding', -hz, hz, hx, -0.5, H, [{ a: -0.7, b: 0.7, y0: 0, y1: 2.2 }], { axis: 'z' });
  for (const s of [-1, 1])
    b.wall('planks', -hz, hz, s * hx, H, H + 0.02, [], { axis: 'z', gable: (t: number) => 1.6 * (1 - Math.abs(t * 2 - 1)), w: 0.28, col: false });
  b.gable('ash', -hx, hx, -hz, hz, H, 1.6, { ridge: 'x', over: 0.4 } as any);
  b.slab('floor', 0, -0.05, 0, hx * 2, 0.1, hz * 2, 0.5, 0.8);
  b.solid(0, 0, hx * 2, hz * 2, -0.5, 0, { walk: true, solid: false, sight: false, surf: 'wood' });
  b.slab('plankd', hx + 0.5, -0.12, 0, 0.8, 0.14, 1.7, 0.5, 0.9);
  b.solid(hx + 0.5, 0, 0.8, 1.7, -0.5, -0.05, { walk: true, solid: false, sight: false, surf: 'wood' });
  // the hearth fills the west end: three cranes, three pots
  b.slab('brick', -hx + 0.5, 0.2, 0, 0.9, 0.4, 3.6, 0.8, 0.7);
  for (const s of [-1, 1]) b.slab('brick', -hx + 0.5, 1.0, s * 1.75, 0.9, 1.9, 0.4, 0.8, 0.7);
  b.slab('brick', -hx + 0.5, 2.3, 0, 0.9, 0.9, 3.9, 0.8, 0.65);
  b.slab('brick', -hx + 0.3, 4.3, 0, 1.0, 3.6, 1.5, 0.8, 0.65);
  b.solid(-hx + 0.5, 0, 1.0, 3.9, 0, 5, {});
  w.bigFire(X - hx + 0.6, y + 0.36, Z, 1.3, 0.9, 20, 11);
  for (const z of [-0.9, 0.9]) w.prop('props', 'pot', X - hx + 1.0, Z + z, { y: y + 0.55, s: 1.3, col: false });
  // a table the length of the room with a hundred and six tin plates' worth of scars in it
  b.board('floor', 0.7, 0.8, -0.2, 4.4, 0.08, 1.1);
  for (const x of [-1.2, 2.6]) b.board('beam', x, 0.4, -0.2, 0.14, 0.8, 0.9, { plank: false });
  b.solid(0.7, -0.2, 4.4, 1.1, 0, 0.84, { sight: false });
  w.lamp(X + 1.4, y + 0.84, Z - 0.2, 13, 11, 'oillamp');
  w.prop('props', 'jug', X - 0.6, Z - 0.4, { y: y + 0.84, s: 0.8, col: false });
  for (const [x, z] of [
    [0.2, 0.15],
    [2.0, 0.05],
    [2.5, -0.55],
  ]) {
    const m = new T.Mesh(new T.CylinderGeometry(0.17, 0.13, 0.025, 20), w.mats.tin);
    m.position.set(X + x, y + 0.86, Z + z);
    m.castShadow = true;
    w.group.add(m);
  }
  {
    // done in the grease, with a finger
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = 'rgba(190,176,140,.55)';
    g.beginPath();
    g.arc(64, 64, 52, 0, 7);
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.font = '700 62px Georgia, serif';
    g.textAlign = 'center';
    g.save();
    g.translate(64, 64);
    g.rotate(-0.12);
    g.fillText('63', 0, 21);
    g.restore();
    const m = new T.Mesh(new T.PlaneGeometry(0.3, 0.3).rotateX(-Q), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, color: 0xd8c8a0 }));
    m.rotation.y = -Q;
    m.position.set(X + 2.0, y + 0.878, Z + 0.05);
    w.group.add(m);
  }
  w.prop('props', 'barrel', X + 3.6, Z + 2.8, { y, col: 'cyl' });
  w.prop('props', 'crate', X - 1.6, Z + 2.8, { y, s: 1.2, yaw: 0.1 });
  w.ref.cook8 = { x: X, y, z: Z };
  w.ref.plates8 = { x: X + 2.0, y: y + 0.9, z: Z + 0.15 };
  w.torch(X + hx + 0.5, y + 1.95, Z - 1.4, { post: true, power: 12 });
}
/** the counting house. The front is for people who are owed; the back is where it is kept */
function counting(w: World) {
  const { x: X, z: Z, hx, hz } = COUNT,
    y = 0.36,
    b = w.b.at(X, y, Z),
    H = 5.4;
  w.keep(X, Z, hx + 1.2, hz + 1.2);
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + H });
  const win = (c: number, n = 0.5) => ({ a: c - n, b: c + n, y0: 1.2, y1: 2.6 }),
    up = (c: number) => ({ a: c - 0.45, b: c + 0.45, y0: 3.7, y1: 4.9 });
  lay(b, 'brick', -hz, hz, -hx, -0.8, H, [{ a: -0.75, b: 0.75, y0: 0, y1: 2.4 }, win(-3), win(3)], { axis: 'z', uv: 0.8 });
  lay(b, 'brick', -hz, hz, hx, -0.8, H, [], { axis: 'z', uv: 0.8 });
  lay(b, 'brick', -hx, hx, -hz, -0.8, H, [win(-3.4)], { uv: 0.8 });
  lay(b, 'brick', -hx, hx, hz, -0.8, H, [win(-3.4)], { uv: 0.8 });
  w.door('count8', X - hx, y, Z - 0.75, -Q, 1.5, 2.36, { max: 1.7 });
  b.at(X, y, Z);
  b.board('iron', -hx - 0.1, 1.15, 0.45, 0.05, 0.34, 0.26, { plank: false, shade: 1.5 });
  w.ref.lock8 = { x: X - hx - 0.8, y: y + 1.1, z: Z + 0.3 };
  // blind windows above: somebody keeps a lamp behind two of them
  for (const c of [-3, 0, 3]) {
    b.board(c ? 'pane' : 'glass', -hx - 0.17, 4.3, c, 0.04, 1.2, 0.9, { plank: false });
    b.board('white', -hx - 0.19, 4.3, c, 0.05, 1.2, 0.06, { plank: false });
    b.board('white', -hx - 0.19, 3.66, c, 0.12, 0.1, 1.1, { plank: false });
  }
  for (const c of [-3, 3]) {
    b.board('pane', -hx, 1.9, c, 0.05, 1.4, 1, { plank: false });
    b.board('white', -hx, 1.9, c, 0.12, 1.4, 0.05, { plank: false });
    b.solid(-hx, c, 0.1, 1, 1.2, 2.6, { sight: false });
  }
  for (const s of [-1, 1]) {
    b.board('glass', -3.4, 1.9, s * hz, 1, 1.4, 0.05, { plank: false });
    b.solid(-3.4, s * hz, 1, 0.1, 1.2, 2.6, { sight: false });
  }
  void up;
  b.gable('ash', -hx, hx, -hz, hz, H, 2.2, { ridge: 'z', over: 0.4 } as any);
  for (const s of [-1, 1])
    b.wall('planks', -hx, hx, s * hz, H, H + 0.02, [], { gable: (t: number) => 2.2 * (1 - Math.abs(t * 2 - 1)), w: 0.3, col: false });
  b.slab('floor', 0, -0.05, 0, hx * 2 - 0.2, 0.1, hz * 2 - 0.2, 0.5, 0.8);
  b.solid(0, 0, hx * 2, hz * 2, -0.8, 0, { walk: true, solid: false, sight: false, surf: 'wood' });
  b.slab('plankd', 0, 3.2, 0, hx * 2 - 0.2, 0.12, hz * 2 - 0.2, 0.5, 0.5);
  for (let k = 0; k < 3; k++) b.beam('beam', [-hx, 3.05, -3 + k * 3], [hx, 3.05, -3 + k * 3], 0.2);
  for (let k = 0; k < 2; k++) {
    b.slab('plaster', -hx - 0.45 - k * 0.38, -0.1 - k * 0.16, 0, 0.42, 0.18, 2.2, 0.5, 0.9);
    b.solid(-hx - 0.45 - k * 0.38, 0, 0.44, 2.2, -0.8, -0.02 - k * 0.16, { walk: true, solid: false, sight: false, surf: 'brick' });
  }
  sign(w, X - hx - 0.2, y + 3.1, Z, -Q, ['HARROW FURNACE', 'PAY OFFICE'], 3.4, 0.7, true);
  // ---- the cage, floor to ceiling, and the window in it that money comes out of
  const cx = 0.6;
  for (let q = -hz + 0.2; q < hz - 0.1; q += 0.22) {
    if (q > 2.35 && q < 3.65) continue;
    const pay = Math.abs(q) < 0.55;
    if (pay) {
      b.board('iron', cx, 2.35, q, 0.045, 1.5, 0.045, { plank: false });
      continue;
    }
    b.board('iron', cx, 1.55, q, 0.045, 3.1, 0.045, { plank: false });
  }
  for (const h of [0.06, 1.05, 1.6, 3.0]) {
    b.board('iron', cx, h, -1.35, 0.07, 0.07, hz * 2 - 2.8, { plank: false });
    b.board('iron', cx, h, 4.3, 0.07, 0.07, 1.3, { plank: false });
  }
  b.board('floor', cx - 0.25, 1.05, 0, 0.6, 0.07, 1.5, { plank: false });
  b.board('plankd', cx, 0.52, 0, 0.08, 1.0, 1.3, { plank: false });
  b.solid(cx, -1.33, 0.12, 7.34, 0, 3.2, { sight: false, shot: true, surf: 'iron' });
  b.solid(cx, 4.32, 0.12, 1.34, 0, 3.2, { sight: false, shot: true, surf: 'iron' });
  // the gate in it, that turns on Ambrose Tull's own lock
  const gate = loose(
    w,
    (q) => {
      for (let k = 0; k < 6; k++) q.board('iron', 0, 1.45, 0.08 + k * 0.226, 0.045, 2.9, 0.045, { plank: false });
      for (const h of [0.08, 1.3, 2.85]) q.board('iron', 0, h, 0.64, 0.07, 0.08, 1.28, { plank: false });
      q.board('iron', -0.06, 1.3, 1.08, 0.16, 0.42, 0.34, { plank: false, shade: 1.6 });
      q.board('gilt', -0.15, 1.28, 1.08, 0.03, 0.14, 0.08, { plank: false });
    },
    X + cx,
    y,
    Z + 2.36,
  );
  const gcol = w.col.add({ x: X + cx, z: Z + 3.0, hx: 0.07, hz: 0.66, y0: y, y1: y + 3, sight: false, surf: 'iron' } as any);
  w.ref.gate8 = {
    x: X + cx - 0.6,
    y: y + 1.3,
    z: Z + 3.4,
    g: gate,
    col: gcol,
    set(open: boolean) {
      gate.rotation.y = open ? 1.75 : 0;
      gcol.on = !open;
      w.nav?.bake(X - 1, Z + 1.6, X + 2.4, Z + 4.4);
      if (open) w.nav?.gap(X + cx, Z + 3.0, Q, 1.25);
    },
  };
  // the front: a bench, and marks on the wall where backs have been
  b.board('planks', -4.9, 0.46, -3.2, 0.5, 0.06, 2.6, { plank: false });
  for (const s of [-1, 1]) b.board('beam', -4.9, 0.22, -3.2 + s, 0.4, 0.44, 0.1, { plank: false });
  b.solid(-4.9, -3.2, 0.5, 2.6, 0, 0.5, { sight: false });
  // the back: ledgers, a safe with its door open, and another door
  b.board('floor', 3.4, 0.82, -2.6, 0.9, 0.06, 2.2);
  for (const s of [-1, 1]) b.board('beam', 3.4, 0.4, -2.6 + s, 0.7, 0.8, 0.1, { plank: false });
  b.solid(3.4, -2.6, 0.9, 2.2, 0, 0.86, { sight: false });
  for (let k = 0; k < 9; k++) {
    dye(b, 0.9, k % 3 ? 0.22 : -0.02);
    b.board(k % 2 ? 'velvet' : 'green', 5.5, 1.3 + Math.floor(k / 5) * 0.55, -3.6 + (k % 5) * 0.34, 0.5, 0.44, 0.2, { plank: false });
  }
  dye(b);
  for (const h of [1.05, 1.6]) b.board('floor', 5.5, h, -2.9, 0.6, 0.05, 2.2, { plank: false });
  b.board('iron', 5.0, 0.8, 1.0, 1.2, 1.6, 1.2, { plank: false, shade: 0.9 });
  b.solid(5.0, 1.0, 1.2, 1.2, 0, 1.6, { sight: false });
  b.board('gilt', 4.38, 0.9, 1.0, 0.04, 0.3, 0.3, { plank: false });
  w.lamp(X + 3.4, y + 0.86, Z - 2.2, 13, 11, 'oillamp');
  w.lamp(X - 3.6, y + 2.2, Z + 4.4, 9, 9);
  w.ref.desk8 = { x: X + 2.7, y: y + 0.95, z: Z - 2.6 };
  w.ref.pay8 = { x: X + cx - 0.9, y: y + 1.2, z: Z };
  // the way under the hill, at the back of the cage
  b.board('glass', hx - 0.17, 1.15, 3.2, 0.06, 2.3, 1.3, { plank: false });
  for (const s of [-1, 1]) b.board('plaster', hx - 0.2, 1.2, 3.2 + s * 0.78, 0.2, 2.5, 0.26, { plank: false });
  b.board('plaster', hx - 0.2, 2.45, 3.2, 0.2, 0.26, 1.8, { plank: false });
  const drop = loose(
    w,
    (q) => {
      for (let k = 0; k < 7; k++) q.board('iron', 0, 1.15, -0.6 + k * 0.2, 0.05, 2.3, 0.05, { plank: false });
      for (const h of [0.1, 0.8, 1.5, 2.2]) q.board('iron', 0, h, 0, 0.06, 0.07, 1.3, { plank: false });
    },
    X + hx - 0.3,
    y,
    Z + 3.2,
  );
  w.ref.drop8 = {
    x: X + hx - 0.9,
    y: y + 1.1,
    z: Z + 3.2,
    g: drop,
    /** 0 down, 1 up out of the way */
    set(k: number) {
      drop.position.y = y + 2.1 * k;
      drop.visible = k < 0.98;
    },
  };
  w.torch(X - hx - 0.7, y + 1.9, Z - 1.6, { post: true, power: 14 });
  w.torch(X - hx - 0.7, y + 1.9, Z + 1.7, { post: true, power: 14 });
}
function yard(w: World) {
  for (const [x, z, yw, n] of [
    [-12.6, -14, 0.2, 7],
    [-15, -1.4, 1.2, 5],
    [-9.6, 5.4, 0.1, 6],
    [3.4, 8.2, 0.05, 5],
    [7.4, 11, 1.4, 6],
    [-2.6, 18.6, 0.2, 7],
    [-15.6, 14.6, 0.9, 5],
  ] as number[][])
    pigs(w, x, z, yw, n);
  for (const [x, z, yw] of [
    [-16.6, 3.2, 0.3],
    [0.6, 11.6, -0.2],
    [-22, 16.6, 0.1],
  ]) {
    const h = w.H(x, z);
    w.prop('props', 'crate', x, z, { y: h, yaw: yw, s: 1.35 });
    w.prop('props', 'barrel', x + 1, z + 0.5, { y: h, col: 'cyl' });
    w.cover.push({ x, z, r: 1.8 });
  }
  // slag, tipped down the west side while it was still soft
  heap(w, -29, 0, 1.6, 3.4, 2.0, 0.55, 61, -0.03);
  heap(w, 24, 0, 6, 3, 1.6, 0.5, 62, -0.03);
  // a cart with a load on
  const b = w.b.at(-5.6, 0, 13.6, 0.25);
  w.keep(-5.6, 13.6, 2, 1.4);
  b.board('planks', 0, 0.95, 0, 2.9, 0.1, 1.5, { plank: false });
  for (const s of [-1, 1]) b.board('planks', 0, 1.25, s * 0.74, 2.9, 0.5, 0.06, { plank: false });
  b.beam('beam', [1.4, 0.9, 0], [3.3, 0.5, 0], 0.1);
  for (let k = 0; k < 8; k++) b.board('iron', -1.0 + (k % 4) * 0.62, 1.12 + Math.floor(k / 4) * 0.18, 0, 0.2, 0.16, 1.2, { plank: false });
  b.solid(0, 0, 2.9, 1.5, 0, 1.5, { sight: false });
  for (const s of [-1, 1]) w.one('props', 'wheel', -5.6 - 0.6 * Math.cos(0.25) + s * 0.8 * Math.sin(0.25), 0.62, 13.6 + 0.6 * Math.sin(0.25) + s * 0.8 * Math.cos(0.25), 0.25, 1.15);
  w.cover.push({ x: -5.6, z: 13.6, r: 2.2 });
  for (const [x, z] of [
    [-13.4, -18],
    [-13.2, 0.6],
    [-6.4, 9.4],
    [5.6, 17.4],
    [-27, 14.4],
  ])
    w.torch(x, w.H(x, z) + 1.95, z, { post: true, power: 15 });
  // the hour bell, and who rings it
  const X = -13.6,
    Z = 5.6,
    q = w.b.at(X, w.H(X, Z), Z);
  for (const s of [-1, 1]) q.post('beam', s * 0.8, 0, 0, 3.4, 0.2);
  q.beam('beam', [-1, 3.4, 0], [1, 3.4, 0], 0.2);
  const bell = w.one('works', 'bell', X, w.H(X, Z) + 2.75, Z, 0, 1.1);
  w.ref.bell8 = { x: X, y: 1.5, z: Z, bell };
  w.wallow(-17.4, -17.2, 1.8);
  w.wallow(9.4, 6.4, 1.7);
  w.wallow(-26, 5.2, 1.5);
}
/** brick, whitewashed, and dry. Somebody has been careful with it */
function cell(w: World) {
  const { x: X, z: Z, hx, hz } = CELL8,
    y = w.H(X, Z) + 0.12,
    b = w.b.at(X, y, Z),
    H = 3.4;
  w.keep(X, Z, hx + 3, hz + 3);
  w.rain.rooms.push({ x: X, z: Z, hx: hx + 1, hz: hz + 1, top: y + 5 });
  b.slab('brick', 0, -0.05, 0, hx * 2, 0.1, hz * 2, 0.8, 0.7);
  b.solid(0, 0, hx * 2, hz * 2, -1, 0, { walk: true, solid: false, sight: false, surf: 'brick' });
  for (const s of [-1, 1]) {
    lay(b, 'brick', -hz, hz, s * hx, -0.4, H, [], { axis: 'z', uv: 0.8, shade: 1.25 });
    lay(b, 'brick', -hx, hx, s * hz, -0.4, H + 1.6, [], { uv: 0.8, shade: 1.15 });
  }
  // the vault, in seven flats
  const N = 7;
  for (let k = 0; k < N; k++) {
    const a0 = Math.PI * (k / N),
      a1 = Math.PI * ((k + 1) / N),
      a = (a0 + a1) / 2,
      px = -Math.cos(a) * hx,
      py = H + Math.sin(a) * 1.5,
      L = Math.hypot((Math.cos(a0) - Math.cos(a1)) * hx, (Math.sin(a1) - Math.sin(a0)) * 1.5) + 0.08;
    b.board('brick', px, py, 0, L, 0.14, hz * 2, { rz: Math.atan2((Math.sin(a1) - Math.sin(a0)) * 1.5, (Math.cos(a0) - Math.cos(a1)) * hx), plank: false, uv: 0.8, shade: 1.0 });
  }
  for (let z = -hz + 3; z < hz; z += 4) {
    for (const s of [-1, 1]) b.slab('brick', s * (hx - 0.2), H / 2, z, 0.4, H, 0.6, 0.8, 0.95);
    for (let k = 0; k < N; k++) {
      const a = Math.PI * ((k + 0.5) / N);
      b.board('brick', -Math.cos(a) * (hx - 0.12), H + Math.sin(a) * 1.4 - 0.06, z, 1.9, 0.2, 0.6, { rz: Q - a, plank: false, uv: 0.8 });
    }
  }
  // seven lamps, down the middle, each to go out in its turn
  w.ref.lamps8 = [];
  for (let k = 0; k < 7; k++) {
    const z = Z - hz + 2 + k * 3.7;
    b.at(X, y, z);
    b.board('iron', 0, 3.9, 0, 0.03, 2, 0.03, { plank: false });
    const q = w.lamp(X, y + 2.6, z, 12, 9);
    w.ref.lamps8.push({ ...q, halo: w.halos[w.halos.length - 1] });
  }
  b.at(X, y, Z);
  // the far end: a bed with sheets, a table with a slate, a wall of tallies, and glass between him and everybody
  const e = hz - 4.6;
  for (const x of [-3, -1.8, 1.8, 3]) b.board('iron', x, 1.6, e, 0.07, 3.2, 0.07, { plank: false });
  for (const h of [0.05, 1.05, 3.1]) b.board('iron', 0, h, e, hx * 2, 0.07, 0.07, { plank: false });
  b.at(X, y, Z);
  for (const s of [-1, 1]) {
    b.board('iron', s * 2.7, 0.5, e, 2.9, 1.0, 0.05, { plank: false, shade: 0.8 });
    b.solid(s * 2.7, e, 3.0, 0.14, 0, 3.2, { sight: false });
  }
  const gm = new T.MeshBasicMaterial({ color: 0x8fb4c8, transparent: true, opacity: 0.16, depthWrite: false });
  for (const s of [-1, 1]) {
    const g = new T.Mesh(new T.PlaneGeometry(2.4, 2.0), gm);
    g.position.set(X + s * 2.7, y + 2.08, Z + e);
    w.group.add(g);
  }
  b.board('iron', -2.6, 0.42, hz - 1.4, 1.0, 0.08, 2.0, { plank: false });
  b.board('linen', -2.6, 0.54, hz - 1.4, 0.96, 0.18, 1.9, { plank: false });
  b.board('linen', -2.6, 0.7, hz - 0.7, 0.7, 0.14, 0.4, { plank: false, shade: 1.1 });
  for (const s of [-1, 1]) for (const z of [-0.95, 0.95]) b.board('iron', -2.6 + s * 0.48, 0.5, hz - 1.4 + z, 0.05, 1.0, 0.05, { plank: false });
  b.solid(-2.6, hz - 1.4, 1.0, 2.0, 0, 0.7, { sight: false });
  b.board('floor', 2.6, 0.62, hz - 1.0, 1.4, 0.06, 0.8);
  for (const s of [-1, 1]) b.board('beam', 2.6 + s * 0.6, 0.3, hz - 1.0, 0.08, 0.6, 0.6, { plank: false });
  b.solid(2.6, hz - 1.0, 1.4, 0.8, 0, 0.66, { sight: false });
  w.ref.cell8 = { x: X, y, z: Z, e: Z + e, bed: { x: X - 2.6, z: Z + hz - 1.4 }, end: Z + hz - 0.2 };
  // one tally for each day, and then he started on something else: numbers
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 420;
  const g = c.getContext('2d')!,
    r = new Rng(12);
  g.strokeStyle = '#3b2a22';
  g.fillStyle = '#3b2a22';
  g.lineWidth = 5;
  let n = 0;
  for (let q = 0; q < 6; q++)
    for (let k = 0; k < 5 && n < 6; k++, n++) {
      const px = 40 + q * 110 + k * 17,
        py = 40 + r.range(-3, 3);
      g.beginPath();
      if (k === 4) {
        g.moveTo(px - 80, py + 52);
        g.lineTo(px + 2, py + 6);
      } else {
        g.moveTo(px, py);
        g.lineTo(px + r.range(-3, 3), py + 56);
      }
      g.stroke();
    }
  g.font = '34px Georgia, serif';
  for (let q = 0, v = 1; q < 6; q++) for (let k = 0; k < 13; k++, v++) g.fillText(String(v), 40 + k * 74 + r.range(-4, 4), 170 + q * 42 + r.range(-3, 3));
  const t = new T.CanvasTexture(c),
    m = new T.Mesh(new T.PlaneGeometry(3.6, 1.5), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.85 }));
  m.position.set(X + 0.2, y + 1.7, Z + hz - 0.17);
  m.rotation.y = Math.PI;
  w.group.add(m);
}
function margins(w: World) {
  const wall = (x: number, z: number, hx: number, hz: number, y0 = -8) => w.col.add({ x, z, hx, hz, y0, y1: 26, sight: false, shot: false } as any);
  for (const s of [-1, 1]) {
    for (let z = -106; z < -42; z += 8) wall(s * 23, z + 4, 0.5, 4.1);
    for (let z = -44; z < 30; z += 8) wall(s * 33, z + 4, 0.5, 4.1);
  }
  wall(0, -100.5, 24, 0.5);
  wall(0, 25.4, 34, 0.5);
  // the lip of the bench, but for the bridge
  for (const s of [-1, 1]) wall(s * 12.9, -42.9, 11.1, 0.4, 6);
  // the cut, from below: nobody goes in the race
  wall(-18, -33.2, 15.5, 0.5);
  wall(9.8, -33.2, 4.4, 0.5);
  wall(14.4, -14, 0.4, 20);
  wall(24, -1.8, 10, 0.4);
  wall(24.5, 5, 8, 0.4);
  wall(16.6, 3.2, 0.4, 2);
}
void WATER;
