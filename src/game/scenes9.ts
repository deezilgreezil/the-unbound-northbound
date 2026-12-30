import * as T from 'three';
import { G, later } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Scene } from './cinematic';
import type { Chapter9 } from './chapter9';
import type { Npc } from '../actors/npc';
import { DEEP, HEART9, MIND9, PARLOR9, TRUNK9, WARD } from '../world/deep';
import { yawOf } from '../core/math';
import { face, fade, mine, pose, speak, two } from './scenes';
import { put } from './scenes8';
/** Scenes for Chapter Nine, The Last Master. */
const Q = Math.PI / 2;
const S = (a: number[], b: number[] | null, t: number, ease = true) => G.cine.shot(a, b, t, ease);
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
const H = (x: number, z: number) => G.world.floorAt(x, z);
const dark = (n = 0.5) => (fade(0, n), n + 0.15);
function* gap(): Scene {
  yield dark(0.6);
  later(() => fade(1, 0.8), 120);
}
const Y = (x: number, z: number, a: number, b: number) => yawOf(a - x, b - z);
const A = 'Colonel Ashcroft';

/** somebody with their head down: from in front of them, near the floor, looking up */
const low = (n: Npc, s: number, f: number, d = 1.1, t = 7) => {
  n.ch.g.updateMatrixWorld(true);
  const h = n.ch.bonePos('head'),
    x = Math.sin(n.yaw),
    z = Math.cos(n.yaw),
    y = n.pos.y;
  const m = (k: number, ff: number) => [h.x + x * k + z * 0.5 * s, y + 0.28, h.z + z * k - x * 0.5 * s, h.x + x * 0.04, h.y - 0.03, h.z + z * 0.04, ff];
  S(m(d, f), m(d - 0.12, f - 4), t);
};

/** through the hole in the wall */
export function* under(ch: Chapter9): Scene {
  const { x, z } = G.world.ref.start,
    y = H(x, z);
  fade(0, 0);
  bus.emit('objective', '');
  ch.cue = 'dread';
  bus.emit('lines', ['When the lamps came up again there was nobody standing at the end of the room.', 'There was a hole in the brick, about as high as a boy, and it was cold.']);
  stand(x, z + 1.2, Math.PI);
  yield 6.8;
  bus.emit('lines', null);
  yield 0.5;
  bus.emit('card', { a: 'Chapter Nine', b: 'The Last Master' });
  S([x + 0.7, y + 1.0, z - 5.2, x, y + 1.0, z + 1, 50], [x + 0.5, y + 1.15, z - 3.6, x, y + 1.25, z + 1, 40], 8);
  fade(1, 2.2);
  yield 6;
  face(G.player, 1, 30, 0.9, 7);
  yield 0.8;
  yield mine('Samuel!', 0.9);
  sound.play('choir', { v: 0.35, r: 0.6 });
  yield 2.6;
  S([x + 0.8, y + 1.75, z + 2.2, x + 0.3, y + 1.2, z - 9, 48], [x + 0.6, y + 1.7, z + 1.6, x + 0.6, y + 1.2, z - 12, 38], 8);
  yield speak(null, 'Samuel, a long way off', '\u2026two. Three. Four. Five\u2026', 3);
  yield 1.2;
  face(G.player, -1, 28, 0.86, 8);
  yield 0.6;
  yield mine('He\u2019s counting. He\u2019s letting me hear him.', 2.6);
  yield 0.6;
  yield mine('You keep on, baby. I\u2019ve got you. I\u2019m walking right toward it.', 3.4);
  yield* gap();
  ch.cue = null;
  stand(x, z, Math.PI);
  free(Math.PI);
}

