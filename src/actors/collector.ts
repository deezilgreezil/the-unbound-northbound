import * as T from 'three';
import { G, later } from '../game/ctx';
import { Character } from './character';
import { rayCapsule, type HitInfo } from './enemy';
import { Spine } from './widow';
import { addHull, inkify } from '../render/ink';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { clamp, damp, dist2, lerp, rnd, smooth, turnTo, wrap, yawOf } from '../core/math';
import { diff } from '../core/settings';
import { crackedGlass, type Mirror } from '../world/landing';
const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3();
let limbGeo: T.BufferGeometry | null = null,
  limbMat: T.Material | null = null;
const LEN = 3;
/** one long root, thick at the hip and fine as a finger at the end */
function limb() {
  if (!limbGeo) {
    const n = 22,
      m = 7,
      p: number[] = [],
      c: number[] = [],
      ix: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        r = 0.115 * Math.pow(1 - t, 0.8) + 0.012 + 0.022 * Math.max(0, Math.sin(t * 21)) * (1 - t);
      for (let j = 0; j < m; j++) {
        const a = (j / m) * 6.283 + t * 2.2,
          q = r * (1 + 0.24 * Math.sin(j * 2.4 + i * 1.7));
        p.push(Math.cos(a) * q, Math.sin(a) * q, -t * LEN);
        const red = (j * 5 + i * 3) % 11 < 2 && t < 0.86;
        c.push(red ? 0.3 : 0.062 - t * 0.03, red ? 0.022 : 0.026 - t * 0.012, red ? 0.012 : 0.026 - t * 0.01);
      }
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = i * m + j,
          b = i * m + ((j + 1) % m);
        ix.push(a, a + m, b, b, a + m, b + m);
      }
    limbGeo = new T.BufferGeometry();
    limbGeo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    limbGeo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    limbGeo.setIndex(ix);
    limbGeo.computeVertexNormals();
    limbMat = inkify(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: T.DoubleSide }), 'prop');
  }
  const s = new Spine(limbGeo, limbMat!, LEN, 12);
  G.scene.add(s.m);
  addHull(s.m);
  return s;
}
interface Leg {
  s: Spine;
  a: number;
  /** where its point is, where it is going, and how far through the step */
  p: T.Vector3;
  from: T.Vector3;
  to: T.Vector3;
  k: number;
  /** out from under the dress */
  out: number;
  want: number;
  hit: T.Vector3 | null;
}
type Act = 'idle' | 'fan' | 'lash' | 'stab' | 'whirl' | 'rush' | 'look' | 'smash' | 'reel' | 'change' | 'spent';
/** MADAME BEAUMONT, THE COLLECTOR. She has had every glass in the house covered. She does not walk, she arrives; and the more he takes off her, the more of her there is. */
export class Collector {
  id = 'collector';
  isBoss = true;
  fin = '';
  ladyC: Character;
  trueC: Character;
  legs: Leg[] = [];
  pos = new T.Vector3();
  vel = new T.Vector3();
  yaw = 0;
  radius = 0.7;
  alive = true;
  active = false;
  dark = true;
  kneeling = false;
  solid = true;
  hiddenFoe = false;
  beaten = false;
  act: Act = 'idle';
  actT = 0;
  max = 1080;
  hp = 1080;
  phase = 1;
  cd = 1.6;
  speed = 0;
  tellT = 0;
  tellRed = false;
  opt = { id: 'collector' };
  know = { x: 0, z: 0, t: 0 };
  locked = 0;
  stun = 0;
  lift = 0;
  private marks = 0;
  private body = 0;
  private hitOnce = false;
  private n = 0;
  private spin = 1;
  private glass: Mirror | null = null;
  private at = new T.Vector3();
  private sway = 0;
  private lamp: any;
  private last: Act = 'idle';
  /** for a while after breaking one she keeps her eyes off the walls */
  shy = 0;
  constructor(
    public home: { x: number; z: number; hx: number; hz: number },
    private mirrors: Mirror[],
  ) {
    this.ladyC = new Character('beaumont', G.scene, 1.0);
    this.trueC = new Character('collector', G.scene, 1.0);
    this.trueC.g.visible = false;
    for (const c of [this.ladyC, this.trueC]) c.an.set('both', 'stand', { loop: true, fade: 99 });
    for (let i = 0; i < 6; i++) {
      const s = limb();
      s.m.visible = false;
      this.legs.push({
        s,
        a: ((i + 0.5) / 6) * Math.PI * 2,
        p: new T.Vector3(),
        from: new T.Vector3(),
        to: new T.Vector3(),
        k: 1,
        out: 0,
        want: 0,
        hit: null,
      });
    }
    this.lamp = G.world.lights.add(0, 0, 0, 0xffb48a, 5, 9, { flicker: 0.08, prio: 5 });
  }
  get ch() {
    return this.phase > 1 ? this.trueC : this.ladyC;
  }
  put(x: number, z: number, yaw = this.yaw) {
    this.pos.set(x, G.world.floorAt(x, z), z);
    this.yaw = yaw;
    this.vel.set(0, 0, 0);
    for (const l of this.legs) {
      this.rest(l, l.p);
      l.from.copy(l.p);
      l.to.copy(l.p);
      l.k = 1;
    }
    this.place(1 / 60);
  }
  say(n: string, v = 1, r = 1, gap = 0) {
    sound.play(n, { x: this.pos.x, y: this.pos.y + 1.7 + this.lift, z: this.pos.z, v, r, ref: 7, gap, wet: 0.35 });
  }
  chest(v: T.Vector3) {
    return this.ch.bonePos('spine_003', v);
  }
  play(clip: string, o: any = {}) {
    this.ch.an.set('both', clip, { loop: false, fade: 12, restart: true, ...o });
  }
  private calm(fade = 6) {
    this.ch.an.set('both', 'stand', { loop: true, fade });
  }
  begin(a: Act) {
    this.act = a;
    this.actT = 0;
    this.marks = 0;
    this.hitOnce = false;
  }
  private mark(n: number, t: number) {
    if (!(this.marks & (1 << n)) && this.actT >= t) {
      this.marks |= 1 << n;
      return true;
    }
    return false;
  }
  tell(t: number, red = false, f?: () => T.Vector3) {
    this.tellT = t;
    this.tellRed = red;
    const v = new T.Vector3();
    G.player.glints.put(
      () => (this.alive && this.tellT > 0 ? (f ? f() : this.ch.bonePos('hand_R', v)) : null),
      red,
      red ? 1.7 : 1.3,
      0.35,
    );
    bus.emit('tell', { e: this, t, red });
  }
  push(p: T.Vector3) {
    if (!this.solid) return;
    const dx = p.x - this.pos.x,
      dz = p.z - this.pos.z,
      d = Math.hypot(dx, dz),
      m = this.phase > 1 ? 0.8 : 0.72;
    if (d < m && d > 1e-4) {
      p.x += (dx / d) * (m - d);
      p.z += (dz / d) * (m - d);
    }
  }
  hear() {}
  told() {}
  shoved() {}
  canTakedown() {
    return false;
  }
  meleePart(hv: boolean) {
    return hv && this.phase === 1 ? 'head' : 'body';
  }
  get open() {
    return this.kneeling;
  }
  /** her stroke turned aside */
  opened() {
    if (this.act === 'spent' || this.act === 'change') return;
    this.tellT = 0;
    G.stage.fx.sparks(this.pos.x, this.pos.y + 1.4 + this.lift, this.pos.z, 20, 0, 0.6, 0, 1.2);
    this.begin('reel');
    this.stun = 1.7;
    this.play('x_flinch', { fade: 20 });
    this.say('hollow_hurt', 1, 1.5);
  }
  // ---- what she cannot bear
  /** a cloth has come down somewhere in the room */
  see(m: Mirror) {
    if (!this.alive || !this.active || this.act === 'spent' || this.act === 'change' || this.act === 'look') return false;
    if (m.broken || this.shy > 0 || dist2(m.x, m.z, this.pos.x, this.pos.z) > 8.5) return false;
    this.glass = m;
    this.begin('look');
    this.stun = this.phase === 1 ? 5.0 : 4.2;
    this.tellT = 0;
    this.vel.set(0, 0, 0);
    this.play('n_hurt', { fade: 10, loop: true });
    this.say('hollow_scream', 0.9, 1.55);
    bus.emit('kneel', this);
    bus.emit('glass', m);
    return true;
  }
  private shatter(m: Mirror) {
    if (m.broken) return;
    m.broken = true;
    (m.glass.material as T.MeshBasicMaterial).map = crackedGlass();
    (m.glass.material as T.MeshBasicMaterial).color.set(0x6a7078);
    m.shards.visible = true;
    const nx = Math.sin(m.yaw),
      nz = Math.cos(m.yaw);
    for (let k = 0; k < 3; k++) G.stage.fx.sparks(m.x + nx * 0.2, m.y + 1 + k * 0.6, m.z + nz * 0.2, 14, nx, 0.6, nz, 1.6);
    for (let k = 0; k < 4; k++)
      later(() => sound.play('drink', { x: m.x, y: m.y + 1.5 - k * 0.4, z: m.z, v: 1, r: 1.25 + k * 0.33, ref: 9 }), k * 55);
    sound.play('clang', { x: m.x, y: m.y + 1.5, z: m.z, v: 0.5, r: 2.2 });
    G.cam.shake(0.4);
    bus.emit('glassbroken', m);
  }
  // ---- hurt
  hit(h: HitInfo) {
    if (!this.alive || !this.active || this.act === 'spent' || this.act === 'change') return;
    const melee = h.kind === 'melee',
      k = this.kneeling ? 1.16 : this.act === 'reel' ? 0.8 : melee ? 0.42 : 0.44;
    this.hp -= (h.dmg * k) / diff().enemyHp;
    const fx = G.stage.fx;
    fx.blood(h.x, h.y, h.z, h.dx, h.dz, h.heavy ? 16 : 8, true);
    sound.play(melee ? 'hit' : 'flesh', { x: h.x, y: h.y, z: h.z, v: 1, r: 1.1 });
    if (!this.kneeling && rnd.next() < 0.5) this.say('hollow_hurt', 0.8, 1.45, 1.4);
    this.body += h.stagger * 0.5;
    const edge = this.phase === 1 ? 0.66 : this.phase === 2 ? 0.32 : 0;
    if (this.hp <= this.max * edge) {
      this.hp = this.max * edge;
      if (this.phase < 3) return this.change();
      this.hp = 0;
      this.begin('spent');
      this.kneeling = false;
      this.tellT = 0;
      this.solid = false;
      this.vel.set(0, 0, 0);
      this.play('kneel_loop', { loop: true, fade: 8 });
      this.say('hollow_scream', 1, 1.2);
      bus.emit('collectorspent', this);
      return;
    }
    if (!this.kneeling && this.body > 95 && (this.act === 'idle' || this.act === 'rush')) {
      this.body = 0;
      this.begin('reel');
      this.stun = 0.55;
      this.play('x_flinch', { fade: 20, rate: 1.3 });
    }
  }
  /** something she was holding in place lets go */
  private change() {
    this.begin('change');
    this.kneeling = false;
    this.tellT = 0;
    this.vel.set(0, 0, 0);
    this.play('x_howl', { fade: 14, rate: 0.8 });
    this.say('hollow_scream', 1, 1.3);
    G.cam.shake(0.6);
  }
  private become() {
    const fx = G.stage.fx;
    this.phase++;
    if (this.phase === 2) {
      this.ladyC.g.visible = false;
      this.trueC.g.visible = true;
      this.trueC.an.set('both', 'x_howl', { loop: false, fade: 99, restart: true, t: 0.7, rate: 0.8 });
      for (const l of this.legs) l.want = 1;
    }
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57;
      fx.blood(this.pos.x, this.pos.y + 1.1, this.pos.z, Math.sin(a), Math.cos(a), 22, true);
    }
    fx.dust(this.pos.x, this.pos.y + 0.2, this.pos.z, 18, 0.3, 0.8);
    sound.play('flesh', { x: this.pos.x, y: 1, z: this.pos.z, v: 1, r: 0.6 });
    sound.play('collapse', { x: this.pos.x, y: 1, z: this.pos.z, v: 0.7, r: 1.4 });
    G.cam.shake(0.9);
    G.hitstop = Math.max(G.hitstop, 0.14);
    bus.emit('collectorphase', this.phase);
  }
  rayHit(o: T.Vector3, d: T.Vector3, max: number) {
    let b: any = null;
    const t = (n: number, part: string) => {
      if (n >= 0 && n < max && (!b || n < b.t)) b = { t: n, part };
    };
    const c = this.ch,
      dx = this.pos.x - o.x,
      dz = this.pos.z - o.z,
      L = Math.hypot(d.x, d.z) || 1e-6;
    if (Math.abs(dx * d.z - dz * d.x) / L > 1.4) return null;
    c.g.updateMatrixWorld();
    c.bonePos('head', A);
    B.copy(A);
    B.y += 0.12;
    t(rayCapsule(o, d, A, B, 0.15), 'head');
    t(rayCapsule(o, d, c.bonePos('hips', A), c.bonePos('neck', B), 0.24), 'body');
    A.copy(this.pos);
    A.y += 0.2;
    B.copy(this.pos);
    B.y += 0.9 + this.lift;
    t(rayCapsule(o, d, A, B, 0.45), 'legs');
    return b;
  }
  private drive(vx: number, vz: number, dt: number, k = 6) {
    this.vel.x = damp(this.vel.x, vx, k, dt);
    this.vel.z = damp(this.vel.z, vz, k, dt);
  }
  /** where a point rests when nothing is asked of it */
  private rest(l: Leg, v: T.Vector3) {
    const r = lerp(0.3, 1.45, l.out),
      a = this.yaw + l.a;
    v.set(this.pos.x + Math.sin(a) * r, 0, this.pos.z + Math.cos(a) * r);
    v.y = G.world.col.floor(v.x, v.z, this.pos.y + 0.4, 0.6).h;
    return v;
  }
  private strike(p: { x: number; z: number }, dmg: number, r: number, red: boolean, by = 1) {
    const P = G.player;
    G.stage.fx.dust(p.x, this.pos.y + 0.05, p.z, 8, 0.2, 0.5);
    G.stage.fx.splinters(p.x, this.pos.y + 0.1, p.z, 7);
    sound.play('wood', { x: p.x, y: this.pos.y, z: p.z, v: 1, r: 0.8 });
    if (dist2(P.pos.x, P.pos.z, p.x, p.z) < r && this.mayHit(by))
      P.hit(dmg * G.mercy, this.pos.x, this.pos.z, { heavy: true, red, bleed: 0.3, by: this });
  }
  private lastHit = -9;
  private mayHit(_: number) {
    if (G.time - this.lastHit < 0.35) return false;
    this.lastHit = G.time;
    return true;
  }
  private think(dt: number, d: number, ang: number) {
    const p = G.player,
      agg = diff().aggro,
      P = this.phase;
    switch (this.act) {
      case 'idle': {
        this.yaw = turnTo(this.yaw, this.yaw + ang, (P === 1 ? 3.4 : 2.7 + P * 0.3) * dt);
        // any glass left bare will do it, if she comes near enough
        for (const m of this.mirrors)
          if (this.shy <= 0 && m.open && !m.broken && m.k > 0.6 && dist2(m.x, m.z, this.pos.x, this.pos.z) < 5.5) {
            this.see(m);
            return;
          }
        const near = P === 1 ? 1.7 : 2.3,
          s = d > near + 0.5 ? (P === 1 ? 1.9 : P === 2 ? 2.3 : 3.0) : d < near - 0.7 ? -1.4 : 0,
          sx = Math.cos(this.yaw) * this.spin * (d < 4.5 ? 0.9 : 0.25),
          sz = -Math.sin(this.yaw) * this.spin * (d < 4.5 ? 0.9 : 0.25);
        this.drive(Math.sin(this.yaw) * s + sx, Math.cos(this.yaw) * s + sz, dt);
        if (rnd.next() < dt * 0.3) this.spin = -this.spin;
        if (this.cd > 0 || !p.alive || G.mode !== 'play' || p.fin) break;
        const L: [Act, number][] =
          P === 1
            ? [
                ['fan', d < 2.5 ? 3 : 0],
                ['lash', d > 1.9 && d < 5.6 ? 1.4 : 0],
              ]
            : [
                ['fan', d < 2.8 ? 1.5 : 0],
                ['stab', d < 5.6 ? 1.8 : 0],
                ['whirl', d < 3.2 ? 1.1 : 0],
                ['rush', d > 3.4 ? 1.8 : 0],
              ];
        let t = 0;
        for (const q of L) {
          if (q[0] === this.last) q[1] *= 0.4;
          t += q[1];
        }
        if (t <= 0) {
          this.cd = 0.2;
          break;
        }
        let r = rnd.next() * t;
        for (const q of L)
          if ((r -= q[1]) <= 0) {
            this.go(q[0]);
            break;
          }
        break;
      }
      case 'fan': {
        // a closed fan, and a hand that comes round after it
        const two = this.n > 0,
          T0 = two ? 0.42 : 0.66;
        this.drive(
          this.actT < T0 ? Math.sin(this.yaw) * (d > 1.5 ? 2.6 : 0) : 0,
          this.actT < T0 ? Math.cos(this.yaw) * (d > 1.5 ? 2.6 : 0) : 0,
          dt,
        );
        if (this.actT < T0 - 0.1) this.yaw = turnTo(this.yaw, this.yaw + ang, 4.4 * dt);
        if (this.mark(0, T0 - 0.08)) sound.play('whoosh', { x: this.pos.x, y: 1.4, z: this.pos.z, v: 0.9, r: 1.25 });
        if (this.mark(1, T0) && d < (P === 1 ? 2.0 : 2.4) && Math.abs(ang) < 1 && this.mayHit(1))
          p.hit((P === 1 ? 10 : 13) * G.mercy, this.pos.x, this.pos.z, { heavy: two, bleed: 0.25, by: this });
        if (this.act === 'fan' && this.actT > T0 + 0.42) {
          if (this.n > 0) {
            this.n--;
            if (this.n > 0) {
              this.begin('fan');
              this.play('x_slash', { fade: 18, rate: 1.4 });
              this.tell(0.42);
              break;
            }
          }
          this.rest0(rnd.range(0.6, 1.1));
        }
        break;
      }
      case 'lash': {
        // the hem lifts, and it is not a foot
        const l = this.legs[this.front(ang)];
        this.drive(0, 0, dt);
        if (this.actT < 0.62) {
          this.yaw = turnTo(this.yaw, this.yaw + ang, 2.6 * dt);
          this.at.set(this.pos.x + Math.sin(this.yaw) * 4.7, this.pos.y, this.pos.z + Math.cos(this.yaw) * 4.7);
        }
        if (this.mark(0, 0.05)) {
          this.n = this.front(ang);
          this.legs[this.n].want = 0.4;
        }
        const q = this.legs[this.n];
        if (this.actT > 0.55 && this.actT < 0.82)
          q.hit = C.set(this.pos.x - Math.sin(this.yaw) * 0.4, this.pos.y + 2.5, this.pos.z - Math.cos(this.yaw) * 0.4).clone();
        if (this.mark(1, 0.84)) {
          q.want = 1;
          q.out = 1;
          q.hit = this.at.clone();
          sound.play('whoosh', { x: this.pos.x, y: 1, z: this.pos.z, v: 1, r: 0.7 });
        }
        if (this.mark(2, 0.94)) {
          G.stage.fx.splinters(this.at.x, this.at.y + 0.1, this.at.z, 10);
          sound.play('wood', { x: this.at.x, y: this.at.y, z: this.at.z, v: 1, r: 0.8 });
          const f = this.fwd(p.pos);
          if (f.f > 0.2 && f.f < 5 && Math.abs(f.s) < 0.62 && this.mayHit(1))
            p.hit(20 * G.mercy, this.pos.x, this.pos.z, { heavy: true, red: true, bleed: 0.4, by: this });
        }
        if (this.actT > 1.5) {
          q.hit = null;
          q.want = 0;
          this.rest0(rnd.range(0.7, 1.2));
        }
        void l;
        break;
      }
      case 'stab': {
        // three points, one after another, where he is standing
        this.drive(0, 0, dt);
        this.yaw = turnTo(this.yaw, this.yaw + ang, 1.8 * dt);
        const N = P === 2 ? 3 : 4,
          gap = P === 2 ? 0.52 : 0.42;
        for (let i = 0; i < N; i++) {
          const t0 = 0.5 + i * gap,
            q = this.legs[(this.n + i * 2 + (i > 2 ? 1 : 0)) % 6];
          if (this.mark(i * 2, t0 - 0.4)) {
            q.hit = new T.Vector3(p.pos.x + p.vel.x * 0.12, this.pos.y + 1.7, p.pos.z + p.vel.z * 0.12);
            if (i) this.tell(0.4, true, () => q.p);
          }
          if (this.mark(i * 2 + 1, t0) && q.hit) {
            q.hit.y = this.pos.y;
            const h = q.hit;
            later(() => {
              if (this.act !== 'spent') this.strike(h, 17, 0.78, true);
              if (q.hit === h) q.hit = null;
            }, 90);
          }
        }
        if (this.actT > 0.5 + N * gap + 0.35) this.rest0(rnd.range(0.8, 1.4));
        break;
      }
      case 'whirl': {
        this.drive(0, 0, dt);
        const t = this.actT;
        if (t > 0.72 && t < 1.32) {
          if (this.mark(0, 0.72)) sound.play('whoosh', { x: this.pos.x, y: 1, z: this.pos.z, v: 1, r: 0.55 });
          this.yaw += this.spin * 11 * dt;
          if (!this.hitOnce && d < 2.9 && d > 0.2) {
            this.hitOnce = true;
            this.tellT = 0;
            p.hit(16 * G.mercy, this.pos.x, this.pos.z, { heavy: true, bleed: 0.2, by: this });
          }
        }
        if (this.act === 'whirl' && t > 1.75) this.rest0(rnd.range(0.8, 1.3));
        break;
      }
      case 'rush': {
        const T0 = 0.72 / agg;
        if (this.actT < T0) {
          this.yaw = turnTo(this.yaw, this.yaw + ang, 3.4 * dt);
          this.drive(-Math.sin(this.yaw) * 0.8, -Math.cos(this.yaw) * 0.8, dt);
        } else {
          if (this.mark(0, T0)) this.say('hollow_scream', 1, 1.35);
          const v = this.actT < T0 + 0.75 ? (P === 2 ? 8.6 : 9.6) : 0;
          this.yaw = turnTo(this.yaw, this.yaw + ang, (d > 2 ? 1.0 : 0) * dt);
          this.drive(Math.sin(this.yaw) * v, Math.cos(this.yaw) * v, dt, v ? 10 : 4);
          if (!this.hitOnce && v && d < 1.35 && this.mayHit(1)) {
            this.hitOnce = true;
            p.hit(21 * G.mercy, this.pos.x, this.pos.z, { heavy: true, red: true, bleed: 0.4, by: this });
          }
          if (this.actT > T0 + 1.25) {
            if (P === 3 && this.n > 0 && d > 2.6) {
              this.n--;
              this.go('rush', true);
            } else this.rest0(rnd.range(0.8, 1.3));
          }
        }
        break;
      }
      case 'look': {
        const m = this.glass!;
        const a = yawOf(m.x - this.pos.x, m.z - this.pos.z),
          q = dist2(m.x, m.z, this.pos.x, this.pos.z);
        this.yaw = turnTo(this.yaw, a, 6 * dt);
        this.drive(q > 2.3 ? Math.sin(a) * 1.5 : 0, q > 2.3 ? Math.cos(a) * 1.5 : 0, dt);
        if (this.mark(0, 0.45)) this.kneeling = true;
        if (this.mark(1, 1.4)) this.say('hollow', 0.9, 1.5);
        this.stun -= dt;
        if (this.stun <= 0) {
          this.kneeling = false;
          this.begin('smash');
          this.play('x_slash', { fade: 14, rate: 1.1 });
          this.say('hollow_scream', 1, 1.5);
        }
        break;
      }
      case 'smash': {
        const m = this.glass!;
        const q = dist2(m.x, m.z, this.pos.x, this.pos.z);
        if (this.actT < 0.4 && q > 1.4) this.drive(Math.sin(this.yaw) * 7, Math.cos(this.yaw) * 7, dt, 12);
        else this.drive(0, 0, dt, 12);
        if (this.mark(0, 0.42)) this.shatter(m);
        if (this.actT > 1.0) {
          this.shy = this.phase === 1 ? 5 : 6;
          this.rest0(0.35);
        }
        break;
      }
      case 'reel':
        this.drive(-Math.sin(this.yaw) * 0.8, -Math.cos(this.yaw) * 0.8, dt);
        this.stun -= dt;
        if (this.stun <= 0) this.rest0(0.3);
        break;
      case 'change':
        this.drive(0, 0, dt);
        if (this.mark(0, 0.8)) this.become();
        if (this.actT > 2.1) {
          this.rest0(0.4);
        }
        break;
    }
  }
  private rest0(cd: number) {
    this.last = this.act;
    this.act = 'idle';
    this.actT = 0;
    this.cd = cd / diff().aggro;
    for (const l of this.legs) l.hit = null;
    this.calm();
  }
  private go(a: Act, again = false) {
    this.begin(a);
    const agg = diff().aggro;
    if (a === 'fan') {
      this.n = this.phase === 1 ? 2 : 3;
      this.play('x_slash', { fade: 16, rate: 1.05 });
      this.tell(0.66);
    }
    if (a === 'lash') {
      this.play('n_beckon', { fade: 12 });
      this.tell(0.9, true, () => this.legs[this.n % 6].p);
      this.say('hollow', 0.8, 1.6);
    }
    if (a === 'stab') {
      this.n = (rnd.next() * 6) | 0;
      this.play('x_howl', { fade: 12, rate: 0.9 });
      this.tell(0.5, true, () => this.legs[this.n].p);
      this.say('hollow', 1, 1.2);
    }
    if (a === 'whirl') {
      this.spin = rnd.sign();
      this.play('x_slash', { fade: 12, rate: 0.7 });
      this.tell(0.72);
    }
    if (a === 'rush') {
      if (!again) this.n = 1;
      this.play('x_howl', { fade: 14, rate: 1.4 });
      this.tell(0.72 / agg, true, () => this.chest(C));
    }
  }
  private fwd(p: { x: number; z: number }) {
    const dx = p.x - this.pos.x,
      dz = p.z - this.pos.z;
    return { f: dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw), s: dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw) };
  }
  private front(ang: number) {
    let b = 0,
      v = 9;
    this.legs.forEach((l, i) => {
      const q = Math.abs(wrap(l.a - ang));
      if (q < v) ((v = q), (b = i));
    });
    return b;
  }
  /** as she is at the end of it, whatever she was when she fell */
  bare() {
    this.phase = 3;
    this.ladyC.g.visible = false;
    this.trueC.g.visible = true;
  }
  /** nothing of her left to fight; the scene has her now */
  update(dt: number) {
    this.actT += dt;
    this.tellT = Math.max(0, this.tellT - dt);
    const p = G.player;
    if (this.active && this.act !== 'spent' && this.alive) {
      this.cd -= dt;
      this.shy -= dt;
      const dx = p.pos.x - this.pos.x,
        dz = p.pos.z - this.pos.z,
        d = Math.hypot(dx, dz);
      this.think(dt, d, wrap(yawOf(dx, dz) - this.yaw));
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      A.copy(this.pos);
      G.world.col.resolve(A, 0.5, 1.8);
      const H = this.home;
      this.pos.x = clamp(A.x, H.x - H.hx, H.x + H.hx);
      this.pos.z = clamp(A.z, H.z - H.hz, H.z + H.hz);
      this.pos.y = damp(this.pos.y, G.world.col.floor(this.pos.x, this.pos.z, this.pos.y, 0.6).h, 12, dt);
      if (rnd.next() < dt * 0.25) this.say('hollow', 0.6, this.phase === 1 ? 1.7 : 1.25, 3);
    }
    for (const m of this.mirrors) {
      if (!m.open && m.k <= 0) continue;
      m.k = Math.min(1, m.k + dt * 1.7);
      m.cloth.position.y = m.y + 3.2 - m.k * m.k * 3.1;
      m.cloth.scale.y = lerp(1, 0.06, smooth(0.45, 1, m.k));
      m.cloth.rotation.x = -0.2 * m.k;
    }
    this.speed = damp(this.speed, Math.hypot(this.vel.x, this.vel.z), 12, dt);
    this.lift = damp(this.lift, this.phase > 1 && this.act !== 'spent' ? (this.act === 'look' ? 0.25 : 0.58) : 0, 4, dt);
    this.ladyC.update(dt);
    if (this.phase > 1) this.trueC.update(dt);
    this.place(dt);
    this.light();
  }
  private place(dt: number) {
    this.sway += dt * (1.4 + this.speed);
    const c = this.ch,
      bob = this.phase > 1 ? Math.sin(this.sway * 2.1) * 0.04 : 0;
    c.g.position.set(this.pos.x, this.pos.y + this.lift + bob, this.pos.z);
    const f = this.fwdV(),
      lean = this.phase > 1 ? clamp(f / 14, -0.2, 0.45) : clamp(f / 26, -0.06, 0.1);
    c.g.rotation.set(lean, this.yaw, this.phase > 1 ? Math.sin(this.sway) * 0.05 : 0, 'YXZ');
    c.shade.position.y = 0.015 - this.lift;
    // the points under her
    const busy = this.legs.filter((l) => l.k < 1).length;
    this.legs.forEach((l, i) => {
      l.out = damp(l.out, l.want, l.want > l.out ? 5 : 7, dt);
      l.s.m.visible = l.out > 0.05;
      if (!l.s.m.visible) {
        this.rest(l, l.p);
        l.from.copy(l.p);
        l.to.copy(l.p);
        return;
      }
      if (l.hit) {
        l.p.lerp(l.hit, 1 - Math.exp(-17 * dt));
        l.from.copy(l.p);
        l.to.copy(l.p);
        l.k = 1;
      } else {
        this.rest(l, A);
        A.x += this.vel.x * 0.16;
        A.z += this.vel.z * 0.16;
        if (l.k >= 1 && l.p.distanceTo(A) > 0.62 && (busy < 3 || l.p.distanceTo(A) > 1.4)) {
          l.from.copy(l.p);
          l.to.copy(A);
          l.k = 0;
        }
        if (l.k < 1) {
          l.k = Math.min(1, l.k + dt * (4.2 + this.speed * 0.9));
          l.p.lerpVectors(l.from, l.to, smooth(0, 1, l.k));
          l.p.y += Math.sin(l.k * Math.PI) * 0.36;
          if (l.k >= 1) sound.play('wood', { x: l.p.x, y: l.p.y, z: l.p.z, v: 0.32, r: 1.5 + i * 0.07, ref: 4, gap: 0.05 });
        }
      }
      const h = C.copy(this.pos);
      const a = this.yaw + l.a;
      h.y += 0.78 + this.lift;
      h.x += Math.sin(a) * 0.1;
      h.z += Math.cos(a) * 0.1;
      const hx = h.x,
        hy = h.y,
        hz = h.z,
        D = Math.hypot(l.p.x - hx, l.p.z - hz),
        up = lerp(0.1, 0.75, l.out) + Math.max(0, l.p.y - this.pos.y) * 0.5,
        k1x = hx + (l.p.x - hx) * 0.42,
        k1z = hz + (l.p.z - hz) * 0.42,
        k1y = Math.max(hy, l.p.y) + up * clamp(D, 0.4, 1.4),
        k2x = hx + (l.p.x - hx) * 0.96,
        k2z = hz + (l.p.z - hz) * 0.96,
        k2y = l.p.y + (hy - l.p.y) * 0.7 + up * 0.4;
      l.s.bend(
        (t, v) => {
          const u = 1 - t,
            b0 = u * u * u,
            b1 = 3 * u * u * t,
            b2 = 3 * u * t * t,
            b3 = t * t * t;
          return v.set(
            hx * b0 + k1x * b1 + k2x * b2 + l.p.x * b3,
            hy * b0 + k1y * b1 + k2y * b2 + l.p.y * b3,
            hz * b0 + k1z * b1 + k2z * b2 + l.p.z * b3,
          );
        },
        lerp(0.5, 1, l.out),
      );
    });
  }
  private fwdV() {
    return this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw);
  }
  private light() {
    const L = this.lamp,
      cx = G.stage.cam.position.x - this.pos.x,
      cz = G.stage.cam.position.z - this.pos.z,
      cl = Math.hypot(cx, cz) || 1;
    L.on = this.alive;
    L.power = 5;
    L.x = this.pos.x + (cx / cl) * 1.7;
    L.y = this.pos.y + 2.2 + this.lift;
    L.z = this.pos.z + (cz / cl) * 1.7;
  }
  finish() {}
  dispose() {
    this.ladyC.dispose();
    this.trueC.dispose();
    for (const l of this.legs) l.s.m.removeFromParent();
    G.world.lights.remove(this.lamp);
  }
}
