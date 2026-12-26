import * as T from 'three';
import { G, later } from '../game/ctx';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { WATER } from '../world/terrain';
import { WEAPONS } from '../game/items';
import { settings } from '../core/settings';
import { dist2, wrap, yawOf } from '../core/math';
import type { Enemy } from './enemy';
import { steel } from './trap';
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
  /** what is in his hand, when it is not the hammer */
  tool?: string;
  /** where the other one is carried: time, forward, up */
  path?: [number, number, number][];
  /** no word, no crowd, nothing for anyone to hear */
  quiet?: boolean;
  /** he does not wait for it to finish before he can move off */
  slow?: boolean;
  /** he is put down hard, not finished: how much it takes out of him */
  spare?: number;
  /** the body rides just under the surface */
  float?: boolean;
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
    id: 'crewe', a: 'f_knee_a', v: 'f_knee_v', dur: 2.5, d: 1.24, kill: 1.58, cam: [1.15, 2.15, 0.02], hammer: true,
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
  /** empty hands: a leg behind his, and over he goes. It ends nothing, it only puts him on the ground */
  reap: {
    id: 'reap', a: 'f_reap_a', v: 'f_reap_v', dur: 1.45, d: 0.8, kill: 0.8, cam: [1.25, 1.95, -0.05], spare: 30,
    marks: [
      [0.1, () => sound.play('cloth', { v: 0.9 })],
      [0.42, () => (effort(0.7), sound.play('whoosh', { v: 0.6, r: 0.8 }))],
      [0.8, (e) => (sound.play('woodfall', { x: e.pos.x, y: e.pos.y, z: e.pos.z, v: 0.9, r: 0.75 }), sound.play('slam', { v: 0.8 }), bone(e, 0.5), G.stage.fx.dust(e.pos.x, e.pos.y + 0.05, e.pos.z, 14, 0.24, 0.5), thud(0.7, 0.12))],
    ],
  },
  /** collar in one fist, the other going in */
  beat: {
    id: 'beat', a: 'f_beat_a', v: 'f_beat_v', dur: 2.55, d: 0.95, kill: 1.6, cam: [1.2, 1.7, -0.05],
    marks: [
      [0.2, () => sound.play('cloth', { v: 0.8 })],
      [0.42, () => sound.play('whoosh', { v: 0.6, r: 1.1 })],
      [0.48, (e) => (bone(e, 0.9), spray(e, 9), thud(0.42, 0.08), e.say('ov_hurt', 0.9))],
      [0.88, (e) => (bone(e), spray(e, 14), thud(0.5, 0.1))],
      [1.32, () => effort(0.9)],
      [1.52, () => sound.play('whoosh', { v: 0.9, r: 0.8 })],
      [1.6, (e) => (crack(e), spray(e, 26), thud(0.9, 0.19))],
      [2.2, () => sound.play('collapse', { v: 0.4 })],
    ],
  },
  /** an arm round the throat from behind, held until he stops */
  sleep: {
    id: 'sleep', a: 'f_sleep_a', v: 'f_sleep_v', dur: 3.45, d: 0.4, back: true, kill: 2.1, cam: [2.1, 1.6, 0.02], quiet: true,
    marks: [
      [0.2, () => sound.play('cloth', { v: 0.9 })],
      [0.38, (e) => (e.say('ov_hurt', 0.35), thud(0.25, 0.04))],
      [0.7, () => effort(0.5)],
      [1.2, () => sound.play('cloth', { v: 0.7 })],
      [1.8, () => sound.play('breath', { v: 0.6 })],
      [2.9, () => sound.play('collapse', { v: 0.22 })],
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
const wet = (e: Enemy, n: number, k = 1) => {
  const p = e.ch.bonePos('head', V);
  G.stage.fx.splash(p.x, Math.max(WATER, p.y), p.z, n, k);
  sound.play('step_water', { x: p.x, y: p.y, z: p.z, v: 0.9 * k, r: 0.8 });
};
const bang = (e: Enemy, id: string, up: boolean) => {
  const P = G.player,
    big = id === 'shotgun',
    fx = Math.sin(P.yaw),
    fz = Math.cos(P.yaw);
  // from the end of the barrel, wherever the hand has taken it
  const g = (P as any).models[id] as T.Object3D;
  g.updateWorldMatrix(true, false);
  const { x, y, z } = g.localToWorld(new T.Vector3(0, big ? 0.03 : 0.07, big ? 0.95 : 0.33));
  G.inv.s.mags[id] = Math.max(0, (G.inv.s.mags[id] || 0) - 1);
  bus.emit('ammo');
  G.stage.fx.muzzle(x, y, z, up ? fx * 0.2 : fx, up ? 0.95 : 0, up ? fz * 0.2 : fz, big ? 1.7 : 1);
  const L = G.world.lights.add(x, y, z, 0xffc070, 34, 14, { prio: 99, flicker: 0 });
  later(() => G.world.lights.remove(L), 80);
  sound.play(id, { v: 1, wet: 0.3 });
  G.stats.shots++;
  G.stats.hits++;
  G.pursuit.noise(P.pos.x, P.pos.z, WEAPONS[id].noise, 'shot');
  if (gore()) {
    const c = e.chest(new T.Vector3());
    if (up) G.stage.fx.blood(x, y + 0.34, z, fx * 0.4, fz * 0.4, 34, e.dark);
    else for (let i = 0; i < 3; i++) G.stage.fx.blood(c.x, c.y + (i - 1) * 0.1, c.z, fx * 1.6, fz * 1.6, 22, e.dark);
    sound.play('splat', { v: 1 });
  }
};
/** the rest of the world drops away for a moment */
const hang = (t: number, k = 0.3) => {
  G.slowT = Math.max(G.slowT, t);
  G.slow = k;
};
const stab = (e: Enemy, n = 12) => {
  const p = e.chest(new T.Vector3());
  sound.play('flesh', { x: p.x, y: p.y, z: p.z, v: 1 });
  if (gore()) G.stage.fx.blood(p.x, p.y - 0.15, p.z, -Math.sin(G.player.yaw) * 0.5, -Math.cos(G.player.yaw) * 0.5, n, e.dark);
};
/** the open trap in his two hands, and then where it goes */
let held: ReturnType<typeof steel> | null = null;
function jaws(e: Enemy, k: number) {
  const c = k === 1 ? G.player.ch : e.ch;
  if (k === 1) {
    held?.g.removeFromParent();
    held = steel();
    // between his hands, wherever they are
    const m = held.g,
      L = new T.Vector3(),
      R = new T.Vector3(),
      f = new T.Vector3();
    m.children[1].onBeforeRender = () => {
      if ((m as any).on) return;
      const p = G.player.ch;
      p.bonePos('hand_L', L);
      p.bonePos('hand_R', R);
      m.position.copy(L).add(R).multiplyScalar(0.5);
      f.set(Math.sin(G.player.yaw), 0, Math.cos(G.player.yaw));
      m.position.addScaledVector(f, 0.12);
      m.rotation.set(1.2, G.player.yaw, 0, 'YXZ');
      m.scale.setScalar(0.86);
    };
    // it starts nowhere near him, and must not be thought out of the picture for that
    m.traverse((q) => (q.frustumCulled = false));
    G.scene.add(m);
    return;
  }
  if (!held) return;
  const g = held.g,
    h = c.head;
  (g as any).on = true;
  held.set(0.86);
  const s = new T.Vector3();
  h.updateWorldMatrix(true, false);
  h.getWorldScale(s);
  h.add(g);
  g.scale.setScalar(0.72 / s.x);
  g.position.set(0, -0.05 / s.x, 0.02 / s.x);
  g.rotation.set(0, 0, 0);
  held = null;
}
Object.assign(FINS, {
  // ---- the place
  well: {
    id: 'well', a: 'f_well_a', v: 'f_well_v', dur: 3.1, d: 0.62, back: true, kill: 1.4, cam: [1.05, 2.5, -0.16],
    path: [[0, 0, 0], [1.1, 0, 0], [1.4, 0.36, 0.62], [1.62, 0.92, 0.35], [2.5, 1.02, -4.5], [3.1, 1.02, -5]],
    marks: [
      [0.2, () => effort()],
      [0.56, (e: Enemy) => (bone(e), sound.play('slam', { v: 0.5 }), spray(e, 12), thud(0.55, 0.1), e.say('ov_hurt', 1))],
      [1.02, () => effort(0.9)],
      [1.4, (e: Enemy) => (sound.play('cloth', { v: 0.9 }), hang(0.4, 0.4), e.say('ov_shout', 1))],
      [2.45, (e: Enemy) => (sound.play('water', { v: 0.0 }), sound.play('step_water', { v: 1, r: 0.55, wet: 0.6 }), sound.play('hit', { v: 0.5, r: 0.6, wet: 0.6 }), G.cam.shake(0.3), (e.ch.g.visible = false))],
    ],
  },
  post: {
    id: 'post', a: 'f_post_a', v: 'f_post_v', dur: 2.5, d: 0.5, back: true, kill: 1.54, cam: [1.35, 1.65, -0.02],
    marks: [
      [0.48, (e: Enemy) => (bone(e), sound.play('wood', { v: 1 }), spray(e, 10), thud(0.5, 0.09), e.say('ov_hurt', 1))],
      [0.9, (e: Enemy) => (bone(e), sound.play('wood', { v: 1, r: 0.9 }), spray(e, 18), thud(0.65, 0.12))],
      [1.32, () => (effort(1), hang(0.3, 0.4))],
      [1.54, (e: Enemy) => (crack(e), sound.play('wood', { v: 1, r: 0.75 }), spray(e, 40), thud(1, 0.24))],
      [2.3, () => sound.play('collapse', { v: 0.3 })],
    ],
  },
  rail: {
    id: 'rail', a: 'f_rail_a', v: 'f_rail_v', dur: 2.7, d: 0.6, back: true, kill: 1.6, cam: [1.45, 1.75, -0.04],
    marks: [
      [0.2, () => effort()],
      [0.58, (e: Enemy) => (bone(e), sound.play('wood', { v: 1 }), spray(e, 8), thud(0.55, 0.1), e.say('ov_hurt', 0.8))],
      [1.34, () => (effort(1), hang(0.3, 0.4))],
      [1.6, (e: Enemy) => (crack(e), sound.play('wood', { v: 1, r: 0.7 }), sound.play('bone', { v: gore() ? 1 : 0 }), spray(e, 22), thud(1, 0.24))],
    ],
  },
  drown: {
    id: 'drown', a: 'f_drown_a', v: 'f_drown_v', dur: 3.5, d: 0.35, back: true, float: true, kill: 2.05, cam: [1.3, 2.1, -0.36],
    marks: [
      [0.2, () => effort()],
      [0.72, (e: Enemy) => (wet(e, 26, 1.8), thud(0.45, 0.06))],
      [0.95, (e: Enemy) => (wet(e, 12, 1.3), e.say('ov_hurt', 0.5))],
      [1.2, (e: Enemy) => (wet(e, 16, 1.4), effort(0.6))],
      [1.45, (e: Enemy) => wet(e, 12, 1.2)],
      [1.7, (e: Enemy) => (wet(e, 8, 1), effort(0.5))],
      [2.05, (e: Enemy) => wet(e, 4, 0.7)],
      [2.7, () => sound.play('breath', { v: 0.7 })],
    ],
  },
  // ---- the tool
  blade: {
    id: 'blade', a: 'f_blade_a', v: 'f_blade_v', dur: 2.4, d: 0.72, kill: 1.38, cam: [1.25, 1.45, 0], tool: 'knife',
    marks: [
      [0.32, (e: Enemy) => (stab(e), thud(0.4, 0.12), e.say('ov_hurt', 1))],
      [0.74, (e: Enemy) => (stab(e, 18), thud(0.45, 0.12), effort(0.7))],
      [1.18, () => hang(0.45, 0.35)],
      [1.38, (e: Enemy) => (stab(e, 6), crack(e), spray(e, 34, -0.12), thud(0.8, 0.26))],
      [1.98, (e: Enemy) => (sound.play('splat', { v: gore() ? 0.8 : 0 }), spray(e, 16, -0.12))],
      [2.3, () => sound.play('collapse', { v: 0.35 })],
    ],
  },
  hatchet: {
    id: 'hatchet', a: 'f_hatchet_a', v: 'f_hatchet_v', dur: 2.45, d: 1.02, kill: 1.6, cam: [1.2, 1.7, -0.05], tool: 'hatchet',
    marks: [
      [0.34, () => sound.play('whoosh', { v: 0.9 })],
      [0.42, (e: Enemy) => (stab(e, 22), crack(e), thud(0.7, 0.2), e.say('ov_hurt', 1))],
      [1.08, (e: Enemy) => (sound.play('splat', { v: gore() ? 0.9 : 0 }), spray(e, 16, -0.2), effort(0.7))],
      [1.48, () => (hang(0.2, 0.4), sound.play('whoosh', { v: 1, r: 0.75 }))],
      [1.6, (e: Enemy) => (crack(e), sound.play('wood', { v: 0.6, r: 0.8 }), spray(e, 44), thud(1, 0.26))],
    ],
  },
  pistol: {
    id: 'pistol', a: 'f_pistol_a', v: 'f_pistol_v', dur: 2.2, d: 0.9, kill: 1.18, cam: [1.3, 1.4, 0.02], tool: 'revolver',
    path: [[0, 0, 0], [1.2, 0, 0], [1.75, 0.55, 0], [2.2, 0.6, 0]],
    marks: [
      [0.44, (e: Enemy) => (bone(e, 0.6), thud(0.3, 0.05), e.say('ov_hurt', 0.6))],
      [0.72, () => sound.play('cock', { v: 1 })],
      [0.95, () => hang(0.3, 0.45)],
      [1.18, (e: Enemy) => (bang(e, 'revolver', true), thud(0.9, 0.22))],
      [1.72, () => sound.play('collapse', { v: 0.4 })],
    ],
  },
  boom: {
    id: 'boom', a: 'f_boom_a', v: 'f_boom_v', dur: 2.3, d: 1.2, kill: 1.18, cam: [1.35, 2.3, -0.04], tool: 'shotgun',
    path: [[0, 0, 0], [0.4, 0, 0], [0.8, 0.4, 0], [1.18, 0.42, 0], [1.56, 1.9, 0.12], [1.78, 2.3, 0], [2.3, 2.35, 0]],
    marks: [
      [0.3, () => sound.play('whoosh', { v: 0.9 })],
      [0.4, (e: Enemy) => (bone(e), spray(e, 14), thud(0.55, 0.12), e.say('ov_hurt', 1))],
      [0.85, () => sound.play('cock', { v: 1, r: 0.8 })],
      [1.0, () => hang(0.2, 0.45)],
      [1.18, (e: Enemy) => (bang(e, 'shotgun', false), thud(1, 0.24))],
      [1.72, () => sound.play('collapse', { v: 0.6 })],
    ],
  },
  // ---- his own steel. He set it for other people's legs
  jaws: {
    id: 'jaws', a: 'f_jaws_a', v: 'f_jaws_v', dur: 3.5, d: 1.66, kill: 2.78, cam: [-1.05, 2.3, 0.04],
    marks: [
      [0.28, () => sound.play('whoosh', { v: 1, r: 0.8 })],
      [0.42, (e: Enemy) => (crack(e), spray(e, 26), thud(0.75, 0.15), e.say('warden_hurt', 1))],
      [1.0, (e: Enemy) => (sound.play('chain', { v: 0.8 }), jaws(e, 1))],
      [1.35, () => effort(0.9)],
      [1.7, () => hang(0.4, 0.35)],
      [1.98, (e: Enemy) => (jaws(e, 2), sound.play('irondoor', { v: 1, r: 1.5 }), sound.play('clang', { v: 1, r: 1.1 }), crack(e), spray(e, 60), iron(e, 40), thud(1, 0.28), e.say('hollow_scream', 1))],
      [2.3, (e: Enemy) => (spray(e, 16), e.say('warden_hurt', 0.8))],
      [2.56, () => effort(1)],
      [2.74, (e: Enemy) => (sound.play('bone', { v: gore() ? 1 : 0.4, r: 0.7 }), crack(e), spray(e, 40), thud(0.9, 0.24))],
      [3.3, () => (sound.play('collapse', { v: 0.7 }), sound.play('iron', { v: 0.6 }))],
    ],
  },
  // ---- the angle: unseen, with an edge
  hush: {
    id: 'hush', a: 'f_hush_a', v: 'f_hush_v', dur: 2.6, d: 0.4, back: true, kill: 0.78, cam: [2.3, 1.5, 0], tool: 'knife', quiet: true,
    marks: [
      [0.3, () => sound.play('cloth', { v: 0.7 })],
      [0.76, (e: Enemy) => (stab(e, 0), spray(e, 26, -0.16), thud(0.25, 0.1))],
      [1.1, (e: Enemy) => spray(e, 12, -0.16)],
      [2.0, () => sound.play('cloth', { v: 0.5 })],
    ],
  },
  /** the Hollow again, gentler still: no iron at all */
  rest: {
    id: 'rest', a: 'f_rest_a', v: 'f_rest_v', dur: 4.3, d: 1.08, kill: 2.02, cam: [1.3, 1.6, -0.04], slow: true,
    marks: [
      [0.5, () => sound.play('breath', { v: 0.6 })],
      [2.02, (e: Enemy) => (gore() && sound.play('bone', { v: 0.45, r: 0.8 }), thud(0.15, 0.06), void e)],
      [3.0, () => sound.play('cloth', { v: 0.6 })],
    ],
  },
} satisfies Record<string, Fin>);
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
const seen: string[] = [];
/** the one he has not used for longest */
const fresh = (L: { f: Fin; a: Anchor }[]) => {
  const age = (o: { f: Fin }) => seen.lastIndexOf(o.f.id);
  const lo = Math.min(...L.map(age));
  const M = L.filter((o) => age(o) === lo);
  const o = M[Math.floor(Math.random() * M.length)];
  seen.push(o.f.id);
  if (seen.length > 24) seen.shift();
  return o;
};
/** choose by who it is, who else is close, and what is within reach */
export function choose(e: Enemy): { f: Fin; a: Anchor } {
  const p = G.player,
    yaw = yawOf(e.pos.x - p.pos.x, e.pos.z - p.pos.z);
  const here: Anchor = { x: p.pos.x, z: p.pos.z, yaw };
  if ((e as any).isBoss) return { f: FINS[(e as any).fin] || FINS.crewe, a: here };
  const crowd = G.enemies.some((o) => o !== e && o.alive && !o.hiddenFoe && o.alert === 'engaged' && dist2(o.pos.x, o.pos.z, p.pos.x, p.pos.z) < 6);
  const askId = (G as any).askFin;
  if (e.dark && p.bare) return { f: FINS.rest, a: here };
  if (e.dark) return crowd ? { f: FINS.swift, a: here } : askId && FINS[askId] ? { f: FINS[askId], a: here } : fresh([FINS.mercy, FINS.rest].map((f) => ({ f, a: here })));
  if (!settings.gore) return { f: p.bare ? FINS.sleep : FINS.swift, a: here };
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
  // a trunk or a post: round, and taller than he is
  if (w?.col && w.col.y1 - e.pos.y > 1.9 && ((w.col.kind === 1 && w.col.r < 0.9) || w.col.tag === 'post')) {
    opts.length = opts.filter((o) => o.f.id !== 'wall').length;
    const y = Math.atan2(-w.nx, -w.nz);
    const a = { x: w.x + w.nx * 0.92, z: w.z + w.nz * 0.92, yaw: y };
    if (Math.abs(wrap(y - yaw)) < 1.1 && !C.blocked(a.x, a.z, p.pos.y, 0.24)) opts.push({ f: FINS.post, a });
  }
  // the top bar of a fence
  const b = C.ray(e.pos.x, e.pos.y + 0.6, e.pos.z, sx, 0, sz, 1.6, 'solid');
  if (b?.col?.vault && b.col.kind === 0 && b.col.hz < 0.14 && b.col.y1 - e.pos.y > 0.85 && b.col.y1 - e.pos.y < 1.4) {
    const y = Math.atan2(-b.nx, -b.nz);
    const a = { x: b.x + b.nx * 0.95, z: b.z + b.nz * 0.95, yaw: y };
    if (Math.abs(wrap(y - yaw)) < 1 && !C.blocked(a.x, a.z, p.pos.y, 0.24)) opts.push({ f: FINS.rail, a });
  }
  const O = R.well;
  if (O && dist2(O.x, O.z, e.pos.x, e.pos.z) < 2.3) {
    const y = yawOf(O.x - p.pos.x, O.z - p.pos.z);
    const a = { x: O.x - Math.sin(y) * 1.62, z: O.z - Math.cos(y) * 1.62, yaw: y };
    // never through the posts of the winch
    if (Math.abs(Math.sin(y)) < 0.8 && !C.blocked(a.x, a.z, p.pos.y, 0.24)) opts.push({ f: FINS.well, a });
  }
  if (p.pos.y < WATER - 0.1 && e.pos.y < WATER - 0.1) opts.push({ f: FINS.drown, a: here });
  const id = p.weapon.id;
  const tool = id === 'knife' ? 'blade' : id === 'hatchet' ? 'hatchet' : id === 'revolver' && p.mag() > 0 ? 'pistol' : id === 'shotgun' && p.mag() > 0 ? 'boom' : '';
  // from behind he has the chain; from in front, the hammer
  const behind = Math.abs(wrap(yaw - e.yaw)) < 1.1;
  // with nothing in his hands: his fists, his arm, his chain, and wherever they happen to be standing
  if (p.bare) for (let i = opts.length; i--; ) if (opts[i].f.hammer) opts.splice(i, 1);
  const own = (p.bare ? (behind ? [FINS.sleep, FINS.chain] : [FINS.beat, FINS.beat, FINS.sleep]) : tool ? [FINS[tool]] : behind ? [FINS.chain] : [FINS.knee, FINS.chain]).map((f) => ({ f, a: here }));
  if (askId) {
    const o = [...opts, ...own, { f: FINS[askId], a: here }].find((o) => o.f?.id === askId);
    if (o) return o;
  }
  // a place is worth more than a habit, but a blade in the hand gets its turn
  return fresh(opts.length ? (tool ? [...opts, ...own] : opts) : own);
}
/** where the other one belongs, given where he stands */
export function partner(f: Fin, a: Anchor) {
  const s = Math.sin(a.yaw),
    c = Math.cos(a.yaw);
  if (f.side) return { x: a.x + s * 0.74 + c * 0.78, z: a.z + c * 0.74 - s * 0.78, yaw: a.yaw - Math.PI / 2 };
  return { x: a.x + s * f.d, z: a.z + c * f.d, yaw: f.back ? a.yaw : a.yaw + Math.PI };
}
void later;