/** the first one */
export function* easter(ch: Chapter9): Scene {
  const c = G.world.ref.ward.cells.se,
    e = ch.need('hollow_b3', c.held[1].x, c.held[1].z, 'easter'),
    y = c.y,
    P = (u: number, v: number) => c.at(u, v),
    p0 = P(0.95, 0.1),
    k = P(0.95, 1.1);
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  yield dark(0.5);
  ch.hush9(true);
  const yw = Y(k.x, k.z, p0.x, p0.z);
  put(e, k.x, k.z, yw, 'kneel_loop');
  stand(p0.x, p0.z, yw + Math.PI);
  const a = P(3.3, -1.2),
    b = P(2.7, -0.9);
  S([a.x, y + 1.75, a.z, k.x, y + 0.9, k.z, 50], [b.x, y + 1.65, b.z, k.x, y + 0.95, k.z, 40], 8);
  fade(1, 0.7);
  yield 2.4;
  yield mine('They\u2019ve got her tied to it. She never even pulled.', 2.8);
  low(e, 1.7, 40, 0.75);
  sound.play('choir', { v: 0.6, r: 0.8 });
  yield 1.6;
  yield speak(null, 'Everybody', 'Lie down. It is easier if you lie down.', 3);
  face(G.player, 1, 29, 0.88, 8);
  yield 1;
  yield mine('No. That\u2019s all of you talking. I want just the one.', 3);
  yield 1.4;
  sound.play('heart', { v: 1 });
  yield 0.8;
  yield speak(null, 'A little girl, somewhere in it', 'Easter! Easter, you\u2019re burning the bread!', 2.8);
  yield 0.8;
  yield mine('Easter?', 1.2);
  low(e, 1.9, 32, 0.62, 9);
  yield 1.2;
  yield mine('Is that you? Easter?', 1.8);
  yield 1.4;
  sound.play('chain', { v: 0.8, r: 1.4 });
  ch.calm9(e);
  e.play('kneel_talk', true);
  yield 0.3;
  face(e, 1, 34, 1.0, 9);
  G.stage.fx.embers(k.x, y + 1.1, k.z, 0.5, 14);
  yield 1.6;
  yield speak(e, 'Easter', '\u2026Say it again.', 1.6);
  yield mine('Easter.', 1);
  yield 1.2;
  yield speak(e, 'Easter', 'That\u2019s me. That\u2019s my name. I had it on the end of my tongue since the fall.', 4.4);
  two(G.player.pos, e.pos, y, 1, 2.5, 42, 36, 9, 1.2);
  yield 1;
  yield mine('There\u2019s more of you. How do I do that again?', 2.4);
  yield speak(e, 'Easter', 'You broke it off me, and there was a minute I wasn\u2019t anybody\u2019s. If you hadn\u2019t said it then I\u2019d have gone back. It\u2019s warm in there. You don\u2019t know how warm.', 7.4);
  yield 0.6;
  face(G.player, -1, 28, 0.86, 9);
  yield 1;
  yield mine('Break it. Then say who they are, before it can.', 3.2);
  yield 1.2;
  yield speak(e, 'Easter', 'He\u2019s got your whole family on brass. Three plates, and a door that wants all three. I heard them hanging it.', 5.2);
  yield* gap();
  ch.cue = null;
  ch.hush9(false);
  stand(p0.x, p0.z, yw);
  free(yw + Math.PI);
}

