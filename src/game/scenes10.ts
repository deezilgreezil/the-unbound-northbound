import * as T from 'three';
import { G, later } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Scene } from './cinematic';
import type { Chapter10 } from './chapter10';
import type { Npc } from '../actors/npc';
import { DRAIN, FIELD10, OVER10, STAGE10, VAULT, WORK } from '../world/below';
import { yawOf } from '../core/math';
import { face, fade, mine, pose, speak, two } from './scenes';
import { put } from './scenes8';
/** Scenes for Chapter Ten, Unbound. */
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
  p.ch.morph('fear', 0);
  p.walkTo = null;
  p.act = 'none';
  G.cam.yaw = yaw;
  G.cam.pitch = -0.06;
  G.cam.snap();
};
const H = (x: number, z: number) => G.world.floorAt(x, z);
const dark = (n = 0.5) => (fade(0, n), n + 0.15);
const Y = (x: number, z: number, a: number, b: number) => yawOf(a - x, b - z);
/** down at the boy, where he is lying */
const boy = (f: number, t: number, side = 1, up = 0.9) => {
  const c = G.world.ref.cot10,
    x = c.x,
    y = c.y + 0.12,
    z = c.head.z + 0.05;
  S([x + 0.62 * side, y + up, z + 0.55, x, y + 0.06, z, f], [x + 0.54 * side, y + up - 0.1, z + 0.46, x, y + 0.06, z, f - 5], t);
};

