import * as T from 'three';
import { World } from './world';
import { Builder } from './builder';
import { Collision } from './collision';
import { WATER, type Land, type PlantTools } from './terrain';
import { fence } from './layout';
import { dye, lay, loose, sign } from './landing';
import { Rng, distPath, fbm2, lerp, noise2, smooth } from '../core/math';
/** Chapter seven's ground: a landing on the Kentucky side of the Ohio, and the other bank. The landing and everybody at it are invented. The river was exactly this wide. North is -z. */
const Q = Math.PI / 2;
export const OHIO_PATHS: Record<string, number[][]> = {
  bluff: [
    [3, 96],
    [2, 84],
    [-5, 74],
    [5, 62],
    [2, 50],
    [0, 38],
  ],
  barn: [
    [0, 38],
    [-3, 30],
    [-8, 27],
    [-11.5, 26],
  ],
  slip: [
    [0, 38],
    [2, 24],
    [0, 14],
    [-3, 2],
    [-5, -8],
    [-5, -16],
  ],
  road: [
    [-34, 15.5],
    [-16, 13],
    [0, 14],
    [16, 13],
    [34, 16],
  ],
  store: [
    [0, 14],
    [8, 8],
    [11, 1],
    [11, -8],
    [13, -17],
  ],
};
export const BARN = { x: -18, z: 26, hx: 6.4, hz: 5.2 };
export const STORE = { x: 18, z: -3.5, hx: 5, hz: 5.6 };
/** three coal flats lashed side by side: a floor on the water */
export const FLATS = { x: 13, z: -31.5, hx: 9.6, hz: 6.4, y: 0.08 };
/** where the ferry lies, and where it is going */
export const SLIP = { x: -5, z: -17.4 };
export const FERRY7 = { x: -5, z0: -25.6, z1: -119.6, hx: 2.9, hz: 5.4, y: -0.12 };
export const NORTH = { x: -5, z: -126 };
const box = (x: number, z: number, cx: number, cz: number, hx: number, hz: number, f: number) => {
  const d = Math.max(Math.abs(x - cx) - hx, Math.abs(z - cz) - hz);
  return 1 - smooth(0, f, d);
};
function height(x: number, z: number) {
  const rough = (fbm2(x * 0.2 + 1, z * 0.2 + 7, 3) - 0.5) * 0.24;
  let h = 0.9 + (fbm2(x * 0.03 + 4, z * 0.03 + 9, 3) - 0.5) * 1.6 + rough + smooth(42, 88, z) * 10.5;
  h = lerp(h, 0.72 + rough * 0.4, box(x, z, 0, 8, 26, 24, 9));
  const p = Math.min(...Object.values(OHIO_PATHS).map((q) => distPath(x, z, q).d));
  h -= 0.1 * (1 - smooth(1.2, 3, p));
  h += smooth(27, 44, Math.abs(x)) * 4.2 * smooth(-18, -4, z);
  // the bank, and the river
  const e = z + (noise2(x * 0.16, 5) - 0.5) * 1.8;
  h = lerp(h, -2.3, smooth(-15.5, -22, e));
  // Ohio
  return lerp(h, 0.5 + rough + smooth(-128, -152, z) * 6 + smooth(18, 40, Math.abs(x + 5)) * 1.4, smooth(-119.5, -125, e));
}
function splat(x: number, z: number): [number, number, number, number] {
  const e = (noise2(x * 0.7, z * 0.7) - 0.5) * 1.4;
  const p = Math.min(...Object.values(OHIO_PATHS).map((q) => distPath(x, z, q).d));
  let mud = 1 - smooth(1.1, 2.9, p + e);
  mud = Math.max(
    mud,
    0.85 * box(x, z, 2, -13, 24, 4, 4),
    0.7 * box(x, z, BARN.x + 8, BARN.z, 3, 4, 3),
    0.8 * smooth(-114, -119, z) * (1 - smooth(-125, -128, z)),
    0.75 * (1 - smooth(1.4, 3, Math.abs(x + 5) + e)) * smooth(-120, -124, z),
  );
  const wood = Math.max(smooth(24, 30, Math.abs(x)), smooth(40, 46, z) * smooth(4, 8, p));
  const leaf = (1 - mud) * wood * 0.92;
  return [leaf, mud, 0, Math.max(0, 1 - leaf - mud)];
}
const built = (x: number, z: number) => (Math.abs(x) < 25 && z < 38 && z > -40) || Math.abs(x + 5) < 4;
function trees(o: PlantTools) {
  const { r } = o;
  // the big sycamore over the slip. They have been finding it in the dark for thirty years
  o.place('dead', -13.6, -10.4, 1.5);
  o.place('oak', -22, 3, 1.1);
  o.place('oak', 23.4, 21, 1.05);
  for (let n = 0; n < 1500; n++) {
    const x = r.range(-54, 54),
      z = r.range(-12, 112);
    if (built(x, z) || o.onPath(x, z) < 4.6 || !o.clear(x, z, 1.4)) continue;
    if (!o.far(x, z, Math.abs(x) > 40 ? 4.4 : 5.6)) continue;
    const t = r.next();
    o.place(t < 0.45 ? 'oak' : t < 0.55 ? 'pine' : 'dead', x, z, r.range(0.8, 1.1));
  }
  // and a few on the free side, for somebody to walk in under
  for (let n = 0; n < 240; n++) {
    const x = r.range(-42, 34),
      z = r.range(-160, -131);
    if (Math.abs(x + 5) < 4.6 || !o.far(x, z, 6.4)) continue;
    o.place(r.next() < 0.6 ? 'oak' : 'dead', x, z, r.range(0.85, 1.1));
  }
}
function growth(o: PlantTools) {
  const { r } = o,
    N = Math.round(3600 * o.density);
  for (let n = 0; n < N; n++) {
    const north = n % 6 === 0,
      x = north ? r.range(-34, 26) : r.range(-44, 44),
      z = north ? r.range(-150, -119) : r.range(-20, 98);
    if (!o.clear(x, z, 0.35)) continue;
    const p = o.onPath(x, z),
      h = o.H(x, z);
    if (north ? Math.abs(x + 5) < 2.4 : p < 2) continue;
    const t = r.next();
    if (h < WATER + 0.25) {
      if (h > WATER - 0.6 && Math.abs(x + 5) > 5 && (x < 3 || x > 23) && t < 0.7) o.put('reed', x, z, r.range(0.7, 1.2));
      continue;
    }
    if (Math.abs(x) < 24 && z < 38 && z > -16) {
      if (t < 0.3) o.put(t < 0.24 ? 'grass' : 'weed', x, z, r.range(0.4, 0.8));
      continue;
    }
    if (t < 0.4) o.put('grass', x, z, r.range(0.7, 1.2));
    else if (t < 0.5) o.put('weed', x, z, r.range(0.6, 1));
    else if (t < 0.58 && p > 3) o.put('shrub', x, z, r.range(0.6, 1.1));
    else if (t < 0.64) o.put('fern', x, z, r.range(0.8, 1.2));
  }
}
export const OHIO: Land = { id: 'ohio', height, splat, paths: OHIO_PATHS, trees, growth };

