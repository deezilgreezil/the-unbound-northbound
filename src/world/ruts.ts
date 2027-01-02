import * as T from 'three';
import { noise2 } from '../core/math';
import type { Land } from './terrain';
/** Wheels have been along the roads: two dark lines pressed in the dirt, that come and go, and a hoofed track between them. Laid over the ground, and gone before the distance would make a pattern of them. */
const ROADS = new Set(['yard', 'field', 'road', 'lane', 'freight', 'barn', 'mill']);
export function ruts(l: Land) {
  const P: number[] = [],
    K: number[] = [],
    U: number[] = [];
  for (const [n, pts] of Object.entries(l.paths)) {
    if (!ROADS.has(n) || pts.length < 2) continue;
    const c = new T.CatmullRomCurve3(
        pts.map(([x, z]) => new T.Vector3(x, 0, z)),
        false,
        'centripetal',
      ),
      L = c.getLength(),
      N = Math.ceil(L / 0.55);
    // one cart kept to the middle; another swung wide of it
    for (const [off, w, sd] of [
      [-0.74, 0.13, 1],
      [0.74, 0.13, 2],
      [-0.28, 0.1, 5],
      [1.2, 0.1, 6],
    ]) {
      let prev: number[] | null = null;
      for (let i = 0; i <= N; i++) {
        const t = i / N,
          q = c.getPointAt(t),
          d = c.getTangentAt(t),
          sway = sd > 4 ? 0.7 * (noise2(t * L * 0.06, sd > 4 ? 3 : 1) - 0.5) * 2 : 0.14 * Math.sin(t * L * 0.4),
          o = off + sway,
          nx = -d.z,
          nz = d.x,
          a = Math.max(0, noise2(t * L * 0.16, sd * 9.1) * 1.9 - (sd > 4 ? 0.85 : 0.5)) * Math.min(1, t * 8, (1 - t) * 8),
          v: number[] = [];
        for (const s of [-1, 1]) {
          const x = q.x + nx * (o + s * w),
            z = q.z + nz * (o + s * w);
          v.push(x, l.height(x, z) + 0.018, z);
        }
        v.push(Math.min(1, a), t * L);
        if (prev && (prev[6] > 0 || v[6] > 0)) {
          const A = prev;
          const put = (m: number[], s: number) => (P.push(m[s * 3], m[s * 3 + 1], m[s * 3 + 2]), K.push(m[6]), U.push(s, m[7]));
          put(A, 0), put(A, 1), put(v, 1), put(A, 0), put(v, 1), put(v, 0);
        }
        prev = v;
      }
    }
  }
  if (!P.length) return null;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('k', new T.Float32BufferAttribute(K, 1));
  g.setAttribute('q', new T.Float32BufferAttribute(U, 2));
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.CustomBlending,
      blendSrc: T.DstColorFactor,
      blendDst: T.ZeroFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
      vertexShader: `attribute float k; attribute vec2 q; varying float vK,vD; varying vec2 vQ; void main(){ vK=k; vQ=q; vec4 m=viewMatrix*vec4(position,1.); vD=-m.z; gl_Position=projectionMatrix*m; gl_Position.z-=.0012*gl_Position.w; }`,
      fragmentShader: `varying float vK,vD; varying vec2 vQ; float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ float e=abs(vQ.x-.5)*2.+(n(vQ*vec2(3.,2.6))-.5)*.9; float a=smoothstep(1.,.72,e)*smoothstep(.12,.3,vK+(n(vQ*vec2(2.,1.1)+7.)-.5)*.5)*(1.-smoothstep(13.,30.,vD)); float lip=smoothstep(.34,.6,e)*a; gl_FragColor=vec4(vec3(1.-a*(.5-.16*lip)),1.); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 1;
  m.name = 'ruts';
  return m;
}
