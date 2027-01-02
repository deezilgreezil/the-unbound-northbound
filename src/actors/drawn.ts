import * as T from 'three';
import { assets } from '../core/assets';
import { hullMat, inkify } from '../render/ink';
/** People painted from their own approved drawings: whole drawn faces instead of moving a mesh, and cloth that hangs from them.
 *  Fitted to this skeleton by fit_to_skeleton.py in the owner's art kit; tools/unpack_drawn.mjs takes the sheets out of the model. */
type Axes = Record<string, number[][]>;
/** what each of them brought: the way their extra joints are turned, and, for somebody the Root took, a second pair of sheets */
interface Brought { axes: Axes; taken: { b: T.Texture; f: T.Texture } | null }
const brought = new Map<string, Brought>();
/** the gray creeps in along the veins first; where the two sheets differ is skin, and there the heat under it shows */
const turning = (s: any, map: T.Texture, turn: { value: number }, hot: { value: T.Color }) => {
  s.uniforms.uTk = { value: map };
  s.uniforms.uTurn = turn;
  s.uniforms.uHot = hot;
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform sampler2D uTk; uniform float uTurn; uniform vec3 uHot; float tkS=0.;')
    .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 tk=texture2D(uTk,vMapUv).rgb; tkS=smoothstep(.015,.07,distance(tk,diffuseColor.rgb)); diffuseColor.rgb=mix(diffuseColor.rgb,tk,smoothstep(0.,1.,clamp(uTurn*1.7-.7*smoothstep(.10,.34,tk.g),0.,1.))); }')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uHot*tkS;');
};
/** covered cloth loses to whatever covers it, by a hand's breadth */
const BEHIND = '{ vec4 bq=projectionMatrix*vec4(mvPosition.xy,mvPosition.z-.11*_ink.w,1.); gl_Position.z=bq.z/bq.w*gl_Position.w; }';
/** a bright rim suits a coat; on the small folds of an ear it breaks into sparks, like jewelry he does not wear. y is his own standing height in the model.
 *  Hair and beard are drawn nearly flat, so a hard shadow across them reads as a strap: it is let go soft there */
const quiet = (s: any) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHd;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHd=smoothstep(1.50,1.54,position.y);');
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vHd; float iFace=0.;')
    // the sheet's alpha holds how dark each painted fold is: under a lamp that shines straight on it, the painted shadow lets go
    .replace(' iOn+=L.color*k', ' iFace+=dot(L.color,vec3(.3,.55,.15))*smoothstep(.55,.92,n); iOn+=L.color*k')
    .replace('float lit=smoothstep', 'iB/=pow(mix(1.,clamp(diffuseColor.a,.5,1.),.8*clamp(iFace/max(a,1e-4),0.,1.)),2.2);\n float lit=smoothstep')
    .replace('min(iRim*inkRim*.26', 'min(iRim*inkRim*mix(.26,.04,vHd)')
    .replace('mix(S1,L1,lit);', 'mix(mix(S1,L1,vHd*.78*(1.-smoothstep(.02,.06,max(iB.r,max(iB.g,iB.b))))),L1,lit);')
    // the drawings keep a soft brown light along the edge of his hair
    .replace('outgoingLight+=totalEmissiveRadiance; }', `{ float hr=vHd*smoothstep(1.60,1.66,vHy)*(1.-smoothstep(.012,.03,max(iB.r,max(iB.g,iB.b))))*smoothstep(.66,.72,1.-saturate(dot(normal,normalize(vViewPosition)))); outgoingLight=mix(outgoingLight,vec3(.075,.050,.044)*(.14+1.12*lev),hr*.85); }
 outgoingLight+=totalEmissiveRadiance; }`);
  s.vertexShader = s.vertexShader.replace('varying float vHd;', 'varying float vHd; varying float vHy;').replace('vHd=smoothstep', 'vHy=position.y; vHd=smoothstep');
  s.fragmentShader = s.fragmentShader.replace('varying float vHd;', 'varying float vHd; varying float vHy;');
};
/** his drawings are warm in the shade and bright in the light. The night's blue still reaches him, over paint that keeps its own color */
const warm = (s: any) =>
  (s.fragmentShader = s.fragmentShader
    .replace('S1=iB*inkSh*(.07+.92*lev)', 'S1=iB*mix(inkSh*1.25,vec3(.66,.55,.54),.72)*(.10+1.06*lev)')
    .replace('L1=iB*hue*(.14+1.12*lev)', 'L1=iB*mix(vec3(1.),hue,.8)*(.18+1.30*lev)'));
