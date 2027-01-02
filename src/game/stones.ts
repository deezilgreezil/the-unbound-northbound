import * as T from 'three';
import { G } from './ctx';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { damp } from '../core/math';
import { WATER } from '../world/terrain';
const V = 11.5,
  FALL = 15;
/** Stones off the ground. Held, the place it will come down is marked; let go, it goes there, and whoever hears it goes to look. */
export class Stones {
  private ring: T.Mesh;
  private geo = new T.IcosahedronGeometry(0.045, 0);
  private mat = new T.MeshStandardMaterial({ color: 0x8a857c, roughness: 1 });
  private fly: { m: T.Mesh; v: T.Vector3; t: number; n: number }[] = [];
  private from = new T.Vector3();
  private vel = new T.Vector3();
  private land = new T.Vector3();
  wait = 0;
  showing = false;
  constructor() {
    const g = new T.RingGeometry(0.3, 0.42, 28);
    g.rotateX(-Math.PI / 2);
    this.ring = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.85, depthTest: false, fog: false }));
    const c = new T.ConeGeometry(0.1, 0.24, 4);
    c.rotateX(Math.PI);
    c.translate(0, 0.42, 0);
    const pin = new T.Mesh(c, this.ring.material);
    pin.renderOrder = 20;
    this.ring.add(pin);
    this.ring.renderOrder = 20;
    this.ring.visible = false;
  }
  private start() {
    const p = G.player,
      y = G.cam.yaw,
      up = Math.min(0.95, Math.max(0.12, G.cam.pitch + 0.52)),
      c = Math.cos(up);
    this.from.set(p.pos.x - Math.cos(y) * 0.28 + Math.sin(y) * 0.3, p.pos.y + (p.crouching ? 1.15 : 1.62), p.pos.z + Math.sin(y) * 0.28 + Math.cos(y) * 0.3);
    this.vel.set(Math.sin(y) * c * V, Math.sin(up) * V, Math.cos(y) * c * V);
  }
  /** where it would come down if he let go of it now */
  aim(on: boolean) {
    this.showing = on;
    if (!on) {
      this.ring.visible = false;
      return;
    }
    if (!this.ring.parent) G.scene.add(this.ring);
    this.start();
    const p = this.from.clone(),
      v = this.vel.clone(),
      dt = 0.05;
    for (let i = 0; i < 60; i++) {
      const l = v.length() * dt,
        h = G.world.col.ray(p.x, p.y, p.z, (v.x * dt) / l, (v.y * dt) / l, (v.z * dt) / l, l, 'shot');
      if (h) {
        this.land.set(h.x, h.y, h.z);
        break;
      }
      p.addScaledVector(v, dt);
      v.y -= FALL * dt;
      this.land.copy(p);
    }
    this.ring.visible = true;
    this.ring.position.copy(this.land);
    this.ring.position.y = G.world.col.floor(this.land.x, this.land.z, this.land.y + 0.3, 0.5).h + 0.03;
  }
  throw() {
    this.start();
    const m = new T.Mesh(this.geo, this.mat);
    m.position.copy(this.from);
    G.scene.add(m);
    this.fly.push({ m, v: this.vel.clone(), t: 0, n: 0 });
    this.aim(false);
    this.wait = 0.9;
    sound.play('whoosh', { v: 0.35, r: 1.5 });
  }
  clear() {
    for (const s of this.fly) s.m.removeFromParent();
    this.fly = [];
    this.aim(false);
  }
  update(dt: number) {
    this.wait = Math.max(0, this.wait - dt);
    if (this.ring.visible) this.ring.scale.setScalar(1 + 0.08 * Math.sin(G.time * 7));
    for (let i = this.fly.length; i--; ) {
      const s = this.fly[i],
        p = s.m.position;
      s.t += dt;
      // a lantern in the way goes out, and stays out
      if (!s.n && s.v.lengthSq() > 1)
        for (const q of G.world.lanterns)
          if (q.on && q.out && Math.hypot(q.x - p.x, q.y - p.y - 0.05, q.z - p.z) < 0.34) {
            q.on = false;
            q.out();
            (q as any).broken = true;
            s.n = 1;
            s.v.multiplyScalar(-0.15);
            sound.play('keys', { x: q.x, y: q.y, z: q.z, v: 1, r: 1.7, ref: 5 });
            sound.play('dry', { x: q.x, y: q.y, z: q.z, v: 0.8, r: 0.8, ref: 5 });
            G.stage.fx.splinters(q.x, q.y, q.z, 8, [0.5, 0.6, 0.7]);
            G.pursuit.noise(q.x, q.z, 15, 'stone', 'world');
            G.pursuit.disturb(q.x, q.z);
            bus.emit('lampout', { x: q.x, z: q.z });
            break;
          }
      const l = s.v.length() * dt || 1e-6,
        h = G.world.col.ray(p.x, p.y, p.z, (s.v.x * dt) / l, (s.v.y * dt) / l, (s.v.z * dt) / l, l, 'shot');
      if (h) {
        p.set(h.x + h.nx * 0.04, h.y + h.ny * 0.04, h.z + h.nz * 0.04);
        if (!s.n) this.heard(h.x, h.y, h.z);
        s.n++;
        // off the wall or along the ground, and then still
        const d = s.v.x * h.nx + s.v.y * h.ny + s.v.z * h.nz;
        s.v.set(s.v.x - 2 * d * h.nx, s.v.y - 2 * d * h.ny, s.v.z - 2 * d * h.nz).multiplyScalar(0.34);
        if (s.n > 4 || s.v.length() < 0.7) s.v.set(0, 0, 0);
      } else if (s.v.lengthSq() > 0) {
        p.addScaledVector(s.v, dt);
        s.v.y -= FALL * dt;
      }
      s.m.rotation.x += dt * s.v.length() * 3;
      if (s.t > 9) s.m.scale.setScalar(damp(s.m.scale.x, 0, 4, dt));
      if (s.t > 10.5) {
        s.m.removeFromParent();
        this.fly.splice(i, 1);
      }
    }
  }
  private heard(x: number, y: number, z: number) {
    const f = G.world.surf(x, z, y),
      wet = f === 'water' || y < WATER + 0.05;
    sound.play(wet ? 'splash' : f === 'wood' ? 'wood' : 'pick', { x, y, z, v: 0.9, ref: 5 });
    if (wet) G.stage.fx.splash(x, WATER, z, 8);
    else G.stage.fx.dust(x, y + 0.05, z, 4, 0.1, 0.25);
    G.pursuit.noise(x, z, f === 'mud' || f === 'soil' ? 10 : 14, 'stone', 'world');
    bus.emit('stone', { x, z });
  }
}
