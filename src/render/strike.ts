import * as T from 'three';
import { FOG_FADE } from './fog';
import { INK } from './ink';
/** The marks a fight leaves in the air: the arc of a swung weapon, the glint that warns of a blow, and a length of chain. */
const N = 18;
export class Trail {
  mesh: T.Mesh;
  private p: Float32Array;
  private k: Float32Array;
  private pts: { a: T.Vector3; b: T.Vector3; t: number }[] = [];
  on = false;
  mat: T.ShaderMaterial;
  constructor(scene: T.Scene) {
    const g = new T.BufferGeometry();
    this.p = new Float32Array(N * 2 * 3);
    this.k = new Float32Array(N * 2 * 2);
    g.setAttribute('position', new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('uv', new T.BufferAttribute(this.k, 2).setUsage(T.DynamicDrawUsage));
    const ix: number[] = [];
    for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(ix);
    this.mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { c: { value: new T.Color(0.62, 0.6, 0.55) }, ink: { value: INK ? 1 : 0 } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec2 u; uniform vec3 c; uniform float ink; void main(){ float a=u.x*u.x*smoothstep(0.,.75,u.y); if(ink>.5){ float s=step(.42,u.x*(.55+.6*u.y)+.10*sin(u.y*31.)); gl_FragColor=vec4(c*(1.+.6*step(.86,u.y)),s*.92); } else gl_FragColor=vec4(c,a*.42); if(gl_FragColor.a<.01) discard; }',
    });
    this.mesh = new T.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  add(a: T.Vector3, b: T.Vector3, t: number) {
    this.pts.unshift({ a: a.clone(), b: b.clone(), t });
    if (this.pts.length > N) this.pts.pop();
  }
  update(now: number, life = 0.13) {
    this.pts = this.pts.filter((q) => now - q.t < life);
    const n = this.pts.length;
    this.mesh.visible = n > 1;
    if (n < 2) return;
    for (let i = 0; i < N; i++) {
      const q = this.pts[Math.min(i, n - 1)],
        j = i * 6;
      this.p[j] = q.a.x;
      this.p[j + 1] = q.a.y;
      this.p[j + 2] = q.a.z;
      this.p[j + 3] = q.b.x;
      this.p[j + 4] = q.b.y;
      this.p[j + 5] = q.b.z;
      const k = i < n ? Math.max(0, 1 - (now - q.t) / life) : 0;
      this.k.set([k, 0, k, 1], i * 4);
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.uv.needsUpdate = true;
  }
  clear() {
    this.pts.length = 0;
    this.mesh.visible = false;
  }
}
/** a four-pointed flash at the weapon as it goes up: pale can be turned aside, red cannot */
export class Glints {
  private s: { m: T.Sprite; t: number; max: number; f: (() => T.Vector3 | null) | null; k: number }[] = [];
  constructor(scene: T.Scene) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 5 : 31,
        a = (i / 8) * Math.PI * 2;
      g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    }
    g.fill();
    const tx = new T.CanvasTexture(c);
    for (let i = 0; i < 6; i++) {
      const m = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, fog: false }));
      m.visible = false;
      m.renderOrder = 9;
      scene.add(m);
      this.s.push({ m, t: 0, max: 1, f: null, k: 1 });
    }
  }
  put(f: () => T.Vector3 | null, red: boolean, k = 1, max = 0.34) {
    const q = this.s.find((x) => x.t <= 0) || this.s[0];
    q.f = f;
    q.t = q.max = max;
    q.k = k;
    q.m.material.color.setRGB(red ? 3.2 : 3, red ? 0.28 : 2.6, red ? 0.12 : 1.9);
  }
  update(dt: number) {
    for (const q of this.s) {
      q.t -= dt;
      const p = q.t > 0 ? q.f?.() : null;
      q.m.visible = !!p;
      if (!p) continue;
      q.m.position.copy(p);
      const f = 1 - q.t / q.max;
      q.m.scale.setScalar(q.k * (0.15 + 0.75 * Math.sin(Math.min(1, f * 1.15) * Math.PI)));
      q.m.material.rotation = 0.35 + f * 0.7;
    }
  }
}
/** links strung between two hands, hanging or taut */
export class ChainLine {
  mesh: T.InstancedMesh;
  scale = 1;
  constructor(
    scene: T.Object3D,
    mat: T.Material,
    public n = 22,
  ) {
    const g = new T.TorusGeometry(0.019, 0.0052, 5, 8);
    g.scale(1.45, 1, 1);
    this.mesh = new T.InstancedMesh(g, mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.castShadow = true;
    scene.add(this.mesh);
  }
  /** a and b are the hands; `via` is what the chain is pulled against */
  set(a: T.Vector3, b: T.Vector3, via: T.Vector3 | null, sag = 0.2) {
    this.mesh.visible = true;
    const q = new T.Quaternion(),
      m = new T.Matrix4(),
      x = new T.Vector3(1, 0, 0),
      s = new T.Vector3(this.scale, this.scale, this.scale);
    const c = via ? via.clone().multiplyScalar(2).addScaledVector(a, -0.5).addScaledVector(b, -0.5) : a.clone().lerp(b, 0.5).add(new T.Vector3(0, -sag * 2, 0));
    const at = (t: number) =>
      a.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(c, 2 * t * (1 - t)).addScaledVector(b, t * t);
    for (let i = 0; i < this.n; i++) {
      const t = (i + 0.5) / this.n,
        p = at(t),
        d = at(Math.min(1, t + 0.02)).sub(at(Math.max(0, t - 0.02))).normalize();
      q.setFromUnitVectors(x, d).multiply(new T.Quaternion().setFromAxisAngle(x, (i % 2) * 1.57));
      m.compose(p, q, s);
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  hide() {
    this.mesh.visible = false;
  }
}
void FOG_FADE;
