import { G, later } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Scene } from './cinematic';
import type { Chapter3 } from './chapter3';
import type { Npc } from '../actors/npc';
import { yawOf } from '../core/math';
import { face, fade, mine, pose, speak, sub, two } from './scenes';
/** Scenes for Chapter Three, Follow the North Star. */
const S = (a: number[], b: number[] | null, t: number, ease = true) => G.cine.shot(a, b, t, ease);
const put = (n: Npc | undefined | null, x: number, z: number, yaw: number, clip = 'stand') => {
  if (!n) return;
  n.stay();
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
const H = (x: number, z: number) => G.world.H(x, z);
const to = (a: { x: number; z: number }, b: { x: number; z: number }) => yawOf(b.x - a.x, b.z - a.z);
/** six days up the road, and the last of the meal gone two days back */
export function* hungryRoad(ch: Chapter3): Scene {
  const m = ch.mate!,
    { dinah: d, amos: a, esther: e } = ch.folk;
  fade(0, 0);
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  bus.emit('lines', [
    'They found the rail line. The shed beside it was empty, and somebody had swept it.',
    'So they went on north, into Mississippi. The meal ran out on the fourth night.',
  ]);
  const L = G.world.ref.layup,
    y = L.y;
  stand(-1.1, 110.6, to({ x: -1.1, z: 110.6 }, { x: -1.6, z: 113.2 }), 'sit');
  put(m, 0.7, 112.2, to({ x: 0.7, z: 112.2 }, { x: -1.6, z: 113.2 }), 'sit');
  put(d, -3.3, 113.6, 1.7, 'crouch');
  put(a, -2.5, 115.0, 2.3, 'sit');
  put(e, 0.1, 115.1, -2.4, 'crouch');
  yield 6.2;
  bus.emit('lines', null);
  yield 0.5;
  bus.emit('card', { a: 'Chapter Three', b: 'Follow the North Star' });
  S([3.6, y + 0.9, 108.6, -1.2, y + 0.75, 112.8, 48], [2.2, y + 1.15, 109.2, -1.2, y + 0.8, 112.8, 42], 7);
  fade(1, 1.8);
  yield 4.4;
  yield speak(a, 'Amos', 'I keep smelling biscuits.', 2);
  face(d!, 1, 36, 1);
  yield speak(d, 'Dinah', 'That\u2019s your foot, Amos.', 2.2);
  yield 0.9;
  face(e!, 1, 35, 1);
  yield speak(e, 'Esther', 'It\u2019s gone hot to the ankle. He can walk on it tonight. I won\u2019t say tomorrow.', 4.4);
  face(G.player, -1, 33, 0.95);
  yield mine('How many balls have I got, Moses.', 2);
  face(m, 1, 34, 0.95);
  yield speak(
    m,
    'Moses',
    'Less than you had. And we can\u2019t shoot our supper anyhow. Not with every catcher in the county sleeping light.',
    5.6,
  );
  two(G.player.pos, m.pos, y, 1, 2.6, 40, 36, 7, 1.1);
  yield speak(
    m,
    'Moses',
    'There\u2019s persimmons off to the west, sweet since the frost. Somebody\u2019s been setting snares east of the road. Find what you can and catch me up at the bend.',
    7.2,
  );
  yield mine('And after that?', 1.3);
  face(m, -1, 32, 0.92);
  yield speak(
    m,
    'Moses',
    'After that I\u2019ll show you how to find a house nobody\u2019s ever going to tell you the way to.',
    4.6,
  );
  put(d, -3.3, 113.6, 1.7, 'crouch');
  for (const n of [d, a, e]) if (n) n.mode = 'act';
  m.follow();
  stand(0.2, 109.6, Math.PI);
  free(Math.PI);
  ch.cue = null;
}
/** eaten standing up, and three lessons */
export function* shared(ch: Chapter3): Scene {
  const m = ch.mate!,
    p = G.player,
    x = -0.6,
    z = 87.4,
    y = H(x, z);
  ch.cue = 'north';
  bus.emit('objective', '');
  stand(x, z, Math.PI * 0.5);
  put(m, x + 1.35, z - 0.3, -Math.PI * 0.5);
  two(p.pos, m.pos, y, 1, 2.6, 42, 37, 9);
  yield 1.2;
  yield speak(m, 'Moses', 'Half for us. The rest goes back with my whistle. Dinah will see they get it down slow.', 4.6);
  sound.play('owl', { x: 0, y: 4, z: 90, v: 0.6 });
  yield 0.7;
  face(m, 1, 33, 0.95);
  yield speak(
    m,
    'Moses',
    'Now listen. There\u2019s no railroad. You know that? No line, no map. There\u2019s a person, and that person knows one more person. That\u2019s all it is.',
    7,
  );
  face(p, -1, 34, 0.95);
  yield mine('So if one of them gets caught.', 2);
  face(m, 1, 30, 0.9);
  yield speak(m, 'Moses', 'Then they can only sell the one they know.', 3);
  yield 0.6;
  yield speak(
    m,
    'Moses',
    'Lady who keeps this next house, I never met. I got three things to find her by. Learn them, in case I ain\u2019t with you.',
    6,
  );
  S([x - 2.6, y + 0.5, z + 2.2, x + 0.6, y + 2.0, z - 1.2, 50], [x - 2.4, y + 0.4, z + 2.0, x + 0.6, y + 3.2, z - 2.2, 54], 7);
  yield speak(m, 'Moses', 'One. Where three roads lie, take the star\u2019s.', 3);
  yield speak(m, 'Moses', 'Two. Go by the pine that lightning opened and couldn\u2019t kill.', 3.6);
  yield speak(m, 'Moses', 'Three. Keep the branch on your left hand till it quits talking. Then knock.', 4.2);
  face(p, 1, 32, 0.92);
  yield mine('Star. Pine. Water.', 1.8);
  yield speak(m, 'Moses', 'There you go. You\u2019re a railroad.', 2.6);
  m.follow();
  free(Math.PI);
  ch.cue = null;
}
/** what is behind a door like that is mostly people holding their breath */
export function* inside(ch: Chapter3): Scene {
  const L = G.world.ref.lodge,
    m = ch.mate!,
    p = G.player,
    c = ch.crew,
    { dinah: d, amos: a, esther: e } = ch.folk;
  bus.emit('objective', '');
  fade(0, 0.5);
  yield 0.7;
  L.fire.set(true);
  L.lt.on = true;
  ch.cue = 'sanctuary';
  G.world.setDoor(L.front, false, true);
  const at = (x: number, z: number) => L.at(x, z) as { x: number; y: number; z: number };
  const P = at(-0.2, 1.4),
    M = at(1.1, 1.7),
    He = at(-2.5, -0.5),
    Ru = at(2.1, -1.0),
    Ca = at(-0.4, -2.9);
  stand(P.x, P.z, Math.PI);
  put(m, M.x, M.z, Math.PI);
  put(c.hester, He.x, He.z, to(He, P));
  put(c.ruby, Ru.x, Ru.z, to(Ru, P));
  put(c.caleb, Ca.x, Ca.z, to(Ca, P));
  const Di = at(3.5, 0.3),
    Am = at(1.5, 2.75),
    Es = at(0.8, 2.2);
  put(d, Di.x, Di.z, -2.2);
  put(a, Am.x, Am.z, -1.6, 'sit');
  put(e, Es.x, Es.z, 0.9, 'crouch');
  const y = L.y,
    q = (x: number, h: number, z: number) => {
      const o = at(x, z);
      return [o.x, y + h, o.z];
    };
  S([...q(2.9, 1.9, 2.9), ...q(-1.2, 1.1, -0.9), 58], [...q(2.4, 1.7, 2.6), ...q(-1.2, 1.15, -0.9), 52], 8);
  fade(1, 1.4);
  yield 3;
  yield speak(c.hester, 'Hester', 'The branch quit three weeks ago. You\u2019re late.', 2.8);
  face(m, 1, 34, 1);
  yield speak(m, 'Moses', 'We came the long way. I\u2019ve got five, and one of them\u2019s feverish in the foot.', 4);
  face(c.hester!, 1, 34, 0.95);
  yield speak(
    c.hester,
    'Hester',
    'I\u2019ve got eleven, out of three families, and one ham bone that\u2019s been in that pot since Sunday. Sit down.',
    5.4,
  );
  two(p.pos, c.ruby!.pos, y, 1, 2.6, 46, 42, 6);
  yield speak(
    c.ruby,
    'Ruby',
    'My husband\u2019s people are behind that blanket with the little ones. They don\u2019t come out for strangers. It isn\u2019t rude. It\u2019s practice.',
    6.2,
  );
  face(p, -1, 33, 0.95);
  yield mine('How long you been here?', 1.6);
  face(c.ruby!, 1, 34, 0.95);
  yield speak(c.ruby, 'Ruby', 'Long enough that I know which board talks.', 2.8);
  yield 0.6;
  S([...q(-2.2, 1.55, 0.9), ...q(-0.4, 1.35, -2.9), 40], [...q(-1.9, 1.5, 0.3), ...q(-0.4, 1.4, -2.9), 32], 4.4);
  yield 1.1;
  yield speak(c.caleb, 'Caleb', 'I can get you out of here.', 2);
  face(c.caleb!, 1, 33, 0.95);
  yield speak(
    c.caleb,
    'Caleb',
    'There\u2019s an old trace runs up behind the ridge. No patrol on it. I\u2019ve walked it four times. I could have all of you in Tennessee inside a week.',
    6.8,
  );
  face(m, -1, 33, 0.95);
  yield speak(m, 'Moses', 'Who walked it with you?', 1.8);
  face(c.caleb!, -1, 30, 0.9);
  yield 0.9;
  yield speak(c.caleb, 'Caleb', 'Nobody. Just me.', 1.8);
  face(m, 1, 31, 0.92);
  yield 0.8;
  yield speak(m, 'Moses', 'Four times. And came back.', 2.2);
  face(c.caleb!, 1, 30, 0.88);
  yield speak(c.caleb, 'Caleb', 'Somebody has to.', 1.8);
  yield 0.8;
  face(c.hester!, -1, 34, 0.95);
  yield speak(
    c.hester,
    'Hester',
    'It\u2019ll keep till dark tomorrow. Eat. Then sleep, all of you, before you fall in my fire.',
    4.6,
  );
  put(c.caleb, at(3.0, -3.0).x, at(3.0, -3.0).z, 0.2);
  put(m, at(-3.6, 1.9).x, at(-3.6, 1.9).z, 2.4, 'sit');
  put(d, Di.x, Di.z, -2.2);
  for (const n of [c.hester, c.ruby, c.caleb, d, a, e, m]) if (n) n.mode = 'act';
  free(Math.PI);
  ch.cue = null;
}
/** the board by the back door talks */
export function* wakes(ch: Chapter3): Scene {
  const L = G.world.ref.lodge,
    p = G.player,
    c = ch.crew,
    m = ch.mate!,
    at = (x: number, z: number) => L.at(x, z);
  bus.emit('objective', '');
  ch.cue = 'none';
  fade(0, 1);
  yield 1.4;
  L.fire.set(true);
  L.lt.on = false;
  // everybody who can be asleep is
  const bed = (w: any, x: number, z: number, yaw: number, clip: string) => w && put(w, at(x, z).x, at(x, z).z, yaw, clip);
  bed(c.hester, -2.9, -2.2, -0.9, 'sit');
  bed(c.ruby, 3.9, 1.75, 1.9, 'crouch');
  bed(ch.folk.dinah, 0.6, 3.1, 0.4, 'crouch');
  const P = at(-2.1, 2.7),
    y = L.y;
  stand(P.x, P.z, Math.PI * 0.75, 'sit');
  put(m, at(-3.6, 1.9).x, at(-3.6, 1.9).z, 2.4, 'sit');
  const C = at(3.0, -2.9);
  put(c.caleb, C.x, C.z, Math.PI);
  bus.emit('card', { a: 'Some hour before day', b: '' });
  S([P.x + 1.5, y + 0.7, P.z - 1.5, P.x, y + 0.85, P.z, 36], [P.x + 1.3, y + 0.72, P.z - 1.4, P.x, y + 0.88, P.z, 32], 5);
  fade(1, 1.4);
  yield 2.6;
  sound.play('wood', { x: C.x, y: y, z: C.z, v: 0.3, r: 0.7 });
  yield 0.9;
  // the back door, and somebody going out of it who does not want to be heard
  S(
    [at(-0.4, 1.6).x, y + 1.35, at(0, 1.6).z, C.x, y + 1.2, C.z - 0.8, 42],
    [at(-0.4, 1.6).x, y + 1.35, at(0, 1.4).z, C.x, y + 1.2, C.z - 0.8, 34],
    4,
  );
  G.world.setDoor(L.back, true);
  sound.play('door_open', { x: C.x, y, z: C.z, v: 0.4 });
  yield 0.9;
  c.caleb!.walk(C.x, C.z - 3.6, false);
  yield 2.2;
  face(p, 1, 33, 0.95);
  yield mine('Which board talks.', 1.8);
  yield 0.5;
  stand(at(1.2, -1.2).x, at(1.2, -1.2).z, Math.PI);
  free(Math.PI);
  ch.cue = null;
}
/** a lantern set down on a stump, and a price */
export function* stump(ch: Chapter3): Scene {
  const M = G.world.ref.meet,
    p = G.player,
    c = ch.crew.caleb!,
    y = H(M.x, M.z);
  bus.emit('objective', '');
  ch.cue = 'dread';
  const w = ch.crowe(M.x + 0.9, M.z - 1.0);
  put(c, M.x - 0.2, M.z + 1.0, 2.8);
  put(w, M.x + 0.9, M.z - 1.0, to({ x: M.x + 0.9, z: M.z - 1.0 }, { x: M.x - 0.2, z: M.z + 1.0 }), 'long_idle');
  stand(M.x + 4.9, M.z + 4.6, to({ x: M.x + 4.9, z: M.z + 4.6 }, M), 'crouch');
  // through the grass, past his shoulder
  S(
    [M.x + 6.0, y + 1.35, M.z + 5.6, M.x + 0.3, y + 1.0, M.z, 40],
    [M.x + 5.6, y + 1.3, M.z + 5.1, M.x + 0.3, y + 1.05, M.z, 32],
    6,
  );
  yield 1.2;
  yield speak(w, 'A man\u2019s voice', 'Say it plainer, son. I\u2019ve got a bad ear.', 2.8);
  yield speak(c, 'Caleb', 'Sixteen. There\u2019s sixteen, with the ones that came tonight.', 3.2);
  face(w, 1, 34, 1);
  yield speak(w, 'Gideon Crowe', 'And the smith?', 1.6);
  face(c, -1, 32, 0.95);
  yield 0.8;
  yield speak(c, 'Caleb', '\u2026He\u2019s one of them.', 1.8);
  ch.name('crowe');
  face(w, -1, 31, 0.95);
  yield speak(
    w,
    'Gideon Crowe',
    'Well now. There\u2019s a doctor will pay more for that one than I\u2019ve cleared in nine years of walking after people.',
    5.6,
  );
  S(
    [M.x - 2.6, y + 1.45, M.z + 0.6, M.x + 0.5, y + 1.3, M.z - 0.3, 42],
    [M.x - 2.3, y + 1.4, M.z + 0.4, M.x + 0.5, y + 1.32, M.z - 0.3, 37],
    7,
  );
  yield speak(
    w,
    'Gideon Crowe',
    'Tomorrow dark you walk them up the trace like I told you. All of them. I\u2019ll have iron laid by then.',
    5,
  );
  yield speak(c, 'Caleb', 'And Lettie comes home. You said.', 2.4);
  face(w, 1, 29, 0.9);
  yield speak(
    w,
    'Gideon Crowe',
    'I said. Or there\u2019s a trader up from Natchez on Thursday buying girls of twelve. You pick, Caleb. I\u2019m only a man with a wagon.',
    6.6,
  );
  face(c, 1, 29, 0.88);
  yield 2.2;
  w.walk(M.x + 9, M.z - 13, false);
  w.idle = 'long_idle';
  S(
    [M.x - 1.2, y + 1.6, M.z + 2.6, M.x + 3.4, y + 1.2, M.z - 4.5, 44],
    [M.x - 1.2, y + 1.6, M.z + 2.6, M.x + 4.6, y + 1.2, M.z - 7, 38],
    4,
  );
  yield 3.4;
  // and then the brush behind him moves
  ch.noCrowe();
  stand(M.x + 1.5, M.z + 1.9, to({ x: M.x + 1.5, z: M.z + 1.9 }, { x: M.x - 0.2, z: M.z + 0.8 }));
  put(c, M.x - 0.2, M.z + 0.8, 2.6);
  ch.cue = 'sorrow';
  sound.play('rustle', { x: M.x + 2, y: 1, z: M.z + 2, v: 1 });
  S(
    [M.x - 2.0, y + 1.5, M.z - 1.0, M.x + 0.5, y + 1.35, M.z + 1.3, 40],
    [M.x - 1.8, y + 1.5, M.z - 0.8, M.x + 0.5, y + 1.38, M.z + 1.3, 36],
    3,
  );
  yield 0.8;
  c.yaw = to(c.pos, p.pos);
  yield 0.8;
  yield speak(c, 'Caleb', 'I was only\u2026 there\u2019s a spring down here. I was only getting water.', 3.6);
  face(p, -1, 31, 0.92);
  yield mine('Where\u2019s your bucket?', 1.8);
  face(c, 1, 31, 0.92);
  yield 1.8;
  S(
    [M.x + 1.0, y + 1.0, M.z + 3.2, M.x - 0.1, y + 1.0, M.z + 0.8, 40],
    [M.x + 0.8, y + 0.95, M.z + 2.8, M.x - 0.1, y + 0.95, M.z + 0.8, 34],
    9,
  );
  c.play('n_grief', true, { fade: 4 });
  yield speak(
    c,
    'Caleb',
    'He\u2019s got my sister. He took her off the road in September. She\u2019s twelve. She\u2019s twelve, and every time I think I\u2019ll tell somebody, I hear him say Natchez.',
    8,
  );
  face(p, 1, 31, 0.92);
  p.ch.morph('strain', 0.5);
  yield 1.4;
  yield mine('There\u2019s eleven people in that house washed your cup.', 3.4);
  c.play('stand', true, { fade: 4 });
  face(c, -1, 29, 0.88);
  yield speak(c, 'Caleb', 'I know it.', 1.4);
  yield speak(c, 'Caleb', 'Do it, if you\u2019re going to. I won\u2019t holler.', 2.8);
  face(p, -1, 28, 0.86);
  yield 2.4;
  p.ch.morph('strain', 0);
  yield mine('What\u2019s her name?', 1.6);
  face(c, 1, 29, 0.88);
  yield speak(c, 'Caleb', 'Lettie.', 1.4);
  two(p.pos, c.pos, y, 1, 2.5, 40, 35, 7);
  yield mine(
    'A man\u2019s got my wife, and he\u2019s got my boy. I know what I\u2019d do if he asked me. I lie there nights knowing it.',
    6.2,
  );
  yield mine('So we\u2019re going to go and get her.', 2.4);
  face(c, 1, 31, 0.92);
  yield speak(c, 'Caleb', 'He\u2019s got four men and two dogs up there.', 2.4);
  face(p, 1, 31, 0.92);
  yield mine('Then he\u2019s short.', 1.6);
  put(c, c.pos.x, c.pos.z, c.yaw);
  free(to(p.pos, c.pos));
}
/** everybody who could be told has been told */
export function* ridge(ch: Chapter3): Scene {
  const m = ch.mate!,
    c = ch.crew.caleb!,
    p = G.player;
  const x = -16,
    z = -61,
    y = H(x, z);
  fade(0, 0.6);
  yield 0.8;
  stand(x, z, 2.2);
  put(m, x + 1.4, z - 0.6, -1.2);
  put(c, x + 0.7, z - 1.8, -0.4);
  S([x - 1.9, y + 1.6, z + 1.9, x + 0.7, y + 1.3, z - 0.8, 48], [x - 1.7, y + 1.6, z + 1.7, x + 0.7, y + 1.32, z - 0.8, 43], 6);
  fade(1, 0.8);
  ch.cue = 'none';
  yield 1;
  yield speak(
    m,
    'Moses',
    'Hester\u2019s got them up and dressed. If we ain\u2019t back by light, she takes the branch down and scatters.',
    5,
  );
  face(m, 1, 32, 0.95);
  yield speak(m, 'Moses', 'Boy.', 1);
  face(c, -1, 32, 0.95);
  yield 0.8;
  yield speak(m, 'Moses', 'I\u2019d have been one day late with you, too, if he hadn\u2019t woke up.', 3.8);
  if (ch.flags.caleb === 'beside') {
    two(p.pos, c.pos, y, -1, 2.5, 40, 36, 4);
    yield mine('He\u2019s with me.', 1.4);
    yield speak(
      c,
      'Caleb',
      'The dogs know me. I\u2019ve been feeding them. They won\u2019t open their mouths if I go first.',
      4.4,
    );
  } else {
    two(p.pos, c.pos, y, -1, 2.5, 40, 36, 4);
    yield mine('He walks in front.', 1.6);
    yield speak(c, 'Caleb', 'I know where he laid the iron. I carried it for him. You step where I step.', 4.4);
  }
  m.follow();
  c.follow();
  free(2.2);
  ch.cue = null;
}
/** the lock is off, and nobody inside believes it */
export function* lettie(ch: Chapter3): Scene {
  const Q = G.world.ref.pen_girl,
    c = ch.crew.caleb!,
    l = ch.crew.lettie!,
    p = G.player,
    y = Q.y;
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  const f = Q.at(0.1, 2.0),
    i = Q.at(0, 1.15),
    s = Q.at(1.5, 2.3);
  stand(s.x, s.z, to(s, i));
  put(l, i.x, i.z, to(i, f), 'stand_k');
  put(c, f.x, f.z, to(f, i));
  const w = Q.at(-2.2, 2.6);
  S([w.x, y + 1.35, w.z, i.x, y + 1.0, i.z, 44], [Q.at(-1.9, 2.4).x, y + 1.25, Q.at(-1.9, 2.4).z, i.x, y + 1.05, i.z, 36], 6);
  yield 1.4;
  yield speak(l, 'Lettie', 'Did he let me go?', 1.8);
  c.play('kneel_talk', true, { fade: 4 });
  yield 0.9;
  yield speak(c, 'Caleb', 'No. No, he didn\u2019t.', 1.8);
  face(l, 1, 32, 0.9);
  yield speak(l, 'Lettie', 'Then we ought to be quick.', 1.9);
  yield 0.5;
  face(p, -1, 33, 0.95);
  yield 1.2;
  yield mine('She\u2019s got more sense than the pair of us.', 2.4);
  l.follow();
  c.follow();
  free(to(p.pos, G.world.ref.pen_men.at(0, 2)));
  ch.cue = null;
}
/** a clearing with five trees in it, and a man who chose it */
export function* huntsman(ch: Chapter3): Scene {
  const Hn = G.world.ref.hunt,
    St = G.world.ref.stand,
    p = G.player,
    b = ch.hunter(),
    y = Hn.y;
  bus.emit('objective', '');
  ch.cue = 'none';
  stand(0, Hn.z + 11.5, Math.PI, 'o_guard');
  b.put(St.x, St.z + 0.3, St.top, 0);
  b.ch.an.set('both', 'long_idle');
  const t = [St.x, St.top + 1.45, St.z + 0.3];
  // an iron tire, hit once with a ramrod
  const g = G.world.ref.gongs[2];
  sound.play('bell', { x: g.x, y: 1.6, z: g.z, v: 0.9, r: 1.5, wet: 0.6 });
  g.swing = 1;
  S([g.x + 1.7, y + 1.5, g.z + 2.1, g.x, y + 1.5, g.z, 44], [g.x + 1.5, y + 1.5, g.z + 2.3, g.x, y + 1.5, g.z, 40], 2.2);
  yield 2;
  S([1.2, y + 0.7, Hn.z + 13.6, 0, y + 2.6, St.z, 44], [0.9, y + 0.8, Hn.z + 13.0, 0, y + 2.9, St.z, 36], 5);
  yield 1;
  yield sub('Gideon Crowe', 'That\u2019s far enough, smith.', 2);
  S(
    [t[0] + 2.4, t[1] + 0.1, t[2] + 3.4, t[0], t[1] - 0.1, t[2], 40],
    [t[0] + 2.0, t[1] + 0.05, t[2] + 2.8, t[0], t[1] - 0.05, t[2], 33],
    7,
  );
  yield speak(
    null,
    'Gideon Crowe',
    'You know how a man gets a name for this work? He isn\u2019t cruel. Cruel\u2019s for overseers. He stands where they\u2019ve got to come, and he waits.',
    7.6,
  );
  face(p, 1, 33, 0.95);
  yield mine('I came. You going to talk?', 2);
  S([t[0] - 1.4, t[1] + 0.05, t[2] + 1.6, t[0], t[1], t[2], 34], [t[0] - 1.2, t[1] + 0.03, t[2] + 1.4, t[0], t[1], t[2], 30], 5);
  yield speak(
    null,
    'Gideon Crowe',
    'Man offered me a thousand dollars for you breathing. Didn\u2019t say a word about your knees.',
    4.4,
  );
  sound.play('cock', { x: t[0], y: t[1], z: t[2], v: 1 });
  G.world.ref.ring(true);
  yield 0.7;
  free(Math.PI);
}
/** it was given to him by a gentleman, in a box lined with velvet */
export function* needle(ch: Chapter3): Scene {
  const b = G.boss as any,
    p = G.player,
    Hn = G.world.ref.hunt;
  bus.emit('objective', '');
  ch.cue = 'dread';
  fade(0, 0.35);
  yield 0.45;
  p.end();
  const x = Hn.x,
    z = Hn.z + 1.5,
    y = G.world.floorAt(x, z);
  stand(x + 0.4, z + 4.2, Math.PI);
  b.put(x, z, y, 0.1);
  if (b.gun) b.gun.visible = false;
  b.act = 'spent';
  b.ch.an.set('both', 'x_inject', { loop: false, restart: true, fade: 99 });
  S([x + 1.3, y + 1.0, z + 1.9, x, y + 0.95, z, 42], [x + 1.0, y + 1.0, z + 1.5, x, y + 1.02, z, 34], 3.4);
  fade(1, 0.35);
  yield 0.5;
  yield sub('Gideon Crowe', 'He said it would let me hear you anywhere.', 2.1);
  yield 0.1;
  // in at the neck
  sound.play('flesh', { x, y: 1.2, z, v: 0.7 });
  G.cam.shake(0.2);
  yield 0.4;
  S([x - 0.9, y + 0.8, z + 1.9, x, y + 1.05, z, 40], [x - 0.7, y + 0.7, z + 1.5, x, y + 1.05, z, 30], 2.8);
  for (let i = 0; i < 9; i++) {
    sound.play('bone', { x, y: 1, z, v: 0.7, r: 0.7 + i * 0.05 });
    if (i % 3 === 0) sound.play('ov_hurt', { x, y: 1.2, z, v: 1, r: 1 - i * 0.05 });
    G.stage.fx.blood(x, y + 1.3, z, 0, 0.4, 5 + i, i > 3);
    yield 0.2;
  }
  // and what gets up is not listening to anybody
  G.cam.shake(0.6);
  bus.emit('fade', { to: 0, d: 0.05 });
  yield 0.12;
  b.change();
  b.active = false;
  b.put(x, z, y, 0.1);
  b.ch.an.set('both', 'x_howl', { loop: false, restart: true, fade: 99, t: 0.3 });
  S([x + 1.7, y + 0.5, z + 2.7, x, y + 1.35, z, 50], [x + 1.5, y + 0.45, z + 2.3, x, y + 1.5, z, 44], 3);
  fade(1, 0.2);
  yield 0.35;
  sound.play('dog_howl', { x, y: 2, z, v: 1, r: 0.6 });
  sound.play('warden_roar', { x, y: 2, z, v: 1, r: 1.3 });
  G.cam.shake(0.7);
  yield 1.5;
  b.ch.an.set('both', 'x_sniff', { loop: false, restart: true, fade: 6 });
  S([x + 1.1, y + 1.9, z + 3.0, x, y + 1.75, z + 0.2, 40], [x + 0.9, y + 1.85, z + 2.6, x, y + 1.8, z + 0.2, 34], 2.6);
  yield 0.5;
  yield sub('Moses', 'Isaiah! It can\u2019t see you! Look at its eyes!', 2.6);
  stand(0.6, Hn.z + 9.5, Math.PI, 'o_guard');
  free(Math.PI);
}
/** what was in his coat */
export function* papers(ch: Chapter3): Scene {
  const p = G.player,
    m = ch.mate!,
    b = G.boss as any,
    c = ch.crew;
  bus.emit('objective', '');
  ch.cue = 'none';
  yield 1.4;
  fade(0, 0.9);
  yield 1.1;
  const x = b?.pos.x ?? 0,
    z = b?.pos.z ?? -124,
    y = H(x, z);
  // stand clear of him, on whichever side is open
  const s = x > 0 ? -1 : 1,
    px = x + s * 1.9,
    pz = z + 0.5;
  stand(px, pz, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  put(m, px + s * 1.5, pz + 0.7, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  put(c.gabriel, px + s * 3.0, pz + 1.7, s > 0 ? -1.8 : 1.8);
  put(c.ned, px + s * 3.2, pz - 0.4, s > 0 ? -1.4 : 1.4);
  put(c.caleb, px + s * 2.4, pz + 3.0, s > 0 ? -2.2 : 2.2);
  put(c.lettie, px + s * 3.2, pz + 3.1, s > 0 ? -2.0 : 2.0, 'stand_k');
  ch.cue = 'sorrow';
  S(
    [px - s * 0.4, y + 1.55, pz + 3.4, px + s * 0.8, y + 1.25, pz + 0.2, 50],
    [px - s * 0.2, y + 1.5, pz + 2.9, px + s * 0.8, y + 1.3, pz + 0.2, 44],
    6,
  );
  fade(1, 1.1);
  yield 1.6;
  yield speak(c.ned, 'Ned', 'Nine years I been hearing that iron. It\u2019s quiet, ain\u2019t it.', 3.6);
  face(c.gabriel!, 1, 34, 0.95);
  yield speak(
    c.gabriel,
    'Gabriel',
    'There\u2019s a paper in his coat. I can\u2019t read it, but I know that seal. It was on the wagon.',
    4.6,
  );
  sound.play('paper', { v: 1 });
  face(p, 1, 32, 0.92);
  yield 1.2;
  yield mine('It\u2019s a schedule. Wagons, and trains. Days.', 2.8);
  yield mine('Providence. Providence, at Corinth. Providence, at Grand Junction. Providence\u2026', 4.4);
  face(m, -1, 32, 0.92);
  yield speak(m, 'Moses', 'How many of them are there?', 1.8);
  face(p, -1, 29, 0.88);
  yield 1;
  yield mine('It ain\u2019t a place. It\u2019s a thing they\u2019re doing.', 3);
  p.ch.morph('strain', 0.5);
  yield 1;
  yield mine('Samuel Freeman. Nine years. North by rail, to Tennessee.', 3.4);
  yield mine('Sarah Freeman. Held, Grand Junction. Same line.', 3.2);
  face(m, 1, 30, 0.9);
  yield speak(m, 'Moses', 'Then it\u2019s one road. For both of them.', 2.6);
  p.ch.morph('strain', 0);
  ch.doc0('schedule', 'A schedule of conveyance');
  yield 0.4;
  fade(0, 1.2);
  yield 1.4;
}
/** the last hill in Mississippi */
export function* hilltop(ch: Chapter3): Scene {
  const Q = G.world.ref.hill,
    p = G.player,
    m = ch.mate!,
    c = ch.crew,
    { dinah: d, amos: a, esther: e } = ch.folk,
    { x, z } = Q,
    y = H(x, z);
  bus.emit('objective', '');
  ch.cue = 'freedom';
  G.stage.setHour('dusk');
  G.stage.lift = 3.1;
  stand(x - 0.4, z - 1.0, Math.PI);
  // families stand together, and look at each other as much as at the hill
  put(m, x + 1.3, z - 0.5, Math.PI * 0.94);
  put(c.caleb, x - 2.4, z + 0.5, Math.PI * 0.82);
  put(c.lettie, x - 1.95, z + 0.05, Math.PI * 1.12, 'stand_k');
  put(c.hester, x + 2.7, z + 0.6, Math.PI * 1.2, 'talk');
  put(c.ruby, x + 3.15, z + 0.0, Math.PI * 0.9, 'crouch');
  put(c.gabriel, x - 4.1, z + 1.9, Math.PI * 0.8);
  put(c.ned, x - 3.6, z + 2.7, Math.PI * 1.1, 'sit');
  put(d, x + 1.0, z + 2.3, Math.PI * 1.25);
  put(a, x + 0.55, z + 1.75, Math.PI * 0.9, 'sit');
  put(e, x + 4.4, z + 2.4, Math.PI * 1.08);
  bus.emit('card', { a: 'The last hill in Mississippi', b: 'Sunup' });
  S([x + 4.8, y + 0.8, z - 6.6, x - 0.2, y + 1.3, z + 0.6, 46], [x + 3.4, y + 1.3, z - 6.2, x - 0.2, y + 1.3, z + 0.6, 42], 9);
  fade(1, 2);
  yield 4.6;
  yield speak(c.hester, 'Hester', 'Nineteen came up. I counted twice. I\u2019m not used to it going that way.', 4.6);
  face(c.lettie!, 1, 34, 0.9);
  yield speak(c.lettie, 'Lettie', 'Is that it? Is that where it stops?', 2.4);
  face(c.caleb!, 1, 34, 0.95);
  yield speak(c.caleb, 'Caleb', 'That\u2019s Tennessee. It don\u2019t stop there.', 2.6);
  yield speak(c.lettie, 'Lettie', 'Well, it looks better.', 1.8);
  two(p.pos, c.caleb!.pos, y, 1, 3.0, 42, 38, 7);
  yield 0.8;
  if (ch.flags.caleb === 'beside') {
    yield speak(c.caleb, 'Caleb', 'You could have put me in front of you. I\u2019d have understood it.', 3.6);
    yield mine('I know. That\u2019s why.', 2);
  } else {
    yield speak(c.caleb, 'Caleb', 'I\u2019ll be in front again tonight, if you want. I don\u2019t mind it.', 3.6);
    yield mine('No. Walk with your sister.', 2.2);
  }
  face(m, 1, 33, 0.95);
  yield speak(
    m,
    'Moses',
    'There\u2019s a woman up past the line. Ruth Bell. Keeps a church with a cellar nobody finds. She\u2019ll have somebody who knows that railroad.',
    6.6,
  );
  face(p, -1, 32, 0.92);
  yield mine('What does she want for it?', 1.8);
  face(m, -1, 32, 0.92);
  yield speak(m, 'Moses', 'Ruth? She\u2019ll want you to sit down.', 2.6);
  yield 0.6;
  // the star, nearly gone, over all of them
  S([x - 5.6, y + 1.5, z - 2.6, x + 0.4, y + 1.35, z + 0.8, 46], [x - 6.4, y + 1.7, z - 2.2, x + 0.2, y + 2.6, z + 0.4, 52], 9);
  yield 2.4;
  yield mine('It\u2019s still there. You can hardly see it.', 2.8);
  yield speak(m, 'Moses', 'It\u2019s always there. That\u2019s the only good thing anybody ever told me about it.', 4.4);
  yield 1.4;
  fade(0, 2.6);
  yield 3;
  void later;
}
