import { G, later } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Scene } from './cinematic';
import type { Chapter5 } from './chapter5';
import type { Npc } from '../actors/npc';
import type { Collector } from '../actors/collector';
import { face, fade, mine, pose, speak, two } from './scenes';
/** Scenes for Chapter Five, The Auction. */
const Q = Math.PI / 2;
const S = (a: number[], b: number[] | null, t: number, ease = true) => G.cine.shot(a, b, t, ease);
const put = (n: Npc | undefined | null, x: number, z: number, yaw: number, clip = 'stand') => {
  if (!n) return;
  n.stay();
  n.hidden = false;
  n.ch.g.visible = true;
  n.put(x, z, yaw);
  n.faceP = false;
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
const H = (x: number, z: number) => G.world.H(x, z);
const dark = (n = 0.5) => (fade(0, n), n + 0.15);
/** above the town, with a paper that is still wet */
export function* dusk(ch: Chapter5): Scene {
  const { x, z } = G.world.ref.start,
    m = ch.need('moses', x, z),
    r = ch.need('ruth', x, z),
    g = ch.need('gabriel', x, z);
  fade(0, 0);
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  bus.emit('lines', [
    'Mr. Tully\u2019s waybill was good for one wagon, one driver and one smith.',
    'There was no wagon any more, and no driver. That left the smith.',
  ]);
  stand(x, z, Math.PI);
  put(r, x - 1.1, z - 0.9, 1.1);
  put(m, x + 1.4, z - 0.7, -2.0);
  put(g, x + 2.3, z + 0.8, -2.4);
  const y = H(x, z);
  yield 6;
  bus.emit('lines', null);
  yield 0.5;
  bus.emit('card', { a: 'Chapter Five', b: 'The Auction' });
  S([x + 2.4, y + 2.3, z + 5.6, 0, H(0, 0) + 3, 0, 42], [x + 1.2, y + 2.1, z + 3.4, 0, H(0, 0) + 3, 0, 28], 8);
  fade(1, 2);
  yield 5;
  face(r, 1, 33, 0.95);
  yield speak(
    r,
    'Ruth Bell',
    '\u201cThe bearer, Isaiah, a smith, hired of J. Tully for one week.\u201d I put a blot after it. He always puts a blot.',
    6,
  );
  sound.play('paper', { v: 0.9 });
  face(G.player, -1, 32, 0.95);
  yield mine('You sign better than he does.', 1.8);
  face(r, 1, 32, 0.92);
  yield speak(r, 'Ruth Bell', 'I\u2019ve had to be four white men this year. It\u2019s steady work.', 3.2);
  yield 0.5;
  yield speak(
    r,
    'Ruth Bell',
    'Your guns go in the bottom of the toolbox. Nobody looks under iron. Keep your eyes down and the paper out, and don\u2019t hurry. They notice hurry.',
    7,
  );
  two(G.player.pos, m.pos, y, 1, 2.4, 42, 36, 5);
  yield speak(m, 'Moses', 'Gabriel and me will be under the wharf with whatever floats. How many do I make room for?', 4.4);
  yield 0.8;
  yield mine('All of them.', 1.3);
  face(m, -1, 32, 0.95);
  yield speak(m, 'Moses', 'I asked how many.', 1.6);
  face(G.player, 1, 30, 0.9);
  yield 0.8;
  yield mine('I don\u2019t know how many. All of them.', 2.4);
  face(m, -1, 30, 0.9);
  yield 1.3;
  yield speak(m, 'Moses', 'All right, then.', 1.2);
  yield* gap();
  ch.away();
  free(Math.PI);
  ch.cue = null;
}
function* gap(): Scene {
  yield dark(0.6);
  later(() => fade(1, 0.8), 120);
}
/** a man with a waistcoat, and a lock that has been picked from the wrong side */
export function* pike(ch: Chapter5): Scene {
  const A = G.world.ref.anvil5,
    p = ch.need('pike', A.x + 3.4, A.z + 0.4);
  bus.emit('objective', '');
  yield dark();
  stand(A.x + 1.0, A.z + 0.5, Q);
  put(p, A.x + 2.9, A.z + 0.7, -Q);
  const y = G.player.pos.y;
  S(
    [A.x + 1.6, y + 1.55, A.z + 3.0, A.x + 1.9, y + 1.35, A.z + 0.4, 46],
    [A.x + 1.8, y + 1.5, A.z + 2.6, A.x + 1.9, y + 1.38, A.z + 0.4, 40],
    5,
  );
  fade(1, 0.5);
  yield 1;
  yield speak(p, 'Mr. Pike', 'You\u2019re Tully\u2019s. He promised me a smith on Tuesday.', 2.6);
  yield mine('Yes, sir. The river was up.', 1.7);
  face(p, 1, 33, 0.95);
  yield speak(
    p,
    'Mr. Pike',
    'I want one lock. A good one. For the long room, down on the water side. The old one\u2019s been picked.',
    4.4,
  );
  face(G.player, -1, 32, 0.95);
  yield mine('Somebody broke in, sir?', 1.6);
  face(p, 1, 31, 0.92);
  yield 0.7;
  yield speak(p, 'Mr. Pike', 'No.', 0.8);
  yield 0.6;
  yield speak(p, 'Mr. Pike', 'It was done from inside. With a spoon.', 2.4);
  face(G.player, -1, 28, 0.86);
  yield 2.2;
  face(p, 1, 32, 0.95);
  yield speak(
    p,
    'Mr. Pike',
    'Bring it round to the side door when it\u2019s cold. There\u2019s company tonight, so you\u2019ll be quiet, and you won\u2019t touch the glasses.',
    5.4,
  );
  yield mine('What glasses, sir?', 1.3);
  yield speak(p, 'Mr. Pike', 'Any of them.', 1.2);
  yield* gap();
  ch.drop('pike');
  free(-Q);
}
/** through a slit in the boards */
export function* sale(ch: Chapter5): Scene {
  const R = G.world.ref.hall,
    at = R.at,
    y = R.y,
    p = ch.need('pike', R.x - 8, R.z - 7);
  bus.emit('objective', '');
  ch.cue = 'dread';
  yield dark();
  const sl = G.world.ref.slit;
  stand(R.x - 8.4, R.z - 7, Q);
  put(p, R.x - 7.0, R.z - 7.1, -Q);
  G.world.setDoor(R.doors.side, false, true);
  S(
    [R.x - 5.2, y + 1.6, R.z - 8.6, R.x - 7.8, y + 1.4, R.z - 7, 44],
    [R.x - 5.5, y + 1.55, R.z - 8.4, R.x - 7.8, y + 1.42, R.z - 7, 38],
    4,
  );
  fade(1, 0.5);
  yield 0.9;
  yield speak(
    p,
    'Mr. Pike',
    'Set the box down. You\u2019ll wait here till they\u2019ve gone in to supper. You don\u2019t see anything, you don\u2019t hear anything.',
    5,
  );
  yield mine('No, sir.', 0.8);
  yield speak(p, 'Mr. Pike', 'There\u2019s a good man.', 1.2);
  yield dark(0.4);
  ch.drop('pike');
  // the room, as it is let out through a finger\u2019s width of board
  const b = ch.party();
  stand(sl.x, sl.z - 0.35, 0);
  S(
    [sl.x - 0.1, y + 1.62, R.z - 4.7, R.x + 0.6, y + 1.5, R.z - 1.5, 34],
    [sl.x + 0.1, y + 1.62, R.z - 4.7, R.x + 0.2, y + 1.55, R.z - 2.6, 28],
    9,
  );
  fade(1, 0.6);
  const slit = (k: number) =>
    S(
      [sl.x + 0.95 * k, y + 1.64, sl.z - 0.62, sl.x, y + 1.58, sl.z - 0.3, 36],
      [sl.x + 0.85 * k, y + 1.64, sl.z - 0.6, sl.x, y + 1.58, sl.z - 0.3, 32],
      5,
    );
  yield 1.6;
  yield speak(b.beau, 'A woman\u2019s voice', '\u2026and so we come to Number Six.', 2.2);
  yield speak(b.beau, 'A woman\u2019s voice', 'They aren\u2019t brought in, Mr. Lyle. I find it upsets the ladies.', 3);
  face(b.beau, 1, 34, 1.05, 6);
  yield 0.5;
  yield speak(b.beau, 'Madame Beaumont', 'A female, about thirty. Nineteen days under the Root, and not a mark on her.', 4);
  slit(1);
  yield 1.4;
  S(
    [R.x + 3.4, y + 1.5, R.z - 1.0, R.x + 0.4, y + 1.1, R.z + 2.6, 42],
    [R.x + 3.0, y + 1.45, R.z - 0.6, R.x + 0.8, y + 1.1, R.z + 2.6, 38],
    7,
  );
  yield speak(b.gent, 'Mr. Lyle', 'What does she do, Madame?', 1.7);
  face(b.beau, -1, 32, 1);
  yield speak(
    b.beau,
    'Madame Beaumont',
    'She declines. It is offered to her, and she declines it. Only imagine being able to.',
    4.4,
  );
  face(b.lady, 1, 34, 1.0);
  yield speak(b.lady, 'A lady', 'And can that be got out of her? And put in to somebody?', 3);
  face(b.beau, 1, 30, 0.95);
  yield speak(b.beau, 'Madame Beaumont', 'That, my dear, is what you\u2019re bidding on.', 2.6);
  yield 0.4;
  S(
    [R.x - 3.2, y + 1.9, R.z - 2.2, R.x + 1.6, y + 0.9, R.z + 3.4, 50],
    [R.x - 2.8, y + 1.8, R.z - 1.8, R.x + 1.6, y + 0.9, R.z + 3.4, 46],
    6,
  );
  yield speak(b.gent, 'Mr. Lyle', 'Four thousand.', 1.1);
  yield speak(b.gent2, 'A gentleman', 'Five.', 0.8);
  yield speak(b.lady, 'A lady', 'Six. And my share in Nashville.', 1.9);
  slit(0.8);
  yield 1.6;
  yield mine('Number Six.', 1.4);
  yield 0.8;
  yield dark(0.7);
  ch.noParty();
  stand(sl.x - 0.4, sl.z - 0.6, -Q);
  fade(1, 0.8);
  yield 0.5;
  free(-Q);
  ch.cue = null;
}
/** a door, and what it takes to have it opened */
export function* sarah(ch: Chapter5): Scene {
  const L = G.world.ref.long,
    C = L.cells[5],
    s = ch.need('sarah', C.cx, C.cz),
    y = L.y,
    x0 = L.x + L.cw;
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  yield dark(0.6);
  ch.hush();
  stand(x0 - 0.75, C.z, Q);
  put(s, x0 + 0.85, C.z, -Q);
  S([x0 - 1.9, y + 1.6, C.z + 1.5, x0, y + 1.45, C.z, 40], [x0 - 1.7, y + 1.6, C.z + 1.2, x0, y + 1.5, C.z, 34], 7);
  fade(1, 0.8);
  yield 1.2;
  yield mine('Sarah.', 1.2);
  yield 1.6;
  yield speak(s, 'Sarah', 'No. It does voices. Get on away from my door.', 2.8);
  S(
    [x0 - 0.42, y + 1.62, C.z - 1.05, x0 - 0.7, y + 1.58, C.z, 36],
    [x0 - 0.45, y + 1.62, C.z - 0.95, x0 - 0.7, y + 1.58, C.z, 32],
    14,
  );
  yield 1.2;
  yield mine('It\u2019s me.', 1);
  yield speak(s, 'Sarah', 'It said that too.', 1.4);
  yield 1.4;
  yield mine(
    'The day we jumped the broom you burned the bread. Black, clear through. You looked my mother in the face and told her that was how your people made it.',
    7,
  );
  yield 2.2;
  yield speak(s, 'Sarah', '\u2026She asked me for the receipt.', 2);
  sound.play('unlock', { x: C.x, y: y + 1, z: C.z, v: 1 });
  yield 0.8;
  G.world.setDoor(C.door, true);
  sound.play('irondoor', { x: C.x, y: y + 1, z: C.z, v: 0.6 });
  yield dark(0.4);
  put(s, x0 + 1.5, C.z + 0.05, -Q);
  stand(x0 + 0.75, C.z, Q);
  fade(1, 0.8);
  S(
    [x0 + 1.05, y + 1.5, C.z + 1.42, x0 + 1.13, y + 1.42, C.z, 40],
    [x0 + 1.1, y + 1.5, C.z + 1.24, x0 + 1.13, y + 1.45, C.z, 34],
    9,
  );
  yield 3.2;
  yield mine('I thought I\u2019d lost you.', 2.2);
  face(s, 1, 27, 0.82);
  yield 1;
  yield speak(s, 'Sarah', 'You ain\u2019t getting rid of me that easy.', 2.6);
  yield 2.2;
  face(G.player, -1, 28, 0.84);
  yield mine('Samuel?', 1);
  face(s, 1, 28, 0.84);
  yield 0.8;
  yield speak(
    s,
    'Sarah',
    'Living. They took him north on the cars, six days back. He counted the steps to the wagon, out loud, so I\u2019d have it to tell you.',
    6,
  );
  yield 0.6;
  yield speak(s, 'Sarah', 'Forty-one.', 1.2);
  yield 1.6;
  S(
    [x0 + 0.95, y + 1.5, C.z - 1.5, x0 + 1.13, y + 1.36, C.z, 42],
    [x0 + 1.0, y + 1.5, C.z - 1.35, x0 + 1.13, y + 1.36, C.z, 38],
    6,
  );
  yield speak(s, 'Sarah', 'Let me see your arms.', 1.6);
  yield 1.2;
  yield speak(s, 'Sarah', 'It\u2019s in you.', 1.2);
  yield mine('Since Ashcroft\u2019s. It talks.', 2);
  face(s, -1, 28, 0.84);
  yield speak(
    s,
    'Sarah',
    'I know it does. It\u2019s only one thing, Isaiah. All of them out there, that\u2019s its fingers. The hand is under the hills someplace. The doctor calls it the Mother Root.',
    7.4,
  );
  yield speak(
    s,
    'Sarah',
    'He thinks somebody strong enough could take hold of that hand and make it be still. And come away himself after.',
    5.4,
  );
  face(G.player, 1, 27, 0.82);
  yield mine('Who?', 0.9);
  yield 1;
  face(s, 1, 26, 0.8);
  yield speak(s, 'Sarah', 'Why do you think they never sold you?', 2.6);
  yield 1.8;
  face(G.player, -1, 28, 0.84);
  yield mine('Then he can wait on me. Come on. We\u2019re going to get our boy.', 3);
  face(s, 1, 29, 0.86);
  yield 0.9;
  yield speak(
    s,
    'Sarah',
    'There\u2019s thirty-one people in this shed. I have every one of them by name. I\u2019m not walking past a shut door.',
    5,
  );
  yield 1;
  face(G.player, 1, 29, 0.86);
  yield mine('No. I didn\u2019t think you would.', 2);
  yield* host(ch);
}
/** a lamp at the end of the room */
function* host(ch: Chapter5): Scene {
  const L = G.world.ref.long,
    y = L.y,
    s = ch.need('sarah', L.x, L.z),
    b = ch.need('beaumont', L.x, L.z + 8),
    a = ch.need('st1', L.x, L.z + 9),
    c = ch.need('st2', L.x, L.z + 9);
  sound.play('door_open', { x: L.x, y: y + 1, z: L.z + L.hz, v: 1 });
  ch.cue = 'dread';
  yield dark(0.4);
  G.world.setDoor(L.south, true, true);
  const Z = L.z - 5.6;
  stand(L.x + 0.45, Z, 0);
  put(s, L.x - 0.45, Z - 0.5, 0);
  put(b, L.x, Z + 4.4, Math.PI);
  put(a, L.x - 0.95, Z + 5.4, Math.PI);
  put(c, L.x + 0.95, Z + 5.5, Math.PI);
  S([L.x + 0.9, y + 1.5, Z - 2.2, L.x, y + 1.3, Z + 4.4, 44], [L.x + 0.7, y + 1.5, Z - 1.8, L.x, y + 1.35, Z + 4.4, 36], 7);
  fade(1, 0.5);
  yield 1.2;
  yield speak(b, 'Madame Beaumont', 'Number Six. You have a caller. How nice.', 3);
  face(b, 1, 32, 1);
  yield speak(
    b,
    'Madame Beaumont',
    'And it\u2019s the smith. Elias swore that you\u2019d come on your own two feet. I owe him a case of claret.',
    5.2,
  );
  face(G.player, 1, 30, 0.9);
  yield 1.6;
  face(b, -1, 29, 0.94);
  yield speak(b, 'Madame Beaumont', 'Look at it, moving about in him. And there he still is.', 3.4);
  yield 0.6;
  yield speak(
    b,
    'Madame Beaumont',
    'Bring him up to the house. No, let him keep the hammer. I should like to see what he does with it.',
    5.4,
  );
  two(G.player.pos, s.pos, y, -1, 1.7, 40, 34, 7);
  yield speak(s, 'Sarah', 'Give me your hand like you\u2019re saying goodbye.', 2.4);
  sound.play('keys', { v: 0.5 });
  yield 1;
  face(s, 1, 27, 0.8);
  yield speak(s, 'Sarah', 'Nobody in that house looks in a glass, Isaiah. Not ever. You ask yourself why.', 4.4);
  yield 1.2;
  yield dark(0.8);
  for (const n of ['beaumont', 'st1', 'st2']) ch.drop(n);
}
/** a very large room for two people */
export function* masks(ch: Chapter5): Scene {
  const R = G.world.ref.hall,
    y = R.y,
    b = ch.need('beaumont', R.x, R.z),
    M = R.mirrors[0];
  bus.emit('objective', '');
  ch.cue = 'dread';
  R.seats(false);
  for (const d of R.doors.front) G.world.setDoor(d, false, true);
  G.world.setDoor(R.doors.stage, false, true);
  stand(R.x, R.z + 5.2, Math.PI);
  put(b, R.x, R.z - 1.2, 0);
  fade(0, 0);
  yield 0.6;
  S([R.x + 4.6, y + 1.9, R.z + 7.4, R.x, y + 1.3, R.z + 1, 50], [R.x + 3.6, y + 1.7, R.z + 7.6, R.x, y + 1.35, R.z, 42], 8);
  fade(1, 1);
  yield 1.8;
  yield speak(b, 'Madame Beaumont', 'You needn\u2019t stand by the door. It\u2019s locked.', 2.6);
  face(b, 1, 31, 0.95, 7);
  yield speak(b, 'Madame Beaumont', 'How old would you say I was? Oh, do. Nobody ever says.', 3.6);
  face(G.player, -1, 31, 0.92);
  yield 1;
  yield mine('Thirty.', 0.9);
  face(b, 1, 28, 0.9);
  yield 0.7;
  yield speak(b, 'Madame Beaumont', 'I was seventy-one in May.', 2.2);
  yield 0.8;
  yield speak(
    b,
    'Madame Beaumont',
    'It holds me up so beautifully. It only wants feeding. And here are you, with it all through you, and it hasn\u2019t moved so much as an eyebrow. I must have that.',
    7.4,
  );
  S(
    [M.x + 3.6, y + 1.6, M.z - 1.2, M.x + 0.4, y + 1.6, M.z, 42],
    [M.x + 2.8, y + 1.6, M.z - 0.9, M.x + 0.4, y + 1.6, M.z, 34],
    5,
  );
  yield 1.2;
  yield mine('Who died?', 1.1);
  yield 0.5;
  face(b, -1, 30, 0.95);
  yield speak(b, 'Madame Beaumont', 'I beg your pardon?', 1.4);
  yield mine('You\u2019ve got all your glasses covered.', 2);
  face(b, 1, 25, 0.82, 4);
  yield 2.4;
  yield speak(b, 'Madame Beaumont', 'Don\u2019t you touch that.', 1.8);
  yield dark(0.35);
  ch.drop('beaumont');
}
/** the last glass in the house */
export function* beauty(ch: Chapter5): Scene {
  const R = G.world.ref.hall,
    b = G.boss as any as Collector,
    y = R.y;
  const M = R.mirrors.find((m: any) => !m.broken) || R.mirrors[4];
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.5);
  const nx = Math.sin(M.yaw),
    nz = Math.cos(M.yaw);
  b.put(M.x + nx * 1.5, M.z + nz * 1.5, M.yaw + Math.PI);
  b.bare();
  b.act = 'spent';
  b.active = false;
  b.lift = -0.35;
  b.play('n_grief', { loop: true, fade: 30 });
  for (const l of b.legs) l.want = 0.5;
  M.open = true;
  M.k = Math.max(M.k, 0.98);
  stand(M.x + nx * 3.4, M.z + nz * 3.4, M.yaw + Math.PI);
  const sx = nz,
    sz = -nx;
  S(
    [M.x + nx * 1.9 + sx * 3.0, y + 1.35, M.z + nz * 1.9 + sz * 3.0, M.x + nx * 1.1, y + 1.12, M.z + nz * 1.1, 44],
    [M.x + nx * 1.8 + sx * 2.7, y + 1.3, M.z + nz * 1.8 + sz * 2.7, M.x + nx * 1.1, y + 1.12, M.z + nz * 1.1, 38],
    7,
  );
  fade(1, 0.6);
  ch.cue = 'sorrow';
  yield 1.8;
  yield speak(null, 'Madame Beaumont', 'Don\u2019t look at me.', 1.8);
  face(G.player, 1, 30, 0.9);
  yield 1;
  yield mine('How many?', 1.2);
  b.yaw = M.yaw - 0.25;
  b.play('n_hurt', { loop: true, fade: 40, rate: 0.12 });
  yield 0.3;
  face({ ch: b.ch, yaw: b.yaw }, 1, 34, 1.05);
  yield speak(null, 'Madame Beaumont', 'How many what?', 1.4);
  yield mine('To keep your face on.', 1.7);
  yield 1.6;
  yield speak(null, 'Madame Beaumont', 'I kept the receipts. They\u2019re in the office. I was always very\u2026', 3.6);
  yield 0.4;
  // she comes up off the floor all at once, and he has already put his shoulder to the frame
  sound.play('hollow_scream', { x: b.pos.x, y: y + 1, z: b.pos.z, v: 1, r: 1.4 });
  b.play('x_pounce', { fade: 30 });
  G.cam.shake(0.5);
  yield 0.32;
  const f = M.glass.parent!;
  pose('shove', { fade: 30 });
  stand2(M.x + sx * 1.15 + nx * 0.3, M.z + sz * 1.15 + nz * 0.3, M.yaw + Math.PI * 0.85);
  S(
    [M.x + nx * 4.6 - sx * 2.6, y + 1.1, M.z + nz * 4.6 - sz * 2.6, M.x + nx * 0.9, y + 1.15, M.z + nz * 0.9, 50],
    [M.x + nx * 4.4 - sx * 2.4, y + 0.95, M.z + nz * 4.4 - sz * 2.4, M.x + nx * 0.9, y + 0.8, M.z + nz * 0.9, 46],
    1.2,
  );
  for (let k = 0; k < 16; k++) {
    f.rotation.set(1.42 * Math.pow((k + 1) / 16, 2.2), M.yaw, 0, 'YXZ');
    yield 0.03;
  }
  b.ch.g.visible = false;
  for (const l of b.legs) l.want = 0;
  const cx = M.x + nx * 1.4,
    cz = M.z + nz * 1.4,
    fx = G.stage.fx;
  for (let k = 0; k < 6; k++) fx.blood(cx, y + 0.3, cz, Math.sin(k), Math.cos(k), 26, true);
  fx.sparks(cx, y + 0.4, cz, 50, 0, 1, 0, 2);
  fx.dust(cx, y + 0.2, cz, 26, 0.4, 0.9);
  sound.play('collapse', { x: cx, y, z: cz, v: 1 });
  sound.play('slam', { x: cx, y, z: cz, v: 1 });
  for (let k = 0; k < 6; k++) later(() => sound.play('drink', { x: cx, y, z: cz, v: 1, r: 1.1 + k * 0.25 }), k * 60);
  G.cam.shake(1.2);
  G.hitstop = 0.16;
  yield 2.6;
  stand2(cx + nx * 1.7, cz + nz * 1.7, M.yaw + Math.PI);
  face(G.player, 1, 32, 0.95);
  yield 1.4;
  sound.play('keys', { v: 0.9 });
  yield 1.6;
  ch.cue = null;
}
const stand2 = (x: number, z: number, yaw: number) => {
  const p = G.player;
  p.pos.set(x, G.world.floorAt(x, z), z);
  p.yaw = yaw;
  p.place();
};
/** he has been gone a quarter of an hour, and she has not been waiting */
export function* half(ch: Chapter5): Scene {
  const L = G.world.ref.long,
    y = L.y,
    s = ch.need('sarah', L.x, L.z),
    o = ch.need('solomon', L.x, L.z),
    i = ch.need('ida', L.x, L.z);
  bus.emit('objective', '');
  yield dark(0.5);
  ch.hush();
  stand(L.x, L.z + 9.4, Math.PI);
  put(s, L.x + 0.35, L.z + 7.2, 0);
  put(o, L.x - 0.7, L.z + 4.3, 0.1);
  put(i, L.x + 1.1, L.z + 5.7, -0.2);
  S(
    [L.x - 1.2, y + 1.55, L.z + 9.8, L.x + 0.1, y + 1.35, L.z + 7, 44],
    [L.x - 1.0, y + 1.55, L.z + 9.5, L.x + 0.1, y + 1.4, L.z + 7, 38],
    6,
  );
  fade(1, 0.6);
  yield 1;
  yield speak(s, 'Sarah', 'You took your time.', 1.6);
  face(G.player, 1, 31, 0.92);
  yield mine('She had a lot of glasses.', 1.9);
  face(s, 1, 31, 0.92);
  yield speak(s, 'Sarah', 'Your key does five of these doors. The rest she\u2019s had new locks on. Those want breaking.', 4.4);
  face(o, -1, 33, 0.95);
  yield speak(o, 'Solomon', 'Eight bolts on every hinge. Go for the hasp. I\u2019ve had a while to look at them.', 4);
  face(i, 1, 33, 0.95);
  yield speak(i, 'Ida', 'And they\u2019re coming down from the house. I can hear their good shoes.', 3);
  face(s, 1, 29, 0.88);
  yield speak(
    s,
    'Sarah',
    'Then you break and I\u2019ll carry. Everybody that can walk, walks. Everybody that can\u2019t, somebody\u2019s got them.',
    5,
  );
  ch.places('unlock');
  free(Math.PI);
}
/** number five */
export function* five(ch: Chapter5): Scene {
  const L = G.world.ref.long,
    C = L.cells[4],
    s = ch.need('sarah', C.x, C.z),
    y = L.y;
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  yield dark(0.6);
  ch.clearFoes();
  put(s, L.x - 0.5, C.z + 0.3, -Q);
  stand(L.x + 0.5, C.z - 0.4, -Q);
  S([L.x + 1.4, y + 1.6, C.z + 1.8, C.x, y + 1.4, C.z, 42], [L.x + 1.2, y + 1.55, C.z + 1.5, C.x, y + 1.4, C.z, 36], 7);
  fade(1, 0.7);
  yield 1.4;
  yield mine('What about this one?', 1.5);
  face(s, 1, 30, 0.9);
  yield 0.8;
  yield speak(
    s,
    'Sarah',
    'Juba and Mr. Cato. They turned on Sunday. I talked to them right through, and then I was the only one talking.',
    6,
  );
  yield 1.2;
  yield speak(s, 'Sarah', 'Give me the lamp and go on. I said I\u2019d sit with them. I won\u2019t be long.', 4);
  face(G.player, -1, 30, 0.9);
  yield 1.4;
  yield mine('We\u2019ll both sit.', 1.5);
  yield dark(1.4);
  sound.play('door', { v: 0.6 });
  yield 2.6;
  for (const n of Object.keys(ch.who5)) if (n !== 'sarah') ch.drop(n);
  put(s, L.x - 0.4, L.z - 7.6, Math.PI);
  stand(L.x + 0.5, L.z - 7.2, Math.PI);
  G.world.setDoor(L.north, true, true);
  S(
    [L.x + 1.2, y + 1.5, L.z - 9.4, L.x, y + 1.4, L.z - 7.4, 42],
    [L.x + 1.0, y + 1.5, L.z - 9.2, L.x, y + 1.42, L.z - 7.4, 36],
    6,
  );
  fade(1, 1);
  yield 1.2;
  yield speak(s, 'Sarah', 'That\u2019s all of them. Twenty-nine on their feet.', 2.8);
  yield mine('Get them to Moses. There\u2019s something in that house I have to do.', 3.2);
  face(s, 1, 29, 0.88);
  yield speak(s, 'Sarah', 'Her books.', 0.9);
  yield mine('Her books.', 0.9);
  yield speak(s, 'Sarah', 'The doctor\u2019s too. Don\u2019t you burn that one. I want somebody to have to read it.', 4.2);
  ch.cue = null;
  ch.places('books');
  free(0);
}
/** a river that runs the right way */
export function* river(ch: Chapter5): Scene {
  const W = G.world.ref.wharf,
    s = ch.need('sarah', W.x, W.z),
    m = ch.need('moses', W.x, W.z),
    r = ch.need('ruth', W.x, W.z),
    y = W.y,
    R = G.world.ref.hall,
    F = ch.flags;
  bus.emit('objective', '');
  fade(0, 0.7);
  yield 0.9;
  ch.clearFoes();
  ch.places('river');
  ch.cue = 'freedom';
  stand(W.x + 0.4, W.z - 0.3, 0);
  put(s, W.x - 0.5, W.z - 0.1, 0);
  put(m, W.x + 2.3, W.z - 0.7, -0.9);
  put(r, W.x - 2.4, W.z + 0.3, 0.9);
  ch.blaze(9);
  S([9.5, y + 2.4, W.z - 2.2, R.x + 1, y + 4.2, R.z, 48], [8.6, y + 2.6, W.z - 1.8, R.x + 1, y + 5, R.z, 40], 6);
  fade(1, 1.2);
  yield 4;
  S(
    [W.x + 1.4, y + 1.5, W.z - 3.0, W.x + 0.2, y + 1.4, W.z, 50],
    [W.x + 1.0, y + 1.55, W.z - 2.8, W.x + 0.2, y + 1.4, W.z, 44],
    8,
  );
  yield speak(m, 'Moses', 'Twenty-nine. I counted them on. Then I counted them again.', 3.4);
  if (F.names5) {
    face(r, 1, 32, 0.95);
    sound.play('paper', { v: 0.9 });
    yield speak(r, 'Ruth Bell', 'You stopped in a burning house for eleven pages.', 2.8);
    face(G.player, -1, 31, 0.92);
    yield mine('It\u2019s who they are, and who they were taken from.', 2.8);
    face(r, 1, 29, 0.88);
    yield 1.6;
    yield speak(r, 'Ruth Bell', 'Patience, sold to Mobile. There\u2019s two girls on that boat asking for a Patience.', 4.2);
  } else {
    face(r, 1, 32, 0.95);
    yield speak(r, 'Ruth Bell', 'Is it all gone?', 1.3);
    face(G.player, -1, 31, 0.92);
    yield mine('All of it. Every number.', 2);
    face(r, 1, 30, 0.9);
    yield 1.2;
    yield speak(
      r,
      'Ruth Bell',
      'Then nobody can come after them with it. I\u2019ll have to ask them their names the long way.',
      4.6,
    );
  }
  face(m, 1, 32, 0.95);
  yield speak(m, 'Moses', 'This river runs north, you know. I always did like that about it.', 3.4);
  two(G.player.pos, s.pos, y, -1, 2.0, 40, 32, 12);
  yield 1.4;
  yield speak(s, 'Sarah', 'He\u2019ll be asleep by now. He won\u2019t have his blanket right.', 3);
  yield 1.8;
  yield mine('Forty-one steps.', 1.5);
  face(s, 1, 28, 0.86);
  yield speak(s, 'Sarah', 'That\u2019s to the wagon. I\u2019ve been counting since.', 2.8);
  yield 2;
  yield speak(s, 'Sarah', 'Show me what else you\u2019ve got in that toolbox.', 2.6);
  S([W.x + 0.2, y + 1.7, W.z + 4.6, W.x, y + 1.3, W.z - 3, 44], [W.x + 0.2, y + 3.4, W.z + 6.8, W.x, y + 1.6, W.z - 8, 48], 9);
  yield 3.4;
  fade(0, 2.6);
  yield 3;
}
