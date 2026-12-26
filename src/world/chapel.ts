import * as T from 'three';
import { World } from './world';
import { Builder } from './builder';
import { Collision } from './collision';
import { WATER, type Land, type PlantTools } from './terrain';
import { cabin, fence } from './layout';
import { Rng, dist2, distPath, fbm2, lerp, noise2, smooth } from '../core/math';
/** Chapter four's ground: a rise in the corn country just over the Tennessee line, the meeting house Ruth Bell keeps on it, and what is dug into the creek bank behind. All invented. North is -z. */
const Q = Math.PI / 2;
const rot = (yaw: number, x: number, z: number): [number, number] => [
  x * Math.cos(yaw) + z * Math.sin(yaw),
  -x * Math.sin(yaw) + z * Math.cos(yaw),
];
export const CHAPEL_PATHS: Record<string, number[][]> = {
  lane: [
    [4, 84],
    [6, 66],
    [-2, 50],
    [1, 34],
    [0, 22],
    [0, 10],
  ],
  west: [
    [-42, 4],
    [-30, 1],
    [-22, -2],
    [-10, -5],
  ],
  east: [
    [42, 10],
    [30, 5],
    [20, 3],
    [9, 2],
  ],
  forge: [
    [-1, 12],
    [-8, 9],
    [-15, 8],
  ],
  house: [
    [6, 9],
    [11, -4],
    [13, -10],
  ],
  creek: [
    [6, -12],
    [9, -22],
    [12, -34],
    [8, -44],
  ],
  bank: [
    [8, -44],
    [0, -45.5],
    [-12, -46],
    [-26, -44],
    [-40, -47],
  ],
};
export const BRANCH4 = [
  [48, -50],
  [26, -52],
  [8, -50],
  [-10, -52],
  [-28, -50],
  [-48, -54],
];
export const CHURCH = { x: 0, z: 0, hx: 4.4, hz: 7 };
export const CELLAR = { x: -1, z: -37.6, hx: 5.2, hz: 3.4 };
export const SHED = { x: -17.5, z: 6 };
export const HOUSE = { x: 17, z: -11 };
export const YARD = { x: -17, z: -17 };
export const WELL = { x: 8.5, z: 12.5 };
export const FREIGHT = { x: 0.2, z: 41 };
const flat = (x: number, z: number, cx: number, cz: number, r: number, f: number) =>
  1 - smooth(r, r + f, Math.hypot(x - cx, z - cz));
const box = (x: number, z: number, cx: number, cz: number, hx: number, hz: number, f: number) => {
  const d = Math.max(Math.abs(x - cx) - hx, Math.abs(z - cz) - hz);
  return 1 - smooth(0, f, d);
};
const fields = (x: number, z: number) =>
  smooth(24, 29, z) * smooth(82, 76, z) * smooth(3.4, 5, distPath(x, z, CHAPEL_PATHS.lane).d) * smooth(43, 40, Math.abs(x));
function height(x: number, z: number) {
  const rough = (fbm2(x * 0.2 + 3, z * 0.2, 3) - 0.5) * 0.24;
  let h = 0.35 + (fbm2(x * 0.035 + 21, z * 0.035 + 2, 3) - 0.5) * 1.9 + rough;
  h = Math.max(h, 0.05 + rough * 0.3);
  // the rise it stands on
  h = lerp(h, 1.9 + rough * 0.5, flat(x, z, 0, -4, 19, 17));
  h = lerp(h, 2.86 + rough * 0.4, flat(x, z, -1, -34, 8, 11) * smooth(-42, -40.4, z));
  // rows in the corn ground
  h += fields(x, z) * 0.06 * Math.sin((x * Math.PI * 2) / 1.7);
  h = lerp(h, Math.min(h, h * 0.94), 1 - smooth(1.2, 3, distPath(x, z, CHAPEL_PATHS.lane).d));
  // north of the bank it all falls to the creek
  const low = smooth(-40.4, -42.2, z);
  h = lerp(h, 0.05 + rough * 0.7, low * smooth(-66, -56, z));
  // a cart track graded down through it
  h = lerp(
    h,
    lerp(1.9, 0.05, smooth(-26, -45, z)),
    (1 - smooth(1.6, 4.4, distPath(x, z, CHAPEL_PATHS.creek).d)) * smooth(-20, -26, z),
  );
  const b = distPath(x, z, BRANCH4).d;
  h = lerp(h, -1.0, 1 - smooth(1.3, 3.8, b));
  // the room dug under the bank
  h = lerp(h, -0.12, box(x, z, CELLAR.x, CELLAR.z, CELLAR.hx + 1.0, CELLAR.hz + 0.9, 0.8));
  h = lerp(h, 0.0, box(x, z, CELLAR.x + 2, CELLAR.z - 5, 1.6, 2, 1.5));
  const edge = smooth(37, 47, Math.abs(x));
  return h + edge * 1.6 + smooth(-60, -72, z) * 1.6;
}
function splat(x: number, z: number): [number, number, number, number] {
  const e = (noise2(x * 0.7, z * 0.7) - 0.5) * 1.5;
  const p = Math.min(...Object.values(CHAPEL_PATHS).map((q) => distPath(x, z, q).d));
  let mud = 1 - smooth(0.7, 2.2, p + e);
  mud = Math.max(
    mud,
    1 - smooth(1.6, 3.2, distPath(x, z, BRANCH4).d),
    0.7 * flat(x, z, 0, 10, 2.5, 4),
    0.6 * flat(x, z, SHED.x + 3, SHED.z, 2.5, 3.5),
  );
  const soil = (1 - mud) * Math.max(fields(x, z), box(x, z, 21, 2, 3.4, 4.4, 0.8));
  const wood = Math.max(smooth(-46, -52, z), smooth(33, 38, Math.abs(x)) * smooth(26, 18, z), smooth(80, 84, z));
  const leaf = (1 - mud - soil) * Math.max(wood * 0.9, 0.55 * flat(x, z, YARD.x - 3, YARD.z - 3, 5, 6));
  return [leaf, mud, soil, Math.max(0, 1 - leaf - mud - soil)];
}
const built = (x: number, z: number) =>
  (Math.abs(x) < 9 && z > -11 && z < 15) ||
  dist2(x, z, SHED.x, SHED.z) < 7.5 ||
  dist2(x, z, HOUSE.x, HOUSE.z) < 8 ||
  (Math.abs(x - CELLAR.x) < 9 && Math.abs(z - CELLAR.z) < 8);
