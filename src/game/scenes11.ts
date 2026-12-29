import { G, later } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Scene } from './cinematic';
import type { Chapter11 } from './chapter11';
import { MILL11, ROOM11, SCHOOL11, SHOP11 } from '../world/daybreak';
import { yawOf } from '../core/math';
import { face, fade, mine, pose, speak, two } from './scenes';
import { put } from './scenes8';
/** Scenes for the epilogue, A Name of His Own, and for what comes after the names have gone by. */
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
const Y = (x: number, z: number, a: number, b: number) => yawOf(a - x, b - z);

/** a road, and nobody running on it */
export function* spring(ch: Chapter11): Scene {
  const R = G.world.ref,
    { x: X, z: Z } = SHOP11,
    y = H(X, Z),
    p = G.player;
  fade(0, 0);
  bus.emit('objective', '');
  ch.cue = 'sanctuary';
  bus.emit('lines', ['Canada West. The spring of 1858.']);
  yield 4.4;
  bus.emit('lines', null);
  yield 0.6;
  bus.emit('card', { a: 'Epilogue', b: 'A Name of His Own' });
  S([-46, 11, 32, -8, 2, -4, 52], [-32, 8.5, 27, -6, 2, -6, 46], 13);
  fade(1, 2.4);
  yield 7.6;
  // the bell, and what comes out when it goes
  sound.play('bell', { x: SCHOOL11.x, y: 8, z: SCHOOL11.z, v: 0.8, r: 1.35, ref: 30 });
  S([SCHOOL11.x + 9, 5.6, SCHOOL11.z + 17, SCHOOL11.x, 5.2, SCHOOL11.z + 4, 48], [SCHOOL11.x + 7.6, 5.3, SCHOOL11.z + 15.4, SCHOOL11.x, 5.2, SCHOOL11.z + 4, 42], 7);
  yield 4.6;
  const a = R.anvil11;
  stand(a.x, a.z + 0.72, Math.PI, 'forge');
  S([X + 2.6, y + 1.7, Z + 6.6, X - 0.6, y + 1.1, Z - 0.6, 46], [X + 1.6, y + 1.6, Z + 4.4, X - 0.6, y + 1.15, Z - 0.6, 38], 9);
  for (let k = 0; k < 3; k++) {
    yield 0.8;
    sound.play('anvil', { x: a.x, y: a.y, z: a.z, v: 0.9 });
    G.stage.fx.sparks(a.x, a.y + 0.05, a.z, 12, 0, 0.7, 0.4, 1.2);
    yield 0.4;
  }
  yield 1;
  const s = ch.desk11();
  S([s.pos.x + 1.5, s.pos.y + 1.15, s.pos.z - 1.7, s.pos.x, s.pos.y + 0.75, s.pos.z, 40], [s.pos.x + 1.2, s.pos.y + 1.1, s.pos.z - 1.4, s.pos.x, s.pos.y + 0.78, s.pos.z, 32], 9);
  yield 1.8;
  yield speak(s, 'Samuel', 'Daddy? How do you spell ploughshare?', 2.2);
  yield 0.5;
  pose('stand', { loop: true, fade: 10 });
  face(p, 1, 29, 0.86, 8);
  yield 0.9;
  yield mine('I don\u2019t spell it. I just make it.', 2.2);
  yield 0.4;
  face(s, -1, 30, 0.8, 7);
  yield 0.5;
  yield speak(s, 'Samuel', 'Miss Shaw says there\u2019s a g in it that doesn\u2019t do anything.', 3);
  yield 0.9;
  face(p, -1, 29, 0.86, 7);
  yield 1;
  yield mine('I\u2019ve met him.', 1.2);
  yield 1.2;
  free(Math.PI);
}

