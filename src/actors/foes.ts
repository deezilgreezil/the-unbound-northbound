import { seekCover, type Spot } from './cover';
import * as T from 'three';
import { G, later } from '../game/ctx';
import { Enemy, Tokens, rayCapsule, type EnemyOpt, type HitInfo } from './enemy';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { clamp, damp, dampAngle, dist2, rnd, wrap, yawOf } from '../core/math';
import { RANK, type Alert } from '../game/pursuit';
import { WATER } from '../world/terrain';
import { diff } from '../core/settings';
const V = new T.Vector3(),
  V2 = new T.Vector3();
/** THE HOLLOW: people hollowed out by the Root. Poor eyes, good ears. They get up again unless the growth at the skull is broken, and they learn to shield it. */
export class Hollow extends Enemy {
  name = 'Hollow';
  risen = false;
  twitch = 0;
  growth: T.Mesh | null = null;
  shield = 0;
  moan = rnd.range(2, 7);
  private lunge = 0;
  private jx = 0;
  private wx = 0;
  private wz = 0;
  private glow = 0;
  riseAt = 0;
  carried = '';
  constructor(o: EnemyOpt & { cast?: 'hollow_a' | 'hollow_b' | 'jeremiah' }) {
    super(o.cast || (rnd.next() < 0.5 ? 'hollow_a' : 'hollow_b'), o, rnd.range(0.97, 1.04));
    this.maxHp = this.hp = 92;
    this.dark = true;
    this.sight = 10;
    this.fov = 0.95;
    this.hearing = 1.25;
    this.ch.ownMats();
    if (this.ch.drawn) this.ch.drawn.turn.value = 1;
    if (o.armored) this.armor();
    if (o.dormant) {
      this.ch.an.set('both', 'death', { loop: false, t: this.ch.an.dur('death') - 0.01, fade: 99 });
      this.act = 'lie';
      this.solid = false;
      this.hiddenFoe = true;
    }
  }
  /** the Root answers what keeps killing it: a crust of growth over the skull that only heavy iron breaks */
  armor() {
    this.shield = 70;
    this.growth = new T.Mesh(G.world.at.works.geo.rootmass, G.world.at.works.mat);
    this.growth.scale.setScalar(0.17);
    this.growth.position.set(0, 0.12, 0);
    this.ch.head.add(this.growth);
    this.growth.castShadow = true;
  }
  wake() {
    if (this.act !== 'lie') return;
    this.opt.dormant = false;
    this.hiddenFoe = false;
    this.solid = true;
    this.begin('getup', 'h_rise', { fade: 8 });
    this.say('hollow', 0.9);
    this.know = { x: G.player.pos.x, z: G.player.pos.z, t: G.time };
    this.aware = 0.8;
    if (RANK[this.alert] < 4) this.setAlert('searching');
  }
  shout() {
    this.say('hollow_scream', 0.8, 1);
    G.pursuit.alarm(this.pos.x, this.pos.z, 11, this.know.x, this.know.z, this);
  }
  hurtSound() {
    this.say('hollow_hurt', 0.8, 0.3);
  }
  think(dt: number) {
    const p = G.player;
    if (this.takenTick(dt)) return;
    if (this.act === 'lie') {
      this.brake(dt);
      if (this.opt.dormant && dist2(p.pos.x, p.pos.z, this.pos.x, this.pos.z) < 2.6 && !p.crouching) this.wake();
      return;
    }
    this.moan -= dt;
    if (this.moan < 0) {
      this.moan = rnd.range(4, 9);
      this.say('hollow', RANK[this.alert] >= 5 ? 0.9 : 0.5);
    }
    if (this.act === 'getup') {
      this.brake(dt);
      if (this.actT > this.actDur * 0.92) this.act = 'none';
      return;
    }
    if (this.busyTick(dt)) {
      Tokens.drop(this);
      return;
    }
    const dx = p.pos.x - this.pos.x,
      dz = p.pos.z - this.pos.z,
      d = Math.hypot(dx, dz);
    if (this.act === 'grab') {
      const reach = 0.6;
      this.face(p.pos.x, p.pos.z, this.actT < reach ? 3.2 : 0.4, dt);
      const s = this.actT < 0.28 ? 0.5 : this.actT < reach ? clamp((d - 0.72) * 6, 0, 4.6) : 0;
      this.vel.x = damp(this.vel.x, Math.sin(this.yaw) * s, 14, dt);
      this.vel.z = damp(this.vel.z, Math.cos(this.yaw) * s, 14, dt);
      if (this.mark(0, reach) && d < 1.12 && Math.abs(wrap(yawOf(dx, dz) - this.yaw)) < 0.7) {
        const got = p.grab(this);
        if ((this.act as string) !== 'grab') return; // turned aside
        if (got) {
          this.act = 'grabhold';
          this.actT = 0;
          this.marks = 0;
          this.ch.an.set('both', 'h_hold', { fade: 14 });
          this.yaw = yawOf(dx, dz);
          this.pos.x = p.pos.x - (dx / d) * 0.78;
          this.pos.z = p.pos.z - (dz / d) * 0.78;
          return;
        }
      }
      if (this.actT > this.actDur) {
        this.act = 'none';
        this.cd = rnd.range(1.4, 2.6) / diff().aggro;
        Tokens.drop(this);
      }
      return;
    }
    if (this.act === 'grabhold') {
      this.vel.set(0, 0, 0);
      this.lunge += dt;
      if (this.lunge > 0.75) {
        this.lunge = 0;
        p.hit(5.5, this.pos.x, this.pos.z, { bleed: 0.3, through: true });
        this.say('hollow', 1);
      }
      if (p.grabber !== this) {
        this.act = 'none';
        Tokens.drop(this);
      }
      if (this.actT > 4.5 && p.grabber === this) {
        p.hit(10, this.pos.x, this.pos.z, { bleed: 0.6, through: true });
        p.release(false);
        p.inv = 1.4;
        this.shoved();
        Tokens.drop(this);
      }
      return;
    }
    if (this.act === 'swipe') {
      this.face(p.pos.x, p.pos.z, this.actT < 0.45 ? 3 : 0.3, dt);
      const s = this.actT < 0.5 ? clamp((d - 1) * 3, 0, 2.6) : 0;
      this.vel.x = damp(this.vel.x, Math.sin(this.yaw) * s, 12, dt);
      this.vel.z = damp(this.vel.z, Math.cos(this.yaw) * s, 12, dt);
      if (this.mark(0, 0.36)) sound.play('whoosh', { x: this.pos.x, y: 1.3, z: this.pos.z, v: 0.6, r: 0.85 });
      if (this.mark(1, 0.5) && d < 1.55 && Math.abs(wrap(yawOf(dx, dz) - this.yaw)) < 0.85)
        p.hit(13, this.pos.x, this.pos.z, { bleed: 0.35, by: this });
      if (this.actT > this.actDur * 0.95) {
        this.act = 'none';
        this.cd = rnd.range(0.9, 1.9) / diff().aggro;
        Tokens.drop(this);
      }
      return;
    }
    switch (this.alert) {
      case 'unaware':
        this.waitT -= dt;
        if (this.opt.route) this.patrol(dt, 0.62);
        else if (this.opt.still) this.patrol(dt, 0.6);
        else {
          if (this.waitT < 0) {
            this.waitT = rnd.range(4, 10);
            this.wx = this.home.x + rnd.range(-4, 4);
            this.wz = this.home.z + rnd.range(-4, 4);
          }
          if (this.wx) this.moveTo(this.wx, this.wz, 0.55, dt, 0.8);
        }
        break;
      case 'suspicious':
        this.brake(dt);
        this.face(this.know.x, this.know.z, 1.8, dt);
        if (this.stateT > 2.6) this.setAlert(this.aware > 0.4 ? 'investigating' : 'recovering');
        break;
      case 'investigating':
        if (this.moveTo(this.know.x, this.know.z, 0.95, dt, 1.1)) {
          if (this.stateT > 3) this.setAlert('searching');
        }
        if (this.stateT > 16) this.setAlert('recovering');
        break;
      case 'searching': {
        this.waitT -= dt;
        if (this.waitT < 0) {
          if (this.moveTo(this.goal.x, this.goal.z, 1.05, dt, 0.8)) {
            this.waitT = rnd.range(0.8, 2);
            this.searchN++;
            this.goal = this.searchPoint();
          }
        } else this.brake(dt);
        if (this.stateT > 17) {
          this.searchN = 0;
          this.setAlert('recovering');
        }
        break;
      }
      case 'recovering':
        this.moveTo(this.home.x, this.home.z, 0.7, dt, 1.2);
        if (this.stateT > 7) this.setAlert('unaware');
        break;
      default: {
        if (G.time - this.know.t > 5.5) {
          this.setAlert('searching');
          this.goal = { x: this.know.x, z: this.know.z };
          break;
        }
        this.setAlert(d < 7 && this.seen ? 'engaged' : 'hunting');
        const tx = this.seen || G.time - this.know.t < 0.8 ? p.pos.x : this.know.x,
          tz = this.seen || G.time - this.know.t < 0.8 ? p.pos.z : this.know.z;
        const fast =
          (d > 3.4 && d < 13 && this.hp < this.maxHp * 0.72) ||
          (d > 5 && d < 11 && (this.pos.x * 7 + this.id.length) % 3 < 1.2) ||
          this.risen ||
          G.time < this.goad;
        if (d < 2.0 && this.cd <= 0 && this.seen && Math.abs(wrap(yawOf(dx, dz) - this.yaw)) < 0.6 && Tokens.take(this)) {
          if (rnd.next() < 0.45 && !p.grabber && !this.nograb && Tokens.room(0.6, this)) {
            this.begin('grab', 'h_grab');
            this.tell(0.6);
          } else if (Tokens.room(0.5, this)) {
            this.begin('swipe', 'h_swipe');
            this.tell(0.5);
          } else {
            this.cd = 0.25;
            Tokens.drop(this);
            break;
          }
          this.say('hollow', 1);
          break;
        }
        const near = d < 2.6 && G.world.col.clear(this.pos.x, this.pos.y + 1.2, this.pos.z, p.pos.x, p.pos.y + 1.2, p.pos.z);
        if (d < 2.6 && !near)
          this.moveTo(tx, tz, 1.35, dt, 0.25); // a jamb or a corner between us: come round it, don't stand and stare
        else if (d < 1.25) {
          this.brake(dt);
          this.face(p.pos.x, p.pos.z, 3.5, dt);
        } else if (this.cd > 0 && d < 2.6) {
          this.brake(dt);
          this.face(p.pos.x, p.pos.z, 2.6, dt);
        } else this.moveTo(tx, tz, (fast ? 3.9 : 1.35) * (0.9 + 0.1 * diff().aggro), dt, 0.9);
        if (this.know.t < G.time - 2 && dist2(this.pos.x, this.pos.z, this.know.x, this.know.z) < 1.2) {
          this.setAlert('searching');
          this.goal = this.searchPoint();
        }
      }
    }
  }
  nograb = false;
  /** on its way through a broken door, and which side of the crowd it keeps to */
  passed = false;
  lane = 0;
  /** driven on by a bell until then */
  goad = -9;
  animate(dt: number) {
    if (this.act === 'none') {
      this.gaits(dt, 'h_idle', 'h_walk', 1.41, 'h_run', 5.0, 2.8);
    }
    if (this.act === 'grabhold' && G.player.grabber === this) {
      this.ch.g.position.copy(this.pos);
    }
    this.twitch = damp(this.twitch, 0, 6, dt);
    if (rnd.next() < dt * 0.35) this.twitch = 1;
    this.feel();
    this.ch.update(dt);
    if (this.twitch > 0.05 && this.act === 'none') this.aimSpine(this.twitch * 0.35 * Math.sin(G.time * 31), this.twitch * 0.12);
  }
  /** what the face does with it: teeth on the swing, the mouth wide on a grab or when it is hurt */
  private feel() {
    const a = this.act,
      blow = a === 'swipe' || a === 'grab' || a === 'grabhold',
      hurt = a === 'stagger' || a === 'getup' || a === 'pushed' || a === 'kneel' || a === 'downed' || a === 'air';
    this.ch.morph('strain', blow ? 1 : RANK[this.alert] >= 5 && !hurt ? 0.5 : 0);
    this.ch.morph('mouth', a === 'grab' || a === 'grabhold' || hurt ? 0.8 : a === 'swipe' ? 0.3 : 0);
  }
  /** it lets go of him as he dies: the gray goes out of his skin and the face under it is his own */
  private release(dt: number) {
    const d = this.ch.drawn;
    if (!d || d.turn.value <= 0) return;
    d.turn.value = Math.max(0, d.turn.value - dt * 0.42);
    this.ch.morph('strain', 0);
    this.ch.morph('mouth', 0);
    this.ch.morph('blink', 1);
    if (this.deadT >= 4.5) this.ch.update(dt);
  }
  hit(h: HitInfo) {
    if (this.act === 'lie') this.wake();
    if (this.shield > 0 && h.part === 'head') {
      const k = h.kind === 'melee' ? (h.heavy ? 80 : 26) : h.weapon === 'shotgun' ? h.dmg * 0.8 : 12;
      this.shield -= k;
      h.dmg *= 0.2;
      h.part = 'body';
      sound.play('bone', { x: h.x, y: h.y, z: h.z, v: 0.9 });
      G.stage.fx.splinters(h.x, h.y, h.z, 9, [0.1, 0.05, 0.03]);
      if (this.shield <= 0 && this.growth) {
        this.growth.removeFromParent();
        this.growth = null;
        bus.emit('crustbroken', this);
        h.stagger = 120;
      }
    }
    super.hit(h);
  }
  onDeath(h: any) {
    this.say('hollow_die', 1);
    Tokens.drop(this);
    const clean = h.part === 'head' || h.finisher || h.kind === 'fire' || h.silent || this.risen || this.opt.id === 'jeremiah';
    if (!clean && rnd.next() < 0.6 && this.riseAt >= 0) this.riseAt = rnd.range(6.5, 10);
    if (this.growth) {
      this.growth.removeFromParent();
      this.growth = null;
    }
  }
  afterDeath(dt: number) {
    if (this.riseAt <= 0) return this.release(dt);
    const t = this.riseAt - this.deadT;
    if (t < 3.2) {
      this.glow += dt;
      const m = this.ch.mats.skin as any;
      if (m?.emissive) {
        m.emissive.setRGB(0.32, 0.05, 0.015);
        m.emissiveIntensity = (0.4 + 0.4 * Math.sin(G.time * 9)) * clamp((3.2 - t) / 1.5);
      }
      this.ch.update(dt);
      if (rnd.next() < dt * 5) {
        this.ch.g.position.x = this.pos.x + rnd.range(-0.02, 0.02);
        G.stage.fx.embers(this.pos.x, this.pos.y + 0.2, this.pos.z, 0.3);
      }
      sound.play('bone', { x: this.pos.x, y: 0.3, z: this.pos.z, v: 0.5, gap: 0.7 });
      bus.emit('stirring', this);
    }
    if (t <= 0) this.rise();
  }
  /** a burst of force into the skull keeps it down: stamp or swing at the twitching body */
  crush() {
    if (this.riseAt > 0) {
      this.riseAt = -1;
      const m = this.ch.mats.skin as any;
      if (m?.emissive) m.emissiveIntensity = 0;
      G.stage.fx.blood(this.pos.x, this.pos.y + 0.2, this.pos.z, 0, 0, 16, true);
      sound.play('splat', { x: this.pos.x, y: 0.3, z: this.pos.z, v: 1 });
      return true;
    }
    return false;
  }
  rise() {
    this.riseAt = -1;
    this.risen = true;
    this.alive = true;
    this.ch.ground = null;
    this.hp = 58;
    this.solid = true;
    this.kneeling = false;
    this.poise = 100;
    this.alert = 'hunting';
    this.know = { x: G.player.pos.x, z: G.player.pos.z, t: G.time };
    this.aware = 1.1;
    const m = this.ch.mats.skin as any;
    if (m?.emissive) m.emissiveIntensity = 0.35;
    this.begin('getup', 'h_rise', { rate: 1.25, fade: 6 });
    this.say('hollow_scream', 1);
    G.stats.kills = Math.max(0, G.stats.kills - 1);
    bus.emit('risen', this);
  }
  dispose() {
    super.dispose();
    Tokens.drop(this);
  }
}
/** the club man's blows. go: how long before landing he drives forward, and sp how fast. red: a guard will not hold it */
const BLOWS: Record<
  string,
  {
    clip: string;
    rate: number;
    hit: number;
    reach: number;
    arc: number;
    dmg: number;
    go: number;
    sp: number;
    red?: boolean;
    next?: string;
  }
