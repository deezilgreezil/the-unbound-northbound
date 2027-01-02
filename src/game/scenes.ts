import * as T from 'three';
import { DEMO } from '../core/demo';
import { INK } from '../render/ink';
import { G, later } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Scene } from './cinematic';
import type { Chapter } from './chapter1';
import { Npc } from '../actors/npc';
import { clamp, yawOf } from '../core/math';
export const JOS = { x: -12.9, z: 110.3 };
const S = { x: -14, z: 112 };
export const sub = (who: string, t: string, d?: number) => {
  const dur = d ?? 1.25 + t.length * 0.05;
  bus.emit('sub', { who, t, d: dur });
  return dur;
};
export const speak = (n: Npc | null | undefined, who: string, t: string, d?: number) => {
  const dur = sub(who, t, d);
  if (n) G.cine.says(n);
  n?.talk(dur * 0.8);
  return dur + 0.25;
};
export const mine = (t: string, d?: number) => {
  const dur = sub('Isaiah', t, d);
  G.cine.says(G.player);
  G.player.ch.morph('mouth', 0.3);
  later(() => G.player.ch.morph('mouth', 0), dur * 700);
  return dur + 0.25;
};
export const fade = (to: number, d: number) => bus.emit('fade', { to, d });
export const pose = (clip: string, o: any = {}) => {
  G.player.act = 'down' as any;
  G.player.vel.set(0, 0, 0);
  G.player.ch.an.set('both', clip, { loop: false, fade: 7, restart: true, ...o });
};
/** The bar he is working: tongs' end in his hand, the other end hot from the fire. It cools as the scene goes on. */
function hotIron(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  G.scene.getObjectByName('hotIron')?.removeFromParent();
  const g = new T.Group();
  g.name = 'hotIron';
  const len = Math.hypot(bx - ax, by - ay, bz - az);
  const hot = new T.MeshBasicMaterial({ color: new T.Color(3.4, 1.5, 0.35) });
  const cold = new T.MeshStandardMaterial({ color: 0x2a2830, roughness: 0.6 });
  const part = (l: number, at: number, w: number, m: T.Material) => {
    const o = new T.Mesh(new T.BoxGeometry(w, w * 0.6, l), m);
    o.position.z = at;
    g.add(o);
  };
  part(len * 0.62, len * 0.31, 0.022, cold);
  part(len * 0.36, len * 0.8, 0.03, hot);
  g.position.set(ax, ay, az);
  g.lookAt(bx, by, bz);
  const t0 = performance.now();
  g.children[1].onBeforeRender = () => {
    const k = Math.min(1, (performance.now() - t0) / 60000);
    hot.color.setRGB(2.4 - 2.1 * k, 0.55 - 0.48 * k, 0.07);
  };
  G.scene.add(g);
}

/** behind the title: the forge past midnight, and the one man working in it */
let ironT = 0,
  blowT = 0;
export function titleSet() {
  const p = G.player,
    R = G.world.ref,
    y = G.world.floorAt(S.x, S.z);
  p.reset(-14.62, 112.92, 0);
  p.disarm = false;
  p.ch.g.visible = true;
  p.equip?.('hammer');
  pose('forge', { loop: true, rate: 0.9, fade: 99 });
  R.smithLamp.s.on = true;
  ironT = 0;
  blowT = 0.222;
  return y;
}
export function titleTick(dt: number) {
  const p = G.player,
    R = G.world.ref,
    y = G.world.floorAt(S.x, S.z);
  ironT -= dt;
  if (ironT <= 0) {
    ironT = 40;
    hotIron(-14.33, y + 1.1, 113.27, -14.82, R.anvil.y + 0.03, 113.72);
  }
  p.update(dt);
  blowT -= dt;
  if (blowT <= 0) {
    blowT += 1.222;
    G.stage.fx.sparks(R.anvil.x, R.anvil.y + 0.14, R.anvil.z, 22, 0, 0.6, -0.2, 1.2);
  }
  // a few sparks from the fire drift across in front of everything
  if (Math.random() < dt * 5) {
    const c = G.stage.cam,
      a = (Math.random() - 0.5) * 1.5;
    c.getWorldDirection(DRIFT);
    G.stage.fx.embers(c.position.x + DRIFT.x * 1.5 - DRIFT.z * a, c.position.y - 0.75, c.position.z + DRIFT.z * 1.5 + DRIFT.x * a, 0.15, 1);
  }
}
const DRIFT = new T.Vector3();
export const titleGone = () => G.scene.getObjectByName('hotIron')?.removeFromParent();

