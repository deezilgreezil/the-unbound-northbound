import { shaftU } from '../world/shafts';
import * as T from 'three';
import { MOON, patchFog } from './fog';
import { Post } from './post';
import { Sky } from './sky';
import { shared } from './materials';
import { inkU } from './ink';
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
  ultra: { dpr: 2, maxPx: 6.5e6, shadow: 4096, msaa: 4, bloom: true, lights: 8, dens: 1.15, view: 1.25, rain: 3000, normals: true },
} as const;
/** what the sky is doing: the story keeps four hours, and most of it happens in the first */
export const HOURS = {
  night: { moon: 0xa8c4ff, moonI: 4.2, sky: 0x7d9fdc, ground: 0x343a52, hemi: 5.0, top: 0x0f2350, cloud: [0.2, 0.36, 0.78], halo: [0.36, 0.5, 0.8], disc: 2.6, exp: 1.95, sh: [0.33, 0.42, 0.82] },
  day: { moon: 0xffe2b0, moonI: 9.5, sky: 0xa9c4dc, ground: 0x8a6f4c, hemi: 15, top: 0x2f6fa8, cloud: [0.95, 0.93, 0.86], halo: [0.75, 0.62, 0.4], disc: 5, exp: 2.1, sh: [0.44, 0.42, 0.62] },
  gold: { moon: 0xffd79a, moonI: 6.0, sky: 0xa9bcd0, ground: 0x8a6f4c, hemi: 11, top: 0x3d74a4, cloud: [0.98, 0.88, 0.74], halo: [0.85, 0.6, 0.32], disc: 4, exp: 2.0, sh: [0.44, 0.4, 0.6] },
  dusk: { moon: 0xff9a5a, moonI: 6.2, sky: 0xb08aa0, ground: 0x5a3f38, hemi: 6.0, top: 0x2c2a58, cloud: [1.0, 0.46, 0.3], halo: [1.0, 0.42, 0.16], disc: 4, exp: 1.65, sh: [0.4, 0.3, 0.58] },
  morning: { moon: 0xffd9a8, moonI: 6.6, sky: 0x9fb4c4, ground: 0x6b6252, hemi: 7.4, top: 0x6f93ad, cloud: [0.86, 0.8, 0.74], halo: [0.9, 0.7, 0.45], disc: 3, exp: 1.95, sh: [0.4, 0.42, 0.6] },
} as const;
export type Hour = keyof typeof HOURS;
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
  hour: Hour = 'night';
  /** out under the sky the night is a little easier to read than under a roof */
  lift = 1;
  setHour(h: Hour) {
    if (this.hour === h) return;
    this.hour = h;
    const q = HOURS[h],
      u = this.sky.u;
    this.moon.color.setHex(q.moon);
    this.hemi.color.setHex(q.sky);
    this.hemi.groundColor.setHex(q.ground);
    u.top.value.setHex(q.top);
    u.cloud.value.setRGB(q.cloud[0], q.cloud[1], q.cloud[2]);
    u.halo.value.setRGB(q.halo[0], q.halo[1], q.halo[2]);
    u.disc.value = q.disc;
    inkU.inkSh.value.setRGB(q.sh[0], q.sh[1], q.sh[2]);
    this.sky.stars.visible = h === 'night' || h === 'dusk';
    shaftU.tint.value.setHex(q.moon);
    shaftU.pow_.value = h === 'night' ? 0.15 : h === 'day' ? 0.3 : 0.26;
  }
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
  /** how hard the machine is finding it, 0 to 3: past the point where less sharpness helps, the finish goes, a piece at a time */
  strain = 0;
  private bad = 0;
  private even = false;
  private trim() {
    const t = TIERS[this.tier],
      m = this.strain > 0 ? Math.min(t.msaa, this.strain > 1 ? 0 : 2) : t.msaa;
    if (this.post.samples !== m) {
      this.post.samples = m;
      this.resize(true);
    }
  }
  /** another level of detail, without starting again: what was planted stays as it was planted */
  setTier(q: Tier | 'auto') {
    const n: Tier = q === 'auto' ? (isTouch ? 'medium' : 'high') : q;
    this.strain = this.bad = 0;
    this.scale = 1;
    if (n !== this.tier) {
      this.tier = n;
      const s = TIERS[n].shadow;
      this.moon.shadow.mapSize.set(s, s);
      this.moon.shadow.map?.dispose();
      this.moon.shadow.map = null as any;
    }
    this.post.samples = TIERS[n].msaa;
    this.resize(true);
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
    } else if (a > goal * 1.3 && this.scale <= 0.62 && this.strain < 3) {
      // sharpness is spent, and it is still slow. Twice running, so that one long loading frame does not cost anything
      if (++this.bad > 1) {
        this.strain++;
        this.bad = 0;
        this.hold = 10;
        this.trim();
      }
    } else if (a < goal * 0.5 && this.strain > 0 && this.scale >= 1 && !this.hold) {
      this.strain--;
      this.hold = 30;
      this.trim();
    } else if (a < goal * 0.62 && this.scale < 1 && !this.hold) {
      this.scale = Math.min(1, this.scale + 0.08);
      this.hold = 8;
      this.resize(true);
    }
  }
  /** cut straight to the fog the scene wants, as after a change of hour */
  fogNow() {
    this.fogSnap = 3;
    this.rain.u.amount.value = this.hour === 'night' ? this.rain.u.amount.value : 0;
  }
  private fogSnap = 0;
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
    const fk = this.fogSnap-- > 0 ? 1 : 1 - Math.exp(-0.8 * dt);
    this.fog.density += (this.fogTo.d - this.fog.density) * fk;
    this.fog.color.lerp(this.fogTo.c, fk);
    this.sky.u.horizon.value.copy(this.fog.color).multiplyScalar(1.05);
    this.moon.intensity = HOURS[this.hour].moonI + this.sky.u.clear.value * 0.6 + fl * 5;
    this.hemi.intensity = (HOURS[this.hour].hemi * this.lift + fl * 3) * settings.brightness;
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
    this.even = !this.even;
    if (shadows && (this.strain < 2 || this.even)) this.r.shadowMap.needsUpdate = true;
    this.post.grade.uniforms.exposure.value = HOURS[this.hour].exp * Math.pow(settings.brightness, 1.2);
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
