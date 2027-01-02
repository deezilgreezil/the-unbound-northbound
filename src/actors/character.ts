import { twist, UP } from './pose';
import { clamp, damp, wrap } from '../core/math';
import { lay } from './lay';
import * as T from 'three';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { assets } from '../core/assets';
import { DEMO } from '../core/demo';
import { INK, addHull, inkify, smoothNormals } from '../render/ink';
import { Animator, type ClipSet } from './animator';
import { Drawn, drawnHull, loadDrawn } from './drawn';
/** people rebuilt from their approved drawings */
const DRAWN: string[] = ['isaiah', 'jeremiah'];
export const CAST = [
  'isaiah',
  'jeremiah',
  'sarah',
  'samuel',
  'moses',
  'ashcroft',
  'dinah',
  'amos',
  'esther',
  'rusk',
  'hollow_a',
  'hollow_b',
  'overseer',
  'warden',
  'hound',
  'caleb',
  'lettie',
  'hester',
  'ruby',
  'gabriel',
  'ned',
  'crowe',
  'huntsman',
  'ruth',
  'june',
  'beaumont',
  'collector',
  'gent',
  'lady',
  'steward',
  'ida',
  'solomon',
  'voss',
  'shepherd',
  'brother',
  'sister',
  'abigail',
  'kit',
  'enforcer',
  'ambrose',
  'viney',
  'cyrus',
  'whitmore',
  'ironbound',
  'royal',
  'tobias',
  'dovie',
  'eternal',
  'father',
  'young',
  'phillis',
  'amelia',
  'hiram',
  'tablea',
  'tableb',
  'theo',
  'cato',
  'scipio',
  'nell',
  'candace',
  'sukey',
] as const;
/** people met only in Chapter Three, fetched when it starts */
const THREE: string[] = ['caleb', 'lettie', 'hester', 'ruby', 'gabriel', 'ned', 'crowe', 'huntsman'];
/** and those met first in Chapter Four, with the ones who walked there */
const FOUR: string[] = ['ruth', 'june', 'caleb', 'lettie', 'hester', 'ruby', 'gabriel', 'ned'];
/** Mercy Landing: who is sold there, who does the selling, and who has come upriver to buy */
const FIVE: string[] = [...FOUR, 'beaumont', 'collector', 'gent', 'lady', 'steward', 'ida', 'solomon'];
/** Good Accord: those who came to it, and those who were brought */
const SIX: string[] = ['voss', 'shepherd', 'brother', 'sister', 'abigail', 'ida', 'solomon'];
/** the river, and everybody Ruth has got as far as it */
const SEVEN: string[] = ['kit', 'enforcer', 'ruth', 'ida', 'solomon', 'june', 'ruby', 'gabriel', 'steward'];
/** Harrow Furnace: who keeps it hot, who feeds them, and who has come to look at the boy */
const EIGHT: string[] = ['enforcer', 'ambrose', 'viney', 'cyrus', 'royal', 'tobias', 'dovie', 'whitmore', 'ironbound'];
/** under the hill: who built it, who it was built for, and who Isaiah was before any of it */
const NINE: string[] = ['enforcer', 'steward', 'whitmore', 'eternal', 'father', 'young'];
/** the way out: who came back for them, and everybody it ever had */
const TEN: string[] = ['ruth', 'solomon', 'kit', 'enforcer', 'steward', 'phillis', 'cato', 'scipio', 'nell', 'candace', 'sukey'];
/** Canada West, in the spring, and a room in Washington that is not in the spring at all */
const ELEVEN: string[] = ['amelia', 'hiram', 'theo', 'ida', 'june', 'ruby', 'gabriel', 'dovie', 'tobias', 'whitmore', 'tablea', 'tableb'];
const LATER = [...new Set([...THREE, ...FIVE, ...SIX, ...SEVEN, ...EIGHT, ...NINE, ...TEN, ...ELEVEN])];
/** the forge scene on its own needs only these */
const FORGE: string[] = ['isaiah', 'jeremiah', 'overseer'];
const only = new URLSearchParams(location.search).get('only');
export type CastName = (typeof CAST)[number] | `${'ida' | 'solomon' | 'steward' | 'gent' | 'brother' | 'sister' | 'overseer' | 'enforcer' | 'lady'}_${'b' | 'c' | 'd'}` | `hollow_${'a' | 'b'}${2 | 3}`;
/** another head for a body that is already there, and how much lighter or darker the hands are to match it (as painted, red green blue) */
const HEADS: Record<string, [number, number, number]> = {
  ida_b: [1.28, 1.28, 1.28],
  ida_c: [0.74, 0.74, 0.74],
  ida_d: [1.06, 1.06, 1.06],
  solomon_b: [1.32, 1.32, 1.32],
  solomon_c: [0.78, 0.78, 0.78],
  solomon_d: [1.02, 1.02, 1.02],
  steward_b: [1.03, 0.98, 0.95],
  steward_c: [0.9, 0.84, 0.8],
  steward_d: [0.98, 0.92, 0.92],
  gent_b: [1.02, 1, 1.02],
  gent_c: [0.94, 0.9, 0.88],
  lady_b: [1, 1, 1],
  brother_b: [0.93, 0.88, 0.85],
  brother_c: [1, 0.95, 0.96],
  brother_d: [1.04, 1.02, 1],
  sister_b: [0.93, 0.88, 0.86],
  sister_c: [1, 0.94, 0.95],
  sister_d: [1.05, 1.03, 1.02],
  overseer_b: [1.065, 1.138, 1.217],
  overseer_c: [1.13, 1.223, 1.362],
  overseer_d: [0.928, 0.915, 0.942],
  enforcer_b: [0.867, 0.83, 0.798],
  enforcer_c: [1.1, 1.08, 1.064],
  hollow_a2: [0.845, 0.817, 0.827],
  hollow_a3: [1.113, 1.1, 1.058],
  hollow_b2: [0.803, 0.783, 0.788],
  hollow_b3: [1.183, 1.167, 1.154],
};
const bodyOf = (n: string) => (n.startsWith('hollow') ? n.slice(0, 8) : n.split('_')[0]);
/** everybody who can stand in for this one */
const kin = (n: string) => [n, ...Object.keys(HEADS).filter((k) => bodyOf(k) === n)];
/** whichever of them is least about just now, so no two side by side have the same face */
export function pickHead(n: CastName, others: string[], id = ''): CastName {
  const l = kin(n).filter((k) => proto.has(k));
  if (l.length < 2) return n;
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  let best = n as string,
    b = 1e9;
  for (let i = 0; i < l.length; i++) {
    const k = l[(h + i) % l.length],
      q = others.filter((o) => o === k).length;
    if (q < b) (b = q), (best = k);
  }
  return best as CastName;
}