export function buildOhio(w: World) {
  w.ref.start = { x: 2.4, z: 86 };
  barn(w);
  store(w);
  slip(w);
  flats(w);
  things(w);
  north(w);
  shore(w);
  margins(w);
  for (const [x, z, r] of [
    [-7.4, 52, 1.8],
    [-20, -13.2, 1.7],
    [6.6, -13.4, 1.7],
    [24, 4.5, 1.6],
  ])
    w.wallow(x, z, r);
}
/** a tobacco barn: every sixth board hung on a hinge to let the air through, and the year's leaf up in the dark */
function barn(w: World) {
  const { x: X, z: Z, hx, hz } = BARN,
    y = Math.max(w.H(X, Z), w.H(X + hx, Z)) + 0.04,
    b = w.b.at(X, y, Z),
    H = 5.2,
    rise = 3;
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + H + 1.6 });
  w.keep(X, Z, hx + 1.4, hz + 1.4);
  const g = (t: number) => rise * (1 - Math.abs(t * 2 - 1));
  dye(b, 0.7, 0.05);
  const slots = (a: number, c: number) => {
    const o: any[] = [];
    for (let q = a + 1.1; q < c - 0.6; q += 2.1) o.push({ a: q, b: q + 0.18, y0: 1.7, y1: 4.8 });
    return o;
  };
  b.wall('plankd', -hz, hz, hx, -0.5, H, [{ a: -1.35, b: 1.35, y0: 0, y1: 3.1 }], { axis: 'z', w: 0.3, gable: g });
  b.wall('plankd', -hz, hz, -hx, -0.5, H, slots(-hz, hz), { axis: 'z', w: 0.3, gable: g });
  b.wall('plankd', -hx, hx, -hz, -0.5, H, slots(-hx, hx), { w: 0.3 });
  b.wall('plankd', -hx, hx, hz, -0.5, H, slots(-hx, hx), { w: 0.3 });
  dye(b);
  b.gable('ash', -hx, hx, -hz, hz, H, rise, { ridge: 'x', over: 0.5 } as any);
  b.slab('dirtfloor', 0, 0, 0, hx * 2, 0.06, hz * 2, 0.4, 0.9);
  b.solid(0, 0, hx * 2, hz * 2, -0.5, 0.03, { walk: true, solid: false, sight: false, surf: 'dirt' });
  for (const x of [-3, 1.4])
    for (const z of [-2.3, 2.3]) {
      b.post('beam', x, z, 0, H, 0.24);
      b.beam('beam', [x, H - 0.9, z], [x + 0.9, H, z], 0.12);
    }
  for (const z of [-2.3, 2.3]) b.beam('beam', [-hx, H - 0.1, z], [hx, H - 0.1, z], 0.18);
  for (const h of [3.6, 4.6]) for (const x of [-5, -3, -0.8, 1.4, 3.4]) b.beam('beam', [x, h, -hz], [x, h, hz], 0.08);
  // leaf, split and hung on sticks, brown as a glove
  const r = new Rng(31);
  for (const [h, x0, x1] of [
    [3.5, -5.2, -1.4],
    [4.5, -5.2, 3.8],
  ])
    for (let x = x0; x < x1; x += 0.52)
      for (let z = -4.5; z < 4.6; z += 1.0) {
        if (r.next() < 0.12) continue;
        dye(b, r.range(0.7, 1.05), r.range(0.3, 0.5));
        b.board('burlap', x + r.range(-0.08, 0.08), h - 0.55, z, 0.09, r.range(0.8, 1.15), 0.66, {
          plank: false,
          shade: 0.62,
          ry: r.range(-0.3, 0.3),
        });
      }
  dye(b);
  // where forty-one people have been keeping quiet for three days
  for (const [x, z, yw] of [
    [-5.2, -3.6, 0],
    [-5.2, 0, 0],
    [-5.2, 3.6, 0],
    [-1.4, -4.2, Q],
    [-1.4, 4.2, Q],
  ]) {
    dye(b, 1.1, 0.12);
    b.board('linen', x, 0.12, z, yw ? 2 : 1.4, 0.22, yw ? 1.2 : 2.2, { plank: false, ry: 0.06 * x, shade: 0.55 });
    dye(b, 0.9);
    b.board(x < -3 ? 'blue' : 'cloth', x + 0.1, 0.25, z + 0.1, yw ? 1.5 : 1.1, 0.06, yw ? 1 : 1.6, { plank: false, ry: 0.1 * z });
    dye(b);
  }
  w.prop('props', 'crate', X + 3.6, Z - 3.9, { y, yaw: 0.2, s: 1.4 });
  w.prop('props', 'barrel', X + 4.9, Z - 4.0, { y, col: 'cyl' });
  w.prop('props', 'stool', X + 2.4, Z - 2.9, { y, s: 1, col: false });
  w.prop('props', 'jug', X + 3.7, Z - 3.8, { y: y + 0.72, s: 0.7, col: false });
  w.lamp(X + 1.4, y + 2.1, Z - 2.06, 13, 12);
  w.lamp(X - 3, y + 2.1, Z + 2.06, 9, 10);
  w.lamp(X + 3.5, y + 0.74, Z - 3.5, 6, 7);
  w.ref.barn7 = { x: X, y, z: Z, at: (x: number, z: number) => ({ x: X + x, z: Z + z }) };
  w.ref.chest7 = { x: X + 3.6, y: y + 0.9, z: Z - 3.4 };
  // the doors stand open on the dark side
  const door = (s: number) => {
    b.at(X + hx + 0.1, y, Z + s * 2.05);
    b.board('plankd', 0, 1.55, 0, 0.08, 3.05, 1.35, { shade: 0.7 });
    b.solid(0, 0, 0.12, 1.35, 0, 3, {});
  };
  door(-1);
  door(1);
}
/** the packet line's store, and what the Order has stood in it */
function store(w: World) {
  const { x: X, z: Z, hx, hz } = STORE,
    y = w.H(X, Z) + 0.42,
    b = w.b.at(X, y, Z),
    H = 3.3;
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + H + 1 });
  w.keep(X, Z, hx + 1.4, hz + 1.6);
  const win = (c: number) => ({ a: c - 0.45, b: c + 0.45, y0: 1.1, y1: 2.2 }),
    dr = (c: number, n = 0.75) => ({ a: c - n, b: c + n, y0: 0, y1: 2.3 });
  lay(b, 'brick', -hz, hz, -hx, -0.8, H, [dr(2.4), win(-2.6)], { axis: 'z', uv: 0.8 });
  lay(b, 'brick', -hz, hz, hx, -0.8, H, [win(-2.6), win(2.4)], { axis: 'z', uv: 0.8 });
  lay(b, 'brick', -hx, hx, -hz, -0.8, H, [dr(-1.6)], { uv: 0.8 });
  lay(b, 'brick', -hx, hx, hz, -0.8, H, [win(0)], { uv: 0.8 });
  for (const [x, z, ax] of [
    [-hx, -2.6, 0],
    [hx, -2.6, 0],
    [hx, 2.4, 0],
    [0, hz, 1],
  ] as number[][]) {
    b.board(z === -2.6 && x < 0 ? 'pane' : 'glass', x, 1.65, z, ax ? 0.9 : 0.05, 1.1, ax ? 0.05 : 0.9, { plank: false });
    b.board('white', x, 1.65, z, ax ? 0.05 : 0.12, 1.1, ax ? 0.12 : 0.05, { plank: false });
    b.solid(x, z, ax ? 0.9 : 0.1, ax ? 0.1 : 0.9, 1.1, 2.2, { sight: false });
  }
  b.gable('ash', -hx, hx, -hz, hz, H, 2, { ridge: 'z', over: 0.45 } as any);
  b.wall('planks', -hx, hx, -hz, H, H + 0.02, [], {
    gable: (t: number) => 2 * (1 - Math.abs(t * 2 - 1)),
    w: 0.3,
    col: false,
  } as any);
  b.wall('planks', -hx, hx, hz, H, H + 0.02, [], {
    gable: (t: number) => 2 * (1 - Math.abs(t * 2 - 1)),
    w: 0.3,
    col: false,
  } as any);
  b.slab('floor', 0, -0.05, 0, hx * 2 - 0.2, 0.1, hz * 2 - 0.2, 0.5, 0.75);
  b.solid(0, 0, hx * 2, hz * 2, -0.8, 0, { walk: true, solid: false, sight: false, surf: 'wood' });
  for (let k = 0; k < 4; k++) b.beam('beam', [-hx, H - 0.05, -4.2 + k * 2.8], [hx, H - 0.05, -4.2 + k * 2.8], 0.18);
  // steps, west and north
  for (let k = 0; k < 2; k++) {
    b.slab('planks', -hx - 0.4 - k * 0.38, -0.12 - k * 0.18, 2.4, 0.42, 0.16, 2, 0.5, 0.9);
    b.solid(-hx - 0.4 - k * 0.38, 2.4, 0.44, 2, -0.8, -0.04 - k * 0.18, { walk: true, solid: false, sight: false, surf: 'wood' });
    b.slab('planks', -1.6, -0.12 - k * 0.18, -hz - 0.4 - k * 0.38, 2, 0.16, 0.42, 0.5, 0.9);
    b.solid(-1.6, -hz - 0.4 - k * 0.38, 2, 0.44, -0.8, -0.04 - k * 0.18, {
      walk: true,
      solid: false,
      sight: false,
      surf: 'wood',
    });
  }
  sign(w, X - hx - 0.19, y + 2.72, Z + 2.4, -Q, ['RIVER & INLAND', 'FORWARDING AGENTS'], 3.0, 0.62, true);
  // boxes the length of a person, going south
  const long = (x: number, z: number, h: number, yw = 0) => {
    const p = b.world(x, 0, z);
    b.at(p.x, y, p.z, yw);
    b.board('planks', 0, 0.3 + h, 0, 2.1, 0.56, 0.78, { plank: false, shade: 1.05 });
    for (const s of [-1, 1]) b.board('plankd', s * 0.8, 0.3 + h, 0, 0.1, 0.62, 0.84, { plank: false });
    b.solid(0, 0, 2.1, 0.8, h, 0.6 + h, { sight: false });
    b.at(X, y, Z);
  };
  long(3.4, -4.6, 0);
  long(3.4, -4.6, 0.62);
  long(3.4, -3.5, 0);
  long(3.4, -0.4, 0);
  long(3.4, -0.4, 0.62);
  long(-3.4, -4.6, 0);
  // and one that is not
  b.at(X + 1.2, y, Z + 3.4, 0.24);
  b.board('planks', 0, 0.36, 0, 1.25, 0.7, 0.72, { plank: false, shade: 1.1 });
  for (const s of [-1, 1]) b.board('plankd', s * 0.5, 0.36, 0, 0.09, 0.76, 0.78, { plank: false });
  for (let k = 0; k < 4; k++) b.board('iron', -0.27 + k * 0.18, 0.55, 0.365, 0.055, 0.055, 0.02, { plank: false, shade: 0.2 });
  b.solid(0, 0, 1.25, 0.72, 0, 0.72, { sight: false });
  b.board('planks', 0.1, 0.05, -0.75, 1.2, 0.05, 0.7, { ry: 0.3, plank: false });
  b.at(X, y, Z);
  w.ref.box7 = { x: X + 1.2, y: y + 0.6, z: Z + 3.4 };
  // the agent's desk, with a light on it, and a board with one key left
  b.board('floor', 1.0, 0.82, 0.9, 1.7, 0.06, 0.8);
  for (const s of [-1, 1]) b.board('beam', 1.0 + s * 0.7, 0.4, 0.9, 0.1, 0.8, 0.7, { plank: false });
  b.solid(1.0, 0.9, 1.7, 0.8, 0, 0.86, { sight: false });
  b.board('linen', 0.8, 0.87, 0.85, 0.5, 0.03, 0.36, { plank: false, ry: 0.15 });
  w.lamp(X + 1.6, y + 0.86, Z + 0.8, 12, 11, 'oillamp');
  w.ref.desk7 = { x: X + 0.8, y: y + 0.95, z: Z + 0.6 };
  b.at(X, y, Z);
  b.board('plankd', -hx + 0.19, 1.6, 0.4, 0.05, 0.5, 0.9, { plank: false });
  w.ref.keys7 = { x: X - hx + 0.5, y: y + 1.5, z: Z + 0.4 };
  const k = w.one('guns', 'key', X - hx + 0.25, y + 1.52, Z + 0.4, Q, 1.5);
  w.ref.keyMesh = k;
  w.prop('works', 'bale', X - 3.4, Z - 2.6, { y, yaw: 0.1, s: 0.95 });
  w.prop('props', 'barrel', X - 4, Z + 4.6, { y, col: 'cyl' });
  w.cover.push({ x: X + 3.4, z: Z - 0.4, r: 1.6 }, { x: X - 3.4, z: Z - 2.6, r: 1.4 });
  w.torch(X - hx - 0.6, y + 1.7, Z + 0.7, { post: true, power: 14 });
  w.torch(X - 3.4, y + 1.6, Z - hz - 1.6, { post: true, power: 14 });
}
/** a ramp of logs, two posts, and Kit's flat */
export function flatboat(w: World) {
  const g = new T.Group(),
    b = new Builder(new Collision()),
    { hx, hz } = FERRY7;
  b.at(0, 0, 0);
  b.floor('planks', -hx, hx, -hz, hz, 0, { along: 'x', w: 0.32, col: false });
  for (const s of [-1, 1]) {
    b.board('plankd', s * hx, 0.18, 0, 0.12, 0.62, hz * 2, { plank: false });
    b.board('beam', s * (hx + 0.02), 0.52, 0, 0.2, 0.08, hz * 2, { plank: false });
    b.board('beam', 0, -0.2, s * (hz - 0.1), hx * 2, 0.34, 0.3, { plank: false });
  }
  // the long oar over the stern, and a box to stand on
  b.board('planks', 0, 0.16, hz - 0.7, 1.1, 0.3, 0.8, { plank: false });
  b.beam('beam', [0, 1.35, hz - 0.9], [0.3, 0.1, hz + 3.6], 0.09);
  b.board('planks', 0.34, -0.08, hz + 3.9, 0.36, 0.05, 1.5, { rx: 0.27 });
  b.board('beam', 0, 0.7, hz - 0.15, 0.13, 1.1, 0.13, { plank: false });
  for (const [x, z] of [
    [-hx + 0.2, -hz + 0.4],
    [hx - 0.2, hz - 1.4],
  ])
    b.board('beam', x, 0.95, z, 0.09, 1.9, 0.09, { plank: false });
  g.add(b.mesh(w.mats));
  // a cable ring on the upstream side
  g.position.set(FERRY7.x, FERRY7.y, FERRY7.z0);
  w.group.add(g);
  const lights: any[] = [];
  for (const [x, z] of [
    [-hx + 0.34, -hz + 0.4],
    [hx - 0.34, hz - 1.4],
  ]) {
    const q = w.lamp(0, 0, 0, 9, 11);
    q.m.removeFromParent();
    q.m.position.set(x, 1.5, z);
    g.add(q.m);
    lights.push({ ...q, x, z, halo: w.halos[w.halos.length - 1] });
  }
  return { g, lights };
}
function slip(w: World) {
  const { x: X, z: Z } = SLIP,
    y = 0.16,
    b = w.b.at(X, y, Z);
  w.keep(X, Z, 3.4, 4);
  b.floor('planks', -2.4, 2.4, -2.9, 2.9, 0, { along: 'x', w: 0.3, col: false });
  b.solid(0, 0, 4.8, 5.8, -0.6, 0.02, { walk: true, solid: false, sight: false, surf: 'wood' });
  b.slab('planks', 0, -0.05, 3.2, 4.4, 0.12, 0.8, 0.5, 0.8);
  b.solid(0, 3.2, 4.4, 0.8, -0.6, 0.0, { walk: true, solid: false, sight: false, surf: 'wood' });
  for (const s of [-1, 1]) for (const z of [-2.7, 0, 2.7]) b.board('beam', s * 2.35, -0.7, z, 0.2, 2, 0.2, { plank: false });
  // the mooring post. He will be put with his back to it
  b.board('beam', 1.9, 0.7, -2.2, 0.34, 1.5, 0.34, { plank: false });
  b.board('iron', 1.9, 1.05, -2.2, 0.4, 0.1, 0.4, { plank: false });
  b.solid(1.9, -2.2, 0.34, 0.34, 0, 1.45, { sight: false });
  w.ref.post7 = { x: X + 1.9, y, z: Z - 2.2 };
  // the chain across it, and a lock the size of a fist
  const chain = loose(
    w,
    (q) => {
      for (let k = 0; k < 13; k++) {
        const t = k / 12,
          s = Math.sin(t * Math.PI);
        q.board('iron', lerp(-1.9, 1.9, t), 0.95 - s * 0.34, 0, 0.3, k % 2 ? 0.05 : 0.12, k % 2 ? 0.12 : 0.05, {
          plank: false,
          rz: (t - 0.5) * 0.7,
        });
      }
    },
    X,
    y,
    Z - 2.62,
  );
  b.at(X, y, Z);
  b.board('beam', -1.9, 0.7, -2.6, 0.26, 1.4, 0.26, { plank: false });
  const lock = w.one('guns', 'padlock', X, y + 0.42, Z - 2.62, 0, 2.6);
  const col = b.solid(0, -2.75, 4.6, 0.24, 0, 1.4, { sight: false, shot: false });
  w.ref.chain7 = {
    x: X,
    y: y + 0.6,
    z: Z - 2.3,
    set: (v: boolean) => {
      chain.visible = lock.visible = v;
    },
    col,
  };
  w.ref.slip7 = { x: X, y, z: Z };
  w.ref.ferry7 = flatboat(w);
}
/** coal for Cincinnati, lashed three wide, and the irons they lie to */
function flats(w: World) {
  const { x: X, z: Z, hx, hz, y } = FLATS,
    b = w.b.at(X, y, Z);
  w.keep(X, Z, hx + 1, hz + 1);
  for (let k = -1; k <= 1; k++) {
    b.floor('planks', -hx, hx, k * 4.3 - 2.08, k * 4.3 + 2.08, 0, { along: 'z', w: 0.34, col: false });
    for (const s of [-1, 1]) b.board('plankd', 0, -0.22, k * 4.3 + s * 2.1, hx * 2, 0.5, 0.1, { plank: false });
  }
  for (const s of [-1, 1]) b.board('plankd', s * hx, -0.22, 0, 0.14, 0.52, hz * 2, { plank: false });
  b.solid(0, 0, hx * 2, hz * 2, -0.7, 0.01, { walk: true, solid: false, sight: false, surf: 'wood' });
  // two heaps of it at the landward corners
  const r = new Rng(12);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 26; k++) {
      const a = r.range(0, 6.28),
        q = r.range(0, 1.35);
      dye(b, r.range(0.22, 0.4));
      b.board('ash', s * 6.9 + Math.cos(a) * q, 0.62 * (1 - q / 1.7) + 0.1, 4.7 + Math.sin(a) * q * 0.75, 0.5, 0.42, 0.46, {
        plank: false,
        ry: a,
        rx: q,
      });
    }
    dye(b);
    b.solid(s * 6.9, 4.7, 2.6, 1.9, 0, 0.8, { sight: false, vault: true });
    w.cover.push({ x: X + s * 6.9, z: Z + 4.7, r: 1.7 });
  }
  // the gangway to the bank
  b.at(X, 0, 0);
  b.floor('planks', -1.3, 1.3, Z + hz, -15.6, y + 0.06, { along: 'x', w: 0.3, col: false });
  b.solid(0, (Z + hz - 15.6) / 2, 2.6, -15.6 - Z - hz, -0.7, y + 0.08, { walk: true, solid: false, sight: false, surf: 'wood' });
  for (const s of [-1, 1]) {
    b.board('beam', s * 1.25, 0.4, -20.4, 0.1, 1.5, 0.1, { plank: false });
    b.solid(s * 1.42, (Z + hz - 15.6) / 2 - 0.6, 0.14, -15.6 - Z - hz - 1, -1, 1.2, { sight: false, shot: false });
  }
  // ---- the windlass that hauls the ferry's line, on the upstream end
  const wx = X - hx + 1.1,
    wz = Z - 1.2;
  b.at(wx, y, wz);
  for (const s of [-1, 1]) {
    b.board('beam', 0, 0.55, s * 0.72, 0.2, 1.1, 0.16, { plank: false });
    b.beam('beam', [0.5, 0, s * 0.72], [0, 0.95, s * 0.72], 0.1);
  }
  b.solid(0, 0, 0.55, 1.7, 0, 1.15, { sight: false });
  const drum = new T.Group(),
    d = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 1.25, 12).rotateX(Q), w.mats.bark),
    gear = new T.Mesh(w.at.works.geo.gear, w.at.works.mat);
  gear.position.z = -0.86;
  drum.add(d, gear);
  for (let k = 0; k < 4; k++) {
    const h = new T.Mesh(new T.BoxGeometry(0.07, 1.25, 0.07), w.mats.bark);
    h.position.z = 0.84;
    h.rotation.z = (k * Math.PI) / 4;
    drum.add(h);
  }
  drum.position.set(wx, y + 0.98, wz);
  w.group.add(drum);
  drum.traverse((o: any) => (o.castShadow = true));
  w.ref.winch7 = { x: wx, y: y + 0.9, z: wz, drum };
  // the ferry's line: from the drum to the boat, redrawn as she goes
  const pts = 14,
    lg = new T.BufferGeometry();
  lg.setAttribute('position', new T.BufferAttribute(new Float32Array(pts * 3), 3));
  const line = new T.Line(lg, new T.LineBasicMaterial({ color: 0x120d12 }));
  line.frustumCulled = false;
  w.group.add(line);
  w.ref.line7 = {
    draw(fx: number, fy: number, fz: number, sag: number) {
      const P = lg.attributes.position as T.BufferAttribute;
      for (let i = 0; i < pts; i++) {
        const t = i / (pts - 1);
        P.setXYZ(i, lerp(wx, fx, t), Math.max(WATER + 0.02, lerp(y + 1.1, fy, t) - Math.sin(t * Math.PI) * sag), lerp(wz, fz, t));
      }
      P.needsUpdate = true;
    },
  };
  // ---- three kedge anchors, each slung from a jib that reaches in over the boards
  w.ref.irons7 = [
    [X - 8.1, Z - hz + 0.5, 1, 3],
    [X + 8.1, Z - hz + 0.5, -1, 3],
    [X + hx - 0.4, Z + 1.4, -1, 3.1],
  ].map(([ax, az, o, L], i) => {
    b.at(ax, y, az);
    b.board('beam', 0, 2.3, 0, 0.26, 4.6, 0.26, { plank: false });
    b.board('iron', 0, 1.18, 0, 0.32, 0.12, 0.32, { plank: false });
    b.beam('beam', [0, 4.45, 0], [o * L, 4.75, 0], 0.19);
    b.beam('beam', [0, 3.0, 0], [o * 1.5, 4.55, 0], 0.13);
    b.beam('iron', [0.0, 1.5, 0.16], [0, 4.4, 0.16], 0.04);
    b.solid(0, 0, 0.3, 0.3, 0, 2.4, { sight: false });
    const iron = loose(w, (q) => {
      dye(q, 1.9, 0.25);
      q.board('iron', 0, 0, 0, 0.17, 2.0, 0.17, { plank: false, shade: 1.2 });
      q.board('beam', 0, 0.72, 0, 0.2, 0.2, 1.8, { plank: false });
      for (const s of [-1, 1]) {
        q.board('iron', s * 0.36, -0.86, 0, 0.84, 0.17, 0.17, { plank: false, rz: s * 0.42, shade: 1.2 });
        q.board('iron', s * 0.74, -0.58, 0, 0.12, 0.5, 0.42, { plank: false, rz: -s * 0.35, shade: 1.2 });
      }
      q.board('iron', 0, 1.1, 0, 0.28, 0.28, 0.06, { plank: false });
    });
    const home = new T.Vector3(ax + o * L, y + 3.4, az);
    iron.position.copy(home);
    iron.scale.setScalar(1.3);
    const pin = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.62, 8).rotateX(Q), new T.MeshBasicMaterial({ color: 0xffb259 }));
    pin.position.set(ax, y + 1.42, az + 0.08);
    w.group.add(pin);
    return { i, x: ax + o * 0.35, y: y + 1.2, z: az + 0.75, iron, home, pin, up: true, v: 0, fall: false, on: false };
  });
  b.at(0, 0, 0);
}
/** wagon ruts, fences, and things to get behind */
function things(w: World) {
  for (const [x, z, yw] of [
    [8.6, 18.4, 0.2],
    [-9.6, 9.4, 0.9],
    [5.4, 3.2, -0.4],
    [-12.4, -3.4, 0.4],
    [3.2, -9.8, 0.1],
  ]) {
    const h = w.H(x, z);
    w.prop('props', 'crate', x, z, { y: h, yaw: yw, s: 1.35 });
    w.prop('props', 'barrel', x + 1.0, z + 0.5, { y: h, col: 'cyl' });
    w.cover.push({ x, z, r: 1.8 });
  }
  for (const [x, z] of [
    [-10.4, -13.6],
    [1.2, -13.2],
  ]) {
    const h = w.H(x, z);
    w.b.at(x, h, z, x > 0 ? 0.12 : -0.2);
    for (let r = 0; r < 3; r++) w.b.board('beam', 0, 0.2 + r * 0.36, 0, 2.7, 0.34, 0.36, { plank: false, shade: 1.05 });
    w.b.solid(0, 0, 2.7, 0.4, 0, 1.1, { sight: false, vault: true });
    w.cover.push({ x, z, r: 1.7 });
  }
  for (const [x, z] of [
    [-2.2, 15.4],
    [9.2, 9.8],
    [-8.4, -5.6],
    [-1.4, -14.8],
  ])
    w.torch(x, w.H(x, z) + 1.95, z, { post: true, power: 14 });
  fence(w, [
    [-9, 20],
    [-9, 17.4],
    [-25, 17.6],
  ]);
  fence(w, [
    [6, 20],
    [22, 21],
  ]);
}
/** a plank stage, a post, a lantern: the other side */
function north(w: World) {
  const X = NORTH.x,
    b = w.b.at(X, 0.1, -121.6);
  b.floor('planks', -1.6, 1.6, -3, 1.6, 0, { along: 'x', w: 0.3, col: false });
  b.solid(0, -0.7, 3.2, 4.6, -0.6, 0.02, { walk: true, solid: false, sight: false, surf: 'wood' });
  for (const s of [-1, 1]) b.board('beam', s * 1.5, -0.3, 1.3, 0.2, 2.2, 0.2, { plank: false });
  w.keep(X, -121.6, 2, 3.4);
  w.ref.north7 = { x: X, z: -126, lamp: w.lamp(X + 1.5, 0.95, -120.4, 9, 11) };
  const q = w.lamp(X + 0.4, 1.5, -119.5, 9, 12),
    halo = w.halos[w.halos.length - 1];
  w.ref.sign7 = {
    set(on: boolean, x = X, y = 1.5, z = -119.5, big = 1) {
      q.m.visible = halo.m.visible = q.s.on = on;
      q.m.position.set(x, y, z);
      halo.m.position.set(x, y + 0.15, z + 0.1);
      halo.m.scale.setScalar(1.9 * big);
      Object.assign(q.s, { x, y: y + 0.2, z });
    },
  };
  w.ref.sign7.set(false);
  // a fence with a gate in it, and nobody at the gate
  fence(w, [
    [X - 14, -131],
    [X - 2, -131],
  ]);
  fence(w, [
    [X + 2, -131],
    [X + 15, -131.4],
  ]);
}
let glimT: T.CanvasTexture | null = null;
/** a light broken up on moving water */
function glim() {
  if (glimT) return glimT;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 256;
  const g = c.getContext('2d')!,
    r = new Rng(77);
  g.fillStyle = '#fff';
  for (let i = 0; i < 46; i++) {
    const y = i * 5.6,
      t = Math.sin((i / 45) * Math.PI),
      w = (6 + 22 * r.next()) * (0.35 + 0.65 * t);
    g.globalAlpha = (0.35 + 0.65 * r.next()) * t;
    g.fillRect(16 - w / 2 + r.range(-4, 4), y, w, r.range(1.6, 3.6));
  }
  glimT = new T.CanvasTexture(c);
  glimT.generateMipmaps = false;
  glimT.minFilter = T.LinearFilter;
  return glimT;
}
/** what can be seen of a free state from a slave state, at night: a hill, and people who have not gone to bed */
function shore(w: World) {
  const P: number[] = [],
    I: number[] = [],
    n = 110,
    band = (z: number, lo: number, hi: number, s: number, c: number) => {
      P.length = I.length = 0;
      for (let i = 0; i <= n; i++) {
        const x = -330 + (660 * i) / n,
          k = Math.max(0, Math.abs(x) - 90),
          zz = z + (k * k) / 230;
        P.push(x, -3, zz, x, lerp(lo, hi, fbm2(x * 0.021 + s, 3.3, 3)) + 1.2 * noise2(x * 0.35, s), zz);
        if (i < n) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute([...P], 3));
      g.setIndex([...I]);
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, fog: false }));
      w.group.add(m);
      return m;
    };
  const hills = [band(-172, 11, 27, 4, 0x1b3557), band(-160, 4, 13, 9, 0x122741)];
  const lit: T.Object3D[] = [],
    awake = { on: true, power: 1 };
  const g = new T.PlaneGeometry(1, 1),
    m = new T.MeshBasicMaterial({ color: new T.Color(2.2, 1.35, 0.5), fog: false }),
    r = new Rng(5);
  const lay7: { f: T.Mesh; x: number; z: number; k: number; l: number }[] = [];
  // a lamp's light lies on the water toward whoever is looking
  hills[0].onBeforeRender = (_r, _s, cam) => {
    const { x: cx, z: cz } = cam.position;
    for (const q of lay7) {
      const dx = q.x - cx,
        dz = Math.min(-20, q.z - cz);
      q.f.rotation.set(-Q, 0, Math.atan2(-dx, -dz));
      q.f.position.set(cx + dx * q.k, WATER + 0.05, cz + dz * q.k);
      q.f.scale.y = Math.hypot(dx, dz) * q.l;
    }
  };
  const put = (x: number, y: number, z: number, s: number, halo: number, k: number) => {
    const q = new T.Mesh(g, m);
    q.position.set(x, y, z);
    q.scale.set(s, s * 1.25, 1);
    w.group.add(q);
    lit.push(q);
    w.halo(x, y, z + 0.4, halo, k, awake);
    lit.push(w.halos[w.halos.length - 1].m);
    // and the same light lying on the water
    const f = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        color: 0xe59a48,
        map: glim(),
        transparent: true,
        opacity: 0.75 + 0.25 * k,
        depthWrite: false,
        fog: false,
      }),
    );
    lay7.push({ f, x, z, k: r.range(0.55, 0.62), l: 0.3 + 0.24 * k });
    f.scale.x = 0.7 + s * 0.8;
    f.renderOrder = 4;
    w.group.add(f);
    lit.push(f);
  };
  for (const x of [-46, -39.5, -36, -29, -24.6, 7, 12.6, 21, 25.4, 38])
    put(x, 1.6 + r.range(0, 2.4), -158.6, r.range(0.5, 0.8), 2.6, 0.45);
  // one house up on the hill, where somebody sits up with a lamp
  put(-13, 17.4, -170.6, 1.15, 6, 0.95);
  w.ref.shore7 = {
    hills,
    lit,
    /** seen from over there, nothing lies on the water toward you */
    far: (v: boolean) => {
      for (const q of lay7) q.f.visible = !v;
    },
    hour: (h: string) => {
      const C: Record<string, [number, number]> = {
        dusk: [0x5b4a72, 0x3a3052],
        night: [0x1b3557, 0x122741],
        morning: [0x93a6b8, 0x647a86],
      };
      const c = C[h] || C.night;
      hills.forEach((q, i) => (q.material as T.MeshBasicMaterial).color.setHex(c[i]));
      awake.on = h !== 'morning';
      for (const o of lit) o.visible = awake.on;
    },
  };
}
function margins(w: World) {
  const wall = (x: number, z: number, hx: number, hz: number) =>
    w.col.add({ x, z, hx, hz, y0: -6, y1: 22, sight: false, shot: false } as any);
  for (const s of [-1, 1]) {
    for (let z = -20; z < 100; z += 10) wall(s * 31, z + 5, 0.5, 5.1);
    for (let z = -150; z < -116; z += 10) wall(X0 + s * 17, z + 5, 0.5, 5.1);
  }
  wall(0, 98, 32, 0.5);
  wall(X0, -147, 18, 0.5);
  // the water's edge, but for the slip and the gangway
  const { x: S } = SLIP;
  wall((S - 2.6 - 32) / 2, -18.4, (S - 2.6 + 32) / 2, 0.4);
  wall((S + 2.6 + FLATS.x - 1.5) / 2, -18.4, (FLATS.x - 1.5 - S - 2.6) / 2, 0.4);
  wall((FLATS.x + 1.5 + 32) / 2, -18.4, (32 - FLATS.x - 1.5) / 2, 0.4);
  for (const s of [-1, 1]) wall(S + s * 2.65, -17.6, 0.18, 3);
  wall(S, -20.7, 2.8, 0.2);
  // round the flats
  const F = FLATS;
  wall(F.x, F.z - F.hz - 0.3, F.hx + 0.6, 0.25);
  for (const s of [-1, 1]) {
    wall(F.x + s * (F.hx + 0.3), F.z, 0.25, F.hz + 0.6);
    wall(F.x + s * ((F.hx + 1.4) / 2), F.z + F.hz + 0.3, (F.hx - 1.4) / 2 + 0.2, 0.25);
  }
}
const X0 = NORTH.x;