/** as far as it would let him be carried */
export function* cot(ch: Chapter10): Scene {
  const C = G.world.ref.cot10,
    y = WORK.y,
    X = C.x,
    Z = C.z,
    s = ch.boy10(),
    p = G.player,
    dz = WORK.z - WORK.hz;
  fade(0, 0);
  bus.emit('objective', '');
  ch.cue = 'none';
  p.ch.morph('fear', 0.7);
  for (const n of ['sarah', 'ruth', 'solomon']) ch.drop(n);
  bus.emit('lines', ['At a thousand the boy shut his eyes, and he did not open them again.', 'Isaiah carried him up as far as the doctor\u2019s workroom. That was as far as it would let him go.']);
  stand(X + 1.15, Z - 0.2, Y(X + 1.15, Z - 0.2, X, Z - 0.6));
  yield 7.4;
  bus.emit('lines', null);
  yield 0.5;
  bus.emit('card', { a: 'Chapter Ten', b: 'Unbound' });
  S([X - 4.6, y + 2.2, Z - 7.6, X + 0.4, y + 1.5, Z + 3, 52], [X - 3.4, y + 2.0, Z - 5.6, X + 0.4, y + 1.5, Z + 3, 42], 9);
  fade(1, 2);
  yield 6.2;
  boy(38, 7);
  yield 2.4;
  yield mine('A thousand and one. Come on, now. A thousand and one.', 3.4);
  yield 1.4;
  face(p, 1, 28, 0.86);
  yield 2;
  // there is a short way to do this, and he tries it
  stand(X + 1.5, Z + 2.5, Y(X + 1.5, Z + 2.5, X, Z + 3.2), 'heavy');
  S([X - 2.4, y + 1.3, Z + 0.6, X + 0.6, y + 1.0, Z + 2.8, 46], [X - 2.1, y + 1.25, Z + 0.8, X + 0.6, y + 1.0, Z + 2.8, 40], 5);
  yield 0.55;
  sound.play('splat', { x: X, y: 1, z: Z + 3, v: 1, r: 0.6 });
  G.stage.fx.blood(X + 0.3, y + 0.8, Z + 3.0, 0, 0, 30, true);
  G.cam.shake(0.5);
  sound.play('gasp', { v: 1, r: 1.6 });
  ch.dim10 = 1;
  yield 0.5;
  boy(34, 4, -1);
  sound.play('heart', { v: 1 });
  yield 1.5;
  sound.play('heart', { v: 0.7, r: 0.8 });
  yield 1.9;
  stand(X + 1.05, Z - 0.3, Y(X + 1.05, Z - 0.3, X, Z - 0.6));
  yield 0.4;
  face(p, -1, 27, 0.84);
  yield mine('No. No, no. I\u2019ll leave it be. I\u2019ll leave it. Breathe.', 3.2);
  ch.dim10 = 0;
  sound.play('gasp', { v: 0.8, r: 1.9 });
  yield 1.6;
  yield mine('It\u2019s in him. I cut that, I cut him.', 2.6);
  yield 1;
  // and then somebody hammers on a door that has nobody behind it
  sound.play('locked', { x: 0, y: 1, z: dz, v: 1 });
  G.cam.shake(0.2);
  yield 0.5;
  stand(X + 1.3, Z - 1.6, Math.PI, 'guard');
  S([X - 1.7, y + 1.5, Z - 4.4, X + 1.3, y + 1.45, Z - 1.6, 36], [X - 1.4, y + 1.5, Z - 4.0, X + 1.3, y + 1.45, Z - 1.6, 30], 6);
  yield 1.4;
  sound.play('locked', { x: 0, y: 1, z: dz, v: 1, r: 0.9 });
  yield speak(null, 'A woman\u2019s voice', 'Isaiah? Isaiah Freeman, you open this door!', 2.8);
  yield 1.4;
  face(p, 1, 27, 0.84);
  yield mine('You\u2019re over the river.', 1.6);
  yield speak(null, 'A woman\u2019s voice', 'Does it sound like I\u2019m over the river?', 2.2);
  yield 0.6;
  yield dark(0.4);
  // open
  sound.play('unlock', { x: 0, y: 1, z: dz, v: 1 });
  sound.play('door_open', { x: 0, y: 1, z: dz, v: 1 });
  G.world.setDoor(G.world.ref.door_work10, true, true);
  const w = ch.need('sarah', 0.1, dz + 1.7),
    r = ch.need('ruth', 1.5, dz + 0.5),
    o = ch.need('solomon', -0.9, dz + 0.2);
  put(w, 0.1, dz + 1.7, 0);
  put(r, 1.5, dz + 0.6, -0.3);
  put(o, -0.8, dz - 0.5, 0.2);
  stand(0.05, dz + 2.7, Math.PI);
  S([-2.3, y + 1.55, dz + 2.9, 0.15, y + 1.4, dz + 2.0, 40], [-2.0, y + 1.5, dz + 2.7, 0.15, y + 1.4, dz + 2.1, 32], 8);
  fade(1, 0.5);
  yield 2.2;
  face(w, 1, 28, 0.86);
  yield 1.4;
  yield speak(w, 'Sarah', 'I was across. I was all the way across, and I looked back at that hill.', 4);
  yield speak(r, 'Ruth Bell', 'I told her stay put. I told her twice.', 2.2);
  yield speak(w, 'Sarah', 'She said it from the bow of the boat.', 2.2);
  face(p, -1, 27, 0.82);
  yield 1.6;
  yield mine('Sarah. He won\u2019t wake up.', 2.4);
  yield dark(0.5);
  // she goes straight to him
  G.world.setDoor(G.world.ref.door_work10, false, true);
  put(w, X - 0.95, Z - 0.35, Y(X - 0.95, Z - 0.35, X, Z - 0.65), 'hold_k');
  put(r, X + 2.6, Z - 3.4, Math.PI + 0.3, 'hold_k');
  put(o, X - 2.4, Z - 4.2, Math.PI - 0.2);
  stand(X + 1.05, Z - 0.3, Y(X + 1.05, Z - 0.3, X, Z - 0.6));
  S([X + 2.6, y + 2.0, Z - 2.8, X - 0.1, y + 1.05, Z - 0.3, 42], [X + 2.2, y + 1.85, Z - 2.4, X - 0.1, y + 1.05, Z - 0.3, 34], 9);
  fade(1, 0.6);
  yield 2.6;
  yield speak(w, 'Sarah', 'Hey, baby. You got thin. We\u2019ll see about that.', 3.2);
  yield 0.8;
  face(w, -1, 27, 0.82, 9);
  yield 0.5;
  yield speak(w, 'Sarah', 'I\u2019ve seen this. On the boat, when it had hold of somebody the doctor wanted back, he\u2019d mix a cup. Spirits, tincture of iron, saltpeter.', 7);
  yield speak(w, 'Sarah', 'I held the spoon. He never once looked to see who was holding the spoon.', 4);
  face(p, 1, 28, 0.84);
  yield mine('What does it do?', 1.2);
  face(w, 1, 26, 0.8, 9);
  yield speak(w, 'Sarah', 'It can\u2019t abide the iron. And the rest slows his heart so low, it thinks he\u2019s gone. It doesn\u2019t hold on to the dead, Isaiah. It\u2019s frightened of them.', 7.4);
  yield 0.4;
  face(p, -1, 27, 0.82);
  yield mine('How low?', 0.9);
  face(w, -1, 26, 0.8);
  yield 1;
  yield speak(w, 'Sarah', 'Low. Get me the bottles.', 1.8);
  // the hoist
  sound.play('bell', { x: 11, y: 4, z: 92, v: 1, r: 1.3 });
  yield 0.6;
  sound.play('ratchet', { x: 11, y: 4, z: 92, v: 1 });
  face(r, 1, 30, 0.94);
  yield 0.9;
  yield speak(r, 'Ruth Bell', 'That\u2019s a hoist. How many ways are there into this room?', 2.8);
  put(o, X - 2.4, Z - 4.2, Math.PI - 0.8);
  yield 0.4;
  face(o, 1, 31, 0.94);
  yield speak(o, 'Solomon', 'Two. I counted. I count them everywhere.', 2.6);
  yield mine('They want him back.', 1.4);
  yield speak(r, 'Ruth Bell', 'They can want.', 1.2);
  yield dark(0.4);
  void s;
  stand(X + 1.4, Z - 2.2, Math.PI);
  free(Math.PI);
  later(() => fade(1, 0.5), 80);
}

