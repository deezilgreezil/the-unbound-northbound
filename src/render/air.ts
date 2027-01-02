import * as T from 'three';
import { G } from '../game/ctx';
import { sound } from '../audio/audio';
import { clamp, damp, dist2, noise2 } from '../core/math';
import { landNow } from '../world/terrain';
import { WATER } from '../world/terrain';
import { shared } from './materials';
import { shaftU } from '../world/shafts';
/** What moves when nobody does: rain breaking on the ground, leaves coming down, mist along the low places, moths about a lamp, dust in the light of a room, birds that go up when he comes too close. All of it small, and none of it on the slow phones that cannot spare it. */
type Leaf = { p: T.Vector3; v: number; s: number; on: boolean };
type Bird = { m: T.Mesh; p: T.Vector3; v: T.Vector3; up: number; s: number };
const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  P = new T.Vector3(),
  S = new T.Vector3(),
  C = new T.Color();
type Six = [number, number, number, number, number, number];
/** shadows, then lights */
const PLAIN: Six = [1, 1, 1, 1, 1, 1],
  ROOM: Six = [1.02, 0.97, 0.98, 1.05, 1.0, 0.93],
  LOOK: Record<string, Six> = {
    ashcroft: [0.96, 0.99, 1.06, 1.03, 1.0, 0.96],
    bayou: [0.92, 1.05, 1.0, 1.02, 1.02, 0.93],
    piney: [0.94, 1.03, 1.02, 1.0, 1.01, 0.98],
    chapel: [0.98, 0.97, 1.07, 1.03, 0.99, 0.98],
    landing: [0.95, 1.01, 1.06, 1.05, 1.0, 0.92],
    accord: [1.04, 0.95, 1.0, 1.06, 0.99, 0.91],
    ohio: [0.95, 1.0, 1.08, 0.98, 1.0, 1.04],
    harrow: [0.97, 1.0, 1.05, 1.0, 1.0, 1.0],
    deep: [1.05, 0.95, 0.98, 1.06, 0.98, 0.9],
    below: [1.1, 0.92, 0.94, 1.08, 0.96, 0.88],
  };
