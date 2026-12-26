import * as T from 'three';
import { World } from './world';
import { Builder } from './builder';
import { Collision } from './collision';
import { WATER, type Land, type PlantTools } from './terrain';
import { Rng, dist2, distPath, fbm2, lerp, noise2, smooth } from '../core/math';
import { inkify } from '../render/ink';
/** Chapter three's ground: the pine hills of Mississippi. Roads worn down into soft yellow earth until the banks stand over a man's head, a hunting lodge nobody has hunted from in years, Gideon Crowe's camp, and the clearing where he keeps his iron. All invented. North is -z. */
const Q = Math.PI / 2;
const rot = (yaw: number, x: number, z: number): [number, number] => [
  x * Math.cos(yaw) + z * Math.sin(yaw),
  -x * Math.sin(yaw) + z * Math.cos(yaw),
];
export const PINEY_PATHS: Record<string, number[][]> = {
  hungry: [
    [0, 118],
    [3, 106],
    [-2, 94],
    [0, 84],
    [7, 77],
    [10, 70],
    [4, 60],
  ],
  // the first fork: only one of these is north
  n1: [
    [4, 60],
    [5, 50],
    [3, 38],
  ],
  w1: [
    [4, 60],
    [-7, 52],
    [-19, 48],
    [-29, 40],
  ],
  e1: [
    [4, 60],
    [16, 55],
    [27, 48],
    [32, 38],
  ],
  // the second: by the tree
  n2: [
    [3, 38],
    [13, 31],
    [16, 22],
    [10, 12],
  ],
  w2: [
    [3, 38],
    [-8, 32],
    [-18, 25],
    [-22, 15],
  ],
  // the third: by the water
  n3: [
    [10, 12],
    [4, 5],
    [1, -5],
    [2, -14],
    [0, -22],
  ],
  w3: [
    [10, 12],
    [1, 15],
    [-9, 9],
    [-13, -1],
  ],
  e3: [
    [10, 12],
    [22, 10],
    [32, 4],
    [35, -6],
  ],
  // out the back of the lodge, the way he went
  sneak: [
    [-3, -39],
    [-11, -46],
    [-20, -56],
  ],
  trace: [
    [3, -42],
    [9, -54],
    [6, -64],
    [11, -74],
  ],
  over: [
    [-20, -56],
    [-11, -66],
    [0, -75],
    [7, -82],
  ],
  run: [
    [13, -96],
    [5, -105],
    [0, -112],
  ],
  top: [
    [0, -136],
    [3, -146],
    [0, -156],
  ],
};
const CUT = ['hungry', 'n1', 'w1', 'e1', 'n2', 'w2', 'n3', 'w3', 'e3'];
/** it runs beside the right road, and goes into the ground before the lodge */
export const BRANCH = [
  [2, 21],
  [-2, 13],
  [-3.4, 4],
  [-6, -4],
  [-6.5, -12],
];
export const LODGE = { x: 0, z: -34, hx: 5.4, hz: 3.8 };
export const CAMP = { x: 14, z: -85 };
export const HUNT = { x: 0, z: -124, r: 16.5 };
export const HILL = { x: 0, z: -156 };
export const MEET = { x: -20, z: -57 };
export const SPLIT = { x: 9.6, z: 36.6 };
export const FALLEN = { x: -8, z: 34.4 };
const CLEAR: [number, number, number, number, number][] = [
  // x, z, r, falloff, height
  [0, 112, 7, 6, 0.2],
  [-1, 88, 6, 6, 0.15],
  [0, -31, 13, 6, 0.2],
  [MEET.x, MEET.z, 4.5, 5, 0.3],
  [CAMP.x, CAMP.z, 12.5, 6, 0.15],
  [HUNT.x, HUNT.z, HUNT.r, 5, 0.1],
  [HILL.x, HILL.z, 6, 9, 2.6],
];
const nearCut = (x: number, z: number) => {
  let d = 1e9;
  for (const k of CUT) d = Math.min(d, distPath(x, z, PINEY_PATHS[k]).d);
  return d;
};
/** how deep into the sunken country: 1 between the first fork and the lodge */
const deep = (z: number) => smooth(76, 67, z) * smooth(-22, -13, z);
function height(x: number, z: number) {
  const rough = (fbm2(x * 0.18, z * 0.18, 3) - 0.5) * 0.3;
  let h = 0.75 + (fbm2(x * 0.045 + 13, z * 0.045 + 5, 4) - 0.5) * 3.4 + rough;
  h = Math.max(h, 0.02 + rough * 0.4);
  const k = deep(z);
  const c = nearCut(x, z);
  if (k > 0) h = lerp(h, 2.5 + (fbm2(x * 0.08, z * 0.08 + 9, 3) - 0.5) * 1.8, k);
  // the road floor, with banks that stand up straight where it is worn deepest
  h = lerp(h, 0.12 + rough * 0.6, (1 - smooth(lerp(2.2, 2.7, k), lerp(6, 4.5, k), c)) * lerp(0.85, 1, k));
  for (const p of ['sneak', 'trace', 'over', 'run', 'top'])
    h = lerp(h, Math.min(h, 0.18 + rough), (1 - smooth(2, 5.5, distPath(x, z, PINEY_PATHS[p]).d)) * 0.85);
  for (const [cx, cz, r, f, y] of CLEAR) h = lerp(h, y + rough * 0.5, 1 - smooth(r, r + f, Math.hypot(x - cx, z - cz)));
  const b = distPath(x, z, BRANCH).d;
  h = lerp(h, -0.88, 1 - smooth(0.8, 2.6, b));
  h = lerp(h, -0.95, 1 - smooth(1.6, 3.6, Math.hypot(x + 7, z + 13)));
  const edge = smooth(40, 52, Math.abs(x));
  return h + edge * 2.2 + smooth(-150, -166, z) * 0.8;
}
function splat(x: number, z: number): [number, number, number, number] {
  const p = Math.min(...Object.values(PINEY_PATHS).map((q) => distPath(x, z, q).d));
  const e = (noise2(x * 0.7, z * 0.7) - 0.5) * 1.5;
  let mud = 1 - smooth(1.0, 2.6, p + e);
  mud = Math.max(mud, 1 - smooth(1.5, 3, distPath(x, z, BRANCH).d));
  mud = Math.max(
    mud,
    0.8 * (1 - smooth(3, 7, dist2(x, z, CAMP.x, CAMP.z) + e)),
    0.6 * (1 - smooth(2, 7, dist2(x, z, HUNT.x, HUNT.z) + e)),
  );
  // bare bank
  const k = deep(z);
  const soil = (1 - mud) * k * (1 - smooth(4.4, 5.2, p + e * 0.4)) * smooth(2.2, 3, p);
  const open = Math.max(
    1 - smooth(11, 17, dist2(x, z, 0, -31)),
    1 - smooth(13, 19, dist2(x, z, HUNT.x, HUNT.z)),
    1 - smooth(6, 12, dist2(x, z, HILL.x, HILL.z)),
  );
  const grass = (1 - mud - soil) * Math.max(0.12, open * 0.75);
  return [Math.max(0, 1 - mud - soil - grass), mud, soil, grass];
}
const built = (x: number, z: number) =>
  (Math.abs(x - LODGE.x) < 9.5 && Math.abs(z - LODGE.z) < 9) ||
  dist2(x, z, CAMP.x, CAMP.z) < 13 ||
  dist2(x, z, HUNT.x, HUNT.z) < HUNT.r ||
  dist2(x, z, HILL.x, HILL.z) < 6 ||
  dist2(x, z, MEET.x, MEET.z) < 4 ||
  dist2(x, z, 0, 112) < 5;