/** the cup */
export function* dose(ch: Chapter10): Scene {
  const C = G.world.ref.cot10,
    y = WORK.y,
    X = C.x,
    Z = C.z,
    w = ch.need('sarah', X, Z),
    r = ch.need('ruth', X, Z),
    o = ch.need('solomon', X, Z),
    p = G.player;
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  p.ch.morph('fear', 0.6);
  w.ch.morph('fear', 0.4);
  yield dark(0.5);
  ch.boy10();
  put(w, X - 0.95, Z - 0.45, Y(X - 0.95, Z - 0.45, X, Z - 0.7), 'hold_k');
  put(r, X + 2.8, Z - 4.2, Math.PI + 0.2, 'hold_k');
  put(o, X - 2.6, Z - 4.4, Math.PI - 0.2);
  stand(X + 1.02, Z - 0.5, Y(X + 1.02, Z - 0.5, X, Z - 0.7));
  S([X + 2.3, y + 1.9, Z - 2.6, X - 0.1, y + 1.05, Z - 0.5, 40], [X + 1.9, y + 1.75, Z - 2.2, X - 0.1, y + 1.05, Z - 0.5, 32], 9);
  fade(1, 0.6);
  yield 2.2;
  yield speak(w, 'Sarah', 'Hold his head. There. All of it, baby. I know. I know it is.', 4);
  sound.play('drink', { v: 0.8, r: 1.2 });
  boy(34, 7);
  yield 1.8;
  sound.play('heart', { v: 1, r: 1 });
  yield 1.2;
  sound.play('heart', { v: 0.8, r: 0.9 });
  yield 1.7;
  sound.play('heart', { v: 0.6, r: 0.8 });
  ch.eased10 = 0.55;
  yield 1.4;
  // its hold on him goes slack, as far as it is going to
  S([X - 3.2, y + 1.6, Z - 1.6, X + 0.2, y + 1.0, Z + 3, 46], [X - 2.8, y + 1.5, Z - 1.2, X + 0.2, y + 1.0, Z + 3, 38], 6);
  sound.play('splat', { x: X, y: 1, z: Z + 3, v: 0.7, r: 0.4 });
  sound.play('hollow', { x: X, y: 1, z: Z + 6, v: 0.6, r: 0.4 });
  yield 3;
  face(w, 1, 27, 0.82, 8);
  yield 0.8;
  yield speak(w, 'Sarah', 'It\u2019s let go. Feel that. It\u2019s let go of him. Why won\u2019t he come?', 4);
  yield 1.4;
  face(p, 1, 27, 0.82, 8);
  yield 1.2;
  yield mine('It hasn\u2019t got him. He told me. He\u2019s got it.', 3);
  yield 0.8;
  yield mine('It\u2019s scared of the dark. He\u2019s sitting up with it.', 3);
  yield 1.4;
  face(w, -1, 26, 0.8, 9);
  yield 1.6;
  yield speak(w, 'Sarah', 'He would. That\u2019s just exactly what he would do.', 3);
  yield 1;
  yield speak(w, 'Sarah', 'Go and get him. I can keep him this low as long as it takes to say a long grace. Don\u2019t you stop and talk to anybody.', 5.6);
  // one hand for the boy, and one for the other thing
  stand(X + 1.1, Z + 0.7, Y(X + 1.1, Z + 0.7, X, Z + 0.4));
  S([X + 2.7, y + 1.4, Z - 0.6, X + 0.6, y + 1.0, Z + 0.7, 36], [X + 2.3, y + 1.35, Z - 0.3, X + 0.6, y + 1.05, Z + 0.7, 28], 8);
  yield 2;
  yield speak(r, 'Ruth Bell', 'Roof\u2019s started. Isaiah? Say it fast.', 2.4);
  yield 0.6;
  sound.play('choir', { v: 0.9, r: 0.7 });
  yield mine('Samuel. I\u2019m coming in. Leave the door on the latch.', 3.2);
  ch.cue = 'none';
  yield 0.6;
  bus.emit('fade', { to: 0, d: 1.2 });
  yield 1.9;
}

