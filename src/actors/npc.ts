import * as T from 'three';
import { G } from '../game/ctx';
import { Character, pickHead, type CastName } from './character';
import { clamp, damp, dampAngle, dist2, wrap, yawOf } from '../core/math';
import { sound } from '../audio/audio';
import { WATER } from '../world/terrain';
/** People, not cargo. Each keeps their own counsel about when to move, hide or speak. */
export class Npc {
  ch: Character;
  pos = new T.Vector3();
  vel = new T.Vector3();
  yaw = 0;
  mode: 'stay' | 'follow' | 'go' | 'act' = 'stay';
  speed = 0;
  goal: { x: number; z: number; run?: boolean; then?: () => void } | null = null;
  path: number[][] = [];
  pt = 0;
  idle = 'stand';
  act = '';
  actT = 0;
  actLoop = false;
  crouch = false;
  talkT = 0;
  private stepP = 0;
  faceP = true;
  hidden = false;
  stuck = 0;
  lookYaw = 0;
  next = '';
  bob = 0;
  constructor(
    public name: CastName,
    x: number,
    z: number,
    yaw: number,
  ) {
    this.ch = new Character(name === 'overseer' ? pickHead(name, G.npcs.map((n) => n.ch.name).concat('overseer')) : name, G.scene, 1);
    this.put(x, z, yaw);
  }
  put(x: number, z: number, yaw = this.yaw) {
    this.pos.set(x, G.world.floorAt(x, z), z);
    this.yaw = yaw;
    this.vel.set(0, 0, 0);
    this.speed = 0;
    this.path = [];
    this.ch.g.position.copy(this.pos);
    this.ch.g.rotation.y = yaw;
  }
  /** a mouth held open by a scene: a cry, not talk */
  gape = 0;
  play(clip: string, loop = false, o: { rate?: number; fade?: number; next?: string } = {}) {
    this.act = clip;
    this.actT = 0;
    this.actLoop = loop;
    this.next = o.next || '';
    this.ch.an.set('both', clip, { loop, rate: o.rate ?? 1, fade: o.fade ?? 6, restart: true });
  }
  stop() {
    this.act = '';
  }
  walk(x: number, z: number, run = false, then?: () => void) {
    this.mode = 'go';
    this.goal = { x, z, run, then };
    this.act = '';
    this.path = [];
    this.pt = 0;
  }
  follow() {
    this.mode = 'follow';
    this.act = '';
    this.path = [];
  }
  stay() {
    this.mode = 'stay';
    this.goal = null;
  }
  talk(t: number) {
    this.talkT = t;
  }
  update(dt: number) {
    const p = G.player;
    const W = G.world;
    this.actT += dt;
    this.talkT -= dt;
    const d = dist2(p.pos.x, p.pos.z, this.pos.x, this.pos.z);
    let tx = 0,
      tz = 0,
      sp = 0;
    const danger = G.pursuit.level >= 5;
    if (this.mode === 'follow') {
      this.crouch = p.crouching || danger;
      const near = danger ? 4.5 : 2.2;
      if (d > near) {
        tx = p.pos.x;
        tz = p.pos.z;
        sp = d > 7 ? 4.6 : d > 3.6 ? 3.2 : 1.7;
        if (this.crouch && d < 6) sp = 1.4;
      }
      if (d > 40) {
        const b = p.yaw + Math.PI;
        const n = W.nav.nearest(p.pos.x + Math.sin(b) * 3, p.pos.z + Math.cos(b) * 3);
        if (n) this.put(n[0], n[1], p.yaw);
      }
    } else if (this.mode === 'go' && this.goal) {
      tx = this.goal.x;
      tz = this.goal.z;
      sp = this.goal.run ? 4.2 : 1.5;
      this.crouch = false;
      if (dist2(tx, tz, this.pos.x, this.pos.z) < 0.5) {
        const f = this.goal.then;
        this.goal = null;
        this.mode = 'stay';
        sp = 0;
        f?.();
      }
    }
    if (this.mode === 'follow' && !G.cam.cine && d < 6) this.clear(dt);
    else if (this.dim) {
      this.dim = false;
      this.ch.g.visible = true;
    }
    if (sp > 0) {
      this.pt -= dt;
      if (this.pt <= 0 || !this.path.length) {
        this.path = W.nav.path(this.pos.x, this.pos.z, tx, tz) || [];
        this.pt = 0.6;
      }
      while (this.path.length > 1 && dist2(this.path[0][0], this.path[0][1], this.pos.x, this.pos.z) < 0.5) this.path.shift();
      const n = this.path[0];
      if (n) {
        const dx = n[0] - this.pos.x,
          dz = n[1] - this.pos.z,
          l = Math.hypot(dx, dz) || 1;
        if (l < 0.3 && this.path.length === 1) sp = 0;
        const wd = this.pos.y < WATER ? 0.7 : 1;
        this.vel.x = damp(this.vel.x, (dx / l) * sp * wd, 7, dt);
        this.vel.z = damp(this.vel.z, (dz / l) * sp * wd, 7, dt);
        if (l > 0.05) this.yaw = dampAngle(this.yaw, yawOf(dx, dz), 8, dt);
      }
    } else {
      this.vel.x = damp(this.vel.x, 0, 9, dt);
      this.vel.z = damp(this.vel.z, 0, 9, dt);
      if (this.faceP && !this.act && d < 6)
        this.yaw = dampAngle(this.yaw, yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z), 3, dt);
    }
    if (this.mode !== 'act') {
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      if (d < 0.6 && d > 0.01 && this.mode === 'follow') {
        this.pos.x += ((this.pos.x - p.pos.x) / d) * dt * 2;
        this.pos.z += ((this.pos.z - p.pos.z) / d) * dt * 2;
      }
      W.col.resolve(this.pos, 0.28, 1.6);
      this.pos.y = damp(this.pos.y, W.col.floor(this.pos.x, this.pos.z, this.pos.y, 0.55).h, 14, dt);
    }
    this.speed = damp(this.speed, Math.hypot(this.vel.x, this.vel.z), 12, dt);
    this.ch.g.position.copy(this.pos);
    this.ch.g.rotation.y = this.yaw;
    const an = this.ch.an;
    const s = this.speed;
    if (this.act && s < 0.4) {
      if (!this.actLoop && this.actT > an.dur(this.act) * 0.97) {
        const n = this.next;
        this.act = '';
        if (n) this.play(n, true);
      }
    } else {
      if (s >= 0.4) this.act = '';
      const k = clamp(s / 0.6),
        jg = clamp((s - 1.9) / 1.1);
      an.phase += (s / (this.crouch ? 1.44 : 1.45 + 3.05 * jg)) * dt;
      if (k < 0.05) an.set('both', this.crouch ? 'crouch' : this.idle, { fade: 7 });
      else
        an.gait(
          'both',
          this.crouch
            ? [
                ['crouch', 1 - k],
                ['crouchwalk', k],
              ]
            : [
                [this.idle, 1 - k],
                [this.name === 'sarah' || this.name === 'dinah' ? 'walkf' : 'walk', k * (1 - jg)],
                ['jog', k * jg],
              ],
        );
      const st = Math.floor(an.phase * 2);
      if (st !== this.stepP && s > 0.4) {
        this.stepP = st;
        sound.play(
          'step_' +
            ({ water: 'water', wood: 'wood', dirt: 'dirt', leaf: 'leaf', grass: 'leaf' } as any)[
              W.surf(this.pos.x, this.pos.z, this.pos.y)
            ] || 'step_mud',
          { x: this.pos.x, y: 0, z: this.pos.z, v: 0.3, ref: 2 },
        );
      }
    }
    this.ch.morph('mouth', Math.max(this.gape, this.talkT > 0 ? 0.25 + 0.3 * Math.abs(Math.sin(G.time * 11) * Math.sin(G.time * 4.3)) : 0));
    this.ch.update(dt);
    void wrap;
  }
  private dim = false;
  /** someone walking beside you keeps out of the way of your eyes */
  private clear(dt: number) {
    const c = G.cam.pos,
      p = G.player.pos;
    const dx = p.x - c.x,
      dz = p.z - c.z,
      l = Math.hypot(dx, dz) || 1;
    const rx = this.pos.x - c.x,
      rz = this.pos.z - c.z;
    const along = (rx * dx + rz * dz) / l,
      side = (rx * dz - rz * dx) / l;
    const need = 1.05 + Math.max(0, along) * 0.35;
    if (l > 0.6 && along > -0.4 && along < l + 0.6 && Math.abs(side) < need) {
      const s = (side >= 0 ? 1 : -1) * dt * 2.4;
      this.pos.x += (dz / l) * s;
      this.pos.z -= (dx / l) * s;
    }
    const near = Math.hypot(rx, rz) < 0.7;
    if (near !== this.dim) {
      this.dim = near;
      this.ch.g.visible = !near;
    }
  }
  dispose() {
    this.ch.dispose();
  }
}
