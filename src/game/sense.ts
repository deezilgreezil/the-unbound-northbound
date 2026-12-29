import * as T from 'three';
import { G } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import { clamp, damp, dist2 } from '../core/math';
import { settings } from '../core/settings';
import { RANK, type Alert } from './pursuit';
import type { Character } from '../actors/character';
/** how far off he can feel them */
export const REACH = 24;
const N = 34,
  SEG = 9;
const V = new T.Vector3(),
  W = new T.Vector3();
/** a figure seen through whatever stands in the way of it */
const seen = new T.MeshBasicMaterial({
  color: 0xff6a22,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  depthFunc: T.GreaterDepth,
  fog: false,
  blending: T.AdditiveBlending,
});
export interface Echo {
  id: string;
  x: number;
  y: number;
  z: number;
  who: string;
  t: string;
  r?: number;
  when?: () => boolean;
}
/** AWARENESS. What the Root left in him lets him feel the others through walls, and catch a little of what they were. It costs: the longer he listens, the more of him listens back. */
export class Sense {
  /** listening */
  on = false;
  /** how far in, for the picture and the sound */
  k = 0;
  /** what it has of him, 0 to 100 */
  root = 0;
  /** seconds left of being held */
  grip = 0;
  private rest = 0;
  private beat = 0;
  /** where it pulls him while it has him */
  pull: { x: number; z: number } | null = null;
  /** who the threads run to, when they run to somebody */
  hub: (() => T.Vector3 | null) | null = null;
  /** the one among them that matters, when there is one */
  mark: (() => T.Vector3 | null) | null = null;
  /** figures who are part of it and are neither foes nor hidden */
  kin: () => { ch: Character; pos: T.Vector3 }[] = () => [];
  /** things that can be heard while he listens */
  echoes: Echo[] = [];
  heard = new Set<string>();
  /** how fast it takes hold here */
  rate = 1;
  private ghosts = new WeakMap<Character, T.Object3D[]>();
  private lit = new Set<Character>();
  private lines: T.LineSegments;
  private motes: T.Points;
  private lp: Float32Array;
  constructor() {
    const g = new T.BufferGeometry();
    this.lp = new Float32Array(N * SEG * 2 * 3);
    g.setAttribute('position', new T.BufferAttribute(this.lp, 3).setUsage(T.DynamicDrawUsage));
    const u = new Float32Array(N * SEG * 2);
    for (let i = 0; i < N; i++)
      for (let j = 0; j < SEG; j++) {
        u[(i * SEG + j) * 2] = i + j / SEG;
        u[(i * SEG + j) * 2 + 1] = i + (j + 1) / SEG;
      }
    g.setAttribute('u', new T.BufferAttribute(u, 1));
    this.lines = new T.LineSegments(
      g,
      new T.ShaderMaterial({
        uniforms: { t: { value: 0 }, k: { value: 0 } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `attribute float u; varying float a; void main(){ a=u; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform float t,k; varying float a; void main(){ float f=fract(a),p=pow(.5+.5*sin((f*1.6-t*.9+floor(a)*.37)*6.283),6.); gl_FragColor=vec4(vec3(1.,.42,.14)*(.35+1.8*p)*k*sin(f*3.1416+.25),1.); }`,
      }),
    );
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 21;
    this.lines.visible = false;
    const q = new T.BufferGeometry();
    q.setAttribute('position', new T.BufferAttribute(new Float32Array(24 * 3), 3).setUsage(T.DynamicDrawUsage));
    const z = new Float32Array(24).fill(1);
    q.setAttribute('z', new T.BufferAttribute(z, 1));
    this.motes = new T.Points(
      q,
      new T.ShaderMaterial({
        uniforms: { t: { value: 0 }, k: { value: 0 } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `attribute float z; uniform float t; varying float a; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; a=.65+.35*sin(t*2.6+position.x*3.); gl_PointSize=clamp(420./max(.6,-v.z),14.,150.)*z; }`,
        fragmentShader: `uniform float k; varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; float s=exp(-r*r*9.)+.35*smoothstep(.12,.0,abs(r-.62*a)); gl_FragColor=vec4(vec3(.72,.86,1.)*s*k*a,1.); }`,
      }),
    );
    this.motes.frustumCulled = false;
    this.motes.renderOrder = 22;
    this.motes.visible = false;
    G.scene.add(this.lines, this.motes);
  }
  get has() {
    return G.inv?.s.up.includes('aware');
  }
  get can() {
    return this.has && this.grip <= 0 && this.rest <= 0 && G.player.alive;
  }
  reset() {
    this.on = false;
    this.k = this.root = this.grip = this.rest = 0;
    this.pull = null;
    this.hub = null;
    this.mark = null;
    this.kin = () => [];
    this.echoes = [];
    this.heard.clear();
    this.rate = 1;
    this.brkT = 0;
    this.bossT = -99;
    this.show(0);
  }
  toggle(v = !this.on) {
    if (v === this.on || (v && !this.can)) {
      if (v && this.has) sound.play('heart', { v: 0.7 });
      return;
    }
    this.on = v;
    if (v) sound.play('heart', { v: 1 });
    bus.emit('sense', v);
  }
  /** something forces it further in than he meant to go */
  press(n: number) {
    this.root = clamp(this.root + n, 0, 100);
  }
  /** it has him; for a moment his feet are not his own */
  take(t = 2.4, to: { x: number; z: number } | null = null) {
    if (this.grip > 0) return;
    this.on = false;
    this.grip = t;
    this.pull = to;
    sound.play('choir', { v: 1 });
    G.cam.shake(0.5);
    G.input.clear?.();
    bus.emit('gripped', this);
  }
  private brkT = 0;
  /** those near enough, and held tight enough, to be shaken loose */
  linked(): any[] {
    if (!this.on || this.k < 0.4 || this.brkT > 0 || !G.inv.s.up.includes('disrupt')) return [];
    const p = G.player.pos,
      L: any[] = G.enemies.filter(
        (e: any) => e.alive && e.dark && !e.kneeling && !e.called && !e.hiddenFoe && e.act !== 'held' && RANK[(e as any).alert as Alert] >= 4 && dist2(e.pos.x, e.pos.z, p.x, p.z) < 8 && Math.abs(e.pos.y - p.y) < 2.4,
      );
    const b = G.boss as any;
    if (b?.active && b.alive && !b.kneeling && b.broken && G.time - this.bossT > 24 && dist2(b.pos.x, b.pos.z, p.x, p.z) < 9) L.push(b);
    return L;
  }
  private bossT = -99;
  /** DISRUPTION. It is not one thing holding them, it is all of them holding on to each other. He finds the link and hits it */
  disrupt() {
    const L = this.linked();
    if (!L.length) return;
    this.brkT = 5;
    this.on = false;
    sound.play('choir', { v: 1, r: 1.5 });
    sound.play('anvil', { v: 0.9, r: 0.7 });
    sound.play('heart', { v: 1 });
    G.cam.shake(0.5);
    G.hitstop = Math.max(G.hitstop, 0.1);
    for (const e of L) {
      const c = e.chest(V);
      G.stage.fx.sparks(c.x, c.y, c.z, 34, 0, 1, 0, 1.8);
      if (e.isBoss) {
        this.bossT = G.time;
        e.broken();
        continue;
      }
      e.canKneel = true;
      e.kneel(4.4);
      e.vel.set(0, 0, 0);
    }
    this.root = clamp(this.root + 34, 0, 100);
    bus.emit('sense', false);
    bus.emit('disrupted', L);
  }
  /** LIBERATION. Somebody on their knees, with nothing holding them for the moment, near enough to be spoken to */
  callable(): any {
    if (!G.inv.s.up.includes('liberate')) return null;
    const p = G.player.pos;
    let b: any = null,
      bd = 2.5;
    for (const e of G.enemies as any[]) {
      if (!e.alive || !e.kneeling || !e.dark || !e.nm || e.isBoss || e.act === 'taken' || e.act === 'held') continue;
      const d = dist2(e.pos.x, e.pos.z, p.x, p.z);
      if (d < bd && Math.abs(e.pos.y - p.y) < 1.6) ((bd = d), (b = e));
    }
    return b;
  }
  liberate(e: any) {
    if (!e?.alive) return;
    e.loosen();
    this.root = clamp(this.root - 22, 0, 100);
    sound.play('choir', { v: 0.7, r: 1.7 });
    sound.play('chain', { x: e.pos.x, y: 1, z: e.pos.z, v: 0.7, r: 1.4 });
    G.stage.fx.embers(e.pos.x, e.pos.y + 1, e.pos.z, 0.6, 16);
  }
  /** which way his legs go when they are not altogether his */
  bend(x: number, z: number, mag: number): [number, number, number] {
    if (this.grip <= 0) return [x, z, mag];
    const p = G.player.pos;
    let px = Math.sin(G.time * 1.3),
      pz = Math.cos(G.time * 1.1);
    if (this.pull) {
      const dx = this.pull.x - p.x,
        dz = this.pull.z - p.z,
        d = Math.hypot(dx, dz) || 1;
      px = d > 1.6 ? dx / d : 0;
      pz = d > 1.6 ? dz / d : 0;
    }
    const nx = px * 0.75 + x * mag * 0.5,
      nz = pz * 0.75 + z * mag * 0.5,
      l = Math.hypot(nx, nz);
    return l < 0.05 ? [x, z, 0] : [nx / l, nz / l, Math.min(0.5, l)];
  }
  update(dt: number) {
    const H = this.has;
    this.rest -= dt;
    this.brkT -= dt;
    if (H && G.mode === 'play' && G.input.hit.has('sense') && !G.player.fin) this.toggle();
    if (this.on && (G.mode !== 'play' || !H || !G.player.alive)) this.on = false;
    const easy = settings.difficulty === 'story' ? 0.6 : settings.difficulty === 'harrowing' ? 1.25 : 1;
    if (G.mode === 'play') {
      if (this.on) this.root += dt * 8.5 * this.rate * easy * (G.inv.up('n21') ? 0.5 : 1);
      else if (this.grip <= 0) this.root -= dt * 5.5;
      this.root = clamp(this.root, 0, 100);
      if (this.root >= 100 && this.grip <= 0) {
        this.take(2.4);
        this.root = 99;
      }
      if (this.grip > 0) {
        this.grip -= dt;
        this.root = Math.max(45, this.root - dt * 22);
        if (this.grip <= 0) {
          this.rest = 2.5;
          this.pull = null;
          bus.emit('loosed', this);
        }
      }
    }
    this.k = damp(this.k, this.on ? 1 : this.grip > 0 ? 0.8 : 0, this.on ? 6 : 4, dt);
    // his heart, louder the more of him it has
    this.beat -= dt * (0.7 + this.root * 0.011);
    if (H && this.root > 30 && this.beat < 0 && G.mode === 'play') {
      this.beat = 1;
      sound.play('heart', { v: 0.25 + this.root * 0.0065 });
    }
    sound.loop('sense', 'L_sense', G.mode === 'play' || G.mode === 'cine' ? Math.round(this.k * 90 + this.root * 0.25) / 100 : 0);
    if (this.on && this.k > 0.55)
      for (const e of this.echoes)
        if (!this.heard.has(e.id) && (!e.when || e.when()) && dist2(e.x, e.z, G.player.pos.x, G.player.pos.z) < (e.r ?? 2.6)) {
          this.heard.add(e.id);
          bus.emit('echo', e);
          break;
        }
    this.show(dt);
  }
  private folk() {
    const L: { ch: Character; pos: T.Vector3 }[] = [];
    for (const e of G.enemies) if (e.alive && e.dark) L.push(e as any);
    for (const n of this.kin()) L.push(n);
    return L;
  }
  private show(dt: number) {
    const v = this.k > 0.02;
    seen.opacity = this.k * 0.62;
    G.stage.post.grade.uniforms.sense.value = this.k;
    G.stage.post.grade.uniforms.root.value = this.has ? clamp(this.root / 100) : 0;
    this.lines.visible = this.motes.visible = v;
    if (!v) {
      if (this.lit.size) {
        for (const c of this.lit) for (const o of this.ghosts.get(c) || []) o.visible = false;
        this.lit.clear();
      }
      return;
    }
    const p = G.player.pos,
      L = this.folk().filter((q) => dist2(q.pos.x, q.pos.z, p.x, p.z) < REACH);
    for (const q of L) {
      let g = this.ghosts.get(q.ch);
      if (!g) {
        g = [];
        const S: any[] = [];
        q.ch.body.traverse((o: any) => o.isSkinnedMesh && !o.userData.hull && !o.userData.ghost && S.push(o));
        for (const o of S) {
          const m = new T.SkinnedMesh(o.geometry.userData.light || o.geometry, seen);
          m.bind(o.skeleton, o.bindMatrix);
          m.position.copy(o.position);
          m.quaternion.copy(o.quaternion);
          m.scale.copy(o.scale);
          m.frustumCulled = false;
          m.renderOrder = 20;
          m.userData.hull = m.userData.ghost = true;
          m.raycast = () => {};
          o.parent.add(m);
          g.push(m);
        }
        this.ghosts.set(q.ch, g);
      }
      if (!this.lit.has(q.ch)) {
        this.lit.add(q.ch);
        for (const o of g) o.visible = true;
      }
    }
    // threads: to whoever holds them, or each to the next
    const h = this.hub?.() || null,
      P = this.lp;
    let n = 0;
    const run = (a: T.Vector3, b: T.Vector3) => {
      if (n >= N) return;
      const d = a.distanceTo(b),
        sag = Math.min(1.1, d * 0.12);
      for (let j = 0; j <= SEG; j++) {
        const t = j / SEG,
          x = a.x + (b.x - a.x) * t + Math.sin(t * 9 + n) * 0.07 * Math.sin(t * 3.14),
          y = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag,
          z = a.z + (b.z - a.z) * t + Math.cos(t * 8 + n * 2) * 0.07 * Math.sin(t * 3.14);
        const i = (n * SEG + j) * 6;
        if (j < SEG) ((P[i] = x), (P[i + 1] = y), (P[i + 2] = z));
        if (j) ((P[i - 3] = x), (P[i - 2] = y), (P[i - 1] = z));
      }
      n++;
    };
    const at = (q: { ch: Character }, o: T.Vector3) => q.ch.bonePos('spine_003', o);
    if (h) for (const q of L) run(at(q, V), h);
    else for (let i = 1; i < L.length; i++) run(at(L[i - 1], V), at(L[i], W));
    const one = this.mark?.() || null;
    if (one && h) for (let i = 0; i < 4; i++) run(one, h);
    P.fill(0, n * SEG * 6);
    this.lines.geometry.attributes.position.needsUpdate = true;
    const M = this.motes.geometry.attributes.position as T.BufferAttribute;
    let i = 0;
    const Z = this.motes.geometry.attributes.z as T.BufferAttribute;
    if (Z.getX(0) !== (one ? 2.6 : 1)) {
      for (let k = 0; k < 3; k++) Z.setX(k, one ? 2.6 - k * 0.6 : 1);
      Z.needsUpdate = true;
    }
    if (one) for (; i < 3; i++) M.setXYZ(i, one.x, one.y + i * 0.02, one.z);
    for (const e of this.echoes)
      if (i < 24 && !this.heard.has(e.id) && (!e.when || e.when()) && dist2(e.x, e.z, p.x, p.z) < REACH)
        M.setXYZ(i++, e.x, e.y, e.z);
    for (; i < 24; i++) M.setXYZ(i, 0, -99, 0);
    M.needsUpdate = true;
    for (const o of [this.lines, this.motes]) {
      const u = (o.material as T.ShaderMaterial).uniforms;
      u.t.value += dt;
      u.k.value = this.k;
    }
  }
}
