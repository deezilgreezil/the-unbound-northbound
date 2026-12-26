import * as T from 'three';
import { G, later } from '../game/ctx';
import { Character } from './character';
import { rayCapsule, Tokens, type HitInfo } from './enemy';
import { Hollow } from './foes';
import { addHull, inkify } from '../render/ink';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { clamp, damp, dist2, lerp, rnd, turnTo, wrap, yawOf } from '../core/math';
import { diff, settings } from '../core/settings';
const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3();
/** ONE OF THE CONGREGATION. They walked into this on their own feet. What is done with them now is not theirs to choose, and they can be got out of it. */
export class Kin extends Hollow {
  /** standing in the ring with the others, or sent out of it */
  ring = false;
  slot = 0;
  /** the one he is speaking through */
  voice = false;
  freed = false;
  lead: Shepherd | null = null;
  name = 'Hollow';
  constructor(o: {
    id: string;
    x: number;
    z: number;
    yaw?: number;
    sister?: boolean;
    tint?: number;
    route?: number[][];
    still?: boolean;
  }) {
    super({ ...o, cast: o.sister ? 'sister' : 'brother' } as any);
    this.maxHp = this.hp = 74;
    if (o.tint)
      for (const q in this.ch.mats)
        if (!q.startsWith('skin') && q !== 'eye' && q !== 'hair') (this.ch.mats[q] as any).color?.multiply(new T.Color(o.tint));
  }
  think(dt: number) {
    if (this.lead) {
      // his hold on them has gone slack: on their knees until he takes it up again
      if (this.lead.slack > 0 && this.act !== 'kneel' && this.act !== 'held') {
        this.begin('kneel', 'kneel_in', { fade: 12 });
        this.kneelFor = this.lead.slack;
        Tokens.drop(this);
      }
      if (this.ring) {
        if (this.busyTick(dt)) return;
        const h = this.lead.home,
          a = this.slot + this.lead.turn,
          r = this.lead.ringR,
          x = h.x + Math.sin(a) * r,
          z = h.z + Math.cos(a) * r,
          d = dist2(x, z, this.pos.x, this.pos.z);
        if (d > 0.45) {
          const v = Math.min(1.6, d * 1.5);
          this.vel.x = damp(this.vel.x, ((x - this.pos.x) / d) * v, 6, dt);
          this.vel.z = damp(this.vel.z, ((z - this.pos.z) / d) * v, 6, dt);
        } else this.brake(dt);
        this.face(this.lead.pos.x, this.lead.pos.z, 3, dt);
        this.ch.morph('mouth', this.lead.singing && !this.freed ? 0.3 + 0.25 * Math.sin(G.time * 5 + (this.voice ? 0.9 : 0)) : 0);
        return;
      }
    }
    super.think(dt);
  }
  perceive(dt: number) {
    if (this.ring) return;
    super.perceive(dt);
  }
  hit(h: HitInfo) {
    if (this.freed || !this.alive) return;
    if (this.lead) {
      if (this.voice && this.lead.active) {
        G.stage.fx.blood(h.x, h.y, h.z, h.dx, h.dz, 5, true);
        sound.play('hit', { x: h.x, y: h.y, z: h.z, v: 1 });
        this.lead.snap(this);
        return;
      }
      if (this.ring) {
        // the wrong one. They hardly notice, and he does
        this.vel.x += h.dx * 1.5;
        this.vel.z += h.dz * 1.5;
        sound.play('hit', { x: h.x, y: h.y, z: h.z, v: 0.8 });
        this.begin('stagger', 'stagger', { rate: 1.2, fade: 22 });
        this.lead.wrong(this);
        return;
      }
      if (this.hp - h.dmg / diff().enemyHp <= 0) {
        G.stage.fx.blood(h.x, h.y, h.z, h.dx, h.dz, 9, true);
        sound.play('hit', { x: h.x, y: h.y, z: h.z, v: 1 });
        this.free();
        return;
      }
    }
    super.hit(h);
  }
  /** nobody has hold of them. They sit down where they are and find out who that is */
  free() {
    if (this.freed) return;
    this.freed = true;
    this.voice = this.ring = false;
    if (G.player.grabber === this) G.player.release(false);
    Tokens.drop(this);
    this.alive = false;
    this.dark = false;
    this.solid = false;
    this.kneeling = false;
    this.deadT = 0;
    this.act = 'dead';
    this.tellT = 0;
    this.vel.set(0, 0, 0);
    this.air = null;
    this.ch.morph('mouth', 0);
    this.ch.an.set('both', 'kneel_in', { fade: 10, loop: false, restart: true });
    later(() => this.freed && this.ch.an.set('both', 'n_grief', { fade: 5, loop: true }), 900);
    sound.play('gasp', { x: this.pos.x, y: this.pos.y + 1.4, z: this.pos.z, v: 0.9, r: rnd.range(0.9, 1.15) });
    bus.emit('unheld', this);
  }
  update(dt: number) {
    super.update(dt);
    // still breathing
    if (this.freed && this.deadT >= 4.5 && dist2(this.pos.x, this.pos.z, G.player.pos.x, G.player.pos.z) < 26) this.ch.update(dt);
  }
  afterDeath(dt: number) {
    if (!this.freed) super.afterDeath(dt);
  }
  die(h: any) {
    if (this.lead) return this.free();
    this.riseAt = -1;
    super.die(h);
  }
}
let crookGeo: T.BufferGeometry | null = null,
  crookMat: T.Material | null = null;
