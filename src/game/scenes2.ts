import * as T from 'three';
import { G, later } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Scene } from './cinematic';
import type { Chapter2 } from './chapter2';
import type { Npc } from '../actors/npc';
import { FERRY } from '../world/bayou';
import { WATER } from '../world/terrain';
import { yawOf } from '../core/math';
import { face, fade, mine, pose, speak, sub, two } from './scenes';
/** Scenes for Chapter Two, Blood in the Bayou. */
const S = (a: number[], b: number[] | null, t: number, ease = true) => G.cine.shot(a, b, t, ease);
const put = (n: Npc | undefined | null, x: number, z: number, yaw: number, clip = 'stand') => {
  if (!n) return;
  n.put(x, z, yaw);
  n.mode = 'act';
  n.play(clip, true);
};
const stand = (x: number, z: number, yaw: number, clip = 'stand') => {
  const p = G.player;
  p.act = 'none';
  p.walkTo = null;
  p.pos.set(x, G.world.floorAt(x, z), z);
  p.yaw = yaw;
  p.place();
  pose(clip, { loop: true, fade: 30 });
};
const free = (yaw: number) => {
  const p = G.player;
  p.walkTo = null;
  p.act = 'none';
  G.cam.yaw = yaw;
  G.cam.pitch = -0.06;
  G.cam.snap();
};
/** nine nights on: four people walking in each other's steps */
export function* wetWood(ch: Chapter2): Scene {
  const m = ch.mate!,
    d = ch.folk.dinah!,
    a = ch.folk.amos!,
    p = G.player;
  fade(0, 0);
  bus.emit('objective', '');
  ch.cue = 'north';
  bus.emit('lines', ['Nine nights.', 'They walked when it was dark and lay down when it was not.']);
  stand(2.4, 116.5, Math.PI);
  put(m, 1.6, 113.6, Math.PI);
  put(d, 2.0, 119, Math.PI);
  put(a, 3.0, 120.6, Math.PI);
  yield 4.6;
  bus.emit('lines', null);
  yield 0.5;
  bus.emit('card', { a: 'Chapter Two', b: 'Blood in the Bayou' });
  fade(1, 1.8);
  const y = G.world.H(2, 108);
  // along the ground, feet first
  p.act = 'none';
  p.walkTo = { x: -1.2, z: 108 };
  m.walk(-2.2, 105.2);
  d.walk(0.4, 110.4);
  a.walk(2.6, 112.4);
  S([-3.6, y + 0.5, 104.4, 0.6, y + 0.9, 112, 46], [-4.6, y + 1.1, 102.6, 0.2, y + 1.2, 111, 42], 6.5);
  yield 5.6;
  yield speak(m, 'Moses', 'Step where I step. Water keeps no prints.', 2.8);
  stand(-1.2, 108, Math.PI);
  put(m, -2.1, 105.6, 0.35);
  put(d, 0.3, 109.2, Math.PI);
  put(a, 1.7, 110.4, Math.PI);
  face(d, -1, 36, 1);
  yield speak(d, 'Dinah', 'You keep saying there\u2019s a boat.', 2.2);
  face(m, 1, 34, 1);
  yield speak(m, 'Moses', 'There\u2019s a flat, and a man named Nathaniel who works it. Fishing people. No map has them, and they like it that way.', 5.8);
  face(p, 1, 34);
  yield mine('And north of the water?', 1.9);
  face(m, 1, 31, 0.92);
  yield speak(m, 'Moses', 'More of this. Then a road. Then somebody who might have seen a wagon with your people in it.', 5);
  face(a, -1, 36, 1);
  yield speak(a, 'Amos', 'Anybody hear frogs? I been hearing frogs nine nights.', 3.2);
  S([-4.4, y + 1.7, 102.4, -0.8, y + 1.25, 107.6, 42], [-4.6, y + 1.8, 101.6, -0.8, y + 1.25, 107.6, 38], 5);
  sound.stopLoops();
  yield 1.9;
  yield speak(m, 'Moses', 'You two keep here, down low, till I whistle. Isaiah. You and me.', 3.8);
  // off to the side, clear of the camera behind his shoulder
  put(d, 3.4, 109.6, 2.6);
  put(a, 4.5, 110.9, 2.9);
  d.idle = a.idle = 'crouch';
  d.stay();
  a.stay();
  d.act = a.act = '';
  m.idle = 'stand';
  m.follow();
  free(Math.PI);
  ch.cue = null;
}
/** Samuel, out over the black water, where nobody could be standing */
export function* aVoice(ch: Chapter2): Scene {
  const p = G.player,
    m = ch.mate!,
    X = 15.5,
    Z = 32;
  p.act = 'none';
  p.vel.set(0, 0, 0);
  sound.play('breath', { x: 14, y: 1, z: 33, v: 1, r: 1.7, ref: 8, wet: 0.9 });
  ch.cue = 'dread';
  yield sub('A child\u2019s voice', 'Papa?', 1.8);
  const y = p.pos.y;
  p.yaw = yawOf(X - p.pos.x, Z - p.pos.z);
  p.place();
  pose('stand', { loop: true, fade: 6 });
  ch.ghost(X, Z);
  const dx = X - p.pos.x,
    dz = Z - p.pos.z,
    l = Math.hypot(dx, dz),
    ux = dx / l,
    uz = dz / l;
  m.put(p.pos.x + ux * -1.3 + uz * 0.5, p.pos.z + uz * -1.3 - ux * 0.5, p.yaw - 0.5);
  m.mode = 'act';
  m.play('stand', true);
  // past his shoulder: very small, very far out, and lit by nothing
  S([p.pos.x - ux * 1.5 - uz * 0.75, y + 1.75, p.pos.z - uz * 1.5 + ux * 0.75, X, 0.35, Z, 42], [p.pos.x - ux * 1.1 - uz * 0.7, y + 1.72, p.pos.z - uz * 1.1 + ux * 0.7, X, 0.35, Z, 26], 4.2);
  yield 2.2;
  yield mine('\u2026Sam?', 1.6);
  S([X - ux * 3.6, 0.25, Z - uz * 3.6, X, 0.35, Z, 40], [X - ux * 2.6, 0.3, Z - uz * 2.6, X, 0.42, Z, 34], 5);
  yield speak(ch.sam, 'Samuel', 'Papa, I dropped the star. It\u2019s in the water. Come help me look.', 4.2);
  face(p, 1, 33);
  p.ch.morph('strain', 0.55);
  yield 1.5;
  face(m, -1, 40, 1.1);
  yield speak(m, 'Moses', 'Isaiah? You\u2019ve stopped walking.', 2.4);
  p.ch.morph('strain', 0);
  m.follow();
  free(Math.PI);
}
/** what goes to him finds out what it is */
export function* notHim(ch: Chapter2): Scene {
  const s = ch.sam;
  sound.play('breath', { v: 1, r: 1.4, wet: 0.9 });
  yield speak(s, 'Samuel', 'My name is Samuel Freeman.', 2.2);
  yield speak(s, 'Samuel', 'My name is Samuel Freeman. My name is.', 2.4);
  ch.lose();
  G.cam.shake(0.3);
  sound.sting('reveal');
  for (const id of ['v_h1', 'v_h2', 'v_h3']) (G.enemies.find((e) => e.id === id) as any)?.wake?.();
  yield 0.6;
  yield mine('That\u2019s the paper. That\u2019s what he wrote on the paper. Nobody saw that but me.', 4.4);
  yield 5;
  ch.cue = null;
  yield speak(ch.mate, 'Moses', ch.flags.told ? 'It went in your head and it got him out. Don\u2019t you follow it again.' : 'What in God\u2019s name did you go out there for?', 4);
}
/** the pin is out of the drum, and she is out of the wagon */
export function* esther(ch: Chapter2): Scene {
  const w = G.world.ref.wagon,
    e = ch.folk.esther!,
    m = ch.mate!,
    p = G.player,
    c = Math.cos(w.yaw),
    s = Math.sin(w.yaw);
  const at = (x: number, z: number): [number, number] => [w.x + x * c + z * s, w.z - x * s + z * c];
  bus.emit('objective', '');
  ch.cue = 'none';
  const [px, pz] = at(0.55, -4.1),
    [ex, ez] = at(0.05, -2.75),
    [mx, mz] = at(-1.75, -5.0);
  const y = G.world.H(px, pz);
  stand(px, pz, yawOf(ex - px, ez - pz));
  put(m, mx, mz, yawOf(ex - mx, ez - mz));
  put(e, ex, ez, yawOf(px - ex, pz - ez), 'crouch');
  const [ax, az] = at(2.5, -4.6);
  S([ax, y + 1.0, az, ex, y + 0.9, ez, 44], [ax - 0.3, y + 1.15, az, ex, y + 1.1, ez, 38], 5);
  fade(1, 0.6);
  yield 1.6;
  yield speak(e, 'A woman', 'If you\u2019re theirs, get it over with. If you\u2019re not, get this iron off my wrist.', 4.4);
  e.play('stand', true, { fade: 4 });
  G.stage.fx.sparks(ex, y + 1.0, ez, 14);
  sound.play('clang', { x: ex, y: 1, z: ez, v: 0.8 });
  yield 1.2;
  face(e, 1, 34, 1);
  yield speak(e, 'Esther', 'Esther. I got out of the doctor\u2019s wagon two nights back. These two put me in theirs.', 4.6);
  face(p, 1, 34, 1);
  yield mine('What doctor?', 1.5);
  face(e, 1, 31, 0.95);
  yield speak(e, 'Esther', 'Whitmore. Providence.', 2.4);
  ch.cue = 'sorrow';
  two(p.pos, e.pos, y, -1, 2.7, 40, 36, 7);
  yield 0.8;
  yield mine('There\u2019s a woman there. Sarah. She\u2019s about so high. She hums when she works and she don\u2019t know it.', 5.4);
  face(e, -1, 33, 0.95);
  yield 1.0;
  yield speak(e, 'Esther', 'You\u2019re the smith.', 2);
  yield speak(e, 'Esther', 'She\u2019s alive.', 2.2);
  face(p, -1, 30, 0.9);
  p.ch.morph('strain', 0.45);
  yield 2.2;
  face(e, 1, 33, 0.95);
  yield speak(e, 'Esther', 'They have her tend the sick ones. What he gives her to put in us, she pours out, and puts in salt water. Nights, she sits up with whoever\u2019s worst.', 7.4);
  yield speak(e, 'Esther', 'I\u2019m walking because of her. There\u2019s a good many are.', 3.4);
  face(p, 1, 32, 0.95);
  yield mine('And my boy.', 1.6);
  face(e, -1, 31, 0.92);
  yield speak(e, 'Esther', 'They took him off from her the first week. Upstairs. She knows his step. She counts it across the ceiling every night, to be sure.', 7);
  face(p, -1, 29, 0.88);
  p.ch.morph('strain', 0.6);
  yield 1.6;
  yield mine('Then he ain\u2019t out here.', 2.4);
  if (ch.flags.told) {
    face(m, 1, 34, 1);
    yield speak(m, 'Moses', 'No. He ain\u2019t. Hold on to that.', 2.8);
  } else {
    face(m, 1, 34, 1);
    yield speak(m, 'Moses', 'Why would he be out here?', 2.4);
    face(p, 1, 32, 0.95);
    yield mine('\u2026No reason.', 1.6);
  }
  p.ch.morph('strain', 0);
  ch.doc0('stitch');
  two(p.pos, e.pos, y, -1, 2.8, 42, 38, 5);
  yield speak(e, 'Esther', 'She said if I met a man with burned arms, give him this. It\u2019s off her sleeve.', 4.4);
  yield 1;
  fade(0, 0.9);
  yield 1.2;
  yield* gathered(ch);
}
/** everybody under one roof, and one small thing missing */
export function* gathered(ch: Chapter2): Scene {
  const h = G.world.ref.hut_boat,
    p = G.player,
    m = ch.mate!,
    { esther: e, dinah: d, amos: a } = ch.folk;
  ch.cue = 'sanctuary';
  const y = h.y;
  stand(14.3, 10.7, 0.2);
  put(m, 13.2, 10.5, 0.9);
  put(e, 16.4, 11.4, -1.6, 'crouch');
  put(d, 15.7, 9.9, -0.7);
  put(a, 12.3, 11.5, 1.6);
  S([14.6, y + 1.75, 9.1, 14.4, y + 1.15, 11.8, 58], [14.5, y + 1.7, 9.4, 14.4, y + 1.15, 11.8, 54], 6);
  fade(1, 1.1);
  yield 1.4;
  face(d!, 1, 40, 1);
  yield speak(d, 'Dinah', 'You whistled like a kettle. We\u2019d have come sooner, but Amos wanted to be sure.', 4.2);
  face(m, 1, 38, 1);
  yield speak(m, 'Moses', 'Nathaniel\u2019s flat is still tied at the landing. But the pin\u2019s sheared in the drum. She won\u2019t wind.', 4.6);
  face(p, 1, 36, 1);
  yield mine('How long a pin?', 1.4);
  face(m, 1, 34, 1);
  yield speak(m, 'Moses', 'Long as my hand. Thick as a thumb.', 2.4);
  S([15.9, y + 1.3, 10.2, 14.3, y + 0.8, 12.3, 46], [15.7, y + 1.25, 10.4, 14.2, y + 0.8, 12.4, 42], 4);
  yield mine('There\u2019s a stove. There\u2019s iron. Give me a quarter of an hour.', 3.4);
  for (const n of [m, d]) n?.stay();
  put(e, 16.6, 11.2, -1.6, 'crouch');
  put(d, 11.9, 8.4, 2.4);
  put(a, 17.2, 8.5, -2.4);
  put(m, 14.7, 8.5, Math.PI);
  for (const n of [e, d, a, m]) n?.stay();
  free(0.1);
  ch.cue = null;
}
/** where everyone sits on the flat: x, z from its middle, facing, how */
const SEATS: [string, number, number, number, string][] = [
  ['moses', -3.05, 0.95, -1.57, 'stand'],
  ['dinah', -3.3, 2.7, -0.4, 'crouch'],
  ['esther', -3.4, -1.75, -0.6, 'crouch'],
  ['amos', -3.3, -2.8, -2.6, 'crouch'],
];
/** put the flat and everybody on it at this place on the water */
export function float(ch: Chapter2, z: number, bob = 0) {
  const r = G.world.ref.raft,
    y = FERRY.y + bob;
  r.g.position.set(FERRY.x, y, z);
  for (const [n, x, dz] of SEATS) {
    const c = n === 'moses' ? ch.mate : (ch.folk as any)[n];
    if (!c || c.off) continue;
    c.pos.set(FERRY.x + x, y, z + dz);
  }
  ch.basket(z);
}
export function seat(ch: Chapter2, z: number) {
  for (const [n, , , ya, clip] of SEATS) {
    const c: Npc = n === 'moses' ? ch.mate : (ch.folk as any)[n];
    if (!c) continue;
    c.mode = 'act';
    c.yaw = ya;
    c.play(clip, true);
  }
  float(ch, z);
}
/** out onto the water, as far as the middle */
export function* crossing(ch: Chapter2): Scene {
  const p = G.player,
    m = ch.mate!,
    d = ch.folk.dinah!,
    e = ch.folk.esther!,
    r = G.world.ref.raft;
  bus.emit('objective', '');
  ch.cue = 'north';
  fade(0, 0.5);
  yield 0.7;
  const ride = (z: number, x = 1.2, dz = -2.2) => {
    p.pos.set(x, FERRY.y + 0.02 * Math.sin(G.time * 1.7), z + dz);
    p.place();
    float(ch, z, 0.02 * Math.sin(G.time * 1.7));
  };
  p.freeze = true;
  p.act = 'none';
  p.yaw = Math.PI;
  pose('stand', { loop: true, fade: 30 });
  seat(ch, -65.3);
  ch.lit = true;
  m.play('interact', true, { rate: 0.7 });
  let z = -65.3;
  const go = function* (t: number, v: number): Scene {
    for (let k = 0; k < t; k += 1 / 30) {
      z -= v / 30;
      ride(z);
      r.drum.rotation.z += v * 0.1;
      if (Math.random() < 0.3) G.stage.fx.splash(-4.4 + Math.random() * 8.8, WATER + 0.03, z - 5.9, 2, 0.4);
      sound.play('ratchet', { x: -4, y: 1, z, v: 0.35 * v, gap: 0.6 });
      yield 1 / 30;
    }
  };
  ride(z);
  S([9.5, 2.2, -77, 0, 0.6, -67.3, 44], [8.4, 1.6, -81, 0, 0.7, -72.3, 40], 7);
  fade(1, 1.2);
  yield* go(3.4, 1.15);
  sub('Amos', 'How deep is it?', 1.8);
  yield* go(2.0, 1.15);
  sub('Moses', 'Nobody\u2019s ever said.', 2);
  yield* go(2.2, 1.15);
  S([1.2, 1.55, z - 5.4, 0.9, 1.35, z - 2, 40], [1.2, 1.5, z - 8.4, 0.9, 1.4, z - 6, 34], 4.6);
  sub('Dinah', 'The frogs have quit again.', 2.4);
  yield* go(2.7, 1.1);
  // the voice, close, and from under the boards
  ch.cue = 'dread';
  sound.play('breath', { v: 1, r: 1.7, wet: 0.9 });
  sub('Samuel', 'Papa. It\u2019s underneath you.', 3);
  yield* go(1.6, 0.6);
  // it stops
  sound.play('wood', { v: 1, r: 0.5 });
  sound.play('chain', { v: 1, r: 0.6 });
  G.cam.shake(0.8);
  z = FERRY.z;
  ride(z);
  ch.cue = 'none';
  p.freeze = false;
  G.world.ref.afloat(true);
  p.reset(1.0, z - 0.6, Math.PI);
  p.pos.y = FERRY.y;
  p.place();
  pose('stand', { loop: true });
  float(ch, z);
  m.play('stand', true);
  m.yaw = -0.6;
  yield 0.1;
  face(m, 1, 38, 1);
  yield 0.5;
  yield speak(m, 'Moses', 'Something\u2019s got hold of the cable.', 2.4);
  const b = ch.widow();
  b.act = 'under';
  // round them, slowly, and nobody says anything
  S([-1.6, 5.6, z + 7.2, 1.4, -0.4, z - 2, 58], [-0.4, 5.9, z + 7.4, 2.6, -0.4, z - 1, 56], 6);
  yield 2.4;
  yield speak(e, 'Esther', 'That ain\u2019t a log.', 2.2);
  yield 1.6;
  S([-2.6, 1.5, z + 0.4, 5, 1.2, z - 1.2, 50], [-2.9, 1.3, z + 0.5, 5, 2.4, z - 1.2, 56], 2.6);
  b.side = 'e' as any;
  b.stage({ side: 'e', now: true, h: [7, -3.6, -1], d: [-1, 0.5, 0], n: [8.4, -5, -1], a: [[7, -4, -3], [7, -4, 1]] });
  yield 0.7;
  for (let i = 0; i < 5; i++) G.stage.fx.splash(6 + Math.random() * 2, WATER, z - 1 + Math.random() * 2 - 1, 24, 2);
  sound.play('water', { x: 6, y: 0, z, v: 1, r: 0.5, ref: 12 });
  sound.play('crash', { x: 6, y: 0, z, v: 0.5, r: 0.6, ref: 12 });
  G.cam.shake(0.9);
  b.stage({ side: 'e', rate: 4.5, j: 0.2, h: [6.4, 4.7, -1], d: [-0.9, -0.25, 0.1], n: [8, -2.6, -1], a: [[4.4, 0.12, -3.1], [4.4, 0.12, 1.1]] });
  p.yaw = Math.PI / 2;
  p.place();
  yield 1.5;
  sound.play('wood', { v: 1, r: 0.7 });
  // look at what she is made of
  S([2.7, 2.6, z + 1.7, 6.0, 4.2, z - 0.9, 50], [2.3, 3.2, z + 1.4, 5.8, 4.5, z - 0.9, 36], 3.4);
  yield 1.6;
  b.stage({ side: 'e', rate: 9, j: 1, h: [5.6, 4.3, -0.9], d: [-1, 0.1, 0.12], n: [8, -2.6, -1], a: [[4.4, 0.12, -3.1], [4.4, 0.12, 1.1]] });
  b.say('warden_roar', 1, 0.55);
  b.say('dog_howl', 0.5, 0.6);
  G.cam.shake(1);
  sound.sting('reveal');
  bus.emit('card', { a: 'The Bayou Widow', b: 'It was never one animal' });
  yield 2.6;
  yield speak(m, 'Moses', 'Down! Everybody down, and hold on to something!', 2.6);
  m.play('crouch', true);
  b.stage({ side: 'e', rate: 5, h: [7.4, -4.4, -1], d: [-0.6, 0.7, 0], n: [9, -5.6, -1], a: [[6.6, -4, -3], [6.6, -4, 1]] });
  yield 0.5;
  G.stage.fx.splash(6.6, WATER, z - 1, 40, 2);
  sound.play('water', { x: 6, y: 0, z, v: 1, r: 0.55, ref: 12 });
  yield 0.4;
  free(Math.PI / 2);
}
export function* widowAgain(ch: Chapter2): Scene {
  const b = ch.widow();
  void b;
  const z = FERRY.z;
  S([-2.8, 1.8, z + 2.4, 5, 1.0, z - 1.2, 54], [-2.4, 1.7, z + 2.1, 5, 1.0, z - 1.2, 50], 1.2);
  yield 1.1;
  free(Math.PI / 2);
}
/** fire goes in where nothing ought to */
export function* widowFalls(ch: Chapter2): Scene {
  const p = G.player,
    b = G.boss as any,
    r = G.world.ref.raft,
    z = FERRY.z,
    y = FERRY.y,
    k = r.basket as T.Group;
  bus.emit('objective', '');
  ch.cue = 'none';
  p.end();
  p.bleeding = false;
  const at = (x: number, dz: number, ya: number, clip: string, o: any = {}) => {
    p.pos.set(x, y, z + dz);
    p.yaw = ya;
    p.place();
    pose(clip, { fade: 30, ...o });
  };
  // she cannot let go. He looks at the fire
  b.stage({ side: 's', now: true, rate: 9, j: 0.55, h: [1.1, 0.75, 5.3], d: [-0.05, 0.02, -1], n: [1.2, -2.4, 8.6], a: [[-0.9, 0.12, 5.2], [3.0, 0.12, 5.2]] });
  at(2.55, 3.1, 0.9, 'stand', { loop: true });
  S([-0.9, y + 1.15, z + 1.6, 2.2, y + 1.0, z + 4.4, 46], [-0.5, y + 1.1, z + 1.8, 2.3, y + 1.0, z + 4.4, 42], 1.8);
  yield 1.0;
  p.ch.an.set('both', 'hammer2', { loop: false, restart: true, fade: 20, rate: 1.15 });
  yield 0.34;
  sound.play('clang', { x: 3.6, y: 1, z: z + 4.6, v: 1 });
  sound.play('iron', { x: 3.6, y: 1, z: z + 4.6, v: 1, r: 0.7 });
  G.stage.fx.sparks(3.6, y + 1.1, z + 4.7, 40, -0.6, 0.5, -0.4, 1.6);
  G.cam.shake(0.5);
  // the basket goes off its post, end over end, into her
  const from = k.position.clone(),
    to = new T.Vector3(1.12, 0.62, 3.95);
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    k.position.lerpVectors(from, to, t);
    k.position.y += Math.sin(t * Math.PI) * 0.7;
    k.rotation.z = t * 2.4;
    ch.flame(FERRY.x + k.position.x, y + k.position.y + 0.9 * (1 - t) - 0.32 * t, z + k.position.z, 1 - 0.55 * t);
    G.stage.fx.embers(FERRY.x + k.position.x, y + k.position.y + 0.6, z + k.position.z, 0.3, 3);
    yield 0.028;
  }
  b.say('bone', 1, 0.6);
  b.tJ = 0.34;
  G.slow = 0.4;
  G.slowT = 0.5;
  // and he sees to it that it stays there
  at(1.2, 1.55, 0, 'heavy', { rate: 1.0 });
  S([3.4, y + 0.9, z + 2.1, 1.3, y + 0.85, z + 3.3, 48], [3.1, y + 0.85, z + 2.2, 1.3, y + 0.8, z + 3.3, 44], 1.6);
  yield 0.62;
  const blow = (n: number) => {
    sound.play('clang', { x: 1.1, y: 0.7, z: z + 3.4, v: 1, r: 0.8 });
    sound.play('splat', { x: 1.1, y: 0.7, z: z + 3.4, v: 1, r: 0.8 });
    G.stage.fx.sparks(1.1, y + 0.8, z + 3.3, 34, 0, 0.7, -0.6, 1.5);
    G.stage.fx.blood(1.1, y + 0.75, z + 3.2, 0.2 * n, -1, 26, true);
    G.stage.fx.embers(1.1, y + 0.8, z + 3.4, 0.5, 14);
    G.cam.shake(0.8);
    G.input.rumble(1, 0.8, 200);
    k.position.z += 0.42;
    k.position.y += 0.05;
    b.say('warden_hurt', 1, 0.6);
  };
  blow(1);
  sound.sting('last_blow', 0);
  yield 0.5;
  p.ch.an.set('both', 'hammer3', { loop: false, restart: true, fade: 20, rate: 0.9 });
  yield 0.42;
  blow(-1);
  k.visible = false;
  yield 0.35;
  // it takes. Up she goes, lit from the inside
  ch.swallowed = true;
  at(0.4, 0.4, 0, 'stand', { loop: true });
  b.stage({ side: 's', rate: 5, j: 1, h: [1.4, 5.0, 7.0], d: [0.12, 0.93, -0.3], n: [1.4, -2.4, 9], a: [[-0.7, 2.6, 5.7], [3.4, 3.0, 5.9]] });
  b.say('warden_roar', 1, 0.6);
  b.say('dog_yelp', 0.8, 0.6);
  S([-1.6, y + 0.9, z + 0.4, 1.3, y + 3.0, z + 6.4, 56], [-2.2, y + 0.8, z - 0.6, 1.3, y + 3.6, z + 6.6, 60], 4);
  for (let i = 0; i < 74; i++) {
    b.mouth(A);
    ch.flame(A.x, A.y - 0.5, A.z, 1.6);
    G.stage.fx.embers(A.x, A.y, A.z, 0.5, 2);
    if (i % 5 === 0) G.stage.fx.smoke(A.x, A.y + 0.5, A.z, { s: 0.8, a: 0.5, c: 0.06 });
    if (i % 9 === 0) for (const n of [3, 5, 7]) G.stage.fx.embers(b.neck.bones[n].position.x, b.neck.bones[n].position.y, b.neck.bones[n].position.z, 0.6, 6);
    if (i === 26) b.say('warden_hurt', 1, 0.5);
    if (i === 46) b.say('warden_grunt', 1, 0.45);
    yield 0.033;
  }
  // back, and down, and the water shuts
  b.stage({ side: 's', rate: 2.2, j: 0.5, h: [2.4, -1.6, 11.5], d: [0.2, 0.75, 0.55], n: [2, -5, 11], a: [[-0.4, -3, 7.4], [3.6, -3, 7.8]] });
  S([-0.6, y + 2.4, z + 1.6, 2.0, y + 0.6, z + 9, 54], [-0.4, y + 2.6, z + 2.4, 2.0, y - 0.2, z + 9.6, 46], 3.4);
  for (let i = 0; i < 40; i++) {
    b.mouth(A);
    if (A.y > WATER) ch.flame(A.x, A.y - 0.4, A.z, 1.3);
    else ch.flame(0, -9, 0, 0);
    if (i === 14 || i === 20) {
      for (let q = 0; q < 4; q++) G.stage.fx.splash(1.6 + q * 0.6, WATER, z + 9 + q * 0.5, 30, 2.2);
      sound.play('water', { v: 1, r: 0.5 });
      G.cam.shake(0.7);
    }
    if (i > 16 && i % 3 === 0) G.stage.fx.smoke(2.2, WATER + 0.1, z + 10, { s: 1.1, a: 0.5, c: 0.5, v: 1.6 });
    yield 0.04;
  }
  b.end();
  G.stage.fx.embers(2.2, WATER + 0.2, z + 10, 1, 10);
  yield 1.4;
  face(p, 1, 34, 1);
  yield 1.3;
  yield sub('', 'The light went on a little while, going down.', 3.4);
  // the cable is only a cable again
  const m = ch.mate!;
  m.play('stand', true);
  face(m, 1, 34, 1);
  yield speak(m, 'Moses', 'She\u2019s let go of it. Wind. Wind, wind, wind!', 3);
  m.play('interact', true, { rate: 1.5 });
  ch.cue = 'freedom';
  sound.play('ratchet', { v: 1 });
  S([6.6, 2.4, z - 9, 0, 0.6, z, 46], [6.2, 2.0, z - 11, 0, 0.6, z - 2, 42], 4);
  p.freeze = true;
  let q = z;
  for (let i = 0; i < 90; i++) {
    q -= 0.05;
    p.pos.set(0.4, y, q + 0.4);
    p.place();
    float(ch, q, 0.02 * Math.sin(G.time * 1.7));
    r.drum.rotation.z += 0.02;
    yield 1 / 30;
    if (i === 60) fade(0, 1);
  }
  p.freeze = false;
  yield 0.5;
}
const A = new T.Vector3();
/** the far side of the water. One of them has been carrying something longer than nine nights */
export function* farBank(ch: Chapter2): Scene {
  const R = G.world.ref.rest,
    p = G.player,
    m = ch.mate!,
    { esther: e, dinah: d, amos: a } = ch.folk;
  bus.emit('objective', '');
  ch.lit = false;
  ch.flame(0, -9, 0, 0);
  R.fire.set(true);
  const { x, y, z } = R;
  const g = (px: number, pz: number) => yawOf(x - px, z - pz);
  stand(x - 2.1, z + 0.9, g(x - 2.1, z + 0.9), 'sit');
  put(m, x - 0.5, z + 1.95, g(x - 0.5, z + 1.95), 'sit');
  put(e, x + 1.9, z + 0.8, g(x + 1.9, z + 0.8), 'crouch');
  put(d, x + 1.4, z - 1.5, g(x + 1.4, z - 1.5), 'crouch');
  put(a, x + 0.75, z + 2.35, g(x + 0.75, z + 2.35), 'crouch');
  ch.cue = 'sorrow';
  S([x - 3.2, y + 1.7, z - 3.6, x - 0.2, y + 0.7, z + 0.6, 50], [x - 2.7, y + 1.5, z - 3.2, x - 0.3, y + 0.75, z + 0.7, 44], 7);
  bus.emit('card', { a: 'The far bank', b: 'Before day' });
  fade(1, 1.8);
  yield 3.4;
  yield speak(d ?? null, 'Dinah', 'Five got on. Five got off.', 2.8);
  yield 0.8;
  face(p, 1, 34, 0.95);
  yield mine('You weren\u2019t surprised.', 2);
  face(m, 1, 34, 0.95);
  yield speak(m, 'Moses', 'By what?', 1.6);
  face(p, 1, 31, 0.9);
  yield mine(ch.flags.told ? 'Any of it. I told you a dead bog was talking to me in my son\u2019s voice, and you nodded.' : 'Any of it. You looked at that thing and you looked tired.', 5);
  two(p.pos, m.pos, y, -1, 2.6, 40, 36, 7, 1.1);
  yield 1.6;
  yield speak(m, 'Moses', 'First time I saw that red root was in Georgia. Growing out of a well. Folks were drinking from it.', 5.6);
  yield speak(m, 'Moses', 'Second time, I\u2019d gone back for my daughter.', 3.4);
  face(m, -1, 31, 0.9);
  yield 1.2;
  yield speak(m, 'Moses', 'Abigail. She was nineteen. I had the night set, and the road, and a coat for her. I was one day late.', 6.2);
  yield speak(m, 'Moses', 'There was a man in the yard told me a preacher had come through and she\u2019d walked off with him, smiling. Her and thirty more. All in step.', 7);
  face(p, -1, 31, 0.92);
  yield mine('How long?', 1.5);
  face(m, 1, 29, 0.88);
  yield 0.8;
  yield speak(m, 'Moses', 'Six years.', 2.2);
  yield 1.2;
  yield speak(m, 'Moses', 'I bring people north. That\u2019s true, and I\u2019d do it if she was sitting here. But every road I pick is one I ain\u2019t looked down yet.', 7);
  // what he has, he holds out
  two(p.pos, m.pos, y, 1, 2.5, 38, 34, 8, 1.05);
  yield 1.4;
  yield mine('You should have told me.', 2);
  yield speak(m, 'Moses', ch.flags.told ? 'You told me about the voice. I should have told you then. That\u2019s fair.' : 'You heard your boy out on that water, didn\u2019t you. And didn\u2019t tell me.', 5);
  if (!ch.flags.told) {
    face(p, 1, 31, 0.92);
    yield mine('\u2026Yes.', 1.6);
    face(m, 1, 31, 0.92);
    yield speak(m, 'Moses', 'Then we\u2019re even. Let\u2019s neither of us do it again.', 3.4);
  }
  face(e!, 1, 34, 1);
  yield speak(e!, 'Esther', 'There\u2019s a rail line two days up. The doctor\u2019s wagons meet a train there. If your people are written down anywhere, it\u2019s there.', 6.4);
  face(p, 1, 30, 0.88);
  yield 1.2;
  yield mine('Two days.', 1.8);
  ch.cue = 'freedom';
  S([x - 2.4, y + 1.0, z - 2.7, x - 0.4, y + 0.8, z + 0.9, 44], [x - 4.2, y + 5.4, z - 7.5, x - 0.2, y + 0.4, z + 0.6, 50], 9);
  yield 2.6;
  yield sub('', 'Nobody slept. Toward morning the frogs started up again, one, and then all of them.', 5.4);
  fade(0, 2.6);
  yield 3;
  void later;
}