/** inside the first one. It has the bed on the right side, and nothing else about it is right */
export function* latch(ch: Chapter10): Scene {
  const R = G.world.ref.rooms10.true,
    q = R.start,
    y = R.y;
  ch.cue = 'none';
  stand(q.x, q.z, Math.PI);
  S([q.x + 1.6, y + 1.9, q.z + 0.5, R.x - 0.6, y + 1.0, R.z - 1.2, 62], [q.x + 1.3, y + 1.8, q.z + 0.3, R.x - 0.6, y + 1.1, R.z - 1.4, 52], 8);
  fade(1, 1.6);
  yield 2.8;
  yield mine('This is my floor. I laid this floor.', 2.4);
  yield 0.6;
  face(G.player, 1, 30, 0.8, 7);
  yield 1;
  yield speak(null, 'Samuel, through a wall', 'Who is it?', 1.2);
  yield mine('It\u2019s your daddy.', 1.2);
  yield speak(null, 'Samuel, through a wall', 'It always says that. You have to know the things.', 3.2);
  yield 0.8;
  free(Math.PI);
}

/** he is on the end of the bed, with his feet not quite reaching the boards */
export function* stay(ch: Chapter10): Scene {
  const R = G.world.ref.rooms10.last,
    y = R.y,
    s = ch.sit10(),
    p = G.player,
    bx = s.pos.x,
    bz = s.pos.z,
    px = bx + 1.35,
    pz = bz + 0.55;
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  p.ch.morph('fear', 0.6);
  yield dark(0.5);
  stand(px, pz, Y(px, pz, bx, bz), 'kneel_talk');
  S([R.x + 2.3, y + 1.8, R.z + 1.5, bx + 0.4, y + 0.9, bz, 48], [R.x + 1.9, y + 1.65, R.z + 1.2, bx + 0.4, y + 0.9, bz, 40], 9);
  fade(1, 1);
  yield 3;
  face(s, 1, 30, 0.84, 7);
  yield 1.4;
  yield speak(s, 'Samuel', 'You got the moon one. It never gets the moon one.', 2.8);
  yield 0.6;
  face(p, 1, 28, 0.84, 8);
  yield mine('Three nights, your mama said. I should\u2019ve said tonight.', 3.4);
  yield 1;
  yield mine('It\u2019s time to go home, Samuel.', 2);
  face(s, -1, 28, 0.82, 9);
  yield 1.6;
  yield speak(s, 'Samuel', 'I can\u2019t. They\u2019re only here because I\u2019m here. If I get up, they stop.', 4.4);
  yield 0.8;
  // they are standing round the outside of the house. They have been the whole time
ch.field();
  const F0 = FIELD10,
    fy = H(F0.x0 + 2, F0.z);
  S([F0.x0 + 1, fy + 2.3, F0.z + 2.6, F0.x0 + 14, fy + 1.0, F0.z, 38], [F0.x0 + 3.4, fy + 1.9, F0.z + 1.6, F0.x0 + 16, fy + 1.0, F0.z, 32], 6);
  sound.play('choir', { v: 0.8, r: 0.8 });
  yield 3.6;
  face(s, 1, 27, 0.8, 9);
  yield 0.4;
  yield speak(s, 'Samuel', 'Cato tells jokes. Miss Phillis sings. They\u2019ve been talking a hundred years, some of them. And then it\u2019d just be quiet, for ever.', 6.6);
  yield 1.2;
  yield speak(s, 'Samuel', 'Where they gonna go?', 1.8);
  yield 1.4;
  face(p, -1, 26, 0.8, 9);
  yield 2.4;
  yield mine('Somewhere nobody can hurt \u2019em no more.', 3);
  yield 1.6;
  face(s, -1, 26, 0.8, 9);
  yield 1.8;
  yield speak(s, 'Samuel', 'Is it dark?', 1.2);
  yield 0.6;
  face(p, 1, 26, 0.8, 8);
  yield mine('I don\u2019t know, son. I\u2019ve never been. But I know they\u2019re tired.', 4);
  yield 1.2;
  yield mine('You sat up with them. You did right. You can let them go to bed now.', 4.2);
  yield 1.6;
  two(p.pos, s.pos, y - 0.5, 1, 1.9, 40, 30, 9);
  yield 2.4;
  // his hand
  yield speak(s, 'Samuel', 'You\u2019ll hold on, though.', 1.6);
  yield mine('I\u2019ll hold on.', 1.2);
  sound.play('choir', { v: 0.7, r: 1.2 });
  yield 1.6;
  yield dark(0.8);
  ch.hand10();
  free(-Q * -1);
  later(() => fade(1, 1), 100);
}

