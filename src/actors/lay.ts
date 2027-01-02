import * as T from 'three';
import { clamp } from '../core/math';
import { twist } from './pose';
import type { Animator } from './animator';
const a = new T.Vector3(),
  b = new T.Vector3(),
  c = new T.Vector3(),
  d = new T.Vector3(),
  ax = new T.Vector3();
const a0 = new T.Vector3(),
  wq = new T.Quaternion();
const FINGERS = ['f_index', 'f_middle', 'f_ring', 'f_pinky'];
const REST = { shin_L: 0.06, shin_R: 0.06, foot_L: 0.05, foot_R: 0.05, spine_001: 0.12, spine_003: 0.13 };
/** Somebody lying on the ground lies on it and not in it. The clip was made for other bones, so whatever has gone through is turned back up from the joint above, a little from each. Nothing that is clear of the ground is touched. */
export function lay(an: Animator, floor: (x: number, z: number) => number, near = true) {
  const B = an.bones;
  if (!B.head || !B.neck) return 0;
  an.root.updateWorldMatrix(true, true);
  const at = (n: string, out: T.Vector3) => B[n].getWorldPosition(out);
  const along = (n: string, out: T.Vector3) => out.set(0, 1, 0).applyQuaternion(B[n].getWorldQuaternion(wq));
  /** pick a point up off the floor by turning bones above it */
  const lift = (by: string[], point: (o: T.Vector3) => void, r: number, most: number) => {
    for (let i = 0; i < 2; i++)
      for (const n of by) {
        if (!B[n]) continue;
        point(a);
        const e = floor(a.x, a.z) + r - a.y;
        if (e < 0.004) return;
        at(n, b);
        d.copy(a).sub(b);
        const flat = Math.hypot(d.x, d.z);
        if (flat < 0.02) d.set(0, 0, 1).applyQuaternion(an.root.getWorldQuaternion(new T.Quaternion()));
        ax.set(-d.z, 0, d.x).normalize();
        twist(an, n, ax, Math.min(most, (e * (i ? 1 : 0.6)) / Math.max(0.12, flat)));
      }
  };
  const skull = (o: T.Vector3) => {
    at('head', o);
    at('neck', c);
    c.subVectors(o, c).normalize();
    o.addScaledVector(c, 0.1);
  };
  const tip = (s: string, o: T.Vector3) => void at(B['f_middle_01_' + s] ? 'f_middle_01_' + s : 'hand_' + s, o),
    high = (s: string) => (tip(s, a), a.y - floor(a.x, a.z)),
    was = { L: high('L'), R: high('R') };
  lift(['neck', 'spine_003', 'neck'], skull, 0.135, 0.75);
  for (const s of ['L', 'R'] as const) {
    lift(['upper_arm_' + s], (o) => void at('forearm_' + s, o), 0.05, 0.7);
    lift(['upper_arm_' + s, 'forearm_' + s], (o) => tip(s, o), 0.035, 0.7);
    // an arm that lay on the ground goes back to it when the chest comes up
    const now = high(s),
      to = Math.max(0.035, was[s]);
    if (was[s] < 0.14 && now > to + 0.02) {
      at('upper_arm_' + s, b);
      d.copy(a).sub(b);
      const flat = Math.max(0.15, Math.hypot(d.x, d.z));
      ax.set(-d.z, 0, d.x).normalize();
      twist(an, 'upper_arm_' + s, ax, -Math.min(0.9, (now - to) / flat));
    }
    lift(['thigh_' + s], (o) => void at('shin_' + s, o), 0.06, 0.5);
    lift(['shin_' + s], (o) => void at('foot_' + s, o), 0.05, 0.6);
  }
  // a hand on the ground is open on it. The clip left it closed, and a closed hand seen from the front is a stump
  if (near)
    for (const s of ['L', 'R']) {
      if (!B['f_index_03_' + s] || high(s) > 0.13) continue;
      along('hand_' + s, c);
      if (Math.hypot(c.x, c.z) < 0.35) c.subVectors(at('hand_' + s, a), at('forearm_' + s, b));
      c.y = 0;
      c.normalize();
      const px = -c.z,
        pz = c.x;
      FINGERS.forEach((f, i) => {
        for (let k = 1; k < 4; k++) {
          const n = `${f}_0${k}_${s}`;
          if (!B[n]) continue;
          along(n, a);
          at(n, b);
          // spread a little, and hanging down only as far as the floor is
          if (i === 0 && k === 1) at('hand_' + s, a0);
          const out = (b.x - a0.x) * px + (b.z - a0.z) * pz,
            drop = clamp((b.y - floor(b.x, b.z) - 0.014) / 0.045, -0.5, 0.75) * (k === 1 ? 0.7 : 1);
          d.set(c.x + px * out * 2.2, -drop, c.z + pz * out * 2.2).normalize();
          const dot = clamp(a.dot(d), -1, 1);
          ax.crossVectors(a, d);
          if (ax.lengthSq() < 1e-5) continue;
          twist(an, n, ax.normalize(), Math.acos(dot) * (k === 1 ? 0.95 : 0.85));
        }
      });
    }
  // how much air there is under the lowest of him, once he is down
  at('hips', a);
  const hip = a.y - floor(a.x, a.z);
  if (hip > 0.4) return 0;
  let gap = hip - 0.12;
  for (const [n, r] of Object.entries(REST)) {
    if (!B[n]) continue;
    at(n, a);
    gap = Math.min(gap, a.y - floor(a.x, a.z) - r);
  }
  return Math.max(0, gap);
}
/** and not half way through a wall: how far he has to be moved for his head and his feet to be on the side of it that the rest of him is */
export function clearWall(an: Animator, ray: (x: number, y: number, z: number, dx: number, dz: number, l: number) => number, from: { x: number; y: number; z: number }, out: T.Vector3) {
  out.set(0, 0, 0);
  const B = an.bones;
  if (!B.hips || !B.head) return out;
  // from where he stood, which was in the room
  a.set(from.x, from.y, from.z);
  for (const [n, r] of [
    ['hips', 0.16],
    ['head', 0.2],
    ['foot_L', 0.16],
    ['foot_R', 0.16],
    ['hand_L', 0.1],
    ['hand_R', 0.1],
  ] as [string, number][]) {
    if (!B[n]) continue;
    B[n].getWorldPosition(b);
    const dx = b.x - a.x,
      dz = b.z - a.z,
      l = Math.hypot(dx, dz);
    if (l < 0.08) continue;
    const t = ray(a.x, Math.max(a.y + 0.1, b.y) + 0.12, a.z, dx / l, dz / l, l + r);
    if (t < l + r) {
      const e = l + r - t;
      if (Math.abs((dx / l) * e) > Math.abs(out.x)) out.x = -(dx / l) * e;
      if (Math.abs((dz / l) * e) > Math.abs(out.z)) out.z = -(dz / l) * e;
    }
  }
  return out;
}
