import * as T from 'three';
import { G, later } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Scene } from './cinematic';
import type { Chapter7 } from './chapter7';
import type { Npc } from '../actors/npc';
import { FERRY7, FLATS, NORTH, SLIP } from '../world/ohio';
import { WATER } from '../world/terrain';
import { yawOf } from '../core/math';
import { face, fade, mine, pose, speak, two } from './scenes';
/** Scenes for Chapter Seven, The Crossing. */
const Q = Math.PI / 2;
const S = (a: number[], b: number[] | null, t: number, ease = true) => G.cine.shot(a, b, t, ease);
const put = (n: Npc | undefined | null, x: number, z: number, yaw: number, clip = 'stand', y?: number) => {
  if (!n) return;
  n.stay();
  n.hidden = false;
  n.ch.g.visible = true;
  n.put(x, z, yaw);
  if (y !== undefined) n.ch.g.position.y = n.pos.y = y;
  n.faceP = false;
  n.mode = 'act';
  n.play(clip, true);
};
const stand = (x: number, z: number, yaw: number, clip = 'stand', y?: number) => {
  const p = G.player;
  p.act = 'none';
  p.walkTo = null;
  p.pos.set(x, y ?? G.world.floorAt(x, z), z);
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
const at = (a: { x: number; z: number }, b: { x: number; z: number }) => yawOf(b.x - a.x, b.z - a.z);
const H = (x: number, z: number) => G.world.H(x, z);
const dark = (n = 0.5) => (fade(0, n), n + 0.15);
function* gap(): Scene {
  yield dark(0.6);
  later(() => fade(1, 0.8), 120);
}
/** the top of the last hill */
export function* bluff(ch: Chapter7): Scene {
  const { x, z } = G.world.ref.start,
    m = ch.need('moses', x, z),
    s = ch.need('sarah', x, z);
  fade(0, 0);
  bus.emit('objective', '');
  ch.cue = 'freedom';
  bus.emit('lines', [
    'It was six more nights to the river.',
    'Moses had been coming to it for twenty years, and never once by daylight.',
  ]);
  stand(x, z, Math.PI);
  put(s, x + 1.05, z - 0.35, Math.PI + 0.1);
  put(m, x - 1.3, z - 0.4, Math.PI - 0.15);
  const y = H(x, z);
  yield 6.2;
  bus.emit('lines', null);
  yield 0.5;
  bus.emit('card', { a: 'Chapter Seven', b: 'The Crossing' });
  S([x + 2.7, y + 2.5, z + 5.6, -2, y - 2.6, -30, 42], [x + 1.5, y + 2.2, z + 3.6, -4, y - 2.4, -40, 27], 9);
  fade(1, 2.4);
  yield 6.6;
  yield speak(s, 'Sarah', 'It\u2019s only water.', 1.6);
  face(m, 1, 32, 0.95);
  yield 0.8;
  yield speak(m, 'Moses', 'That\u2019s what I said, the first time. I said, is that all it is?', 3.6);
  face(G.player, -1, 30, 0.92);
  yield 1.4;
  yield mine('What do they call the other side?', 1.8);
  face(m, 1, 30, 0.9);
  yield speak(m, 'Moses', 'Ohio.', 1.2);
  S([x - 1.2, y + 1.9, z - 1.4, -6, y - 3.4, -60, 30], [x - 1.4, y + 1.95, z - 1.8, -7, y - 2.6, -90, 15], 6);
  yield 2.6;
  yield speak(
    m,
    'Moses',
    'See that one lamp, up on the hill? There\u2019s a man sits up with it. All night. Every night there is.',
    4.4,
  );
  face(s, 1, 29, 0.88);
  yield 1.4;
  yield speak(s, 'Sarah', 'What does he do it for?', 1.5);
  face(m, -1, 29, 0.9);
  yield speak(m, 'Moses', 'So you can see it from here.', 1.8);
  two(s.pos, G.player.pos, y, 1, 2.4, 40, 34, 6);
  yield 2.2;
  yield speak(
    m,
    'Moses',
    'Ruth\u2019s in the tobacco barn, if she\u2019s anywhere. There\u2019s men on the path. Quiet, now. Nobody ever drowned from being quiet.',
    5.4,
  );
  yield* gap();
  ch.cue = null;
  ch.party();
  free(Math.PI);
}
/** everybody he ever took a chain off */
export function* barn(ch: Chapter7): Scene {
  const B = G.world.ref.barn7,
    y = B.y,
    X = B.x,
    Z = B.z,
    r = ch.need('ruth', X, Z),
    k = ch.need('kit', X, Z),
    m = ch.need('moses', X, Z),
    s = ch.need('sarah', X, Z),
    j = ch.need('june', X, Z);
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  yield dark(0.6);
  ch.hour('night');
  ch.clearFoes();
  ch.families();
  stand(X + 2.4, Z + 0.2, -Q);
  put(s, X + 3.2, Z + 1.1, -Q);
  put(m, X + 3.4, Z - 0.8, -Q);
  put(r, X + 0.4, Z - 0.1, Q);
  put(k, X - 0.4, Z - 1.9, 1.1);
  put(j, X + 0.5, Z + 1.0, Q - 0.2);
  G.stage.fogNow?.();
  S([X + 5.6, y + 2.1, Z + 2.3, X, y + 1.2, Z - 0.3, 52], [X + 5.0, y + 1.9, Z + 1.9, X, y + 1.3, Z - 0.3, 44], 7);
  fade(1, 1);
  yield 2.6;
  yield speak(j, 'June', 'It\u2019s the smith! Mama, it\u2019s the smith, and he\u2019s got his wife!', 2.8);
  face(r, 1, 33, 0.95);
  yield speak(r, 'Ruth Bell', 'You\u2019re four days late. I had you dead twice.', 2.4);
  face(m, -1, 32, 0.95);
  yield 0.9;
  yield speak(m, 'Moses', 'Only the once.', 1.2);
  face(r, 1, 30, 0.9);
  yield 1;
  yield speak(r, 'Ruth Bell', 'Moses. Abigail?', 1.4);
  face(m, 1, 28, 0.86, 7);
  yield 2.4;
  yield speak(m, 'Moses', 'She heard me coming. She knew my step.', 2.4);
  yield 1.6;
  S([X + 2.2, y + 1.7, Z - 3.4, X + 1.8, y + 1.25, Z - 0.4, 50], [X + 2.1, y + 1.6, Z - 3.0, X + 1.8, y + 1.3, Z - 0.4, 42], 6);
  yield 2.4;
  yield speak(
    r,
    'Ruth Bell',
    'Forty-one of us, now. Word gets about that somebody\u2019s going. And this is Kit Marrow. She\u2019s got the boat.',
    4.6,
  );
  face(k, 1, 33, 0.98);
  yield speak(
    k,
    'Kit Marrow',
    'I\u2019ve got a flat, a rope and one good knee. I can take fourteen at a time. That\u2019s three trips.',
    4.4,
  );
  face(G.player, -1, 31, 0.92);
  yield mine('Then why\u2019s nobody on it?', 1.6);
  face(k, 1, 31, 0.94);
  yield speak(
    k,
    'Kit Marrow',
    'They put a chain across my slip on Monday. Lock on it like a ham. Key\u2019s in the forwarding house, up on a board, with four fellows round it who don\u2019t sleep.',
    6,
  );
  yield 0.4;
  yield speak(k, 'Kit Marrow', 'I don\u2019t mean they\u2019re wakeful.', 1.8);
  face(r, -1, 31, 0.92);
  yield speak(r, 'Ruth Bell', 'Isaiah. A doctor\u2019s carriage came through here on the ninth. There was a boy.', 3.4);
  face(G.player, 1, 27, 0.84, 7);
  yield 2.4;
  yield mine('Which way?', 1.1);
  face(r, 1, 29, 0.88);
  yield speak(r, 'Ruth Bell', 'Nobody saw. But they write everything down, these people. It\u2019ll be on that desk.', 3.2);
  yield* gap();
  ch.cue = null;
  ch.barnfolk();
  stand(X + 2.4, Z + 0.2, Q);
  free(Q);
}
/** a child\u2019s case, with air holes */
export function* box(ch: Chapter7): Scene {
  const B = G.world.ref.box7,
    X = B.x,
    Z = B.z,
    y = G.world.floorAt(X - 0.4, Z - 1.3);
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  yield dark(0.4);
  ch.aside(true);
  stand(X - 1.05, Z - 0.62, Q + 0.1, 'kneel_talk');
  S([X + 1.5, y + 1.5, Z - 2.7, X - 0.5, y + 0.7, Z - 0.5, 46], [X + 1.2, y + 1.3, Z - 2.4, X - 0.5, y + 0.7, Z - 0.5, 36], 7);
  fade(1, 0.5);
  yield 2.6;
  yield mine('Five holes.', 1.1);
  yield 1.6;
  sound.play('wood', { v: 0.4, r: 1.4 });
  S(
    [X + 0.12, y + 1.75, Z - 1.5, X + 0.06, y + 0.06, Z - 0.75, 34],
    [X + 0.1, y + 1.5, Z - 1.35, X + 0.04, y + 0.06, Z - 0.75, 26],
    6,
  );
  ch.starmark(true);
  yield 3.4;
  yield mine('Eight points. He always goes too long on the one.', 2.8);
  face(G.player, 1, 28, 0.84, 9);
  yield 3;
  yield mine('Forty-one steps from the door to the water. He was in here in the dark, and he was counting.', 4.4);
  yield 1.6;
  sound.play('paper', { v: 0.8 });
  yield mine('\u201cTo ride in front with Dr. W.\u201d Harrow Furnace.', 2.8);
  yield 0.8;
  S([X + 0.9, y + 1.6, Z - 2.7, X - 1.05, y + 1.2, Z - 0.7, 42], [X + 0.7, y + 1.62, Z - 2.4, X - 1.05, y + 1.4, Z - 0.7, 32], 6);
  pose('stand', { loop: true, fade: 5 });
  yield 1.8;
  yield mine('Six miles. South.', 1.8);
  yield 1.6;
  yield* gap();
  ch.starmark(false);
  ch.aside(false);
  ch.cue = null;
  stand(X - 1.2, Z - 1.2, -Q - 0.3);
  free(-Q - 0.3);
}
/** six feet of planking, and the whole of it between them */
export function* parting(ch: Chapter7): Scene {
  const { x: X, z: Z } = SLIP,
    y = 0.16,
    m = ch.need('moses', X, Z),
    s = ch.need('sarah', X, Z),
    r = ch.need('ruth', X, Z),
    k = ch.need('kit', X, Z);
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  G.world.ref.chain7.set(false);
  yield dark(0.6);
  ch.clearFoes();
  ch.dock(0);
  ch.queue7(true);
  stand(X + 0.9, Z + 1.5, -Q - 0.5);
  put(s, X - 0.45, Z + 1.0, Q - 0.5);
  put(k, X - 1.4, Z - 2.0, 0.3);
  put(r, X + 1.7, Z + 2.5, Math.PI + 0.5);
  put(m, X - 1.8, Z + 3.4, 0.2);
  ch.chest(X + 2.5, Z + 1.6, false);
  S([X + 4.6, y + 2.6, Z + 5.4, X, y + 1.0, Z - 1, 50], [X + 3.6, y + 2.2, Z + 4.4, X, y + 1.1, Z - 1.5, 40], 7);
  fade(1, 0.9);
  yield 2.6;
  yield speak(k, 'Kit Marrow', 'Little ones and old ones first. Sit down flat. Don\u2019t lean over to look at it.', 3.4);
  two(s.pos, G.player.pos, y, 1, 2.4, 42, 36, 7);
  yield 0.8;
  yield speak(s, 'Sarah', 'There\u2019s room by the oar. You could sit there.', 2.2);
  yield 1.4;
  face(G.player, 1, 30, 0.9);
  yield mine(
    'He\u2019s at a furnace, six miles back. He went through here in a box, Sarah. He scratched it up so I\u2019d know.',
    4.8,
  );
  face(s, -1, 28, 0.86, 7);
  yield 2.6;
  yield speak(
    s,
    'Sarah',
    'You\u2019re standing in it. Look down. Three more steps and nobody on this earth has a paper with your name on it.',
    5.4,
  );
  face(G.player, -1, 28, 0.86);
  yield 1.6;
  yield mine('They\u2019d still have his.', 1.6);
  yield 1.8;
  face(s, 1, 27, 0.84, 8);
  yield speak(s, 'Sarah', 'I know it. I knew it on the hill. I just wanted somebody to have asked you.', 4);
  yield 1.4;
  two(G.player.pos, s.pos, y, -1, 2.0, 38, 30, 8);
  yield mine('Go with them. If I\u2019ve got to look behind me for the both of you I\u2019ll not look in front.', 4.2);
  yield 1.2;
  yield speak(
    s,
    'Sarah',
    'Then I go last. And you bring him to the front door, Isaiah. In daylight. I\u2019m not having him come over in a box twice.',
    5.4,
  );
  yield 1.6;
  face(r, 1, 32, 0.95);
  yield speak(r, 'Ruth Bell', 'I want to ask you a thing, before I ask Kit.', 2.2);
  S([X + 4.6, y + 1.5, Z + 0.4, X + 2.2, y + 0.75, Z + 2.0, 44], [X + 4.2, y + 1.35, Z + 0.7, X + 2.2, y + 0.75, Z + 2.0, 36], 7);
  yield speak(
    r,
    'Ruth Bell',
    'That chest is every book I kept. Fourteen years. Every name, every price, every one of those boxes. It weighs what four men weigh.',
    6,
  );
  face(k, -1, 32, 0.95);
  yield speak(k, 'Kit Marrow', 'She\u2019ll ride low with it. Low is slow.', 1.9);
  yield 0.4;
}
/** what was decided, and then the horn */
export function* sent(ch: Chapter7, take: boolean): Scene {
  const { x: X, z: Z } = SLIP,
    y = 0.16,
    r = ch.need('ruth', X, Z),
    k = ch.need('kit', X, Z),
    m = ch.need('moses', X, Z),
    s = ch.need('sarah', X, Z);
  face(r, -1, 31, 0.92);
  if (take) {
    yield speak(
      r,
      'Ruth Bell',
      'Then they\u2019ll be read. Out loud, in a room with windows. Lord, I\u2019d like to see their faces.',
      4.6,
    );
    sound.play('wood', { v: 0.9, r: 0.7 });
  } else {
    yield speak(
      r,
      'Ruth Bell',
      'In the ground, then. Under the sycamore. Paper can wait. It\u2019s better at it than we are.',
      4.6,
    );
    sound.play('rustle', { v: 0.8 });
  }
  if (take) ch.chest(0, 0, true);
  else ch.chest();
  put(s, X + 1.7, Z + 3.4, Math.PI);
  ch.load7(0);
  yield 0.4;
  S([X + 3.4, y + 1.9, Z - 0.6, X, y + 0.8, Z - 7, 46], [X + 2.8, y + 2.1, Z + 0.4, X, y + 0.6, Z - 10, 40], 7);
  yield 0.8;
  yield speak(k, 'Kit Marrow', 'Haul away, there. Fourteen. God\u2019s own number.', 2.6);
  ch.ferry.go = 1;
  sound.play('water', { v: 0.8, r: 0.8 });
  yield 2.6;
  // from behind them
  sound.play('ov_shout', { x: 0, y: 2, z: 30, v: 0.9, r: 0.5, ref: 30 });
  sound.play('bell', { x: 0, y: 3, z: 34, v: 0.9, r: 0.55, ref: 40 });
  face(m, 1, 31, 0.92);
  m.yaw = 0;
  yield 1.8;
  yield speak(m, 'Moses', 'That\u2019s not a bell. That\u2019s somebody hitting a chain.', 2.4);
  // up on the road, one lantern colour after another, all in step
  const F = ch.rank(6);
  S([0.4, H(0, 9) + 1.1, 9.2, 0.2, H(0, 17) + 1.5, 17.5, 44], [0.2, H(0, 9) + 0.9, 8.2, 0.2, H(0, 17) + 1.6, 17.5, 38], 5);
  for (let n = 0; n < 4; n++) {
    sound.play('chain', { x: 0, y: 1.2, z: 17, v: 0.9, r: 0.7 });
    sound.play('slam', { x: 0, y: 0, z: 17, v: 0.5, r: 1.2 });
    yield 0.62;
  }
  const f = F[2];
  if (f) {
    const h = f.ch.bonePos('head', new T.Vector3());
    S(
      [h.x + 0.5, h.y - 0.05, h.z - 1.1, h.x, h.y - 0.02, h.z, 34],
      [h.x + 0.42, h.y - 0.05, h.z - 0.95, h.x, h.y - 0.02, h.z, 28],
      3.4,
    );
  }
  sound.play('hollow', { x: 0, y: 1.6, z: 17, v: 1, r: 0.6 });
  yield 2.6;
  two(m.pos, { x: X + 0.9, z: Z + 1.5 }, y, 1, 3, 44, 38, 5);
  yield mine('Collars. They\u2019ve locked them in.', 1.8);
  yield speak(m, 'Moses', 'Then you\u2019re the man for it. Two more loads. Nobody gets to this slip.', 3.2);
  yield* gap();
  ch.cue = null;
  ch.unrank();
  stand(X, Z + 3.8, 0);
  free(0);
}
/** the last fourteen, and one who will not get on */
export function* refuse(ch: Chapter7): Scene {
  const { x: X, z: Z } = SLIP,
    y = G.world.floorAt(X, Z + 2.7),
    m = ch.need('moses', X, Z),
    s = ch.need('sarah', X, Z),
    k = ch.need('kit', X, Z),
    r = ch.need('ruth', X, Z);
  bus.emit('objective', '');
  ch.cue = 'dread';
  ch.hush();
  yield dark(0.45);
  ch.dock(0);
  ch.load7(2);
  ch.aboard(s, -1.2, 3.6, 0);
  ch.aboard(r, 0.9, 3.4, 0);
  ch.aboard(k, 0, 4.7, 0);
  stand(X + 0.4, Z + 2.2, 0);
  put(m, X - 0.7, Z + 3.0, 0.1, 'long_idle');
  S([X - 3.6, y + 1.9, Z - 1.4, X, y + 1.2, Z + 2.6, 50], [X - 3.0, y + 1.8, Z - 0.9, X, y + 1.25, Z + 2.8, 42], 6);
  fade(1, 0.5);
  yield 1.6;
  yield speak(
    k,
    'Kit Marrow',
    'She won\u2019t draw! Line\u2019s fouled in the windlass, out on the coal flats! Somebody\u2019s got to stand to it and turn!',
    4.4,
  );
  face(m, 1, 32, 0.94);
  yield speak(m, 'Moses', 'You\u2019ve got the back for it. Go on. I\u2019ll mind the door.', 2.6);
  face(G.player, -1, 30, 0.9);
  yield mine('There\u2019s a dozen of them. I\u2019ll stand with you, and we\u2019ll both go.', 3);
  yield 0.6;
  face(m, 1, 28, 0.86, 8);
  yield speak(m, 'Moses', 'No.', 0.8);
  yield 0.8;
  two(m.pos, G.player.pos, y, 1, 1.9, 38, 30, 9);
  yield 0.5;
  yield speak(
    m,
    'Moses',
    'I spent half my life getting out and the other half coming back. Don\u2019t you make my work mean nothing.',
    6,
  );
  yield 1.6;
  face(G.player, 1, 27, 0.84);
  yield 2;
  sound.play('cock', { x: m.pos.x, y: 1.3, z: m.pos.z, v: 1 });
  face(m, -1, 30, 0.9);
  yield speak(m, 'Moses', 'Well? They can\u2019t row it.', 1.6);
  yield* gap();
  ch.cue = null;
  stand(X + 1.2, Z + 4.4, Q);
  free(Q - 0.3);
}
/** on the boat, looking back */
const aft = (s: Npc, t: number) => {
  const h = s.pos;
  G.cine.shot(
    [h.x + 0.55, h.y + 1.62, h.z + 1.45, h.x, h.y + 1.42, h.z, 36],
    [h.x + 0.45, h.y + 1.62, h.z + 1.3, h.x, h.y + 1.42, h.z, 28],
    t,
    true,
    s,
  );
};
/** the line comes tight. He looks round */
export function* fall(ch: Chapter7): Scene {
  const { x: X, z: Z } = SLIP,
    y = 0.16,
    W = G.world.ref.winch7,
    m = ch.need('moses', X, Z),
    s = ch.need('sarah', X, Z);
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.35);
  ch.clearFoes();
  const F = ch.rank(3, 1),
    f = F[0];
  stand(W.x + 0.9, W.z + 0.2, -Q, 'hammer1');
  ch.ferry.go = 1;
  ch.aboard(s, -0.4, 3.9, 0);
  put(m, X + 0.2, Z + 0.4, 0, 'long_aim');
  if (f) f.put7(X + 0.5, Z + 3.4, Math.PI, 'o_guard');
  S([X + 2.9, y + 1.5, Z - 2.1, X, y + 1.2, Z + 1, 46], [X + 2.6, y + 1.45, Z - 1.9, X, y + 1.2, Z + 0.8, 40], 3);
  fade(1, 0.35);
  yield 0.7;
  const V = m.ch.bonePos('hand_R', new T.Vector3());
  G.stage.fx.muzzle(V.x, V.y + 0.1, V.z + 0.6, 0, 0, 1, 1.6);
  sound.play('shotgun', { x: V.x, y: V.y, z: V.z, v: 1 });
  m.play('long_fire');
  G.cam.shake(0.6);
  if (F[1]) F[1].fall7(X - 0.7, Z + 3.6);
  yield 0.8;
  sound.play('cock', { x: V.x, y: V.y, z: V.z, v: 1, r: 1.4 });
  yield speak(m, 'Moses', 'That\u2019s all of them, then.', 1.2);
  // it does not hurry
  if (f) f.put7(X + 0.3, Z + 1.75, Math.PI, 'o_heavy');
  S([X - 1.9, y + 1.2, Z - 0.7, X + 0.2, y + 1.25, Z + 0.9, 48], [X - 1.8, y + 1.15, Z - 0.5, X + 0.2, y + 1.2, Z + 0.8, 44], 2);
  yield 0.62;
  sound.play('hit', { x: X, y: 1.2, z: Z, v: 1, r: 0.7 });
  sound.play('bone', { x: X, y: 1.2, z: Z, v: 1, r: 0.8 });
  G.cam.shake(0.9);
  G.hitstop = 0.16;
  G.stage.fx.blood(X + 0.2, y + 1.15, Z + 0.5, 0, -1, 26, false);
  m.play('n_hurt', true);
  yield 1.0;
  // and he puts both arms round it, and does not let go
  S([X + 2.4, y + 1.35, Z - 1.5, X, y + 1.1, Z + 0.8, 42], [X + 2.1, y + 1.3, Z - 1.2, X, y + 1.1, Z + 0.7, 34], 4);
  m.put(X + 0.24, Z + 0.95, 0);
  m.play('shove');
  sound.play('ov_hurt', { x: X, y: 1.4, z: Z, v: 0.9, r: 0.8 });
  yield 0.55;
  if (f) f.fall7(X + 1.4, Z - 3.1, true);
  sound.play('water', { x: X + 1, y: 0, z: Z - 4, v: 1, r: 0.6 });
  G.stage.fx.splash(X + 1.6, WATER + 0.05, Z - 3.6, 40, 2);
  yield 1.1;
  m.play('n_collapse');
  yield 1.4;
  // she saw it
  aft(s, 3.6);
  yield 0.5;
  yield speak(s, 'Sarah', 'Moses!', 1.1);
  yield 0.8;
  stand(W.x + 0.9, W.z + 0.2, -0.7);
  face(G.player, 1, 28, 0.86);
  yield 1.4;
  // the rest of them have stopped
  ch.still();
  const e = ch.watchers[0];
  if (e)
    S(
      [e.pos.x + 1.6, H(e.pos.x, e.pos.z) + 1.5, e.pos.z - 2.2, e.pos.x, H(e.pos.x, e.pos.z) + 1.5, e.pos.z, 44],
      [e.pos.x + 1.3, H(e.pos.x, e.pos.z) + 1.5, e.pos.z - 2.0, e.pos.x, H(e.pos.x, e.pos.z) + 1.5, e.pos.z, 38],
      5,
    );
  sound.play('hollow', { x: 0, y: 1, z: -8, v: 0.5, r: 0.5 });
  yield 3.4;
  yield mine('They\u2019ve stopped.', 1.2);
  yield* gap();
  ch.cue = 'sorrow';
  ch.sitMoses();
  stand(W.x + 1.4, W.z + 1.6, 0);
  free(0.35);
}
/** at the post, until the end */
export function* tomorrow(ch: Chapter7): Scene {
  const P = G.world.ref.post7,
    m = ch.need('moses', P.x, P.z),
    y = P.y;
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  yield dark(0.6);
  ch.sitMoses();
  const mx = m.pos.x,
    mz = m.pos.z;
  stand(mx - 1.0, mz + 0.35, Q + 0.5, 'kneel_talk');
  S([mx - 3.1, y + 1.5, mz + 2.4, mx - 0.4, y + 0.8, mz, 46], [mx - 2.6, y + 1.3, mz + 2.0, mx - 0.4, y + 0.8, mz, 38], 8);
  fade(1, 0.9);
  yield 2.6;
  yield mine('Let me see it.', 1.2);
  face(m, 1, 32, 0.95, 7);
  yield 0.6;
  yield speak(m, 'Moses', 'You\u2019ve seen it. Leave it be. Is she off?', 2.8);
  yield mine('She\u2019s off. Out past the middle, near enough.', 2.2);
  yield speak(m, 'Moses', 'All of them?', 1.1);
  face(G.player, -1, 29, 0.88);
  yield 0.6;
  yield mine('All forty-one.', 1.3);
  S([mx - 1.7, y + 1.1, mz + 1.5, mx, y + 0.9, mz - 0.1, 38], [mx - 1.5, y + 1.05, mz + 1.3, mx, y + 0.9, mz - 0.1, 30], 9);
  yield 1.4;
  yield speak(m, 'Moses', 'In my coat. No. Other side. Take it.', 2.6);
  sound.play('cloth', { v: 0.8 });
  yield 1.4;
  if (!G.inv.s.docs.includes('names7')) G.inv.s.docs.push('names7');
  yield speak(m, 'Moses', 'I never told anybody it was that many. A man gets proud.', 3.2);
  yield 1;
  face(G.player, 1, 28, 0.86, 7);
  yield mine('My name\u2019s in here.', 1.6);
  face(m, -1, 29, 0.9, 8);
  yield speak(m, 'Moses', 'There\u2019s a space by it. I never could think what to draw.', 3);
  if (ch.flags.abby) {
    yield 1.2;
    yield speak(
      m,
      'Moses',
      'You stood there with me, for my girl. That was a hard place to stand. You don\u2019t have to do it twice.',
      5,
    );
    yield mine('I\u2019m not going anywhere.', 1.6);
  } else {
    yield 1.2;
    yield speak(m, 'Moses', 'You gave me the room, with my girl. I\u2019d as soon you didn\u2019t, this time.', 3.8);
    yield mine('I\u2019m not going anywhere.', 1.6);
  }
  yield 1.4;
  const g = G.world.ref.ferry7.g.position;
  // over his shoulder: one small light, getting smaller
  S([mx - 0.8, y + 1.15, mz + 1.9, g.x, 1.0, g.z, 30], [mx - 0.7, y + 1.2, mz + 1.7, g.x, 1.0, g.z - 8, 20], 9);
  yield 3.4;
  yield speak(m, 'Moses', 'Look at that. Look at that go.', 2.4);
  yield 1.6;
  yield mine('You could have stayed over there. Any one of those times.', 3.4);
  yield 1;
  face(m, 1, 27, 0.88, 12);
  yield 1.6;
  yield speak(m, 'Moses', 'Freedom ain\u2019t a place, Isaiah.', 2.6);
  yield 1.4;
  yield speak(m, 'Moses', 'It\u2019s what you do when nobody owns your tomorrow.', 4);
  yield 2.6;
  S([mx - 0.9, y + 1.0, mz + 2.3, mx + 0.4, y + 1.0, g.z, 32], [mx - 0.8, y + 1.1, mz + 2.2, mx + 0.2, y + 1.1, g.z, 26], 12);
  yield 4.4;
  sound.play('breath', { x: mx, y: 1, z: mz, v: 0.5, r: 0.7 });
  yield 3;
  m.ch.morph('blink', 1);
  face(G.player, -1, 27, 0.84, 9);
  yield 3.2;
  yield mine('Moses.', 1.2);
  yield 2.6;
  if (!G.inv.has('names')) G.inv.add('names', 1);
}
/** the light in the middle of the river has stopped moving */
export function* rises(ch: Chapter7): Scene {
  const X = SLIP.x,
    F = FLATS,
    b = ch.beast(),
    s = ch.need('sarah', X, 0),
    N = F.z - F.hz;
  bus.emit('objective', '');
  ch.cue = 'none';
  b.sink(true);
  ch.ferry.stop = true;
  const g = G.world.ref.ferry7.g.position;
  S([g.x + 5.4, 2.0, g.z + 8, g.x, 0.9, g.z, 44], [g.x + 4.8, 1.8, g.z + 7, g.x, 0.9, g.z, 38], 6);
  yield 1.4;
  sound.play('wood', { x: g.x, y: 0, z: g.z, v: 1, r: 0.4 });
  yield 1.2;
  yield speak(null, 'Kit Marrow', 'She\u2019s stuck. She\u2019s stuck on nothing.', 2.2);
  // and the ones on the bank walk in
  ch.wade();
  const e = ch.watchers[0];
  if (e)
    S(
      [e.pos.x + 4.6, 1.5, e.pos.z - 4.4, e.pos.x + 1, 0.4, e.pos.z - 1, 48],
      [e.pos.x + 4.2, 1.4, e.pos.z - 4.4, e.pos.x + 1, 0.2, e.pos.z - 2.4, 42],
      5,
    );
  yield 2.2;
  sound.play('hollow', { x: 0, y: 1, z: -14, v: 0.8, r: 0.5 });
  yield 2.2;
  yield mine('They\u2019re feeding it.', 1.5);
  ch.unwatch();
  stand(F.x - 3.2, F.z + 3.6, Math.PI);
  ch.cue = 'boss';
  S([F.x - 5.4, 2.2, F.z + 8.6, F.x, 1.4, N - 4, 50], [F.x - 4.6, 1.8, F.z + 7.4, F.x, 2.6, N - 4, 52], 7);
  yield 0.8;
  for (let i = 0; i < 6; i++) {
    b.wash(F.x - 7 + i * 2.8, N - 3.4, 26, 1.6);
    G.cam.shake(0.25);
    yield 0.24;
  }
  b.stage({
    h: [0, 0.4, -4.6],
    d: [0, 0.6, 1],
    j: 0.2,
    up: 0,
    rate: 1.4,
    a: [
      [-8.4, 2.4, -2.4, 4],
      [8.4, 2.4, -2.4, 4],
    ],
  });
  sound.play('crash', { x: F.x, y: 0, z: N, v: 1, r: 0.4 });
  G.cam.shake(0.8);
  yield 1.6;
  b.stage({ h: [0, 6.4, -3.4], d: [0, 0.25, 1], j: 0.4, up: 0, rate: 1.6 });
  b.wash(F.x, N - 2, 50, 2.4);
  yield 2;
  S([F.x - 2.2, 1.2, F.z + 2.4, F.x, 5, N - 3, 62], [F.x - 2.4, 1.1, F.z + 2.8, F.x, 5.4, N - 3, 56], 5);
  b.stage({ h: [0, 5.4, -2.2], d: [-0.2, -0.35, 1], j: 1, rate: 3 });
  b.say('warden_roar', 1, 0.42);
  G.cam.shake(1);
  yield 2.8;
  // it has got the line in the water, and it is following it with its fingers
  ch.aboard(s, -0.4, 3.9, 0);
  aft(s, 3);
  yield speak(s, 'Sarah', 'Isaiah! It\u2019s got the rope!', 1.9);
  face(G.player, 1, 28, 0.86);
  yield 0.9;
  yield mine('Then look at me.', 1.4);
  yield 0.4;
  ch.ferry.stop = false;
}
/** iron, and forty tons of coal */
export function* sunk(ch: Chapter7): Scene {
  const F = FLATS,
    b = ch.beast(),
    N = F.z - F.hz,
    X = F.x,
    y = F.y,
    A = G.world.ref.irons7[1];
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.3);
  b.active = false;
  b.stage({
    h: [0, 0.8, 1.7],
    d: [0, -0.05, 1],
    j: 0.7,
    up: 0,
    rate: 9,
    now: true,
    a: [
      [-5.6, 0.45, 1.5, 1],
      [5.6, 0.45, 1.5, 1],
    ],
  });
  stand(X + 1.9, N + 2.6, -Q - 0.2, 'heavy');
  const fx = G.stage.fx,
    iron = A.iron as T.Object3D;
  A.up = false;
  iron.position.set(X + 0.2, 2.6, N + 2.6);
  iron.rotation.set(0.1, 0.4, 0.06);
  S([X + 5.2, 1.7, N + 6.2, X, 1.3, N + 2.2, 52], [X + 4.6, 1.5, N + 5.6, X, 1.2, N + 2.2, 46], 4);
  fade(1, 0.3);
  yield 0.5;
  yield mine('That\u2019s for him.', 1.1);
  const drive = (n: number) => {
    iron.position.y = 2.6 - n * 0.42;
    sound.play('clang', { x: X, y: 2, z: N + 2, v: 1, r: 0.7 });
    sound.play('bone', { x: X, y: 1, z: N + 2, v: 1, r: 0.6 });
    sound.play('slam', { x: X, y: 1, z: N + 2, v: 0.9 });
    fx.sparks(X + 0.3, 3.2 - n * 0.4, N + 2.6, 30, 0, 1, 0.4, 1.5);
    for (let k = 0; k < 4; k++) fx.blood(X, 1.6, N + 2.6, Math.sin(k * 1.6), Math.cos(k * 1.6), 22, true);
    G.cam.shake(0.7 + n * 0.15);
    G.hitstop = 0.12;
  };
  for (let n = 1; n <= 3; n++) {
    pose('heavy', { fade: 24, rate: 1.25 });
    if (n === 2) S([X - 2.6, 1.0, N + 5.4, X + 0.4, 1.6, N + 2.4, 50], [X - 2.4, 0.95, N + 5.1, X + 0.4, 1.5, N + 2.4, 46], 2);
    if (n === 3) S([X + 2.9, 2.6, N + 5.0, X, 1.1, N + 2.0, 50], [X + 2.7, 2.4, N + 4.8, X, 1.1, N + 2.0, 44], 2);
    yield 0.52;
    drive(n);
    yield 0.5;
  }
  b.stage({ j: 1, h: [0, 1.0, 1.5], d: [0.2, 0.15, 1], rate: 12 });
  b.say('warden_hurt', 1, 0.4);
  yield 1;
  stand(X + 4.2, N + 4.6, -Q - 0.4, 'shove');
  S([X + 6.6, 1.6, N + 7.4, X + 1, 1.0, N + 1, 54], [X + 6.2, 1.5, N + 7.0, X + 1, 1.2, N + 0, 50], 4);
  yield mine('Go on down.', 1);
  sound.play('chain', { x: X, y: 1, z: N, v: 1, r: 0.6 });
  sound.play('ratchet', { x: X, y: 1, z: N, v: 1, r: 1.4 });
  // the chain runs, and does not stop running
  for (let k = 0; k < 14; k++) {
    const t = k / 13;
    b.stage({
      h: [0, 0.9 - 4.4 * t * t, 1.5 - 5.6 * t],
      d: [0, 0.2 + 0.7 * t, 1],
      j: 1,
      up: -4.6 * t * t,
      rate: 10,
      a: [
        [-5.6 + 1.6 * t, 0.45 - 3 * t * t, 1.5 - 4 * t, 1],
        [5.6 - 1.6 * t, 0.45 - 3 * t * t, 1.5 - 4 * t, 1],
      ],
    });
    iron.position.set(X + 0.2, 1.3 - 4.6 * t * t, N + 2.6 - 5.8 * t);
    if (k % 2 === 0) {
      b.wash(X - 3 + (k % 5) * 1.5, N - 0.8, 30, 2);
      sound.play('chain', { x: X, y: 1, z: N, v: 1, r: 0.8 + t * 0.5 });
      fx.splinters(X + (k % 3) - 1, y + 0.1, N + 0.3, 8);
      G.cam.shake(0.4);
    }
    yield 0.15;
  }
  b.say('hollow_scream', 1, 0.4);
  iron.visible = false;
  S([X + 2.6, 2.0, N + 6.2, X, 0.2, N - 3, 50], [X + 2.2, 2.4, N + 5.4, X, 0, N - 4, 42], 5);
  yield 1.2;
  b.end();
  // for a little while you could see it, going away, the way you see a lamp go down a well
  for (let k = 0; k < 9; k++) {
    fx.splash(X - 3 + k * 0.7, WATER + 0.05, N - 2.4 - (k % 3), 8, 0.9);
    yield 0.22;
  }
  yield 1.6;
  stand(X, N + 2.2, Math.PI);
  face(G.player, 1, 30, 0.9);
  yield 2.2;
  yield dark(1.5);
  G.boss?.dispose();
  (G as any).boss = null;
}
/** the other side, and this one */
export function* across(ch: Chapter7): Scene {
  const s = ch.need('sarah', NORTH.x, NORTH.z),
    r = ch.need('ruth', NORTH.x, NORTH.z),
    k = ch.need('kit', NORTH.x, NORTH.z),
    j = ch.need('june', NORTH.x, NORTH.z),
    i = ch.need('ida', NORTH.x, NORTH.z),
    so = ch.need('solomon', NORTH.x, NORTH.z),
    X = NORTH.x,
    P = G.world.ref.post7;
  ch.cue = 'freedom';
  G.boss?.dispose();
  (G as any).boss = null;
  ch.dock(1);
  G.world.ref.shore7.far(true);
  const y = H(X, -127);
  put(s, X + 0.5, -122.7, 0.15);
  put(j, X + 0.6, -121.4, Math.PI);
  put(r, X - 0.9, -125.4, 0.3);
  put(k, X - 0.7, -120.2, Math.PI);
  put(i, X + 1.9, -126.6, Math.PI - 0.4);
  put(so, X - 2.4, -127.6, Math.PI);
  ch.hour('night');
  G.stage.fogNow?.();
  yield 0.6;
  S([X + 3.8, 1.7, -127.4, X, 0.9, -121, 46], [X + 3.0, 1.6, -126.4, X, 1.0, -121, 38], 8);
  fade(1, 1.6);
  yield 2.8;
  yield speak(s, 'Sarah', 'Big step. That\u2019s it. That\u2019s the last one.', 2.4);
  put(j, X + 0.1, -124.2, Math.PI + 0.3);
  S([X - 1.7, 1.3, -126.2, X + 0.1, 0.9, -124.2, 40], [X - 1.5, 1.2, -126.0, X + 0.1, 0.9, -124.2, 34], 6);
  yield 1;
  yield speak(j, 'June', 'Is this it? It\u2019s just mud.', 2);
  face(s, 1, 31, 0.92);
  yield 1.2;
  yield speak(s, 'Sarah', 'It\u2019s your mud. You go on and stand in it.', 2.6);
  yield 1.2;
  if (ch.flags.books7) {
    S([X - 3.2, y + 1.5, -127.0, X - 0.9, y + 0.9, -125.4, 42], [X - 2.9, y + 1.4, -126.7, X - 0.9, y + 0.95, -125.4, 36], 5);
    sound.play('wood', { v: 0.7, r: 0.7 });
    yield speak(r, 'Ruth Bell', 'Mind that chest. There\u2019s nine hundred people in it.', 3);
  } else {
    face(r, 1, 32, 0.94);
    yield speak(r, 'Ruth Bell', 'I\u2019ll go back for them. I put a stone on top. I know what it looks like.', 3.6);
  }
  // she has a lantern. She holds it up, and moves it, once each way
  put(s, X + 0.4, -119.9, 0, 'torch');
  ch.lampUp(s);
  S([X + 1.7, 1.9, -122.6, X + 0.2, 1.4, -116, 40], [X + 1.5, 1.8, -122.2, X, 1.5, -112, 32], 7);
  yield 4;
  yield dark(0.8);
  // and is seen
  ch.swing7 = 2;
  G.world.ref.shore7.far(false);
  const px = P.x - 1.5,
    pz = P.z + 0.5;
  ch.noMoses();
  stand(px, pz, Math.PI, 'stand');
  S([px - 0.7, 1.8, pz + 1.7, X, 1.2, -110, 26], [px - 0.6, 1.8, pz + 1.5, X, 1.2, -118, 14], 9);
  fade(1, 0.8);
  yield 3.4;
  yield 4.4;
  face(G.player, 1, 28, 0.86, 7);
  yield 1.8;
  yield mine('Go on in, now. Go on up the hill.', 2.4);
  yield 1.4;
  yield dark(1.2);
  // morning
  ch.swing7 = 0;
  ch.hour('morning');
  G.stage.fogNow?.();
  ch.grave7();
  bus.emit('lines', [
    'He buried Moses under the big sycamore, at the top of the bank, where it could be seen from the other side.',
  ]);
  const gx = -11.4,
    gz = -8.6,
    gy = H(gx, gz);
  stand(gx + 1.1, gz + 0.9, -2.5, 'stand');
  yield 5.6;
  bus.emit('lines', null);
  yield 0.4;
  S(
    [gx - 1.9, gy + 1.7, gz + 4.6, gx + 0.5, gy + 0.9, gz - 1, 46],
    [gx - 1.4, gy + 1.55, gz + 4.0, gx + 0.4, gy + 0.95, gz - 1.4, 38],
    9,
  );
  fade(1, 1.8);
  yield 4.4;
  face(G.player, 1, 29, 0.88, 7);
  yield 1.2;
  yield mine('A hundred and nineteen.', 1.8);
  yield 1;
  yield mine('I drew a key by mine. I hope that\u2019s all right.', 2.6);
  yield 2.2;
  // he turns round
  stand(0.4, 11.5, 0, 'walk');
  G.player.ch.an.set('both', 'walk', { loop: true, fade: 30, rate: 0.95 });
  ch.walk7 = 1.25;
  S([1.9, H(0, 14) + 1.2, 17.5, 0.4, H(0, 12) + 1.3, 12, 42], [2.3, H(0, 24) + 1.7, 24, 0.4, H(0, 16) + 1.4, 16, 40], 9);
  yield 5.4;
  S([0.9, H(0, 14) + 1.9, 13, 1, H(0, 40) + 1.6, 40, 40], [0.9, H(0, 14) + 2.5, 11.4, 1, H(0, 40) + 2.4, 50, 46], 9);
  yield 3.2;
  bus.emit('lines', ['He was no longer running away from captivity.', 'He was going back for his son.']);
  yield 4.6;
  fade(0, 1.8);
  yield 2.6;
  bus.emit('lines', null);
  ch.walk7 = 0;
  yield 0.5;
}
void FERRY7;
void at;