/** the first thing he ever made that he was paid for */
export function* customer(ch: Chapter11): Scene {
  const { x: X, z: Z, hz } = SHOP11,
    h = ch.need('hiram', X, Z + hz),
    s = ch.desk11(),
    p = G.player;
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.5);
  const y = H(X, Z);
  put(h, X + 0.5, Z + hz - 0.6, Math.PI - 0.1);
  stand(X + 0.1, Z + hz - 2.4, 0.15);
  ch.share11(true);
  two(p.pos, h.pos, y, 1, 2.5, 44, 36, 9);
  fade(1, 0.6);
  yield 2.4;
  face(h, 1, 31, 0.92, 8);
  yield 0.8;
  yield speak(h, 'Hiram Tully', 'Eleven years I\u2019ve had land and never had a share sit that true. What do I owe you?', 4.8);
  yield 0.8;
  face(p, 1, 28, 0.84, 9);
  yield 2.6;
  yield mine('Say that again.', 1.3);
  yield 0.4;
  face(h, -1, 31, 0.92, 7);
  yield speak(h, 'Hiram Tully', 'What do I owe you? For the work.', 2.4);
  yield 1.2;
  face(p, -1, 27, 0.82, 9);
  yield 2.8;
  yield mine('I must have made ten thousand of these. Nobody ever asked me that.', 4);
  yield 1.4;
  face(h, 1, 29, 0.9, 7);
  yield 1.6;
  yield speak(h, 'Hiram Tully', 'No. The first time I had to go and sit in the wagon a while.', 3.4);
  yield 0.8;
  yield speak(h, 'Hiram Tully', 'A dollar and a quarter\u2019s what they\u2019d take off me in Chatham. Here. That\u2019s yours.', 4.2);
  // it does not weigh much
  h.play('push', false, { next: 'stand' });
  sound.play('keys', { v: 0.6, r: 1.6 });
  S([p.pos.x + 0.9, y + 1.45, p.pos.z + 0.9, p.pos.x + 0.1, y + 1.1, p.pos.z + 0.35, 34], [p.pos.x + 0.75, y + 1.42, p.pos.z + 0.75, p.pos.x + 0.1, y + 1.12, p.pos.z + 0.35, 26], 7);
  yield 3.4;
  G.inv.add('pay11', 1);
  face(h, -1, 30, 0.9, 8);
  yield 0.5;
  yield speak(h, 'Hiram Tully', 'I put everybody down in my book. What\u2019s the name?', 2.8);
  yield 0.6;
  ch.cue = 'sorrow';
  face(p, 1, 26, 0.8, 9);
  yield 3.6;
  // across the yard, with his tongue between his teeth
  S([s.pos.x + 1.0, s.pos.y + 1.2, s.pos.z - 1.35, s.pos.x, s.pos.y + 0.72, s.pos.z - 0.1, 36], [s.pos.x + 0.85, s.pos.y + 1.1, s.pos.z - 1.15, s.pos.x, s.pos.y + 0.74, s.pos.z - 0.1, 28], 8);
  sound.play('paper', { x: s.pos.x, y: 1, z: s.pos.z, v: 0.3, r: 1.5 });
  yield 4.4;
  face(p, -1, 25, 0.78, 10);
  yield 1.6;
  yield mine('Freeman.', 1.4);
  yield 1.2;
  face(h, 1, 29, 0.88, 6);
  yield 0.6;
  yield speak(h, 'Hiram Tully', 'First name?', 1.1);
  yield 0.4;
  face(p, 1, 24, 0.76, 10);
  yield 1;
  yield mine('Isaiah.', 1.2);
  yield 1.4;
  yield mine('Isaiah Freeman.', 1.8);
  yield 2;
  face(h, -1, 30, 0.9, 8);
  yield 0.8;
  yield speak(h, 'Hiram Tully', 'Good to know you, Mr. Freeman. You\u2019ll want a sign up. Folks drive right past.', 4.2);
  yield 0.6;
  yield dark(0.5);
  ch.share11(false);
  free(Math.PI * 0.1);
  later(() => fade(1, 0.6), 100);
}

