import * as T from 'three';
import type { Animator } from './animator';
const pq = new T.Quaternion(),
  pi = new T.Quaternion(),
  aq = new T.Quaternion(),
  v = new T.Vector3();
/** rotate a bone about a world-space axis, on top of whatever the clip did */
export function twist(an: Animator, name: string, axis: T.Vector3, ang: number) {
  const b = an.bones[name];
  if (!b || Math.abs(ang) < 1e-4) return;
  b.parent!.getWorldQuaternion(pq);
  pi.copy(pq).invert();
  aq.setFromAxisAngle(axis, ang);
  const q = pi.clone().multiply(aq).multiply(pq);
  an.add(b, q, false);
  b.updateMatrixWorld(true);
}
export const UP = new T.Vector3(0, 1, 0);
export function spineTwist(an: Animator, yaw: number, pitch: number, body: number) {
  const r = v.set(Math.cos(body), 0, -Math.sin(body)).clone();
  an.root.updateWorldMatrix(true, true);
  for (const [n, k] of [
    ['spine_001', 0.3],
    ['spine_002', 0.35],
    ['spine_003', 0.35],
  ] as [string, number][]) {
    twist(an, n, UP, yaw * k);
    twist(an, n, r, -pitch * k);
  }
}
