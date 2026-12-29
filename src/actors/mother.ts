import * as T from 'three';
import { G } from '../game/ctx';
import { rayCapsule, type HitInfo } from './enemy';
import { Line, root } from './eternal';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { Rng, clamp, damp, dist2, lerp, rnd, smooth } from '../core/math';
import { diff } from '../core/settings';
/**
 * THE MOTHER ROOT, at the end of it. It is not cruel, and it is not clever. It has never been alone in the dark, and it can feel everybody leaving.
 * What Isaiah meets is its arms: they come out of the walls ahead of the fall, and what they are reaching for is the boy.
 */
const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3();
type Way = 'in' | 'rise' | 'fall' | 'stuck' | 'back' | 'grab' | 'gone' | 'sweep';
/** one finger of it: a root, thick where it starts and bent over at the end */
function claw(r: Rng, L: number, w: number) {
  const j = r.range(-0.2, 0.2),
    k = new T.CatmullRomCurve3([new T.Vector3(0, -0.5, -0.5), new T.Vector3(0, 0, 0), new T.Vector3(j, L * 0.4, 0.22), new T.Vector3(-j, L * 0.75, 0.16), new T.Vector3(j * 0.6, L, -0.25)]),
    n = 14,
    m = 6,
    g = new T.TubeGeometry(k, n, 1, m, false),
    P = g.attributes.position as T.BufferAttribute,
    v = new T.Vector3();
  for (let i = 0; i <= n; i++) {
    const c = k.getPointAt(i / n),
      q = w * (1.15 - 1.08 * (i / n)) * (1 + 0.18 * Math.sin(i * 1.9 + j * 9));
    for (let a = 0; a <= m; a++) {
      const o = i * (m + 1) + a;
      v.fromBufferAttribute(P, o).sub(c).multiplyScalar(q).add(c);
      P.setXYZ(o, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}
export interface Anchor {
  x: number;
  y: number;
  z: number;
}
interface Limb {
  a: Anchor;
  l: Line;
  tip: T.Vector3;
  to: T.Vector3;
  s: Way;
  t: number;
  hp: number;
  ring: T.Mesh;
  hit: boolean;
  pull: number;
  /** a sweep: where the far end starts, and where it is going */
  b0: number;
  b1: number;
  R: number;
}
const RING = new T.RingGeometry(0.86, 1, 30).rotateX(-Math.PI / 2);
export class Mother {
  id = 'mother';
  name = 'The Mother Root';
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
  solid = false;
  hiddenFoe = true;
  beaten = false;
  body = 3;
  max = 3;
  act = 'idle';
  actT = 0;
  tellT = 0;
  tellRed = false;
  gripped = false;
  speed = 0;
  limbs: Limb[] = [];
  /** arms cut, at this stand */
  cutN = 0;
  /** 1 and 2 are only its arms; 3 is the whole of it, across the way out */
  phase = 1;
  /** how many may be out at once */
  most = 1;
  cd = 2.4;
  g = new T.Group();
  heart = new T.Group();
  private petals: T.Group[] = [];
  private core: T.Mesh;
  open = 0;
  private wantOpen = 0;
  private openT = 0;
  hurtN = 0;
  private mat = root();
  private lamp: any;
  private n = 0;
  /** where the boy is, and whether he can be got at */
  boy: () => { x: number; y: number; z: number } | null = () => null;
  ch: any;
  constructor(anchors: Anchor[], at: Anchor | null, phase = 1) {
    this.phase = phase;
    for (const a of anchors) this.limb(a);
    G.scene.add(this.g);
    this.core = new T.Mesh(new T.IcosahedronGeometry(0.95, 1), new T.MeshBasicMaterial({ color: new T.Color(1.7, 0.42, 0.08) }));
    this.heart.add(this.core);
    // it has folded itself up around it, like a hand
    const rr = new Rng(77);
    for (let i = 0; i < 11; i++) {
      const q = new T.Group(),
        b = (i / 11) * 6.283 + rr.range(-0.14, 0.14);
      for (let k = 0; k < 3; k++) {
        const c = new T.Mesh(claw(rr, rr.range(1.7, 2.9) - k * 0.3, rr.range(0.2, 0.36) - k * 0.05), this.mat);
        c.position.set((k - 1) * 0.26, 0, 0.1 * k);
        c.rotation.z = (k - 1) * rr.range(0.05, 0.4);
        c.castShadow = true;
        q.add(c);
      }
      q.position.set(Math.cos(b) * rr.range(1.1, 1.5), Math.sin(b) * rr.range(1.1, 1.5), -0.1);
      q.rotation.order = 'ZXY';
      q.rotation.z = b + Math.PI / 2;
      this.petals.push(q);
      this.heart.add(q);
    }
    this.heart.visible = !!at;
    if (at) {
      this.heart.position.set(at.x, at.y, at.z);
      this.pos.set(at.x, G.world.floorAt(at.x, at.z + 1.4), at.z + 0.6);
    }
    this.g.add(this.heart);
    this.lamp = G.world.lights.add(at?.x ?? 0, (at?.y ?? 2) + 0.4, (at?.z ?? 0) + 2, 0xff8a48, at ? 14 : 0, 13, { prio: 7, flicker: 0.12 });
    this.ch = {
      g: this.g,
      body: this.g,
      name: 'mother',
      bonePos: (_: string, q: T.Vector3 = new T.Vector3()) => this.chest(q),
      update() {},
      morph() {},
      an: { set() {}, dur: () => 1 },
    };
    this.shut(0);
  }
  private limb(a: Anchor) {
    const ring = new T.Mesh(RING, new T.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    ring.renderOrder = 7;
    ring.visible = false;
    G.scene.add(ring);
    this.limbs.push({ a, l: new Line(this.mat, 26, 0.42, 0.13), tip: new T.Vector3(a.x, a.y, a.z), to: new T.Vector3(), s: 'in', t: rnd.range(0, 1), hp: 1, ring, hit: false, pull: 0, b0: 0, b1: 0, R: 0 });
  }
  get hp() {
    return this.body;
  }
  private full() {
    return (this.phase === 3 ? 62 : 74) * diff().enemyHp;
  }
  chest(q: T.Vector3) {
    const l = this.best();
    if (l) return q.copy(l.tip).setY(l.tip.y + 0.35);
    return q.copy(this.heart.position);
  }
  /** the one nearest him that a hammer could do anything about */
  private best(): Limb | null {
    let b: Limb | null = null,
      s = 1e9;
    const p = G.player.pos;
    for (const l of this.limbs) {
      if (l.s !== 'stuck' && l.s !== 'grab') continue;
      const c = this.near(l, p),
        d = dist2(c.x, c.z, p.x, p.z) - (l.s === 'grab' ? 3 : 0);
      if (d < s) ((s = d), (b = l));
    }
    return b;
  }
  /** the place along an arm that is closest to somebody, low enough to hit */
  private near(l: Limb, p: { x: number; z: number }) {
    const dx = l.a.x - l.tip.x,
      dz = l.a.z - l.tip.z,
      L = Math.hypot(dx, dz) || 1,
      t = clamp(((p.x - l.tip.x) * dx + (p.z - l.tip.z) * dz) / (L * L), 0, Math.min(0.6, 3.2 / L));
    return { x: l.tip.x + dx * t, z: l.tip.z + dz * t };
  }
  say(n: string, v = 1, r = 0.6, gap = 0) {
    const p = this.heart.visible ? this.heart.position : G.player.pos;
    sound.play(n, { x: p.x, y: 2, z: p.z, v, r, ref: 12, gap, wet: 0.7 });
  }
  push(p: T.Vector3) {
    if (this.phase !== 3 || !this.heart.visible) return;
    const dx = p.x - this.heart.position.x,
      dz = p.z - this.heart.position.z,
      d = Math.hypot(dx, dz);
    if (d < 1.7 && d > 1e-4) ((p.x += (dx / d) * (1.7 - d)), (p.z += (dz / d) * (1.7 - d)));
  }
  hear() {}
  told() {}
  shoved() {}
  crush() {
    return false;
  }
  canTakedown() {
    return false;
  }
  meleePart() {
    return this.open > 0.6 ? 'head' : 'body';
  }
  opened() {
    this.tellT = 0;
  }
  broken() {
    // a shout it can hear: everything it has out goes down and lies there
    let n = 0;
    for (const l of this.limbs)
      if (l.s === 'rise' || l.s === 'grab' || l.s === 'sweep') {
        l.s = 'stuck';
        l.t = -1.6;
        l.pull = 0;
        l.ring.visible = false;
        l.tip.y = G.world.floorAt(l.tip.x, l.tip.z) + 0.25;
        n++;
      }
    return n > 0;
  }
  // ---------------------------------------------------------------- being hurt
  hit(h: HitInfo) {
    if (!this.alive || !this.active) return;
    const l = this.best(),
      fx = G.stage.fx;
    const heart = this.phase === 3 && this.open > 0.55 && (h.part === 'head' || dist2(G.player.pos.x, G.player.pos.z, this.heart.position.x, this.heart.position.z) < 3.6);
    fx.blood(h.x, h.y, h.z, h.dx, h.dz, h.heavy ? 22 : 12, true);
    if (h.kind === 'melee') fx.splinters(h.x, h.y, h.z, h.heavy ? 10 : 5);
    sound.play('splat', { x: h.x, y: h.y, z: h.z, v: 1, r: 0.6 });
    if (heart) {
      this.hurtN += h.dmg / diff().enemyHp;
      this.say('hollow_scream', 0.7, 0.5, 0.6);
      G.cam.shake(0.3);
      if (this.hurtN > 140) this.lose();
      return;
    }
    if (!l) return;
    l.hp -= h.dmg * (l.s === 'grab' ? 1.5 : 1);
    if (l.hp <= 0) this.cut(l);
  }
  private lose() {
    this.hurtN = 0;
    this.body--;
    this.wantOpen = 0;
    this.openT = 0;
    this.cutN = 0;
    this.say('warden_roar', 1, 0.4);
    G.cam.shake(1);
    G.stage.fx.embers(this.heart.position.x, this.heart.position.y, this.heart.position.z + 0.6, 1.2, 40);
    if (this.body <= 0) {
      this.active = false;
      this.hiddenFoe = true;
      this.act = 'spent';
      for (const l of this.limbs) this.away(l);
      bus.emit('motherdoes', 'spent');
      return;
    }
    for (const l of this.limbs) if (l.s === 'gone') ((l.s = 'in'), (l.t = 0));
    this.cd = 2.2;
    bus.emit('motherdoes', 'less');
  }
  private cut(l: Limb) {
    l.s = 'gone';
    l.t = 0;
    l.ring.visible = false;
    this.cutN++;
    G.stage.fx.blood(l.tip.x, l.tip.y + 0.4, l.tip.z, 0, 0, 40, true);
    G.stage.fx.embers(l.tip.x, l.tip.y + 0.4, l.tip.z, 0.6, 18);
    sound.play('hollow_scream', { x: l.tip.x, y: 1, z: l.tip.z, v: 1, r: 0.55 });
    G.cam.shake(0.5);
    G.slow = 0.4;
    G.slowT = 0.22;
    bus.emit('motherdoes', 'cut');
    if (this.phase === 3 && this.cutN >= 2 && this.wantOpen === 0) {
      this.wantOpen = 1;
      this.openT = 6.4;
      this.hurtN = 0;
      this.say('warden_hurt', 1, 0.42);
      bus.emit('motherdoes', 'open');
    }
  }
  private away(l: Limb) {
    if (l.s === 'in') return;
    l.s = 'back';
    l.t = 0;
    l.ring.visible = false;
    l.pull = 0;
  }
  rayHit(o: T.Vector3, d: T.Vector3, max: number) {
    let b: any = null;
    const t = (n: number, part: string) => {
      if (n >= 0 && n < max && (!b || n < b.t)) b = { t: n, part };
    };
    for (const l of this.limbs) {
      if (l.s !== 'stuck' && l.s !== 'grab') continue;
      A.copy(l.tip);
      B.set(lerp(l.tip.x, l.a.x, 0.5), lerp(l.tip.y, l.a.y, 0.5), lerp(l.tip.z, l.a.z, 0.5));
      t(rayCapsule(o, d, A, B, 0.42), 'body');
    }
    if (this.heart.visible && this.open > 0.55) {
      A.copy(this.heart.position);
      A.y -= 0.3;
      B.copy(this.heart.position);
      B.y += 0.3;
      t(rayCapsule(o, d, A, B, 1.0), 'head');
    }
    return b;
  }
  // ---------------------------------------------------------------- moving
  private begin(l: Limb) {
    const p = G.player,
      boy = this.boy();
    this.n++;
    l.hp = this.full();
    l.hit = false;
    l.t = 0;
    l.pull = 0;
    const g = boy && !this.limbs.some((q) => q.s === 'grab') && (this.n % (this.phase === 3 ? 4 : 3) === 0);
    if (g) {
      l.s = 'grab';
      l.to.set(boy.x, boy.y + 0.7, boy.z);
      bus.emit('motherdoes', 'grab');
      sound.play('choir', { x: boy.x, y: 1, z: boy.z, v: 1, r: 0.7 });
      return;
    }
    const y = G.world.floorAt(p.pos.x, p.pos.z);
    if (this.n > 3 && this.n % 5 === 4 && Math.abs(y - (l.a.y - 1.4)) < 4) {
      // low, across the floor, from one side to the other
      l.s = 'sweep';
      const a = Math.atan2(p.pos.x - l.a.x, p.pos.z - l.a.z),
        d = rnd.next() < 0.5 ? 1 : -1;
      l.b0 = a - d * 0.95;
      l.b1 = a + d * 0.95;
      l.R = Math.min(13, dist2(p.pos.x, p.pos.z, l.a.x, l.a.z) + 2);
      l.to.set(0, y + 0.45, 0);
      this.tell(0.85, true, l);
      bus.emit('motherdoes', 'sweep');
      return;
    }
    l.s = 'rise';
    this.tell(this.phase === 3 ? 0.95 : 1.15, false, l);
    this.aim(l, 0.35);
  }
  private aim(l: Limb, lead: number) {
    const p = G.player;
    l.to.set(p.pos.x + p.vel.x * lead, G.world.floorAt(p.pos.x, p.pos.z), p.pos.z + p.vel.z * lead);
  }
  private tell(t: number, red: boolean, l: Limb) {
    this.tellT = t;
    this.tellRed = red;
    G.player.glints.put(() => (this.alive && (l.s === 'rise' || l.s === 'sweep') && l.t < t ? C.copy(l.tip) : null), red, 2.2, 0.5);
    bus.emit('tell', { e: this, t, red });
  }
  private shut(k: number) {
    this.open = k;
    this.petals.forEach((q, i) => (q.rotation.x = lerp(0.42 + 0.12 * Math.sin(i * 2.3) + 0.03 * Math.sin(G.time * 1.6 + i), 1.75 + 0.35 * Math.sin(i * 1.7), k)));
    this.core.scale.setScalar(lerp(0.55, 1, k) * (1 + 0.06 * Math.sin(G.time * 7)));
    (this.core.material as T.MeshBasicMaterial).color.setRGB(1.7, 0.42, 0.08).multiplyScalar(this.alive ? 0.35 + 0.75 * k + 0.15 * Math.sin(G.time * 5) : 0.05);
  }
  update(dt: number) {
    this.actT += dt;
    this.tellT = Math.max(0, this.tellT - dt);
    const p = G.player,
      live = this.active && this.alive && G.mode === 'play' && p.alive;
    let out = 0;
    for (const l of this.limbs) if (l.s !== 'in' && l.s !== 'gone' && l.s !== 'back') out++;
    if (live) {
      this.cd -= dt * diff().aggro;
      if (this.cd <= 0 && out < this.most && this.wantOpen === 0) {
        const F = this.limbs.filter((l) => l.s === 'in').sort((a, b) => dist2(a.a.x, a.a.z, p.pos.x, p.pos.z) - dist2(b.a.x, b.a.z, p.pos.x, p.pos.z));
        if (F.length) this.begin(F[Math.min(F.length - 1, rnd.int(0, 1))]);
        this.cd = this.phase === 3 ? 1.5 : 1.9;
      }
    }
    for (const l of this.limbs) this.move(l, dt, live);
    // the folded part of it
    if (this.wantOpen && live) {
      this.openT -= dt;
      if (this.openT <= 0) {
        this.wantOpen = 0;
        this.cutN = 0;
        for (const l of this.limbs) if (l.s === 'gone') ((l.s = 'in'), (l.t = 0));
        this.cd = 1;
        bus.emit('motherdoes', 'shut');
      }
    }
    this.shut(damp(this.open, this.wantOpen, 5, dt));
    this.heart.rotation.z += dt * 0.05;
    const b = this.best();
    if (b) {
      const c = this.near(b, p.pos);
      this.pos.set(c.x, G.world.floorAt(c.x, c.z), c.z);
      this.radius = 0.7;
      this.hiddenFoe = false;
    } else if (this.phase === 3 && this.open > 0.55) {
      this.pos.set(this.heart.position.x, G.world.floorAt(this.heart.position.x, this.heart.position.z + 1.6), this.heart.position.z + 0.5);
      this.radius = 1.5;
      this.hiddenFoe = false;
    } else this.hiddenFoe = true;
    this.mat.emissiveIntensity = 0.12 + 0.1 * Math.sin(G.time * 3);
    if (this.heart.visible) this.lamp.power = this.alive ? (10 + 14 * this.open + 3 * Math.sin(G.time * 5)) * this.size : 0;
  }
  private move(l: Limb, dt: number, live: boolean) {
    const p = G.player;
    l.t += dt;
    const M = l.ring.material as T.MeshBasicMaterial;
    switch (l.s) {
      case 'in':
        l.l.hide();
        l.tip.set(l.a.x, l.a.y, l.a.z);
        return;
      case 'rise': {
        const T0 = this.phase === 3 ? 0.95 : 1.15;
        if (l.t < T0 * 0.62) this.aim(l, 0.3);
        const k = smooth(0, T0 * 0.8, l.t);
        B.set(l.to.x, l.to.y + 4.4, l.to.z);
        l.tip.lerp(B, 1 - Math.exp(-dt * (4 + 6 * k)));
        l.ring.visible = true;
        l.ring.position.set(l.to.x, l.to.y + 0.07, l.to.z);
        l.ring.scale.setScalar(1.5);
        M.opacity = 0.35 + 0.5 * Math.abs(Math.sin(l.t * 11));
        if (l.t >= T0) ((l.s = 'fall'), (l.t = 0));
        break;
      }
      case 'fall': {
        const k = clamp(l.t / 0.13);
        l.tip.y = lerp(l.to.y + 4.4, l.to.y + 0.25, k * k);
        l.tip.x = damp(l.tip.x, l.to.x, 20, dt);
        l.tip.z = damp(l.tip.z, l.to.z, 20, dt);
        if (k >= 1) {
          sound.play('slam', { x: l.to.x, y: 0, z: l.to.z, v: 1, r: 0.7, ref: 9, wet: 0.4 });
          G.stage.fx.dust(l.to.x, l.to.y + 0.1, l.to.z, 22, 0.25, 0.9);
          const d = dist2(l.to.x, l.to.z, p.pos.x, p.pos.z);
          G.cam.shake(clamp(1 - d / 12));
          G.input.rumble(0.9, 0.5, 220);
          if (live && d < 1.55) p.hit(18 * G.mercy, l.to.x, l.to.z + 0.01, { heavy: true, by: this as any });
          l.s = 'stuck';
          l.t = 0;
          l.ring.visible = false;
        }
        break;
      }
      case 'stuck':
        l.tip.y = G.world.floorAt(l.tip.x, l.tip.z) + 0.25 + 0.04 * Math.sin(G.time * 30) * smooth(1.6, 2.6, l.t);
        if (l.t > (this.phase === 3 ? 2.7 : 3.1)) this.away(l);
        break;
      case 'grab': {
        const b = this.boy();
        if (!b) return this.away(l);
        l.to.set(b.x, b.y + 0.7, b.z);
        const T0 = 5.2 / Math.min(1.25, diff().aggro);
        l.pull = clamp(l.t / T0);
        // it stops short of him, and feels about
        const k = smooth(0, 0.35, l.pull) * 0.72 + 0.28 * smooth(0.55, 1, l.pull);
        B.set(lerp(l.a.x, l.to.x, k), lerp(l.a.y, l.to.y, Math.pow(k, 0.7)) + 0.25 * Math.sin(G.time * 3), lerp(l.a.z, l.to.z, k));
        l.tip.lerp(B, 1 - Math.exp(-dt * 7));
        if (live && l.pull >= 1) {
          bus.emit('motherdoes', 'had');
          p.hit(16 * G.mercy, p.pos.x, p.pos.z + 0.01, { through: true, by: this as any });
          G.sense.press(30);
          this.away(l);
        }
        break;
      }
      case 'sweep': {
        const T0 = 0.85,
          T1 = 1.05,
          k = l.t < T0 ? 0 : clamp((l.t - T0) / T1),
          a = lerp(l.b0, l.b1, k * k * (3 - 2 * k)),
          y = l.t < T0 ? l.to.y + 1.5 * (1 - l.t / T0) : l.to.y;
        B.set(l.a.x + Math.sin(a) * l.R, y, l.a.z + Math.cos(a) * l.R);
        l.tip.lerp(B, l.t < T0 ? 1 - Math.exp(-dt * 7) : 1);
        if (k > 0 && k < 1 && live && !l.hit) {
          const dx = l.tip.x - l.a.x,
            dz = l.tip.z - l.a.z,
            t = clamp(((p.pos.x - l.a.x) * dx + (p.pos.z - l.a.z) * dz) / (l.R * l.R));
          if (t > 0.15 && dist2(l.a.x + dx * t, l.a.z + dz * t, p.pos.x, p.pos.z) < 0.55) {
            l.hit = true;
            p.hit(18 * G.mercy, l.a.x + dx * t, l.a.z + dz * t, { heavy: true, red: true, by: this as any });
          }
          if (rnd.next() < dt * 30) G.stage.fx.dust(l.tip.x, l.to.y - 0.3, l.tip.z, 3, 0.2, 0.5);
        }
        if (l.t > T0 && l.t - dt <= T0) sound.play('whoosh', { x: l.a.x, y: 1, z: l.a.z, v: 1, r: 0.45, ref: 12 });
        if (k >= 1) ((l.s = 'stuck'), (l.t = 0.6));
        break;
      }
      case 'back':
        B.set(l.a.x, l.a.y, l.a.z);
        l.tip.lerp(B, 1 - Math.exp(-dt * 5));
        if (l.t > 1.1) {
          l.s = 'in';
          l.l.hide();
          return;
        }
        break;
      case 'gone': {
        // what is left of it goes back into the wall
        const k = clamp(l.t / 0.9);
        if (k >= 1) return l.l.hide();
        B.set(l.a.x, l.a.y, l.a.z);
        l.tip.lerp(B, 1 - Math.exp(-dt * 6));
        if (this.phase !== 3 && this.limbs.every((q) => q.s === 'gone' || q === l)) this.regrow();
        break;
      }
    }
    A.set(l.a.x, l.a.y, l.a.z);
    const up = l.s === 'rise' || l.s === 'fall' ? -2.2 : l.s === 'stuck' ? -1.7 : l.s === 'grab' ? 0.5 : l.s === 'sweep' ? 0.1 : -0.8;
    l.l.set(A, l.tip, up, l.s === 'grab' ? 0.16 : l.s === 'gone' ? 0.3 : 0.05);
  }
  /** where somebody else with a gun would aim: the one that is going for the boy, first */
  aim10(q: T.Vector3) {
    const l = this.limbs.find((k) => k.s === 'grab') || this.limbs.find((k) => k.s === 'stuck');
    return l ? q.copy(l.tip).setY(l.tip.y + 0.2) : null;
  }
  aid(d: number) {
    const l = this.limbs.find((k) => k.s === 'grab') || this.limbs.find((k) => k.s === 'stuck');
    if (!l || !this.active) return;
    G.stage.fx.blood(l.tip.x, l.tip.y, l.tip.z, 0, 0, 12, true);
    l.hp -= d;
    if (l.s === 'grab') l.t = Math.max(0, l.t - 0.7);
    if (l.hp <= 0) this.cut(l);
  }
  /** Sarah's jar: it cannot shut its mouth on that */
  dosed(t: number) {
    if (this.wantOpen) this.openT += t;
  }
  /** how much of it there is */
  shrink(k: number) {
    this.wantOpen = 1;
    this.openT = 99;
    this.size = k;
    this.heart.scale.setScalar(0.35 + 0.4 * k);
    this.heart.position.y = G.world.floorAt(this.heart.position.x, this.heart.position.z + 1.6) + 0.5 + 0.35 * k;
  }
  private size = 1;
  /** there is always more of it */
  regrow() {
    for (const l of this.limbs) if (l.s === 'gone') ((l.s = 'in'), (l.t = 0));
  }
  /** everything it has out goes back where it came from */
  still() {
    this.active = false;
    this.hiddenFoe = true;
    for (const l of this.limbs) this.away(l);
  }
  finish() {}
  end() {
    this.still();
    this.alive = false;
    this.lamp.power = 0;
    G.stats.kills++;
  }
  dispose() {
    for (const l of this.limbs) {
      l.l.drop();
      l.ring.removeFromParent();
      (l.ring.material as any).dispose();
    }
    this.g.removeFromParent();
    this.heart.traverse((o: any) => o.geometry?.dispose());
    (this.core.material as any).dispose();
    G.world.lights.remove(this.lamp);
  }
}