/** both of them, and the whole weight of it, and then nothing */
export function* apart(ch: Chapter10): Scene {
  const W = G.world.ref.wall10,
    y = H(W.x - 2, W.z),
    s = ch.need('samuel', W.x - 2.2, W.z + 0.5),
    p = G.player;
  bus.emit('objective', '');
  put(s, W.x - 2.0, W.z + 0.55, Q, 'hold_up_k');
  stand(W.x - 2.1, W.z - 0.4, Q, 'push');
  S([W.x - 5.4, y + 1.6, W.z + 2.2, W.x - 1.8, y + 1.1, W.z, 44], [W.x - 4.8, y + 1.5, W.z + 1.8, W.x - 1.8, y + 1.1, W.z, 34], 7);
  yield 1.2;
  yield speak(null, 'It', 'Don\u2019t. Don\u2019t put it out. There\u2019s nobody else in here.', 3.8);
  yield 0.4;
  face(p, -1, 27, 0.82);
  yield mine('No.', 0.7);
  yield 0.5;
  face(s, 1, 27, 0.8);
  yield 0.4;
  yield speak(s, 'Samuel', 'No, ma\u2019am.', 1);
  yield 0.5;
  // everybody it ever had, at once
  sound.play('choir', { v: 1, r: 1 });
  sound.play('choir', { v: 1, r: 0.75 });
  sound.play('crash', { v: 0.8, r: 0.5 });
  G.cam.shake(1);
  ch.cue = 'none';
  fade(0, 0.25);
  yield 0.6;
  ch.quietAll();
  yield 1.4;
  // and Sarah, who had been waiting for just that
  const C = G.world.ref.cot10,
    yy = WORK.y,
    X = C.x,
    Z = C.z,
    w = ch.need('sarah', X, Z),
    r = ch.need('ruth', X, Z),
    o = ch.need('solomon', X, Z);
  ch.wake10();
  ch.boy10();
  p.ch.morph('fear', 0.7);
  G.stage.fogNow?.();
  put(w, X - 0.9, Z + 1.5, Y(X - 0.9, Z + 1.5, X, Z + 1.8), 'hold_k');
  put(r, X + 2.8, Z - 4.2, Math.PI + 0.2, 'hold_k');
  put(o, X - 2.6, Z - 4.4, Math.PI - 0.2);
  stand(X + 1.1, Z + 0.6, Y(X + 1.1, Z + 0.6, X, Z + 0.3));
  yield 0.3;
  S([X + 2.6, yy + 2.0, Z + 3.4, X - 0.5, yy + 1.15, Z + 1.0, 40], [X + 2.2, yy + 1.8, Z + 3.0, X - 0.4, yy + 1.0, Z + 1.6, 32], 6);
  fade(1, 0.2);
  yield 0.6;
  yield speak(w, 'Sarah', 'Now. Now. Come off him.', 1.8);
  sound.play('splat', { x: X, y: 1, z: Z + 2, v: 1, r: 0.6 });
  G.stage.fx.blood(X, yy + 1.0, Z + 2.2, 0, 0, 40, true);
  ch.cutLoose();
  G.cam.shake(0.4);
  yield 1.2;
  // nobody says anything, anywhere. It is the first time in a hundred and twenty years
  S([X - 6, yy + 2.6, Z - 8, X, yy + 1.4, Z + 3, 50], [X - 5, yy + 2.4, Z - 6.6, X, yy + 1.4, Z + 3, 42], 7);
  yield 4.4;
  boy(32, 9, -1);
  yield 3;
  sound.play('gasp', { v: 0.9, r: 1.9 });
  yield 0.5;
  s.ch.morph('blink', 0);
  yield 0.6;
  yield speak(s, 'Samuel', 'Mama? Your hands smell.', 2);
  yield 0.4;
  put(w, X - 0.9, Z - 0.35, Y(X - 0.9, Z - 0.35, X, Z - 0.65), 'hold_k');
  yield 0.4;
  face(w, 1, 27, 0.82, 8);
  yield 0.9;
  yield speak(w, 'Sarah', 'I know they do, baby.', 1.6);
  yield 1.2;
  yield speak(s, 'Samuel', 'It\u2019s so quiet.', 1.4);
  yield 1.6;
  face(p, 1, 27, 0.82, 8);
  yield 2.6;
  // it has worked out what has happened to it
  sound.play('hollow_scream', { x: X, y: 2, z: Z + 7, v: 1, r: 0.35 });
  sound.play('collapse', { v: 0.8, r: 0.7 });
  G.cam.shake(1.2);
  const m = G.world.ref.maw10;
  S([m.x - 2.2, m.y - 0.6, m.z - 8.4, m.x, m.y, m.z, 50], [m.x - 1.8, m.y - 0.6, m.z - 7.4, m.x, m.y + 0.2, m.z, 44], 5);
  for (let k = 0; k < 4; k++) (G.stage.fx.dust(X + (k - 1.5) * 3, yy + 4.6, Z - 2 + k, 26, 0.6, 1.2), sound.play('woodfall', { x: X + (k - 1.5) * 4, y: 3, z: Z, v: 0.8, r: 0.8 + k * 0.1 }), yield 0.5);
  yield speak(null, 'It', 'Give him back. GIVE HIM BACK.', 2.6);
  face(r, 1, 31, 0.94);
  yield 0.4;
  yield speak(r, 'Ruth Bell', 'Is that the thing talking? I don\u2019t want it to talk. Can he walk?', 3.4);
  yield speak(s, 'Samuel', 'I can walk.', 1);
  yield dark(0.4);
  ch.stand10();
  free(Math.PI);
  later(() => fade(1, 0.4), 80);
}