/** seven feet of root grown into the shape he asked it for */
function crook() {
  if (!crookGeo) {
    const c = new T.CatmullRomCurve3(
        [
          [0, -1.0, 0],
          [0.03, -0.4, 0.01],
          [-0.02, 0.3, 0],
          [0.02, 1.0, -0.01],
          [0.0, 1.42, 0.02],
          [0.0, 1.78, 0.16],
          [0.0, 1.93, 0.42],
          [0.01, 1.82, 0.68],
          [0.0, 1.54, 0.76],
          [0.0, 1.36, 0.64],
        ].map((q) => new T.Vector3(...(q as [number, number, number]))),
      ),
      n = 34,
      m = 7,
      f = c.computeFrenetFrames(n, false),
      p: number[] = [],
      col: number[] = [],
      ix: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        q = c.getPointAt(t),
        r = lerp(0.052, 0.02, t) + 0.014 * Math.max(0, Math.sin(t * 24));
      for (let j = 0; j < m; j++) {
        const a = (j / m) * 6.283 + t * 6,
          s = r * (1 + 0.22 * Math.sin(j * 2.4 + i * 1.7));
        A.copy(q)
          .addScaledVector(f.normals[i], Math.cos(a) * s)
          .addScaledVector(f.binormals[i], Math.sin(a) * s);
        p.push(A.x, A.y, A.z);
        const hot = (j * 5 + i * 3) % 11 < 2;
        col.push(hot ? 0.42 : 0.075, hot ? 0.05 : 0.036, hot ? 0.015 : 0.034);
      }
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = i * m + j,
          b = i * m + ((j + 1) % m);
        ix.push(a, a + m, b, b, a + m, b + m);
      }
    crookGeo = new T.BufferGeometry();
    crookGeo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    crookGeo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    crookGeo.setIndex(ix);
    crookGeo.computeVertexNormals();
    crookMat = inkify(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: T.DoubleSide }), 'prop');
  }
  const g = new T.Group(),
    o = new T.Mesh(crookGeo, crookMat!);
  o.castShadow = true;
  g.add(o);
  addHull(o as any);
  return g;
}
type Act = 'idle' | 'palm' | 'peal' | 'call' | 'hook' | 'sweep' | 'slam' | 'open' | 'reel' | 'change' | 'spent';
/** REVEREND MALACHI VOSS, THE SHEPHERD. Nothing reaches him while he has other people to feel it for him. */
export class Shepherd {
  id = 'shepherd';
  isBoss = true;
  fin = '';
  manC: Character;
  trueC: Character;
  staff: T.Group;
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
  max = 1000;
  hp = 1000;
  phase = 1;
  cd = 2;
  speed = 0;
  tellT = 0;
  tellRed = false;
  opt = { id: 'shepherd' };
  know = { x: 0, z: 0, t: 0 };
  locked = 0;
  lift = 0;
  flock: Kin[] = [];
  /** seconds for which nobody is held */
  slack = 0;
  turn = 0;
  ringR = 9.2;
  singing = true;
  private marks = 0;
  private body = 0;
  private n = 0;
  private spin = 1;
  private at = new T.Vector3();
  private last: Act = 'idle';
  private lamp: any;
  private wave: T.Mesh;
  private waveT = 9;
  private waveHit = false;
  private callCd = 6;
  private swapT = 0;
  private dull = -9;
  constructor(public home: { x: number; z: number; hx: number; hz: number }) {
    // everything of his already lands harder there; he need not last longer as well
    if (settings.difficulty === 'harrowing') this.max = this.hp = 800;
    this.manC = new Character('voss', G.scene, 1.0);
    this.trueC = new Character('shepherd', G.scene, 1.0);
    this.trueC.g.visible = false;
    for (const c of [this.manC, this.trueC]) c.an.set('both', 'stand', { loop: true, fade: 99 });
    this.staff = crook();
    this.trueC.hold(this.staff, 'haft');
    this.lamp = G.world.lights.add(0, 0, 0, 0xff9a5a, 5, 9, { flicker: 0.08, prio: 5 });
    const g = new T.RingGeometry(0.94, 1, 56, 1);
    g.rotateX(-Math.PI / 2);
    this.wave = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        color: 0xff7a30,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: T.AdditiveBlending,
        fog: false,
        side: T.DoubleSide,
      }),
    );
    this.wave.visible = false;
    G.scene.add(this.wave);
  }
  get ch() {
    return this.phase > 1 ? this.trueC : this.manC;
  }
  put(x: number, z: number, yaw = this.yaw) {
    this.pos.set(x, G.world.floorAt(x, z), z);
    this.yaw = yaw;
    this.vel.set(0, 0, 0);
    this.place();
  }
  say(n: string, v = 1, r = 1, gap = 0) {
    sound.play(n, { x: this.pos.x, y: this.pos.y + 1.7, z: this.pos.z, v, r, ref: 7, gap, wet: 0.35 });
  }
  chest(v: T.Vector3) {
    return this.ch.bonePos('spine_003', v);
  }
  play(clip: string, o: any = {}) {
    this.ch.an.set('both', clip, { loop: false, fade: 12, restart: true, ...o });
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
    G.player.glints.put(() => (this.alive && this.tellT > 0 ? this.ch.bonePos('hand_R', v) : null), red, red ? 1.7 : 1.3, 0.35);
    bus.emit('tell', { e: this, t, red });
  }
  push(p: T.Vector3) {
    if (!this.solid) return;
    const dx = p.x - this.pos.x,
      dz = p.z - this.pos.z,
      d = Math.hypot(dx, dz),
      m = this.phase > 1 ? 0.85 : 0.7;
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
  meleePart() {
    return 'body';
  }
  get open() {
    return this.kneeling;
  }
  /** a stroke turned aside */
  opened() {
    if (this.act === 'spent' || this.act === 'change' || this.act === 'open') return;
    this.tellT = 0;
    this.begin('reel');
    this.play('x_flinch', { fade: 20 });
    this.say('hollow_hurt', 1, 0.8);
  }
  // ---------------------------------------------------------------- the ones he holds
  ringed() {
    return this.flock.filter((k) => k.ring && !k.freed);
  }
  held() {
    return this.flock.filter((k) => !k.freed);
  }
  get voice() {
    return this.flock.find((k) => k.voice && !k.freed) || null;
  }
  /** nothing hurts him that he can hand to somebody else */
  get shielded() {
    return this.slack <= 0 && this.phase < 3 && !!this.voice;
  }
  /** he begins to speak through one of them */
  through() {
    for (const k of this.flock) k.voice = false;
    const L = this.ringed();
    if (!L.length) return;
    // somebody across the ring, never the one at the player's elbow
    const p = G.player.pos;
    L.sort((a, b) => dist2(b.pos.x, b.pos.z, p.x, p.z) - dist2(a.pos.x, a.pos.z, p.x, p.z));
    L[(rnd.next() * Math.min(3, L.length)) | 0].voice = true;
    this.swapT = 0;
  }
  wrong(k: Kin) {
    void k;
    if (G.time - this.dull < 6) return;
    this.dull = G.time;
    bus.emit('wrongvoice', this);
  }
  /** the right one, struck: every thread goes at once */
  snap(k: Kin) {
    if (!this.alive || this.act === 'spent' || this.act === 'change') return;
    k.free();
    this.slack = this.phase === 1 ? 5.6 : this.phase === 2 ? 5.2 : 4.2;
    this.begin('open');
    this.tellT = 0;
    this.vel.set(0, 0, 0);
    this.kneeling = true;
    this.play('n_hurt', { fade: 14, loop: true });
    this.say('hollow_scream', 1, 0.7);
    this.waveT = 9;
    G.cam.shake(0.6);
    G.hitstop = Math.max(G.hitstop, 0.1);
    G.sense.root = Math.max(0, G.sense.root - 25);
    for (const q of this.held())
      sound.play('gasp', { x: q.pos.x, y: 1.4, z: q.pos.z, v: 0.5, r: rnd.range(0.85, 1.2), gap: 0.04 });
    bus.emit('kneel', this);
    bus.emit('snapped', this);
  }
  // ---------------------------------------------------------------- hurt
  hit(h: HitInfo) {
    if (!this.alive || !this.active || this.act === 'spent' || this.act === 'change') return;
    const fx = G.stage.fx;
    if (this.shielded) {
      // it goes into somebody else
      const L = this.ringed();
      this.hp -= (h.dmg * 0.05) / diff().enemyHp;
      const q = L[(rnd.next() * L.length) | 0];
      if (q) {
        const v = q.chest(A);
        fx.blood(v.x, v.y, v.z, rnd.range(-1, 1), rnd.range(-1, 1), 6, true);
        if (q.act === 'none') q.begin('stagger', 'stagger', { rate: 1.4, fade: 20 });
        sound.play('gasp', { x: v.x, y: v.y, z: v.z, v: 0.7, r: rnd.range(0.9, 1.2), gap: 0.1 });
      }
      sound.play('hit', { x: h.x, y: h.y, z: h.z, v: 0.5, r: 0.6 });
      bus.emit('dulled', this);
      return;
    }
    const melee = h.kind === 'melee',
      k = this.kneeling ? 1.12 : this.act === 'reel' ? 0.8 : this.phase === 3 ? 0.5 : 0.44;
    this.hp -= (h.dmg * k) / diff().enemyHp;
    fx.blood(h.x, h.y, h.z, h.dx, h.dz, h.heavy ? 18 : 9, true);
    sound.play(melee ? 'hit' : 'flesh', { x: h.x, y: h.y, z: h.z, v: 1, r: 0.95 });
    if (!this.kneeling && rnd.next() < 0.5) this.say('hollow_hurt', 0.8, 0.8, 1.4);
    this.body += h.stagger * 0.5;
    const edge = this.phase === 1 ? 0.68 : this.phase === 2 ? 0.34 : 0;
    if (this.hp <= this.max * edge) {
      this.hp = this.max * edge;
      if (this.phase < 3) return this.change();
      this.hp = 0;
      this.begin('spent');
      this.kneeling = false;
      this.tellT = 0;
      this.solid = false;
      this.waveT = 9;
      this.vel.set(0, 0, 0);
      this.play('kneel_loop', { loop: true, fade: 8 });
      this.say('hollow_scream', 1, 0.6);
      for (const q of this.held()) q.free();
      bus.emit('shepherdspent', this);
      return;
    }
    if (!this.kneeling && this.body > 100 && this.act === 'idle') {
      this.body = 0;
      this.begin('reel');
      this.play('x_flinch', { fade: 20, rate: 1.3 });
    }
  }
  private change() {
    this.begin('change');
    this.kneeling = false;
    this.slack = 1.6;
    this.tellT = 0;
    this.waveT = 9;
    this.vel.set(0, 0, 0);
    this.play('x_howl', { fade: 14, rate: 0.75 });
    this.say('hollow_scream', 1, 0.62);
    sound.play('choir', { v: 1 });
    G.cam.shake(0.6);
  }
  private become() {
    const fx = G.stage.fx;
    this.phase++;
    if (this.phase === 2) {
      this.manC.g.visible = false;
      this.trueC.g.visible = true;
      this.trueC.an.set('both', 'x_howl', { loop: false, fade: 99, restart: true, t: 0.7, rate: 0.75 });
    } else this.ringR = 6.6;
    for (let k = 0; k < 4; k++)
      fx.blood(this.pos.x, this.pos.y + 1.2, this.pos.z, Math.sin(k * 1.57), Math.cos(k * 1.57), 22, true);
    fx.dust(this.pos.x, this.pos.y + 0.2, this.pos.z, 18, 0.3, 0.8);
    sound.play('flesh', { x: this.pos.x, y: 1, z: this.pos.z, v: 1, r: 0.5 });
    sound.play('collapse', { x: this.pos.x, y: 1, z: this.pos.z, v: 0.7, r: 1 });
    G.cam.shake(0.9);
    G.hitstop = Math.max(G.hitstop, 0.14);
    this.through();
    bus.emit('shepherdphase', this.phase);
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
    B.y += 0.14;
    t(rayCapsule(o, d, A, B, 0.17), 'head');
    t(rayCapsule(o, d, c.bonePos('hips', A), c.bonePos('neck', B), 0.27), 'body');
    A.copy(this.pos);
    A.y += 0.2;
    B.copy(this.pos);
    B.y += 0.9;
    t(rayCapsule(o, d, A, B, 0.34), 'legs');
    return b;
  }
  private drive(vx: number, vz: number, dt: number, k = 6) {
    this.vel.x = damp(this.vel.x, vx, k, dt);
    this.vel.z = damp(this.vel.z, vz, k, dt);
  }
  private fwd(p: { x: number; z: number }) {
    const dx = p.x - this.pos.x,
      dz = p.z - this.pos.z;
    return { f: dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw), s: dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw) };
  }
  // ---------------------------------------------------------------- what he does
  private think(dt: number, d: number, ang: number) {
    const p = G.player,
      P = this.phase;
    switch (this.act) {
      case 'idle': {
        this.yaw = turnTo(this.yaw, this.yaw + ang, (P === 1 ? 2.6 : 3) * dt);
        // as a man he keeps the others between them; after that he comes on
        const near = P === 1 ? 5.4 : 2.5,
          s = d > near + 0.8 ? (P === 1 ? 1.3 : P === 2 ? 2.2 : 3.1) : d < near - 0.8 ? -1.5 : 0,
          sx = Math.cos(this.yaw) * this.spin * 0.8,
          sz = -Math.sin(this.yaw) * this.spin * 0.8;
        this.drive(Math.sin(this.yaw) * s + sx, Math.cos(this.yaw) * s + sz, dt);
        if (rnd.next() < dt * 0.3) this.spin = -this.spin;
        if (this.cd > 0 || !p.alive || G.mode !== 'play' || p.fin) break;
        const out = this.flock.filter((k) => !k.ring && !k.freed).length,
          most = settings.difficulty === 'story' ? 1 : 2,
          can = this.callCd <= 0 && out < most && this.ringed().length > 2;
        const L: [Act, number][] =
          P === 1
            ? [
                ['palm', d < 2.1 ? 4 : 0],
                ['peal', d < 7 ? 1.6 : 0.6],
                ['call', can ? 3 : 0],
              ]
            : [
                ['sweep', d < 3.6 ? 1.8 : 0],
                ['slam', d < 6 ? 1.3 : 0.2],
                ['hook', d > 2.6 && d < 7.4 ? 2 : 0],
                ['peal', P === 3 ? 0.9 : 0.5],
                ['call', can ? 1.8 : 0],
              ];
        let t = 0;
        for (const q of L) {
          if (q[0] === this.last) q[1] *= 0.35;
          t += q[1];
        }
        if (t <= 0) {
          this.cd = 0.25;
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
      case 'palm':
        this.drive(0, 0, dt);
        if (this.actT < 0.4) this.yaw = turnTo(this.yaw, this.yaw + ang, 4 * dt);
        if (this.mark(0, 0.52) && d < 1.9 && Math.abs(ang) < 1.1) {
          p.hit(8 * G.mercy, this.pos.x, this.pos.z, { heavy: true, by: this });
          G.sense.press(8);
        }
        if (this.actT > 1.1) this.rest(rnd.range(0.9, 1.4));
        break;
      case 'peal':
        // he opens his hands and it goes out from him along the ground, through everybody
        this.drive(0, 0, dt);
        if (this.mark(0, 0.95)) {
          this.waveT = 0;
          this.waveHit = false;
          sound.play('choir', { x: this.pos.x, y: 1.4, z: this.pos.z, v: 1, r: 1.1, ref: 9 });
          sound.play('slam', { x: this.pos.x, y: 1, z: this.pos.z, v: 0.6, r: 0.6 });
        }
        if (this.actT > 1.9) this.rest(rnd.range(0.9, 1.5));
        break;
      case 'call':
        this.drive(0, 0, dt);
        if (this.mark(0, 0.7)) {
          const out = this.flock.filter((k) => !k.ring && !k.freed).length,
            most = settings.difficulty === 'story' ? 1 : 2,
            L = this.ringed().filter((k) => !k.voice);
          L.sort((a, b) => dist2(a.pos.x, a.pos.z, p.pos.x, p.pos.z) - dist2(b.pos.x, b.pos.z, p.pos.x, p.pos.z));
          for (const k of L.slice(1, 1 + most - out)) {
            k.ring = false;
            k.know = { x: p.pos.x, z: p.pos.z, t: G.time };
            k.aware = 1.1;
            k.setAlert('hunting');
          }
          this.callCd = settings.difficulty === 'story' ? 13 : 10;
          bus.emit('called', this);
        }
        if (this.actT > 1.4) this.rest(rnd.range(0.7, 1.1));
        break;
      case 'hook': {
        // the crook goes out past him and comes back with him in it
        this.drive(0, 0, dt);
        if (this.actT < 0.62) this.yaw = turnTo(this.yaw, this.yaw + ang, 3.6 * dt);
        if (this.mark(0, 0.66)) sound.play('whoosh', { x: this.pos.x, y: 1.3, z: this.pos.z, v: 1, r: 0.7 });
        if (this.mark(1, 0.78)) {
          const f = this.fwd(p.pos);
          if (f.f > 0.4 && f.f < 6.4 && Math.abs(f.s) < 0.85 && p.inv <= 0) {
            const was = p.hp;
            p.hit(8 * G.mercy, this.pos.x, this.pos.z, { heavy: true, red: true, bleed: 0.2, by: this });
            if (p.hp < was && p.alive) {
              this.n = 1;
              const q = Math.max(0, f.f - 1.9) * 5.2;
              p.vel.x -= Math.sin(this.yaw) * q;
              p.vel.z -= Math.cos(this.yaw) * q;
              G.sense.press(10);
            }
          }
          for (let i = 1; i < 6; i++)
            G.stage.fx.dust(
              this.pos.x + Math.sin(this.yaw) * i,
              this.pos.y + 0.05,
              this.pos.z + Math.cos(this.yaw) * i,
              3,
              0.15,
              0.4,
            );
        }
        if (this.actT > 1.35) {
          if (this.n) {
            this.n = 0;
            this.go('sweep');
          } else this.rest(rnd.range(0.8, 1.3));
        }
        break;
      }
      case 'sweep': {
        const T0 = 0.68;
        this.drive(
          this.actT < T0 && d > 2 ? Math.sin(this.yaw) * 2.8 : 0,
          this.actT < T0 && d > 2 ? Math.cos(this.yaw) * 2.8 : 0,
          dt,
        );
        if (this.actT < T0 - 0.12) this.yaw = turnTo(this.yaw, this.yaw + ang, 4 * dt);
        if (this.mark(0, T0 - 0.08)) sound.play('whoosh', { x: this.pos.x, y: 1.3, z: this.pos.z, v: 1, r: 0.8 });
        if (this.mark(1, T0) && d < 3.2 && Math.abs(ang) < 1.5)
          p.hit(12 * G.mercy, this.pos.x, this.pos.z, { heavy: true, bleed: 0.25, by: this });
        if (this.act === 'sweep' && this.actT > T0 + 0.55) {
          if (P === 3 && this.last !== 'sweep' && rnd.next() < 0.5) {
            this.last = 'sweep';
            this.go('slam');
          } else this.rest(rnd.range(0.7, 1.2));
        }
        break;
      }
      case 'slam': {
        // down on the ground, and the ground carries it on
        const T0 = 0.9;
        this.drive(0, 0, dt);
        if (this.actT < T0 - 0.2) {
          this.yaw = turnTo(this.yaw, this.yaw + ang, 2.8 * dt);
          this.at.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
        }
        for (let i = 0; i < 5; i++)
          if (this.mark(i, T0 + i * 0.09)) {
            const x = this.pos.x + this.at.x * (1.7 + i * 1.25),
              z = this.pos.z + this.at.z * (1.7 + i * 1.25);
            G.stage.fx.dust(x, this.pos.y + 0.05, z, 8, 0.25, 0.6);
            G.stage.fx.splinters(x, this.pos.y + 0.1, z, 6);
            if (!i) {
              sound.play('slam', { x, y: 0, z, v: 1, r: 0.8 });
              G.cam.shake(0.45);
            }
            if (dist2(p.pos.x, p.pos.z, x, z) < 1.0 && G.time - this.lastHit > 0.5) {
              this.lastHit = G.time;
              p.hit(14 * G.mercy, this.pos.x, this.pos.z, { heavy: true, red: true, bleed: 0.2, by: this });
            }
          }
        if (this.actT > T0 + 0.95) this.rest(rnd.range(0.8, 1.3));
        break;
      }
      case 'open':
        this.drive(0, 0, dt);
        if (this.slack <= 0) {
          this.kneeling = false;
          this.through();
          this.play('x_howl', { fade: 12, rate: 1.2 });
          this.say('hollow_scream', 0.9, 0.8);
          this.begin('reel');
          this.actT = 0.25;
          bus.emit('gathered', this);
        }
        break;
      case 'reel':
        this.drive(-Math.sin(this.yaw) * 0.6, -Math.cos(this.yaw) * 0.6, dt);
        if (this.actT > 1.0) this.rest(0.4);
        break;
      case 'change':
        this.drive(0, 0, dt);
        if (this.mark(0, 0.9)) this.become();
        if (this.actT > 2.4) this.rest(0.5);
        break;
    }
  }
  private lastHit = -9;
  private rest(cd: number) {
    this.last = this.act;
    this.act = 'idle';
    this.actT = 0;
    this.cd = (cd * (this.phase === 1 ? 1.25 : 1)) / diff().aggro;
    this.ch.an.set('both', 'stand', { loop: true, fade: 6 });
  }
  private go(a: Act) {
    this.begin(a);
    if (a === 'palm') {
      this.play('n_beckon', { fade: 16, rate: 1.5 });
      this.tell(0.5);
    }
    if (a === 'peal') {
      this.play(this.phase === 1 ? 'n_beckon' : 'x_howl', { fade: 12, rate: 0.8 });
      this.tell(0.95, true);
      bus.emit('peal', this);
    }
    if (a === 'call') {
      this.play('n_beckon', { fade: 12 });
      this.say('hollow', 0.8, 0.75);
    }
    if (a === 'hook') {
      this.n = 0;
      this.play('w_slam', { fade: 14, rate: 1.25 });
      this.tell(0.76, true);
      this.say('hollow', 1, 0.7);
    }
    if (a === 'sweep') {
      this.play('w_sweep', { fade: 14, rate: 1.15 });
      this.tell(0.66);
    }
    if (a === 'slam') {
      this.play('w_slam', { fade: 12, rate: 1.0 });
      this.tell(0.88, true);
      this.say('hollow_scream', 0.7, 0.75);
    }
  }
  /** as he is at the end */
  bare() {
    this.phase = 3;
    this.manC.g.visible = false;
    this.trueC.g.visible = true;
  }
  update(dt: number) {
    this.actT += dt;
    this.tellT = Math.max(0, this.tellT - dt);
    this.slack = Math.max(0, this.slack - dt);
    this.singing = this.slack <= 0 && this.act !== 'spent' && this.active;
    const p = G.player;
    if (this.active && this.act !== 'spent' && this.alive) {
      this.cd -= dt;
      this.callCd -= dt;
      this.turn += dt * 0.05 * this.spin;
      if (this.slack <= 0) {
        this.swapT += dt;
        if (!this.voice || (this.phase > 1 && this.swapT > (this.phase === 2 ? 15 : 10))) this.through();
      }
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
      if (rnd.next() < dt * 0.25) this.say('hollow', 0.6, 0.72, 3);
    }
    // the ring of it going out
    this.waveT += dt;
    const R = this.waveT * 7.2,
      on = this.waveT < 1.15;
    this.wave.visible = on;
    if (on) {
      this.wave.position.set(this.pos.x, this.pos.y + 0.12, this.pos.z);
      this.wave.scale.setScalar(Math.max(0.01, R));
      (this.wave.material as any).opacity = 0.85 * (1 - this.waveT / 1.15);
      const d = dist2(p.pos.x, p.pos.z, this.pos.x, this.pos.z);
      if (!this.waveHit && Math.abs(d - R) < 0.55 && p.alive) {
        this.waveHit = true;
        if (p.inv <= 0 && p.act !== 'dodge') {
          p.hit(6 * G.mercy, this.pos.x, this.pos.z, { heavy: false, red: true, by: this });
          G.sense.press(this.phase === 1 ? 24 : 20);
          sound.play('heart', { v: 1 });
        }
      }
    }
    this.speed = damp(this.speed, Math.hypot(this.vel.x, this.vel.z), 12, dt);
    this.manC.update(dt);
    if (this.phase > 1) this.trueC.update(dt);
    this.gait(dt);
    this.place();
    const L = this.lamp,
      cx = G.stage.cam.position.x - this.pos.x,
      cz = G.stage.cam.position.z - this.pos.z,
      cl = Math.hypot(cx, cz) || 1;
    L.on = this.alive && G.mode !== 'title';
    L.x = this.pos.x + (cx / cl) * 1.7;
    L.y = this.pos.y + 2.4;
    L.z = this.pos.z + (cz / cl) * 1.7;
    void C;
  }
  private gait(dt: number) {
    if (this.act !== 'idle') return;
    const an = this.ch.an,
      s = this.speed,
      k = clamp(s / 0.6),
      j = clamp((s - 2) / 1.2),
      f = this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw);
    an.phase += ((f < -0.2 ? -1 : 1) * s * dt) / (1.5 + 1.6 * j);
    if (k < 0.05) an.set('both', 'stand', { fade: 7, loop: true });
    else
      an.gait('both', [
        ['stand', 1 - k],
        [this.phase > 1 ? 'w_walk' : 'walk', k * (1 - j)],
        [this.phase > 1 ? 'x_walk' : 'jog', k * j],
      ]);
  }
  private place() {
    for (const c of [this.manC, this.trueC]) {
      c.g.position.copy(this.pos);
      c.g.rotation.set(0, this.yaw, 0);
    }
  }
  finish() {}
  dispose() {
    this.manC.dispose();
    this.trueC.dispose();
    this.wave.removeFromParent();
    G.world.lights.remove(this.lamp);
  }
}
