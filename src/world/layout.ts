import { G } from '../game/ctx';
import { INK } from '../render/ink';
import * as T from 'three';
import { World } from './world';
import { PATHS, WATER } from './terrain';
import { Rng } from '../core/math';
/** The Ashcroft plantation (fictional), Louisiana. Everything between the smithy and the bayou. North is -z. */
const Q = Math.PI / 2;
const rot = (yaw: number, x: number, z: number): [number, number] => [
  x * Math.cos(yaw) + z * Math.sin(yaw),
  -x * Math.sin(yaw) + z * Math.cos(yaw),
];
export function buildLayout(w: World) {
  smithy(w);
  quarters(w);
  mainHouse(w);
  smokehouse(w);
  crib(w);
  gate(w);
  field(w);
  forest(w);
  ginHouse(w);
  landing(w);
  safeHouse(w); // chapter two's ground
  margins(w);
}
function room(w: World, x: number, z: number, hx: number, hz: number, top: number) {
  w.rain.rooms.push({ x, z, hx, hz, top });
  w.keep(x, z, hx + 0.5, hz + 0.5);
}
function smithy(w: World) {
  const X = -14,
    Z = 112,
    y = w.H(X, Z),
    b = w.b.at(X, y, Z);
  room(w, X, Z, 4.05, 4.55, y + 5);
  const win = [
    { a: -1.6, b: -0.4, y0: 1.1, y1: 2.0 },
    { a: 1.2, b: 2.3, y0: 1.1, y1: 2.0 },
  ];
  const g = (t: number) => 2.3 * (1 - Math.abs(t * 2 - 1));
  b.wall(
    'planks',
    -4,
    4,
    -4.5,
    -0.1,
    3,
    [
      { a: 1.55, b: 2.65, y0: -0.1, y1: 2.12 },
      { a: -2.4, b: -1.2, y0: 1.15, y1: 2 },
    ],
    { gable: g },
  );
  b.wall('planks', -4, 4, 4.5, -0.1, 3, [], { gable: g });
  b.wall('planks', -4.5, 4.5, 4, -0.1, 3, win, { axis: 'z' });
  b.wall('planks', -4.5, 4.5, -4, -0.1, 3, [{ a: -2.6, b: -1.5, y0: 1.2, y1: 2 }], { axis: 'z' });
  for (const x of [-3.85, 3.85]) for (const z of [-4.35, -1.5, 1.5, 4.35]) b.post('beam', x, z, 0, 3, 0.18, false);
  for (const z of [-4.35, -1.5, 1.5, 4.35]) {
    b.beam('beam', [-4, 3, z], [4, 3, z], 0.17);
    b.beam('beam', [-1.6, 3, z], [0, 5, z], 0.11);
    b.beam('beam', [1.6, 3, z], [0, 5, z], 0.11);
  }
  b.gable('plankd', -4, 4, -4.5, 4.5, 3.05, 2.3, { over: 0.55 });
  b.slab('dirtfloor', 0, 0.0, 0, 8, 0.06, 9, 0.4, 1);
  b.solid(0, 0, 8, 9, -0.3, 0.03, { walk: true, solid: false, sight: false, surf: 'dirt' });
  // hearth, hood and flue
  b.slab('brick', -2.75, 0.42, 3.1, 1.9, 0.84, 1.5, 0.8);
  b.solid(-2.75, 3.1, 1.9, 1.5, 0, 0.92, { sight: false, surf: 'brick' });
  for (const [x, z, sx, sz] of [
    [-2.75, 2.42, 1.9, 0.14],
    [-2.75, 3.78, 1.9, 0.14],
    [-3.63, 3.1, 0.14, 1.4],
    [-1.87, 3.1, 0.14, 1.4],
  ])
    b.slab('brick', x, 0.92, z, sx, 0.18, sz, 0.8, 0.9);
  b.board('coal', -2.75, 0.87, 3.1, 1.6, 0.05, 1.2, { plank: false });
  for (let k = 0; k < 22; k++) {
    const t = k / 21,
      s = 1.85 - 1.2 * Math.pow(t, 0.8);
    b.slab('brick', -2.95, 1.98 + k * 0.066, 3.25 + t * 0.45, s * 0.95, INK ? 0.066 : 0.072, s * 0.74, INK ? 0.947 : 0.8, 0.6, 1.947);
  }
  // the hood hangs at the height of an eye: nothing may look through it
  b.solid(-2.95, 3.45, 1.55, 1.15, 1.95, 3.45, { solid: false, sight: false, shot: false, lens: true });
  b.slab('brick', -2.95, 4.9, 3.75, 0.75, 3.4, 0.75, 0.8, 0.9);
  b.slab('brick', -3.75, 1.5, 4.1, 0.3, 1.3, 0.6, 0.8, 0.5);
  b.slab('brick', -2.1, 1.5, 4.2, 0.2, 1.3, 0.4, 0.8, 0.5);
  w.ref.forge = { x: X - 2.75, y: y + 0.95, z: Z + 3.1, sx: X - 1.5, sz: Z + 2.0 };
  w.ref.forgeLight = w.lights.add(X - 2.55, y + 1.35, Z + 2.75, 0xff9448, 19, 13, { flicker: 0.4, prio: 2.5 });
  w.ref.forgeFire = w.fires.add(X - 2.75, y + (INK ? 0.9 : 0.86), Z + 3.1, INK ? 1.05 : 0.9, INK ? 0.95 : 0.55);
  w.halo(X - 2.75, y + 1.2, Z + 3.1, 1.5, 0.5, w.ref.forgeLight);
  w.burn.push({ x: X - 2.75, y: y + 1.1, z: Z + 3.1, r: 0.4, k: 0.6 });
  w.ref.bellows = w.one('works', 'bellows', X - 3.25, y, Z + 1.05, 0);
  w.col.add({ x: X - 3.25, z: Z + 1.1, hx: 0.42, hz: 0.95, y0: y, y1: y + 0.8, sight: false });
  w.ref.anvil = { x: X - 0.75, y: y + 0.8, z: Z + 1.7 };
  w.prop('works', 'anvil', X - 0.75, Z + 1.7, { y, yaw: Q });
  w.prop('props', 'barrel', X - 0.75, Z + 3.7, { y, col: 'cyl', s: 0.95 });
  w.prop('props', 'bucket', X - 1.55, Z + 0.9, { y, s: 0.8 });
  // bench with tools
  b.at(X, y, Z);
  b.board('floor', 3.35, 0.88, -1.4, 0.75, 0.07, 3.4);
  for (const z of [-2.95, 0.15]) for (const x of [3.05, 3.65]) b.board('beam', x, 0.43, z, 0.09, 0.86, 0.09, { plank: false });
  b.board('planks', 3.35, 0.3, -1.4, 0.7, 0.03, 3.2);
  b.solid(3.35, -1.4, 0.75, 3.4, 0, 0.92, { sight: false });
  w.prop('tools', 'axe', X + 3.82, Z - 0.1, { y: y + 1.5, col: false, yaw: 0, tilt: 0.1 });
  w.prop('works', 'gear', X + 3.3, Z - 2.6, { y: y + 0.98, col: false, roll: Q, s: 0.6 });
  w.prop('works', 'shackles', X + 3.85, Z - 1.2, { y: y + 1.75, col: false, yaw: Q });
  w.prop('works', 'shackles', X + 3.85, Z - 0.75, { y: y + 1.7, col: false, yaw: Q });
  w.prop('props', 'basket', X + 3.3, Z - 0.35, { y: y + 0.92, col: false });
  if (INK) {
    // a rack of smith's tools
    b.board('beam', 3.9, 1.93, -2.05, 0.05, 0.05, 1.5);
    for (let k = 0; k < 7; k++) {
      const z = -2.68 + k * 0.21,
        l = 0.34 + (k % 3) * 0.07,
        top = 1.9;
      if (k % 2) {
        // tongs
        for (const s of [-1, 1]) {
          b.board('iron', 3.87, top - l * 0.62, z + s * 0.018, 0.016, l * 0.8, 0.016, { plank: false, rx: s * 0.05 });
          b.board('iron', 3.87, top - 0.07, z - s * 0.024, 0.02, 0.13, 0.02, { plank: false, rx: -s * 0.32 });
        }
      } else {
        b.board('plankd', 3.87, top - l * 0.55, z, 0.026, l, 0.03, { shade: 1.25 });
        b.board('iron', 3.87, top - 0.03, z, 0.055, 0.06, 0.13 + (k % 4) * 0.012, { plank: false });
      }
    }
  } else for (let k = 0; k < 5; k++) b.board('iron', 3.9, 1.5, -2.2 + k * 0.16, 0.02, 0.35 + (k % 3) * 0.12, 0.035, { plank: false });
  w.prop('props', 'crate', X + 3.2, Z + 3.6, { y, yaw: 0.2 });
  w.prop('props', 'crate', X + 3.25, Z + 3.55, { y: y + 0.46, yaw: 0.05, s: 0.9 });
  w.prop('props', 'barrel', X + 2.2, Z + 4.0, { y, col: 'cyl' });
  w.prop('props', 'stool', X - 1.9, Z - 1.2, { y, yaw: 0.6 });
  w.prop('props', 'wheel', X - 3.7, Z - 2.9, { y, yaw: 0.2, tilt: 0, col: false });
  for (let k = 0; k < 6; k++) b.board('planks', -3.4 + k * 0.07, 0.06 + (k % 2) * 0.05, -3.6, 0.15, 0.04, 1.6, { ry: 0.05 * k });
  const l = w.lamp(X + 1.1, y + 2.35, Z - 1.4, 9, 9);
  b.beam('iron', [1.1, 2.72, -1.4], [1.1, 3.0, -1.4], 0.015);
  w.ref.smithLamp = l;
  const d = w.door('smithy', X + 1.55, y, Z - 4.5, 0, 1.1, 2.1, { locked: 'bar', max: -1.8 });
  w.ref.hinges = { x: X + 1.62, y: y + 1.1, z: Z - 4.4 };
  void d;
  b.at(X, y, Z);
  b.board('beam', 2.1, 1.05, -4.62, 1.7, 0.12, 0.1, { plank: false });
  w.ref.start = { x: X - 0.4, z: Z + 0.9 };
  w.torch(X + 3.3, y + 1.9, Z - 5.3, { post: true, power: 14 });
  w.keep(-12, 106, 2.5, 2);
}
export function cabin(
  w: World,
  id: string,
  X: number,
  Z: number,
  yaw: number,
  o: { open?: boolean; lit?: boolean; door?: string } = {},
) {
  const y = Math.max(w.H(X - 2, Z - 2), w.H(X + 2, Z + 2), w.H(X, Z), w.H(X + 2, Z - 2), w.H(X - 2, Z + 2)) + 0.3,
    b = w.b.at(X, y, Z, yaw),
    D = 2.2,
    L = 2.7;
  const sw = Math.abs(Math.sin(yaw)) > 0.5;
  room(w, X, Z, sw ? D : L, sw ? L : D, y + 4);
  const [px, pz] = rot(yaw, 0, D + 1.1);
  room(w, X + px, Z + pz, sw ? 0.95 : L, sw ? L : 0.95, y + 2.4);
  const g = (t: number) => 1.7 * (1 - Math.abs(t * 2 - 1));
  const dr = [{ a: -0.5, b: 0.5, y0: 0, y1: 2.02 }],
    wi = [{ a: 1.2, b: 2.0, y0: 0.95, y1: 1.65 }];
  b.wall('planks', -L, L, D, -0.05, 2.35, [...dr, ...wi]);
  b.wall('planks', -L, L, -D, -0.05, 2.35, [{ a: -0.5, b: 0.3, y0: 1.0, y1: 1.6 }]);
  b.wall('planks', -D, D, L, -0.05, 2.35, [], { axis: 'z', gable: g });
  b.wall('planks', -D, D, -L, -0.05, 2.35, [], { axis: 'z', gable: g });
  b.floor('floor', -L, L, -D, D, 0, { along: 'x' });
  b.gable('plankd', -L, L, -D, D, 2.38, 1.7, { ridge: 'x', over: 0.3 });
  for (const x of [-L, L]) for (const z of [-D, D]) b.post('beam', x, z, 0, 2.35, 0.15, false);
  for (const x of [-L, 0, L]) for (const z of [-D, D]) b.slab('brick', x, -0.55, z, 0.4, 1.05, 0.4, 0.8, 0.6);
  // porch
  b.floor('planks', -L, L, D, D + 1.5, -0.06, { along: 'z' });
  for (const x of [-2.5, -0.75, 0.75, 2.5]) b.post('beam', x, D + 1.4, -0.9, 2.05, 0.11);
  for (let k = 0; k < 6; k++) b.board('plankd', 0, 2.42 - k * 0.075, D + 0.12 + k * 0.31, 2 * L + 0.4, 0.025, 0.36, { rx: 0.24 });
  b.board('plankd', 0, -0.2, D + 1.72, 1.4, 0.05, 0.3);
  b.solid(0, D + 1.72, 1.4, 0.36, -0.6, -0.17, { walk: true, solid: false, sight: false, surf: 'wood' });
  // chimney
  b.slab('brick', -L - 0.42, 1.2, 0, 0.8, 3.9, 1.35, 0.8, 0.85);
  b.slab('brick', -L - 0.42, 3.6, 0, 0.62, 2.2, 0.75, 0.8, 0.8);
  b.solid(-L - 0.42, 0, 0.8, 1.35, -0.6, 3);
  const c = rot(yaw, -0.5, D);
  const dd = w.door(id, X + c[0], y, Z + c[1], yaw, 1.0, 2.0, { locked: o.open ? '' : o.door || 'barred', max: -1.7 });
  if (o.open) {
    b.at(X, y, Z, yaw);
    b.slab('brick', -L + 0.12, 0.55, 0, 0.22, 1.1, 1.5, 0.8, 0.5);
    b.slab('ash', -L + 0.3, 0.03, 0, 0.5, 0.05, 1.0, 1, 0.4);
    const P = (n: string, x: number, z: number, yy = 0, q: any = {}) => {
      const [a, c2] = rot(yaw, x, z);
      return w.prop('props', n, X + a, Z + c2, {
        y: y + yy,
        yaw: yaw + (q.yaw || 0),
        ...q,
        ...(q.yaw !== undefined ? { yaw: yaw + q.yaw } : {}),
      });
    };
    P('table', 1.4, -1.3, 0, { s: 0.85 });
    P('stool', 0.4, -1.2);
    P('pot', -1.9, 0.75, 0, { s: 1.2, col: false }); // pallet bed
    b.board('planks', 1.75, 0.28, 0.75, 1.6, 0.05, 0.85);
    b.board('cloth', 1.75, 0.36, 0.75, 1.5, 0.1, 0.78, { plank: false });
    b.board('cloth', 1.2, 0.44, 0.75, 0.35, 0.09, 0.6, { plank: false, shade: 1.2 });
    b.solid(1.75, 0.75, 1.6, 0.85, 0, 0.42, { sight: false, walk: true });
  }
  if (o.lit) {
    const [a, c2] = rot(yaw, 1.6, D + 0.6);
    w.lamp(X + a, y + 1.65, Z + c2, 7, 8);
  }
  w.ref['cab_' + id] = {
    x: X,
    y,
    z: Z,
    yaw,
    d: dd,
    at: (x: number, z: number, h = 0) => {
      const [a, c2] = rot(yaw, x, z);
      return { x: X + a, y: y + h, z: Z + c2 };
    },
  };
  return y;
}
function quarters(w: World) {
  cabin(w, 'q1', -17, 86, Q, { open: true, lit: true });
  cabin(w, 'q2', -17, 70, Q, {});
  cabin(w, 'q3', 15, 88, -Q, { open: true });
  cabin(w, 'q4', 15, 72, -Q, { lit: true });
  // bell post
  const bx = 5,
    bz = 79,
    y = w.H(bx, bz);
  const b = w.b.at(bx, y, bz);
  b.post('beam', -0.7, 0, -0.5, 3.3, 0.2);
  b.post('beam', 0.7, 0, -0.5, 3.3, 0.2);
  b.beam('beam', [-1, 3.2, 0], [1, 3.2, 0], 0.18);
  b.gable('plankd', -0.9, 0.9, -0.4, 0.4, 3.35, 0.5, { over: 0.2, ridge: 'x' });
  w.ref.bell = w.one('works', 'bell', bx, y + 3.02, bz, 0, 1.35);
  w.ref.bellPos = { x: bx, y: y + 1, z: bz };
  b.beam('cloth', [0, 2.7, 0], [0.1, 1.1, 0.12], 0.025);
  // the post. No one here needs it explained.
  const p = { x: -4, z: 66 },
    py = w.H(p.x, p.z);
  w.b.at(p.x, py, p.z).post('beam', 0, 0, -0.5, 2.4, 0.24);
  w.prop('works', 'shackles', p.x, p.z + 0.14, { y: py + 2.1, col: false });
  w.ref.post = { x: p.x, y: py + 1.4, z: p.z };
  // well
  const wx = 8,
    wz = 94,
    wy = w.H(wx, wz);
  const bb = w.b.at(wx, wy, wz);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * 6.283;
    bb.board('brick', Math.cos(a) * 0.75, 0.35, Math.sin(a) * 0.75, 0.5, 0.9, 0.22, { ry: Q - a, plank: false });
  }
  w.col.add({ kind: 1, x: wx, z: wz, r: 0.9, y0: wy, y1: wy + 0.85, sight: false });
  bb.post('beam', -0.95, 0, 0, 2.1, 0.12);
  bb.post('beam', 0.95, 0, 0, 2.1, 0.12);
  bb.beam('beam', [-1.05, 2.05, 0], [1.05, 2.05, 0], 0.12);
  w.prop('props', 'bucket', wx + 1.2, wz + 0.5);
  w.ref.well = { x: wx, y: wy + 0.9, z: wz };
  w.keep(wx, wz, 1.6, 1.6);
  // cook fire under rain-cover, woodpile, wash pots
  w.torch(-7.5, w.H(-7.5, 81) + 1.9, 81, { post: true });
  w.torch(9.5, w.H(9.5, 64) + 1.9, 64, { post: true });
  w.torch(-3.2, w.H(-3.2, 30.2) + 1.9, 30.2, { post: true, power: 18 });
  w.torch(4.6, w.H(4.6, 30.2) + 1.9, 30.2, { post: true, power: 18 });
  w.keep(5, 79, 1.5, 1.5);
  w.keep(-4, 66, 1, 1);
  for (const [x, z, yaw] of [
    [-9, 92, 0.3],
    [-9.6, 92.6, 0.9],
    [9, 84, 0],
    [-10, 61, 1.1],
  ] as number[][])
    w.prop('props', 'crate', x, z, { yaw, vault: true });
  for (const [x, z] of [
    [-11.2, 77],
    [-11, 78],
    [11, 79.2],
    [20, 95],
    [-8, 47],
    [-7.1, 47.6],
    [12, 52],
  ])
    w.prop('props', 'barrel', x, z, { col: 'cyl' });
  w.prop('props', 'stump', 10, 100, { s: 0.7 });
  w.prop('tools', 'axe', 10, 100, { y: w.H(10, 100) + 0.62, col: false, tilt: 2.6 });
  for (let k = 0; k < 7; k++)
    w.prop('props', 'log', 12.5, 98 + (k % 4) * 0.27, { y: w.H(12.5, 98) + (k > 3 ? 0.24 : 0), yaw: Q, s: 0.9, col: k === 1 });
  w.prop('props', 'pot', 2.5, 88, { s: 2 });
  // low split-rail runs: cover that can be vaulted
  fence(w, [
    [-11, 58],
    [-24, 58],
  ]);
  fence(w, [
    [8, 57],
    [14, 57],
  ]);
  fence(w, [
    [-26, 60],
    [-26, 76],
  ]);
  wagon(w, -4, 54, 0.5);
  wagon(w, 26, 84, -0.7);
  hay(w);
}
function hay(w: World) {
  for (const [x, z] of [
    [-6, 52.2],
    [10, 48],
    [-22, 44],
  ])
    w.prop('works', 'bale', x, z, { yaw: x, vault: true });
}
export function fence(w: World, pts: number[][], o: { vault?: boolean; tall?: boolean } = {}) {
  const b = w.b;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i],
      [bx, bz] = pts[i + 1],
      L = Math.hypot(bx - ax, bz - az),
      n = Math.max(1, Math.round(L / 2.6)),
      yaw = Math.atan2(-(bz - az), bx - ax);
    for (let k = 0; k < n; k++) {
      const t0 = k / n,
        t1 = (k + 1) / n;
      const x0 = ax + (bx - ax) * t0,
        z0 = az + (bz - az) * t0,
        x1 = ax + (bx - ax) * t1,
        z1 = az + (bz - az) * t1,
        y0 = w.H(x0, z0),
        y1 = w.H(x1, z1);
      b.at(0, 0, 0);
      b.aoY = Math.min(y0, y1);
      b.board('beam', x0, y0 + 0.45, z0, 0.13, 1.5, 0.13, { plank: false, ry: b.rng.range(0, 1), rz: b.rng.range(-0.05, 0.05) });
      if (k === n - 1) b.board('beam', x1, y1 + 0.45, z1, 0.13, 1.5, 0.13, { plank: false });
      for (const h of o.tall ? [0.35, 0.75, 1.15, 1.55] : [0.4, 0.78, 1.08])
        b.beam('beam', [x0, y0 + h + b.rng.range(-0.05, 0.05), z0], [x1, y1 + h + b.rng.range(-0.05, 0.05), z1], 0.085);
      const y = Math.min(y0, y1);
      w.col.add({
        x: (x0 + x1) / 2,
        z: (z0 + z1) / 2,
        hx: L / n / 2 + 0.03,
        hz: 0.09,
        yaw,
        y0: y - 0.5,
        y1: Math.max(y0, y1) + (o.tall ? 9 : 1.12),
        sight: false,
        shot: false,
        vault: !o.tall,
      } as any);
      w.keep((x0 + x1) / 2, (z0 + z1) / 2, 0.4, 0.4);
    }
  }
}
export function wagon(w: World, x: number, z: number, yaw: number) {
  const y = w.H(x, z),
    b = w.b.at(x, y, z, yaw);
  b.floor('planks', -0.85, 0.85, -1.7, 1.7, 0.85, { col: false });
  b.wall('planks', -1.7, 1.7, -0.85, 0.85, 1.35, [], { axis: 'z', horiz: true, col: false });
  b.wall('planks', -1.7, 1.7, 0.85, 0.85, 1.35, [], { axis: 'z', horiz: true, col: false });
  b.wall('planks', -0.85, 0.85, -1.7, 0.85, 1.35, [], { horiz: true, col: false });
  b.beam('beam', [0, 0.7, 1.7], [0, 0.25, 4], 0.1);
  b.beam('beam', [-1.05, 0.48, -1.1], [1.05, 0.48, -1.1], 0.1);
  b.beam('beam', [-1.05, 0.48, 1.1], [1.05, 0.48, 1.1], 0.1);
  for (const sx of [-1, 1])
    for (const sz of [-1.1, 1.1]) {
      const [a, c] = rot(yaw, sx * 1.02, sz);
      w.prop('props', 'wheel', x + a, z + c, { y, yaw: yaw, col: false });
    }
  b.at(x, y, z, yaw).solid(0, 0, 1.9, 3.5, 0, 1.35, { sight: false });
  w.keep(x, z, 1.6, 2);
  w.cover.push({ x, z, r: 2 });
}
/** The main house. Two storeys, white, and every nail in it somebody else's work. The front is to the west, toward the quarters. */
function mainHouse(w: World) {
  const X = 23,
    Z = 42,
    HX = 5.5,
    HZ = 5.6;
  let hi = -9;
  for (const x of [-HX - 2.6, 0, HX]) for (const z of [-HZ, 0, HZ]) hi = Math.max(hi, w.H(X + x, Z + z));
  const y = hi + 0.42,
    b = w.b.at(X, y, Z),
    T1 = 3.0,
    T2 = 5.9;
  room(w, X, Z, HX, HZ, y + 8);
  room(w, X - HX - 1.2, Z, 1.25, HZ, y + 6);
  const win = (a: number, y0 = 0.85, y1 = 2.15) => ({ a: a - 0.5, b: a + 0.5, y0, y1 });
  const up = [-4.2, -1.9, 1.9, 4.2].map((a) => win(a, T1 + 0.75, T1 + 2.05));
  const door = (a: number, wd = 1.2, h = 2.2) => ({ a: a - wd / 2, b: a + wd / 2, y0: 0, y1: h });
  b.wall('white', -HZ, HZ, -HX, -0.3, T2, [door(0), win(-4.2), win(-2.2), win(2.2), win(4.2), ...up, win(0, T1 + 0.2, T1 + 2.1)], { axis: 'z', horiz: true });
  b.wall('white', -HZ, HZ, HX, -0.3, T2, [door(0, 1.1), win(-3.6), win(3.4), ...up], { axis: 'z', horiz: true });
  for (const z of [-HZ, HZ]) b.wall('white', -HX, HX, z, -0.3, T2, [win(-3.2), win(3.2), ...up], { horiz: true });
  // lamps left burning upstairs: seen from all over the yard, behind drawn blinds
  for (const a of [-1.9, 1.9, 4.2]) {
    b.board('pane', -HX + 0.16, T1 + 1.4, a, 0.03, 1.34, 1.04, { plank: false });
    b.board('white', -HX + 0.1, T1 + 1.4, a, 0.05, 1.3, 0.06, { plank: false });
    b.board('white', -HX + 0.1, T1 + 1.4, a, 0.05, 0.06, 1.0, { plank: false });
  }
  for (const [a, z] of [[-1.9, HZ], [1.9, HZ], [-4.2, HZ], [1.9, -HZ]]) {
    const q = z - Math.sign(z) * 0.16;
    b.board('pane', a, T1 + 1.4, q, 1.04, 1.34, 0.03, { plank: false });
    b.board('white', a, T1 + 1.4, z - Math.sign(z) * 0.1, 0.06, 1.3, 0.05, { plank: false });
    b.board('white', a, T1 + 1.4, z - Math.sign(z) * 0.1, 1.0, 0.06, 0.05, { plank: false });
  }
  b.floor('floor', -HX, HX, -HZ, HZ, 0, { along: 'x' });
  b.board('planks', 0, T1 - 0.03, 0, 2 * HX, 0.05, 2 * HZ, { plank: false });
  b.board('planks', 0, T2 - 0.08, 0, 2 * HX, 0.05, 2 * HZ, { plank: false });
  for (let k = -5; k <= 5; k++) b.beam('beam', [-HX, T1 - 0.14, k], [HX, T1 - 0.14, k], 0.13);
  // the roof runs out over the gallery
  b.gable('plankd', -HX - 2.6, HX, -HZ, HZ, T2 + 0.06, 2.3, { over: 0.45, ridge: 'x' });
  b.wall('white', -HZ, HZ, -HX - 2.45, T2 - 0.42, T2 + 0.02, [], { axis: 'z', horiz: true, col: false, gable: (t: number) => 2.25 * (1 - Math.abs(t * 2 - 1)) });
  b.wall('white', -HZ, HZ, HX, T2, T2 + 0.02, [], { axis: 'z', horiz: true, col: false, gable: (t: number) => 2.25 * (1 - Math.abs(t * 2 - 1)) });
  for (const s of [-1, 1]) b.board('white', -HX - 1.2, T2 - 0.2, s * HZ, 2.6, 0.42, 0.14, { plank: false });
  // ---- what makes it look back at you. Shutters like lids, paint run down from every sill, a lantern room on the roof that sees the whole yard
  const lid = (zc: number, y0: number, hgt: number, side: number, off: number) => {
    const slack = off === 1;
    b.board('beam', -HX - 0.07, y0 + hgt / 2 - (slack ? 0.09 : 0), zc + side * 0.74, 0.045, hgt + 0.1, 0.42, { plank: false, shade: 0.5, rx: slack ? side * 0.13 : 0 });
    for (let k = 0; k < 6; k++) b.board('beam', -HX - 0.1, y0 + 0.14 + (k * (hgt - 0.2)) / 5 - (slack ? 0.09 : 0), zc + side * 0.74, 0.02, 0.03, 0.32, { plank: false, shade: 0.32, rx: slack ? side * 0.13 : 0 });
  };
  [-4.2, -2.2, 2.2, 4.2].forEach((a, i) => [-1, 1].forEach((q) => (Math.abs(a) > 3 || q * a > 0) && lid(a, 0.85, 1.3, q, i === 3 && q > 0 ? 1 : 0)));
  [-4.2, -1.9, 1.9, 4.2].forEach((a, i) => [-1, 1].forEach((q) => lid(a, T1 + 0.75, 1.3, q, i === 0 && q < 0 ? 1 : 0)));
  for (const z of [-HZ, HZ])
    for (const a of [-3.2, 3.2])
      for (const q of [-1, 1]) {
        b.board('beam', a + q * 0.74, 1.5, z + Math.sign(z) * 0.07, 0.42, 1.4, 0.045, { plank: false, shade: 0.5 });
        b.board('beam', a + q * 0.74, T1 + 1.4, z + Math.sign(z) * 0.07, 0.42, 1.4, 0.045, { plank: false, shade: 0.5 });
      }
  for (let k = 0; k < 26; k++) {
    const q = ((k * 37) % 53) / 53,
      l = 0.35 + ((k * 17) % 11) * 0.07,
      up2 = k % 2 ? T1 + 0.72 : 0.8,
      zc = [-4.2, -1.9, 1.9, 4.2][k % 4] + (q - 0.5) * 0.9;
    b.board('white', -HX - 0.032, up2 - l / 2, zc, 0.01, l, 0.03 + q * 0.05, { plank: false, shade: 0.42 });
  }
  // the lantern room
  const rt = T2 + 2.36;
  b.board('white', -6.2, rt + 0.9, 0, 2.3, 3.1, 2.3, { plank: false, shade: 0.8 });
  b.board('beam', -6.2, rt + 2.44, 0, 2.7, 0.12, 2.7, { plank: false, shade: 0.5 });
  for (const s2 of [-1, 1]) {
    b.board('pane', -6.2 + s2 * 1.155, rt + 1.6, 0, 0.02, 0.95, 1.0, { plank: false });
    b.board('pane', -6.2, rt + 1.6, s2 * 1.155, 1.0, 0.95, 0.02, { plank: false });
    b.board('beam', -6.2 + s2 * 1.17, rt + 1.6, 0, 0.03, 0.95, 0.07, { plank: false, shade: 0.4 });
    b.board('beam', -6.2, rt + 1.6, s2 * 1.17, 0.07, 0.95, 0.03, { plank: false, shade: 0.4 });
    b.board('beam', -6.2 + s2 * 1.17, rt + 1.6, 0, 0.03, 0.07, 1.0, { plank: false, shade: 0.4 });
    b.board('beam', -6.2, rt + 1.6, s2 * 1.17, 1.0, 0.07, 0.03, { plank: false, shade: 0.4 });
  }
  b.gable('plankd', -7.4, -5.0, -1.2, 1.2, rt + 2.5, 0.95, { over: 0.2, ridge: 'x' });
  b.beam('beam', [-6.2, rt + 3.4, 0], [-6.2, rt + 5.0, 0], 0.07);
  b.beam('beam', [-6.2, rt + 4.4, -0.4], [-6.2, rt + 4.4, 0.4], 0.05);
  // iron along the ridge, like teeth
  for (let k = 0; k < 15; k++) {
    const x = -4.7 + k * 0.7;
    if (x < HX) b.beam('beam', [x, rt - 0.05, 0], [x, rt + 0.38 + (k % 2) * 0.14, 0], 0.035);
  }
  // somebody up at the middle window, until you are near enough to be sure of it
  const look = new T.Group(),
    gl = new T.Mesh(new T.PlaneGeometry(1.0, 1.9), new T.MeshBasicMaterial({ color: new T.Color(1.15, 0.5, 0.14) })),
    sh = new T.Shape();
  sh.moveTo(-0.33, -0.95);
  sh.lineTo(-0.35, 0.18);
  sh.quadraticCurveTo(-0.33, 0.36, -0.1, 0.42);
  sh.lineTo(-0.075, 0.5);
  sh.quadraticCurveTo(-0.15, 0.58, -0.125, 0.7);
  sh.quadraticCurveTo(-0.1, 0.83, 0.005, 0.83);
  sh.quadraticCurveTo(0.12, 0.83, 0.135, 0.7);
  sh.quadraticCurveTo(0.15, 0.58, 0.08, 0.5);
  sh.lineTo(0.1, 0.42);
  sh.quadraticCurveTo(0.33, 0.36, 0.36, 0.18);
  sh.lineTo(0.35, -0.95);
  const man = new T.Mesh(new T.ShapeGeometry(sh, 6), new T.MeshBasicMaterial({ color: 0x07050a }));
  man.position.z = 0.03;
  look.add(gl, man);
  look.position.set(X - HX + 0.16, y + T1 + 1.15, Z);
  look.rotation.y = -Math.PI / 2;
  w.group.add(look);
  let gone = 0;
  w.movers.push((dt) => {
    const p = G.player?.pos;
    if (!p) return;
    const d = Math.hypot(p.x - look.position.x, p.z - Z),
      seen = d < 90 && d > 21 && p.x < X - HX;
    gone = seen ? Math.min(1, gone + dt * 0.25) : Math.max(0, gone - dt * 1.4);
    const k = G.stage.hour === 'night' ? gone : 0;
    look.visible = k > 0.02;
    (gl.material as T.MeshBasicMaterial).color.setRGB(1.15 * k, 0.5 * k, 0.14 * k);
    // he turns from the glass a moment before the lamp goes
    man.position.x = (1 - Math.min(1, k * 1.6)) * 0.5;
  });
  // both hearths are lit: none of the quarters has wood to spare
  let puff = 0;
  w.movers.push((dt) => {
    const p = G.player?.pos;
    if (!p || Math.hypot(p.x - X, p.z - Z) > 75 || (puff -= dt) > 0) return;
    puff = 0.42;
    for (const s2 of [-1, 1]) G.stage.fx.smoke(X - 1, y + 10.9, Z + s2 * (HZ - 0.55), { s: 0.5, a: 0.3, c: 0.075, v: 0.9, life: 4.6 });
  });
  // gallery below and gallery above, and the six columns that hold the picture up
  b.floor('planks', -HX - 2.6, -HX, -HZ, HZ, -0.04, { along: 'x' });
  b.board('planks', -HX - 1.25, T1 - 0.03, 0, 2.5, 0.07, 2 * HZ, { plank: false });
  for (const z of [-HZ + 0.15, -3.3, -1.25, 1.25, 3.3, HZ - 0.15]) {
    b.slab('white', -HX - 2.3, 0.12, z, 0.56, 0.24, 0.56, 1, 1);
    b.slab('white', -HX - 2.3, T2 / 2, z, 0.38, T2 - 0.5, 0.38, 1, 1);
    b.slab('white', -HX - 2.3, T2 - 0.35, z, 0.54, 0.18, 0.54, 1, 1);
    b.solid(-HX - 2.3, z, 0.42, 0.42, -0.8, T2);
  }
  b.beam('white', [-HX - 2.3, T1 + 0.95, -HZ], [-HX - 2.3, T1 + 0.95, HZ], 0.09);
  for (let k = 0; k < 38; k++) b.board('white', -HX - 2.3, T1 + 0.48, -HZ + 0.2 + (k * (2 * HZ - 0.4)) / 37, 0.035, 0.9, 0.035, { plank: false });
  for (const [h, r] of [
    [-0.2, 2.8],
    [-0.4, 3.12],
  ]) {
    b.board('planks', -HX - r, h, 0, 0.36, 0.07, 3);
    b.solid(-HX - r, 0, 0.4, 3, -1.2, h + 0.04, { walk: true, solid: false, sight: false, surf: 'wood' });
  }
  b.board('planks', HX + 0.25, -0.2, 0, 0.42, 0.07, 1.5);
  b.solid(HX + 0.25, 0, 0.46, 1.5, -1.2, -0.16, { walk: true, solid: false, sight: false, surf: 'wood' });
  b.board('planks', HX + 0.62, -0.42, 0, 0.42, 0.07, 1.5);
  b.solid(HX + 0.62, 0, 0.46, 1.5, -1.2, -0.38, { walk: true, solid: false, sight: false, surf: 'wood' });
  // brick footing all round
  for (const s of [-1, 1]) {
    b.slab('brick', -1.2, -0.62, s * HZ, 2 * HX + 2.6, 0.9, 0.3, 0.8, 0.7);
    b.slab('brick', s > 0 ? HX : -HX - 2.45, -0.62, 0, 0.3, 0.9, 2 * HZ, 0.8, 0.7);
    b.slab('brick', -1.0, 6.0, s * (HZ - 0.55), 1.1, 9.2, 0.7, 0.8, 0.8);
    b.slab('brick', -1.0, 10.5, s * (HZ - 0.55), 1.34, 0.24, 0.94, 0.7, 0.7);
  }
  // hall down the middle, a room each side in front, the office behind on the south, a shut store on the north
  const sd = (a0: number, a1: number, z: number, op: any[] = []) => b.wall('siding', a0, a1, z, 0, T1 - 0.05, op, {});
  sd(-HX, HX, -1.4, [door(-3.4, 1.3)]);
  sd(-HX, HX, 1.4, [door(-3.4, 1.3), door(3.4, 1.1)]);
  b.wall('siding', -HZ, -1.4, 0.4, 0, T1 - 0.05, [], { axis: 'z' });
  b.wall('siding', 1.4, HZ, -0.2, 0, T1 - 0.05, [], { axis: 'z' });
  // stairs along the north wall of the hall, with a wardrobe thrown down them
  for (let k = 0; k < 11; k++) b.board('floor', 4.4 - k * 0.3, 0.13 + k * 0.265, -0.92, 0.34, 0.26, 0.86, { plank: false });
  b.beam('beam', [4.5, 1.0, -0.46], [1.2, 3.7, -0.46], 0.07);
  for (let k = 0; k < 9; k++) b.beam('white', [4.3 - k * 0.37, 0.2 + k * 0.31, -0.46], [4.3 - k * 0.37, 1.1 + k * 0.31, -0.46], 0.035);
  b.solid(2.8, -0.95, 3.5, 0.86, 0, 2.6);
  b.board('floor', 3.5, 1.25, -0.9, 0.7, 1.6, 0.6, { plank: false, rz: 0.75 });
  w.door('oh', X - HX, y, Z + 0.6, Q, 1.2, 2.2, { max: -1.8, mat: 'floor', locked: 'bolt' });
  w.door('ohb', X + HX, y, Z + 0.55, Q, 1.1, 2.2, { max: 1.8, mat: 'floor' });
  w.door('office', X + 2.85, y, Z + 1.4, 0, 1.1, 2.2, { max: 1.8, mat: 'floor' });
  w.ref.oh = { x: X, y, z: Z, hx: HX, hz: HZ };
  const P = (n: string, x: number, z: number, o: any = {}) => w.prop('props', n, X + x, Z + z, { y: y + (o.h || 0), ...o });
  const at = () => b.at(X, y, Z);
  // north front: the parlor, turned over
  P('table', -3.0, -3.7, { h: 0.42, roll: 1.4, yaw: 0.6, col: false });
  w.col.add({ kind: 1, x: X - 3, z: Z - 3.7, r: 0.55, y0: y, y1: y + 0.8, sight: false } as any);
  P('chair', -4.6, -2.6, { h: 0.2, roll: 1.5, yaw: 0.4, col: false });
  P('chair', -1.2, -4.6, { yaw: 2.2 });
  P('basket', -0.3, -2.1, { col: false });
  at();
  b.board('cloth', -2.6, 0.012, -3.4, 3.6, 0.02, 2.6, { plank: false, shade: 0.55 });
  // the loom Dinah works: posts, beams and a web half done
  for (const [x, z] of [
    [-5.0, -5.2],
    [-3.7, -5.2],
    [-5.0, -4.3],
    [-3.7, -4.3],
  ])
    b.post('beam', x, z, 0, 1.7, 0.1);
  for (const z of [-5.2, -4.3]) for (const h of [0.75, 1.65]) b.beam('beam', [-5.05, h, z], [-3.65, h, z], 0.09);
  b.board('cloth', -4.35, 0.86, -4.75, 1.15, 0.02, 0.9, { plank: false, shade: 1.25 });
  b.solid(-4.35, -4.75, 1.5, 1.1, 0, 1.5, { sight: false });
  // south front: dining room
  P('table', -3.3, 3.6, { s: 1.35, yaw: 0 });
  P('chair', -4.6, 4.7, { yaw: 2.6 });
  P('chair', -1.7, 3.2, { yaw: -1.2 });
  P('jug', -3.0, 3.5, { h: 1.02, col: false });
  P('crate', -0.8, 5.0, { yaw: 0.3 });
  at();
  b.board('floor', -5.15, 0.5, 2.3, 0.5, 1.0, 1.2, { plank: false });
  b.solid(-5.15, 2.3, 0.5, 1.2, 0, 1.0, { sight: false });
  // the Colonel's office
  b.board('cloth', 2.9, 0.012, 3.7, 3.4, 0.02, 2.6, { plank: false, shade: 0.5 });
  b.board('floor', 2.9, 0.76, 4.25, 1.8, 0.07, 0.85, { plank: false });
  for (const x of [2.18, 3.62]) b.board('floor', x, 0.38, 4.25, 0.36, 0.74, 0.78, { plank: false });
  b.solid(2.9, 4.25, 1.8, 0.85, 0, 0.8, { sight: false });
  P('chair', 2.9, 5.0, { yaw: Math.PI });
  at();
  // a wall of books, and in the middle of it the piece that is not a wall
  for (const x of [0.55, 1.65]) b.board('floor', -0.02, 1.2, x + 1.65, 0.3, 2.4, 0.06, { plank: false });
  for (let s = 0; s < 6; s++) {
    b.board('floor', -0.02, 0.1 + s * 0.44, 3.4, 0.3, 0.04, 2.5, { plank: false });
    if (s < 5)
      for (let k = 0; k < 15; k++) {
        const z = 2.25 + k * 0.155,
          h = 0.24 + ((k * 7 + s * 3) % 5) * 0.022;
        if (s === 2 && k > 5 && k < 9) continue;
        b.board((k * 5 + s) % 3 ? 'floor' : 'cloth', 0.0, 0.12 + s * 0.44 + h / 2, z, 0.2, h, 0.09 + ((k + s) % 3) * 0.018, { plank: false, shade: 0.55 + ((k * 3 + s * 5) % 7) * 0.13 });
      }
  }
  b.solid(-0.02, 3.4, 0.32, 2.5, 0, 2.4);
  // map table and strongbox under the window
  b.board('floor', 5.1, 0.4, 2.3, 0.55, 0.8, 0.9, { plank: false });
  b.solid(5.1, 2.3, 0.55, 0.9, 0, 0.8, { sight: false });
  // the panel low in the shelves, on the hinges he made
  const pan = new T.Group(),
    slab = new T.Mesh(new T.BoxGeometry(0.05, 0.42, 0.62), w.mats.floor);
  slab.position.z = 0.31;
  pan.add(slab);
  pan.position.set(X + 0.17, y + 1.2, Z + 3.1);
  w.group.add(pan);
  w.ref.panel = { g: pan, x: X + 0.3, y: y + 1.2, z: Z + 3.4 };
  w.ref.desk = { x: X + 2.9, y: y + 0.85, z: Z + 4.1 };
  // a side table in the hall and the row of key hooks by the back door
  b.board('floor', -1.4, 0.44, 1.08, 1.1, 0.88, 0.42, { plank: false });
  b.solid(-1.4, 1.08, 1.1, 0.42, 0, 0.88, { sight: false });
  b.board('beam', 4.9, 1.65, 1.3, 0.8, 0.08, 0.03, { plank: false });
  w.ref.keyhook = { x: X + 4.9, y: y + 1.5, z: Z + 1.24 };
  w.lamp(X - 1.4, y + 0.88, Z + 1.05, 8, 7, 'oillamp');
  w.lamp(X + 2.25, y + 0.8, Z + 4.1, 11, 8, 'oillamp');
  w.lamp(X - 3.6, y + 1.02, Z + 3.8, 7, 7, 'oillamp');
  w.lamp(X - HX - 1.2, y + 2.35, Z, 10, 11);
  w.lamp(X + HX + 0.5, y + 1.8, Z - 0.9, 8, 9);
}
function smokehouse(w: World) {
  const X = -34,
    Z = 50,
    y = w.H(X, Z) + 0.06,
    b = w.b.at(X, y, Z);
  room(w, X, Z, 2, 2, y + 5);
  const g = (t: number) => 2.1 * (1 - Math.abs(t * 2 - 1));
  for (const [ax, z, op] of [
    ['x', 2, [{ a: -0.5, b: 0.5, y0: -0.1, y1: 1.9 }]],
    ['x', -2, []],
  ] as any[])
    b.wall('beam', -2, 2, z, -0.1, 2.5, op, { horiz: true, w: 0.24, t: 0.2, gable: undefined, axis: ax });
  for (const x of [-2, 2]) b.wall('beam', -2, 2, x, -0.1, 2.5, [], { horiz: true, w: 0.24, t: 0.2, axis: 'z' });
  b.gable('plankd', -2, 2, -2, 2, 2.5, 2.1, { over: 0.4, ridge: 'x' });
  for (const x of [-2, 2]) b.wall('planks', -2, 2, x, 2.45, 2.5, [], { axis: 'z', gable: g, col: false });
  b.slab('dirtfloor', 0, 0, 0, 3.9, 0.08, 3.9, 0.5, 0.7);
  b.beam('beam', [-2, 2.2, -0.6], [2, 2.2, -0.6], 0.12);
  b.beam('beam', [-2, 2.2, 0.7], [2, 2.2, 0.7], 0.12);
  for (const x of [-1.2, 0.2, 1.1]) b.beam('iron', [x, 2.2, -0.6], [x, 1.7, -0.6], 0.02);
  w.door('smoke', X - 0.5, y, Z + 2, 0, 1.0, 1.9, { locked: 'padlock', max: -1.9 });
  w.ref.padlock = w.one('guns', 'padlock', X + 0.42, y + 1.0, Z + 2.13, Q, 1.5);
  w.ref.smoke = { x: X, y, z: Z };
  w.prop('props', 'bucket', X - 1.4, Z - 1.4, { y, col: false });
  const t = w.torch(X + 2.6, y + 1.9, Z + 3.2, { post: true, power: 13 });
  void t;
}
function crib(w: World) {
  const X = -31,
    Z = 90,
    y = w.H(X, Z) + 0.35,
    b = w.b.at(X, y, Z);
  room(w, X, Z, 2, 3, y + 4);
  for (const z of [-3, 3])
    b.wall('planks', -2, 2, z, 0, 2.4, z > 0 ? [{ a: -0.55, b: 0.55, y0: 0, y1: 2 }] : [], {
      gap: 0.07,
      gable: (t) => 1.6 * (1 - Math.abs(t * 2 - 1)),
      col: { sight: false },
    });
  for (const x of [-2, 2]) b.wall('planks', -3, 3, x, 0, 2.4, [], { axis: 'z', horiz: true, gap: 0.12, col: { sight: false } });
  b.floor('planks', -2, 2, -3, 3, 0);
  b.gable('plankd', -2, 2, -3, 3, 2.45, 1.6, { over: 0.4, holes: 0.05 });
  for (const x of [-2, 2]) for (const z of [-3, 0, 3]) b.slab('brick', x, -0.4, z, 0.4, 0.75, 0.4, 0.8, 0.6);
  b.board('plankd', 0, -0.2, 3.3, 1.3, 0.06, 0.4);
  b.solid(0, 3.3, 1.3, 0.45, -0.6, -0.17, { walk: true, solid: false, sight: false });
  w.door('crib', X - 0.55, y, Z + 3, 0, 1.1, 2, { max: -1.8 });
  for (const [x, z, yy] of [
    [-1.4, -2.3, 0],
    [-0.4, -2.4, 0],
    [-0.9, -2.35, 0.46],
  ])
    w.prop('props', 'crate', X + x, Z + z, { y: y + yy, yaw: x * 0.2, col: yy === 0 });
  w.prop('props', 'basket', X + 1.4, Z + 1, { y, s: 1.6, col: false });
  w.prop('props', 'basket', X + 1.35, Z + 1.6, { y, s: 1.6, col: false });
  w.prop('props', 'wheel', X + 1.7, Z - 0.6, { y, yaw: 0.1, col: false });
  w.ref.crib = { x: X, y, z: Z };
}
function gate(w: World) {
  // the stockade: raised, the story says, after the last people ran
  const z = 28,
    b = w.b;
  for (let x = -48; x < 48; x += 4) {
    const mid = x + 2;
    if (Math.abs(mid) < 4.1) continue;
    const y = Math.min(w.H(x, z), w.H(x + 4, z));
    b.at(mid, y, z);
    b.wall('planks', -2, 2, 0, -0.4, 2.65, [], { ragged: 0.0, w: 0.24, t: 0.06, gap: 0.012 });
    b.board('beam', 0, 0.7, 0.09, 4, 0.13, 0.09, { plank: false });
    b.board('beam', 0, 2.1, 0.09, 4, 0.13, 0.09, { plank: false });
    b.post('beam', -2, 0, -0.5, 2.9, 0.2, false);
  }
  w.keep(0, z, 50, 0.7);
  const y = w.H(0, z);
  b.at(0, y, z);
  for (const s of [-1, 1]) {
    b.wall('planks', s < 0 ? -4 : 2, s < 0 ? -2 : 4, 0, -0.2, 2.65, [], { w: 0.24, t: 0.06 });
    b.post('beam', s * 2, 0, -0.6, 3.9, 0.28);
  }
  b.beam('beam', [-2.3, 3.8, 0], [2.3, 3.8, 0], 0.26);
  b.beam('beam', [-2, 3, 0], [-1.2, 3.7, 0], 0.13);
  b.beam('beam', [2, 3, 0], [1.2, 3.7, 0], 0.13);
  // portcullis-like leaf raised by a chain drum
  const gb = w.b.door('floor', 3.7, 2.7);
  const leaf = gb.mesh(w.mats);
  leaf.children.forEach((c) => (c.matrixAutoUpdate = true));
  const lg = new T.Group();
  lg.add(leaf);
  lg.position.set(-1.85, y - 0.02, z);
  w.group.add(lg);
  const col = w.col.add({ x: 0, z, hx: 1.9, hz: 0.12, y0: y - 0.3, y1: y + 2.8, tag: 'gate' });
  w.ref.gate = { leaf: lg, col, y0: y - 0.02, h: 0, open: false, x: 0, z }; // drum frame
  const D = { x: 3.3, z: 29.0 };
  b.at(D.x, y, D.z);
  b.post('beam', -0.5, 0, -0.3, 1.5, 0.15, false);
  b.post('beam', 0.5, 0, -0.3, 1.5, 0.15, false);
  b.beam('beam', [-0.7, 1.15, 0], [0.7, 1.15, 0], 0.2);
  b.solid(0, 0, 1.3, 0.35, 0, 1.4, { sight: false });
  const g1 = w.one('works', 'gear', D.x - 0.72, y + 1.15, D.z, 0, 0.8);
  const g2 = w.one('works', 'gear', D.x - 0.72, y + 0.62, D.z + 0.34, 0, 0.62);
  g2.visible = false;
  w.ref.drum = { x: D.x, y: y + 1.1, z: D.z, g1, g2 };
  b.beam('iron', [0, 1.2, 0], [-1.6, 3.8, -1.0], 0.035);
  w.cover.push({ x: -8, z: 47.3, r: 1.2 });
}
function field(w: World) {
  const b = w.b;
  b.at(6, w.H(4.5, 6) - 0.02, 2.2, 0.55);
  b.floor('planks', -1.1, 1.1, -2.9, 2.9, 0.12, { along: 'x' });
  b.beam('beam', [-0.8, 0, -2.9], [-0.8, 0, 2.9], 0.18);
  b.beam('beam', [0.8, 0, -2.9], [0.8, 0, 2.9], 0.18);
  w.keep(6, 2.2, 1.6, 3);
  wagon(w, 12, 12, 1.2);
  wagon(w, -16, -9, 0.3);
  for (const [x, z] of [
    [14.5, 11],
    [13.5, 14],
    [-14, -8],
    [-17, -6],
  ])
    w.prop('props', 'basket', x, z, { s: 2, col: false }); // watch stand
  const X = 24,
    Z = -4,
    y = w.H(X, Z);
  b.at(X, y, Z);
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.post('beam', x, z, -0.4, 3.4, 0.14);
  b.floor('planks', -1.1, 1.1, -1.1, 1.1, 2.4);
  b.gable('plankd', -1.1, 1.1, -1.1, 1.1, 3.4, 0.6, { over: 0.2 });
  b.beam('beam', [-1, 0.2, 1], [1, 2.2, 1], 0.09);
  b.beam('beam', [1, 0.2, -1], [-1, 2.2, -1], 0.09);
  w.lamp(X, y + 2.9, Z, 18, 17);
  w.keep(X, Z, 1.6, 1.6);
  w.ref.stand = { x: X, y, z: Z };
  fence(w, [
    [-44, -21],
    [-14, -21],
  ]);
  fence(w, [
    [-14, -21],
    [-2.4, -21.4],
  ]);
  fence(w, [
    [2.6, -21.4],
    [44, -21],
  ]); // scarecrow
  const sx = -10,
    sz = 13,
    sy = w.H(sx, sz);
  b.at(sx, sy, sz);
  b.board('beam', 0, 1, 0, 0.09, 2.3, 0.09, { plank: false });
  b.board('beam', 0, 1.6, 0, 1.7, 0.07, 0.07, { plank: false });
  b.board('cloth', 0, 1.25, 0.02, 0.62, 0.8, 0.12, { plank: false, shade: 0.7 });
  b.board('cloth', -0.6, 1.5, 0.02, 0.5, 0.2, 0.08, { plank: false, shade: 0.7 });
  b.board('cloth', 0.6, 1.5, 0.02, 0.5, 0.2, 0.08, { plank: false, shade: 0.7 });
  b.board('cloth', 0, 1.88, 0.02, 0.24, 0.28, 0.2, { plank: false, shade: 0.9 });
  w.keep(sx, sz, 0.5, 0.5);
}
function forest(w: World) {
  const r = new Rng(31); // hush harbor: a turned-down pot and wet quilts to hold in the sound (both documented)
  const X = -20,
    Z = -88,
    y = w.H(X, Z);
  w.keep(X, Z, 5.2, 5.2);
  for (let k = 0; k < 6; k++) {
    if (k === 1) continue;
    const a = (k / 6) * 6.283;
    w.prop('props', 'log', X + Math.cos(a) * 3.2, Z + Math.sin(a) * 3.2, { yaw: -a, s: 1.05, vault: false });
  }
  w.prop('props', 'pot', X, Z, { y: y + 0.42, tilt: Math.PI, s: 1.5, col: false });
  w.col.add({ kind: 1, x: X, z: Z, r: 0.25, y0: y, y1: y + 0.4, sight: false });
  const b = w.b;
  for (const [ax, az, bx, bz] of [
    [-25, -91, -22, -93.6],
    [-18, -93.8, -14.6, -91.2],
    [-25.2, -85.5, -23.6, -82.4],
  ]) {
    const h = w.H(ax, az),
      h2 = w.H(bx, bz);
    b.at(0, 0, 0);
    b.aoY = h;
    b.beam('beam', [ax, h - 0.3, az], [ax, h + 2.2, az], 0.1);
    b.beam('beam', [bx, h2 - 0.3, bz], [bx, h2 + 2.2, bz], 0.1);
    b.beam('cloth', [ax, h + 2.1, az], [bx, h2 + 2.1, bz], 0.025);
    const L = Math.hypot(bx - ax, bz - az),
      yaw = Math.atan2(-(bz - az), bx - ax);
    for (let k = 0; k < 2; k++) {
      const t = 0.28 + k * 0.45;
      b.at(ax + (bx - ax) * t, (h + h2) / 2, az + (bz - az) * t, yaw);
      for (let i = 0; i < 9; i++) {
        const cw = L * 0.044,
          sag = Math.sin((i / 8) * Math.PI) * 0.07,
          wz = Math.sin(i * 1.15) * 0.05;
        let yy = 2.06 - sag;
        while (yy > 0.55 - sag) {
          const len = Math.min(yy - (0.5 - sag), r.range(0.1, 0.34));
          b.board(
            i % 3 === 1 ? 'cloth' : r.next() < 0.72 ? 'burlap' : 'cloth',
            (i - 4) * cw,
            yy - len / 2,
            wz * (2.1 - yy),
            cw + 0.002,
            len + 0.002,
            0.012,
            { plank: false, shade: r.range(0.3, 1.2), ry: Math.cos(i * 1.15) * 0.14 },
          );
          yy -= len;
        }
      }
    }
  }
  w.ref.harbor = { x: X, y, z: Z };
  for (const [x, z, s, yaw] of [
    [6, -34, 0.9, 1],
    [-13, -42, 1.1, 2],
    [10.5, -52, 0.8, 0.2],
    [-1, -64, 1, 2.4],
    [-12, -98.5, 0.9, 0],
    [16, -68, 0.8, 1],
    [5.2, -101, 1.05, 2],
  ] as number[][]) {
    if (Object.values(PATHS).some(() => false)) continue;
    w.prop('props', 'rock', x, z, { s: s * 0.7, yaw, y: w.H(x, z) - 0.15 });
    w.keep(x, z, 1.4, 1.4);
  }
  for (const [x, z, yaw] of [
    [-3, -46.5, 1.2],
    [3, -57.5, 0.7],
    [-11, -75, 1.45],
    [-9.8, -75.4, 1.5],
    [-4, -103, 0.4],
  ] as number[][]) {
    w.prop('props', 'log', x, z, {
      yaw,
      s: z < -70 && z > -78 ? 1.5 : 1.25,
      vault: true,
      walk: true,
      y: z < -70 && z > -78 ? -0.62 : undefined,
    });
    w.keep(x, z, 1.5, 1.5);
  }
  // direction post at the fork: the arms have been torn off by someone who did not want it read
  const fx = 8.6,
    fz = -58.4,
    fy = w.H(fx, fz);
  b.at(fx, fy, fz).post('beam', 0, 0, -0.4, 1.9, 0.14);
  b.board('planks', 0.3, 1.6, 0.09, 0.6, 0.2, 0.03, { rz: -1.1 });
  w.ref.fork = { x: fx, y: fy + 1.3, z: fz };
  w.keep(fx, fz, 0.8, 0.8); // drowned skiff in the bog
  b.at(34, WATER, -88, 0.8);
  b.floor('planks', -0.5, 0.5, -1.6, 1.6, 0.05, { col: false });
  b.wall('planks', -1.6, 1.6, -0.55, 0, 0.35, [], { axis: 'z', horiz: true, col: false });
  b.wall('planks', -1.6, 1.6, 0.55, 0, 0.35, [], { axis: 'z', horiz: true, col: false });
  w.keep(34, -88, 1.5, 2);
  w.ref.skiff = { x: 34, y: WATER + 0.1, z: -88 };
}
function ginHouse(w: World) {
  const X = 4,
    Z = -134,
    y = w.H(X, Z) + 0.02,
    b = w.b.at(X, y, Z),
    HX = 11,
    HZ = 8;
  w.b.band = 40;
  room(w, X, Z, HX, HZ, y + 11);
  const g = (t: number) => 4 * (1 - Math.abs(t * 2 - 1));
  const hw = { a: -3, b: 3, y0: 3.2, y1: 4.6 };
  b.wall('planks', -HX, HX, HZ, -0.2, 5.2, [{ a: -1.7, b: 1.7, y0: -0.2, y1: 3 }], { t: 0.05, w: 0.28 });
  b.wall(
    'planks',
    -HX,
    HX,
    -HZ,
    -0.2,
    5.2,
    [
      { a: -1.2, b: 1.2, y0: -0.2, y1: 2.6 },
      { a: 5, b: 7, y0: 3, y1: 4.2 },
      { a: -7, b: -5, y0: 3, y1: 4.2 },
    ],
    { t: 0.05, w: 0.28 },
  );
  b.wall('planks', -HZ, HZ, HX, -0.2, 5.2, [hw], { axis: 'z', t: 0.05, w: 0.28, gable: g });
  b.wall('planks', -HZ, HZ, -HX, -0.2, 5.2, [hw], { axis: 'z', t: 0.05, w: 0.28, gable: g });
  b.gable('plankd', -HX, HX, -HZ, HZ, 5.25, 4, { ridge: 'x', over: 0.6, holes: 0.03 });
  b.slab('dirtfloor', 0, 0, 0, 2 * HX, 0.06, 2 * HZ, 0.4, 0.95);
  b.solid(0, 0, 2 * HX, 2 * HZ, -0.4, 0.03, { walk: true, solid: false, sight: false, surf: 'dirt' });
  w.ref.posts = [];
  for (const x of [-6, 0, 6])
    for (const z of [-3.2, 3.2]) {
      b.at(X, y, Z);
      b.post('beam', x, z, 0, 5.3, 0.42, false);
      const c = b.solid(x, z, 0.46, 0.46, 0, 5.3, { tag: 'post' });
      w.ref.posts.push({ x: X + x, z: Z + z, y, col: c, hit: 0 });
      b.beam('beam', [x - 1.3, 5.1, z], [x, 3.9, z], 0.16);
      b.beam('beam', [x + 1.3, 5.1, z], [x, 3.9, z], 0.16);
    }
  for (const x of [-6, 0, 6]) {
    b.beam('beam', [x, 5.25, -HZ], [x, 5.25, HZ], 0.24);
    b.beam('beam', [x, 5.25, -4], [x, 9.1, 0], 0.16);
    b.beam('beam', [x, 5.25, 4], [x, 9.1, 0], 0.16);
  }
  for (const z of [-3.2, 3.2]) b.beam('beam', [-HX, 5.3, z], [HX, 5.3, z], 0.22);
  // loft at the west end
  b.floor('planks', -HX, -7.2, -HZ, HZ, 3.4, { along: 'x', col: false });
  b.beam('beam', [-7.2, 3.25, -HZ], [-7.2, 3.25, HZ], 0.22);
  w.prop('works', 'gin', X - 8.4, Z - 4.2, { y, s: 1.35, yaw: Q });
  w.prop('works', 'gin', X - 8.4, Z + 0.2, { y, s: 1.35, yaw: Q });
  for (const [x, z, yy, r] of [
    [8.9, 5.8, 0, 0.1],
    [8.9, 4.2, 0, 0],
    [8.9, 5.0, 0.73, 0],
    [10.2, -7.2, 0, Q],
    [8.7, -7.2, 0, Q],
    [-4, 7.2, 0, Q],
    [-9.6, 5.9, 0, 0.1],
    [-9.6, 7.0, 0, 0],
    [3.6, 7.2, 0, 1.5],
  ])
    w.prop('works', 'bale', X + x, Z + z, { y: y + yy, yaw: r, col: yy === 0, vault: false });
  for (const [x, z] of [
    [10.2, 1.8],
    [10.2, 2.7],
    [-10, -7],
    [4.6, -7.3],
  ])
    w.prop('props', 'barrel', X + x, Z + z, { y, col: 'cyl' });
  // screw press at the east side: a huge wooden screw and block, the last blow of the fight
  const px = X + 7.6,
    pz = Z - 1.0;
  b.at(px, y, pz);
  for (const z of [-1.15, 1.15]) b.post('beam', 0, z, 0, 4.4, 0.36);
  b.board('beam', 0, 4.4, 0, 0.5, 0.45, 2.9, { plank: false });
  b.board('floor', 0, 0.12, 0, 1.6, 0.18, 1.9, { plank: false });
  const block = new T.Group();
  {
    const bb = new (b.constructor as any)(w.col);
    bb.board('beam', 0, 0, 0, 1.3, 0.5, 1.6, { plank: false });
    bb.board('beam', 0, 1.6, 0, 0.3, 3.0, 0.3, { plank: false });
    bb.board('beam', 0, 3.1, 0, 0.2, 0.2, 4.6, { plank: false });
    block.add(bb.mesh(w.mats));
    block.children[0].children.forEach((c: any) => (c.matrixAutoUpdate = true));
  }
  block.position.set(px, y + 2.9, pz);
  w.group.add(block);
  w.ref.press = { x: px, z: pz, y, block, y0: y + 2.9, lever: { x: px - 1.5, z: pz + 2.0 } };
  b.at(px - 1.5, y, pz + 2.0);
  b.post('beam', 0, 0, 0, 1.1, 0.16, false);
  b.beam('beam', [0, 1, 0], [-0.25, 1.75, 0.1], 0.08);
  b.solid(0, 0, 0.2, 0.2, 0, 1.2, { sight: false });
  // hoist: a bale slung from the ridge over the middle bay, tied off at a cleat
  const hx = X - 3,
    hz = Z + 0.2;
  const bale = w.one('works', 'bale', hx, y + 4.1, hz, 0.2, 1.5);
  w.ref.hoist = { x: hx, z: hz, y, bale, y0: y + 4.1, state: 0, cleat: { x: X - 6, y: y + 1.2, z: Z - 3.2 + 0.4 } };
  b.at(0, 0, 0);
  b.beam('iron', [hx, y + 5.2, hz], [hx, y + 9, hz], 0.03);
  b.beam('iron', [hx, y + 9, hz], [X - 6, y + 5.1, Z - 2.9], 0.02);
  b.beam('iron', [X - 6, y + 5.1, Z - 2.9], [X - 6, y + 1.2, Z - 2.9], 0.02);
  const ld = w.door('gin', X - 1.7, y, Z + HZ, 0, 1.7, 3, { max: 1.7, mat: 'planks' }),
    rd = w.door('gin2', X + 1.7, y, Z + HZ, Math.PI, 1.7, 3, { max: -1.7, mat: 'planks' });
  void ld;
  void rd;
  w.door('gin3', X - 1.2, y, Z - HZ, 0, 1.2, 2.6, { max: 1.7, mat: 'planks', locked: 'jammed' });
  w.door('gin4', X + 1.2, y, Z - HZ, Math.PI, 1.2, 2.6, { max: -1.7, mat: 'planks', locked: 'jammed' });
  w.lamp(X - 3, y + 2.7, Z + 3.2, 10, 11);
  w.lamp(X + 6, y + 2.7, Z + 2.9, 10, 11);
  w.lamp(X, y + 2.7, Z - 3.0, 10, 11);
  w.torch(X - 2.4, y + 2.2, Z + HZ + 0.6, { power: 15 });
  w.torch(X + 2.4, y + 2.2, Z + HZ + 0.6, { power: 15 });
  b.at(X, y, Z);
  b.board('beam', -2.4, 1.3, HZ + 0.25, 0.08, 1.8, 0.08, { rx: 0.35, plank: false });
  b.board('beam', 2.4, 1.3, HZ + 0.25, 0.08, 1.8, 0.08, { rx: 0.35, plank: false });
  w.ref.gin = { x: X, y, z: Z, hx: HX, hz: HZ };
  w.ref.barnFire = [
    [-9.6, -7, 2.4, 3.6],
    [9.8, 6.6, 2.4, 3.8],
    [-9.6, 6.4, 2.2, 3.4],
    [10, -6.4, 2.2, 3.6],
    [3.2, -7.3, 1.8, 2.8],
    [-4.6, 7.2, 1.9, 2.9],
    [-9.4, 0.4, 1.8, 3.2],
    [0, 0, 0.01, 0.01],
  ]
    .slice(0, 7)
    .map(([x, z, ww, h]) => {
      const f = w.bigFire(X + x, y, Z + z, ww, h, 34, 15);
      f.set(false);
      return { ...f, x: X + x, z: Z + z };
    });
  // fire in the roof, the loft and the high windows: seen from a long way off, and out of reach of anyone's boots
  const up: T.Object3D[] = [];
  const fl = (x: number, yy: number, z: number, ww: number, h: number) => up.push(w.fires.add(X + x, y + yy, Z + z, ww, h));
  for (let k = 0; k < 9; k++) fl(-10 + k * 2.5, 8.7 - Math.abs((k % 3) - 1) * 0.5, (k % 2 ? 0.7 : -0.6), 3.6 + (k % 3) * 1.1, 5 + ((k * 5) % 4) * 1.1);
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) if ((k + (s > 0 ? 0 : 1)) % 2) fl(-9.5 + k * 3.1, 5.5 + (k % 3) * 0.6, s * (HZ - 0.4 - (k % 3) * 1.1), 2.9 + (k % 2) * 1.2, 3.8 + (k % 3) * 0.9);
  for (const z of [-7.9, -6.2]) for (const x of [-6, 6]) fl(x, 3.0, z, 1.5, 2.2);
  for (const x of [-9.8, -8.2]) for (const z of [-6, -2, 3, 6.6]) fl(x, 3.45, z, 1.3, 1.9);
  for (const x of [-6, 0, 6]) for (const z of [-3.2, 3.2]) if ((x + z) % 2 > 0) fl(x + 0.8, 5.25, z, 1.5, 1.5);
  const lit = [
    w.lights.add(X + 2, y + 6.5, Z - HZ - 3.5, 0xff7a2c, 60, 24, { flicker: 0.4, prio: 3 }),
    w.lights.add(X - 1, y + 6.5, Z + HZ + 3.5, 0xff7a2c, 60, 24, { flicker: 0.4, prio: 3 }),
    w.lights.add(X, y + 6.2, Z, 0xff8a3a, 46, 20, { flicker: 0.35, prio: 3 }),
  ];
  w.ref.roofFire = {
    set: (v: boolean) => {
      up.forEach((m) => (m.visible = v));
      lit.forEach((s) => (s.on = v));
    },
  };
  w.ref.roofFire.set(false);
}
function landing(w: World) {
  const b = w.b;
  w.keep(4, -148, 3, 3);
  for (const [x, z] of [
    [0, -146],
    [8, -147],
    [8.8, -146.3],
  ])
    w.prop('works', 'bale', x, z, { yaw: x });
  w.prop('props', 'barrel', -1.6, -145.4, { col: 'cyl' }); // plank causeway over the bayou
  const p = PATHS.walk;
  let yy = 0.24;
  b.at(0, 0, 0);
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, az] = p[i],
      [bx, bz] = p[i + 1],
      L = Math.hypot(bx - ax, bz - az) + 0.5,
      yaw = Math.atan2(bx - ax, bz - az);
    b.at((ax + bx) / 2, yy, (az + bz) / 2, yaw);
    b.floor('planks', -0.95, 0.95, -L / 2, L / 2, 0, { along: 'x', w: 0.24 });
    for (const s of [-0.8, 0.8]) {
      b.beam('beam', [s, -0.12, -L / 2], [s, -0.12, L / 2], 0.13);
      for (let q = -L / 2 + 0.4; q < L / 2; q += 2.2) b.board('beam', s * 1.1, -0.8, q, 0.14, 2.6, 0.14, { plank: false });
    }
    for (let q = -L / 2; q < L / 2; q += 1.5) {
      const [a, c] = rot(yaw, 0, q);
      w.keep((ax + bx) / 2 + a, (az + bz) / 2 + c, 1, 1);
    }
  }
  // the Colonel's line. Everything he has ever been allowed to stand on is south of it.
  const B = { x: 3, z: -150.4 };
  w.ref.border = B;
  for (const s of [-1, 1]) {
    const x = B.x + s * 1.7;
    b.at(x, w.H(x, B.z), B.z);
    b.post('beam', 0, 0, -0.6, 2.3, 0.2);
    b.board('beam', 0, 2.36, 0, 0.28, 0.08, 0.28, { plank: false });
    w.col.add({ kind: 1, x, z: B.z, r: 0.14, y0: -2, y1: 4, sight: false } as any);
  }
  fence(w, [[-13, B.z + 0.3], [B.x - 1.75, B.z]]);
  fence(w, [[B.x + 1.75, B.z], [17, B.z + 0.3]]);
  w.keep(B.x, B.z, 2.2, 4);
  const e = { x: 2.6, z: -155 };
  b.at(e.x, 0, e.z);
  b.post('beam', 0.9, 0, -0.5, 1.9, 0.14);
  w.lamp(e.x + 0.9, 1.9, e.z, 6, 9);
  w.ref.pier = e;
}
function safeHouse(w: World) {
  const X = -10,
    Z = -188,
    y = Math.max(0.45, w.H(X, Z) + 0.4),
    b = w.b.at(X, y, Z),
    H = 3.3;
  room(w, X, Z, H, H, y + 5);
  room(w, X, Z + H + 0.9, H, 0.95, y + 2.6);
  w.keep(X, Z + 5.4, 2.4, 2.5);
  const g = (t: number) => 2 * (1 - Math.abs(t * 2 - 1));
  b.wall(
    'siding',
    -H,
    H,
    H,
    -0.1,
    2.55,
    [
      { a: -0.55, b: 0.55, y0: 0, y1: 2.05 },
      { a: 1.5, b: 2.4, y0: 0.9, y1: 1.7 },
    ],
    {},
  );
  b.wall('siding', -H, H, -H, -0.1, 2.55, [{ a: -1.9, b: -0.9, y0: 0.9, y1: 1.7 }]);
  b.wall('siding', -H, H, H, -0.1, 2.55, [], { axis: 'z', gable: g });
  b.wall('siding', -H, H, -H, -0.1, 2.55, [], { axis: 'z', gable: g });
  b.floor('floor', -H, H, -H, H, 0, { along: 'x' });
  b.gable('plankd', -H, H, -H, H, 2.6, 2, { ridge: 'x', over: 0.4 });
  for (const x of [-H, 0, H]) b.beam('beam', [x, 2.6, -H], [x, 2.6, H], 0.15);
  for (const x of [-H, 0, H]) for (const z of [-H, 0, H]) b.board('beam', x, -0.9, z, 0.22, 1.9, 0.22, { plank: false });
  b.floor('planks', -H, H, H, H + 1.8, -0.05, { along: 'z' });
  for (const x of [-3.1, -1, 1, 3.1]) b.post('beam', x, H + 1.65, -1.2, 2.3, 0.12);
  for (let k = 0; k < 7; k++) b.board('plankd', 0, 2.62 - k * 0.07, H + 0.12 + k * 0.3, 2 * H + 0.5, 0.025, 0.36, { rx: 0.23 });
  b.board('plankd', 0, -0.24, H + 2.05, 1.5, 0.06, 0.4);
  b.solid(0, H + 2.05, 1.5, 0.45, -0.8, -0.2, { walk: true, solid: false, sight: false });
  b.slab('brick', H + 0.4, 1.1, -0.4, 0.8, 3.8, 1.5, 0.8, 0.85);
  b.slab('brick', H + 0.4, 3.6, -0.4, 0.6, 2.4, 0.8, 0.8, 0.85);
  b.slab('brick', H - 0.14, 0.55, -1.05, 0.28, 1.1, 0.3, 0.8, 0.8);
  b.slab('brick', H - 0.14, 0.55, 0.25, 0.28, 1.1, 0.3, 0.8, 0.8);
  b.slab('brick', H - 0.14, 1.2, -0.4, 0.3, 0.3, 1.6, 0.8, 0.8);
  b.slab('ash', H - 0.2, 0.05, -0.4, 0.5, 0.1, 1.2, 1, 0.4);
  w.fires.add(X + H - 0.25, y + 0.1, Z - 0.4, 0.8, 0.7);
  w.lights.add(X + H - 0.7, y + 0.6, Z - 0.4, 0xff8436, 15, 9, { prio: 1.5 });
  w.burn.push({ x: X + H - 0.25, y: y + 0.4, z: Z - 0.4, r: 0.2, k: 0.25 });
  w.door('safe', X - 0.55, y, Z + H, 0, 1.1, 2.05, { max: -1.8, mat: 'planks', locked: 'knock' });
  w.prop('props', 'table', X - 1.6, Z - 1.6, { y });
  w.lamp(X - 1.9, y + 0.8, Z - 1.6, 8, 8, 'oillamp');
  w.prop('props', 'chair', X - 1.6, Z - 0.75, { y, yaw: Math.PI });
  w.prop('props', 'barrel', X + 2.8, Z - 2.8, { y, col: 'cyl', s: 0.9 });
  w.prop('props', 'crate', X - 2.8, Z + 2.7, { y, yaw: 0.1 });
  w.prop('works', 'anvil', X + 1.6, Z + 2.5, { y, s: 0.8, yaw: Math.PI });
  b.at(X, y, Z);
  b.board('planks', -2.6, 0.3, 0.6, 1.1, 0.06, 2);
  b.board('cloth', -2.6, 0.4, 0.6, 1.05, 0.13, 1.9, { plank: false, shade: 1.3 });
  b.solid(-2.6, 0.6, 1.1, 2, 0, 0.5, { sight: false });
  for (let k = 0; k < 6; k++)
    w.prop('props', k % 2 ? 'jug' : 'pot', X + 0.6 + k * 0.3, Z - 3.05, { y: y + 1.35, col: false, s: 0.7 });
  b.board('planks', 1.3, 1.33, -3.1, 2, 0.03, 0.28);
  w.ref.safe = { x: X, y, z: Z };
  w.lamp(X + 2.2, y + 1.7, Z + H + 1.2, 7, 9);
}
function margins(w: World) {
  const f = (pts: number[][]) => fence(w, pts, { tall: true });
  f([
    [-46, 128],
    [-46, 29],
  ]);
  f([
    [46, 29],
    [46, 128],
  ]);
  f([
    [46, 124],
    [-46, 124],
  ]);
  f([
    [-46, 27],
    [-46, -20],
  ]);
  f([
    [46, -20],
    [46, 27],
  ]); // beyond the tree line the wood is simply too thick
  // one unbroken line just past the fences, so no gap at a corner or a post lets the gate or the field be walked round
  for (const x of [-46.9, 46.9]) w.col.add({ x, z: 53, hx: 0.3, hz: 75, y0: -3, y1: 12, sight: false, shot: false });
  for (const x of [-48.7, 48.7]) w.col.add({ x, z: -21.5, hx: 2, hz: 0.4, y0: -3, y1: 12, sight: false, shot: false });
  w.col.add({ x: 0, z: 124.9, hx: 48, hz: 0.3, y0: -3, y1: 12, sight: false, shot: false });
  // the gin yard is fenced to the marsh on both sides: the only way to the landing is through the house
  f([
    [-7, -137],
    [-50, -137],
  ]);
  f([
    [15, -137],
    [50, -137],
  ]);
  w.col.add({ x: -28.5, z: -137.5, hx: 21.6, hz: 0.3, y0: -3, y1: 12, sight: false, shot: false });
  w.col.add({ x: 32.5, z: -137.5, hx: 17.6, hz: 0.3, y0: -3, y1: 12, sight: false, shot: false });
  for (const x of [-50, 50])
    for (let z = -214; z < -20; z += 8) w.col.add({ x, z: z + 4, hx: 0.5, hz: 4.1, y0: -3, y1: 12, sight: false, shot: false });
  w.col.add({ x: 0, z: -212, hx: 52, hz: 0.5, y0: -3, y1: 12, sight: false, shot: false }); // the big house: a lit shape past the fence
  const b = w.b.at(62, w.H(60, 78), 78, 0);
  b.tint = 0.35;
  b.slab('white', 0, 4, 0, 10, 8, 20, 0.4);
  for (let k = 0; k < 6; k++) b.board('white', -6.4, 3.8, -8 + k * 3.2, 0.7, 7.6, 0.7, { plank: false });
  b.slab('plankd', -1.5, 8.3, 0, 14, 0.8, 21, 0.4);
  b.tint = 1;
  for (const [yy, z] of [
    [1.8, -6],
    [1.8, 5],
    [5.6, -2.4],
    [5.6, 6.2],
  ])
    b.board('glow', -5.05, yy, z, 0.05, 1.5, 0.9, { plank: false });
  w.keep(62, 78, 9, 13);
}