/** the last of the brick, and what is lying across the way out of it */
export function* across(ch: Chapter10): Scene {
  const h = G.world.ref.heart10,
    s = ch.need('samuel', VAULT.x, VAULT.z),
    w = ch.need('sarah', VAULT.x, VAULT.z),
    p = G.player,
    y = VAULT.y;
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.4);
  ch.show10();
  const a = G.world.ref.stand10[2];
  put(s, a.x, a.z, Math.PI - 0.5, 'stand_k');
  put(w, a.x - 0.7, a.z + 0.6, Math.PI - 0.5);
  stand(a.x + 1.5, a.z - 0.8, Math.PI - 0.6);
  S([h.x - 5.2, y + 1.7, h.z + 9, h.x, h.y, h.z, 44], [h.x - 3.4, y + 1.7, h.z + 6.6, h.x, h.y, h.z, 36], 9);
  fade(1, 0.6);
  sound.play('hollow', { x: h.x, y: 2, z: h.z, v: 1, r: 0.35 });
  yield 3.4;
  yield speak(null, 'It', 'I was here before the hill. I was here before anybody. I don\u2019t want to go.', 5);
  face(s, 1, 29, 0.84, 8);
  yield 1;
  yield speak(s, 'Samuel', 'It\u2019s not mad, Daddy. It\u2019s just scared to death.', 3);
  face(p, 1, 28, 0.84, 7);
  yield 0.8;
  yield mine('So\u2019s everybody. It doesn\u2019t get to have you for it.', 3);
  yield 0.5;
  face(w, 1, 29, 0.88, 6);
  yield speak(w, 'Sarah', 'There\u2019s half a jar of this left. You get it open, and I\u2019ll see it swallows.', 4);
  yield dark(0.4);
  stand(1.6, VAULT.z + 5.2, Math.PI);
  free(Math.PI);
  later(() => fade(1, 0.4), 80);
}

/** it is not much, with everything it was holding on to gone */
export function* small(ch: Chapter10): Scene {
  const h = G.world.ref.heart10,
    s = ch.need('samuel', 0, VAULT.z),
    p = G.player,
    y = VAULT.y;
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  p.ch.morph('fear', 0.5);
  yield dark(0.6);
  ch.shrink10();
  stand(h.x + 0.9, h.z + 2.6, Math.PI + 0.3);
  put(s, h.x - 0.5, h.z + 3.3, Math.PI - 0.1, 'stand_k');
  S([h.x + 3.4, y + 1.7, h.z + 5.2, h.x, h.y - 0.4, h.z, 42], [h.x + 2.8, y + 1.6, h.z + 4.4, h.x, h.y - 0.4, h.z, 34], 9);
  fade(1, 0.8);
  yield 3.4;
  yield speak(null, 'It, not very loud', 'Is it going to be dark?', 2);
  yield 1.2;
  face(s, 1, 28, 0.82, 8);
  yield 1.6;
  yield speak(s, 'Samuel', 'It asked me that every night.', 2);
  yield 0.8;
  face(p, -1, 27, 0.82, 9);
  yield 2.2;
}
export function* mercy(ch: Chapter10, k: number): Scene {
  const h = G.world.ref.heart10,
    s = ch.need('samuel', 0, VAULT.z),
    p = G.player,
    y = VAULT.y;
  if (!k) {
    // the hammer. Once, and as hard as he can, because that is the kind way to do it
    stand(h.x + 0.2, h.z + 1.75, Math.PI);
    pose('finisher', { fade: 8 });
    S([h.x + 2.4, y + 1.2, h.z + 2.6, h.x, y + 1.6, h.z + 0.4, 46], [h.x + 2.1, y + 1.2, h.z + 2.3, h.x, y + 1.5, h.z + 0.4, 40], 4);
    yield 0.86;
    sound.play('slam', { x: h.x, y: 1, z: h.z, v: 1, r: 0.7 });
    sound.play('splat', { x: h.x, y: 1, z: h.z, v: 1, r: 0.5 });
    G.stage.fx.embers(h.x, h.y - 0.3, h.z + 0.4, 1, 60);
    G.cam.shake(1);
    ch.out10();
    yield 2.2;
    pose('stand', { loop: true, fade: 10 });
    face(s, -1, 28, 0.82, 7);
    yield 1.4;
    yield speak(s, 'Samuel', 'Did it hurt?', 1);
    face(p, 1, 27, 0.82, 7);
    yield 0.8;
    yield mine('Not long.', 1);
  } else {
    stand(h.x + 0.55, h.z + 2.5, Math.PI, 'kneel_talk');
    put(s, h.x - 0.35, h.z + 2.35, Math.PI, 'stand_k');
    S([h.x + 2.7, y + 1.0, h.z + 3.9, h.x, y + 1.1, h.z + 1.2, 42], [h.x + 2.3, y + 1.0, h.z + 3.5, h.x, y + 1.1, h.z + 1.2, 32], 14);
    yield 2;
    yield speak(s, 'Samuel', 'I\u2019ll count. You only have to get to ten.', 2.6);
    yield 0.6;
    ch.fade10 = 0.01;
    for (const [t, d] of [
      ['One. Two.', 1.6],
      ['Three. Four. Five.', 2.4],
      ['Six.', 1.2],
      ['Seven.', 1.4],
    ] as [string, number][]) {
      yield speak(s, 'Samuel', t, d);
      sound.play('heart', { v: 0.7, r: 0.7 });
      yield 0.3;
    }
    G.cam.shake(0.6);
    sound.play('collapse', { v: 0.7, r: 0.8 });
    yield 0.6;
    face(p, 1, 27, 0.82, 7);
    yield speak(s, 'Samuel', 'Eight.', 1);
    yield 0.8;
    ch.out10();
    yield 1.4;
    yield speak(s, 'Samuel', 'It went at eight.', 1.4);
    yield 0.4;
    yield mine('That\u2019s all right. That\u2019s a good number.', 2.4);
  }
  yield 0.8;
  sound.play('collapse', { v: 1, r: 0.6 });
  G.cam.shake(1.4);
  const r = ch.need('ruth', 2, VAULT.z);
  put(r, 2.6, VAULT.z + 0.4, Math.PI + 0.3);
  yield 0.3;
  face(r, 1, 31, 0.92, 5);
  yield speak(r, 'Ruth Bell', 'Pray over it outside! Move!', 1.6);
  yield dark(0.3);
  ch.free10();
  stand(0, DRAIN.z0 - 0.2, Math.PI);
  free(Math.PI);
  later(() => fade(1, 0.4), 80);
}