/** four chairs, and a fire with no chimney */
export function* offer(ch: Chapter9): Scene {
  const { x: X, z: Z } = PARLOR9,
    y = DEEP + 0.1,
    a = ch.need('ashcroft', X + 3.4, Z - 2.4),
    W = G.world.ref;
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.6);
  ch.clearFoes();
  const ax = X + 1.6,
    az = Z - 2.5,
    px = X - 0.6,
    pz = Z - 2.3;
  put(a, X + 3.4, Z + 0.1, Q);
  stand(X, Z + 5.4, Math.PI);
  G.stage.fogNow?.();
  S([X - 4.6, y + 2.5, Z + 5.4, X + 1.6, y + 1.2, Z - 1.4, 58], [X - 3.6, y + 2.3, Z + 4.4, X + 1.8, y + 1.2, Z - 1.4, 46], 10);
  fade(1, 1);
  yield 3.4;
  yield mine('This is the front room. This is the front room at the house.', 3);
  S([X + 0.9, y + 1.75, Z + 3.0, X + 4.4, y + 1.3, Z - 0.4, 42], [X + 1.1, y + 1.7, Z + 2.4, X + 4.2, y + 1.35, Z - 0.2, 32], 8);
  yield 1;
  yield speak(a, A, 'Wipe your feet, if you would. It came three hundred and ten miles, that carpet.', 4.4);
  put(a, ax, az, Y(ax, az, px, pz));
  stand(px, pz, Y(px, pz, ax, az));
  face(a, 1, 31, 0.92, 9);
  yield 1.4;
  yield speak(a, A, 'You\u2019ve grown thin. I told them you would come. They had a sum of money on the river.', 5);
  face(G.player, -1, 29, 0.88);
  yield 1;
  yield mine('Where\u2019s my son?', 1.4);
  yield 0.6;
  two(G.player.pos, a.pos, y, 1, 2.9, 44, 38, 10);
  yield speak(a, A, 'Sixty yards from here, and in better health than you are. Did you never wonder, Isaiah? Two of three sent north, and the best of them left at his anvil?', 7.4);
  yield speak(a, A, 'I left you on purpose. One wants to know what a rope will bear.', 3.8);
  face(G.player, 1, 28, 0.86, 9);
  yield 2;
  yield mine('Jeremiah. Moses. Everybody in the quarters. That was to see what I\u2019d do.', 4.2);
  yield 0.8;
  face(a, -1, 30, 0.9, 9);
  yield speak(a, A, 'No. No, that got out. I will be honest with you, since we are going to be partners. Nobody meant October.', 5.6);
  yield 1;
  sound.play('paper', { v: 0.8 });
  S([X + 2.2, y + 1.55, Z - 3.1, X + 3.7, y + 0.85, Z - 4.4, 38], [X + 2.5, y + 1.5, Z - 3.3, X + 3.7, y + 0.86, Z - 4.4, 28], 6);
  yield 0.8;
  yield speak(a, A, 'Free papers. Yours, hers, the boy\u2019s. Signed, and sealed, and entered at Frankfort. There is a house goes with them, and four hundred acres.', 6.6);
  face(a, 1, 30, 0.9, 10);
  yield speak(a, A, 'And what is under this floor. You can speak to it. I have spent a fortune, and it will not so much as look at me. It turned its head for you in a swamp.', 7.2);
  yield speak(a, A, 'You would have the running of it. I should only advise.', 2.8);
  face(G.player, -1, 27, 0.84, 11);
  yield 2.4;
  face(a, -1, 28, 0.86, 11);
  yield speak(a, A, 'Imagine it, Isaiah. No man could ever put a chain on you again.', 4.6);
  yield 1.8;
  face(G.player, 1, 27, 0.84, 11);
  yield 1;
  yield mine('You still don\u2019t understand.', 2.4);
  yield 0.8;
  face(a, 1, 29, 0.88, 7);
  yield speak(a, A, 'Understand what?', 1.8);
  yield 1.2;
  face(G.player, 1, 24, 0.78, 12);
  yield 1.4;
  yield mine('You can\u2019t give me something that was never yours.', 4);
  yield 2.6;
  two(G.player.pos, a.pos, y, -1, 2.9, 42, 36, 9);
  yield 1.4;
  yield speak(a, A, 'No. I see.', 1.8);
  yield 0.8;
  yield speak(a, A, 'You know, my father said the same of you people. That it was no good being kind.', 4.6);
  put(a, X, Z - 5.9, Math.PI);
  S([X - 2.6, y + 1.7, Z - 2.2, X, y + 1.3, Z - 6.4, 44], [X - 2.3, y + 1.65, Z - 2.7, X, y + 1.3, Z - 6.6, 36], 6);
  yield 0.5;
  G.world.setDoor(W.door_far9, true);
  sound.play('door', { x: X, y: y + 1, z: Z - 7, v: 0.8 });
  yield 1.2;
  yield speak(a, A, 'Leave the lamps, would you. I like to find it lit.', 3);
  a.walk(X, Z - 13.5);
  yield 2.4;
  yield* gap();
  ch.drop('ashcroft');
  ch.cue = null;
  stand(X + 2.4, Z - 3.2, Math.PI - 0.6);
  free(Math.PI - 0.8);
}
/** what became of the papers */
export function* papers(ch: Chapter9, burn: boolean): Scene {
  const { x: X, z: Z } = PARLOR9,
    y = DEEP + 0.1;
  bus.emit('objective', '');
  if (burn) {
    yield dark(0.4);
    stand(X + 4.6, Z, Q);
    S([X + 3.0, y + 1.5, Z + 1.8, X + 5.8, y + 0.8, Z, 40], [X + 3.3, y + 1.4, Z + 1.4, X + 5.8, y + 0.7, Z, 32], 6);
    fade(1, 0.5);
    yield 1.2;
    pose('interact');
    yield 0.6;
    sound.play('ignite', { x: X + 6, y: y + 0.4, z: Z, v: 0.7 });
    G.stage.fx.embers(X + 5.9, y + 0.6, Z, 0.5, 24);
    yield 1.6;
    face(G.player, 1, 28, 0.86, 7);
    yield mine('He can\u2019t sign for what he never had.', 2.8);
    yield 0.8;
  } else {
    face(G.player, 1, 29, 0.88, 7);
    pose('interact');
    sound.play('paper', { v: 0.8 });
    yield 1.4;
    yield mine('It\u2019s not worth a thing to me. It might be worth something to a man on a bridge with a badge.', 5);
    yield 0.6;
  }
  yield* gap();
  ch.cue = null;
  stand(burn ? X + 3.4 : X + 2.4, burn ? Z - 1.0 : Z - 3.2, Math.PI);
  free(Math.PI - 0.4);
}

