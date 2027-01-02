import * as T from 'three';
import { FOG_FADE } from './fog';
import { shared } from './materials';
import { INK } from './ink';
import { Rng, clamp } from '../core/math';
const rng = new Rng(5);
/** soft sprite sheet drawn at load: smoke, spark, droplet, flake, ring, blood */
function sheet() {
  const S = 128,
    c = document.createElement('canvas');
  c.width = S * 4;
  c.height = S * 2;
  const g = c.getContext('2d')!;
  const rad = (x: number, y: number, r: number, stops: [number, number][]) => {
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    for (const [a, b] of stops) q.addColorStop(a, `rgba(255,255,255,${b})`);
    g.fillStyle = q;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const box = (i: number, j: number, f: (x: number, y: number) => void) => {
    g.save();
    g.beginPath();
    g.rect(i * S, j * S, S, S);
    g.clip();
    f(i * S + S / 2, j * S + S / 2);
    g.restore();
  };
  box(0, 0, (x, y) => {
    if (INK) {
      // a drawn puff: heaped lobes, an inked edge, shade underneath and light on top
      const L = [
        [-24, 8, 20],
        [-8, 16, 21],
        [14, 13, 22],
        [28, 2, 16],
        [-14, -10, 21],
        [8, -16, 23],
        [22, -14, 14],
        [-30, -5, 13],
      ];
      const lay = (v: number, dx: number, dy: number, dr: number) => {
        g.fillStyle = `rgb(${v},${v},${v})`;
        for (const [a, b, r] of L) {
          if (r + dr < 2) continue;
          g.beginPath();
          g.arc(x + a + dx, y + b + dy, r + dr, 0, 7);
          g.fill();
        }
      };
      lay(30, 0, 0, 2.6);
      lay(120, 0, 0, 0);
      lay(185, -2, 5, -4);
      lay(255, -4, 9, -10);
      return;
    }
    for (let i = 0; i < 26; i++) {
      const a = rng.range(0, 6.3),
        d = rng.range(0, 26);
      rad(x + Math.cos(a) * d, y + Math.sin(a) * d, rng.range(18, 34), [
        [0, 0.14],
        [1, 0],
      ]);
    }
  });
  box(1, 0, (x, y) =>
    rad(x, y, 60, [
      [0, 1],
      [0.12, 0.9],
      [0.4, 0.16],
      [1, 0],
    ]),
  );
  box(2, 0, (x, y) => {
    g.fillStyle = '#fff';
    for (let i = 0; i < 9; i++) {
      const a = rng.range(0, 6.3),
        d = rng.range(0, 30),
        r = rng.range(5, 22 - d * 0.5);
      g.beginPath();
      g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, Math.abs(r), Math.abs(r) * rng.range(0.5, 1), a, 0, 7);
      g.fill();
    }
  });
  box(3, 0, (x, y) => {
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(x - 30, y - 8);
    g.lineTo(x + 5, y - 28);
    g.lineTo(x + 32, y + 6);
    g.lineTo(x - 6, y + 24);
    g.fill();
  });
  box(0, 1, (x, y) => {
    g.strokeStyle = 'rgba(255,255,255,.7)';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(x, y, 48, 48, 0, 0, 7);
    g.stroke();
  });
  box(1, 1, (x, y) => {
    for (let i = 0; i < 16; i++) {
      const a = rng.range(-2.4, -0.7),
        d = rng.range(5, 52);
      rad(x + Math.cos(a) * d, y + 40 + Math.sin(a) * d, rng.range(3, 8), [
        [0, 0.9],
        [1, 0],
      ]);
    }
  });
  box(2, 1, (x, y) =>
    rad(x, y, 62, [
      [0, 0.85],
      [0.5, 0.4],
      [1, 0],
    ]),
  );
  // a flung splash, as a brush would throw it: ragged fingers and loose drops
  box(3, 1, (x, y) => {
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i <= 44; i++) {
      const a = (i / 44) * Math.PI * 2,
        r = i % 4 === 0 ? rng.range(26, 54) : i % 2 ? rng.range(10, 14) : rng.range(12, 20);
      g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.fill();
    for (let i = 0; i < 12; i++) {
      const a = rng.range(0, 6.283),
        d = rng.range(34, 56);
      g.beginPath();
      g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rng.range(1.5, 4.5), 0, 7);
      g.fill();
    }
  });
  const t = new T.CanvasTexture(c);
  t.flipY = false;
  return t;
}
interface P {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  s0: number;
  s1: number;
  r: number;
  g: number;
  b: number;
  a: number;
  grav: number;
  drag: number;
  rot: number;
  vr: number;
  tex: number;
  stretch: number;
}
/** pooled billboards: one draw call for smoke/dust/blood, one additive call for sparks and embers */
class Layer {
  ps: P[] = [];
  mesh: T.InstancedMesh;
  a: T.InstancedBufferAttribute;
  b: T.InstancedBufferAttribute;
  c: T.InstancedBufferAttribute;
  constructor(
    scene: T.Scene,
    public max: number,
    tex: T.Texture,
    add: boolean,
  ) {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.b = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.c = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const x of [this.a, this.b, this.c]) x.setUsage(T.DynamicDrawUsage);
    g.setAttribute('ia', this.a);
    g.setAttribute('ib', this.b);
    g.setAttribute('ic', this.c);
    g.instanceCount = 0;
    const m = new T.ShaderMaterial({
      uniforms: { t: { value: tex }, fogDensity: { value: 0.02 }, amb: { value: new T.Color(1, 1, 1) } },
      transparent: true,
      depthWrite: false,
      blending: add ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: `attribute vec4 ia,ib,ic; varying vec2 u; varying vec4 c; varying vec3 rel; void main(){ float tx=floor(ic.x); float s=sin(ic.y),k=cos(ic.y); vec2 q=position.xy; vec4 v=viewMatrix*vec4(ia.xyz,1.); vec2 o=vec2(q.x*k-q.y*s,q.x*s+q.y*k); if(ic.z>0.){ vec2 d=vec2(ic.w,ic.z); o=vec2(-d.y,d.x)*q.x*.25/length(d)+d*q.y; } v.xy+=o*(ia.w<.03?min(ia.w,-v.z*.0055):ia.w); rel=v.xyz; gl_Position=projectionMatrix*v; u=(vec2(mod(tx,4.),floor(tx/4.))+position.xy*.5+.5)*vec2(.25,.5); c=ib; }`,
      fragmentShader: `uniform sampler2D t; uniform vec3 amb; uniform float fogDensity; varying vec2 u; varying vec4 c; varying vec3 rel; ${FOG_FADE} void main(){ vec4 tt=texture2D(t,u); float ta=tt.a; ${INK && !add ? 'ta=smoothstep(.40,.60,ta)*(u.x<.25&&u.y<.5?min(1.7,.9/max(c.a,.05)):.8);' : ''} float a=ta*c.a*ubFade(rel,fogDensity)*smoothstep(${add ? '.6,1.9' : '.15,.6'},-rel.z); if(a<.004) discard; gl_FragColor=vec4(c.rgb*amb*${INK && !add ? 'mix(.25,1.,tt.r)' : '1.'},a); }`,
    });
    this.mesh = new T.Mesh(g, m) as any;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = add ? 6 : 5;
    scene.add(this.mesh);
  }
  update(dt: number, ground: (x: number, z: number) => number, onLand?: (p: P) => void) {
    const A = this.a.array as Float32Array,
      B = this.b.array as Float32Array,
      C = this.c.array as Float32Array;
    let n = 0;
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const p = this.ps[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.ps[i] = this.ps[this.ps.length - 1];
        this.ps.pop();
        continue;
      }
      p.vy -= p.grav * dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy *= k;
      p.vz *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.vr * dt;
      if (p.grav > 3 && p.vy < 0 && p.y < ground(p.x, p.z) + 0.02) {
        onLand?.(p);
        p.life = 0;
        continue;
      }
    }
    for (const p of this.ps) {
      const f = 1 - p.life / p.max,
        j = n * 4;
      A[j] = p.x;
      A[j + 1] = p.y;
      A[j + 2] = p.z;
      A[j + 3] = p.s0 + (p.s1 - p.s0) * f;
      const fade = Math.min(1, f * 8 + 0.2) * Math.min(1, (1 - f) * 2.2);
      B[j] = p.r;
      B[j + 1] = p.g;
      B[j + 2] = p.b;
      B[j + 3] = p.a * fade;
      C[j] = p.tex;
      C[j + 1] = p.rot;
      C[j + 2] = p.stretch ? p.vy * p.stretch || 0.001 : 0;
      C[j + 3] = 0;
      n++;
    }
    (this.mesh.geometry as T.InstancedBufferGeometry).instanceCount = n;
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
    this.mesh.visible = n > 0;
  }
  put(p: Partial<P>) {
    if (this.ps.length >= this.max) this.ps.shift();
    const q = {
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      max: 1,
      s0: 0.1,
      s1: 0.1,
      r: 1,
      g: 1,
      b: 1,
      a: 1,
      grav: 0,
      drag: 0.5,
      rot: rng.range(0, 6.3),
      vr: rng.range(-1, 1),
      tex: 0,
      stretch: 0,
      ...p,
    } as P;
    if (INK && !q.tex) {
      q.rot = rng.range(-0.35, 0.35);
      q.vr *= 0.15;
    }
    q.life = q.max;
    this.ps.push(q);
  }
}
export class Fx {
  soft: Layer;
  glow: Layer;
  ground: (x: number, z: number) => number = () => 0;
  scale = 1;
  decals: Decals;
  gore = true;
  constructor(public scene: T.Scene) {
    const t = sheet();
    this.soft = new Layer(scene, 420, t, false);
    this.glow = new Layer(scene, 360, t, true);
    this.decals = new Decals(scene, t);
  }
  update(dt: number, fog: number, amb: T.Color) {
    this.soft.update(dt, this.ground, (p) => {
      if (p.tex === 2 && rng.next() < 0.5) this.decals.put(p.x, p.z, rng.range(0.05, 0.13), 'blood');
    });
    this.glow.update(dt, this.ground);
    for (const l of [this.soft, this.glow]) (l.mesh.material as any).uniforms.fogDensity.value = fog;
    (this.soft.mesh.material as any).uniforms.amb.value.copy(amb);
    this.decals.update(dt);
  }
  private n(k: number) {
    return Math.max(1, Math.round(k * this.scale));
  }
  sparks(x: number, y: number, z: number, n = 14, nx = 0, ny = 0.5, nz = 0, power = 1) {
    for (let i = 0; i < this.n(n); i++) {
      const a = rng.range(0, 6.3),
        s = rng.range(0.6, 3.6) * power;
      this.glow.put({
        x,
        y,
        z,
        vx: Math.cos(a) * s * 0.6 + nx * s,
        vy: rng.range(0.4, 3) * power + ny * s * 0.5,
        vz: Math.sin(a) * s * 0.6 + nz * s,
        max: rng.range(0.25, 0.9),
        s0: rng.range(0.012, 0.026),
        s1: 0.004,
        r: 7,
        g: rng.range(2.4, 4),
        b: 0.7,
        grav: 8.5,
        drag: 1,
        tex: 1,
        stretch: 0.6,
      });
    }
    this.glow.put({ x, y, z, max: 0.08, s0: 0.15 * power, s1: 0.05, r: 2.2, g: 1.1, b: 0.4, a: 0.45, tex: 1 });
  }
  embers(x: number, y: number, z: number, r = 0.3, n = 1) {
    for (let i = 0; i < n; i++)
      this.glow.put({
        x: x + rng.range(-r, r),
        y,
        z: z + rng.range(-r, r),
        vx: rng.range(-0.3, 0.3),
        vy: rng.range(0.5, 1.7),
        vz: rng.range(-0.3, 0.3),
        max: rng.range(0.9, 2.6),
        s0: rng.range(0.005, 0.011),
        s1: 0.002,
        r: 2.6,
        g: 0.75,
        b: 0.12,
        grav: -0.3,
        drag: 0.4,
        tex: 1,
      });
  }
  smoke(
    x: number,
    y: number,
    z: number,
    o: { s?: number; a?: number; v?: number; c?: number; life?: number; dark?: boolean; soft?: boolean } = {},
  ) {
    const c = o.c ?? 0.25,
      s = o.s ?? 0.3;
    this.soft.put({
      x,
      y,
      z,
      vx: rng.range(-0.15, 0.25),
      vy: (o.v ?? 0.6) * rng.range(0.7, 1.3),
      vz: rng.range(-0.15, 0.15),
      max: (o.life ?? 2.4) * rng.range(0.7, 1.2),
      s0: s * 0.5,
      s1: s * 2.4,
      r: c,
      g: c,
      b: c * 1.06,
      a: o.a ?? 0.35,
      drag: 0.4,
      tex: o.soft ? 1 : 0,
    });
  }
  dust(x: number, y: number, z: number, n = 4, c = 0.2, s = 0.3) {
    for (let i = 0; i < this.n(n); i++)
      this.soft.put({
        x: x + rng.range(-0.2, 0.2),
        y: y + rng.range(0, 0.15),
        z: z + rng.range(-0.2, 0.2),
        vx: rng.range(-0.9, 0.9),
        vy: rng.range(0.1, 0.7),
        vz: rng.range(-0.9, 0.9),
        max: rng.range(0.5, 1.3),
        s0: s * 0.4,
        s1: s * 1.6,
        r: c,
        g: c * 0.95,
        b: c * 0.85,
        a: 0.4,
        drag: 2.4,
        tex: 0,
      });
  }
  blood(x: number, y: number, z: number, dx = 0, dz = 0, n = 10, dark = false) {
    if (!this.gore) {
      this.dust(x, y, z, 3, 0.12, 0.16);
      return;
    }
    const [r, g, b] = dark ? [0.035, 0.028, 0.02] : [0.16, 0.012, 0.012];
    for (let i = 0; i < this.n(n); i++)
      this.soft.put({
        x,
        y,
        z,
        vx: dx * rng.range(0.3, 3) + rng.range(-1, 1),
        vy: rng.range(-0.3, 2.2),
        vz: dz * rng.range(0.3, 3) + rng.range(-1, 1),
        max: rng.range(0.6, 1.1),
        s0: rng.range(0.018, 0.055),
        s1: rng.range(0.012, 0.03),
        r,
        g,
        b,
        a: 0.95,
        grav: 9,
        drag: 0.3,
        tex: 2,
      });
    this.soft.put({ x, y, z, vx: dx * 1.2, vz: dz * 1.2, max: 0.17, s0: 0.09, s1: n > 12 ? 0.34 : 0.24, r, g, b, a: 0.9, rot: rng.range(0, 6.28), tex: 7 });
  }
  splash(x: number, y: number, z: number, n = 6, s = 1) {
    for (let i = 0; i < this.n(n); i++)
      this.soft.put({
        x: x + rng.range(-0.1, 0.1),
        y,
        z: z + rng.range(-0.1, 0.1),
        vx: rng.range(-0.9, 0.9) * s,
        vy: rng.range(1, 2.6) * s,
        vz: rng.range(-0.9, 0.9) * s,
        max: 0.6,
        s0: 0.03 * s,
        s1: 0.05 * s,
        r: 0.32,
        g: 0.38,
        b: 0.42,
        a: 0.6,
        grav: 9,
        tex: 1,
      });
  }
  muzzle(x: number, y: number, z: number, dx: number, dy: number, dz: number, big = 1) {
    for (let i = 0; i < 5; i++) {
      const t = i * 0.07 * big;
      this.glow.put({
        x: x + dx * t,
        y: y + dy * t,
        z: z + dz * t,
        vx: dx,
        vy: dy,
        vz: dz,
        max: 0.07 + i * 0.012,
        s0: 0.16 * big * (1 - i * 0.12),
        s1: 0.05,
        r: 9,
        g: 5,
        b: 1.6,
        a: 0.9,
        tex: 1,
      });
    }
    this.sparks(x, y, z, 6, dx * 2, dy * 2, dz * 2, 1.1);
    /* black powder: a lot of slow white smoke */ for (let i = 0; i < this.n(8 * big); i++) {
      const s = rng.range(0.3, 2.4);
      this.soft.put({
        x: x + dx * 0.15,
        y: y + dy * 0.15,
        z: z + dz * 0.15,
        vx: dx * s + rng.range(-0.3, 0.3),
        vy: dy * s + rng.range(0, 0.4),
        vz: dz * s + rng.range(-0.3, 0.3),
        max: rng.range(1.2, 2.8),
        s0: 0.09 * big,
        s1: rng.range(0.4, 0.85) * big,
        r: 0.42,
        g: 0.44,
        b: 0.47,
        a: 0.34,
        drag: 2.6,
        tex: 0,
      });
    }
  }
  splinters(x: number, y: number, z: number, n = 8, c = [0.2, 0.14, 0.09]) {
    for (let i = 0; i < this.n(n); i++)
      this.soft.put({
        x,
        y,
        z,
        vx: rng.range(-2.4, 2.4),
        vy: rng.range(0.3, 3.2),
        vz: rng.range(-2.4, 2.4),
        max: rng.range(0.6, 1.2),
        s0: rng.range(0.02, 0.06),
        s1: 0.02,
        r: c[0],
        g: c[1],
        b: c[2],
        a: 1,
        grav: 9,
        vr: rng.range(-12, 12),
        tex: 3,
      });
    this.dust(x, y, z, 3);
  }
}
/** ground marks: blood, scorch, footprints. Footprints are also gameplay data, see pursuit.ts */
export class Decals {
  mesh: T.InstancedMesh;
  i = 0;
  n = 220;
  age = new Float32Array(this.n);
  col: T.InstancedBufferAttribute;
  m = new T.Matrix4();
  hf: (x: number, z: number) => number = () => 0;
  dirty = false;
  constructor(scene: T.Scene, t: T.Texture) {
    const g = new T.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    this.col = new T.InstancedBufferAttribute(new Float32Array(this.n * 4), 4);
    g.setAttribute('ic', this.col);
    const mat = new T.ShaderMaterial({
      uniforms: { t: { value: t }, fogDensity: { value: 0.02 } },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      vertexShader: `attribute vec4 ic; varying vec2 u; varying vec4 c; varying vec3 rel; void main(){ float k=floor(ic.w); u=(vec2(mod(k,4.),floor(k/4.))+uv)*vec2(.25,.5); c=vec4(ic.rgb,fract(ic.w)); vec4 v=viewMatrix*instanceMatrix*vec4(position,1.); rel=v.xyz; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `uniform sampler2D t; varying vec2 u; varying vec4 c; varying vec3 rel; void main(){ float ta=texture2D(t,u).a; ${INK ? 'ta=smoothstep(.36,.42,ta)*.8;' : ''} float a=ta*c.a*exp(-length(rel)*.05); if(a<.01)discard; gl_FragColor=vec4(c.rgb,a); }`,
    });
    this.mesh = new T.InstancedMesh(g, mat, this.n);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    for (let i = 0; i < this.n; i++) this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
    scene.add(this.mesh);
  }
  wipe() {
    for (let i = 0; i < this.n; i++) this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  put(x: number, z: number, s: number, kind: 'blood' | 'scorch' | 'print' | 'pool', yaw = Math.random() * 6.3, y?: number) {
    const i = this.i++ % this.n;
    const h = this.hf,
      y0 = y ?? h(x, z);
    const nx = y === undefined ? h(x - 0.2, z) - h(x + 0.2, z) : 0,
      nz = y === undefined ? h(x, z - 0.2) - h(x, z + 0.2) : 0;
    const N = new T.Vector3(nx, 0.4, nz).normalize();
    const q = new T.Quaternion()
      .setFromUnitVectors(new T.Vector3(0, 1, 0), N)
      .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw));
    const sc = kind === 'print' ? new T.Vector3(s * 0.45, 1, s * 1.1) : new T.Vector3(s * 2.4, 1, s * 2.4);
    this.m.compose(new T.Vector3(x, y0 + 0.012, z), q, sc);
    this.mesh.setMatrixAt(i, this.m);
    const c =
      kind === 'blood' || kind === 'pool'
        ? [0.045, 0.004, 0.004]
        : kind === 'scorch'
          ? [0.006, 0.005, 0.005]
          : [0.012, 0.01, 0.008];
    this.col.setXYZW(i, c[0], c[1], c[2], (kind === 'print' ? 6 : kind === 'scorch' ? 6 : 2) + (kind === 'print' ? 0.6 : 0.9));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.col.needsUpdate = true;
    return i;
  }
  update(_dt: number) {}
}
/** GPU rain that wraps around the camera and stays out of registered interiors */
export class Rain {
  mesh: T.Mesh;
  u = {
    time: shared.time,
    cam: { value: new T.Vector3() },
    amount: { value: 1 },
    boxes: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, -1, -1)) },
    tops: { value: [0, 0, 0, 0] },
    fogDensity: { value: 0.02 },
    flash: shared.flash,
  };
  rooms: { x: number; z: number; hx: number; hz: number; top: number }[] = [];
  constructor(scene: T.Scene, n = 2200) {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const o = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) o[i] = rng.next();
    g.setAttribute('o', new T.InstancedBufferAttribute(o, 4));
    g.instanceCount = n;
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        vertexShader: `attribute vec4 o; uniform vec3 cam; uniform float time,amount; uniform vec4 boxes[4]; uniform float tops[4]; varying float a; varying float y; void main(){ vec3 S=vec3(26.,15.,26.); vec3 v=vec3(1.1,-(10.5+o.w*3.),.6); vec3 p=vec3(o.x,o.y,o.z)*S+v*time; p=mod(p-cam+S*.5,S)-S*.5+cam; a=o.w<amount?1.:0.; for(int i=0;i<4;i++){ vec2 q=abs(p.xz-boxes[i].xy)-boxes[i].zw; if(max(q.x,q.y)<0.&&p.y<tops[i]) a=0.; } float len=.34+.2*o.w; vec3 dir=normalize(v); vec3 side=normalize(cross(dir,p-cam)); vec3 w=p+side*position.x*(.0022+.0007*length(p-cam))-dir*position.y*len; y=position.y; float d=length(p-cam); a*=smoothstep(1.,3.2,d)*smoothstep(13.,7.,d); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
        fragmentShader: `varying float a,y; uniform float flash; void main(){ gl_FragColor=vec4(vec3(.36,.44,.55)*(.30+flash*1.2)*a*(1.-abs(y-.5)*1.6),1.); }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    scene.add(this.mesh);
  }
  update(cam: T.Vector3) {
    this.u.cam.value.copy(cam);
    const near = this.rooms
      .slice()
      .sort(
        (a, b) =>
          Math.max(Math.abs(a.x - cam.x) - a.hx, Math.abs(a.z - cam.z) - a.hz) -
          Math.max(Math.abs(b.x - cam.x) - b.hx, Math.abs(b.z - cam.z) - b.hz),
      )
      .slice(0, 4);
    near.forEach((r, i) => {
      this.u.boxes.value[i].set(r.x, r.z, r.hx, r.hz);
      this.u.tops.value[i] = r.top;
    });
    this.mesh.visible = this.u.amount.value > 0.01;
  }
  indoors(x: number, y: number, z: number) {
    return this.rooms.some((r) => Math.abs(x - r.x) < r.hx && Math.abs(z - r.z) < r.hz && y < r.top);
  }
}
/** shader flames on crossed, camera-facing cards */
export class Fires {
  geo: T.BufferGeometry;
  mat: T.ShaderMaterial;
  list: { m: T.Mesh; k: number }[] = [];
  constructor(public scene: T.Scene) {
    const g = new T.PlaneGeometry(1, 1);
    g.translate(0, 0.5, 0);
    this.geo = g;
    this.mat = new T.ShaderMaterial({
      uniforms: { time: shared.time, seed: { value: 0 }, k: { value: 1 }, fogDensity: { value: 0.02 } },
      transparent: true,
      depthWrite: false,
      blending: INK ? T.NormalBlending : T.AdditiveBlending,
      side: T.DoubleSide,
      vertexShader: `varying vec2 u; varying vec3 rel; varying float sd; void main(){ u=uv; vec4 c=modelMatrix*vec4(0.,0.,0.,1.); sd=c.x*3.1+c.z*1.7; vec3 s=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),1.); vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vec4 v=viewMatrix*vec4(c.xyz+r*position.x*s.x+vec3(0.,position.y*s.y,0.),1.); rel=v.xyz; gl_Position=projectionMatrix*v; }`,
      fragmentShader: `varying vec2 u; varying vec3 rel; varying float sd; uniform float time,k,fogDensity; ${FOG_FADE} float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ vec2 p=u; p.x-=.5; float t=time*1.7+sd; p.x+=(n(vec2(p.y*3.-t*1.6,sd))-.5)*.34*p.y; float w=.42*(1.-p.y)*(1.-pow(1.-min(1.,p.y*5.),3.)*.5); float ns=n(vec2(p.x*7.+sd,p.y*4.5-t*2.6))*.6+n(vec2(p.x*15.,p.y*9.-t*4.))*.4; float f=smoothstep(0.,.32,w-abs(p.x)+(ns-.55)*.42*(.35+p.y)); f*=smoothstep(1.,.45,p.y+ns*.25); vec3 c=mix(vec3(2.6,.42,.03),vec3(6.,3.6,1.15),smoothstep(.25,1.,f*(1.25-p.y))); ${INK ? 'float e=max(fwidth(f),.03); float o=smoothstep(.16-e,.16+e,f); c=mix(vec3(.95,.13,.02),vec3(2.0,.62,.07),smoothstep(.45-e,.45+e,f)); c=mix(c,vec3(3.4,2.3,.85),smoothstep(.80-e,.80+e,f*(1.2-p.y*.8))); f=o;' : ''} gl_FragColor=vec4(c*f*k*ubFade(rel,fogDensity),${INK ? 'f*k' : '1.'}); }`,
    });
  }
  add(x: number, y: number, z: number, w: number, h: number) {
    const m = new T.Mesh(this.geo, this.mat);
    m.position.set(x, y, z);
    m.scale.set(w, h, 1);
    m.renderOrder = 4;
    this.scene.add(m);
    this.all.push(m);
    return m;
  }
  private all: T.Mesh[] = [];
  clear() {
    for (const m of this.all) m.removeFromParent();
    this.all = [];
    this.list = [];
  }
  update(fog: number) {
    this.mat.uniforms.fogDensity.value = fog;
  }
}