/** she has a line of people on her porch, and has had since six */
export function* porch(ch: Chapter11): Scene {
  const h = G.world.ref.h11_own,
    w = ch.need('sarah', h.x, h.z),
    d = ch.need('dovie', h.x, h.z),
    p = G.player,
    y = h.y;
  bus.emit('objective', '');
  yield dark(0.4);
  ch.porch11();
  const px = w.pos.x + 1.0,
    pz = w.pos.z + 1.0;
  stand(px, pz, Y(px, pz, w.pos.x, w.pos.z));
  S([px + 1.7, y + 1.6, pz + 1.9, w.pos.x, y + 1.0, w.pos.z, 46], [px + 1.4, y + 1.55, pz + 1.6, w.pos.x, y + 1.05, w.pos.z, 38], 8);
  fade(1, 0.5);
  yield 2;
  yield speak(w, 'Sarah', 'Hold still, Dovie. You held still for a hammer mill, you can hold still for me.', 4);
  yield speak(d, 'Dovie', 'The mill didn\u2019t have a needle.', 1.8);
  yield 0.6;
  w.yaw = Y(w.pos.x, w.pos.z, px, pz);
  put(w, w.pos.x, w.pos.z, w.yaw);
  yield 0.4;
  face(w, 1, 29, 0.86, 8);
  yield 0.6;
  yield speak(w, 'Sarah', 'They walked in last night, five of them. They\u2019ll want hinges for a door, and they won\u2019t have anything to give you for it. What\u2019s the matter with your face?', 7);
  yield 0.4;
  face(p, 1, 28, 0.84, 7);
  yield 1;
  yield mine('Hold out your hand.', 1.3);
  sound.play('keys', { v: 0.6, r: 1.6 });
  yield 0.8;
  face(w, -1, 27, 0.82, 9);
  yield 2;
  yield speak(w, 'Sarah', 'What\u2019s this?', 1);
  yield mine('That\u2019s a ploughshare.', 1.5);
  yield 2.6;
  yield speak(w, 'Sarah', 'He paid you.', 1.4);
  yield 0.4;
  face(p, -1, 27, 0.82, 8);
  yield 0.6;
  yield mine('He asked me what he owed me, Sarah. Like it was nothing. Like it was a thing you\u2019d say.', 4.6);
  yield 1.2;
  two(p.pos, w.pos, y, -1, 1.9, 38, 28, 8);
  yield 2.8;
  yield speak(w, 'Sarah', 'Well, we\u2019re not spending that one.', 2);
  yield 1.2;
  yield mine('He wrote my name down. I told him Freeman.', 2.6);
  face(w, 1, 26, 0.8, 9);
  yield 2.4;
  yield speak(w, 'Sarah', 'Mrs. Freeman.', 1.6);
  yield 1.6;
  yield speak(w, 'Sarah', 'Go on. Go and get a board, before you change your mind.', 2.8);
  yield dark(0.4);
  free(0.2);
  later(() => fade(1, 0.5), 80);
}

