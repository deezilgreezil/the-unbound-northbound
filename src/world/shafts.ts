import * as T from 'three';
import { MOON } from '../render/fog';
import type { Collision } from './collision';
/** Moonlight (or the sun) coming in at the windows: a few faint sheets of light along the way it travels, and the shape of the window laid on the floor. Built once with the walls, drawn in one go. */
export interface Pane {
  c: T.Vector3;
  /** along the wall, and how wide and how high the opening is */
  u: T.Vector3;
  w: number;
  h: number;
}
export function shafts(panes: Pane[], col: Collision, indoors: (x: number, y: number, z: number) => boolean) {
  const P: number[] = [],
    A: number[] = [],
    Q: number[] = [],
    D = MOON.clone().negate(),
    up = new T.Vector3(0, 1, 0),
    v = new T.Vector3();
  const quad = (a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, k: number[], uv: number[]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const q = [a, b, c, d][i];
      P.push(q.x, q.y, q.z);
      A.push(k[i]);
      Q.push(uv[i * 2], uv[i * 2 + 1]);
    }
  };
  for (const p of panes) {
    // an upstairs nobody climbs to has no floor for it to fall on
    if (p.c.y - col.floor(p.c.x + D.x, p.c.z + D.z, p.c.y, 0.1).h > 2.6) continue;
    const n = new T.Vector3().crossVectors(p.u, up).normalize(),
      face = Math.abs(n.dot(MOON));
    if (face < 0.25) continue;
    const i = v.copy(p.c).addScaledVector(D, 0.9);
    if (!indoors(i.x, i.y, i.z)) continue;
    const o = v.copy(p.c).addScaledVector(D, -1.6);
    if (indoors(o.x, o.y, o.z) || !col.clear(p.c.x + MOON.x * 0.5, p.c.y + MOON.y * 0.5, p.c.z + MOON.z * 0.5, p.c.x + MOON.x * 5, p.c.y + MOON.y * 5, p.c.z + MOON.z * 5)) continue;
    const at = (a: number, b: number) => p.c.clone().addScaledVector(p.u, a * p.w * 0.46).addScaledVector(up, b * p.h * 0.46),
      // no further than what it lands on: the floor, or a wall across the room
      far = (q: T.Vector3) => {
        const f = col.floor(q.x + D.x * 1.2, q.z + D.z * 1.2, q.y, 0.1).h,
          run = q.y - f > 3.2 ? 0 : Math.min(6, (q.y - f) / MOON.y),
          s = q.clone().addScaledVector(D, 0.12),
          t = col.ray(s.x, s.y, s.z, D.x, D.y, D.z, run, 'sight')?.t ?? run;
        return { p: s.clone().addScaledVector(D, Math.max(0.3, Math.min(run, t) - 0.12)), on: t >= run - 0.05 };
      };
    for (let k = 0; k < 5; k++) {
      const a = -1 + k * 0.5,
        t = at(a, 1),
        b = at(a, -1),
        ft = far(t).p,
        fb = far(b).p;
      quad(t, b, fb, ft, [1, 1, 0, 0], [0.5, 0, 0.5, 1, 0.5, 1, 0.5, 0]);
    }
    const c = [at(-1, 1), at(1, 1), at(1, -1), at(-1, -1)].map(far);
    if (c.every((q) => q.on)) {
      for (const q of c) q.p.y = Math.max(...c.map((e) => e.p.y)) - 0.0;
      quad(c[0].p, c[1].p, c[2].p, c[3].p, [3, 3, 3, 3], [0, 0, 1, 0, 1, 1, 0, 1]);
    }
  }
  if (!P.length) return null;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('k', new T.Float32BufferAttribute(A, 1));
  g.setAttribute('q', new T.Float32BufferAttribute(Q, 2));
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: shaftU,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `attribute float k; attribute vec2 q; varying float vK,vD; varying vec2 vQ; void main(){ vK=k; vQ=q; vec4 m=viewMatrix*modelMatrix*vec4(position,1.); vD=-m.z; gl_Position=projectionMatrix*m; gl_Position.z-=.0006*gl_Position.w; }`,
      fragmentShader: `uniform vec3 tint; uniform float pow_; varying float vK,vD; varying vec2 vQ; void main(){ float a; if(vK>2.5){ vec2 p=abs(vQ-.5); a=smoothstep(.5,.47,max(p.x,p.y))*smoothstep(.02,.045,p.x)*smoothstep(.02,.045,p.y)*2.6; } else { float s=smoothstep(0.,.22,vQ.y)*smoothstep(1.,.78,vQ.y); a=s*(.15+.85*vK*vK)*.5*smoothstep(.3,1.3,vD); } gl_FragColor=vec4(tint*a*pow_,1.); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 4;
  m.name = 'shafts';
  return m;
}
export const shaftU = { tint: { value: new T.Color(0xa8c4ff) }, pow_: { value: 0.15 } };
