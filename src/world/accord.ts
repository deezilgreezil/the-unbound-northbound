import * as T from 'three';
import { World } from './world';
import { type Land, type PlantTools } from './terrain';
import { fence } from './layout';
import { dye, lay, loose, sign, type Op } from './landing';
import { inkify } from '../render/ink';
import { Rng, distPath, fbm2, lerp, noise2, smooth } from '../core/math';
/** Chapter six's ground: Good Accord, a settlement in the Tennessee hills, and what is under its church. All invented. North is -z. */
const Q = Math.PI / 2;
export const ACCORD_PATHS: Record<string, number[][]> = {
  down: [
    [2, 84],
    [-3, 70],
    [3, 56],
    [1, 42],
    [0, 28],
    [0, 14],
    [0, -14],
  ],
  freight: [
    [0, 28],
    [9, 24],
    [13, 8],
    [13, -8],
    [15, -20],
    [11, -36],
    [2, -38.5],
  ],
  west: [
    [0, 10],
    [-9, 4],
    [-13, -8],
    [-15, -22],
  ],
  guest: [
    [1.4, 42],
    [6, 39.5],
  ],
};
export const CHURCH = { x: 0, z: -26, hx: 5.2, hz: 9.5 };
/** the green, where they stand */
export const GREEN = { x: 0, z: -1.5, hx: 10.5, hz: 11 };
export const GUEST = { x: 10.4, z: 38 };
export const SHED = { x: 19.4, z: -23 };
/** under the church. It is nowhere near the church: the way down is a cut to black */
export const UNDER = { foot: { x: 0, z: -111.6 }, vault: -139, bar: -146, heart: { x: 0, z: -163.4 } };
const box = (x: number, z: number, cx: number, cz: number, hx: number, hz: number, f: number) => {
  const d = Math.max(Math.abs(x - cx) - hx, Math.abs(z - cz) - hz);
  return 1 - smooth(0, f, d);
};
function height(x: number, z: number) {
  const rough = (fbm2(x * 0.2 + 3, z * 0.2 + 5, 3) - 0.5) * 0.22;
  let h = 1.2 + (fbm2(x * 0.03 + 14, z * 0.03 + 2, 3) - 0.5) * 3 + rough + smooth(36, 78, z) * 7.2;
  h = lerp(h, 0.7 + rough * 0.45, box(x, z, 0, -7, 27, 36, 12));
  const p = Math.min(...Object.values(ACCORD_PATHS).map((q) => distPath(x, z, q).d));
  h -= 0.1 * (1 - smooth(1.2, 3, p));
  h += smooth(29, 50, Math.abs(x)) * 5.5 * smooth(-58, -42, z) + smooth(-44, -62, z) * 5;
  return lerp(h, -0.4, box(x, z, 0, -141, 17, 33, 6));
}
function splat(x: number, z: number): [number, number, number, number] {
  const e = (noise2(x * 0.7, z * 0.7) - 0.5) * 1.3;
  const p = Math.min(...Object.values(ACCORD_PATHS).map((q) => distPath(x, z, q).d));
  let mud = 1 - smooth(1.0, 2.7, p + e);
  mud = Math.max(mud, 0.8 * box(x, z, 0, -141, 17, 33, 2), 0.7 * box(x, z, SHED.x - 4, SHED.z, 2, 3, 2));
  const wood = Math.max(smooth(30, 37, Math.abs(x)), smooth(-45, -50, z), smooth(50, 58, z) * smooth(6, 11, p));
  const leaf = (1 - mud) * wood * 0.95;
  return [leaf, mud, 0, Math.max(0, 1 - leaf - mud)];
}
const built = (x: number, z: number) => (Math.abs(x) < 27 && z < 46 && z > -44) || (Math.abs(x) < 20 && z < -100);
function trees(o: PlantTools) {
  const { r } = o;
  // one big oak on the ridge, where somebody will be left
  o.place('oak', -11.5, 69, 1.25);
  o.place('oak', -22.5, -36, 1.05);
  for (let n = 0; n < 2000; n++) {
    const x = r.range(-56, 56),
      z = r.range(-78, 108);
    if (built(x, z) || o.onPath(x, z) < 5.5 || !o.clear(x, z, 1.4)) continue;
    if (z > 58 && z < 80 && x > -16 && x < 4) continue;
    if (!o.far(x, z, Math.abs(x) > 42 ? 4 : 5.2)) continue;
    const t = r.next();
    o.place(t < 0.62 ? 'oak' : t < 0.8 ? 'pine' : 'dead', x, z, r.range(0.8, 1.08));
  }
}
function growth(o: PlantTools) {
  const { r } = o,
    N = Math.round(4600 * o.density);
  for (let n = 0; n < N; n++) {
    const x = r.range(-46, 46),
      z = r.range(-58, 98);
    if (!o.clear(x, z, 0.35)) continue;
    const p = o.onPath(x, z);
    if (p < 1.9) continue;
    const t = r.next();
    // they keep the green cut, all of it to one height
    if (Math.abs(x) < 14 && z < 27 && z > -16) {
      if (t < 0.24) o.put('grass', x, z, 0.36);
      continue;
    }
    if (Math.abs(x) < 26 && z < 45 && z > -42) {
      if (t < 0.3) o.put(t < 0.24 ? 'grass' : 'weed', x, z, r.range(0.5, 0.85));
      continue;
    }
    if (t < 0.4) o.put('grass', x, z, r.range(0.8, 1.3));
    else if (t < 0.48) o.put('weed', x, z, r.range(0.6, 1));
    else if (t < 0.57 && p > 3) o.put('shrub', x, z, r.range(0.6, 1.1));
    else if (t < 0.66) o.put('fern', x, z, r.range(0.8, 1.3));
  }
}
export const ACCORD: Land = { id: 'accord', height, splat, paths: ACCORD_PATHS, trees, growth };