export class Air {
  private k: number;
  private hit: T.InstancedMesh;
  private hitAt: { p: T.Vector3; t: number }[] = [];
  private hi = 0;
  private hitAcc = 0;
  private leaf: T.InstancedMesh;
  private leaves: Leaf[] = [];
  private mist: T.InstancedMesh;
  private banks: { p: T.Vector3; s: number; r: number; f: number }[] = [];
  private moth: T.Points;
  private dust: T.Points;
  private dustK = 0;
  private birds: Bird[] = [];
  private birdGeo: T.BufferGeometry;
  private birdMat = new T.MeshBasicMaterial({ color: 0x0b0a10, side: T.DoubleSide });
  private birdT = 25;
  private land = '';
  private ride = new T.Group();
  private rideT = 40;
  private rideV = 0;
  /** his eyes getting used to the dark, or to the light: 1 when they have */
  eyes = 1;
  private was = false;
  private get tier(): string {
    return G.stage.strain > 1 ? 'low' : G.stage.tier;
  }
  constructor(tier: string) {
    this.k = tier === 'low' ? 0 : tier === 'medium' ? 0.6 : 1;
    const ring = new T.RingGeometry(0.55, 1, 9);
    ring.rotateX(-Math.PI / 2);
    this.hit = new T.InstancedMesh(ring, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, depthWrite: false }), Math.max(1, Math.round(70 * this.k)));
    const lf = new T.BufferGeometry();
    lf.setAttribute('position', new T.Float32BufferAttribute([0, 0, -0.05, 0.022, 0.006, 0, 0, 0, 0.055, -0.022, 0.006, 0], 3));
    lf.setIndex([0, 1, 2, 0, 2, 3]);
    this.leaf = new T.InstancedMesh(lf, new T.MeshBasicMaterial({ color: 0x5a3a1c, side: T.DoubleSide }), Math.max(1, Math.round(34 * this.k)));
    for (let i = 0; i < this.leaf.count; i++) this.leaves.push({ p: new T.Vector3(0, -99, 0), v: 0, s: Math.random() * 99, on: false });
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 32;
    const g = c.getContext('2d')!;
    for (let i = 0; i < 16; i++) {
      const x = 14 + Math.random() * 100,
        y = 17 + Math.random() * 7,
        r = 7 + Math.random() * 12,
        q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, 'rgba(255,255,255,.34)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q;
      g.fillRect(0, 0, 128, 32);
    }
    const pl = new T.PlaneGeometry(1, 1);
    pl.translate(0, 0.42, 0);
    this.mist = new T.InstancedMesh(pl, new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, fog: false }), Math.max(1, Math.round(13 * this.k)));
    for (let i = 0; i < this.mist.count; i++) this.banks.push({ p: new T.Vector3(0, -99, 0), s: 1, r: Math.random() * 6, f: 0 });
    for (const m of [this.hit, this.leaf, this.mist]) {
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for (let i = 0; i < m.count; i++) m.setMatrixAt(i, M.makeScale(0, 0, 0));
    }
    for (let i = 0; i < this.mist.count; i++) this.mist.setColorAt(i, C.setRGB(0, 0, 0));
    this.mist.renderOrder = 3;
    const pts = (n: number, size: number, color: number) => {
      const b = new T.BufferGeometry();
      b.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
      b.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3));
      const p = new T.Points(b, new T.PointsMaterial({ size, color, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
      p.frustumCulled = false;
      return p;
    };
    this.moth = pts(Math.max(1, Math.round(12 * this.k)), 0.022, 0xd8b888);
    this.dust = pts(Math.max(1, Math.round(80 * this.k)), 0.014, 0xffd9a0);
    const bp = this.dust.geometry.attributes.position as T.BufferAttribute;
    for (let i = 0; i < bp.count; i++) bp.setXYZ(i, Math.random() * 6, Math.random() * 2.6, Math.random() * 6);
    const w = new T.BufferGeometry();
    w.setAttribute('position', new T.Float32BufferAttribute([0, 0, -0.1, 0, 0, 0.12, 0.27, 0, -0.03, 0, 0, -0.1, 0, 0, 0.12, -0.27, 0, -0.03, -0.02, 0, 0.12, 0.02, 0, 0.12, 0, 0.01, 0.2], 3));
    this.birdGeo = w;
    this.mount();
  }
  private put() {
    if (this.hit.parent === G.scene) return;
    G.scene.add(this.hit, this.leaf, this.mist, this.moth, this.dust, this.ride);
  }
  /** the picture's own color for the place, and what the lens holds sharp while somebody is talking */
  paint(dt: number) {
    const g = G.stage.post.grade.uniforms,
      L = landNow().id,
      h = G.stage.hour,
      c = G.cam.cine,
      k = 1 - Math.exp(-1.6 * dt);
    const t = this.was && G.mode !== 'title' ? ROOM : h === 'night' || h === 'dusk' ? LOOK[L] || PLAIN : PLAIN;
    g.tS.value.lerp(C.setRGB(t[0], t[1], t[2]), k);
    g.tH.value.lerp(C.setRGB(t[3], t[4], t[5]), k);
    g.ao.value = this.tier === 'high' || this.tier === 'ultra' ? 0.5 : this.tier === 'medium' && G.stage.strain < 1 ? 0.34 : 0;
    // the air over a fire will not keep still
    const C0 = G.stage.cam;
    let hot = 0;
    if (this.tier !== 'low')
      for (const b of G.world.burn) {
        if (b.k < 0.3) continue;
        P.set(b.x, b.y + 0.75 + b.r, b.z);
        const d = P.distanceTo(C0.position);
        if (d > 9 || d < 0.8) continue;
        P.project(C0);
        if (P.z > 1 || Math.abs(P.x) > 1.3 || Math.abs(P.y) > 1.4) continue;
        const k = clamp(b.k) * clamp((9 - d) / 4);
        if (k <= hot) continue;
        hot = k;
        g.hz.value.set(P.x * 0.5 + 0.5, P.y * 0.5 + 0.5, (0.9 + b.r) / d / Math.tan((C0.fov * Math.PI) / 360), k);
      }
    g.hz.value.w = hot;
    const on = G.mode === 'cine' && !!c && this.tier !== 'low';
    if (on) {
      const d = c!.p.distanceTo(c!.l);
      // a wide picture of a place is sharp all through; a face is not
      const near = clamp((7 - d) / 3);
      g.dof.value.set(near, Math.max(0.6, d), 0.5 + d * 0.22, 1.2 + d * 0.9);
    } else g.dof.value.x = 0;
    shaftU.pow_.value = damp(shaftU.pow_.value, (h === 'night' ? 0.15 : 0.28) * (0.5 + 0.5 * (1 - G.stage.rain.u.amount.value * 0.5)) + shared.flash.value * 0.3, 6, dt);
  }
  private out(x: number, y: number, z: number) {
    return !G.stage.rain.indoors(x, y, z);
  }
  update(dt: number, cam: T.Vector3) {
    const p = G.player.pos,
      W = G.world,
      R = G.stage.rain,
      L = landNow().id,
      night = G.stage.hour !== 'day' && G.stage.hour !== 'gold',
      inside = R.indoors(p.x, p.y + 1, p.z),
      under = L === 'deep' || L === 'below';
    // walking out of a lit room into the night, or in out of it, takes a moment to get used to
    if (inside !== this.was) {
      this.was = inside;
      if (G.mode === 'play') this.eyes = inside ? 0.84 : 0.72;
    }
    this.eyes = damp(this.eyes, 1, 1.5, dt);
    const off = this.k <= 0 || G.stage.strain > 2;
    for (const o of [this.hit, this.leaf, this.mist, this.moth, this.dust]) o.parent && off && (o.visible = false);
    if (off) return;
    this.put();
    if (L !== this.land) {
      this.land = L;
      for (const l of this.leaves) l.on = false;
      for (const b of this.banks) b.f = -1;
      this.scatter();
    }
    const am = R.u.amount.value,
      f = G.stage.fog.color;
    // ---- rain on the ground
    this.hit.visible = am > 0.05 && !under;
    if (this.hit.visible) {
      this.hitAcc += dt * 110 * am * this.k;
      const fx = Math.sin(G.cam.yaw),
        fz = Math.cos(G.cam.yaw);
      for (let i = 0; this.hitAcc > 1 && i < 6; i++, this.hitAcc--) {
        const a = Math.random() * 6.28,
          r = Math.sqrt(Math.random()) * 5.5,
          x = cam.x + fx * 5 + Math.sin(a) * r,
          z = cam.z + fz * 5 + Math.cos(a) * r,
          y = W.col.floor(x, z, cam.y + 0.4, 0.2).h;
        if (!this.out(x, y + 0.1, z)) continue;
        this.hitAt[this.hi] = { p: new T.Vector3(x, Math.max(y, y < WATER + 0.02 ? WATER : y) + 0.015, z), t: 0 };
        this.hi = (this.hi + 1) % this.hit.count;
      }
      this.hitAcc = Math.min(this.hitAcc, 3);
      for (let i = 0; i < this.hitAt.length; i++) {
        const h = this.hitAt[i];
        if (!h) continue;
        h.t += dt;
        const u = h.t / 0.3,
          s = u < 1 ? 0.012 + 0.055 * u : 0;
        this.hit.setMatrixAt(i, M.compose(h.p, Q.identity(), S.set(s, 1, s)));
      }
      this.hit.instanceMatrix.needsUpdate = true;
      (this.hit.material as T.MeshBasicMaterial).color.copy(f).multiplyScalar(2.4).addScalar(0.12 + shared.flash.value);
    }
    // ---- leaves
    const woods = !under && L !== 'ohio';
    this.leaf.visible = woods;
    if (woods) {
      const t = G.time;
      this.leaves.forEach((l, i) => {
        if (!l.on || dist2(l.p.x, l.p.z, p.x, p.z) > 15 || l.p.y < -50) {
          const a = Math.random() * 6.28,
            r = 3 + Math.random() * 10,
            x = p.x + Math.sin(a) * r,
            z = p.z + Math.cos(a) * r,
            y = p.y + 1.5 + Math.random() * 4.5;
          l.on = this.out(x, y, z) && !W.col.blocked(x, z, W.H(x, z), 0.2, 3);
          l.p.set(x, l.on ? y : -99, z);
          l.v = 0.35 + Math.random() * 0.4;
        }
        if (l.on) {
          const sw = Math.sin(t * 1.9 + l.s) * 0.55;
          l.p.x += (0.5 + sw) * dt * (0.5 + 0.7 * am);
          l.p.z += (0.25 + Math.cos(t * 1.5 + l.s * 2) * 0.5) * dt;
          l.p.y -= l.v * (1 - 0.5 * Math.abs(sw)) * dt;
          if (l.p.y < W.H(l.p.x, l.p.z) + 0.02) l.p.y = -99;
        }
        E.set(Math.sin(t * 2.3 + l.s) * 0.9, l.s + t * 0.8, Math.cos(t * 1.7 + l.s) * 1.1);
        this.leaf.setMatrixAt(i, M.compose(l.p, Q.setFromEuler(E), S.set(1.3, 1.3, 1.3)));
      });
      this.leaf.instanceMatrix.needsUpdate = true;
      (this.leaf.material as T.MeshBasicMaterial).color.setRGB(0.1, 0.062, 0.03).lerp(f, 0.35);
    }
    // ---- mist in the low ground, thinner where there is a roof or a lamp
    const wet = night && !under;
    this.mist.visible = wet;
    if (wet) {
      this.banks.forEach((b, i) => {
        const d = dist2(b.p.x, b.p.z, cam.x, cam.z);
        if (b.f < 0 || d > 34) {
          const a = Math.random() * 6.28,
            r = 11 + Math.random() * 20,
            x = cam.x + Math.sin(a) * r,
            z = cam.z + Math.cos(a) * r,
            y = W.H(x, z);
          b.p.set(x, Math.max(y, WATER), z);
          b.s = 7 + Math.random() * 8;
          b.f = this.out(x, y + 1, z) ? 0.001 : -1;
        }
        b.p.x += dt * (0.16 + 0.1 * Math.sin(b.r));
        b.p.y = damp(b.p.y, Math.max(W.H(b.p.x, b.p.z), WATER), 1, dt);
        b.f = Math.min(1, b.f + dt * 0.25);
        // it is never walked into: it opens in front of the eye
        const near = clamp((d - 6) / 6) * clamp((34 - d) / 8) * Math.max(0, b.f) * (0.7 + 0.3 * noise2(G.time * 0.2, b.r));
        const an = Math.atan2(cam.x - b.p.x, cam.z - b.p.z);
        this.mist.setMatrixAt(i, M.compose(b.p, Q.setFromEuler(E.set(0, an, 0)), S.set(near > 0.01 ? b.s : 0, 1.5, 1)));
        this.mist.setColorAt(i, C.copy(f).multiplyScalar(1.5 * near + 0.2));
      });
      this.mist.instanceMatrix.needsUpdate = true;
      this.mist.instanceColor!.needsUpdate = true;
    }
    this.glow(dt, inside, am, under);
    this.fowl(dt, inside || under, cam);
    this.patrol(dt, inside, cam);
  }
  /** moths round the three nearest lamps, and the dust of a room where the light crosses it */
  private glow(dt: number, inside: boolean, am: number, under: boolean) {
    const p = G.player.pos,
      t = G.time,
      L = G.world.lights.src.filter((s) => s.on && s.power > 2 && G.world.lanterns.includes(s) && !s.keep && dist2(s.x, s.z, p.x, p.z) < 15 && (am < 0.3 || G.stage.rain.indoors(s.x, s.y, s.z))).slice(0, 3),
      g = this.moth.geometry.attributes.position as T.BufferAttribute,
      c = this.moth.geometry.attributes.color as T.BufferAttribute;
    this.moth.visible = L.length > 0 && !under;
    if (this.moth.visible)
      for (let i = 0; i < g.count; i++) {
        const s = L[i % L.length],
          a = t * (2.1 + (i % 5) * 0.5) + i * 2.4,
          r = 0.16 + 0.16 * Math.sin(t * 1.7 + i) ** 2 + (i % 3) * 0.06;
        g.setXYZ(i, s.x + Math.sin(a) * r, s.y + 0.1 + 0.2 * Math.sin(a * 1.3 + i), s.z + Math.cos(a * 1.1) * r);
        const k = 0.5 + 0.5 * Math.sin(t * 31 + i * 5);
        c.setXYZ(i, k, k, k);
      }
    g.needsUpdate = c.needsUpdate = true;
    this.dustK = damp(this.dustK, inside ? 1 : 0, 2, dt);
    this.dust.visible = this.dustK > 0.03;
    if (!this.dust.visible) return;
    const q = this.dust.geometry.attributes.position as T.BufferAttribute,
      k = this.dust.geometry.attributes.color as T.BufferAttribute,
      turn = Math.floor(t * 60) % 4;
    for (let i = 0; i < q.count; i++) {
      // the box of them goes with him; each stays where it is until it leaves the box
      let x = q.getX(i) + dt * 0.05 * Math.sin(t * 0.3 + i),
        y = q.getY(i) + dt * 0.03 * Math.sin(t * 0.5 + i * 2),
        z = q.getZ(i) + dt * 0.05 * Math.cos(t * 0.27 + i);
      x = p.x - 3 + ((((x - p.x + 3) % 6) + 6) % 6);
      y = p.y + 0.1 + ((((y - p.y - 0.1) % 2.6) + 2.6) % 2.6);
      z = p.z - 3 + ((((z - p.z + 3) % 6) + 6) % 6);
      q.setXYZ(i, x, y, z);
      if (i % 4 === turn) {
        const l = G.world.lights.at(x, y, z) * this.dustK * (0.55 + 0.45 * Math.sin(t * 0.8 + i * 3));
        k.setXYZ(i, l, l * 0.9, l * 0.75);
      }
    }
    q.needsUpdate = k.needsUpdate = true;
  }
  /** two men and two horses, as far off as can be made out, and the light one of them carries */
  private mount() {
    const s = new T.Shape();
    // the horse, walking, nose to +x, feet at 0
    const o: [number, number][] = [
      [-0.95, 1.32], [-1.12, 1.1], [-1.2, 0.72], [-1.1, 0.7], [-1.0, 1.0], [-0.92, 0.84], [-0.98, 0.5], [-1.02, 0.04], [-0.88, 0], [-0.84, 0.46], [-0.66, 0.86], [-0.62, 0.5], [-0.74, 0.06], [-0.6, 0], [-0.5, 0.46], [-0.42, 0.84],
      [0.32, 0.8], [0.36, 0.44], [0.24, 0.05], [0.38, 0], [0.5, 0.44], [0.54, 0.82], [0.66, 0.6], [0.82, 0.4], [0.74, 0.12], [0.88, 0.08], [0.96, 0.42], [0.78, 0.7], [0.78, 1.12],
      [1.0, 1.42], [1.2, 1.5], [1.46, 1.36], [1.54, 1.46], [1.32, 1.74], [1.16, 1.86], [1.12, 1.98], [1.04, 1.86], [0.78, 1.66], [0.42, 1.4],
      // and the man on him, hat and long coat
      [0.3, 1.38], [0.28, 1.72], [0.34, 2.02], [0.2, 2.2], [0.18, 2.3], [0.42, 2.31], [0.42, 2.37], [0.2, 2.4], [0.17, 2.56], [-0.05, 2.56], [-0.08, 2.4], [-0.28, 2.36], [-0.28, 2.3], [-0.06, 2.28], [-0.08, 2.18], [-0.24, 2.0], [-0.26, 1.66], [-0.4, 1.28],
    ];
    s.moveTo(...o[0]);
    for (const q of o.slice(1)) s.lineTo(...q);
    const g = new T.ShapeGeometry(s),
      m = new T.MeshBasicMaterial({ color: 0x05060b, side: T.DoubleSide });
    for (const x of [0, -3.1]) {
      const h = new T.Mesh(g, m);
      h.position.x = x;
      this.ride.add(h);
    }
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const k = c.getContext('2d')!,
      q = k.createRadialGradient(16, 16, 0, 16, 16, 16);
    q.addColorStop(0, 'rgba(255,225,160,1)');
    q.addColorStop(0.18, 'rgba(255,150,50,.75)');
    q.addColorStop(1, 'rgba(255,90,10,0)');
    k.fillStyle = q;
    k.fillRect(0, 0, 32, 32);
    const t = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    t.scale.setScalar(1.5);
    t.position.set(0.75, 2.5, 0.1);
    this.ride.add(t);
    this.ride.visible = false;
  }
  private patrol(dt: number, no: boolean, cam: T.Vector3) {
    const R = this.ride,
      p = G.player.pos;
    if (!R.visible) {
      if (no || this.land !== 'ashcroft' || G.mode !== 'play' || G.stage.hour !== 'night' || G.pursuit.level > 3 || (this.rideT -= dt) > 0) return;
      // across what he is looking at, a long way out
      const a = G.cam.yaw,
        s = Math.random() < 0.5 ? 1 : -1,
        x = p.x + Math.sin(a) * 44 + Math.cos(a) * 30 * s,
        z = p.z + Math.cos(a) * 44 - Math.sin(a) * 30 * s;
      this.rideT = 6;
      if (Math.abs(x) > 74 || Math.abs(z) > 150) return;
      // only where there is something to see of them
      const mx = p.x + Math.sin(a) * 44,
        mz = p.z + Math.cos(a) * 44,
        sees = (ux: number, uz: number) => G.world.col.clear(cam.x, cam.y, cam.z, ux, G.world.H(ux, uz) + 1.3, uz);
      // out past the fences, never between the houses
      if (Math.abs(mx) < 38 && mz > 28 && mz < 122) return;
      if (!sees(mx, mz) && !sees((mx + x) / 2, (mz + z) / 2)) return;
      R.position.set(x, 0, z);
      R.rotation.y = Math.atan2(-Math.sin(a) * s, -Math.cos(a) * s);
      R.visible = true;
      this.rideV = 0;
      return;
    }
    this.rideV += dt;
    const yw = R.rotation.y,
      v = 1.7;
    // nose is local +x
    R.position.x += Math.cos(yw) * v * dt;
    R.position.z -= Math.sin(yw) * v * dt;
    R.position.y = G.world.H(R.position.x, R.position.z) + 0.035 * Math.abs(Math.sin(this.rideV * 3.4));
    R.children.forEach((h, i) => i < 2 && (h.rotation.z = 0.018 * Math.sin(this.rideV * 3.4 + i * 2)));
    (R.children[2] as T.Sprite).scale.setScalar(1.3 + 0.35 * noise2(G.time * 8, 3));
    // never near enough to be anything but a shape
    if (this.rideV > 38 || dist2(R.position.x, R.position.z, p.x, p.z) < 24) {
      R.visible = false;
      this.rideT = 90 + Math.random() * 90;
    }
  }
  /** roosting on the ground ahead of him. Come too near too fast and they go up, and anybody listening looks round */
  private scatter() {
    for (const b of this.birds) b.m.removeFromParent();
    this.birds = [];
    this.birdT = 18 + Math.random() * 20;
  }
  private fowl(dt: number, no: boolean, cam: T.Vector3) {
    const p = G.player,
      W = G.world;
    if (!this.birds.length) {
      if (no || G.mode !== 'play' || G.pursuit.level > 1 || (G.boss?.active ?? false)) return;
      this.birdT -= dt;
      if (this.birdT > 0) return;
      this.birdT = 4;
      const a = G.cam.yaw + (Math.random() - 0.5) * 1.1,
        r = 15 + Math.random() * 6,
        x = p.pos.x + Math.sin(a) * r,
        z = p.pos.z + Math.cos(a) * r,
        y = W.H(x, z);
      if (y < WATER + 0.1 || !W.isClear(x, z, 1) || W.col.blocked(x, z, y, 1, 2) || !this.out(x, y + 1, z)) return;
      for (let i = 0; i < 4 + Math.floor(Math.random() * 3); i++) {
        const m = new T.Mesh(this.birdGeo.clone(), this.birdMat),
          q = new T.Vector3(x + (Math.random() - 0.5) * 2.4, 0, z + (Math.random() - 0.5) * 2.4);
        q.y = W.H(q.x, q.z) + 0.07;
        m.position.copy(q);
        m.rotation.y = Math.random() * 6.28;
        m.scale.set(0.42, 1, 0.9);
        G.scene.add(m);
        this.birds.push({ m, p: q, v: new T.Vector3(), up: 0, s: Math.random() * 9 });
      }
      return;
    }
    const b0 = this.birds[0],
      d = dist2(b0.p.x, b0.p.z, p.pos.x, p.pos.z),
      near = p.speed > 4 ? 8.5 : p.crouching ? 1.8 : p.speed > 1 ? 4.6 : 2.6;
    if (!b0.up && (d < near || G.pursuit.noises.some((n) => dist2(n.x, n.z, b0.p.x, b0.p.z) < n.r * 0.5 && n.r > 12))) {
      for (const b of this.birds) {
        const a = Math.atan2(b.p.x - p.pos.x, b.p.z - p.pos.z) + (Math.random() - 0.5) * 1.3;
        b.up = 0.001 + Math.random() * 0.14;
        b.v.set(Math.sin(a) * 3.4, 3 + Math.random() * 1.6, Math.cos(a) * 3.4);
      }
      sound.play('rustle', { x: b0.p.x, y: b0.p.y + 0.5, z: b0.p.z, v: 1, r: 1.5 });
      sound.play('cloth', { x: b0.p.x, y: b0.p.y + 1, z: b0.p.z, v: 1, r: 1.7, delay: 0.12 });
      if (d < near) G.pursuit.noise(b0.p.x, b0.p.z, 13, 'bird', 'world');
    }
    let left = false;
    for (const b of this.birds) {
      if (!b.up) {
        b.m.position.y = b.p.y + 0.012 * Math.max(0, Math.sin(G.time * 2 + b.s * 3));
        left = left || d < 42;
        continue;
      }
      b.up += dt;
      b.v.y = damp(b.v.y, 1.5, 0.8, dt);
      b.v.x *= 1 + 0.5 * dt;
      b.v.z *= 1 + 0.5 * dt;
      b.p.addScaledVector(b.v, dt);
      b.m.position.copy(b.p);
      b.m.rotation.y = Math.atan2(b.v.x, b.v.z);
      b.m.scale.setScalar(1.15);
      const at = b.m.geometry.attributes.position as T.BufferAttribute,
        w = Math.sin(b.up * 30 + b.s) * 0.2;
      at.setY(2, w);
      at.setY(5, w);
      at.needsUpdate = true;
      if (b.up < 5 && P.copy(b.p).distanceTo(cam) < 60) left = true;
    }
    if (!left) {
      for (const b of this.birds) b.m.geometry.dispose();
      this.scatter();
      this.birdT = 45 + Math.random() * 60;
    }
  }
}
