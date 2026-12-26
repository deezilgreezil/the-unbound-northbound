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
  /** round the end of it first, when it is between them */
  via?: [number, number];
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
/** who he would be hiding from: whoever is nearest with a gun, and if nobody has one, whoever is nearest */
export function threat(x: number, z: number, max = 40): { x: number; z: number; gun: boolean } | null {
  const L: any[] = G.boss?.active && G.boss.alive ? [...G.enemies, G.boss] : G.enemies;
  let b: any = null,
    bd = 1e9;
  for (const e of L) {
    if (!e.alive || e.hiddenFoe) continue;
    let d = Math.hypot(e.pos.x - x, e.pos.z - z);
    if (d > max) continue;
    const gun = !!e.gun && !e.club;
    if (!gun) d += 14;
    if (d < bd) {
      bd = d;
      b = { x: e.pos.x, z: e.pos.z, gun };
    }
  }
  return b;
}
/** nothing between here and there that he would have to go round, climb or fall off */
function way(x: number, y: number, z: number, tx: number, tz: number) {
  const C = G.world.col,
    d = Math.hypot(tx - x, tz - z),
    n = Math.ceil(d / 0.28);
  let h = y;
  for (let i = 1; i <= n; i++) {
    const k = i / n,
      qx = x + (tx - x) * k,
      qz = z + (tz - z) * k,
      f = C.floor(qx, qz, h, 0.45).h;
    if (Math.abs(f - h) > 0.4 || f < WATER - 0.35 || C.blocked(qx, qz, f, 0.22)) return false;
    h = f;
  }
  return true;
}
/**
 * the best thing to get behind within a short run of here. `from` is who it has to stop; `dir` is the way he is looking or being pushed.
 * `min` and `cone` are for going from one piece of cover to the next: not this wall again, and only the way he is pushed.
 */
export function seekCover(x: number, y: number, z: number, reach: number, from: { x: number; z: number } | null, dir: [number, number], min = 0, cone = -2): Spot | null {
  const C = G.world.col,
    L: { x: number; z: number; nx: number; nz: number; k: number }[] = [];
  const add = (sx: number, sz: number, nx: number, nz: number) => {
    const dx = sx - x,
      dz = sz - z,
      d = Math.hypot(dx, dz);
    if (d > reach || d < min) return;
    const c = d > 0.3 ? (dx * dir[0] + dz * dir[1]) / d : 1;
    if (c < cone) return;
    if (from) {
      const fx = from.x - sx,
        fz = from.z - sz,
        l = Math.hypot(fx, fz) || 1,
        s = (fx * nx + fz * nz) / l;
      // it has to be between them; along the end of a wall is no good to anybody
      if (s > -0.35) return;
      if (l < 2.4) return;
      L.push({ x: sx, z: sz, nx, nz, k: d + (1 - c) * 0.7 + (1 + s) * 1.2 });
    } else L.push({ x: sx, z: sz, nx, nz, k: d + (1 - c) * 0.7 });
  };
  C.near(x, z, reach, (c: any) => {
    // how high it really stands is settled below, where he would be; the ground may fall away on the way there
    if (!c.shot || c.y1 < y - 1 || c.y0 > y + 1.3) return;
    if (c.kind) {
      if (c.r < 0.17) return;
      const ax = from ? c.x - from.x : x - c.x,
        az = from ? c.z - from.z : z - c.z,
        l = Math.hypot(ax, az) || 1;
      add(c.x + (ax / l) * (c.r + 0.33), c.z + (az / l) * (c.r + 0.33), ax / l, az / l);
      return;
    }
    const lx = (x - c.x) * c.c - (z - c.z) * c.s,
      lz = (x - c.x) * c.s + (z - c.z) * c.c;
    for (const s of [1, -1]) {
      if (c.hz > 0.24) {
        const q = Math.max(0, c.hz - 0.24),
          px = s * (c.hx + 0.33),
          pz = clamp(lz, -q, q);
        add(c.x + px * c.c + pz * c.s, c.z - px * c.s + pz * c.c, s * c.c, -s * c.s);
      }
      if (c.hx > 0.24) {
        const q = Math.max(0, c.hx - 0.24),
          px = clamp(lx, -q, q),
          pz = s * (c.hz + 0.33);
        add(c.x + px * c.c + pz * c.s, c.z - px * c.s + pz * c.c, s * c.s, s * c.c);
      }
    }
  });
  L.sort((a, b) => a.k - b.k);
  let n = 0;
  for (const q of L) {
    if (++n > 18) break;
    const f = C.floor(q.x, q.z, y, 0.6).h;
    if (Math.abs(f - y) > 1.7 || f < WATER - 0.35 || C.blocked(q.x, q.z, f, 0.24)) continue;
    const s = wall(q.x + q.nx * 0.12, f, q.z + q.nz * 0.12, -q.nx, -q.nz, 0.9);
    if (!s || s.nx * q.nx + s.nz * q.nz < 0.8 || C.blocked(s.x, s.z, f, 0.24)) continue;
    if (way(x, y, z, s.x, s.z)) return s;
    if (C.blocked(x, z, y, 0.24)) continue;
    // on the wrong side of it: is there a way round either end
    let b: [number, number] | null = null,
      bl = reach * 1.35;
    for (const e of [0.9, 1.5, 2.1])
      for (const k of [1, -1])
        for (const o of [0.1, 0.9]) {
          const vx = s.x - s.nz * k * e + s.nx * o - s.nx * 0.05,
            vz = s.z + s.nx * k * e + s.nz * o - s.nz * 0.05,
            l = Math.hypot(vx - x, vz - z) + Math.hypot(vx - s.x, vz - s.z);
          if (l < bl && way(x, y, z, vx, vz) && way(vx, C.floor(vx, vz, y, 0.6).h, vz, s.x, s.z)) {
            bl = l;
            b = [vx, vz];
          }
        }
    if (b) return { ...s, via: b };
  }
  return null;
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
