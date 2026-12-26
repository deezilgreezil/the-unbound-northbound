import * as T from 'three';
import { G } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Scene } from './cinematic';
import type { Chapter4 } from './chapter4';
import type { Npc } from '../actors/npc';
import { yawOf } from '../core/math';
import { FREIGHT, WELL } from '../world/chapel';
import { face, fade, mine, pose, speak, sub, two } from './scenes';
/** Scenes for Chapter Four, Sanctuary. */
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
/** nobody else in a close shot but the one who is speaking */
const alone = (n: Npc | null | undefined, on = true) => {
  for (const o of G.npcs) o.ch.g.visible = on ? o === n : true;
};
/** two nights over the line */
export function* stubble(ch: Chapter4): Scene {
  const m = ch.mate!,
    { x, z } = G.world.ref.start;
  fade(0, 0);
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  bus.emit('lines', [
    'Tennessee looked the same as Mississippi. The same frost, the same crows.',
    'They walked two nights in it before anybody said so.',
  ]);
  stand(x, z, Math.PI);
  ch.trail();
  const y = H(x, z);
  yield 6;
  bus.emit('lines', null);
  yield 0.5;
  bus.emit('card', { a: 'Chapter Four', b: 'Sanctuary' });
  S([x - 5.4, y + 0.55, z - 9, x + 0.4, y + 1.5, z + 2, 44], [x - 3.6, y + 0.9, z - 8, x + 0.4, y + 1.45, z + 2, 40], 8);
  fade(1, 2);
  yield 4.6;
  yield speak(ch.crew.june, 'June', 'Is this the free part?', 1.7);
  face(ch.crew.ruby!, 1, 34, 0.95);
  yield speak(ch.crew.ruby, 'Ruby', 'No, baby. This is only the part after.', 2.8);
  face(m, 1, 33, 0.95);
  yield speak(
    m,
    'Moses',
    'That\u2019s her bell, up past the corn. When there\u2019s a lamp under it, you can come. When there ain\u2019t, you walk on and sleep in a ditch.',
    6,
  );
  S([x + 1.3, y + 1.75, z + 2.8, 0, H(0, 0) + 6, 0, 40], [x + 0.9, y + 1.9, z + 1.6, 0, H(0, 0) + 6, 0, 26], 5);
  yield 1.4;
  yield mine('There\u2019s a lamp.', 1.4);
  yield speak(m, 'Moses', 'Then keep to the lane. And don\u2019t like the look of anything standing in that field.', 4.2);
  ch.trail();
  free(Math.PI);
  ch.cue = null;
}
/** a woman on a step, with a revolver held down along her skirt */
export function* challenge(ch: Chapter4): Scene {
  const p = G.player,
    m = ch.mate!,
    r = ch.ruth(),
    C = G.world.ref.church,
    y = C.y;
  bus.emit('objective', '');
  ch.cue = 'dread';
  fade(0, 0.5);
  yield 0.7;
  G.world.setDoor(G.world.ref.breach[0].door, true, true);
  put(r, 0, 8.7, 0);
  ch.gun(true);
  stand(0, 13.6, Math.PI);
  put(m, 1.4, 14.2, Math.PI);
  ch.line(17);
  const g = H(0, 13.6);
  S([-2.6, g + 1.05, 13.2, 0.1, y + 1.05, 8.6, 46], [-1.9, g + 1.15, 12.2, 0.1, y + 1.2, 8.6, 38], 6);
  fade(1, 0.8);
  yield 1.6;
  yield speak(r, 'A woman', 'That\u2019s near enough. How many?', 2);
  yield speak(m, 'Moses', 'Twelve, Ruth. And it\u2019s me.', 2.2);
  face(r, 1, 32, 0.95);
  yield speak(
    r,
    'Ruth Bell',
    'I know it\u2019s you, Moses Carter. You walk like a man looking for his hat. I asked how many.',
    5,
  );
  face(m, -1, 32, 0.95);
  yield speak(m, 'Moses', 'Twelve.', 1);
  face(r, -1, 30, 0.92);
  yield speak(r, 'Ruth Bell', 'And how many of the twelve have been bit, or scratched, or can\u2019t get warm?', 3.8);
  yield 0.8;
  face(p, 1, 32, 0.95);
  yield mine('None that I know of.', 1.6);
  face(r, 1, 30, 0.9);
  yield speak(r, 'Ruth Bell', 'That\u2019s an honest way to say it. Hold out your hands.', 3);
  const mz = (p.pos.z + 12.5) / 2;
  S([-2.3, g + 1.5, mz + 0.5, 0.2, g + 1.38, mz, 40], [-2.0, g + 1.45, mz + 0.3, 0.2, g + 1.38, mz, 35], 6);
  r.put(0.25, 12.3, 0);
  r.mode = 'act';
  r.play('stand', true);
  yield 1.4;
  yield speak(r, 'Ruth Bell', 'Burns. Old ones. You\u2019re a smith.', 2.6);
  face(r, 1, 29, 0.88);
  yield 0.9;
  yield speak(r, 'Ruth Bell', 'What\u2019s your name?', 1.4);
  face(p, -1, 31, 0.92);
  yield mine('Isaiah Freeman.', 1.6);
  face(r, 1, 27, 0.84);
  ch.gun(false);
  yield 2.2;
  yield speak(r, 'Ruth Bell', 'Well. She said you were tall.', 2.4);
  face(p, 1, 29, 0.88);
  yield 1.2;
  yield mine('Who said?', 1.2);
  two(p.pos, r.pos, g, 1, 2.4, 40, 36, 5);
  yield speak(
    r,
    'Ruth Bell',
    'In the morning. There\u2019s beans, and there\u2019s a stove, and every one of you is asleep standing up. You\u2019ll sit down first.',
    5.8,
  );
  yield speak(m, 'Moses', 'Told you.', 1);
  fade(0, 1.4);
  ch.cue = 'sanctuary';
  yield 1.8;
  bus.emit('lines', ['He slept eleven hours, on a bench, with his boots off.', 'He had not known he was going to.']);
  yield 5.4;
  bus.emit('lines', null);
  yield 0.6;
}
/** a morning with nothing wrong in it */
export function* morning(ch: Chapter4): Scene {
  const C = G.world.ref.church,
    y = C.y;
  bus.emit('objective', '');
  ch.cue = 'sanctuary';
  ch.dayPlaces();
  stand(C.x - 2.4, C.z + 1.35, Math.PI / 2, 'sit');
  bus.emit('card', { a: 'Ruth Bell\u2019s meeting house', b: 'The next day' });
  S([1.2, y + 1.6, 4.4, -2.4, y + 0.9, 1.4, 50], [0.4, y + 1.45, 3.6, -2.4, y + 0.95, 1.4, 42], 7);
  fade(1, 2);
  yield 3.2;
  S([9, H(9, 21) + 1.0, 21, 6, H(6, 13) + 1.2, 12, 46], [7.6, H(9, 20) + 1.1, 20, 5, H(6, 13) + 1.3, 12, 42], 6);
  sound.play('water', { x: WELL.x, y: 1, z: WELL.z, v: 0.4 });
  yield 3;
  yield sub('Dinah', 'Amos! If you\u2019re well enough to laugh, you\u2019re well enough to carry this!', 3.4);
  yield 0.5;
  yield sub('Amos', 'I\u2019m only well enough to laugh!', 2);
  yield 0.8;
  const r = ch.ruth();
  put(r, C.x + 0.9, C.z + 1.7, -Math.PI / 2 - 0.2);
  stand(C.x - 0.9, C.z + 1.9, Math.PI / 2);
  face(r, 1, 34, 0.95);
  yield speak(
    r,
    'Ruth Bell',
    'There\u2019s a forge across the yard with nobody to work it since August. There\u2019s food on the stove. Go and be a person for a few hours.',
    6,
  );
  face(G.player, -1, 33, 0.95);
  yield mine('You said somebody told you about me.', 2.2);
  face(r, -1, 32, 0.92);
  yield speak(
    r,
    'Ruth Bell',
    'I did. And when I tell you, you won\u2019t rest again for a good while. So rest first. That\u2019s not kindness, it\u2019s arithmetic.',
    6,
  );
  free(0);
  ch.cue = null;
}
/** J is the one with the hook */
export function* june(ch: Chapter4): Scene {
  const j = ch.crew.june!,
    p = G.player,
    x = j.pos.x,
    z = j.pos.z,
    y = H(x, z);
  bus.emit('objective', '');
  ch.cue = 'sorrow';
  put(j, x, z, 0.6, 'crouch');
  stand(x + 0.95, z + 0.55, to({ x: x + 0.95, z: z + 0.55 }, { x, z }), 'crouch');
  S([x - 1.1, y + 0.85, z + 2.2, x + 0.4, y + 0.6, z + 0.3, 40], [x - 0.8, y + 0.8, z + 1.9, x + 0.4, y + 0.62, z + 0.3, 35], 8);
  yield 0.8;
  yield speak(j, 'June', 'Miss Ruth says you can do letters.', 1.9);
  yield mine('Some.', 0.8);
  yield speak(j, 'June', 'I can do all of mine but one. It comes out a chair.', 3);
  yield mine('That\u2019s an E. It wants three arms. You gave it two.', 3);
  sound.play('cloth', { v: 0.4 });
  yield 1.4;
  face(j, 1, 34, 0.7);
  yield speak(j, 'June', 'Who learned you?', 1.3);
  face(p, -1, 32, 0.8);
  yield 0.9;
  yield mine(
    'My boy did. He\u2019d get it from his mama, and he\u2019d bring it home to me at night like something he\u2019d caught.',
    5.4,
  );
  face(j, -1, 33, 0.7);
  yield speak(j, 'June', 'How do you spell him?', 1.7);
  face(p, 1, 30, 0.76);
  p.ch.morph('strain', 0.45);
  yield 1.8;
  yield mine('S. A. M.', 2.6);
  S([x + 0.3, y + 1.7, z + 1.4, x + 0.4, y, z + 0.4, 40], [x + 0.3, y + 2.4, z + 1.6, x + 0.4, y, z + 0.4, 44], 5);
  yield 2.6;
  yield speak(j, 'June', 'That\u2019s a good one. It\u2019s got two of the same in it nearly.', 3.2);
  p.ch.morph('strain', 0);
  ch.doc0('slate', 'June\u2019s letters');
  put(j, x, z, 0.6, 'crouch');
  free(to(p.pos, { x: 0, z: 0 }));
  ch.cue = null;
}
/** what is under the pulpit, and what eleven years of asking looks like */
export function* down(ch: Chapter4): Scene {
  const r = ch.ruth(),
    p = G.player,
    C = G.world.ref.church,
    Q = G.world.ref.hatch;
  bus.emit('objective', '');
  ch.cue = 'none';
  put(r, Q.x + 0.9, Q.z + 0.9, -2.4);
  stand(Q.x - 0.9, Q.z + 1.5, 2.4);
  const y = C.y;
  two(p.pos, r.pos, y, 1, 2.6, 42, 38, 5);
  yield 0.6;
  yield speak(r, 'Ruth Bell', 'You\u2019ve got some color back. All right.', 2.2);
  yield speak(
    r,
    'Ruth Bell',
    'Moses says you carried a book out of Ashcroft\u2019s house. I want to see it. And there\u2019s something you ought to see.',
    5,
  );
  S([Q.x + 0.6, y + 1.7, Q.z + 2.9, Q.x, y + 0.35, Q.z, 44], [Q.x + 0.5, y + 1.7, Q.z + 2.4, Q.x, y + 0.2, Q.z, 40], 4);
  sound.play('wood', { x: Q.x, y, z: Q.z, v: 0.8, r: 0.7 });
  Q.open = 1;
  yield 2.2;
  fade(0, 0.8);
  yield 1;
  const K = G.world.ref.cellar,
    at = (x: number, z: number) => K.at(x, z) as { x: number; z: number; y: number };
  const R = at(-1.2, 0.7),
    I = at(-2.6, 0.2);
  put(r, R.x, R.z, to(R, I));
  stand(I.x, I.z, 0);
  const W = G.world.ref.wall,
    k = K.y;
  bus.emit('card', { a: 'Under the bank', b: '' });
  S([I.x + 1.9, k + 1.75, I.z - 1.6, W.x + 0.2, k + 1.5, W.z, 50], [I.x + 1.2, k + 1.7, I.z - 0.7, W.x, k + 1.55, W.z, 44], 8);
  fade(1, 1.4);
  ch.cue = 'dread';
  yield 2.6;
  yield mine('What is all this?', 1.4);
  face(r, 1, 33, 0.95);
  yield speak(r, 'Ruth Bell', 'Three hundred and six people. That\u2019s the ones I have a name for.', 3.6);
  yield speak(r, 'Ruth Bell', 'I started with one. My sister Grace went to town for thread in 1846.', 3.8);
  S(
    [W.x - 1.6, k + 1.5, W.z - 1.3, W.x + 0.4, k + 1.5, W.z, 40],
    [W.x - 1.2, k + 1.5, W.z - 1.2, W.x + 0.9, k + 1.55, W.z, 36],
    6,
  );
  yield speak(r, 'Ruth Bell', 'Look all you like. I\u2019ve wanted somebody to look for a long time.', 3.6);
  free(0);
  ch.cue = 'dread';
}
/** she wrote them at night, with the thread held in her teeth */
export function* letters(ch: Chapter4): Scene {
  const r = ch.ruth(),
    p = G.player,
    K = G.world.ref.cellar,
    k = K.y,
    R = K.at(-1.5, 0.55),
    I = K.at(-2.7, 0.25);
  bus.emit('objective', '');
  put(r, R.x, R.z, to(R, I));
  stand(I.x, I.z, to(I, R));
  two(p.pos, r.pos, k, 1, 2.3, 42, 38, 6);
  yield 0.6;
  yield speak(
    r,
    'Ruth Bell',
    'So it isn\u2019t a doctor, and it isn\u2019t a plantation. It\u2019s the wagon, and the man who signs for the wagon, and the man who buries what comes off it.',
    6.6,
  );
  face(r, 1, 32, 0.92);
  yield speak(r, 'Ruth Bell', 'They call it an Order. I call it who I have to buy my flour from.', 3.8);
  face(p, -1, 32, 0.95);
  yield mine('And my wife?', 1.4);
  ch.cue = 'none';
  yield 1.4;
  two(p.pos, r.pos, k, -1, 2.1, 38, 33, 9);
  sound.play('paper', { v: 0.9 });
  yield speak(r, 'Ruth Bell', 'Since April. Every three weeks, by hand, through four people. I never met her.', 4.2);
  yield speak(r, 'Ruth Bell', 'She was going to bring me that ledger herself. She was going to have it printed.', 4);
  ch.doc0('gathering', 'Sarah\u2019s letters');
  ch.cue = 'sorrow';
  face(p, 1, 30, 0.88);
  yield 2.6;
  yield mine('She never told me.', 1.8);
  face(r, -1, 31, 0.92);
  yield speak(r, 'Ruth Bell', 'She says why. September. She knew you\u2019d carry it for her.', 3.4);
  face(p, -1, 28, 0.84);
  p.ch.morph('strain', 0.6);
  yield 2.6;
  S([I.x + 1.0, k + 1.45, I.z + 0.85, I.x, k + 1.5, I.z, 36], [I.x + 0.8, k + 1.5, I.z + 0.72, I.x, k + 1.58, I.z, 25], 18);
  sound.play('paper', { v: 0.7 });
  yield speak(r, 'Ruth Bell', 'This one was folded inside the last. It has your name on it. I haven\u2019t read it.', 4);
  yield 1.6;
  yield sub('Sarah', 'If anything happens to me, don\u2019t let what they do turn you into what they are.', 5.4);
  yield 0.9;
  yield sub('Sarah', 'Samuel needs his father.', 2.6);
  yield 1.1;
  yield sub('Sarah', 'Not another man consumed by hatred.', 3.4);
  ch.doc0('forisaiah', 'A letter for Isaiah');
  yield 3.2;
  p.ch.morph('strain', 0);
  two(p.pos, r.pos, k, -1, 2.5, 40, 36, 8);
  yield speak(
    r,
    'Ruth Bell',
    'You have to know this part too. Most people, the sickness takes them in a night. A few it doesn\u2019t take. It just gets tired of trying.',
    6.2,
  );
  yield speak(r, 'Ruth Bell', 'Those are the ones they look for. She\u2019s one. That\u2019s why she\u2019s alive.', 4);
  face(p, 1, 30, 0.88);
  yield mine('And Samuel?', 1.3);
  face(r, 1, 31, 0.9);
  yield speak(r, 'Ruth Bell', 'They think it might run in blood. They took him to find out.', 3.6);
  yield 1.2;
  face(p, -1, 29, 0.86);
  yield mine('His blood\u2019s half mine.', 1.9);
  yield 0.9;
  yield mine('Is it in me?', 1.6);
  face(r, -1, 29, 0.86);
  yield 2.2;
  yield speak(r, 'Ruth Bell', 'I don\u2019t know. I never met a man who found out and could tell me.', 3.8);
  free(to(p.pos, r.pos));
}
/** a wagon with its lamp out */
export function* noLamp(ch: Chapter4): Scene {
  const p = G.player,
    r = ch.ruth(),
    n = ch.crew.ned!,
    m = ch.mate!;
  bus.emit('objective', '');
  ch.cue = 'dread';
  fade(0, 0.8);
  yield 1;
  G.world.ref.hatch.open = 0;
  ch.duskPlaces();
  const x = -1.2,
    z = 11.6,
    y = H(x, z);
  stand(x, z, 0.5);
  put(r, x + 1.5, z + 0.3, -0.9);
  put(m, x - 1.5, z + 0.6, 0.9);
  put(n, x + 0.5, z + 2.3, Math.PI);
  S([x - 2.6, y + 1.5, z - 2.2, x + 0.5, y + 1.25, z + 1.8, 50], [x - 2.2, y + 1.5, z - 1.8, x + 0.5, y + 1.3, z + 1.8, 45], 7);
  fade(1, 1);
  yield 1;
  yield speak(
    n,
    'Ned',
    'There\u2019s a wagon stopped down past the corn. Been there since the sun got low. It ain\u2019t lit its lamp.',
    5,
  );
  face(r, 1, 32, 0.95);
  yield speak(r, 'Ruth Bell', 'What\u2019s painted on the side?', 1.7);
  face(n, -1, 33, 0.95);
  yield speak(n, 'Ned', 'I can\u2019t read it, ma\u2019am. It\u2019s got a wheel with wings on.', 3);
  face(r, -1, 30, 0.9);
  yield 1.4;
  yield speak(r, 'Ruth Bell', 'Memphis and Eastern.', 1.7);
  face(m, 1, 32, 0.95);
  yield speak(m, 'Moses', 'We could be in the trees by full dark.', 2.2);
  face(r, 1, 32, 0.92);
  yield speak(
    r,
    'Ruth Bell',
    'Twelve people, two of them children, in front of that? No. They go down the ladder a few at a time and out along the creek, and somebody holds the doors until they have.',
    7.4,
  );
  face(p, -1, 31, 0.92);
  yield mine('How long till they come?', 1.6);
  S(
    [x + 2.6, y + 1.7, z - 2.6, FREIGHT.x, y + 1.0, FREIGHT.z, 40],
    [x + 2.4, y + 1.75, z - 2.0, FREIGHT.x, y + 1.0, FREIGHT.z, 30],
    5,
  );
  yield speak(r, 'Ruth Bell', 'Dark. They like it to be somebody else\u2019s bad dream.', 3);
  yield speak(r, 'Ruth Bell', 'There\u2019s light left to do about four things. There\u2019s six want doing.', 3.8);
  ch.hold();
  free(Math.PI);
  ch.cue = null;
}
/** "Evening, Miss Bell" */
export function* wagon(ch: Chapter4): Scene {
  const R = G.world.ref,
    F = R.freight,
    p = G.player,
    r = ch.ruth(),
    y = H(F.x, F.z),
    C = R.church;
  bus.emit('objective', '');
  ch.cue = 'none';
  fade(0, 0.7);
  yield 0.9;
  F.g.visible = true;
  F.col.on = true;
  ch.shut();
  ch.siegePlaces();
  stand(0, C.z + 5.2, 0);
  put(r, 1.5, C.z + 4.6, 0);
  const t = ch.teamster(F.x - 2.2, F.z - 6.4, Math.PI);
  sound.play('chain', { x: F.x, y, z: F.z, v: 1 });
  S(
    [F.x - 1.2, y + 0.7, F.z - 12.5, F.x - 0.9, y + 1.7, F.z - 1, 46],
    [F.x - 1.4, y + 0.9, F.z - 11.0, F.x - 0.9, y + 1.65, F.z - 1, 40],
    6,
  );
  fade(1, 1);
  yield 1.8;
  yield speak(t, 'A man in the lane', 'Evening, Miss Bell! Memphis and Eastern Forwarding!', 3);
  face(t, 1, 34, 1);
  yield speak(
    t,
    'Mr. Tully',
    'Name\u2019s Tully. I\u2019ve carried your flour five years. You always paid prompt. I told them that.',
    5,
  );
  const cy = C.y;
  S([0.2, cy + 1.6, 2.6, 0.7, cy + 1.45, 6.5, 44], [0.2, cy + 1.6, 3.0, 0.7, cy + 1.5, 6.5, 38], 5);
  yield speak(r, 'Ruth Bell', 'Then you know I don\u2019t take deliveries after dark, Mr. Tully.', 3);
  face(t, -1, 31, 0.95);
  yield speak(
    t,
    'Mr. Tully',
    'It isn\u2019t a delivery. It\u2019s a collection. One smith. The rest of what\u2019s in there we can write off as spoiled.',
    5.4,
  );
  face(p, 1, 31, 0.92);
  yield 1.4;
  S(
    [F.x + 3.4, y + 1.3, F.z - 7.4, F.x + 0.2, y + 1.7, F.z - 2, 44],
    [F.x + 2.8, y + 1.2, F.z - 6.2, F.x + 0.2, y + 1.6, F.z - 2, 36],
    4,
  );
  sound.play('irondoor', { x: F.x, y: 1, z: F.z, v: 1 });
  yield 1.2;
  for (let i = 0; i < 4; i++) sound.play('bell', { x: F.x, y: 1.4, z: F.z - 6, v: 0.7, r: 2.6 + (i % 2) * 0.15 });
  sound.play('hollow_scream', { x: F.x, y: 1.4, z: F.z, v: 1, r: 0.8 });
  G.cam.shake(0.3);
  yield 1.4;
  S([-0.6, cy + 1.55, 1.0, 0.2, cy + 1.2, -3, 50], [-0.5, cy + 1.5, 1.6, 0.3, cy + 1.0, -5, 44], 4);
  yield speak(
    r,
    'Ruth Bell',
    'Hester, yours go first. No running on the ladder. Smith, whatever gets in, it gets in past you.',
    5,
  );
  ch.dropTeamster();
  stand(0, C.z + 3.8, 0);
  free(0);
  ch.cue = null;
}
/** the door goes, and what comes through it is not through it yet */
export function* yoke(ch: Chapter4): Scene {
  const R = G.world.ref,
    p = G.player,
    r = ch.ruth(),
    b = ch.pair(),
    C = R.church,
    cy = C.y;
  bus.emit('objective', '');
  ch.cue = 'none';
  stand(0.6, C.z + 1.6, 0, 'stand');
  put(r, -1.6, C.z - 1.2, 0.3);
  S([-1.9, cy + 1.5, -0.6, 0.6, cy + 1.3, 5, 46], [-1.7, cy + 1.5, 0, 0.6, cy + 1.3, 6, 42], 4);
  yield 1.4;
  yield speak(r, 'Ruth Bell', 'That\u2019s the last of them down. Come on.', 2);
  yield 0.8;
  // one, and then another
  for (const v of [0.6, 0.9]) {
    sound.play('slam', { x: 0, y: 1, z: 7, v, ref: 10 });
    G.cam.shake(v * 0.5);
    G.stage.fx.dust(0, cy + 2.4, 6.6, 8, 0.2, 0.3);
    yield 1.1;
  }
  S([1.6, cy + 1.2, 1.2, 0, cy + 1.2, 7, 48], [1.5, cy + 1.1, 1.0, 0, cy + 1.2, 7, 44], 2);
  yield 0.6;
  ch.burst();
  G.cam.shake(1);
  yield 1.6;
  stand(0.9, C.z + 9.4, 0);
  b.put(0, 19.5, Math.PI);
  b.both('x_idle', { loop: true });
  const g = H(0, 19.5);
  S([2.7, g + 0.6, 14.6, 0, g + 1.35, 19.5, 46], [2.0, g + 0.8, 15.4, 0, g + 1.45, 19.5, 36], 6);
  sound.play('chain', { x: 0, y: 1, z: 19, v: 1, r: 0.7 });
  yield 2.2;
  yield speak(r, 'Ruth Bell', 'Oh, no. No.', 1.4);
  yield speak(r, 'Ruth Bell', 'That\u2019s Eli Tanner. That\u2019s Eli and Joe. I dug up their boxes.', 3.8);
  S([-1.3, g + 0.95, 16.0, 0.1, g + 1.2, 19.5, 42], [-1.0, g + 0.95, 16.5, 0.1, g + 1.22, 19.5, 37], 4);
  b.both('x_howl', { loop: false });
  sound.play('hollow_scream', { x: 0, y: 1.6, z: 19, v: 1, r: 0.6 });
  yield 1.2;
  yield sub('Mr. Tully', 'Walk on, boys. Walk on.', 1.8);
  p.reset(0.6, 11.4, 0);
  free(0);
}
/** two bows, two pins, and then the thing itself */
export function* yokeOff(ch: Chapter4): Scene {
  const p = G.player,
    b = ch.pair(),
    r = ch.ruth(),
    { x, z } = b.pos,
    y = b.pos.y,
    f = b.yaw,
    s = Math.sin(f),
    c = Math.cos(f);
  bus.emit('objective', '');
  ch.cue = 'none';
  ch.calm();
  fade(0, 0.4);
  yield 0.5;
  // in front of them, near enough to touch
  stand(x + s * 1.05, z + c * 1.05, f + Math.PI);
  put(r, x + s * 3.6 + c * 1.4, z + c * 3.6 - s * 1.4, f + Math.PI);
  b.both('kneel_loop', { loop: true, fade: 99 });
  S(
    [x + s * 3.0 + c * 1.7, y + 1.5, z + c * 3.0 - s * 1.7, x, y + 0.95, z, 44],
    [x + s * 2.6 + c * 1.5, y + 1.4, z + c * 2.6 - s * 1.5, x, y + 0.95, z, 37],
    8,
  );
  fade(1, 0.6);
  yield 1.6;
  // he takes hold of it by both ends, and it comes up
  const B0 = b.beam.position.clone();
  const lift = (k: number) => b.beam.position.set(B0.x + s * 0.55 * k, B0.y + 0.62 * Math.sin(k * 1.8), B0.z + c * 0.55 * k);
  b.off = true;
  pose('y_lift', { loop: false, fade: 10 });
  sound.play('isa_effort', { v: 0.9 });
  sound.play('wood', { x, y: y + 1, z, v: 0.6, r: 0.6 });
  for (let k = 0; k <= 1.001; k += 0.04) {
    lift(k);
    yield 0.045;
  }
  yield 0.4;
  // and down on the grass, on neither of them
  for (let k = 0; k <= 1.001; k += 0.08) {
    b.beam.position.y = B0.y + 0.6 - (B0.y + 0.6 - y - 0.12) * k * k;
    b.beam.position.x = B0.x + s * (0.55 + 0.25 * k) + c * 0.9 * k;
    b.beam.position.z = B0.z + c * (0.55 + 0.25 * k) - s * 0.9 * k;
    yield 0.03;
  }
  sound.play('woodfall', { x, y, z, v: 0.9, r: 0.7 });
  sound.play('chain', { x, y, z, v: 0.6 });
  stand(x + s * 1.25, z + c * 1.25, f + Math.PI, 'kneel_talk');
  ch.cue = 'sorrow';
  yield 1;
  const lx = b.L.bonePos('head', new T.Vector3()),
    rx = b.R.bonePos('head', new T.Vector3());
  S(
    [lx.x + s * 1.3 + c * 0.7, lx.y + 0.1, lx.z + c * 1.3 - s * 0.7, (lx.x + rx.x) / 2, lx.y, (lx.z + rx.z) / 2, 40],
    [lx.x + s * 1.1 + c * 0.5, lx.y + 0.05, lx.z + c * 1.1 - s * 0.5, (lx.x + rx.x) / 2, lx.y, (lx.z + rx.z) / 2, 34],
    9,
  );
  yield 2.2;
  yield speak(r, 'Ruth Bell', 'Eli. Joe. It\u2019s Ruth. From the church.', 3);
  yield 1.6;
  yield sub('Isaiah', 'You can put it down now. I\u2019ve got it.', 3);
  sound.play('breath', { v: 0.7 });
  b.both('kneel_death', { loop: false, fade: 6, rate: 0.7 });
  yield 2.8;
  sound.play('collapse', { x, y, z, v: 0.3 });
  S(
    [x + s * 3.4 - c * 2.2, y + 1.9, z + c * 3.4 + s * 2.2, x, y + 0.5, z, 42],
    [x + s * 3.8 - c * 2.6, y + 2.6, z + c * 3.8 + s * 2.6, x, y + 0.4, z, 44],
    7,
  );
  yield 2.4;
  yield speak(r, 'Ruth Bell', 'I\u2019ll take \u201cempty\u201d off the boards.', 2.6);
  yield 1.4;
}
/** it was only one more, and it was already on the ground */
export function* wound(ch: Chapter4): Scene {
  const p = G.player,
    r = ch.ruth(),
    b = ch.pair(),
    f = b.yaw,
    s = Math.sin(f),
    c = Math.cos(f),
    x = b.pos.x + s * 1.9,
    z = b.pos.z + c * 1.9,
    y = H(x, z);
  ch.cue = 'none';
  const h = ch.last1(x - s * 1.1 + c * 0.2, z - c * 1.1 - s * 0.2, f);
  stand(x, z, f);
  put(r, x + s * 2.4 + c * 0.5, z + c * 2.4 - s * 0.5, f);
  // both of them walking away from it
  S(
    [x + s * 4.4 - c * 1.1, y + 1.5, z + c * 4.4 + s * 1.1, x, y + 1.15, z, 44],
    [x + s * 3.8 - c * 0.9, y + 1.45, z + c * 3.8 + s * 0.9, x, y + 1.15, z, 38],
    4,
  );
  yield speak(r, 'Ruth Bell', 'We\u2019ve got to go down after them. Can you walk?', 2.4);
  yield mine('I can walk.', 1);
  // it comes up behind him
  h.ch.an.set('both', 'h_grab', { loop: false, restart: true, fade: 99 });
  sound.play('hollow_scream', { x, y: 1, z, v: 1, r: 1.1 });
  yield 0.5;
  sound.play('flesh', { v: 1 });
  sound.play('isa_hurt', { v: 1 });
  G.stage.fx.blood(x, y + 1.05, z, s, c, 26, false);
  G.cam.shake(0.8);
  bus.emit('fade', { to: 0.0, d: 0.05 });
  yield 0.12;
  pose('kneel_talk', { loop: true, fade: 99 });
  ch.unlast();
  fade(1, 0.15);
  S(
    [x + s * 1.9 + c * 0.9, y + 0.75, z + c * 1.9 - s * 0.9, x, y + 0.85, z, 42],
    [x + s * 1.6 + c * 0.7, y + 0.65, z + c * 1.6 - s * 0.7, x, y + 0.85, z, 35],
    6,
  );
  sound.play('revolver', { v: 1 });
  p.ch.morph('strain', 0.8);
  yield 1.2;
  yield speak(r, 'Ruth Bell', 'Let me see it. Let me see.', 1.8);
  yield 0.8;
  face(r, 1, 30, 0.9);
  yield 1.8;
  yield speak(r, 'Ruth Bell', '\u2026It broke the skin.', 1.8);
  face(p, 1, 32, 0.95, 6);
  yield mine('Then you know what you have to do.', 2.6);
  yield 1.2;
  yield mine('Don\u2019t let them\u2026 don\u2019t let Moses do it.', 3);
  pose('kneel_death', { loop: false, fade: 6, rate: 0.7 });
  yield 1.4;
  fade(0, 1.6);
  yield 2;
  p.ch.morph('strain', 0);
  sound.play('heart', { v: 0.8, wet: 0 });
  yield 1;
  sound.play('heart', { v: 0.7, wet: 0 });
  yield 1.1;
  yield sub('Moses', 'How long has it been?', 1.8);
  yield sub('Ruth Bell', 'Six hours. Take the others on to the ford. I\u2019ll sit with him.', 3.4);
  yield sub('Moses', 'Ruth. If he wakes up and it ain\u2019t him.', 2.4);
  yield sub('Ruth Bell', 'I know what I\u2019m sitting here with.', 2.2);
  yield 0.9;
  sound.play('heart', { v: 0.7, wet: 0 });
  yield 0.8;
}
/** a name is the first thing it takes */
export function* wakes(ch: Chapter4): Scene {
  const p = G.player,
    r = ch.ruth(),
    x = 5.6,
    z = -44.4,
    y = H(x, z);
  bus.emit('objective', '');
  ch.cue = 'none';
  stand(x, z, 0.4, 'sit');
  put(r, x + 1.4, z + 1.4, to({ x: x + 1.4, z: z + 1.4 }, { x, z }));
  ch.gun(true);
  bus.emit('card', { a: 'The creek', b: 'Morning' });
  S([x - 0.5, y + 0.5, z + 1.6, x + 1.4, y + 1.35, z + 1.3, 46], [x - 0.4, y + 0.55, z + 1.4, x + 1.4, y + 1.38, z + 1.3, 40], 5);
  fade(1, 3);
  yield 3;
  yield speak(r, 'Ruth Bell', 'Say your name.', 1.6);
  face(p, 1, 32, 0.8);
  yield 2;
  face(r, 1, 30, 0.95);
  sound.play('cock', { v: 0.9 });
  yield speak(r, 'Ruth Bell', 'Say it. Please.', 1.8);
  face(p, 1, 30, 0.86);
  yield 1.4;
  yield mine('Isaiah Freeman.', 2.4);
  face(r, -1, 29, 0.9);
  yield 1;
  yield speak(r, 'Ruth Bell', 'Your wife\u2019s.', 1.2);
  yield mine('Sarah.', 1.2);
  yield speak(r, 'Ruth Bell', 'Your boy\u2019s. Spell it.', 1.8);
  face(p, -1, 29, 0.78);
  yield mine('S. A. M. U. E. L.', 3.6);
  ch.gun(false);
  ch.cue = 'sorrow';
  face(r, 1, 28, 0.86);
  yield 2.6;
  yield speak(r, 'Ruth Bell', 'I have sat up with nineteen people. I never got to ask the second question.', 4.6);
  S([x - 1.2, y + 1.0, z + 1.7, x + 0.1, y + 0.86, z + 0.1, 42], [x - 1.0, y + 0.9, z + 1.5, x + 0.1, y + 0.84, z + 0.1, 38], 8);
  yield speak(r, 'Ruth Bell', 'Look at your side.', 1.6);
  sound.play('cloth', { v: 0.7 });
  yield 1.6;
  yield mine('It\u2019s closed.', 1.4);
  yield speak(
    r,
    'Ruth Bell',
    'I watched it. Around three o\u2019clock it knit itself up, like somebody sewing in the dark. It isn\u2019t a scar. It\u2019s bark.',
    6,
  );
  face(p, 1, 30, 0.8);
  yield mine('I can hear them.', 1.8);
  face(r, -1, 30, 0.9);
  yield speak(r, 'Ruth Bell', 'Hear who?', 1.1);
  yield mine('All of them. Way off. Like a church next door.', 3.4);
  yield 1.2;
  if (ch.flags.told4) {
    yield speak(
      r,
      'Ruth Bell',
      'You told me it called you before. I should have known then. It doesn\u2019t bother calling the ones it can already have.',
      5.6,
    );
    yield speak(
      r,
      'Ruth Bell',
      'You\u2019ve got it, Isaiah. It hasn\u2019t got you. I have never been able to write that down before.',
      5.4,
    );
  } else {
    yield speak(r, 'Ruth Bell', 'And that\u2019s new?', 1.4);
    yield mine('\u2026No.', 1.4);
    yield speak(
      r,
      'Ruth Bell',
      'You sat in my cellar and I asked you what you knew. Don\u2019t do that to me again. You\u2019ve got it, Isaiah. It hasn\u2019t got you. I can\u2019t help you with half of that.',
      8.4,
    );
  }
  two(p.pos, r.pos, y, 1, 2.6, 42, 38, 6);
  yield mine('Where\u2019s everybody?', 1.5);
  yield speak(
    r,
    'Ruth Bell',
    'The ford, west along the creek. Every one of them. I\u2019m going up to see what\u2019s left of my roof. Get up slow, and don\u2019t trust how good it feels.',
    6.4,
  );
  put(r, x + 1.4, z + 1.4, 0.8);
  r.walk(9, -34);
  ch.awaken();
  stand(x, z, -Math.PI / 2 - 0.1);
  free(-Math.PI / 2 - 0.1);
  ch.cue = null;
}
/** everybody counted, and one more thing on the schedule */
export function* ford(ch: Chapter4): Scene {
  const p = G.player,
    m = ch.mate!,
    r = ch.ruth(),
    c = ch.crew,
    x = -33.5,
    z = -45.6,
    y = H(x, z);
  bus.emit('objective', '');
  fade(0, 0.6);
  yield 0.8;
  ch.calm();
  ch.fordPlaces(x, z);
  ch.cue = 'freedom';
  stand(x + 2.6, z + 0.4, -Math.PI / 2);
  S([x + 4.8, y + 1.5, z + 2.4, x - 0.4, y + 1.0, z, 48], [x + 4.0, y + 1.45, z + 2.0, x - 0.4, y + 1.05, z, 42], 6);
  fade(1, 1.2);
  yield 1.6;
  yield speak(c.june, 'June', 'Mama. He\u2019s up.', 1.4);
  face(m, 1, 33, 0.95);
  yield 1.4;
  yield speak(m, 'Moses', 'What did I give you, the first night, to open that gate?', 3);
  face(p, -1, 32, 0.92);
  yield mine('Nothing. You told me you\u2019d been one day late.', 3);
  face(m, -1, 31, 0.92);
  yield 1.2;
  yield speak(m, 'Moses', 'All right, then. Come here.', 1.8);
  yield 0.6;
  two(p.pos, m.pos, y, 1, 2.4, 42, 36, 5);
  sound.play('cloth', { v: 0.8 });
  yield 2.4;
  alone(null, false);
  face(r, 1, 33, 0.95);
  yield speak(
    r,
    'Ruth Bell',
    'They burned the pulpit and left the walls. They\u2019ll come again. So I\u2019m done waiting for a newspaper.',
    5.2,
  );
  yield speak(
    r,
    'Ruth Bell',
    'Mr. Tully\u2019s waybill was in his coat. Your people don\u2019t go straight up the line. Everything stops at one place first.',
    6,
  );
  sound.play('paper', { v: 0.9 });
  face(p, 1, 31, 0.92);
  yield mine('Where?', 1);
  face(r, -1, 31, 0.92);
  yield speak(r, 'Ruth Bell', 'Mercy Landing. On the river. They hold a sale there, very private. They call it a charity.', 5);
  yield speak(m, 'Moses', 'We can\u2019t walk in to a thing like that.', 2.2);
  face(r, 1, 30, 0.9);
  yield speak(r, 'Ruth Bell', 'No. We\u2019ll have to be invited.', 2.4);
  S([x + 5.6, y + 1.2, z - 2.8, x - 1, y + 1.5, z + 0.4, 46], [x + 7.6, y + 2.6, z - 3.6, x - 1, y + 1.6, z + 0.4, 50], 9);
  yield 2;
  yield speak(c.june, 'June', 'Miss Ruth, is this the free part?', 2);
  yield 0.7;
  yield speak(r, 'Ruth Bell', 'We\u2019re making it, baby. Mind your shoes.', 2.6);
  yield 1.6;
  fade(0, 2.6);
  yield 3;
}
