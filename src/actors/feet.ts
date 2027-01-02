import * as T from 'three';
import { clamp, damp } from '../core/math';
import { twist } from './pose';
import type { Animator } from './animator';
const a = new T.Vector3(),
  b = new T.Vector3(),
  c = new T.Vector3(),
  t = new T.Vector3(),
  u = new T.Vector3(),
  w = new T.Vector3(),
  ax = new T.Vector3();
const ang = (p: T.Vector3, q: T.Vector3) => Math.acos(clamp(p.dot(q), -1, 1));
/** Two feet on uneven ground. The clip says how a leg moves; this moves the ground under it, lowers the hips to the lower foot and bends the higher knee. */
export class Feet {
  /** how far the hips have sunk so that both feet reach */
  drop = 0;
  private off = [0, 0];
  private tilt = [0, 0];
  private k = 0;
  constructor(private an: Animator) {}
  /** y is where he stands; on says whether his feet are his own just now */
  update(dt: number, y: number, yaw: number, on: boolean, floor: (x: number, z: number) => number) {
    this.k = damp(this.k, on ? 1 : 0, on ? 8 : 20, dt);
    if (this.k < 0.01) {
      this.drop = damp(this.drop, 0, 14, dt);
      this.off[0] = this.off[1] = 0;
      return;
    }
    const fx = Math.sin(yaw),
      fz = Math.cos(yaw),
      B = this.an.bones;
    let low = 0;
    (['L', 'R'] as const).forEach((s, i) => {
      B['foot_' + s].getWorldPosition(c);
      const h = floor(c.x, c.z),
        d = Math.abs(h - y) < 0.5 ? h - y : 0;
      this.off[i] = damp(this.off[i], d, 15, dt);
      const f = floor(c.x + fx * 0.15, c.z + fz * 0.15);
      this.tilt[i] = damp(this.tilt[i], Math.abs(f - h) < 0.14 ? Math.atan2(f - h, 0.15) : 0, 12, dt);
      low = Math.min(low, this.off[i]);
    });
    this.drop = damp(this.drop, Math.max(-0.3, low) * this.k, 12, dt);
    (['L', 'R'] as const).forEach((s, i) => {
      B['thigh_' + s].getWorldPosition(a);
      B['shin_' + s].getWorldPosition(b);
      B['foot_' + s].getWorldPosition(c);
      // a foot in the air is on its way somewhere: the ground matters less to it
      const up = clamp((c.y - this.drop - y - 0.1) / 0.3),
        sole = y + this.off[i] + 0.074 - c.y,
        e = Math.max((this.off[i] * (1 - 0.45 * up) - this.drop) * this.k, sole * this.k);
      if (Math.abs(e) > 0.004) {
        t.copy(c);
        t.y += e;
        const ab = b.distanceTo(a),
          bc = c.distanceTo(b),
          at = clamp(t.distanceTo(a), Math.abs(ab - bc) + 0.02, ab + bc - 0.002);
        u.copy(c).sub(a).normalize();
        w.copy(b).sub(a).normalize();
        const a0 = ang(u, w);
        ax.copy(u).cross(w);
        if (ax.lengthSq() > 1e-7) {
          ax.normalize();
          const k0 = ang(w.negate(), u.copy(c).sub(b).normalize()),
            a1 = Math.acos(clamp((ab * ab + at * at - bc * bc) / (2 * ab * at), -1, 1)),
            k1 = Math.acos(clamp((ab * ab + bc * bc - at * at) / (2 * ab * bc), -1, 1));
          twist(this.an, 'thigh_' + s, ax, a1 - a0);
          twist(this.an, 'shin_' + s, ax, k1 - k0);
          B['foot_' + s].getWorldPosition(c);
          u.copy(c).sub(a).normalize();
          w.copy(t).sub(a).normalize();
          ax.copy(u).cross(w);
          if (ax.lengthSq() > 1e-9) twist(this.an, 'thigh_' + s, ax.normalize(), ang(u, w));
        }
      }
      const g = this.tilt[i] * (1 - up) * this.k;
      if (Math.abs(g) > 0.02) twist(this.an, 'foot_' + s, ax.set(Math.cos(yaw), 0, -Math.sin(yaw)), -g);
    });
  }
}
