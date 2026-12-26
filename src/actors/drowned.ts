import * as T from 'three';
import { G } from '../game/ctx';
import { rayCapsule, type HitInfo } from './enemy';
import { Spine } from './widow';
import { addHull, inkify } from '../render/ink';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { Rng, clamp, damp, dist2, lerp, rnd, smooth } from '../core/math';
import { diff } from '../core/settings';
import { WATER } from '../world/terrain';
/**
 * THE DROWNED. The Root has been in the river for years, and it has put on what the river gave it: a keelboat's hull for a skull,
 * driftwood, chain, somebody's paddle wheel. All of it is modelled here, by hand, out of tubes and planks.
 */
const Q = Math.PI / 2,
  A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  UP = new T.Vector3(0, 1, 0);
type P3 = [number, number, number];
const BARK = 0x3d4238,
  WET = 0x2a312e,
  WEED = 0x4c5a34,
  RUST = 0x7a4228,
  PLANK = 0x8a7358,
  PALE = 0xb09a78,
  GUT = 0x6a1f1c;
class Sculpt {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  private col = new T.Color();
  constructor(public r: Rng) {}
  add(g0: T.BufferGeometry, m: T.Matrix4, color: number, k = 1) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.applyMatrix4(m);
    const P = g.attributes.position,
      N = g.attributes.normal;
    this.col.setHex(color).multiplyScalar(k * this.r.range(0.86, 1.14));
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i));
      this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      this.c.push(this.col.r, this.col.g, this.col.b);
    }
  }
  box(p: P3, s: P3, r: P3, color: number, k = 1) {
    this.add(
      new T.BoxGeometry(...s),
      new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(1, 1, 1)),
      color,
      k,
    );
  }
  /** a root, a branch, a rib: a tube of changing width through any number of points */
  tube(pts: T.Vector3[], rad: (t: number) => number, seg: number, side: number, color: number, k = 1, lump = 0) {
    const cv = new T.CatmullRomCurve3(pts),
      fr = cv.computeFrenetFrames(seg, false),
      g = new T.BufferGeometry(),
      V: number[] = [],
      I: number[] = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg,
        o = cv.getPointAt(t);
      for (let j = 0; j < side; j++) {
        const a = (j / side) * 6.2832,
          q = rad(t) * (1 + lump * (this.r.next() - 0.5));
        V.push(
          o.x + (fr.normals[i].x * Math.cos(a) + fr.binormals[i].x * Math.sin(a)) * q,
          o.y + (fr.normals[i].y * Math.cos(a) + fr.binormals[i].y * Math.sin(a)) * q,
          o.z + (fr.normals[i].z * Math.cos(a) + fr.binormals[i].z * Math.sin(a)) * q,
        );
        if (i < seg) {
          const b = (j + 1) % side,
            u = i * side;
          I.push(u + j, u + b, u + j + side, u + b, u + b + side, u + j + side);
        }
      }
    }
    g.setAttribute('position', new T.Float32BufferAttribute(V, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    this.add(g, new T.Matrix4(), color, k);
  }
  chain(a: T.Vector3, b: T.Vector3, sag: number, n: number, s = 1) {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      this.box(
        [lerp(a.x, b.x, t), lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * sag, lerp(a.z, b.z, t)],
        i % 2 ? [0.07 * s, 0.17 * s, 0.24 * s] : [0.17 * s, 0.07 * s, 0.24 * s],
        [0, Math.atan2(b.x - a.x, b.z - a.z), 0],
        RUST,
      );
    }
  }
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** half a keelboat, prow to +z. `up`: the way its keel points */
function hull(s: Sculpt, L0: number, L1: number, W: number, H: number, up: number, holes: number) {
  const n = 9,
    m = 8,
    wid = (t: number) => W * Math.pow(Math.max(0, 1 - Math.pow(t, 2.6)), 0.75) * (0.82 + 0.18 * Math.min(1, t * 3)),
    hei = (t: number) => H * (0.86 + 0.34 * t * t),
    at = (i: number, j: number) => {
      const t = i / n,
        a = (j / m) * Math.PI;
      return v(Math.cos(a) * wid(t), up * Math.pow(Math.sin(a), 0.72) * hei(t) * (1 - 0.35 * t), lerp(L0, L1, t));
    };
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      if (holes && i > 0 && i < n - 1 && s.r.next() < holes) continue;
      // each strake a plank of its own, lapped over the last
      const a = at(i, j),
        b = at(i, j + 1),
        c = at(i + 1, j),
        d = at(i + 1, j + 1),
        o = 1.035,
        g = new T.BufferGeometry(),
        T3 = (q: T.Vector3, k: number) => [q.x * k, q.y * k, q.z];
      const F = (j < m / 2 ? [a, c, b, b, c, d] : [a, c, b, b, c, d]).flatMap((q) => T3(q, q === a || q === c ? o : 0.985)),
        back: number[] = [];
      for (let k = 0; k < F.length; k += 9) back.push(...F.slice(k, k + 3), ...F.slice(k + 6, k + 9), ...F.slice(k + 3, k + 6));
      g.setAttribute('position', new T.Float32BufferAttribute([...F, ...back.map((q, k) => (k % 3 === 2 ? q : q * 0.93))], 3));
      g.computeVertexNormals();
      s.add(g, new T.Matrix4(), j % 2 ? PLANK : 0x74624c, 0.95 - 0.35 * (1 - i / n));
    }
  // keel and stem
  const K: T.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const q = at(i, m / 2);
    q.y += up * 0.07;
    K.push(q);
  }
  s.tube(K, () => 0.1, 12, 5, 0x5a4a38);
  // gunwales
  for (const e of [0, m])
    s.tube(
      Array.from({ length: n + 1 }, (_, i) => at(i, e)),
      () => 0.085,
      12,
      5,
      PALE,
      0.9,
    );
  return { wid, at, n, m };
}
const claw = (s: Sculpt, o: T.Vector3, d: T.Vector3, l: number, r: number) =>
  s.tube(
    [
      o,
      o
        .clone()
        .addScaledVector(d, l * 0.45)
        .add(v(0, 0.16 * l, 0)),
      o.clone().addScaledVector(d, l * 0.8),
      o
        .clone()
        .addScaledVector(d, l)
        .add(v(0, -0.24 * l, 0)),
    ],
    (t) => r * (1 - 0.86 * t),
    8,
    6,
    BARK,
    1.1,
    0.2,
  );
type Kit = Record<'head' | 'jaw' | 'trunk' | 'arm' | 'hand' | 'mound' | 'wheel', T.BufferGeometry>;
let kit: Kit | null = null;
const TRUNK = 11,
  ARM = 10;