function trees(o: PlantTools) {
  const { r } = o;
  o.place('oak', YARD.x - 4.6, YARD.z - 3.4, 1.25);
  o.place('oak', 11.5, 17.5, 1.05);
  o.place('oak', 24, -20, 1.1);
  o.place('dead', -26, 12, 0.95);
  // an orchard, six and six
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 4; j++) o.place('oak', 25 + i * 4.4 + r.range(-0.4, 0.4), 11 + j * 4 + r.range(-0.4, 0.4), 0.42);
  for (let n = 0; n < 2600; n++) {
    const x = r.range(-58, 58),
      z = r.range(-86, 100);
    const wood = z < -46 || (Math.abs(x) > 36 && (z < 24 || Math.abs(x) > 44)) || z > 83;
    if (!wood || built(x, z) || o.onPath(x, z) < 2.8 || !o.clear(x, z, 1.4) || distPath(x, z, BRANCH4).d < 3.2) continue;
    if (!o.far(x, z, Math.abs(x) > 42 ? 3.6 : 5)) continue;
    const t = r.next();
    o.place(t < 0.62 ? 'oak' : t < 0.86 ? 'pine' : 'dead', x, z, r.range(0.8, 1.08));
  }
}
function growth(o: PlantTools) {
  const { r } = o;
  const N = Math.round(7600 * o.density);
  for (let n = 0; n < N; n++) {
    const x = r.range(-48, 48),
      z = r.range(-70, 92);
    if (!o.clear(x, z, 0.35)) continue;
    const p = o.onPath(x, z),
      h = o.H(x, z);
    if (p < 1.3 || h < WATER + 0.05) continue;
    const t = r.next();
    if (distPath(x, z, BRANCH4).d < 4) {
      if (t < 0.6) o.put(t < 0.34 ? 'reed' : 'fern', x, z, r.range(0.6, 1.1));
      continue;
    }
    if (fields(x, z) > 0.5) {
      if (t < 0.16) o.put('weed', x, z, r.range(0.4, 0.8));
      continue;
    }
    if (Math.hypot(x, z) < 26) {
      if (t < 0.42) o.put('grass', x, z, r.range(0.45, 0.85));
      continue;
    }
    if (t < 0.42) o.put('grass', x, z, r.range(0.7, 1.2));
    else if (t < 0.52) o.put('weed', x, z, r.range(0.6, 1));
    else if (t < 0.6 && p > 2.4 && (z < -44 || Math.abs(x) > 32)) o.put('shrub', x, z, r.range(0.6, 1.1));
    else if (t < 0.7 && z < -44) o.put('fern', x, z, r.range(0.8, 1.3));
  }
}
export const CHAPEL: Land = { id: 'chapel', height, splat, paths: CHAPEL_PATHS, trees, growth };

