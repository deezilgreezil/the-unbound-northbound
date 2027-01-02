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
  /** a wall at his shoulder sends the view to the other one until there is room again */
  private flip = 1;
  private flipT = 0;
  private wait = 0;
  private room = 0;
  private jam = 0;
  /** his back to a wall: the view stays behind him, on the far side of it, and everything beyond the wall's own face is cut away */
  private cut = 0;
  private eff = 2.3;
  private cutT = 0;
  private cutN = new T.Vector3();
  private cutP = new T.Vector3();
  private sliced = false;
  private plane = new T.Plane();
  /** looks from a thumb or a stick are poured in over a few frames, so the view glides instead of ticking */
  private gx = 0;
  private gy = 0;
  /** where a scene left the lens, and how much of that is still in the picture */
  private was = { p: new T.Vector3(), q: new T.Quaternion(), fov: 50, on: false, k: 0 };
  private q0 = new T.Quaternion();
  private lean = new T.Vector3();
  /** first person is on and nothing (a scene, a finisher, a roll) has borrowed the view */
  get first() {
    return settings.first && !this.cine && !this.hold && G.player.alive;
  }
  shot0(a: number[]) {
    this.cine = { p: new T.Vector3(a[0], a[1], a[2]), l: new T.Vector3(a[3], a[4], a[5]), fov: a[6] };
  }
  look(dx: number, dy: number) {
    if (G.input.device === 'kbm' || G.input.script) return this.by(dx, dy);
    this.gx += dx;
    this.gy += dy;
  }
  private by(dx: number, dy: number) {
    this.yaw = wrap(this.yaw - dx);
    this.pitch = clamp(this.pitch - dy, -1.05, 1.12);
  }
  /** nobody is turning the view and he is walking: it comes round behind him, and levels out */
  private trail(dt: number) {
    const p = G.player,
      I = G.input;
    if (
      !settings.follow ||
      I.device === 'kbm' ||
      I.script ||
      G.mode !== 'play' ||
      this.first ||
      this.hold ||
      this.cine ||
      p.aiming ||
      p.guard ||
      p.fightK > 0.25 ||
      p.cv
    )
      return;
    const idle = G.time - p.lastLook;
    if (idle < 0.9 || p.speed < 1.2) return;
    const d = wrap(Math.atan2(p.vel.x, p.vel.z) - this.yaw),
      k = clamp((idle - 0.9) / 0.8) * clamp(p.speed / 3.5);
    if (Math.abs(d) < 2.5) this.yaw = wrap(this.yaw + Math.sin(d) * (p.speed > 4.2 ? 1.5 : 1) * k * dt);
    this.pitch = damp(this.pitch, -0.06, 0.7 * k, dt);
  }
  shake(k: number) {
    this.trauma = Math.min(1, this.trauma + k * settings.shake);
  }
  kick(p: number, y = 0) {
    this.kickP += p;
    this.kickY += y;
  }
  /** the scene now ending is left with a cut, however near it is */
  private over = 0;
  private overY = 0;
  leave() {
    this.cutNow = true;
  }
  private cutNow = false;
  snap() {
    const p = G.player;
    this.py = p.pos.y;
    this.arm = 0.4;
    this.trauma = this.punch = this.hk = 0;
    this.hold = null;
    this.kickP = this.kickY = this.gx = this.gy = 0;
    this.flip = 1;
    this.flipT = this.wait = this.was.k = this.jam = 0;
    this.was.on = false;
    this.room = G.stage.rain.indoors(p.pos.x, p.pos.y + 1, p.pos.z) ? 1 : 0;
  }
  update(dt: number) {
    const c = G.stage.cam,
      p = G.player;
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    this.kickP = damp(this.kickP, 0, 9, dt);
    this.kickY = damp(this.kickY, 0, 9, dt);
    if (this.gx || this.gy) {
      const k = 1 - Math.exp(-34 * dt),
        x = Math.abs(this.gx) < 2e-5 ? this.gx : this.gx * k,
        y = Math.abs(this.gy) < 2e-5 ? this.gy : this.gy * k;
      this.gx -= x;
      this.gy -= y;
      this.by(x, y);
    }
    this.trail(dt);
    this.sideL = damp(this.sideL, this.side * this.flip, 9, dt);
    this.room = damp(this.room, G.stage.rain.indoors(p.pos.x, p.pos.y + 1, p.pos.z) ? 1 : 0, 2.5, dt);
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
      far =
        ((2.5 - 0.42 * this.room + (0.38 - 0.2 * this.room) * sp + 0.42 * fk - 0.55 * box) * (1 - a) + 1.08 * a) * (1 - hk) +
        H.dist * hk;
    const ox = p.pos.x + (H.x - p.pos.x) * hk,
      oy = this.py + up - (0.42 + (H.low || 0)) * hk,
      oz = p.pos.z + (H.z - p.pos.z) * hk;
    const W = G.world.col; // arm out to the shoulder, then back
    let s = Math.abs(side);
    const sd = Math.sign(side) || 1;
    const h = W.ray(ox, oy, oz, rx * sd, 0, rz * sd, 0.66, 'lens', false);
    if (h) s = Math.min(s, Math.max(0, h.t - 0.2));
    // no room at this shoulder and plenty at the other: change over, and back again once there is
    const tight = !!h && h.t < 0.42,
      free = !tight || !!W.ray(ox, oy, oz, -rx * sd, 0, -rz * sd, 0.72, 'lens', false);
    this.flipT =
      this.cine || hk > 0.1 || box > 0.2
        ? 0
        : this.flip > 0
          ? tight && !free
            ? this.flipT + dt
            : 0
          : W.ray(ox, oy, oz, rx * this.side, 0, rz * this.side, 0.75, 'lens', false)
            ? 0
            : this.flipT + dt;
    if (this.flipT > (this.flip > 0 ? 0.22 : 0.7)) ((this.flip = -this.flip), (this.flipT = 0));
    const sx = ox + rx * s * sd,
      sz = oz + rz * s * sd;
    // a ball rolled back along the arm: it stops where the lens would touch, not where its middle would
    const BALL = 0.2;
    let d = far;
    const hit = W.ray(sx, oy, sz, -fx, -fy, -fz, far + 0.05, 'lens', true, BALL),
      thin = W.ray(sx, oy, sz, -fx, -fy, -fz, far + BALL, 'lens');
    if (hit) d = Math.min(d, Math.max(0.12, hit.t - 0.03));
    if (thin) d = Math.min(d, Math.max(0.12, thin.t - BALL - 0.02));
    // two feelers out to the sides: a corner about to swing into the way is answered before it arrives
    let soon = d;
    if (hk < 0.1 && !this.cine)
      for (const k of [-0.34, 0.34]) {
        const c0 = Math.cos(k),
          s0 = Math.sin(k),
          q = W.ray(sx, oy, sz, -(fx * c0 + fz * s0), -fy, -(fz * c0 - fx * s0), far, 'lens', false, 0.08);
        if (q && q.t < d) soon = Math.min(soon, d - (d - Math.max(0.9, q.t)) * 0.45);
      }
    if (d < this.arm) {
      this.arm = damp(this.arm, d, 30, dt);
      this.wait = 0.22;
    } else if ((this.wait -= dt) < 0) this.arm = damp(this.arm, soon, soon < this.arm ? 4 : 3.4, dt);
    if (this.arm > d + 0.3) this.arm = d + 0.04;
    this.pos.set(sx - fx * this.arm, oy - fy * this.arm, sz - fz * this.arm);
    // his back to a wall, square enough on: look through it. The cut is made along the face of the wall itself
    const wall = thin || hit,
      square = !!wall?.col && Math.abs(wall.ny) < 0.35 && wall.nx * fx + wall.nz * fz > 0.56,
      shut = hk > 0.1 || a > 0.3 || !!this.cine || this.first;
    // in a corner the lens would come out past the other wall too, and see the whole room from outside
    let fits = square && !shut && d < 1.2 && p.alive;
    if (fits) {
      const l = Math.hypot(wall!.nx, wall!.nz),
        nx = wall!.nx / l,
        nz = wall!.nz / l,
        nf = nx * fx + nz * fz,
        ux = -fx + nx * nf,
        uz = -fz + nz * nf,
        ul = Math.hypot(ux, uz);
      if (ul > 0.02) fits = !W.ray(sx, oy, sz, ux / ul, 0, uz / ul, ul * Math.min(far, 2.15) + 0.35, 'lens', false);
    }
    if (fits) {
      this.cutT = 0.35;
      const l = Math.hypot(wall!.nx, wall!.nz);
      this.cutN.set(wall!.nx / l, 0, wall!.nz / l);
      this.cutP.set(sx - fx * wall!.t, oy - fy * wall!.t, sz - fz * wall!.t);
    } else this.cutT -= dt;
    this.cut = shut ? 0 : damp(this.cut, this.cutT > 0 ? 1 : 0, this.cutT > 0 ? 7 : 5, dt);
    if (this.cut < 0.01) this.cut = 0;
    let eff = this.arm;
    if (this.cut > 0) {
      eff = this.arm + Math.max(0, Math.min(far, 2.15) - this.arm) * this.cut;
      // never in the thickness of the wall: this side of it or clear through
      const nf = this.cutN.x * fx + this.cutN.z * fz,
        t0 = Math.max(0, (sx - this.cutP.x) * this.cutN.x + (sz - this.cutP.z) * this.cutN.z) / Math.max(0.2, nf);
      if (eff > t0 - 0.16 && eff < t0 + 0.3) eff = this.cutT > 0 ? t0 + 0.3 : Math.max(0.12, t0 - 0.16);
      const q = W.ray(ox, oy, oz, 0, 1, 0, 1.6, 'lens', false);
      this.pos.set(sx - fx * eff, Math.min(oy - fy * eff, q ? oy + Math.max(0, q.t - 0.25) : 99), sz - fz * eff);
    }
    this.eff = eff;
    // where that will not do, in a corner or under something low, the lens goes up over his head and looks down past it
    this.jam = damp(this.jam, hk > 0.1 || a > 0.3 || this.cine || this.cutT > 0 ? 0 : clamp((1.15 - eff) / 0.65), 9, dt);
    if (this.jam > 0.01) {
      const q = W.ray(ox, oy, oz, 0, 1, 0, 0.9, 'lens', false),
        up1 = Math.min(0.56, q ? Math.max(0, q.t - 0.25) : 1) * this.jam,
        in1 = 0.72 * this.jam;
      this.pos.x += (ox - sx) * in1;
      this.pos.z += (oz - sz) * in1;
      this.pos.y += up1;
    }
    // one of them standing between the lens and him: it goes up over that man's shoulder, and looks down past him
    let way = 0;
    if (hk < 0.1 && a < 0.3 && !this.cine && !this.first && p.alive && !p.fin)
      for (const e of G.enemies) {
        if (!e.alive) continue;
        const ex = e.pos.x - p.pos.x,
          ez = e.pos.z - p.pos.z,
          bx = this.pos.x - p.pos.x,
          bz = this.pos.z - p.pos.z,
          bl = Math.hypot(bx, bz);
        if (bl < 0.6) continue;
        const t = (ex * bx + ez * bz) / bl;
        if (t < 0.35 || t > bl + 0.45) continue;
        way = Math.max(way, clamp((0.62 - Math.abs(ex * bz - ez * bx) / bl) / 0.3));
      }
    this.over = damp(this.over, way, way > this.over ? 6 : 2.2, dt);
    if (this.over > 0.01) {
      const q = W.ray(this.pos.x, this.pos.y, this.pos.z, 0, 1, 0, 1.2, 'lens', false);
      this.overY = Math.min(0.82, q ? Math.max(0, q.t - 0.25) : 1) * this.over;
      this.pos.y += this.overY;
    } else this.overY = 0;
    if (this.arm > 0.5 && this.cut < 0.02) W.ease(this.pos, 0.17);
    // his own walk, just felt
    const m = settings.shake * (1 - a) * (1 - hk) * (1 - this.fp) * clamp(p.speed / 1.2) * (p.act === 'none' ? 1 : 0);
    if (m > 0.01) {
      const ph = p.ch.an.phase * Math.PI * 2,
        am = (p.speed > 4.2 ? 0.02 : p.speed > 2 ? 0.011 : 0.006) * m;
      this.pos.y += Math.sin(ph * 2) * am;
      this.pos.x += rx * Math.sin(ph) * am * 0.7;
      this.pos.z += rz * Math.sin(ph) * am * 0.7;
    }
    const g = G.world.H(this.pos.x, this.pos.z) + 0.2;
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
      if (inside && (p.act === 'swing' || p.guard) && p.foe?.alive)
        this.yaw = dampAngle(this.yaw, Math.atan2(p.foe.pos.x - p.pos.x, p.foe.pos.z - p.pos.z), 5, dt);
      p.fadeNear(rolling && this.fp > 0.5 ? 0 : 9);
    } else if (this.jam > 0.3) {
      // over his head there is room to keep him. Where there is none, under a low hood in a corner, he steps out of the picture
      const h = p.ch.bonePos('head', this.cl);
      p.fadeNear(Math.hypot(h.x - this.pos.x, h.y + 0.1 - this.pos.y, h.z - this.pos.z) < 0.46 ? 0 : 9);
    } else p.fadeNear(eff);
    inkU.inkNear.value =
      this.fp > 0.4 && !this.cine ? (p.act === 'swing' ? 0.46 : p.act === 'none' ? 0.31 : 0.38) : this.cine ? 0 : 0.26;
    const fov = settings.fov + 8 * this.fp + (a ? -14 * a : 0) + sp * 4 - this.punch * 4.5 * settings.shake;
    this.fov = damp(this.fov, fov, this.punch > 0.3 ? 30 : 8, dt);
    const t = G.time * 22,
      q = this.trauma * this.trauma;
    const breathe = p.alive ? 0.0016 * Math.sin(G.time * 1.6) * (1 + 2 * (1 - p.stam / 100)) : 0;
    this.cp.copy(this.pos);
    const dn = (this.jam * 0.62 + (this.overY / Math.max(0.9, eff)) * 0.8) * (1 - this.fp);
    this.cl.set(this.pos.x + fx, this.pos.y + fy + breathe - dn, this.pos.z + fz);
    if (this.cine) {
      this.blend = Math.min(1, this.blend + dt * 1000);
      this.cp.copy(this.cine.p);
      this.cl.copy(this.cine.l);
      this.fov = this.cine.fov;
      this.was.on = true;
      this.was.p.copy(this.cp);
      this.was.fov = this.fov;
    } else {
      this.blend = 0;
      if (this.was.on) {
        // a scene that ends near him hands the view back in one move; from farther off, or through a wall, it is a cut
        this.was.on = false;
        const w = this.was.p,
          cut = this.cutNow,
          far0 = w.distanceTo(this.cp);
        this.cutNow = false;
        this.was.k =
          !cut && far0 > 0.05 && far0 < 6.5 && !this.first && W.clear(w.x, w.y, w.z, this.cp.x, this.cp.y, this.cp.z, 'lens') ? 1 : 0;
      }
    }
    c.up.set(0, 1, 0);
    c.position.copy(this.cp);
    c.lookAt(this.cl);
    if (this.cine) this.was.q.copy(c.quaternion);
    else if (this.was.k > 0) {
      this.was.k = Math.max(0, this.was.k - dt / 0.85);
      const e = this.was.k * this.was.k * (3 - 2 * this.was.k);
      c.position.lerp(this.was.p, e);
      c.quaternion.slerp(this.was.q, e);
      this.fov = this.fov + (this.was.fov - this.fov) * e;
    }
    if (q > 0.0001) {
      c.rotateX((noise2(t, 1) - 0.5) * 0.09 * q);
      c.rotateY((noise2(t, 9) - 0.5) * 0.09 * q);
      c.rotateZ((noise2(t, 17) - 0.5) * 0.12 * q);
    }
    if (this.cine?.roll) c.rotateZ(this.cine.roll);
    if (Math.abs(c.fov - this.fov) > 0.02 || this.sliced) {
      c.fov = this.fov;
      c.updateProjectionMatrix();
      this.sliced = false;
    }
    c.updateMatrixWorld();
    inkU.inkCut.value = 0;
    inkU.inkCutN.value.set(0, 0, 0);
    if (this.cut > 0 && !this.cine && this.was.k <= 0 && this.fp < 0.01) this.slice(c);
    // the window: a little wider than his shoulders, from the belt up, and only for what stands well in front of him
    const S = inkU.inkSee.value;
    if (this.cine || this.fp > 0.1 || this.eff < 0.9) S.z = 0;
    else {
      const e = this.cl.set(p.pos.x, this.py + 1.38 - 0.45 * this.low, p.pos.z).applyMatrix4(c.matrixWorldInverse),
        z = -e.z;
      if (z > 0.8) S.set(e.x / e.z, e.y / e.z, 0.46 / z, z - 0.5);
      else S.z = 0;
      inkU.inkSeeY.value = this.py + 0.5;
    }
  }
  /** the near end of the picture laid along the wall (Lengyel's oblique near plane), so nothing behind its face is drawn */
  private slice(c: T.PerspectiveCamera) {
    const n = this.cutN,
      at = this.cutP;
    if ((c.position.x - at.x) * n.x + (c.position.z - at.z) * n.z > -0.05) return;
    // as far in from the wall as he leaves room for: what hangs or leans on it goes too
    const q = G.player.pos,
      on = clamp((q.x - at.x) * n.x + (q.z - at.z) * n.z - 0.4, 0.015, 0.4);
    const k = this.plane.set(n, -(at.x + n.x * on) * n.x - (at.z + n.z * on) * n.z).applyMatrix4(c.matrixWorldInverse),
      e = c.projectionMatrix.elements,
      x = k.normal.x,
      y = k.normal.y,
      z = k.normal.z,
      w = k.constant,
      m = 2 / (x * ((Math.sign(x) + e[8]) / e[0]) + y * ((Math.sign(y) + e[9]) / e[5]) - z + w * ((1 + e[10]) / e[14]));
    e[2] = x * m;
    e[6] = y * m;
    e[10] = z * m + 1;
    e[14] = w * m;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this.sliced = true;
    inkU.inkCut.value = m * 0.4;
    inkU.inkCutN.value.copy(n);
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