/** a rope of roots along -z from 0 to -L, for a Spine to bend */
function rope(seed: number, L: number, rad: (t: number) => number, strands: number, seg: number, extra: (s: Sculpt) => void) {
  const s = new Sculpt(new Rng(seed));
  s.tube([v(0, 0, 0.1), v(0, 0, -L * 0.33), v(0, 0, -L * 0.66), v(0, 0, -L)], (t) => rad(t) * 0.86, seg, 8, WET, 0.9, 0.12);
  for (let k = 0; k < strands; k++) {
    const a0 = (k / strands) * 6.28,
      w = s.r.range(1.1, 2.1) * (k % 2 ? 1 : -1),
      P: T.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12,
        a = a0 + w * t * 3.1;
      P.push(v(Math.cos(a) * rad(t) * 0.86, Math.sin(a) * rad(t) * 0.86, -t * L));
    }
    s.tube(P, (t) => rad(t) * s.r.range(0.24, 0.32), seg, 5, k % 3 === 0 ? WEED : BARK, s.r.range(0.9, 1.25), 0.12);
  }
  extra(s);
  return s.geo();
}
function make(): Kit {
  // ---- the skull
  const h = new Sculpt(new Rng(3)),
    H = hull(h, -1.5, 3.1, 1.42, 1.12, 1, 0.07);
  for (let i = 1; i < 8; i++)
    for (const e of [0, H.m]) {
      const q = H.at(i, e),
        l = h.r.range(0.42, 0.86) * (i > 5 ? 0.8 : 1);
      h.box(
        [q.x * 0.96, -l * 0.42, q.z + h.r.range(-0.1, 0.1)],
        [0.09, l, h.r.range(0.2, 0.32)],
        [h.r.range(-0.2, 0.2), 0, e ? 0.16 : -0.16],
        PALE,
        1.15,
      );
    }
  // (two at the very prow, longer than the rest)
  for (const x of [-0.3, 0.28]) h.box([x, -0.42, 2.72], [0.22, 1.0, 0.1], [-0.18, 0, x * 0.4], PALE, 1.2);
  // the Root, where a neck would be, and what it has grown over the bow
  for (let k = 0; k < 9; k++) {
    const a = (k / 8) * Math.PI,
      c = Math.cos(a),
      y = Math.sin(a);
    h.tube(
      [
        v(c * 1.0, y * 0.9, -2.1),
        v(c * 1.5, y * 1.32, -1.0),
        v(c * 1.36, y * 1.28, h.r.range(-0.1, 0.4)),
        v(c * 0.9, y * 1.18, h.r.range(0.7, 1.7)),
      ],
      (t) => 0.27 * (1 - 0.8 * t),
      10,
      6,
      k % 3 ? BARK : WEED,
      1.05,
      0.2,
    );
  }
  h.add(
    new T.SphereGeometry(1.28, 12, 8),
    new T.Matrix4().compose(v(0, 0.3, -1.5), new T.Quaternion(), v(1.08, 0.92, 0.8)),
    WET,
    1,
  );
  // antlers of drift timber
  for (const s of [-1, 1]) {
    const o = v(s * 0.8, 1.0, -0.9),
      e = v(s * 2.7, 3.3, -1.7);
    h.tube([o, v(s * 1.5, 1.8, -1.5), v(s * 2.5, 2.3, -1.6), e], (t) => 0.2 * (1 - 0.75 * t), 12, 6, PALE, 0.82, 0.14);
    for (const [t, x, y, z] of [
      [0.35, 0.5, 1.5, 0.5],
      [0.55, 1.1, 0.35, 0.9],
      [0.72, -0.35, 1.3, 0.2],
      [0.85, 0.9, 0.5, -0.4],
    ]) {
      const q = o
        .clone()
        .lerp(e, t)
        .add(v(s * 0.25, 0, -0.25));
      h.tube(
        [q, q.clone().add(v(s * x * 0.5, y * 0.4, z * 0.6)), q.clone().add(v(s * x, y, z))],
        (u) => 0.1 * (1 - 0.8 * u),
        6,
        5,
        PALE,
        0.82,
        0.1,
      );
    }
    // weed off them, in strings
    for (let k = 0; k < 4; k++) {
      const q = o.clone().lerp(e, 0.4 + k * 0.18);
      h.box(
        [q.x + s * 0.2, q.y - 0.5, q.z - 0.2],
        [0.13, h.r.range(0.7, 1.3), 0.02],
        [0.1, h.r.range(0, 3), s * 0.1],
        WEED,
        1.05,
      );
    }
  }
  h.chain(v(-1.35, 0.15, 0.3), v(1.35, 0.15, 0.3), -1.25, 15, 1.2);
  // ---- the under jaw
  const j = new Sculpt(new Rng(8)),
    J = hull(j, 0, 3.7, 1.12, 0.62, -1, 0.05);
  for (let i = 1; i < 8; i++)
    for (const e of [0, J.m]) {
      const q = J.at(i, e),
        l = j.r.range(0.3, 0.6);
      j.box([q.x * 0.95, l * 0.42, q.z], [0.08, l, j.r.range(0.18, 0.28)], [0.1, 0, e ? -0.14 : 0.14], PALE, 1.15);
    }
  for (let k = 0; k < 4; k++)
    j.tube(
      [v(-0.6 + k * 0.4, -0.2, -0.5), v(-0.5 + k * 0.34, -0.18, 0.9), v(-0.3 + k * 0.2, -0.1, 2.2)],
      (t) => 0.2 * (1 - 0.7 * t),
      8,
      5,
      GUT,
      1.1,
      0.2,
    );
  // ---- a hand
  const f = new Sculpt(new Rng(5));
  f.add(new T.SphereGeometry(0.6, 9, 7), new T.Matrix4().makeScale(1, 0.72, 1.05), BARK);
  for (const [x, z] of [
    [-0.85, 0.75],
    [-0.3, 1],
    [0.3, 1],
    [0.85, 0.72],
  ])
    claw(f, v(x * 0.45, 0, z * 0.35), v(x, 0, z).normalize(), 1.45, 0.2);
  claw(f, v(-0.45, -0.05, -0.1), v(-1, 0, -0.1).normalize(), 0.95, 0.18);
  f.add(new T.TorusGeometry(0.62, 0.08, 5, 14), new T.Matrix4().makeTranslation(0, 0, -0.42), RUST);
  // ---- its back: the wreck it lies in
  const m = new Sculpt(new Rng(21));
  m.add(new T.SphereGeometry(1, 16, 9), new T.Matrix4().compose(v(0, -1.2, 0), new T.Quaternion(), v(7.4, 3.6, 4.2)), WET, 1);
  for (let k = 0; k < 15; k++) {
    const x = -6.6 + k * 0.94,
      e = Math.sqrt(Math.max(0.05, 1 - (x / 7.6) ** 2)),
      l = m.r.range(-0.5, 0.5);
    m.tube(
      [v(x + l, -2.4, 4.4 * e), v(x, 0.7 * e, 3.2 * e), v(x - l, 2.5 * e, 0.4), v(x - l * 2, 1.0 * e, -2.6)],
      () => m.r.range(0.2, 0.36),
      10,
      5,
      k % 4 ? BARK : WEED,
      m.r.range(0.85, 1.2),
      0.16,
    );
  }
  // ribs of something forty feet long
  for (let k = 0; k < 8; k++) {
    const x = -5.6 + k * 1.6,
      e = 0.75 + 0.5 * Math.sin((k / 7) * 3.1),
      t = m.r.range(-0.3, 0.3);
    m.tube(
      [v(x, 0.6, 1.6), v(x + t, 2.7 * e, 2.5), v(x + t * 2, 4.6 * e, 1.7), v(x + t * 2, 5.4 * e, 0.4)],
      (u) => 0.2 - 0.09 * u,
      9,
      5,
      PALE,
      0.7,
      0.08,
    );
  }
  m.chain(v(-5, 2.6, 2.6), v(0.4, 2.4, 3.2), 0.9, 18, 1.5);
  // ---- a side wheel off a packet, still going round
  const w = new Sculpt(new Rng(2));
  for (const z of [-0.8, 0.8])
    for (const r of [2.6, 4.1])
      w.add(new T.TorusGeometry(r, 0.09, 4, 22), new T.Matrix4().makeTranslation(0, 0, z), 0x8a3a2a, 0.9);
  for (let k = 0; k < 10; k++) {
    if (k === 3 || k === 7) continue;
    const a = (k / 10) * 6.283;
    w.box([Math.cos(a) * 3.7, Math.sin(a) * 3.7, 0], [1.2, 0.09, 1.9], [0, 0, a], 0x8a3a2a, 1);
    for (const z of [-0.8, 0.8]) w.box([Math.cos(a) * 2, Math.sin(a) * 2, z], [4, 0.13, 0.12], [0, 0, a], PLANK, 0.7);
  }
  return {
    head: h.geo(),
    jaw: j.geo(),
    hand: f.geo(),
    mound: m.geo(),
    wheel: w.geo(),
    trunk: rope(
      14,
      TRUNK,
      (t) => lerp(1.12, 1.75, smooth(0, 0.8, t)),
      7,
      26,
      (s) => {
        for (let k = 0; k < 6; k++) {
          const z = -1.4 - k * 1.1;
          for (const e of [-1, 1])
            s.tube(
              [v(e * 0.9, -0.5, z), v(e * 2.0, 0.1, z - 0.2), v(e * 1.9, 1.3, z - 0.5), v(e * 1.2, 2.1, z - 0.7)],
              (u) => 0.14 - 0.06 * u,
              7,
              5,
              PALE,
              0.8,
              0.1,
            );
        }
        s.chain(v(-1.3, 0.7, -1), v(1.2, 0.9, -4), -0.4, 12, 1.4);
      },
    ),
    arm: rope(
      15,
      ARM,
      (t) => lerp(0.36, 0.82, t * t * 0.6 + t * 0.4),
      5,
      24,
      (s) => {
        for (let k = 0; k < 7; k++) {
          const a = s.r.range(0, 6.28),
            z = -1.2 - k * 1.1;
          s.tube(
            [
              v(Math.cos(a) * 0.3, Math.sin(a) * 0.3, z),
              v(Math.cos(a) * 0.8, Math.sin(a) * 0.8, z + 0.35),
              v(Math.cos(a) * 1.05, Math.sin(a) * 1.05, z + 0.8),
            ],
            (u) => 0.1 * (1 - 0.8 * u),
            5,
            5,
            PALE,
            0.75,
            0.1,
          );
        }
      },
    ),
  };
}
const M = new T.Matrix4(),
  X = new T.Vector3(),
  Y = new T.Vector3(),
  Z = new T.Vector3();