export function buildChapel(w: World) {
  w.ref.start = { x: 4, z: 78 };
  church(w);
  cellar(w);
  forge(w);
  cabin(w, 'ruth', HOUSE.x, HOUSE.z, -Q, { open: true, lit: true });
  well(w);
  graves(w);
  garden(w);
  corn(w);
  ditch(w);
  freight(w);
  yardThings(w);
  margins(w);
  for (const [x, z, r] of [
    [-5.6, 47.4, 1.8],
    [6.2, 37.6, 1.7],
    [4.4, 17.8, 1.6],
    [11.2, 11.4, 1.5],
    [-13.5, -45.8, 1.9],
  ])
    w.wallow(x, z, r);
}
/** one door the dead can come through: the leaf, the boards across it, and how much of both is left */
export interface Breach {
  id: string;
  name: string;
  door: any;
  /** where to stand on each side */
  out: { x: number; z: number };
  in: { x: number; z: number };
  x: number;
  y: number;
  z: number;
  yaw: number;
  boards: T.Object3D[];
  hp: number;
  max: number;
  broken: boolean;
  shake: number;
}
function church(w: World) {
  const { x: X, z: Z, hx, hz } = CHURCH,
    y = Math.max(w.H(X - 4, Z + 7), w.H(X + 4, Z + 7), w.H(X - 4, Z - 7), w.H(X + 4, Z - 7), w.H(X, Z)) + 0.34,
    b = w.b.at(X, y, Z);
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + 6 });
  w.keep(X, Z, hx + 0.8, hz + 2.2);
  const top = 3.7,
    rise = 2.5,
    g = (t: number) => rise * (1 - Math.abs(t * 2 - 1));
  // white boards outside, bare planks in; three tall windows a side
  const WZ = [-2.1, -0.1, 4.6],
    WE = [-4.6, -2.0, 4.6];
  const win = (z: number) => ({ a: z - 0.45, b: z + 0.45, y0: 1.15, y1: 2.75 });
  b.wall('white', -hx, hx, hz, -0.1, top, [{ a: -0.8, b: 0.8, y0: 0, y1: 2.3 }], { gable: g, horiz: true });
  b.wall('white', -hx, hx, -hz, -0.1, top, [{ a: -0.45, b: 0.45, y0: 1.5, y1: 2.8 }], { gable: g, horiz: true });
  b.wall('white', -hz, hz, -hx, -0.1, top, [{ a: -5.4, b: -4.3, y0: 0, y1: 2.1 }, ...WZ.map(win)], { axis: 'z', horiz: true });
  b.wall('white', -hz, hz, hx, -0.1, top, [{ a: 1.3, b: 2.4, y0: 0, y1: 2.1 }, ...WE.map(win)], { axis: 'z', horiz: true });
  b.floor('floor', -hx, hx, -hz, hz, 0, { along: 'z' });
  b.gable('plankd', -hx, hx, -hz, hz, top + 0.03, rise, { over: 0.45, ridge: 'z' } as any);
  for (const x of [-hx, hx]) for (const z of [-hz, hz]) b.post('beam', x, z, -0.9, top, 0.2, false);
  for (const z of [-4.2, -0.9, 2.4, 5.4]) {
    b.beam('beam', [-hx, top - 0.05, z], [hx, top - 0.05, z], 0.17);
    b.beam('beam', [-1.7, top, z], [0, top + rise - 0.2, z], 0.1);
    b.beam('beam', [1.7, top, z], [0, top + rise - 0.2, z], 0.1);
  }
  for (const x of [-hx, 0, hx]) for (const z of [-6.6, -2.2, 2.2, 6.6]) b.slab('brick', x, -0.6, z, 0.5, 1.1, 0.5, 0.8, 0.7);
  // window bars, and shutters stood open against the wall
  for (const [x, L] of [
    [-hx, WZ],
    [hx, WE],
  ] as [number, number[]][])
    for (const z of L) {
      b.board('beam', x, 1.95, z, 0.05, 1.6, 0.05, { plank: false });
      b.board('beam', x, 1.95, z, 0.05, 0.05, 0.9, { plank: false });
      b.board('plankd', x + Math.sign(x) * 0.13, 1.95, z - 0.72, 0.04, 1.66, 0.46);
      b.board('plankd', x + Math.sign(x) * 0.13, 1.95, z + 0.72, 0.04, 1.66, 0.46);
      b.board('beam', x + Math.sign(x) * 0.08, 1.1, z, 0.22, 0.07, 1.06, { plank: false });
    }
  // steps
  for (let k = 0; k < 3; k++) {
    b.board('plankd', 0, -0.12 - k * 0.17, hz + 0.32 + k * 0.36, 2.3, 0.08, 0.4);
    b.solid(0, hz + 0.32 + k * 0.36, 2.3, 0.4, -0.9, -0.08 - k * 0.17, { walk: true, solid: false, sight: false, surf: 'wood' });
  }
  for (const [x, z] of [
    [-hx - 0.4, -4.85],
    [hx + 0.4, 1.85],
  ]) {
    b.board('plankd', x, -0.18, z, 0.6, 0.08, 1.3);
    b.solid(x, z, 0.6, 1.3, -0.9, -0.14, { walk: true, solid: false, sight: false, surf: 'wood' });
  }
  // the bell in its little house on the ridge, and the rope that comes down inside the door
  const by = top + rise - 0.55,
    bz = 5.0;
  b.board('white', 0, by + 0.35, bz, 1.5, 0.9, 1.5, { uv: 0.8 });
  for (const s of [-0.6, 0.6]) for (const t of [-0.6, 0.6]) b.beam('beam', [s, by + 0.7, bz + t], [s, by + 2.1, bz + t], 0.13);
  b.board('white', 0, by + 2.12, bz, 1.6, 0.12, 1.6);
  for (let k = 0; k < 6; k++)
    b.board('plankd', 0, by + 2.24 + k * 0.17, bz, 1.7 - k * 0.27, 0.17, 1.7 - k * 0.27, { plank: false });
  b.beam('beam', [-0.6, by + 1.95, bz], [0.6, by + 1.95, bz], 0.1);
  const bell = w.one('works', 'bell', X, y + by + 1.86, Z + bz, 0, 0.75);
  b.beam('cloth', [2.1, 1.05, 6.3], [0.3, by + 0.4, bz], 0.03);
  b.board('cloth', 2.1, 1.02, 6.3, 0.07, 0.24, 0.07, { plank: false, shade: 0.8 });
  // benches, eight of them, all turned the one way
  for (let r = 0; r < 4; r++)
    for (const s of [-1, 1]) {
      const z = 3.4 - r * 1.35;
      if (s > 0 && r === 1) continue; // left out so the east door will open
      b.board('planks', s * 2.45, 0.44, z, 2.3, 0.05, 0.36);
      b.board('planks', s * 2.45, 0.78, z + 0.19, 2.3, 0.26, 0.035, { rx: 0.1 });
      for (const q of [-1, 0, 1]) b.board('beam', s * 2.45 + q * 1.0, 0.21, z, 0.06, 0.42, 0.32, { plank: false });
      b.solid(s * 2.45, z, 2.3, 0.4, 0, 0.92, { sight: false, vault: true });
    }
  // a stand for the book, a stove, two lamps
  b.board('beam', -1.0, 0.55, -4.5, 0.12, 1.1, 0.12, { plank: false });
  b.board('planks', -1.0, 1.13, -4.5, 0.66, 0.05, 0.5, { rx: -0.35 });
  b.solid(-1.0, -4.5, 0.6, 0.45, 0, 1.1, { sight: false });
  w.prop('guns', 'paper', X - 1.0, Z - 4.48, { y: y + 1.17, s: 1.7, col: false, tilt: -0.35 });
  b.slab('iron', 3.5, 0.55, -5.4, 0.62, 0.7, 0.85, 1);
  for (const [a, c] of [
    [-0.24, -0.34],
    [0.24, -0.34],
    [-0.24, 0.34],
    [0.24, 0.34],
  ])
    b.board('iron', 3.5 + a, 0.1, -5.4 + c, 0.05, 0.22, 0.05, { plank: false });
  b.beam('iron', [3.5, 0.9, -5.6], [3.5, 3.6, -5.6], 0.14);
  b.solid(3.5, -5.4, 0.7, 0.9, 0, 1, { sight: false });
  w.ref.stove = w.lights.add(X + 3.0, y + 0.6, Z - 5.0, 0xff8436, 8, 6, { flicker: 0.3 });
  w.lamp(X - 3.9, y + 1.5, Z + 0.9, 1.6, 10);
  w.lamp(X + 3.9, y + 1.5, Z - 3.3, 1.6, 10);
  w.lights.add(X, y + 2.7, Z + 0.4, 0xffb36a, 30, 15, { flicker: 0.05, prio: 9 });
  w.lamp(X - 1.75, y + 1.62, Z + 6.6, 0.6, 8);
  w.lamp(X + 1.75, y + 1.62, Z + 6.6, 0.6, 8);
  for (const x of [-1.75, 1.75]) b.board('beam', x, 1.58, 6.8, 0.3, 0.05, 0.36, { plank: false });
  for (const [x, z] of [
    [-4.15, 0.9],
    [4.15, -3.3],
  ])
    b.board('beam', x, 1.46, z, 0.5, 0.05, 0.3, { plank: false });
  w.prop('props', 'crate', X - 3.7, Z + 6.3, { y, yaw: 0.1 });
  w.prop('props', 'barrel', X + 3.8, Z + 6.3, { y, col: 'cyl', s: 0.9 });
  w.prop('props', 'basket', X - 3.8, Z - 6.4, { y, col: false });
  // boards on the floor behind the stand that are not nailed down
  const hatch = new T.Group(),
    hb = new Builder(new Collision());
  hb.at(0, 0, 0);
  for (let k = 0; k < 5; k++) hb.board('floor', 0.1 + k * 0.2, 0.03, 0.55, 0.19, 0.05, 1.1);
  hb.board('beam', 0.5, 0.07, 0.25, 1.0, 0.03, 0.09, { plank: false });
  hb.board('beam', 0.5, 0.07, 0.85, 1.0, 0.03, 0.09, { plank: false });
  hatch.add(hb.mesh(w.mats));
  hatch.position.set(X + 0.3, y, Z - 6.35);
  w.group.add(hatch);
  b.board('beam', 0.8, 0.012, -5.8, 0.96, 0.02, 1.06, { plank: false, shade: 0.12 });
  w.ref.hinges = { x: X, y, z: Z };
  w.ref.hatch = { x: X + 0.8, y: y + 0.1, z: Z - 5.8, g: hatch, open: 0 };
  w.ref.church = { x: X, y, z: Z, hx, hz, bell, at: (x: number, z: number, h = 0) => ({ x: X + x, y: y + h, z: Z + z }) };
  w.ref.rope = { x: X + 2.1, y: y + 1.1, z: Z + 6.3 };
  // the three ways in
  const mk = (
    id: string,
    name: string,
    dx: number,
    dz: number,
    yaw: number,
    wd: number,
    h: number,
    max: number,
    out: number[],
    ins: number[],
  ): Breach => {
    const [a, c] = rot(yaw, wd / 2, 0);
    const door = w.door(id, X + dx - a, y, Z + dz - c, yaw, wd, h, { mat: 'planks', max });
    const boards: T.Object3D[] = [];
    for (let k = 0; k < 4; k++) {
      const bb = new Builder(new Collision());
      bb.at(0, 0, 0);
      bb.board('plankd', 0, 0, 0, wd + 0.5, 0.17, 0.05, { rz: (k % 2 ? 1 : -1) * (0.05 + k * 0.03) });
      const m = bb.mesh(w.mats),
        gq = new T.Group();
      gq.add(m);
      const inward = Math.sign(ins[0] - dx || 0) || 0,
        iz = Math.sign(ins[1] - dz || 0) || 0;
      gq.position.set(
        X + dx + (Math.abs(Math.sin(yaw)) > 0.5 ? inward * 0.14 : 0),
        y + 0.45 + k * 0.45,
        Z + dz + (Math.abs(Math.sin(yaw)) > 0.5 ? 0 : iz * 0.14),
      );
      gq.rotation.y = yaw;
      gq.visible = false;
      w.group.add(gq);
      boards.push(gq);
    }
    return {
      id,
      name,
      door,
      out: { x: X + out[0], z: Z + out[1] },
      in: { x: X + ins[0], z: Z + ins[1] },
      x: X + dx,
      y,
      z: Z + dz,
      yaw,
      boards,
      hp: 100,
      max: 100,
      broken: false,
      shake: 0,
    };
  };
  w.ref.breach = [
    mk('church', 'front doors', 0, hz, 0, 1.6, 2.28, -1.8, [0, hz + 1.5], [0, hz - 1.4]),
    mk('cwest', 'west door', -hx, -4.85, Q, 1.1, 2.08, 1.8, [-hx - 1.3, -4.85], [-hx + 1.3, -4.85]),
    mk('ceast', 'east door', hx, 1.85, Q, 1.1, 2.08, -1.8, [hx + 1.3, 1.85], [hx - 1.3, 1.85]),
  ] as Breach[];
}
/** a root cellar to anybody who asks. The back wall is a door */
function cellar(w: World) {
  const { x: X, z: Z, hx, hz } = CELLAR,
    y = 0.02,
    b = w.b.at(X, y, Z);
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: 5 });
  w.keep(X, Z, hx + 1.4, hz + 1.4);
  const H = 2.55;
  b.slab('dirtfloor', 0, 0, 0, hx * 2, 0.06, hz * 2, 0.4, 1);
  b.solid(0, 0, hx * 2, hz * 2, -0.4, 0.03, { walk: true, solid: false, sight: false, surf: 'dirt' });
  b.wall('plankd', -hx, hx, hz, -0.1, H, [], { horiz: true });
  b.wall('plankd', -hz, hz, -hx, -0.1, H, [], { horiz: true, axis: 'z' });
  b.wall('plankd', -hz, hz, hx, -0.1, H, [], { horiz: true, axis: 'z' });
  b.wall('plankd', -hx, hx, -hz, -0.1, H, [{ a: 1.45, b: 2.55, y0: 0, y1: 2.0 }], { horiz: true });
  for (let k = 0; k <= 10; k++)
    b.board('plankd', -hx + (k + 0.5) * ((hx * 2) / 11), H + 0.04, 0, (hx * 2) / 11 - 0.02, 0.07, hz * 2 + 0.4);
  b.slab('dirtfloor', 0, H + 0.3, 0.2, hx * 2 + 3.6, 0.45, hz * 2 + 2.6, 0.4, 0.9);
  for (const x of [-3.4, 0, 3.4]) {
    b.beam('beam', [x, H - 0.05, -hz], [x, H - 0.05, hz], 0.2);
    for (const z of [-hz + 0.12, hz - 0.12]) b.post('beam', x, z, 0, H - 0.1, 0.16, false);
  }
  b.post('beam', 0, 0.9, 0, H - 0.1, 0.18);
  // the ladder up
  const lx = 4.3,
    lz = 2.4;
  w.prop('props', 'ladder', X + lx, Z + lz + 0.5, { y, col: false, tilt: -0.14 });
  w.ref.ladder = { x: X + lx, y: y + 1, z: Z + lz };
  // her table, and the wall above it
  w.prop('props', 'table', X - 2.6, Z + 1.9, { y, s: 1.1, yaw: 0 });
  w.lamp(X - 3.15, y + 0.89, Z + 1.95, 17, 9, 'oillamp');
  w.prop('props', 'stool', X - 2.4, Z + 0.95, { y });
  w.prop('props', 'stool', X - 3.6, Z + 0.7, { y, yaw: 0.7 });
  for (let k = 0; k < 3; k++)
    w.prop('guns', 'paper', X - 2.9 + k * 0.32, Z + 1.8 + (k % 2) * 0.12, {
      y: y + 0.885,
      yaw: 0.4 + k * 1.3,
      s: 1.5,
      col: false,
    });
  // eleven years of paper: a map drawn on sacking, bills pinned round it, and red thread
  b.board('burlap', -2.6, 1.55, hz - 0.13, 2.3, 1.35, 0.03, { plank: false, shade: 1.35 });
  const r = new Rng(5);
  const pins: number[][] = [];
  for (let k = 0; k < 24; k++) {
    const a = (k % 8) * 0.56 - 2.0 + r.range(-0.08, 0.08),
      h = 0.95 + Math.floor(k / 8) * 0.55 + r.range(-0.08, 0.08);
    const px = -2.6 + a * 0.98;
    if (k % 3) b.board('cloth', px, h, hz - 0.16, 0.2, 0.27, 0.008, { plank: false, rz: r.range(-0.16, 0.16), shade: 1.25 });
    if (k % 2) pins.push([px, h + 0.09, hz - 0.17]);
  }
  const red = new T.LineBasicMaterial({ color: 0x9c2a1e });
  const pt: T.Vector3[] = [];
  for (let k = 0; k < pins.length - 1; k += 1)
    pt.push(
      new T.Vector3(X + pins[k][0], y + pins[k][1], Z + pins[k][2]),
      new T.Vector3(
        X + pins[(k * 3 + 2) % pins.length][0],
        y + pins[(k * 3 + 2) % pins.length][1],
        Z + pins[(k * 3 + 2) % pins.length][2],
      ),
    );
  w.group.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pt), red));
  w.ref.wall = { x: X - 2.6, y: y + 1.5, z: Z + hz - 0.3 };
  w.ref.desk4 = { x: X - 2.6, y: y + 0.9, z: Z + 1.8 };
  // shelves, sacks, pallets
  for (const h of [0.6, 1.15, 1.7]) b.board('planks', -hx + 0.28, h, -1.4, 0.42, 0.04, 2.9);
  for (let k = 0; k < 11; k++)
    w.prop('props', k % 3 === 0 ? 'pot' : 'jug', X - hx + 0.28, Z - 2.7 + (k % 5) * 0.62, {
      y: y + 0.62 + Math.floor(k / 5) * 0.55,
      s: 0.7,
      col: false,
      yaw: k,
    });
  b.solid(-hx + 0.28, -1.4, 0.42, 2.9, 0, 1.8, { sight: false });
  for (const [x, z] of [
    [4.3, -0.6],
    [4.3, 0.8],
    [2.6, 2.55],
    [0.9, 2.55],
  ]) {
    const side = x > 4;
    b.board('planks', x, 0.16, z, side ? 1.5 : 0.85 * 1.7, 0.05, 0.9);
    b.board('cloth', x, 0.25, z, side ? 1.45 : 1.4, 0.12, 0.84, { plank: false, shade: 0.75 + ((x * 7 + z * 3) % 1) * 0.3 });
  }
  w.ref.bed4 = { x: X + 0.9, y: y + 0.4, z: Z + 2.5 };
  w.prop('props', 'barrel', X - 4.6, Z + 2.9, { y, col: 'cyl', s: 0.9 });
  w.prop('props', 'crate', X - 0.6, Z - 2.9, { y, yaw: 0.1 });
  w.prop('props', 'crate', X - 1.2, Z - 2.85, { y, yaw: 0.3, s: 0.9 });
  w.ref.stores = { x: X - 0.9, y: y + 0.6, z: Z - 2.7 };
  w.lamp(X + 1.0, y + 1.72, Z - 2.9, 15, 9);
  b.board('beam', 1.0, 1.68, -3.1, 0.3, 0.05, 0.4, { plank: false });
  w.lamp(X - 4.7, y + 1.19, Z - 1.2, 12, 8);
  w.ref.cellarDoor = w.door('cellar', X + 1.45, y, Z - hz, 0, 1.1, 2.0, { mat: 'plankd', max: 1.8, locked: 'barred' });
  w.ref.cellar = { x: X, y, z: Z, at: (x: number, z: number, h = 0) => ({ x: X + x, y: y + h, z: Z + z }) };
}
/** an open shed with a fire in it. Not his, but it knows him */
function forge(w: World) {
  const { x: X, z: Z } = SHED,
    y = Math.max(w.H(X, Z), w.H(X + 2, Z + 2), w.H(X - 2, Z - 2)) + 0.05,
    b = w.b.at(X, y, Z);
  w.rain.rooms.push({ x: X, z: Z, hx: 3, hz: 2.7, top: y + 4 });
  w.keep(X, Z, 3.6, 3.3);
  const g = (t: number) => 1.5 * (1 - Math.abs(t * 2 - 1));
  b.wall('planks', -2.7, 2.7, -3, -0.3, 2.5, [{ a: -0.6, b: 0.5, y0: 1.2, y1: 1.9 }], { axis: 'z', gable: g });
  b.wall('planks', -3, 0.4, -2.7, -0.3, 2.5, []);
  b.wall('planks', -3, 0.4, 2.7, -0.3, 2.5, []);
  for (const z of [-2.6, 0, 2.6]) b.post('beam', 2.9, z, -0.3, 2.5, 0.17);
  b.beam('beam', [2.9, 2.5, -2.8], [2.9, 2.5, 2.8], 0.16);
  b.gable('plankd', -3, 3, -2.7, 2.7, 2.55, 1.5, { ridge: 'x', over: 0.4 } as any);
  b.slab('dirtfloor', 0, 0.0, 0, 6, 0.06, 5.4, 0.4, 1);
  b.solid(0, 0, 6, 5.4, -0.4, 0.03, { walk: true, solid: false, sight: false, surf: 'dirt' });
  b.slab('brick', -2.1, 0.42, -1.3, 1.4, 0.84, 1.5, 0.8);
  b.board('coal', -2.1, 0.87, -1.3, 1.1, 0.05, 1.2, { plank: false });
  for (const [x, z, sx, sz] of [
    [-2.1, -1.98, 1.4, 0.14],
    [-2.1, -0.62, 1.4, 0.14],
    [-2.74, -1.3, 0.14, 1.5],
  ])
    b.slab('brick', x, 0.94, z, sx, 0.2, sz, 0.8, 0.9);
  for (let k = 0; k < 16; k++) b.slab('brick', -2.4, 2.0 + k * 0.07, -1.3, 1.1 - k * 0.03, 0.07, 1.3 - k * 0.04, 0.8, 0.7);
  b.slab('brick', -2.45, 4.0, -1.3, 0.62, 2.2, 0.62, 0.8, 0.85);
  b.solid(-2.1, -1.3, 1.4, 1.5, 0, 1, { sight: false, surf: 'brick' });
  w.ref.forge4 = { x: X - 2.0, y: y + 0.95, z: Z - 1.3 };
  w.ref.forge4Light = w.lights.add(X - 1.7, y + 1.4, Z - 1.1, 0xff9448, 14, 10, { flicker: 0.35, prio: 1.6 });
  w.ref.forge4Fire = w.fires.add(X - 2.1, y + 0.9, Z - 1.3, 0.85, 0.7);
  w.halo(X - 2.1, y + 1.15, Z - 1.3, 1.2, 0.45, w.ref.forge4Light);
  w.prop('works', 'bellows', X - 2.3, Z + 0.5, { y, yaw: 0, s: 0.9 });
  w.prop('props', 'stump', X - 0.2, Z - 0.4, { y: y - 0.02, s: 0.82, col: false });
  w.prop('works', 'anvil', X - 0.2, Z - 0.4, { y: y + 0.36, yaw: Q });
  w.ref.anvil = w.ref.anvil4 = { x: X - 0.2, y: y + 0.8, z: Z - 0.4 };
  w.prop('props', 'barrel', X - 1.0, Z - 2.1, { y, col: 'cyl', s: 0.9 });
  w.prop('props', 'crate', X - 2.4, Z + 2.1, { y, yaw: 0.15 });
  w.prop('props', 'wheel', X - 0.8, Z + 2.55, { y, tilt: -0.12, col: false });
  b.board('floor', 0.9, 0.86, 2.3, 1.7, 0.06, 0.6);
  for (const x of [0.15, 1.65]) b.board('beam', x, 0.42, 2.3, 0.09, 0.84, 0.5, { plank: false });
  b.solid(0.9, 2.3, 1.7, 0.6, 0, 0.9, { sight: false });
  w.ref.bench4 = { x: X + 0.9, y: y + 0.95, z: Z + 2.2 };
  w.prop('works', 'shackles', X + 0.6, Z + 2.3, { y: y + 0.9, col: false });
  w.lamp(X + 1.4, y + 0.89, Z + 2.35, 6, 7);
  // a mule rail outside
  b.beam('beam', [4.8, 0.95, -1.8], [4.8, 0.95, 1.8], 0.1);
  for (const z of [-1.7, 1.7]) b.beam('beam', [4.8, -0.4, z], [4.8, 1.05, z], 0.13);
  b.solid(4.8, 0, 0.16, 3.6, 0, 1.05, { sight: false, vault: true });
}
function well(w: World) {
  const { x, z } = WELL,
    y = w.H(x, z),
    b = w.b.at(x, y, z, 0.3);
  w.keep(x, z, 2, 2);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 6.283;
    w.b
      .at(x + Math.cos(a) * 0.72, y, z + Math.sin(a) * 0.72, -a)
      .slab('brick', 0, 0.35, 0, 0.24, 0.9, 0.4, 0.8, 0.85 + (k % 3) * 0.06);
  }
  w.b.at(x, y, z, 0.3);
  b.board('beam', 0, 0.3, 0, 1.2, 0.02, 1.2, { plank: false, shade: 0.12 });
  for (const s of [-0.95, 0.95]) b.beam('beam', [s, -0.3, 0], [s, 2.2, 0], 0.13);
  b.beam('beam', [-1.1, 1.75, 0], [1.1, 1.75, 0], 0.13);
  for (const s of [-1, 1])
    for (let k = 0; k < 3; k++) b.board('plankd', 0, 2.42 - k * 0.13, s * (0.14 + k * 0.26), 2.4, 0.03, 0.3, { rx: s * 0.46 });
  b.beam('cloth', [0.1, 1.75, 0], [0.1, 0.95, 0], 0.025);
  w.prop('props', 'bucket', x + 0.1, z, { y: y + 0.8, col: false, s: 0.8 });
  w.col.add({ kind: 1, x, z, r: 0.9, y0: y - 1, y1: y + 0.85, sight: false } as any);
  w.ref.well = { x, y: y + 0.9, z };
}
/** the people who got this far, and the ones Ruth has only names for */
function graves(w: World) {
  const { x: X, z: Z } = YARD,
    r = new Rng(3);
  w.keep(X, Z, 6.4, 5.6);
  fence(w, [
    [X + 6, Z + 5],
    [X + 6, Z - 5],
    [X - 6, Z - 5],
    [X - 6, Z + 5],
    [X + 1.2, Z + 5],
  ]);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const x = X - 3.6 + i * 2.3 + r.range(-0.2, 0.2),
        z = Z - 2.9 + j * 2.6 + r.range(-0.2, 0.2);
      if (i === 0 && j === 0) continue;
      const y = w.H(x, z),
        b = w.b.at(x, y, z, r.range(-0.12, 0.12));
      if ((i + j) % 3) {
        b.board('plankd', 0, 0.34, 0, 0.36, 0.95, 0.05, { rz: r.range(-0.09, 0.09), rx: r.range(-0.06, 0.06) });
        w.col.add({ x, z, hx: 0.2, hz: 0.06, y0: y, y1: y + 0.8, sight: false } as any);
      } else w.prop('props', 'rock', x, z, { y: y - 0.05, s: 0.26, yaw: r.range(0, 3), col: false });
      b.board('ground' in w.mats ? 'dirtfloor' : 'dirtfloor', 0, 0.03, 0.95, 0.75, 0.12, 1.6, { plank: false, shade: 0.9 });
    }
  w.ref.graves = { x: X - 1.2, y: w.H(X, Z) + 0.6, z: Z + 0.4 };
}
function garden(w: World) {
  w.keep(21, 2, 3.6, 4.6);
  fence(w, [
    [17.4, -2.6],
    [24.6, -2.6],
    [24.6, 6.6],
    [17.4, 6.6],
    [17.4, 3.4],
  ]);
  const r = new Rng(9);
  for (let i = 0; i < 5; i++)
    for (let k = 0; k < 8; k++) {
      const x = 18.4 + i * 1.3,
        z = -1.8 + k * 1.05,
        y = w.H(x, z),
        b = w.b.at(x, y, z, r.range(0, 3));
      // winter greens, two crossed leaves each
      for (const a of [0.5, -0.5])
        b.board('grass' in w.mats ? 'grass' : 'burlap', 0, 0.16, 0, 0.34, 0.02, 0.34, { plank: false, rz: a, shade: 0.8 });
    }
  w.ref.garden = { x: 19, y: w.H(19, 0) + 0.4, z: 3.8 };
}
/** cut corn, stood up in shocks to dry */
function corn(w: World) {
  const r = new Rng(12);
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 6; j++) {
      const x = -37 + i * 6.6 + r.range(-0.7, 0.7),
        z = 31 + j * 8.4 + r.range(-0.8, 0.8);
      if (distPath(x, z, CHAPEL_PATHS.lane).d < 4.4 || Math.abs(x) > 40 || r.next() < 0.14) continue;
      const y = w.H(x, z);
      w.keep(x, z, 0.9, 0.9);
      const b = w.b.at(x, y, z, r.range(0, 3));
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * 6.283;
        b.beam(
          'cane',
          [Math.cos(a) * 0.72, -0.1, Math.sin(a) * 0.72],
          [Math.cos(a + 0.4) * 0.16, 1.75 + (k % 3) * 0.16, Math.sin(a + 0.4) * 0.16],
          0.24,
        );
      }
      b.board('cloth', 0, 1.3, 0, 0.5, 0.06, 0.5, { plank: false, ry: 0.4, shade: 0.8 });
      w.col.add({ kind: 1, x, z, r: 0.55, y0: y - 1, y1: y + 1.8 } as any);
      w.cover.push({ x, z, r: 1.4 });
    }
}
/** a dry ditch across the front of the yard, and what can be poured in it */
function ditch(w: World) {
  const F: any[] = [];
  for (let k = 0; k < 5; k++) {
    const x = -7.6 + k * 3.8,
      z = 21.6 + Math.sin(k * 1.7) * 0.4;
    const f = w.bigFire(x, w.H(x, z) - 0.02, z, 1.25, 0.85, k % 2 ? 0.01 : 13, 11);
    f.set(false);
    F.push({ ...f, x, z });
  }
  const b = w.b.at(0, 0, 0);
  for (let k = 0; k < 16; k++) {
    const x = -9 + k * 1.2,
      z = 21.6 + Math.sin(k * 0.6) * 0.4;
    b.board('beam', x, w.H(x, z) + 0.01, z, 1.4, 0.03, 0.75, { plank: false, shade: 0.3, ry: Math.sin(k) * 0.2 });
  }
  w.ref.ditch = { x: 0, y: w.H(0, 21.6) + 0.3, z: 21.6, F };
}
/** the freight company's wagon. It has the company's name on the side, and it has brought no freight */
function freight(w: World) {
  const g = new T.Group(),
    bb = new Builder(new Collision());
  bb.at(0, 0, 0);
  bb.floor('planks', -1.05, 1.05, -2.3, 2.3, 0.95, { col: false });
  for (const x of [-1.05, 1.05]) {
    bb.board('plankd', x, 1.15, 0, 0.07, 0.4, 4.6);
    for (let k = 0; k <= 10; k++) bb.board('iron', x, 1.95, -2.2 + k * 0.44, 0.045, 1.7, 0.045, { plank: false });
    bb.board('plankd', x, 2.8, 0, 0.09, 0.12, 4.7);
  }
  for (let k = 0; k <= 5; k++) bb.board('iron', -1 + k * 0.4, 1.95, -2.3, 0.045, 1.7, 0.045, { plank: false });
  bb.board('plankd', 0, 2.88, 0, 2.3, 0.06, 4.8);
  bb.beam('beam', [0, 0.75, 2.3], [0, 0.45, 5.2], 0.12);
  bb.beam('beam', [-1.2, 0.5, -1.5], [1.2, 0.5, -1.5], 0.11);
  bb.beam('beam', [-1.2, 0.5, 1.5], [1.2, 0.5, 1.5], 0.11);
  g.add(bb.mesh(w.mats));
  for (const [x, z] of [
    [-1.22, 1.5],
    [1.22, 1.5],
    [-1.22, -1.5],
    [1.22, -1.5],
  ]) {
    const m = w.one('props', 'wheel', 0, 0, 0, 0, 1.12);
    m.removeFromParent();
    m.position.set(x, 0, z);
    g.add(m);
  }
  const { x, z } = FREIGHT;
  g.position.set(x, w.H(x, z), z);
  g.rotation.y = Math.PI + 0.12;
  g.visible = false;
  w.group.add(g);
  const col = w.b.at(x, w.H(x, z), z, 0.12).solid(0, 0, 2.4, 4.8, 0, 2.6) as any;
  col.on = false;
  w.ref.freight = { x, z, g, col };
}
function yardThings(w: World) {
  for (const x of [-3.3, 3.3]) {
    const y = w.H(x, 23.4);
    w.b.at(x, y, 23.4).slab('brick', 0, 0.9, 0, 0.62, 2.2, 0.62, 0.8);
    w.b.board('white', 0, 2.06, 0, 0.8, 0.12, 0.8, { plank: false });
    w.col.add({ x, z: 23.4, hx: 0.31, hz: 0.31, y0: y - 1, y1: y + 2.1, surf: 'brick' } as any);
  }
  for (const [x, z] of [
    [-9.6, 16.4],
    [3.8, 13.2],
  ]) {
    const y = w.H(x, z);
    w.b.at(x, y, z).beam('beam', [0, -0.5, 0], [0, 1.75, 0], 0.27);
    w.b.beam('iron', [-0.22, 1.35, 0], [0.22, 1.35, 0], 0.05);
    w.col.add({ kind: 1, x, z, r: 0.2, y0: y - 1, y1: y + 2.1, tag: 'post' } as any);
  }
  // wood split and stacked, a block to split it on
  for (let k = 0; k < 12; k++)
    w.prop('props', 'log', -8.6 + (k % 4) * 0.02, -9.4 - (k % 4) * 0.32, {
      y: w.H(-8.6, -9.6) + Math.floor(k / 4) * 0.27,
      yaw: 0,
      s: 0.8,
      col: k === 1,
    });
  w.prop('props', 'stump', -10.6, -8.2, { s: 0.8 });
  w.prop('tools', 'axe', -10.6, -8.2, { y: w.H(-10.6, -8.2) + 0.5, col: false, tilt: 2.6 });
  w.ref.block = { x: -10.6, y: w.H(-10.6, -8.2) + 0.6, z: -8.2 };
  // seats under the tree
  for (const [x, z, yaw] of [
    [11.4, 14.6, 0.2],
    [13.6, 16.2, 1.4],
  ])
    w.prop('props', 'log', x, z, { yaw, s: 0.95, vault: true });
  for (const [x, z] of [
    [-5.6, 14.6],
    [6.2, 15],
    [-9.4, -3.4],
    [9.4, 5.4],
  ])
    w.torch(x, w.H(x, z) + 1.8, z, { post: true, power: 15 });
  // the churchyard rail, broken where the paths go through
  fence(w, [
    [-3, 23.4],
    [-14, 22.6],
    [-26, 18],
    [-27, 4.4],
  ]);
  fence(w, [
    [3, 23.4],
    [14, 22.8],
    [22, 20],
  ]);
  fence(w, [
    [-27, -3],
    [-26, -23],
    [-12, -26],
  ]);
  fence(w, [
    [27, 0],
    [28, -18],
    [16, -27],
  ]);
}
function margins(w: World) {
  const wall = (x: number, z: number, hx: number, hz: number) =>
    w.col.add({ x, z, hx, hz, y0: -6, y1: 14, sight: false, shot: false } as any);
  for (const x of [-42.5, 42.5]) for (let z = -62; z < 88; z += 10) wall(x, z + 5, 0.5, 5.1);
  wall(0, 86, 44, 0.5);
  wall(0, -60, 44, 0.5);
  // the bank on either side of the cellar is too steep to climb
  wall(-26, -41.2, 18.6, 0.4);
  wall(4.9, -41.2, 0.6, 0.4);
}