/** how wet he is, 0 to 1. Rain takes the shoulders first and works down; cloth goes dark and his skin only shines */
export const soak = { value: 0 };
const rained = (s: any) => {
  s.uniforms.uSoak = soak;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSk=position;');
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uSoak; varying vec3 vSk; float skW=0.;')
    .replace(
      '#include <lights_physical_fragment>',
      `if(uSoak>.01){ float e=sin(vSk.x*31.+vSk.z*17.)*.5+sin(vSk.x*67.-vSk.z*41.+vSk.y*9.)*.3; float y=mix(1.62,-.1,uSoak*1.25)+e*.045; skW=smoothstep(y-.012,y+.012,vSk.y)*(1.-smoothstep(1.57,1.61,vSk.y));
 vec3 c=diffuseColor.rgb; float mx=max(c.r,max(c.g,c.b)),sat=(mx-min(c.r,min(c.g,c.b)))/max(mx,1e-3); float cloth=max(1.-smoothstep(.62,.80,sat),step(c.r,c.b)); diffuseColor.rgb*=mix(vec3(1.),mix(vec3(mix(.72,1.,smoothstep(1.46,1.52,vSk.y))),vec3(.40,.43,.52),cloth),skW); }
#include <lights_physical_fragment>
material.roughness=mix(material.roughness,.34,skW*.8);`,
    );
};
const behind = (s: any) =>
  (s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 _ink;')
    .replace('#include <project_vertex>', '#include <project_vertex>\n' + BEHIND));
const hulls: Record<string, T.Material> = {};
/** the game's own outline, with the same rule about what is covered. flat: a short-haired crown, which needs its far side too */
export function drawnHull(name: string): T.Material {
  const flat = name === 'isaiah',
    key = flat ? 'flat' : 'round';
  if (hulls[key]) return hulls[key];
  const a = hullMat(true) as any,
    m = a.clone();
  m.onBeforeCompile = (s: any, r: any) => {
    a.onBeforeCompile.call(m, s, r);
    behind(s);
    // near to, his line is as thick against him as the pen was against the drawing
    s.vertexShader = s.vertexShader.replace('hPx*3.9*wv*clamp(1.9/gl_Position.w,.34,1.)', 'max(hPx*3.9*clamp(1.9/gl_Position.w,.34,1.),min(.0068*projectionMatrix[1][1]*.5*hRes.y/gl_Position.w,hPx*7.))*wv')
      // the crown is nearly flat: seen edge on, its far side alone leaves the line full of holes
      .replace('vec3 q=-transformedNormal', 'vec3 q=transformedNormal')
      .replace('varying vec3 vHv;', 'varying vec3 vHv; varying float vCr;').replace('vHv=mvPosition.xyz;', 'vHv=mvPosition.xyz; vCr='+(flat?'smoothstep(1.845,1.865,position.y)':'0.')+';')
      .replace('{ vec4 zq=projectionMatrix*vec4(mvPosition.xy,mvPosition.z-.005*gl_Position.w*gl_Position.w,1.); gl_Position.z=zq.z/zq.w*gl_Position.w; }', '{ vec4 zq=projectionMatrix*vec4(mvPosition.xy,mvPosition.z-.005*gl_Position.w*gl_Position.w,1.); gl_Position.z=zq.z/zq.w*gl_Position.w; } if(vCr>0.){ vec4 cq=projectionMatrix*vec4(mvPosition.xy,mvPosition.z-.05*vCr,1.); gl_Position.z=cq.z/cq.w*gl_Position.w; }');
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vHv;', 'varying vec3 vHv; varying float vCr;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(gl_FrontFacing&&vCr<.5) discard;');
  };
  m.side = T.DoubleSide;
  m.customProgramCacheKey = () => 'hull-drawn-' + key;
  return (hulls[key] = m);
}
export async function loadDrawn(name: string) {
  const g = await assets.loadPak(`pak/${name}_drawn.pak`, name + '_drawn');
  const [b, f] = await Promise.all([g.sheet(name + '_drawn_taken_b.webp'), g.sheet(name + '_drawn_taken_f.webp')]);
  brought.set(name, { axes: g.axes, taken: b && f ? { b, f } : null });
  const mats: Record<string, T.Material> = {};
  g.scene.traverse((o: any) => {
    if (!o.isSkinnedMesh) return;
    const face = o.material.name === 'face',
      m = o.material as T.MeshStandardMaterial,
      I = o.geometry.getAttribute('_ink'),
      hn = new Float32Array(I.count * 3);
    m.name = face ? 'drawnface' : 'drawn';
    m.envMapIntensity = 0;
    m.map!.anisotropy = 4;
    // the line swells along normals already welded when the model was built
    for (let i = 0; i < I.count; i++) {
      const l = Math.hypot(I.getX(i), I.getY(i), I.getZ(i)) || 1;
      hn.set([I.getX(i) / l, I.getY(i) / l, I.getZ(i) / l], i * 3);
    }
    o.geometry.setAttribute('hn', new T.BufferAttribute(hn, 3));
    if (!face) {
      m.onBeforeCompile = behind;
      m.customProgramCacheKey = () => 'drawn';
      inkify(m, 'body');
      const k = m.onBeforeCompile;
      const wet = name === 'isaiah';
      if (wet) m.customProgramCacheKey = () => 'inkbodydrawn-wet';
      m.onBeforeCompile = (s, r) => (k.call(m, s, r), quiet(s), warm(s), wet && rained(s));
    }
    mats[m.name] = m;
    o.frustumCulled = false;
    o.receiveShadow = true;
  });
  return { scene: g.scene as T.Object3D, mats, light: g.light };
}
/** upper drawings: 0 calm 1 angry 2 afraid 3 shouting 4 soft 5 shut 6 worried 7 warm 8 hurt 9 shut, stern 10 shut, sad 11 half shut; 12, in both: his own profile
 *  lower drawings: 0 closed 1 set hard 2 afraid 3 shouting 4 talking 5 open 6 frown 7 smile 8 gritted */
