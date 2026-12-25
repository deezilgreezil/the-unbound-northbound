import * as T from 'three';
import { G, later } from '../game/ctx';
import type { Player } from './player';
import { Character } from './character';
import { rayCapsule, type HitInfo } from './enemy';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { clamp, damp, dist2, rnd, turnTo, wrap, yawOf } from '../core/math';
import { diff } from '../core/settings';
import { ChainLine } from '../render/strike';
const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3();
interface Pod {
  m: T.Mesh;
  hp: number;
  alive: boolean;
  bone: string;
}
/** SILAS RUSK, THE WARDEN. Once the overseer of Harrow Hall, now grown into his own irons. Iron turns lead; the Root beneath does not. Bring him to his knees with his own weight, then break what is holding him together. */
export class Warden {
  ch: Character;
  pos = new T.Vector3();
  yaw = 0;
  vel = new T.Vector3();
  radius = 0.7;
  alive = true;
  active = false;
  isBoss = true;
  dark = true;
  kneeling = false;
  solid = true;
  phase = 1;
  pods: Pod[] = [];
  act = 'idle';
  actT = 0;
  actDur = 1;
  private marks = 0;
  cd = 2;
  speed = 0;
  private cy = 0;
  private stepP = 0;
  private stun = 0;
  exposed = 0;
  lastHint = 0;
  body = 0;
  fallen = false;
  pressed = false;
  hiddenFoe = false;
  private chargeFrom = { x: 0, z: 0 };
  hearing = 0;
  know = { x: 0, z: 0, t: 0 };
  charges = 0;
  private lamp: any;
  opt = { id: 'warden' };
  private hoistUsed = false;
  private adds = 0;
  tellT = 0;
  tellRed = false;
  private turned = 0;
  private line: ChainLine;
  private reach = 0;
  constructor(x: number, z: number, yaw: number) {
    this.ch = new Character('warden', G.scene, 1.3);
    this.pos.set(x, G.world.floorAt(x, z), z);
    this.yaw = yaw;
    this.ch.ownMats();
    const w = G.world.at.works;
    const add = (bone: string, p: number[], s: number) => {
      const m = new T.Mesh(w.geo.rootpod, (w.mat as any).clone());
      (m.material as any).emissive = new T.Color(0.8, 0.09, 0.02);
      (m.material as any).emissiveIntensity = 0.15;
      m.position.set(p[0], p[1], p[2]);
      m.scale.setScalar(s);
      m.castShadow = true;
      this.ch.an.bones[bone].add(m);
      this.pods.push({ m, hp: 175, alive: true, bone });
    };
    add('spine_003', [-0.13, 0, -0.19], 1.35);
    add('upper_arm_L', [0.05, 0.1, 0.05], 1.45);
    add('spine_002', [0.03, 0.1, 0.13], 1.35);
    this.lamp = G.world.lights.add(x, 1.5, z, 0xff8a48, 0, 9, { prio: 6, flicker: 0.15 });
    // hot from the fire, so the eye can follow it
    const hot = (w.mat as any).clone();
    hot.emissive = new T.Color(1, 0.26, 0.04);
    hot.emissiveIntensity = 1.5;
    this.line = new ChainLine(G.scene, hot, 56);
    this.line.scale = 3;
    this.ch.an.set('both', 'w_idle');
    this.place();
  }
  place() {
    this.ch.g.position.copy(this.pos);
    this.ch.g.rotation.y = this.yaw;
  }
  chest(v: T.Vector3) {
    if (this.kneeling) {
      const p = this.pods.find((q) => q.alive && this.podOpen(q));
      if (p) return p.m.getWorldPosition(v);
    }
    return this.ch.bonePos('spine_003', v);
  }
  podOpen(p: Pod) {
    return p.alive && (this.kneeling || this.phase === 3);
  }
  begin(a: string, clip: string, o: { rate?: number; loop?: boolean; fade?: number } = {}) {
    this.act = a;
    this.actT = 0;
    this.marks = 0;
    this.actDur = this.ch.an.dur(clip) / (o.rate ?? 1);
    this.ch.an.set('both', clip, { rate: o.rate ?? 1, loop: o.loop ?? false, fade: o.fade ?? 10, restart: true });
  }
  private mark(n: number, t: number) {
    if (!(this.marks & (1 << n)) && this.actT >= t) {
      this.marks |= 1 << n;
      return true;
    }
    return false;
  }
  tell(t: number, red = false) {
    this.tellT = t;
    this.tellRed = red;
    const v = new T.Vector3();
    G.player.glints.put(() => (this.alive && this.tellT > 0 ? this.ch.bonePos('hand_R', v) : null), red, 1.8, 0.4);
    bus.emit('tell', { e: this, t, red });
  }
  /** turning his chains aside costs him his balance; do it often enough and he goes down */
  opened() {
    this.tellT = 0;
    if (this.kneeling) return;
    G.stage.fx.sparks(this.pos.x + Math.sin(this.yaw) * 0.8, this.pos.y + 1.5, this.pos.z + Math.cos(this.yaw) * 0.8, 30, 0, 0.6, 0, 1.4);
    if (++this.turned >= (this.phase === 1 || this.fallen ? 2 : 3)) {
      this.turned = 0;
      this.kneel(3.6);
      return;
    }
    this.begin('flinch', 'w_flinch', { fade: 18, rate: 0.6 });
    this.say('warden_grunt', 1);
  }
  say(n: string, v = 1, gap = 0) {
    sound.play(n, { x: this.pos.x, y: 2, z: this.pos.z, v, ref: 7, gap, wet: 0.35 });
  }
  push(p: T.Vector3) {
    if (!this.solid) return;
    const dx = p.x - this.pos.x,
      dz = p.z - this.pos.z,
      d = Math.hypot(dx, dz),
      m = this.radius + 0.32;
    if (d < m && d > 1e-4) {
      p.x += (dx / d) * (m - d);
      p.z += (dz / d) * (m - d);
    }
  }
  hear() {}
  told() {}
  canTakedown() {
    return false;
  }
  meleePart(hv: boolean) {
    return this.kneeling || this.phase === 3 ? 'pod' : hv ? 'head' : 'body';
  }
  update(dt: number) {
    if (this.act !== 'lash') this.line.hide();
    if (!this.active) {
      this.ch.update(dt);
      return;
    }
    if (!this.alive) {
      this.actT += dt;
      this.ch.update(dt);
      return;
    }
    this.actT += dt;
    this.cd -= dt;
    this.tellT = Math.max(0, this.tellT - dt);
    this.exposed = Math.max(0, this.exposed - dt);
    const p = G.player,
      dx = p.pos.x - this.pos.x,
      dz = p.pos.z - this.pos.z,
      d = Math.hypot(dx, dz),
      ang = wrap(yawOf(dx, dz) - this.yaw);
    const spd = this.phase === 1 ? 1 : this.phase === 2 ? 1.08 : 1.17;
    const agg = diff().aggro;
    let want = 0,
      wx = 0,
      wz = 0;
    switch (this.act) {
      case 'idle':
      case 'walk': {
        const turn = 1.7 * spd;
        this.yaw = turnTo(this.yaw, yawOf(dx, dz), turn * dt);
        if (d > 2.3) {
          want = 1.25 * spd;
          const pth = G.world.nav.path(this.pos.x, this.pos.z, p.pos.x, p.pos.z, 1500);
          const n = pth?.[0];
          if (n) {
            const y = yawOf(n[0] - this.pos.x, n[1] - this.pos.z);
            wx = Math.sin(y);
            wz = Math.cos(y);
          } else {
            wx = dx / d;
            wz = dz / d;
          }
        }
        this.act = want ? 'walk' : 'idle';
        if (this.cd <= 0 && p.alive && G.mode === 'play' && p.act !== 'grab') {
          if (d < 2.9 && Math.abs(ang) < 0.9) {
            if (rnd.next() < 0.55) {
              this.begin('sweep', 'w_sweep', { rate: spd * 0.95 });
              this.tell(0.86 / (spd * 0.95));
            } else {
              this.begin('slam', 'w_slam', { rate: spd * 0.95 });
              this.tell(1.12 / (spd * 0.95), true);
            }
            this.say('warden_grunt', 1);
          } else if (this.phase >= 2 && d > 3 && d < 7.4 && Math.abs(ang) < 0.45 && this.lashes < 2 && rnd.next() < 0.6 && this.open(p)) {
            this.lashes++;
            this.begin('lash', 'w_lash', { rate: spd * 0.92 });
            this.tell(0.95 / (spd * 0.92));
            this.say('warden_grunt', 1);
            sound.play('chain', { x: this.pos.x, y: 1.5, z: this.pos.z, v: 1 });
          } else if (
            d > 4 &&
            Math.abs(ang) < 0.5 &&
            (d > 5.5 || rnd.next() < 0.5) &&
            G.world.col.clear(this.pos.x, 1.2 + this.pos.y, this.pos.z, p.pos.x, 1.2 + this.pos.y, p.pos.z, 'sight') !== undefined
          ) {
            this.lashes = 0;
            this.begin('wind', 'w_roar', { rate: 1.7 });
            this.tell(1.4, true);
            this.say('warden_roar', 1);
            sound.play('chain', { x: this.pos.x, y: 1.5, z: this.pos.z, v: 1 });
          } else if (d < 2.6) {
            this.begin('sweep', 'w_sweep', { rate: spd });
            this.tell(0.86 / (spd * 0.95));
          }
        }
        break;
      }
      case 'sweep': {
        if (this.actT < 0.55 / spd) this.yaw = turnTo(this.yaw, yawOf(dx, dz), 1.8 * dt);
        if (this.mark(0, 0.72 / (spd * 0.95))) {
          this.say('whoosh', 1);
          sound.play('chain', { x: this.pos.x, y: 1.5, z: this.pos.z, v: 1 });
        }
        const t = this.actT * spd * 0.95;
        if (t > 0.86 && t < 1.12 && !(this.marks & 2)) {
          const r = this.phase >= 2 ? 3.35 : 2.85;
          if (d < r && Math.abs(ang) < 1.35) {
            this.marks |= 2;
            const hp = p.hp;
            p.hit(24 * G.mercy, this.pos.x, this.pos.z, { heavy: true, bleed: 0.4, by: this });
            // one that landed is enough; the second is for a man who slipped the first
            if (p.hp < hp - 5) this.marks |= 4;
          }
          this.hitWorld(r);
        }
        // from the second chain on, the arm that went out comes back
        if (t > 1.24 && !(this.marks & 4)) {
          this.marks |= 4;
          if (d < 3.7 && rnd.next() < (this.phase >= 3 ? 0.7 : this.phase === 2 ? 0.45 : 0)) {
            this.begin('back', 'w_back', { rate: spd * 0.95, fade: 14 });
            this.tell(0.5 / (spd * 0.95));
            break;
          }
        }
        this.fin(1.45 / agg);
        break;
      }
      case 'back': {
        const t = this.actT * spd * 0.95;
        if (t < 0.36) this.yaw = turnTo(this.yaw, yawOf(dx, dz), 1.5 * dt);
        if (this.mark(0, 0.4 / (spd * 0.95))) {
          this.say('whoosh', 1);
          sound.play('chain', { x: this.pos.x, y: 1.5, z: this.pos.z, v: 1, r: 1.1 });
        }
        if (t > 0.48 && t < 0.68 && !(this.marks & 2)) {
          if (d < 3.2 && Math.abs(ang) < 1.35) {
            this.marks |= 2;
            p.hit(20 * G.mercy, this.pos.x, this.pos.z, { heavy: true, bleed: 0.3, by: this });
          }
          this.hitWorld(3.2);
        }
        this.fin(1.75 / agg);
        break;
      }
      case 'lash': {
        const r = spd * 0.92,
          t = this.actT * r;
        // he picks his line early; a step to the side beats it
        if (t < 0.7) this.yaw = turnTo(this.yaw, yawOf(dx, dz), 2.6 * dt);
        if (this.mark(0, 0.84 / r)) this.say('whoosh', 1);
        const L = 7.4;
        this.reach = t < 0.86 ? 0 : t < 0.98 ? (t - 0.86) / 0.12 : t < 1.24 ? 1 : Math.max(0, 1 - (t - 1.24) / 0.26);
        const ux = Math.sin(this.yaw),
          uz = Math.cos(this.yaw);
        if (this.mark(2, 0.96 / r)) {
          const h = G.world.col.ray(this.pos.x, this.pos.y + 1.2, this.pos.z, ux, 0, uz, L, 'solid', false);
          const far = h ? h.t : L;
          this.far = far;
          sound.play('slam', { x: this.pos.x + ux * far * 0.8, y: 0.4, z: this.pos.z + uz * far * 0.8, v: 0.7, r: 1.3 });
          sound.play('chain', { x: this.pos.x + ux * 3, y: 1, z: this.pos.z + uz * 3, v: 1, r: 0.8 });
          G.cam.shake(0.25);
          G.stage.fx.dust(this.pos.x + ux * far * 0.9, this.pos.y + 0.1, this.pos.z + uz * far * 0.9, 10, 0.12, 0.5);
          if (h?.col?.tag === 'post') G.stage.fx.splinters(this.pos.x + ux * far, this.pos.y + 1.3, this.pos.z + uz * far, 16);
          const f = dx * ux + dz * uz,
            side = Math.abs(dx * uz - dz * ux);
          if (f > 0 && f < far + 0.3 && side < 0.62) {
            const hp = p.hp;
            p.hit(16 * G.mercy, this.pos.x, this.pos.z, { heavy: true, by: this });
            // it bites and drags
            if (p.hp < hp - 4 && p.alive) {
              this.far = f;
              const k = clamp((d - 1.9) * 3.4, 0, 14);
              p.vel.x -= ux * k;
              p.vel.z -= uz * k;
              this.hooked = true;
            }
          }
        }
        if (this.actT > this.actDur * 0.86) {
          this.act = 'idle';
          this.cd = this.hooked ? 0.25 : 1.3 / agg;
          this.hooked = false;
        }
        break;
      }
      case 'slam': {
        if (this.actT < 0.75) this.yaw = turnTo(this.yaw, yawOf(dx, dz), 1.6 * dt);
        if (this.mark(0, 1.12 / (spd * 0.95))) {
          const x = this.pos.x + Math.sin(this.yaw) * 1.5,
            z = this.pos.z + Math.cos(this.yaw) * 1.5;
          sound.play('slam', { x, y: 0.2, z, v: 1, ref: 8, wet: 0.4 });
          G.cam.shake(clamp(1.1 - d / 12));
          G.input.rumble(0.9, 0.6, 260);
          G.stage.fx.dust(x, this.pos.y + 0.1, z, 18, 0.16, 0.7);
          G.stage.fx.decals.put(x, z, 0.8, 'scorch');
          const e = dist2(x, z, p.pos.x, p.pos.z);
          if (e < 1.7) p.hit(32 * G.mercy, x, z, { heavy: true, red: true, by: this });
          else if (e < 3.4) p.hit(12 * G.mercy, x, z, { heavy: true, red: true, by: this });
          G.pursuit.noise(x, z, 30, 'hit', 'world');
        }
        this.fin(1.65 / agg);
        break;
      }
      case 'wind':
        this.yaw = turnTo(this.yaw, yawOf(dx, dz), 2.4 * dt);
        if (this.actT > this.actDur * 0.82) {
          this.begin('charge', 'w_charge', { loop: true, fade: 14 });
          this.cy = this.yaw;
          this.chargeFrom = { x: this.pos.x, z: this.pos.z };
          this.charges++;
        }
        break;
      case 'charge': {
        const s = 6.6 * spd;
        if (this.actT < 0.35) this.cy = turnTo(this.cy, yawOf(dx, dz), 0.9 * dt);
        this.yaw = this.cy;
        wx = Math.sin(this.cy);
        wz = Math.cos(this.cy);
        want = s;
        const nx = this.pos.x + wx * 0.95,
          nz = this.pos.z + wz * 0.95;
        if (d < 1.35 && Math.abs(ang) < 1 && !(this.marks & 1)) {
          this.marks |= 1;
          p.hit(30 * G.mercy, this.pos.x, this.pos.z, { heavy: true, bleed: 0.5, red: true, by: this });
        }
        const h = G.world.col.ray(this.pos.x, this.pos.y + 1.1, this.pos.z, wx, 0, wz, 1.05, 'solid', false);
        void nx;
        void nz;
        if (h?.col) {
          this.crash(h.col);
          break;
        }
        if (this.actT > 2.3 || dist2(this.chargeFrom.x, this.chargeFrom.z, this.pos.x, this.pos.z) > 15) {
          this.act = 'idle';
          this.cd = 1.2 / agg;
        }
        break;
      }
      case 'kneelin':
        if (this.actT > this.actDur * 0.95) {
          this.act = 'kneel';
          this.actT = 0;
          this.ch.an.set('both', 'w_kneel', { fade: 12 });
        }
        break;
      case 'kneel':
        this.stun -= dt;
        if (this.stun <= 0 && !this.pressed) this.rise();
        break;
      case 'kneelout':
        if (this.actT > this.actDur * 0.95) {
          this.act = 'idle';
          this.cd = 0.8;
        }
        break;
      case 'tear':
        if (this.mark(0, 0.5)) {
          this.say('warden_roar', 1);
          sound.play('chain', { v: 1 });
          G.cam.shake(0.7);
        }
        if (this.mark(1, 1.1)) {
          G.stage.fx.sparks(this.pos.x, this.pos.y + 1.6, this.pos.z, 30, 0, 0.4, 0, 1.6);
          sound.play('iron', { v: 1 });
        }
        if (this.actT > this.actDur * 0.96) {
          this.act = 'idle';
          this.cd = 0.7;
        }
        break;
      case 'flinch':
        if (this.actT > this.actDur * 0.9) {
          this.act = 'idle';
          this.cd = Math.min(this.cd, 0.6);
        }
        break;
      case 'roar':
        if (this.actT > this.actDur * 0.95) {
          this.act = 'idle';
          this.cd = 0.6;
        }
        break;
    }
    this.vel.x = damp(this.vel.x, wx * want, this.act === 'charge' ? 7 : 6, dt);
    this.vel.z = damp(this.vel.z, wz * want, this.act === 'charge' ? 7 : 6, dt);
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    G.world.col.resolve(this.pos, this.radius, 2);
    this.pos.y = damp(this.pos.y, G.world.col.floor(this.pos.x, this.pos.z, this.pos.y, 0.5).h, 14, dt);
    if (this.act === 'kneel' && this.fallen && this.actT < dt * 1.5) bus.emit('kneel', this);
    this.speed = damp(this.speed, Math.hypot(this.vel.x, this.vel.z), 12, dt);
    this.place();
    if (this.act === 'walk' || this.act === 'idle') {
      const k = clamp(this.speed / 0.6);
      this.ch.an.phase += (this.speed / 1.4) * dt;
      if (k < 0.05) this.ch.an.set('both', 'w_idle', { fade: 6 });
      else
        this.ch.an.gait('both', [
          ['w_idle', 1 - k],
          ['w_walk', k],
        ]);
      this.foot(Math.floor(this.ch.an.phase * 2), 0.5);
    } else if (this.act === 'charge') this.foot(Math.floor((this.actT / 1.014) * 2), 1);
    this.ch.update(dt);
    this.throwLine();
    const pulse = 0.5 + 0.5 * Math.sin(G.time * (this.kneeling ? 9 : 3));
    for (const q of this.pods)
      if (q.alive) (q.m.material as any).emissiveIntensity = this.podOpen(q) ? 1.4 + pulse * 2.4 : 0.12 + 0.1 * pulse;
    this.lamp.on = true;
    // the fire finds him wherever he stands, so he is never lost against the boards
    const cx = G.stage.cam.position.x - this.pos.x,
      cz = G.stage.cam.position.z - this.pos.z,
      cl = Math.hypot(cx, cz) || 1;
    this.lamp.power = this.kneeling ? 8 + 5 * pulse : this.phase === 3 ? 7 : 5.5;
    this.lamp.x = this.pos.x + (cx / cl) * 1.5 + (cz / cl) * 0.9;
    this.lamp.y = this.pos.y + 2.5;
    this.lamp.z = this.pos.z + (cz / cl) * 1.5 - (cx / cl) * 0.9;
    if (this.phase === 3 && Math.random() < dt * 20)
      G.stage.fx.embers(this.pos.x, this.pos.y + rnd.range(0.8, 2), this.pos.z, 0.35);
    this.environment(dt);
  }
  private foot(s: number, v: number) {
    if (s === this.stepP) return;
    this.stepP = s;
    const d = dist2(this.pos.x, this.pos.z, G.player.pos.x, G.player.pos.z);
    sound.play('slam', { x: this.pos.x, y: 0, z: this.pos.z, v: v * 0.5, r: 1.5, ref: 5 });
    sound.play('chain', { x: this.pos.x, y: 1, z: this.pos.z, v: 0.4 * v });
    if (d < 9) G.cam.shake(0.1 * v * (1 - d / 9));
  }
  private lashes = 0;
  private far = 7;
  private hooked = false;
  private open(p: Player) {
    const x = p.pos.x - this.pos.x,
      z = p.pos.z - this.pos.z,
      l = Math.hypot(x, z) || 1;
    return !G.world.col.ray(this.pos.x, this.pos.y + 1.2, this.pos.z, x / l, 0, z / l, l - 0.4, 'solid', false);
  }
  /** the long chain, thrown from the right hand */
  private throwLine() {
    if (this.act !== 'lash' || this.reach <= 0.02) return this.line.hide();
    const a = this.ch.bonePos('hand_R', A),
      l = this.far * this.reach;
    B.set(this.pos.x + Math.sin(this.yaw) * l, this.pos.y + 0.35 + 0.8 * (1 - this.reach), this.pos.z + Math.cos(this.yaw) * l);
    this.line.set(a, B, null, 0.1 + 0.25 * (1 - this.reach));
  }
  private fin(cd: number) {
    if (this.actT > this.actDur * 0.94) {
      this.act = 'idle';
      this.cd = cd;
    }
  }
  private hitWorld(r: number) {
    if (this.marks & 8) return;
    this.marks |= 8;
    for (const q of G.world.ref.posts)
      if (dist2(q.x, q.z, this.pos.x, this.pos.z) < r) {
        G.stage.fx.splinters(q.x, this.pos.y + 1.4, q.z, 14);
        sound.play('wood', { x: q.x, y: 1.4, z: q.z, v: 1 });
      }
  }
  private crash(c: any) {
    this.vel.set(0, 0, 0);
    G.cam.shake(0.8);
    G.input.rumble(1, 1, 300);
    const x = this.pos.x + Math.sin(this.cy) * 0.9,
      z = this.pos.z + Math.cos(this.cy) * 0.9;
    sound.play('crash', { x, y: 1.4, z, v: 1, ref: 8, wet: 0.4 });
    G.stage.fx.splinters(x, this.pos.y + 1.5, z, 26);
    G.stage.fx.dust(x, this.pos.y + 3, z, 14, 0.2, 0.6);
    bus.emit('bosscrash', c);
    this.kneel(c.tag === 'post' ? 6.2 : 4.4);
  }
  /** brought down: the armour gapes and the pods show */
  kneel(t: number) {
    if (this.act === 'kneel' || this.act === 'kneelin') {
      this.stun = Math.max(this.stun, t);
      return;
    }
    this.kneeling = true;
    this.stun = t;
    this.say('warden_hurt', 1);
    this.begin('kneelin', 'w_kneel_in', { fade: 16 });
    bus.emit('bossdown', this);
  }
  rise() {
    this.kneeling = false;
    this.begin('kneelout', 'w_kneel_out');
    this.say('warden_grunt', 1);
  }
  shoved() {}
  /** nothing left to hold him up: on his knees, he can be ended by hand */
  get beaten() {
    return this.fallen && this.act === 'kneel';
  }
  locked = 0;
  hold(clip: string) {
    this.act = 'held';
    this.actT = 0;
    this.tellT = 0;
    this.solid = false;
    this.vel.set(0, 0, 0);
    this.ch.an.set('both', clip, { loop: false, fade: 14, restart: true });
  }
  finish() {
    this.end(false, true);
  }
  rayHit(o: T.Vector3, d: T.Vector3, max: number) {
    const dx = this.pos.x - o.x,
      dz = this.pos.z - o.z,
      L = Math.hypot(d.x, d.z) || 1e-6;
    if (Math.abs(dx * d.z - dz * d.x) / L > 1.9) return null;
    this.ch.g.updateMatrixWorld();
    const c = this.ch;
    let b: any = null;
    const t = (n: number, part: string, pod?: any) => {
      if (n >= 0 && n < max && (!b || n - (pod ? 0.35 : 0) < b.t)) b = { t: n, part, pod };
    };
    t(rayCapsule(o, d, c.bonePos('hips', A), c.bonePos('neck', B), 0.34), 'body');
    c.bonePos('head', A);
    B.copy(A);
    B.y += 0.12;
    t(rayCapsule(o, d, A, B, 0.2), 'head');
    for (const s of ['L', 'R']) {
      t(rayCapsule(o, d, c.bonePos('thigh_' + s, A), c.bonePos('foot_' + s, B), 0.17), 'legs');
      t(rayCapsule(o, d, c.bonePos('upper_arm_' + s, A), c.bonePos('hand_' + s, B), 0.15), 'body');
    }
    for (const p of this.pods)
      if (this.podOpen(p)) {
        p.m.getWorldPosition(C);
        t(rayCapsule(o, d, C, C.clone().add(new T.Vector3(0, 0.01, 0)), 0.24), 'pod', p);
      }
    return b;
  }
  hit(h: HitInfo) {
    if (!this.alive || !this.active || this.act === 'held') return;
    let pod: Pod | undefined = h.pod;
    if (h.kind === 'melee' && (this.kneeling || this.phase === 3)) pod = this.pods.find((q) => this.podOpen(q));
    const fx = G.stage.fx;
    if (pod && this.podOpen(pod)) {
      const dm = h.kind === 'melee' ? h.dmg * 1.15 : h.dmg * 1.25;
      pod.hp -= (dm * (this.kneeling ? 1 : 0.6)) / diff().enemyHp;
      fx.blood(h.x, h.y, h.z, h.dx, h.dz, 18, true);
      fx.sparks(h.x, h.y, h.z, 6);
      sound.play('splat', { x: h.x, y: h.y, z: h.z, v: 1 });
      this.say('warden_hurt', 0.8, 0.5);
      if (this.kneeling) pod.m.scale.multiplyScalar(0.97);
      bus.emit('podhit', pod.hp);
      if (pod.hp <= 0) this.burst(pod);
      return;
    }
    fx.sparks(h.x, h.y, h.z, h.kind === 'melee' ? 14 : 5, -h.dx, 0.3, -h.dz);
    sound.play(h.kind === 'melee' ? 'clang' : 'iron', { x: h.x, y: h.y, z: h.z, v: 0.9 });
    this.body += h.dmg * (this.phase === 3 ? 0.6 : 0.14);
    if (G.time - this.lastHint > 9 && this.phase === 1) {
      this.lastHint = G.time;
      bus.emit('bossarmor');
    }
    if (this.body > 120 && this.act !== 'charge' && this.act !== 'wind' && !this.kneeling) {
      this.body = 0;
      this.begin('flinch', 'w_flinch', { fade: 18 });
      this.say('warden_grunt', 1);
    }
    if (this.phase === 3 && this.fallen) {
      this.last += h.dmg * 0.6;
      if (this.last > 150 && !this.kneeling) {
        this.last = 60;
        this.kneel(5.5);
      }
    }
  }
  last = 0;
  private burst(p: Pod) {
    p.alive = false;
    p.m.visible = false;
    p.m.getWorldPosition(A);
    G.stage.fx.blood(A.x, A.y, A.z, 0, 0, 40, true);
    G.stage.fx.embers(A.x, A.y, A.z, 0.4, 26);
    sound.play('splat', { v: 1 });
    this.say('warden_roar', 1);
    G.cam.shake(0.8);
    G.hitstop = 0.12;
    const left = this.pods.filter((q) => q.alive).length;
    this.kneeling = false;
    bus.emit('podburst', left);
    if (left === 2) {
      this.phase = 2;
      this.begin('tear', 'w_tear');
    } else if (left === 1) {
      this.phase = 3;
      this.begin('tear', 'w_tear', { rate: 1.1 });
    } else {
      this.fallen = true;
      this.begin('roar', 'w_roar');
    }
    bus.emit('bossphase', left === 0 ? 4 : this.phase);
  }
  private environment(dt: number) {
    void dt;
    if (this.phase === 2 && this.adds === 0 && this.actT > 1.5) {
      this.adds = 1;
      bus.emit('bossadds');
    }
  }
  /** the hanging bale comes down */
  bale(x: number, z: number) {
    if (this.hoistUsed) return;
    this.hoistUsed = true;
    if (dist2(x, z, this.pos.x, this.pos.z) < 2.3) {
      this.pods.find((q) => q.alive && this.podOpen(q));
      this.kneel(8);
      const p = this.pods.find((q) => q.alive);
      if (p) p.hp -= 70;
      bus.emit('balehit', true);
    } else bus.emit('balehit', false);
  }
  /** and the cotton press finishes it */
  crush() {
    if (!this.fallen) {
      this.kneel(6.5);
      const p = this.pods.find((q) => q.alive);
      if (p) p.hp = Math.min(p.hp, 70);
      return false;
    }
    this.end(true);
    return true;
  }
  end(press: boolean, byHand = false) {
    if (!this.alive) return;
    this.alive = false;
    this.kneeling = false;
    this.pressed = press;
    this.vel.set(0, 0, 0);
    if (byHand) this.act = 'dead';
    else this.begin('dead', 'w_death');
    this.say('warden_roar', 1);
    G.stats.kills++;
    later(() => {
      sound.play('slam', { v: 1 });
      G.cam.shake(0.9);
    }, 1500);
    this.lamp.on = false;
    bus.emit('bossdead', { press });
  }
  dispose() {
    this.line.mesh.removeFromParent();
    this.ch.dispose();
    G.world.lights.remove(this.lamp);
  }
}