> = {
  swing: { clip: 'o_swing', rate: 1, hit: 0.62, reach: 1.95, arc: 1, dmg: 16, go: 0.22, sp: 3.6, next: 'back' },
  back: { clip: 'o_back', rate: 1, hit: 0.44, reach: 1.95, arc: 1.2, dmg: 14, go: 0.2, sp: 3.2 },
  heavy: { clip: 'o_heavy', rate: 1, hit: 0.98, reach: 2.0, arc: 0.7, dmg: 30, go: 0.2, sp: 3.4, red: true },
  kick: { clip: 'o_kick', rate: 1, hit: 0.42, reach: 1.7, arc: 0.7, dmg: 8, go: 0.14, sp: 2, next: 'swing' },
  rushin: { clip: 'o_swing', rate: 0.95, hit: 0.62, reach: 2.0, arc: 0.9, dmg: 18, go: 0.46, sp: 7.5, next: 'back' },
};
/** OVERSEERS: men with guns who talk to each other. They read footprints, check open doors, raise the alarm and shoot from the hip of the law. */
export class Overseer extends Enemy {
  name = 'Overseer';
  gun: T.Mesh;
  loaded = 2;
  aimT = 0;
  lamp: any;
  barkT = 0;
  private strafe = 1;
  private strafeT = 0;
  lampK = 1;
  flank = rnd.range(-1, 1);
  sawBody = false;
  private fired = 0;
  barks = true;
  /** a man with a club: he comes to you */
  club: boolean;
  private blow = '';
  private n = 0;
  private circ = rnd.sign();
  private hits = 0;
  constructor(o: EnemyOpt & { club?: boolean; cast?: 'overseer' | 'steward' | 'enforcer' }) {
    super(o.cast || 'overseer', o, 1);
    this.club = !!o.club;
    this.edge = 1;
    this.maxHp = this.hp = 100;
    this.sight = 21;
    this.fov = 0.98;
    const a = G.world.at.guns;
    if (this.club) {
      this.maxHp = this.hp = 150;
      const g = new T.CylinderGeometry(0.031, 0.017, 0.68, 9);
      g.translate(0, 0.2, 0);
      const n = g.attributes.position.count;
      g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(0.55), 3));
      this.gun = new T.Mesh(g, G.world.mats.beam);
    } else this.gun = new T.Mesh(a.geo.shotgun, a.mat);
    this.gun.castShadow = true;
    this.ch.hold(this.gun, this.club ? 'haft' : 'long');
    const l = G.world.one('props', 'lantern', 0, 0, 0, 0, 0.42);
    l.removeFromParent();
    this.ch.an.bones.hips.add(l);
    l.position.set(-0.24, -0.22, 0.02);
    const g = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), G.world.mats.glow);
    g.position.y = 0.17;
    l.add(g);
    this.lamp = G.world.lights.add(0, 0, 0, 0xffa050, 8, 12, { flicker: 0.1, prio: 1.6 });
  }
  bark(k: string, min = 6) {
    if (G.time - this.barkT < min || !this.barks) return;
    this.barkT = G.time;
    bus.emit('bark', { e: this, k });
    this.say('ov', 0.8);
  }
  onAlert(a: Alert, was: Alert) {
    if (a === 'suspicious') this.bark('what', 3);
    else if (a === 'investigating') this.bark('look', 4);
    else if (a === 'searching' && RANK[was] >= 5) this.bark('lost', 2);
    else if (a === 'recovering') this.bark('nothing', 4);
  }
  shout() {
    this.say('ov_shout', 1, 1);
    this.bark('there', 0);
    this.ch.an.set('hi', 'shout', { loop: false, restart: true });
    this.barkT = G.time;
    G.pursuit.alarm(this.pos.x, this.pos.z, 27, this.know.x, this.know.z, this);
    G.pursuit.noise(this.pos.x, this.pos.z, 22, 'voice', 'world');
  }
  hurtSound() {
    this.say('ov_hurt', 0.9, 0.4);
  }
  cunning = 1;
  foundBody(x: number, z: number) {
    this.sawBody = true;
    this.bark('body', 0);
    // whoever is near enough to be called comes and looks as well
    for (const e of G.enemies)
      if (e !== this && e.alive && e instanceof Overseer && RANK[e.alert] < 4 && dist2(e.pos.x, e.pos.z, this.pos.x, this.pos.z) < 15) later(() => e.alive && e.told(x, z), 700);
  }
  /** struck, he lets everybody know it */
  hit(h: HitInfo) {
    const calm = RANK[this.alert] < 5;
    super.hit(h);
    if (calm && this.alive && this.act !== 'held' && !(h as any).silent) this.shout();
  }
  /** who he expects to see on his round, and who has stopped being there */
  private mates: Enemy[] | null = null;
  private mateT = rnd.range(4, 8);
  private missing(dt: number) {
    this.mateT -= dt;
    if (this.mateT > 0) return;
    this.mateT = 3;
    if (!this.mates) {
      this.mates = G.enemies.filter((e) => e !== this && e.alive && e instanceof Overseer && !(e as any).arriving && dist2(e.home.x, e.home.z, this.home.x, this.home.z) < 18);
      return;
    }
    const m = this.mates.find((e) => !e.alive && e.deadT > 16);
    if (!m) return;
    this.mates = this.mates.filter((e) => e !== m);
    this.bark('missing', 0);
    this.aware = Math.max(this.aware, 0.5);
    this.interest(m.home.x, m.home.z, 'investigating');
  }
  think(dt: number) {
    const p = G.player;
    if (this.takenTick(dt)) {
      this.lamp.on = false;
      return;
    }
    if (this.busyTick(dt)) {
      this.aimT = 0;
      if (this.club) {
        Tokens.drop(this);
        this.cd = Math.max(this.cd, 0.35);
      }
      return;
    }
    const dx = p.pos.x - this.pos.x,
      dz = p.pos.z - this.pos.z,
      d = Math.hypot(dx, dz);
    if (this.act === 'blow') return this.strike(dt, d);
    if (this.act === 'butt') {
      this.face(p.pos.x, p.pos.z, 4, dt);
      this.brake(dt);
      if (this.mark(0, 0.34) && d < 1.6) p.hit(15, this.pos.x, this.pos.z, { heavy: true, by: this });
      if (this.actT > this.actDur * 0.95) {
        this.act = 'none';
        this.cd = 1.3;
      }
      return;
    }
    if (this.act === 'reload') {
      const away = d < 8;
      if (away && G.world.nav.ok(this.pos.x - (dx / d) * 1.5, this.pos.z - (dz / d) * 1.5)) {
        this.vel.x = damp(this.vel.x, (-dx / d) * 1.2, 5, dt);
        this.vel.z = damp(this.vel.z, (-dz / d) * 1.2, 5, dt);
      } else this.brake(dt);
      this.face(p.pos.x, p.pos.z, 3, dt);
      if (this.actT > this.actDur) {
        this.loaded = 2;
        this.act = 'none';
      }
      return;
    }
    switch (this.alert) {
      case 'unaware':
        this.patrol(dt, 1.15);
        this.missing(dt);
        this.look = Math.sin(G.time * 0.7 + this.home.x) * 0.35;
        break;
      case 'suspicious':
        this.brake(dt);
        this.face(this.know.x, this.know.z, 2.4, dt);
        if (this.stateT > 2.2) this.setAlert(this.aware > 0.3 ? 'investigating' : 'recovering');
        break;
      case 'investigating':
        if (this.moveTo(this.know.x, this.know.z, 1.5, dt, 1.2)) {
          this.look = Math.sin(this.stateT * 1.8) * 0.9;
          if (this.stateT > 3.5) {
            this.setAlert('searching');
            this.goal = this.searchPoint();
          }
        }
        if (this.stateT > 22) this.setAlert('recovering');
        break;
      case 'searching': {
        const q = this.follow('eyes', 4.5);
        if (q) {
          this.goal = { x: q.x, z: q.z };
          this.waitT = 0;
          G.pursuit.tellWhy(q.blood ? 'Following your blood' : 'Following your prints');
          if (q.blood) this.bark('blood', 14);
          else this.bark('prints', 14);
          this.stateT = Math.min(this.stateT, 9);
        }
        this.waitT -= dt;
        if (this.waitT > 0) {
          this.brake(dt);
          this.look = Math.sin(this.stateT * 2) * 0.9;
        } else if (this.moveTo(this.goal.x, this.goal.z, 1.9, dt, 0.9)) {
          this.waitT = rnd.range(0.7, 1.7);
          this.searchN++;
          this.goal = this.searchPoint();
        }
        if (this.stateT > 24) {
          this.searchN = 0;
          this.setAlert('recovering');
        }
        break;
      }
      case 'recovering':
        this.patrol(dt, 1.2);
        if (this.stateT > 5) this.setAlert('unaware');
        break;
      default: {
        this.look = 0;
        if (G.time - this.know.t > 6.5) {
          this.setAlert('searching');
          this.goal = { x: this.know.x, z: this.know.z };
          this.aimT = 0;
          break;
        }
        this.setAlert(this.seen ? 'engaged' : 'hunting');
        if (this.club) return this.close(dt, d);
        if (d < 1.55 && this.cd <= 0 && this.seen && Tokens.room(0.34, this)) {
          this.begin('butt', 'shove', { rate: 0.95 });
          this.tell(0.34);
          this.say('ov', 0.9);
          this.aimT = 0;
          break;
        }
        // empty, and not fool enough to stand there
        if (this.loaded <= 0 && this.hideT < 1.9) {
          if (!this.hideT) this.hideAt = d > 5 && G.player.gun ? seekCover(this.pos.x, this.pos.y, this.pos.z, 6, p.pos, [Math.sin(this.yaw + Math.PI), Math.cos(this.yaw + Math.PI)]) : null;
          this.hideT += dt;
          if (this.hideAt && !this.moveTo(this.hideAt.x, this.hideAt.z, 3.7, dt, 0.45)) break;
          this.hideT = 9;
        }
        if (this.loaded <= 0) {
          this.hideT = 0;
          this.begin('reload', 'long_reload', { rate: 0.95 });
          sound.play('ram', { x: this.pos.x, y: 1.2, z: this.pos.z, v: 0.8, delay: 1 });
          this.bark('reload', 5);
          break;
        }
        if (this.seen && d < 19 && (this.aimT > 0 || Tokens.held.size < 2)) {
          this.face(p.pos.x, p.pos.z, 3.4, dt);
          this.strafeT -= dt;
          if (this.strafeT < 0) {
            this.strafeT = rnd.range(1, 2.4);
            this.strafe = rnd.pick([-1, 0, 1]);
          }
          const s = this.aimT > 0.25 ? 0 : this.strafe * 1.1;
          const sx = Math.cos(this.yaw) * s,
            sz = -Math.sin(this.yaw) * s;
          if (G.world.nav.ok(this.pos.x + sx * 0.7, this.pos.z + sz * 0.7)) {
            this.vel.x = damp(this.vel.x, sx, 6, dt);
            this.vel.z = damp(this.vel.z, sz, 6, dt);
          } else this.brake(dt);
          if (this.cd <= 0) {
            this.aimT += dt;
            if (this.aimT === dt) sound.play('cock', { x: this.pos.x, y: 1.4, z: this.pos.z, v: 1, ref: 5 });
            const tel = 1.15 / diff().aggro;
            if (this.aimT > tel) this.shoot(d);
          }
        } else if (p.cv && !p.aiming && d > 6 && d < 20 && G.time - this.know.t < 4.2) {
          // gone to ground: he keeps the gun on the place and waits for a head
          this.face(p.pos.x, p.pos.z, 3.4, dt);
          this.brake(dt);
          this.aimT = Math.min(this.aimT + dt, 0.55);
        } else {
          this.aimT = 0;
          const a = yawOf(-dx, -dz) + this.flank * 0.8;
          const R = this.seen ? 8 : 0;
          this.moveTo(R ? p.pos.x + Math.sin(a) * R : this.know.x, R ? p.pos.z + Math.cos(a) * R : this.know.z, 3.2, dt, 1);
        }
      }
    }
  }
  /** walk him down, circle, pick a moment */
  march: { x: number; z: number } | null = null;
  private hideT = 0;
  private hideAt: Spot | null = null;
  private close(dt: number, d: number) {
    const p = G.player;
    if (this.march) {
      this.moveTo(this.march.x, this.march.z, 1.5, dt, 0.3);
      this.face(p.pos.x, p.pos.z, 4, dt);
      return;
    }
    const clear = G.world.col.clear(this.pos.x, this.pos.y + 1.2, this.pos.z, p.pos.x, p.pos.y + 1.2, p.pos.z);
    if (!this.seen && G.time - this.know.t > 1) {
      this.moveTo(this.know.x, this.know.z, 3, dt, 0.8);
      return;
    }
    if (d > 3.1 || !clear) {
      this.moveTo(p.pos.x, p.pos.z, d > 5 ? 3.6 : 2.2, dt, 1.2);
      if (d > 3.1 && d < 4.6 && this.cd <= 0 && clear && rnd.next() < dt * 1.4 && Tokens.take(this)) this.throwBlow('rushin');
      return;
    }
    this.face(p.pos.x, p.pos.z, 6, dt);
    this.strafeT -= dt;
    if (this.strafeT < 0) {
      this.strafeT = rnd.range(0.8, 1.8);
      this.circ = rnd.pick([-1, 1, this.circ]);
    }
    const back = d < 1.45 ? -0.9 : d > 2.2 ? 0.9 : 0,
      f = this.yaw,
      s = this.circ * 0.85;
    const vx = Math.sin(f) * back + Math.cos(f) * s,
      vz = Math.cos(f) * back - Math.sin(f) * s;
    if (G.world.nav.ok(this.pos.x + vx * 0.6, this.pos.z + vz * 0.6)) {
      this.vel.x = damp(this.vel.x, vx, 7, dt);
      this.vel.z = damp(this.vel.z, vz, 7, dt);
    } else {
      this.circ *= -1;
      this.brake(dt);
    }
    if (this.cd <= 0 && p.alive && !p.fin && Tokens.take(this)) {
      const r = rnd.next();
      this.throwBlow(d < 1.5 && (p.guard || r < 0.25) ? 'kick' : r > 0.78 ? 'heavy' : 'swing');
    }
  }
  private throwBlow(b: string) {
    const B = BLOWS[b],
      T0 = B.hit / B.rate;
    if (!Tokens.room(T0, this)) {
      this.cd = 0.2;
      Tokens.drop(this);
      return;
    }
    this.blow = b;
    this.begin('blow', B.clip, { rate: B.rate, fade: 16 });
    this.tell(T0, B.red, b === 'kick' ? 'foot_R' : 'hand_R');
    if (B.red) this.say('ov_shout', 0.9, 2);
    else this.say('ov', 0.7, 1);
  }
  private strike(dt: number, d: number) {
    const B = BLOWS[this.blow],
      p = G.player,
      t = this.actT * B.rate;
    if (t < B.hit) {
      this.face(p.pos.x, p.pos.z, t < B.hit - 0.14 ? 5 : 1.2, dt);
      const s = t > B.hit - B.go ? clamp((d - 1.0) * 6, 0, B.sp) : d > 2 ? 0.8 : 0;
      this.vel.x = damp(this.vel.x, Math.sin(this.yaw) * s, 14, dt);
      this.vel.z = damp(this.vel.z, Math.cos(this.yaw) * s, 14, dt);
    } else this.brake(dt);
    if (this.mark(0, (B.hit - 0.1) / B.rate))
      sound.play('whoosh', { x: this.pos.x, y: 1.3, z: this.pos.z, v: 0.9, r: B.red ? 0.7 : 0.9 });
    if (this.mark(1, B.hit / B.rate)) {
      this.tellT = 0;
      const a = Math.abs(wrap(yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw));
      if (d < B.reach && a < B.arc)
        p.hit(B.dmg, this.pos.x, this.pos.z, { heavy: B.red || this.blow === 'kick', red: B.red, bleed: 0.15, by: this });
      if (B.red) {
        sound.play('slam', { x: this.pos.x, y: 0.2, z: this.pos.z, v: 0.7 });
        G.stage.fx.dust(this.pos.x + Math.sin(this.yaw), this.pos.y, this.pos.z + Math.cos(this.yaw), 8, 0.2, 0.4);
      }
    }
    if ((this.act as string) !== 'blow') return;
    if (B.next && t > B.hit + 0.28 && !(this.marks & 4)) {
      this.marks |= 4;
      if (rnd.next() < 0.6 * diff().aggro && d < 2.6) return this.throwBlow(B.next);
    }
    if (t > this.ch.an.dur(B.clip) * 0.95) {
      this.act = 'none';
      this.cd = rnd.range(0.7, 1.5) / diff().aggro;
      Tokens.drop(this);
    }
  }
  braced(h: HitInfo) {
    // hit too often by the same light blow he sets his feet and swings through it
    if (h.heavy || h.react === 'drive') {
      this.hits = 0;
      return false;
    }
    if (this.act === 'blow' && BLOWS[this.blow].red && this.tellT < 0.4) return true;
    if (!this.club || ++this.hits % 3) return false;
    if (this.act !== 'blow' && Tokens.take(this)) this.throwBlow(rnd.next() < 0.5 ? 'heavy' : 'back');
    return true;
  }
  private shoot(d: number) {
    this.aimT = 0;
    this.loaded--;
    this.cd = this.loaded ? 1.0 : 0.6;
    const p = G.player;
    const m = this.gun.localToWorld(V.set(0, 0.03, 0.95)).clone();
    const tx = p.pos.x - m.x,
      ty = p.pos.y + (p.crouching ? 0.75 : 1.15) - m.y,
      tz = p.pos.z - m.z,
      L = Math.hypot(tx, ty, tz);
    G.stage.fx.muzzle(m.x, m.y, m.z, tx / L, ty / L, tz / L, 1.6);
    sound.play('shotgun', { x: m.x, y: m.y, z: m.z, v: 1, ref: 9, wet: 0.35 });
    const Lt = G.world.lights.add(m.x, m.y, m.z, 0xffc070, 26, 13, { prio: 99, flicker: 0 });
    later(() => G.world.lights.remove(Lt), 70);
    this.ch.an.set('hi', 'long_fire', { loop: false, restart: true, fade: 22 });
    this.fired = 0.45;
    const off = Math.abs(wrap(yawOf(tx, tz) - this.yaw));
    const clear = G.world.col.clear(m.x, m.y, m.z, p.pos.x, p.pos.y + (p.crouching ? 0.75 : 1.15), p.pos.z, 'shot');
    const hitK = clear && off < 0.25 ? clamp(1.12 - d / 21, 0.1, 1) * clamp(1 - p.speed * 0.085, 0.45, 1) : 0;
    const n = Math.round(9 * hitK * rnd.range(0.65, 1.15));
    if (n > 0) p.hit(n * 3.1, this.pos.x, this.pos.z, { bleed: 0.5, heavy: n > 5, kind: 'shot' });
    G.pursuit.noise(this.pos.x, this.pos.z, 55, 'shot', 'world');
  }
  animate(dt: number) {
    this.fired = Math.max(0, this.fired - dt);
    if (this.act === 'none') {
      const hot = this.club && RANK[this.alert] >= 5;
      this.gaits(dt, hot ? 'o_guard' : 'idle', 'walk', 1.4, 'jog', 3.9, 2.4, 'lo');
      if (this.club) {
        if (!(this.ch.an.hi.cur === 'shout' && !this.ch.an.done('hi')))
          this.ch.an.set('hi', hot ? 'o_guard' : this.speed > 0.3 ? 'walk' : 'idle', { fade: 7 });
      } else if (this.fired <= 0 && !(this.ch.an.hi.cur === 'shout' && !this.ch.an.done('hi')))
        this.ch.an.set('hi', RANK[this.alert] >= 5 && (this.aimT > 0 || this.seen) ? 'long_aim' : 'long_idle', {
          fade: this.aimT > 0 ? 9 : 5,
        });
    }
    this.ch.update(dt);
    if (this.alert !== 'unaware' && this.act === 'none') {
      const p = G.player;
      const pitch = this.seen
        ? clamp(Math.atan2(p.pos.y + 1.1 - this.pos.y - 1.4, dist2(p.pos.x, p.pos.z, this.pos.x, this.pos.z)), -0.6, 0.6)
        : 0;
      this.aimSpine(this.look * 0.5, pitch);
    }
    if (this.lamp.on) {
      this.ch.bonePos('hips', V);
      this.lamp.x = V.x + Math.sin(this.yaw) * 0.7;
      this.lamp.y = V.y + 0.1;
      this.lamp.z = V.z + Math.cos(this.yaw) * 0.7;
    }
  }
  onDeath(h?: any) {
    Tokens.drop(this);
    if (h?.finisher) later(() => this.say('ov_die', 0.5), 200);
    else this.say('ov_die', 1);
    this.lamp.on = false;
    this.gun.visible = true;
  }
  dispose() {
    super.dispose();
    Tokens.drop(this);
    G.world.lights.remove(this.lamp);
  }
}
/** HOUNDS: scent first. They run the actual path you ran, lose it at water, and howl it to the men behind them. */
export class Hound extends Enemy {
  name = 'Hound';
  handler: Enemy | null = null;
  canKneel = false;
  howled = -99;
  private leap = 0;
  private circ = rnd.sign();
  private sniffT = 0;
  trailing = false;
  constructor(o: EnemyOpt) {
    super('hound', o, 1);
    this.maxHp = this.hp = 46;
    this.radius = 0.4;
    this.sight = 13;
    this.fov = 1.2;
    this.hearing = 1.4;
    this.poise = 60;
  }
  chest(v: T.Vector3) {
    return this.ch.bonePos('chest', v);
  }
  begin(act: string, clip: string, o: any = {}) {
    this.act = act;
    this.actT = 0;
    this.marks = 0;
    this.actDur = this.ch.an.dur(clip) / (o.rate ?? 1);
    this.ch.an.set('both', clip, { rate: o.rate ?? 1, loop: false, fade: o.fade ?? 16, restart: true });
  }
  kneel() {
    this.begin('stagger', 'hit');
  }
  hurtSound() {
    this.say('dog_yelp', 1, 0.3);
  }
  canTakedown() {
    return false;
  }
  shout() {
    this.howl();
  }
  howl() {
    if (G.time - this.howled < 14) return;
    this.howled = G.time;
    this.begin('howl', 'howl');
    this.say('dog_howl', 1);
    G.pursuit.alarm(this.pos.x, this.pos.z, 42, G.player.pos.x, G.player.pos.z, this);
    bus.emit('howl', this);
  }
  react(h: HitInfo) {
    if (h.stagger > 18) {
      this.begin('stagger', 'hit');
      this.hurtSound();
      this.cd = 0.8;
    }
  }
  think(dt: number) {
    const p = G.player;
    const dx = p.pos.x - this.pos.x,
      dz = p.pos.z - this.pos.z,
      d = Math.hypot(dx, dz);
    if (this.act === 'howl') {
      this.brake(dt);
      if (this.actT > this.actDur * 0.95) this.act = 'none';
      return;
    }
    if (this.act === 'stagger') {
      this.brake(dt);
      if (this.actT > this.actDur) this.act = 'none';
      return;
    }
    if (this.act === 'bite') {
      if (this.actT < 0.4) {
        this.brake(dt);
        this.face(p.pos.x, p.pos.z, 6, dt);
      } else if (this.actT < 0.72) {
        this.vel.x = Math.sin(this.yaw) * 7.4;
        this.vel.z = Math.cos(this.yaw) * 7.4;
        if (!this.leap && d < 1.05) {
          this.leap = 1;
          p.hit(12, this.pos.x, this.pos.z, { bleed: 0.65, by: this });
          this.say('dog_snarl', 1);
        }
      } else this.brake(dt);
      if (this.actT > this.actDur) {
        this.act = 'none';
        this.leap = 0;
        this.cd = rnd.range(1.5, 2.8) / diff().aggro;
        this.circ = rnd.sign();
        Tokens.drop(this);
      }
      return;
    }
    this.trailing = false;
    if (RANK[this.alert] >= 5) {
      if (G.time - this.know.t > 4) {
        this.setAlert('searching');
        return;
      }
      this.setAlert(d < 8 ? 'engaged' : 'hunting');
      if (this.seen && d < 4.6 && d > 1.4 && this.cd <= 0 && Tokens.take(this)) {
        this.begin('bite', 'attack', { rate: 1 });
        this.tell(0.5, false, 'head');
        this.say('dog_snarl', 1);
        this.leap = 0;
        return;
      }
      if (this.cd > 0 && d < 5) {
        const a = yawOf(-dx, -dz) + this.circ * 0.9;
        this.moveTo(p.pos.x + Math.sin(a) * 4.2, p.pos.z + Math.cos(a) * 4.2, 3.6, dt, 0.5);
        if (rnd.next() < dt) this.say('dog_growl', 0.8, 1);
      } else this.moveTo(this.know.x, this.know.z, 5.9, dt, 1.0);
      if (rnd.next() < dt * 0.9) this.say('dog_bark', 1, 0.4);
      return;
    }
    // nose down
    if (this.alert !== 'recovering') {
      const q = this.follow('scent', RANK[this.alert] >= 2 ? 7 : 3.2);
      if (q && RANK[this.alert] < 4) {
        this.aware = Math.max(this.aware, 0.6);
        this.interest(q.x, q.z, 'searching');
        this.say('dog_bark', 0.9, 1);
        G.pursuit.tellWhy('Has your scent');
        bus.emit('scent', this);
      } else if (q) {
        this.goal = { x: q.x, z: q.z };
        this.stateT = 0;
      }
      if (this.alert === 'searching') {
        const next = G.pursuit.tracks.find((t) => t.id > this.lastTrack && dist2(t.x, t.z, this.pos.x, this.pos.z) < 9);
        if (dist2(this.goal.x, this.goal.z, this.pos.x, this.pos.z) < 0.9 && next) {
          this.lastTrack = next.id;
          this.goal = { x: next.x, z: next.z };
          this.stateT = 0;
        }
        this.trailing = true;
        if (this.moveTo(this.goal.x, this.goal.z, 3.0, dt, 0.8) && !next) {
          this.sniffT += dt;
          if (this.sniffT > 3) {
            this.sniffT = 0;
            const s = this.searchPoint();
            this.goal = s;
            if (this.pos.y < WATER + 0.5) bus.emit('lostscent', this);
          }
        }
        if (this.stateT > 13) {
          this.setAlert('recovering');
          this.say('dog_growl', 0.6);
        }
        return;
      }
    }
    if (this.alert === 'suspicious' || this.alert === 'investigating') {
      if (this.moveTo(this.know.x, this.know.z, 2.4, dt, 1) && this.stateT > 3) this.setAlert('searching');
      this.goal = { x: this.know.x, z: this.know.z };
      return;
    }
    if (this.alert === 'recovering' && this.stateT > 6) this.setAlert('unaware');
    if (this.handler?.alive) {
      const h = this.handler,
        a = h.yaw + 0.8;
      this.moveTo(h.pos.x + Math.sin(a) * 1.7, h.pos.z + Math.cos(a) * 1.7, Math.max(1.3, h.speed * 1.25), dt, 0.7);
      if (h.speed < 0.2 && dist2(h.pos.x, h.pos.z, this.pos.x, this.pos.z) < 2.6) this.brake(dt);
    } else this.patrol(dt, 1.4);
  }
  animate(dt: number) {
    const an = this.ch.an;
    if (this.act === 'none') {
      const s = this.speed;
      if (s < 0.15) an.set('lo', this.alert === 'unaware' ? 'idle' : 'sniff', { fade: 8 });
      else {
        const rn = clamp((s - 1.8) / 1.4);
        an.phase += (s / (1.25 + (2.7 - 1.25) * rn)) * dt;
        an.gait(
          'lo',
          this.trailing && rn < 0.9
            ? [
                ['sniff', 0.35 * (1 - rn)],
                ['walk', 0.65 * (1 - rn)],
                ['run', rn],
              ]
            : [
                ['walk', 1 - rn],
                ['run', rn],
              ],
        );
        const st = Math.floor(an.phase * 2);
        if (st !== this.stepP) {
          this.stepP = st;
          this.footstep(s * 0.6);
        }
      }
    }
    this.ch.update(dt);
  }
  rayHit(o: T.Vector3, d: T.Vector3, max: number) {
    const dx = this.pos.x - o.x,
      dz = this.pos.z - o.z,
      L = Math.hypot(d.x, d.z) || 1e-6;
    if (Math.abs(dx * d.z - dz * d.x) / L > 1.4) return null;
    this.ch.g.updateMatrixWorld();
    const c = this.ch;
    let b: any = null;
    const t = (n: number, part: string) => {
      if (n >= 0 && n < max && (!b || n < b.t)) b = { t: n, part };
    };
    t(rayCapsule(o, d, c.bonePos('neck', V), c.bonePos('head', V2), 0.16), 'head');
    t(rayCapsule(o, d, c.bonePos('hips', V), c.bonePos('chest', V2), 0.24), 'body');
    V.copy(this.pos);
    V.y += 0.15;
    t(rayCapsule(o, d, V, c.bonePos('chest', V2), 0.16), 'legs');
    return b;
  }
  die(h: any) {
    if (!this.alive) return;
    this.alive = false;
    this.hp = 0;
    this.solid = false;
    this.act = 'dead';
    this.deadT = 0;
    G.stats.kills++;
    Tokens.drop(this);
    this.ch.an.set('lo', 'death', { loop: false, restart: true, fade: 16 });
    this.say('dog_yelp', 1);
    bus.emit('killed', { e: this, h });
    G.pursuit.disturb(this.pos.x, this.pos.z, true);
  }
  dispose() {
    super.dispose();
    Tokens.drop(this);
  }
}
void dampAngle;