const JAW = [0, 0, 0.02, 0.07, 0.03, 0.05, 0, 0, 0.03];
const v = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()];
const q = [new T.Quaternion(), new T.Quaternion()];
interface Link { b: T.Object3D; rest: T.Vector3; len: number; tip: T.Vector3; vel: T.Vector3; k: number; c: number; hang: number; legs: boolean; on: boolean }
const HANG: Record<string, [number, number, number, boolean]> = { a: [165, 15, 0.42, true], k: [150, 8, 0.35, false], b: [70, 5, 0.75, false], po: [110, 7, 0.65, false], ch: [60, 2.6, 1, false] };
export class Drawn {
  private pair = { value: new T.Vector2() };
  private want = new T.Vector2();
  private side = false;
  private links: Link[] = [];
  private jaw: T.Object3D;
  private brow: T.Object3D;
  private browAt: T.Vector3;
  private up: T.Vector3;
  private jx = 0;
  private by = 0;
  private t = 0;
  private axes: Axes;
  /** how far the Root has him, 0 to 1, and how hot it runs under the skin. Only for somebody drawn both ways */
  readonly turn = { value: 0 };
  private hot = { value: new T.Color(0, 0, 0) };
  readonly skin: { emissive: T.Color; emissiveIntensity: number } | null = null;
  constructor(
    name: string,
    private bones: Record<string, T.Object3D>,
    private root: T.Object3D,
    body: T.Object3D,
  ) {
    const mine = brought.get(name)!,
      tk = mine.taken;
    this.axes = mine.axes;
    if (tk) {
      const hot = this.hot.value;
      // the same handle the other Hollow give for the glow under their skin
      this.skin = {
        emissive: new T.Color(0.32, 0.05, 0.015),
        get emissiveIntensity() {
          return 0;
        },
        set emissiveIntensity(x: number) {
          hot.copy(this.emissive).multiplyScalar(x * 0.55);
        },
      };
      body.traverse((o: any) => {
        if (!o.isSkinnedMesh || o.material.name !== 'drawn') return;
        const was = o.material,
          m = was.clone();
        m.onBeforeCompile = (s: any, r: any) => (was.onBeforeCompile.call(m, s, r), turning(s, tk.b, this.turn, this.hot));
        m.customProgramCacheKey = () => was.customProgramCacheKey() + '-tk';
        o.material = m;
      });
    }
    body.traverse((o: any) => {
      if (!o.isSkinnedMesh || o.material.name !== 'drawnface') return;
      const m = o.material.clone(),
        u = this.pair;
      m.onBeforeCompile = (s: any) => {
        s.uniforms.uPair = u;
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nuniform vec2 uPair;')
          .replace('#include <uv_vertex>', '#include <uv_vertex>\n{ bool up=uv.y<.25; float k=up?uPair.x:uPair.y; vMapUv+=vec2(mod(k,4.)*.25,floor(k*.25+.001)*(up?127.:196.)/1344.); }');
      };
      m.customProgramCacheKey = () => 'drawnface' + (tk ? '-tk' : '');
      o.material = inkify(m, 'body');
      const k = m.onBeforeCompile,
        out = this.own('x_brow', 0, 0, 1),
        d = new T.Vector3(),
        e = new T.Vector3();
      m.onBeforeCompile = (s: any, r: any) => {
        k.call(m, s, r);
        warm(s);
        if (tk) turning(s, tk.f, this.turn, this.hot);
      };
      // an eye drawn from the front lies flat seen from the side: there he wears the eye and nose of his profile drawing
      o.onBeforeRender = (_r: any, _s: any, cam: T.Camera) => {
        const b = this.brow;
        d.copy(out).transformDirection(b.matrixWorld);
        e.setFromMatrixPosition(cam.matrixWorld).sub(d.length() ? v[0].setFromMatrixPosition(b.matrixWorld) : v[0]).normalize();
        const c = d.dot(e);
        this.side = c < (this.side ? 0.44 : 0.36);
        const w = this.want;
        u.value.set(this.side && (w.x < 2 || w.x === 4 || w.x === 7) ? 12 : w.x, this.side && (w.y < 2 || w.y === 6 || w.y === 7) ? 12 : w.y);
        o.material.uniformsNeedUpdate = true;
      };
    });
    this.jaw = bones.x_jaw;
    this.brow = bones.x_brow;
    this.browAt = this.brow.position.clone();
    this.up = this.own('x_brow', 0, 1, 0);
    for (const n in bones) {
      if (!n.startsWith('x_') || n === 'x_jaw' || n === 'x_brow') continue;
      const kid = bones[n].children.find((c) => c.name.startsWith('x_')),
        h = HANG[n.startsWith('x_ch') ? 'ch' : n.startsWith('x_po') ? 'po' : n[2]];
      const rest = kid ? kid.position.clone() : n.startsWith('x_a') ? this.own(n, 0, -0.17, 0.004) : n.startsWith('x_ch') ? this.own(n, 0, -0.055, 0) : n.startsWith('x_po') ? this.own(n, 0.01, -0.13, 0) : this.own(n, 0, -0.06, 0.004);
      this.links.push({ b: bones[n], rest, len: rest.length(), tip: new T.Vector3(), vel: new T.Vector3(), k: h[0], c: h[1], hang: h[2], legs: h[3], on: false });
    }
  }
  /** which way his face is turned, out in the world */
  facing(out: T.Vector3) {
    return out.copy(this.own('x_brow', 0, 0, 1)).transformDirection(this.brow.matrixWorld);
  }
  /** a direction in the drawing, in this joint's own axes */
  private own(n: string, x: number, y: number, z: number) {
    const a = this.axes[n];
    return new T.Vector3(a[0][0] * x + a[0][1] * y + a[0][2] * z, a[1][0] * x + a[1][1] * y + a[1][2] * z, a[2][0] * x + a[2][1] * y + a[2][2] * z);
  }
  /** the game's own four feelings, answered with whole drawings */
  face(dt: number, mouth: number, strain: number, fear: number, blink: number) {
    const hard = strain > 0.25,
      sad = fear > 0.3;
    if (this.turn.value > 0.6) {
      // taken over he has three faces: still, teeth bared, and crying out. Nothing in him blinks
      const cry = mouth > 0.5;
      this.want.set(strain > 0.25 ? 1 : cry ? 2 : 0, cry ? 3 : mouth > 0.12 || strain > 0.5 ? 8 : 0);
      this.jx += ((cry ? 0.07 : 0) - this.jx) * (1 - Math.exp(-26 * dt));
      this.jaw.rotation.x = this.jx;
      return;
    }
    const up = blink > 0.75 ? (hard ? 9 : sad ? 10 : 5) : blink > 0.3 && !hard ? 11 : hard ? (mouth > 0.5 ? 3 : 1) : sad ? (fear > 0.55 ? 2 : 6) : mouth > 0.55 ? 8 : 0;
    const lo = mouth > 0.55 ? (hard ? 3 : 5) : mouth > 0.38 ? 5 : mouth > 0.12 ? (sad ? 2 : 4) : hard ? (strain > 0.8 ? 8 : 1) : sad ? 6 : 0;
    this.want.set(up, lo);
    const k = 1 - Math.exp(-26 * dt);
    this.jx += (JAW[lo] - this.jx) * k;
    this.by += ((up === 1 || up === 3 || up === 8 ? -0.0022 : up === 2 || up === 6 || up === 10 ? 0.003 : 0) - this.by) * k;
    this.jaw.rotation.x = this.jx;
    this.brow.position.copy(this.browAt).addScaledVector(this.up, this.by);
  }
  private drape(p: T.Vector3, a: T.Vector3, b: T.Vector3, r0: number, r1: number, fx: number, fz: number) {
    const d = v[3].subVectors(b, a),
      len = d.length();
    d.divideScalar(len);
    const o = v[2].subVectors(p, a),
      u = Math.min(1, Math.max(0, o.dot(d) / len)),
      r = r0 + (r1 - r0) * u;
    o.addScaledVector(d, -u * len);
    const n = v[4].set(fx, 0, fz);
    n.addScaledVector(d, -n.dot(d));
    if (n.lengthSq() < 0.02) n.set(0, 1, 0);
    n.normalize();
    const f = o.dot(n);
    o.addScaledVector(n, -f).addScaledVector(d, -o.dot(d));
    const side = o.length();
    if (side > r) return;
    const need = Math.sqrt(r * r - side * side);
    if (f < need) p.addScaledVector(n, need - f);
  }
  private was = new T.Vector3();
  private leg: Record<string, T.Vector3> = {};
  /** after every pose and twist of the frame, so it hangs from where he really is */
  cloth(dt: number, wind = 0) {
    dt = Math.min(dt, 0.05);
    if (dt <= 0) return;
    this.t += dt;
    const R = this.root;
    R.updateMatrixWorld(true);
    if (R.position.distanceTo(this.was) > 1.5) for (const l of this.links) l.on = false;
    this.was.copy(R.position);
    const f = v[0].set(0, 0, 1).transformDirection(R.matrixWorld),
      fx = f.x,
      fz = f.z,
      g = this.leg;
    for (const n of ['thigh_L', 'shin_L', 'foot_L', 'thigh_R', 'shin_R', 'foot_R']) this.bones[n].getWorldPosition((g[n] ??= new T.Vector3()));
    // wind comes in breaths, mostly one way, and a soaked cloth answers it less
    const gust = Math.sin(this.t * 1.7) * 0.5 + Math.sin(this.t * 2.9 + 1) * 0.3,
      heavy = soak.value,
      blow = wind * (0.55 + 0.45 * Math.sin(this.t * 0.61) * Math.sin(this.t * 0.37 + 2)) * (1 - 0.4 * heavy),
      snap = Math.sin(this.t * 9.3) * 0.5 + Math.sin(this.t * 14.1 + 2) * 0.35;
    for (const l of this.links) {
      const at = v[0],
        want = v[1];
      l.b.parent!.getWorldQuaternion(q[0]);
      l.b.getWorldPosition(at);
      want.copy(l.rest).applyQuaternion(q[0]).multiplyScalar(1 - l.hang);
      want.y -= l.len * l.hang;
      want.setLength(l.len);
      want.x += (gust * 0.018 + blow * (0.34 + 0.16 * snap) * (1.15 - l.hang)) * l.len;
      want.z += blow * (0.16 + 0.1 * snap) * (1.15 - l.hang) * l.len;
      want.add(at);
      if (!l.on) (l.on = true), l.tip.copy(want), l.vel.set(0, 0, 0);
      const n = dt > 0.02 ? 3 : 2,
        h = dt / n;
      for (let i = 0; i < n; i++) {
        l.vel.multiplyScalar(1 - l.c * h).addScaledVector(v[2].subVectors(want, l.tip), l.k * h);
        l.tip.addScaledVector(l.vel, h);
      }
      if (l.legs) {
        const x0 = l.tip.x,
          z0 = l.tip.z;
        for (const s of ['L', 'R']) {
          this.drape(l.tip, g['thigh_' + s], g['shin_' + s], 0.172, 0.118, fx, fz);
          this.drape(l.tip, g['shin_' + s], g['foot_' + s], 0.118, 0.09, fx, fz);
        }
        l.vel.x += (l.tip.x - x0) * 6;
        l.vel.z += (l.tip.z - z0) * 6;
      }
      const d = v[2].subVectors(l.tip, at);
      if (d.lengthSq() < 1e-8) d.set(0, -1, 0);
      d.normalize();
      const a = v[3].subVectors(want, at).normalize(),
        dot = d.dot(a),
        lim = l.legs ? -0.35 : 0.25;
      if (dot < lim) d.addScaledVector(a, lim - dot).normalize();
      l.tip.copy(at).addScaledVector(d, l.len);
      d.applyQuaternion(q[0].invert());
      l.b.quaternion.setFromUnitVectors(a.copy(l.rest).normalize(), d);
      l.b.updateMatrixWorld(true);
    }
  }
}
