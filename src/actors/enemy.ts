import { clearWall } from './lay';
import * as T from 'three';
import { G, later } from '../game/ctx';
import { Character, pickHead, type CastName } from './character';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { diff } from '../core/settings';
import { clamp, damp, dampAngle, dist2, rnd, turnTo, wrap, yawOf } from '../core/math';
import { RANK, type Alert, type Track } from '../game/pursuit';
import { WATER } from '../world/terrain';
import { spineTwist } from './pose';
import type { Player } from './player';
import { GAP, type React } from '../game/moves';
import { settings } from '../core/settings';
export interface HitInfo {
  dmg: number;
  part: string;
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  stagger: number;
  kind: 'melee' | 'shot' | 'fire' | 'world';
  heavy: boolean;
  weapon: string;
  pod?: any;
  react?: React;
  lift?: number;
  move?: string;
}
const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3();
/** closest approach of a ray to a segment; returns ray distance or -1 */
export function rayCapsule(o: T.Vector3, d: T.Vector3, a: T.Vector3, b: T.Vector3, r: number) {
  const ux = b.x - a.x,
    uy = b.y - a.y,
    uz = b.z - a.z;
  const wx = o.x - a.x,
    wy = o.y - a.y,
    wz = o.z - a.z;
  const bb = ux * d.x + uy * d.y + uz * d.z,
    c = ux * ux + uy * uy + uz * uz,
    dd = d.x * wx + d.y * wy + d.z * wz,
    e = ux * wx + uy * wy + uz * wz,
    D = c - bb * bb;
  let s = c > 1e-9 && D > 1e-9 ? clamp((e - bb * dd) / D) : 0;
  let t = s * bb - dd;
  if (t < 0) t = 0;
  s = c > 1e-9 ? clamp((e + t * bb) / c) : 0;
  const x = wx + d.x * t - ux * s,
    y = wy + d.y * t - uy * s,
    z = wz + d.z * t - uz * s;
  return x * x + y * y + z * z < r * r ? t : -1;
}
export interface EnemyOpt {
  id: string;
  x: number;
  z: number;
  yaw?: number;
  route?: number[][];
  still?: boolean;
  dormant?: boolean;
  armored?: boolean;
  sleep?: boolean;
}
/** what each bare-handed blow does to the man it lands on */
const FELT = { jab: 'fr_jab', cross: 'fr_cross', back: 'fr_cross', drive_in: 'fr_cross', hook: 'fr_hook', elbow: 'fr_hook', over: 'fr_hook', body: 'fr_gut', knee: 'fr_gut', upper: 'fr_up' };
/** Shared mind: perception feeds an awareness meter, the meter walks a seven-state ladder, and each kind decides what to do on each rung. */
export abstract class Enemy {
  ch: Character;
  pos = new T.Vector3();
  yaw = 0;
  vel = new T.Vector3();
  hp = 80;
  maxHp = 80;
  alive = true;
  alert: Alert = 'unaware';
  aware = 0;
  know = { x: 0, z: 0, t: -99 };
  radius = 0.35;
  solid = true;
  isBoss = false;
  dark = false;
  kneeling = false;
  locked = 0;
  act = 'none';
  actT = 0;
  actDur = 1;
  poise = 100;
  private path: number[][] = [];
  private pathT = 0;
  protected goal = { x: 0, z: 0 };
  speed = 0;
  stepP = 0;
  routeI = 0;
  waitT = 0;
  searchN = 0;
  stateT = 0;
  cd = 0;
  lastTrack = -1;
  home = { x: 0, z: 0, yaw: 0 };
  sight = 17;
  fov = 1.0;
  hearing = 1;
  seen = false;
  visT = 0;
  hiddenFoe = false;
  stuckT = 0;
  id: string;
  opt: EnemyOpt;
  look = 0;
  private lx = 0;
  private lz = 0;
  onFire = 0;
  deadT = 0;
  private sunk = 0;
  gone = false;
  marks = 0;
  /** off the ground: height and rise */
  air: { y: number; vy: number; spin: number; n: number; spiked?: boolean } | null = null;
  private flung = false;
  weakDone = false;
  private thrown = -99;
  /** seconds until the blow it has begun will land; the pad and the touch buttons read it */
  tellT = 0;
  tellRed = false;
  strides: Record<string, number> = {};
  private far = 0;
  private acc = 0;
  constructor(cast: CastName, o: EnemyOpt, scale = 1) {
    this.opt = o;
    this.id = o.id;
    this.ch = new Character(pickHead(cast, G.enemies.filter((e) => !(e as any).gone).map((e) => e.ch.name), o.id), G.scene, scale);
    this.pos.set(o.x, G.world.floorAt(o.x, o.z), o.z);
    this.yaw = o.yaw ?? rnd.range(-3, 3);
    this.home = { x: o.x, z: o.z, yaw: this.yaw };
    this.ch.g.position.copy(this.pos);
  }
  /** something it has been set to do. While this answers true it thinks of nothing else */
  job: ((dt: number) => boolean) | null = null;
  struckT = -99;
  abstract think(dt: number): void;
  abstract animate(dt: number): void;
  name = 'enemy';
  chest(v: T.Vector3) {
    return this.ch.bonePos('spine_003', v);
  }
  setAlert(a: Alert) {
    if (a === this.alert) return;
    const was = this.alert;
    this.alert = a;
    this.stateT = 0;
    if (RANK[a] >= 5 && RANK[was] < 5) {
      G.stats.alerts++;
      bus.emit('spotted', this);
    }
    bus.emit('alert', { e: this, a, was });
    this.onAlert(a, was);
  }
  onAlert(_a: Alert, _w: Alert) {}
  hear(x: number, z: number, l: number, kind: string, by: string) {
    if (!this.alive || this.opt.dormant || this.act === 'dead') return;
    l *= this.hearing;
    const was = RANK[this.alert],
      say = () => {
        if (RANK[this.alert] <= was) return;
        const p = G.player,
          f = kind === 'step' ? G.world.surf(p.pos.x, p.pos.z, p.pos.y) : '';
        G.pursuit.tellWhy(
          kind === 'step'
            ? p.speed > 4
              ? 'Heard you running'
              : f === 'wood'
                ? 'Heard you on the boards'
                : f === 'water'
                  ? 'Heard you in the water'
                  : f === 'leaf'
                    ? 'Heard you in the leaves'
                    : 'Heard your footsteps'
            : ({ iron: 'Heard the iron', stone: 'Heard the stone', shot: 'Heard the shot', door: 'Heard a door', bell: 'Heard the bell', bird: 'Birds went up', hit: 'Heard a blow' } as Record<string, string>)[kind] || 'Heard something',
        );
      };
    if (kind === 'stone' && RANK[this.alert] < 5) {
      // once he goes and looks. Twice he looks harder. After that he asks himself who is throwing
      if (G.time - this.fooledT > 40) this.fooled = 0;
      this.fooled++;
      this.fooledT = G.time;
      this.aware = Math.max(this.aware, 0.45);
      if (this.cunning > 0 && this.fooled > 2) this.interest(G.player.pos.x + rnd.range(-4, 4), G.player.pos.z + rnd.range(-4, 4), 'searching');
      else this.interest(x + rnd.range(-0.8, 0.8), z + rnd.range(-0.8, 0.8), 'investigating');
      say();
      return;
    }
    if (kind === 'iron' && RANK[this.alert] < 5) {
      this.aware = Math.max(this.aware, 0.55);
      this.interest(x + rnd.range(-1, 1), z + rnd.range(-1, 1), 'investigating');
      say();
      return;
    }
    this.aware = Math.min(1.2, this.aware + l * (kind === 'shot' ? 1.4 : kind === 'step' ? 0.34 : 0.7));
    if (RANK[this.alert] >= 5) {
      this.know = { x, z, t: G.time };
      return;
    }
    if (this.aware > 0.75 || kind === 'shot' || kind === 'bell')
      this.interest(x + rnd.range(-2, 2), z + rnd.range(-2, 2), kind === 'shot' ? 'searching' : 'investigating');
    else if (this.aware > 0.3) {
      this.know = { x, z, t: G.time };
      if (RANK[this.alert] < 2) this.setAlert('suspicious');
    }
    if (by === 'player' || kind === 'bird') say();
  }
  private fooled = 0;
  private fooledT = -99;
  interest(x: number, z: number, a: Alert) {
    this.know = { x, z, t: G.time };
    if (RANK[a] > RANK[this.alert] || this.alert === 'recovering') this.setAlert(a);
    this.goal = { x, z };
    this.path = [];
  }
  told(x: number, z: number) {
    if (this.opt.dormant || !this.alive) return;
    if (RANK[this.alert] < 5) {
      this.interest(x + rnd.range(-2, 2), z + rnd.range(-2, 2), 'searching');
      this.aware = Math.max(this.aware, 0.7);
    }
  }
  /** eyes: distance, cone, light, crouch, cover and walls */
  perceive(dt: number) {
    const p = G.player;
    const dx = p.pos.x - this.pos.x,
      dz = p.pos.z - this.pos.z,
      d = Math.hypot(dx, dz);
    this.seen = false;
    const engaged = RANK[this.alert] >= 5;
    if (!p.alive || G.mode !== 'play') return;
    const v = G.pursuit.exposure;
    const range = this.sight * diff().sense * (engaged ? 1.5 : 0.35 + 0.95 * v) * (1 - 0.18 * G.pursuit.rainK()) * (engaged ? 1 : p.lying ? 0.13 : 1 - 0.42 * p.mud);
    if (d < range || d < (p.lying && !engaged ? 0.75 : 1.6)) {
      const a = Math.abs(wrap(yawOf(dx, dz) - this.yaw - this.look));
      if (a < this.fov * (engaged ? 1.6 : 1) || d < (p.lying && !engaged ? 0.7 : p.crouching ? 0.9 : 1.7)) {
        const eye = this.pos.y + 1.6,
          ty = p.pos.y + (p.crouching ? 0.85 : 1.45);
        if (G.world.col.clear(this.pos.x, eye, this.pos.z, p.pos.x, ty, p.pos.z)) {
          const near = 1 - d / Math.max(range, 1.7);
          const rate = engaged ? 9 : (0.35 + 2.6 * near * near) * (0.35 + v) * (a < 0.45 ? 1.25 : 0.7) * diff().aggro;
          this.aware = Math.min(1.2, this.aware + rate * dt);
          if (this.aware > 0.35) this.seen = true;
          if (this.aware >= 1 || engaged) {
            this.know = { x: p.pos.x, z: p.pos.z, t: G.time };
            G.pursuit.lastSeen = { x: p.pos.x, z: p.pos.z, t: G.time };
            if (!engaged) {
              G.pursuit.tellWhy(G.pursuit.plain());
              this.setAlert('hunting');
              this.shout();
            }
          } else if (this.aware > 0.4 && RANK[this.alert] < 2) {
            this.know = { x: p.pos.x, z: p.pos.z, t: G.time };
            G.pursuit.tellWhy(G.pursuit.plain());
            this.setAlert('suspicious');
          }
        }
      }
    }
    // the corner of the eye: no face, no shape, only that something moved. Enough to turn a head, never to name him
    if (!this.seen && !engaged && d < range * 0.62 && p.speed > (p.crouching ? 1.2 : 0.8) && !p.lying) {
      const a = Math.abs(wrap(yawOf(dx, dz) - this.yaw - this.look));
      if (a >= this.fov && a < this.fov * 1.65 && this.aware < 0.62 && G.world.col.clear(this.pos.x, this.pos.y + 1.6, this.pos.z, p.pos.x, p.pos.y + (p.crouching ? 0.85 : 1.45), p.pos.z)) {
        this.aware = Math.min(0.62, this.aware + dt * (0.11 + (0.4 + 0.25 * p.speed) * v * (1 - d / Math.max(1, range * 0.62))) * diff().aggro);
        if (this.aware > 0.4 && RANK[this.alert] < 2) {
          this.know = { x: p.pos.x, z: p.pos.z, t: G.time };
          G.pursuit.tellWhy('Caught you moving, off to one side');
          this.setAlert('suspicious');
        }
      }
    }
    if (!this.seen) this.aware = Math.max(0, this.aware - dt * (engaged ? 0.05 : 0.11));
  }
  /** things out of place: an open door, a body */
  notice() {
    if (RANK[this.alert] >= 3) return;
    for (const d of G.pursuit.disturbed) {
      if (
        dist2(d.x, d.z, this.pos.x, this.pos.z) < 9 &&
        Math.abs(wrap(yawOf(d.x - this.pos.x, d.z - this.pos.z) - this.yaw)) < 0.9 &&
        G.world.col.clear(this.pos.x, this.pos.y + 1.6, this.pos.z, d.x, G.world.H(d.x, d.z) + 1.0, d.z)
      ) {
        G.pursuit.disturbed.splice(G.pursuit.disturbed.indexOf(d), 1);
        this.aware = Math.max(this.aware, 0.6);
        this.interest(d.x, d.z, 'investigating');
        bus.emit('noticed', { e: this, d });
        G.pursuit.tellWhy(d.body ? 'Found a body' : 'Found a door open');
        if (d.body) this.foundBody(d.x, d.z);
        return;
      }
    }
  }
  shout() {}
  /** what each of them makes of one of their own on the ground */
  foundBody(_x: number, _z: number) {}
  /** looks where a man could be, and not only where he was */
  cunning = 0;
  moveTo(x: number, z: number, sp: number, dt: number, stop = 0.4): boolean {
    const W = G.world;
    const d = dist2(x, z, this.pos.x, this.pos.z);
    if (d < stop) {
      this.brake(dt);
      return true;
    }
    this.pathT -= dt;
    const n = this.path[this.path.length - 1];
    if (!this.path.length || (this.pathT <= 0 && n && dist2(n[0], n[1], x, z) > 0.8)) {
      this.path = W.nav.path(this.pos.x, this.pos.z, x, z) || [];
      this.pathT = 0.35 + rnd.next() * 0.35 + Math.min(1, d / 40);
      if (!this.path.length) {
        this.brake(dt);
        return d < 2.5;
      }
    }
    while (this.path.length > 1 && dist2(this.path[0][0], this.path[0][1], this.pos.x, this.pos.z) < 0.5) this.path.shift();
    let [tx, tz] = this.path[0];
    if (this.path.length === 1 && dist2(tx, tz, this.pos.x, this.pos.z) < 0.35) {
      this.path = [];
      this.brake(dt);
      return true;
    }
    const dx = tx - this.pos.x,
      dz = tz - this.pos.z,
      l = Math.hypot(dx, dz) || 1;
    const want = yawOf(dx, dz);
    this.yaw = dampAngle(this.yaw, want, sp > 2.5 ? 8 : 5, dt);
    const k = clamp(Math.cos(wrap(want - this.yaw)), 0.15, 1) * (this.pos.y < WATER ? 0.6 : 1);
    this.vel.x = damp(this.vel.x, (dx / l) * sp * k, 8, dt);
    this.vel.z = damp(this.vel.z, (dz / l) * sp * k, 8, dt); // unstick
    if (dist2(this.lx, this.lz, this.pos.x, this.pos.z) > 0.3) {
      this.lx = this.pos.x;
      this.lz = this.pos.z;
      this.stuckT = 0;
    } else {
      this.stuckT += dt;
      if (this.stuckT > 1.4) {
        this.stuckT = 0;
        this.path = [];
        const a = rnd.range(0, 6.28);
        this.vel.x += Math.sin(a) * 2;
        this.vel.z += Math.cos(a) * 2;
      }
    }
    return false;
  }
  brake(dt: number) {
    this.vel.x = damp(this.vel.x, 0, 10, dt);
    this.vel.z = damp(this.vel.z, 0, 10, dt);
  }
  face(x: number, z: number, k: number, dt: number) {
    this.yaw = turnTo(this.yaw, yawOf(x - this.pos.x, z - this.pos.z), k * dt);
  }
  begin(act: string, clip: string, o: { rate?: number; fade?: number; loop?: boolean } = {}) {
    this.act = act;
    this.actT = 0;
    this.marks = 0;
    this.actDur = this.ch.an.dur(clip) / (o.rate ?? 1);
    this.ch.an.set('both', clip, { rate: o.rate ?? 1, loop: o.loop ?? false, fade: o.fade ?? 13, restart: true });
  }
  mark(n: number, at: number) {
    if (!(this.marks & (1 << n)) && this.actT >= at) {
      this.marks |= 1 << n;
      return true;
    }
    return false;
  }
  update(dt: number) {
    this.far = dist2(this.pos.x, this.pos.z, G.player.pos.x, G.player.pos.z);
    if (this.freed) {
      if (this.far > 40) return;
      this.actT += dt;
      if (this.actT > 1.6 && !(this.marks & 512)) {
        this.marks |= 512;
        this.ch.an.set('both', 'kneel_talk', { loop: true, fade: 5 });
      }
      // whoever the Root let go of has his own face again
      const dr = this.ch.drawn;
      if (dr && dr.turn.value > 0) dr.turn.value = Math.max(0, dr.turn.value - dt * 0.42);
      this.pos.y = damp(this.pos.y, G.world.col.floor(this.pos.x, this.pos.z, this.pos.y, 0.55).h, 14, dt);
      this.ch.g.position.copy(this.pos);
      this.ch.g.rotation.set(0, this.yaw, 0);
      this.ch.update(dt);
      return;
    }
    if (!this.alive) {
      this.deadT += dt;
      if (this.deadT < 4.5) {
        this.ch.update(dt);
        if (this.deadT > 0.3 && this.deadT < 3.5 && !this.ride) {
          const q = clearWall(this.ch.an, (x, y, z, dx, dz, l) => G.world.col.ray(x, y, z, dx, 0, dz, l, 'solid', false)?.t ?? 9, this.pos, A),
            k = Math.min(1, dt * 7),
            go = (x: number, z: number) => !G.world.col.blocked(x, z, this.pos.y, 0.14, 0.5) && (this.pos.set(x, this.pos.y, z), true),
            x = this.pos.x + q.x * k,
            z = this.pos.z + q.z * k;
          if (q.x || q.z) go(x, z) || go(x, this.pos.z) || go(this.pos.x, z);
        }
        if (this.deadT < 3.5) {
          this.pos.y = damp(this.pos.y, G.world.col.floor(this.pos.x, this.pos.z, this.pos.y, 0.55).h, 14, dt);
          this.sunk = Math.min(0.2, this.sunk + this.ch.air * Math.min(1, dt * 5));
          this.ch.g.position.copy(this.ride || this.pos);
          if (!this.ride) this.ch.g.position.y -= this.sunk;
          this.ch.g.rotation.set(0, this.yaw, 0);
        }
      }
      if (this.onFire > 0) {
        this.onFire -= dt;
        const b = this.ch.bonePos('spine_003', A);
        if (Math.random() < dt * 22) G.stage.fx.embers(b.x, b.y, b.z, 0.3);
      }
      this.afterDeath(dt);
      return;
    } // distant minds tick slowly
    if (this.far > 48 && RANK[this.alert] < 4) {
      this.acc += dt;
      if (this.acc < 0.12) return;
      dt = Math.min(0.2, this.acc);
      this.acc = 0;
    }
    this.stateT += dt;
    this.actT += dt;
    this.cd = Math.max(0, this.cd - dt);
    this.locked = Math.max(0, this.locked - dt);
    this.tellT = Math.max(0, this.tellT - dt);
    if (!this.opt.dormant) {
      this.perceive(dt);
      this.notice();
    }
    if (this.poise < 100) this.poise = Math.min(100, this.poise + dt * 16);
    if (this.onFire > 0) {
      this.onFire -= dt;
      this.hp -= 14 * dt;
      if (Math.random() < dt * 14) G.stage.fx.embers(this.pos.x, this.pos.y + rnd.range(0.3, 1.5), this.pos.z, 0.25);
      if (this.hp <= 0) {
        this.die({ part: 'fire', kind: 'fire' } as any);
        return;
      }
    }
    if (!(this.job && (this.act === 'none' || this.act === 'pound') && this.job(dt))) {
      if (this.act === 'pound') this.act = 'none';
      this.think(dt);
    }
    this.integrate(dt);
    this.animate(dt);
  }
  integrate(dt: number) {
    const W = G.world.col;
    if (this.act === 'held') {
      this.pos.y = damp(this.pos.y, W.floor(this.pos.x, this.pos.z, this.pos.y, 0.55).h, 14, dt);
      this.ch.g.position.copy(this.ride || this.pos);
      this.ch.g.rotation.set(0, this.yaw, 0);
      this.speed = 0;
      return;
    }
    if (this.act !== 'grabhold') {
      const ox = this.pos.x,
        oz = this.pos.z,
        sp = Math.hypot(this.vel.x, this.vel.z);
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      for (const e of G.enemies)
        if (e !== this && e.alive && e.solid) {
          const dx = this.pos.x - e.pos.x,
            dz = this.pos.z - e.pos.z,
            d = Math.hypot(dx, dz),
            m = this.radius + e.radius + 0.12;
          if (d < m && d > 1e-4) {
            const k = ((m - d) / d) * 0.4;
            this.pos.x += dx * k;
            this.pos.z += dz * k;
          }
        }
      const c = W.resolve(this.pos, this.radius, 1.6);
      if ((this.air || this.flung) && sp > 2.6 && dt > 0) {
        const got = ((this.pos.x - ox) * this.vel.x + (this.pos.z - oz) * this.vel.z) / (sp * sp * dt);
        if (got < 0.45 && c) this.splat(sp);
      }
    }
    const f = W.floor(this.pos.x, this.pos.z, this.pos.y, 0.55);
    this.pos.y = Math.abs(f.h - this.pos.y) < 0.8 ? damp(this.pos.y, f.h, 14, dt) : f.h;
    this.speed = damp(this.speed, Math.hypot(this.vel.x, this.vel.z), 12, dt);
    if (this.air) {
      const a = this.air;
      a.vy -= (a.vy < 1 && a.n && !a.spiked ? 9 : 16) * dt;
      a.y += a.vy * dt;
      this.pos.y = f.h + Math.max(0, a.y);
      if (a.y <= 0 && a.vy < 0) this.land();
    }
    this.ch.g.position.copy(this.pos);
    this.ch.g.rotation.set(0, this.yaw, 0);
  }
  /** walk/run gait locked to distance covered */
  gaits(
    dt: number,
    idle: string,
    walk: string,
    sw: number,
    run: string,
    sr: number,
    runAt: number,
    layer: 'lo' | 'both' = 'both',
  ) {
    const s = this.speed;
    const wk = clamp(s / 0.5),
      rn = clamp((s - runAt * 0.75) / (runAt * 0.4));
    this.ch.an.phase += (s / (sw + (sr - sw) * rn)) * dt;
    if (wk < 0.05) this.ch.an.set(layer, idle, { fade: 7 });
    else
      this.ch.an.gait(layer, [
        [idle, 1 - wk],
        [walk, wk * (1 - rn)],
        [run, wk * rn],
      ]);
    const st = Math.floor(this.ch.an.phase * 2);
    if (st !== this.stepP && s > 0.3) {
      this.stepP = st;
      this.footstep(s);
    }
  }
  footstep(s: number) {
    if (this.far > 26) return;
    const f = G.world.surf(this.pos.x, this.pos.z, this.pos.y);
    sound.play(
      f === 'water'
        ? 'step_water'
        : f === 'wood'
          ? 'step_wood'
          : f === 'leaf' || f === 'grass'
            ? 'step_leaf'
            : f === 'dirt'
              ? 'step_dirt'
              : 'step_mud',
      { x: this.pos.x, y: this.pos.y, z: this.pos.z, v: s > 2.4 ? 0.9 : 0.5, ref: 2.4 },
    );
    if (f === 'water') G.stage.fx.splash(this.pos.x, WATER, this.pos.z, 4);
  }
  say(n: string, v = 1, gap = 0) {
    sound.play(n, { x: this.pos.x, y: this.pos.y + 1.6, z: this.pos.z, v, ref: 4, gap });
  }
  rayHit(o: T.Vector3, d: T.Vector3, max: number): { t: number; part: string; pod?: any } | null {
    const dx = this.pos.x - o.x,
      dz = this.pos.z - o.z;
    const L = Math.hypot(d.x, d.z) || 1e-6,
      along = (dx * d.x + dz * d.z) / L;
    if (along < -1 || along / L > max + 2) return null;
    if (Math.abs(dx * d.z - dz * d.x) / L > 1.2) return null;
    this.ch.g.updateMatrixWorld();
    const c = this.ch;
    let best: any = null;
    const t = (n: number, part: string) => {
      if (n >= 0 && n < max && (!best || n < best.t)) best = { t: n, part };
    };
    c.bonePos('head', A);
    const up = 0.09;
    B.copy(A);
    B.y += up;
    t(rayCapsule(o, d, A, B, 0.135), 'head');
    t(rayCapsule(o, d, c.bonePos('hips', A), c.bonePos('neck', B), 0.215), 'body');
    for (const s of ['L', 'R']) {
      t(rayCapsule(o, d, c.bonePos('thigh_' + s, A), c.bonePos('shin_' + s, B), 0.12), 'legs');
      t(rayCapsule(o, d, B, c.bonePos('foot_' + s, C), 0.1), 'legs');
      t(rayCapsule(o, d, c.bonePos('upper_arm_' + s, A), c.bonePos('hand_' + s, B), 0.085), 'body');
    }
    return best;
  }
  hit(h: HitInfo) {
    if (!this.alive || this.act === 'held' || this.arriving) return;
    this.opt.dormant = false;
    this.struckT = G.time;
    if (h.part === 'head' && h.kind === 'shot') G.stats.heads++;
    // a man who has seen two or three coming gets his arms up. Go under them, or over
    if (h.weapon === 'fists' && this.canKneel && !this.dark && !this.air && !this.kneeling && this.act !== 'downed') {
      const up = this.act === 'cover';
      if (up && !h.heavy && h.move !== 'body') {
        h = { ...h, dmg: h.dmg * 0.2, stagger: h.stagger * 0.2 };
        this.hp = Math.max(1, this.hp - h.dmg / diff().enemyHp);
        this.vel.x += h.dx * 0.8;
        this.vel.z += h.dz * 0.8;
        sound.play('hit', { x: h.x, y: h.y, z: h.z, v: 0.5, r: 1.35 });
        return;
      }
      if (up) h = { ...h, stagger: h.stagger * 1.5 };
      else if (h.move === 'cross' && this.hp > h.dmg * 2 && (this.act === 'none' || this.act === 'stagger') && G.time - this.covered > 4 && rnd.next() < 0.4) {
        this.covered = G.time;
        this.coverNext = true;
      }
    }
    this.hp -= h.dmg / diff().enemyHp;
    this.poise -= h.stagger;
    const fx = G.stage.fx;
    if (h.kind === 'melee') {
      const big = h.heavy || h.react === 'drive';
      fx.blood(h.x, h.y, h.z, h.dx, h.dz, big ? 20 : 11, this.dark);
      if (settings.gore && big) fx.blood(h.x, h.y + 0.1, h.z, h.dx * 0.3, h.dz * 0.3, 8, this.dark);
      sound.play(h.weapon === 'knife' ? 'flesh' : 'hit', { x: h.x, y: h.y, z: h.z, v: 1, r: big ? 0.82 : 1 });
      if (settings.gore && (big || h.part === 'head')) sound.play('bone', { x: h.x, y: h.y, z: h.z, v: big ? 0.9 : 0.55 });
      if (big) sound.play('slam', { x: h.x, y: h.y, z: h.z, v: 0.35, r: 1.5 });
    } else sound.play('flesh', { x: h.x, y: h.y, z: h.z, v: 0.8 });
    this.know = { x: G.player.pos.x, z: G.player.pos.z, t: G.time };
    this.aware = 1.1;
    const was = this.alert;
    if (RANK[was] < 5) this.setAlert('hunting');
    if (this.hp <= 0) {
      // beaten to the edge by hand, most go to their knees first
      if (h.kind === 'melee' && this.canKneel && !this.weakDone && !this.air && this.act !== 'downed' && h.move !== 'stamp' && rnd.next() < this.edge) {
        this.weakDone = true;
        this.hp = 1;
        this.poise = 100;
        this.vel.set(h.dx * 1.4, 0, h.dz * 1.4);
        this.kneel(3.2);
        this.hurtSound();
        return;
      }
      if (h.kind === 'melee' && this.canKneel && (h.react === 'drive' || h.react === 'up' || h.react === 'down') && this.act !== 'downed') {
        this.fling(h, true);
        this.doomed = true;
        this.hp = 1;
        return;
      }
      this.die(h);
      return;
    }
    const k = h.react === 'drive' ? 1.2 : h.weapon === 'fists' ? (h.move === 'jab' ? 1.2 : h.move === 'knee' ? 1 : 2.2) : h.heavy ? 3.4 : 1.7;
    this.vel.x += h.dx * k;
    this.vel.z += h.dz * k;
    this.react(h);
  }
  private covered = -9;
  private coverNext = false;
  /** taken off his feet by hand: on his back, winded, and still in it */
  floored(dmg: number) {
    this.hp -= dmg / diff().enemyHp;
    this.poise = Math.max(20, this.poise - 30);
    this.act = 'downed';
    this.actT = -0.35;
    this.locked = 0;
    this.solid = false;
    this.ride = null;
    this.vel.set(0, 0, 0);
    this.hurtSound();
    if (this.hp <= 0) {
      this.hp = 0;
      this.die({ part: 'body', kind: 'melee', heavy: true, down: true });
    }
  }
  canKneel = true;
  /** still outside the door: cannot be struck yet */
  arriving = false;
  /** chance that the last blow leaves them kneeling instead of dead */
  edge = 0.7;
  private doomed = false;
  react(h: HitInfo) {
    if (this.act === 'grabhold') {
      G.player.release(false);
    }
    if (this.act === 'downed') {
      if (h.move === 'stamp' || h.move === 'smash') this.hp > 0 && (this.actT = Math.max(this.actT, 0.3));
      return;
    }
    if (this.air) {
      this.air.n++;
      if (h.react === 'down') {
        this.air.vy = -13;
        this.air.spiked = true;
      } else if (h.react === 'drive') {
        this.air.vy = 2.2;
        this.vel.set(h.dx * 8.5, 0, h.dz * 8.5);
      } else this.air.vy = Math.max(1.2, 3.2 - this.air.n * 0.5);
      return;
    }
    if (h.kind === 'melee' && this.canKneel) {
      if (h.react === 'up' && G.time - this.thrown > 5) return this.fling(h);
      if (h.react === 'drive' && (this.poise < 55 || G.time - this.thrown > 7)) return this.fling(h);
      if (h.react === 'down' && this.poise < 78 && this.poise > 0) return this.fling(h);
    }
    if (this.poise <= 0) {
      this.poise = 100;
      this.kneel(h.part === 'head' || h.heavy ? 3.4 : 2.6);
      this.hurtSound();
      return;
    }
    if (h.kind === 'melee' && this.canKneel && !this.braced(h)) {
      const c = h.weapon === 'fists' ? ((FELT as any)[h.move!] ?? 'fr_cross') : h.react === 'gut' || h.react === 'up' || h.react === 'down' ? 'r_gut' : h.react === 'right' ? 'r_right' : 'r_left';
      this.begin('stagger', c, { rate: 1, fade: 34 });
      this.hurtSound();
      return;
    }
    if (h.stagger > 25 || h.part === 'head' || h.part === 'legs') {
      this.begin('stagger', h.part === 'legs' ? 'stagger_leg' : 'stagger', { rate: 1.1, fade: 22 });
      this.hurtSound();
    }
  }
  /** some will swing through a light blow once they have begun */
  braced(_h: HitInfo) {
    return false;
  }
  /** off their feet, up or back */
  fling(h: HitInfo, last = false) {
    this.thrown = G.time;
    this.tellT = 0;
    const up = h.react === 'up';
    this.kneeling = false;
    this.air = { y: 0.05, vy: up ? h.lift || 5 : h.react === 'down' ? 0.6 : 2.6, spin: 0, n: 0 };
    const v = up ? 1.1 : h.react === 'down' ? 0.8 : last ? 9 : 7.2;
    this.vel.set(h.dx * v, 0, h.dz * v);
    this.yaw = yawOf(-h.dx, -h.dz);
    this.solid = false;
    this.begin('air', 'thrown', { fade: 40 });
    this.hurtSound();
  }
  private land() {
    const s = this.air!.spiked;
    this.air = null;
    this.vel.multiplyScalar(0.25);
    this.begin('downed', 'landback', { fade: 26, rate: s ? 1.6 : 1 });
    G.stage.fx.dust(this.pos.x, this.pos.y + 0.05, this.pos.z, s ? 8 : 5, 0.12, 0.3);
    sound.play('woodfall', { x: this.pos.x, y: this.pos.y, z: this.pos.z, v: 0.7, r: 0.8 });
    if (s) {
      sound.play('slam', { v: 0.8 });
      G.cam.shake(0.5);
      G.hitstop = Math.max(G.hitstop, 0.08);
      this.hp -= 14;
    }
    if (this.doomed || this.hp <= 0) {
      this.doomed = false;
      this.hp = 0;
      this.die({ part: 'body', kind: 'melee', heavy: true, down: true });
    }
  }
  /** thrown into something that will not move */
  private splat(sp: number) {
    this.flung = false;
    this.air = null;
    this.vel.set(0, 0, 0);
    this.solid = true;
    sound.play('wood', { x: this.pos.x, y: 1.2, z: this.pos.z, v: 1, r: 0.8 });
    sound.play('hit', { x: this.pos.x, y: 1.2, z: this.pos.z, v: 1, r: 0.8 });
    G.cam.shake(0.4);
    G.hitstop = Math.max(G.hitstop, 0.07);
    G.stage.fx.dust(this.pos.x, this.pos.y + 1.2, this.pos.z, 5, 0.11, 0.26);
    if (settings.gore) G.stage.fx.blood(this.pos.x, this.pos.y + 1.4, this.pos.z, 0, 0, 10, this.dark);
    bus.emit('splat', this);
    for (const b of G.world.burn)
      if (dist2(b.x, b.z, this.pos.x, this.pos.z) < 1.35 + b.r && b.k > 0.3) {
        this.onFire = Math.max(this.onFire, 4);
        sound.play('ignite', { x: this.pos.x, y: 1, z: this.pos.z, v: 1 });
      }
    this.hp -= 8 + sp * 1.6;
    if (this.doomed || this.hp <= 0) {
      this.doomed = false;
      if (!this.weakDone && rnd.next() < this.edge) {
        this.weakDone = true;
        this.hp = 1;
      } else {
        this.hp = 0;
        this.die({ part: 'body', kind: 'melee', heavy: true });
        return;
      }
    }
    this.poise = 100;
    this.kneeling = true;
    this.kneelFor = 2.6;
    this.begin('kneel', 'splat', { fade: 40 });
    bus.emit('kneel', this);
  }
  /** their blow was turned: thrown wide open */
  opened() {
    this.tellT = 0;
    this.poise = Math.min(this.poise, 78);
    Tokens.drop(this);
    if (!this.canKneel) {
      this.begin('stagger', 'hit');
      return;
    }
    this.vel.x += Math.sin(G.player.yaw) * 2.4;
    this.vel.z += Math.cos(G.player.yaw) * 2.4;
    this.begin('stagger', 'stagger', { rate: 0.62, fade: 34 });
    this.hurtSound();
  }
  /** taken hold of by a finisher */
  hold(clip: string, keep = false) {
    this.act = 'held';
    this.actT = 0;
    this.kneeling = false;
    this.solid = false;
    this.locked = 5;
    this.tellT = 0;
    this.vel.set(0, 0, 0);
    this.air = null;
    Tokens.drop(this);
    this.ch.an.set('both', clip, { loop: keep, fade: 16, restart: !keep });
  }
  /** announce a blow: when it lands, and whether a guard will do */
  tell(t: number, red = false, bone = 'hand_R') {
    this.tellT = t;
    this.tellRed = red;
    const v = new T.Vector3();
    G.player.glints?.put(() => (this.alive && this.tellT > 0 ? this.ch.bonePos(bone, v).add(new T.Vector3(0, 0.16, 0)) : null), red, red ? 1.25 : 1, 0.3);
    bus.emit('tell', { e: this, t, red });
  }
  hurtSound() {}
  downFor = 1.15;
  kneelFor = 3;
  kneel(t: number) {
    this.kneelFor = t;
    this.kneeling = true;
    this.begin('kneel', 'kneel_in', { fade: 18 });
    bus.emit('kneel', this);
  }
  /** common stagger/kneel upkeep; true while busy */
  busyTick(dt: number): boolean {
    if (this.act === 'none') return false;
    if (this.act === 'held') {
      this.vel.set(0, 0, 0);
      return true;
    }
    if (this.act === 'air') return true;
    if (this.act === 'downed') {
      this.brake(dt);
      if (this.actT > this.downFor && this.locked <= 0) {
        this.solid = true;
        this.begin('getup', 'h_rise', { rate: 1.7, fade: 10 });
      }
      return true;
    }
    if (this.act === 'getup') {
      this.brake(dt);
      if (this.actT > this.actDur * 0.92) this.act = 'none';
      return true;
    }
    if (this.act === 'stagger') {
      this.brake(dt);
      if (this.coverNext && this.actT > 0.16) {
        this.coverNext = false;
        this.begin('cover', 'f_cover', { fade: 24 });
      } else if (this.actT > this.actDur * 0.85) this.act = 'none';
      return true;
    }
    if (this.act === 'cover') {
      this.brake(dt);
      if (this.actT > 0.95) this.act = 'none';
      return true;
    }
    if (this.act === 'kneel') {
      this.brake(dt);
      if (this.actT > this.actDur && !(this.marks & 1) && this.ch.an.lo.cur !== 'splat') {
        this.marks |= 1;
        this.ch.an.set('both', 'kneel_loop', { fade: 14 });
      }
      if (this.actT > this.kneelFor && this.locked <= 0) {
        this.kneeling = false;
        this.begin('rise', 'kneel_out');
      }
      return true;
    }
    if (this.act === 'rise') {
      this.brake(dt);
      if (this.actT > this.actDur * 0.9) this.act = 'none';
      return true;
    }
    if (this.act === 'pushed') {
      this.brake(dt);
      if (this.actT > this.actDur * 0.9) this.act = 'none';
      return true;
    }
    return false;
  }
  shoved() {
    this.act = 'none';
    const p = G.player;
    const dx = this.pos.x - p.pos.x,
      dz = this.pos.z - p.pos.z,
      l = Math.hypot(dx, dz) || 1;
    this.vel.x += (dx / l) * 5;
    this.vel.z += (dz / l) * 5;
    this.begin('pushed', 'stagger', { rate: 0.95, fade: 24 });
    this.cd = 1.6;
  }
  canTakedown(x: number, z: number) {
    return this.alive && RANK[this.alert] < 5 && Math.abs(wrap(yawOf(x - this.pos.x, z - this.pos.z) - this.yaw)) > 1.5;
  }
  takenDown(p: Player) {
    this.locked = 3;
    const fx = Math.sin(p.yaw),
      fz = Math.cos(p.yaw);
    this.yaw = p.yaw;
    this.pos.x = p.pos.x + fx * 0.55;
    this.pos.z = p.pos.z + fz * 0.55;
    this.vel.set(0, 0, 0);
    this.act = 'taken';
    this.solid = false;
    this.ch.an.set('both', 'grappled', { fade: 18 });
    later(() => sound.play('bone', { x: this.pos.x, y: 1, z: this.pos.z, v: 0.9 }), 620);
    this.takeT = 1.0;
  }
  takeT = 0;
  /** where a scripted kill has carried the body, when that is not where it stands */
  ride: T.Vector3 | null = null;
  finish(p: Player, id = 'swift') {
    this.hp = 0;
    void p;
    this.die({ part: 'head', kind: 'melee', heavy: true, finisher: true, held: id !== 'swift' } as any);
  }
  die(h: any) {
    if (!this.alive) return;
    this.alive = false;
    this.hp = 0;
    this.deadT = 0;
    this.sunk = 0;
    this.solid = false;
    if (G.player.grabber === this) G.player.release(false);
    G.stats.kills++;
    const k = this.kneeling;
    this.kneeling = false;
    this.act = 'dead';
    this.tellT = 0;
    this.air = null;
    this.vel.set(0, 0, 0);
    // a held figure plays its half of the finisher to the end; one already on the ground stays there
    // with a wall at his back he goes down in front of it
    const sn = Math.sin(this.yaw),
      cs = Math.cos(this.yaw),
      free = (s: number, l: number) => [-0.3, 0.3].every((w) => !G.world.col.ray(this.pos.x + cs * w, this.pos.y + 0.35, this.pos.z - sn * w, sn * s, 0, cs * s, l, 'solid', false)),
      fore = k || (!free(-1, 1.35) && free(1, 1));
    if (!h.held && !h.down) this.ch.an.set('both', fore ? 'kneel_death' : 'death', { loop: false, rate: k ? 1 : 1.35, fade: 16, restart: true });
    if (!this.ride && this.ch.an.bones.head) this.ch.ground = (x, z) => G.world.col.floor(x, z, this.pos.y, 0.4, 0.05).h;
    this.onDeath(h);
    bus.emit('killed', { e: this, h });
    G.pursuit.disturb(this.pos.x, this.pos.z, true);
    later(() => {
      if (this.gone) return;
      if (!this.ride || this.ride.y > this.pos.y - 1) G.stage.fx.decals.put(this.pos.x, this.pos.z, 0.42, this.dark ? 'scorch' : 'pool');
      sound.play('ov_die', { v: 0 });
    }, 900);
  }
  /** what his mother called him, when somebody has found it out */
  nm = '';
  /** let go of. Not a foe any more, and not dead: somebody cold, on his knees, wondering what month it is */
  freed = false;
  loosen() {
    if (!this.alive) return;
    this.alive = false;
    this.freed = true;
    this.hp = 0;
    this.deadT = 0;
    this.solid = false;
    this.hiddenFoe = true;
    this.kneeling = this.dark = false;
    this.act = 'freed';
    this.actT = 0;
    this.tellT = 0;
    this.onFire = 0;
    this.vel.set(0, 0, 0);
    if (G.player.grabber === this) G.player.release(false);
    Tokens.drop(this);
    this.ch.an.set('both', 'kneel_loop', { loop: true, fade: 12 });
    const m = this.ch.mats.skin as any;
    if (m?.emissive) m.emissiveIntensity = 0;
    bus.emit('freed', this);
  }
  onDeath(_h: any) {}
  afterDeath(_dt: number) {}
  dispose() {
    this.gone = true;
    this.ch.dispose();
  }
  /** shared tick for the finishing hold; true if handled */
  takenTick(dt: number) {
    if (this.act !== 'taken') return false;
    this.takeT -= dt;
    if (this.takeT <= 0) {
      this.hp = 0;
      this.die({ part: 'neck', kind: 'melee', silent: true });
    }
    return true;
  }
  /** follow whatever sign the player left; returns the point to walk to */
  follow(mode: 'scent' | 'eyes', r: number): Track | null {
    const q = G.pursuit.trail(this.pos.x, this.pos.z, r, mode, this.lastTrack);
    if (q) this.lastTrack = q.id;
    return q;
  }
  /** pick somewhere sensible to look near the last known place: ground nobody else has, and, for those who think of it, somewhere a man could hide */
  searchPoint() {
    const P = G.pursuit,
      W = G.world,
      K = this.know,
      far = 6 + this.searchN * 1.6;
    let b = { x: K.x, z: K.z },
      bs = -1e9;
    const weigh = (x: number, z: number, plus: number) => {
      if (!W.nav.ok(x, z)) return;
      let s = plus - dist2(x, z, this.pos.x, this.pos.z) * 0.12 + rnd.range(0, 1.2);
      for (const q of P.sweep) {
        const d = dist2(x, z, q.x, q.z);
        if (d < 5) s -= (5 - d) * (q.e === this ? 0.7 : 0.55);
      }
      if (s > bs) {
        bs = s;
        b = { x, z };
      }
    };
    for (let i = 0; i < 9; i++) {
      const a = rnd.range(0, 6.28),
        d = rnd.range(2.5, far);
      weigh(K.x + Math.sin(a) * d, K.z + Math.cos(a) * d, 0);
    }
    if (this.cunning > 0)
      for (const L of [W.cover, W.wallows])
        for (const c of L as { x: number; z: number; r: number }[]) {
          const d = dist2(c.x, c.z, K.x, K.z);
          if (d > far + 1.5 || c.r > 4) continue;
          const a = yawOf(this.pos.x - c.x, this.pos.z - c.z),
            r = c.r * 0.6;
          weigh(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, this.cunning * 1.5);
        }
    P.sweep.push({ x: b.x, z: b.z, t: G.time, e: this });
    return b;
  }
  private turnBack = 1;
  patrol(dt: number, sp: number) {
    const r = this.opt.route;
    if (!r || r.length < 2) {
      if (this.opt.still || dist2(this.home.x, this.home.z, this.pos.x, this.pos.z) < 1) {
        this.brake(dt);
        this.yaw = dampAngle(this.yaw, this.home.yaw, 2, dt);
      } else this.moveTo(this.home.x, this.home.z, sp, dt, 0.8);
      return;
    }
    if (this.waitT > 0) {
      this.waitT -= dt;
      this.brake(dt);
      return;
    }
    const p = r[this.routeI % r.length];
    if (this.moveTo(p[0], p[1], sp, dt, 0.7)) {
      // the same round every night, but not to the second: now and then he stands longer, or goes back the way he came
      if (r.length > 2 && rnd.next() < 0.16) this.turnBack = -this.turnBack;
      this.routeI = (this.routeI + this.turnBack + r.length * 8) % r.length;
      this.waitT = (p[2] ?? rnd.range(1.2, 3.5)) * (rnd.next() < 0.2 ? rnd.range(1.5, 2.1) : rnd.range(0.8, 1.2));
    }
  }
  aimSpine(yaw: number, pitch: number) {
    spineTwist(this.ch.an, yaw, pitch, this.yaw);
  }
}
/** only so many may commit at once, so a crowd presses without piling on */
export const Tokens = {
  max: 2,
  held: new Set<Enemy>(),
  take(e: Enemy) {
    if (this.held.has(e)) return true;
    if (this.held.size >= this.max) return false;
    this.held.add(e);
    return true;
  },
  drop(e: Enemy) {
    this.held.delete(e);
  },
  /** when the blows already on their way will land; a new one must leave room to be answered */
  room(t: number, me: Enemy) {
    for (const e of G.enemies) if (e !== me && e.alive && e.tellT > 0 && Math.abs(e.tellT - t) < GAP) return false;
    return true;
  },
};