/** the trees he fights among */
export const STANDS: [number, number][] = [
  [-7.4, -118],
  [6.8, -119.4],
  [-9.2, -130],
  [8.6, -131],
  [0.6, -126.4],
];
function trees(o: PlantTools) {
  const { r } = o;
  for (const [x, z] of STANDS) o.place('pine', x, z, 1.25);
  // tall ones stood along the lip of each road, so the way down there is dark
  for (let n = 0; n < 5200; n++) {
    const x = r.range(-58, 58),
      z = r.range(-182, 134);
    if (built(x, z) || o.onPath(x, z) < (deep(z) > 0.5 ? 4.8 : 2.9) || !o.clear(x, z, 1.4) || distPath(x, z, BRANCH).d < 3.4)
      continue;
    const edge = Math.abs(x) > 40;
    if (!o.far(x, z, edge ? 3.4 : 4.4 + 3.4 * fbm2(x * 0.06, z * 0.06 + 3, 2))) continue;
    const t = r.next();
    o.place(t < 0.82 ? 'pine' : t < 0.93 ? 'oak' : 'dead', x, z, t < 0.82 ? 1.08 : 0.85);
  }
}
function growth(o: PlantTools) {
  const { r } = o;
  const N = Math.round(9500 * o.density);
  for (let n = 0; n < N; n++) {
    const x = r.range(-48, 48),
      z = r.range(-172, 126);
    if (!o.clear(x, z, 0.35)) continue;
    const p = o.onPath(x, z),
      h = o.H(x, z);
    if (p < 1.3 || h < WATER + 0.05) continue;
    const t = r.next(),
      wet = distPath(x, z, BRANCH).d < 3.4;
    if (wet) {
      if (t < 0.55) o.put(t < 0.3 ? 'reed' : 'fern', x, z, r.range(0.6, 1.1));
      continue;
    }
    const bank = deep(z) > 0.4 && p < 5;
    if (bank) {
      if (t < 0.3) o.put('fern', x, z, r.range(0.6, 1.1));
      continue;
    }
    if (dist2(x, z, HUNT.x, HUNT.z) < HUNT.r || dist2(x, z, 0, -31) < 14 || dist2(x, z, HILL.x, HILL.z) < 9) {
      if (t < 0.5) o.put('grass', x, z, r.range(0.6, 1.1));
      continue;
    }
    if (t < 0.3) o.put('fern', x, z, r.range(0.8, 1.4));
    else if (t < 0.48) o.put('grass', x, z, r.range(0.6, 1));
    else if (t < 0.58 && p > 2.4) o.put('shrub', x, z, r.range(0.6, 1.1));
    else if (t < 0.66) o.put('weed', x, z, r.range(0.6, 1));
  }
}
export const PINEY: Land = { id: 'piney', height, splat, paths: PINEY_PATHS, trees, growth };