/** one of the quiet, set to carry. It goes round, and goes round. It minds nothing but a blow, a man running into it, and being told */
export class Hand extends Hollow {
  name = 'Hollow';
  calm = true;
  private leg = 0;
  private wait = 0;
  private near = 0;
  /** what it is pushing */
  load: T.Object3D | null = null;
  constructor(
    o: EnemyOpt & { cast?: any },
    private round: number[][],
    start = 0,
    load?: T.Object3D | null,
  ) {
    super(o);
    this.leg = start % round.length;
    this.hiddenFoe = true;
    this.edge = 0;
    if (load) {
      this.load = load;
      G.scene.add(load);
      load.traverse((m) => (m.castShadow = true));
    }
    this.job = (dt) => this.carry(dt);
  }
  perceive(dt: number) {
    if (!this.calm) return super.perceive(dt);
    this.aware = 0;
    const p = G.player,
      d = dist2(p.pos.x, p.pos.z, this.pos.x, this.pos.z);
    if (G.mode !== 'play' || Math.abs(p.pos.y - this.pos.y) > 1.6) return;
    const v = Math.hypot(p.vel.x, p.vel.z);
    // run at it, or keep leaning on it
    this.near = d < 0.74 ? this.near + dt * (v > 3.4 ? 5 : 1) : Math.max(0, this.near - dt * 2);
    if (this.near > 1.1) this.stir();
  }
  notice() {
    if (!this.calm) super.notice();
  }
  hear(x: number, z: number, l: number, kind: string, by: string) {
    if (!this.calm) super.hear(x, z, l, kind, by);
    else if (kind === 'shot' && dist2(x, z, this.pos.x, this.pos.z) < 16) this.stir();
  }
  told(x: number, z: number) {
    if (!this.calm) super.told(x, z);
  }
  hit(h: any) {
    this.stir();
    super.hit(h);
  }
  /** it stops, and so do the ones beside it, and they all look round together */
  stir(first = true) {
    if (!this.calm || !this.alive) return;
    this.calm = false;
    this.job = null;
    this.hiddenFoe = false;
    this.edge = 1;
    this.know = { x: G.player.pos.x, z: G.player.pos.z, t: G.time };
    this.aware = 1.1;
    this.setAlert('hunting');
    this.say('hollow_scream', 0.8, 0.4);
    this.tip();
    if (first) {
      bus.emit('stirred', this);
      for (const e of G.enemies) if (e !== this && e instanceof Hand && dist2(e.pos.x, e.pos.z, this.pos.x, this.pos.z) < 6 && Math.abs(e.pos.y - this.pos.y) < 2) e.stir(false);
    }
  }
  private tip() {
    const l = this.load;
    if (!l) return;
    this.load = null;
    l.rotation.z = 1.2;
    l.position.y += 0.22;
    sound.play('clang', { x: l.position.x, y: l.position.y, z: l.position.z, v: 0.8, r: 0.8 });
    this.fallen = l;
  }
  private fallen: T.Object3D | null = null;
  private carry(dt: number) {
    if (this.wait > 0) {
      this.wait -= dt;
      this.brake(dt);
      return true;
    }
    const q = this.round[this.leg];
    if (this.moveTo(q[0], q[1], 1.25, dt, 0.45)) {
      this.wait = q[2] || 0;
      this.leg = (this.leg + 1) % this.round.length;
    }
    return true;
  }
  animate(dt: number) {
    super.animate(dt);
    const l = this.load;
    if (!l || !this.alive) return;
    const x = this.pos.x + Math.sin(this.yaw) * 0.72,
      z = this.pos.z + Math.cos(this.yaw) * 0.72;
    l.position.set(x, this.pos.y, z);
    l.rotation.y = this.yaw;
  }
  dispose() {
    this.load?.removeFromParent();
    this.fallen?.removeFromParent();
    super.dispose();
  }
}