/** under the river, under the hills, under all of it */
export function* court(ch: Chapter9): Scene {
  const T9 = TRUNK9,
    R = G.world.ref,
    s = ch.boy9(),
    a = ch.need('ashcroft', -2.4, T9.z + 4),
    y = HEART9.floor,
    p = G.player;
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.6);
  ch.clearFoes();
  ch.master9(a);
  stand(3.2, -56.8, Math.PI);
  G.stage.fogNow?.();
  S([10, y + 7.4, -46, 0, y + 6, T9.z, 56], [6, y + 5.0, -50, 0, y + 4.4, T9.z, 44], 9);
  fade(1, 1.2);
  sound.play('choir', { v: 0.9, r: 0.5 });
  yield 4.4;
  face(p, 1, 29, 0.9, 7);
  yield mine('Lord. That\u2019s what\u2019s been under everything.', 3);
  const h = R.heart9.samuel;
  S([h.x + 1.6, h.y + 1.35, h.z + 3.0, h.x, h.y + 0.9, h.z, 38], [h.x + 1.2, h.y + 1.25, h.z + 2.3, h.x, h.y + 0.95, h.z, 28], 8);
  yield 1.4;
  yield speak(s, 'Samuel', '\u2026nine hundred and four. Nine hundred and five.', 3.4);
  yield 0.6;
  yield mine('Samuel!', 0.9);
  S([a.pos.x + 1.3, a.pos.y + 1.75, a.pos.z + 2.6, a.pos.x, a.pos.y + 1.45, a.pos.z, 38], [a.pos.x + 1.0, a.pos.y + 1.7, a.pos.z + 2.1, a.pos.x, a.pos.y + 1.5, a.pos.z, 30], 9);
  yield 1;
  yield speak(a, A, 'He can\u2019t hear you. He is keeping several thousand people quiet, and it takes all of his attention.', 5.4);
  yield speak(a, A, 'I should not distract him.', 2);
  face(p, -1, 28, 0.86, 7);
  yield 1.4;
  yield mine('Then I\u2019ll come through you.', 2);
  yield 0.6;
  S([a.pos.x - 1.1, a.pos.y + 1.6, a.pos.z + 2.0, a.pos.x, a.pos.y + 1.4, a.pos.z, 38], [a.pos.x - 0.9, a.pos.y + 1.6, a.pos.z + 1.6, a.pos.x, a.pos.y + 1.5, a.pos.z, 30], 5);
  yield speak(a, A, 'I doubt it. You\u2019ve been out of my house a month, and I have not raised my voice yet.', 4.6);
  a.play('point');
  yield 0.5;
  yield speak(a, A, 'Up.', 0.8);
  sound.play('hollow_scream', { v: 1, r: 0.7 });
  G.cam.shake(0.5);
  yield 0.4;
}