export function buildPiney(w: World) {
  w.ref.start = { x: 0, z: 114 };
  hungry(w);
  forks(w);
  banks(w);
  lodge(w);
  meeting(w);
  camp(w);
  hunt(w);
  hill(w);
  margins(w);
  // ground the wagons and the dogs have churned up
  for (const [x, z, r] of [[16.8, 90.6, 1.8], [9.6, -75.2, 1.8], [2.4, -87.2, 1.7], [16.6, -95.2, 1.7]]) w.wallow(x, z, r);
}
const fireSticks = (w: World, x: number, y: number, z: number, n = 5, l = 0.6) => {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.283;
    w.b
      .at(x + Math.cos(a) * 0.26, y + 0.06, z + Math.sin(a) * 0.26, -a)
      .board('beam', 0, 0, 0, l, 0.11, 0.11, { plank: false, rz: 0.12 });
  }
};
const round = (x: number, y: number, z: number, r = 0.13) => new T.SphereGeometry(r, 10, 7).translate(x, y, z);
/** where they lay up for the day, and what there is to eat near it */
function hungry(w: World) {
  const y = w.H(-3.2, 113);
  w.keep(0, 112, 5.4, 4.6);
  w.prop('props', 'log', -3.4, 111.4, { yaw: 0.4, s: 1.1, vault: true });
  fireSticks(w, -1.6, w.H(-1.6, 113.2), 113.2, 4, 0.4);
  for (const [x, z] of [
    [-1.1, 110.6],
    [0.7, 112.2],
    [-2.5, 115.0],
  ])
    w.prop('props', 'stump', x, z, { s: 0.52, yaw: x, col: false });
  // a lantern with a hat over it: enough to see faces by
  w.lamp(-1.6, w.H(-1.6, 113.2) + 0.12, 113.0, 6, 8);
  w.ref.layup = { x: -3.4, y, z: 112.6 };
  // a persimmon, bare but for the fruit
  const px = -17,
    pz = 97,
    py = w.H(px, pz);
  w.keep(px, pz, 2.4, 2.4);
  const b = w.b.at(px, py, pz);
  const rg = new Rng(8);
  b.beam('bark' in w.mats ? 'bark' : 'beam', [0, -0.3, 0], [0.12, 2.0, 0.05], 0.26);
  const fr: T.BufferGeometry[] = [];
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4,
      h = 1.7 + (k % 4) * 0.42,
      L = 1.0 + rg.next() * 0.9;
    const e = [Math.cos(a) * L, h + 0.35 + rg.next() * 0.5, Math.sin(a) * L];
    b.beam('bark' in w.mats ? 'bark' : 'beam', [0.12, h, 0.05], e, 0.075);
    for (let j = 0; j < 3; j++) {
      const t = 0.5 + j * 0.24;
      fr.push(
        round(
          px + lerp(0.12, e[0], t) + rg.range(-0.1, 0.1),
          py + lerp(h, e[1], t) - 0.13,
          pz + lerp(0.05, e[2], t) + rg.range(-0.1, 0.1),
          0.06,
        ),
      );
    }
  }
  const fm = inkify(new T.MeshStandardMaterial({ color: 0xd9702a, roughness: 0.55, emissive: 0x3a1204 }), 'prop');
  const fruit = new T.Group();
  for (const g of fr) {
    const m = new T.Mesh(g, fm);
    fruit.add(m);
  }
  w.group.add(fruit);
  w.col.add({ kind: 1, x: px, z: pz, r: 0.2, y0: py - 1, y1: py + 3, surf: 'wood' });
  w.ref.persimmon = { x: px, y: py, z: pz, fruit };
  // somebody else's snare
  const sx = 19,
    sz = 92,
    sy = w.H(sx, sz);
  w.keep(sx, sz, 1.4, 1.4);
  w.b.at(sx, sy, sz, 0.6);
  w.b.beam('beam', [-0.5, -0.2, 0], [-0.2, 1.3, 0], 0.05);
  w.b.beam('beam', [-0.2, 1.3, 0], [0.5, 0.75, 0], 0.035);
  w.b.beam('cloth', [0.5, 0.75, 0], [0.55, 0.12, 0], 0.014);
  const rab = new T.Group(),
    fur = inkify(new T.MeshStandardMaterial({ color: 0x8a6a4c, roughness: 0.9 }), 'prop');
  const bit = (g: T.BufferGeometry, x: number, yy: number, z: number, s: [number, number, number], rz = 0) => {
    const m = new T.Mesh(g, fur);
    m.position.set(x, yy, z);
    m.scale.set(...s);
    m.rotation.z = rz;
    m.castShadow = true;
    rab.add(m);
  };
  const ball = new T.SphereGeometry(0.1, 12, 9);
  bit(ball, 0, 0.09, 0, [1.7, 0.85, 0.9]);
  bit(ball, 0.21, 0.1, 0, [0.75, 0.62, 0.6]);
  bit(ball, 0.13, 0.13, 0.05, [1.1, 0.22, 0.26], -0.2);
  bit(ball, 0.13, 0.13, -0.03, [1.1, 0.22, 0.26], -0.1);
  bit(ball, -0.24, 0.04, 0.05, [1.0, 0.3, 0.3]);
  rab.position.set(sx + 0.42, sy, sz - 0.28);
  rab.rotation.y = 0.5;
  w.group.add(rab);
  w.ref.snare = { x: sx + 0.4, y: sy, z: sz - 0.3, rab };
  // a seep under a bank, with yarrow by it
  const wx = -14,
    wz = 78;
  w.ref.seep = { x: wx, y: w.H(wx, wz), z: wz };
  for (const [x, z, s, yaw] of [
    [9, 98, 1.2, 0.5],
    [-9, 86, 1.25, 1.9],
    [13, 84, 1.15, 2.5],
    [-8, 104, 1.1, 2.0],
    [22, 100, 1.2, 0.3],
  ])
    (w.prop('props', 'log', x, z, { yaw, s, vault: true, walk: true }), w.keep(x, z, 1.4, 1.4));
}
/** the pine the lightning opened, the one that fell, and what is at the end of every wrong road */
function forks(w: World) {
  const bark = 'bark' in w.mats ? 'bark' : 'beam';
  {
    const { x, z } = SPLIT,
      y = w.H(x, z);
    w.keep(x, z, 2, 2);
    const b = w.b.at(x, y, z, 0.5);
    // two halves of one trunk, leaning away from each other, with the wood between them white
    for (const s of [-1, 1]) {
      const P = [
        [s * 0.16, -0.4, 0],
        [s * 0.2, 1.5, 0],
        [s * 0.62, 3.6, 0.1 * s],
        [s * 1.35, 6.4, 0.25 * s],
        [s * 1.9, 8.4, 0.2 * s],
      ];
      for (let k = 0; k < 4; k++) {
        const wd = 0.52 - k * 0.1;
        b.beam(bark, P[k], P[k + 1], wd);
        b.beam(
          'cloth',
          [P[k][0] - s * wd * 0.44, P[k][1], P[k][2]],
          [P[k + 1][0] - s * (wd - 0.1) * 0.46, P[k + 1][1], P[k + 1][2]],
          wd * 0.62,
        );
      }
      for (let k = 0; k < 5; k++)
        b.beam(
          bark,
          [s * (0.6 + k * 0.22), 3.8 + k * 0.85, 0],
          [s * (1.5 + k * 0.4), 4.6 + k * 0.9, (k % 2 ? 1 : -1) * 0.9],
          0.09,
        );
    }
    for (let k = 0; k < 7; k++)
      b.board('cloth', Math.sin(k * 1.7) * 0.9, 0.05, Math.cos(k * 2.3) * 0.9, 0.5, 0.05, 0.09, { plank: false, ry: k * 1.3 });
    w.col.add({ kind: 1, x, z, r: 0.5, y0: y - 1, y1: y + 7, surf: 'wood' });
    w.ref.split = { x, y, z };
  }
  {
    const { x, z } = FALLEN,
      y = w.H(x, z);
    w.keep(x, z, 3, 2.4);
    const b = w.b.at(x, y, z, -0.35);
    b.beam(bark, [-1.7, 1.0, 0], [5.4, 0.62, 0.2], 0.5);
    b.beam(bark, [-1.7, 1.0, 0], [-2.3, -0.4, 0], 0.62);
    for (let k = 0; k < 9; k++) {
      const a = k * 0.7;
      b.beam(bark, [-1.9, 0.9, 0], [-2.5 - (k % 3) * 0.2, 0.9 + Math.sin(a) * 1.3, Math.cos(a) * 1.4], 0.1);
    }
    for (let k = 0; k < 6; k++)
      b.beam(bark, [1.2 + k * 0.7, 0.9, 0.1], [1.7 + k * 0.7, 1.7 + (k % 2) * 0.4, k % 2 ? 1.2 : -1.1], 0.09);
    b.solid(1.8, 0.1, 6.6, 0.62, 0, 1.15, { vault: true, sight: false });
    w.ref.fallenPine = { x, y, z };
  }
  // the ends of the wrong roads
  const E: [string, number, number, number][] = [
    ['w1', -29, 40, 0.8],
    ['e1', 32, 38, -0.4],
    ['w2', -22, 15, 0.4],
    ['e3', 35, -6, -0.3],
    ['w3', -13, -1, 0.3],
  ];
  for (const [id, x, z, yaw] of E) {
    w.keep(x, z, 1.6, 1.6);
    if (id === 'w1') {
      // a blind he watched the road from
      const h = w.H(x, z),
        b = w.b.at(x, h, z, yaw);
      for (const s of [-1.3, 1.3]) {
        b.beam('beam', [s, -0.2, 0.9], [s, 1.7, 0.9], 0.09);
        b.beam('beam', [s, 1.65, 0.9], [s, 0.05, -1.3], 0.07);
      }
      for (let k = 0; k < 7; k++)
        b.board('cane', 0, 1.62 - k * 0.235, 0.78 - k * 0.32, 2.7, 0.03, 0.42, {
          plank: false,
          rx: -0.63,
          shade: 0.9 + (k % 3) * 0.12,
        });
      b.solid(0, -0.35, 2.7, 1.5, 0, 0.9, { sight: false });
      w.prop('props', 'crate', x + 1.6, z + 1.2, { yaw: 0.3 });
    } else if (id === 'e1') {
      w.prop('props', 'wheel', x + 0.4, z - 0.6, { yaw: 0.4, col: false });
      w.prop('props', 'crate', x - 1, z - 1.4, { yaw: 0.9 });
      w.prop('props', 'barrel', x + 1.3, z - 1.4, { col: 'cyl' });
    } else if (id === 'w2') {
      w.prop('props', 'stump', x + 0.6, z - 1.0, { s: 0.8 });
      w.prop('props', 'basket', x - 0.8, z - 0.8, { col: false });
    } else if (id === 'e3') {
      w.prop('props', 'log', x, z - 1, { yaw: 0.6, s: 1.1, vault: true });
      w.prop('props', 'barrel', x + 1.4, z + 0.4, { col: 'cyl' });
    } else w.prop('props', 'log', x, z - 1.2, { yaw: 1.2, s: 1, vault: true });
    w.ref['end_' + id] = { x, y: w.H(x, z), z };
  }
}
/** too steep to climb: the bank itself, wherever the road is worn deep */
function banks(w: World) {
  const S = 1.5;
  for (let z = -13; z <= 72; z += S)
    for (let x = -46; x <= 46; x += S) {
      const d = Math.min(nearCut(x, z), distPath(x, z, BRANCH).d + 0.4);
      const lip = z > 70.4 && d > 4;
      if ((d < 4.05 || d > 5.5) && !lip) continue;
      const h = w.H(x, z);
      w.col.add({ kind: 1, x, z, r: 0.95, y0: h - 3, y1: h + 4, sight: false, shot: false, surf: 'mud' } as any);
    }
}
/** a big log room with a cold hearth at first, and three families in it */
function lodge(w: World) {
  const { x: X, z: Z, hx, hz } = LODGE,
    y = Math.max(w.H(X - 5, Z), w.H(X + 5, Z), w.H(X, Z + 4), w.H(X, Z - 4)) + 0.28;
  w.keep(X, Z, hx + 1.6, hz + 3);
  w.rain.rooms.push({ x: X, z: Z, hx, hz, top: y + 5 });
  w.rain.rooms.push({ x: X, z: Z + hz + 1.1, hx, hz: 1.1, top: y + 2.6 });
  const b = w.b.at(X, y, Z);
  const log = { horiz: true, w: 0.3, t: 0.17 };
  const g = (t: number) => 2.1 * (1 - Math.abs(t * 2 - 1));
  b.wall(
    'plankd',
    -hx,
    hx,
    hz,
    -0.1,
    2.6,
    [
      { a: -0.62, b: 0.62, y0: 0, y1: 2.05 },
      { a: -3.7, b: -2.6, y0: 1.0, y1: 1.75 },
      { a: 2.6, b: 3.7, y0: 1.0, y1: 1.75 },
    ],
    log,
  );
  b.wall(
    'plankd',
    -hx,
    hx,
    -hz,
    -0.1,
    2.6,
    [
      { a: 2.5, b: 3.5, y0: 0, y1: 2.0 },
      { a: -3.9, b: -3.0, y0: 1.05, y1: 1.7 },
    ],
    log,
  );
  b.wall('plankd', -hz, hz, hx, -0.1, 2.6, [], { ...log, axis: 'z', gable: g });
  b.wall('plankd', -hz, hz, -hx, -0.1, 2.6, [], { ...log, axis: 'z', gable: g });
  b.floor('floor', -hx, hx, -hz, hz, 0, { along: 'x' });
  b.gable('plankd', -hx, hx, -hz, hz, 2.62, 2.1, { ridge: 'x', over: 0.5 });
  for (const x of [-hx, hx]) for (const z of [-hz, hz]) b.post('beam', x, z, -1.2, 2.7, 0.24, false);
  for (const x of [-2.7, 2.7]) b.beam('beam', [x, 2.6, -hz], [x, 2.6, hz], 0.2);
  // blankets hung over the windows, so no light shows
  for (const x of [-3.15, 3.15]) b.board('cloth', x, 1.38, hz - 0.12, 1.3, 1.0, 0.03, { plank: false, shade: 0.8 });
  b.board('cloth', -3.45, 1.38, -hz + 0.12, 1.1, 0.9, 0.03, { plank: false, shade: 0.7 });
  // porch
  b.floor('planks', -hx, hx, hz, hz + 2.1, -0.06, { along: 'z' });
  for (const x of [-5.1, -1.7, 1.7, 5.1]) b.post('beam', x, hz + 2.0, -1.1, 2.3, 0.16);
  for (let k = 0; k < 8; k++)
    b.board('plankd', 0, 2.64 - k * 0.075, hz + 0.12 + k * 0.31, 2 * hx + 0.5, 0.03, 0.36, { rx: 0.24 });
  b.board('plankd', 0, -0.22, hz + 2.32, 1.9, 0.06, 0.4);
  b.solid(0, hz + 2.32, 1.9, 0.5, -0.7, -0.18, { walk: true, solid: false, sight: false, surf: 'wood' });
  // antlers over the door, one side broken off
  for (const s of [-1, 1]) {
    const m = s < 0 ? 3 : 5;
    let p = [s * 0.08, 2.32, hz + 0.12];
    for (let k = 0; k < m; k++) {
      const q = [s * (0.2 + k * 0.13), 2.36 + k * 0.09, hz + 0.2 + k * 0.03];
      b.beam('cloth', p, q, 0.035);
      if (k) b.beam('cloth', q, [q[0] + s * 0.03, q[1] + 0.2, q[2] + 0.05], 0.025);
      p = q;
    }
  }
  // the hearth, in the west wall
  b.slab('brick', -hx + 0.32, 0.55, -1.35, 0.7, 1.3, 0.5, 0.8, 0.85);
  b.slab('brick', -hx + 0.32, 0.55, 1.35, 0.7, 1.3, 0.5, 0.8, 0.85);
  b.slab('brick', -hx + 0.32, 1.55, 0, 0.7, 0.75, 3.2, 0.8, 0.9);
  b.slab('brick', -hx + 0.22, 3.2, 0, 0.5, 2.7, 1.5, 0.8, 0.8);
  b.slab('brick', -hx - 0.3, 1.3, 0, 0.7, 3.6, 3.0, 0.8, 0.7);
  b.slab('brick', -hx - 0.3, 4.4, 0, 0.6, 2.8, 1.3, 0.8, 0.8);
  b.slab('brick', -hx + 0.4, 0.04, 0, 1.2, 0.1, 2.6, 0.8, 0.6);
  b.board('beam', -hx + 0.5, 1.98, 0, 0.5, 0.12, 3.3, { plank: false });
  b.solid(-hx + 0.32, -1.35, 0.7, 0.5, 0, 2.2);
  b.solid(-hx + 0.32, 1.35, 0.7, 0.5, 0, 2.2);
  b.solid(-hx + 0.1, 0, 0.3, 2.2, 0, 1.2, { sight: false });
  fireSticks(w, X - hx + 0.62, y + 0.06, Z, 4, 0.5);
  const fire = w.bigFire(X - hx + 0.62, y + 0.12, Z, 0.5, 0.5, 15, 13);
  fire.set(false);
  const at = (x: number, z: number, h = 0) => ({ x: X + x, y: y + h, z: Z + z });
  const P = (n: string, x: number, z: number, h = 0, q: any = {}) => w.prop('props', n, X + x, Z + z, { y: y + h, ...q });
  P('table', 1.4, -2.0, 0, { s: 1.0, yaw: 0.05 });
  P('stool', 0.3, -1.5);
  P('chair', 2.4, -1.3, 0, { yaw: 2.6 });
  // one under everybody who sits down in here
  for (const [x, z] of [
    [-3.6, 1.9],
    [1.5, 2.75],
    [-2.1, 2.7],
    [-2.9, -2.2],
  ])
    P('stool', x, z, 0, { col: false });
  P('barrel', 4.7, -3.1, 0, { col: 'cyl' });
  P('crate', 4.6, -2.1, 0, { yaw: 0.2 });
  P('pot', -4.1, 0.95, 0.06, { s: 1.4, col: false });
  P('basket', 4.4, 0.6, 0, { col: false });
  // bunks along the east wall, pallets on the floor
  for (const z of [1.0, 2.7]) {
    b.at(X, y, Z);
    b.board('planks', 4.5, 0.36, z, 1.6, 0.06, 1.0);
    b.board('cloth', 4.5, 0.45, z, 1.5, 0.12, 0.92, { plank: false, shade: 0.8 + (z % 1) * 0.3 });
    b.solid(4.5, z, 1.6, 1.0, 0, 0.5, { sight: false, walk: true });
  }
  for (const [x, z] of [
    [-0.9, 2.7],
    [1.4, 2.8],
  ])
    b.board('cloth', x, 0.05, z, 1.7, 0.09, 0.75, { plank: false, shade: 0.75, ry: 0.06 });
  w.lamp(X + 1.4, y + 0.78, Z - 2.0, 7, 9);
  const front = w.door('lodge', X - 0.62, y, Z + hz, 0, 1.24, 2.05, { locked: 'barred', max: -1.75 });
  const back = w.door('lodgeback', X + 2.5, y, Z - hz, 0, 1.0, 2.0, { locked: 'barred', max: 1.75 });
  const lt = w.lights.add(X, y + 2.2, Z + 0.4, 0xffb070, 7, 8, { flicker: 0.05, prio: 1.2 });
  lt.on = false;
  w.ref.lodge = { x: X, y, z: Z, hx, hz, at, fire, front, back, lt };
  w.prop('props', 'stump', 7.6, -29.5, { s: 0.8 });
  w.prop('tools', 'axe', 7.6, -29.5, { y: w.H(7.6, -29.5) + 0.68, col: false, tilt: 2.6 });
  for (let k = 0; k < 7; k++)
    w.prop('props', 'log', 8.6, -33 - (k % 4) * 0.3, { y: w.H(8.6, -33) + (k > 3 ? 0.26 : 0), yaw: Q, s: 0.9, col: k === 1 });
  // a skinning rack nobody has used in years
  b.at(-8, w.H(-8, -28), -28, 0.4);
  for (const s of [-1.2, 1.2]) b.beam('beam', [s, -0.2, 0], [s * 0.9, 2.1, 0], 0.1);
  b.beam('beam', [-1.3, 2.05, 0], [1.3, 2.05, 0], 0.09);
  for (const s of [-0.6, 0.1, 0.7]) b.beam('iron', [s, 2.0, 0], [s, 1.7, 0], 0.02);
}
/** a stump where two men can stand without being seen from the house */
function meeting(w: World) {
  w.ref.meet = { x: MEET.x, y: w.H(MEET.x, MEET.z), z: MEET.z };
  w.prop('props', 'stump', MEET.x - 0.4, MEET.z - 0.6, { s: 0.9 });
  w.lamp(MEET.x - 0.4, w.H(MEET.x - 0.4, MEET.z - 0.6) + 0.5, MEET.z - 0.6, 9, 10);
  w.prop('props', 'log', MEET.x + 4.4, MEET.z + 3.4, { yaw: 0.7, s: 1.25, vault: true });
  w.prop('props', 'log', MEET.x + 0.6, MEET.z + 6.2, { yaw: 1.7, s: 1.1, vault: true });
  w.keep(MEET.x + 4.4, MEET.z + 3.4, 1.6, 1.6);
}
/** poles set close, a door of the same, and a lock */
function pen(w: World, id: string, x: number, z: number, hx: number, hz: number, yaw: number) {
  const y = w.H(x, z),
    b = w.b.at(x, y, z, yaw);
  w.keep(x, z, Math.max(hx, hz) + 1, Math.max(hx, hz) + 1);
  const T0 = 2.1,
    step = 0.27;
  const row = (ax: number, az: number, bx: number, bz: number, skip = false) => {
    const L = Math.hypot(bx - ax, bz - az),
      n = Math.round(L / step);
    for (let k = 0; k <= n; k++) {
      const t = k / n,
        px = lerp(ax, bx, t),
        pz = lerp(az, bz, t);
      if (skip && Math.abs(px) < 0.52) continue;
      b.board('beam', px, T0 / 2 - 0.1, pz, 0.075, T0 + 0.2, 0.075, {
        plank: false,
        rz: 0.02 * Math.sin(k * 3.1),
        rx: 0.02 * Math.cos(k * 2.3),
      });
    }
    for (const h of [0.35, 1.95]) {
      if (skip && h < 1) {
        b.beam('beam', [ax, h, az], [-0.52, h, az], 0.07);
        b.beam('beam', [0.52, h, bz], [bx, h, bz], 0.07);
      } else b.beam('beam', [ax, h, az], [bx, h, bz], 0.09);
    }
  };
  row(-hx, -hz, hx, -hz);
  row(-hx, -hz, -hx, hz);
  row(hx, -hz, hx, hz);
  row(-hx, hz, hx, hz, true);
  for (let k = 0; k <= Math.round((hx * 2) / 0.34); k++)
    b.beam('beam', [-hx + k * 0.34, 2.06, -hz - 0.1], [-hx + k * 0.34, 2.06, hz + 0.1], 0.06);
  const so = { sight: false, shot: false, tag: 'pen' };
  b.solid(0, -hz, hx * 2, 0.1, 0, 2.1, so);
  b.solid(-hx, 0, 0.1, hz * 2, 0, 2.1, so);
  b.solid(hx, 0, 0.1, hz * 2, 0, 2.1, so);
  b.solid(-(hx + 0.52) / 2, hz, hx - 0.52, 0.1, 0, 2.1, so);
  b.solid((hx + 0.52) / 2, hz, hx - 0.52, 0.1, 0, 2.1, so);
  // straw
  for (let k = 0; k < 14; k++)
    b.board('cane', Math.sin(k * 2.1) * hx * 0.7, 0.03, Math.cos(k * 1.3) * hz * 0.7, 0.7, 0.03, 0.14, {
      plank: false,
      ry: k * 1.1,
    });
  const door = new T.Group(),
    db = new Builder(new Collision());
  db.at(0, 0, 0);
  for (let k = 0; k < 4; k++) db.board('beam', 0.06 + k * 0.3, 0.98, 0, 0.075, 1.9, 0.075, { plank: false });
  for (const h of [0.35, 1.7]) db.board('beam', 0.5, h, 0.05, 1.04, 0.08, 0.06, { plank: false });
  door.add(db.mesh(w.mats));
  const [dx, dz] = rot(yaw, -0.52, hz);
  door.position.set(x + dx, y, z + dz);
  door.rotation.y = yaw;
  w.group.add(door);
  const lock = w.one('guns', 'padlock', 0, 0, 0, 0, 1.7);
  lock.removeFromParent();
  lock.position.set(0.98, 0.98, 0.11);
  door.add(lock);
  const [cx, cz] = rot(yaw, 0, hz),
    col = w.col.add({
      x: x + cx,
      z: z + cz,
      hx: 0.55,
      hz: 0.07,
      yaw,
      y0: y,
      y1: y + 2,
      sight: false,
      shot: false,
      tag: 'pen',
    } as any);
  const f = (a: number, c: number) => {
    const [p, q] = rot(yaw, a, c);
    return { x: x + p, y, z: z + q };
  };
  const r = { id, x, y, z, yaw, door, lock, col, open: 0, at: f, front: f(0.1, hz + 0.95), knob: f(0.46, hz + 0.1) };
  w.ref['pen_' + id] = r;
  return r;
}
function camp(w: World) {
  const { x: X, z: Z } = CAMP,
    y = w.H(X, Z);
  w.keep(X, Z, 5, 5);
  const f = w.bigFire(X, y + 0.05, Z, 0.75, 0.8, 16, 14);
  fireSticks(w, X, y, Z, 6, 0.7);
  w.col.add({ kind: 1, x: X, z: Z, r: 0.5, y0: y, y1: y + 0.6, sight: false });
  w.prop('props', 'log', X - 0.4, Z + 2.3, { yaw: 0.1, s: 1.05, vault: true });
  w.prop('props', 'log', X - 2.6, Z - 0.4, { yaw: 1.45, s: 0.95, vault: true });
  w.prop('props', 'pot', X + 0.9, Z + 0.7, { s: 1.1, col: false });
  // three pens, against the dark side
  pen(w, 'girl', 22.6, -91, 1.15, 1.1, -0.9);
  pen(w, 'men', 12.4, -94.4, 1.9, 1.3, 0.06);
  // tents
  for (const [cx, cz, ya] of [
    [6.4, -88.4, 1.2],
    [22.8, -81.4, -1.7],
  ]) {
    const h = w.H(cx, cz),
      b = w.b.at(cx, h, cz, ya);
    w.keep(cx, cz, 2, 2);
    b.beam('beam', [0, -0.2, 1.7], [0, 1.9, 1.7], 0.08);
    b.beam('beam', [0, -0.2, -1.7], [0, 1.9, -1.7], 0.08);
    b.beam('beam', [0, 1.86, -1.8], [0, 1.86, 1.8], 0.06);
    for (const s of [-1, 1])
      for (let k = 0; k < 6; k++) {
        const t = (k + 0.5) / 6;
        b.board('cloth', s * t * 1.3, 1.86 - t * 1.75, 0, 0.42, 0.025, 3.5, {
          plank: false,
          rz: -s * 0.93,
          shade: 1.0 + (k % 2) * 0.1,
        });
      }
    b.solid(0, 0, 2.2, 3.5, 0, 1.5);
  }
  // his table under a fly, and his papers on it
  const tx = 19.4,
    tz = -86.6,
    ty = w.H(tx, tz),
    b = w.b.at(tx, ty, tz, -0.5);
  w.keep(tx, tz, 2, 2);
  for (const [a, c] of [
    [-1.4, -1],
    [1.4, -1],
    [-1.4, 1],
    [1.4, 1],
  ])
    b.beam('beam', [a, -0.2, c], [a, c > 0 ? 2.3 : 1.95, c], 0.07);
  for (let k = 0; k < 5; k++)
    b.board('cloth', 0, 1.98 + k * 0.08, -0.95 + k * 0.48, 3.1, 0.02, 0.52, { plank: false, rx: -0.17, shade: 1 });
  w.prop('props', 'table', tx, tz, { y: ty, yaw: -0.5, s: 0.95 });
  w.prop('guns', 'paper', tx - 0.2, tz + 0.1, { y: ty + 0.78, yaw: 0.6, col: false, s: 1.6 });
  w.lamp(tx + 0.45, ty + 0.76, tz - 0.2, 7, 9);
  w.ref.desk = { x: tx, y: ty + 0.8, z: tz };
  // the wagon that goes north
  const g = new T.Group(),
    bb = new Builder(new Collision());
  bb.at(0, 0, 0);
  bb.floor('planks', -1.0, 1.0, -2.1, 2.1, 0.9, { col: false });
  for (const x of [-1, 1]) bb.board('plankd', x, 1.2, 0, 0.06, 0.55, 4.2);
  bb.board('plankd', 0, 1.2, -2.1, 2, 0.55, 0.06);
  for (let k = 0; k < 4; k++) {
    const z = -1.7 + k * 1.13;
    let p = [-1, 1.45, z];
    for (let i = 1; i <= 8; i++) {
      const a = Math.PI - (i / 8) * Math.PI,
        q = [Math.cos(a), 1.6 + Math.sin(a) * 0.95, z];
      bb.beam('beam', p, q, 0.05);
      p = q;
    }
  }
  bb.beam('beam', [0, 0.75, 2.1], [0, 0.35, 4.6], 0.1);
  g.add(bb.mesh(w.mats));
  const [wx, wz, wy] = [4.6, -80.4, 0.5];
  g.position.set(wx, w.H(wx, wz) - 0.05, wz);
  g.rotation.y = wy;
  w.group.add(g);
  for (const [x, z] of [
    [-1.14, 1.35],
    [1.14, 1.35],
    [-1.14, -1.35],
    [1.14, -1.35],
  ]) {
    const [a, c] = rot(wy, x, z);
    w.prop('props', 'wheel', wx + a, wz + c, { y: w.H(wx, wz) - 0.02, yaw: wy, col: false, s: 1.05 });
  }
  w.b.at(wx, w.H(wx, wz), wz, wy).solid(0, 0, 2.3, 4.4, 0, 2.2);
  w.keep(wx, wz, 2.8, 3.4);
  w.prop('props', 'crate', 9.2, -79, { yaw: 0.7 });
  w.prop('props', 'crate', 9.4, -79.1, { yaw: 0.2, y: w.H(9.2, -79) + 0.48, s: 0.85 });
  w.prop('props', 'barrel', 17.8, -79.4, { col: 'cyl' });
  w.prop('props', 'crate', 24.4, -87.4, { yaw: 0.4 });
  w.prop('works', 'shackles', 24.4, -87.4, { y: w.H(24.4, -87.4) + 0.5, col: false });
  w.prop('props', 'log', 3.2, -92, { yaw: 1.1, s: 1.2, vault: true });
  w.prop('props', 'log', 20.4, -76.6, { yaw: 0.3, s: 1.2, vault: true });
  w.torch(9.6, w.H(9.6, -92.4) + 1.9, -92.4, { post: true, power: 13 });
  w.ref.camp = { x: X, y, z: Z, fire: f };
}
let ironMat: T.Material | null = null;
/** an iron tire hung in a frame: he beats it to call the dogs in */
function gong(w: World, x: number, z: number, yaw: number) {
  const y = w.H(x, z),
    b = w.b.at(x, y, z, yaw);
  w.keep(x, z, 1.5, 1.5);
  for (const s of [-0.85, 0.85]) {
    b.beam('beam', [s * 1.25, -0.3, 0.25], [s * 0.9, 2.5, 0], 0.13);
    b.beam('beam', [s * 1.25, -0.3, -0.25], [s * 0.9, 2.5, 0], 0.1);
  }
  b.beam('beam', [-1.05, 2.45, 0], [1.05, 2.45, 0], 0.14);
  ironMat ??= inkify(new T.MeshStandardMaterial({ color: 0x59606c, roughness: 0.55, metalness: 0.2 }), 'prop');
  const g = new T.Group(),
    ring = new T.Mesh(new T.TorusGeometry(0.48, 0.05, 7, 26), ironMat);
  ring.position.y = -0.92;
  ring.castShadow = true;
  g.add(ring);
  const ch = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.44, 5), ironMat);
  ch.position.y = -0.2;
  g.add(ch);
  g.position.set(x, y + 2.42, z);
  g.rotation.y = yaw;
  w.group.add(g);
  for (const s of [-1, 1]) {
    const [a, c] = rot(yaw, s * 1.0, 0);
    w.col.add({ kind: 1, x: x + a, z: z + c, r: 0.16, y0: y, y1: y + 2.5, sight: false, tag: 'frame' } as any);
  }
  const col = w.col.add({
    x,
    z,
    hx: 0.5,
    hz: 0.09,
    yaw,
    y0: y + 0.95,
    y1: y + 2.05,
    sight: false,
    surf: 'iron',
    tag: 'gong',
    solid: true,
  } as any);
  return { x, y, z, yaw, g, ring, col, swing: 0, sw: 0, ready: 0 };
}
/** his ground: five pines, four irons, one platform, and nothing to stand behind for long */
function hunt(w: World) {
  const { x: X, z: Z } = HUNT;
  w.ref.gongs = [
    gong(w, X - 11.4, Z + 7.4, 0.9),
    gong(w, X + 11.6, Z + 6.6, -0.9),
    gong(w, X - 11.8, Z - 7, -0.85),
    gong(w, X + 11.2, Z - 7.6, 0.85),
  ];
  // the platform he shoots from
  const sx = 0,
    sz = Z - 13.2,
    y = w.H(sx, sz),
    top = 3.1;
  w.keep(sx, sz, 2.4, 2.4);
  const g = new T.Group(),
    bb = new Builder(new Collision());
  bb.at(0, 0, 0);
  bb.floor('planks', -1.3, 1.3, -1.1, 1.1, top, { along: 'x', col: false });
  for (const [a, c] of [
    [-1.2, -1],
    [1.2, -1],
    [-1.2, 1],
    [1.2, 1],
  ])
    bb.beam('beam', [a * 1.15, -0.3, c * 1.15], [a, top + (c > 0 ? 0.8 : 0.8), c], 0.17);
  for (const c of [-1, 1]) {
    bb.beam('beam', [-1.3, 0.5, c * 1.1], [1.25, top - 0.3, c], 0.08);
    bb.beam('beam', [-1.25, top + 0.72, c], [1.25, top + 0.72, c], 0.07);
  }
  for (const a of [-1, 1]) bb.beam('beam', [a * 1.22, top + 0.72, -1], [a * 1.22, top + 0.72, 1], 0.07);
  for (let k = 0; k < 9; k++) bb.board('beam', 0, 0.3 + k * 0.33, -1.35 + k * 0.03, 0.62, 0.06, 0.06, { plank: false });
  for (const s of [-0.32, 0.32]) bb.beam('beam', [s, -0.2, -1.4], [s, top + 0.2, -1.1], 0.07);
  g.add(bb.mesh(w.mats));
  g.position.set(sx, y, sz);
  w.group.add(g);
  const posts = [-1.3, 1.3].map((a, i) => {
    const m = w.col.add({
      kind: 1,
      x: sx + a,
      z: sz + 1.1,
      r: 0.26,
      y0: y - 0.5,
      y1: y + top,
      sight: false,
      tag: 'stand' + i,
    } as any);
    return { x: sx + a, y, z: sz + 1.1, col: m, hp: 3 };
  });
  const back = [-1.3, 1.3].map((a) =>
    w.col.add({ kind: 1, x: sx + a, z: sz - 1.1, r: 0.2, y0: y - 0.5, y1: y + top, sight: false } as any),
  );
  w.ref.stand = { x: sx, y, z: sz, top: y + top, g, posts, back, fall: 0 };
  w.ref.hunt = { x: X, y: w.H(X, Z), z: Z };
  // skulls and hides nailed to the edge trees; his tally
  w.prop('props', 'log', X - 13.6, Z - 1, { yaw: 1.5, s: 1.2, vault: true });
  w.prop('props', 'log', X + 13.8, Z + 0.4, { yaw: 1.6, s: 1.2, vault: true });
  // fires in iron baskets, so there is something to see by
  for (const [x, z] of [
    [X - 5.2, Z + 12.6],
    [X + 5.4, Z + 12.4],
    [X - 5, Z - 11.6],
    [X + 5.4, Z - 11.4],
  ])
    w.torch(x, w.H(x, z) + 1.7, z, { post: true, power: 15 });
  // nobody leaves by the side while he is on his feet
  const ring: any[] = [];
  for (let k = 0; k < 44; k++) {
    const a = (k / 44) * 6.283;
    ring.push(
      w.col.add({
        x: X + Math.sin(a) * (HUNT.r + 1.2),
        z: Z + Math.cos(a) * (HUNT.r + 1.2),
        hx: 1.35,
        hz: 0.3,
        yaw: a,
        y0: -3,
        y1: 9,
        sight: false,
        shot: false,
      } as any),
    );
  }
  for (const c of ring) c.on = false;
  w.ref.ring = (v: boolean) => {
    for (const c of ring) c.on = v;
    w.nav.bake(X - 20, Z - 20, X + 20, Z + 20);
  };
}
/** bare rock at the top of the last hill: the whole sky, and Tennessee under it */
function hill(w: World) {
  const { x, z } = HILL,
    y = w.H(x, z);
  w.ref.hill = { x, y, z };
  w.keep(x, z, 4, 4);
  for (const [a, c, s, r] of [
    [-3.6, 1.2, 0.7, 0.3],
    [3.4, -0.6, 0.8, 1.2],
    [2.6, 2.8, 0.55, 2.2],
    [-2.8, -2.6, 0.75, 0.8],
  ])
    w.prop('props', 'rock', x + a, z + c, { yaw: r, s });
}
function margins(w: World) {
  const wall = (x: number, z: number, hx: number, hz: number) =>
    w.col.add({ x, z, hx, hz, y0: -6, y1: 14, sight: false, shot: false } as any);
  for (const x of [-46.5, 46.5]) for (let z = -172; z < 130; z += 10) wall(x, z + 5, 0.5, 5.1);
  wall(0, 122.5, 48, 0.5);
  wall(0, -163, 48, 0.5);
}
