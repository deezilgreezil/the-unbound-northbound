import * as T from 'three';
import { DEMO } from '../core/demo';
import { INK } from '../render/ink';
import { G, later } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Scene } from './cinematic';
import type { Chapter } from './chapter1';
import { Npc } from '../actors/npc';
import { yawOf } from '../core/math';
export const JOS = { x: -12.9, z: 110.3 };
const S = { x: -14, z: 112 };
const sub = (who: string, t: string, d?: number) => {
  const dur = d ?? 1.25 + t.length * 0.05;
  bus.emit('sub', { who, t, d: dur });
  return dur;
};
const speak = (n: Npc | null, who: string, t: string, d?: number) => {
  const dur = sub(who, t, d);
  n?.talk(dur * 0.8);
  return dur + 0.25;
};
const mine = (t: string, d?: number) => {
  const dur = sub('Isaiah', t, d);
  G.player.ch.morph('mouth', 0.3);
  later(() => G.player.ch.morph('mouth', 0), dur * 700);
  return dur + 0.25;
};
const fade = (to: number, d: number) => bus.emit('fade', { to, d });
const pose = (clip: string, o: any = {}) => {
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
  const jos = new Npc('josiah', -11.9, 105.2, Math.PI);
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
  bus.emit('card', { a: 'Harrow Hall, St. Alcide Parish', b: 'Louisiana, November 1857' });
  sound.play('anvil', { v: 0.9, wet: 0.4 });
  yield 1.22;
  // forge light finds his face
  fade(1, 2.2);
  G.cine.shot([-15.5, y + 1.3, 114.85, -14.72, y + 1.37, 113.2, 45], [-15.4, y + 1.34, 114.74, -14.7, y + 1.39, 113.2, 44], 6.5);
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
  jos.play('idle', true, { fade: 5, rate: 1.5 });
  p.pos.set(-13.55, y, 111.35);
  p.yaw = yawOf(jos.pos.x - p.pos.x, jos.pos.z - p.pos.z);
  jos.yaw = yawOf(p.pos.x - jos.pos.x, p.pos.z - jos.pos.z);
  p.place();
  pose('idle', { loop: true, fade: 30 });
  const hx = jos.pos.x,
    hz = jos.pos.z,
    dx = Math.sin(jos.yaw),
    dz = Math.cos(jos.yaw);
  p.ch.morph('strain', 0.4);
  G.cine.shot([hx + dx * 0.55 - dz * 0.42, y + 1.5, hz + dz * 0.55 + dx * 0.42, p.pos.x, y + 1.6, p.pos.z, 30], [hx + dx * 0.62 - dz * 0.36, y + 1.52, hz + dz * 0.62 + dx * 0.36, p.pos.x, y + 1.61, p.pos.z, 27], 3);
  yield mine('Josiah. They said you were sold to Natchez.', 2.6);
  p.ch.morph('strain', 0);
  jos.ch.morph('strain', 0);
  jos.ch.morph('fear', 1);
  const jh = jos.ch.bonePos('head');
  G.cine.shot([jh.x + dx * 1.05 + dz * 0.4, jh.y + 0.02, jh.z + dz * 1.05 - dx * 0.4, jh.x, jh.y + 0.06, jh.z, 30], [jh.x + dx * 0.95 + dz * 0.32, jh.y + 0.04, jh.z + dz * 0.95 - dx * 0.32, jh.x, jh.y + 0.06, jh.z, 25], 3.6);
  yield speak(jos, 'Josiah', 'Isaiah\u2026 don\u2019t let them take me back.', 3.2);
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
  yield speak(jos, 'Josiah', 'It\u2019s in the irons. It gets in where the iron sits. I can hear it\u2026 counting.', 4.4);
  // under the skin
  G.cine.shot([-11.5, y + 0.75, 110.2, -12.62, y + 0.42, 109.8, 34], [-11.44, y + 0.7, 110.12, -12.62, y + 0.42, 109.8, 32], 3.4);
  const sk = (jos.ch.ownMats(), jos.ch.mats.skin as any);
  for (let i = 0; i < 20; i++) {
    const k = i / 20;
    if (sk?.emissive) {
      sk.emissive.setRGB(0.35, 0.06, 0.015);
      sk.emissiveIntensity = k * (0.5 + 0.5 * Math.sin(i * 1.7));
    }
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
  jos.hidden = true;
  ch.flags.josCam = 1;
  p.act = 'none';
  p.yaw = yawOf(JOS.x - p.pos.x, JOS.z - p.pos.z);
  p.place();
  jos.dispose();
  G.npcs.splice(G.npcs.indexOf(jos), 1);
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
  sound.play('hollow_scream', { x: JOS.x, y: 0.5, z: JOS.z, v: 1 });
  yield 1.1;
  R.forgeLight.power = 19;
}
export function* josiahGone(ch: Chapter): Scene {
  yield 0.8;
  yield mine('I heard you. They won\u2019t take you anywhere.', 3);
  yield 1.1;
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
  yield mine('Three weeks they\u2019ve told me Abigail and Sam went to Texas. They told me Josiah went to Natchez.', 5.2);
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
  sound.setTrack('title', 1);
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
      'Corn crib. We hid the wheel in the crib. And don\u2019t you go by without hearing that girl in the smokehouse.',
      5.4,
    );
    ch.goal('Find the gate wheel in the corn crib.', { x: -31, z: 93 });
    yield mine('Come with me.', 1.6);
    yield sub(
      'A woman\u2019s voice',
      'I have four asleep in here and one that coughs. You go. You come back with more than a hammer.',
      5,
    );
  } else {
    yield sub('A man\u2019s voice', 'No. No. Go on away from here.', 2.4);
    yield 0.6;
    yield sub('A man\u2019s voice', '\u2026Crewe keeps a pistol in the front room. Back door. Go on, now.', 3.6);
  }
}
export function* throughDoor(ch: Chapter): Scene {
  yield 0.3;
  yield speak(ch.dinah, 'A voice within', 'That\u2019s not Crewe\u2019s step.', 2.2);
  yield mine('It\u2019s Isaiah. From the forge.', 2);
  yield speak(
    ch.dinah,
    'Dinah',
    'Then you know how a lock works. Key\u2019s on his hook. Or break it, and we both start running.',
    4.6,
  );
  ch.goal('Free Dinah: find the key in the overseer\u2019s house, or break the lock.', { x: 22, z: 46 });
}
export function* dinahFreed(ch: Chapter): Scene {
  const R = G.world.ref.smoke,
    y = R.y,
    d = ch.dinah!,
    p = G.player;
  sound.play('door', { x: R.x, y: 1, z: R.z + 2, v: 1 });
  p.act = 'none';
  p.pos.set(R.x + 0.34, G.world.floorAt(R.x, R.z + 2.9), R.z + 2.85);
  p.yaw = Math.PI;
  p.place();
  d.put(R.x - 0.1, R.z + 0.2, 0);
  d.idle = 'idle';
  G.cine.shot(
    [R.x - 0.2, y + 1.55, R.z + 4.1, R.x + 0.04, y + 1.35, R.z + 0.3, 40],
    [R.x - 0.14, y + 1.5, R.z + 3.7, R.x + 0.02, y + 1.4, R.z + 0.3, 36],
    5,
  );
  yield 0.8;
  yield speak(
    d,
    'Dinah',
    ch.flags.brokeLock
      ? 'You might have knocked louder. I don\u2019t think they heard you in Mobile.'
      : 'You used the key. Good. They\u2019ll look at that lock and wonder.',
    3.8,
  );
  yield mine('Crewe shut you in here?', 1.8);
  G.cine.shot(
    [R.x - 0.62, y + 1.6, R.z - 0.7, R.x + 0.2, y + 1.5, R.z + 2.85, 36],
    [R.x - 0.55, y + 1.55, R.z - 0.4, R.x + 0.2, y + 1.5, R.z + 2.85, 34],
    4,
  );
  yield mine('What for?', 1.2);
  G.cine.shot([R.x + 0.42, y + 1.55, R.z + 1.7, R.x - 0.06, y + 1.45, R.z + 0.2, 36], null, 1);
  yield speak(
    d,
    'Dinah',
    'I weave in the big house. People say things in front of a loom. He wrote my mother down in a book, and who bought her, and I asked to see the page.',
    7,
  );
  yield speak(
    d,
    'Dinah',
    'There\u2019s a woman past the gin landing keeps a lamp for people. Celestine. Star, then water, then her light.',
    5.2,
  );
  if (G.inv.has('lotbook')) {
    yield mine('This book?', 1.5);
    d.play('interact', false);
    ch.flags.book = 1;
    yield 1.1;
    yield speak(d, 'Dinah', '\u2026Ruth. Mobile. Eighteen and forty-nine.', 3.2);
    yield speak(d, 'Dinah', 'There\u2019s sixty people in here, Isaiah. Somebody ought to carry it who means to use it.', 4.4);
    ch.learn('natchez');
    if (!G.inv.s.docs.includes('lots')) G.inv.s.docs.push('lots');
  } else yield speak(d, 'Dinah', 'That book\u2019s on his table, if you\u2019re going that way. I\u2019d want it.', 3.4);
  yield speak(d, 'Dinah', 'So. Do we go together, or do I go quick and quiet and meet you past the trees?', 4);
}
export function* dinahAtHarbor(ch: Chapter): Scene {
  const d = ch.dinah!;
  yield 0.4;
  d.play('n_beckon', false);
  yield speak(d, 'Dinah', 'Isaiah. Here. I left you what I could under the pot.', 3.4);
  if (G.inv.has('lotbook') && !ch.flags.book) {
    ch.flags.book = 1;
    yield mine('Crewe\u2019s book.', 1.4);
    yield speak(d, 'Dinah', 'You went and got it. \u2026Thank you.', 2.6);
  }
  yield speak(
    d,
    'Dinah',
    'Gin house is lit up. Crewe\u2019s in there, or what they\u2019ve made out of him. No way round but through.',
    5,
  );
  d.follow();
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
  G.cine.shot(
    [R.x + 1.7, y + 0.35, R.z - 2.7, R.x, y + 0.95, R.z - 5.2, 40],
    [R.x + 1.1, y + 0.3, R.z - 3.2, R.x, y + 1.05, R.z - 5.1, 36],
    5,
  );
  sound.play('chain', { v: 0.8 });
  yield 1.2;
  sub('Silas Crewe', 'You know what this is, smith? You made it.', 3.2);
  sound.play('warden_grunt', { x: R.x, y: 1, z: R.z - 5, v: 0.9 });
  yield 3.4;
  sub('Silas Crewe', 'Every ring. Every pin. I only stopped taking them off.', 3.6);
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
  yield mine(ch.helper() ? 'Dinah. Get behind the bales.' : 'Then I\u2019ll unmake it.', 2);
  G.cam.yaw = Math.PI + 0.16;
  G.cam.pitch = -0.04;
  G.cam.snap();
  void ch;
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
  yield 0.8;
  yield sub('Silas Crewe', press ? '\u2026the Gate\u2026 holds\u2026' : 'It doesn\u2019t\u2026 let go\u2026', 2.8);
  yield mine('No. It rusts.', 2);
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
  p.pos.set(4, G.world.floorAt(4, -146), -146);
  p.yaw = Math.PI;
  p.place();
  const d = ch.dinah;
  if (ch.helper() && d) {
    d.put(5.3, -145.2, Math.PI);
    d.follow();
  }
  b.ch.g.visible = false;
  G.cam.yaw = Math.PI;
  G.cam.snap();
  G.cine.shot([2.4, y + 1.0, -151, 4, y + 2.4, -141, 48], [1.6, y + 1.8, -153, 4, y + 2.8, -141, 54], 5);
  fade(1, 1);
  G.stage.fx.embers(4, 5, -142, 4, 40);
  yield 1.4;
  if (ch.helper()) {
    yield speak(d, 'Dinah', 'Keep walking. It\u2019ll bring every one of them for ten miles.', 3.6);
    if (ch.flags.book) yield speak(d, 'Dinah', 'Let it burn. I\u2019ve got the names.', 2.6);
  } else yield mine('That\u2019ll bring every one of them for ten miles. Good. Let them look at it.', 4.2);
}
export function* theKnock(ch: Chapter): Scene {
  const R = G.world.ref.safe,
    D = G.world.ref.door_safe,
    y = R.y,
    p = G.player,
    c = ch.celestine!;
  p.act = 'none';
  p.pos.set(D.x, G.world.floorAt(D.x, D.z + 0.9, y + 0.2), D.z + 0.9);
  p.yaw = Math.PI;
  p.place();
  G.cine.shot(
    [D.x + 1.75, y + 1.45, D.z + 1.25, D.x - 0.1, y + 1.4, D.z + 0.6, 46],
    [D.x + 1.5, y + 1.45, D.z + 1.15, D.x - 0.1, y + 1.42, D.z + 0.6, 42],
    6,
  );
  if (ch.flags.pot)
    for (let i = 0; i < 7; i++) {
      sound.play('wood', { v: 0.18 + 0.1 * Math.random(), r: 1.5 });
      yield 0.11 + (i % 3) * 0.05;
    }
  else {
    for (let i = 0; i < 3; i++) {
      sound.play('wood', { v: 0.4 });
      yield 0.45;
    }
  }
  yield 1.3;
  c.put(R.x + 0.1, D.z - 0.9, 0);
  if (ch.flags.pot) yield sub('A voice within', 'That\u2019s how my own people knock.', 2.6);
  else {
    yield sub('A voice within', 'That is not how my people knock.', 2.4);
    yield mine('Nobody taught me how. I came by the star.', 2.8);
    yield sub('A voice within', '\u2026That\u2019ll do.', 1.6);
  }
  sound.play('unlock', { v: 0.8 });
  yield 0.5;
  G.world.setDoor(D, true);
  sound.play('door_open', { v: 0.8 });
  G.cine.shot([D.x - 0.9, y + 1.6, D.z + 1.9, D.x + 0.1, y + 1.4, D.z - 0.7, 38], null, 1);
  yield 0.7;
  yield speak(c, 'Celestine', 'Get in out of the damp. Not on the good rug.', 2.8);
  c.walk(R.x - 0.4, R.z - 0.7);
  p.walkTo = { x: R.x + 0.4, z: R.z + 1.6 };
  const d = ch.dinah;
  if (ch.helper() && d) {
    d.put(D.x + 0.6, D.z + 1.6, Math.PI);
    d.walk(R.x + 1.5, R.z + 1.1);
  }
  yield 1.8;
  p.walkTo = null;
}
export function* ending(ch: Chapter): Scene {
  const R = G.world.ref.safe,
    y = R.y,
    p = G.player,
    c = ch.celestine!,
    d = ch.dinah,
    F = ch.flags,
    help = ch.helper();
  p.act = 'none';
  p.walkTo = null;
  p.pos.set(R.x + 0.5, G.world.floorAt(R.x + 0.5, R.z + 0.7, y + 0.2), R.z + 0.7);
  p.yaw = yawOf(-0.9, -1.4);
  p.place();
  c.put(R.x - 0.4, R.z - 0.7, 0.5);
  if (help && d) {
    d.stay();
    d.put(R.x + 1.7, R.z - 0.2, -1.6);
  }
  fade(1, 0.4);
  const lots = G.inv.s.docs.includes('lots') || G.inv.has('lotbook') || F.book;
  G.cine.shot(
    [R.x - 0.55, y + 1.5, R.z + 1.85, R.x - 0.3, y + 1.35, R.z - 0.7, 42],
    [R.x - 0.5, y + 1.47, R.z + 1.45, R.x - 0.35, y + 1.38, R.z - 0.7, 36],
    8,
  );
  yield 0.5;
  yield speak(c, 'Celestine', 'Isaiah Freeman. I sat up with your wife the night your boy was born.', 4);
  yield mine('They told me Texas.', 1.8);
  if (lots) {
    yield speak(c, 'Celestine', 'And the book told you Natchez.', 2.3);
    yield mine('For a doctor. Vantreight. Upriver on the twenty-second.', 3.4);
  } else {
    yield speak(
      c,
      'Celestine',
      'They tell everybody Texas. She went to Natchez, with the boy, on the Order\u2019s own boat. I saw her at the rail.',
      5.4,
    );
  }
  G.cine.shot(
    [R.x - 1.5, y + 1.6, R.z - 1.4, R.x + 0.5, y + 1.5, R.z + 0.8, 36],
    [R.x - 1.3, y + 1.58, R.z - 1.2, R.x + 0.5, y + 1.52, R.z + 0.8, 30],
    5,
  );
  yield mine('Then I\u2019m not going to Canada.', 2.4);
  yield speak(c, 'Celestine', 'No. I didn\u2019t suppose you were.', 2.2);
  yield mine('Not yet.', 1.6);
  G.cine.shot(
    [R.x - 0.75, y + 1.45, R.z + 0.75, R.x - 0.38, y + 1.4, R.z - 0.7, 34],
    [R.x - 0.7, y + 1.45, R.z + 0.6, R.x - 0.38, y + 1.42, R.z - 0.7, 31],
    7,
  );
  yield speak(
    c,
    'Celestine',
    'Then hear me. It isn\u2019t a road. It\u2019s only people. One knows the next one, and that\u2019s all she knows, so that\u2019s all they can beat out of her.',
    6.6,
  );
  if (help && d) {
    G.cine.shot(
      [R.x + 0.3, y + 1.5, R.z - 1.0, R.x + 1.7, y + 1.42, R.z - 0.15, 40],
      [R.x + 0.45, y + 1.5, R.z - 0.9, R.x + 1.7, y + 1.42, R.z - 0.15, 36],
      6,
    );
    if (F.book) {
      yield speak(
        d,
        'Dinah',
        'I\u2019ll stay and copy this. Every name. If it\u2019s written down in more than one place, they can\u2019t burn it.',
        5,
      );
      yield speak(c, 'Celestine', 'Then I have two people tonight, and not one passenger.', 3.4);
    } else {
      yield speak(
        d,
        'Dinah',
        'My mother\u2019s in Mobile, or she was. I\u2019ll go that way. Don\u2019t look at me like that, Isaiah. I walked here same as you.',
        6,
      );
    }
  } else {
    yield speak(c, 'Celestine', 'There was a girl in Crewe\u2019s smokehouse. Dinah. She was bringing me something.', 4);
    yield mine(F.heardDinah || F.t_smoke_near ? '\u2026I heard her.' : '\u2026I didn\u2019t know.', 2.4);
    yield speak(c, 'Celestine', 'Well. You\u2019ll carry that. I\u2019ll send someone.', 3);
  }
  fade(0, 1.2);
  yield 1.5;
  const e = { x: -10, z: -196 };
  G.world.setDoor(G.world.ref.door_safe, false, true);
  p.pos.set(e.x + 1.2, G.world.floorAt(R.x, R.z + 5.6), R.z + 6.1);
  p.pos.x = R.x + 1.5;
  p.yaw = Math.PI * 0.9;
  p.place();
  p.act = 'none';
  G.stage.sky.u.clear.value = 0.9;
  ch.flags.star = 1;
  G.cine.shot(
    [R.x + 3.4, y + 0.6, R.z + 8.6, R.x + 1.2, y + 1.6, R.z + 4.0, 44],
    [R.x + 4.6, y + 1.0, R.z + 10.2, R.x + 0.2, y + 4.4, R.z - 3, 50],
    11,
  );
  fade(1, 2.4);
  yield 2.2;
  yield sub('Celestine', 'There\u2019s a skiff under the porch. Keep the star on your nose till you smell the big river.', 4.6);
  yield 0.4;
  yield mine('Abigail. Samuel. I\u2019m coming.', 3);
  pose('lookabout');
  yield 1.6;
  fade(0, 2.2);
  yield 2.4;
  bus.emit('lines', ['In the big house at Harrow Hall, someone rang the bell.']);
  sound.play('bell', { v: 0.7, wet: 0.7 });
  yield 3.6;
  bus.emit('lines', ['It rang all night. Down the river, others answered.']);
  yield 3.8;
  bus.emit('lines', null);
}
