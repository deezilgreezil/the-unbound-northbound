import * as T from 'three';
import { G } from '../game/ctx';
import { clamp, damp, dampAngle, noise2, wrap } from '../core/math';
import { settings } from '../core/settings';
import { inkU } from '../render/ink';
/** Over-the-shoulder rig: spring arm with wall avoidance, shoulder swap, aim zoom, recoil, shake and a cinematic override. */
export class CameraRig {
  yaw = Math.PI;
  pitch = -0.05;
  side = 1;
  sideL = 1;
  box = 0;
  /** how far the eye has come round from where he is headed: the stick goes by what is seen */
  turn = 0;
  dist = 2.3;
  pos = new T.Vector3();
  aimK = 0;
  trauma = 0;
  kickP = 0;
  kickY = 0;
  fov = 62;
  cine: { p: T.Vector3; l: T.Vector3; fov: number; roll?: number } | null = null;
  blend = 0;
  private cp = new T.Vector3();
  private cl = new T.Vector3();
  private py = 0;
  private arm = 2.3;
  /** a short outward kick of the lens when iron lands */
  punch = 0;
  /** finishers borrow the view: a heading, a distance and a point to circle */
  hold: { yaw: number; pitch: number; dist: number; x: number; z: number; low?: number } | null = null;
  private hk = 0;
  private hl = { yaw: 0, pitch: 0, dist: 2, x: 0, z: 0, low: 0 };
  frame: { x: number; y: number; z: number; w: number } | null = null;
  fwd = new T.Vector3(0, 0, -1);
  low = 0;
  /** how far into his own eyes the view has gone, 0 to 1 */
  fp = 0;
  private eye = new T.Vector3();
  private lean = new T.Vector3();
  /** first person is on and nothing (a scene, a finisher, a roll) has borrowed the view */
  get first() {
    return settings.first && !this.cine && !this.hold && G.player.alive;
  }
  shot0(a: number[]) {
    this.cine = { p: new T.Vector3(a[0], a[1], a[2]), l: new T.Vector3(a[3], a[4], a[5]), fov: a[6] };
  }
  look(dx: number, dy: number) {
    this.yaw = wrap(this.yaw - dx);
    this.pitch = clamp(this.pitch - dy, -1.05, 1.12);
  }
  shake(k: number) {
    this.trauma = Math.min(1, this.trauma + k * settings.shake);
  }
  kick(p: number, y = 0) {
    this.kickP += p;
    this.kickY += y;
  }
  snap() {
    const p = G.player;
    this.py = p.pos.y;
    this.arm = 0.4;
    this.trauma = this.punch = this.hk = 0;
    this.hold = null;
    this.kickP = this.kickY = 0;
  }
  update(dt: number) {
    const c = G.stage.cam,
      p = G.player;
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    this.kickP = damp(this.kickP, 0, 9, dt);
    this.kickY = damp(this.kickY, 0, 9, dt);
    this.sideL = damp(this.sideL, this.side, 9, dt);
    this.aimK = damp(this.aimK, p.aiming ? 1 : 0, 12, dt);
    this.low = damp(this.low, p.crouching ? 1 : 0, 8, dt);
    this.py = Math.abs(p.pos.y - this.py) > 1.5 ? p.pos.y : damp(this.py, p.pos.y, 12, dt);
    const a = this.aimK;
    this.punch = Math.max(0, this.punch - dt * 6);
    if (this.hold) {
      if (this.hk < 0.01) Object.assign(this.hl, this.hold);
      Object.assign(this.hl, this.hold);
    }
    this.hk = damp(this.hk, this.hold ? 1 : 0, this.hold ? 9 : 5, dt);
    if (this.hk < 0.003) this.hk = 0;
    const hk = this.hk,
      H = this.hl;
    if (hk > 0.6 && this.hold) this.yaw = dampAngle(this.yaw, H.yaw, 2, dt);
    // bare-handed the work is close and in front of his chest, so the eye comes round to where both men can be seen
    this.box = damp(this.box, p.bare && !this.first && p.fightK > 0.3 ? p.fightK : 0, 3.2, dt);
    const box = this.box * (1 - hk) * (1 - this.aimK) * (1 - this.fp);
    this.turn = -0.55 * this.sideL * box;
    const yaw = this.yaw + this.kickY + wrap(H.yaw - this.yaw) * hk + this.turn,
      pitch = clamp(this.pitch - 0.07 * p.fightK * (1 - this.aimK) + this.kickP + (H.pitch - this.pitch) * hk, -1.2, 1.25);
    const fx = Math.sin(yaw) * Math.cos(pitch),
      fy = Math.sin(pitch),
      fz = Math.cos(yaw) * Math.cos(pitch);
    this.fwd.set(fx, fy, fz);
    const rx = -Math.cos(yaw),
      rz = Math.sin(yaw);
    const sp = p.speed > 4.2 ? 1 : 0;
    const fk = p.fightK * (1 - a);
    const side = (0.46 - 0.04 * a - 0.66 * box) * this.sideL * (1 - hk),
      up = 1.56 - 0.44 * this.low - 0.04 * a,
      far = ((2.35 + 0.35 * sp + 0.42 * fk - 0.55 * box) * (1 - a) + 1.08 * a) * (1 - hk) + H.dist * hk;
    const ox = p.pos.x + (H.x - p.pos.x) * hk,
      oy = this.py + up - (0.42 + (H.low || 0)) * hk,
      oz = p.pos.z + (H.z - p.pos.z) * hk;
    const W = G.world.col; // arm out to the shoulder, then back
    let s = Math.abs(side);
    const sd = Math.sign(side) || 1;
    const h = W.ray(ox, oy, oz, rx * sd, 0, rz * sd, s + 0.2, 'shot', false);
    if (h) s = Math.max(0, h.t - 0.2);
    const sx = ox + rx * s * sd,
      sz = oz + rz * s * sd;
    let d = far;
    for (const [ux, uy] of [
      [0, 0],
      [0.17, 0.1],
      [-0.17, 0.1],
      [0, -0.14],
    ]) {
      const h2 = W.ray(sx + rx * ux, oy + uy, sz + rz * ux, -fx, -fy, -fz, far + 0.22, 'shot');
      if (h2) d = Math.min(d, Math.max(0.12, h2.t - 0.22));
    }
    this.arm = d < this.arm ? damp(this.arm, d, 30, dt) : damp(this.arm, d, 5, dt);
    if (this.arm > d + 0.35) this.arm = d + 0.05;
    this.pos.set(sx - fx * this.arm, oy - fy * this.arm, sz - fz * this.arm);
    const g = G.world.H(this.pos.x, this.pos.z) + 0.16;
    if (this.pos.y < g) this.pos.y = g;
    // his own eyes: a steady point at head height that leans with the head, so blows and wounds are felt but walking is not
    const inside = this.first && hk < 0.3;
    this.fp = inside ? damp(this.fp, 1, 14, dt) : damp(this.fp, 0, this.hold ? 20 : 9, dt);
    if (this.cine) this.fp = settings.first ? 1 : 0;
    if (this.fp > 0.995) this.fp = 1;
    if (this.fp < 0.005) this.fp = 0;
    if (this.fp > 0) {
      const h = p.ch.bonePos('head', this.cl),
        rolling = p.act === 'dodge' || p.act === 'vault',
        by = Math.sin(p.yaw),
        bz = Math.cos(p.yaw),
        ey = 1.62 - 0.52 * this.low - (rolling ? 0.5 : 0);
      const k = rolling ? 0 : 0.8;
      this.lean.x = damp(this.lean.x, clamp(h.x + by * 0.07 - p.pos.x, -0.4, 0.4) * k, 12, dt);
      this.lean.z = damp(this.lean.z, clamp(h.z + bz * 0.07 - p.pos.z, -0.4, 0.4) * k, 12, dt);
      this.lean.y = damp(this.lean.y, clamp(h.y + 0.1 - p.pos.y - ey, -0.5, 0.12) * k, 9, dt);
      this.eye.set(p.pos.x + this.lean.x, this.py + ey + this.lean.y, p.pos.z + this.lean.z);
      const l = Math.hypot(this.lean.x, this.lean.z);
      if (l > 0.02) {
        const q = W.ray(p.pos.x, this.eye.y, p.pos.z, this.lean.x / l, 0, this.lean.z / l, l + 0.14, 'shot', false);
        if (q) {
          const m = Math.max(0, q.t - 0.14) / l;
          this.eye.x = p.pos.x + this.lean.x * m;
          this.eye.z = p.pos.z + this.lean.z * m;
        }
      }
      const e = this.fp * this.fp * (3 - 2 * this.fp);
      this.pos.lerp(this.eye, e);
      if (inside && (p.act === 'swing' || p.guard) && p.foe?.alive) this.yaw = dampAngle(this.yaw, Math.atan2(p.foe.pos.x - p.pos.x, p.foe.pos.z - p.pos.z), 5, dt);
      p.fadeNear(rolling && this.fp > 0.5 ? 0 : 9);
    } else p.fadeNear(this.arm);
    inkU.inkNear.value = this.fp > 0.4 && !this.cine ? (p.act === 'swing' ? 0.46 : p.act === 'none' ? 0.31 : 0.38) : 0;
    const fov = settings.fov + 8 * this.fp + (a ? -14 * a : 0) + sp * 4 - this.punch * 4.5 * settings.shake;
    this.fov = damp(this.fov, fov, this.punch > 0.3 ? 30 : 8, dt);
    const t = G.time * 22,
      q = this.trauma * this.trauma;
    const breathe = p.alive ? 0.0016 * Math.sin(G.time * 1.6) * (1 + 2 * (1 - p.stam / 100)) : 0;
    this.cp.copy(this.pos);
    this.cl.set(this.pos.x + fx, this.pos.y + fy + breathe, this.pos.z + fz);
    if (this.cine) {
      this.blend = Math.min(1, this.blend + dt * 1000);
      this.cp.copy(this.cine.p);
      this.cl.copy(this.cine.l);
      this.fov = this.cine.fov;
    } else this.blend = 0;
    c.position.copy(this.cp);
    c.up.set(0, 1, 0);
    c.lookAt(this.cl);
    if (q > 0.0001) {
      c.rotateX((noise2(t, 1) - 0.5) * 0.09 * q);
      c.rotateY((noise2(t, 9) - 0.5) * 0.09 * q);
      c.rotateZ((noise2(t, 17) - 0.5) * 0.12 * q);
    }
    if (this.cine?.roll) c.rotateZ(this.cine.roll);
    if (Math.abs(c.fov - this.fov) > 0.02) {
      c.fov = this.fov;
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
  }
  arm0() {
    return this.arm * 0.7;
  }
  /** ease the view toward a heading, used for soft framing and aim assist */
  ease(yaw: number, pitch: number, k: number, dt: number) {
    this.yaw = dampAngle(this.yaw, yaw, k, dt);
    this.pitch = damp(this.pitch, pitch, k, dt);
  }
}
