import * as T from 'three';
import { Rng, dist2, distPath, fbm2, smooth } from '../core/math';
import { shared } from '../render/materials';
import { inkify } from '../render/ink';
import type { Collision } from './collision';
import { CREEK, DITCH, PATHS, WATER, landNow, splat, type PlantTools } from './terrain';
type Rect = [number, number, number, number];
/** alpha-card foliage with a cheap vertex sway and a push away from the player */
export function cardMat(tex: T.Texture, push: boolean) {
  const m = new T.MeshLambertMaterial({ map: tex, alphaTest: 0.42, side: T.DoubleSide, vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.time = shared.time;
    s.uniforms.wind = shared.wind;
    s.uniforms.pl = shared.player;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float time,wind; uniform vec3 pl; attribute float sway;')
      .replace(
        '#include <project_vertex>',
        `
 #ifdef USE_INSTANCING\n vec4 wq=modelMatrix*instanceMatrix*vec4(transformed,1.); vec3 ro=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;\n #else\n vec4 wq=modelMatrix*vec4(transformed,1.); vec3 ro=wq.xyz;\n #endif
 float g=sin(time*1.3+ro.x*.35+ro.z*.2)*.6+sin(time*3.1+wq.x*1.3+wq.z)*.25+.35; wq.xz+=vec2(.9,.45)*g*sway*.12*wind;
 ${push ? 'vec2 aw=wq.xz-pl.xz; float ad=length(aw); wq.xz+=aw/max(ad,.05)*smoothstep(.85,.1,ad)*.42*sway*step(abs(wq.y-pl.y),2.2); wq.y-=smoothstep(.7,.0,ad)*.2*sway*step(abs(wq.y-pl.y),2.);' : ''}
 vec4 mvPosition=viewMatrix*wq; gl_Position=projectionMatrix*mvPosition;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);')
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n diffuseColor.rgb*=1.75;');
  };
  m.customProgramCacheKey = () => 'card' + push;
  inkify(m);
  return m;
}
class G {
  p: number[] = [];
  n: number[] = [];
  u: number[] = [];
  c: number[] = [];
  s: number[] = [];
  i: number[] = [];
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    if (this.s.length) g.setAttribute('sway', new T.Float32BufferAttribute(this.s, 1));
    g.setIndex(this.i);
    return g;
  }
  card(o: T.Vector3, right: T.Vector3, up: T.Vector3, r: Rect, sh: number, s0: number, s1: number, nrm?: T.Vector3) {
    const b = this.p.length / 3;
    const N = nrm || new T.Vector3(0, 1, 0);
    const P = [
      o.clone().addScaledVector(right, -0.5),
      o.clone().addScaledVector(right, 0.5),
      o.clone().addScaledVector(right, 0.5).add(up),
      o.clone().addScaledVector(right, -0.5).add(up),
    ];
    const U = [
      [r[0], r[1]],
      [r[2], r[1]],
      [r[2], r[3]],
      [r[0], r[3]],
    ];
    P.forEach((v, k) => {
      this.p.push(v.x, v.y, v.z);
      this.n.push(N.x, N.y, N.z);
      this.u.push(...U[k]);
      const q = sh * (k < 2 ? 0.6 : 1);
      this.c.push(q, q, q);
      this.s.push(k < 2 ? s0 : s1);
    });
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  tube(pts: T.Vector3[], rad: number[], seg: number, vs = 0.5, flare = 0, rng?: Rng) {
    const b = this.p.length / 3;
    let len = 0;
    const x = new T.Vector3(1, 0, 0),
      z = new T.Vector3(),
      d = new T.Vector3();
    for (let k = 0; k < pts.length; k++) {
      d.copy(pts[Math.min(k + 1, pts.length - 1)])
        .sub(pts[Math.max(0, k - 1)])
        .normalize();
      x.addScaledVector(d, -x.dot(d)).normalize();
      z.crossVectors(x, d);
      if (k) len += pts[k].distanceTo(pts[k - 1]);
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * 6.2832;
        let r = rad[k];
        if (flare && k < 3) r *= 1 + flare * (1 - k / 3) * (0.5 + 0.5 * Math.sin(a * 5 + 1));
        const nx = Math.cos(a) * x.x + Math.sin(a) * z.x,
          ny = Math.cos(a) * x.y + Math.sin(a) * z.y,
          nz = Math.cos(a) * x.z + Math.sin(a) * z.z;
        this.p.push(pts[k].x + nx * r, pts[k].y + ny * r, pts[k].z + nz * r);
        this.n.push(nx, ny, nz);
        const reps = Math.max(1, Math.round(rad[0] * 6.28 * 0.7));
        this.u.push((i / seg) * reps, len * vs);
        const q = 0.5 + 0.5 * smooth(0, 1.4, pts[k].y);
        this.c.push(q, q, q);
      }
    }
    for (let k = 0; k < pts.length - 1; k++)
      for (let i = 0; i < seg; i++) {
        const a = b + k * (seg + 1) + i,
          c = a + seg + 1;
        this.i.push(a, a + 1, c, a + 1, c + 1, c);
      }
  }
}
/** three southern species, several shapes each */
function tree(kind: 'oak' | 'pine' | 'cypress' | 'dead', seed: number, C: Record<string, Rect>) {
  const r = new Rng(seed),
    bark = new G(),
    leaf = new G();
  const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
  const H =
      kind === 'pine' ? r.range(13, 17) : kind === 'cypress' ? r.range(11, 15) : kind === 'oak' ? r.range(8, 11) : r.range(6, 9),
    R = kind === 'oak' ? r.range(0.32, 0.5) : kind === 'cypress' ? r.range(0.34, 0.5) : r.range(0.2, 0.3);
  const bend = r.range(0.2, 1.1),
    ba = r.range(0, 6.3);
  const pts: T.Vector3[] = [],
    rad: number[] = [];
  const N = 9;
  for (let k = 0; k <= N; k++) {
    const t = k / N,
      h = t < 0.2 ? t * 0.6 * H : H * (0.12 + (t - 0.2) * 1.1);
    pts.push(
      V(
        Math.cos(ba) * bend * t * t + r.range(-0.08, 0.08) * k * 0.4,
        Math.min(h, H) - (k ? 0 : 0.6),
        Math.sin(ba) * bend * t * t + r.range(-0.08, 0.08) * k * 0.4,
      ),
    );
    rad.push(
      R *
        (kind === 'cypress' ? (k === 0 ? 2.3 : k === 1 ? 1.5 : k === 2 ? 1.12 : 1) : k === 0 ? 1.65 : k === 1 ? 1.15 : 1) *
        (1 - 0.82 * t ** 1.2),
    );
  }
  bark.tube(pts, rad, 8, 0.5, kind === 'cypress' ? 0.7 : 0.35);
  const at = (t: number) => {
    const q = t * N,
      i = Math.min(N - 1, q | 0);
    return pts[i].clone().lerp(pts[i + 1], q - i);
  };
  const cr = kind === 'dead' ? C.moss : C[kind];
  const nb = kind === 'pine' ? 16 : kind === 'dead' ? 7 : 13;
  for (let k = 0; k < nb; k++) {
    const t = kind === 'oak' ? r.range(0.33, 0.98) : kind === 'dead' ? r.range(0.4, 1) : r.range(0.45, 1);
    const o = at(t),
      a = k * 2.4 + r.range(-0.4, 0.4),
      L =
        (kind === 'oak' ? r.range(2, 4.4) : kind === 'pine' ? r.range(1.2, 2.6) * (1.3 - t * 0.7) : r.range(1.2, 2.8)) *
        (1.25 - 0.6 * t);
    const e = o.clone().add(V(Math.cos(a) * L, L * r.range(0.15, 0.6) * (kind === 'cypress' ? 0.5 : 1), Math.sin(a) * L));
    const m = o
      .clone()
      .lerp(e, 0.5)
      .add(V(r.range(-0.2, 0.2), r.range(-0.3, 0.1), r.range(-0.2, 0.2)));
    const br = R * (kind === 'oak' ? 0.42 : 0.28) * (1.15 - 0.8 * t);
    bark.tube([o, m, e], [br, br * 0.65, br * 0.16], 5, 0.6);
    if (kind !== 'dead') {
      const nc = kind === 'oak' ? 8 : 6;
      for (let q = 0; q < nc; q++) {
        const p = o
          .clone()
          .lerp(e, r.range(0.3, 1.1))
          .add(V(r.range(-0.8, 0.8), r.range(-0.5, 0.5), r.range(-0.8, 0.8)));
        const s = kind === 'oak' ? r.range(1.5, 2.7) : r.range(1.2, 2.1),
          b = r.range(0, 6.3),
          tl = r.range(-0.7, 0.7);
        const rt = V(Math.cos(b) * s, tl * 0.4, Math.sin(b) * s),
          up = V(-Math.sin(b) * tl * s * 0.6, s * 0.9, Math.cos(b) * tl * s * 0.6);
        const nn = p
          .clone()
          .sub(at(0.7))
          .normalize()
          .add(V(0, 0.8, 0))
          .normalize();
        leaf.card(p.addScaledVector(up, -0.5), rt, up, cr, r.range(0.55, 1), 0.7, 1, nn);
      }
    }
    // nothing hangs off a tree this far north
    if (
      !['ohio', 'harrow', 'deep', 'below', 'daybreak'].includes(landNow().id) &&
      (kind === 'oak' || kind === 'cypress' || kind === 'dead') &&
      r.next() < (kind === 'dead' ? 0.9 : 0.7)
    )
      for (let q = 0; q < 2; q++) {
        const p = m.clone().lerp(e, r.next()),
          l = r.range(1.1, 2.4),
          b = r.range(0, 6.3);
        leaf.card(
          p.clone().add(V(0, 0.1, 0)),
          V(Math.cos(b) * l * 0.45, 0, Math.sin(b) * l * 0.45),
          V(0, -l, 0),
          [C.moss[0], C.moss[3], C.moss[2], C.moss[1]],
          r.range(0.7, 1),
          0.1,
          1.6,
          V(0, 0.6, 0.6),
        );
      }
  }
  const far = new G();
  far.tube([pts[0], pts[1], pts[3], pts[6], pts[N]], [rad[0], rad[1], rad[3], rad[6], rad[N]], 5, 0.5);
  return { bark: bark.geo(), far: far.geo(), leaf: leaf.geo(), r: R * (kind === 'cypress' ? 1.25 : 1.05), kind };
}
export interface Zone {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
export class Plants {
  group = new T.Group();
  chunks: { m: T.InstancedMesh; x: number; z: number; far: number; hi?: T.BufferGeometry; lo?: T.BufferGeometry }[] = [];
  trees: { x: number; z: number; r: number }[] = [];
  constructor(
    tex: T.Texture,
    C: Record<string, Rect>,
    mats: Record<string, T.Material>,
    public col: Collision,
    clear: (x: number, z: number, r: number) => boolean,
    density = 1,
  ) {
    const tm = cardMat(tex, false),
      gm = cardMat(tex, true);
    const r = new Rng(4242);
    const kinds = {
      oak: [1, 3].map((s) => tree('oak', s, C)),
      pine: [4, 5].map((s) => tree('pine', s, C)),
      cypress: [6, 8].map((s) => tree('cypress', s, C)),
      dead: [9].map((s) => tree('dead', s, C)),
    } as const;
    type K = keyof typeof kinds;
    const H = col.ground,
      L = landNow(),
      first = L.id === 'ashcroft';
    const put = new Map<string, T.Matrix4[]>();
    const m4 = new T.Matrix4(),
      q = new T.Quaternion(),
      up = new T.Vector3(0, 1, 0);
    const CH = 34;
    const place = (k: K, x: number, z: number, s = 1) => {
      const v = r.int(0, kinds[k].length - 1);
      const key = `${k}|${v}|${Math.floor(x / CH)}|${Math.floor(z / CH)}`;
      let a = put.get(key);
      if (!a) put.set(key, (a = []));
      const sc = s * r.range(0.82, 1.18);
      q.setFromAxisAngle(up, r.range(0, 6.3));
      a.push(new T.Matrix4().compose(new T.Vector3(x, H(x, z) - 0.08, z), q, new T.Vector3(sc, sc * r.range(0.9, 1.15), sc)));
      const cr = kinds[k][v].r * sc;
      col.add({ kind: 1, x, z, r: cr, y0: H(x, z) - 1, y1: H(x, z) + 7, surf: 'wood' });
      this.trees.push({ x, z, r: cr });
    };
    const far = (x: number, z: number, d: number) => {
      for (let i = this.trees.length - 1; i >= 0; i--) if (dist2(x, z, this.trees[i].x, this.trees[i].z) < d) return false;
      return true;
    };
    const onPath = (x: number, z: number) => Math.min(...Object.values(L.paths).map((p) => distPath(x, z, p).d));
    let fputNow: (k: string, x: number, z: number, s?: number, tint?: number) => void = () => {};
    const tools: PlantTools = { r, place, far, clear, onPath, H, put: (k, x, z, sc) => fputNow(k, x, z, sc), density };
    if (!first) L.trees?.(tools);
    else {
      // the wood itself
      for (let n = 0; n < 2600; n++) {
        const x = r.range(-54, 54),
          z = r.range(-120, -22);
        const edge = Math.abs(x) > 40;
        const p = onPath(x, z);
        if (p < 2.1 || !clear(x, z, 1.6) || distPath(x, z, CREEK).d < 2.8) continue;
        const dens = smooth(0.32, 0.6, fbm2(x * 0.06 + 9, z * 0.06, 3));
        const gap = edge ? 2.3 : 3.1 + 3.4 * (1 - dens) + (p < 5 ? 0.6 : 0);
        if (!far(x, z, gap)) continue;
        const wet = H(x, z) < 0.15 && (z < -100 || distPath(x, z, CREEK).d < 9);
        place(wet ? 'cypress' : r.next() < 0.5 ? 'pine' : r.next() < 0.86 ? 'oak' : 'dead', x, z);
      }
      // field and yard margins, then the bayou
      for (let n = 0; n < 1500; n++) {
        const x = r.sign() * r.range(45, 58),
          z = r.range(-20, 134);
        if (!far(x, z, 3) || !clear(x, z, 1.5)) continue;
        place(r.next() < 0.55 ? 'oak' : 'pine', x, z);
      }
      for (let n = 0; n < 300; n++) {
        const x = r.range(-48, 48),
          z = r.range(124, 136);
        if (far(x, z, 3.3) && clear(x, z, 1.5)) place('oak', x, z);
      }
      for (const [x, z] of [
        [-6, 74],
        [14, 100],
        [-25, 98],
        [28, 62],
        [-40, 78],
      ])
        if (clear(x, z, 1)) place('oak', x, z, 1.15);
      for (let n = 0; n < 1500; n++) {
        const x = r.range(-54, 54),
          z = r.range(-216, -122);
        const g = z < -150;
        if (onPath(x, z) < 2.6 || !clear(x, z, 1.8) || (!g && Math.abs(x - 4) < 19)) continue;
        if (!far(x, z, Math.abs(x) > 34 ? 2.8 : 5.2)) continue;
        if (dist2(x, z, -10, -188) < 9) continue;
        place(g ? (r.next() < 0.8 ? 'cypress' : 'dead') : 'oak', x, z);
      }
    }
    for (const [k, a] of put) {
      const [kind, v] = k.split('|');
      const t = (kinds as any)[kind][+v];
      for (const [geo, mat, cast] of [
        [t.bark, mats[kind === 'pine' ? 'pine' : 'bark'], true],
        [t.leaf, tm, true],
      ] as any[]) {
        const im = new T.InstancedMesh(geo, mat, a.length);
        a.forEach((m, i) => im.setMatrixAt(i, m));
        im.computeBoundingSphere();
        im.castShadow = cast;
        im.receiveShadow = mat !== tm;
        im.matrixAutoUpdate = false;
        this.group.add(im);
        const s = im.boundingSphere!;
        this.chunks.push({
          m: im,
          x: s.center.x,
          z: s.center.z,
          far: 72 + s.radius * 0.6,
          ...(mat === tm ? {} : { hi: t.bark, lo: t.far }),
        });
      }
    }
    void m4;
    // undergrowth: crossed cards
    const tuft = (rc: Rect, w: number, h: number, n: number, sh = 1) => {
      const g = new G();
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI + 0.3;
        g.card(
          new T.Vector3(Math.sin(a * 5) * 0.08, -0.04, Math.cos(a * 5) * 0.08),
          new T.Vector3(Math.cos(a) * w, 0, Math.sin(a) * w),
          new T.Vector3(Math.cos(a + 1.5) * 0.12 * h, h, Math.sin(a + 1.5) * 0.12 * h),
          rc,
          sh,
          0,
          1,
        );
      }
      return g.geo();
    };
    const F: Record<string, T.BufferGeometry> = {
      fern: tuft(C.fern, 1.0, 0.55, 3),
      grass: tuft(C.grass, 0.95, 0.42, 3),
      shrub: tuft(C.shrub, 1.5, 1.35, 3, 0.9),
      weed: tuft(C.weed, 0.7, 0.95, 2),
      cotton: tuft(C.cotton, 1.02, 1.32, 3, 1.1),
      reed: tuft(C.reed, 1.0, 1.7, 2),
    };
    const fp = new Map<string, T.Matrix4[]>();
    const FC = 26;
    const fput = (fputNow = (k: string, x: number, z: number, s = 1, tint = 0) => {
      void tint;
      const key = `${k}|${Math.floor(x / FC)}|${Math.floor(z / FC)}`;
      let a = fp.get(key);
      if (!a) fp.set(key, (a = []));
      q.setFromAxisAngle(up, r.range(0, 6.3));
      a.push(new T.Matrix4().compose(new T.Vector3(x, H(x, z), z), q, new T.Vector3(s, s * r.range(0.8, 1.2), s)));
    });
    if (!first) L.growth?.(tools);
    else {
      for (let x = -42; x <= 42; x += 1.6)
        for (let z = -16; z < 24.5; z += 0.78) {
          const X = x + 0.8 + r.range(-0.12, 0.12),
            Z = z + r.range(-0.15, 0.15);
          if (distPath(X, Z, PATHS.field).d < 1.7 || distPath(X, Z, DITCH).d < 2.6 || !clear(X, Z, 0.5) || r.next() < 0.07)
            continue;
          fput('cotton', X, Z, r.range(0.82, 1.12));
        }
      const N = Math.round(15000 * density);
      for (let n = 0; n < N; n++) {
        const x = r.range(-50, 50),
          z = r.range(-215, 126);
        if (!clear(x, z, 0.35)) continue;
        const h = H(x, z);
        if (h < WATER - 0.35) continue;
        const p = onPath(x, z);
        if (p < 1.1) continue;
        const [lf, md, so, gr] = splat(x, z);
        if (so > 0.4) {
          continue;
        }
        const t = r.next();
        if (h < WATER + 0.25 || (z < -150 && h < 0)) {
          if (t < 0.6) fput('reed', x, z, r.range(0.7, 1.25));
          continue;
        }
        if (md > 0.6 && t < 0.86) continue;
        if (lf > 0.4) {
          t < 0.4
            ? fput('fern', x, z, r.range(0.7, 1.3))
            : t < 0.62
              ? fput('grass', x, z, r.range(0.6, 1))
              : t < 0.76 && p > 2
                ? fput('shrub', x, z, r.range(0.6, 1.1))
                : t < 0.86 && fput('weed', x, z, r.range(0.6, 1));
        } else if (gr > 0.2) {
          t < 0.72 ? fput('grass', x, z, r.range(0.6, 1.25)) : t < 0.93 && fput('weed', x, z, r.range(0.6, 1.1));
        }
      }
    }
    for (const [k, a] of fp) {
      const kind = k.split('|')[0];
      const im = new T.InstancedMesh(F[kind], gm, a.length);
      a.forEach((m, i) => im.setMatrixAt(i, m));
      im.computeBoundingSphere();
      im.receiveShadow = true;
      im.castShadow = kind === 'cotton';
      im.matrixAutoUpdate = false;
      this.group.add(im);
      const s = im.boundingSphere!;
      this.chunks.push({ m: im, x: s.center.x, z: s.center.z, far: (kind === 'cotton' ? 46 : 34) + s.radius });
    }
  }
  update(x: number, z: number, k = 1) {
    for (const c of this.chunks) {
      const d = dist2(x, z, c.x, c.z);
      c.m.visible = d < c.far * k;
      if (c.lo) c.m.geometry = d > 48 ? c.lo : c.hi!;
    }
  }
}
