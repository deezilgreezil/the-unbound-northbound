import * as T from 'three';
import { G } from '../game/ctx';
import { Character } from './character';
import { rayCapsule, type HitInfo } from './enemy';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { clamp, damp, dist2, lerp, rnd, turnTo, wrap, yawOf } from '../core/math';
import { diff } from '../core/settings';
import { inkify } from '../render/ink';
import { HEART9, MIND9, TRUNK9 } from '../world/deep';
const A = new T.Vector3(),
  B = new T.Vector3(),
  UP = new T.Vector3(0, 1, 0);
const BODY = 1150,
  SIZE = 1.46,
  /** how tall he is inside, where he has nobody to correct him */
  HUGE = 2.7;
export const root = () => inkify(new T.MeshStandardMaterial({ color: 0x3a1c18, emissive: new T.Color(0.5, 0.06, 0.02), emissiveIntensity: 0.35, roughness: 0.7 }), 'prop') as T.MeshStandardMaterial;
/** a length of it, thrown or strung */
export class Line {
  m: T.InstancedMesh;
  constructor(
    mat: T.Material,
    private n = 16,
    private r0 = 0.16,
    private r1 = 0.03,
  ) {
    this.m = new T.InstancedMesh(new T.CylinderGeometry(1, 1.12, 1, 6, 1), mat, n);
    this.m.frustumCulled = false;
    this.m.visible = false;
    this.m.castShadow = true;
    G.scene.add(this.m);
  }
  set(a: T.Vector3, b: T.Vector3, sag = 0.3, wild = 0) {
    this.m.visible = true;
    const q = new T.Quaternion(),
      M = new T.Matrix4(),
      s = new T.Vector3(),
      d = new T.Vector3(),
      at = (t: number, o: T.Vector3) => {
        o.lerpVectors(a, b, t);
        o.y -= Math.sin(t * Math.PI) * sag;
        if (wild) ((o.x += Math.sin(t * 11 + G.time * 9) * wild * Math.sin(t * 3.14)), (o.z += Math.cos(t * 9 + G.time * 8) * wild * Math.sin(t * 3.14)));
        return o;
      },
      p = new T.Vector3(),
      n = new T.Vector3();
    for (let i = 0; i < this.n; i++) {
      at(i / this.n, p);
      at((i + 1) / this.n, n);
      d.subVectors(n, p);
      const L = d.length() || 1e-4,
        r = lerp(this.r0, this.r1, i / this.n);
      q.setFromUnitVectors(UP, d.divideScalar(L));
      s.set(r, L * 1.12, r);
      M.compose(p.add(n).multiplyScalar(0.5), q, s);
      this.m.setMatrixAt(i, M);
    }
    this.m.instanceMatrix.needsUpdate = true;
  }
  hide() {
    this.m.visible = false;
  }
  drop() {
    this.m.removeFromParent();
    this.m.geometry.dispose();
  }
}
interface Spike {
  x: number;
  z: number;
  y: number;
  t: number;
  hit: boolean;
  g: T.Group;
  ring: T.Mesh;
}
interface Thorn {
  m: T.Mesh;
  v: T.Vector3;
  t: number;
}
type Act = 'idle' | 'walk' | 'swing' | 'back' | 'slam' | 'lash' | 'call' | 'throw' | 'drink' | 'kneelin' | 'kneel' | 'kneelout' | 'flinch' | 'tear' | 'spent' | 'loom' | 'reach' | 'voice';
/**
 * COLONEL AUGUSTUS ASHCROFT, the Eternal Master. Out in the cavern he is a man with a tree growing through him, and while it feeds him nothing he loses is lost.
 * Inside, where everyone it has taken can be heard, he is as big as he always thought he was, and it is other people holding him up.
 */