/** he does what he has always done, and calls it a sacrifice */
export function* joined(ch: Chapter9): Scene {
  const a = ch.need('ashcroft', -2.4, TRUNK9.z + 4),
    y = HEART9.floor,
    t = TRUNK9;
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.4);
  ch.hush9(true);
  ch.master9(a);
  stand(1.4, -60.4, Math.PI);
  S([a.pos.x + 1.6, a.pos.y + 1.7, a.pos.z + 2.8, a.pos.x, a.pos.y + 1.4, a.pos.z, 40], [a.pos.x + 1.2, a.pos.y + 1.65, a.pos.z + 2.2, a.pos.x, a.pos.y + 1.45, a.pos.z, 32], 7);
  fade(1, 0.5);
  yield 1.4;
  yield speak(a, A, 'Get up. Get up! I did not say you could\u2026', 2.6);
  yield 0.8;
  face(G.player, 1, 29, 0.88);
  yield mine('They\u2019re not lying down for me. They\u2019re just done getting up for you.', 4);
  face(a, -1, 28, 0.86, 9);
  yield 1.6;
  yield speak(a, A, 'It takes a stronger hand. I have always said so.', 3.2);
  yield 0.6;
  S([1.9, y + 2.0, t.z + 6.3, -1.1, y + 1.7, t.z + 2.8, 48], [1.3, y + 1.9, t.z + 5.7, -1.2, y + 1.8, t.z + 2.8, 40], 6);
  put(a, -1.3, t.z + 3.1, Math.PI, 'stand');
  a.pos.y = a.ch.g.position.y = 0.62;
  sound.play('splat', { x: 0, y: 1, z: t.z + 3, v: 1, r: 0.6 });
  yield 0.8;
  yield mine('Don\u2019t! It don\u2019t give back!', 1.6);
  a.play('n_convulse', true);
  sound.play('scream_far', { v: 0.9, r: 0.8 });
  G.cam.shake(0.9);
  yield 1.4;
  fade(0, 0.3);
  yield 0.6;
  ch.drop('ashcroft');
  G.world.ref.hedge9.set(1);
  const b = ch.eternal9();
  b.put(0, t.z + 7.6, 0, 'w_idle');
  G.world.ref.hedge9.set(0);
  S([2.4, y + 0.7, t.z + 14.2, 0, y + 1.9, t.z + 7.6, 46], [1.8, y + 0.6, t.z + 12.6, 0, y + 2.1, t.z + 7.6, 40], 6);
  fade(1, 0.4);
  yield 0.8;
  const h = b.ch.bonePos('head', new T.Vector3());
  S([h.x + 1.1, h.y - 0.4, h.z + 2.3, h.x, h.y - 0.1, h.z, 40], [h.x + 0.85, h.y - 0.3, h.z + 1.8, h.x, h.y - 0.05, h.z, 30], 7);
  yield 1.2;
  yield speak(null, A, 'There. Oh, there. Every one of them. I can feel them mind me.', 4.4);
  b.play('w_roar', { rate: 0.8 });
  b.say('warden_roar', 1, 0.6);
  G.cam.shake(0.9);
  yield 1.9;
}

/** he takes hold of Isaiah, which is the last mistake he makes */
export function* inside(ch: Chapter9): Scene {
  const b = ch.eternal9(),
    p = G.player,
    { x: X, z: Z } = MIND9;
  bus.emit('objective', '');
  ch.cue = 'none';
  yield 0.5;
  const yw = yawOf(p.pos.x - b.pos.x, p.pos.z - b.pos.z);
  yield dark(0.3);
  b.put(b.pos.x, b.pos.z, yw, 'w_kneel');
  stand(b.pos.x + Math.sin(yw) * 1.8, b.pos.z + Math.cos(yw) * 1.8, yw + Math.PI);
  yield 0.4;
  b.ch.g.updateMatrixWorld(true);
  const h = b.ch.bonePos('head', new T.Vector3());
  S([h.x + Math.cos(yw) * 1.9 + Math.sin(yw) * 1.4, h.y + 0.3, h.z - Math.sin(yw) * 1.9 + Math.cos(yw) * 1.4, h.x, h.y - 0.1, h.z, 42], [h.x + Math.cos(yw) * 1.6 + Math.sin(yw) * 1.3, h.y + 0.2, h.z - Math.sin(yw) * 1.6 + Math.cos(yw) * 1.3, h.x, h.y - 0.1, h.z, 34], 6);
  fade(1, 0.3);
  yield 0.9;
  yield speak(null, A, 'You belong. To this house.', 2.6);
  yield 0.4;
  pose('grappled', { fade: 14 });
  sound.play('splat', { v: 1, r: 0.6 });
  sound.play('choir', { v: 1, r: 0.6 });
  G.cam.shake(1);
  yield 0.9;
  face(p, 1, 26, 0.8, 5);
  yield 1.0;
  fade(0, 0.25);
  yield 1.4;
  ch.mind9(true);
  b.within(ch.isles9());
  b.put(X, Z, 0, 'w_idle');
  stand(X + 0.6, Z + 20.5, Math.PI, 'stand');
  G.stage.fogNow?.();
  const y = MIND9.y;
  S([X + 2.2, y + 1.6, Z + 24, X, y + 4.6, Z, 50], [X + 1.6, y + 1.2, Z + 22.6, X, y + 5.2, Z, 44], 9);
  fade(1, 1.6);
  yield 3.2;
  yield mine('I know this water.', 1.8);
  yield 0.8;
  yield speak(null, A, 'Of course you do. It is all you ever had. I kept it for you.', 4.2);
  S([X + 13, y + 3.4, Z + 17, X + 9.5, y + 1.2, Z + 9.5, 50], [X + 12, y + 3.0, Z + 15.6, X + 9.5, y + 1.2, Z + 9.5, 42], 6);
  yield 2.2;
  face(p, 1, 27, 0.84, 8);
  yield mine('That\u2019s my step. That\u2019s the door I was born behind.', 3);
  yield 0.6;
  yield speak(null, 'Jeremiah', 'It\u2019s us holding him up, Isaiah. We\u2019re scared. Come on and tell us what you told the rest.', 5.2);
  yield 0.4;
}

