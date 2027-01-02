import { shafts } from './shafts';
import { ruts } from './ruts';
import { INK, inkify } from '../render/ink';
import * as T from 'three';
import { Builder, type Opening } from './builder';
import { Collision, type Col } from './collision';
import { Nav } from './nav';
import { HeightCache, WATER, landNow, buildTerrain, surfaceAt, useLand, type Land } from './terrain';
import { Plants } from './plants';
import { wetMud } from './mud';
import { Lights, type Src } from '../render/lights';
import { Fires, type Fx, type Rain } from '../render/fx';
import { shared, type Mats } from '../render/materials';
import { damp } from '../core/math';
import { bus } from '../core/events';
export interface Atlas {
  mat: T.Material;
  geo: Record<string, T.BufferGeometry>;
}
export type Atlases = { props: Atlas; tools: Atlas; guns: Atlas; works: Atlas };
export interface Door {
  g: T.Group;
  col: Col;
  open: boolean;
  a: number;
  to: number;
  max: number;
  x: number;
  z: number;
  w: number;
  locked: string;
  yaw: number;
  nav: () => void;
}
export interface Pick {
  m: T.Object3D;
  x: number;
  y: number;
  z: number;
  t: number;
}
/** Owns everything standing still: geometry, colliders, navigation, doors, fires and lights. */
/** windows let the light in */
export class World {
  group = new T.Group();
  col = new Collision();
  nav!: Nav;
  b: Builder;
  lights: Lights;
  fires: Fires;
  doors: Door[] = [];
  clears: { x: number; z: number; hx: number; hz: number }[] = [];
  inst = new Map<string, { a: Atlas; name: string; m: T.Matrix4[] }>();
  plants!: Plants;
  hc: HeightCache;
  water!: T.Mesh;
  burn: { x: number; y: number; z: number; r: number; k: number; src?: Src }[] = [];
  ref: Record<string, any> = {};
  torches: { set: (v: boolean) => void }[] = [];
  lanterns: Src[] = [];
  /** by day the torches are out and only the forge burns */
  daylight(v: boolean) {
    for (const t of this.torches) t.set(!v);
    for (const s of this.lanterns) s.on = !v && !(s as any).broken;
  }
  movers: ((dt: number) => void)[] = [];
  cover: { x: number; z: number; r: number }[] = [];
  constructor(
    public scene: T.Scene,
    public mats: Mats,
    public at: Atlases,
    public fx: Fx,
    public rain: Rain,
    nLights: number,
  ) {
    this.lights = new Lights(scene, nLights);
    this.fires = new Fires(scene);
    this.b = null as any;
    this.hc = null as any;
    this.fresh();
  }
  /** clear the ground and start again on another chapter's land */
  reload(l: Land) {
    const shared = new Set<T.BufferGeometry>();
    for (const k in this.at) for (const n in (this.at as any)[k].geo) shared.add((this.at as any)[k].geo[n]);
    this.group.traverse((o: any) => {
      if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
      const u = o.userData;
      u?.lo?.dispose?.();
      u?.hi?.dispose?.();
    });
    this.group.removeFromParent();
    this.fires.clear();
    this.lights.src = this.lights.src.filter((s) => s.keep);
    for (const p of this.lights.pool) if (p.s && !p.s.keep) ((p.s = null), (p.f = 0));
    this.rain.rooms.length = 0;
    this.doors = [];
    this.clears = [];
    this.inst.clear();
    this.burn = [];
    this.ref = {};
    this.torches = [];
    this.lanterns = [];
    this.movers = [];
    this.cover = [];
    this.wallows = [];
    this.halos = [];
    this.far = [];
    useLand(l);
    this.group = new T.Group();
    this.col = new Collision();
    this.fresh();
  }
  private fresh() {
    const { scene, fx } = this;
    const b = this.col.bounds;
    this.hc = new HeightCache(b.x0 - 24, b.z0 - 16, b.x1 + 24, b.z1 + 16);
    this.col.ground = this.hc.get;
    fx.ground = this.hc.get;
    fx.decals.hf = (x, z) => this.col.floor(x, z, this.hc.get(x, z) + 1).h;
    this.b = new Builder(this.col);
    scene.add(this.group);
  }
  H = (x: number, z: number) => this.hc.get(x, z);
  floorAt(x: number, z: number, y = 99) {
    return this.col.floor(x, z, Math.min(y, this.H(x, z) + (landNow().id === 'ashcroft' ? 1.2 : landNow().deck || 5.5))).h;
  }
  /** places trodden or standing wet: a man can lie down in them */
  wallows: { x: number; z: number; r: number }[] = [];
  wallow(x: number, z: number, r = 1.7) {
    this.wallows.push({ x, z, r });
    this.keep(x, z, r, r);
    // one fine patch laid on the ground; where it stops, what is churned and what holds water is drawn in the shader
    const R = r * 1.55,
      g = new T.PlaneGeometry(R * 2, R * 2, 28, 28);
    g.rotateX(-Math.PI / 2);
    const P = g.attributes.position as T.BufferAttribute;
    for (let i = 0; i < P.count; i++) P.setY(i, this.H(x + P.getX(i), z + P.getZ(i)) - this.H(x, z) + 0.03);
    g.computeVertexNormals();
    const m = new T.Mesh(g, wetMud(x, z, r));
    m.position.set(x, this.H(x, z), z);
    m.receiveShadow = true;
    this.group.add(m);
  }
  surf(x: number, z: number, y: number): string {
    for (const q of this.wallows) if (Math.hypot(x - q.x, z - q.z) < q.r) return 'mud';
    const f = this.col.floor(x, z, y + 0.1);
    return f.surf || surfaceAt(x, z, f.h);
  }
  keep(x: number, z: number, hx: number, hz: number) {
    this.clears.push({ x, z, hx, hz });
  }
  isClear = (x: number, z: number, r: number) =>
    !this.clears.some((c) => Math.abs(x - c.x) < c.hx + r && Math.abs(z - c.z) < c.hz + r);
  /** instanced dressing with an optional collider sized from its bounds */
  prop(
    a: keyof Atlases,
    name: string,
    x: number,
    z: number,
    o: {
      y?: number;
      yaw?: number;
      s?: number;
      col?: boolean | 'cyl';
      tilt?: number;
      roll?: number;
      vault?: boolean;
      walk?: boolean;
    } = {},
  ) {
    const at = this.at[a];
    const y = o.y ?? this.floorAt(x, z);
    const s = o.s ?? 1;
    const m = new T.Matrix4().compose(
      new T.Vector3(x, y, z),
      new T.Quaternion().setFromEuler(new T.Euler(o.tilt || 0, o.yaw || 0, o.roll || 0, 'YXZ')),
      new T.Vector3(s, s, s),
    );
    const k = `${a}|${name}|${Math.floor(z / 40)}|${Math.floor((x + 16) / 32)}`;
    let e = this.inst.get(k);
    if (!e) this.inst.set(k, (e = { a: at, name, m: [] }));
    e.m.push(m);
    const g = at.geo[name];
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    if (o.col !== false) {
      const hx = ((bb.max.x - bb.min.x) / 2) * s,
        hz = ((bb.max.z - bb.min.z) / 2) * s,
        top = y + bb.max.y * s;
      const cx = ((bb.max.x + bb.min.x) / 2) * s,
        cz = ((bb.max.z + bb.min.z) / 2) * s,
        c = Math.cos(o.yaw || 0),
        sn = Math.sin(o.yaw || 0);
      const X = x + cx * c + cz * sn,
        Z = z - cx * sn + cz * c;
      return this.col.add(
        o.col === 'cyl'
          ? ({
              kind: 1,
              x: X,
              z: Z,
              r: Math.max(hx, hz) * 0.92,
              y0: y,
              y1: top,
              sight: top - y > 1.3,
              vault: o.vault,
              walk: o.walk,
            } as any)
          : ({
              x: X,
              z: Z,
              hx: hx * 0.94,
              hz: hz * 0.94,
              yaw: o.yaw || 0,
              y0: y,
              y1: top,
              sight: top - y > 1.3,
              vault: o.vault,
              walk: o.walk,
            } as any),
      );
    }
    return null;
  }
  /** a single movable mesh */
  one(a: keyof Atlases, name: string, x: number, y: number, z: number, yaw = 0, s = 1) {
    const m = new T.Mesh(this.at[a].geo[name], this.at[a].mat);
    m.position.set(x, y, z);
    m.rotation.y = yaw;
    m.scale.setScalar(s);
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    return m;
  }
  door(
    id: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    w = 1.0,
    h = 2.05,
    o: { mat?: string; max?: number; locked?: string } = {},
  ) {
    const bb = this.b.door(o.mat || 'plankd', w, h);
    const g = bb.mesh(this.mats);
    g.children.forEach((c) => (c.matrixAutoUpdate = true));
    const p = new T.Group();
    p.add(g);
    p.position.set(x, y, z);
    p.rotation.y = yaw;
    this.group.add(p);
    const cx = x + Math.cos(yaw) * (w / 2),
      cz = z - Math.sin(yaw) * (w / 2);
    const col = this.col.add({ x: cx, z: cz, hx: w / 2, hz: 0.06, yaw, y0: y, y1: y + h, tag: 'door:' + id } as any);
    const d: Door = {
      g: p,
      col,
      open: false,
      a: 0,
      to: 0,
      max: o.max ?? 1.9,
      x: cx,
      z: cz,
      w,
      locked: o.locked || '',
      yaw,
      nav: () => {
        this.nav?.bake(cx - 1.2, cz - 1.2, cx + 1.2, cz + 1.2);
        if (d.open) this.nav?.gap(cx, cz, yaw, w);
      },
    };
    this.doors.push(d);
    this.ref['door_' + id] = d;
    return d;
  }
  setDoor(d: Door, open: boolean, instant = false) {
    if (d.open === open) return;
    d.open = open;
    d.to = open ? d.max : 0;
    d.col.on = !open;
    if (instant) {
      d.a = d.to;
      d.g.rotation.y = d.yaw + d.a;
    }
    d.nav();
    if (!instant) bus.emit('door', { x: d.x, z: d.z, open });
  }
  torch(x: number, y: number, z: number, o: { post?: boolean; power?: number } = {}) {
    if (o.post) {
      this.b.at(0, 0, 0);
      this.b.board('beam', x, y - 0.95, z, 0.11, 1.9, 0.11, { plank: false });
      this.col.add({ kind: 1, x, z, r: 0.12, y0: y - 2, y1: y, sight: false });
    }
    const f = this.fires.add(x, y - 0.03, z, 0.26, 0.5);
    const s = this.lights.add(x, y + 0.28, z, 0xff8a3a, o.power ?? 16, 12);
    const e = { x, y: y + 0.2, z, r: 0.05, k: 0.35, src: s };
    this.burn.push(e);
    const t = {
      f,
      s,
      set: (v: boolean) => {
        f.visible = v;
        s.on = v;
        e.k = v ? 0.35 : 0;
      },
      off: () => t.set(false),
    };
    this.torches.push(t);
    return t;
  }
  lamp(x: number, y: number, z: number, power = 7, range = 8, name = 'lantern') {
    const m = this.one('props', name, x, y, z, 0, name === 'lantern' ? 0.8 : 0.6);
    if (INK && name === 'lantern') return this.drawnLamp(m, x, y, z, power, range);
    const g = new T.Mesh(new T.SphereGeometry(0.026, 8, 6), this.mats.glow);
    g.scale.y = 1.6;
    g.position.y = name === 'lantern' ? 0.17 : 0.42;
    m.add(g);
    const s = this.lights.add(x, y + 0.25, z, 0xffa04d, power, range, { flicker: 0.12 });
    this.lanterns.push(s);
    s.out = () => (g.visible = false);
    return { m, s };
  }
  /** a six-sided tin lantern, all flat panes and dark frame, with the glow drawn round it */
  private drawnLamp(m: T.Mesh, x: number, y: number, z: number, power: number, range: number) {
    m.geometry = new T.BufferGeometry();
    m.scale.setScalar(1);
    const tin = inkify(new T.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.7 }), 'prop');
    const add = (g: T.BufferGeometry, mt: T.Material, yy: number, ry = 0) => {
      const q = new T.Mesh(g, mt);
      q.position.y = yy;
      q.rotation.y = ry;
      m.add(q);
      return q;
    };
    const R = 0.078;
    const pane = add(
      new T.CylinderGeometry(R * 0.88, R * 0.88, 0.2, 6, 1, true),
      new T.MeshBasicMaterial({ color: new T.Color(1.9, 0.82, 0.2) }),
      0.15,
    );
    const fl = add(
      new T.SphereGeometry(0.03, 8, 6),
      new T.MeshBasicMaterial({ color: new T.Color(5, 3.6, 1.6), depthTest: true }),
      0.14,
    );
    fl.scale.set(1, 1.9, 1);
    fl.renderOrder = 1;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = add(new T.BoxGeometry(0.014, 0.21, 0.014), tin, 0.15, a);
      p.position.x = Math.sin(a) * R;
      p.position.z = Math.cos(a) * R;
    }
    add(new T.CylinderGeometry(R * 1.12, R * 1.2, 0.022, 6), tin, 0.045);
    add(new T.CylinderGeometry(R * 1.2, R * 1.12, 0.02, 6), tin, 0.255);
    add(new T.CylinderGeometry(0.026, R * 1.15, 0.07, 6), tin, 0.3);
    add(new T.CylinderGeometry(0.03, 0.022, 0.03, 6), tin, 0.348);
    const ring = add(new T.TorusGeometry(0.036, 0.005, 5, 14), tin, 0.39);
    void ring;
    m.children.forEach((q: any) => q.material === tin && (q.castShadow = false));
    const s = this.lights.add(x, y + 0.2, z, 0xffa04d, power, range, { flicker: 0.12 });
    this.lanterns.push(s);
    s.out = () => {
      fl.visible = false;
      pane.visible = false;
    };
    this.halo(x, y + 0.15, z, 0.95, 0.5, s);
    return { m, s };
  }
  private haloT = 0;
  halos: { m: T.Sprite; s: { on: boolean; power: number } | null; k: number; p: number }[] = [];
  /** a soft round of light painted in the air about a flame */
  halo(x: number, y: number, z: number, r: number, k: number, s: { on: boolean; power: number } | null = null) {
    if (!INK) return;
    if (!World.haloTex) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d')!,
        q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (const [a, v] of [
        [0, 1],
        [0.12, 0.72],
        [0.3, 0.34],
        [0.55, 0.12],
        [0.8, 0.03],
        [1, 0],
      ])
        q.addColorStop(a, `rgba(255,255,255,${v})`);
      g.fillStyle = q;
      g.fillRect(0, 0, 128, 128);
      World.haloTex = new T.CanvasTexture(c);
    }
    const m = new T.Sprite(
      new T.SpriteMaterial({
        map: World.haloTex,
        color: new T.Color(1.0, 0.5, 0.16),
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: k,
        fog: false,
      }),
    );
    m.position.set(x, y, z);
    m.scale.setScalar(r * 2);
    m.renderOrder = 5;
    this.group.add(m);
    this.halos.push({ m, s, k, p: s ? s.power : 1 });
  }
  private static haloTex: T.Texture | null = null;
  bigFire(x: number, y: number, z: number, w: number, h: number, power: number, range: number) {
    const fs = [
      this.fires.add(x, y, z, w, h),
      this.fires.add(x + w * 0.3, y, z + 0.15, w * 0.7, h * 0.7),
      this.fires.add(x - w * 0.32, y, z - 0.12, w * 0.65, h * 0.75),
    ];
    const s = this.lights.add(x, y + h * 0.5, z, 0xff6a22, power, range, { flicker: 0.45 });
    const e = { x, y: y + h * 0.4, z, r: w * 0.4, k: 1.4, src: s };
    this.burn.push(e);
    return {
      s,
      set: (v: boolean) => {
        fs.forEach((f) => (f.visible = v));
        s.on = v;
        e.k = v ? 1.4 : 0;
      },
    };
  }
  cards: any;
  dens = 1;
  finish(C: any, density: number) {
    this.terr = buildTerrain(this.mats.ground, this.col.bounds);
    this.group.add(this.terr);
    this.b.roofs();
    const bm = this.b.mesh(this.mats);
    this.group.add(bm);
    for (const m of bm.children as T.Mesh[])
      this.far.push({ m, c: m.geometry.boundingSphere!.center, r: m.geometry.boundingSphere!.radius });
    for (const e of this.inst.values()) {
      const im = new T.InstancedMesh(e.a.geo[e.name], e.a.mat, e.m.length);
      e.m.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = im.receiveShadow = true;
      im.computeBoundingSphere();
      im.matrixAutoUpdate = false;
      this.group.add(im);
      this.far.push({ m: im, c: im.boundingSphere!.center, r: im.boundingSphere!.radius });
    }
    this.plants = new Plants(C.tex, C.map, this.mats, this.col, this.isClear, density);
    this.group.add(this.plants.group);
    this.water = waterMesh();
    this.group.add(this.water);
    const rt = ruts(landNow());
    if (rt) this.group.add(rt);
    const sh = shafts(this.b.panes, this.col, (x, y, z) => this.rain.indoors(x, y, z));
    if (sh) this.group.add(sh);
    this.nav = new Nav(this.col);
    if (landNow().id !== 'ashcroft') {
      this.nav.tall = new Float32Array(this.nav.w.length);
      this.nav.deck = landNow().deck || 2.4;
      this.nav.rise = landNow().deck ? 0.82 : 0.5;
    }
    this.nav.bake(undefined, undefined, undefined, undefined, (x, z, y) => ((this.nav.tall ? y : this.H(x, z)) < WATER ? 12 : 0));
  }
  terr!: T.Group;
  far: { m: T.Object3D; c: T.Vector3; r: number }[] = [];
  view = 1;
  private et = 0;
  update(dt: number, px: number, pz: number, cam: T.Vector3) {
    for (const d of this.doors)
      if (Math.abs(d.a - d.to) > 0.001) {
        d.a = damp(d.a, d.to, 5, dt);
        d.g.rotation.y = d.yaw + d.a;
      }
    for (const f of this.movers) f(dt);
    for (const h of this.halos) {
      h.m.visible = !h.s || h.s.on;
      if (h.s)
        h.m.material.opacity =
          h.k * Math.min(1.3, h.s.power / h.p) * (0.93 + 0.07 * Math.sin(this.haloT * 9 + h.k * 7) * Math.sin(this.haloT * 5.3));
    }
    this.haloT += dt;
    this.plants.update(cam.x, cam.z, this.view);
    const vi = landNow().vista || 1;
    for (const f of this.far) f.m.visible = Math.hypot(f.c.x - cam.x, f.c.z - cam.z) - f.r < 74 * vi;
    for (const m of this.terr.children as T.Mesh[]) {
      const u = m.userData,
        d = Math.max(Math.abs(u.x - cam.x), Math.abs(u.z - cam.z));
      m.visible = d < 105 * vi;
      m.geometry = d > 52 ? u.lo : u.hi;
    }
    this.lights.update(dt, cam, px, pz);
    this.et += dt;
    if (this.et > 0.05) {
      this.et = 0;
      for (const b of this.burn) {
        if (b.k <= 0) continue;
        const d = Math.hypot(b.x - cam.x, b.z - cam.z);
        if (d > 34) continue;
        if (Math.random() < b.k * 0.5) this.fx.embers(b.x, b.y, b.z, b.r);
        if (Math.random() < b.k * 0.24 && d < 26)
          this.fx.smoke(b.x, b.y + 0.3, b.z, { s: 0.2 + b.r * 0.5, a: 0.16, c: 0.05, v: 1.1, life: 2.2, soft: true });
      }
    }
  }
}
export type { Opening };
function waterMesh() {
  const g = new T.PlaneGeometry(170, 420, 1, 1);
  g.rotateX(-Math.PI / 2);
  const m = new T.MeshStandardMaterial({ color: 0x0f2a3a, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.86 });
  m.onBeforeCompile = (s) => {
    s.uniforms.time = shared.time;
    s.uniforms.wet = shared.wet;
    s.uniforms.weed = shared.weed;
    s.uniforms.flash = shared.flash;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vWp; uniform float time,wet,flash; uniform vec3 weed; float hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);} float hw(vec2 p){ float h=vn(p*1.3+time*.25)*.6+vn(p*3.1-time*.4)*.3; for(int i=0;i<2;i++){ vec2 q=p*2.6+float(i)*vec2(3.7,1.3); vec2 c=floor(q),f=fract(q)-.5; float t=fract(time*1.2+hh(c+float(i)*9.)); float d=length(f); h+=sin((d-t*.5)*40.)*exp(-abs(d-t*.5)*20.)*(1.-t)*.35*wet; } return h; }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `float e=.05; float h0=hw(vWp.xz); vec3 wn=normalize(vec3((h0-hw(vWp.xz+vec2(e,0.)))*.55,1.,(h0-hw(vWp.xz+vec2(0.,e)))*.55)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 V=normalize(vWp-cameraPosition); float fr=pow(1.-max(dot(-V,wn),0.),4.); vec3 R=reflect(V,wn); outgoingLight+=(vec3(.045,.085,.135)*(1.+.8*R.y)+flash*.12)*(.16+fr); diffuseColor.a=mix(.72,.97,fr);
 // duckweed: flat green rafts with an inked edge, never out on the open river
 { vec2 p=vWp.xz+vec2(sin(time*.05),cos(time*.04))*.3; float n=vn(p*.32)*.62+vn(p*.9+7.)*.28+vn(p*3.4)*.10; float w=max(fwidth(n),.004); float th=mix(1.,.53,weed.x); float open=(1.-smoothstep(weed.y,weed.y+3.,vWp.z))*smoothstep(weed.z-3.,weed.z,vWp.z); th+=open; float g=smoothstep(th-w,th+w,n), rim=smoothstep(th+.018-w,th+.018+w,n); float sp=vn(p*9.); vec3 gc=mix(vec3(.036,.095,.040),vec3(.066,.150,.052),step(.52,sp)); outgoingLight=mix(outgoingLight,mix(vec3(.012,.03,.022),gc,rim),g); diffuseColor.a=mix(diffuseColor.a,1.,g); }\n#include <opaque_fragment>`,
      );
  };
  const w = new T.Mesh(g, m);
  w.position.set(0, WATER, -40);
  w.receiveShadow = true;
  w.renderOrder = 2;
  w.matrixAutoUpdate = false;
  w.updateMatrix();
  return w;
}
