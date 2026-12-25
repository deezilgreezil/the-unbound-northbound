import * as T from 'three';
import { G, later } from '../game/ctx';
import { sound } from '../audio/audio';
import { settings } from '../core/settings';
import { dist2, wrap, yawOf } from '../core/math';
import type { Enemy } from './enemy';
/** Finishers: two figures move as one. The place decides which: a hearth, an anvil, a wall, or only his own hands and a chain.
 *  Men who hold the whip are broken with their own ironwork. The Hollow were taken first, so what they get is release. */
export interface Fin {
  id: string;
  a: string;
  v: string;
  dur: number;
  /** how far in front of him the other stands, and whether they face away */
  d: number;
  back?: boolean;
  side?: boolean;
  kill: number;
  cam: [number, number, number];
  marks: [number, (e: Enemy, c: Ctx) => void][];
  hammer?: boolean;
  chain?: boolean;
}
interface Ctx {
  at: T.Vector3;
}
const V = new T.Vector3();
const gore = () => settings.gore;
const thud = (k: number, stop: number) => {
  G.cam.shake(k);
  G.cam.punch = Math.max(G.cam.punch, k * 1.6);
  G.hitstop = Math.max(G.hitstop, stop);
  G.input.rumble(Math.min(1, k * 1.5), 0.6, 160);
};
const bone = (e: Enemy, v = 1) => {
  const p = e.chest(V);
  sound.play('hit', { x: p.x, y: p.y, z: p.z, v });
  if (gore()) sound.play('bone', { x: p.x, y: p.y, z: p.z, v });
};
const spray = (e: Enemy, n: number, up = 0) => {
  if (!gore()) return;
  const p = e.ch.bonePos('head', V),
    f = G.player.yaw;
  G.stage.fx.blood(p.x, p.y + up, p.z, Math.sin(f), Math.cos(f), n, e.dark);
};
const crack = (e: Enemy) => {
  bone(e);
  if (gore()) sound.play('splat', { v: 0.9 });
};
const iron = (e: Enemy, n: number) => {
  const p = e.ch.bonePos('head', V);
  G.stage.fx.sparks(p.x, p.y, p.z, n, 0, 0.6, 0, 1.6);
  sound.play('clang', { x: p.x, y: p.y, z: p.z, v: 1, r: 0.8 });
};
const effort = (v = 0.7) => sound.play('isa_effort', { v });
export const FINS: Record<string, Fin> = {
  knee: {
    id: 'knee', a: 'f_knee_a', v: 'f_knee_v', dur: 2.4, d: 1.02, kill: 1.58, cam: [1.15, 1.72, -0.05], hammer: true,
    marks: [
      [0.2, () => sound.play('whoosh', { v: 0.8 })],
      [0.32, (e) => (bone(e), spray(e, 5, -1), thud(0.4, 0.09), e.say('ov_hurt', 1))],
      [0.76, () => effort()],
      [0.88, (e) => (bone(e), spray(e, 16), thud(0.5, 0.12))],
      [1.42, () => sound.play('whoosh', { v: 1, r: 0.7 })],
      [1.58, (e) => (crack(e), spray(e, 34), thud(0.95, 0.2))],
    ],
  },
  anvil: {
    id: 'anvil', a: 'f_anvil_a', v: 'f_anvil_v', dur: 2.1, d: 0.74, side: true, kill: 1.29, cam: [2.35, 1.75, -0.12], hammer: true,
    marks: [
      [0.2, (e) => (effort(), e.say('ov_hurt', 0.8))],
      [0.46, (e) => (bone(e), sound.play('anvil', { v: 0.6, r: 0.7 }), spray(e, 10), thud(0.55, 0.1))],
      [1.16, () => sound.play('whoosh', { v: 1, r: 0.7 })],
      [1.29, (e) => (crack(e), sound.play('anvil', { v: 1, r: 0.86 }), spray(e, 40), G.stage.fx.sparks(V.x, V.y, V.z, 26, 0, 0.6, 0, 1.2), thud(1, 0.22))],
    ],
  },
  fire: {
    id: 'fire', a: 'f_fire_a', v: 'f_fire_v', dur: 2.5, d: 0.6, back: true, kill: 1.95, cam: [1.2, 1.75, -0.03],
    marks: [
      [0.2, () => effort()],
      [0.64, (e) => (bone(e, 0.7), e.say('ov_shout', 1), thud(0.5, 0.08), flare(e, 30))],
      [0.95, (e) => flare(e, 14)],
      [1.25, (e) => (e.say('ov_hurt', 1), flare(e, 14))],
      [1.55, (e) => flare(e, 12)],
      [1.95, (e) => (e.onFire = 3)],
    ],
  },
  chain: {
    id: 'chain', a: 'f_chain_a', v: 'f_chain_v', dur: 2.5, d: 0.42, back: true, kill: 1.82, cam: [2.2, 1.55, 0.04], chain: true,
    marks: [
      [0.2, () => sound.play('chain', { v: 1 })],
      [0.42, (e) => (sound.play('chain', { v: 0.9 }), e.say('ov_hurt', 0.6), thud(0.3, 0.05))],
      [0.95, () => effort(0.8)],
      [1.5, () => (effort(0.9), sound.play('chain', { v: 0.7 }))],
      [1.82, (e) => (gore() ? sound.play('bone', { v: 1 }) : 0, bone(e, 0.5), thud(0.6, 0.16))],
      [2.3, () => sound.play('collapse', { v: 0.25 })],
    ],
  },
  wall: {
    id: 'wall', a: 'f_wall_a', v: 'f_wall_v', dur: 2.4, d: 0.76, kill: 1.74, cam: [1.2, 1.5, 0.05], hammer: true,
    marks: [
      [0.28, (e) => (sound.play('wood', { v: 1 }), bone(e, 0.6), thud(0.5, 0.09))],
      [0.7, (e) => (effort(0.7), e.say('ov_hurt', 0.4))],
      [1.17, (e) => (bone(e), spray(e, 12), thud(0.5, 0.11))],
      [1.62, () => sound.play('whoosh', { v: 1, r: 0.75 })],
      [1.74, (e) => (crack(e), sound.play('wood', { v: 1 }), spray(e, 34), thud(0.95, 0.2))],
    ],
  },
  mercy: {
    id: 'mercy', a: 'f_mercy_a', v: 'f_mercy_v', dur: 3.7, d: 0.86, kill: 1.88, cam: [1.2, 1.7, -0.06], hammer: true,
    marks: [
      [0.3, () => sound.play('breath', { v: 0.7 })],
      [1.88, (e) => (sound.play('hit', { v: 0.8, r: 0.85 }), spray(e, 5), thud(0.3, 0.12))],
      [2.7, () => sound.play('cloth', { v: 0.6 })],
    ],
  },
  /** Crewe: leg, collar, crown. Iron on iron, until what holds him together lets go */
  crewe: {
    id: 'crewe', a: 'f_knee_a', v: 'f_knee_v', dur: 2.5, d: 1.12, kill: 1.58, cam: [1.15, 2.15, 0.02], hammer: true,
    marks: [
      [0.2, () => sound.play('whoosh', { v: 0.9, r: 0.8 })],
      [0.32, (e) => (bone(e), iron(e, 24), spray(e, 8, -1), thud(0.7, 0.13), e.say('warden_hurt', 1))],
      [0.76, () => effort(0.9)],
      [0.88, (e) => (bone(e), iron(e, 34), spray(e, 22), thud(0.8, 0.16), e.say('warden_grunt', 1))],
      [1.2, () => ((G.slow = 0.35), (G.slowT = 0.5), sound.play('chain', { v: 1 }))],
      [1.42, () => sound.play('whoosh', { v: 1, r: 0.6 })],
      [1.58, (e) => (crack(e), iron(e, 60), spray(e, 60), G.stage.fx.embers(V.x, V.y, V.z, 0.6, 50), thud(1, 0.3), sound.play('crash', { v: 0.8 }))],
    ],
  },
  /** when there is no time, or the player has asked for less */
  swift: {
    id: 'swift', a: 'finisher', v: 'kneel_loop', dur: 1.7, d: 1.0, kill: 0.78, cam: [0.5, 2.2, -0.03], hammer: true,
    marks: [
      [0.6, () => sound.play('whoosh', { v: 0.9, r: 0.75 })],
      [0.78, (e) => (crack(e), spray(e, 22), thud(0.7, 0.15))],
    ],
  },
};
const flare = (e: Enemy, n: number) => {
  const p = e.ch.bonePos('head', V);
  for (let i = 0; i < n; i++) G.stage.fx.embers(p.x, p.y, p.z, 0.35, 1);
  G.stage.fx.sparks(p.x, p.y, p.z, 12, 0, 1, 0, 0.8);
  sound.play('ignite', { v: 0.9, r: 0.7 });
};
export interface Anchor {
  x: number;
  z: number;
  yaw: number;
}
let last = '';
/** choose by who it is, who else is close, and what is within reach */
export function choose(e: Enemy): { f: Fin; a: Anchor } {
  const p = G.player,
    yaw = yawOf(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
  const here: Anchor = { x: p.pos.x, z: p.pos.z, yaw };
  if ((e as any).isBoss) return { f: FINS.crewe, a: here };
  const crowd = G.enemies.some((o) => o !== e && o.alive && !o.hiddenFoe && o.alert === 'engaged' && dist2(o.pos.x, o.pos.z, p.pos.x, p.pos.z) < 6);
  if (!settings.gore) return { f: e.dark && !crowd ? FINS.mercy : FINS.swift, a: here };
  if (e.dark) return { f: crowd ? FINS.swift : FINS.mercy, a: here };
  const R = G.world.ref,
    C = G.world.col,
    opts: { f: Fin; a: Anchor }[] = [];
  const reach = (x: number, z: number) => C.clear(p.pos.x, p.pos.y + 1.4, p.pos.z, x, p.pos.y + 1.4, z, 'solid');
  const A = R.anvil;
  if (A && dist2(A.x, A.z, e.pos.x, e.pos.z) < 2.6 && dist2(A.x, A.z, p.pos.x, p.pos.z) < 3.4) {
    // stand on whichever side he is already on
    let best: any = null;
    for (let k = 0; k < 4; k++) {
      const y = (k * Math.PI) / 2,
        x = A.x - Math.sin(y) * 0.74,
        z = A.z - Math.cos(y) * 0.74,
        d = dist2(x, z, p.pos.x, p.pos.z);
      const vx = A.x + Math.cos(y) * 0.78,
        vz = A.z - Math.sin(y) * 0.78;
      if (!C.blocked(x, z, p.pos.y, 0.24) && !C.blocked(vx, vz, p.pos.y, 0.2) && (!best || d < best.d)) best = { d, a: { x, z, yaw: y } };
    }
    if (best) opts.push({ f: FINS.anvil, a: best.a });
  }
  const F = R.forge;
  if (F && dist2(F.x, F.z, e.pos.x, e.pos.z) < 2.9) {
    // over the front lip of the hearth, or its open side
    for (const [ox, oz, y] of [
      [0.34, -1.62, 0],
      [1.84, -0.12, -Math.PI / 2],
    ]) {
      const x = F.x + ox,
        z = F.z + oz;
      if (!C.blocked(x, z, p.pos.y, 0.2) && reach(x, z)) {
        opts.push({ f: FINS.fire, a: { x, z, yaw: y } });
        break;
      }
    }
  }
  const sx = Math.sin(yaw),
    sz = Math.cos(yaw);
  const w = C.ray(e.pos.x, e.pos.y + 1.3, e.pos.z, sx, 0, sz, 1.5, 'solid');
  if (w && !w.col?.vault && Math.abs(w.ny) < 0.3) {
    const y = Math.atan2(-w.nx, -w.nz);
    const a = { x: w.x + w.nx * 1.12, z: w.z + w.nz * 1.12, yaw: y };
    // bare wall only: no bench or barrel in the way of either of them
    const free = (d: number, r: number) => !C.blocked(w.x + w.nx * d, w.z + w.nz * d, p.pos.y, r);
    if (Math.abs(wrap(y - yaw)) < 0.8 && free(1.12, 0.24) && free(0.4, 0.2)) opts.push({ f: FINS.wall, a });
  }
  const ask = (G as any).askFin && [...opts, { f: FINS.chain, a: here }, { f: FINS.knee, a: here }].find((o) => o.f.id === (G as any).askFin);
  if (ask) return ask;
  const own = [FINS.chain, FINS.knee].map((f) => ({ f, a: here }));
  const L = (opts.length ? opts : own).filter((o) => o.f.id !== last);
  const pick = L[Math.floor(Math.random() * L.length)] || own.find((o) => o.f.id !== last)!;
  last = pick.f.id;
  return pick;
}
/** where the other one belongs, given where he stands */
export function partner(f: Fin, a: Anchor) {
  const s = Math.sin(a.yaw),
    c = Math.cos(a.yaw);
  if (f.side) return { x: a.x + s * 0.74 + c * 0.78, z: a.z + c * 0.74 - s * 0.78, yaw: a.yaw - Math.PI / 2 };
  return { x: a.x + s * f.d, z: a.z + c * f.d, yaw: f.back ? a.yaw : a.yaw + Math.PI };
}
void later;