/** what is left when nobody is holding him up */
export function* beggar(ch: Chapter9): Scene {
  const b = ch.eternal9(),
    y = HEART9.floor,
    p = G.player,
    { x: X, z: Z } = MIND9;
  bus.emit('objective', '');
  ch.cue = 'none';
  yield 1;
  S([X + 5, MIND9.y + 1.2, Z + 7.5, X, MIND9.y + 2.6, Z, 54], [X + 4, MIND9.y + 1.1, Z + 6.6, X, MIND9.y + 2.4, Z, 46], 6);
  yield 1.6;
  yield speak(null, 'Jonas', 'Put it down, everybody. It\u2019s heavy, and it isn\u2019t ours.', 3.6);
  sound.play('chain', { v: 1, r: 0.8 });
  sound.play('choir', { v: 1, r: 1.3 });
  yield 1.2;
  yield speak(null, A, 'Hold me! I said hold me!', 2);
  G.cam.shake(1);
  fade(0, 0.5);
  yield 1.6;
  ch.mind9(false);
  b.end();
  b.ch.g.visible = false;
  ch.unboss9();
  G.world.ref.hedge9.set(0);
  const a = ch.need('ashcroft', 0.6, -64.6);
  ch.old9(a);
  put(a, 0.4, -64.8, 0, 'kneel_loop');
  stand(0.7, -61.9, Math.PI);
  G.stage.fogNow?.();
  S([3.4, y + 1.5, -60.2, 0.6, y + 0.9, -63.8, 46], [2.9, y + 1.4, -60.6, 0.6, y + 0.9, -63.8, 38], 9);
  fade(1, 1.6);
  yield 3.2;
  a.play('kneel_talk', true);
  yield 0.5;
  face(a, 1, 31, 0.92, 9);
  yield speak(a, A, 'I can\u2019t hear it. It\u2019s gone quite\u2026 Isaiah? Is that you? I can\u2019t get up.', 5);
  yield 1.2;
  face(p, -1, 28, 0.86, 9);
  yield 2.2;
  face(a, -1, 30, 0.9, 10);
  yield speak(a, A, 'I\u2019ll sign anything you like. The land. All of it. Tell them I was good to you. You know I was good to you.', 6.4);
  yield 1;
  yield speak(a, A, 'What am I to do? Isaiah. Tell me what to do.', 3.4);
  face(p, 1, 25, 0.8, 12);
  yield 3.2;
  sound.play('step_dirt', { v: 0.5 });
  yield 0.6;
  yield* gap();
  ch.cue = 'sorrow';
  put(a, 0.4, -64.8, 0, 'kneel_talk');
  stand(1.4, -62.2, Math.PI);
  free(Math.PI - 0.5);
}