/** the light going, and nowhere anybody has to be before it does */
export function* sign(ch: Chapter11): Scene {
  const { x: X, z: Z, hz } = SHOP11,
    s = ch.need('samuel', X, Z + hz + 2),
    p = G.player,
    y = H(X, Z + hz + 2);
  bus.emit('objective', '');
  ch.cue = 'sanctuary';
  yield dark(0.7);
  ch.hang11();
  stand(X - 0.5, Z + hz + 3.1, Math.PI);
  put(s, X + 0.5, Z + hz + 3.0, Math.PI, 'stand_k');
  S([X + 0.2, y + 1.5, Z + hz + 7.8, X, y + 2.5, Z + hz, 46], [X + 0.1, y + 1.6, Z + hz + 6.6, X, y + 2.7, Z + hz, 38], 9);
  fade(1, 1);
  yield 3.6;
  S([X + 0.3, y + 2.6, Z + hz + 4.4, X, y + 3.4, Z + hz + 0.6, 46], [X, y + 2.9, Z + hz + 3.7, X, y + 3.42, Z + hz + 0.6, 40], 8);
  yield 4.4;
  s.yaw = Y(s.pos.x, s.pos.z, p.pos.x, p.pos.z);
  put(s, s.pos.x, s.pos.z, s.yaw, 'stand_k');
  p.yaw = Y(p.pos.x, p.pos.z, s.pos.x, s.pos.z);
  yield 0.4;
  face(s, 1, 30, 0.82, 9);
  yield 1;
  yield speak(s, 'Samuel', 'Will you teach me to make a key? Not a gate key. One that opens every lock there is.', 4.8);
  yield 1.2;
  face(p, 1, 27, 0.84, 9);
  yield 3;
  // out of his shirt, where it has been since the river
  stand(p.pos.x, p.pos.z, p.yaw, 'kneel_give');
  sound.play('cloth', { v: 0.5 });
  yield 0.4;
  S([p.pos.x + 0.6, y + 1.15, p.pos.z + 1.5, p.pos.x + 0.5, y + 0.8, p.pos.z, 38], [p.pos.x + 0.55, y + 1.1, p.pos.z + 1.2, p.pos.x + 0.5, y + 0.82, p.pos.z, 30], 9);
  ch.star11(true);
  yield 1.4;
  sound.play('keys', { v: 0.4, r: 2 });
  yield 2.8;
  face(p, -1, 26, 0.82, 10);
  yield 1.6;
  yield mine('Some doors, son, you ain\u2019t supposed to have to unlock.', 4);
  yield 1.8;
  face(s, -1, 28, 0.8, 8);
  yield 3;
  G.inv.take('star', 1);
  // and away
  const w = ch.need('sarah', X - 1.8, Z + hz + 3.6);
  put(w, X - 1.7, Z + hz + 3.3, Math.PI - 0.2);
  stand(p.pos.x, p.pos.z, Math.PI);
  put(s, s.pos.x, s.pos.z, Math.PI, 'stand_k');
  ch.cue = 'freedom';
  S([X + 0.2, y + 1.9, Z + hz + 7.2, X - 0.3, y + 1.7, Z + hz, 46], [X + 14, y + 17, Z + hz + 40, X - 2, y + 2, Z - 8, 52], 24, true);
  yield 9;
  ch.set11 = 0.01;
  yield 12;
  fade(0, 3.4);
  yield 3.8;
  bus.emit('card', { a: 'The Unbound', b: 'Northbound' });
  yield 5.6;
  bus.emit('lines', ['Freedom is worth surviving for.']);
  yield 5.2;
  bus.emit('lines', null);
  yield 0.8;
  ch.star11(false);
  bus.emit('roll', true);
  yield 62;
  bus.emit('roll', false);
  yield 1.2;
}