export function buildAccord(w: World) {
  w.ref.start = { x: -2.4, z: 69 };
  church(w);
  houses(w);
  green(w);
  guest(w);
  shed(w);
  graves(w);
  corn(w);
  under(w);
  margins(w);
}
/** root, thick as a wrist or a waist, drawn once and never moving */
export const cordMat = () =>
  inkify(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: T.DoubleSide }), 'prop') as T.Material;
let CM: T.Material | null = null;
export class Cords {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  ix: number[] = [];
  add(pts: number[][], r0: number, r1: number, seed = 0, segs = 0, m = 6, red = 0.18) {
    const k = new T.CatmullRomCurve3(pts.map((q) => new T.Vector3(q[0], q[1], q[2]))),
      n = segs || Math.max(5, Math.round(k.getLength() * 3.2)),
      f = k.computeFrenetFrames(n, false),
      o = this.p.length / 3,
      v = new T.Vector3();
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        c = k.getPointAt(t),
        r = lerp(r0, r1, t) * (1 + 0.16 * Math.sin(t * 17 + seed));
      for (let j = 0; j < m; j++) {
        const a = (j / m) * 6.283 + t * 2 + seed,
          q = r * (1 + 0.2 * Math.sin(j * 2.4 + i * 1.7 + seed));
        v.set(0, 0, 0)
          .addScaledVector(f.normals[i], Math.cos(a) * q)
          .addScaledVector(f.binormals[i], Math.sin(a) * q);
        this.p.push(c.x + v.x, c.y + v.y, c.z + v.z);
        v.normalize();
        this.n.push(v.x, v.y, v.z);
        const hot = ((j * 5 + i * 3 + seed * 7) % 17) / 17 < red;
        this.c.push(hot ? 0.36 : 0.07, hot ? 0.035 : 0.034, hot ? 0.014 : 0.032);
      }
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = o + i * m + j,
          b = o + i * m + ((j + 1) % m);
        this.ix.push(a, a + m, b, b, a + m, b + m);
      }
    return this;
  }
  put(w: World) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.ix);
    const o = new T.Mesh(g, (CM ??= cordMat()));
    o.castShadow = o.receiveShadow = true;
    w.group.add(o);
    return o;
  }
}
function church(w: World) {
  const { x: X, z: Z, hx, hz } = CHURCH,
    y = w.H(X, Z) + 0.5,
    b = w.b.at(X, y, Z),
    H = 4.2,
    rise = 3.4;
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + H + 1.2 });
  w.keep(X, Z, hx + 1.6, hz + 2.4);
  const g = (t: number) => rise * (1 - Math.abs(t * 2 - 1));
  const win = (c: number): Op => ({ a: c - 0.5, b: c + 0.5, y0: 1.0, y1: 3.3 });
  const W = [win(-5.4), win(-0.6), win(4.2)];
  dye(b, 1.08);
  b.wall('white', -hx, hx, hz, -0.7, H, [{ a: -0.95, b: 0.95, y0: 0, y1: 2.6 }], { horiz: true, w: 0.26, gable: g });
  b.wall('white', -hx, hx, -hz, -0.7, H, [], { horiz: true, w: 0.26, gable: g });
  dye(b);
  for (const s of [-1, 1]) {
    lay(b, 'white', -hz, hz, s * hx, -0.7, H, W, { axis: 'z', t: 0.16, uv: 0.35, shade: 1.0, surf: 'wood' });
    for (const c of [-5.4, -0.6, 4.2]) {
      b.board('pane', s * hx, 2.15, c, 0.04, 2.3, 1.0, { plank: false });
      for (const h of [1.6, 2.15, 2.7]) b.board('white', s * hx, h, c, 0.12, 0.05, 1.04, { plank: false });
      b.board('white', s * hx, 2.15, c, 0.12, 2.3, 0.05, { plank: false });
      for (const e of [-0.56, 0.56]) b.board('white', s * (hx + 0.06), 2.15, c + e, 0.14, 2.5, 0.12, { plank: false });
      b.solid(s * hx, c, 0.1, 1, 1, 3.3, { sight: false });
      const p = b.world(s * (hx + 0.9), 2.1, c);
      w.halo(p.x, p.y, p.z, 1.5, 0.16);
    }
  }
  b.gable('plankd', -hx, hx, -hz, hz, H + 0.05, rise, { ridge: 'z', over: 0.35 } as any);
  b.slab('floor', 0, -0.06, 0, hx * 2 - 0.1, 0.12, hz * 2 - 0.1, 0.5, 0.75);
  b.solid(0, 0, hx * 2, hz * 2, -0.7, 0, { walk: true, solid: false, sight: false, surf: 'wood' });
  b.slab('white', 0, H, 0, hx * 2 - 0.2, 0.08, hz * 2 - 0.2, 0.3, 0.7);
  for (let k = 0; k < 5; k++) b.beam('beam', [-hx, H - 0.1, -7.6 + k * 3.8], [hx, H - 0.1, -7.6 + k * 3.8], 0.2);
  // steps
  for (let k = 0; k < 3; k++) {
    b.slab('planks', 0, -0.14 - k * 0.17, hz + 0.35 + k * 0.36, 3.4, 0.16, 0.42, 0.5, 0.9);
    b.solid(0, hz + 0.35 + k * 0.36, 3.4, 0.42, -0.9, -0.06 - k * 0.17, { walk: true, solid: false, sight: false, surf: 'wood' });
  }
  // the tower, with one bell in it
  const tz = hz - 1.35;
  dye(b, 1.08);
  b.slab('white', 0, H + 2.7, tz, 2.7, 5.4, 2.7, 0.35, 1);
  dye(b);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ])
    b.board('white', sx * 1.15, H + 6.4, tz + sz * 1.15, 0.24, 2.2, 0.24, { plank: false });
  b.slab('white', 0, H + 5.45, tz, 3.1, 0.18, 3.1, 0.4, 0.95);
  b.slab('white', 0, H + 7.5, tz, 3.1, 0.18, 3.1, 0.4, 0.95);
  for (let k = 0; k < 9; k++) b.slab('plankd', 0, H + 7.8 + k * 0.5, tz, 2.7 - k * 0.29, 0.52, 2.7 - k * 0.29, 0.4, 0.8);
  b.board('gilt', 0, H + 12.7, tz, 0.1, 1.3, 0.1, { plank: false });
  b.board('gilt', 0, H + 12.9, tz, 0.7, 0.1, 0.1, { plank: false });
  const bell = w.one('works', 'bell', X, y + H + 5.9, Z + tz, 0, 1.6);
  w.ref.bell6 = { m: bell, x: X, y: y + H + 6, z: Z + tz };
  b.at(X, y, Z);
  b.slab('iron', 0, H + 6.5, tz, 1.4, 2.0, 1.4, 1, 0.3);
  // six words painted over the door by a careful hand
  sign(w, X, y + 3.25, Z + hz + 0.09, 0, ['WITH ONE ACCORD'], 3.6, 0.5);
  // ---- pews: five each side
  for (let k = 0; k < 5; k++)
    for (const s of [-1, 1]) {
      const z = -2.6 + k * 1.95,
        x = s * 2.95;
      b.board('planks', x, 0.45, z, 3.3, 0.06, 0.42);
      b.board('planks', x, 0.78, z + 0.22, 3.3, 0.55, 0.05, { rx: 0.1 });
      for (const e of [-1.6, 1.6]) b.board('plankd', x + e, 0.5, z + 0.03, 0.07, 1.0, 0.56, { plank: false });
      b.solid(x, z + 0.1, 3.3, 0.5, 0, 0.95, { sight: false, vault: true });
    }
  dye(b, 0.8);
  b.board('linen', 0, 0.012, 1.4, 1.1, 0.02, 14, { plank: false, shade: 0.75 });
  dye(b);
  // ---- the platform, and a pulpit you could keep a horse behind
  b.slab('planks', 0, 0.13, -7.2, hx * 2 - 0.3, 0.26, 4.4, 0.5, 0.85);
  b.solid(0, -7.2, hx * 2 - 0.3, 4.4, 0, 0.26, { walk: true, solid: false, sight: false, surf: 'wood' });
  for (const s of [-1, 1]) {
    b.board('planks', s * 3.7, 0.75, -8.6, 1.5, 0.06, 0.5);
    b.board('planks', s * 3.7, 1.2, -8.85, 1.5, 0.9, 0.05, {});
  }
  const pulpit = loose(
    w,
    (q) => {
      q.board('plankd', 0, 0.62, 0, 1.5, 1.24, 0.8, { plank: false });
      for (const s of [-1, 0, 1]) q.board('planks', s * 0.46, 0.62, 0.42, 0.38, 1.0, 0.04, { plank: false });
      q.board('planks', 0, 1.28, 0.02, 1.7, 0.08, 0.95, { rx: 0.12 });
      q.board('linen', 0, 1.34, 0.05, 0.5, 0.05, 0.36, { rx: 0.12, plank: false });
      q.board('velvet', 0, 1.05, 0.46, 0.5, 0.5, 0.02, { plank: false });
    },
    X,
    y + 0.26,
    Z - 6.3,
  );
  b.at(X, y, Z);
  const pc = b.solid(0, -6.3, 1.6, 0.9, 0.2, 1.6, { sight: false });
  // the hatch it stands over: oak, three strap hinges, and a pin through each
  const hatch = loose(
    w,
    (q) => {
      for (let k = 0; k < 5; k++) q.board('plankd', -0.56 + k * 0.28, 0.03, 0.75, 0.27, 0.06, 1.5);
      for (const x of [-0.45, 0, 0.45]) q.board('iron', x, 0.075, 0.5, 0.09, 0.03, 1.0, { plank: false });
    },
    X,
    y + 0.262,
    Z - 8.2,
  );
  const pins = [-0.45, 0, 0.45].map((dx) => {
    const m = new T.Mesh(
      new T.CylinderGeometry(0.045, 0.035, 0.24, 8),
      inkify(new T.MeshStandardMaterial({ color: 0x8a8078, roughness: 0.5 }), 'prop'),
    );
    m.position.set(X + dx, y + 0.44, Z - 8.2);
    w.group.add(m);
    return m;
  });
  const hole = loose(w, (q) => q.slab('iron', 0, 0.006, 0.75, 1.4, 0.012, 1.5, 1, 0.12), X, y + 0.262, Z - 8.2);
  hole.visible = false;
  w.ref.hatch = {
    x: X,
    y: y + 0.4,
    z: Z - 7.4,
    pins,
    /** 0 under the pulpit, 1 pushed clear, 2 open */
    set: (k: number) => {
      pulpit.position.set(k ? X + 2.5 : X, y + 0.26, Z - (k ? 5.9 : 6.3));
      pulpit.rotation.y = k ? 0.5 : 0;
      pc.x = k ? X + 2.5 : X;
      pc.z = Z - (k ? 5.9 : 6.3);
      hatch.rotation.x = k > 1 ? -1.9 : 0;
      hole.visible = k > 1;
      pins.forEach((p, i) => (p.visible = k < 2 && !(w.ref.hatch.out || []).includes(i)));
      w.nav?.bake(X - 4, Z - 9.4, X + 4, Z - 4);
    },
    out: [] as number[],
  };
  w.ref.pulpit6 = { x: X, y: y + 0.26, z: Z - 7.3 };
  // light
  const L = [
    w.lights.add(X, y + 3.2, Z + 3.5, 0xffc27a, 20, 13, { flicker: 0.05, prio: 5 }),
    w.lights.add(X, y + 3.2, Z - 5, 0xffc27a, 20, 13, { flicker: 0.05, prio: 5 }),
  ];
  for (const s of [-1, 1])
    for (const z of [-5.0, 1.2, 6.4]) {
      b.board('beam', s * (hx - 0.24), 1.72, z, 0.3, 0.05, 0.24, { plank: false });
      w.lamp(X + s * (hx - 0.28), y + 1.75, Z + z, 3, 5);
      b.at(X, y, Z);
    }
  const doors = [
    w.door('ch_l', X - 0.95, y, Z + hz, 0, 0.95, 2.55, { mat: 'planks', max: 1.7, locked: 'barred' }),
    w.door('ch_r', X + 0.95, y, Z + hz, Math.PI, 0.95, 2.55, { mat: 'planks', max: -1.7, locked: 'barred' }),
  ];
  b.at(X, y, Z);
  // ---- round the back, where the wheels stop: a slanted cellar door, strapped shut
  b.board('plankd', -0.6, 0.0, -hz - 0.95, 1.15, 0.09, 1.9, { rx: -0.42 });
  b.board('plankd', 0.6, 0.0, -hz - 0.95, 1.15, 0.09, 1.9, { rx: -0.42 });
  for (const z of [-0.5, -1.35])
    b.board('iron', 0, 0.07 + (z + 0.95) * 0.44, -hz + z, 2.3, 0.04, 0.12, { plank: false, rx: -0.42 });
  for (const s of [-1, 1]) b.slab('brick', s * 1.28, -0.2, -hz - 0.95, 0.2, 0.9, 2.0, 0.8, 0.9);
  b.slab('brick', 0, -0.45, -hz - 1.95, 2.76, 0.5, 0.2, 0.8, 0.9);
  b.solid(0, -hz - 0.95, 2.8, 2.1, -1, 0.5, { sight: false });
  w.ref.bulk = { x: X, y: y + 0.4, z: Z - hz - 1.9 };
  w.ref.church = {
    x: X,
    y,
    z: Z,
    hx,
    hz,
    doors,
    lights: L,
    at: (x: number, z: number, h = 0) => ({ x: X + x, y: y + h, z: Z + z }),
  };
}
/** seven houses, all the one house */
function house(w: World, X: number, Z: number, yaw: number) {
  const y = w.H(X, Z) + 0.28,
    b = w.b.at(X, y, Z, yaw),
    n = 2.7,
    D = 2.3,
    H = 2.7;
  w.keep(X, Z, D + 2.2, n + 1.2);
  const g = (t: number) => 1.9 * (1 - Math.abs(t * 2 - 1));
  dye(b, 1.05);
  b.slab('white', 0, H / 2 - 0.3, D, n * 2, H + 0.6, 0.12, 0.35, 1);
  b.slab('white', 0, H / 2 - 0.3, -D, n * 2, H + 0.6, 0.12, 0.35, 0.95);
  for (const s of [-1, 1])
    b.wall('white', -D, D, s * n, -0.6, H, [], { axis: 'z', horiz: true, w: 0.3, gable: g, col: false } as any);
  dye(b);
  b.gable('plankd', -n, n, -D, D, H, 1.9, { ridge: 'x', over: 0.32 } as any);
  b.board('plankd', 0, 1.0, D + 0.07, 0.95, 2.0, 0.06, { plank: false, shade: 0.75 });
  b.board('iron', 0.34, 1.0, D + 0.12, 0.05, 0.12, 0.05, { plank: false });
  for (const s of [-1, 1]) {
    b.board('pane', s * 1.65, 1.45, D + 0.06, 0.8, 1.05, 0.04, { plank: false });
    b.board('white', s * 1.65, 1.45, D + 0.1, 0.05, 1.05, 0.05, { plank: false });
    b.board('white', s * 1.65, 1.45, D + 0.1, 0.8, 0.05, 0.05, { plank: false });
    b.board('white', s * 1.65, 0.88, D + 0.12, 1.0, 0.08, 0.16, { plank: false });
  }
  b.slab('brick', n - 0.5, 3.1, 0, 0.66, 3.6, 0.7, 0.8, 0.95);
  b.board('planks', 0, -0.12, D + 0.6, 1.7, 0.14, 0.9);
  b.solid(0, D + 0.6, 1.7, 0.9, -1, -0.05, { walk: true, solid: false, sight: false, surf: 'wood' });
  // one bucket to the left of the door, one broom to the right of it
  const q = b.world(-0.95, -0.05, D + 0.55);
  w.prop('props', 'bucket', q.x, q.z, { y: q.y, s: 0.8, col: false });
  b.beam('beam', [0.82, -0.05, D + 0.5], [0.78, 1.3, D + 0.12], 0.035);
  b.board('cloth', 0.82, 0.1, D + 0.5, 0.24, 0.32, 0.08, { plank: false, shade: 1.1 });
  b.solid(0, 0, n * 2, D * 2, -1, H + 1.4, {});
  const l = b.world(0, 1.5, D + 1.3);
  return w.lights.add(l.x, l.y, l.z, 0xffa650, 3.4, 7, { flicker: 0.05 });
}
function houses(w: World) {
  const L: any[] = [];
  for (const z of [22, 10.5, -1, -12.5]) {
    L.push(house(w, -18.6, z, Q));
    if (z > -12) L.push(house(w, 18.6, z, -Q));
  }
  w.ref.windows6 = L;
}
function green(w: World) {
  // one table for everybody
  const X = -8.4,
    Z = 17.5,
    y = w.H(X, Z),
    b = w.b.at(X, y, Z);
  b.board('planks', -0.3, 0.8, 0, 0.58, 0.06, 9.4);
  b.board('planks', 0.3, 0.8, 0, 0.58, 0.06, 9.4);
  for (const z of [-4.2, -1.4, 1.4, 4.2]) {
    b.beam('beam', [-0.5, -0.2, z], [0.4, 0.78, z], 0.09);
    b.beam('beam', [0.5, -0.2, z], [-0.4, 0.78, z], 0.09);
  }
  b.solid(0, 0, 1.2, 9.4, 0, 0.83, { sight: false });
  for (const s of [-1, 1]) {
    b.board('planks', s * 1.12, 0.45, 0, 0.34, 0.05, 9.2);
    for (const z of [-4, 0, 4]) b.board('beam', s * 1.12, 0.2, z, 0.28, 0.45, 0.08, { plank: false });
    b.solid(s * 1.12, 0, 0.36, 9.2, 0, 0.47, { sight: false, vault: true });
    // every place laid the same: bowl, spoon, cup, and the spoon always at the one angle
    for (let k = 0; k < 13; k++) {
      const z = -4.32 + k * 0.72;
      b.board('tin', s * 0.36, 0.855, z, 0.22, 0.05, 0.22, { plank: false, shade: 1.15 });
      b.board('tin', s * 0.36, 0.85, z + 0.18, 0.18, 0.015, 0.03, { plank: false, ry: 0.32 });
      b.board('tin', s * 0.17, 0.88, z - 0.18, 0.08, 0.11, 0.08, { plank: false, shade: 0.9 });
    }
  }
  w.ref.table6 = { x: X + 1.5, y: y + 0.9, z: Z };
  // the well
  const wx = 8.6,
    wz = 17,
    wy = w.H(wx, wz);
  w.b.at(wx, wy, wz);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 6.283;
    w.b.board('brick', Math.cos(a) * 0.85, 0.35, Math.sin(a) * 0.85, 0.24, 0.95, 0.72, { plank: false, ry: -a, uv: 0.8 });
  }
  w.b.slab('iron', 0, 0.55, 0, 1.4, 0.05, 1.4, 1, 0.15);
  w.b.solid(0, 0, 1.9, 1.9, 0, 0.85, { sight: false });
  for (const s of [-1, 1]) w.b.post('beam', s * 1.0, 0, -0.3, 2.3, 0.13);
  w.b.beam('beam', [-1.15, 1.7, 0], [1.15, 1.7, 0], 0.13);
  w.b.gable('plankd', -1.35, 1.35, -0.75, 0.75, 2.2, 0.6, { ridge: 'x', over: 0.1 } as any);
  // the woodyard: two blocks, two axes
  const wood = [
    [11.6, 5.2],
    [11.6, 1.8],
  ];
  for (const [x, z] of wood) w.prop('props', 'stump', x, z, { y: w.H(x, z), s: 1, yaw: z });
  for (const [x, z] of [
    [14.2, 6.0],
    [14.2, 2.6],
  ]) {
    const h = w.H(x, z);
    w.b.at(x, h, z);
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 7; k++)
        w.b.board('beam', 0, 0.12 + r * 0.24, -0.96 + k * 0.32, 0.9, 0.22, 0.24, { plank: false, rx: k * 0.6 + r, shade: 1.1 });
    w.b.solid(0, 0, 0.95, 2.3, 0, 1.05, { sight: false });
    w.cover.push({ x, z, r: 1.6 });
  }
  w.ref.wood6 = wood;
  // lamps on posts round the green
  for (const [x, z] of [
    [-4.6, 9.6],
    [4.6, 9.6],
    [-6.4, -13.4],
    [6.4, -13.4],
    [3.6, 27],
  ])
    w.torch(x, w.H(x, z) + 1.95, z, { post: true, power: 13 });
  // handcarts and barrels for somebody to stand behind
  for (const [x, z] of [
    [-12.6, 5.6],
    [-12.4, -5.8],
    [12.8, -5.4],
    [12.2, 13.4],
  ]) {
    const h = w.H(x, z);
    w.prop('props', 'crate', x, z, { y: h, yaw: x, s: 1.3 });
    w.prop('props', 'barrel', x + 0.3, z + 1.05, { y: h, col: 'cyl', s: 0.95 });
    w.cover.push({ x, z, r: 1.7 });
  }
}
/** four walls lent to strangers. The door has no bar on either side */
function guest(w: World) {
  const { x: X, z: Z } = GUEST;
  house(w, X, Z, -Q).power = 1.4;
  const p = w.b.world(0, 0, 3.4);
  w.ref.guest = { x: p.x, z: p.z, y: w.H(p.x, p.z) };
}
function shed(w: World) {
  const { x: X, z: Z } = SHED,
    y = Math.max(w.H(X, Z), w.H(X - 3, Z + 2)) + 0.05,
    b = w.b.at(X, y, Z);
  w.rain.rooms.push({ x: X, z: Z, hx: 3, hz: 3.4, top: y + 4 });
  w.keep(X, Z, 3.8, 4.2);
  const g = (t: number) => 1.6 * (1 - Math.abs(t * 2 - 1));
  b.wall('planks', -3.4, 3.4, 3, -0.4, 2.7, [], { axis: 'z', gable: g });
  b.wall('planks', -3, 3, -3.4, -0.4, 2.7, []);
  b.wall('planks', -3, 3, 3.4, -0.4, 2.7, []);
  for (const z of [-3.2, 0, 3.2]) b.post('beam', -2.9, z, -0.4, 2.7, 0.17);
  b.gable('plankd', -3, 3, -3.4, 3.4, 2.75, 1.6, { ridge: 'x', over: 0.4 } as any);
  b.slab('dirtfloor', 0, 0, 0, 6, 0.06, 6.8, 0.4, 1);
  b.solid(0, 0, 6, 6.8, -0.4, 0.03, { walk: true, solid: false, sight: false, surf: 'dirt' });
  // boxes the length of a person, with holes bored in the ends
  for (const [x, z, h] of [
    [1.6, -2.3, 0],
    [1.6, -2.3, 0.62],
    [1.6, -0.9, 0],
    [1.6, 2.2, 0],
  ]) {
    b.board('planks', x, 0.3 + h, z, 2.1, 0.56, 0.78, { plank: false, shade: 1.05 });
    for (const s of [-1, 1]) b.board('plankd', x + s * 0.8, 0.3 + h, z, 0.1, 0.62, 0.84, { plank: false });
    for (let k = 0; k < 3; k++)
      b.board('iron', x - 1.06, 0.34 + h, z - 0.18 + k * 0.18, 0.02, 0.06, 0.06, { plank: false, shade: 0.2 });
    b.solid(x, z, 2.1, 0.8, h, 0.6 + h, { sight: false });
  }
  sign(w, X + 0.52, y + 0.36, Z - 0.9, -Q, ['RIVER & INLAND', 'KEEP DRY. KEEP LEVEL.'], 0.62, 0.3);
  w.lamp(X + 0.8, y + 1.24, Z - 2.3, 7, 8);
  w.b.at(X, y, Z);
  w.b.board('floor', 0.6, 0.85, 3.0, 1.6, 0.06, 0.6);
  for (const x of [-0.1, 1.3]) w.b.board('beam', x, 0.42, 3.0, 0.09, 0.84, 0.5, { plank: false });
  w.b.solid(0.6, 3.0, 1.6, 0.6, 0, 0.9, { sight: false });
  w.b.board('linen', 0.5, 0.9, 2.95, 0.4, 0.03, 0.5, { plank: false });
  w.ref.freight6 = { x: X + 0.5, y: y + 0.95, z: Z + 2.8 };
  w.ref.boxes6 = { x: X + 0.4, y: y + 0.6, z: Z - 0.9 };
}
/** rows, all the one size, with a number and no name */
function graves(w: World) {
  const X = -18.6,
    Z = -28,
    b = w.b;
  for (let r = 0; r < 4; r++)
    for (let k = 0; k < 6; k++) {
      const x = X - 3.4 + k * 1.35,
        z = Z - 3.6 + r * 2.3,
        h = w.H(x, z);
      b.at(x, h, z);
      b.board('white', 0, 0.26, 0, 0.42, 0.62, 0.06, { plank: false, shade: 1.05 });
      b.solid(0, 0, 0.42, 0.12, 0, 0.55, { sight: false, vault: true });
    }
  w.ref.graves6 = { x: X + 0.2, y: w.H(X, Z) + 0.6, z: Z + 4.4 };
  fence(w, [
    [X - 4.6, Z - 5.2],
    [X + 4.8, Z - 5.2],
    [X + 4.8, Z + 1.0],
  ]);
}
/** the corn is in, every shock the same height as the next */
function corn(w: World) {
  const b = w.b,
    r = new Rng(9);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 7; j++) {
      const x = -30 - i * 4.4,
        z = 24 - j * 5.4,
        y = w.H(x, z);
      b.at(x, y, z);
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * 6.283;
        dye(b, r.range(0.85, 1.15), 0.16);
        b.beam('linen', [Math.cos(a) * 0.62, -0.05, Math.sin(a) * 0.62], [Math.cos(a) * 0.1, 1.75, Math.sin(a) * 0.1], 0.24);
        b.beam('linen', [Math.cos(a) * 0.1, 1.5, Math.sin(a) * 0.1], [Math.cos(a) * 0.42, 2.15, Math.sin(a) * 0.42], 0.09);
      }
      dye(b);
      b.solid(0, 0, 1.1, 1.1, 0, 1.8, {});
    }
}
export interface Held {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}
/** brick, older than the church and dug by somebody else */
function under(w: World) {
  const Y = 0,
    b = w.b.at(0, Y, 0),
    H = 2.9,
    opt = { uv: 0.8, shade: 0.72 },
    room = (x0: number, x1: number, z0: number, z1: number, h: number) => {
      const cx = (x0 + x1) / 2,
        cz = (z0 + z1) / 2;
      w.rain.rooms.push({ x: cx, z: cz, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, top: Y + h + 1 });
      b.slab('brick', cx, -0.05, cz, x1 - x0, 0.1, z1 - z0, 0.55, 0.55);
      b.solid(cx, cz, x1 - x0, z1 - z0, -0.7, 0, { walk: true, solid: false, sight: false, surf: 'brick' });
      b.slab('plankd', cx, h + 0.05, cz, x1 - x0, 0.1, z1 - z0, 0.5, 0.4);
    };
  // ---- the cellar at the foot of the ladder
  room(-4, 4, -118, -109.4, H);
  lay(b, 'brick', -4, 4, -109.4, 0, H, [], opt);
  for (const s of [-1, 1]) lay(b, 'brick', -118, -109.4, s * 4, 0, H, [], { ...opt, axis: 'z' });
  lay(b, 'brick', -4, 4, -118, 0, H, [{ a: -1.5, b: 1.5, y0: 0, y1: 2.4 }], opt);
  for (let k = 0; k < 9; k++) b.beam('beam', [-0.4, 0.2 + k * 0.32, -109.72], [0.4, 0.2 + k * 0.32, -109.72], 0.06);
  for (const s of [-1, 1]) b.beam('beam', [s * 0.42, 0, -109.72], [s * 0.42, 3.1, -109.66], 0.08);
  for (const s of [-1, 1]) {
    for (const h of [0.55, 1.15, 1.75]) b.board('planks', s * 3.7, h, -114, 0.44, 0.05, 6.4);
    b.solid(s * 3.7, -114, 0.5, 6.4, 0, 1.9, { sight: false });
    for (let k = 0; k < 20; k++) {
      const h = [0.58, 1.18, 1.78][k % 3];
      w.prop('props', k % 5 ? 'jug' : 'pot', s * 3.68, -116.9 + k * 0.31, { y: h, s: 0.6, col: false, yaw: k });
    }
  }
  b.at(0, Y, 0);
  w.ref.jars6 = { x: 3.1, y: 1.3, z: -113.4 };
  w.lamp(-3.5, 1.79, -110.6, 7, 9);
  // ---- the long passage, with a room cut into it every four paces
  b.at(0, Y, 0);
  room(-1.5, 1.5, -132, -118, H);
  const held: Held[] = [];
  const nz = [-121.4, -125.6, -129.8];
  for (const s of [-1, 1]) {
    const ops = nz.map((z) => ({ a: z - 1.05, b: z + 1.05, y0: 0, y1: 2.3 }));
    lay(b, 'brick', -132, -118, s * 1.5, 0, H, ops, { ...opt, axis: 'z' });
    nz.forEach((z, i) => {
      const x0 = s > 0 ? 1.5 : -4,
        x1 = s > 0 ? 4 : -1.5;
      room(x0, x1, z - 1.05, z + 1.05, 2.4);
      lay(b, 'brick', z - 1.05, z + 1.05, s * 4, 0, 2.4, [], { ...opt, axis: 'z' });
      for (const e of [-1.05, 1.05]) lay(b, 'brick', x0, x1, z + e, 0, 2.4, [], opt);
      // a cot, a blanket folded square, a card
      b.board('planks', s * 3.1, 0.4, z + 0.5, 1.7, 0.06, 0.8);
      dye(b, 0.8);
      b.board('blue', s * 3.1, 0.47, z + 0.5, 1.6, 0.08, 0.72, { plank: false });
      dye(b);
      b.solid(s * 3.1, z + 0.5, 1.7, 0.8, 0, 0.5, { sight: false });
      held.push({ id: (s > 0 ? 'e' : 'w') + i, x: s * 3.0, y: 0, z: z - 0.45, yaw: -s * Q });
    });
  }
  w.lamp(-1.3, 1.6, -123.5, 6, 8);
  w.lamp(1.3, 1.6, -127.7, 6, 8);
  b.at(0, Y, 0);
  for (const [x, z] of [
    [-1.42, -123.5],
    [1.42, -127.7],
  ])
    b.board('beam', x, 1.57, z, 0.26, 0.05, 0.24, { plank: false });
  // ---- the vault: four pillars, three doors down one side, a desk on the other
  room(-7, 7, -146, -132, 3.5);
  lay(b, 'brick', -7, 7, -132, 0, 3.5, [{ a: -1.5, b: 1.5, y0: 0, y1: 2.4 }], opt);
  lay(b, 'brick', -7, 7, -146, 0, 3.5, [{ a: -0.9, b: 0.9, y0: 0, y1: 2.35 }], opt);
  lay(b, 'brick', -146, -132, 7, 0, 3.5, [], { ...opt, axis: 'z' });
  const dz = [-134.6, -139, -143.4];
  lay(
    b,
    'brick',
    -146,
    -132,
    -7,
    0,
    3.5,
    dz.map((z) => ({ a: z - 0.55, b: z + 0.55, y0: 0, y1: 2.15 })),
    { ...opt, axis: 'z' },
  );
  for (const x of [-3, 3])
    for (const z of [-136, -142]) {
      b.slab('brick', x, 1.75, z, 0.8, 3.5, 0.8, 0.8, 0.8);
      b.slab('brick', x, 3.2, z, 1.2, 0.5, 1.2, 0.8, 0.7);
      b.solid(x, z, 0.82, 0.82, 0, 3.5, { surf: 'brick' });
      w.cover.push({ x, z, r: 1.2 });
    }
  const cells = dz.map((z, i) => {
    room(-11.4, -7, z - 1.9, z + 1.9, 2.5);
    lay(b, 'brick', z - 1.9, z + 1.9, -11.4, 0, 2.5, [], { ...opt, axis: 'z' });
    for (const e of [-1.9, 1.9]) lay(b, 'brick', -11.4, -7, z + e, 0, 2.5, [], opt);
    const d = w.door('vault' + i, -7, Y, z + 0.55, Q, 1.1, 2.12, { mat: 'plankd', max: 1.75, locked: 'barred' });
    b.at(0, Y, 0);
    return { i, x: -7, z, cx: -9.4, cz: z, door: d };
  });
  b.board('floor', 5.9, 0.84, -139, 0.8, 0.06, 2.4);
  for (const z of [-140, -138]) b.board('beam', 5.9, 0.4, z, 0.6, 0.82, 0.1, { plank: false });
  b.solid(5.9, -139, 0.8, 2.4, 0, 0.9, { sight: false });
  b.board('linen', 5.8, 0.9, -139.3, 0.5, 0.06, 0.4, { plank: false, ry: 0.1 });
  for (const h of [1.5, 2.1]) b.board('planks', 6.75, h, -139, 0.36, 0.05, 3.2);
  for (let k = 0; k < 16; k++) {
    dye(b, 0.4 + (k % 4) * 0.12, 0.2);
    b.board('cloth', 6.76, (k % 2 ? 1.5 : 2.1) + 0.2, -140.4 + (k >> 1) * 0.38, 0.24, 0.34, 0.12, { plank: false });
  }
  dye(b);
  w.lamp(5.95, 0.88, -138.2, 9, 10, 'oillamp');
  w.lamp(-1.6, 1.7, -132.35, 6, 9);
  w.ref.desk6 = { x: 5.4, y: 1.0, z: -139.2 };
  b.at(0, Y, 0);
  b.board('beam', -1.6, 1.67, -132.28, 0.24, 0.05, 0.26, { plank: false });
  const bar = w.door('chamber', -0.9, Y, -146, 0, 1.8, 2.32, { mat: 'plankd', max: 1.8, locked: 'barred' });
  const straps = loose(w, (q) => {
    for (const h of [0.5, 1.2, 1.9]) q.board('iron', 0.9, h, 0, 1.75, 0.12, 0.09, { plank: false });
    q.board('iron', 1.5, 1.1, 0.06, 0.22, 0.32, 0.06, { plank: false });
  });
  straps.removeFromParent();
  bar.g.add(straps);
  b.at(0, Y, 0);
  // ---- a last few paces, and then the chamber
  room(-1.5, 1.5, -152, -146, H);
  for (const s of [-1, 1]) lay(b, 'brick', -152, -146, s * 1.5, 0, H, [], { ...opt, axis: 'z' });
  const R = 9,
    C = UNDER.heart,
    top = 6;
  room(-R, R, -171, -152, top);
  lay(b, 'brick', -R, R, -152, 0, top, [{ a: -1.5, b: 1.5, y0: 0, y1: 2.8 }], opt);
  lay(b, 'brick', -R, R, -171, 0, top, [], opt);
  for (const s of [-1, 1]) lay(b, 'brick', -171, -152, s * R, 0, top, [], { ...opt, axis: 'z' });
  // six standing places, three a side. The people in them were brought here in the long boxes
  const stand: Held[] = [];
  for (const s of [-1, 1])
    [-156, -160.4, -164.8].forEach((z, i) => {
      for (const e of [-1, 1]) b.slab('brick', s * (R - 0.6), 1.5, z + e * 0.95, 1.1, 3, 0.35, 0.8, 0.85);
      b.slab('brick', s * (R - 0.6), 3.1, z, 1.1, 0.3, 2.25, 0.8, 0.8);
      for (const e of [-1, 1]) b.solid(s * (R - 0.6), z + e * 0.95, 1.1, 0.35, 0, 3, { surf: 'brick' });
      stand.push({ id: (s > 0 ? 'ce' : 'cw') + i, x: s * (R - 0.75), y: 0, z, yaw: -s * Q });
    });
  // the organism: one trunk, and everything it has hold of
  const k = new Cords(),
    r = new Rng(31);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283,
      e = r.range(0.5, 0.95);
    k.add(
      [
        [C.x + Math.cos(a) * (1.7 + e), -0.1, C.z - 0.9 + Math.sin(a) * (1.5 + e)],
        [C.x + Math.cos(a + 0.3) * 0.75, 0.7, C.z - 0.9 + Math.sin(a + 0.3) * 0.7],
        [C.x + Math.cos(a + 0.9) * 0.5, 2.6, C.z - 0.9 + Math.sin(a + 0.9) * 0.5],
        [C.x + Math.cos(a + 1.6) * 0.8, 4.6, C.z - 0.9 + Math.sin(a + 1.6) * 0.8],
        [C.x + Math.cos(a + 2) * 2.6, 6.05, C.z - 0.9 + Math.sin(a + 2) * 2.4],
      ],
      0.2,
      0.3,
      i,
      16,
      7,
    );
  }
  for (const s of stand) {
    const d = Math.sign(s.x);
    for (let i = 0; i < 3; i++)
      k.add(
        [
          [C.x + d * (0.6 + i * 0.3), 0.05 + i * 1.9, C.z - 0.9],
          [C.x + d * 3.4, i === 1 ? 3.4 : 0.06, lerp(C.z, s.z, 0.45) + r.range(-0.6, 0.6)],
          [s.x - d * 1.0, i === 1 ? 2.9 : 0.06, s.z + r.range(-0.4, 0.4)],
          [s.x + d * 0.42, 0.7 + i * 0.55, s.z + r.range(-0.3, 0.3)],
        ],
        0.12,
        0.04,
        i + s.z,
        16,
        5,
      );
  }
  // along the passages too, thin as fingers: this is how it hears
  for (let i = 0; i < 5; i++) {
    const s = i % 2 ? 1 : -1;
    k.add(
      [
        [s * 1.36, 0.3 + i * 0.5, -152],
        [s * 1.38, 0.6 + i * 0.42, -149],
        [s * 1.36, 0.4 + i * 0.4, -146.2],
      ],
      0.07,
      0.04,
      i,
      8,
      5,
    );
    k.add(
      [
        [s * 6.86, 3.3 - i * 0.2, -145.8],
        [s * 6.8, 2.7 - i * 0.24, -141],
        [s * 6.84, 3.1 - i * 0.3, -136],
        [s * 5.4, 3.3, -132.2],
      ],
      0.08,
      0.03,
      i + 9,
      14,
      5,
    );
    k.add(
      [
        [s * 1.38, 2.6 - i * 0.12, -132],
        [s * 1.36, 2.62, -128.2],
        [s * 1.38, 2.5, -123.8],
        [s * 1.4, 2.7, -118.4],
      ],
      0.05,
      0.02,
      i + 20,
      14,
      5,
    );
  }
  const mass = k.put(w);
  // what holds her is separate, because it will be cut
  const hers = new Cords();
  for (let i = 0; i < 7; i++) {
    const a = -0.9 + i * 0.3;
    hers.add(
      [
        [C.x + Math.sin(a) * 1.5, 0.1 + (i % 3) * 0.5, C.z - 0.2],
        [C.x + Math.sin(a) * 1.05, 0.8 + (i % 4) * 0.35, C.z + 0.55],
        [C.x + Math.sin(a) * 0.2, 0.62 + (i % 5) * 0.2, C.z + 0.62],
      ],
      0.1,
      0.035,
      i,
      9,
      6,
      0.3,
    );
  }
  const hold = hers.put(w);
  b.solid(C.x, C.z - 0.9, 2.6, 2.0, 0, 5, { surf: 'wood' });
  const glow = [
    w.lights.add(C.x, 3.4, C.z + 1.6, 0xff6a30, 16, 13, { flicker: 0.08, prio: 5 }),
    w.lights.add(C.x, 2.4, -155.5, 0x8fa8dc, 9, 12, { prio: 3 }),
  ];
  w.halo(C.x, 2.6, C.z + 0.3, 3.2, 0.32, glow[0]);
  w.ref.under = {
    held,
    stand,
    cells,
    bar,
    glow,
    mass,
    hold,
    abby: { x: C.x, z: C.z + 0.62 },
    /** what the chamber looks like once it has been let go */
    dead: (v: boolean) => {
      glow[0].on = !v;
      hold.visible = !v;
      mass.position.y = v ? -0.02 : 0;
    },
  };
}
function margins(w: World) {
  const wall = (x: number, z: number, hx: number, hz: number) =>
    w.col.add({ x, z, hx, hz, y0: -6, y1: 18, sight: false, shot: false } as any);
  for (const s of [-1, 1]) for (let z = -44; z < 82; z += 10) wall(s * 25.4, z + 5, 0.5, 5.1);
  wall(0, 78, 27, 0.5);
  wall(0, -42.6, 27, 0.5);
  for (const s of [-1, 1])
    fence(w, [
      [s * 25, 44],
      [s * 24.6, 28],
    ]);
  fence(w, [
    [-23.6, 16.2],
    [-23.8, 4.6],
  ]);
}
