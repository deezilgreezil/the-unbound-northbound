import * as T from 'three';
import { G, later } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Scene } from './cinematic';
import type { Chapter8 } from './chapter8';
import type { Npc } from '../actors/npc';
import { BUNK, CELL8, COOK, COUNT, HELVE, STACK, TOP } from '../world/harrow';
import { yawOf } from '../core/math';
import { face, fade, mine, pose, speak, two } from './scenes';
/** Scenes for Chapter Eight, The Foundry. */
const Q = Math.PI / 2;
const S = (a: number[], b: number[] | null, t: number, ease = true) => G.cine.shot(a, b, t, ease);
export const put = (n: Npc | undefined | null, x: number, z: number, yaw: number, clip = 'stand') => {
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
const H = (x: number, z: number) => G.world.floorAt(x, z);
const dark = (n = 0.5) => (fade(0, n), n + 0.15);
function* gap(): Scene {
  yield dark(0.6);
  later(() => fade(1, 0.8), 120);
}
const Y = (x: number, z: number, a: number, b: number) => yawOf(a - x, b - z);

/** six miles, by himself */
export function* hill(ch: Chapter8): Scene {
  const { x, z } = G.world.ref.start;
  fade(0, 0);
  bus.emit('objective', '');
  ch.cue = 'dread';
  bus.emit('lines', ['It was six miles. He walked it in the middle of the road, in the dark, with a hammer in his hand.', 'Nobody stopped him. There was nobody on that road who wanted to.']);
  stand(x, z, 0);
  const y = H(x, z);
  yield 6.4;
  bus.emit('lines', null);
  yield 0.5;
  bus.emit('card', { a: 'Chapter Eight', b: 'The Foundry' });
  S([x + 2.2, y + 2.6, z - 4.6, 0, 9, -40, 44], [x + 1.4, y + 2.1, z - 3.0, 0, 9.4, -34, 24], 10);
  fade(1, 2.4);
  yield 6.8;
  face(G.player, 1, 31, 0.95);
  yield 1.4;
  yield mine('I took that for the sun coming up. An hour ago.', 2.8);
  S([x - 3.6, y + 3.4, z + 2.2, -11, y - 2.2, -83, 44], [x - 2.0, y + 3.2, z + 3.6, -11, y - 2.4, -83, 36], 6);
  yield 1.4;
  yield mine('No trees. They\u2019ve burned every tree there was.', 2.6);
  yield 0.8;
  const h = ch.first();
  if (h) {
    const q = h.pos;
    S([q.x + 2.9, q.y + 1.5, q.z + 1.7, q.x, q.y + 1.15, q.z, 42], [q.x + 2.5, q.y + 1.45, q.z + 1.4, q.x, q.y + 1.2, q.z, 34], 6);
    yield 2.4;
    sound.play('hollow', { x: q.x, y: q.y + 1.5, z: q.z, v: 0.5, r: 0.8 });
    yield 2.2;
  }
  face(G.player, -1, 29, 0.9, 7);
  yield 0.6;
  yield mine('They\u2019ve got them working.', 1.7);
  yield 1.2;
  yield* gap();
  ch.cue = null;
  stand(x, z, 0);
  free(0);
}
/** one of the quiet, who is not */
export function* boy(ch: Chapter8): Scene {
  const X = -5.0,
    Z = -46.6,
    y = H(X, Z),
    c = ch.need('cyrus', X, Z);
  bus.emit('objective', '');
  ch.cue = 'suspicion';
  yield dark(0.4);
  ch.aside(true);
  stand(X + 1.7, Z - 0.5, -Q + 0.2);
  put(c, X, Z, Q - 0.5);
  S([X + 3.6, y + 1.7, Z + 2.4, X + 0.8, y + 1.25, Z - 0.3, 46], [X + 3.0, y + 1.6, Z + 1.9, X + 0.7, y + 1.3, Z - 0.3, 38], 6);
  fade(1, 0.5);
  yield 1.8;
  yield speak(c, 'The boy', 'Don\u2019t look at me.', 1.3);
  face(G.player, -1, 31, 0.92);
  yield 1.1;
  face(c, 1, 32, 0.94);
  yield speak(c, 'The boy', 'Look at the barrow. You don\u2019t look at a person if you\u2019re one of them. You walk like you\u2019re carrying soup.', 4.6);
  yield 0.4;
  face(G.player, 1, 30, 0.9);
  yield mine('You ain\u2019t one of them.', 1.5);
  face(c, 1, 29, 0.88, 7);
  yield speak(c, 'The boy', 'Not since Tuesday. They forgot to give me my cup, and I never said.', 3.4);
  yield 0.6;
  yield speak(c, 'The boy', 'It\u2019s Cyrus. I\u2019m a filler. Six hundred barrows a shift. I ain\u2019t talked to anybody in four days, mister, I\u2019m about to bust.', 5.2);
  face(G.player, -1, 30, 0.9);
  yield mine('There\u2019s a boy here. Nine years old.', 2);
  face(c, 1, 30, 0.9);
  yield 0.8;
  yield speak(c, 'Cyrus', 'The one that eats the good bread. I only seen the plate.', 2.8);
  yield 0.6;
  yield speak(c, 'Cyrus', 'You want old Ambrose. He\u2019s in the bunkhouse with the rest that\u2019s still people. Over the bridge, down the long stair. The bar\u2019s on the outside.', 6);
  two(c.pos, G.player.pos, y, 1, 2.4, 42, 36, 6);
  yield 0.4;
  yield speak(c, 'Cyrus', 'Walk in with the barrows. They don\u2019t mind you. They don\u2019t mind anything. Just don\u2019t run, and don\u2019t knock into one.', 5.2);
  yield 0.5;
  yield speak(c, 'Cyrus', 'If one stops, they all stop. You don\u2019t want to be there when they all stop.', 3.6);
  yield* gap();
  ch.aside(false);
  ch.drop('cyrus');
  ch.cue = null;
  stand(X + 1.7, Z + 0.6, 0.35);
  free(0.35);
}
/** there is a great deal in the fire besides iron */
export function* voice(ch: Chapter8): Scene {
  const { x: X, z: Z } = STACK,
    y = TOP;
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  yield dark(0.4);
  ch.aside(true);
  stand(X + 0.2, Z - 2.5, 0);
  S([X + 3.4, y + 2.0, Z - 4.4, X, y + 1.3, Z - 1.2, 48], [X + 2.8, y + 1.9, Z - 4.0, X, y + 1.35, Z - 1.2, 38], 8);
  fade(1, 0.6);
  yield 2.6;
  sound.play('choir', { v: 0.6, r: 0.7 });
  face(G.player, 1, 29, 0.88, 8);
  yield 2;
  yield speak(null, 'In the fire', 'Six hundred and eleven. Six hundred and twelve.', 2.8);
  yield speak(null, 'In the fire', 'Is it Sunday? Somebody said it was Sunday.', 2.6);
  yield 1;
  yield speak(null, 'Jeremiah', 'You still holding it too tight.', 2.2);
  yield 1.6;
  face(G.player, -1, 27, 0.84, 8);
  yield 1.6;
  yield mine('Jeremiah.', 1.1);
  yield 1;
  yield speak(null, 'Jeremiah', 'A piece of him. It keeps a piece of everybody. I\u2019m the piece that knew you.', 4.6);
  S([X - 0.7, y + 1.75, Z - 3.4, X, y + 1.0, Z, 40], [X - 0.6, y + 1.7, Z - 3.1, X, y + 1.2, Z, 30], 9);
  yield 1.2;
  yield mine('I put you down. I thought I\u2019d put you down.', 2.6);
  yield speak(null, 'Jeremiah', 'You did. That was kind. That was the last thing I had, and it was kind.', 4.2);
  yield 1.2;
  face(G.player, 1, 28, 0.86, 9);
  yield speak(null, 'Jeremiah', 'Listen, now. You think there\u2019s one big thing in here, holding on to everybody.', 4.2);
  yield speak(null, 'Jeremiah', 'It\u2019s not. It\u2019s all of us, holding on to each other. That\u2019s how it got us. We were scared to be the one that let go.', 6);
  yield 0.8;
  yield mine('Then how do I get them loose?', 1.7);
  yield 0.5;
  yield speak(null, 'Jeremiah', 'Same as any chain. You don\u2019t pull. You find the one link, and you hit it.', 4.2);
  yield 1.4;
  yield mine('Is Samuel in there with you?', 1.8);
  yield 2;
  yield speak(null, 'Jeremiah', 'No. It keeps asking for him.', 2.4);
  yield 1.2;
  sound.play('heart', { v: 1 });
  S([X + 2.6, y + 1.7, Z - 6.6, X, y + 1.2, Z - 3, 48], [X + 2.3, y + 1.7, Z - 6.2, X, y + 1.2, Z - 3, 44], 4);
  G.cam.shake(0.4);
  yield 0.7;
  yield speak(null, 'Jeremiah', 'It\u2019s heard me. Isaiah. Behind you.', 2);
  yield* gap();
  ch.aside(false);
  ch.cue = null;
  stand(X + 0.2, Z - 2.7, Math.PI);
  free(Math.PI);
}
/** what is left of a hundred and six */
export function* keeper(ch: Chapter8): Scene {
  const { x: X, z: Z } = BUNK,
    y = 0.22,
    a = ch.need('ambrose', X, Z),
    v = ch.need('viney', X, Z),
    r = ch.need('royal', X, Z),
    t = ch.need('tobias', X, Z),
    d = ch.need('dovie', X, Z);
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  yield dark(0.6);
  ch.aside(true);
  ch.bunkfolk();
  stand(X + 3.6, Z + 0.2, -Q);
  put(a, X + 1.7, Z + 0.4, Q);
  put(v, X + 1.6, Z + 1.5, Q + 0.4);
  put(t, X + 0.4, Z - 1.3, Q);
  put(r, X - 1.2, Z - 0.5, Q - 0.3);
  S([X + 5.0, y + 1.9, Z - 1.6, X, y + 1.15, Z + 0.4, 54], [X + 4.7, y + 1.8, Z - 1.3, X, y + 1.2, Z + 0.4, 46], 7);
  fade(1, 0.9);
  yield 2.4;
  yield speak(a, 'The old man', 'Shut the door, son. You\u2019re letting the smell out.', 2.6);
  face(G.player, 1, 31, 0.92);
  yield 1.2;
  yield mine('There\u2019s a hundred and six on the board outside.', 2);
  face(a, -1, 31, 0.94, 7);
  yield 1.2;
  yield speak(a, 'The old man', 'There\u2019s nineteen of us still wants breakfast. The rest of them are out there on shift. They don\u2019t come off.', 5);
  yield 0.8;
  yield speak(a, 'Ambrose Tull', 'Ambrose Tull. I keep the furnace. Thirty-one years I\u2019ve been hired out to this place, and I never met the man that gets the money.', 5.8);
  face(G.player, -1, 30, 0.9);
  yield mine('Isaiah Freeman. I\u2019m a smith. My boy\u2019s here.', 2.4);
  yield 0.4;
  S([X + 3.0, y + 1.7, Z - 0.6, X + 1.5, y + 1.5, Z + 1.6, 34], [X + 2.8, y + 1.7, Z - 0.3, X + 1.5, y + 1.52, Z + 1.6, 27], 9);
  yield 0.8;
  yield speak(v, 'Viney', 'I knew it. I said to Dovie, that child\u2019s got a daddy. Somebody\u2019s taught him to say thank you to a plate.', 5.2);
  yield speak(v, 'Viney', 'I send it over to the pay office. Bread, no crust, and an egg. It comes back clean, and there\u2019s a number on it. He does it in the grease with his finger.', 6.6);
  yield 0.6;
  yield speak(v, 'Viney', 'It was fifty-eight. Then it was fifty-nine. It goes up one every day.', 3.4);
  face(G.player, 1, 27, 0.84, 9);
  yield 2.8;
  yield mine('He\u2019s telling somebody how long he\u2019s been here.', 2.6);
  yield 0.6;
  face(v, 1, 29, 0.9);
  yield speak(v, 'Viney', 'Well, I\u2019ve been reading it.', 1.8);
  yield 1.2;
  face(a, -1, 31, 0.94);
  yield speak(a, 'Ambrose Tull', 'Pay office is brick. One door, and that\u2019s my own lock on it. They had me make it, and then they had me watch while they broke my second key.', 6.4);
  two(a.pos, G.player.pos, y, -1, 2.2, 42, 34, 8);
  yield speak(a, 'Ambrose Tull', 'It\u2019s eight pins and a false one. You\u2019ll not pick it and you\u2019ll not force it.', 3.8);
  yield 0.5;
  yield mine('Then I\u2019ll make you a third.', 1.8);
  face(a, 1, 29, 0.9, 8);
  yield 1.6;
  yield speak(a, 'Ambrose Tull', 'You\u2019d want the shape of it. Viney\u2019s got wax. There\u2019s a hearth going in the casting house, and nobody to mind you but them.', 5.4);
  yield 0.6;
  face(r, 1, 33, 0.98);
  yield 0.8;
  yield speak(r, 'Royal', 'Ask him what he means to do about Harrow.', 2.4);
  face(G.player, 1, 30, 0.9);
  yield 1;
  yield mine('Who\u2019s Harrow?', 1.1);
  S([X + 3.4, y + 1.8, Z - 1.2, X + 0.8, y + 1.4, Z + 0.4, 50], [X + 3.2, y + 1.75, Z - 1.0, X + 0.8, y + 1.4, Z + 0.4, 44], 7);
  yield 1.8;
  yield speak(t, 'Tobias', 'It\u2019s his name on the pigs.', 1.8);
  yield speak(a, 'Ambrose Tull', 'He was only a man that owned things. Then the doctor told him he could be as strong as us. He had us rivet it on him. Hot.', 6);
  yield 0.8;
  yield speak(d, 'Dovie', 'He never made a sound. He was smiling.', 2.6);
  yield 1.2;
  face(a, -1, 30, 0.9);
  yield speak(a, 'Ambrose Tull', 'He\u2019ll come when that door opens. So you\u2019d best say now what you want done with nineteen people.', 5);
  yield 0.5;
}
export function* chosen(ch: Chapter8, stay: boolean): Scene {
  const { x: X, z: Z } = BUNK,
    y = 0.22,
    a = ch.need('ambrose', X, Z),
    v = ch.need('viney', X, Z),
    t = ch.need('tobias', X, Z),
    d = ch.need('dovie', X, Z);
  if (stay) {
    face(a, -1, 30, 0.9);
    yield speak(a, 'Ambrose Tull', 'Good. I\u2019ve been wanting to let that furnace go on somebody since eighteen and thirty-five.', 4.6);
    face(t, 1, 32, 0.96);
    yield speak(t, 'Tobias', 'I\u2019ll take the hammer.', 1.4);
    yield 0.4;
    face(G.player, 1, 30, 0.9);
    yield mine('You stay back of the posts till I call. All of you.', 2.8);
  } else {
    face(d, 1, 32, 0.96);
    yield speak(d, 'Dovie', 'Now? Out of the gate? Just walking?', 2.4);
    face(G.player, 1, 30, 0.9);
    yield mine('West, off the road, till you smell the river. There\u2019s a lamp on the far side. Somebody there will hold it up for you.', 5.6);
    yield 0.4;
    S([X + 3.0, y + 1.7, Z - 0.6, X + 1.5, y + 1.5, Z + 0.9, 42], [X + 2.8, y + 1.7, Z - 0.3, X + 1.5, y + 1.52, Z + 0.9, 34], 6);
    yield speak(a, 'Ambrose Tull', 'I\u2019m to leave it lit? With nobody by it?', 2.4);
    yield speak(v, 'Viney', 'Ambrose. Put your hat on.', 1.6);
    yield 0.6;
    face(a, 1, 29, 0.9);
    yield speak(a, 'Ambrose Tull', 'The tap\u2019s the clay plug, dead centre. The ring by the big hammer drops it. The ring by the trough lets the water on. Heat him, hit him, wet him. You\u2019re a smith. You know.', 7.4);
  }
  yield* gap();
  ch.aside(false);
  ch.cue = null;
  if (stay) ch.bunkfolk();
  else ch.walkout();
  stand(X + 4.6, Z, Q);
  free(Q);
}
/** a clean plate */
export function* plate(ch: Chapter8): Scene {
  const { x: X, z: Z } = COOK,
    y = 0.24,
    v = ch.need('viney', X, Z);
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  yield dark(0.4);
  ch.aside(true);
  stand(X + 2.4, Z + 1.1, Math.PI + 0.2);
  put(v, X + 1.5, Z - 1.4, 0.2);
  S([X + 4.0, y + 1.8, Z + 1.8, X + 1.8, y + 1.0, Z - 0.3, 46], [X + 3.6, y + 1.75, Z + 1.5, X + 1.8, y + 1.05, Z - 0.3, 38], 6);
  fade(1, 0.5);
  yield 1.4;
  yield speak(v, 'Viney', 'There. That\u2019s this morning\u2019s.', 1.8);
  const q = G.world.ref.plates8;
  S([q.x - 0.62, q.y + 0.72, q.z + 0.16, q.x + 0.05, q.y, q.z - 0.12, 40], [q.x - 0.5, q.y + 0.6, q.z + 0.12, q.x + 0.05, q.y, q.z - 0.12, 30], 6);
  yield 2.8;
  yield mine('Sixty-three.', 1.2);
  yield 1.4;
  face(G.player, 1, 27, 0.85, 8);
  yield 1.6;
  yield mine('He started from the day they took him. Not the day he got here.', 3.4);
  yield 1.2;
  face(v, -1, 29, 0.9);
  yield speak(v, 'Viney', 'Here\u2019s your wax. It\u2019s good tallow, mostly. Press it, don\u2019t rock it.', 3.4);
  yield 0.4;
  yield speak(v, 'Viney', 'And you take this. He\u2019ll be hungry. They always are, after, and nobody ever thinks of it.', 4.2);
  sound.play('cloth', { v: 0.8 });
  yield 0.8;
  face(G.player, -1, 29, 0.88);
  yield 1.2;
  yield mine('No crust.', 1);
  yield 0.8;
  yield* gap();
  ch.aside(false);
  ch.cue = null;
  stand(X + 2.4, Z + 1.1, Q + 0.4);
  free(Q);
}
/** the man who writes it down */
export function* bargain(ch: Chapter8): Scene {
  const { x: X, z: Z } = COUNT,
    y = 0.36,
    cx = X + 0.6,
    w = ch.need('whitmore', X, Z);
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.6);
  ch.clearFoes();
  stand(cx - 1.5, Z, Q);
  put(w, cx + 1.5, Z - 0.1, -Q);
  G.stage.fogNow?.();
  S([X - 4.6, y + 2.75, Z + 2.6, X + 1, y + 1.3, Z - 0.2, 52], [X - 3.6, y + 2.62, Z + 2.0, X + 1, y + 1.35, Z - 0.2, 42], 8);
  fade(1, 0.9);
  yield 2.8;
  yield speak(w, 'The doctor', 'You\u2019ve made a key. In under an hour, from candle wax. Would you hold it up to the light?', 5);
  face(G.player, -1, 30, 0.9);
  yield 1.6;
  yield mine('Where is he?', 1.1);
  face(w, 1, 31, 0.92, 8);
  yield 0.6;
  yield speak(w, 'The doctor', 'Quite well. He has a lamp and a slate. He asked me yesterday what I was for. Nobody has ever asked me that.', 5.8);
  yield speak(w, 'The doctor', 'I\u2019m Elias Whitmore. I\u2019ve written about you for eleven years. I had expected to be more frightened.', 5);
  yield 0.6;
  S([cx - 2.7, y + 1.75, Z + 1.3, cx + 1.4, y + 1.5, Z - 0.1, 36], [cx - 2.5, y + 1.7, Z + 1.1, cx + 1.4, y + 1.52, Z - 0.1, 28], 10);
  yield mine('You had him in a box.', 1.6);
  yield 1.4;
  yield speak(w, 'Dr. Whitmore', 'As far as the river. Yes.', 1.8);
  yield 1;
  yield speak(w, 'Dr. Whitmore', 'Mr. Ashcroft wants the boy because he is young, and could be shaped. I think Mr. Ashcroft is wrong. I think it wants you.', 6.2);
  face(G.player, 1, 29, 0.88);
  yield 1.4;
  face(w, -1, 30, 0.9, 9);
  yield speak(w, 'Dr. Whitmore', 'Every other mind that goes into it comes apart. Yours went in and came out carrying things. You can hear them. You can make them stop.', 6.4);
  yield 0.6;
  yield speak(w, 'Dr. Whitmore', 'So. Go in and stay in. Be the one that does the holding. Tell them all to lie down, if you like. They would do it.', 6);
  yield 0.6;
  yield speak(w, 'Dr. Whitmore', 'And your son walks out of that door this evening with fifty dollars and a letter in my own hand. I keep my word. It\u2019s the only thing I\u2019m vain about.', 7);
  face(G.player, -1, 27, 0.84, 12);
  yield 3.4;
  yield mine('Every one of them. Doing what I say.', 2.4);
  yield 0.8;
  face(w, 1, 29, 0.88);
  yield speak(w, 'Dr. Whitmore', 'You\u2019d be kinder about it than he is.', 2.2);
  yield 1.6;
  face(G.player, 1, 26, 0.82, 12);
  yield 1.8;
  yield mine('That\u2019s what they all say about themselves. The kind ones.', 3.4);
  yield 1.2;
  yield mine('My boy doesn\u2019t need a master with my face on.', 3);
  yield 1.4;
  face(w, -1, 30, 0.9);
  yield 1.2;
  sound.play('paper', { v: 0.7 });
  yield speak(w, 'Dr. Whitmore', '\u201cRefused.\u201d', 1);
  yield 0.5;
  yield speak(w, 'Dr. Whitmore', 'I had a guinea on that. With myself.', 2);
  yield 0.4;
  // he goes to the back, and pulls something
  put(w, X + 4.6, Z + 3.0, Q, 'interact');
  S([X + 1.6, y + 1.7, Z + 1.2, X + 5.4, y + 1.2, Z + 3.2, 44], [X + 1.9, y + 1.7, Z + 1.6, X + 5.4, y + 1.2, Z + 3.2, 36], 5);
  yield 0.9;
  sound.play('bell', { x: X, y: 3, z: Z, v: 1, r: 0.6 });
  G.world.ref.drop8.set(1);
  sound.play('ratchet', { x: X + 5, y: 1, z: Z + 3, v: 0.9 });
  yield 0.8;
  yield speak(w, 'Dr. Whitmore', 'Mr. Harrow will show you out. I\u2019m sorry about it. He isn\u2019t a subtle piece of work.', 4);
  ch.drop('whitmore');
  G.world.ref.drop8.set(0);
  sound.play('irondoor', { x: X + 5, y: 1, z: Z + 3, v: 1 });
  yield 1;
  face(G.player, 1, 30, 0.9);
  yield 0.8;
  yield mine('That gate\u2019s on a chain. The chain goes out through the wall.', 3);
  S([X + 1.4, y + 1.5, Z + 0.4, X + 5.6, y + 1.4, Z + 3.2, 46], [X + 1.6, y + 1.5, Z + 0.7, X + 5.6, y + 2.2, Z + 3.2, 36], 4);
  yield 0.6;
  yield mine('The casting house. It\u2019ll be off the big wheel.', 2.4);
  yield* gap();
  ch.cue = null;
  stand(cx - 1.6, Z, -Q);
  free(-Q);
}
/** his name is on the pigs */
export function* loosed(ch: Chapter8): Scene {
  const b = ch.iron(),
    y = 0.05;
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.4);
  ch.clearFoes();
  ch.shut(true);
  stand(1.2, -0.6, Math.PI);
  b.put(0.2, -22.4, 0, 'w_idle');
  G.stage.fogNow?.();
  S([2.6, 1.9, 1.6, 0.4, 1.3, -8, 50], [2.2, 1.8, 0.8, 0.2, 1.4, -14, 40], 6);
  fade(1, 0.5);
  yield 1.6;
  sound.play('irondoor', { x: 2, y: 1, z: 3, v: 1, r: 0.7 });
  G.cam.shake(0.3);
  yield 1.2;
  yield mine('Harrow.', 1);
  S([-2.0, 0.6, -15.4, 0.1, 1.45, -21.6, 44], [-1.6, 0.65, -16.0, 0.0, 1.55, -20.4, 42], 4);
  b.play('w_walk', { loop: true, rate: 0.7 });
  for (let k = 0; k < 4; k++) {
    sound.play('slam', { x: 0, y: 0, z: -22, v: 0.9, r: 0.9 });
    sound.play('chain', { x: 0, y: 1, z: -22, v: 0.6, r: 0.7 });
    G.cam.shake(0.2);
    b.put(0.2 - k * 0.05, -21.8 + k * 0.62, 0, 'w_walk');
    yield 0.62;
  }
  b.put(0.05, -19.9, 0, 'w_idle');
  yield 0.05;
  const h = b.ch.bonePos('head', new T.Vector3());
  S([h.x + 0.9, h.y - 0.25, h.z + 2.0, h.x, h.y - 0.1, h.z, 40], [h.x + 0.7, h.y - 0.2, h.z + 1.6, h.x, h.y - 0.06, h.z, 30], 5);
  yield 0.8;
  yield speak(null, 'Ephraim Harrow', 'Mine.', 1.4);
  S([2.5, 0.9, -14.9, 0, 1.55, -19.9, 48], [2.1, 0.85, -15.4, 0, 1.6, -19.9, 46], 3);
  b.play('w_roar', { rate: 0.8 });
  b.say('warden_roar', 1, 0.55);
  G.cam.shake(0.9);
  yield 1.8;
  face(G.player, 1, 30, 0.88);
  yield 0.8;
  yield mine('Cold iron. Riveted on hot, and let go cold.', 2.8);
  S([1.8, 1.6, -7.6, 0.4, 0.6, -20, 46], [1.6, 1.5, -8.6, 0.2, 0.5, -23, 34], 5);
  yield 1.4;
  yield mine('Well. I know what to do about that.', 2.2);
  yield 0.4;
}
/** under his own hammer */
export function* undone(ch: Chapter8): Scene {
  const b = ch.iron(),
    V = G.world.ref.helve8,
    X = HELVE.x,
    Z = HELVE.z;
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.35);
  b.active = false;
  b.put(X - 1.5, Z + 0.1, Q, 'w_kneel');
  V.set(1);
  stand(X - 1.9, Z + 1.3, Q + 0.9, 'shove');
  S([X - 4.4, 1.7, Z + 2.9, X - 0.7, 1.1, Z, 50], [X - 3.8, 1.6, Z + 2.5, X - 0.5, 1.1, Z, 44], 4);
  fade(1, 0.3);
  yield 1;
  yield mine('You put your name on everything that ever came out of here.', 3);
  // by the collar, and over the anvil
  const bow = (k: number) => {
    b.ch.g.position.set(X - 1.5 + 0.42 * k, 0.05, Z + 0.1);
    b.ch.g.rotation.set(0.62 * k, Q, 0, 'YXZ');
  };
  pose('shove', { fade: 20 });
  sound.play('chain', { x: X - 1, y: 1.4, z: Z, v: 1 });
  for (let k = 1; k <= 8; k++) {
    bow(k / 8);
    yield 0.05;
  }
  sound.play('slam', { x: X, y: 0.4, z: Z, v: 1 });
  G.cam.shake(0.4);
  yield 0.5;
  stand(V.pull.x - 0.6, V.pull.z + 0.7, Math.PI - 0.5, 'hold_up_k');
  S([X + 2.2, 1.9, Z + 3.6, X + 0.4, 1.3, Z + 0.2, 50], [X + 1.8, 1.8, Z + 3.2, X + 0.3, 1.2, Z + 0.1, 44], 3.4);
  yield 0.9;
  yield speak(null, 'Ephraim Harrow', 'Mine. It\u2019s mine.', 1.4);
  yield 0.4;
  yield mine('Then have it.', 1.1);
  const fx = G.stage.fx,
    drop = (n: number) => {
      sound.play('chain', { x: X, y: 3, z: Z, v: 1, r: 1.3 });
      return () => {
        V.set(0.16 - n * 0.045);
        sound.play('slam', { x: X, y: 0.6, z: Z, v: 1, r: 0.6 });
        sound.play('clang', { x: X, y: 0.8, z: Z, v: 1, r: 0.55 });
        sound.play('bone', { x: X, y: 0.8, z: Z, v: 1, r: 0.6 });
        fx.sparks(X, 0.7, Z, 40, 0, 0.8, 0, 2.2);
        for (let k = 0; k < 5; k++) fx.blood(X - 0.2, 0.75, Z, Math.sin(k * 1.3), Math.cos(k * 1.3), 26, true);
        fx.dust(X, 0.4, Z, 20, 0.3, 1.2);
        G.cam.shake(1.1);
        G.hitstop = 0.14;
      };
    };
  for (let n = 0; n < 3; n++) {
    if (n === 1) S([X - 3.0, 0.75, Z + 2.6, X, 1.0, Z, 44], [X - 2.8, 0.7, Z + 2.4, X, 0.95, Z, 40], 2.4);
    if (n === 2) S([X + 0.6, 3.6, Z + 3.4, X - 0.2, 0.6, Z, 46], [X + 0.5, 3.2, Z + 3.0, X - 0.2, 0.6, Z, 42], 2.4);
    const hit = drop(n);
    for (let k = 0; k < 5; k++) {
      V.set(1 - ((k + 1) / 5) ** 2 * 0.9);
      yield 0.034;
    }
    hit();
    if (n === 0) b.say('warden_hurt', 1, 0.6);
    if (n === 1) b.say('hollow_scream', 1, 0.5);
    yield 0.62;
    if (n < 2)
      for (let k = 0; k < 8; k++) {
        V.set(0.12 + (0.88 * (k + 1)) / 8);
        if (k % 3 === 0) sound.play('wood', { x: X + 3, y: 1.5, z: Z, v: 0.6, r: 0.6 });
        yield 0.05;
      }
  }
  S([X - 5.4, 1.5, Z + 4.4, X - 0.4, 0.8, Z, 48], [X - 6.0, 1.6, Z + 5.0, X - 0.4, 0.9, Z, 46], 5);
  yield 1.8;
  G.world.ref.turn8.on = false;
  sound.play('wood', { x: X + 5, y: 1, z: Z, v: 0.8, r: 0.4 });
  yield 1.4;
  yield dark(1);
  b.end();
  G.boss?.dispose();
  (G as any).boss = null;
  V.set(0.05);
}
/** the shift is over */
export function* over(ch: Chapter8): Scene {
  const a = ch.need('ambrose', -3, -10),
    help = !!ch.flags.hands8,
    y = 0.05;
  ch.cue = 'sorrow';
  ch.shut(false);
  // somebody has set a lantern down on the anvil
  const lit = G.world.lights.add(2.6, 1.9, -8.6, 0xffb070, 13, 9, { prio: 3 });
  G.world.ref.iron8.set(0, 0);
  if (help) {
    const c = ch.need('cyrus', -3, -10),
      t = ch.need('tobias', -3, -10),
      v = ch.need('viney', -3, -10),
      d = ch.need('dovie', -3, -10);
    stand(2.2, -10.4, -Q);
    put(a, 0.1, -10.5, Q);
    put(t, -0.6, -12.2, Q);
    put(c, -0.9, -9.0, Q + 0.3);
    put(v, 0.3, -9.0, Q + 0.6);
    put(d, -1.7, -10.9, Q);
    S([4.6, y + 1.9, -7.6, 0, y + 1.2, -10.6, 52], [4.0, y + 1.8, -8.0, 0, y + 1.2, -10.6, 44], 7);
    fade(1, 1);
    yield 2.6;
    if (ch.flags.burnt8) {
      face(a, 1, 31, 0.94, 7);
      yield speak(a, 'Ambrose Tull', 'It\u2019s only the one arm. I\u2019ve got another. Viney, quit.', 3.2);
    } else {
      face(t, 1, 32, 0.96, 7);
      yield speak(t, 'Tobias', 'I hit him. Did you see that? I hit him with the big one.', 2.8);
    }
    face(G.player, 1, 30, 0.9);
    yield 0.8;
    yield mine('How long till it goes out?', 1.6);
  } else {
    const v = ch.need('viney', -3, -10);
    ch.drop('ambrose');
    stand(2.2, -10.4, -Q);
    put(v, 0.2, -10.4, Q);
    S([4.6, y + 1.9, -7.6, 0, y + 1.2, -10.6, 50], [4.0, y + 1.8, -8.0, 0, y + 1.2, -10.6, 42], 7);
    fade(1, 1);
    yield 2.6;
    face(G.player, 1, 30, 0.9);
    yield mine('I sent you to the river.', 1.6);
    face(v, -1, 30, 0.92);
    yield speak(v, 'Viney', 'And they\u2019re gone to it. Eighteen of them. Ambrose had to be led.', 3.6);
    yield speak(v, 'Viney', 'I\u2019ve cut the crust off that child\u2019s bread five mornings running. I\u2019m going to see his face.', 3.6);
    yield 0.8;
    face(G.player, -1, 29, 0.88);
    yield 1.4;
    yield mine('Then you\u2019ll see it out here. In the air. You wait by the door.', 3);
    yield* gap();
    ch.after();
    ch.cue = null;
    G.world.lights.remove(lit);
    stand(2.0, -8.0, 0.4);
    free(0.4);
    return;
  }
  face(a, -1, 30, 0.9, 9);
  yield 0.6;
  yield speak(a, 'Ambrose Tull', 'If nobody feeds it? Two days. It\u2019s not been out in twenty-two years.', 4);
  yield 1.2;
  yield speak(a, 'Ambrose Tull', 'I\u2019d like to hear that.', 1.8);
  yield 1.6;
  const d = ch.need('dovie', -3, -10);
  face(d, 1, 31, 0.94);
  yield speak(d, 'Dovie', 'They\u2019ve stopped. Out there. All of them. They just put it down and stopped.', 3.8);
  S([0.6, 1.8, -7, -9, 1.0, -11.2, 46], [-1.6, 1.8, -8.4, -11, 1.1, -11.2, 40], 6);
  yield 2.4;
  face(G.player, 1, 29, 0.88);
  yield mine('Sit them down somewhere warm. Say their names to them, if you know them. It helps. I don\u2019t know why.', 5.4);
  yield 1;
  yield speak(a, 'Ambrose Tull', 'And you go and get your boy.', 2);
  yield* gap();
  ch.after();
  ch.cue = null;
  G.world.lights.remove(lit);
  stand(2.0, -8.0, 0.4);
  free(0.4);
}
/** the end of the counting */
export function* samuel(ch: Chapter8): Scene {
  const C = CELL8,
    X = C.x,
    R = G.world.ref.cell8,
    y = R.y,
    E = R.e,
    s = ch.need('samuel', X + 1.9, E + 1.6),
    p = G.player,
    L = G.world.ref.lamps8 as any[];
  bus.emit('objective', '');
  ch.cue = 'none';
  put(s, X + 1.5, E + 2.5, 0, 'stand_k');
  const px = X - 0.1,
    pz = E - 2.6;
  p.act = 'none';
  yield 0.1;
  S([X - 2.2, y + 1.7, pz - 2.6, X + 0.8, y + 1.0, E + 2, 48], [X - 1.8, y + 1.6, pz - 2.0, X + 1.0, y + 1.0, E + 2, 38], 9);
  stand(px, pz, 0.25);
  yield 3.2;
  // he is writing on the wall, and has not heard anything
  sound.play('paper', { x: X + 1.5, y: 1, z: E + 2.5, v: 0.25, r: 1.6 });
  S([X + 0.4, y + 1.35, E + 0.9, X + 1.5, y + 1.0, E + 2.5, 36], [X + 0.5, y + 1.3, E + 1.1, X + 1.5, y + 1.02, E + 2.5, 28], 9);
  yield 2.4;
  yield speak(s, 'Samuel', '\u2026four hundred and sixty-six. Four hundred and sixty-seven.', 4);
  yield 1.4;
  face(G.player, 1, 28, 0.86, 9);
  yield 2.6;
  yield mine('You always did go too long on the one.', 2.8);
  yield 1.6;
  S([X + 0.2, y + 1.3, E + 0.7, X + 1.5, y + 1.05, E + 2.5, 34], [X + 0.4, y + 1.25, E + 1.0, X + 1.5, y + 1.08, E + 2.5, 24], 8);
  yield 1.8;
  s.yaw = Y(X + 1.5, E + 2.5, px, pz);
  s.put(X + 1.5, E + 2.5, s.yaw);
  s.play('stand_k', true);
  yield 2.2;
  yield speak(s, 'Samuel', 'Daddy?', 1.4);
  yield 1.4;
  face(G.player, -1, 27, 0.82, 9);
  yield 2.2;
  yield mine('I\u2019m here. I\u2019m right here. Come round to the gate.', 3);
  // from the far end, one after another
  const out = (k: number) => {
    const l = L[k];
    l.s.on = false;
    l.m.visible = false;
    if (l.halo) l.halo.m.visible = false;
    sound.play('dry', { x: X, y: 2, z: C.z - C.hz + 2 + k * 3.7, v: 0.9, r: 0.5 });
    sound.play('heart', { v: 0.9 });
  };
  S([px + 0.7, y + 1.7, pz + 1.4, X, y + 1.8, C.z - C.hz, 44], [px + 0.6, y + 1.7, pz + 1.2, X, y + 1.8, C.z - C.hz, 40], 6);
  yield 1.2;
  out(0);
  yield 0.9;
  out(1);
  yield 0.75;
  face(G.player, 1, 28, 0.86);
  out(2);
  yield 0.7;
  yield mine('Samuel. Come here to me. Quick, now.', 1.9);
  out(3);
  S([X + 0.2, y + 1.5, E + 0.2, X + 1.5, y + 1.0, E + 2.5, 40], [X + 0.4, y + 1.4, E + 0.5, X + 1.5, y + 1.05, E + 2.5, 30], 9);
  yield 0.6;
  out(4);
  yield 0.9;
  yield speak(s, 'Samuel', 'It said you\u2019d come if I kept counting.', 2.6);
  out(5);
  yield 1.6;
  out(6);
  ch.gone8 = true;
  sound.play('choir', { v: 1, r: 0.6 });
  yield 1.8;
  // only his eyes
  ch.eyes8(s, true);
  const h = s.ch.bonePos('head', new T.Vector3());
  S([h.x - 0.55, h.y + 0.02, h.z - 1.0, h.x, h.y - 0.02, h.z, 34], [h.x - 0.4, h.y, h.z - 0.75, h.x, h.y - 0.02, h.z, 26], 8);
  yield 2;
  s.talk(3);
  yield speak(null, 'The Root', 'We have been waiting for you.', 3.4);
  yield 1.6;
  fade(0, 0.05);
  sound.play('slam', { v: 1, r: 0.5 });
  yield 3;
  ch.eyes8(s, false);
}