const aim = (o: T.Object3D, p: T.Vector3, d: T.Vector3, s: number) => {
  Z.copy(d).normalize();
  X.crossVectors(UP, Z);
  if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
  X.normalize();
  Y.crossVectors(Z, X);
  M.makeBasis(X, Y, Z);
  o.quaternion.setFromRotationMatrix(M);
  o.position.copy(p);
  o.scale.setScalar(s);
};
interface Arm {
  /** the hand, where it is making for, and the way it points */
  h: T.Vector3;
  t: T.Vector3;
  s: T.Vector3;
  lift: number;
  tl: number;
  rate: number;
  spine: Spine;
  hand: T.Mesh;
}
export type Act7 =
  'under' | 'rest' | 'slam' | 'rake' | 'crash' | 'down' | 'pinned' | 'call' | 'grip' | 'flinch' | 'last' | 'pose';
export class Drowned {
  g = new T.Group();
  isBoss = true;
  dark = true;
  alive = true;
  active = false;
  hiddenFoe = false;
  kneeling = false;
  beaten = false;
  solid = false;
  radius = 0.6;
  pos = new T.Vector3();
  vel = new T.Vector3();
  yaw = 0;
  locked = 0;
  hearing = 0;
  know = { x: 0, z: 0, t: 0 };
  opt = { id: 'drowned' };
  id = 'drowned';
  name = 'Drowned';
  alert = 'engaged';
  act: Act7 = 'under';
  actT = 0;
  tellT = 0;
  tellRed = false;
  max = 1500;
  hp = 1500;
  phase = 1;
  fallen = false;
  /** strokes so far, and how long since it last did either of the two it saves up */
  n = 0;
  private marks = 0;
  private cd = 1.6;
  private stun = 0;
  private soak = 0;
  private lastAct = '';
  private sinceCall = 0;
  private sinceGrip = 0;
  private k = 0;
  /** where the blow is going: its line across the boards */
  private L = { x0: 0, z0: 0, x1: 0, z1: 0 };
  private side = 1;
  /** while it calls: how long he has listened */
  heard = 0;
  /** held: the ferry's line has a hand round it */
  gripped = false;
  /** what holds it down */
  iron: any = null;
  private H = new T.Vector3();
  private D = new T.Vector3(0, 0, 1);
  private jaw = 0.1;
  private tH = new T.Vector3();
  private tD = new T.Vector3(0, 0, 1);
  private tJ = 0.1;
  private rate = 3;
  private arms: Arm[] = [];
  private head = new T.Group();
  private jawM: T.Mesh;
  private maw: T.Mesh;
  private trunk: Spine;
  private back: T.Mesh;
  private wheel: T.Mesh;
  private up = 0;
  private tUp = 0;
  private pods: T.Mesh[] = [];
  private lamp: any;
  ch: any;
  constructor(
    public cx: number,
    public cy: number,
    public cz: number,
    public hx: number,
    public hz: number,
    public winch: { x: number; y: number; z: number },
  ) {
    kit ??= make();
    const m = inkify(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), 'prop');
    const mesh = (n: keyof Kit) => {
      const o = new T.Mesh(kit![n], m);
      o.castShadow = n !== 'mound' && n !== 'wheel';
      o.receiveShadow = true;
      o.frustumCulled = false;
      return o;
    };
    this.head.add(mesh('head'));
    this.jawM = mesh('jaw');
    this.jawM.position.set(0, -0.12, -0.7);
    this.head.add(this.jawM);
    // the light in its throat
    this.maw = new T.Mesh(new T.SphereGeometry(0.95, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(1.6, 0.34, 0.06) }));
    this.maw.scale.set(1, 0.5, 1.5);
    this.maw.position.set(0, 0.08, 0.1);
    this.head.add(this.maw);
    this.g.add(this.head);
    this.trunk = new Spine(kit.trunk, m, TRUNK, 16);
    this.g.add(this.trunk.m);
    this.back = mesh('mound');
    this.wheel = mesh('wheel');
    this.g.add(this.back, this.wheel);
    for (let i = 0; i < 2; i++) {
      const spine = new Spine(kit.arm, m, ARM, 14),
        hand = mesh('hand');
      this.g.add(spine.m, hand);
      const p = new T.Vector3(cx + (i ? 9 : -9), -4, cz - hz - 6);
      this.arms.push({ h: p.clone(), t: p.clone(), s: p.clone(), lift: 2, tl: 2, rate: 4, spine, hand });
    }
    const w = G.world.at.works;
    for (const [x, y, z, s] of [
      [-1.12, 0.72, 0.55, 2.6],
      [-1.0, 1.02, 0.0, 1.9],
      [-1.22, 0.42, 1.05, 1.7],
      [1.12, 0.74, 0.5, 2.5],
      [1.02, 1.0, -0.05, 2.0],
      [1.2, 0.42, 1.0, 1.7],
    ]) {
      const q = new T.Mesh(w.geo.rootpod, (w.mat as any).clone());
      (q.material as any).emissive = new T.Color(0.95, 0.2, 0.03);
      q.position.set(x, y, z);
      q.scale.setScalar(s);
      q.rotation.z = -Math.sign(x) * 1.1;
      this.head.add(q);
      this.pods.push(q);
    }
    G.scene.add(this.g);
    this.g.traverse((o: any) => o.isMesh && !o.userData.hull && o !== this.maw && addHull(o));
    this.lamp = G.world.lights.add(cx, 2, cz - hz, 0xff7a40, 0, 15, { prio: 7, flicker: 0.1 });
    this.ch = {
      g: this.g,
      name: 'drowned',
      bonePos: (_: string, q: T.Vector3) => this.mouth(q),
      update() {},
      morph() {},
      an: { set() {}, dur: () => 1 },
    };
    this.sink(true);
    this.shape(1);
  }
  get N() {
    return this.cz - this.hz;
  }
  mouth(q = new T.Vector3()) {
    return q.copy(this.D).multiplyScalar(2.2).add(this.H);
  }
  chest(q: T.Vector3) {
    if (this.act === 'grip') return q.copy(this.arms[0].h).setY(this.arms[0].h.y + 0.2);
    if ((this.act === 'slam' || this.act === 'rake') && this.solidArm) return q.copy(this.pos).setY(this.cy + 0.5);
    const p = G.player.pos;
    return this.pods[p.x < this.H.x ? 0 : 3].getWorldPosition(q);
  }
  private get solidArm() {
    return (this.act === 'slam' || this.act === 'rake') && this.tellT <= 0 && this.k > 0;
  }
  private begin(a: Act7) {
    this.act = a;
    this.actT = 0;
    this.marks = 0;
    this.k = 0;
    this.solid = false;
  }
  private mark(n: number, t: number) {
    if (!(this.marks & (1 << n)) && this.actT >= t) {
      this.marks |= 1 << n;
      return true;
    }
    return false;
  }
  private tell(t: number, red: boolean, f: () => T.Vector3) {
    this.tellT = t;
    this.tellRed = red;
    G.player.glints.put(() => (this.alive && this.tellT > 0 ? f() : null), red, 3, 0.7);
    bus.emit('tell', { e: this, t, red });
  }
  say(n: string, vol = 1, r = 0.5, gap = 0) {
    this.mouth(B);
    sound.play(n, { x: B.x, y: B.y, z: B.z, v: vol, r, ref: 12, gap, wet: 0.5 });
  }
  wash(x: number, z: number, n = 30, s = 1.9) {
    const f = G.stage.fx;
    f.splash(x, WATER + 0.05, z, n, s);
    f.splash(x + 0.8, WATER + 0.05, z - 0.5, n >> 1, s * 0.8);
    sound.play('water', { x, y: 0, z, v: 1, r: 0.6, ref: 9, gap: 0.12 });
  }
  sink(now = false) {
    this.tUp = -5;
    this.tH.set(this.cx, -5, this.N - 6);
    this.tD.set(0, 0.2, 1).normalize();
    this.tJ = 0.1;
    this.arms.forEach((a, i) => {
      a.t.set(this.cx + (i ? 9 : -9), -4.4, this.N - 5);
      a.tl = 1;
    });
    if (now) this.snap();
  }
  private snap() {
    this.up = this.tUp;
    this.H.copy(this.tH);
    this.D.copy(this.tD);
    this.jaw = this.tJ;
    for (const a of this.arms) {
      a.h.copy(a.t);
      a.lift = a.tl;
    }
  }
  private idle(i: number) {
    const a = this.arms[i],
      s = i ? 1 : -1,
      t = G.time;
    a.t.set(
      this.cx + s * (9.2 + 0.7 * Math.sin(t * 0.7 + i)),
      1.7 + 0.6 * Math.sin(t * 0.9 + i * 2),
      this.N - 2.7 + 0.5 * Math.sin(t * 0.6 + i),
    );
    a.tl = 3.2;
    a.rate = 3;
  }
  push(p: T.Vector3) {
    if (!this.solid) return;
    const hd = this.act === 'down' || this.act === 'pinned' || this.act === 'last' || this.act === 'crash';
    if (!hd) return;
    const ax = this.H.x,
      az = this.H.z - 1.5,
      bz = this.H.z + 2.7,
      t = clamp((p.z - az) / (bz - az)),
      ox = p.x - ax,
      oz = p.z - lerp(az, bz, t),
      d = Math.hypot(ox, oz) || 1e-3,
      m = lerp(1.55, 0.75, t * t) + 0.25;
    if (d < m) {
      p.x += (ox / d) * (m - d);
      p.z += (oz / d) * (m - d);
    }
  }
  hear() {}
  told() {}
  shoved() {}
  canTakedown() {
    return false;
  }
  meleePart() {
    return this.act === 'down' || this.act === 'pinned' || this.act === 'last' ? 'head' : 'body';
  }
  /** an arm turned aside goes down on the boards and stays there */
  opened() {
    this.tellT = 0;
    if (this.act !== 'rake') return;
    this.say('warden_hurt', 1);
    this.act = 'slam';
    const p = G.player.pos;
    this.line(p.x + 0.9 * Math.sign(this.cx - p.x || 1), p.z + 0.6);
    this.actT = 1.1;
    this.marks = 0xff;
    this.k = 1;
    this.stun = 1.1 + 2.8;
    G.cam.shake(0.6);
  }
  private line(x: number, z: number) {
    const x0 = clamp(x + (this.side ? 2.6 : -2.6), this.cx - this.hx, this.cx + this.hx),
      z0 = this.N - 0.6;
    const dx = x - x0,
      dz = Math.max(0.5, z - z0),
      l = Math.hypot(dx, dz),
      L = clamp(l + 1.1, 3.2, 12.4);
    this.L = { x0, z0, x1: x0 + (dx / l) * L, z1: z0 + (dz / l) * L };
  }
  private near(p: T.Vector3) {
    const { x0, z0, x1, z1 } = this.L,
      dx = x1 - x0,
      dz = z1 - z0,
      t = clamp(((p.x - x0) * dx + (p.z - z0) * dz) / (dx * dx + dz * dz || 1), 0.06, 0.98);
    return { x: x0 + dx * t, z: z0 + dz * t, d: dist2(p.x, p.z, x0 + dx * t, z0 + dz * t) };
  }
  private pick(): Act7 {
    this.n++;
    if (this.n === 1) return 'slam';
    if (this.n === 2) return 'rake';
    if (this.n === 3) return 'crash';
    if (this.n === 4) return 'grip';
    if (this.n === 6) return 'call';
    if (this.sinceGrip > (this.phase === 1 ? 26 : 21)) return 'grip';
    if (this.sinceCall > (this.phase === 1 ? 34 : 26) && this.n > 6) return 'call';
    const L: [Act7, number][] = [
      ['slam', 3],
      ['rake', 2.2],
      ['crash', this.phase === 1 ? 2 : 2.8],
    ];
    let sum = 0;
    for (const q of L) {
      if (q[0] === this.lastAct) q[1] *= 0.35;
      sum += q[1];
    }
    let r = rnd.next() * sum;
    for (const q of L) if ((r -= q[1]) < 0) return q[0];
    return 'slam';
  }
  private look(y: number, back: number, fol = 3, dt = 0) {
    const p = G.player.pos;
    this.tH.x = damp(this.tH.x, clamp(p.x * 0.6 + this.cx * 0.4, this.cx - 6, this.cx + 6), fol, dt);
    this.tH.y = y + 0.25 * Math.sin(G.time * 0.9);
    this.tH.z = this.N - back;
    this.tD.set(p.x - this.tH.x, p.y + 0.4 - this.tH.y, p.z - this.tH.z).normalize();
    this.tD.y = Math.max(-0.62, this.tD.y);
  }
  update(dt: number) {
    this.actT += dt;
    this.tellT = Math.max(0, this.tellT - dt);
    if (this.active && this.alive) this.think(dt);
    this.shape(dt);
    this.feel(dt);
  }
  private think(dt: number) {
    const p = G.player,
      spd = this.phase === 1 ? 1 : this.phase === 2 ? 1.12 : 1.24,
      cy = this.cy;
    this.cd -= dt;
    this.sinceCall += dt;
    this.sinceGrip += dt;
    this.rate = 3.4;
    this.tUp = 0;
    this.gripped = this.act === 'grip' && this.k > 0;
    if (this.act !== 'pose') {
      this.idle(0);
      this.idle(1);
    }
    const arm = this.arms[this.side];
    switch (this.act) {
      case 'under':
      case 'rest': {
        this.look(5.0, 3.2, 2.4, dt);
        this.tJ = 0.18 + 0.08 * Math.sin(G.time * 1.6);
        if (this.cd <= 0 && p.alive && G.mode === 'play') {
          const a = this.pick();
          this.lastAct = a;
          this.begin(a);
          this.side = a === 'grip' ? 0 : p.pos.x > this.cx + rnd.range(-2, 2) ? 1 : 0;
          if (a === 'slam') this.tell(1.12 / spd, true, () => A.copy(this.arms[this.side].h));
          if (a === 'rake') this.tell(1.05 / spd, false, () => A.copy(this.arms[this.side].h));
          if (a === 'crash') this.tell(1.35 / spd, true, () => this.mouth(A));
          if (a === 'call') {
            this.heard = 0;
            this.sinceCall = 0;
            bus.emit('drownedcall', true);
          }
          if (a === 'grip') this.sinceGrip = 0;
        }
        break;
      }
      case 'slam': {
        // straight over the top and down, the whole length of it
        const T0 = 1.12 / spd;
        this.look(4.8, 3.4, 1, dt);
        if (this.actT < T0) {
          const u = this.actT / T0;
          if (u < 0.8) this.line(p.pos.x + p.vel.x * 0.12, p.pos.z + p.vel.z * 0.12);
          const { x0, x1, z1 } = this.L;
          arm.t.set(lerp(x0, x1, 0.35), 5.4 + 1.4 * smooth(0, 0.7, u), lerp(this.N - 1, z1, 0.3 * smooth(0.5, 1, u)));
          arm.tl = 6;
          arm.rate = 7;
          this.tJ = 0.4;
          if (this.mark(0, 0.05)) this.say('warden_grunt', 1, 0.5);
        } else {
          const t = this.actT - T0,
            { x1, z1 } = this.L;
          arm.t.set(x1, cy + 0.38, z1);
          arm.tl = 0.35;
          arm.rate = 26;
          if (this.mark(1, T0)) sound.play('whoosh', { v: 1, r: 0.42 });
          if (this.mark(2, T0 + 0.1)) {
            this.k = 1;
            this.boom(x1, z1, 0.9);
            const q = this.near(p.pos);
            G.stage.fx.splinters(q.x, cy + 0.15, q.z, 10);
            if (q.d < 1.05) p.hit(29 * G.mercy, q.x, q.z - 1.2, { heavy: true, red: true, by: this });
            this.stun = T0 + (this.phase === 1 ? 2.3 : this.phase === 2 ? 1.95 : 1.6);
            bus.emit('drowneddoes', 'slam');
          }
          const q = this.near(p.pos);
          this.pos.set(q.x, cy, q.z);
          this.radius = 0.62;
          if (t > 0.1 && this.actT > this.stun) {
            // from the second part on it may put the other one down straight after
            if (this.phase >= 2 && this.held < 1 && rnd.next() < 0.6) {
              this.held++;
              this.begin('slam');
              this.side = 1 - this.side;
              this.tell(1.12 / spd, true, () => A.copy(this.arms[this.side].h));
            } else this.rest(1.3);
          }
        }
        break;
      }
      case 'rake': {
        const T0 = 1.05 / spd,
          s = this.side ? 1 : -1;
        this.look(4.4, 3.2, 1, dt);
        if (this.actT < T0) {
          if (this.actT < T0 * 0.82) this.L.z1 = clamp(p.pos.z + 0.35, this.N + 1.4, this.cz + this.hz - 0.6);
          arm.t.set(this.cx + s * (this.hx + 1.3), cy + 1.1, this.L.z1);
          arm.tl = 1.2;
          arm.rate = 7;
          if (this.mark(0, 0.1)) this.say('warden_grunt', 0.9, 0.56);
        } else {
          const u = (this.actT - T0) / (0.62 / spd),
            q = clamp(u);
          this.k = 1;
          arm.t.set(this.cx + s * lerp(this.hx + 1.3, -this.hx * 0.7, smooth(0, 1, q)), cy + 0.62, this.L.z1);
          arm.tl = 0.8;
          arm.rate = 24;
          if (this.mark(1, T0)) sound.play('whoosh', { v: 1, r: 0.5 });
          if (u < 1.1 && !(this.marks & 8)) {
            const inz = p.pos.z < arm.h.z + 1.05;
            if (inz && Math.abs(arm.h.x - p.pos.x) < 1.0) {
              this.marks |= 8;
              p.hit(22 * G.mercy, p.pos.x + s * 1.4, p.pos.z - 0.2, { heavy: true, by: this });
              if ((this.act as string) !== 'rake') break;
            }
          }
          if (u < 1) G.cam.shake(0.03);
          this.pos.set(arm.h.x, cy, clamp(p.pos.z, this.N, arm.h.z));
          this.radius = 0.6;
          if (this.actT > T0 + 1.55 / spd) this.rest(1.1);
        }
        break;
      }
      case 'crash': {
        // it stands up out of the river, and lies down on him
        const T0 = 1.35 / spd;
        this.rate = 6;
        if (this.actT < T0) {
          const u = this.actT / T0;
          if (u < 0.8) {
            this.L.x1 = p.pos.x;
            this.L.z1 = clamp(p.pos.z - 1.7, this.N + 0.5, this.cz + 1.6);
          }
          this.tH.set(this.L.x1, 5.4 + 2.6 * smooth(0, 0.8, u), this.N - 1.8);
          this.tD.set(0, 0.35 - 0.95 * smooth(0.75, 1, u), 1).normalize();
          this.tJ = 0.2 + 0.8 * smooth(0.3, 0.9, u);
          if (this.mark(0, 0.1)) this.wash(this.H.x, this.N - 2, 36, 2);
          if (this.mark(1, T0 * 0.4)) this.say('warden_roar', 1, 0.5);
        } else {
          this.solid = this.actT > T0 + 0.24;
          this.tH.set(this.L.x1, cy + 0.72, this.L.z1);
          this.tD.set(0, -0.05, 1);
          this.tJ = 0.35;
          this.rate = 17;
          if (this.mark(2, T0)) sound.play('whoosh', { v: 1, r: 0.36 });
          if (this.mark(3, T0 + 0.16)) {
            this.boom(this.L.x1, this.L.z1 + 1.4, 1.1);
            G.stage.fx.splinters(this.L.x1, cy + 0.2, this.L.z1 + 1.6, 22);
            const f = p.pos.z - this.L.z1;
            if (Math.abs(p.pos.x - this.L.x1) < 1.75 && f < 3.6)
              p.hit(34 * G.mercy, this.L.x1, this.L.z1 - 1.5, { heavy: true, red: true, by: this });
            bus.emit('drowneddoes', 'crash');
          }
          this.headPos();
          if (this.actT > T0 + 0.45) this.down(this.phase === 1 ? 3.1 : this.phase === 2 ? 2.7 : 2.3);
        }
        break;
      }
      case 'down':
      case 'pinned': {
        const u = this.actT / this.stun,
          pin = this.act === 'pinned';
        this.solid = true;
        this.tH.set(
          this.L.x1 + (pin ? 0.16 * Math.sin(this.actT * 11) : 0.05 * Math.sin(this.actT * 6)),
          cy + 0.7 + 0.06 * Math.sin(this.actT * 7),
          this.L.z1 - (pin ? 0 : 1.2 * smooth(0.8, 1, u)),
        );
        this.tD.set(pin ? 0.1 * Math.sin(this.actT * 9) : 0, -0.05 + 0.05 * Math.sin(this.actT * 5), 1).normalize();
        this.tJ = pin ? 0.7 + 0.3 * Math.sin(this.actT * 13) : 0.3 + 0.2 * Math.max(0, Math.sin(this.actT * 6));
        this.rate = 12;
        this.headPos();
        if (pin && this.mark(0, 0.4)) this.say('warden_hurt', 1, 0.5);
        if (this.actT > this.stun) {
          if (pin) bus.emit('unpinned');
          this.iron = null;
          this.wash(this.H.x, this.N - 1, 30, 1.8);
          this.rest(1.4);
        }
        break;
      }
      case 'call': {
        // every voice it has ever had, and it has had his friend's since midnight
        const Tc = 5.4;
        this.tH.set(this.cx, 5.6 + 0.2 * Math.sin(G.time * 2), this.N - 2.6);
        this.tD.set((p.pos.x - this.tH.x) * 0.12, -0.35, 1).normalize();
        this.tJ = 0.85 + 0.15 * Math.sin(G.time * 5);
        this.arms.forEach((a, i) => {
          a.t.set(this.cx + (i ? 7.4 : -7.4), 2.4 + 0.4 * Math.sin(G.time * 2 + i), this.N - 0.4);
          a.tl = 4;
        });
        if (this.actT > 0.7 && G.mode === 'play') {
          if (!p.guard && !p.aiming && p.act !== 'dodge' && p.act !== 'step') {
            const w = 2.5 * smooth(0.7, 1.4, this.actT);
            p.pos.z -= w * dt;
            p.pos.x += clamp(this.cx - p.pos.x, -1, 1) * w * 0.4 * dt;
            this.heard += dt;
          }
          if (p.pos.z < this.N + 1.0) {
            // and he has walked to the edge of the boat, and it is waiting there
            this.wash(p.pos.x, this.N - 0.6, 30, 1.6);
            p.hit(30 * G.mercy, p.pos.x, this.N - 1, { heavy: true, through: true, by: this });
            p.vel.z += 9;
            bus.emit('drownedcall', false);
            bus.emit('drowneddoes', 'taken');
            this.rest(1.2);
            break;
          }
        }
        if (this.actT > Tc) {
          bus.emit('drownedcall', false);
          if (this.heard < 1.5) {
            // it had nothing to pull on, and falls the way a man falls off a rope
            this.L.x1 = clamp(p.pos.x, this.cx - 6, this.cx + 6);
            this.L.z1 = this.N + 1.3;
            this.say('warden_hurt', 1, 0.5);
            this.boom(this.L.x1, this.L.z1 + 1, 0.8);
            this.down(3.4);
            bus.emit('drowneddoes', 'held');
          } else this.rest(1.1);
        }
        break;
      }
      case 'grip': {
        // the windlass: it has worked out what the rope is for
        const w = this.winch,
          a = this.arms[0];
        this.look(4.6, 3.6, 1.4, dt);
        a.t.set(w.x + 0.2, this.actT < 0.8 ? 4.2 : w.y + 0.32, w.z - 0.35);
        a.tl = this.actT < 0.8 ? 5 : 2;
        a.rate = this.actT < 0.8 ? 5 : 14;
        this.tJ = 0.3;
        if (this.mark(0, 1.02)) {
          this.k = 1;
          this.soak = 0;
          sound.play('crash', { x: w.x, y: 1, z: w.z, v: 1, r: 0.7, ref: 8 });
          G.cam.shake(0.5);
          bus.emit('drowneddoes', 'grip');
        }
        if (this.k) {
          a.t.y += 0.09 * Math.sin(this.actT * 17);
          sound.play('wood', { x: w.x, y: 1, z: w.z, v: 0.8, r: 0.5, gap: 0.8 });
        }
        this.pos.set(w.x + 0.35, cy, w.z);
        this.radius = 0.75;
        // the free arm, meanwhile
        if (this.phase >= 2 && this.k && dist2(p.pos.x, p.pos.z, w.x, w.z) > 3.4) this.arms[1].t.set(p.pos.x + 1, 4.4, this.N);
        if (this.actT > 15) this.rest(1);
        break;
      }
      case 'flinch':
        this.tH.set(this.cx, 6.4, this.N - 4.6);
        this.tD.set(-0.3, 0.75, 0.6).normalize();
        this.tJ = 1;
        this.rate = 8;
        if (this.actT > 1.1) this.rest(1);
        break;
      case 'last': {
        this.L.x1 = this.cx;
        this.L.z1 = this.N + 1.7;
        this.solid = true;
        this.tH.set(this.cx, cy + 0.72 + 0.06 * Math.sin(this.actT * 4), this.L.z1);
        this.tD.set(0.06 * Math.sin(this.actT * 2), -0.04, 1).normalize();
        this.tJ = 0.55 + 0.2 * Math.sin(this.actT * 5);
        this.rate = 9;
        this.arms.forEach((a, i) => {
          a.t.set(this.cx + (i ? 5.6 : -5.6), cy + 0.35, this.N + 1.5);
          a.tl = 1;
          a.rate = 8;
        });
        if (this.mark(0, 0.4)) {
          this.boom(this.cx, this.L.z1 + 1, 1);
          this.say('warden_hurt', 1, 0.46);
        }
        this.headPos();
        this.beaten = this.actT > 0.9;
        this.kneeling = this.beaten;
        break;
      }
      case 'pose':
        break;
    }
  }
  private held = 0;
  private headPos() {
    const p = G.player.pos;
    this.pos.set(this.H.x, this.cy, clamp(p.z, this.H.z - 1, this.H.z + 2.3));
    this.radius = lerp(1.5, 0.8, clamp((this.pos.z - this.H.z) / 2.4));
  }
  private boom(x: number, z: number, k: number) {
    sound.play('slam', { x, y: 0, z, v: 1, r: 0.6, ref: 10 });
    sound.play('crash', { x, y: 0, z, v: 0.8, r: 0.6, ref: 9 });
    G.cam.shake(k);
    G.input.rumble(Math.min(1, k), 0.7, 260);
    G.stage.fx.splash(x, this.cy + 0.1, z, 22, 1.2);
    G.stage.fx.splash(x, WATER + 0.05, this.N - 0.8, 24, 1.8);
  }
  private down(t: number) {
    this.begin('down');
    this.solid = true;
    this.stun = t;
  }
  private rest(t: number) {
    this.begin('rest');
    this.held = 0;
    this.cd = (t * (this.phase === 1 ? 1.15 : this.phase === 2 ? 0.95 : 0.75)) / diff().aggro;
  }
  /** an anchor through the top of the skull */
  pin(iron: any) {
    if (this.act !== 'down' && this.act !== 'crash') return false;
    this.begin('pinned');
    this.iron = iron;
    this.stun = 5.6;
    this.solid = true;
    this.mouth(B).lerp(this.H, 0.7);
    G.stage.fx.blood(B.x, B.y + 0.6, B.z, 0, 0, 60, true);
    this.say('warden_roar', 1, 0.46);
    this.boom(this.H.x, this.H.z, 1.2);
    G.slow = 0.35;
    G.slowT = 0.45;
    this.lose(this.max * 0.08);
    return true;
  }
  /** where the skull is, for whatever is dropped on it */
  crown(q: T.Vector3) {
    return q.set(this.H.x, this.H.y + 1.2, this.H.z + 0.4);
  }
  // ---- put the pieces where they have got to
  private shape(dt: number) {
    const e = 1 - Math.exp(-this.rate * dt);
    this.H.lerp(this.tH, e);
    this.D.lerp(this.tD, e).normalize();
    this.jaw = damp(this.jaw, this.tJ, 14, dt);
    this.up = damp(this.up, this.tUp, 1.6, dt);
    aim(this.head, this.H, this.D, 1);
    this.jawM.rotation.x = 0.06 + this.jaw * 0.62;
    // the trunk: a cubic from the back of the skull to the mud
    const H = this.H,
      D = this.D,
      bx = lerp(this.cx, H.x, 0.35),
      bz = this.N - 7.4,
      hi = Math.max(H.y, 1.2);
    const c1 = C.copy(H).addScaledVector(D, -3.6);
    c1.y = Math.max(c1.y, hi * 0.75 + 1.4 * smooth(3, 0.8, H.y));
    const c1x = c1.x,
      c1y = c1.y,
      c1z = c1.z,
      sy = Math.sin(G.time * 0.8) * 0.3;
    this.trunk.bend((t, q) => {
      const u = 1 - t,
        a = u * u * u,
        b = 3 * u * u * t,
        c = 3 * u * t * t,
        d = t * t * t;
      return q.set(
        (H.x - D.x * 1.7) * a + c1x * b + (bx + sy) * c + bx * d,
        (H.y - D.y * 1.7 + 0.15) * a + c1y * b + (hi * 0.45 + this.up) * c + (-4.5 + this.up) * d,
        (H.z - D.z * 1.7) * a + c1z * b + (bz + 0.6) * c + bz * d,
      );
    }, 1);
    this.arms.forEach((m, i) => {
      m.h.lerp(m.t, 1 - Math.exp(-m.rate * dt));
      m.lift = damp(m.lift, m.tl, Math.min(m.rate, 16), dt);
      const s = i ? 1 : -1,
        S = m.s.set(this.cx + s * 5.4, -2.6 + this.up, this.N - 5.2),
        h = m.h,
        ez = Math.min(h.z, this.N - 0.4),
        far = clamp((h.z - this.N) / 6);
      const ax = lerp(h.x, S.x, 0.3),
        ay = h.y + m.lift * 0.75,
        az = lerp(h.z, ez, 0.45),
        kx = lerp(h.x, S.x, 0.72),
        ky = Math.max(this.cy + 0.9 + this.up, lerp(h.y, S.y, 0.4) + m.lift * (1.1 - 0.4 * far)),
        kz = ez - 1.6;
      m.spine.bend((t, q) => {
        const u = 1 - t,
          a = u * u * u,
          b = 3 * u * u * t,
          c = 3 * u * t * t,
          d = t * t * t;
        return q.set(
          h.x * a + ax * b + kx * c + S.x * d,
          h.y * a + ay * b + ky * c + S.y * d,
          h.z * a + az * b + kz * c + S.z * d,
        );
      }, 1);
      A.set(h.x - ax, clamp((h.y - ay) * 0.35, -0.9, 0.3), h.z - az + 0.02);
      if (h.y < this.cy + 1 && h.z > this.N) A.y = 0;
      B.copy(h);
      aim(m.hand, B, A, 1);
    });
    const y = -1.25 + this.up + 0.14 * Math.sin(G.time * 0.8);
    this.back.position.set(this.cx + 0.6, y, this.N - 10.6);
    this.back.rotation.set(0.02 * Math.sin(G.time * 0.6), 0, 0.03 * Math.sin(G.time * 0.5));
    this.wheel.position.set(this.cx - 8.6, y + 0.9, this.N - 12.4);
    this.wheel.rotation.set(0, 0.42, G.time * 0.16);
    this.g.visible = this.up > -4.6 || this.H.y > -3;
    this.g.updateMatrixWorld(true);
    if (this.g.visible && this.up > -2 && rnd.next() < dt * 9)
      G.stage.fx.splash(this.cx + rnd.range(-7, 7), WATER + 0.04, this.N - rnd.range(4, 8), 2, 0.7);
  }
  private feel(_dt: number) {
    const open = this.act === 'down' || this.act === 'last' || this.act === 'pinned',
      pulse = 0.5 + 0.5 * Math.sin(G.time * (open ? 9 : 2.6)),
      call = this.act === 'call';
    for (const q of this.pods)
      (q.material as any).emissiveIntensity = this.alive ? (open ? 1.5 + 2 * pulse : 0.7 + 0.5 * pulse) : 0.04;
    const k = this.alive ? 0.35 + 0.9 * this.jaw + (call ? 0.5 * pulse : 0) : 0.06;
    (this.maw.material as T.MeshBasicMaterial).color.setRGB(1.5 * k, (call ? 0.75 : 0.32) * k, (call ? 0.5 : 0.06) * k);
    const c = G.stage.cam.position,
      up = clamp((this.H.y - WATER) / 1.4),
      cx = c.x - this.H.x,
      cz = c.z - this.H.z,
      l = Math.hypot(cx, cz) || 1;
    this.lamp.on = up > 0.05;
    this.lamp.power = (open ? 13 + 5 * pulse : 12) * up;
    this.lamp.x = this.H.x + (cx / l) * 3.2 + this.D.x;
    this.lamp.y = this.H.y + 1.7;
    this.lamp.z = this.H.z + (cz / l) * 3.2 + this.D.z;
  }
  // ---- being hurt
  rayHit(o: T.Vector3, d: T.Vector3, max: number) {
    if (this.H.y < WATER) return null;
    let b: any = null;
    const t = (n: number, part: string) => {
      if (n >= 0 && n < max && (!b || n < b.t)) b = { t: n, part };
    };
    A.copy(this.H).addScaledVector(this.D, -1);
    t(rayCapsule(o, d, A, this.mouth(B), 1.0), 'head');
    for (const q of this.pods) {
      q.getWorldPosition(A);
      const n = rayCapsule(o, d, A, B.copy(A).addScaledVector(this.D, 0.2), 0.34);
      if (n >= 0 && n < max && (!b || n < b.t + 0.6)) b = { t: n, part: 'pod' };
    }
    for (const m of this.arms) {
      t(rayCapsule(o, d, m.h, m.spine.bones[4].position, 0.5), m === this.arms[0] && this.gripped ? 'hand' : 'body');
      t(rayCapsule(o, d, m.spine.bones[4].position, m.spine.bones[9].position, 0.5), 'body');
    }
    for (let i = 1; i < this.trunk.n - 4; i += 3)
      t(rayCapsule(o, d, this.trunk.bones[i].position, this.trunk.bones[i + 3].position, 1.1), 'body');
    return b;
  }
  hit(h: HitInfo) {
    if (!this.alive || !this.active || this.act === 'last' || this.act === 'under' || this.act === 'pose') return;
    const fx = G.stage.fx,
      melee = h.kind === 'melee',
      open = this.act === 'down' || this.act === 'pinned',
      onArm = this.solidArm;
    if (melee && !open && !onArm && !this.gripped && this.act !== 'crash') return;
    const at = melee ? A.set(this.pos.x, this.cy + 0.6, this.pos.z) : A.set(h.x, h.y, h.z);
    fx.blood(at.x, at.y, at.z, h.dx, h.dz, melee ? 20 : 9, true);
    if (melee) fx.splinters(at.x, at.y, at.z, h.heavy ? 9 : 4);
    sound.play('splat', { x: at.x, y: at.y, z: at.z, v: 0.9, r: 0.7 });
    if (melee) sound.play('wood', { x: at.x, y: at.y, z: at.z, v: h.heavy ? 1 : 0.7, r: 0.7 });
    let k = this.act === 'pinned' ? 1.15 : open ? 1 : melee ? 0.62 : h.part === 'pod' ? 1.35 : h.part === 'head' ? 0.6 : 0.3;
    if (this.gripped && (melee || h.part === 'hand')) {
      k = 0.5;
      this.soak += h.dmg / diff().enemyHp;
      if (this.soak > 78) {
        this.say('warden_hurt', 1, 0.54);
        fx.blood(this.arms[0].h.x, 1.3, this.arms[0].h.z, 0, 0, 40, true);
        this.begin('flinch');
        bus.emit('drowneddoes', 'letgo');
      }
    }
    this.lose((h.dmg * k) / diff().enemyHp);
  }
  private lose(n: number) {
    this.hp -= n;
    bus.emit('podhit', this.hp);
    this.say('warden_hurt', 0.7, 0.54, 0.7);
    if (this.hp <= 0) return this.spent();
    const ph = this.hp < this.max * 0.34 ? 3 : this.hp < this.max * 0.67 ? 2 : 1;
    if (ph > this.phase) {
      this.phase = ph;
      bus.emit('drownedphase', ph);
      if (this.act !== 'pinned') {
        this.say('warden_roar', 1, 0.48);
        G.cam.shake(0.8);
        this.begin('flinch');
      }
    }
  }
  private spent() {
    this.hp = 0;
    this.fallen = true;
    this.tellT = 0;
    this.gripped = false;
    this.say('warden_roar', 1, 0.42);
    G.stage.fx.blood(this.H.x, this.H.y, this.H.z, 0, 0, 60, true);
    G.slow = 0.35;
    G.slowT = 0.7;
    bus.emit('unpinned');
    bus.emit('drownedcall', false);
    this.begin('last');
    bus.emit('drownedspent');
  }
  // ---- told where to be, in scenes
  stage(o: {
    h?: number[];
    d?: number[];
    j?: number;
    a?: (number[] | null)[];
    lift?: number;
    up?: number;
    rate?: number;
    now?: boolean;
  }) {
    this.act = 'pose';
    if (o.h) this.tH.set(this.cx + o.h[0], o.h[1], this.N + o.h[2]);
    if (o.d) this.tD.set(o.d[0], o.d[1], o.d[2]).normalize();
    if (o.j !== undefined) this.tJ = o.j;
    if (o.up !== undefined) this.tUp = o.up;
    this.rate = o.rate ?? 3;
    o.a?.forEach((q, i) => {
      if (!q) return;
      this.arms[i].t.set(this.cx + q[0], q[1], this.N + q[2]);
      this.arms[i].tl = q[3] ?? o.lift ?? 3;
      this.arms[i].rate = o.rate ?? 3;
    });
    if (o.now) this.snap();
  }
  /** met again, with what was done to it still done */
  wounded(ph: number) {
    this.phase = ph;
    this.hp = Math.round(this.max * (ph === 3 ? 0.34 : 0.67)) - 1;
    this.n = 4;
  }
  back7() {
    this.begin('rest');
    this.cd = 1.5;
    this.tUp = 0;
  }
  bale() {}
  crush() {
    return false;
  }
  kneel() {}
  hold() {}
  finish() {
    bus.emit('drownedend');
  }
  end() {
    this.alive = false;
    this.beaten = false;
    G.stats.kills++;
  }
  dispose() {
    this.g.removeFromParent();
    this.g.traverse((o: any) => o.isSkinnedMesh && !o.userData.hull && o.geometry.dispose());
    for (const p of this.pods) (p.material as any).dispose();
    (this.maw.material as any).dispose();
    G.world.lights.remove(this.lamp);
  }
}