/** out of the hole in the hill, and they all look back, because anybody would */
export function* dawn(ch: Chapter10): Scene {
  const y = VAULT.y,
    z = DRAIN.z1,
    k = ch.need('kit', STAGE10.x, STAGE10.z);
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.3);
  ch.roll10 = 0.01;
  const at: [string, number, number][] = [
    ['samuel', -0.6, z - 7.0],
    ['sarah', -1.5, z - 7.4],
    ['ruth', 2.2, z - 8.0],
    ['solomon', 3.2, z - 6.6],
  ];
  for (const [n, x, zz] of at) put(ch.need(n, x, zz), x, zz, 0.05, n === 'samuel' ? 'stand_k' : 'stand');
  put(k, STAGE10.x, STAGE10.z + 1.2, 0.2);
  stand(0.5, z - 7.2, 0.05);
  S([-1.8, y + 1.0, z - 12.6, 1, y + 8, z + 4, 58], [-1.6, y + 1.2, z - 13.4, 1, y + 9, z + 4, 54], 11);
  fade(1, 0.6);
  yield 2.2;
  sound.play('collapse', { x: 0, y: 12, z: z + 8, v: 1, r: 0.6, ref: 30 });
  G.cam.shake(1);
  yield 2.6;
  sound.play('crash', { x: 0, y: 12, z: z + 8, v: 1, r: 0.5, ref: 30 });
  G.cam.shake(1.3);
  yield 2.8;
  const w = ch.who10.sarah;
  face(w, 1, 29, 0.88, 7);
  yield 1.2;
  yield speak(w, 'Sarah', 'Eleven places he had written down in that book. That\u2019s one.', 3.6);
  yield 0.8;
  S([STAGE10.x + 2.4, 1.6, STAGE10.z + 6.4, STAGE10.x, 1.2, STAGE10.z + 0.6, 40], [STAGE10.x + 2.0, 1.55, STAGE10.z + 5.4, STAGE10.x, 1.2, STAGE10.z + 0.6, 32], 7);
  yield 1;
  yield speak(k, 'Kit Marrow', 'I said I\u2019d stop till it got light. It\u2019s getting light!', 3.2);
  yield 0.4;
  yield dark(0.4);
  ch.shore10();
  stand(0.4, z - 6.0, Math.PI);
  free(Math.PI + 0.1);
  later(() => fade(1, 0.5), 80);
}

