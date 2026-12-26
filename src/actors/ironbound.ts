import * as T from 'three';
import { G } from '../game/ctx';
import { Character } from './character';
import { rayCapsule, type HitInfo } from './enemy';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { clamp, damp, dist2, rnd, turnTo, wrap, yawOf } from '../core/math';
import { diff } from '../core/settings';
import { ChainLine } from '../render/strike';
import { inkify } from '../render/ink';
const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3();
interface Plate {
  m: T.Mesh;
  bone: string;
  on: boolean;
  v: T.Vector3 | null;
  t: number;
}
const BODY = 440,
  EACH = 100;
type Act = 'idle' | 'walk' | 'swing' | 'back' | 'slam' | 'stuck' | 'hook' | 'wind' | 'charge' | 'throw' | 'kneelin' | 'kneel' | 'kneelout' | 'flinch' | 'tear' | 'spent';
/** EPHRAIM HARROW, IRONMASTER. He owned the works, and could not bear that anybody in it was stronger than he was. The Order showed him a way about that. He had the plates put on hot, one at a time. Cold, they turn everything. Any smith knows what to do about cold iron. */
export class Ironbound {
  ch: Character;
  id = 'ironbound';
  fin = '';
  pos = new T.Vector3();
  vel = new T.Vector3();
  yaw = 0;
  radius = 0.75;
  alive = true;
  active = false;
  isBoss = true;
  dark = true;
  kneeling = false;
  solid = true;
  hiddenFoe = false;
  beaten = false;
  phase = 1;
  plates: Plate[] = [];
  max = BODY + EACH * 6;
  body = BODY;
  act: Act = 'idle';
  actT = 0;
  actDur = 1;
  private marks = 0;
  cd = 2;
  speed = 0;
  tellT = 0;
  tellRed = false;
  opt = { id: 'ironbound' };
  know = { x: 0, z: 0, t: 0 };
  locked = 0;
  stun = 0;
  /** how hot he is, 0 to 1. Past half way the iron will move */
  heat = 0;
  /** seconds left of being as brittle as glass */
  brittle = 0;
  /** blows that have rung on it since the last one came off */
  private rung = 0;
  private turned = 0;
  private cy = 0;
  private from = { x: 0, z: 0 };
  private stepP = 0;
  private line: ChainLine;
  private reach = 0;
  private far = 7;
  private hooked = false;
  private last = '';
  private lamp: any;
  private mat: T.MeshStandardMaterial;
  private burnT = 0;
  private flinchN = 0;
  private hintT = -99;
  private pig: { m: T.Mesh; v: T.Vector3; t: number; hit: boolean } | null = null;
  constructor(
    x: number,
    z: number,
    yaw: number,
    private home: { x: number; z: number; hx: number; hz: number },
  ) {
    this.ch = new Character('ironbound', G.scene, 1.42);
    this.pos.set(x, G.world.floorAt(x, z), z);
    this.yaw = yaw;
    const m = (this.mat = inkify(
      new T.MeshStandardMaterial({
        map: (G.world.mats.iron as T.MeshStandardMaterial).map,
        color: 0x8c8a92,
        roughness: 0.5,
        metalness: 0.2,
        emissive: new T.Color(1, 0.3, 0.05),
        emissiveIntensity: 0,
        side: T.DoubleSide,
      }),
      'prop',
    ));
    // measured on him where he stands, then riveted to the bone underneath
    this.ch.g.position.set(x, 0, z);
    this.ch.g.rotation.y = 0;
    this.ch.an.set('both', 'stand', { loop: true, fade: 99 });
    this.ch.update(1 / 60);
    this.ch.g.updateMatrixWorld(true);
    const at = (n: string) => this.ch.bonePos(n, new T.Vector3());
    const add = (bone: string, c: T.Vector3, up: T.Vector3, out: T.Vector3, r: [number, number], h: number, bend: number) => {
      const g = new T.CylinderGeometry(0.94, 1.04, 1, 8, 1, true, -bend / 2, bend),
        q = new T.Mesh(g, m);
      // rivets along both edges, because somebody had to put it there
      for (const e of [-1, 1])
        for (const y of [-0.36, 0, 0.36]) {
          const k = new T.Mesh(new T.SphereGeometry(1, 6, 4), m),
            f = (e * bend) / 2.35;
          k.position.set(Math.sin(f) * 1.02, y, Math.cos(f) * 1.02);
          k.scale.set(0.028 / r[0], 0.028 / h, 0.028 / r[1]);
          q.add(k);
        }
      up.normalize();
      out.addScaledVector(up, -out.dot(up)).normalize();
      q.matrixAutoUpdate = true;
      q.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(up, out), up, out));
      q.position.copy(c);
      q.scale.set(r[0], h, r[1]);
      q.castShadow = true;
      G.scene.add(q);
      q.updateMatrixWorld(true);
      this.ch.an.bones[bone].attach(q);
      this.plates.push({ m: q, bone, on: true, v: null, t: 0 });
    };
    // in the order they come off
    for (const s of ['L', 'R']) {
      const a = at('upper_arm_' + s),
        d = at('hand_' + s).sub(a),
        side = new T.Vector3(a.x - x, 0, 0).normalize();
      add('upper_arm_' + s, a.clone().addScaledVector(d, 0.12), d.clone().negate(), side, [0.235, 0.235], 0.38, 3.6);
    }
    for (const s of ['L', 'R']) {
      const a = at('thigh_' + s),
        d = at('shin_' + s).sub(a);
      add('thigh_' + s, a.clone().addScaledVector(d, 0.42), d.clone().negate(), new T.Vector3((a.x - x) * 2, 0, 1), [0.285, 0.285], 0.5, 3.4);
    }
    const c = at('neck').lerp(at('spine_002'), 0.52);
    add('spine_003', c.clone().add(new T.Vector3(0, 0.06, -0.03)), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, -1), [0.43, 0.4], 0.6, 2.7);
    add('spine_003', c.clone().add(new T.Vector3(0, 0.05, 0.03)), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1), [0.43, 0.4], 0.6, 2.7);
    this.lamp = G.world.lights.add(x, 2, z, 0xff8a48, 0, 9, { prio: 6, flicker: 0.12 });
    const hot = (G.world.at.works.mat as any).clone();
    hot.emissive = new T.Color(1, 0.26, 0.04);
    hot.emissiveIntensity = 1.2;
    this.line = new ChainLine(G.scene, hot, 56);
    this.line.scale = 3.2;
    this.ch.an.set('both', 'w_idle');
    this.place();
  }
  get hp() {
    return this.body + EACH * this.left;
  }
  get left() {
    return this.plates.filter((q) => q.on).length;
  }
  get soft() {
    return this.heat > 0.5;
  }
  place() {
    this.ch.g.position.copy(this.pos);
    this.ch.g.rotation.y = this.yaw;
  }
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
  /** put him back as he was when it went wrong: this many left on him */
  wear(n: number) {
    this.plates.forEach((q, i) => {
      if (i < 6 - n) {
        q.on = false;
        q.m.visible = false;
      }
    });
    this.phase = n > 3 ? 1 : n > 0 ? 2 : 3;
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
  say(n: string, v = 1, r = 0.72, gap = 0) {
    sound.play(n, { x: this.pos.x, y: this.pos.y + 2.2, z: this.pos.z, v, r, ref: 8, gap, wet: 0.4 });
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
  shoved() {}
  canTakedown() {
    return false;
  }
  meleePart(hv: boolean) {
    return this.kneeling ? 'body' : hv ? 'head' : 'body';
  }
  /** his stroke turned aside */
  opened() {
    this.tellT = 0;
    if (this.kneeling || this.act === 'spent' || this.act === 'tear') return;
    G.stage.fx.sparks(this.pos.x + Math.sin(this.yaw) * 0.9, this.pos.y + 1.6, this.pos.z + Math.cos(this.yaw) * 0.9, 30, 0, 0.6, 0, 1.4);
    if (this.act === 'hook') {
      this.reach = 0;
      bus.emit('irondoes', 'turned');
    }
    if (++this.turned >= 3) {
      this.turned = 0;
      return this.kneel(3);
    }
    this.begin('flinch', 'w_flinch', { fade: 18, rate: 0.6 });
    this.say('warden_grunt', 1);
  }
  /** what is in him lets go for a moment */
  broken() {
    if (this.act === 'spent' || this.act === 'tear' || !this.active) return false;
    this.tellT = 0;
    this.kneel(3.4);
    return true;
  }
  // ---- heat, strike, quench
  warm(k: number) {
    if (this.act === 'spent') return;
    if (!this.left) {
      // nothing between him and it now
      this.burnT += k;
      if (this.burnT > 0.6) {
        this.burnT = 0;
        this.hurt(32);
        this.say('warden_hurt', 0.9, 0.72, 0.8);
        G.stage.fx.embers(this.pos.x, this.pos.y + 0.6, this.pos.z, 0.4, 14);
      }
      return;
    }
    const was = this.soft;
    this.heat = clamp(this.heat + k);
    this.brittle = 0;
    if (!was && this.soft) {
      this.say('warden_hurt', 1);
      bus.emit('irondoes', 'hot');
      sound.play('ignite', { x: this.pos.x, y: 1.6, z: this.pos.z, v: 1, r: 0.7 });
    }
  }
  /** cold water on him. It has to be hot to do any good */
  quench() {
    if (this.act === 'spent' || this.act === 'tear' || this.brittle > 0) return;
    if (!this.soft) {
      this.heat = 0;
      return;
    }
    this.heat = 0;
    this.brittle = 9;
    const fx = G.stage.fx;
    fx.dust(this.pos.x, this.pos.y + 1.4, this.pos.z, 60, 0.7, 2.2);
    sound.play('water', { x: this.pos.x, y: 1.5, z: this.pos.z, v: 1, r: 1.7 });
    sound.play('bone', { x: this.pos.x, y: 1.5, z: this.pos.z, v: 1, r: 1.5 });
    this.shed(2, 0, 0);
    bus.emit('irondoes', 'quenched');
    if (!this.busy()) this.kneel(5);
  }
  /** four hundredweight on the back of his neck */
  hammered() {
    if (this.act === 'spent' || this.act === 'tear') return;
    G.stage.fx.sparks(this.pos.x, this.pos.y + 1.6, this.pos.z, 60, 0, 0.5, 0, 2.2);
    if (!this.left) this.hurt(150);
    else if (this.soft || this.brittle > 0) this.shed(2, 0, 0);
    else bus.emit('irondoes', 'cold');
    if (!this.busy()) this.kneel(this.left && !this.soft && this.brittle <= 0 ? 2.4 : 4.5);
  }
  private busy() {
    return this.act === 'tear' || this.act === 'spent';
  }
  /** plates off, the next in line first */
  shed(n: number, dx: number, dz: number) {
    let k = 0;
    for (const q of this.plates) {
      if (k >= n) break;
      if (!q.on) continue;
      q.on = false;
      k++;
      G.scene.attach(q.m);
      q.v = new T.Vector3(dx * 4 + rnd.range(-2, 2), rnd.range(3, 5), dz * 4 + rnd.range(-2, 2));
      q.t = 0;
      q.m.getWorldPosition(A);
      G.stage.fx.sparks(A.x, A.y, A.z, 30, dx, 1, dz, 1.8);
      G.stage.fx.blood(A.x, A.y, A.z, dx, dz, 22, true);
    }
    if (!k) return;
    this.rung = 0;
    sound.play('clang', { x: this.pos.x, y: 1.6, z: this.pos.z, v: 1, r: 0.6 });
    sound.play('slam', { x: this.pos.x, y: 1.6, z: this.pos.z, v: 0.9, r: 1.3 });
    this.say('warden_hurt', 1);
    G.cam.shake(0.7);
    G.hitstop = Math.max(G.hitstop, 0.11);
    G.input.rumble(0.9, 0.9, 220);
    const L = this.left;
    bus.emit('ironplate', L);
    const ph = L > 3 ? 1 : L > 0 ? 2 : 3;
    if (ph !== this.phase) {
      this.phase = ph;
      this.kneeling = false;
      this.begin('tear', 'w_tear', { rate: 0.95 });
      this.tellT = 0;
      this.vel.set(0, 0, 0);
      if (ph === 3) this.heat = this.brittle = 0;
      bus.emit('ironphase', ph);
    }
  }
  private hurt(n: number) {
    if (this.act === 'spent') return;
    this.body = Math.max(0, this.body - n / diff().enemyHp);
    if (this.body > 0) return;
    if (this.left) {
      this.body = 1;
      return;
    }
    this.begin('spent', 'w_kneel_in', { fade: 10 });
    this.kneeling = false;
    this.solid = false;
    this.tellT = 0;
    this.line.hide();
    this.vel.set(0, 0, 0);
    this.say('warden_roar', 1, 0.55);
    bus.emit('ironspent', this);
  }
  hit(h: HitInfo) {
    if (!this.alive || !this.active || this.act === 'spent') return;
    const fx = G.stage.fx,
      melee = h.kind === 'melee',
      big = melee && (h.heavy || h.react === 'drive' || h.react === 'down') && h.weapon !== 'fists';
    if (this.left) {
      const ready = this.soft || this.brittle > 0;
      fx.sparks(h.x, h.y, h.z, big ? 28 : melee ? 12 : 5, -h.dx, 0.5, -h.dz, big ? 1.5 : 1);
      sound.play(melee ? 'clang' : 'iron', { x: h.x, y: h.y, z: h.z, v: 0.95, r: ready ? 0.72 : 1.15 });
      this.hurt(h.dmg * 0.05);
      if (ready && this.act !== 'tear') {
        // hot, or just quenched: a full blow takes it off him, and three light ones will
        this.rung += big ? 3 : melee && h.weapon === 'hammer' ? 1 : melee ? 0.5 : h.weapon === 'shotgun' ? 0.7 : 0.25;
        if (this.rung >= 3) {
          this.heat = Math.max(0, this.heat - 0.3);
          this.brittle = Math.max(0, this.brittle - 4);
          this.shed(1, h.dx, h.dz);
        }
      } else if (G.time - this.hintT > 8) {
        this.hintT = G.time;
        bus.emit('irondoes', 'cold');
      }
    } else {
      this.hurt(h.dmg * (this.kneeling ? 1 : 0.7));
      fx.blood(h.x, h.y, h.z, h.dx, h.dz, h.heavy ? 18 : 9, true);
      sound.play(melee ? 'hit' : 'flesh', { x: h.x, y: h.y, z: h.z, v: 1, r: 0.9 });
      if (rnd.next() < 0.4) this.say('warden_hurt', 0.8, 0.72, 1.2);
    }
    this.flinchN += h.stagger * (this.left ? 0.25 : 0.55);
    if ((this.act as string) !== 'spent' && this.flinchN > 110 && (this.act === 'idle' || this.act === 'walk')) {
      this.flinchN = 0;
      this.begin('flinch', 'w_flinch', { fade: 18 });
    }
  }
  kneel(t: number) {
    if (this.act === 'spent' || this.act === 'tear') return;
    if (this.act === 'kneel' || this.act === 'kneelin') {
      this.stun = Math.max(this.stun, t);
      return;
    }
    this.line.hide();
    this.reach = 0;
    this.kneeling = true;
    this.stun = t;
    this.tellT = 0;
    this.vel.set(0, 0, 0);
    this.begin('kneelin', 'w_kneel_in', { fade: 16 });
    sound.play('slam', { x: this.pos.x, y: 0, z: this.pos.z, v: 1 });
  }
  rayHit(o: T.Vector3, d: T.Vector3, max: number) {
    const dx = this.pos.x - o.x,
      dz = this.pos.z - o.z,
      L = Math.hypot(d.x, d.z) || 1e-6;
    if (Math.abs(dx * d.z - dz * d.x) / L > 2) return null;
    this.ch.g.updateMatrixWorld();
    const c = this.ch;
    let b: any = null;
    const t = (n: number, part: string) => {
      if (n >= 0 && n < max && (!b || n < b.t)) b = { t: n, part };
    };
    t(rayCapsule(o, d, c.bonePos('hips', A), c.bonePos('neck', B), 0.38), 'body');
    c.bonePos('head', A);
    B.copy(A);
    B.y += 0.14;
    t(rayCapsule(o, d, A, B, 0.22), 'head');
    for (const s of ['L', 'R']) {
      t(rayCapsule(o, d, c.bonePos('thigh_' + s, A), c.bonePos('foot_' + s, B), 0.19), 'legs');
      t(rayCapsule(o, d, c.bonePos('upper_arm_' + s, A), c.bonePos('hand_' + s, B), 0.17), 'body');
    }
    return b;
  }
  private clearTo(p: T.Vector3, y = 1.2) {
    const x = p.x - this.pos.x,
      z = p.z - this.pos.z,
      l = Math.hypot(x, z) || 1;
    return !G.world.col.ray(this.pos.x, this.pos.y + y, this.pos.z, x / l, 0, z / l, l - 0.4, 'solid', false);
  }
  private rest(cd: number) {
    this.last = this.act;
    this.act = 'idle';
    this.actT = 0;
    this.cd = cd / diff().aggro;
  }
  private choose(d: number, ang: number) {
    const p = G.player,
      P = this.phase,
      see = this.clearTo(p.pos),
      L: [Act, number][] = [
        ['swing', d < 3.2 && Math.abs(ang) < 0.9 ? 3 : 0],
        ['slam', d < 3.2 && Math.abs(ang) < 0.8 ? 1.7 : 0],
        ['hook', d > 3.4 && d < 8.2 && Math.abs(ang) < 0.4 && see ? 1.6 : 0],
        ['wind', d > 4.6 && Math.abs(ang) < 0.5 ? 1.5 : 0],
        ['throw', d > 5 && Math.abs(ang) < 0.5 && see && P > 1 ? 1.4 : 0],
      ];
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
    return (this.phase === 1 ? 0.92 : this.phase === 2 ? 1.02 : 1.1) * (this.brittle > 0 ? 0.85 : 1);
  }
  private go(a: Act) {
    const s = this.pace;
    if (a === 'swing') {
      this.begin(a, 'w_sweep', { rate: s * 0.92 });
      this.tell(0.88 / (s * 0.92));
      this.say('warden_grunt', 1);
    }
    if (a === 'slam') {
      this.begin(a, 'w_slam', { rate: s * 0.92 });
      this.tell(1.14 / (s * 0.92), true);
      this.say('warden_grunt', 1, 0.6);
    }
    if (a === 'hook') {
      this.begin(a, 'w_lash', { rate: s * 0.9 });
      this.tell(0.96 / (s * 0.9));
      sound.play('chain', { x: this.pos.x, y: 1.5, z: this.pos.z, v: 1, r: 0.8 });
      bus.emit('irondoes', 'hook');
    }
    if (a === 'wind') {
      this.begin(a, 'w_roar', { rate: 1.6 });
      this.tell(1.4, true);
      this.say('warden_roar', 1);
      bus.emit('irondoes', 'wind');
    }
    if (a === 'throw') {
      this.begin(a, 'w_back', { rate: 0.85 });
      this.tell(0.62);
      this.pigUp();
    }
  }
  private pigUp() {
    this.pigGone();
    const m = new T.Mesh(new T.BoxGeometry(0.2, 0.16, 0.95), new T.MeshBasicMaterial({ color: new T.Color(2.2, 0.75, 0.2) }));
    G.scene.add(m);
    this.pig = { m, v: new T.Vector3(), t: -1, hit: false };
  }
  private pigGone() {
    this.pig?.m.removeFromParent();
    this.pig = null;
  }
  private pigFly(dt: number) {
    const q = this.pig;
    if (!q) return;
    if (q.t < 0) {
      this.ch.bonePos('hand_L', q.m.position);
      if (this.act !== 'throw') this.pigGone();
      return;
    }
    q.t += dt;
    q.v.y -= 9 * dt;
    q.m.position.addScaledVector(q.v, dt);
    q.m.rotation.x += dt * 9;
    q.m.rotation.y += dt * 3;
    const p = G.player,
      m = q.m.position;
    if (!q.hit && Math.hypot(m.x - p.pos.x, m.z - p.pos.z) < 0.75 && Math.abs(m.y - p.pos.y - 1) < 1.1) {
      q.hit = true;
      p.hit(18 * G.mercy, this.pos.x, this.pos.z, { heavy: true, kind: 'shot', by: this });
    }
    const y = G.world.floorAt(m.x, m.z);
    if (m.y < y + 0.1 || q.t > 2.4 || G.world.col.blocked(m.x, m.z, y + 0.4, 0.1, 0.8)) {
      sound.play('clang', { x: m.x, y: 0.3, z: m.z, v: 0.9, r: 0.9 });
      G.stage.fx.sparks(m.x, y + 0.3, m.z, 26, 0, 1, 0, 1.6);
      this.pigGone();
    }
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
        turn(1.7 * s);
        if (d > 2.2) {
          want = (this.phase === 3 ? 2.3 : 1.55) * s;
          const n = G.world.nav.path(this.pos.x, this.pos.z, p.pos.x, p.pos.z, 1500)?.[0],
            y = n ? yawOf(n[0] - this.pos.x, n[1] - this.pos.z) : this.yaw + ang;
          wx = Math.sin(y);
          wz = Math.cos(y);
        }
        this.act = want ? 'walk' : 'idle';
        if (this.cd <= 0 && p.alive && G.mode === 'play' && p.act !== 'grab') this.choose(d, ang);
        break;
      }
      case 'swing': {
        const t = this.actT * s * 0.92;
        if (t < 0.6) turn(1.9);
        if (this.mark(0, 0.74 / (s * 0.92))) {
          this.say('whoosh', 1, 0.6);
          sound.play('chain', { x: this.pos.x, y: 1.5, z: this.pos.z, v: 1 });
        }
        if (t > 0.88 && t < 1.14 && !(this.marks & 2) && d < 3.4 && Math.abs(ang) < 1.35) {
          this.marks |= 2;
          const hp = p.hp;
          p.hit(23 * G.mercy, this.pos.x, this.pos.z, { heavy: true, bleed: 0.3, by: this });
          if (p.hp < hp - 5) this.marks |= 4;
        }
        if (this.act === 'swing' && t > 1.26 && !(this.marks & 4)) {
          this.marks |= 4;
          if (d < 3.8 && rnd.next() < [0, 0.15, 0.5, 0.75][this.phase]) {
            this.begin('back', 'w_back', { rate: s * 0.95, fade: 14 });
            this.tell(0.5 / (s * 0.95));
            break;
          }
        }
        if (this.act === 'swing' && this.actT > this.actDur * 0.94) this.rest(1.3);
        break;
      }
      case 'back': {
        const t = this.actT * s * 0.95;
        if (t < 0.36) turn(1.5);
        if (this.mark(0, 0.4 / (s * 0.95))) this.say('whoosh', 1, 0.7);
        if (t > 0.48 && t < 0.7 && !(this.marks & 2) && d < 3.3 && Math.abs(ang) < 1.35) {
          this.marks |= 2;
          p.hit(19 * G.mercy, this.pos.x, this.pos.z, { heavy: true, bleed: 0.2, by: this });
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
          G.stage.fx.decals.put(x, z, 0.9, 'scorch');
          if (e < 1.8) p.hit(31 * G.mercy, x, z, { heavy: true, red: true, by: this });
          else if (e < 3.3) p.hit(11 * G.mercy, x, z, { heavy: true, red: true, by: this });
          bus.emit('irondoes', 'slam');
        }
        if (this.actT > this.actDur * 0.94) this.rest(1.6);
        break;
      }
      case 'hook': {
        const r = s * 0.9,
          t = this.actT * r,
          L = 8.2;
        if (t < 0.7) turn(2.6);
        if (this.mark(0, 0.84 / r)) this.say('whoosh', 1, 0.8);
        this.reach = t < 0.86 ? 0 : t < 0.98 ? (t - 0.86) / 0.12 : t < 1.24 ? 1 : Math.max(0, 1 - (t - 1.24) / 0.26);
        if (this.mark(2, 0.97 / r)) {
          const h = G.world.col.ray(this.pos.x, this.pos.y + 1.2, this.pos.z, sn, 0, cs, L, 'solid', false);
          this.far = h ? h.t : L;
          sound.play('chain', { x: this.pos.x + sn * 3, y: 1, z: this.pos.z + cs * 3, v: 1, r: 0.8 });
          G.cam.shake(0.25);
          const dx = p.pos.x - this.pos.x,
            dz = p.pos.z - this.pos.z,
            f = dx * sn + dz * cs,
            side = Math.abs(dx * cs - dz * sn);
          if (f > 0 && f < this.far + 0.3 && side < 0.66) {
            const hp = p.hp;
            p.hit(15 * G.mercy, this.pos.x, this.pos.z, { heavy: true, by: this });
            if (this.act === 'hook' && p.hp < hp - 4 && p.alive) {
              // it goes round him, and it is wound in
              this.far = f;
              const k = clamp((d - 1.9) * 3.6, 0, 16);
              p.vel.x -= sn * k;
              p.vel.z -= cs * k;
              this.hooked = true;
            }
          }
        }
        if (this.act === 'hook' && this.actT > this.actDur * 0.86) {
          this.rest(this.hooked ? 0.3 : 1.3);
          this.hooked = false;
        }
        break;
      }
      case 'wind':
        turn(2.4);
        if (this.actT > this.actDur * 0.82) {
          this.begin('charge', 'w_charge', { loop: true, fade: 14 });
          this.cy = this.yaw;
          this.from = { x: this.pos.x, z: this.pos.z };
        }
        break;
      case 'charge': {
        if (this.actT < 0.35) this.cy = turnTo(this.cy, this.yaw + ang, 0.9 * dt);
        this.yaw = this.cy;
        wx = Math.sin(this.cy);
        wz = Math.cos(this.cy);
        want = 7.2 * s;
        if (d < 1.45 && Math.abs(ang) < 1 && !(this.marks & 1)) {
          this.marks |= 1;
          p.hit(28 * G.mercy, this.pos.x, this.pos.z, { heavy: true, bleed: 0.4, red: true, by: this });
        }
        const h = G.world.col.ray(this.pos.x, this.pos.y + 1.1, this.pos.z, wx, 0, wz, 1.1, 'solid', false);
        if (h?.col) {
          this.vel.set(0, 0, 0);
          G.cam.shake(0.9);
          G.input.rumble(1, 1, 300);
          sound.play('crash', { x: this.pos.x + wx, y: 1.4, z: this.pos.z + wz, v: 1, ref: 8, wet: 0.4 });
          G.stage.fx.splinters(this.pos.x + wx, this.pos.y + 1.6, this.pos.z + wz, 26);
          bus.emit('irondoes', 'crash');
          this.kneel(3.6);
          break;
        }
        if (this.actT > 2.4 || dist2(this.from.x, this.from.z, this.pos.x, this.pos.z) > 16) this.rest(1.1);
        break;
      }
      case 'throw': {
        if (this.actT < 0.5) turn(3);
        if (this.mark(0, 0.6)) {
          const q = this.pig;
          if (q) {
            const dx = p.pos.x + p.vel.x * 0.25 - q.m.position.x,
              dz = p.pos.z + p.vel.z * 0.25 - q.m.position.z,
              l = Math.hypot(dx, dz) || 1,
              t = l / 15;
            q.v.set((dx / l) * 15, (p.pos.y + 1.1 - q.m.position.y) / t + 4.5 * t, (dz / l) * 15);
            q.t = 0;
          }
          this.say('whoosh', 1, 0.7);
        }
        if (this.actT > this.actDur * 0.94) this.rest(1.4);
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
        }
        break;
      case 'kneelout':
      case 'flinch':
        if (this.actT > this.actDur * 0.93) this.rest(this.act === 'flinch' ? 0.5 : 0.7);
        break;
      case 'tear':
        if (this.mark(0, 0.5)) {
          this.say('warden_roar', 1, 0.6);
          G.cam.shake(0.9);
        }
        if (this.mark(1, 1.1)) {
          G.stage.fx.sparks(this.pos.x, this.pos.y + 1.8, this.pos.z, 40, 0, 0.6, 0, 2);
          sound.play('iron', { v: 1, r: 0.6 });
        }
        if (this.actT > this.actDur * 0.96) this.rest(0.5);
        break;
    }
    const k = this.act === 'charge' ? 7 : 6;
    this.vel.x = damp(this.vel.x, wx * want, k, dt);
    this.vel.z = damp(this.vel.z, wz * want, k, dt);
  }
  update(dt: number) {
    if (this.act !== 'hook') this.line.hide();
    this.scrap(dt);
    this.pigFly(dt);
    this.actT += dt;
    this.tellT = Math.max(0, this.tellT - dt);
    if (this.active && this.alive && this.act !== 'spent') {
      this.cd -= dt;
      const p = G.player,
        dx = p.pos.x - this.pos.x,
        dz = p.pos.z - this.pos.z;
      this.think(dt, Math.hypot(dx, dz), wrap(yawOf(dx, dz) - this.yaw));
      this.heat = Math.max(0, this.heat - dt / 9);
      this.brittle = Math.max(0, this.brittle - dt);
      // standing against him while he is that colour is not wise
      if (this.soft && Math.hypot(dx, dz) < 1.5 && this.act === 'walk') {
        this.burnT += dt;
        if (this.burnT > 0.7) {
          this.burnT = 0;
          p.hit(4 * G.mercy, this.pos.x, this.pos.z, { through: true, kind: 'fire' });
        }
      }
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      G.world.col.resolve(this.pos, this.radius, 2.2);
      const H = this.home;
      this.pos.x = clamp(this.pos.x, H.x - H.hx, H.x + H.hx);
      this.pos.z = clamp(this.pos.z, H.z - H.hz, H.z + H.hz);
      this.pos.y = damp(this.pos.y, G.world.col.floor(this.pos.x, this.pos.z, this.pos.y, 0.5).h, 14, dt);
      this.place();
      this.speed = damp(this.speed, Math.hypot(this.vel.x, this.vel.z), 12, dt);
      if (this.act === 'walk' || this.act === 'idle') {
        const k = clamp(this.speed / 0.6);
        this.ch.an.phase += (this.speed / 1.55) * dt;
        if (k < 0.05) this.ch.an.set('both', 'w_idle', { fade: 6 });
        else
          this.ch.an.gait('both', [
            ['w_idle', 1 - k],
            ['w_walk', k],
          ]);
        this.foot(Math.floor(this.ch.an.phase * 2), 0.6);
      } else if (this.act === 'charge') this.foot(Math.floor((this.actT / 1.014) * 2), 1);
      if (rnd.next() < dt * 0.12) this.say('warden_grunt', 0.6, 0.6, 4);
    }
    if (this.act === 'spent' && this.actT > 0.8 && this.mark(0, 0.8)) this.ch.an.set('both', 'w_kneel', { fade: 12, loop: true });
    this.ch.update(dt);
    if (this.act === 'hook' && this.reach > 0.02) {
      const a = this.ch.bonePos('hand_R', A),
        l = this.far * this.reach;
      B.set(this.pos.x + Math.sin(this.yaw) * l, this.pos.y + 0.4 + 0.8 * (1 - this.reach), this.pos.z + Math.cos(this.yaw) * l);
      this.line.set(a, B, null, 0.1 + 0.25 * (1 - this.reach));
    }
    const h = this.heat,
      m = this.mat;
    m.emissive.setRGB(1, 0.16 + 0.16 * h, 0.03);
    m.emissiveIntensity = h * h * 1.25;
    m.color.setHex(this.brittle > 0 ? 0xb8c4d6 : 0x8c8a92);
    if (h > 0.4 && Math.random() < dt * 26) G.stage.fx.embers(this.pos.x, this.pos.y + rnd.range(0.8, 2.3), this.pos.z, 0.5);
    const cam = G.stage.cam.position,
      cx = cam.x - this.pos.x,
      cz = cam.z - this.pos.z,
      cl = Math.hypot(cx, cz) || 1;
    this.lamp.on = this.alive;
    this.lamp.power = 7 + 14 * h;
    this.lamp.x = this.pos.x + (cx / cl) * 1.7 + (cz / cl) * 0.9;
    this.lamp.y = this.pos.y + 2.7;
    this.lamp.z = this.pos.z + (cz / cl) * 1.7 - (cx / cl) * 0.9;
  }
  /** what has come off him, coming down */
  private scrap(dt: number) {
    for (const q of this.plates) {
      if (!q.v) continue;
      q.t += dt;
      q.v.y -= 14 * dt;
      q.m.position.addScaledVector(q.v, dt);
      q.m.rotation.x += 6 * dt;
      q.m.rotation.z += 5 * dt;
      const y = G.world.floorAt(q.m.position.x, q.m.position.z) + 0.1;
      if (q.m.position.y < y) {
        q.m.position.y = y;
        if (q.v.y < -2) sound.play('clang', { x: q.m.position.x, y, z: q.m.position.z, v: 0.6, r: 0.8 });
        q.v.set(q.v.x * 0.4, -q.v.y * 0.25, q.v.z * 0.4);
        if (q.t > 1.6) q.v = null;
      }
    }
  }
  private foot(s: number, v: number) {
    if (s === this.stepP) return;
    this.stepP = s;
    const d = dist2(this.pos.x, this.pos.z, G.player.pos.x, G.player.pos.z);
    sound.play('slam', { x: this.pos.x, y: 0, z: this.pos.z, v: v * 0.6, r: 1.2, ref: 6 });
    if (this.left) sound.play('iron', { x: this.pos.x, y: 1, z: this.pos.z, v: 0.3 * v, r: 0.7 });
    if (d < 9) G.cam.shake(0.13 * v * (1 - d / 9));
  }
  finish() {}
  end() {
    this.alive = false;
    this.active = false;
    this.solid = false;
    this.lamp.on = false;
    G.stats.kills++;
  }
  dispose() {
    this.pigGone();
    this.line.mesh.removeFromParent();
    for (const q of this.plates) q.m.removeFromParent();
    this.ch.dispose();
    G.world.lights.remove(this.lamp);
  }
}
void C;