export class Eternal {
  ch: Character;
  id = 'eternal';
  name = 'Colonel Ashcroft';
  fin = '';
  pos = new T.Vector3();
  vel = new T.Vector3();
  yaw = 0;
  radius = 0.8;
  alive = true;
  active = false;
  isBoss = true;
  dark = true;
  kneeling = false;
  solid = true;
  hiddenFoe = false;
  beaten = false;
  /** 2, joined to it in the cavern; 3, in what it remembers */
  phase = 2;
  max = BODY;
  body = BODY;
  act: Act = 'idle';
  actT = 0;
  actDur = 1;
  private marks = 0;
  cd = 2;
  speed = 0;
  tellT = 0;
  tellRed = false;
  opt = { id: 'eternal' };
  know = { x: 0, z: 0, t: 0 };
  locked = 0;
  stun = 0;
  /** feeders still up */
  feed = 3;
  /** in the mind: how many have stood up to him, and how much of him that leaves */
  stood = 0;
  floor = 0;
  size = SIZE;
  private grow = SIZE;
  private last = '';
  private stepP = 0;
  private flinchN = 0;
  private turned = 0;
  private lamp: any;
  private whip: Line;
  /** four of them, one from each place, and each is somebody's fear of him */
  ties: { l: Line; x: number; y: number; z: number; on: boolean }[] = [];
  private spikes: Spike[] = [];
  private thorns: Thorn[] = [];
  private mat = root();
  private waveT = 9;
  private waveHit = false;
  private wave: T.Mesh;
  private hintT = -99;
  private far = 9;
  private reachK = 0;
  private gulp = 0;
  private sx = 0;
  private sz = 0;
  constructor(x: number, z: number, yaw: number) {
    this.ch = new Character('eternal', G.scene, SIZE);
    this.pos.set(x, G.world.floorAt(x, z), z);
    this.yaw = yaw;
    this.whip = new Line(this.mat, 18, 0.17, 0.03);
    this.wave = new T.Mesh(
      new T.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false, side: T.DoubleSide }),
    );
    this.wave.visible = false;
    this.wave.renderOrder = 8;
    G.scene.add(this.wave);
    this.lamp = G.world.lights.add(x, 2, z, 0xff8a48, 12, 11, { prio: 6, flicker: 0.1 });
    this.ch.an.set('both', 'w_idle');
    this.place();
  }
  get hp() {
    return this.body;
  }
  place() {
    this.ch.g.position.copy(this.pos);
    if (this.phase === 3) this.ch.g.position.y -= this.sink;
    this.ch.g.rotation.y = this.yaw;
    this.ch.g.scale.setScalar(this.size / SIZE);
  }
  sink = 0;
  put(x: number, z: number, yaw = this.yaw, clip = 'w_idle', loop = true) {
    this.pos.set(x, G.world.floorAt(x, z), z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.ch.an.set('both', clip, { loop, fade: 30, restart: true });
    this.place();
  }
  play(clip: string, o: any = {}) {
    this.ch.an.set('both', clip, { loop: false, fade: 12, restart: true, ...o });
  }
  /** into the other place, with four chains on him */
  within(isles: { x: number; y: number; z: number }[]) {
    this.phase = 3;
    this.size = this.grow = SIZE * HUGE;
    this.radius = 2.4;
    this.kneeling = false;
    this.act = 'loom';
    this.max = 480;
    this.body = this.max;
    this.floor = this.max * 0.75;
    this.stood = 0;
    this.cd = 3;
    this.whip.hide();
    this.sweepAll();
    this.put(MIND9.x, MIND9.z, 0, 'w_idle');
    for (const t of this.ties) t.l.drop();
    this.ties = isles.map((i) => ({ l: new Line(this.mat, 22, 0.11, 0.09), x: i.x, y: i.y + 1.2, z: i.z, on: true }));
  }
  chest(v: T.Vector3) {
    return this.ch.bonePos('spine_003', v);
  }
  begin(a: Act, clip: string, o: { rate?: number; loop?: boolean; fade?: number } = {}) {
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
    G.player.glints.put(() => (this.alive && this.tellT > 0 ? this.ch.bonePos('hand_R', v) : null), red, 1.9, 0.45);
    bus.emit('tell', { e: this, t, red });
  }
  say(n: string, v = 1, r = 0.8, gap = 0) {
    sound.play(n, { x: this.pos.x, y: this.pos.y + 2.2, z: this.pos.z, v, r: this.phase === 3 ? r * 0.7 : r, ref: 9, gap, wet: 0.6 });
  }
  push(p: T.Vector3) {
    if (!this.solid) return;
    const dx = p.x - this.pos.x,
      dz = p.z - this.pos.z,
      d = Math.hypot(dx, dz),
      m = this.radius * (this.phase === 3 ? this.size / (SIZE * HUGE) : 1) + 0.32;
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
    return this.kneeling ? 'head' : hv ? 'head' : 'body';
  }
  opened() {
    this.tellT = 0;
    if (this.kneeling || this.phase === 3 || this.act === 'spent' || this.act === 'tear') return;
    G.stage.fx.sparks(this.pos.x + Math.sin(this.yaw) * 0.9, this.pos.y + 1.6, this.pos.z + Math.cos(this.yaw) * 0.9, 30, 0, 0.6, 0, 1.4);
    this.whip.hide();
    if (++this.turned >= 3) {
      this.turned = 0;
      return this.kneel(3);
    }
    this.begin('flinch', 'w_flinch', { fade: 18, rate: 0.7 });
    this.say('warden_grunt', 1);
  }
  /** what is in him lets go for a moment */
  broken() {
    if (this.act === 'spent' || this.act === 'tear' || !this.active || this.phase === 3) return false;
    this.tellT = 0;
    this.kneel(3.4);
    return true;
  }
  /** one of the three it feeds him by has been cut */
  cut() {
    this.feed = Math.max(0, this.feed - 1);
    this.say('warden_hurt', 1);
    this.act = 'idle';
    this.kneel(4.6);
    bus.emit('eterndoes', this.feed ? 'cut' : 'starved');
  }
  /** somebody has stood up. What they were holding up comes down */
  loose(i: number) {
    const t = this.ties[i];
    if (!t?.on) return;
    t.on = false;
    t.l.hide();
    this.stood++;
    this.tellT = 0;
    sound.play('chain', { x: this.pos.x, y: 3, z: this.pos.z, v: 1, r: 0.6 });
    sound.play('crash', { x: this.pos.x, y: 1, z: this.pos.z, v: 1, r: 0.6 });
    G.cam.shake(0.9);
    this.act = 'idle';
    this.kneel(13);
  }
  /** he was not brought down in the time there was */
  tighten(i: number) {
    const t = this.ties[i];
    if (!t) return;
    t.on = true;
    this.stood--;
  }
  kneel(t: number) {
    if (this.act === 'spent' || this.act === 'tear') return;
    if (this.act === 'kneel' || this.act === 'kneelin') {
      this.stun = Math.max(this.stun, t);
      return;
    }
    this.whip.hide();
    this.kneeling = true;
    this.stun = t;
    this.tellT = 0;
    this.vel.set(0, 0, 0);
    this.begin('kneelin', 'w_kneel_in', { fade: 16 });
    sound.play('slam', { x: this.pos.x, y: 0, z: this.pos.z, v: 1, r: this.phase === 3 ? 0.6 : 1 });
  }
  hit(h: HitInfo) {
    if (!this.alive || !this.active || this.act === 'spent') return;
    const fx = G.stage.fx,
      melee = h.kind === 'melee';
    if (this.phase === 3 && !this.kneeling) {
      fx.sparks(h.x, h.y, h.z, 8, -h.dx, 0.5, -h.dz);
      sound.play('flesh', { x: h.x, y: h.y, z: h.z, v: 0.6, r: 0.5 });
      if (G.time - this.hintT > 9) {
        this.hintT = G.time;
        bus.emit('eterndoes', 'huge');
      }
      return;
    }
    fx.blood(h.x, h.y, h.z, h.dx, h.dz, h.heavy ? 18 : 9, true);
    sound.play(melee ? 'hit' : 'flesh', { x: h.x, y: h.y, z: h.z, v: 1, r: 0.85 });
    if (rnd.next() < 0.4) this.say('warden_hurt', 0.8, 0.8, 1.2);
    this.hurt(h.dmg * (this.kneeling ? 1.25 : 0.8));
    this.flinchN += h.stagger * 0.45;
    if ((this.act as string) !== 'spent' && this.flinchN > 120 && (this.act === 'idle' || this.act === 'walk')) {
      this.flinchN = 0;
      this.begin('flinch', 'w_flinch', { fade: 18 });
    }
  }
  private hurt(n: number) {
    const low = this.phase === 3 ? this.max * (1 - this.stood * 0.25) : this.feed ? this.max * [0.5, 0.62, 0.74, 0.86][this.feed] : this.max * 0.48;
    this.body = Math.max(low, this.body - n / diff().enemyHp);
    if (this.body > low + 0.01) return;
    if (this.phase === 2) {
      if (this.feed) {
        if (G.time - this.hintT > 9) {
          this.hintT = G.time;
          bus.emit('eterndoes', 'fed');
        }
        return;
      }
      this.done('eternjoined');
      return;
    }
    // a quarter of what he was
    if (this.stood >= 4) return this.done('eternspent');
    this.stun = Math.min(this.stun, 0.4);
    this.grow = SIZE * lerp(HUGE, 0.95, this.stood / 4);
    bus.emit('eterndoes', 'less');
  }
  private done(ev: string) {
    this.begin('spent', 'w_kneel_in', { fade: 10 });
    this.kneeling = false;
    this.solid = false;
    this.tellT = 0;
    this.whip.hide();
    this.sweepAll();
    this.vel.set(0, 0, 0);
    this.say('warden_roar', 1, 0.6);
    bus.emit(ev, this);
  }
  rayHit(o: T.Vector3, d: T.Vector3, max: number) {
    const k = this.size / SIZE,
      dx = this.pos.x - o.x,
      dz = this.pos.z - o.z,
      L = Math.hypot(d.x, d.z) || 1e-6;
    if (Math.abs(dx * d.z - dz * d.x) / L > 2 * k) return null;
    this.ch.g.updateMatrixWorld();
    const c = this.ch;
    let b: any = null;
    const t = (n: number, part: string) => {
      if (n >= 0 && n < max && (!b || n < b.t)) b = { t: n, part };
    };
    t(rayCapsule(o, d, c.bonePos('hips', A), c.bonePos('neck', B), 0.38 * k), 'body');
    c.bonePos('head', A);
    B.copy(A);
    B.y += 0.14 * k;
    t(rayCapsule(o, d, A, B, 0.23 * k), 'head');
    for (const s of ['L', 'R']) {
      t(rayCapsule(o, d, c.bonePos('thigh_' + s, A), c.bonePos('foot_' + s, B), 0.19 * k), 'legs');
      t(rayCapsule(o, d, c.bonePos('upper_arm_' + s, A), c.bonePos('hand_' + s, B), 0.17 * k), 'body');
    }
    return b;
  }
  private rest(cd: number) {
    this.last = this.act;
    this.act = this.phase === 3 ? 'loom' : 'idle';
    this.actT = 0;
    this.cd = (cd * 0.8) / diff().aggro;
    if (this.phase === 3) this.ch.an.set('both', 'w_idle', { fade: 6 });
  }
  private pick(L: [Act, number][]) {
    let t = 0;
    for (const q of L) {
      if (q[0] === this.last) q[1] *= 0.35;
      t += q[1];
    }
    if (t <= 0) return;
    let r = rnd.next() * t;
    for (const q of L) if ((r -= q[1]) <= 0 && q[1] > 0) return this.go(q[0]);
  }
  private get pace() {
    return this.phase === 3 ? 0.62 + 0.08 * this.stood : 0.95 + 0.06 * (3 - this.feed);
  }
  private go(a: Act) {
    const s = this.pace,
      p = G.player;
    if (a === 'swing') {
      this.begin(a, 'w_sweep', { rate: s * 0.92 });
      this.tell(0.88 / (s * 0.92));
      this.say('warden_grunt', 1);
    }
    if (a === 'slam') {
      this.begin(a, 'w_slam', { rate: s * 0.92 });
      this.tell(1.14 / (s * 0.92), true);
      this.say('warden_grunt', 1, 0.7);
    }
    if (a === 'lash') {
      this.begin(a, 'w_lash', { rate: s * 0.9 });
      this.tell(0.96 / (s * 0.9));
      bus.emit('eterndoes', 'lash');
    }
    if (a === 'call') {
      this.begin(a, 'w_roar', { rate: 1.35 });
      this.say('warden_roar', 1);
      bus.emit('eterndoes', 'call');
    }
    if (a === 'throw') {
      this.begin(a, 'w_back', { rate: 0.8 });
      this.tell(0.66);
      bus.emit('eterndoes', 'throw');
    }
    if (a === 'drink') {
      this.begin(a, 'w_kneel_in', { rate: 1 });
      this.gulp = 0;
      bus.emit('eterndoes', 'drink');
    }
    if (a === 'reach') {
      this.begin(a, 'w_slam', { rate: s });
      this.tell(1.14 / s, true);
      this.sx = p.pos.x;
      this.sz = p.pos.z;
      this.ring(p.pos.x, p.pos.z, 1.14 / s, 2.6);
      this.say('warden_grunt', 1, 0.8);
    }
    if (a === 'voice') {
      this.begin(a, 'w_roar', { rate: 1.05 });
      this.tell(1.35, true);
      bus.emit('eterndoes', 'voice');
    }
  }
  // ---- what comes up out of the floor
  private ring(x: number, z: number, t: number, r: number, spike = false) {
    const g = new T.Group(),
      y = G.world.floorAt(x, z, this.pos.y + 1.5),
      m = new T.Mesh(
        new T.RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.8, depthWrite: false, fog: false }),
      );
    m.position.set(x, y + 0.06, z);
    m.scale.setScalar(r);
    m.renderOrder = 7;
    G.scene.add(m);
    if (spike) {
      for (let i = 0; i < 4; i++) {
        const c = new T.Mesh(new T.ConeGeometry(0.16 - i * 0.02, 2.1 - i * 0.35, 6), this.mat);
        c.position.set(Math.sin(i * 1.7) * 0.22 * (i ? 1 : 0), 0.9 - i * 0.15, Math.cos(i * 1.7) * 0.22 * (i ? 1 : 0));
        c.rotation.set(Math.cos(i * 1.7) * 0.24 * (i ? 1 : 0), 0, -Math.sin(i * 1.7) * 0.24 * (i ? 1 : 0));
        c.castShadow = true;
        g.add(c);
      }
      g.position.set(x, y - 2.4, z);
      G.scene.add(g);
    }
    this.spikes.push({ x, z, y, t: -t, hit: !spike, g, ring: m });
    m.userData.r = r;
  }
  private rise(dt: number) {
    const p = G.player;
    for (const s of this.spikes) {
      const was = s.t;
      s.t += dt;
      const m = s.ring.material as T.MeshBasicMaterial;
      if (s.t < 0) m.opacity = 0.35 + 0.5 * Math.abs(Math.sin(s.t * 11));
      else m.opacity = Math.max(0, 0.6 - s.t * 2);
      if (!s.g.children.length) continue;
      if (was < 0 && s.t >= 0) {
        sound.play('crash', { x: s.x, y: s.y, z: s.z, v: 0.7, r: 1.2 });
        G.stage.fx.dust(s.x, s.y + 0.1, s.z, 10, 0.2, 0.7);
        G.cam.shake(clamp(0.4 - dist2(s.x, s.z, p.pos.x, p.pos.z) / 20));
      }
      s.g.position.y = s.y - 2.4 * (s.t < 0 ? 1 : s.t < 0.1 ? 1 - s.t / 0.1 : s.t < 1.3 ? 0 : clamp((s.t - 1.3) / 0.5));
      if (!s.hit && s.t >= 0 && s.t < 0.35 && dist2(s.x, s.z, p.pos.x, p.pos.z) < 0.85) {
        s.hit = true;
        p.hit(17 * G.mercy, s.x, s.z + 0.01, { heavy: true, red: true, bleed: 0.2, by: this });
      }
    }
    this.spikes = this.spikes.filter((s) => {
      if (s.t < 1.9) return true;
      this.away(s);
      return false;
    });
  }
  private away(s: Spike) {
    s.g.removeFromParent();
    s.g.children.forEach((c: any) => c.geometry.dispose());
    s.ring.removeFromParent();
    s.ring.geometry.dispose();
  }
  private sweepAll() {
    for (const s of this.spikes) this.away(s);
    this.spikes = [];
    for (const t of this.thorns) t.m.removeFromParent();
    this.thorns = [];
    this.wave.visible = false;
    this.waveT = 9;
  }
  /** five of them, off the back of his hand. A stone stops them; so does being behind one */
  private volley() {
    const p = G.player,
      h = this.ch.bonePos('hand_L', new T.Vector3());
    for (let i = 0; i < 5; i++) {
      const m = new T.Mesh(new T.ConeGeometry(0.05, 0.6, 5).rotateX(Math.PI / 2), this.mat);
      m.position.copy(h);
      const a = yawOf(p.pos.x + p.vel.x * 0.3 - h.x, p.pos.z + p.vel.z * 0.3 - h.z) + (i - 2) * 0.09,
        l = Math.max(2, dist2(p.pos.x, p.pos.z, h.x, h.z)),
        v = 17;
      m.rotation.y = a;
      G.scene.add(m);
      this.thorns.push({ m, v: new T.Vector3(Math.sin(a) * v, ((p.pos.y + 1.05 - h.y) / l) * v, Math.cos(a) * v), t: 0 });
    }
    this.say('whoosh', 1, 1.1);
  }
  private fly(dt: number) {
    const p = G.player;
    this.thorns = this.thorns.filter((q) => {
      q.t += dt;
      const m = q.m.position,
        s = q.v.length() * dt,
        h = G.world.col.ray(m.x, m.y, m.z, q.v.x / 17, q.v.y / 17, q.v.z / 17, s + 0.05, 'shot', false);
      if (h || q.t > 1.6) {
        if (h) {
          sound.play('wood', { x: h.x, y: h.y, z: h.z, v: 0.5, r: 1.3, gap: 0.05 });
          G.stage.fx.splinters(h.x, h.y, h.z, 5);
        }
        q.m.removeFromParent();
        return false;
      }
      m.addScaledVector(q.v, dt);
      if (Math.hypot(m.x - p.pos.x, m.z - p.pos.z) < 0.45 && m.y > p.pos.y && m.y < p.pos.y + (p.crouching ? 1.15 : 1.85)) {
        p.hit(8 * G.mercy, m.x - q.v.x, m.z - q.v.z, { kind: 'shot', bleed: 0.15, by: this });
        q.m.removeFromParent();
        return false;
      }
      return true;
    });
  }
  private think(dt: number, d: number, ang: number) {
    const p = G.player,
      s = this.pace,
      sn = Math.sin(this.yaw),
      cs = Math.cos(this.yaw);
    let want = 0,
      wx = 0,
      wz = 0;
    const turn = (k: number) => (this.yaw = turnTo(this.yaw, this.yaw + ang, k * dt));
    switch (this.act) {
      case 'idle':
      case 'walk': {
        turn(1.9 * s);
        if (d > 2.3) {
          want = 1.75 * s;
          const n = G.world.nav.path(this.pos.x, this.pos.z, p.pos.x, p.pos.z, 1500)?.[0],
            y = n ? yawOf(n[0] - this.pos.x, n[1] - this.pos.z) : this.yaw + ang;
          wx = Math.sin(y);
          wz = Math.cos(y);
        }
        this.act = want ? 'walk' : 'idle';
        if (this.cd <= 0 && p.alive && G.mode === 'play' && p.act !== 'grab')
          this.pick([
            ['swing', d < 3.2 && Math.abs(ang) < 0.9 ? 3 : 0],
            ['slam', d < 3.2 && Math.abs(ang) < 0.8 ? 1.7 : 0],
            ['lash', d > 3 && d < 9 && Math.abs(ang) < 0.4 ? 1.7 : 0],
            ['call', d > 2.4 ? 1.4 : 0.5],
            ['throw', d > 4.6 && Math.abs(ang) < 0.6 ? 1.8 : 0],
            ['drink', this.feed && this.body < this.max * 0.96 && d > 6 ? 1.2 : 0],
          ]);
        break;
      }
      // ---- inside
      case 'loom': {
        turn(0.8);
        if (this.cd <= 0 && p.alive && G.mode === 'play')
          this.pick([
            ['reach', d < 17 ? 2.4 : 0.6],
            ['swing', d < 8.4 && Math.abs(ang) < 0.7 ? 2.4 : 0],
            ['voice', 1.6],
          ]);
        break;
      }
      case 'reach': {
        if (this.mark(0, 1.14 / s)) {
          const e = dist2(this.sx, this.sz, p.pos.x, p.pos.z);
          sound.play('slam', { x: this.sx, y: 0, z: this.sz, v: 1, ref: 12, r: 0.55, wet: 0.5 });
          G.cam.shake(clamp(1.3 - e / 14));
          G.input.rumble(1, 0.7, 260);
          G.stage.fx.splash(this.sx, 0, this.sz, 34, 3);
          if (e < 2.5) p.hit(24 * G.mercy, this.sx, this.sz + 0.01, { heavy: true, red: true, by: this });
        }
        if (this.actT > this.actDur * 0.95) this.rest(1.9);
        break;
      }
      case 'voice': {
        if (this.mark(0, 1.35)) {
          this.say('warden_roar', 1, 0.8);
          sound.play('choir', { v: 1, r: 0.8 });
          this.waveT = 0;
          this.waveHit = false;
          G.cam.shake(0.5);
        }
        if (this.actT > this.actDur * 0.95) this.rest(2.4);
        break;
      }
      case 'swing': {
        const r = s * 0.92,
          t = this.actT * r,
          k = this.phase === 3 ? this.size / SIZE : 1;
        if (t < 0.6) turn(this.phase === 3 ? 0.7 : 2);
        if (this.mark(0, 0.74 / r)) this.say('whoosh', 1, 0.6);
        if (t > 0.88 && t < 1.14 && !(this.marks & 2) && d < 3.4 * k && Math.abs(ang) < 1.35) {
          this.marks |= 2;
          p.hit((this.phase === 3 ? 20 : 22) * G.mercy, this.pos.x, this.pos.z, { heavy: true, bleed: 0.2, red: this.phase === 3, by: this });
        }
        if (this.phase === 2 && this.act === 'swing' && t > 1.26 && !(this.marks & 4)) {
          this.marks |= 4;
          if (d < 3.8 && rnd.next() < 0.25 + 0.2 * (3 - this.feed)) {
            this.begin('back', 'w_back', { rate: s * 0.95, fade: 14 });
            this.tell(0.5 / (s * 0.95));
            break;
          }
        }
        if (this.act === 'swing' && this.actT > this.actDur * 0.94) this.rest(this.phase === 3 ? 2 : 1.2);
        break;
      }
      case 'back': {
        const r = s * 0.95,
          t = this.actT * r;
        if (t < 0.36) turn(1.5);
        if (this.mark(0, 0.4 / r)) this.say('whoosh', 1, 0.7);
        if (t > 0.48 && t < 0.7 && !(this.marks & 2) && d < 3.3 && Math.abs(ang) < 1.35) {
          this.marks |= 2;
          p.hit(18 * G.mercy, this.pos.x, this.pos.z, { heavy: true, bleed: 0.2, by: this });
        }
        if (this.act === 'back' && this.actT > this.actDur * 0.94) this.rest(1.5);
        break;
      }
      case 'slam': {
        if (this.actT < 0.8) turn(1.6);
        if (this.mark(0, 1.14 / (s * 0.92))) {
          const x = this.pos.x + sn * 1.7,
            z = this.pos.z + cs * 1.7,
            e = dist2(x, z, p.pos.x, p.pos.z);
          sound.play('slam', { x, y: 0.2, z, v: 1, ref: 9, wet: 0.4, r: 0.8 });
          G.cam.shake(clamp(1.2 - d / 12));
          G.input.rumble(1, 0.6, 280);
          G.stage.fx.dust(x, this.pos.y + 0.1, z, 24, 0.2, 0.9);
          if (e < 1.8) p.hit(28 * G.mercy, x, z, { heavy: true, red: true, by: this });
          // and it goes on, along the floor, the way he was facing
          for (let i = 1; i < 4; i++) this.ring(x + sn * i * 1.5, z + cs * i * 1.5, 0.35 + i * 0.16, 0.85, true);
        }
        if (this.actT > this.actDur * 0.94) this.rest(1.6);
        break;
      }
      case 'lash': {
        const r = s * 0.9,
          t = this.actT * r;
        if (t < 0.7) turn(2.8);
        if (this.mark(0, 0.84 / r)) this.say('whoosh', 1, 0.8);
        this.reachK = t < 0.86 ? 0 : t < 0.98 ? (t - 0.86) / 0.12 : t < 1.2 ? 1 : Math.max(0, 1 - (t - 1.2) / 0.3);
        if (this.mark(2, 0.97 / r)) {
          const h = G.world.col.ray(this.pos.x, this.pos.y + 1.1, this.pos.z, sn, 0, cs, 9.4, 'shot', false);
          this.far = h ? h.t : 9.4;
          sound.play('flesh', { x: this.pos.x + sn * 4, y: 1, z: this.pos.z + cs * 4, v: 1, r: 0.7 });
          G.cam.shake(0.25);
          const dx = p.pos.x - this.pos.x,
            dz = p.pos.z - this.pos.z,
            f = dx * sn + dz * cs,
            side = Math.abs(dx * cs - dz * sn);
          if (f > 0 && f < this.far + 0.3 && side < 0.62) p.hit(19 * G.mercy, this.pos.x, this.pos.z, { heavy: true, bleed: 0.3, by: this });
        }
        if (this.act === 'lash' && this.actT > this.actDur * 0.88) this.rest(1.3);
        break;
      }
      case 'call': {
        if (this.mark(0, 0.45)) {
          const n = 5 + (3 - this.feed);
          this.ring(p.pos.x, p.pos.z, 1.0, 0.85, true);
          for (let i = 0; i < n; i++) {
            const a = (i / n) * 6.283 + rnd.next(),
              q = rnd.range(1.6, 3.4),
              x = p.pos.x + Math.sin(a) * q + p.vel.x * 0.4,
              z = p.pos.z + Math.cos(a) * q + p.vel.z * 0.4;
            if (G.world.nav.ok(x, z)) this.ring(x, z, 0.95 + i * 0.11, 0.85, true);
          }
        }
        if (this.mark(1, 1.25) && this.feed < 3) this.ring(p.pos.x + p.vel.x * 0.5, p.pos.z + p.vel.z * 0.5, 0.75, 0.85, true);
        if (this.actT > this.actDur * 0.92) this.rest(1.7);
        break;
      }
      case 'throw': {
        if (this.actT < 0.5) turn(3);
        if (this.mark(0, 0.66)) this.volley();
        if (this.feed < 2 && this.mark(1, 1.0)) this.volley();
        if (this.actT > this.actDur * 0.94 && this.actT > 1.1) this.rest(1.4);
        break;
      }
      case 'drink': {
        // his hand flat on the ground, and it comes up into him
        if (this.mark(0, this.actDur * 0.9)) this.ch.an.set('both', 'w_kneel', { fade: 12, loop: true });
        this.gulp += dt;
        this.body = Math.min(this.max, this.body + dt * 26 * this.feed);
        if (this.gulp > 0.5) {
          this.gulp = 0;
          G.stage.fx.embers(this.pos.x, this.pos.y + 0.4, this.pos.z, 0.6, 10);
        }
        if (this.actT > 4.2 || d < 2.4 || !this.feed) {
          this.begin('kneelout', 'w_kneel_out', { rate: 1.3 });
        }
        break;
      }
      case 'kneelin':
        if (this.actT > this.actDur * 0.95) {
          this.act = 'kneel';
          this.actT = 0;
          this.ch.an.set('both', 'w_kneel', { fade: 12, loop: true });
        }
        break;
      case 'kneel':
        this.stun -= dt;
        if (this.stun <= 0) {
          this.kneeling = false;
          this.begin('kneelout', 'w_kneel_out');
          this.say('warden_grunt', 1);
          if (this.phase === 3) bus.emit('eterndoes', this.body > this.max * (1 - this.stood * 0.25) + 0.5 ? 'up' : 'shrunk');
        }
        break;
      case 'kneelout':
      case 'flinch':
        if (this.actT > this.actDur * 0.93) this.rest(this.act === 'flinch' ? 0.5 : 0.8);
        break;
      case 'tear':
        if (this.actT > this.actDur * 0.96) this.rest(0.5);
        break;
    }
    this.vel.x = damp(this.vel.x, wx * want, 6, dt);
    this.vel.z = damp(this.vel.z, wz * want, 6, dt);
  }
  update(dt: number) {
    if (this.act !== 'lash') this.whip.hide();
    this.rise(dt);
    this.fly(dt);
    this.actT += dt;
    this.tellT = Math.max(0, this.tellT - dt);
    if (this.size !== this.grow) this.size = Math.abs(this.size - this.grow) < 0.01 ? this.grow : damp(this.size, this.grow, 1.6, dt);
    if (this.active && this.alive && this.act !== 'spent') {
      this.cd -= dt;
      const p = G.player,
        dx = p.pos.x - this.pos.x,
        dz = p.pos.z - this.pos.z,
        d = Math.hypot(dx, dz);
      this.think(dt, d, wrap(yawOf(dx, dz) - this.yaw));
      if (this.phase === 2) {
        // while it has hold of the floor, it has hold of him
        if (this.feed && this.act !== 'kneel' && this.act !== 'kneelin') this.body = Math.min(this.max, this.body + dt * 3.2 * this.feed);
        this.pos.x += this.vel.x * dt;
        this.pos.z += this.vel.z * dt;
        G.world.col.resolve(this.pos, this.radius, 2.2);
        const hx = this.pos.x - HEART9.x,
          hz = this.pos.z - (HEART9.z + 1),
          l = Math.hypot(hx, hz),
          R = 13.4;
        if (l > R) ((this.pos.x -= (hx / l) * (l - R)), (this.pos.z -= (hz / l) * (l - R)));
        const tz = TRUNK9.z + 6.6;
        if (this.pos.z < tz) this.pos.z = tz;
        this.pos.y = damp(this.pos.y, G.world.col.floor(this.pos.x, this.pos.z, this.pos.y, 0.5).h, 14, dt);
      } else {
        // his voice, going out over the water. Standing square to it is the only way not to be moved
        this.waveT += dt;
        const r = this.waveT * 11,
          on = this.waveT < 2.1;
        this.wave.visible = on;
        if (on) {
          this.wave.position.set(this.pos.x, MIND9.y + 0.45, this.pos.z);
          this.wave.scale.setScalar(Math.max(0.01, r));
          (this.wave.material as any).opacity = 0.9 * (1 - this.waveT / 2.1);
          if (!this.waveHit && Math.abs(d - r) < 0.7 && p.alive) {
            this.waveHit = true;
            if (p.guard) {
              bus.emit('eterndoes', 'held');
              sound.play('anvil', { v: 0.9, r: 0.8 });
              G.cam.shake(0.3);
            } else {
              p.hit(7 * G.mercy, this.pos.x, this.pos.z, { through: true, by: this });
              G.sense.press(40);
              G.sense.take(1.5, { x: this.pos.x, z: this.pos.z });
              bus.emit('eterndoes', 'taken');
            }
          }
        }
      }
      this.speed = damp(this.speed, Math.hypot(this.vel.x, this.vel.z), 12, dt);
      if (this.act === 'walk' || this.act === 'idle') {
        const k = clamp(this.speed / 0.6);
        this.ch.an.phase += (this.speed / 1.6) * dt;
        if (k < 0.05) this.ch.an.set('both', 'w_idle', { fade: 6 });
        else
          this.ch.an.gait('both', [
            ['w_idle', 1 - k],
            ['w_walk', k],
          ]);
        this.foot(Math.floor(this.ch.an.phase * 2), 0.6);
      }
      if (rnd.next() < dt * 0.1) this.say('warden_grunt', 0.6, 0.7, 4);
    }
    if (this.act === 'spent' && this.mark(0, 0.8)) this.ch.an.set('both', 'w_kneel', { fade: 12, loop: true });
    this.place();
    this.ch.update(dt);
    if (this.act === 'lash' && this.reachK > 0.02) {
      const a = this.ch.bonePos('hand_L', A),
        l = this.far * this.reachK;
      B.set(this.pos.x + Math.sin(this.yaw) * l, this.pos.y + 0.4 + 0.8 * (1 - this.reachK), this.pos.z + Math.cos(this.yaw) * l);
      this.whip.set(a, B, 0.2, 0.18);
    }
    this.ties.forEach((t, i) => {
      if (!t.on || this.phase !== 3) return t.l.hide();
      this.ch.bonePos(i & 1 ? 'spine_003' : i & 2 ? 'upper_arm_L' : 'upper_arm_R', A);
      B.set(t.x, t.y, t.z);
      t.l.set(B, A, 0.9 + 0.12 * Math.sin(G.time * 1.3 + i));
    });
    this.mat.emissiveIntensity = 0.3 + 0.2 * Math.sin(G.time * 3);
    const cam = G.stage.cam.position,
      k = this.size / SIZE,
      cx = cam.x - this.pos.x,
      cz = cam.z - this.pos.z,
      cl = Math.hypot(cx, cz) || 1;
    this.lamp.on = this.alive && this.ch.g.visible;
    this.lamp.power = 12 * k;
    this.lamp.range = 11 * k;
    this.lamp.x = this.pos.x + (cx / cl) * 1.9 * k + (cz / cl) * 0.9 * k;
    this.lamp.y = this.pos.y + 2.8 * k;
    this.lamp.z = this.pos.z + (cz / cl) * 1.9 * k - (cx / cl) * 0.9 * k;
  }
  private foot(s: number, v: number) {
    if (s === this.stepP) return;
    this.stepP = s;
    const d = dist2(this.pos.x, this.pos.z, G.player.pos.x, G.player.pos.z);
    sound.play('slam', { x: this.pos.x, y: 0, z: this.pos.z, v: v * 0.6, r: 1.2, ref: 6 });
    if (d < 9) G.cam.shake(0.12 * v * (1 - d / 9));
  }
  finish() {}
  end() {
    this.alive = false;
    this.active = false;
    this.solid = false;
    this.lamp.on = false;
    this.sweepAll();
    for (const t of this.ties) t.l.hide();
    G.stats.kills++;
  }
  dispose() {
    this.sweepAll();
    this.whip.drop();
    for (const t of this.ties) t.l.drop();
    this.wave.removeFromParent();
    this.ch.dispose();
    G.world.lights.remove(this.lamp);
  }
}
