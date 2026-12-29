import * as T from 'three';
import { G, later, newStats } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Want } from '../audio/score';
import { clamp, damp, dist2, lerp, rnd, wrap, yawOf } from '../core/math';
import { Enforcer } from '../actors/enforcer';
import { Eternal } from '../actors/eternal';
import { Hollow } from '../actors/foes';
import { Npc } from '../actors/npc';
import type { CastName } from '../actors/character';
import { Chapter, type SaveState, type Stage, type Stage9 } from './chapter1';
import { freshInv, type InvState } from './inventory';
import { settings } from '../core/settings';
import { FORKS9, HEART9, ISLES, MIND9, PARLOR9, TRUNK9, WARD } from '../world/deep';
import * as scenes from './scenes9';
import { put } from './scenes8';
export const ORDER9: Stage[] = ['drift9', 'ward9', 'parlor9', 'heart9', 'end'];
const KIT = (): InvState => ({
  ...freshInv(),
  slots: [
    { id: 'hammer', n: 1 },
    { id: 'knife', n: 1 },
    { id: 'revolver', n: 1 },
    { id: 'shotgun', n: 1 },
    { id: 'ball', n: 14 },
    { id: 'shell', n: 7 },
    { id: 'salve', n: 2 },
    { id: 'cloth', n: 1 },
  ],
  quest: ['star', 'names', 'bread8'],
  mags: { revolver: 5, shotgun: 2 },
  quick: ['hammer', 'revolver', 'shotgun', 'knife'],
  up: ['awake', 'aware', 'resist', 'disrupt'],
});
/** what they were called, before they were counted */
const CALLED = ['Cato', 'Phillis', 'Jupiter', 'Milly', 'Scipio', 'Nell', 'Abram', 'Candace', 'Elbert', 'Sukey', 'Peter', 'Dilsey', 'Moriah', 'Isom', 'Patience', 'Big Sam', 'Lucinda', 'Prince'];
const THANKS = [
  'Say it again. My name. Say it again.',
  'It\u2019s quiet. Lord, it\u2019s quiet.',
  'I was at the wash. I had my hands in the water.',
  'I\u2019m cold. Thank God. I\u2019m cold.',
  'Is it still October?',
  'I could hear you coming. Everybody could.',
  'Thirty-one. I\u2019m thirty-one years old. I remember that.',
  'I had a little girl with me.',
  'I didn\u2019t want to. I want you to know I didn\u2019t want to.',
  'Go on. I\u2019m all right here. Go on.',
];
/** the six who were strapped down in the ward, and what can be heard of each by somebody who listens */
const HELD: { id: string; nm: string; cast: CastName; who: string; t: string; say: string }[] = [
  { id: 'se0', nm: 'Primus', cast: 'hollow_a' as CastName, who: 'A woman, laughing', t: 'Primus Tate, you get down off that roof before you come through it!', say: 'I never did come through it. Tell her. I never did.' },
  { id: 'se2', nm: 'Dorcas', cast: 'hollow_b' as CastName, who: 'Somebody at a door', t: 'Dorcas? Dorcas, it\u2019s only me. Bring the light.', say: 'I\u2019ve got the light. I\u2019ve got it. Who\u2019s there?' },
  { id: 'sw0', nm: 'Wash', cast: 'hollow_a' as CastName, who: 'Children, a whole row of them', t: 'Not it! Not it! Not it! Wash is it!', say: 'I was always it.' },
  { id: 'sw1', nm: 'Hagar', cast: 'hollow_b' as CastName, who: 'An old man, very quiet', t: 'Hagar, that\u2019s the best thing I ever ate, and I wouldn\u2019t say so in front of your mother.', say: 'He said that. Nineteen years, and he said it the once.' },
  { id: 'sw2', nm: 'Old Ben', cast: 'hollow_a' as CastName, who: 'A boy', t: 'Ben, how\u2019d you get so old? Ben? Can I be old?', say: 'I told him yes. I told him, you be just as old as you like.' },
];
/** a boy counting, and something that is trying to sound like one */
const COUNT: [string[], string[]][] = [
  [
    ['Forty. Forty-one. Forty-two.', 'Forty-three. Forty-four. Forty-five.', 'Forty-six. Forty-seven. Forty-eight.'],
    ['Forty. Forty-one. Forty-three.', 'Forty-four. Forty-six. Forty-seven.', 'Forty-eight. Forty-nine. Fifty-one.'],
  ],
  [
    ['Sixty-eight. Sixty-nine. Seventy.', 'Seventy-one. Seventy-two. Seventy-three.', 'Seventy-four. Seventy-five. Seventy-six.'],
    ['Sixty-eight. Sixty-nine. Seventy-one.', 'Seventy-two. Seventy-four. Seventy-five.', 'Seventy-six. Seventy-eight. Seventy-nine.'],
  ],
  [
    ['One\u2026\u2026\u2026\u2026 two. Three. Four.', 'One\u2026\u2026\u2026\u2026 two. Three.'],
    ['One. Two. Three. Four.', 'One. Two. Three.'],
  ],
];
const PLATES = ['sarah', 'samuel', 'isaiah'] as const;
/** Chapter Nine, The Last Master */
export class Chapter9 extends Chapter {
  n = 9;
  guards = 'Steward';
  who9: Record<string, Npc> = {};
  /** the bucket is going up */
  rise9 = 0;
  /** the lamp in the middle of the ward */
  eye = { a: 0, v: 0.36, k: 0, held: 0, rest: 0 };
  /** the last of them he got to stand, while the master is down on his knees about it */
  private lastUp = -1;
  private near: T.Object3D[] = [];
  private countT = 0;
  private countN = 0;
  private queue: string[] = [];
  private callT = 0;
  private blows: number[] = [0, 0, 0];
  private open9 = 0;
  constructor() {
    super();
    const on = (k: string, f: (v: any) => void) => bus.on(k, (v: any) => G.ch === (this as any) && f(v));
    on('killed', ({ e }: any) => {
      if (!e.id?.startsWith('g9_')) return;
      // told to get up, they get up. It takes more than one death to be let off
      const k = (e.up9 = (e.up9 || 0) + 1);
      e.riseAt = k > (settings.difficulty === 'story' ? 1 : 2) ? -1 : 8.5;
      this.once('h9_up', () => later(() => this.stage === 'heart9' && this.how(1), 6500));
    });
    on('risen', (e: any) => {
      if (e.id?.startsWith('g9_') && this.who9.ashcroft && rnd.next() < 0.6) this.say('Colonel Ashcroft', rnd.pick(['Up.', 'Nobody told you to stop.', 'On your feet.', 'Again.']), 1.2);
    });
    on('freed', (e: any) => {
      this.dead.add(e.id);
      this.count();
      this.say(e.nm, this.thanks(), 2.6);
      if (e.id?.startsWith('g9_')) this.gone(e.id);
    });
    on('disrupted', () => {
      if (G.inv.s.up.includes('liberate')) this.once('h9_call', () => bus.emit('tip', this.tell9(1)));
    });
    on('collared', () => this.once('h8_collar', () => bus.emit('tip', 'Heavy hammer blows break the lock on an iron collar.')));
    on('eterndoes', (k: string) => this.does(k));
    on('eternjoined', () => {
      if (this.flags.phase9 !== 2) return;
      this.flags.phase9 = 2.5;
      later(() => this.stage === 'heart9' && G.cine.play(scenes.inside(this), () => this.begin3()), 700);
    });
    on('eternspent', () => {
      if (this.flags.phase9 !== 3) return;
      this.flags.phase9 = 4;
      this.goal('');
      later(() => this.stage === 'heart9' && G.cine.play(scenes.beggar(this), () => this.quiet9()), 900);
    });
    on('echo', (e: any) => {
      const h = HELD.find((q) => 'n9_' + q.id === e.id);
      if (h) {
        this.flags['nm_' + h.id] = 1;
        this.checkpointSoon();
      }
    });
  }
  private key(k: string) {
    return G.input.device === 'touch' ? '' : G.input.label(k as any);
  }
  /** the same two things, told for whichever hands are holding it */
  private tell9(k: number) {
    const s = this.key('sense'),
      i = this.key('interact');
    if (!k)
      return s
        ? `Press [${s}] to listen, and go close to them. You may hear somebody call them by name. Then hold [${i}] to call them back.`
        : 'Tap Listen, and go close to them. You may hear somebody call them by name. Then hold the gold button to call them back.';
    return s
      ? `While they are on their knees, go to one and hold [${i}] to call them back. They will not get up against you again.`
      : 'While they are on their knees, go to one and hold the gold button to call them back. They will not get up against you again.';
  }
  private how(k: number) {
    const s = this.key('sense'),
      i = this.key('interact');
    if (k === 1)
      bus.emit(
        'tip',
        s
          ? `He can make them get up again. Press [${s}] to listen, [${i}] to break their hold, then hold [${i}] beside each one to call them back by name.`
          : 'He can make them get up again. Tap Listen, press the gold button to break their hold, then hold it beside each one to call them back by name.',
      );
    if (k === 2) bus.emit('tip', 'It is feeding him. Three roots have come up out of the floor. Cut each one with the hammer, and he drops to his knees.');
    if (k === 3) bus.emit('tip', 'Nothing hurts him here while they are holding him up. Go to each of the four islands and call the one who is there. When he falls, get to him and hit him before he can stand.');
  }
  private thanks() {
    const F = this.flags;
    F.th9 = (F.th9 || 0) + 1;
    return THANKS[(F.th9 - 1) % THANKS.length];
  }
  private count() {
    this.flags.freed9 = (this.flags.freed9 || 0) + 1;
  }
  helper() {
    return false;
  }
  idx(s: Stage = this.stage) {
    return ORDER9.indexOf(s);
  }
  say(who: string, t: string, d?: number) {
    super.say(who, t, d);
    const w = { 'Colonel Ashcroft': 'ashcroft', Jonas: 'father', Jeremiah: 'jeremiah', Sarah: 'sarah', Samuel: 'samuel', 'The boy': 'young' }[who] || who;
    this.who9[w]?.talk(d ?? 1.3 + t.length * 0.05);
  }
  // ---------------------------------------------------------------- beginning
  start(c8: SaveState | null) {
    const o = c8?.flags || {};
    this.flags = {
      told: o.told ?? 1,
      caleb: o.caleb ?? 'beside',
      names5: o.names5 ?? 1,
      abby: o.abby ?? 1,
      books7: o.books7 ?? 1,
      hands8: o.hands8 ?? 1,
      burnt8: o.burnt8 ?? 0,
      hint_over: 1,
      hint_bare: 1,
      ...(c8 ? { hint_kneel: 1, hint_bleed: 1, hint_stir: 1, hint_fists: 1, hint_cover: 1, hint_mud: 1, h8_collar: 1 } : {}),
    };
    this.dead.clear();
    this.headshots = 0;
    G.stats = newStats();
    G.use.taken.clear();
    this.stage = 'drift9';
    this.reset();
    G.inv.load(c8 ? c8.inv : KIT());
    for (const w of ['knife', 'revolver', 'shotgun']) if (!G.inv.has(w)) G.inv.add(w, 1);
    for (const u of ['awake', 'aware', 'resist', 'disrupt']) if (!G.inv.s.up.includes(u)) G.inv.s.up.push(u);
    if (G.inv.count('ball') < 10) G.inv.add('ball', 10 - G.inv.count('ball'));
    if (G.inv.count('shell') < 5) G.inv.add('shell', 5 - G.inv.count('shell'));
    if (!G.inv.count('salve')) G.inv.add('salve', 1);
    const p = G.player,
      s = G.world.ref.start;
    p.hp = 100;
    p.stam = 100;
    p.bleeding = false;
    p.reset(s.x, s.z, Math.PI);
    this.build('drift9');
    this.preludes('drift9');
    this.spawn('room9');
    G.stage.fogNow();
    G.cine.play(scenes.under(this), () => {
      this.enter('drift9', false);
      this.checkpoint();
      this.learn('saltpeter');
    });
  }
  async newGame() {
    this.start(null);
  }
  protected reset() {
    super.resetBase();
    const R = G.world.ref,
      F = this.flags;
    G.stage.setHour('night');
    G.world.daylight(false);
    G.stage.rain.u.amount.value = 0;
    this.who9 = {};
    this.near = [];
    this.rise9 = 0;
    this.lastUp = -1;
    this.queue = [];
    this.callT = 0;
    this.blows = [0, 0, 0];
    this.countT = 2;
    this.open9 = 0;
    this.eye = { a: 0, v: 0.36, k: 0, held: 0, rest: 0 };
    R.eye9.set(!F.dark9);
    R.lift9.g.position.y = R.lift9.y;
    R.hedge9.set((F.phase9 || 0) >= 4 ? 1 : 0);
    this.open9 = (F.phase9 || 0) >= 4 ? 1 : 0;
    for (const q of R.heart9.feeders) this.feeder(q, false);
    G.world.setDoor(R.door_ward9, !!F.gate9, true);
    G.world.setDoor(R.door_far9, F.papers9 !== undefined, true);
    for (const i of Object.values(R.isles9) as any[]) i.L.power = 7;
  }
  private feeder(q: any, on: boolean) {
    q.m.visible = on;
    q.col.on = on;
    q.L.power = on ? 26 : 0;
  }
  leave() {
    this.who9 = {};
    this.near = [];
  }
  wipe() {
    super.wipe();
    this.who9 = {};
  }
  async retry() {
    const F = this.flags,
      l = this.last;
    if (l) {
      if (this.stage === 'heart9' && l.stage === 'heart9') {
        F.tries9 = (F.tries9 || 0) + 1;
        l.flags.tries9 = F.tries9;
        // nobody who has been called back has to be called again, and what has been cut stays cut
        for (const k of ['phase9', 'gone9', 'fed9', 'stood9', 'freed9', 'th9', 'h9_up', 'h9_call']) if (F[k] !== undefined) l.flags[k] = structuredClone(F[k]);
        if (l.flags.phase9 === 2.5) l.flags.phase9 = 3;
        l.p.hp = 100;
      }
      if (!l.inv.slots.some((s) => s.id === 'salve')) l.inv.slots.push({ id: 'salve', n: 1 });
    }
    await super.retry();
  }
  // ---------------------------------------------------------------- people
  need(n: string, x: number, z: number, key = n) {
    let w = this.who9[key];
    if (!w) {
      w = this.who9[key] = new Npc(n as CastName, x, z, 0);
      G.npcs.push(w);
    }
    return w;
  }
  drop(n: string) {
    const w = this.who9[n];
    if (!w) return;
    delete this.who9[n];
    const i = G.npcs.indexOf(w);
    if (i >= 0) G.npcs.splice(i, 1);
    w.dispose();
  }
  clearFoes() {
    for (const e of G.enemies) e.dispose();
    G.enemies.length = 0;
    G.pursuit.reset();
  }
  /** nobody else is in the picture */
  hush9(v: boolean) {
    if (v) this.near = G.enemies.map((e) => e.ch.body);
    for (const o of this.near) o.visible = !v;
    if (!v) this.near = [];
  }
  calm9(n: Npc) {
    n.ch.ownMats?.();
    const m = (n.ch as any).mats?.skin;
    if (m?.emissive) m.emissiveIntensity = 0;
  }
  /** him, on his boards, with the whole of it behind him */
  master9(a: Npc) {
    put(a, -2.0, TRUNK9.z + 4.6, 0.1);
  }
  old9(a: Npc) {
    a.ch.g.scale.setScalar(0.96);
  }
  boy9() {
    const h = G.world.ref.heart9.samuel,
      s = this.need('samuel', h.x, h.z);
    put(s, h.x, h.z, Math.PI, 'hold_k');
    s.pos.y = s.ch.g.position.y = h.y;
    return s;
  }
  eternal9() {
    if (!G.boss) (G as any).boss = new Eternal(0, TRUNK9.z + 8, 0);
    return G.boss as any as Eternal;
  }
  unboss9() {
    G.boss?.dispose();
    (G as any).boss = null;
  }
  isles9() {
    const I = G.world.ref.isles9;
    return ISLES.map((q) => ({ x: I[q.id].x, y: I[q.id].y, z: I[q.id].z }));
  }
  /** the four places, and who is in them */
  mind9(on: boolean) {
    const I = G.world.ref.isles9,
      F = this.flags;
    this.flags.in9 = on ? 1 : 0;
    if (!on) {
      for (const n of ['young', 'father', 'sarah', 'son', 'jeremiah']) this.drop(n);
      this.boy9();
      return;
    }
    this.drop('samuel');
    this.clearFoes();
    const up = (id: string) => (F.stood9 || []).includes(id);
    const set = (n: string, id: string, u: number, v: number, key = n) => {
      const q = I[id],
        w = this.need(n, q.who.x, q.who.z, key),
        c = Math.cos(q.yaw),
        s = Math.sin(q.yaw);
      put(w, q.who.x + u * c + v * s, q.who.z - u * s + v * c, q.yaw, up(id) ? 'stand' : 'kneel_loop');
    };
    set('young', 'child', 0, 0);
    set('father', 'father', 0, 0);
    set('jeremiah', 'yard', 0, 0);
    set('sarah', 'home', -0.4, 0.3);
    set('samuel', 'home', 0.5, 0.4, 'son');
    for (const q of ISLES) I[q.id].L.power = up(q.id) ? 24 : 7;
  }
  // ---------------------------------------------------------------- everything that can be touched
  protected build(at: Stage) {
    const R = G.world.ref,
      U = G.use,
      F = this.flags,
      p = G.player,
      self = this,
      item = U.item.bind(U);
    const hot = () => G.pursuit.level >= 5;
    const C = R.ward.cells;
    const look = (id: string, w: any, r: number, label: string, doc: string, when: () => boolean, say = '', l = '') =>
      U.add({
        id: 'lk9_' + id,
        ...w,
        r,
        label,
        when: () => !F['l_' + id] && when() && !this.bg,
        act: () => {
          F['l_' + id] = 1;
          if (doc) this.doc(doc);
          if (l) this.learn(l);
          if (say) this.say('Isaiah', say, 3.6);
          this.checkpointSoon();
        },
      });
    const rec = C.records.spot;
    look('smith', { x: rec.x, y: C.records.y + 0.9, z: rec.z }, 2.2, 'Read the file on top', 'isaiah9', () => this.idx() < 3, 'They left me there. They sat back to see what I\u2019d do.');
    look('family', { x: rec.x, y: C.records.y + 0.9, z: rec.z }, 2.2, 'Read the two underneath', 'family9', () => !!F.l_smith && this.idx() < 3);
    look('letter', { ...R.parlor9.papers, x: R.parlor9.papers.x + 0.5 }, 2.2, 'Read the letter on the table', 'letter9', () => F.papers9 !== undefined, 'Forty people. And he\u2019s sorry about the carpet.');
    // ---- the ward
    U.add({
      id: 'easter9',
      x: C.se.held[1].x,
      y: C.se.y + 0.9,
      z: C.se.held[1].z,
      r: 2.4,
      prio: 2,
      label: 'Kneel down by her',
      when: () => this.stage === 'ward9' && !F.easter9,
      act: () => {
        if (hot()) return this.say('Isaiah', 'Not with them at my back.', 1.4);
        F.easter9 = 1;
        G.cine.play(scenes.easter(this), () => {
          if (!G.inv.s.up.includes('liberate')) G.inv.s.up.push('liberate');
          this.count();
          bus.emit('toast', 'Liberation: call them back by name');
          later(() => this.stage === 'ward9' && bus.emit('tip', this.tell9(0)), 900);
          this.wardGoal();
          this.checkpointSoon();
        });
      },
    });
    for (const h of HELD) {
      const cell = C[h.id.slice(0, 2)],
        q = cell.held.find((k: any) => k.id === h.id);
      U.add({
        id: 'held_' + h.id,
        x: q.x,
        y: cell.y + 0.9,
        z: q.z,
        r: 1.9,
        prio: 1,
        label: () => (F['nm_' + h.id] ? `Call ${h.nm} back` : 'Listen for a name'),
        hold: 0.8,
        when: () => this.stage === 'ward9' && !!F.easter9 && !F['up_' + h.id],
        act: () => {
          if (!F['nm_' + h.id]) return void bus.emit('tip', this.tell9(0));
          F['up_' + h.id] = 1;
          this.count();
          const w = this.who9[h.id];
          sound.play('choir', { v: 0.7, r: 1.7 });
          sound.play('chain', { x: q.x, y: cell.y + 1, z: q.z, v: 0.8, r: 1.4 });
          G.stage.fx.embers(q.x, cell.y + 1.1, q.z, 0.5, 16);
          if (w) {
            this.calm9(w);
            w.play('kneel_talk', true);
            w.talk(2.4);
          }
          this.say(h.nm, h.say, 3.2);
          if (F.freed9 === 6) later(() => this.say('Isaiah', 'That\u2019s all of them. That\u2019s everybody in here.', 2.2), 3600);
          this.wardGoal();
          this.checkpointSoon();
        },
        tick: () => sound.play('heart', { v: 0.7, gap: 0.3 }),
      } as any);
    }
    for (const id of PLATES)
      U.add({
        id: 'plate_' + id,
        x: C[id].plate.x,
        y: C[id].y + 1.0,
        z: C[id].plate.z,
        r: 2.0,
        prio: 1,
        label: `Take the plate with ${id === 'isaiah' ? 'his own name' : id[0].toUpperCase() + id.slice(1) + '\u2019s name'} on it`,
        when: () => this.stage === 'ward9' && !F['pl_' + id],
        act: () =>
          p.use(
            'interact',
            0.7,
            () => {
              F['pl_' + id] = 1;
              sound.play('unlock', { v: 0.7 });
              G.inv.add('plates9', 1);
              bus.emit('got', { item: 'plates9', n: 1 });
              this.say(
                'Isaiah',
                { sarah: 'A clothesline, and nowhere to hang it. They built her a cage out of what she likes.', samuel: 'Blocks. He\u2019s nine. He\u2019s been shoeing mules.', isaiah: 'Nobody\u2019s slept in this one. They\u2019ve only tried the straps.' }[id],
                3.4,
              );
              this.wardGoal();
              this.checkpointSoon();
            },
            { x: C[id].plate.x, z: C[id].plate.z },
          ),
      });
    U.add({
      id: 'hang9',
      x: R.gate9.x,
      y: R.gate9.y + 1.2,
      z: R.gate9.z + 0.5,
      r: 2.1,
      prio: 2,
      label: () => (this.plates() === 3 ? 'Hang the three plates' : 'Look at the door'),
      when: () => this.stage === 'ward9' && !F.gate9,
      act: () => {
        if (this.plates() < 3) return this.say('Isaiah', 'Three hooks, and no names on them. It wants all of us or none.', 2.8);
        if (hot()) return this.say('Isaiah', 'Not with them at my back.', 1.4);
        p.use(
          'interact',
          1.1,
          () => {
            F.gate9 = 1;
            G.inv.take('plates9', 3);
            sound.play('ratchet', { x: R.gate9.x, y: R.gate9.y + 1, z: R.gate9.z, v: 1 });
            G.world.setDoor(R.door_ward9, true);
            this.say('Isaiah', 'There\u2019s carpet. Why is there carpet?', 2.2);
            this.to('parlor9');
          },
          { x: R.gate9.x, z: R.gate9.z - 1 },
        );
      },
    } as any);
    U.add({
      id: 'lens9',
      x: WARD.x,
      y: R.ward.y + 1.2,
      z: WARD.z,
      r: 3.3,
      prio: 1.2,
      label: 'Break the lamp',
      when: () => this.stage === 'ward9' && !F.dark9,
      act: () => p.use('heavy', 0.7, () => this.blind(), { x: WARD.x, z: WARD.z }),
    });
    // ---- what it feeds him through
    R.heart9.feeders.forEach((q: any, i: number) =>
      U.add({
        id: 'feed9_' + i,
        x: q.x,
        y: q.y + 1.0,
        z: q.z,
        r: 2.1,
        prio: 2,
        label: 'Strike the root',
        when: () => this.stage === 'heart9' && F.phase9 === 2 && !(F.fed9 || []).includes(i) && !!G.boss?.active,
        act: () =>
          p.use(
            this.blows[i] % 2 ? 'hammer2' : 'hammer1',
            0.34,
            () => {
              this.blows[i]++;
              sound.play('flesh', { x: q.x, y: 1, z: q.z, v: 1, r: 0.6 });
              G.stage.fx.blood(q.x, q.y + 1.1, q.z, 0, 0, 22, true);
              G.cam.shake(0.25);
              if (this.blows[i] >= 3) this.cut(i);
            },
            q,
          ),
      }),
    );
    // ---- the four
    const NAME: Record<string, string> = { child: 'Call the boy', father: 'Call your father', yard: 'Call Jeremiah', home: 'Call Sarah and Samuel' };
    ISLES.forEach((s, i) => {
      const q = R.isles9[s.id];
      U.add({
        id: 'isle9_' + s.id,
        x: q.who.x,
        y: q.y + 1,
        z: q.who.z,
        r: 2.6,
        prio: 2,
        hold: 0.7,
        label: NAME[s.id],
        when: () => this.stage === 'heart9' && F.phase9 === 3 && !!G.boss?.active && !(G.boss as any).kneeling && !(F.stood9 || []).includes(s.id) && this.lastUp < 0,
        act: () => this.stands(i),
        tick: () => sound.play('heart', { v: 0.8, gap: 0.3 }),
      } as any);
    });
    // ---- him, at the end of it
    U.add({
      id: 'away9',
      get x() {
        return self.who9.ashcroft?.pos.x ?? 0;
      },
      y: HEART9.floor + 0.9,
      get z() {
        return self.who9.ashcroft?.pos.z ?? 0;
      },
      r: 2.1,
      label: 'Walk away',
      when: () => this.stage === 'heart9' && F.phase9 === 4 && (F.away9 || 0) < 3 && !!this.who9.ashcroft,
      act: () => {
        F.away9 = (F.away9 || 0) + 1;
        if (F.away9 === 1) this.say('Colonel Ashcroft', 'You can\u2019t just leave me here. Who\u2019s going to\u2026 Isaiah?', 3.2);
        else if (F.away9 === 2) this.say('Colonel Ashcroft', 'I\u2019m cold.', 1.6);
        else this.say('Isaiah', 'So was everybody.', 2);
      },
    } as any);
    item('9d_ball', 'ball', 6, 13.4, null, 91.6);
    item('9d_salve', 'salve', 1, -18, null, 74.3);
    item('9d_cloth', 'cloth', 2, -17.2, null, 73.6);
    item('9d_shell', 'shell', 4, 16.4, null, 59.4);
    item('9r_ball', 'ball', 6, -8.6, null, 84.2);
    item('9k_salve', 'salve', 1, 7.4, null, 63.0);
    const w3 = C.records.at(2.6, 0.2);
    item('9w_shell', 'shell', 3, w3.x, C.records.y + 0.04, w3.z);
    const w4 = C.sw.at(-1.4, 1.7);
    item('9w_ball', 'ball', 6, w4.x, C.sw.y + 0.04, w4.z);
    const w5 = C.isaiah.at(-1.6, 0.6);
    item('9w_salve', 'salve', 1, w5.x, C.isaiah.y + 0.04, w5.z);
    item('9p_salve', 'salve', 1, PARLOR9.x - 4.4, R.parlor9.y + 0.04, PARLOR9.z + 4.2);
    item('9h_ball', 'ball', 6, 13.6, null, -60);
    item('9h_shell', 'shell', 4, -10.4, null, -57.6);
    item('9h_salve', 'salve', 1, 8.2, null, -52.4);
    item('9h_salve2', 'salve', 1, -13.4, null, -66.6);
    this.triggers(at);
    this.people(at);
  }
  protected checkpointSoon() {
    later(() => G.mode === 'play' && (G.pursuit.level < 5 || this.stage === 'heart9') && G.player.alive && this.checkpoint(), 1500);
  }
  private plates() {
    return PLATES.filter((k) => this.flags['pl_' + k]).length;
  }
  private wardGoal() {
    const F = this.flags,
      n = this.plates(),
      C = G.world.ref.ward.cells;
    if (!F.easter9) return this.goal('Keep out of the lamp. Somebody is breathing, in the first cell on the right.', C.se.gate);
    if (n === 3) return this.goal('Hang the three plates on the door at the far side.', G.world.ref.gate9);
    const k = PLATES.find((q) => !F['pl_' + q])!;
    this.goal(n ? `Find the other name plates in the ward. ${n} of 3.` : 'Find the three name plates in the ward.', C[k].gate);
  }
  // ---------------------------------------------------------------- the counting
  private side(x: number, z: number) {
    const p = G.player.pos,
      a = wrap(yawOf(x - p.x, z - p.z) - G.cam.yaw);
    return Math.abs(a) > 2.3 ? 'behind him' : a > 0.3 ? 'to the left' : a < -0.3 ? 'to the right' : 'ahead';
  }
  private voices(dt: number) {
    const P = G.player.pos,
      F = this.flags;
    this.countT -= dt;
    const i = FORKS9.findIndex((f, k) => !F['ok9_' + k] && Math.hypot(P.x - f.x, P.z - f.z) < 9.5);
    if (i < 0) return;
    const f = FORKS9[i];
    if (Math.hypot(P.x - f.right[0], P.z - f.right[1]) < 3 || P.z < f.right[1] - 1) {
      F['ok9_' + i] = 1;
      this.say('Isaiah', ['That\u2019s him. That\u2019s my boy counting.', 'He never missed one in his life.', 'You always did go too long on the one.'][i], 2.4);
      this.countT = 3;
      return;
    }
    if (this.countT > 0 || G.pursuit.level >= 5) return;
    this.countT = 3.9;
    const right = this.countN++ % 2 === 0,
      L = COUNT[i][right ? 0 : 1],
      q = right ? f.right : f.wrong;
    bus.emit('sub', { who: 'A child, ' + this.side(q[0], q[1]), t: L[(this.countN >> 1) % L.length], d: 3.4 });
    sound.play('choir', { x: q[0], y: 8, z: q[1], v: 0.35, r: right ? 1.5 : 1.35 });
    this.once('h9_count', () => {
      later(() => this.say('Isaiah', 'There\u2019s two of them.', 1.6), 7800);
      later(() => bus.emit('tip', 'Two voices are counting. One is Samuel, and he has never skipped a number. Go the way he is.'), 9200);
    });
    if (i === 2)
      this.once('h9_count3', () => later(() => this.say('Isaiah', 'They\u2019ve both got it right. Now which of you is mine?', 2.6), 7600));
  }
  /** what was doing the other voice */
  private wrong(i: number) {
    const e = [
      [13.6, 91.4],
      [-17.6, 74.6],
      [16.2, 59.6],
    ][i];
    this.say('Isaiah', ['That\u2019s not him. That\u2019s not anybody.', 'It skipped one. I heard it skip one.', 'Too quick on the one. You\u2019re not him.'][i], 2.2);
    sound.play('hollow_scream', { x: e[0], y: 8, z: e[1], v: 1, r: 1.2 });
    const n = settings.difficulty === 'story' ? 1 : settings.difficulty === 'harrowing' ? 3 : 2,
      f = FORKS9[i];
    for (let k = 0; k < n; k++) this.named('w' + i + k, lerp(e[0], f.x, 0.16 * k) + (k % 2 ? 0.5 : -0.4), lerp(e[1], f.z, 0.16 * k), true);
  }
  // ---------------------------------------------------------------- the lamp
  private lamp(dt: number) {
    const R = G.world.ref.eye9,
      e = this.eye,
      F = this.flags,
      p = G.player,
      y = R.y;
    if (F.dark9) return;
    const dx = p.pos.x - WARD.x,
      dz = p.pos.z - WARD.z,
      d = Math.hypot(dx, dz),
      a = Math.atan2(dx, dz);
    const live = this.stage === 'ward9' && G.mode === 'play' && p.alive;
    if (e.held > 0) {
      e.held -= dt;
      const w = wrap(a - e.a);
      e.a += clamp(w, -1.5 * dt, 1.5 * dt);
    } else e.a += e.v * dt * (settings.difficulty === 'story' ? 0.8 : settings.difficulty === 'harrowing' ? 1.3 : 1);
    R.g.rotation.y = e.a;
    sound.play('ratchet', { x: WARD.x, y, z: WARD.z, v: 0.16, r: 0.5, gap: 2.2 });
    let seen = false;
    if (live && d > 2.6 && d < 10.2 && Math.abs(wrap(a - e.a)) < 0.2 + 0.5 / Math.max(3, d)) {
      const ty = p.pos.y + (p.crouching ? 0.62 : 1.25),
        ox = WARD.x + Math.sin(a) * 2.2,
        oz = WARD.z + Math.cos(a) * 2.2,
        l = Math.hypot(p.pos.x - ox, ty - y, p.pos.z - oz);
      seen = !G.world.col.ray(ox, y, oz, (p.pos.x - ox) / l, (ty - y) / l, (p.pos.z - oz) / l, l - 0.35, 'shot', false);
    }
    const t = settings.difficulty === 'story' ? 1.3 : settings.difficulty === 'harrowing' ? 0.45 : 0.8;
    e.k = clamp(e.k + (seen ? dt / t : -dt * 1.4));
    if (seen) {
      sound.play('heart', { v: 0.4 + e.k * 0.6, gap: 0.24 });
      this.once('h9_lamp', () => bus.emit('tip', 'The lamp is looking for you. Get behind a screen or one of the beds, and stay low until it has gone past.'));
    }
    e.rest -= dt;
    if (e.k >= 1 && e.rest <= 0) this.bell();
  }
  private bell() {
    const F = this.flags,
      e = this.eye,
      n = (F.bell9 = (F.bell9 || 0) + 1);
    e.k = 0;
    e.held = 6;
    e.rest = 16;
    sound.play('bell', { x: WARD.x, y: 9, z: WARD.z, v: 1, r: 0.8 });
    G.cam.shake(0.3);
    const p = G.player.pos;
    for (const f of G.enemies) if (f.alive) f.told(p.x, p.z);
    if (n === 1) this.say('Isaiah', 'It\u2019s seen me.', 1.1);
    if (n > 2) return;
    // they come up the way he came in
    const at: [number, number][] = [
      [0, 42],
      [0.5, 44.6],
      [-0.5, 47.4],
    ];
    this.foe('overseer', { id: 'bl' + n + 'a', x: at[0][0], z: at[0][1], yaw: Math.PI, cast: 'steward', club: n === 2 } as any, true);
    if (settings.difficulty !== 'story' || n === 2) this.enforcer('bl' + n + 'b', at[1][0], at[1][1], { collar: 1, yaw: Math.PI }, true);
    if (settings.difficulty === 'harrowing') this.foe('overseer', { id: 'bl' + n + 'c', x: at[2][0], z: at[2][1], yaw: Math.PI, cast: 'steward' } as any, true);
  }
  /** a hammer, or a ball, through the glass of it */
  private blind() {
    if (this.flags.dark9) return;
    this.flags.dark9 = 1;
    const R = G.world.ref.eye9;
    R.set(false);
    sound.play('crash', { x: WARD.x, y: R.y, z: WARD.z, v: 1, r: 1.5 });
    G.stage.fx.sparks(WARD.x, R.y, WARD.z, 50, 0, 0.8, 0, 2);
    G.pursuit.noise(WARD.x, WARD.z, 30, 'hit', 'player');
    this.say('Isaiah', 'Look at that.', 1.2);
    this.eye.rest = 0;
    this.eye.k = 0;
    this.bell();
  }
  protected shot(h: any) {
    const R = G.world.ref.eye9;
    if (this.stage === 'ward9' && !this.flags.dark9 && Math.hypot(h.x - WARD.x, h.z - WARD.z) < 2.7 && Math.abs(h.y - R.y) < 1.1) this.blind();
  }
  // ---------------------------------------------------------------- the last of him, first part
  private gone(id: string) {
    const L = (this.flags.gone9 ||= []);
    if (!L.includes(id)) L.push(id);
    this.leftGoal();
  }
  private total() {
    const n = settings.difficulty === 'story' ? 6 : settings.difficulty === 'harrowing' ? 10 : 8;
    return Math.max(3, n - Math.min(4, Math.floor((this.flags.ward9n ?? 0) / 1.5)));
  }
  left9() {
    return Math.max(0, this.total() - (this.flags.gone9 || []).length);
  }
  private leftGoal() {
    const n = this.left9();
    if (this.flags.phase9 === 1 && n) this.goal(n === 1 ? 'Call back the last one who is still getting up for him.' : `Break their hold, and call them back. ${n} are still getting up for him.`);
  }
  private begin1() {
    const F = this.flags,
      p = G.player,
      a = this.need('ashcroft', -2, TRUNK9.z + 4.6);
    F.phase9 = 1;
    this.boy9();
    this.master9(a);
    this.clearFoes();
    G.world.ref.hedge9.set(0);
    G.mercy = Math.max(0.55, 0.95 - 0.1 * (F.tries9 || 0));
    p.reset(3.2, -56.8, Math.PI);
    G.cam.yaw = Math.PI;
    G.cam.snap();
    this.cue = 'combat_high';
    const done = F.gone9 || [];
    this.queue = [];
    for (let i = 0; i < 12 && this.queue.length < this.left9(); i++) {
      const id = 'g9_' + i;
      if (done.includes(id)) continue;
      this.dead.delete(id);
      this.queue.push(id);
    }
    this.callT = 0.4;
    this.leftGoal();
    if (!F.tries9) later(() => this.stage === 'heart9' && F.phase9 === 1 && this.how(1), 2600);
  }
  private guardians(dt: number) {
    const F = this.flags;
    if (F.phase9 !== 1) return;
    let up = 0;
    for (const e of G.enemies as any[]) {
      if (!e.id.startsWith('g9_')) continue;
      if (e.freed) continue;
      if (e.alive || e.riseAt > 0) up++;
      else if (!(F.gone9 || []).includes(e.id)) this.gone(e.id);
    }
    if (!this.left9()) {
      F.phase9 = 1.5;
      this.cue = 'none';
      this.goal('');
      later(() => this.stage === 'heart9' && G.cine.play(scenes.joined(this), () => this.begin2()), 2600);
      return;
    }
    this.callT -= dt;
    const most = settings.difficulty === 'story' ? 2 : settings.difficulty === 'harrowing' ? 4 : 3;
    if (this.queue.length && up < most && this.callT <= 0) {
      const id = this.queue.shift()!,
        A = [
          [-13, -58],
          [12.4, -57.2],
          [-11.6, -69.6],
          [13.2, -66],
          [-6.4, -47.4],
          [8.4, -49],
        ],
        P = G.player.pos;
      const q = A.filter((k) => dist2(k[0], k[1], P.x, P.z) > 6).sort(() => rnd.next() - 0.5)[0] || A[0];
      const e = this.named(id, q[0], q[1], true);
      if (e) {
        e.begin('getup', 'h_rise', { rate: 1.1, fade: 20 });
        G.stage.fx.embers(q[0], e.pos.y + 0.4, q[1], 0.6, 18);
        sound.play('hollow', { x: q[0], y: 1, z: q[1], v: 1 });
      }
      this.callT = 1.6;
    }
  }
  // ---------------------------------------------------------------- second part
  private cut(i: number) {
    const F = this.flags,
      q = G.world.ref.heart9.feeders[i];
    (F.fed9 ||= []).push(i);
    this.feeder(q, false);
    sound.play('crash', { x: q.x, y: 1, z: q.z, v: 1, r: 0.7 });
    sound.play('splat', { x: q.x, y: 1, z: q.z, v: 1, r: 0.7 });
    G.stage.fx.blood(q.x, q.y + 1.2, q.z, 0, 0, 70, true);
    G.stage.fx.embers(q.x, q.y + 1, q.z, 0.8, 30);
    G.cam.shake(0.7);
    this.eternal9().cut();
    this.checkpointSoon();
  }
  begin2() {
    const F = this.flags,
      R = G.world.ref,
      b = this.eternal9(),
      p = G.player,
      n = (F.fed9 || []).length;
    F.phase9 = 2;
    this.hush9(false);
    this.drop('ashcroft');
    this.boy9();
    for (let i = G.enemies.length - 1; i >= 0; i--) if (!(G.enemies[i] as any).freed) (G.enemies[i].dispose(), G.enemies.splice(i, 1));
    G.pursuit.reset();
    R.hedge9.set(0);
    R.heart9.feeders.forEach((q: any, i: number) => this.feeder(q, !(F.fed9 || []).includes(i)));
    G.mercy = Math.max(0.5, 0.95 - 0.1 * (F.tries9 || 0));
    b.feed = 3 - n;
    b.body = b.max * [0.62, 0.74, 0.88, 1][3 - n];
    b.put(0, TRUNK9.z + 8.2, 0);
    b.active = true;
    b.cd = 1.4;
    p.reset(2.6, -55.6, Math.PI);
    G.cam.yaw = Math.PI;
    G.cam.snap();
    if (p.weapon?.id !== 'hammer') p.equip?.('hammer');
    this.cue = null;
    this.goal(n < 3 ? 'Cut the three roots that are feeding him.' : 'Bring him down.');
    if (!F.t_two) {
      F.t_two = 1;
      later(() => this.stage === 'heart9' && F.phase9 === 2 && this.how(2), 1600);
      G.use.item('9b_salve', 'salve', 1, 6.4, null as any, -52.8, true);
      G.use.item('9b_shot', 'shell', 4, -6.4, null as any, -52, true);
    }
    this.checkpoint();
  }
  // ---------------------------------------------------------------- third part
  begin3() {
    const F = this.flags,
      p = G.player,
      b = this.eternal9() as any;
    F.phase9 = 3;
    this.mind9(true);
    if (b.phase !== 3) b.within(this.isles9());
    (F.stood9 ||= []).forEach((id: string) => {
      const i = ISLES.findIndex((q) => q.id === id);
      if (!b.ties[i].on) return;
      b.ties[i].on = false;
      b.stood++;
    });
    b.body = b.max * (1 - b.stood * 0.25);
    b.size = b.grow = 1.46 * lerp(2.7, 0.95, b.stood / 4);
    b.active = true;
    b.cd = 2.4;
    this.lastUp = -1;
    G.mercy = Math.max(0.5, 0.95 - 0.1 * (F.tries9 || 0));
    p.reset(MIND9.x + 0.6, MIND9.z + 19, Math.PI);
    p.hp = Math.max(p.hp, 80);
    G.cam.yaw = Math.PI;
    G.cam.snap();
    G.stage.fogNow();
    if (p.weapon?.id !== 'hammer') p.equip?.('hammer');
    this.cue = null;
    this.mindGoal();
    if (!F.t_three) {
      F.t_three = 1;
      later(() => this.stage === 'heart9' && F.phase9 === 3 && this.how(3), 1500);
    }
    this.checkpoint();
  }
  private mindGoal() {
    const L = this.flags.stood9 || [],
      I = G.world.ref.isles9,
      p = G.player.pos;
    const q = ISLES.filter((s) => !L.includes(s.id)).sort((a, b) => dist2(a.x, a.z, p.x, p.z) - dist2(b.x, b.z, p.x, p.z))[0];
    if (q) this.goal(L.length ? `Go to the ones who are still holding him up. ${4 - L.length} left.` : 'Go to the ones who are holding him up, and ask them to stand.', I[q.id].front);
  }
  /** one of the four gets to their feet */
  private stands(i: number) {
    const id = ISLES[i].id,
      F = this.flags,
      I = G.world.ref.isles9[id];
    this.lastUp = i;
    const up = (n: string, t = 0) => later(() => this.who9[n]?.play('kneel_out', false, { next: 'stand' }), t);
    const L: [string, string, number][] = {
      child: [
        ['Isaiah', 'You weren\u2019t the one he forgot. You can stand up.', 2.4],
        ['The boy', 'I was only being quiet. I wasn\u2019t ever his.', 2.6],
      ],
      father: [
        ['Isaiah', 'You can look up now, Daddy.', 1.8],
        ['Jonas', 'I kept my head down so you\u2019d get to keep yours. All right, son. All right.', 3.6],
      ],
      yard: [
        ['Isaiah', 'I\u2019m not telling you to. I\u2019m asking.', 1.9],
        ['Jeremiah', F.books7 || F.names5 ? 'You hear that? He wrote us down. Every name. Now get up off your knees.' : 'Nobody wrote us down. So we\u2019ll say it ourselves. Get up off your knees.', 3.8],
      ],
      home: [
        ['Sarah', 'What if the right time is the time we got left?', 2.6],
        ['Isaiah', 'It was. You were right, and I should have said so.', 2.8],
      ],
    }[id] as any;
    let t = 0;
    for (const [w, s, d] of L) {
      later(() => this.stage === 'heart9' && this.say(w, s, d), t * 1000);
      t += d + 0.1;
    }
    up({ child: 'young', father: 'father', yard: 'jeremiah', home: 'sarah' }[id]!, 500);
    if (id === 'home') up('son', 900);
    I.L.power = 24;
    sound.play('choir', { v: 1, r: 1.4 });
    G.sense.press(-60);
    this.eternal9().loose(i);
    this.goal('He\u2019s down. Get to him, before he can stand.', { x: MIND9.x, z: MIND9.z });
  }
  private does(k: string) {
    const F = this.flags,
      b = G.boss as any;
    const once = (n: string, f: () => void) => this.once('e9_' + n, f);
    if (k === 'cut') {
      this.goal(`Cut the roots that are feeding him. ${b.feed} left.`);
      this.say(b.feed === 2 ? 'Colonel Ashcroft' : 'Isaiah', b.feed === 2 ? 'That is my property!' : 'One more.', 1.4);
    }
    if (k === 'starved') {
      this.goal('Nothing is feeding him now. Bring him down.');
      this.say('Isaiah', 'Now it\u2019s only you.', 1.6);
    }
    if (k === 'fed') {
      this.say('Isaiah', rnd.pick(['It closes up as fast as I open it.', 'Not him. What\u2019s feeding him.']), 2);
      this.how(2);
    }
    if (k === 'call') once('call', () => bus.emit('tip', 'Where the ground glows, something is about to come up through it. Move.'));
    if (k === 'throw') once('throw', () => bus.emit('tip', 'He throws thorns when you are far off. Get behind one of the tall stones, or dodge.'));
    if (k === 'drink') {
      once('drink', () => this.say('Isaiah', 'He\u2019s drinking it. Don\u2019t let him.', 1.6));
    }
    if (k === 'lash') once('lash', () => this.say('Isaiah', 'Side of him. Get to the side of him.', 1.6));
    if (k === 'voice') {
      const g = this.key('guard');
      once('voice', () => bus.emit('tip', g ? `When he gives an order, hold [${g}] as the ring reaches you, and stand your ground.` : 'When he gives an order, hold Guard as the ring reaches you, and stand your ground.'));
      later(() => this.flags.phase9 === 3 && this.say('Colonel Ashcroft', rnd.pick(['SIT DOWN.', 'KNEEL.', 'BE QUIET.', 'GET BACK TO WORK.']), 1.4), 900);
    }
    if (k === 'held') once('held', () => this.say('Isaiah', 'No.', 1));
    if (k === 'taken') once('taken', () => this.say('Isaiah', 'My legs went. My own legs.', 1.8));
    if (k === 'huge') {
      this.say('Isaiah', rnd.pick(['It\u2019s like hitting a house.', 'Not him. The ones holding him up.']), 1.8);
      this.mindGoal();
    }
    if (k === 'less') {
      const i = this.lastUp;
      if (i >= 0) {
        (F.stood9 ||= []).push(ISLES[i].id);
        this.lastUp = -1;
      }
      this.say('Colonel Ashcroft', ['', 'You are\u2026 you\u2019re nothing. You\u2019re a line in a book.', 'Stay where you are! All of you!', 'I fed you. I fed every one of you.'][F.stood9?.length] || 'No.', 2.4);
      this.mindGoal();
      this.checkpointSoon();
    }
    if (k === 'up') {
      const i = this.lastUp;
      if (i < 0) return;
      this.lastUp = -1;
      b.tighten(i);
      const id = ISLES[i].id;
      for (const n of { child: ['young'], father: ['father'], yard: ['jeremiah'], home: ['sarah', 'son'] }[id]!) this.who9[n]?.play('kneel_loop', true);
      G.world.ref.isles9[id].L.power = 7;
      this.say('Isaiah', 'He got up again. They\u2019ve sat back down. Ask them again.', 2.6);
      this.mindGoal();
    }
  }
  /** after. There is only an old man, and the thing he was standing in front of */
  private quiet9() {
    const F = this.flags;
    F.phase9 = 4;
    this.cue = 'sorrow';
    G.mercy = 1;
    this.goal('Go to Samuel.', { x: -0.4, z: TRUNK9.z + 7.4 });
    this.open9 = 0.001;
    sound.play('wood', { x: 0, y: 1, z: TRUNK9.z + 6, v: 1, r: 0.5 });
    this.checkpoint();
  }
  // ---------------------------------------------------------------- where everybody is
  protected people(at: Stage) {
    const F = this.flags,
      C = G.world.ref.ward.cells;
    if (at === 'ward9' || at === 'drift9') {
      const e = C.se.held[1];
      put(this.need('hollow_b', e.x, e.z, 'easter'), e.x, e.z, e.yaw, F.easter9 ? 'kneel_talk' : 'kneel_loop');
      for (const h of HELD) {
        const q = C[h.id.slice(0, 2)].held.find((k: any) => k.id === h.id),
          w = this.need(h.cast, q.x, q.z, h.id);
        put(w, q.x, q.z, q.yaw, F['up_' + h.id] ? 'kneel_talk' : 'kneel_loop');
      }
    }
    if (at === 'heart9') this.boy9();
  }
  protected triggers(_at: Stage) {
    const F = this.flags,
      P = G.player.pos,
      t = (id: string, s: Stage[], f: () => boolean, act: () => void) => {
        if (!F['t_' + id])
          this.on(
            id,
            () => s.includes(this.stage) && f(),
            () => {
              F['t_' + id] = 1;
              act();
            },
          );
      };
    FORKS9.forEach((f, i) =>
      t(
        'wrong' + i,
        ['drift9'],
        () => Math.hypot(P.x - f.wrong[0], P.z - f.wrong[1]) < 3.2,
        () => this.wrong(i),
      ),
    );
    t(
      'tubs',
      ['drift9'],
      () => P.z < 93.5,
      () => this.say('Isaiah', 'Lanterns. Somebody\u2019s keeping a shift down here.', 2.2),
    );
    t(
      'kib',
      ['drift9'],
      () => P.z < 73,
      () => this.spawn('kib9'),
    );
    t(
      'ward',
      ['drift9'],
      () => P.z < 41,
      () => this.to('ward9'),
    );
    t(
      'home',
      ['parlor9'],
      () => P.z < -5.4,
      () => G.cine.play(scenes.offer(this), () => this.ask9()),
    );
    t(
      'throat',
      ['parlor9'],
      () => P.z < -23,
      () => this.to('heart9'),
    );
    t(
      'edge',
      ['heart9'],
      () => !F.phase9 && P.z < -41 && P.y > 5,
      () => this.say('Isaiah', 'It goes down, and down.', 1.8),
    );
    t(
      'court',
      ['heart9'],
      () => !F.phase9 && P.y < 1.5 && dist2(P.x, P.z, HEART9.x, HEART9.z) < 16.5,
      () =>
        G.cine.play(scenes.court(this), () => {
          F.ward9n = F.freed9 || 0;
          this.begin1();
          this.checkpoint();
        }),
    );
    t(
      'hand',
      ['heart9'],
      () => F.phase9 === 4 && !F.in9 && P.z > -100 && P.z < TRUNK9.z + 7.3 && Math.abs(P.x) < 4,
      () => G.cine.play(scenes.hand(this), () => this.finish(), false),
    );
  }
  private ask9() {
    G.mode = 'play';
    this.learn('freepapers');
    bus.emit('ask', {
      q: 'Three sheets of paper, with his name on them, and hers, and Samuel\u2019s.',
      o: [
        ['Burn them', 'He cannot give what was never his. Nothing with that man\u2019s name on it leaves this room.', () => this.papers(0)],
        ['Keep them', 'They are not what makes him free. They might still get three people past a man with a badge.', () => this.papers(1)],
      ],
    });
  }
  private papers(k: number) {
    G.cine.play(scenes.papers(this, !k), () => {
      this.flags.papers9 = k;
      if (k) {
        G.inv.add('papers9', 1);
        bus.emit('got', { item: 'papers9', n: 1 });
      }
      this.goal('Go after him, through the far door.', { x: PARLOR9.x, z: PARLOR9.z - 7.4 });
      this.checkpointSoon();
    });
  }
  /** one of them, who had a name */
  private named(id: string, x: number, z: number, hot = false, o: any = {}) {
    const e = this.foe('hollow', { id, x, z, yaw: 0, ...o }, hot) as Hollow | null;
    if (!e) return null;
    let k = 0;
    for (const c of id) k = (k * 31 + c.charCodeAt(0)) % 997;
    e.nm = /^g9_(\d+)$/.test(id) ? CALLED[+id.slice(3) % CALLED.length] : CALLED[(k + 6) % CALLED.length];
    return e;
  }
  private enforcer(id: string, x: number, z: number, o: any = {}, hot = false) {
    if (this.dead.has(id) || G.enemies.some((e) => e.id === id)) return null;
    const e = new Enforcer({ id, x, z, ...o });
    e.nm = 'him';
    G.enemies.push(e);
    if (hot) {
      e.know = { x: G.player.pos.x, z: G.player.pos.z, t: G.time };
      e.aware = 1.1;
      e.setAlert('hunting');
    }
    return e;
  }
  spawn(g: string) {
    if (this.spawned.has(g)) return;
    this.spawned.add(g);
    const easy = settings.difficulty === 'story',
      hard = settings.difficulty === 'harrowing';
    if (g === 'room9') {
      this.foe('overseer', { id: 'r1', x: -6, z: 79, yaw: 0, cast: 'steward', route: [[-6.2, 79.4, 5], [-2.4, 80.6, 4], [-3.2, 85.4, 4]] } as any);
      this.foe('overseer', { id: 'r2', x: -3, z: 76.6, yaw: 0, cast: 'steward', club: true, route: [[-3, 76.4, 5], [-7.8, 80.2, 4]] } as any);
      if (!easy) this.foe('overseer', { id: 'r3', x: -8.6, z: 86.2, yaw: 1.2, cast: 'steward', route: [[-8.4, 86.0, 6], [-5.2, 82.4, 4]] } as any);
      if (hard) this.named('r4', -8.4, 77);
    }
    if (g === 'kib9') {
      this.enforcer('k1', 5.6, 65.8, { collar: easy ? 1 : 2, yaw: 0, route: [[5.8, 65.6, 5], [2.6, 62.6, 4]] });
      this.foe('overseer', { id: 'k2', x: 6.4, z: 61.4, yaw: 2, cast: 'steward', route: [[6.2, 61.8, 6], [3.6, 65.8, 4]] } as any);
      if (hard) this.named('k3', 1, 57);
    }
    if (g === 'ward9') {
      const ring = (a0: number, dir: number) => Array.from({ length: 8 }, (_, i) => [WARD.x + Math.sin(a0 + (dir * i * Math.PI) / 4) * 5.1, WARD.z + Math.cos(a0 + (dir * i * Math.PI) / 4) * 5.1, i % 2 ? 1.6 : 0.2]);
      this.foe('overseer', { id: 'q1', x: 0, z: WARD.z - 5.1, yaw: 0, cast: 'steward', club: true, route: ring(Math.PI, 1) } as any);
      if (!easy) this.foe('overseer', { id: 'q2', x: 0, z: 12.6, yaw: 0, cast: 'steward', route: [[0.9, 17.0, 7], [-0.9, 17.2, 6]] } as any);
    }
  }
  protected enter(s: Stage, loaded: boolean) {
    const F = this.flags,
      p = G.player;
    G.mercy = 1;
    this.echoes9();
    if (s === 'drift9') {
      this.spawn('room9');
      if (F.t_kib) this.spawn('kib9');
      this.goal('Follow the counting.');
    }
    if (s === 'ward9') {
      this.spawn('ward9');
      this.wardGoal();
      if (!loaded) this.once('h9_ward', () => later(() => this.say('Isaiah', 'It\u2019s round. So whoever\u2019s in the middle can see everybody, and nobody can tell if he\u2019s looking.', 4.4), 1200));
      if (loaded && F.easter9 && !G.inv.s.up.includes('liberate')) G.inv.s.up.push('liberate');
    }
    if (s === 'parlor9') {
      if (loaded && F.t_home && F.papers9 === undefined) later(() => this.stage === 'parlor9' && this.ask9(), 400);
      else if (F.papers9 !== undefined) this.goal('Go after him, through the far door.', { x: PARLOR9.x, z: PARLOR9.z - 7.4 });
      else this.goal('Go on down the hall.', { x: 0, z: -4 });
    }
    if (s === 'heart9') {
      if (!G.inv.s.up.includes('liberate')) G.inv.s.up.push('liberate');
      const f = F.phase9 || 0;
      if (loaded && f === 1) this.begin1();
      else if (loaded && (f === 1.5 || f === 2)) this.begin2();
      else if (loaded && (f === 2.5 || f === 3)) this.begin3();
      else if (loaded && f === 4) this.after9();
      else {
        this.goal('Go down to it.', { x: 17, z: -62 });
        p.hp = Math.max(p.hp, 90);
        if (!G.inv.count('salve')) G.inv.add('salve', 1);
        if (G.inv.count('shell') < 4) G.inv.add('shell', 4 - G.inv.count('shell'));
      }
    }
    if (s === 'end') G.mode = 'end';
  }
  /** picked up again with him already beaten */
  private after9() {
    this.boy9();
    const a = this.need('ashcroft', 0.4, -64.8);
    put(a, 0.4, -64.8, 0, 'kneel_talk');
    this.old9(a);
    this.cue = 'sorrow';
    this.goal('Go to Samuel.', { x: -0.4, z: TRUNK9.z + 7.4 });
  }
  private echoes9() {
    const L: [string, number, number, string, string][] = [
      ['e1', -0.6, 104, 'A man with a pick', 'They said saltpeter. My granddaddy dug it for powder, and he was sold for the price of nine barrels.'],
      ['e2', -7.6, 82.8, 'Somebody on the shift', 'It was warm, that wall. I put my cheek on it. I told them it was warm.'],
      ['e3', 6.8, 62.2, 'Whoever worked the hoist', 'Two bells is up. Three is down. Nobody ever told us what four was.'],
      ['e4', 0, 50, 'A man with a lamp in his hat', 'I found eleven miles of it, and he put his name on the map.'],
    ];
    const C = G.world.ref.ward.cells;
    G.sense.echoes = [
      ...L.map(([id, x, z, who, t]) => ({ id: 'e9_' + id, x, y: G.world.floorAt(x, z) + 1.2, z, who, t, r: 3, when: () => this.idx() < 2 })),
      ...HELD.map((h) => {
        const q = C[h.id.slice(0, 2)].held.find((k: any) => k.id === h.id);
        return { id: 'n9_' + h.id, x: q.x, y: C.se.y + 1.2, z: q.z, who: h.who, t: h.t, r: 2.4, when: () => this.stage === 'ward9' && !!this.flags.easter9 && !this.flags['nm_' + h.id] };
      }),
    ];
  }
  // ---------------------------------------------------------------- moment to moment
  update(dt: number) {
    this.flow(dt);
    const R = G.world.ref;
    if (G.mode === 'play') {
      if (this.stage === 'drift9') this.voices(dt);
      if (this.stage === 'heart9') this.guardians(dt);
      else this.tidy();
    }
    if (Math.abs(G.player.pos.z - WARD.z) < 30) this.lamp(dt);
    if (this.open9 > 0 && this.open9 < 1) {
      this.open9 = Math.min(1, this.open9 + dt / 3);
      R.hedge9.set(this.open9);
    }
    if (this.rise9) {
      this.rise9 += dt;
      const k = Math.max(0, this.rise9 - 0.8),
        y = Math.min(14, 0.8 * k * k + 0.4 * k);
      R.lift9.g.position.y = R.lift9.y + y;
      const w = this.who9.whitmore;
      if (w) w.pos.y = w.ch.g.position.y = R.lift9.y + 0.16 + y;
    }
    // it is alive, and this is what that looks like
    const g = R.heart9.glow,
      b = 0.5 + 0.5 * Math.sin(G.time * 1.7);
    g[0].power = 26 + 16 * b;
    g[1].power = 20 + 12 * b;
    this.weather(dt);
    this.score(dt);
  }
  command() {}
  protected weather(dt: number) {
    const s = G.stage,
      cp = s.cam.position,
      z = cp.z,
      at = z < -112 ? 4 : z < -22 ? 3 : z < 9.4 ? 2 : z < 41 ? 1 : 0;
    s.rain.u.amount.value = 0;
    s.sky.u.clear.value = 1;
    s.lift = damp(s.lift, [2.6, 3.7, 5.2, 2.9, 2.1][at], 3, dt);
    s.fogTo.c.set([0x120e0e, 0x1d1713, 0x2a2018, 0x200c0a, 0x070610][at]);
    s.fogTo.d = [0.026, 0.012, 0.005, 0.0085, 0.016][at];
    s.sky.u.glow.value.w = 0;
    sound.indoor = damp(sound.indoor, at === 4 ? 0.3 : 1, 3, dt);
    if (G.mode === 'title') return;
    sound.loop('rain', 'L_rain', 0);
    sound.loop('crick', 'L_crickets', 0);
    sound.loop('fire', 'L_fire', at === 2 ? 0.12 : 0);
    sound.loop('wind', 'L_wind', at === 0 ? 0.08 : at === 3 ? 0.1 : at === 4 ? 0.16 : 0);
    sound.loop('creek', 'L_water', at === 4 ? 0.12 : at === 3 ? 0.08 : 0);
  }
  protected mood(): Want | null {
    const s = this.stage as Stage9;
    if (s === 'drift9') return 'dread';
    if (s === 'ward9') return 'stealth';
    if (s === 'parlor9') return this.flags.papers9 === undefined ? 'dread' : 'none';
    return null;
  }
  protected preludes(s: Stage) {
    const N: Partial<Record<Stage, any[]>> = {
      drift9: ['dread', 'stealth', 'suspicion', 'combat'],
      ward9: ['stealth', 'sorrow', 'suspicion', 'combat'],
      parlor9: ['dread', 'combat_high'],
      heart9: ['combat_high', 'boss', 'sorrow'],
    };
    sound.preload(...(N[s] || []));
  }
  protected star() {}
  protected machines() {}
}
