import * as T from 'three';
import { G } from '../game/ctx';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { clamp } from '../core/math';
import { WATER } from '../world/terrain';
/** Cover: anything solid that will stop a ball. Low, he gets down behind it; tall, he puts his back to it. */
export interface Spot {
  /** where he stands, and which way is out from the wall */
  x: number;
  z: number;
  nx: number;
  nz: number;
  low: boolean;
  /** how high it comes, from his feet */
  top: number;
}
const D: [number, number][] = [];
for (let i = 0; i < 12; i++) D.push([Math.sin((i / 12) * 6.2832), Math.cos((i / 12) * 6.2832)]);
/** what is there in this direction, if it would hide anybody */
function wall(x: number, y: number, z: number, dx: number, dz: number, max: number): Spot | null {
  const C = G.world.col,
    h = C.ray(x, y + 0.48, z, dx, 0, dz, max, 'shot');
  if (!h || Math.abs(h.ny) > 0.35) return null;
  const c: any = h.col;
  if (c && (c.tag || '').startsWith('door:') === false && c.kind === 1 && c.r < 0.17) return null;
  const l = Math.hypot(h.nx, h.nz) || 1,
    nx = h.nx / l,
    nz = h.nz / l;
  if (dx * nx + dz * nz > -0.45) return null;
  // how far up does it go
  const up = (k: number) => !!C.ray(h.x + nx * 0.3, y + k, h.z + nz * 0.3, -nx, 0, -nz, 0.55, 'shot');
  if (!up(0.68)) return null;
  const tall = up(1.5);
  let top = 2;
  if (!tall) {
    top = 0.7;
    while (top < 1.5 && up(top)) top += 0.08;
  }
  return { x: h.x + nx * 0.33, z: h.z + nz * 0.33, nx, nz, low: !tall, top };
}
/** the nearest of it, within a step */
export function findCover(reach = 0.95): Spot | null {
  const p = G.player.pos;
  let b: Spot | null = null,
    bd = 9;
  for (const [dx, dz] of D) {
    const s = wall(p.x, p.y, p.z, dx, dz, reach);
    if (!s) continue;
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d < bd && !G.world.col.blocked(s.x, s.z, p.y, 0.24)) {
      bd = d;
      b = s;
    }
  }
  return b;
}
/** the same wall, a little further along; nothing when it has run out */
export function along(s: Spot, x: number, z: number): Spot | null {
  const y = G.player.pos.y,
    q = wall(x + s.nx * 0.1, y, z + s.nz * 0.1, -s.nx, -s.nz, 0.8);
  if (!q || q.nx * s.nx + q.nz * s.nz < 0.6) return null;
  return q;
}
/** is there this between him and somebody at (x, z) */
export function shields(s: Spot, x: number, z: number) {
  const p = G.player.pos,
    dx = x - p.x,
    dz = z - p.z,
    l = Math.hypot(dx, dz) || 1;
  return (dx * s.nx + dz * s.nz) / l < -0.2;
}
/** wet enough to put on: the edge of any water, any low ground in the rain, and the places they have trodden to soup */
export function mudHere(x: number, z: number, y: number) {
  const W = G.world;
  for (const q of W.wallows) if (Math.hypot(x - q.x, z - q.z) < q.r + 0.15) return true;
  if (y < WATER - 0.12) return false;
  if (W.surf(x, z, y) !== 'mud') return false;
  return W.H(x, z) < WATER + 0.62 || G.pursuit.rainK() > 0.4;
}
export const mudU = { mudK: { value: 0 } };
/** painted over his skin and his clothes, thicker low down, cracking at the edges as it dries */
export const MUD_FRAG = `if(mudK>.001){ vec3 q=vMud; float a=mN(q.xz*7.+q.y*5.)*.55+mN(q.xy*15.+q.z*9.)*.30+mN(q.yz*34.+q.x*21.)*.15;
 float run=mN(vec2(q.x*22.+q.z*17.,q.y*3.)); float k=mudK*(1.06-.20*q.y)+(run-.5)*.16; float e=a-(1.02-k*.80); float m=smoothstep(-.012,.012,e);
 vec3 wet=vec3(.036,.0185,.0085),dry=vec3(.072,.040,.019); vec3 c=mix(wet,dry,smoothstep(.45,.62,mN(q.xy*11.+q.z*13.+4.))*.75); c*=1.-.6*(1.-smoothstep(.012,.05,e));
 float g=mN(vec2(q.x*30.+q.z*26.,q.y*8.)+3.); c+=vec3(.20,.16,.125)*smoothstep(.80,.84,g)*smoothstep(.04,.09,e);
 diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.80,mudK),c,m); }`;
export const MUD_HEAD = `uniform float mudK; varying vec3 vMud; float mH(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float mN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mH(i),mH(i+vec2(1,0)),f.x),mix(mH(i+vec2(0,1)),mH(i+vec2(1,1)),f.x),f.y);}`;
export function muddy(m: T.Material, face = false) {
  const was = m.onBeforeCompile,
    key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r);
    Object.assign(s.uniforms, mudU);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMud;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMud=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + MUD_HEAD)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + (face ? MUD_FRAG.replace('(1.06-', '(.66-') : MUD_FRAG));
  };
  m.customProgramCacheKey = () => 'mud' + face + key();
  m.needsUpdate = true;
}
/** down flat, a handful at a time */
export function smear(done: () => void) {
  const p = G.player;
  p.crouching = true;
  if (!p.use('interact', 1.5, done)) return;
  for (let i = 0; i < 4; i++)
    setTimeout(
      () => {
        if (!p.alive) return;
        sound.play('step_mud', { v: 0.9, r: 0.8 + i * 0.07 });
        G.stage.fx.dust(p.pos.x, p.pos.y + 0.4, p.pos.z, 3, 0.05, 0.12);
        mudU.mudK.value = clamp(Math.max(mudU.mudK.value, (i + 1) / 4));
      },
      250 + i * 300,
    );
  bus.emit('mudded');
}
