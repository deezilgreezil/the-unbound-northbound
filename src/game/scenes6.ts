import { G, later } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Scene } from './cinematic';
import type { Chapter6 } from './chapter6';
import type { Npc } from '../actors/npc';
import type { Shepherd } from '../actors/shepherd';
import { face, fade, mine, pose, speak, two } from './scenes';
/** Scenes for Chapter Six, The Congregation. */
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
function* gap(): Scene {
  yield dark(0.6);
  later(() => fade(1, 0.8), 120);
}
/** on the ridge, with the wheel marks going down in front of them */
export function* ridge(ch: Chapter6): Scene {
  const { x, z } = G.world.ref.start,
    m = ch.need('moses', x, z),
    s = ch.need('sarah', x, z);
  fade(0, 0);
  bus.emit('objective', '');
  ch.cue = 'dread';
  bus.emit('lines', [
    'Ruth took the twenty-nine on by the river.',
    'The long boxes had gone another way. Isaiah, Sarah and Moses followed the wheels for nine nights.',
  ]);
  stand(x, z, Math.PI);
  put(s, x + 1.0, z - 0.3, Math.PI + 0.15);
  put(m, x - 1.3, z - 0.5, Math.PI - 0.2);
  const y = H(x, z);
  yield 6.4;
  bus.emit('lines', null);
  yield 0.5;
  bus.emit('card', { a: 'Chapter Six', b: 'The Congregation' });
  S([x + 2.6, y + 2.4, z + 5.4, 0, H(0, 0) + 4, -4, 42], [x + 1.4, y + 2.2, z + 3.4, 0, H(0, 0) + 4, -10, 27], 9);
  fade(1, 2.2);
  yield 6;
  yield speak(m, 'Moses', 'That\u2019s singing.', 1.4);
  face(s, 1, 32, 0.95);
  yield 1;
  yield speak(s, 'Sarah', 'Listen to it, though.', 1.6);
  face(G.player, -1, 31, 0.92);
  yield 2;
  yield mine('What am I listening for?', 1.5);
  face(s, 1, 29, 0.88);
  yield speak(s, 'Sarah', 'Sixty people. And nobody\u2019s stopped to breathe.', 2.8);
  yield 1.6;
  two(m.pos, G.player.pos, y, -1, 2.5, 42, 36, 7);
  yield speak(m, 'Moses', 'White folks\u2019 church, white folks\u2019 corn. We go round.', 2.8);
  yield mine('The wheels don\u2019t go round.', 1.7);
  yield 0.8;
  face(m, 1, 31, 0.92);
  yield speak(
    m,
    'Moses',
    'Then Ruth\u2019s paper had better be good. You\u2019re a smith looking for a week\u2019s work. That\u2019s your wife. I\u2019m her daddy, and I\u2019m simple.',
    6,
  );
  face(s, -1, 31, 0.92);
  yield speak(s, 'Sarah', 'You\u2019ll manage it.', 1.4);
  face(m, 1, 29, 0.88);
  yield 1.8;
  yield speak(m, 'Moses', 'That tune. I know that tune from somewhere.', 2.8);
  yield* gap();
  ch.cue = null;
  ch.party('ridge6');
  free(Math.PI);
}
/** people who have been expecting them */
export function* welcome(ch: Chapter6): Scene {
  const X = 0,
    Z = 22,
    y = H(X, Z),
    b = ch.need('amiel', X, Z),
    p = ch.need('prudence', X, Z),
    m = ch.need('moses', X, Z),
    s = ch.need('sarah', X, Z);
  bus.emit('objective', '');
  ch.cue = 'dread';
  yield dark();
  stand(X, Z, Math.PI);
  put(s, X + 1.0, Z + 0.4, Math.PI);
  put(m, X - 1.1, Z + 0.7, Math.PI);
  put(b, X - 0.5, Z - 2.5, 0);
  put(p, X + 0.5, Z - 2.5, 0);
  S([X + 2.4, y + 1.7, Z + 2.6, X, y + 1.3, Z - 2.2, 46], [X + 2.0, y + 1.65, Z + 2.2, X, y + 1.35, Z - 2.3, 40], 6);
  fade(1, 0.6);
  yield 1.4;
  yield speak(b, 'Brother Amiel', 'You\u2019ve come a long way', 1.3);
  yield speak(p, 'Sister Prudence', 'and you\u2019ll be tired.', 1.2);
  face(b, 1, 33, 0.95);
  yield speak(b, 'Brother Amiel', 'There\u2019s a house', 1);
  face(p, -1, 33, 0.95);
  yield speak(p, 'Sister Prudence', 'with the fire lit.', 1.2);
  face(G.player, 1, 31, 0.92);
  yield 1;
  yield mine('We\u2019ve got a paper, sir. Ma\u2019am. We\u2019re hired.', 2.2);
  S([X + 0.0, y + 1.6, Z - 0.6, X, y + 1.56, Z - 2.5, 34], [X, y + 1.6, Z - 0.85, X, y + 1.56, Z - 2.5, 30], 5);
  yield 0.9;
  ch.who6.prudence?.talk(2);
  yield speak(b, 'Both of them', 'Nobody needs a paper here, Isaiah.', 2.2);
  face(G.player, -1, 27, 0.84);
  yield 2.4;
  yield mine('I didn\u2019t say my name.', 1.6);
  face(p, -1, 29, 0.88);
  yield speak(p, 'Sister Prudence', 'Didn\u2019t you?', 1.1);
  yield 1.2;
  face(m, 1, 32, 0.95);
  yield speak(m, 'Moses', 'Who\u2019s in charge of this place?', 1.6);
  face(b, 1, 31, 0.92);
  yield speak(b, 'Brother Amiel', 'Nobody\u2019s in charge.', 1.2);
  yield speak(p, 'Sister Prudence', 'The Reverend speaks at dusk.', 1.6);
  yield speak(b, 'Brother Amiel', 'You\u2019ll hear the bell.', 1.4);
  S([X + 3.4, y + 2.0, Z + 1.6, X, y + 1.2, Z - 6, 46], [X + 3.0, y + 1.9, Z + 1.2, X, y + 1.2, Z - 7, 42], 6);
  const Y = Math.PI;
  put(b, X - 0.5, Z - 2.5, Y);
  put(p, X + 0.5, Z - 2.5, Y);
  b.walk(X - 0.5, Z - 9);
  p.walk(X + 0.5, Z - 9);
  yield 3;
  face(s, 1, 30, 0.9);
  yield speak(s, 'Sarah', 'They each took my hand when they turned round. I felt for it. Two people, and one pulse.', 4.4);
  yield* gap();
  ch.cue = null;
  ch.party('accord');
  free(Math.PI);
}
/** where the wheels stop */
export function* hear(ch: Chapter6): Scene {
  const B = G.world.ref.bulk,
    m = ch.need('moses', B.x, B.z),
    s = ch.need('sarah', B.x, B.z),
    y = H(B.x, B.z);
  bus.emit('objective', '');
  yield dark();
  stand(B.x, B.z - 0.5, 0, 'kneel_talk');
  put(s, B.x + 1.5, B.z - 1.1, -0.6);
  put(m, B.x - 1.7, B.z - 1.2, 0.7);
  S(
    [B.x + 2.2, y + 1.3, B.z - 2.6, B.x, y + 0.9, B.z - 0.4, 44],
    [B.x + 1.6, y + 1.2, B.z - 2.2, B.x, y + 0.9, B.z - 0.4, 34],
    7,
  );
  fade(1, 0.6);
  yield 1.4;
  yield speak(m, 'Moses', 'Six went down here. You can see where they set each one to get a better hold.', 3.6);
  yield mine('It\u2019s bolted from under.', 1.6);
  face(G.player, 1, 30, 0.9);
  yield 1.2;
  sound.play('heart', { v: 1 });
  G.sense.k = 0.5;
  yield 1.1;
  sound.play('choir', { v: 0.8 });
  sound.play('heart', { v: 1 });
  G.sense.root = 40;
  face(G.player, -1, 26, 0.8, 7);
  yield 1.4;
  yield speak(null, 'Somebody', 'it\u2019s dark but somebody\u2019s got my hand', 2.4);
  yield speak(null, 'Somebody', 'I was at the wash. I had one sleeve on the line', 2.6);
  yield speak(null, 'Somebody', 'don\u2019t let go the tune', 1.8);
  yield 0.8;
  face(s, 1, 29, 0.86);
  yield speak(s, 'Sarah', 'Isaiah. Isaiah, look at me. What\u2019s your name?', 2.6);
  face(G.player, 1, 28, 0.86);
  yield 1.8;
  yield mine('\u2026Isaiah.', 1.2);
  yield mine('There\u2019s people under there. I can hear them. I can hear what they\u2019re thinking.', 3.4);
  face(s, 1, 27, 0.84);
  yield 1.2;
  yield speak(s, 'Sarah', 'And what\u2019s it hear?', 1.5);
  yield 1.6;
  G.sense.root = 20;
  yield* gap();
  free(0);
}
/** a sermon */
export function* sermon(ch: Chapter6): Scene {
  const C = G.world.ref.church,
    at = C.at,
    y = C.y,
    v = ch.need('voss', C.x, C.z - 6);
  bus.emit('objective', '');
  yield dark(0.9);
  ch.hour('dusk');
  G.stage.fogNow?.();
  ch.pews();
  G.world.ref.hatch.set(0);
  for (const d of C.doors) G.world.setDoor(d, false, true);
  const a = at(0.62, 3.95),
    m = ch.need('moses', a.x, a.z),
    s = ch.need('sarah', a.x, a.z);
  stand(C.x + 1.9, C.z + 3.2, Math.PI, 'sit');
  G.player.pos.y = y + 0.02;
  G.player.place();
  put(s, C.x + 2.8, C.z + 3.2, Math.PI, 'sit');
  put(m, C.x + 3.7, C.z + 3.2, Math.PI, 'sit');
  put(v, C.x + 0.9, C.z - 5.4, 0.1);
  ch.cue = 'none';
  ch.sing = 0.5;
  S([C.x, y + 2.3, C.z + 8.6, C.x, y + 1.4, C.z - 5, 48], [C.x, y + 1.9, C.z + 5.4, C.x + 0.4, y + 1.5, C.z - 5.4, 38], 10);
  fade(1, 1.4);
  yield 4.4;
  // he lifts one finger, and it stops in the middle of a word
  v.play('n_beckon', false, { next: 'stand' });
  yield 0.9;
  ch.sing = 0;
  yield 2;
  face(v, 1, 36, 1.1, 8);
  yield speak(v, 'Reverend Voss', 'I was thirty years a preacher. I used to tell people that death had lost its sting.', 4.4);
  yield speak(v, 'Reverend Voss', 'And then I would go out in the rain and bury their children.', 3.2);
  yield 1;
  face(v, -1, 31, 0.95, 8);
  yield speak(
    v,
    'Reverend Voss',
    'Three of mine went in one week. I said the words over them. There was nobody at the other end of the words.',
    5.4,
  );
  yield 1.4;
  S(
    [C.x + 4.4, y + 1.9, C.z - 4, C.x - 0.6, y + 0.9, C.z + 2, 50],
    [C.x + 4.2, y + 1.8, C.z - 3.4, C.x - 0.6, y + 0.9, C.z + 2.2, 44],
    7,
  );
  yield speak(v, 'Reverend Voss', 'Nobody has died in Good Accord since a year ago spring. Not one. Look at them.', 4);
  yield 0.8;
  face(m, 1, 32, 0.95);
  yield speak(m, 'Moses', 'There\u2019s two dozen graves out back.', 1.8);
  face(v, 1, 31, 0.95);
  yield speak(
    v,
    'Reverend Voss',
    'Those are what we put down. Every one of us dug his own, and laid in it whatever he had no more use for. A name, mostly.',
    5.8,
  );
  face(G.player, 1, 30, 0.9);
  yield 1.2;
  yield mine('And the ones that came in the long boxes? They dig theirs?', 2.8);
  // all of them turn round
  sound.play('cloth', { v: 0.9 });
  ch.turnPews(true);
  S([C.x - 0.5, y + 2.3, C.z - 5.9, C.x, y + 0.9, C.z + 2, 58], [C.x - 0.5, y + 2.15, C.z - 5.2, C.x, y + 0.9, C.z + 2, 52], 5);
  yield 2.6;
  face(v, -1, 29, 0.9);
  yield speak(v, 'Reverend Voss', 'They were weeping when they came. They aren\u2019t weeping now.', 3);
  face(m, 1, 29, 0.88);
  yield speak(m, 'Moses', 'That ain\u2019t what he asked you.', 1.6);
  yield 1.4;
  face(v, 1, 27, 0.86, 9);
  yield speak(
    v,
    'Reverend Voss',
    'You hear them, Isaiah. I saw it on you when you came in at that door. You\u2019ve been shut up alone in there since you were born, and now there\u2019s a light under the door.',
    7,
  );
  yield speak(v, 'Reverend Voss', 'Come out. Nobody will ever own you again. There won\u2019t be any you to own.', 4.4);
  face(G.player, -1, 27, 0.84);
  yield 2.2;
  yield mine('I\u2019ve been told I was nobody before.', 2.4);
  yield 1.2;
  yield mine('They wanted something off me too.', 2);
  face(v, 1, 30, 0.94);
  yield 1.4;
  yield speak(v, 'Reverend Voss', 'Sleep on it. There\u2019s a house. We don\u2019t lock doors.', 3);
  yield 0.4;
  ch.sing = 0.5;
  yield dark(1.4);
  ch.noPews();
  ch.drop('voss');
  yield 1.2;
}
/** they are all out on the grass */
export function* awake(ch: Chapter6): Scene {
  const g = G.world.ref.guest,
    s = ch.need('sarah', g.x, g.z),
    m = ch.need('moses', g.x, g.z),
    y = H(g.x, g.z);
  ch.hour('night');
  G.stage.fogNow?.();
  ch.sleepers();
  bus.emit('lines', ['Nobody locked the door.']);
  stand(g.x, g.z + 0.3, -Q);
  put(s, g.x + 0.4, g.z - 0.9, -Q);
  put(m, g.x + 0.9, g.z + 1.1, -Q);
  yield 3;
  bus.emit('lines', null);
  S([g.x + 0.6, y + 2.5, g.z + 5.2, -1, y + 0.9, 18, 46], [g.x - 0.4, y + 2.3, g.z + 3.4, -1, y + 0.7, 10, 30], 9);
  fade(1, 1.6);
  yield 2.6;
  yield speak(s, 'Sarah', 'They got up about midnight. All at once, like one man sitting up. They went out and stood there.', 5);
  face(G.player, 1, 31, 0.92);
  yield mine('They\u2019re asleep.', 1.3);
  face(s, 1, 29, 0.88);
  yield speak(
    s,
    'Sarah',
    'They\u2019re singing asleep. I\u2019ve been counting it. It goes so long, and then it stops, and when it stops they\u2019re listening.',
    5.6,
  );
  yield speak(
    s,
    'Sarah',
    'A dog walked across just now while they sang, and nobody minded him. Then it stopped, and he scratched his ear.',
    5,
  );
  yield 1.4;
  yield mine('What did they do?', 1.2);
  yield speak(s, 'Sarah', 'So when it stops, you stop. Don\u2019t so much as swallow.', 3);
  face(m, 1, 31, 0.92);
  yield speak(m, 'Moses', 'That cellar\u2019s got to have a way in from the top. He never took his hand off that pulpit.', 4.2);
  yield speak(m, 'Moses', 'I\u2019ll go round by the trees and meet you inside.', 2.4);
  face(s, -1, 30, 0.9);
  yield speak(s, 'Sarah', 'I\u2019ll be at this window with the lamp. If it goes out, you run.', 3);
  yield* gap();
  ch.drop('moses');
  put(s, g.x + 0.2, g.z - 0.9, -Q);
  free(-Q);
}
/** under the pulpit */
export function* below(ch: Chapter6): Scene {
  const T = G.world.ref.hatch,
    m = ch.need('moses', T.x, T.z),
    y = G.world.ref.church.y + 0.26;
  bus.emit('objective', '');
  yield dark(0.4);
  ch.noSleepers();
  T.set(2);
  stand(T.x - 0.5, T.z + 1.2, Math.PI);
  put(m, T.x + 1.1, T.z + 0.9, Math.PI + 0.5);
  S([T.x + 1.9, y + 1.8, T.z + 3.2, T.x, y + 0.7, T.z, 46], [T.x + 1.5, y + 1.7, T.z + 2.7, T.x, y + 0.5, T.z, 38], 6);
  fade(1, 0.5);
  yield 1.4;
  yield mine('It\u2019s warm.', 1.1);
  face(m, 1, 30, 0.9);
  yield 1.2;
  yield speak(
    m,
    'Moses',
    'It\u2019s louder. You hear it? It isn\u2019t them up here that\u2019s singing. They\u2019re only following.',
    4.6,
  );
  yield 1;
  face(G.player, -1, 29, 0.88);
  yield mine('You said you knew that tune.', 1.8);
  face(m, 1, 27, 0.84);
  yield 2;
  yield speak(m, 'Moses', 'Hold the lamp for me.', 1.5);
  yield dark(1);
}
/** the first of them */
export function* abigail(ch: Chapter6): Scene {
  const A = G.world.ref.under.abby,
    a = ch.need('abigail', A.x, A.z),
    m = ch.need('moses', A.x, A.z),
    y = 0;
  bus.emit('objective', '');
  ch.cue = 'none';
  yield dark(0.7);
  ch.hush();
  ch.abby();
  G.sense.toggle(false);
  stand(-1.0, -154.2, Math.PI);
  put(m, 0.5, -153.6, Math.PI);
  S([0, y + 2.4, -152.6, 0, y + 1.6, -163, 52], [0, y + 1.9, -155.6, 0, y + 1.45, -163, 34], 11);
  ch.sing = 0.4;
  fade(1, 1.6);
  yield 5.4;
  face(G.player, 1, 31, 0.92);
  yield mine('Moses. Hold on. Let me go first.', 2.2);
  yield 0.6;
  // he does not hold on
  S([2.6, y + 1.6, -157.6, 0.4, y + 1.35, -156, 44], [2.2, y + 1.6, -159.4, 0.3, y + 1.35, -159, 36], 6);
  m.play('stand', true);
  m.walk(0.15, A.z + 1.9);
  yield 4.6;
  put(m, 0.15, A.z + 1.75, Math.PI);
  face(m, 1, 28, 0.86, 7);
  yield 2.6;
  yield speak(m, 'Moses', 'That\u2019s her mother\u2019s song.', 2);
  yield 2.4;
  face(a, -1, 30, 0.92, 9);
  ch.sing = 0.15;
  yield 2.2;
  a.ch.morph('blink', 0);
  yield 1.6;
  ch.sing = 0;
  yield 1.4;
  yield speak(a, 'Abigail', 'Daddy?', 1.4);
  yield 1.8;
  face(m, 1, 26, 0.8, 8);
  yield speak(m, 'Moses', 'I\u2019m here. I\u2019m here, baby.', 2.4);
  yield 1;
  face(a, 1, 27, 0.84, 7);
  yield speak(a, 'Abigail', 'Is it Tuesday?', 1.6);
  ch.cue = 'sorrow';
  face(m, -1, 25, 0.78, 9);
  yield 3.8;
  yield speak(m, 'Moses', 'Yes. It\u2019s Tuesday.', 2);
  yield 1.8;
  face(a, 1, 27, 0.84, 8);
  yield speak(a, 'Abigail', 'I waited by the crib. I had my bundle.', 2.8);
  yield speak(m, 'Moses', 'I know you did.', 1.3);
  yield 1.4;
  yield speak(
    a,
    'Abigail',
    'There\u2019s so many in here, Daddy. They\u2019re so frightened. I sing to them so they\u2019ll be still, and now it\u2019s got the song, and it doesn\u2019t need me to.',
    7,
  );
  S([1.5, y + 1.65, A.z + 2.3, 0, y + 1.4, A.z + 0.5, 40], [1.2, y + 1.6, A.z + 2.0, 0, y + 1.4, A.z + 0.5, 34], 7);
  yield speak(m, 'Moses', 'We\u2019re going to get you out of that. Isaiah\u2019s got a good knife.', 3);
  yield speak(a, 'Abigail', 'I can\u2019t come out. I\u2019m in the wall.', 2.4);
  yield 1.8;
  face(a, -1, 25, 0.8, 9);
  yield speak(
    a,
    'Abigail',
    'It took Mama\u2019s face on Sunday. I had it, and then I didn\u2019t. I\u2019ve still got yours.',
    4.6,
  );
  yield 1.2;
  yield speak(a, 'Abigail', 'All of it goes through me. If you stop me, it stops. Do it while I know who you are.', 4.6);
  face(m, 1, 25, 0.78, 8);
  yield 3.2;
  yield speak(m, 'Moses', 'No.', 1);
  yield 1.6;
  yield speak(m, 'Moses', 'No, now. I came to carry you home.', 2.4);
  yield speak(a, 'Abigail', 'Please, Daddy.', 1.4);
  yield 2.6;
  // Isaiah puts himself between them, as gently as that can be done
  stand(-0.75, A.z + 1.55, Math.PI - 0.6);
  two(G.player.pos, m.pos, y, 1, 1.75, 38, 32, 9);
  yield 1.4;
  yield mine('Moses. Go and stand in the passage. I\u2019ll do it. You don\u2019t have to have done it.', 4.6);
  face(m, -1, 26, 0.8, 8);
  yield 3.4;
  yield speak(m, 'Moses', 'I was the first one ever held her. The midwife was late.', 3.4);
  yield 2;
  yield speak(m, 'Moses', 'Give me the knife.', 1.6);
  yield 1.4;
}
/** what is left to do, and where Isaiah stands while it is done */
export function* tuesday(ch: Chapter6, stay: boolean): Scene {
  const A = G.world.ref.under.abby,
    a = ch.need('abigail', A.x, A.z),
    m = ch.need('moses', A.x, A.z),
    y = 0;
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  a.ch.morph('blink', 0);
  put(m, 0.0, A.z + 1.05, Math.PI);
  if (stay) stand(0.75, A.z + 1.75, Math.PI + 0.35);
  else stand(0, -149.6, 0);
  S([-1.7, y + 1.55, A.z + 2.2, 0, y + 1.38, A.z + 0.5, 38], [-1.4, y + 1.5, A.z + 1.9, 0, y + 1.38, A.z + 0.5, 31], 10);
  yield 1.6;
  if (stay) yield mine('I\u2019m right here.', 1.3);
  yield speak(m, 'Moses', 'Look. I brought your coat. It was always going to be a mite big.', 3.6);
  sound.play('cloth', { v: 0.8 });
  yield 2.2;
  face(a, 1, 26, 0.82, 9);
  yield speak(a, 'Abigail', 'It smells of you.', 1.6);
  yield 1.4;
  yield speak(a, 'Abigail', 'Tell me the road.', 1.6);
  face(m, 1, 25, 0.78, 14);
  yield 1.6;
  yield speak(m, 'Moses', 'We go out behind the crib. The dog knows you, he won\u2019t say anything.', 4);
  if (!stay) S([0.9, y + 1.55, -150.9, 0, y + 1.4, -149.6, 40], [0.7, y + 1.5, -150.7, 0, y + 1.42, -149.6, 32], 16);
  else S([2.4, y + 2.1, A.z + 3.6, 0, y + 1.2, A.z + 0.6, 40], [3.2, y + 2.5, A.z + 5.2, 0, y + 1.2, A.z + 0.6, 40], 18);
  yield speak(
    m,
    'Moses',
    'It\u2019s cold, so you do that top button. There\u2019s a creek. Take your shoes off, and give me your hand.',
    5.4,
  );
  yield speak(m, 'Moses', 'Now you look up. See the dipper? Come down off the end of it. That\u2019s right.', 4.8);
  yield speak(a, 'Abigail', 'I see it.', 1.3);
  yield 1;
  yield speak(m, 'Moses', 'Well, then. That\u2019s where we\u2019re going.', 2.8);
  fade(0, 1.8);
  yield 2.6;
  ch.cue = 'none';
  yield 2.8;
  // somewhere above, all of them stop at once
  sound.play('gasp', { v: 0.9 });
  yield 0.25;
  sound.play('gasp', { v: 0.6, r: 1.15 });
  sound.play('gasp', { v: 0.6, r: 0.85 });
  yield 2.6;
  ch.release6();
  a.ch.morph('blink', 1);
  put(m, 0.3, A.z + 1.0, Math.PI, 'n_grief');
  stand(-0.9, A.z + 3.2, Math.PI);
  S([3.6, y + 2.2, -156.4, -0.4, y + 1.0, -162, 46], [3.0, y + 2.1, -157.0, -0.4, y + 1.0, -162, 42], 10);
  fade(1, 2.4);
  yield 4.4;
  yield speak(null, 'A woman', 'Where is this? Whose hands are these? Are these mine?', 3);
  yield mine('They\u2019re yours. Sit still a minute. They\u2019re yours.', 2.8);
  yield 1.2;
  face(m, 1, 28, 0.86, 7);
  yield 2.4;
  yield speak(m, 'Moses', 'Go on up, Isaiah. He\u2019ll have felt that.', 2.8);
  yield speak(m, 'Moses', 'I\u2019ve got to do her buttons.', 2);
  yield dark(1.4);
}
/** a man who has just been left alone in his own head, and will not have it */
export function* flockstand(ch: Chapter6): Scene {
  const X = 0,
    Z = -4,
    y = H(X, Z),
    v = ch.need('voss', X, Z);
  bus.emit('objective', '');
  ch.cue = 'dread';
  for (const n of ['moses', 'sarah', 'abigail']) ch.drop(n);
  ch.hour('night');
  G.stage.fogNow?.();
  const F = ch.dazed();
  stand(X, -13.6, 0);
  put(v, X, Z + 1.5, Math.PI, 'n_hurt');
  yield 0.4;
  S([X - 3.4, y + 2.5, -15.2, X, y + 1.0, Z + 3, 52], [X - 2.4, y + 2.1, -14.2, X, y + 1.1, Z + 2, 42], 8);
  fade(1, 1);
  yield 1.6;
  yield speak(F[0], 'Sister Prudence', 'What did I do with it? I had a name. I put it somewhere.', 3.6);
  face(v, 1, 32, 0.95, 7);
  yield speak(v, 'Reverend Voss', 'It\u2019s quiet. Why is it so quiet?', 2.4);
  put(v, X, Z + 1.5, Math.PI);
  yield 1;
  yield speak(v, 'Reverend Voss', 'She was the stillness in them. Six years. What have you done?', 3.6);
  face(G.player, -1, 30, 0.9);
  yield mine('Her daddy came for her.', 1.8);
  face(v, -1, 28, 0.88, 8);
  yield 1.8;
  yield speak(v, 'Reverend Voss', 'Then I\u2019ll hold them. I will. I\u2019ll hold every one of them myself.', 4);
  sound.play('choir', { v: 1 });
  G.cam.shake(0.4);
  ch.taken();
  S([X + 4.6, y + 3.4, -12.4, X, y + 0.8, Z + 3, 54], [X + 4.2, y + 3.0, -12.0, X, y + 0.8, Z + 3, 50], 4);
  yield 2.8;
  face(v, 1, 25, 0.82, 5);
  yield speak(v, 'All of them', 'There\u2019s a place empty, Isaiah. It\u2019s just your size.', 3.4);
  yield dark(0.4);
  ch.noDazed();
  ch.drop('voss');
}
/** the shepherd without a flock */
export function* fold(ch: Chapter6): Scene {
  const b = G.boss as any as Shepherd,
    x = 0,
    z = -3,
    y = H(x, z);
  bus.emit('objective', '');
  ch.cue = 'none';
  G.sense.toggle(false);
  yield dark(0.5);
  b.put(x, z, 0);
  b.bare();
  b.act = 'spent';
  b.active = false;
  b.staff.visible = false;
  b.play('n_hurt', { loop: true, fade: 30, rate: 0.3 });
  stand(x, z + 2.5, Math.PI);
  S([x + 4.0, y + 1.7, z + 2.6, x, y + 1.25, z + 0.9, 52], [x + 3.4, y + 1.6, z + 2.3, x, y + 1.25, z + 0.9, 46], 7);
  fade(1, 0.7);
  yield 2;
  const V = { ch: b.ch, yaw: b.yaw };
  yield speak(null, 'Reverend Voss', 'I can\u2019t hear them.', 1.6);
  face(V, 1, 34, 1.05, 7);
  yield speak(null, 'Reverend Voss', 'I can\u2019t hear anybody. Is this\u2026 is this all there is? In here?', 4);
  face(G.player, -1, 30, 0.9);
  yield 1.4;
  yield mine('That\u2019s just you.', 1.4);
  face(V, -1, 32, 1, 6);
  yield 0.8;
  yield speak(null, 'Reverend Voss', 'How do you stand it?', 1.6);
  face(G.player, 1, 28, 0.86);
  yield 2.2;
  yield mine('I had people to get home to.', 2);
  yield 1.2;
  // he would sooner have anybody than nobody
  sound.play('hollow_scream', { x, y: y + 1, z, v: 1, r: 0.7 });
  b.play('x_pounce', { fade: 26, rate: 1.1 });
  G.cam.shake(0.5);
  S([x - 2.6, y + 1.2, z + 1.8, x, y + 1.2, z + 1.4, 50], [x - 2.4, y + 1.1, z + 1.7, x, y + 1.0, z + 1.4, 46], 1.4);
  pose('heavy', { fade: 30, rate: 1.15 });
  yield 0.62;
  const h = b.ch.bonePos('head'),
    fx = G.stage.fx;
  sound.play('hit', { x: h.x, y: h.y, z: h.z, v: 1, r: 0.7 });
  sound.play('bone', { x: h.x, y: h.y, z: h.z, v: 1 });
  sound.play('slam', { x: h.x, y: h.y, z: h.z, v: 0.9 });
  for (let k = 0; k < 5; k++) fx.blood(h.x, h.y, h.z, Math.sin(k * 1.3), Math.cos(k * 1.3), 24, true);
  G.cam.shake(1);
  G.hitstop = 0.18;
  b.play('death', { fade: 30, rate: 1.3 });
  yield 0.9;
  for (let k = 0; k < 7; k++) {
    fx.embers(x, y + 0.4, z, 0.5);
    fx.dust(x, y + 0.2, z, 6, 0.3, 0.7);
    yield 0.12;
  }
  yield 1.4;
  stand(x, z + 1.7, Math.PI);
  sound.play('paper', { v: 0.9 });
  S([x + 1.6, y + 1.7, z + 3.4, x, y + 1.1, z + 1.5, 42], [x + 1.4, y + 1.6, z + 3.1, x, y + 1.15, z + 1.5, 36], 5);
  yield 2.2;
  yield mine('It\u2019s got my name on it.', 1.8);
  yield 1;
  yield dark(1.6);
  G.boss?.dispose();
  (G as any).boss = null;
}
/** morning, on the ridge */
export function* oak(ch: Chapter6): Scene {
  const x = -9.0,
    z = 70.4,
    m = ch.need('moses', x, z),
    s = ch.need('sarah', x, z),
    y = H(x, z);
  ch.clearFoes();
  ch.hour('morning');
  G.stage.fogNow?.();
  ch.diggers();
  ch.board(true);
  ch.cue = 'sorrow';
  stand(x + 1.5, z + 0.6, -2.4);
  put(m, x, z, Math.PI, 'kneel_loop');
  put(s, x + 2.4, z + 1.5, -2.3);
  bus.emit('lines', ['There was frost in the morning. Moses dug it himself, and would not be helped.']);
  yield 4.6;
  bus.emit('lines', null);
  S([x - 2.6, y + 1.5, z - 5.2, x + 0.7, y + 0.8, z, 48], [x - 1.9, y + 1.4, z - 4.5, x + 0.7, y + 0.85, z, 40], 10);
  fade(1, 2.2);
  yield 4.6;
  put(m, x, z, Math.PI);
  yield 1.1;
  face(m, 1, 30, 0.95, 8);
  yield speak(m, 'Moses', 'She\u2019d have been twenty-six in March.', 2.6);
  yield 2.6;
  face(G.player, 1, 30, 0.92);
  if (ch.flags.abby) {
    yield 1.4;
    face(m, -1, 29, 0.92, 8);
    yield speak(m, 'Moses', 'You stood there. I felt you stand there. I\u2019ll not forget it.', 4);
  } else {
    yield 1.4;
    face(m, -1, 29, 0.92, 8);
    yield speak(m, 'Moses', 'You shut the door on us. That was right. I\u2019ll not forget it.', 4);
  }
  yield 1.6;
  S([x + 4.2, y + 2.4, z + 2.6, 0, H(0, 0) + 2, 0, 40], [x + 3.8, y + 2.6, z + 1.6, 0, H(0, 0) + 2, -10, 28], 9);
  yield 1.8;
  yield speak(s, 'Sarah', 'They\u2019re all out in that graveyard with their hands. They\u2019re digging for their names.', 4);
  yield 1.8;
  face(s, 1, 30, 0.9);
  yield speak(s, 'Sarah', 'What does it say?', 1.3);
  sound.play('paper', { v: 0.8 });
  face(G.player, -1, 29, 0.88, 9);
  yield 1.8;
  yield mine('He knows we\u2019re coming. He\u2019s got Samuel with him, at the big place. The one it all goes to.', 4.4);
  yield 1.2;
  yield mine('He says he\u2019s given him iron. Says he\u2019s making a key.', 3);
  face(s, 1, 27, 0.84, 6);
  yield 2.2;
  yield speak(s, 'Sarah', 'What else?', 1.2);
  yield 1.4;
  S([x + 3.0, y + 1.5, z + 3.2, x + 1.7, y + 1.35, z + 0.8, 40], [x + 2.8, y + 1.5, z + 2.9, x + 1.7, y + 1.4, z + 0.8, 33], 8);
  yield 1.2;
  yield* gap2();
  bus.emit('lines', ['\u201cYour son is not our prisoner, Mr. Freeman.', 'He is our future.\u201d']);
  yield 6.4;
  bus.emit('lines', null);
  yield 0.8;
}
function* gap2(): Scene {
  fade(0, 1.6);
  yield 1.9;
}