/** on the thwart */
export const sit = () => pose('sit', { loop: true, fade: 30 });
/** the river, a little before sunrise */
export function* cross(ch: Chapter10): Scene {
  const R = G.world.ref,
    k = ch.need('kit', STAGE10.x, STAGE10.z),
    s = ch.need('samuel', STAGE10.x, STAGE10.z),
    w = ch.need('sarah', STAGE10.x, STAGE10.z),
    r = ch.need('ruth', STAGE10.x, STAGE10.z),
    o = ch.need('solomon', STAGE10.x, STAGE10.z),
    p = G.player;
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.7);
  // Ruth is not getting in
  const X = STAGE10.x,
    Z = STAGE10.z;
  put(r, X - 0.5, Z + 2.2, Math.PI);
  put(o, X + 0.9, Z + 3.0, Math.PI);
  put(w, X + 0.7, Z + 0.4, 0);
  put(s, X + 0.1, Z + 0.1, 0, 'stand_k');
  put(k, X + 0.2, Z - 1.6, 0.3);
  stand(X - 0.5, Z + 0.7, 0);
  two(p.pos, r.pos, p.pos.y, -1, 2.3, 42, 34, 9);
  fade(1, 0.8);
  yield 1.8;
  yield speak(r, 'Ruth Bell', 'There\u2019s a whole crowd of people came up out of that hill last night with no shoes on. Somebody\u2019s got to be on this side when they get to the road.', 6.4);
  yield 0.4;
  face(o, 1, 31, 0.94);
  yield speak(o, 'Solomon', 'Two somebodies. Ida knows. She said take a coat.', 3);
  face(p, 1, 28, 0.86, 8);
  yield 1;
  yield mine('Moses did a hundred and nineteen.', 2.2);
  face(r, 1, 29, 0.88, 8);
  yield 0.8;
  yield speak(r, 'Ruth Bell', 'I know what he did. I\u2019m at eighty-four. I mean to pass him.', 3.6);
  yield 1.2;
  yield dark(0.9);
  // on the water
  ch.row10 = 0.001;
  ch.aboard10();
  yield 0.4;
  const B = () => R.skiff10.g.position as T.Vector3;
  let b = B();
  S([b.x + 7, 1.0, b.z - 9, b.x, 0.7, b.z, 40], [b.x + 6, 1.2, b.z - 15, b.x, 0.7, b.z - 5, 34], 11);
  fade(1, 1.6);
  yield 6.2;
  ch.cue = 'sorrow';
  b = B();
  ch.ride10([0.75, 1.3, -0.1, -0.22, 0.86, 1.35, 38], [0.6, 1.24, 0.05, -0.25, 0.88, 1.35, 30], 8, 'kit');
  yield 2.4;
  yield speak(s, 'Samuel', 'Are we free now?', 1.8);
  yield 1.6;
  // he looks back at it
  ch.ride10([0.55, 1.45, -2.7, 0.2, 5, 36, 48], [0.55, 1.45, -2.7, 0.2, 5.4, 36, 40], 11);
  yield 4.4;
  bus.emit('lines', ['There was a law that ran on both sides of that river.', 'There were men in Ohio with badges, and ten dollars a head for finding in favour of the owner.']);
  yield 6;
  bus.emit('lines', null);
  ch.ride10([0.62, 1.25, -0.3, 0, 1.02, -1.35, 38], [0.5, 1.22, -0.42, 0, 1.04, -1.35, 30], 9, 'kit');
  yield 2.2;
  yield mine('We closer than we ever been.', 2.6);
  yield 2.4;
  yield speak(w, 'Sarah', 'Samuel. Look over there. No, there. That one doesn\u2019t move.', 3.6);
  yield 1;
  // the other side of it
  yield dark(1);
  ch.row10 = 0;
  ch.landed10();
  const Ox = OVER10.x,
    Oz = OVER10.z;
  stand(Ox + 0.5, Oz + 0.6, Math.PI, 'walk');
  p.ch.an.set('both', 'walk', { loop: true, fade: 30, rate: 0.9 });
  S([Ox + 3.4, H(Ox, Oz) + 1.2, Oz + 5.6, Ox, H(Ox, Oz) + 1.4, Oz - 4, 44], [Ox + 2.4, H(Ox, Oz) + 1.9, Oz + 7.4, Ox, H(Ox, Oz - 10) + 1.4, Oz - 12, 34], 12);
  ch.walk10 = 1.15;
  fade(1, 1.2);
  yield 4.6;
  bus.emit('lines', ['They did not stop in Ohio.', 'They walked at night and slept in barns, and Samuel counted the steps, because he liked to.']);
  yield 6.6;
  fade(0, 1.8);
  yield 2.2;
  bus.emit('lines', null);
  ch.walk10 = 0;
  yield 0.6;
}
void FIELD10;
export type { Npc };
