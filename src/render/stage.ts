import * as T from 'three';
import { MOON, patchFog } from './fog';
import { Post } from './post';
import { Sky } from './sky';
import { shared } from './materials';
import { Fx, Rain } from './fx';
import { isTouch, settings } from '../core/settings';
import { clamp, damp } from '../core/math';
patchFog();
export const TIERS = {
  low: {
    dpr: 0.75,
    maxPx: 0.75e6,
    shadow: 1024,
    msaa: 0,
    bloom: true,
    lights: 3,
    dens: 0.5,
    view: 0.72,
    rain: 900,
    normals: true,
  },
  medium: {
    dpr: 1,
    maxPx: 1.25e6,
    shadow: 1024,
    msaa: 2,
    bloom: true,
    lights: 4,
    dens: 0.75,
    view: 0.85,
    rain: 1500,
    normals: true,
  },
  high: { dpr: 1.5, maxPx: 3.2e6, shadow: 2048, msaa: 4, bloom: true, lights: 6, dens: 1, view: 1, rain: 2400, normals: true },
} as const;
export type Tier = keyof typeof TIERS;
/** renderer, sky, moon, fog and the adaptive-resolution governor */
export class Stage {
  r: T.WebGLRenderer;
  scene = new T.Scene();
  cam: T.PerspectiveCamera;
  post: Post;
  sky: Sky;
  moon: T.DirectionalLight;
  hemi: T.HemisphereLight;
  fx: Fx;
  rain: Rain;
  fog: T.FogExp2;
  tier: Tier;
  scale = 1;
  lost = false;
  fogTo = { d: 0.02, c: new T.Color(0x24303b) };
  private acc = 0;
  private n = 0;
  private hold = 0;
  ms = 16;
  w = 1;
  h = 1;
  flashT = 0;
  constructor(public canvas: HTMLCanvasElement) {
    this.tier = settings.quality === 'auto' ? (isTouch ? 'medium' : 'high') : settings.quality;
    this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = T.PCFShadowMap;
    this.r.shadowMap.autoUpdate = false;
    this.r.info.autoReset = false;
    this.r.toneMapping = T.NoToneMapping;
    this.r.outputColorSpace = T.LinearSRGBColorSpace;
    this.cam = new T.PerspectiveCamera(settings.fov, 1, 0.06, 420);
    const t = TIERS[this.tier];
    this.post = new Post(this.r);
    this.post.samples = t.msaa;
    this.fog = new T.FogExp2(0x24303b, 0.02);
    this.scene.fog = this.fog;
    this.sky = new Sky(this.scene);
    this.hemi = new T.HemisphereLight(0x6d86a4, 0x2a2824, 2.1);
    this.scene.add(this.hemi);
    this.moon = new T.DirectionalLight(0x9fb6d8, 1.5);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(t.shadow, t.shadow);
    const c = this.moon.shadow.camera,
      S = 21;
    c.left = -S;
    c.right = S;
    c.top = S;
    c.bottom = -S;
    c.near = 1;
    c.far = 90;
    this.moon.shadow.bias = -0.0007;
    this.moon.shadow.normalBias = 0.035;
    this.moon.shadow.radius = 2;
    this.scene.add(this.moon, this.moon.target);
    this.fx = new Fx(this.scene);
    this.fx.scale = this.tier === 'low' ? 0.6 : 1;
    this.rain = new Rain(this.scene, t.rain);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.resize(true);
    });
    this.resize(true);
    addEventListener('resize', () => this.resize(true));
  }
  resize(force = false) {
    const w = innerWidth,
      h = innerHeight;
    if (!force && w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    const t = TIERS[this.tier];
    let d = Math.min(devicePixelRatio || 1, t.dpr * (isTouch ? 1.35 : 1));
    d = Math.min(d, Math.sqrt(t.maxPx / (w * h))) * this.scale;
    this.r.setPixelRatio(d);
    this.r.setSize(w, h, false);
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.post.size(Math.max(2, Math.round(w * d)), Math.max(2, Math.round(h * d)));
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    (this.sky.stars.material as T.ShaderMaterial).uniforms.dpr.value = Math.max(1, d);
  }
  /** keep the frame rate honest: drop resolution first, climb back slowly */
  govern(ms: number) {
    this.ms = damp(this.ms, ms, 2, 0.05);
    if (settings.quality !== 'auto') return;
    this.acc += ms;
    this.n++;
    if (this.n < 45) return;
    const a = this.acc / this.n;
    this.acc = this.n = 0;
    const goal = isTouch ? 26 : 18;
    if (this.hold > 0) this.hold--;
    if (a > goal * 1.18 && this.scale > 0.5) {
      this.scale = Math.max(0.5, this.scale - 0.12);
      this.hold = 6;
      this.resize(true);
    } else if (a < goal * 0.62 && this.scale < 1 && !this.hold) {
      this.scale = Math.min(1, this.scale + 0.08);
      this.hold = 8;
      this.resize(true);
    }
  }
  lightning() {
    this.flashT = 0.42;
  }
  frame(dt: number, focus: T.Vector3, shadows = true) {
    shared.time.value += dt;
    if (this.flashT > 0) {
      this.flashT -= dt;
      const q = 0.42 - this.flashT;
      shared.flash.value = Math.max(0, q < 0.07 ? 1 : q < 0.13 ? 0.15 : q < 0.2 ? 0.8 : 1 - (q - 0.2) / 0.22);
    } else shared.flash.value = 0;
    const fl = shared.flash.value;
    this.fog.density = damp(this.fog.density, this.fogTo.d, 0.8, dt);
    this.fog.color.lerp(this.fogTo.c, 1 - Math.exp(-0.8 * dt));
    this.sky.u.horizon.value.copy(this.fog.color).multiplyScalar(1.05);
    this.moon.intensity = 2.9 + this.sky.u.clear.value * 0.6 + fl * 5;
    this.hemi.intensity = (4.0 + fl * 3) * settings.brightness;
    const s = 42 / this.moon.shadow.mapSize.x;
    const f = focus.clone();
    const right = new T.Vector3(0, 1, 0).cross(MOON).normalize(),
      up = MOON.clone().cross(right);
    const a = Math.round(f.dot(right) / s) * s,
      b = Math.round(f.dot(up) / s) * s,
      d = f.dot(MOON);
    f.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(MOON, d);
    this.moon.target.position.copy(f);
    this.moon.position.copy(f).addScaledVector(MOON, 45);
    this.moon.target.updateMatrixWorld();
    if (shadows) this.r.shadowMap.needsUpdate = true;
    this.post.grade.uniforms.exposure.value = 1.85 * Math.pow(settings.brightness, 1.2);
    this.post.grade.uniforms.time.value = shared.time.value;
    this.rain.u.fogDensity.value = this.fog.density;
    this.rain.update(this.cam.position);
    this.fx.update(dt, this.fog.density, new T.Color(1, 1, 1).multiplyScalar(0.55 + fl));
  }
  render() {
    if (this.lost) return;
    this.r.info.reset();
    this.post.render(this.scene, this.cam);
  }
}
export { clamp };