export let clips: ClipSet = {};
export let houndClips: ClipSet = {};
export let attach: Record<string, number[]> = {};
const proto = new Map<string, { scene: T.Object3D; mats: Record<string, T.Material> }>();
export async function loadCast() {
  const [an, at] = await Promise.all([assets.loadGlb('chars/anims.glb'), assets.json('chars/attach.json')]);
  for (const a of an.animations) clips[a.name] = a;
  attach = at as any;
  await fetchCast(CAST.filter((n) => (only ? only.includes(n) : !LATER.includes(n) && (!DEMO || FORGE.includes(n)))));
}
export const loadCastThree = () => fetchCast(THREE.filter((n) => !proto.has(n)));
export const loadCastFive = () => fetchCast(FIVE.filter((n) => !proto.has(n)));
export const loadCastSix = () => fetchCast(SIX.filter((n) => !proto.has(n)));
export const loadCastSeven = () => fetchCast(SEVEN.filter((n) => !proto.has(n)));
export const loadCastEight = () => fetchCast(EIGHT.filter((n) => !proto.has(n)));
export const loadCastNine = () => fetchCast(NINE.filter((n) => !proto.has(n)));
export const loadCastTen = () => fetchCast(TEN.filter((n) => !proto.has(n)));
export const loadCastEleven = () => fetchCast(ELEVEN.filter((n) => !proto.has(n)));
/** just these, for somebody passing through */
export const loadNames = (l: string[]) => fetchCast(l.filter((n) => !proto.has(n)));
export const loadCastFour = () => fetchCast(FOUR.filter((n) => !proto.has(n)));
/** let the graphics memory of people who are not in this chapter go; it comes back by itself if they do */
export function restCast(keep: string[]) {
  for (const [n, p] of proto)
    if (!keep.includes(n))
      for (const k in p.mats) {
        const m = p.mats[k] as any;
        m.map?.dispose();
      }
}
const coming = new Map<string, Promise<void>>();
/** once each, however many ask */
async function fetchCast(names: readonly string[]) {
  const all = new Set<string>();
  for (const n of names) for (const k of n in HEADS ? [bodyOf(n), n] : kin(n)) if (!proto.has(k)) all.add(k);
  await Promise.all(
    [...all].map((n) => {
      // a head that will not come is not worth stopping for: the body still has its first one
      if (!coming.has(n))
        coming.set(
          n,
          fetchOne(n)
            .catch((e) => {
              if (!(n in HEADS)) throw e;
            })
            .finally(() => coming.delete(n)),
        );
      return coming.get(n)!;
    }),
  );
}
async function fetchOne(n: string) {
  if (DRAWN.includes(n)) {
    const d = await loadDrawn(n);
    lighter(d.scene, d.light);
    proto.set(n, d);
    return;
  }
  const g = await assets.loadPak(`pak/${n}.pak`, n);
  const mats: Record<string, T.Material> = {};
  g.scene.traverse((o: any) => {
    if (!o.isSkinnedMesh) return;
    const m = o.material as T.MeshStandardMaterial;
    const nm = m.name;
    if (!mats[nm]) mats[nm] = nm === 'hair' ? hairMat() : nm === 'eye' ? eyeMat(m) : tune(m, nm);
    inkify(mats[nm], nm === 'hair' ? 'hair' : nm === 'eye' ? 'eye' : nm.startsWith('skin') ? 'skin' : nm === 'hair_t' ? 'coil' : 'body');
    if (INK && nm !== 'eye') smoothNormals(o.geometry, nm === 'skin');
    o.material = mats[nm];
    o.castShadow = nm !== 'hair' && nm !== 'eye';
    o.receiveShadow = true;
    o.frustumCulled = false;
  });
  lighter(g.scene, g.light);
  if (n in HEADS) {
    if (!proto.has(bodyOf(n))) await (coming.get(bodyOf(n)) || fetchCast([bodyOf(n)]));
    proto.set(n, reheaded(n, g.scene, mats));
    return;
  }
  proto.set(n, { scene: g.scene, mats });
  if (n === 'hound') for (const a of g.animations) houndClips[a.name] = a;
}
/** the same body and clothes with somebody else's head on */
function reheaded(n: string, from: T.Object3D, mats: Record<string, T.Material>) {
  const b = proto.get(bodyOf(n))!,
    scene = skClone(b.scene) as T.Object3D,
    all: Record<string, T.Material> = { ...b.mats },
    old: any[] = [],
    bones: Record<string, T.Bone> = {},
    k = HEADS[n];
  scene.traverse((o: any) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isSkinnedMesh && (o.material.name === 'skin' || o.material.name === 'eye' || o.material.name.startsWith('hair'))) old.push(o);
  });
  const at = old[0].parent as T.Object3D;
  for (const o of old) {
    o.removeFromParent();
    delete all[o.material.name];
  }
  const s = b.mats.skin_b as any;
  if (s) {
    const m = (all.skin_b = Object.assign(s.clone(), { onBeforeCompile: s.onBeforeCompile, customProgramCacheKey: s.customProgramCacheKey }) as any);
    m.color.setRGB(k[0] ** 2.2, k[1] ** 2.2, k[2] ** 2.2);
    scene.traverse((o: any) => {
      if (o.isSkinnedMesh && o.material === s) o.material = m;
    });
  }
  const add: any[] = [];
  from.traverse((o: any) => o.isSkinnedMesh && add.push(o));
  for (const o of add) {
    const sk = new T.Skeleton(
      o.skeleton.bones.map((q: T.Bone) => bones[q.name]),
      o.skeleton.boneInverses,
    );
    at.add(o);
    o.bind(sk, o.bindMatrix);
  }
  return { scene, mats: Object.assign(all, mats) };
}
/** the same people with a quarter of the triangles, for their outline, their shadow, and anybody a good way off */
function lighter(scene: T.Object3D, b: ArrayBuffer) {
  const h = new Uint32Array(b, 0, 1),
    n = h[0],
    H = new Uint32Array(b, 4, n * 2),
    L: { v: number; at: number; n: number; used?: boolean }[] = [];
  let at = 4 + n * 8;
  for (let i = 0; i < n; i++) {
    L.push({ v: H[i * 2], at, n: H[i * 2 + 1] });
    at += H[i * 2 + 1] * 2;
  }
  scene.traverse((o: any) => {
    if (!o.isSkinnedMesh) return;
    const e = L.find((q) => !q.used && q.v === o.geometry.attributes.position.count);
    if (!e) return;
    e.used = true;
    const g = new T.BufferGeometry();
    for (const k in o.geometry.attributes) g.setAttribute(k, o.geometry.attributes[k]);
    g.setIndex(new T.BufferAttribute(new Uint16Array(b, e.at, e.n), 1));
    g.boundingSphere = o.geometry.boundingSphere;
    g.boundingBox = o.geometry.boundingBox;
    o.geometry.userData.light = g;
  });
}
/** rim of moonlight and a wet sheen so figures separate from the dark */
function tune(m: T.MeshStandardMaterial, kind: string) {
  m.envMapIntensity = 0;
  const skin = kind.startsWith('skin');
  // a second sheet of lines, drawn in only as far as the feeling goes: red for anger, green for an open mouth, blue for fear
  const crease = skin && !!m.emissiveMap;
  m.onBeforeCompile = (s) => {
    if (crease) {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vCr;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCr=vec3(0.);\n#ifdef USE_MORPHTARGETS\nvCr=vec3(morphTargetInfluences[2],morphTargetInfluences[1],morphTargetInfluences[3]);\n#endif');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vCr;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n{ float c=smoothstep(.12,.6,dot(texture2D(emissiveMap,vEmissiveMapUv).rgb,vCr)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.002,.002),c); }');
    }
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `{ float f=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.2); vec3 up=(vec4(normal,0.)*viewMatrix).xyz; outgoingLight+=vec3(.05,.065,.085)*min(f,.55)*(.35+.65*clamp(up.y*.6+.5,0.,1.))*${skin ? '1.25' : '.9'}; }\n#include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => 'body' + skin + crease;
  return m;
}
function eyeMat(m: T.MeshStandardMaterial) {
  m.roughness = 0.12;
  m.metalness = 0;
  return m;
}
function hairMat() {
  const mt = new T.MeshStandardMaterial({ color: 0x0b0908, roughness: 0.95, vertexColors: true });
  mt.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
 vec2 hu=vUvH*vec2(260.); vec2 ip=floor(hu); vec2 fp=fract(hu)-.5; float h1=fract(sin(dot(ip,vec2(127.1,311.7)))*43758.5453); float h2=fract(sin(dot(ip,vec2(269.5,183.3)))*43758.5453); vec2 off=(vec2(h1,h2)-.5)*.5; float dd=length(fp-off); float ly=vColor.r; float dens=vColor.g; if(dd>(.62*(1.-ly*.72))*step(h2*.75,dens)*min(1.,dens*1.6)) discard; diffuseColor.rgb*=.35+1.5*ly*(.6+.8*h1);`,
      )
      .replace('#include <common>', '#include <common>\nvarying vec2 vUvH;');
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vUvH;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUvH=uv;');
  };
  return mt;
}
/** contact shade under every figure, since not every room gets a moon shadow */
let blobGeo: T.PlaneGeometry, blobMat: T.MeshBasicMaterial;
function blob() {
  if (!blobGeo) {
    blobGeo = new T.PlaneGeometry(1, 1);
    blobGeo.rotateX(-Math.PI / 2);
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const q = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    q.addColorStop(0, 'rgba(0,0,0,.75)');
    q.addColorStop(0.5, 'rgba(0,0,0,.38)');
    q.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
    blobMat = new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      fog: false,
    });
  }
  const m = new T.Mesh(blobGeo, blobMat);
  m.renderOrder = 1;
  return m;
}
const H1 = new T.Vector3(),
  H2 = new T.Vector3();
