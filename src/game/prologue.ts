import * as T from 'three';
import { G, later } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import { yawOf, dist2 } from '../core/math';
import { Npc } from '../actors/npc';
import type { Scene } from './cinematic';
import type { Chapter } from './chapter1';
import { fade, mine, pose, speak, sub } from './scenes';
/** THE PRICE OF A MAN. October 1857: an afternoon, an evening, a morning and a night. Ordinary work first, because that is what is taken. */
type Who = 'samuel' | 'sarah' | 'dinah' | 'amos' | 'rusk' | 'ashcroft';
const S = { x: -14, z: 112 };
/** the star he makes his son: five points, hammered flat, no bigger than a dollar */
export function ironStar(r = 0.05) {
  const sh = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2,
      q = i % 2 ? r * 0.45 : r;
    i ? sh.lineTo(Math.cos(a) * q, Math.sin(a) * q) : sh.moveTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  const g = new T.ExtrudeGeometry(sh, { depth: r * 0.22, bevelEnabled: true, bevelSize: r * 0.06, bevelThickness: r * 0.06, bevelSegments: 1 });
  g.translate(0, 0, -r * 0.11);
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x59606e, roughness: 0.55, metalness: 0.2 }));
  const e = new T.LineSegments(new T.EdgesGeometry(g, 30), new T.LineBasicMaterial({ color: 0x0c0a10 }));
  m.add(e);
  m.castShadow = true;
  m.name = 'ironStar';
  return m;
}
export const PRO = ['The forge', 'The quarters', 'The main house', 'An empty cabin'];
export class Prologue {
  who: Partial<Record<Who, Npc>> = {};
  star: T.Mesh | null = null;
  pumps = 0;
  bar = false;
  busy = false;
  constructor(private ch: Chapter) {}
  get step(): number {
    return this.ch.flags.pro || 0;
  }
  private npc(n: Who, x: number, z: number, yaw: number, idle = n === 'samuel' ? 'stand_k' : 'stand') {
    const c = new Npc(n, x, z, yaw);
    c.idle = idle;
    G.npcs.push(c);
    this.who[n] = c;
    return c;
  }
  drop() {
    this.star?.removeFromParent();
    this.star = null;
  }
  /** wire whatever this part of the prologue needs */
  build() {
    const st = this.step;
    this.pumps = 0;
    this.bar = this.busy = false;
    const H = (['day', 'dusk', 'morning', 'night'] as const)[st];
    G.stage.setHour(H);
    G.world.daylight(st === 0 || st === 2);
    G.world.ref.forgeLight.power = st === 0 ? 19 : 8;
    G.player.disarm = true;
    G.player.setLamp(false);
    if (st === 0) this.forge();
    if (st === 1) this.evening();
    if (st === 2) this.morning();
    if (st === 3) this.night();
  }
  // ---- one: the afternoon
  private forge() {
    const R = G.world.ref,
      ch = this.ch,
      y = G.world.floorAt(S.x, S.z);
    const sam = this.npc('samuel', S.x - 1.55, S.z - 1.0, 0.6);
    sam.mode = 'act';
    sam.play('sit', true);
    G.world.setDoor(R.door_smithy, true, true);
    G.use.add({
      id: 'p_bar',
      x: S.x + 3.3,
      y: y + 0.95,
      z: S.z - 1.9,
      r: 1.6,
      label: 'Take a bar of iron',
      when: () => !this.bar && !this.busy,
      act: () =>
        G.player.use(
          'pickup',
          0.8,
          () => {
            this.bar = true;
            sound.play('iron', { v: 0.7 });
            ch.goal('Put the iron in the fire and work the bellows.', { x: R.forge.x, z: R.forge.z - 1 });
            later(() => ch.say('Samuel', 'Why you got to make it hot first?'), 700);
            later(() => ch.say('Isaiah', 'Iron\u2019s stubborn. Heat makes it easier to bend.'), 3300);
          },
          { x: S.x + 3.6, z: S.z - 1.9 },
        ),
    });
    G.use.add({
      id: 'p_bellows',
      x: R.forge.x - 0.4,
      y: y + 0.8,
      z: R.forge.z - 1.6,
      r: 1.75,
      label: () => (this.pumps ? 'Work the bellows again' : 'Work the bellows'),
      when: () => this.bar && this.pumps < 3,
      act: () => {
        G.player.use(
          'bellows',
          1.1,
          () => {
            this.pumps++;
            ch.heat = this.pumps / 3;
            bus.emit('forge', ch.heat);
            if (this.pumps === 2) ch.say('Samuel', 'What if you get it too hot?');
            if (this.pumps === 3) {
              ch.say('Isaiah', 'Then you lose it. A little heat, it bends for you. Too much can destroy it.');
              ch.goal('Take the hot iron to the anvil and shape it.', R.anvil);
            }
          },
          { x: R.forge.x - 0.4, z: R.forge.z - 0.8 },
        );
        sound.play('whoosh', { x: R.forge.x, y: 1, z: R.forge.z, v: 1, r: 0.5 });
        later(() => {
          for (let i = 0; i < 16; i++) G.stage.fx.embers(R.forge.x, R.forge.y, R.forge.z, 0.4, 1);
          sound.play('ignite', { v: 0.5 });
        }, 500);
      },
    });
    G.use.add({
      id: 'p_anvil',
      x: R.anvil.x,
      y: y + 0.9,
      z: R.anvil.z,
      r: 1.7,
      prio: 0.3,
      label: 'Shape the iron',
      when: () => this.pumps >= 3 && !ch.flags.starMade && !ch.beat,
      act: () => {
        G.player.disarm = false;
        ch.startBeat(() => {
          ch.flags.starMade = 1;
          G.player.disarm = true;
          sound.play('water', { v: 0.8 });
          this.star = ironStar(0.05);
          this.star.position.set(R.anvil.x, R.anvil.y + 0.05, R.anvil.z);
          this.star.rotation.x = -Math.PI / 2;
          G.scene.add(this.star);
          ch.say('Samuel', 'That ain\u2019t a hinge.');
          later(() => ch.say('Isaiah', 'No. The hinges are for the Colonel. This one\u2019s for you.'), 2100);
          ch.goal('Give Samuel the star.', { x: S.x - 1.5, z: S.z - 1.0 });
        }, 3);
      },
    });
    G.use.add({
      id: 'p_give',
      x: S.x - 1.5,
      y: y + 0.8,
      z: S.z - 0.9,
      r: 1.8,
      prio: 0.4,
      label: 'Give Samuel the star',
      when: () => !!ch.flags.starMade && !this.busy,
      act: () => {
        this.busy = true;
        G.cine.play(this.theKey(), () => this.next(1));
      },
    });
  }
  *first(): Scene {
    const p = G.player,
      R = G.world.ref,
      y = G.world.floorAt(S.x, S.z),
      sam = this.who.samuel!;
    fade(0, 0);
    p.disarm = false;
    p.pos.set(-14.62, y, 112.92);
    p.yaw = 0;
    p.place();
    pose('forge', { loop: true, rate: 0.9 });
    const strike = () => {
      sound.play('anvil', { x: R.anvil.x, y: y + 0.9, z: R.anvil.z, v: 0.9, wet: 0.2 });
      G.stage.fx.sparks(R.anvil.x, R.anvil.y + 0.14, R.anvil.z, 16, 0, 0.6, -0.2, 1);
    };
    sam.play('sit', true);
    G.cam.shot0([-15.6, y + 1.0, 109.2, -15.3, y + 0.75, 111, 34]);
    yield 0.6;
    bus.emit('card', { a: 'Ashcroft Plantation, Louisiana', b: 'October 1857. Late in the day.' });
    for (let i = 0; i < 2; i++) {
      strike();
      yield 1.22;
    }
    // the boy first, then what the boy is looking at
    const h = sam.ch.bonePos('head');
    G.cine.shot([h.x + 1.0, h.y + 0.12, h.z + 1.25, h.x, h.y - 0.02, h.z, 34], [h.x + 0.85, h.y + 0.08, h.z + 1.1, h.x, h.y - 0.02, h.z, 30], 4.6);
    fade(1, 1.6);
    for (let i = 0; i < 3; i++) {
      strike();
      yield 1.22;
    }
    p.ch.an.set('both', 'forge', { loop: true, rate: 0.9, restart: true });
    G.cine.shot([-17.0, y + 1.15, 110.2, -14.6, y + 1.15, 113.1, 44], [-16.7, y + 1.25, 110.5, -14.6, y + 1.2, 113.1, 40], 5);
    for (let i = 0; i < 2; i++) {
      yield 0.222;
      strike();
      yield 1.0;
    }
    pose('stand', { loop: true });
    p.yaw = yawOf(sam.pos.x - p.pos.x, sam.pos.z - p.pos.z);
    p.place();
    yield speak(sam, 'Samuel', 'That\u2019s nine hinges. You said nine and then we\u2019d make something.', 3.6);
    yield mine('I did say that. Go on and sit still, then. Watch how it\u2019s done.', 3.2);
    p.disarm = true;
    p.act = 'none';
    p.pos.set(-13.3, y, 111.2);
    p.yaw = 1.9;
    p.place();
    G.cam.yaw = 1.9;
    G.cam.pitch = -0.08;
    G.cam.snap();
  }
  private *theKey(): Scene {
    const p = G.player,
      ch = this.ch,
      y = G.world.floorAt(S.x, S.z),
      sam = this.who.samuel!;
    bus.emit('objective', '');
    p.act = 'none';
    sam.put(S.x - 1.2, S.z - 0.95, 0.35);
    sam.mode = 'act';
    sam.play('stand_k', true);
    p.pos.set(S.x - 0.72, y, S.z - 0.02);
    p.yaw = yawOf(sam.pos.x - p.pos.x, sam.pos.z - p.pos.z);
    sam.yaw = p.yaw + Math.PI;
    p.place();
    pose('kneel_give', { loop: true, fade: 30 });
    this.drop();
    const st = (this.star = ironStar(0.05));
    const mid = { x: (sam.pos.x + p.pos.x) / 2, z: (sam.pos.z + p.pos.z) / 2 };
    // on his open palm
    p.ch.update(0.03);
    const palm = p.ch.bonePos('hand_R');
    st.position.set(palm.x + Math.sin(p.yaw) * 0.09, palm.y + 0.06, palm.z + Math.cos(p.yaw) * 0.09);
    st.rotation.set(-1.1, p.yaw, 0.2);
    G.scene.add(st);
    const ax = Math.cos(p.yaw),
      az = -Math.sin(p.yaw);
    G.cine.shot([mid.x - ax * 2.0, y + 1.2, mid.z - az * 2.0, mid.x, y + 0.98, mid.z, 40], [mid.x - ax * 1.75, y + 1.16, mid.z - az * 1.75, mid.x, y + 0.98, mid.z, 36], 5);
    sam.ch.morph('mouth', 0.1);
    sam.ch.morph('warm', 0.7);
    p.ch.morph('warm', 0.8);
    p.disarm = true;
    yield 1.4;
    yield speak(sam, 'Samuel', 'It\u2019s a star.', 1.6);
    st.removeFromParent();
    sam.ch.hold(st, 'pistol');
    st.position.multiplyScalar(0.9);
    sam.play('hold_k', true);
    pose('kneel_talk', { loop: true, fade: 5 });
    yield speak(sam, 'Samuel', 'Can you make anything out of iron?', 2.4);
    const f = p.ch.bonePos('head');
    const fx = Math.sin(p.yaw),
      fz = Math.cos(p.yaw);
    G.cine.shot([f.x + fx * 1.05 + ax * 0.32, f.y + 0.02, f.z + fz * 1.05 + az * 0.32, f.x, f.y + 0.03, f.z, 32], [f.x + fx * 0.95 + ax * 0.28, f.y + 0.02, f.z + fz * 0.95 + az * 0.28, f.x, f.y + 0.03, f.z, 28], 4);
    yield mine('Most things.', 1.6);
    const h = sam.ch.bonePos('head');
    G.cine.shot([h.x - fx * 0.62 - ax * 0.44, h.y - 0.03, h.z - fz * 0.62 - az * 0.44, h.x, h.y - 0.03, h.z, 40], [h.x - fx * 0.56 - ax * 0.4, h.y - 0.02, h.z - fz * 0.56 - az * 0.4, h.x, h.y - 0.02, h.z, 36], 4);
    sam.play('hold_up_k');
    yield speak(sam, 'Samuel', 'Can you make a key that opens every lock?', 3);
    f.copy(p.ch.bonePos('head'));
    G.cine.shot([f.x + fx * 0.95 + ax * 0.26, f.y + 0.01, f.z + fz * 0.95 + az * 0.26, f.x, f.y + 0.03, f.z, 28], [f.x + fx * 0.84 + ax * 0.22, f.y + 0.01, f.z + fz * 0.84 + az * 0.22, f.x, f.y + 0.03, f.z, 24], 5.4);
    p.ch.morph('warm', 0.45);
    yield 1.3;
    p.ch.morph('warm', 1);
    yield mine('Some locks ain\u2019t made of iron, son.', 3.4);
    yield 0.6;
    fade(0, 1);
    yield 1.1;
    p.ch.morph('warm', 0);
    void ch;
  }
  // ---- two: the evening
  private evening() {
    const c = G.world.ref.cab_q1,
      ch = this.ch,
      d = G.world.ref.door_q1;
    G.world.setDoor(G.world.ref.door_smithy, true, true);
    const sam = this.npc('samuel', -10.6, 102.8, Math.PI);
    sam.follow();
    const a = c.at(0.3, -0.9);
    this.npc('sarah', a.x, a.z, c.yaw);
    this.npc('dinah', 1.5, 88.6, 2.0);
    this.npc('amos', 11.6, 99.2, 0.6);
    const r = this.npc('rusk', 1.6, 72, 0);
    r.idle = 'o_guard';
    const talk = (id: string, n: Who, name: string, L: string[]) => {
      let k = 0;
      const q = this.who[n]!;
      G.use.add({
        id,
        x: q.pos.x,
        y: q.pos.y + 1.2,
        z: q.pos.z,
        r: 2,
        label: `Speak to ${name}`,
        when: () => k < L.length,
        act: () => {
          ch.say(name, L[k++]);
          q.talk(2);
        },
      });
    };
    talk('p_dinah', 'dinah', 'Dinah', ['Evening, Isaiah. Sarah\u2019s been asking after you. Go straight in.', 'I heard nothing and I said nothing. Same as you.']);
    talk('p_amos', 'amos', 'Amos', ['Rusk had the tools counted twice today.', 'When they count twice, it\u2019s because they\u2019re fixing to subtract.']);
    G.use.add({
      id: 'p_home',
      x: d.x,
      y: c.y + 1,
      z: d.z,
      r: 1.7,
      prio: 0.4,
      label: 'Go in',
      when: () => !this.busy,
      act: () => {
        this.busy = true;
        G.cine.play(this.supper(), () => this.next(2));
      },
    });
    let said = 0;
    ch.on('p_l1', () => ch.stage === 'pro' && G.player.pos.z < 99, () => {
      ch.say('Samuel', 'Which one\u2019s the star that don\u2019t move?');
      later(() => ch.say('Isaiah', 'North one. I\u2019ll show you when it\u2019s dark. Keep your voice low.'), 2900);
    });
    ch.on('p_l2', () => ch.stage === 'pro' && dist2(G.player.pos.x, G.player.pos.z, r.pos.x, r.pos.z) < 7.5, () => {
      if (said++) return;
      sub('Silas Rusk', 'Bell\u2019s at dark, smith. Count\u2019s at daylight. Be where I left you.', 4);
      r.talk(3);
      later(() => ch.say('Isaiah', 'Mr. Rusk.'), 4300);
    });
    ch.on('p_l3', () => ch.stage === 'pro' && dist2(G.player.pos.x, G.player.pos.z, G.world.ref.post.x, G.world.ref.post.z) < 7, () => ch.say('Isaiah', 'Don\u2019t look at that, Sam. Look at me.'));
  }
  private *supper(): Scene {
    const p = G.player,
      R = G.world.ref,
      c = R.cab_q1,
      sam = this.who.samuel!,
      sar = this.who.sarah!;
    const at = (x: number, z: number, h: number) => {
      const q = c.at(x, z, h);
      return [q.x, q.y, q.z];
    };
    const shot = (a: number[], b: number[], f: number) => [...at(a[0], a[1], a[2]), ...at(b[0], b[1], b[2]), f];
    fade(0, 0.5);
    yield 0.6;
    bus.emit('objective', '');
    G.world.setDoor(R.door_q1, false, true);
    const lamp = (this.lamp = G.world.lights.add(...(at(1.35, -1.2, 1.15) as [number, number, number]), 0xffa552, 13, 9, { flicker: 0.15, prio: 3 }));
    void lamp;
    let q = c.at(-0.55, 0.75);
    p.act = 'none';
    p.pos.set(q.x, c.y, q.z);
    p.yaw = c.yaw + Math.PI - 0.35;
    p.place();
    pose('stand', { loop: true });
    q = c.at(0.15, -0.65);
    sar.put(q.x, q.z, c.yaw - 0.35);
    sar.mode = 'act';
    sar.play('stand', true);
    // on the edge of the bed, feet not quite reaching the boards
    q = c.at(1.12, 0.72);
    sam.put(q.x, q.z, c.yaw - 1.9);
    sam.pos.y = c.y + 0.1;
    sam.mode = 'act';
    sam.play('sit', true);
    p.ch.morph('warm', 0.5);
    sar.ch.morph('warm', 0.35);
    sam.ch.morph('warm', 0.4);
    G.cine.shot(shot([-1.9, 0.1, 1.5], [0.6, -0.1, 1.05], 58), shot([-1.75, 0.05, 1.45], [0.6, -0.1, 1.08], 52), 7);
    fade(1, 1);
    yield 0.9;
    yield speak(sar, 'Sarah', 'Wash your hands, Samuel. Then your letters. Quiet ones.', 3.4);
    yield speak(sar, 'Sarah', 'I spoke to the man. He\u2019s taken people north before. He\u2019ll take us.', 4);
    const face = (n: { ch: any; yaw: number }, s: number, f: number, d = 0.9) => {
      const h = n.ch.bonePos('head'),
        ex = Math.sin(n.yaw),
        ez = Math.cos(n.yaw);
      const m = (k: number, ff: number) => [h.x + ex * k + ez * 0.3 * s, h.y + 0.03, h.z + ez * k - ex * 0.3 * s, h.x, h.y + 0.02, h.z, ff];
      G.cine.shot(m(d, f), m(d - 0.08, f - 4), 5);
    };
    face(p as any, 1, 34);
    yield mine('When?', 1.2);
    face(sar, -1, 34);
    yield speak(sar, 'Sarah', 'When there\u2019s no moon. Three nights.', 2.6);
    face(p as any, 1, 32);
    p.ch.morph('warm', 0);
    p.ch.morph('fear', 1);
    yield mine('He\u2019s nine, Sarah. They got dogs. They got every road there is.', 3.8);
    yield mine('Maybe in the spring. When the water\u2019s down.', 3);
    p.ch.morph('fear', 0.6);
    face(sar, -1, 32, 0.84);
    yield 0.7;
    yield speak(sar, 'Sarah', 'We keep waiting for the right time, Isaiah.', 3);
    yield speak(sar, 'Sarah', 'What if the right time is the time we got left?', 3.6);
    // the boy, making an S with his tongue between his teeth
    const h = sam.ch.bonePos('head');
    const e = c.at(0.2, -0.2, 1.3);
    G.cine.shot([e.x, e.y, e.z, h.x, h.y - 0.08, h.z, 36], [e.x, e.y - 0.05, e.z, h.x, h.y - 0.08, h.z, 32], 4);
    yield 2.4;
    G.cine.shot(shot([-1.6, -1.2, 1.55], [0.2, 0.2, 1.3], 48), shot([-1.5, -1.1, 1.52], [0.2, 0.2, 1.3], 44), 6);
    yield mine('Three nights.', 1.8);
    yield speak(sar, 'Sarah', 'Three nights.', 1.8);
    yield 0.8;
    fade(0, 1.6);
    yield 1.8;
    p.ch.morph('fear', 0);
    bus.emit('lines', ['They came before daylight.']);
    yield 3;
    bus.emit('lines', null);
    yield 0.4;
  }
  lamp: any = null;
  // ---- three: the morning
  private morning() {
    const c = G.world.ref.cab_q1,
      ch = this.ch,
      o = G.world.ref.oh;
    G.world.setDoor(G.world.ref.door_q1, true, true);
    this.npc('dinah', -11.6, 82.5, -1.9);
    const G0 = o.x - o.hx - 1.35;
    this.npc('ashcroft', G0, o.z + 0.1, -Math.PI / 2);
    const r = this.npc('rusk', o.x - o.hx - 4.3, o.z + 2.6, -Math.PI / 2 - 0.3);
    r.idle = 'o_guard';
    const g2 = new Npc('overseer', o.x - o.hx - 4.3, o.z - 2.8, -Math.PI / 2 + 0.3);
    g2.idle = 'o_guard';
    G.npcs.push(g2);
    void c;
    ch.on('p_m1', () => ch.stage === 'pro' && dist2(G.player.pos.x, G.player.pos.z, -11.6, 82.5) < 5.5, () => {
      ch.say('Dinah', 'They took them up to the house, Isaiah. Both of them. In the dark.');
      later(() => ch.say('Dinah', 'Walk. Don\u2019t you let them see you run.'), 4600);
      ch.goal('Go to the main house.', { x: o.x - o.hx - 5, z: o.z });
    });
    ch.on('p_m2', () => ch.stage === 'pro' && !this.busy && dist2(G.player.pos.x, G.player.pos.z, o.x - o.hx - 3, o.z) < 6.2, () => {
      this.busy = true;
      G.cine.play(this.price(g2), () => this.next(3));
    });
  }
  private *price(g2: Npc): Scene {
    const p = G.player,
      o = G.world.ref.oh,
      a = this.who.ashcroft!,
      r = this.who.rusk!,
      Y = G.world.floorAt;
    void Y;
    bus.emit('objective', '');
    const px = o.x - o.hx - 5.0,
      pz = o.z + 0.1;
    p.act = 'none';
    p.pos.set(px, G.world.floorAt(px, pz), pz);
    p.yaw = Math.PI / 2;
    p.place();
    pose('stand', { loop: true });
    a.mode = 'act';
    a.play('stand', true);
    const y = p.pos.y,
      ay = a.pos.y;
    // from behind him, looking up at all of it
    G.cine.shot([px - 2.6, y + 1.0, pz - 1.1, a.pos.x, ay + 1.7, a.pos.z, 46], [px - 2.3, y + 1.05, pz - 0.9, a.pos.x, ay + 1.6, a.pos.z, 42], 6);
    yield 0.8;
    yield mine('My wife. My boy. Where are they?', 2.8);
    const face = (n: any, s: number, f: number, d = 1) => {
      const h = n.ch.bonePos('head'),
        ex = Math.sin(n.yaw),
        ez = Math.cos(n.yaw);
      const m = (k: number, ff: number) => [h.x + ex * k + ez * 0.3 * s, h.y - 0.02, h.z + ez * k - ex * 0.3 * s, h.x, h.y + 0.02, h.z, ff];
      G.cine.shot(m(d, f), m(d - 0.1, f - 4), 5.5);
    };
    face(a, 1, 34);
    yield speak(a, 'Colonel Ashcroft', 'Transferred. The woman and the child both.', 3.2);
    face(p, -1, 34);
    p.ch.morph('strain', 0.4);
    yield mine('Transferred where?', 1.8);
    face(a, 1, 32);
    yield speak(a, 'Colonel Ashcroft', 'It is not a thing you need to know. You have hinges to finish.', 4);
    face(p, -1, 32, 0.92);
    p.ch.morph('strain', 0.7);
    yield mine('That\u2019s my wife. That\u2019s my son.', 2.8);
    face(a, 1, 30, 0.86);
    yield 0.6;
    yield speak(a, 'Colonel Ashcroft', 'You\u2019re confusing what you love with what you own.', 4);
    // he is halfway up the steps before anybody moves
    face(p, -1, 28, 0.86);
    yield 1.0;
    G.cine.shot([px + 0.4, y + 1.0, pz + 5.2, px + 1.6, y + 1.2, pz, 48], [px + 0.8, y + 1.0, pz + 4.6, px + 1.9, y + 1.2, pz, 44], 2);
    p.walkTo = { x: px + 1.9, z: pz, run: true };
    p.act = 'none';
    r.walk(px + 1.0, pz + 1.0, true);
    g2.walk(px + 1.0, pz - 1.0, true);
    yield 0.62;
    p.walkTo = null;
    p.vel.set(0, 0, 0);
    r.stay();
    r.play('o_swing', false, { rate: 1.6 });
    yield 0.4;
    sound.play('hit_blunt', { v: 1 });
    sound.play('isa_hurt', { v: 0.9 });
    G.cam.shake(0.6);
    fade(0, 0.08);
    yield 0.9;
    const kx = px - 0.4;
    p.pos.set(kx, G.world.floorAt(kx, pz), pz);
    p.yaw = Math.PI / 2;
    p.place();
    pose('n_hurt', { loop: true, fade: 60 });
    pose('kneel_loop', { loop: true, fade: 60 });
    r.put(kx - 0.35, pz + 0.72, Math.PI / 2 - 0.5);
    g2.put(kx - 0.35, pz - 0.72, Math.PI / 2 + 0.5);
    for (const n of [r, g2]) {
      n.mode = 'act';
      n.play('o_guard', true);
    }
    // his boots, then up
    G.cine.shot([kx + 2.1, y + 0.32, pz + 0.7, kx, y + 0.9, pz, 52], [kx + 1.85, y + 0.36, pz + 0.6, kx, y + 0.92, pz, 47], 6);
    fade(1, 0.9);
    yield 1.4;
    yield sub('Colonel Ashcroft', 'Put him back to his work, Mr. Rusk. He is worth nothing to me broken.', 4.2);
    yield sub('Silas Rusk', 'You heard the Colonel. Get up, smith.', 2.6);
    yield mine('Where\u2026 are they.', 2.2);
    p.ch.morph('strain', 0);
    fade(0, 1.6);
    yield 2;
  }
  // ---- four: the night
  private night() {
    const c = G.world.ref.cab_q1,
      ch = this.ch;
    let n = 0;
    this.lamp ??= G.world.lights.add(c.at(1.35, -1.2).x, c.y + 1.15, c.at(1.35, -1.2).z, 0xffa552, 7, 8, { flicker: 0.15, prio: 3 });
    this.lamp.power = 7;
    this.lamp.on = true;
    const look = (id: string, x: number, z: number, h: number, label: string, line: string) => {
      const q = c.at(x, z, h);
      let done = false;
      G.use.add({
        id,
        x: q.x,
        y: q.y,
        z: q.z,
        r: 1.25,
        label,
        when: () => !done && !this.busy,
        act: () => {
          done = true;
          n++;
          ch.say('Isaiah', line);
        },
      });
    };
    look('p_shawl', 0.6, -1.6, 1.1, 'Sarah\u2019s shawl', 'It\u2019s cold out. She\u2019d have taken it, if they\u2019d let her.');
    look('p_herbs', -1.9, 0.6, 0.5, 'Sarah\u2019s jars', 'Yarrow. Willow bark. Everything right where her hands left it.');
    const q = c.at(1.75, 0.75, 0.5);
    G.use.add({
      id: 'p_lesson',
      ...q,
      r: 1.4,
      prio: 0.2,
      label: 'Samuel\u2019s lesson',
      when: () => !this.busy,
      act: () => {
        this.busy = true;
        ch.doc('lesson');
        ch.on('p_after', () => G.mode === 'play' && !ch.reading, () => G.cine.play(this.pocket(), () => this.out()));
      },
    });
    void n;
  }
  private *pocket(): Scene {
    const c = G.world.ref.cab_q1,
      p = G.player;
    bus.emit('objective', '');
    const q = c.at(1.2, 0.05);
    p.act = 'none';
    p.pos.set(q.x, c.y, q.z);
    const b = c.at(1.75, 0.75, 0.5);
    p.yaw = yawOf(b.x - q.x, b.z - q.z);
    p.place();
    pose('kneelfix', { loop: true, fade: 40 });
    this.drop();
    const st = (this.star = ironStar(0.05));
    st.position.set(b.x, b.y + 0.0, b.z);
    st.rotation.x = -Math.PI / 2 + 0.25;
    G.scene.add(st);
    const e = c.at(1.1, 1.25, 0.82);
    G.cine.shot([e.x, e.y, e.z, b.x, b.y, b.z, 26], [e.x + (b.x - e.x) * 0.25, e.y - 0.04, e.z + (b.z - e.z) * 0.25, b.x, b.y, b.z, 22], 4);
    sound.play('paper', { v: 0.5 });
    yield 3;
    st.visible = false;
    sound.play('iron', { v: 0.16, r: 1.6 });
    const h = p.ch.bonePos('head'),
      ex = Math.sin(p.yaw),
      ez = Math.cos(p.yaw);
    G.cine.shot([h.x + ex * 0.95 - ez * 0.4, h.y - 0.1, h.z + ez * 0.95 + ex * 0.4, h.x, h.y, h.z, 34], [h.x + ex * 0.85 - ez * 0.36, h.y - 0.1, h.z + ez * 0.85 + ex * 0.36, h.x, h.y, h.z, 30], 5);
    p.ch.morph('strain', 0.35);
    yield 3.4;
    G.inv.add('star', 1);
    fade(0, 1.6);
    yield 2.2;
    p.ch.morph('strain', 0);
    sound.sting('coda', 0);
    bus.emit('lines', ['Three weeks later.']);
    yield 3.2;
    bus.emit('lines', null);
    yield 0.5;
  }
  /** move to the next part: the player keeps nothing but what the story gave him */
  next(k: number) {
    const ch = this.ch;
    ch.flags.pro = k;
    ch.rebuild('pro');
    const p = G.player,
      c = G.world.ref.cab_q1;
    fade(0, 0);
    if (k === 1) {
      p.reset(-11.5, 103.4, Math.PI);
      G.cam.yaw = Math.PI * 0.97;
      bus.emit('card', { a: 'Evening', b: 'The same day' });
    } else {
      const q = c.at(0.4, -0.4);
      p.reset(q.x, q.z, c.yaw);
      G.cam.yaw = c.yaw;
      if (k === 2) bus.emit('card', { a: 'Morning', b: '' });
      if (k === 3) bus.emit('card', { a: 'Night', b: '' });
    }
    p.disarm = true;
    G.cam.pitch = -0.05;
    G.cam.snap();
    this.enter();
    G.stage.fogNow();
    fade(1, 1.4);
    later(() => ch.stage === 'pro' && G.mode === 'play' && ch.checkpoint(), 500);
  }
  enter() {
    const ch = this.ch,
      c = G.world.ref.cab_q1,
      d = G.world.ref.door_q1,
      st = this.step;
    if (st === 0) {
      if (ch.flags.starMade) delete ch.flags.starMade;
      ch.goal('Take a bar of iron from the bench.', { x: S.x + 3.3, z: S.z - 1.9 });
      bus.emit('tip', G.input.device === 'touch' ? 'Left thumb walks. Right thumb looks. Tap the hand to use what is in front of you.' : `Walk with ${G.input.device === 'pad' ? 'the left stick' : 'W A S D'} and look around. [${G.input.label('interact')}] uses what is in front of you.`);
    }
    if (st === 1) ch.goal('Walk Samuel home before the bell.', { x: d.x, z: d.z });
    if (st === 2) {
      ch.goal('Find Sarah and Samuel.', { x: -11.6, z: 82.5 });
      later(() => ch.say('Isaiah', 'Sarah?'), 1400);
      later(() => ch.say('Isaiah', '\u2026Sam?'), 3600);
    }
    if (st === 3) ch.goal('Go to the bed.', c.at(1.75, 0.75));
  }
  /** leave the prologue behind, by playing it or by choosing not to */
  out() {
    const ch = this.ch;
    this.end();
    if (!G.inv.has('star')) G.inv.add('star', 1);
    if (!G.inv.s.docs.includes('lesson')) G.inv.s.docs.push('lesson');
    ch.begin();
    if (!G.inv.s.docs.includes('h:reading')) G.inv.s.docs.push('h:reading');
  }
  end() {
    this.drop();
    if (this.lamp) G.world.lights.remove(this.lamp);
    this.lamp = null;
    G.stage.setHour('night');
    G.world.daylight(false);
    G.player.disarm = false;
    this.who = {};
  }
}
