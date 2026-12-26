import * as T from 'three';
import { G, later } from '../game/ctx';
import { rayCapsule, type HitInfo } from './enemy';
import { assets } from '../core/assets';
import { addHull, inkify } from '../render/ink';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { clamp, damp, dist2, lerp, rnd, smooth } from '../core/math';
import { diff } from '../core/settings';
import { WATER } from '../world/terrain';
const A = new T.Vector3(),
  B = new T.Vector3(),
  M = new T.Matrix4(),
  X = new T.Vector3(),
  Y = new T.Vector3(),
  Z = new T.Vector3(),
  UP = new T.Vector3(0, 1, 0);
const K = 1.42;
let parts: Record<string, T.BufferGeometry> | null = null;
let hide: T.MeshStandardMaterial | null = null;
export async function loadWidow() {
  if (parts) return;
  const g = await assets.loadGlb('world/widow.glb');
  const o: Record<string, T.BufferGeometry> = {};
  g.scene.traverse((m: any) => {
    if (m.isMesh) o[m.name] = m.geometry;
  });
  hide = inkify(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), 'prop');
  parts = o;
}
/** a part turned so +z runs along `d` */
const aim = (o: T.Object3D, p: T.Vector3, d: T.Vector3, s: number, sz = s) => {
  Z.copy(d).normalize();
  X.crossVectors(UP, Z);
  if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
  X.normalize();
  Y.crossVectors(Z, X);
  M.makeBasis(X, Y, Z);
  o.quaternion.setFromRotationMatrix(M);
  o.position.copy(p);
  o.scale.set(s, s, sz);
};
/** a long part laid out along -z at rest, bent down a curve by a row of bones */
export class Spine {
  m: T.SkinnedMesh;
  bones: T.Bone[] = [];
  private q = new T.Vector3();
  constructor(
    geo: T.BufferGeometry,
    mat: T.Material,
    public L: number,
    public n = 14,
  ) {
    const g = geo.clone(),
      P = g.attributes.position,
      si = new Uint16Array(P.count * 4),
      sw = new Float32Array(P.count * 4);
    for (let i = 0; i < P.count; i++) {
      const t = clamp(-P.getZ(i) / L, 0, 0.9999) * (n - 1),
        a = Math.floor(t),
        f = smooth(0, 1, t - a);
      si[i * 4] = a;
      si[i * 4 + 1] = a + 1;
      sw[i * 4] = 1 - f;
      sw[i * 4 + 1] = f;
    }
    g.setAttribute('skinIndex', new T.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
    const inv: T.Matrix4[] = [];
    this.m = new T.SkinnedMesh(g, mat);
    for (let i = 0; i < n; i++) {
      const b = new T.Bone();
      this.bones.push(b);
      this.m.add(b);
      inv.push(new T.Matrix4().makeTranslation(0, 0, (i / (n - 1)) * L));
    }
    this.m.bind(new T.Skeleton(this.bones, inv), new T.Matrix4());
    this.m.frustumCulled = false;
    this.m.castShadow = true;
  }
  /** at(t): 0 at the head end */
  bend(at: (t: number, v: T.Vector3) => T.Vector3, s: number) {
    const n = this.n,
      a = A,
      b = this.q;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        e = 0.5 / (n - 1);
      at(Math.max(0, t - e), a);
      at(Math.min(1, t + e), b);
      const span = a.distanceTo(b) / ((Math.min(1, t + e) - Math.max(0, t - e)) * this.L);
      a.sub(b);
      const p = at(t, b);
      aim(this.bones[i], p, a, s, clamp(span, 0.5, 2.4));
    }
  }
}
type Side = 'e' | 'n' | 's';
const IN: Record<Side, [number, number]> = { e: [-1, 0], n: [0, 1], s: [0, -1] };
/** THE BAYOU WIDOW. A river animal, and a hound, a hog and a deer the Root has sewn to it. She keeps to the water and comes over whichever side he is not watching. What comes aboard can be hurt. */
export class Widow {
  g = new T.Group();
  isBoss = true;
  dark = true;
  alive = true;
  active = false;
  hiddenFoe = true;
  kneeling = false;
  beaten = false;
  solid = false;
  radius = 1;
  pos = new T.Vector3();
  vel = new T.Vector3();
  yaw = 0;
  locked = 0;
  hearing = 0;
  know = { x: 0, z: 0, t: 0 };
  opt = { id: 'widow' };
  id = 'widow';
  name = 'Widow';
  alert = 'engaged';
  act = 'under';
  actT = 0;
  private marks = 0;
  tellT = 0;
  tellRed = false;
  max = 980;
  hp = 980;
  phase = 1;
  fallen = false;
  n = 0;
  private cd = 1.6;
  private stun = 0;
  side: Side = 'e';
  private last: Side = 's';
  /** where along the side, and how far in she means to reach */
  private at = 0;
  private reach = 4;
  private ang = 0;
  private lastAct = '';
  private soak = 0;
  private held = 0;
  private grip = 0;
  /** what the raft does under her weight */
  tilt = { x: 0, z: 0 };
  // the shape she is in: head, the way it points, jaw, where the neck leaves the water, two hands
  private H = new T.Vector3(0, -4, 0);
  private D = new T.Vector3(0, 0, 1);
  private jaw = 0.1;
  private N = new T.Vector3(0, -5, 0);
  private hands = [new T.Vector3(0, -4, 0), new T.Vector3(0, -4, 0)];
  private tH = new T.Vector3();
  private tD = new T.Vector3(0, 0, 1);
  private tJ = 0;
  private tN = new T.Vector3();
  private tA = [new T.Vector3(), new T.Vector3()];
  private rate = 5;
  private aRate = 6;
  private head: T.Group;
  private jawM: T.Mesh;
  private neck: Spine;
  private tail: Spine;
  private hump: T.Mesh;
  private arms: { u: T.Mesh; f: T.Mesh }[] = [];
  private pods: T.Mesh[] = [];
  private lamp: any;
  ch: any;
  constructor(
    public cx: number,
    public cy: number,
    public cz: number,
    public hx: number,
    public hz: number,
  ) {
    const p = parts!,
      m = hide!;
    const mesh = (n: string) => {
      const o = new T.Mesh(p[n], m);
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      return o;
    };
    this.head = new T.Group();
    this.head.add(mesh('head'));
    this.jawM = mesh('jaw');
    this.jawM.position.set(0, -0.1, 0.12);
    this.head.add(this.jawM);
    this.g.add(this.head);
    this.neck = new Spine(p.neck, m, 6.2);
    this.tail = new Spine(p.tail, m, 6.2);
    this.g.add(this.neck.m, this.tail.m);
    this.hump = mesh('hump');
    this.g.add(this.hump);
    for (let i = 0; i < 2; i++) {
      const u = mesh('arm'),
        f = mesh('hand');
      this.g.add(u, f);
      this.arms.push({ u, f });
    }
    const w = G.world.at.works;
    for (const [x, y, z, s] of [
      [0, -0.36, -0.12, 2.1],
      [0.2, -0.34, -0.42, 1.5],
      [-0.2, -0.36, -0.5, 1.7],
      [0.02, -0.4, -0.72, 1.5],
    ]) {
      const q = new T.Mesh(w.geo.rootpod, (w.mat as any).clone());
      (q.material as any).emissive = new T.Color(0.85, 0.11, 0.02);
      q.position.set(x, y, z);
      q.scale.setScalar(s);
      this.head.add(q);
      this.pods.push(q);
    }
    G.scene.add(this.g);
    this.g.traverse((o: any) => o.isMesh && !o.userData.hull && addHull(o));
    this.lamp = G.world.lights.add(cx, 1, cz, 0xff7a40, 0, 11, { prio: 6, flicker: 0.12 });
    this.ch = { g: this.g, name: 'widow', bonePos: (_: string, v: T.Vector3) => this.mouth(v), update() {}, morph() {}, an: { set() {}, dur: () => 1 } };
    this.sink(true);
    this.shape(1);
  }
  mouth(v = new T.Vector3()) {
    return v.copy(this.D).multiplyScalar(1.3 * K).add(this.H);
  }
  chest(v: T.Vector3) {
    return this.pods[0].getWorldPosition(v).lerp(this.H, 0.4);
  }
  // ---- the raft's sides
  private edge(s: Side, a: number, inn: number, y: number, v: T.Vector3) {
    const [ix, iz] = IN[s];
    if (s === 'e') return v.set(this.cx + this.hx + ix * inn, this.cy + y, this.cz + a);
    return v.set(this.cx + a, this.cy + y, this.cz + (s === 'n' ? -this.hz : this.hz) + iz * inn);
  }
  private along(s: Side, p: T.Vector3) {
    return s === 'e' ? clamp(p.z - this.cz, -this.hz + 1.3, this.hz - 1.7) : clamp(p.x - this.cx, -2.1, this.hx - 1.1);
  }
  private depth(s: Side, p: T.Vector3) {
    return s === 'e' ? this.cx + this.hx - p.x : s === 'n' ? p.z - this.cz + this.hz : this.cz + this.hz - p.z;
  }
  private sink(now = false) {
    this.edge(this.side, this.at, -2.6, -4.4, this.tH);
    this.tD.set(IN[this.side][0], 0.5, IN[this.side][1]).normalize();
    this.edge(this.side, this.at, -4.4, -5.6, this.tN);
    for (const h of this.tA) this.edge(this.side, this.at, -2.4, -4, h);
    this.tJ = 0.1;
    if (now) {
      this.H.copy(this.tH);
      this.D.copy(this.tD);
      this.N.copy(this.tN);
      this.hands.forEach((h, i) => h.copy(this.tA[i]));
    }
  }
  private begin(a: string) {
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
  tell(t: number, red: boolean, f: () => T.Vector3) {
    this.tellT = t;
    this.tellRed = red;
    G.player.glints.put(() => (this.alive && this.tellT > 0 ? f() : null), red, 2.6, 0.7);
    bus.emit('tell', { e: this, t, red });
  }
  say(n: string, v = 1, r = 0.62, gap = 0) {
    this.mouth(B);
    sound.play(n, { x: B.x, y: B.y, z: B.z, v, r, ref: 9, gap, wet: 0.4 });
  }
  private wash(x: number, z: number, n = 26, s = 1.6) {
    const f = G.stage.fx;
    f.splash(x, WATER + 0.05, z, n, s);
    f.splash(x + 0.6, WATER + 0.05, z - 0.4, n >> 1, s * 0.8);
    sound.play('water', { x, y: 0, z, v: 1, r: 0.7, ref: 8, gap: 0.12 });
  }
  push(p: T.Vector3) {
    if (!this.solid) return;
    // round the skull as it lies across the boards
    const ax = this.H.x - this.D.x * 1.2,
      az = this.H.z - this.D.z * 1.2,
      bx = this.H.x + this.D.x * 1.95 * K,
      bz = this.H.z + this.D.z * 1.95 * K;
    const dx = bx - ax,
      dz = bz - az,
      t = clamp(((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1));
    const ox = p.x - ax - dx * t,
      oz = p.z - az - dz * t,
      d = Math.hypot(ox, oz) || 1e-3,
      m = lerp(0.95, 0.68, t) + 0.25;
    if (d < m) {
      p.x += (ox / d) * (m - d);
      p.z += (oz / d) * (m - d);
    }
  }
  hear() {}
  told() {}
  shoved() {}
  canTakedown() {
    return false;
  }
  meleePart() {
    return 'head';
  }
  /** a paw turned aside brings her whole weight down on the boards */
  opened() {
    this.tellT = 0;
    if (this.act !== 'sweep') return;
    this.wash(this.hands[0].x, this.hands[0].z, 10, 1);
    this.say('warden_hurt', 1);
    this.reach = clamp(this.depth(this.side, G.player.pos) + 0.4, 2.4, 5.2);
    this.down(3.4);
  }
  private down(t: number) {
    this.begin('down');
    this.stun = t;
    this.kneeling = false;
    G.cam.shake(0.7);
    later(() => sound.play('slam', { x: this.pos.x, y: 0, z: this.pos.z, v: 1, r: 0.8, ref: 9 }), 120);
  }
  private pick() {
    const p = G.player.pos;
    // from the side he is least ready for: behind his eyes, and not where she last came from
    let best: Side = 'e',
      bs = -9;
    for (const s of ['e', 'n', 's'] as Side[]) {
      const [ix, iz] = IN[s],
        look = -(Math.sin(G.cam.yaw) * ix + Math.cos(G.cam.yaw) * iz);
      const v = -look * 0.7 - this.depth(s, p) * 0.12 - (s === this.last ? 1.1 : 0) + rnd.next() * 1.1;
      if (v > bs) (bs = v), (best = s);
    }
    this.last = this.side;
    this.side = best;
    this.at = this.along(best, p);
    const d = this.depth(best, p),
      L: [string, number][] = [
        ['lunge', 3],
        ['sweep', d < 4.4 ? 2.4 : 0],
        ['heave', this.phase >= 2 ? 1.9 : 0],
        ['ram', this.phase >= 2 ? (this.phase === 3 ? 2.4 : 1.2) : 0],
      ];
    if (this.n === 0) return 'lunge';
    if (this.n === 1) return d < 4.4 ? 'sweep' : 'lunge';
    let sum = 0;
    for (const q of L) {
      if (q[0] === this.lastAct) q[1] *= 0.3;
      sum += q[1];
    }
    let r = rnd.next() * sum;
    for (const q of L) if ((r -= q[1]) < 0) return q[0];
    return 'lunge';
  }
  private boil(dt: number, x: number, z: number, k = 1) {
    const f = G.stage.fx;
    if (rnd.next() < dt * 26 * k) f.splash(x + rnd.range(-0.9, 0.9), WATER + 0.05, z + rnd.range(-0.9, 0.9), 3, 0.7);
  }
  update(dt: number) {
    this.actT += dt;
    this.tellT = Math.max(0, this.tellT - dt);
    if (this.active && this.alive) this.think(dt);
    this.shape(dt);
    this.feel(dt);
  }
  private think(dt: number) {
    const p = G.player,
      spd = this.phase === 1 ? 1 : this.phase === 2 ? 1.1 : 1.22,
      agg = diff().aggro,
      s = this.side,
      [ix, iz] = IN[s];
    this.cd -= dt;
    this.hiddenFoe = this.act === 'under' || this.act === 'ram';
    this.solid = this.act === 'down' || this.act === 'last' || (this.act === 'lunge' && this.actT > 1.12 / spd + 0.3);
    this.rate = 5;
    this.aRate = 6;
    const gripAt = (y = 0.12) => {
      this.edge(s, this.at - 2.1, 0.25, y, this.tA[0]);
      this.edge(s, this.at + 2.1, 0.25, y, this.tA[1]);
    };
    switch (this.act) {
      case 'under': {
        this.sink();
        if (this.cd <= 0 && p.alive && G.mode === 'play' && p.act !== 'grab') {
          const a = this.pick();
          this.n++;
          this.lastAct = a;
          this.begin(a);
          this.sink(true);
          const t = { lunge: 1.12, sweep: 1.0, heave: 0.9, ram: 1.25 }[a]! / spd;
          this.tell(t, a === 'ram' || a === 'lunge', () => (a === 'ram' ? A.copy(p.pos).setY(p.pos.y + 0.4) : this.act === 'sweep' ? A.copy(this.hands[0]) : this.mouth(A)));
          this.edge(s, this.at, -1, 0, A);
          if (a !== 'ram') {
            const e = this.edge(this.side, this.at, -1.2, 0, B);
            sound.play('water', { x: e.x, y: 0, z: e.z, v: 1, r: 0.55, ref: 9 });
          }
          sound.play('wood', { v: 0.5, r: 0.5 });
        }
        break;
      }
      case 'lunge': {
        const T0 = 1.12 / spd;
        this.edge(s, this.at, -3.3, -2.6, this.tN);
        this.tN.y = this.cy - 2.6;
        gripAt(this.actT < T0 * 0.5 ? -0.5 : 0.12);
        if (this.actT < T0) {
          // up over the side, and a look at him
          if (this.actT < T0 * 0.78) this.at = damp(this.at, this.along(s, p.pos), 4, dt);
          const k = this.actT / T0;
          this.edge(s, this.at, -1.9 - 0.9 * smooth(0.6, 1, k), 2.0 + 2.2 * smooth(0, 0.6, k), this.tH);
          this.tD.set(p.pos.x - this.tH.x, p.pos.y + 0.7 - this.tH.y, p.pos.z - this.tH.z).normalize();
          this.tJ = 0.25 + 0.6 * smooth(0.5, 1, k);
          this.rate = 7;
          this.edge(s, this.at, -1.3, 0, B);
          this.boil(dt, B.x, B.z, 1.4);
          if (this.mark(0, 0.12)) this.wash(B.x, B.z, 30, 1.7);
          if (this.mark(1, T0 * 0.45)) this.say('warden_roar', 1, 0.7);
          if (this.actT + dt >= T0) this.reach = clamp(this.depth(s, p.pos) + 0.5, 3.0, s === 'e' ? 7 : 8.4);
        } else {
          const t = this.actT - T0;
          this.edge(s, this.at, this.reach - 1.9 * K, 0.58, this.tH);
          this.tD.set(ix, -0.06, iz);
          this.tJ = t < 0.16 ? 1 : 0.12;
          this.rate = 24;
          if (this.mark(2, T0 + 0.05)) sound.play('whoosh', { v: 1, r: 0.5 });
          if (t > 0.09 && t < 0.3 && !(this.marks & 8)) {
            const side = Math.abs((p.pos.x - this.H.x) * iz - (p.pos.z - this.H.z) * ix),
              f = (p.pos.x - this.H.x) * ix + (p.pos.z - this.H.z) * iz;
            if (side < 1.02 && f > -1.5 && f < 1.95 * K + 0.35) {
              this.marks |= 8;
              p.hit(31 * G.mercy, this.H.x - ix * 2, this.H.z - iz * 2, { heavy: true, bleed: 0.45, red: true, by: this });
            }
          }
          if (this.mark(4, T0 + 0.17)) {
            this.mouth(B);
            sound.play('slam', { x: B.x, y: 0, z: B.z, v: 1, r: 0.8, ref: 9 });
            sound.play('wood', { x: B.x, y: 0, z: B.z, v: 1, r: 0.7 });
            G.cam.shake(0.8);
            G.input.rumble(0.8, 0.6, 220);
            G.stage.fx.splash(B.x, this.cy + 0.1, B.z, 26, 1.1);
            G.stage.fx.splinters(B.x, this.cy + 0.15, B.z, 9);
          }
          if (t > 0.42) this.down(this.phase === 1 ? 2.7 : this.phase === 2 ? 2.35 : 2.05);
        }
        break;
      }
      case 'down': {
        // jaws working on the boards, all that weight to drag back
        gripAt();
        this.edge(s, this.at, -3.1, -2.6, this.tN);
        const k = this.actT / this.stun;
        this.edge(s, this.at + 0.12 * Math.sin(this.actT * 5), this.reach - 1.9 * K - smooth(0.72, 1, k) * 1.2, 0.54 + 0.05 * Math.sin(this.actT * 7), this.tH);
        this.tD.set(ix, -0.05 + 0.05 * Math.sin(this.actT * 4.4), iz);
        this.tJ = 0.22 + 0.2 * Math.max(0, Math.sin(this.actT * 6));
        this.rate = 14;
        if (this.actT > this.stun) this.leave();
        break;
      }
      case 'sweep': {
        const T0 = 1.0 / spd,
          side = this.grip;
        if (this.mark(0, 0)) {
          this.grip = rnd.next() < 0.5 ? 1 : -1;
          this.edge(s, this.at, -1.2, 0, B);
          this.wash(B.x, B.z, 22, 1.4);
        }
        this.edge(s, this.at, -3.4, -2.6, this.tN);
        this.edge(s, this.at, -2.5, 2.7, this.tH);
        this.tD.set(p.pos.x - this.tH.x, p.pos.y + 0.7 - this.tH.y, p.pos.z - this.tH.z).normalize();
        this.tJ = 0.3;
        this.edge(s, this.at - this.grip * 2.2, 0.2, 0.12, this.tA[1]);
        void side;
        if (this.actT < T0) {
          if (this.actT < T0 * 0.7) this.at = damp(this.at, this.along(s, p.pos), 3, dt);
          this.edge(s, this.at + this.grip * 3.3, 1.0, 2.5, this.tA[0]);
          this.aRate = 7;
          this.reach = clamp(this.depth(s, p.pos), 1.2, 4.2);
          if (this.mark(1, T0 * 0.4)) this.say('warden_grunt', 1);
        } else {
          const t = (this.actT - T0) / 0.34;
          const u = lerp(3.3, -3.4, smooth(0, 1, clamp(t)));
          this.edge(s, this.at + this.grip * u, lerp(1.4, this.reach, Math.sin(clamp(t) * 3.14)), 0.7, this.tA[0]);
          this.aRate = 30;
          if (this.mark(2, T0)) sound.play('whoosh', { v: 1, r: 0.6 });
          if (t < 1.15 && !(this.marks & 8)) {
            const h = this.hands[0];
            if (dist2(h.x, h.z, p.pos.x, p.pos.z) < 1.55) {
              this.marks |= 8;
              const v = this.edge(s, this.at + this.grip * 3.3, 1, 0, B);
              p.hit(24 * G.mercy, v.x, v.z, { heavy: true, bleed: 0.4, by: this });
              if ((this.act as string) !== 'sweep') break;
            }
          }
          if (this.actT > T0 + 0.95) {
            // phase two on: what the paw missed, the mouth goes after
            if (this.phase >= 2 && !(this.marks & 8) && this.held < 1 && rnd.next() < 0.6) {
              this.held++;
              this.begin('lunge');
              this.tell(1.12 / spd, true, () => this.mouth(A));
            } else this.leave();
          }
        }
        break;
      }
      case 'heave': {
        // she takes hold and pulls the side down, and waits at the bottom of the slope
        const T0 = 0.9 / spd;
        if (this.mark(0, 0)) {
          this.soak = 0;
          this.edge(s, this.at, -1.2, 0, B);
          this.wash(B.x, B.z, 26, 1.6);
        }
        gripAt(this.actT < T0 * 0.6 ? 0.9 : 0.12);
        this.edge(s, this.at, -3.2, -2.7, this.tN);
        if (this.actT < T0) {
          this.edge(s, this.at, -2.2, 0.9, this.tH);
          this.tJ = 0.3;
        } else {
          const k = this.actT - T0;
          if (this.mark(1, T0)) {
            this.say('warden_roar', 1, 0.66);
            sound.play('wood', { v: 1, r: 0.5 });
            G.cam.shake(0.6);
            this.once('heave');
          }
          const pull = smooth(0, 0.5, k) * (1 - smooth(2.7, 3.1, k));
          this.tilt.x = damp(this.tilt.x, -ix * 0.05 * pull, 6, dt);
          this.tilt.z = damp(this.tilt.z, -iz * 0.05 * pull, 6, dt);
          if (G.mode === 'play' && p.act !== 'dodge' && p.act !== 'step') {
            p.vel.x -= ix * pull * 10.5 * dt;
            p.vel.z -= iz * pull * 10.5 * dt;
            p.pos.x -= ix * pull * 1.35 * dt;
            p.pos.z -= iz * pull * 1.35 * dt;
          }
          this.at = damp(this.at, this.along(s, p.pos), 1.8, dt);
          const snap = (k * 1.15) % 1;
          this.edge(s, this.at, -1.6 + 1.0 * smooth(0.6, 0.72, snap) * (1 - smooth(0.85, 1, snap)), 0.55, this.tH);
          this.tJ = 1 - 0.95 * smooth(0.66, 0.74, snap) * (1 - smooth(0.9, 1, snap));
          this.rate = 12;
          if (snap > 0.66 && snap < 0.78 && this.depth(s, p.pos) < 2.5 && Math.abs(this.along(s, p.pos) - this.at) < 1.3 && G.time - this.bitT > 0.7) {
            this.bitT = G.time;
            this.say('bone', 1, 0.6);
            p.hit(22 * G.mercy, this.H.x, this.H.z, { heavy: true, bleed: 0.4, by: this });
            // and he goes back up the slope with it
            p.vel.x += ix * 7;
            p.vel.z += iz * 7;
          }
          if (this.actT > T0 + 3.1) this.leave();
        }
        this.tD.set(p.pos.x - this.tH.x, p.pos.y + 0.5 - this.tH.y, p.pos.z - this.tH.z).normalize();
        break;
      }
      case 'ram': {
        // straight up from below: the boards jump and spit first
        const T0 = 1.25 / spd;
        this.sink();
        if (this.actT < T0 * 0.72) (this.rx = p.pos.x), (this.rz = p.pos.z);
        if (this.actT < T0) {
          const k = this.actT / T0;
          if (rnd.next() < dt * (18 + 40 * k)) {
            const a = rnd.range(0, 6.28),
              r = 1.75 * Math.sqrt(rnd.next());
            G.stage.fx.splash(this.rx + Math.cos(a) * r, this.cy + 0.04, this.rz + Math.sin(a) * r, 3, 0.45 + 0.5 * k);
          }
          sound.play('wood', { x: this.rx, y: 0, z: this.rz, v: 0.4 + 0.5 * k, r: 0.7, gap: 0.24 - 0.12 * k });
          G.cam.shake(0.05 + 0.12 * k * dt * 30);
        } else if (this.mark(1, T0)) {
          sound.play('crash', { x: this.rx, y: 0, z: this.rz, v: 1, r: 0.8, ref: 9 });
          G.cam.shake(1);
          G.input.rumble(1, 0.8, 260);
          for (let i = 0; i < 9; i++) {
            const a = i * 0.7;
            G.stage.fx.splash(this.rx + Math.cos(a) * 1.3, this.cy + 0.05, this.rz + Math.sin(a) * 1.3, 9, 1.8);
          }
          G.stage.fx.splinters(this.rx, this.cy + 0.2, this.rz, 24);
          const d = dist2(this.rx, this.rz, p.pos.x, p.pos.z);
          if (d < 1.95) p.hit(28 * G.mercy, this.rx, this.rz, { heavy: true, red: true, by: this });
          this.bump = 1;
        } else if (this.actT > T0 + 0.25) {
          if (this.phase === 3 && rnd.next() < 0.55) {
            this.side = this.near(p.pos);
            this.at = this.along(this.side, p.pos);
            this.begin('lunge');
            this.sink(true);
            this.tell(1.12 / spd, true, () => this.mouth(A));
          } else {
            this.begin('under');
            this.cd = 1.1 / agg;
          }
        }
        break;
      }
      case 'flinch':
        this.edge(s, this.at, -3.2, 3.2, this.tH);
        this.tD.set(-ix * 0.4, 0.8, -iz * 0.4).normalize();
        this.tJ = 0.9;
        this.rate = 11;
        if (this.actT > 0.7) this.leave();
        break;
      case 'leave': {
        this.rate = 6;
        this.sink();
        this.aRate = 5;
        this.tilt.x = damp(this.tilt.x, 0, 4, dt);
        this.tilt.z = damp(this.tilt.z, 0, 4, dt);
        if (this.mark(0, 0.3)) {
          this.edge(s, this.at, -1.6, 0, B);
          this.wash(B.x, B.z, 34, 1.8);
        }
        if (this.actT > 0.75) {
          this.held = 0;
          this.begin('under');
          this.cd = (this.phase === 1 ? 1.9 : this.phase === 2 ? 1.5 : 1.0) / agg;
          if (this.phase >= 2 && !this.called) {
            this.called = true;
            this.cd = 3.2;
            bus.emit('widowadds');
          }
        }
        break;
      }
      case 'last': {
        // nothing left to swim with. She has the raft in both hands and will not let go of it
        this.edge('s', this.at, -2.7, -2.4, this.tN);
        this.edge('s', this.at - 1.9, 0.5, 0.12, this.tA[0]);
        this.edge('s', this.at + 1.9, 0.5, 0.12, this.tA[1]);
        this.edge('s', this.at + 0.1 * Math.sin(this.actT * 3), 0.5, 0.55 + 0.05 * Math.sin(this.actT * 5), this.tH);
        this.tD.set(0.16, 0.12, -1).normalize();
        this.tJ = 0.75 + 0.2 * Math.sin(this.actT * 6);
        this.rate = 9;
        if (this.mark(0, 0.35)) {
          sound.play('slam', { v: 1, r: 0.7 });
          G.cam.shake(0.8);
          this.say('warden_hurt', 1, 0.6);
        }
        this.beaten = this.actT > 0.7;
        this.kneeling = this.beaten;
        break;
      }
      case 'burn':
        break;
    }
    if (this.act !== 'heave') {
      this.tilt.x = damp(this.tilt.x, this.act === 'down' || this.act === 'last' ? -ix * 0.014 : 0, 4, dt);
      this.tilt.z = damp(this.tilt.z, this.act === 'down' || this.act === 'last' ? -iz * 0.014 : 0, 4, dt);
    }
  }
  private called = false;
  private bitT = -9;
  private rx = 0;
  private rz = 0;
  bump = 0;
  private said = new Set<string>();
  private once(k: string) {
    if (this.said.has(k)) return;
    this.said.add(k);
    bus.emit('widowdoes', k);
  }
  private near(p: T.Vector3): Side {
    return (['e', 'n', 's'] as Side[]).sort((a, b) => this.depth(a, p) - this.depth(b, p))[0];
  }
  private leave() {
    this.begin('leave');
    this.solid = false;
  }
  // ---- put the pieces where they have got to
  private shape(dt: number) {
    const k = 1 - Math.exp(-this.rate * dt),
      w = Math.sin(G.time * 1.3) * 0.12;
    this.H.lerp(this.tH, k);
    this.D.lerp(this.tD, k).normalize();
    this.N.lerp(this.tN, 1 - Math.exp(-6 * dt));
    this.jaw = damp(this.jaw, this.tJ, 18, dt);
    this.hands.forEach((h, i) => h.lerp(this.tA[i], 1 - Math.exp(-(i ? 7 : this.aRate) * dt)));
    aim(this.head, this.H, this.D, K);
    this.jawM.rotation.x = 0.1 + this.jaw * 0.62;
    // neck: a cubic from the skull down into the water
    const H = this.H,
      N = this.N,
      D = this.D;
    const c1x = H.x - D.x * 2.4 + w,
      c1y = H.y - D.y * 2.4 + 0.5,
      c1z = H.z - D.z * 2.4,
      c2x = lerp(N.x, H.x, 0.16),
      c2y = N.y + 3.6,
      c2z = lerp(N.z, H.z, 0.16) + w;
    this.neck.bend((t, v) => {
      const u = 1 - t,
        a = u * u * u,
        b = 3 * u * u * t,
        c = 3 * u * t * t,
        d = t * t * t;
      return v.set(H.x * a + c1x * b + c2x * c + N.x * d, H.y * a + c1y * b + c2y * c + N.y * d, H.z * a + c1z * b + c2z * c + N.z * d);
    }, K);
    // arms: shoulder under the water, elbow high
    const [ix, iz] = IN[this.act === 'last' || this.act === 'burn' ? 's' : this.side];
    this.arms.forEach((m, i) => {
      const h = this.hands[i];
      const up = h.y > this.cy - 2.4;
      m.u.visible = m.f.visible = up;
      if (!up) return;
      const S = this.a1.set(lerp(N.x, h.x, 0.5) - ix * 0.3, this.cy - 1.5, lerp(N.z, h.z, 0.5) - iz * 0.3);
      const L1 = 1.95 * K,
        L2 = 1.6 * K,
        d = Math.min(S.distanceTo(h), L1 + L2 - 0.02);
      const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
      const dir = this.a2.copy(h).sub(S).normalize(),
        side = this.a3.crossVectors(dir, UP).normalize(),
        bend = this.a4.crossVectors(side, dir).normalize();
      const E = this.a5.copy(S).addScaledVector(dir, Math.cos(a) * L1).addScaledVector(bend, Math.sin(a) * L1);
      aim(m.u, S, this.a6.copy(E).sub(S), K);
      this.a6.copy(h).sub(E);
      aim(m.f, E, this.a6, K, (K * this.a6.length()) / L2);
    });
    this.mouth(this.pos);
    this.pos.lerp(this.H, 0.45);
    this.pos.y = this.cy;
    if (this.act === 'heave' && this.actT > 0.6) {
      // the nearer hand is what he can reach
      const q = dist2(this.hands[0].x, this.hands[0].z, G.player.pos.x, G.player.pos.z) < dist2(this.hands[1].x, this.hands[1].z, G.player.pos.x, G.player.pos.z) ? 0 : 1;
      this.pos.set(this.hands[q].x + ix * 0.55, this.cy, this.hands[q].z + iz * 0.55);
    }
    // round and round them, the ridge of her back just out of the water
    const swim = this.act === 'under' || this.act === 'ram' || this.act === 'leave' ? 1 : 0;
    this.sw = damp(this.sw, swim, 2.2, dt);
    this.ang += dt * (0.62 + 0.14 * this.phase);
    const at = (a: number, v: T.Vector3, y: number) => v.set(this.cx + Math.cos(a) * (this.hx + 4.2), y, this.cz + Math.sin(a) * (this.hz + 4));
    const y = WATER - 2.2 + 1.72 * this.sw + 0.1 * Math.sin(G.time * 1.9);
    at(this.ang, this.a1, y);
    at(this.ang + 0.1, this.a2, y).sub(this.a1);
    aim(this.hump, this.a1, this.a2, 1);
    this.tail.bend((t, v) => at(this.ang - 0.12 - t * 0.62 + 0.05 * Math.sin(G.time * 3 - t * 5) * t, v, y - 0.1 + 0.16 * Math.sin(G.time * 2.6 - t * 6) - 0.1 * t), 1.1);
    if (this.sw > 0.6 && rnd.next() < dt * 16) G.stage.fx.splash(this.a1.x + this.a2.x * 0.9, WATER + 0.04, this.a1.z + this.a2.z * 0.9, 2, 0.6);
    this.g.updateMatrixWorld(true);
  }
  private sw = 0;
  private a1 = new T.Vector3();
  private a2 = new T.Vector3();
  private a3 = new T.Vector3();
  private a4 = new T.Vector3();
  private a5 = new T.Vector3();
  private a6 = new T.Vector3();
  private feel(dt: number) {
    const open = this.act === 'down' || this.act === 'last',
      pulse = 0.5 + 0.5 * Math.sin(G.time * (open ? 9 : 3));
    for (const q of this.pods) (q.material as any).emissiveIntensity = this.alive ? (open ? 1.3 + 2 * pulse : 0.5 + 0.4 * pulse) : 0.05;
    const c = G.stage.cam.position,
      up = clamp((this.H.y - WATER) / 1.2);
    const cx = c.x - this.H.x,
      cz = c.z - this.H.z,
      l = Math.hypot(cx, cz) || 1;
    this.lamp.on = up > 0.05;
    this.lamp.power = (open ? 8 + 4 * pulse : 8) * up;
    this.lamp.x = this.H.x + (cx / l) * 2.1 + this.D.x;
    this.lamp.y = this.H.y + 1.3;
    this.lamp.z = this.H.z + (cz / l) * 2.1 + this.D.z;
    this.bump = Math.max(0, this.bump - dt * 3);
  }
  // ---- being hurt
  rayHit(o: T.Vector3, d: T.Vector3, max: number) {
    if (this.H.y < WATER) return null;
    let b: any = null;
    const t = (n: number, part: string) => {
      if (n >= 0 && n < max && (!b || n < b.t)) b = { t: n, part };
    };
    t(rayCapsule(o, d, this.H, this.mouth(A), 0.5), 'head');
    this.pods[0].getWorldPosition(A);
    const q = rayCapsule(o, d, A, B.copy(A).addScaledVector(this.D, -0.7), 0.36);
    if (q >= 0 && q < max && (!b || q < b.t + 0.3)) b = { t: q, part: 'pod' };
    for (let i = 1; i < this.neck.n - 3; i += 2) t(rayCapsule(o, d, this.neck.bones[i].position, this.neck.bones[i + 2].position, 0.62), 'body');
    return b;
  }
  hit(h: HitInfo) {
    if (!this.alive || !this.active || this.act === 'last' || this.act === 'under') return;
    const fx = G.stage.fx,
      melee = h.kind === 'melee';
    const onHand = this.act === 'heave' && melee;
    const at = onHand ? this.pos : melee ? A.copy(this.H).lerp(this.mouth(B), 0.4) : A.set(h.x, h.y, h.z);
    fx.blood(at.x, onHand ? this.cy + 0.3 : at.y, at.z, h.dx, h.dz, melee ? 20 : 9, true);
    sound.play('splat', { x: at.x, y: at.y, z: at.z, v: 0.9, r: 0.8 });
    if (melee) sound.play('bone', { x: at.x, y: at.y, z: at.z, v: h.heavy ? 1 : 0.6, r: 0.7 });
    const k = this.act === 'down' ? 1 : melee ? 0.55 : h.part === 'pod' ? 1.5 : h.part === 'head' ? 0.75 : 0.35;
    const dm = (h.dmg * k) / diff().enemyHp;
    this.hp -= dm;
    this.soak += dm;
    bus.emit('podhit', this.hp);
    this.say('warden_hurt', 0.7, 0.66, 0.7);
    if (this.hp <= 0) return this.spent();
    // hurt enough while she gathers herself, she loses the stroke
    if (this.act === 'heave' && this.soak > 45) {
      this.soak = 0;
      this.say('warden_roar', 1, 0.8);
      this.begin('flinch');
      this.wash(this.H.x, this.H.z, 20, 1.4);
    } else if (this.act === 'lunge' && this.tellT > 0 && !melee && this.soak > 60) {
      this.soak = 0;
      this.tellT = 0;
      this.reach = 2.6;
      this.say('warden_roar', 1, 0.8);
      this.down(2.8);
    }
    const ph = this.hp < this.max * 0.34 ? 3 : this.hp < this.max * 0.67 ? 2 : 1;
    if (ph > this.phase) {
      this.phase = ph;
      this.soak = 0;
      this.say('warden_roar', 1, 0.62);
      G.cam.shake(0.8);
      fx.blood(at.x, at.y + 0.2, at.z, 0, 0, 44, true);
      this.leave();
      bus.emit('widowphase', ph);
    }
  }
  /** she comes back up once more, and this time she cannot leave */
  private spent() {
    this.hp = 0;
    this.fallen = true;
    this.tellT = 0;
    this.side = 's';
    this.at = 1.2;
    this.reach = 3;
    this.say('warden_roar', 1, 0.6);
    G.stage.fx.blood(this.H.x, this.H.y, this.H.z, 0, 0, 50, true);
    G.slow = 0.35;
    G.slowT = 0.7;
    this.begin('last');
    this.sink(true);
    this.edge('s', this.at, -1.5, 0, B);
    this.wash(B.x, B.z, 40, 2);
    bus.emit('widowspent');
  }
  // ---- told where to be, in scenes
  stage(o: { h: number[]; d: number[]; n: number[]; j?: number; a?: number[][]; rate?: number; side?: Side; now?: boolean }) {
    this.act = 'burn';
    if (o.side) this.side = o.side;
    this.tH.set(this.cx + o.h[0], this.cy + o.h[1], this.cz + o.h[2]);
    this.tD.set(o.d[0], o.d[1], o.d[2]).normalize();
    this.tN.set(this.cx + o.n[0], this.cy + o.n[1], this.cz + o.n[2]);
    this.tJ = o.j ?? 0.2;
    this.rate = o.rate ?? 6;
    this.aRate = 7;
    o.a?.forEach((q, i) => this.tA[i].set(this.cx + q[0], this.cy + q[1], this.cz + q[2]));
    if (o.now) {
      this.H.copy(this.tH);
      this.D.copy(this.tD);
      this.N.copy(this.tN);
      this.hands.forEach((h, i) => h.copy(this.tA[i]));
    }
  }
  back() {
    this.begin('under');
    this.sink(true);
    this.cd = 1.3;
  }
  bale() {}
  crush() {
    return false;
  }
  kneel() {}
  hold() {}
  finish() {
    bus.emit('widowfire');
  }
  end() {
    this.alive = false;
    this.beaten = false;
    G.stats.kills++;
  }
  dispose() {
    this.g.removeFromParent();
    this.g.traverse((o: any) => o.isSkinnedMesh && !o.userData.hull && o.geometry.dispose());
    for (const p of this.pods) (p.material as any).dispose();
    G.world.lights.remove(this.lamp);
  }
}