export class Character {
  g = new T.Group();
  body: T.Object3D;
  an: Animator;
  shade: T.Mesh;
  morphs: any[] = [];
  hand: T.Object3D | null = null;
  handL: T.Object3D | null = null;
  head: T.Object3D;
  mats: Record<string, T.Material> = {};
  blinkT = 2;
  private mv: Record<string, number> = {};
  private mt: Record<string, number> = {};
  own = false;
  /** only somebody rebuilt from his drawings */
  drawn: Drawn | null = null;
  constructor(
    public name: CastName,
    scene: T.Object3D,
    scale = 1,
  ) {
    const p = proto.get(name) || proto.get(bodyOf(name))!;
    this.body = skClone(p.scene);
    this.body.scale.multiplyScalar(scale);
    this.g.add(this.body);
    this.shade = blob();
    const w =
      name === 'hound'
        ? 1.1
        : name === 'warden' || name === 'huntsman' || name === 'shepherd'
          ? 1.5
          : name === 'lettie' || name === 'june'
            ? 0.8
            : 0.95;
    this.shade.scale.set(w, 1, w);
    this.shade.position.y = 0.015;
    this.g.add(this.shade);
    this.body.traverse((o: any) => {
      if (o.isSkinnedMesh && !o.userData.hull) {
        o.frustumCulled = false;
        if (o.morphTargetDictionary) this.morphs.push(o);
      }
    });
    if (INK) {
      const L: any[] = [];
      this.body.traverse((o: any) => o.isSkinnedMesh && o.material.name !== 'eye' && o.material !== p.mats.hair && L.push(o));
      for (const o of L) {
        const h = addHull(o);
        if (!h) continue;
        if (DRAWN.includes(name)) h.material = drawnHull(name);
        this.lods.push({ o, h, full: o.geometry, light: o.geometry.userData.light || o.geometry });
        // the outline throws the shadow, since it is the same shape and can be the lighter one
        h.castShadow = true;
        o.castShadow = false;
      }
    }
    this.an = new Animator(this.body, name === 'hound' ? houndClips : clips, name !== 'hound');
    if (name === 'hound') this.an.useOffset = false;
    if (DRAWN.includes(name)) this.drawn = new Drawn(name, this.an.bones, this.g, this.body);
    this.hand = this.an.bones.hand_R || null;
    this.handL = this.an.bones.hand_L || null;
    this.head = this.an.bones.head;
    this.mats = p.mats;
    scene.add(this.g);
  }
  private lods: { o: any; h: any; full: T.BufferGeometry; light: T.BufferGeometry }[] = [];
  private lod = 0;
  /** 0 close to, 1 across a room, 2 across a field */
  detail(l: number) {
    if (l === this.lod) return;
    this.lod = l;
    for (const q of this.lods) {
      q.h.geometry = l ? q.light : q.full;
      // hair is the most of anybody, and the first thing nobody can count
      q.o.geometry = l > 1 || (l && q.o.material.name === 'hair_t') ? q.light : q.full;
    }
  }
  /** give this figure its own materials so it can glow or dissolve alone */
  ownMats() {
    if (this.own) return;
    this.own = true;
    const m: Record<string, T.Material> = {};
    this.body.traverse((o: any) => {
      if (o.isSkinnedMesh && !o.userData.hull) {
        const n = o.material.name || (o.material === this.mats.hair ? 'hair' : 'x');
        m[n] ??= Object.assign(o.material.clone(), {
          onBeforeCompile: o.material.onBeforeCompile,
          customProgramCacheKey: o.material.customProgramCacheKey,
        });
        o.material = m[n];
      }
    });
    this.mats = m;
    if (this.drawn?.skin) m.skin = this.drawn.skin as any;
  }
  morph(k: string, v: number) {
    this.mt[k] = v;
  }
  /** in a scene: who he has his eyes on */
  gaze: { x: number; y: number; z: number } | null = null;
  private gk = 0;
  private gy = 0;
  private gp = 0;
  /** people look at whoever is talking. The body keeps its pose; the neck and the head go round, a little late */
  private turnHead(dt: number) {
    const t = this.gaze;
    if (!t && this.gk < 0.01) return;
    const B = this.an.bones;
    if (!B.head || !B.neck) return;
    this.an.root.updateWorldMatrix(true, true);
    B.head.getWorldPosition(H1);
    B.neck.getWorldPosition(H2);
    let on = 0;
    if (t && (H1.y - H2.y) / (H1.distanceTo(H2) || 1) > 0.72) {
      const b = this.g.rotation.y,
        dx = t.x - H1.x,
        dz = t.z - H1.z,
        y = wrap(Math.atan2(dx, dz) - b);
      if (Math.abs(y) < 1.9 && Math.hypot(dx, dz) > 0.3) {
        on = 1;
        this.gy = damp(this.gy, clamp(y * 0.7, -0.62, 0.62), 4.5, dt);
        this.gp = damp(this.gp, clamp(Math.atan2(t.y - H1.y, Math.hypot(dx, dz)) * 0.7, -0.3, 0.26), 4.5, dt);
      }
    }
    this.gk = damp(this.gk, on, 3.4, dt);
    const b = this.g.rotation.y + this.gy;
    H2.set(Math.cos(b), 0, -Math.sin(b));
    for (const [n, k] of [
      ['neck', 0.45],
      ['head', 0.55],
    ] as [string, number][]) {
      twist(this.an, n, UP, this.gy * k * this.gk);
      twist(this.an, n, H2, -this.gp * k * this.gk);
    }
  }
  /** set while he is down: where the ground is under each part of him */
  air = 0;
  ground: ((x: number, z: number) => number) | null = null;
  update(dt: number) {
    this.an.update(dt);
    this.air = this.ground ? lay(this.an, this.ground, this.lod < 2) : 0;
    this.turnHead(dt);
    if (this.morphs.length || this.drawn) {
      this.blinkT -= dt;
      const b = this.blinkT < 0.12 ? 1 - Math.abs(this.blinkT - 0.06) / 0.06 : 0;
      if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3.5;
      for (const k of ['mouth', 'strain', 'fear', 'blink']) {
        // wide eyes still shut all the way
        const t = k === 'blink' ? Math.max(b, this.mt.blink || 0) * (1 + 0.3 * (this.mv.fear || 0)) : this.mt[k] || 0;
        const v = (this.mv[k] = k === 'blink' ? t : (this.mv[k] || 0) + (t - (this.mv[k] || 0)) * (1 - Math.exp(-14 * dt)));
        for (const m of this.morphs) {
          const i = m.morphTargetDictionary[k];
          if (i !== undefined) m.morphTargetInfluences[i] = v;
        }
      }
      this.drawn?.face(dt, this.mv.mouth, this.mv.strain, this.mv.fear, this.mv.blink);
    }
  }
  hold(o: T.Object3D, grip: string, left = false) {
    const h = left ? this.handL : this.hand;
    if (!h) return;
    h.add(o);
    const q = attach[grip];
    o.quaternion.set(q[0], q[1], q[2], q[3]);
    const s = new T.Vector3();
    h.updateWorldMatrix(true, false);
    h.getWorldScale(s);
    o.scale.setScalar(1 / s.x);
    o.position.set((left ? 0.03 : -0.03) / s.x, 0.098 / s.x, 0.004 / s.x);
  }
  bonePos(n: string, v = new T.Vector3()) {
    const b = this.an.bones[n];
    if (!b) return v.copy(this.g.position);
    return b.getWorldPosition(v);
  }
  dispose() {
    this.g.removeFromParent();
    this.g.traverse((o: any) => o.isSkinnedMesh && o.skeleton.dispose());
  }
}