/** he has been holding it still */
export function* hand(ch: Chapter9): Scene {
  const R = G.world.ref,
    s = ch.boy9(),
    h = R.heart9.samuel,
    p = G.player,
    y = h.y,
    L = R.lift9;
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.5);
  const px = h.x + 1.0,
    pz = h.z + 1.35;
  stand(px, pz, Y(px, pz, h.x, h.z));
  p.pos.y = y - 0.12;
  p.place();
  S([h.x + 3.4, y + 1.9, h.z + 4.2, h.x + 0.3, y + 1.0, h.z, 44], [h.x + 2.8, y + 1.7, h.z + 3.4, h.x + 0.3, y + 1.0, h.z, 36], 9);
  fade(1, 1);
  yield 2.6;
  yield mine('Samuel. Baby. You can stop counting. I\u2019m here.', 3.4);
  S([h.x - 1.5, y + 1.2, h.z + 0.7, h.x + 0.05, y + 1.02, h.z - 0.05, 36], [h.x - 1.3, y + 1.15, h.z + 0.45, h.x + 0.05, y + 1.05, h.z - 0.05, 28], 9);
  yield 1.2;
  yield speak(s, 'Samuel', 'If I stop, it wakes up.', 2.4);
  yield 1;
  face(p, 1, 27, 0.84, 8);
  yield mine('Give me your hand.', 1.6);
  pose('push', { loop: true, fade: 14 });
  sound.play('wood', { x: h.x, y, z: h.z, v: 1, r: 0.5 });
  G.cam.shake(0.4);
  yield 1.6;
  pose('kneel_talk', { loop: true, fade: 14 });
  S([h.x - 1.45, y + 1.0, h.z - 0.1, h.x + 0.1, y + 1.02, h.z - 0.05, 32], [h.x - 1.2, y + 1.0, h.z - 0.12, h.x + 0.1, y + 1.05, h.z - 0.05, 26], 9);
  yield 0.8;
  yield speak(s, 'Samuel', 'It\u2019s not got me, Daddy. I\u2019ve got it. It\u2019s scared of the dark. Somebody had to.', 5.2);
  yield 1.4;
  face(p, -1, 26, 0.82, 10);
  yield 2.4;
  // somebody else has come for something, and got it
  sound.play('ratchet', { x: L.x, y: 1, z: L.z, v: 1 });
  yield 0.8;
  const w = ch.need('whitmore', L.x, L.z);
  put(w, L.x, L.z, Y(L.x, L.z, h.x, h.z));
  w.pos.y = w.ch.g.position.y = L.y + 0.16;
  S([L.x + 3.2, L.y + 1.5, L.z - 2.2, L.x, L.y + 1.5, L.z, 40], [L.x + 2.7, L.y + 1.5, L.z - 1.9, L.x, L.y + 1.55, L.z, 30], 9);
  yield 1.4;
  yield speak(w, 'Dr. Whitmore', 'Remarkable. He never asked it what it wanted. All that money.', 4);
  yield mine('Whitmore!', 0.9);
  yield 0.3;
  yield speak(w, 'Dr. Whitmore', 'I only took a little. It will hardly notice. Do look after the boy, Mr. Freeman. Nobody has ever done what he is doing.', 6.2);
  ch.rise9 = 0.01;
  sound.play('ratchet', { x: L.x, y: 2, z: L.z, v: 1, r: 0.8 });
  S([L.x + 3.4, L.y + 1.2, L.z - 3.0, L.x, L.y + 2.4, L.z, 48], [L.x + 3.2, L.y + 1.2, L.z - 2.8, L.x, L.y + 5.4, L.z, 48], 5);
  yield 3;
  ch.drop('whitmore');
  pose('stand', { loop: true, fade: 1 });
  yield 0.3;
  face(p, 1, 27, 0.84, 8);
  yield 1.6;
  S([h.x + 1.9, y + 1.45, h.z + 2.5, h.x + 0.4, y + 0.95, h.z + 0.4, 40], [h.x + 1.5, y + 1.3, h.z + 2.1, h.x + 0.4, y + 0.95, h.z + 0.4, 30], 12);
  stand(px - 0.35, pz - 0.3, Y(px - 0.35, pz - 0.3, h.x, h.z), 'kneel_talk');
  p.pos.y = y - 0.12;
  p.place();
  yield 1.2;
  yield mine('You\u2019ve been doing this by yourself?', 2.4);
  yield speak(s, 'Samuel', 'You weren\u2019t here yet.', 1.8);
  yield 1.4;
  yield mine('Well. I\u2019m here now. How far have you got?', 3);
  yield speak(s, 'Samuel', 'Nine hundred and eighty.', 2);
  yield 1.2;
  yield mine('Nine hundred and eighty-one.', 2.2);
  yield 0.8;
  yield speak(s, 'Samuel', 'Nine hundred and eighty-two.', 2.2);
  yield 0.4;
  sound.play('crash', { v: 0.8, r: 0.5 });
  G.cam.shake(0.8);
  yield 1.2;
  fade(0, 1.6);
  yield 2.2;
}
void WARD;
export type { Npc };