/** a private room, the same week */
export function* table(ch: Chapter11): Scene {
  const { x: X, z: Z, hx, y } = ROOM11,
    R = G.world.ref,
    A = R.seats11;
  bus.emit('roll', false);
  bus.emit('lines', null);
  fade(0, 0.2);
  yield 0.4;
  ch.town11out();
  ch.cue = 'dread';
  ch.hour11('night');
  G.player.ch.g.visible = false;
  G.player.pos.set(X + hx - 1, y, Z + 3.4);
  G.player.place();
  const a = ch.need('tablea', A[6].x, A[6].z),
    b = ch.need('tableb', A[0].x, A[0].z),
    c = ch.need('gent', A[4].x, A[4].z),
    w = ch.need('whitmore', X + 3.9, Z + 0.2),
    sit = (n: any, q: any) => {
      put(n, q.x, q.z, q.yaw, 'sit');
      n.pos.y = n.ch.g.position.y = y + 0.06;
    };
  sit(a, A[6]);
  sit(b, A[1]);
  sit(c, A[3]);
  put(w, X + 4.3, Z + 0.1, -Math.PI / 2);
  G.stage.fogNow();
  bus.emit('lines', ['Washington, D.C. 1858.']);
  yield 3.6;
  bus.emit('lines', null);
  yield 0.5;
  S([X + 3.6, y + 2.5, Z + 3.3, X - 1.4, y + 1.0, Z, 50], [X + 2.9, y + 2.3, Z + 2.9, X - 1.2, y + 1.0, Z, 42], 10);
  fade(1, 1.4);
  yield 3.4;
  sound.play('door', { x: X + hx, y: 1, z: Z, v: 0.7, r: 0.8 });
  yield 0.6;
  put(w, X + 3.3, Z + 0.1, -Math.PI / 2);
  S([X + 1.2, y + 1.5, Z + 0.9, X + 3.3, y + 1.45, Z + 0.1, 40], [X + 1.5, y + 1.5, Z + 0.8, X + 3.3, y + 1.5, Z + 0.1, 30], 8);
  yield 2.2;
  face(a, 1, 30, 0.9, 7);
  yield 0.6;
  yield speak(a, 'A man at the table', 'You were asked for a report on Providence, Doctor. We read about it in a newspaper.', 4.6);
  face(w, 1, 28, 0.86, 7);
  yield 0.5;
  yield speak(w, 'Dr. Whitmore', 'The Kentucky facility is destroyed. I brought what mattered.', 3.4);
  // a jar
  R.jar11.g.visible = true;
  ch.jar11 = 1;
  sound.play('iron', { x: X, y: 1, z: Z, v: 0.5, r: 1.8 });
  S([X + 1.3, y + 1.25, Z + 1.0, X + 0.15, y + 1.08, Z + 0.15, 34], [X + 0.95, y + 1.2, Z + 0.8, X + 0.15, y + 1.08, Z + 0.15, 24], 8);
  yield 4.4;
  face(b, -1, 30, 0.9, 6);
  yield 0.4;
  yield speak(b, 'Another man', 'And Ashcroft?', 1.2);
  face(w, -1, 28, 0.86, 7);
  yield 0.4;
  yield speak(w, 'Dr. Whitmore', 'His ambition exceeded his usefulness.', 2.8);
  yield 0.4;
  face(a, -1, 30, 0.9, 6);
  yield 0.4;
  yield speak(a, 'A man at the table', 'The subjects?', 1.1);
  face(w, 1, 27, 0.84, 7);
  yield 0.8;
  yield speak(w, 'Dr. Whitmore', 'Escaped.', 1.2);
  yield 0.5;
  // a folder
  R.folder11.visible = true;
  sound.play('paper', { x: X, y: 1, z: Z, v: 0.8 });
  S([X - 0.3, y + 1.7, Z + 1.3, X - 0.9, y + 0.88, Z + 0.45, 36], [X - 0.45, y + 1.55, Z + 1.1, X - 0.9, y + 0.88, Z + 0.45, 28], 8);
  yield 2.2;
  bus.emit('lines', ['Isaiah Freeman.', 'Samuel Freeman.', 'And after those, a long list of people who would not.']);
  sound.play('paper', { v: 0.6, r: 1.1 });
  yield 5.6;
  bus.emit('lines', null);
  face(w, 1, 26, 0.82, 12);
  yield 0.8;
  yield speak(w, 'Dr. Whitmore', 'We were mistaken about the nature of control. Resistance is not the obstacle.', 4.6);
  yield 0.8;
  yield speak(w, 'Dr. Whitmore', 'Resistance is the ingredient.', 2.4);
  yield 1.4;
  R.map11.visible = true;
  R.folder11.visible = false;
  sound.play('paper', { v: 0.9, r: 0.8 });
  S([X + 0.4, y + 2.7, Z + 1.0, X + 0.4, y + 0.87, Z - 0.1, 44], [X + 0.4, y + 2.3, Z + 0.7, X + 0.4, y + 0.87, Z - 0.1, 38], 8);
  yield 3.6;
  face(c, 1, 30, 0.9, 6);
  yield 0.4;
  yield speak(c, 'A third man', 'The country is moving toward war.', 2.2);
  yield 0.6;
  w.ch.morph('warm', 0.8);
  face(w, -1, 25, 0.8, 9);
  yield 1.8;
  yield speak(w, 'Dr. Whitmore', 'Then we shall have no shortage of subjects.', 3);
  yield 0.9;
  ch.jar11 = 2.4;
  S([X + 0.75, y + 1.12, Z + 0.62, X + 0.15, y + 1.08, Z + 0.15, 30], [X + 0.6, y + 1.1, Z + 0.5, X + 0.15, y + 1.08, Z + 0.15, 22], 6);
  sound.play('hollow', { v: 0.7, r: 0.5 });
  yield 2.6;
  sound.play('heart', { v: 1, r: 0.7 });
  yield 0.7;
  fade(0, 0.03);
  ch.cue = 'none';
  ch.jar11 = 0;
  yield 1.8;
  bus.emit('lines', ['THE UNBOUND WILL RETURN.']);
  yield 5;
  bus.emit('lines', null);
  yield 1;
  G.player.ch.g.visible = true;
}
void MILL11;
