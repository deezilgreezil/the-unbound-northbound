import * as T from 'three';
import { G } from '../game/ctx';
import { Character, type CastName } from './character';
import { rayCapsule, type HitInfo } from './enemy';
import { Overseer } from './foes';
import type { Trap } from './trap';
import { Builder } from '../world/builder';
import { Collision } from '../world/collision';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { clamp, damp, dist2, rnd, turnTo, wrap, yawOf } from '../core/math';
import { diff } from '../core/settings';
import { spineTwist } from './pose';
const A = new T.Vector3(),
  B = new T.Vector3();
/** a teamster of the Order. He walks behind the Hollow with a handbell, and while it rings they do not feel anything */
export class Drover extends Overseer {
  ringT = 3.5;
  /** he has had enough */
  gone = false;
  bell: T.Mesh;
  constructor(o: any) {
    super({ ...o, club: true });
    this.maxHp = this.hp = 120;
    this.bell = G.world.one('works', 'bell', 0, 0, 0, 0, 0.17) as any;
    this.bell.removeFromParent();
    this.ch.an.bones.hand_L.add(this.bell);
    this.bell.position.set(0, 0.12, 0.05);
    this.bell.rotation.x = Math.PI;
  }
  /** once in a while, wherever he is */
  ring(dt: number) {
    if (!this.alive || this.gone || this.act === 'held') return;
    this.ringT -= dt;
    if (this.ringT > 0 || this.act !== 'none') return;
    this.ringT = 9;
    this.ch.an.set('hi', 'shout', { loop: false, restart: true });
    for (let k = 0; k < 4; k++)
      sound.play('bell', { x: this.pos.x, y: 1.6, z: this.pos.z, v: 0.5 - k * 0.07, r: 2.7 + (k % 2) * 0.12, ref: 9 });
    bus.emit('drove', this);
  }
}
type Act = 'idle' | 'paw' | 'charge' | 'skid' | 'jam' | 'up' | 'sweep' | 'flinch' | 'break' | 'spent';
/** THE YOKE. Two brothers who drove oxen, put under the thing they used to put on oxen. They cannot turn quickly and they cannot let go of each other. */
export class Yoke {
  id = 'yoke';
  isBoss = true;
  fin = '';
  L: Character;
  R: Character;
  beam = new T.Group();
  private bows: T.Object3D[] = [];
  pos = new T.Vector3();
  vel = new T.Vector3();
  yaw = 0;
  radius = 1.0;
  alive = true;
  active = false;
  dark = true;
  kneeling = false;
  solid = true;
  hiddenFoe = false;
  beaten = false;
  act: Act = 'idle';
  actT = 0;
  hp = 820;
  max = 820;
  /** iron pins still holding the bows shut */
  pins = 2;
  cd = 2;
  speed = 0;
  tellT = 0;
  tellRed = false;
  opt = { id: 'yoke' };
  know = { x: 0, z: 0, t: 0 };
  locked = 0;
  stun = 0;
  private marks = 0;
  private body = 0;
  private run = 0;
  private spin = 1;
  private hitOnce = false;
  private stepP = 0;
  private lamp: any;
  constructor(
    public home: { x: number; z: number; r: number },
    private traps: () => Trap[],
  ) {
    const mk = (n: CastName, s: number) => {
      const c = new Character(n, G.scene, s);
      c.ownMats();
      return c;
    };
    this.L = mk('hollow_b', 1.15);
    this.R = mk('hollow_b2', 1.1);
    const m = this.R.mats;
    for (const k in m) if (k !== 'eye') (m[k] as any).color?.multiplyScalar(0.8);
    const bb = new Builder(new Collision());
    bb.at(0, 0, 0);
    // an ox beam: thick in the middle, two saddles cut in it
    bb.beam('beam', [-1.18, 0.03, 0], [-0.3, 0.0, 0], 0.17);
    bb.beam('beam', [0.3, 0.0, 0], [1.18, 0.03, 0], 0.17);
    bb.beam('beam', [-0.42, 0.02, 0], [0.42, 0.02, 0], 0.22);
    bb.board('iron', 0, 0.02, 0, 0.13, 0.27, 0.27, { plank: false });
    this.beam.add(bb.mesh(G.world.mats));
    for (const s of [-1, 1]) {
      const g = new T.Group(),
        q = new Builder(new Collision());
      q.at(0, 0, 0);
      const P: number[][] = [];
      for (let k = 0; k <= 8; k++) {
        const a = (k / 8) * Math.PI;
        P.push([Math.cos(a) * 0.17, -0.1 - Math.sin(a) * 0.36, 0.02]);
      }
      for (let k = 0; k < 8; k++) q.beam('iron', P[k], P[k + 1], 0.045);
      q.beam('iron', [0.17, 0.16, 0.02], [0.17, -0.1, 0.02], 0.045);
      q.beam('iron', [-0.17, 0.16, 0.02], [-0.17, -0.1, 0.02], 0.045);
      q.beam('iron', [0.08, 0.14, 0.02], [0.27, 0.14, 0.02], 0.055);
      g.add(q.mesh(G.world.mats));
      g.position.x = s * 0.72;
      this.beam.add(g);
      this.bows.push(g);
    }
    G.scene.add(this.beam);
    this.lamp = G.world.lights.add(0, 0, 0, 0xffa050, 6, 11, { flicker: 0.1, prio: 5 });
  }
  /** whichever of them is closer to him */
  get ch() {
    const p = G.player.pos;
    return dist2(this.L.g.position.x, this.L.g.position.z, p.x, p.z) < dist2(this.R.g.position.x, this.R.g.position.z, p.x, p.z)
      ? this.L
      : this.R;
  }
  put(x: number, z: number, yaw = this.yaw) {
    this.pos.set(x, G.world.floorAt(x, z), z);
    this.yaw = yaw;
    this.vel.set(0, 0, 0);
    this.place(1 / 60);
  }
  private half(s: number) {
    return { x: this.pos.x + Math.cos(this.yaw) * 0.72 * s, z: this.pos.z - Math.sin(this.yaw) * 0.72 * s };
  }
  private yk = 1.6;
  private place(dt: number) {
    let y = 0;
    for (const [c, s] of [
      [this.L, 1],
      [this.R, -1],
    ] as [Character, number][]) {
      const h = this.half(s);
      c.g.position.set(h.x, damp(c.g.position.y || this.pos.y, G.world.col.floor(h.x, h.z, this.pos.y, 0.6).h, 14, dt), h.z);
      c.g.rotation.y = this.yaw;
    }
    if (this.off) return;
    for (const c of [this.L, this.R]) y += c.bonePos('neck', A).y * 0.5;
    this.yk = y;
    const l = this.L.bonePos('neck', A),
      r = this.R.bonePos('neck', B);
    this.beam.position.set((l.x + r.x) / 2 - Math.sin(this.yaw) * 0.06, y + 0.1, (l.z + r.z) / 2 - Math.cos(this.yaw) * 0.06);
    this.beam.rotation.set(0, this.yaw, Math.atan2(l.y - r.y, 1.44), 'YXZ');
  }
  /** the beam has been lifted off, and belongs to the scene now */
  off = false;
  say(n: string, v = 1, r = 1, gap = 0) {
    sound.play(n, { x: this.pos.x, y: this.pos.y + 1.6, z: this.pos.z, v, r, ref: 7, gap, wet: 0.3 });
  }
  chest(v: T.Vector3) {
    return this.ch.bonePos('spine_003', v);
  }
  both(clip: string, o: any = {}) {
    this.L.an.set('both', clip, { loop: false, fade: 12, restart: true, ...o });
    this.R.an.set('both', clip, { loop: false, fade: 12, restart: true, ...o, t: o.t ?? 0.08 });
  }
  begin(a: Act) {
    this.act = a;
    this.actT = 0;
    this.marks = 0;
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
    G.player.glints.put(() => (this.alive && this.tellT > 0 ? v.copy(this.beam.position) : null), red, 1.7, 0.35);
    bus.emit('tell', { e: this, t, red });
  }
  push(p: T.Vector3) {
    if (!this.solid) return;
    for (const s of [-1, 0, 1]) {
      const h = this.half(s),
        dx = p.x - h.x,
        dz = p.z - h.z,
        d = Math.hypot(dx, dz),
        m = 0.66;
      if (d < m && d > 1e-4 && Math.abs(p.y - this.pos.y) < 1.4) {
        p.x += (dx / d) * (m - d);
        p.z += (dz / d) * (m - d);
      }
    }
  }
  hear() {}
  told() {}
  shoved() {}
  canTakedown() {
    return false;
  }
  meleePart(hv: boolean) {
    return hv ? 'head' : 'body';
  }
  get open() {
    return this.kneeling;
  }
  /** brought to their knees: run into something, caught in steel, or made to hear a bigger bell */
  jam(t: number, why: string) {
    if (!this.alive || !this.active || this.act === 'spent' || this.act === 'jam') return false;
    this.begin('jam');
    this.stun = t;
    this.kneeling = true;
    this.tellT = 0;
    this.vel.set(0, 0, 0);
    this.both('kneel_in', { fade: 18 });
    this.say('hollow_scream', 1, 0.7);
    G.cam.shake(0.6);
    bus.emit('kneel', this);
    bus.emit('yokejam', why);
    return true;
  }
  opened() {
    this.tellT = 0;
    G.stage.fx.sparks(this.beam.position.x, this.beam.position.y, this.beam.position.z, 24, 0, 0.6, 0, 1.2);
    this.jam(2.6, 'turned');
  }
  hit(h: HitInfo) {
    if (!this.alive || !this.active || this.act === 'spent') return;
    const melee = h.kind === 'melee',
      k = this.kneeling ? 1.12 : this.act === 'skid' ? 0.8 : melee ? 0.34 : 0.4;
    this.hp -= (h.dmg * k) / diff().enemyHp;
    const fx = G.stage.fx;
    if (this.kneeling && melee) {
      // iron on iron: he is not hitting them, he is hitting what holds them
      const b = this.beam.position;
      fx.sparks(b.x, b.y, b.z, h.heavy ? 30 : 14, 0, 0.6, 0, 1.2);
      sound.play('clang', { x: b.x, y: b.y, z: b.z, v: h.heavy ? 0.9 : 0.55, r: 0.8 });
      sound.play('wood', { x: b.x, y: b.y, z: b.z, v: 0.7, r: 0.7 });
      fx.splinters(b.x, b.y, b.z, 6);
    } else {
      fx.blood(h.x, h.y, h.z, h.dx, h.dz, h.heavy ? 14 : 7, true);
      sound.play(melee ? 'hit' : 'flesh', { x: h.x, y: h.y, z: h.z, v: 1, r: 0.85 });
    }
    this.body += h.stagger * 0.5;
    if (this.pins === 2 && this.hp <= this.max * 0.5) {
      this.hp = this.max * 0.5;
      this.pop();
      return;
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.pins = 0;
      this.drop(1);
      this.begin('spent');
      this.kneeling = false;
      this.tellT = 0;
      this.solid = false;
      this.vel.set(0, 0, 0);
      this.both('kneel_loop', { loop: true, fade: 8 });
      bus.emit('yokespent', this);
      return;
    }
    if (!this.kneeling && this.body > 110 && (this.act === 'idle' || this.act === 'skid')) {
      this.body = 0;
      this.begin('flinch');
      this.both('x_flinch', { fade: 20 });
      this.say('hollow_hurt', 1, 0.7);
    }
  }
  /** a bow comes loose and hangs */
  private drop(i: number) {
    const g = this.bows[i],
      p = g.getWorldPosition(new T.Vector3());
    g.visible = false;
    G.stage.fx.sparks(p.x, p.y, p.z, 40, 0, 1, 0, 1.6);
    sound.play('irondoor', { x: p.x, y: p.y, z: p.z, v: 1, r: 1.5 });
    sound.play('clang', { x: p.x, y: 0.3, z: p.z, v: 1, r: 1.2 });
    G.cam.shake(0.7);
    G.hitstop = Math.max(G.hitstop, 0.16);
  }
  private pop() {
    this.pins = 1;
    this.kneeling = false;
    this.drop(0);
    this.begin('break');
    this.both('x_howl', { fade: 14 });
    this.say('hollow_scream', 1, 0.6);
    bus.emit('yokepin', 1);
  }
  rayHit(o: T.Vector3, d: T.Vector3, max: number) {
    let b: any = null;
    const t = (n: number, part: string) => {
      if (n >= 0 && n < max && (!b || n < b.t)) b = { t: n, part };
    };
    for (const c of [this.L, this.R]) {
      const dx = c.g.position.x - o.x,
        dz = c.g.position.z - o.z,
        L = Math.hypot(d.x, d.z) || 1e-6;
      if (Math.abs(dx * d.z - dz * d.x) / L > 1.3) continue;
      c.g.updateMatrixWorld();
      c.bonePos('head', A);
      B.copy(A);
      B.y += 0.1;
      t(rayCapsule(o, d, A, B, 0.15), 'head');
      t(rayCapsule(o, d, c.bonePos('hips', A), c.bonePos('neck', B), 0.25), 'body');
      for (const s of ['L', 'R']) t(rayCapsule(o, d, c.bonePos('thigh_' + s, A), c.bonePos('foot_' + s, B), 0.14), 'legs');
    }
    return b;
  }
  private drive(vx: number, vz: number, dt: number, k = 6) {
    this.vel.x = damp(this.vel.x, vx, k, dt);
    this.vel.z = damp(this.vel.z, vz, k, dt);
  }
  private think(dt: number, d: number, ang: number) {
    const p = G.player,
      agg = diff().aggro,
      last = this.pins < 2;
    switch (this.act) {
      case 'idle': {
        // a wide slow turn, like anything built for pulling in a straight line
        if (this.away <= 0) this.yaw = turnTo(this.yaw, this.yaw + ang, (last ? 1.5 : 1.15) * dt);
        const s = d > 3.2 ? (last ? 2.1 : 1.6) : d > 1.7 ? 0.8 : 0;
        const k = Math.max(0, Math.cos(ang));
        // he has gone indoors, where they cannot follow. They do not stand in the doorway: they back off to run at it
        if (this.away <= 0 && p.pos.z < 7.7 && Math.abs(p.pos.x) < 4.6 && this.pos.z < 14) this.away = 4;
        if (this.away > 0) {
          // they are no good close to. They drag off to where there is room to run
          this.away -= dt;
          const h = this.home,
            fx = p.pos.x > h.x ? -5.5 : 5.5,
            a = wrap(yawOf(h.x + fx - this.pos.x, h.z + 5.5 - this.pos.z) - this.yaw),
            v = 2.9 * Math.max(0.25, Math.cos(a));
          this.yaw = turnTo(this.yaw, this.yaw + a, 3.4 * dt);
          this.drive(Math.sin(this.yaw) * v, Math.cos(this.yaw) * v, dt);
          if (this.away <= 0 || dist2(this.pos.x, this.pos.z, h.x + fx, h.z + 5.5) < 1.6 || d > 9.5) {
            this.away = 0;
            this.cd = 0.5;
          }
          break;
        }
        this.drive(Math.sin(this.yaw) * s * k, Math.cos(this.yaw) * s * k, dt);
        if (this.cd > 0 || !p.alive || G.mode !== 'play' || p.fin) break;
        if (d < 3.1 && (Math.abs(ang) > 0.6 || rnd.next() < 0.6)) {
          this.begin('sweep');
          this.spin = ang >= 0 ? 1 : -1;
          this.hitOnce = false;
          this.both('x_slash', { fade: 16, rate: 0.9 });
          this.tell(0.72 / (last ? 1.12 : 1));
          this.say('warden_grunt', 1, 1.2);
        } else if (d > 3.6 && Math.abs(ang) < 0.55) {
          this.begin('paw');
          this.both('x_howl', { fade: 14, rate: 1.3 });
          this.tell(1.05 / agg + 0.25, true);
          this.say('hollow', 1, 0.55);
        } else this.cd = 0.25;
        break;
      }
      case 'paw': {
        const T0 = 1.05 / agg;
        this.drive(-Math.sin(this.yaw) * 0.5, -Math.cos(this.yaw) * 0.5, dt);
        if (this.actT < T0 - 0.2) this.yaw = turnTo(this.yaw, this.yaw + ang, 2.2 * dt);
        if (this.actT > T0) {
          this.begin('charge');
          this.run = this.sweeps = 0;
          this.hitOnce = false;
          this.say('hollow_scream', 1, 0.62);
        }
        break;
      }
      case 'charge': {
        const v = last ? 9.4 : 8.4;
        if (d > 3 && Math.abs(ang) < 1) this.yaw = turnTo(this.yaw, this.yaw + ang, 0.42 * dt);
        this.drive(Math.sin(this.yaw) * v, Math.cos(this.yaw) * v, dt, 9);
        if (!this.hitOnce && this.touch(0.62)) {
          this.hitOnce = true;
          p.hit(32 * G.mercy, this.pos.x, this.pos.z, { heavy: true, red: true, bleed: 0.4, by: this });
        }
        if (this.snare()) break;
        if (this.actT > 2.0 || this.run > 17 || (this.hitOnce && this.actT > 0.5)) this.slow();
        break;
      }
      case 'skid':
        this.drive(0, 0, dt, 3);
        if (this.actT > (last ? 1.0 : 1.35)) {
          this.act = 'idle';
          this.cd = (last && this.twice < 1 ? 0.1 : rnd.range(0.7, 1.4)) / agg;
          this.twice = this.twice < 1 ? this.twice + 1 : 0;
        }
        break;
      case 'sweep': {
        const r = last ? 1.12 : 1,
          t = this.actT * r;
        this.drive(0, 0, dt);
        if (t < 0.5) this.yaw -= this.spin * 0.7 * dt;
        else if (t < 1.1) {
          if (this.mark(0, 0.5 / r)) sound.play('whoosh', { x: this.pos.x, y: 1.4, z: this.pos.z, v: 1, r: 0.55 });
          this.yaw += this.spin * 5.2 * dt;
          if (!this.hitOnce && this.mark(1, 0.72 / r)) this.hitOnce = false;
          if (!this.hitOnce && t > 0.72 && this.touch(0.85, 1.45)) {
            this.hitOnce = true;
            this.tellT = 0;
            p.hit(19 * G.mercy, this.pos.x, this.pos.z, { heavy: true, bleed: 0.2, by: this });
          }
        }
        if (this.act === 'sweep' && t > 1.45) {
          this.act = 'idle';
          this.cd = rnd.range(0.6, 1.2) / agg;
          if (++this.sweeps > 1) {
            this.sweeps = 0;
            this.away = 4.5;
          }
        }
        break;
      }
      case 'jam':
        this.vel.set(0, 0, 0);
        if (this.mark(0, 0.55)) this.both('kneel_loop', { loop: true, fade: 12 });
        this.stun -= dt;
        if (this.stun <= 0) {
          this.kneeling = false;
          this.begin('up');
          this.both('kneel_out', { rate: 1.1 });
        }
        break;
      case 'up':
        if (this.actT > 0.75) {
          this.act = 'idle';
          this.cd = 0.35;
        }
        break;
      case 'flinch':
        this.drive(0, 0, dt);
        if (this.actT > 0.5) this.act = 'idle';
        break;
      case 'break':
        this.drive(0, 0, dt);
        if (this.actT > 1.9) {
          this.act = 'idle';
          this.cd = 0.3;
        }
        break;
    }
  }
  private twice = 0;
  private sweeps = 0;
  private away = 0;
  private slow() {
    this.begin('skid');
    this.tellT = 0;
    G.stage.fx.dust(this.pos.x, this.pos.y + 0.1, this.pos.z, 14, 0.2, 0.6);
    sound.play('step_dirt', { x: this.pos.x, y: 0, z: this.pos.z, v: 1, r: 0.6 });
  }
  /** is he under the front edge of the beam, or either end of it */
  private touch(r: number, w = 1.05) {
    const p = G.player.pos,
      dx = p.x - this.pos.x,
      dz = p.z - this.pos.z,
      f = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw),
      s = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw);
    return Math.abs(s) < w + 0.3 && f > -0.5 - (w > 1.1 ? 0.5 : 0) && f < 0.55 + r;
  }
  private snare() {
    for (const t of this.traps())
      if (!t.shut && !t.gone && dist2(t.x, t.z, this.pos.x, this.pos.z) < 1.15) {
        t.bite(this, 4.4);
        this.jam(5, 'steel');
        return true;
      }
    return false;
  }
  update(dt: number) {
    this.actT += dt;
    const p = G.player;
    if (this.active && this.act !== 'spent' && this.alive) {
      this.cd -= dt;
      this.tellT = Math.max(0, this.tellT - dt);
      const dx = p.pos.x - this.pos.x,
        dz = p.pos.z - this.pos.z,
        d = Math.hypot(dx, dz);
      this.think(dt, d, wrap(yawOf(dx, dz) - this.yaw));
      const ox = this.pos.x,
        oz = this.pos.z;
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      // two bodies wide, so both of them have to fit
      for (const s of [-1, 1]) {
        const h = this.half(s);
        A.set(h.x, this.pos.y, h.z);
        G.world.col.resolve(A, 0.42, 1.8);
        this.pos.x += A.x - h.x;
        this.pos.z += A.z - h.z;
      }
      const H = this.home,
        q = dist2(this.pos.x, this.pos.z, H.x, H.z);
      let edge = false;
      if (q > H.r) {
        edge = true;
        this.pos.x = H.x + ((this.pos.x - H.x) / q) * H.r;
        this.pos.z = H.z + ((this.pos.z - H.z) / q) * H.r;
      }
      // the meeting house is in the way of anything this wide
      if (this.pos.z < 8.9) this.pos.z = 8.9;
      const want = Math.hypot(this.vel.x, this.vel.z) * dt,
        got = ((this.pos.x - ox) * this.vel.x + (this.pos.z - oz) * this.vel.z) / (Math.hypot(this.vel.x, this.vel.z) || 1);
      this.run += Math.max(0, got);
      if (this.act === 'charge' && this.actT > 0.22 && want > 0.02 && got < want * 0.4) {
        if (edge) this.slow();
        else {
          sound.play('slam', { x: this.pos.x, y: 1, z: this.pos.z, v: 1, ref: 9 });
          sound.play('woodfall', { x: this.pos.x, y: 1, z: this.pos.z, v: 1 });
          G.stage.fx.splinters(
            this.pos.x + Math.sin(this.yaw) * 0.8,
            this.pos.y + 1.5,
            this.pos.z + Math.cos(this.yaw) * 0.8,
            26,
          );
          G.stage.fx.dust(this.pos.x, this.pos.y + 0.2, this.pos.z, 20, 0.3, 0.8);
          G.hitstop = Math.max(G.hitstop, 0.12);
          this.jam(5.2, 'wall');
        }
      }
      // fire takes hold of them as it does anybody
      if (this.act === 'charge')
        for (const b of G.world.burn)
          if (b.k > 1 && dist2(b.x, b.z, this.pos.x, this.pos.z) < 1.5) {
            sound.play('ignite', { x: this.pos.x, y: 1, z: this.pos.z, v: 1 });
            for (let i = 0; i < 20; i++) G.stage.fx.embers(this.pos.x, this.pos.y + 1, this.pos.z, 0.8, 1);
            this.jam(4, 'fire');
            break;
          }
      this.pos.y = damp(this.pos.y, G.world.col.floor(this.pos.x, this.pos.z, this.pos.y, 0.6).h, 14, dt);
    }
    this.speed = damp(this.speed, Math.hypot(this.vel.x, this.vel.z), 12, dt);
    this.gait(dt);
    this.L.update(dt);
    this.R.update(dt);
    if ((this.act === 'idle' || this.act === 'charge' || this.act === 'paw') && !this.off)
      for (const c of [this.L, this.R]) spineTwist(c.an, 0, this.act === 'charge' ? 0.3 : 0.12, this.yaw);
    this.place(dt);
    this.light();
  }
  private gait(dt: number) {
    const mv = this.act === 'idle' || this.act === 'charge' || this.act === 'skid';
    if (!mv || G.mode === 'cine') return;
    const k = clamp(this.speed / 0.5),
      j = clamp((this.speed - 2.6) / 2);
    for (const [c, o] of [
      [this.L, 0],
      [this.R, 0.5],
    ] as [Character, number][]) {
      const an = c.an;
      an.phase = this.ph + o * (1 - j) + o * 0.24 * j;
      if (k < 0.05) an.set('both', 'x_idle', { fade: 6 });
      else
        an.gait('both', [
          ['x_idle', 1 - k],
          ['x_walk', k * (1 - j)],
          ['x_run', k * j],
        ]);
    }
    this.ph += (this.speed / (1.45 + 2.9 * j)) * dt;
    const s = Math.floor(this.ph * 2);
    if (s !== this.stepP && this.speed > 0.3) {
      this.stepP = s;
      sound.play('step_dirt', { x: this.pos.x, y: 0, z: this.pos.z, v: clamp(0.5 + this.speed / 9), r: 0.62, ref: 6 });
      if (this.speed > 4) G.cam.shake(0.1);
    }
    if (rnd.next() < dt * 0.35) this.say('hollow', 0.8, 0.7, 2.5);
  }
  private ph = 0;
  private light() {
    const L = this.lamp,
      cx = G.stage.cam.position.x - this.pos.x,
      cz = G.stage.cam.position.z - this.pos.z,
      cl = Math.hypot(cx, cz) || 1;
    L.on = this.alive;
    L.power = 6.5;
    L.x = this.pos.x + (cx / cl) * 1.9;
    L.y = this.pos.y + 2.5;
    L.z = this.pos.z + (cz / cl) * 1.9;
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 8);
    for (const b of this.bows) b.traverse((m: any) => m.isMesh && (m.userData.k = pulse));
  }
  finish() {}
  dispose() {
    this.L.dispose();
    this.R.dispose();
    this.beam.removeFromParent();
    G.world.lights.remove(this.lamp);
  }
}