export function* opening(ch: Chapter): Scene {
  const p = G.player,
    W = G.world,
    R = W.ref,
    y = W.floorAt(S.x, S.z);
  bus.emit('fade', { to: 0, d: 0 });
  p.pos.set(-14.62, y, 112.92);
  p.yaw = 0;
  p.place();
  p.disarm = false;
  pose('forge', { loop: true, rate: 0.9 });
  const jos = new Npc('jeremiah', -11.9, 105.2, Math.PI);
  G.npcs.push(jos);
  jos.mode = 'act';
  R.smithLamp.s.on = true;
  G.stage.rain.u.amount.value = 1;
  if (INK) hotIron(-14.33, y + 1.1, 113.27, -14.82, R.anvil.y + 0.03, 113.72);
  const strike = (v = 1) => {
    sound.play('anvil', { x: R.anvil.x, y: y + 0.9, z: R.anvil.z, v, wet: 0.3 });
    G.stage.fx.sparks(R.anvil.x, R.anvil.y + 0.14, R.anvil.z, 22, 0, 0.6, -0.2, 1.2);
  };
  G.cam.shot0([-15.6, y + 1.35, 114.9, -14.6, y + 1.52, 113.0, 34]);
  yield 0.7;
  for (let i = 0; i < 2; i++) {
    sound.play('anvil', { v: 0.8 - i * 0.05, wet: 0.5 });
    yield 1.22;
  }
  bus.emit('card', { a: 'Ashcroft Plantation, Louisiana', b: 'November 1857. Past midnight.' });
  sound.play('anvil', { v: 0.9, wet: 0.4 });
  yield 1.22;
  // forge light finds his face
  fade(1, 2.2);
  G.cine.shot([-15.3, y + 1.36, 114.62, -14.74, y + 1.45, 113.05, 43], [-15.22, y + 1.4, 114.52, -14.72, y + 1.46, 113.05, 42], 6.5);
  p.ch.an.set('both', 'forge', { loop: true, rate: 0.9, restart: true });
  for (let i = 0; i < 4; i++) {
    yield 0.222;
    strike();
    yield 1.0;
  }
  // wide, the rain, the big dark
  G.cine.shot([-10.9, y + 2.0, 108.8, -15, y + 1.0, 113.6, 46], [-11.6, y + 1.7, 109.3, -15, y + 1.05, 113.6, 42], 7);
  yield 0.35;
  strike();
  yield 1.22;
  strike(0.9);
  yield 0.5;
  G.stage.lightning();
  sound.play('scream_far', { v: 0.8, wet: 0.6 });
  sound.play('thunder', { v: 0.7, delay: 0.7 });
  pose('lookabout', { fade: 5 });
  yield 1.4;
  sound.play('bell', { x: 5, y: 4, z: 79, v: 1, ref: 16, wet: 0.6 });
  yield 1.9;
  sound.play('bell', { x: 5, y: 4, z: 79, v: 1, ref: 16, wet: 0.6 });
  yield 0.6;
  // the door
  W.setDoor(R.door_smithy, true);
  sound.play('door', { x: -11.9, y: 1, z: 107.5, v: 1 });
  jos.put(-11.9, 107.0, 0);
  jos.mode = 'go';
  jos.goal = { x: -12.6, z: 109.7 };
  jos.ch.an.set('both', 'n_limp', { loop: true });
  jos.idle = 'n_hurt';
  p.yaw = 2.7;
  G.cine.shot([-13.7, y + 1.5, 111.7, -11.9, y + 1.25, 107.2, 44], [-13.9, y + 1.35, 111.5, -12.4, y + 1.0, 109.2, 40], 3.2);
  sound.play('breath', { v: 0.8 });
  for (let i = 0; i < 24; i++) {
    jos.ch.morph('strain', 0.9);
    yield 0.11;
  }
  // he is on his feet long enough to be seen
  jos.vel.set(0, 0, 0);
  jos.goal = null;
  jos.mode = 'act';
  jos.play('stand', true, { fade: 5, rate: 1.5 });
  p.pos.set(-13.55, y, 111.35);
  p.yaw = yawOf(jos.pos.x - p.pos.x, jos.pos.z - p.pos.z);
  jos.yaw = yawOf(p.pos.x - jos.pos.x, p.pos.z - jos.pos.z);
  p.place();
  pose('stand', { loop: true, fade: 30 });
  const hx = jos.pos.x,
    hz = jos.pos.z,
    dx = Math.sin(jos.yaw),
    dz = Math.cos(jos.yaw);
  p.ch.morph('strain', 0.4);
  G.cine.shot([hx + dx * 0.55 - dz * 0.42, y + 1.5, hz + dz * 0.55 + dx * 0.42, p.pos.x, y + 1.6, p.pos.z, 30], [hx + dx * 0.62 - dz * 0.36, y + 1.52, hz + dz * 0.62 + dx * 0.36, p.pos.x, y + 1.61, p.pos.z, 27], 3);
  sound.music('dread');
  yield mine('Jeremiah? They been saying you ran.', 2.6);
  p.ch.morph('strain', 0);
  jos.ch.morph('strain', 0);
  jos.ch.morph('fear', 1);
  const jh = jos.ch.bonePos('head');
  G.cine.shot([jh.x + dx * 1.05 + dz * 0.4, jh.y + 0.02, jh.z + dz * 1.05 - dx * 0.4, jh.x, jh.y + 0.06, jh.z, 30], [jh.x + dx * 0.95 + dz * 0.32, jh.y + 0.04, jh.z + dz * 0.95 - dx * 0.32, jh.x, jh.y + 0.06, jh.z, 25], 3.6);
  yield speak(jos, 'Jeremiah', 'Isaiah\u2026 don\u2019t let them take me back.', 3.2);
  jos.play('n_collapse', false);
  jos.actLoop = false;
  G.cine.shot([-11.35, y + 1.25, 111.7, -12.6, y + 0.8, 109.9, 50], [-11.35, y + 1.15, 111.6, -12.7, y + 0.5, 110.1, 48], 1.4);
  sound.play('woodfall', { x: -12.6, y: 0, z: 109.7, v: 0.5 });
  yield 0.62;
  jos.play('n_convulse', true, { rate: 0.16, fade: 10 });
  jos.ch.morph('fear', 0);
  jos.ch.morph('strain', 1);
  p.pos.set(-12.75, y, 110.95);
  p.yaw = Math.PI;
  p.place();
  pose('kneelfix', { loop: true, fade: 30 });
  yield 0.4;
  G.cine.shot([-11.35, y + 1.2, 111.6, -12.75, y + 0.62, 110.35, 50], [-11.4, y + 1.0, 110.9, -12.72, y + 0.6, 110.3, 46], 6);
  sound.play('breath', { v: 1 });
  yield mine('Lie still. Let me see it.', 2);
  yield speak(jos, 'Jeremiah', 'It\u2019s under the skin. It talks. All of them talking at once\u2026', 4.4);
  // under the skin
  G.cine.shot([-11.5, y + 0.75, 110.2, -12.62, y + 0.42, 109.8, 34], [-11.44, y + 0.7, 110.12, -12.62, y + 0.42, 109.8, 32], 3.4);
  const sk = (jos.ch.ownMats(), jos.ch.mats.skin as any);
  for (let i = 0; i < 20; i++) {
    const k = i / 20;
    if (sk?.emissive) {
      sk.emissive.setRGB(0.35, 0.06, 0.015);
      sk.emissiveIntensity = k * (0.5 + 0.5 * Math.sin(i * 1.7));
    }
    // the gray comes up through him along the veins
    if (jos.ch.drawn) jos.ch.drawn.turn.value = k;
    if (i === 4) {
      jos.play('n_convulse', true);
      sound.play('bone', { x: -12.6, y: 0.4, z: 109.7, v: 0.8 });
    }
    if (i % 5 === 0) {
      R.forgeLight.power = i % 10 ? 19 : 4;
      sound.play('ignite', { v: 0.4 });
    }
    if (i === 12) sound.play('hollow', { v: 0.7 });
    yield 0.14;
  }
  R.forgeLight.power = 11;
  G.cine.shot([-10.9, y + 1.55, 109.0, -12.1, y + 1.2, 107.4, 42], null, 2);
  W.setDoor(R.door_smithy, false);
  sound.play('door', { x: -11.9, y: 1, z: 107.5, v: 1, r: 0.8 });
  yield 0.55;
  sound.play('slam', { x: -11.9, y: 1, z: 107.5, v: 0.8, r: 1.3 });
  G.cam.shake(0.3);
  sub('A voice outside', 'That one\u2019s turned. Bar it. Let them finish each other.', 3.2);
  yield 2.3;
  // he reaches for the hammer
  p.pos.set(-14.35, y, 112.85);
  p.yaw = 0.35;
  p.place();
  pose('interact', { fade: 40, rate: 1.1 });
  p.disarm = true;
  G.cine.shot([-15.4, y + 1.05, 114.3, -14.7, y + 0.95, 113.6, 34], [-15.2, y + 1.15, 114.2, -14.5, y + 1.05, 113.2, 34], 1.6);
  yield 0.75;
  p.disarm = false;
  sound.play('pick', { v: 0.9 });
  sound.play('iron', { v: 0.3 });
  yield 0.5;
  // behind him, what was Jeremiah gets to its feet
  if (jos.ch.drawn) jos.ch.drawn.turn.value = 1;
  if (sk?.emissive) sk.emissiveIntensity = 0;
  jos.ch.morph('strain', 0);
  jos.put(JOS.x, JOS.z, yawOf(p.pos.x - JOS.x, p.pos.z - JOS.z));
  jos.play('h_rise', false, { rate: 0.6, fade: 999 });
  jos.ch.an.set('both', 'h_rise', { loop: false, rate: 0.6, fade: 999, t: 1.24, restart: true });
  {
    const gx = Math.sin(jos.yaw),
      gz = Math.cos(jos.yaw),
      at = (a: number, h: number, r = 0): [number, number, number] => [JOS.x + gx * a + gz * r, y + h, JOS.z + gz * a - gx * r];
    G.cine.shot([...at(1.55, 0.8, 0.5), ...at(-0.55, 0.85), 40], [...at(1.25, 1.42, 0.3), ...at(0.06, 1.5), 31], 1.35);
    sound.play('hollow', { x: JOS.x, y: 0.5, z: JOS.z, v: 0.9 });
    yield 1.3;
    sound.play('hollow_scream', { x: JOS.x, y: 1.4, z: JOS.z, v: 1 });
    jos.gape = 1;
    yield 0.75;
  }
  jos.play('h_idle', true, { fade: 8 });
  jos.gape = 0;
  jos.ch.morph('strain', 0.5);
  ch.flags.josCam = 1;
  p.act = 'none';
  p.yaw = yawOf(JOS.x - p.pos.x, JOS.z - p.pos.z);
  p.place();
  G.cam.yaw = p.yaw;
  G.cam.pitch = -0.1;
  G.cam.snap(); // settle straight into the player's own shoulder view
  const fx = Math.sin(p.yaw),
    fz = Math.cos(p.yaw),
    rx = -fz,
    rz = fx;
  const e = [
    p.pos.x - fx * 2.3 + rx * 0.46,
    y + 1.62,
    p.pos.z - fz * 2.3 + rz * 0.46,
    p.pos.x + fx * 2,
    y + 1.3,
    p.pos.z + fz * 2,
    G.cam.fov,
  ];
  G.cine.shot([p.pos.x - fx * 1.2 + rx * 0.9, y + 1.5, p.pos.z - fz * 1.2 + rz * 0.9, JOS.x, y + 0.7, JOS.z, 46], e, 1.1);
  yield 1.1;
  jos.dispose();
  G.npcs.splice(G.npcs.indexOf(jos), 1);
  R.forgeLight.power = 19;
}
function* lastWords(e: any): Scene {
  // he says it to his friend's face, and it is the friend's own face
  const p = G.player,
    h = e.ch.bonePos('head', new T.Vector3()) as T.Vector3;
  const seen = (x: number, y: number, z: number, X: number, Y: number, Z: number) => G.world.col.clear(x, y, z, X, Y, Z);
  let low: number[] | null = null;
  p.act = 'none';
  p.ch.morph('strain', 0);
  p.ch.morph('fear', 0.42);
  // he has got up, and stands a step back from him
  const sx0 = p.pos.x - h.x,
    sz0 = p.pos.z - h.z,
    sl = Math.hypot(sx0, sz0) || 1;
  if (sl < 1) {
    const x = h.x + (sx0 / sl) * 1.05,
      z = h.z + (sz0 / sl) * 1.05;
    if (seen(p.pos.x, p.pos.y + 0.9, p.pos.z, x + (sx0 / sl) * 0.35, p.pos.y + 0.9, z + (sz0 / sl) * 0.35)) (p.pos.x = x), (p.pos.z = z);
  }
  p.yaw = yawOf(h.x - p.pos.x, h.z - p.pos.z);
  p.place();
  const f = e.ch.drawn?.facing(new T.Vector3()) ?? new T.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw)),
    hp = e.ch.bonePos('hips', new T.Vector3()) as T.Vector3,
    fx = hp.x - h.x,
    fz = hp.z - h.z,
    fl = Math.hypot(fx, fz) || 1,
    // on his back: from beside him, a little toward his feet, and on the side Isaiah is not
    s0 = (p.pos.x - h.x) * fz - (p.pos.z - h.z) * fx > 0 ? -1 : 1,
    a0 = Math.hypot(f.x, f.z) > 0.72 ? Math.atan2(f.x, f.z) : Math.atan2((fz * s0 + fx * 0.35) / fl, (-fx * s0 + fz * 0.35) / fl),
    fy = p.ch.bonePos('head', new T.Vector3()) as T.Vector3;
  // in front of him if there is room for the lens there, and if not as near to it as there is. Nobody's legs in the way
  let best = -9;
  for (const r of [1.25, 1.0, 1.55])
    for (let i = 0; i < 24; i++) {
      const k = (i / 24) * Math.PI * 2,
        ux = Math.sin(a0 + k),
        uz = Math.cos(a0 + k),
        x = h.x + ux * r,
        z = h.z + uz * r,
        y = p.pos.y + (f.y > 0.6 ? 0.66 : 0.42);
      // level with the face is worth most; over his own back or from the crown, least
      const own = clamp(((hp.x - x) * (h.x - x) + (hp.z - z) * (h.z - z)) / (r * r), 0, 1),
        back = Math.hypot(x + (h.x - x) * own - hp.x, z + (h.z - z) * own - hp.z) < 0.3 ? 1 : 0,
        t = clamp(((p.pos.x - x) * (h.x - x) + (p.pos.z - z) * (h.z - z)) / (r * r), 0, 1),
        legs = Math.hypot(x + (h.x - x) * t - p.pos.x, z + (h.z - z) * t - p.pos.z) < 0.34 ? 1 : 0,
        v = Math.cos(k) - back * 1.2 - legs * 1.5 - Math.abs(r - 1.25) * 0.4;
      if (v <= best || !seen(h.x, h.y + 0.14, h.z, x + ux * 0.16, y, z + uz * 0.16)) continue;
      best = v;
      low = [x, y, z];
    }
  if (low) {
    const d = [(low[0] - h.x) * 0.22, (low[1] - h.y) * 0.22, (low[2] - h.z) * 0.22];
    G.cine.shot([...low, h.x, h.y + 0.02, h.z, 40], [low[0] - d[0], low[1] - d[1], low[2] - d[2], h.x, h.y + 0.02, h.z, 36], 4.2);
  }
  yield 0.9;
  mine('I heard you. They won\u2019t take you anywhere.', 3);
  yield 2;
  // and up at the one who is left
  const sx = Math.sin(p.yaw),
    sz = Math.cos(p.yaw);
  for (const [a, r] of [
    [1.15, 0.45],
    [1.15, -0.45],
    [0.9, 0],
  ]) {
    const x = p.pos.x + sx * a - sz * r,
      z = p.pos.z + sz * a + sx * r,
      y = p.pos.y + 0.72;
    if (!seen(fy.x, fy.y, fy.z, x, y, z)) continue;
    G.cine.shot([x, y, z, fy.x, fy.y - 0.06, fy.z, 44], [x, y + 0.05, z, fy.x, fy.y - 0.04, fy.z, 40], 3);
    break;
  }
  yield 1.9;
  p.ch.morph('fear', 0);
  // he is seen from the front here: swinging all the way round behind him would be a fairground ride
  G.cam.leave();
}
export function* jeremiahGone(ch: Chapter): Scene {
  ch.cue = 'sorrow';
  yield 0.8;
  const e: any = G.enemies.find((q: any) => q.id === 'jeremiah');
  if (e) {
    G.cine.play(lastWords(e));
    yield 0.6;
  } else {
    yield mine('I heard you. They won\u2019t take you anywhere.', 3);
    yield 1.1;
  }
  yield* patrolComes(ch);
}
function* cobbEnters(ch: Chapter, got: (e: any) => void): Scene {
  const R = G.world.ref,
    p = G.player,
    y = p.pos.y,
    h = R.hinges,
    door = { x: -11.9, y: 1, z: 107.5 };
  p.act = 'none';
  p.pos.set(-13.3, y, 111.7);
  p.yaw = yawOf(-11.9 - p.pos.x, 107.5 - p.pos.z);
  p.place();
  // over his shoulder, and the bar comes up
  G.cine.shot([-13.95, y + 1.62, 113.1, -11.9, y + 1.25, 107.4, 44], [-13.75, y + 1.55, 112.75, -11.9, y + 1.25, 107.4, 38], 3.4);
  sound.play('irondoor', { ...door, v: 0.8 });
  yield 0.7;
  G.world.setDoor(R.door_smithy, true);
  sound.play('door', { ...door, v: 1 });
  G.stage.lightning();
  const c: any = ch.clubman('cobb');
  got(c);
  if (c) c.march = { x: -12.0, z: 109.0 };
  yield 1.5;
  if (c) c.say('ov', 1);
  sub('Cobb', 'Smith\u2019s still standing. Put it down, Isaiah. You know how this goes.', 3.1);
  // up at the man in the doorway
  G.cine.shot([-13.0, y + 0.75, 110.9, -11.95, y + 1.45, 108.6, 40], [-12.95, y + 0.8, 110.75, -11.98, y + 1.5, 108.8, 36], 3);
  yield 1.0;
  G.world.setDoor(R.door_smithy, false);
  ch.inside.add('cobb');
  sound.play('slam', { x: h.x, y: 1, z: h.z, v: 0.9, r: 1.3 });
  yield 1.7;
  // his hand, then his face
  p.ch.morph('strain', 0.6);
  G.cine.shot([-12.75, y + 1.15, 110.6, -13.3, y + 1.5, 111.7, 34], [-12.8, y + 1.3, 110.75, -13.3, y + 1.56, 111.7, 28], 1.9);
  sound.play('iron', { v: 0.35 });
  yield 0.35;
  mine('Not tonight.', 1.4);
  yield 1.55;
  p.ch.morph('strain', 0);
  if (c) (c.march = null), (c.cd = 0.5);
  G.cam.yaw = p.yaw;
  G.cam.pitch = -0.1;
  G.cam.snap();
}
function* shutBehind(ch: Chapter, c: { id: string; alive: boolean; pos: { x: number; z: number } } | null): Scene {
  const R = G.world.ref,
    h = R.hinges;
  for (let i = 0; i < 24 && c?.alive && !ch.inside.has(c.id); i++) yield 0.2;
  if (c && !ch.inside.has(c.id)) {
    c.pos.x = h.x + 0.45;
    c.pos.z = h.z + 0.9;
  }
  yield 0.5;
  G.world.setDoor(R.door_smithy, false);
  sound.play('slam', { x: h.x, y: 1, z: h.z, v: 0.9, r: 1.3 });
}
/** They come to see which of the two is left. They bar the door behind themselves, which is their mistake. */
export function* patrolComes(ch: Chapter): Scene {
  const R = G.world.ref,
    door = { x: R.hinges.x, y: 1, z: R.hinges.z };
  const gone = (id: string) => ch.dead.has(id);
  if (!gone('cobb')) {
    ch.cue = null;
    ch.checkpoint();
    sound.play('locked', { ...door, v: 1 });
    sub('A voice outside', 'It\u2019s gone quiet. Go in and see which one\u2019s left, Cobb.', 3);
    yield 2.6;
    let c: any = null;
    G.cine.play(cobbEnters(ch, (e) => (c = e)));
    yield 0.05;
    if (c?.alive && !ch.inside.has('cobb')) (c.pos.x = -12.1), (c.pos.z = 108.9), ch.inside.add('cobb');
    ch.goal('Do not let them take you.');
    bus.emit('tip', 'guard');
    while (!gone('cobb') && !(c && c.weakDone)) yield 0.3;
  }
  if (DEMO) {
    yield 1.6;
    yield mine('No more being told.', 2.2);
    fade(0, 1.4);
    yield 1.5;
    bus.emit('sceneend');
    return;
  }
  if (!gone('teague')) {
    yield 0.7;
    sub('A voice outside', 'Cobb? \u2026Cobb! Teague, get in there!', 2.4);
    yield 1.2;
    G.world.setDoor(R.door_smithy, true);
    sound.play('door', { ...door, v: 1 });
    const c = ch.clubman('teague');
    yield* shutBehind(ch, c);
    if (c?.alive) sub('Teague', 'You\u2019ll hang for this!', 2);
    while (!gone('teague') || !gone('cobb')) yield 0.3;
  }
  yield 1.4;
  sub('A voice outside', 'Christ. Bar it. Bar it! Ring the bell again!', 2.8);
  sound.play('slam', { ...door, v: 1, r: 1.1 });
  yield 2.6;
  ch.to('forge');
  yield 1.2;
  yield mine('They told me Jeremiah ran. They told me Sarah and Sam were \u201ctransferred.\u201d', 4.6);
  yield 0.4;
  yield mine('No more being told.', 2.2);
}
export function* intoTheRain(ch: Chapter): Scene {
  const p = G.player,
    y = p.pos.y;
  void ch;
  fade(0, 0.7);
  yield 0.8;
  p.act = 'none';
  p.pos.set(-11.9, G.world.floorAt(-11.9, 106.6), 106.6);
  p.yaw = Math.PI;
  p.place();
  G.cam.yaw = Math.PI * 0.97;
  G.cam.pitch = -0.02;
  G.cam.snap();
  bus.emit('fade', { to: 0, d: 0 });
  sound.sting('triumph', 0);
  bus.emit('lines', ['They owned his labor.']);
  yield 2.6;
  bus.emit('lines', ['They claimed his body.']);
  yield 2.6;
  G.stage.lightning();
  sound.play('thunder', { v: 0.8, delay: 0.2 });
  bus.emit('lines', ['They could never possess his soul.']);
  yield 3.0;
  bus.emit('lines', null);
  G.cine.shot([-9.2, y + 0.9, 102.4, -11.9, y + 1.35, 106.6, 36], [-9.0, y + 1.7, 101.0, -11.6, y + 1.5, 106.6, 44], 6.5);
  fade(1, 1.6);
  p.walkTo = { x: -11.2, z: 104.6 };
  yield 1.7;
  bus.emit('title', true);
  yield 3.9;
  bus.emit('title', false);
  yield 0.4;
  p.walkTo = null;
  p.yaw = 2.7;
  G.cam.yaw = 2.75;
  G.cam.snap();
}
export function* knock(ch: Chapter, id: string): Scene {
  void ch;
  yield 0.9;
  if (id === 'q2') {
    yield sub('A woman\u2019s voice', 'Isaiah? Lord. Don\u2019t stand there in the light.', 3.2);
    yield sub(
      'A woman\u2019s voice',
      'We pulled the wheel out of the gate and hid it in the corn crib. And there\u2019s people shut up in that smokehouse. Don\u2019t you walk by them.',
      6,
    );
    ch.flags.crib = 1;
    yield mine('Come with me.', 1.6);
    yield sub(
      'A woman\u2019s voice',
      'I have four asleep in here and one that coughs. You go. You come back with more than a hammer.',
      5,
    );
  } else {
    yield sub('A man\u2019s voice', 'No. No. Go on away from here.', 2.4);
    yield 0.6;
    yield sub('A man\u2019s voice', '\u2026The Colonel keeps a pistol on his desk. Go round by the back door. Go on, now.', 3.6);
  }
}
/** what the yard is doing when he walks out into it */
export function* outside(ch: Chapter): Scene {
  // three of them, standing in a row, and then all of them turning on the same word that nobody said
  const L: Npc[] = [];
  const at: [number, number][] = [
    [-0.6, 75],
    [1.2, 75.4],
    [3.0, 75.1],
  ];
  at.forEach(([x, z], i) => {
    const n = new Npc((['hollow_a', 'hollow_b', 'hollow_a3', 'hollow_b2', 'hollow_a2', 'hollow_b3'] as const)[i % 6], x, z, 0.1);
    n.idle = 'h_idle';
    n.faceP = false;
    G.npcs.push(n);
    L.push(n);
  });
  yield 1.4;
  yield sub('A man\u2019s voice', 'Leave the doors barred! Leave them in there!', 2.6);
  yield sub('Another voice', 'There\u2019s people in there! Those are people!', 2.6);
  yield sub('A man\u2019s voice', 'Colonel\u2019s word. Bar it!', 2);
  for (let i = 0; i < 90; i++) {
    const p = G.player.pos;
    if (Math.hypot(p.x - 1.2, p.z - 75) < 21) break;
    yield 0.4;
  }
  ch.cue = 'dread';
  yield 1.4;
  for (const n of L) {
    n.idle = 'h_idle';
    n.yaw = 2.2;
  }
  sound.play('hollow', { x: 1.2, y: 1.4, z: 75, v: 0.7 });
  yield 0.8;
  L.forEach((n, i) => n.walk(20 + i * 1.5, 26.8 + 24, false));
  yield mine('Nobody called them. They all went at once.', 3.4);
  yield 5;
  ch.cue = null;
  for (let i = 0; i < 60; i++) {
    const p = G.player.pos;
    if (L.every((n) => Math.hypot(p.x - n.pos.x, p.z - n.pos.z) > 17)) break;
    yield 0.4;
  }
  for (const n of L) {
    n.dispose();
    const k = G.npcs.indexOf(n);
    if (k >= 0) G.npcs.splice(k, 1);
  }
}
export function* throughDoor(ch: Chapter): Scene {
  const d = ch.folk.dinah || null;
  yield 0.3;
  yield speak(d, 'A voice within', 'That ain\u2019t Rusk\u2019s step.', 2);
  yield mine('It\u2019s Isaiah. From the forge.', 2);
  yield speak(d, 'Dinah', 'Then don\u2019t open it yet. They\u2019re right outside. Is there anywhere to run to?', 4.2);
  yield mine('Not yet. I\u2019ll be back.', 1.8);
  ch.flags.saidBack = 1;
}
export const two = (a: { x: number; z: number }, b: { x: number; z: number }, y: number, side: number, d: number, f0: number, f1: number, t: number, h = 1.5) => {
  const mx = (a.x + b.x) / 2,
    mz = (a.z + b.z) / 2,
    l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
    nx = (-(b.z - a.z) / l) * side,
    nz = ((b.x - a.x) / l) * side;
  G.cine.shot([mx + nx * d, y + h, mz + nz * d, mx, y + 1.36, mz, f0], [mx + nx * (d - 0.25), y + h - 0.03, mz + nz * (d - 0.25), mx, y + 1.36, mz, f1], t);
};
export const face = (n: { ch: any; yaw: number }, s: number, f: number, d = 1, t = 5) => {
  // (somebody out of the last picture has not been moved to where they are now)
  n.ch.g.updateMatrixWorld(true);
  const h = n.ch.bonePos('head'),
    ex = Math.sin(n.yaw),
    ez = Math.cos(n.yaw);
  const m = (k: number, ff: number) => [h.x + ex * k + ez * 0.32 * s, h.y + 0.02, h.z + ez * k - ex * 0.32 * s, h.x, h.y + 0.03, h.z, ff];
  G.cine.shot(m(d, f), m(d - 0.1, f - 4), t, true, n);
};
/** behind the house, with the ledger under his arm */
export function* meetMoses(ch: Chapter): Scene {
  const p = G.player,
    o = G.world.ref.oh,
    m = ch.mate!;
  bus.emit('objective', '');
  ch.cue = 'none';
  const px = o.x + o.hx + 2.6,
    pz = o.z + 0.4,
    y = G.world.floorAt(px, pz);
  p.act = 'none';
  p.pos.set(px, y, pz);
  p.yaw = Math.PI / 2;
  p.place();
  pose('stand', { loop: true, fade: 30 });
  m.put(px + 2.3, pz + 0.7, -Math.PI / 2 - 0.2);
  m.mode = 'act';
  m.play('stand', true);
  G.cam.shot0([px + 3.6, y + 1.7, pz + 1.5, px, y + 1.4, pz, 40]);
  G.cine.shot([px + 3.4, y + 1.72, pz + 1.55, px, y + 1.4, pz, 40], [px + 3.2, y + 1.7, pz + 1.45, px, y + 1.42, pz, 36], 3);
  yield 0.7;
  yield speak(m, 'A voice in the dark', 'Easy with the hammer. If I meant you harm I\u2019d have let you keep walking.', 4);
  p.yaw = yawOf(m.pos.x - p.pos.x, m.pos.z - p.pos.z);
  m.yaw = p.yaw + Math.PI;
  p.place();
  yield mine('I don\u2019t know you.', 1.6);
  face(m, 1, 34);
  yield speak(m, 'Moses', 'No. Moses Carter. I walked off a place like this one a long time back. I come back for who\u2019s left.', 5.4);
  yield speak(m, 'Moses', 'That book. Turn it to the light.', 2.2);
  two(p.pos, m.pos, y, 1, 2.6, 40, 36, 5);
  p.ch.an.set('both', 'talk', { loop: true, fade: 12 });
  yield 1.2;
  face(m, -1, 32, 0.92);
  yield speak(m, 'Moses', 'I know that mark. That\u2019s three plantations now I\u2019ve seen it burned into a door.', 4.6);
  face(p, 1, 34);
  p.ch.an.set('both', 'stand', { loop: true, fade: 12 });
  p.ch.morph('strain', 0.35);
  yield mine('They got my wife. My boy. It says Providence.', 3.2);
  face(m, 1, 32, 0.95);
  yield speak(m, 'Moses', 'Then we got something to look for. But not from in here, and not tonight, and not by yourself.', 5);
  p.ch.morph('strain', 0);
  two(p.pos, m.pos, y, -1, 2.7, 42, 38, 5);
  yield speak(m, 'Moses', 'There\u2019s people in that smokehouse. Can you open it?', 3);
  yield mine('I built the lock.', 1.8);
  p.act = 'none';
  G.cam.yaw = p.yaw;
  G.cam.pitch = -0.06;
  G.cam.snap();
  m.walk(G.world.ref.smoke.x + 3.2, G.world.ref.smoke.z + 1.2, true, () => {
    m.idle = 'crouch';
    m.stay();
  });
  ch.cue = null;
}
/** the smokehouse door, and who was behind it */
export function* freed(ch: Chapter): Scene {
  const R = G.world.ref.smoke,
    y = R.y,
    d = ch.folk.dinah!,
    a = ch.folk.amos!,
    p = G.player;
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  if (!ch.mate) {
    ch.mate = new Npc('moses', R.x + 3, R.z + 2, 0);
    G.npcs.push(ch.mate);
  }
  const m = ch.mate;
  sound.play('door', { x: R.x, y: 1, z: R.z + 2, v: 1 });
  p.act = 'none';
  p.pos.set(R.x + 0.34, G.world.floorAt(R.x, R.z + 2.9), R.z + 2.85);
  p.yaw = Math.PI;
  p.place();
  d.put(R.x - 0.25, R.z + 0.2, 0);
  a.put(R.x + 0.75, R.z - 0.5, -0.2);
  m.put(R.x - 0.62, R.z + 3.35, Math.PI - 0.3);
  m.idle = 'stand';
  for (const n of [d, a, m]) {
    n.mode = 'act';
    n.play('stand', true);
  }
  G.cine.shot([R.x - 0.3, y + 1.55, R.z + 4.1, R.x + 0.1, y + 1.35, R.z + 0.2, 42], [R.x - 0.24, y + 1.5, R.z + 3.7, R.x + 0.1, y + 1.4, R.z + 0.2, 38], 5);
  yield 0.8;
  yield speak(d, 'Dinah', ch.flags.brokeLock ? 'You might have knocked louder. I don\u2019t think they heard you in Mobile.' : ch.flags.saidBack ? 'You said you\u2019d be back.' : 'Isaiah Freeman. I might have known it\u2019d be you with a key.', 3.2);
  face(a, -1, 36, 0.95);
  yield speak(a, 'Amos', 'They took us off the row at sundown. Said we were next to see the doctor.', 4);
  G.cine.shot([R.x + 0.42, y + 1.62, R.z + 1.0, R.x - 0.35, y + 1.5, R.z + 3.3, 44], [R.x + 0.36, y + 1.6, R.z + 1.25, R.x - 0.4, y + 1.5, R.z + 3.3, 40], 7);
  yield speak(m, 'Moses', 'There\u2019s a low place past the crib where the fence don\u2019t meet the ground. One at a time, on your bellies.', 5);
  yield speak(m, 'Moses', 'It\u2019ll serve, so long as nobody\u2019s looking that way.', 3);
  G.cine.shot([R.x - 0.62, y + 1.6, R.z - 0.4, R.x + 0.3, y + 1.5, R.z + 2.85, 36], [R.x - 0.55, y + 1.55, R.z - 0.1, R.x + 0.3, y + 1.5, R.z + 2.85, 32], 4);
  yield mine('The north gate\u2019s loud when it goes up. You can hear it from the big house.', 3.8);
  face(m, 1, 34, 1);
  yield speak(m, 'Moses', 'Then somebody better raise it.', 2.4);
  for (const n of [d, a, m]) n.stay();
}
/** where they said they would be */
export function* atHarbor(ch: Chapter): Scene {
  const d = ch.folk.dinah || null,
    m = ch.mate,
    ahead = ch.flags.moses === 'ahead';
  ch.cue = 'sanctuary';
  yield 0.4;
  d?.play('n_beckon', false);
  yield speak(d, 'Dinah', 'Isaiah. Over here. We\u2019re all of us here.', 3);
  if (ahead) yield speak(m, 'Moses', 'We heard that gate from the ditch. So did everybody else. You did fine.', 4);
  yield speak(d, 'Dinah', 'They used to pray here where nobody could hear it. Somebody left things under the pot.', 4.4);
  m?.follow();
  yield 6;
  yield speak(m, 'Moses', 'Cloud\u2019s breaking up. You know which one to look for?', 3);
  yield mine('The one that don\u2019t move. I promised I\u2019d show my boy.', 3.4);
  ch.cue = null;
}
export function* wardenRises(ch: Chapter): Scene {
  const R = G.world.ref.gin,
    y = R.y,
    b = G.boss!;
  const p = G.player;
  p.act = 'none';
  p.pos.set(R.x + 1.7, G.world.floorAt(R.x + 1.7, R.z + 5.4), R.z + 5.4);
  p.yaw = Math.PI;
  p.place();
  b.ch.an.set('both', 'w_kneel', { loop: true });
  sound.music('none');
  G.cine.shot(
    [R.x + 1.7, y + 0.35, R.z - 2.7, R.x, y + 0.95, R.z - 5.2, 40],
    [R.x + 1.1, y + 0.3, R.z - 3.2, R.x, y + 1.05, R.z - 5.1, 36],
    5,
  );
  sound.play('chain', { v: 0.8 });
  yield 1.2;
  sub('Silas Rusk', 'Bell\u2019s rung, smith. You ain\u2019t where I left you.', 3.2);
  sound.play('warden_grunt', { x: R.x, y: 1, z: R.z - 5, v: 0.9 });
  yield 3.4;
  ch.cue = 'boss';
  sound.music('boss');
  sub('Silas Rusk', 'All this is your iron. I just stopped taking it off.', 3.6);
  yield 1.4;
  b.ch.an.set('both', 'w_kneel_out', { loop: false, restart: true });
  sound.play('chain', { v: 1 });
  yield 1.6;
  G.cine.shot(
    [R.x - 2.6, y + 0.6, R.z - 1.8, R.x, y + 1.75, R.z - 5.1, 48],
    [R.x - 2.2, y + 0.5, R.z - 1.6, R.x, y + 1.95, R.z - 5.0, 52],
    2.8,
  );
  yield 0.5;
  b.ch.an.set('both', 'w_roar', { loop: false, restart: true });
  sound.play('warden_roar', { x: R.x, y: 2, z: R.z - 5, v: 1, ref: 9 });
  G.cam.shake(0.6);
  yield 1.2;
  yield mine(ch.helper() ? 'Moses. Get behind the bales.' : 'Then I\u2019ll take it off you.', 2);
  G.cam.yaw = Math.PI + 0.16;
  G.cam.pitch = -0.04;
  G.cam.snap();
  ch.cue = null;
}
export function* wardenAgain(): Scene {
  const R = G.world.ref.gin,
    p = G.player;
  p.act = 'none';
  p.pos.set(R.x + 1.7, G.world.floorAt(R.x + 1.7, R.z + 5.4), R.z + 5.4);
  p.yaw = Math.PI;
  p.place();
  G.cam.yaw = Math.PI;
  G.cam.pitch = -0.04;
  G.cam.snap();
  G.cine.shot([R.x + 2.3, R.y + 1.6, R.z + 7.6, R.x + 1.0, R.y + 1.3, R.z, 62], null, 1);
  G.boss!.ch.an.set('both', 'w_roar', { loop: false, restart: true, t: 0.6 });
  sound.play('warden_roar', { x: R.x, y: 2, z: R.z - 5, v: 1, ref: 9 });
  yield 0.9;
}
export function* wardenFalls(ch: Chapter, press: boolean): Scene {
  const R = G.world.ref,
    y = R.gin.y,
    b = G.boss!;
  const p = G.player;
  p.act = 'none';
  p.bleeding = false;
  const bx = b.pos.x,
    bz = b.pos.z;
  G.cine.shot([bx + 2.4, y + 0.6, bz + 2.4, bx, y + 0.7, bz, 44], [bx + 1.8, y + 0.5, bz + 1.8, bx, y + 0.5, bz, 38], 4.5);
  bus.emit('objective', '');
  ch.cue = 'none';
  sound.sting('triumph', 0);
  yield 0.8;
  yield sub('Silas Rusk', press ? 'Get\u2026 back\u2026 to\u2026' : 'I didn\u2019t say\u2026 you could\u2026', 2.6);
  yield mine('No. You didn\u2019t.', 2);
  G.stage.fx.embers(bx, y + 0.5, bz, 0.8, 40);
  for (let i = 0; i < 6; i++) {
    G.stage.fx.smoke(bx, y + 0.4, bz, { s: 0.6, a: 0.4, c: 0.05 });
    yield 0.12;
  }
  sound.play('collapse', { v: 1 });
  G.cam.shake(1);
  fade(0, 0.8);
  yield 1;
  for (const id of ['gin3', 'gin4']) {
    G.world.setDoor(R['door_' + id], true, true);
  }
  // out of the north doors with the roof coming down behind them
  b.ch.g.visible = false;
  ch.blaze(7);
  const B = R.border;
  const mk = (n: 'dinah' | 'amos' | 'moses', x: number, z: number) => {
    const c = new Npc(n, x, z, Math.PI);
    G.npcs.push(c);
    return c;
  };
  const m = ch.mate || (ch.mate = mk('moses', 4, -145));
  const d = (ch.folk.dinah = mk('dinah', B.x + 1.5, -143.8)),
    a = (ch.folk.amos = mk('amos', B.x - 1.1, -143.4));
  p.pos.set(B.x, G.world.floorAt(B.x, -144.6), -144.6);
  p.yaw = Math.PI;
  p.place();
  m.put(B.x + 0.9, -143.6, Math.PI);
  G.cine.shot([B.x - 0.9, y + 0.75, B.z - 1.6, B.x + 0.7, y + 3.2, -140, 56], [B.x - 1.0, y + 0.9, B.z - 3.4, B.x + 0.7, y + 3.4, -140, 58], 5);
  // the roof comes in behind them, beam by beam
  const fall: { m: T.Mesh; v: number; t: number; r: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const m = new T.Mesh(new T.BoxGeometry(0.24, 0.24, 2.6 + (i % 4) * 0.8), G.world.mats.beam);
    m.position.set(1.2 + (i % 6) * 1.1, y + 6.5 + (i % 5) * 0.7, -142.6 + (i % 3) * 0.7);
    m.rotation.set(i * 0.7, i * 1.9, 0);
    m.visible = false;
    G.scene.add(m);
    fall.push({ m, v: 0, t: 0.9 + i * 0.09, r: (i % 2 ? 1 : -1) * (0.8 + (i % 3) * 0.5) });
  }
  const drop = (dt: number) => {
    for (const f of fall) {
      if ((f.t -= dt) > 0) continue;
      f.m.visible = true;
      if (f.m.position.y <= y + 0.2) continue;
      f.v += 12 * dt;
      f.m.position.y = Math.max(y + 0.18, f.m.position.y - f.v * dt);
      f.m.rotation.x += f.r * dt;
      if (f.m.position.y <= y + 0.2) {
        G.stage.fx.dust(f.m.position.x, y + 0.3, f.m.position.z, 4, 0.4, 0.7);
        G.stage.fx.embers(f.m.position.x, y + 0.5, f.m.position.z, 0.6, 5);
      }
    }
  };
  sound.play('collapse', { v: 1 });
  G.stage.fx.embers(4, 5, -141, 4, 60);
  fade(1, 0.8);
  p.act = 'none';
  p.walkTo = { x: B.x, z: B.z + 1.25, run: true };
  m.walk(B.x + 1.15, B.z + 1.9, true);
  d.walk(B.x + 2.1, B.z + 2.9, true);
  a.walk(B.x - 1.3, B.z + 2.8, true);
  for (let i = 0; i < 62; i++) {
    drop(0.05);
    if (i === 26) {
      G.cam.shake(0.8);
      sound.play('crash', { x: 4, y: 3, z: -141, v: 1, ref: 14 });
    }
    if (i === 38) sound.play('woodfall', { x: 4, y: 1, z: -141, v: 1, ref: 10 });
    yield 0.05;
  }
  ch.cue = 'freedom';
  sound.music('freedom');
  // the line itself: two posts, a rail, and a pair of feet that have never been past it
  p.walkTo = null;
  p.vel.set(0, 0, 0);
  p.pos.set(B.x, G.world.floorAt(B.x, B.z + 0.8), B.z + 0.8);
  p.yaw = Math.PI;
  p.place();
  pose('stand', { loop: true });
  const g = G.world.floorAt(B.x, B.z);
  G.cine.shot([B.x + 1.35, g + 0.24, B.z - 0.35, B.x, g + 0.28, B.z + 0.55, 46], [B.x + 1.2, g + 0.24, B.z - 0.5, B.x, g + 0.3, B.z + 0.3, 42], 5);
  yield 2.6;
  sub('', 'Thirty-two years. He had never once stood on the other side of it without somebody\u2019s leave.', 5);
  yield 2.2;
  p.act = 'none';
  p.walkTo = { x: B.x, z: B.z - 1.5 };
  yield 3.0;
  p.walkTo = null;
  p.vel.set(0, 0, 0);
  p.yaw = Math.PI;
  p.place();
  pose('stand', { loop: true });
  m.put(B.x + 0.95, B.z - 1.15, Math.PI + 0.25);
  m.mode = 'act';
  m.play('stand', true);
  G.cine.shot([B.x - 0.3, g + 1.5, B.z - 4.4, B.x + 0.45, g + 1.45, B.z - 1.2, 40], [B.x - 0.15, g + 1.5, B.z - 4.0, B.x + 0.45, g + 1.47, B.z - 1.2, 34], 9);
  yield 1.6;
  yield speak(m, 'Moses', 'You\u2019re out.', 1.9);
  yield 1.0;
  face(p, -1, 34, 0.95, 6);
  yield 0.7;
  yield mine('That mean I\u2019m free?', 2.6);
  m.yaw = Math.PI - 0.5;
  face(m, 1, 34, 0.95, 7);
  yield 1.0;
  yield speak(m, 'Moses', 'Means we got somewhere to start.', 3.4);
  // the four of them, small, and the dark ahead of them
  d.put(B.x + 2.0, B.z - 0.4, Math.PI);
  a.put(B.x - 1.2, B.z - 0.3, Math.PI);
  G.cine.shot([B.x + 0.6, g + 1.9, B.z + 5.2, B.x + 0.2, g + 1.3, B.z - 6, 44], [B.x + 0.6, g + 3.2, B.z + 6.4, B.x + 0.2, g + 1.8, B.z - 6, 48], 9);
  yield 0.8;
  p.walkTo = { x: B.x - 0.1, z: B.z - 6 };
  p.act = 'none';
  m.walk(B.x + 1.0, B.z - 6);
  yield 0.8;
  d.walk(B.x + 1.6, B.z - 4.6);
  a.walk(B.x - 0.9, B.z - 4.4);
  yield 3.4;
  fade(0, 2.6);
  yield 3;
  for (const f of fall) f.m.removeFromParent();
  p.walkTo = null;
}
