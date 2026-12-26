import { G, later, newStats } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Want } from '../audio/score';
import { clamp, damp, dist2, rnd } from '../core/math';
import { Hound, Overseer } from '../actors/foes';
import { Npc } from '../actors/npc';
import { Huntsman } from '../actors/huntsman';
import { Trap } from '../actors/trap';
import { Chapter, type SaveState, type Stage, type Stage3 } from './chapter1';
import { freshInv, type InvState } from './inventory';
import { settings } from '../core/settings';
import { POLARIS } from '../render/sky';
import { BRANCH, HUNT, LODGE, MEET } from '../world/piney';
import { distPath } from '../core/math';
import * as scenes from './scenes3';
import { speak, mine, sub } from './scenes';
import type { Scene } from './cinematic';
export const ORDER3: Stage[] = ['hungry', 'stars', 'lodge', 'night', 'camp', 'hunt', 'dawn', 'end'];
const OBJ: Partial<Record<Stage, string>> = {
  hungry: 'Find something to eat. Persimmons to the west, snares to the east.',
  stars: 'Where three roads lie, take the star\u2019s.',
  lodge: 'Rest at the lodge.',
  night: 'Follow Caleb. Stay low and out of his sight.',
  camp: 'Get Lettie and the others out of Crowe\u2019s pens.',
  hunt: 'Bring down the stand he shoots from.',
};
const KIT = (): InvState => ({
  ...freshInv(),
  slots: [
    { id: 'hammer', n: 1 },
    { id: 'knife', n: 1 },
    { id: 'revolver', n: 1 },
    { id: 'shotgun', n: 1 },
    { id: 'ball', n: 6 },
    { id: 'shell', n: 3 },
    { id: 'salve', n: 1 },
    { id: 'cloth', n: 1 },
  ],
  quest: ['star', 'ledger'],
  mags: { revolver: 3, shotgun: 1 },
  quick: ['hammer', 'revolver', 'shotgun', 'knife'],
});
type CrewName = 'hester' | 'ruby' | 'caleb' | 'lettie' | 'gabriel' | 'ned';
/** where his steel lies: id, x, z, turn */
const STEEL: [string, number, number, number][] = [
  ['f1', 15.6, 26.4, 0.4],
  ['f2', -11, 6.4, 1.2],
  ['f3', 21, 11.2, 0.2],
  ['c1', 2.4, -79.4, 0.5],
  ['c2', 7.8, -83.8, 1.1],
  ['c3', 17.4, -92.4, 0.2],
  ['c4', 21, -88.6, 0.9],
  ['c5', 9.2, -90.6, 0.6],
  ['c6', 14.8, -77.6, 0.1],
  ['r1', 8.8, -99.4, 0.4],
  ['r2', 3.4, -107.2, 1.3],
];
const RING: [string, number, number, number][] = [
  ['h1', -4.6, -119.2, 0.3],
  ['h2', 4.4, -121.6, 1.2],
  ['h3', -6.4, -126.6, 0.8],
  ['h4', 6.2, -127.4, 0.1],
  ['h5', -0.4, -131.6, 1.6],
];
/** Chapter Three, Follow the North Star */
export class Chapter3 extends Chapter {
  n = 3;
  guards = 'Slave catcher';
  crew: Partial<Record<CrewName, Npc>> = {};
  traps: Trap[] = [];
  private stand: Npc | null = null;
  private seen = 0;
  private warned = 0;
  private wrong = 0;
  private lost = '';
  private iron = 9;
  private lick = -99;
  constructor() {
    super();
    const on = (k: string, f: (v: any) => void) => bus.on(k, (v: any) => G.ch === (this as any) && f(v));
    on('steel', (t: Trap) => {
      this.once('hint_steel', () => {
        this.say(this.crew.caleb && this.stage === 'camp' ? 'Caleb' : 'Moses', 'Hold your foot. That\u2019s a bear trap.', 2.4);
        bus.emit(
          'tip',
          G.input.device === 'touch'
            ? 'Steel lies open in the leaves. Go round it, or strike it to spring it. Men who chase you will not look down.'
            : 'Steel lies open in the leaves. Go round it, or strike it to spring it. Men who chase you will not look down.',
        );
      });
      void t;
    });
    on('snared', () =>
      this.once('hint_snared', () => this.say('Isaiah', 'He lays them where a man puts his foot when he\u2019s tired.', 3)),
    );
    on('crowetrap', ({ x, z }: any) => this.steel('d' + this.traps.length, x, z, rnd.range(0, 3)));
    on('crowedoes', (k: string) => {
      if (k === 'fell') this.say('Moses', 'He\u2019s down off his perch!', 2);
      if (k === 'steel') this.once('hint_histrap', () => this.say('Isaiah', 'He can\u2019t see his own iron.', 2.2));
      if (k === 'blood' && G.time - this.lick > 14) {
        this.lick = G.time;
        this.say('Moses', 'He smells the blood on you! Bind it!', 2.2);
      }
    });
    on('crowespent', () => later(() => this.stage === 'hunt' && G.cine.play(scenes.needle(this), () => this.unleash(true)), 900));
    on('crowephase', (p: number) => {
      if (p === 2) this.say('Caleb', 'Hit the iron! He can\u2019t stand the iron!', 2.6);
      if (p === 3) {
        this.say('Gabriel', 'Everybody! Beat on something!', 2.4);
        this.iron = 5;
        G.use.item('h_salve2', 'salve', 1, HUNT.x + 1.2, null, HUNT.z + 9.6, true);
      }
    });
    on('crowebeaten', () => this.goal('End it.', G.boss ? { x: (G.boss as any).pos.x, z: (G.boss as any).pos.z } : undefined));
    on('crowedead', () =>
      later(() => {
        for (const e of G.enemies) e.dispose();
        G.enemies.length = 0;
        G.cine.play(scenes.papers(this), () => this.to('dawn'));
      }, 1500),
    );
    on('unheard', () => this.once('hint_still', () => this.say('Isaiah', 'He can\u2019t find me when I\u2019m still.', 2.4)));
  }
  helper() {
    return !!this.mate;
  }
  idx(s: Stage = this.stage) {
    return ORDER3.indexOf(s);
  }
  say(who: string, t: string, d?: number) {
    super.say(who, t, d);
    const n = who === 'Esther' ? this.folk.esther : (this.crew as any)[who.toLowerCase()];
    n?.talk(d ?? 1.3 + t.length * 0.05);
  }
  // ---------------------------------------------------------------- beginning
  start(c2: SaveState | null) {
    this.flags = { told: c2?.flags.told ?? 1 };
    this.dead.clear();
    this.headshots = 0;
    G.stats = newStats();
    G.use.taken.clear();
    this.stage = 'hungry';
    this.reset();
    G.inv.load(c2 ? c2.inv : KIT());
    for (const w of ['knife', 'revolver', 'shotgun']) if (!G.inv.has(w)) G.inv.add(w, 1);
    // six days of it: food gone, and most of the powder with it
    const cap = (id: string, n: number) => G.inv.count(id) > n && G.inv.take(id, G.inv.count(id) - n);
    cap('ball', 8);
    cap('shell', 3);
    cap('bread', 0);
    cap('salve', 2);
    if (G.inv.count('ball') < 6) G.inv.add('ball', 6 - G.inv.count('ball'));
    if (!G.inv.count('shell')) G.inv.add('shell', 2);
    if (!G.inv.count('salve')) G.inv.add('salve', 1);
    G.inv.s.dur.hammer = Math.max(80, G.inv.s.dur.hammer ?? 100);
    const q = G.inv.s.quick;
    for (const w of ['hammer', 'revolver', 'shotgun', 'knife'])
      if (G.inv.has(w) && !q.includes(w) && q.includes('')) q[q.indexOf('')] = w;
    const p = G.player;
    p.hp = 72;
    p.stam = 100;
    p.bleeding = false;
    p.reset(0, 109.6, Math.PI);
    this.build('hungry');
    this.preludes('hungry');
    G.stage.fogNow();
    G.cine.play(scenes.hungryRoad(this), () => {
      this.enter('hungry', false);
      this.checkpoint();
    });
  }
  async newGame() {
    this.start(null);
  }
  protected reset() {
    super.resetBase();
    this.crew = {};
    this.drop();
    this.noCrowe();
    this.seen = this.warned = this.wrong = 0;
    this.lost = '';
    this.starHold = 0;
    const R = G.world.ref;
    G.stage.setHour('night');
    G.stage.rain.u.amount.value = 0;
    R.persimmon.fruit.visible = R.snare.rab.visible = true;
    R.lodge.fire.set(this.idx() >= this.idx('lodge'));
    R.lodge.lt.on = false;
    for (const id of ['pen_girl', 'pen_men']) {
      const q = R[id];
      q.open = 0;
      q.door.rotation.y = q.yaw;
      q.lock.visible = q.col.on = true;
    }
    R.stand.fall = 0;
    R.stand.g.rotation.set(0, 0, 0);
    R.stand.g.position.y = R.stand.y;
    for (const q of R.stand.posts) {
      q.hp = 3;
      q.col.on = true;
    }
    for (const c of R.stand.back) c.on = true;
    for (const g of R.gongs) g.ready = g.swing = 0;
    R.ring(false);
  }
  leave() {
    this.drop();
    this.noCrowe();
    this.crew = {};
    G.stage.setHour('night');
  }
  wipe() {
    super.wipe();
    this.crew = {};
    this.stand = null;
  }
  private drop() {
    for (const t of this.traps) t.dispose();
    this.traps = [];
  }
  private steel(id: string, x: number, z: number, yaw: number) {
    const t = new Trap(id, x, z, yaw);
    this.traps.push(t);
    return t;
  }
  doc0(id: string, title: string) {
    if (!G.inv.s.docs.includes(id)) G.inv.s.docs.push(id);
    bus.emit('toast', 'Added to the journal: ' + title);
  }
  /** somebody whose name he has not been told is only a voice */
  name(_k: string) {
    this.flags.crowe = 1;
  }
  crowe(x: number, z: number) {
    this.noCrowe();
    const n = (this.stand = new Npc('crowe', x, z, 0));
    n.idle = 'long_idle';
    G.npcs.push(n);
    return n;
  }
  noCrowe() {
    const s = this.stand;
    if (!s) return;
    this.stand = null;
    const i = G.npcs.indexOf(s);
    if (i >= 0) {
      G.npcs.splice(i, 1);
      s.dispose();
    }
  }
  hunter() {
    if (!G.boss) (G as any).boss = new Huntsman({ x: HUNT.x, z: HUNT.z, r: HUNT.r }, () => this.traps);
    return G.boss as any as Huntsman;
  }
  async retry() {
    if (this.stage === 'hunt') this.flags.tries = (this.flags.tries || 0) + 1;
    if (this.stage === 'camp') this.flags.camptries = (this.flags.camptries || 0) + 1;
    const t = this.flags.tries,
      l = this.last;
    if (l) {
      l.flags.tries = t;
      l.flags.camptries = this.flags.camptries;
      if (l.stage === 'hunt' || l.stage === 'camp') l.p.hp = 100;
    }
    await super.retry();
  }
  // ---------------------------------------------------------------- everything that can be touched
  protected build(at: Stage) {
    const R = G.world.ref,
      U = G.use,
      F = this.flags,
      item = U.item.bind(U),
      n = this.idx(at);
    if (F.persimmon) R.persimmon.fruit.visible = false;
    if (F.rabbit) R.snare.rab.visible = false;
    const eat = (id: string, ref: any, label: string, r: number, f: () => void) =>
      U.add({
        id,
        x: ref.x,
        y: ref.y + 0.8,
        z: ref.z,
        r,
        label,
        when: () => this.stage === 'hungry' && !F[id],
        act: () =>
          G.player.use(
            'interact',
            1.0,
            () => {
              F[id] = 1;
              f();
              this.larder();
            },
            ref,
          ),
      });
    eat('persimmon', R.persimmon, 'Pick the persimmons', 2.1, () => {
      R.persimmon.fruit.visible = false;
      G.inv.add('persimmon', 3);
      bus.emit('got', { item: 'persimmon', n: 3 });
      this.say('Isaiah', 'Soft as a bruise. That\u2019s when they\u2019re good.', 2.8);
    });
    eat('rabbit', R.snare, 'Take the rabbit from the snare', 1.8, () => {
      R.snare.rab.visible = false;
      G.inv.add('rabbit', 1);
      bus.emit('got', { item: 'rabbit', n: 1 });
      this.say('Isaiah', 'Somebody else is hungry out here too. I\u2019m sorry, friend.', 3);
      this.doc0('knots', 'A note under the snare');
    });
    eat('seep', R.seep, 'Pull the yarrow by the water', 1.9, () => {
      G.inv.add('yarrow', 2);
      bus.emit('got', { item: 'yarrow', n: 2 });
      this.say('Isaiah', 'For Amos\u2019s foot. Esther will know what to do with it.', 3);
    });
    item('3h_ball', 'ball', 3, 9.6, null, 97.2);
    item('3h_cloth', 'cloth', 1, -9.4, null, 87.2);
    // what is at the end of the wrong roads is worth something, so no turning is wasted
    const e = (id: string) => R['end_' + id];
    item('3w1_ball', 'ball', 5, e('w1').x + 1.6, null, e('w1').z + 0.2);
    item('3e1_shell', 'shell', 2, e('e1').x - 0.2, null, e('e1').z - 1.3);
    item('3e1_iron', 'iron', 2, e('e1').x + 1.2, null, e('e1').z + 0.4);
    item('3w2_salve', 'salve', 1, e('w2').x - 0.8, null, e('w2').z - 0.4);
    item('3w3_powder', 'powder', 2, e('w3').x + 0.8, null, e('w3').z + 0.3);
    item('3e3_shell', 'shell', 3, e('e3').x + 0.4, null, e('e3').z + 0.6);
    U.add({
      id: 'blind',
      x: e('w1').x - 0.6,
      y: e('w1').y + 0.6,
      z: e('w1').z + 1.4,
      r: 1.9,
      label: 'Read what is pinned inside the blind',
      when: () => !F.blind,
      act: () => {
        F.blind = 1;
        this.doc('blind');
        this.learn('hounds');
      },
    });
    // the door
    const L = R.lodge,
      A = (x: number, z: number, h = 0) => L.at(x, z, h);
    U.add({
      id: 'knock',
      x: 0,
      y: L.y + 1.2,
      z: L.z + L.hz + 0.4,
      r: 2,
      prio: 0.5,
      label: 'Knock',
      when: () => this.stage === 'stars' && !F.knocked && G.pursuit.level < 5 && !this.bg,
      act: () => this.run(this.knocking()),
    });
    const talk = (who: CrewName | 'moses' | 'amos' | 'dinah', label: string, f: () => Scene) =>
      U.add({
        id: 'talk_' + who,
        get x() {
          return at3(who)?.pos.x ?? 0;
        },
        get y() {
          return (at3(who)?.pos.y ?? -50) + 1.2;
        },
        get z() {
          return at3(who)?.pos.z ?? 0;
        },
        r: 1.8,
        label,
        when: () => this.stage === 'lodge' && !!at3(who) && !F['tk_' + who] && !this.bg,
        act: () => {
          F['tk_' + who] = 1;
          this.run(f());
        },
      } as any);
    const at3 = (w: string): Npc | undefined =>
      w === 'moses' ? this.mate || undefined : (this.crew as any)[w] || (this.folk as any)[w];
    talk('hester', 'Talk to Hester', () => this.withHester());
    talk('ruby', 'Talk to Ruby', () => this.withRuby());
    talk('caleb', 'Talk to Caleb', () => this.withCaleb());
    talk('amos', 'Talk to Amos', () => this.withAmos());
    const pot = A(-4.1, 0.95, 0.5);
    U.add({
      id: 'pot',
      ...pot,
      r: 1.7,
      label: 'Take a cup of broth',
      when: () => this.stage === 'lodge' && !F.broth,
      act: () =>
        G.player.use(
          'interact',
          1,
          () => {
            F.broth = 1;
            G.player.hp = 100;
            sound.play('water', { v: 0.5 });
            bus.emit('healed', 'bread');
            this.say('Isaiah', 'Mostly water. Best thing I ever put in my mouth.', 3);
          },
          pot,
        ),
    });
    const bed = A(-0.9, 2.7, 0.3);
    U.add({
      id: 'sleep',
      ...bed,
      r: 1.8,
      prio: 0.3,
      label: 'Lie down',
      when: () => this.stage === 'lodge' && !this.bg,
      act: () => this.to('night'),
    });
    // pens
    for (const id of ['girl', 'men'] as const) {
      const q = R['pen_' + id];
      if (F['pen_' + id]) {
        q.open = 1;
        q.lock.visible = q.col.on = false;
      }
      U.add({
        id: 'pen_' + id,
        x: q.knob.x,
        y: q.y + 1,
        z: q.knob.z,
        r: 1.7,
        prio: 0.4,
        label: () => (G.inv.has('penkey') ? 'Unlock the pen' : 'Break the lock. It will be heard'),
        when: () => (this.stage === 'camp' || this.stage === 'hunt') && !F['pen_' + id],
        act: () => this.openPen(id, 0),
      });
    }
    U.add({
      id: 'desk',
      x: R.desk.x,
      y: R.desk.y,
      z: R.desk.z,
      r: 1.7,
      prio: 0.3,
      label: 'Search his table',
      when: () => this.stage === 'camp' && !F.desk,
      act: () => {
        F.desk = 1;
        G.inv.add('penkey', 1);
        bus.emit('got', { item: 'penkey', n: 1 });
        sound.play('iron', { v: 0.5 });
        this.doc('receipt');
        this.doc0('needlebox', 'A letter with a velvet box');
        this.learn('sale');
      },
    });
    const c = R.camp;
    item('3c_ball', 'ball', 6, 9.2, G.world.H(9.2, -79) + 0.9, -79);
    item('3c_shell', 'shell', 3, 24.4, G.world.H(24.4, -87.4) + 0.5, -87.0);
    item('3c_salve', 'salve', 1, 4.6, null, -88.6);
    item('3c_bread', 'bread', 1, c.x + 1.6, null, c.z + 1.4);
    item('3r_salve', 'salve', 1, 4.6, null, -103.4);
    item('3r_ball', 'ball', 4, 5.6, null, -104.2);
    // steel
    if (n < this.idx('hunt')) for (const [id, x, z, y] of STEEL) this.steel(id, x, z, y);
    if (n >= this.idx('hunt') && n < this.idx('dawn')) for (const [id, x, z, y] of RING) this.steel(id, x, z, y);
    if (F.caleb === 'front') this.known();
    this.triggers(at);
    this.people(at);
    for (const q of this.groupsFor(at)) this.spawn(q);
  }
  /** he carried these for Crowe, and he knows where every one of them is */
  private known() {
    for (const t of this.traps) if (t.id === 'c1' || t.id === 'c2' || t.id === 'c5' || t.id === 'r1') t.spring(true);
  }
  private larder() {
    const F = this.flags,
      n = +!!F.persimmon + +!!F.rabbit + +!!F.seep;
    if (n >= 2) this.goal('Catch Moses up at the bend.', { x: -0.4, z: 87.6 });
    else
      this.goal(
        'One more thing to eat, or something for Amos\u2019s foot.',
        F.persimmon ? G.world.ref.snare : G.world.ref.persimmon,
      );
    this.checkpointSoon();
  }
  protected checkpointSoon() {
    later(() => G.mode === 'play' && G.pursuit.level < 5 && this.checkpoint(), 1500);
  }
  // ---------------------------------------------------------------- talk
  private *knocking(): Scene {
    sound.play('knock', { x: 0, y: 1, z: LODGE.z + LODGE.hz, v: 1 });
    sound.play('wood', { x: 0, y: 1, z: LODGE.z + LODGE.hz, v: 0.8, r: 0.8 });
    yield 1.6;
    yield sub('A woman\u2019s voice', 'Is the branch still talking?', 2);
    bus.emit('ask', {
      q: 'A woman\u2019s voice behind the door: \u201cIs the branch still talking?\u201d',
      o: [
        ['\u201cIt quit a while back.\u201d', 'You kept it on your left until it went into the ground.', () => this.answer(true)],
        ['\u201cIt\u2019s talking fine.\u201d', 'You are not sure what she is asking.', () => this.answer(false)],
      ],
    });
  }
  private answer(ok: boolean) {
    if (!ok) {
      this.say('A woman\u2019s voice', 'Then you\u2019ve come to the wrong house. Go home and listen.', 3.4);
      later(
        () => this.say('Moses', 'Three. Keep the branch on your left hand till it quits. She wants to know did we walk it.', 4.4),
        3700,
      );
      return;
    }
    this.flags.knocked = 1;
    this.say('Isaiah', 'It quit a while back.', 1.8);
    later(() => sound.play('unlock', { x: 0, y: 1, z: LODGE.z + LODGE.hz, v: 1 }), 1700);
    later(() => {
      this.gather();
      G.cine.play(scenes.inside(this), () => this.to('lodge'));
    }, 2300);
  }
  private *withHester(): Scene {
    yield speak(
      this.crew.hester,
      'Hester',
      'That string by the hearth? One knot for every soul came in. I cut one off when they go out right.',
      5,
    );
    yield mine('How many did you never get to cut?', 2.2);
    yield speak(this.crew.hester, 'Hester', 'Read it yourself. You\u2019ve got the letters.', 2.6);
    this.doc0('string', 'Hester\u2019s string');
    this.learn('quilts');
    this.learn('few');
  }
  private *withRuby(): Scene {
    yield speak(
      this.crew.ruby,
      'Ruby',
      'He had us walk in the water till my littlest couldn\u2019t feel her feet. Crowe. He never ran. You\u2019d look back and he\u2019d be there, walking.',
      6.6,
    );
    yield mine('He got a horse?', 1.4);
    yield speak(this.crew.ruby, 'Ruby', 'He\u2019s got ears. He stands still and lets you tell him where you are.', 4);
  }
  private *withCaleb(): Scene {
    yield speak(this.crew.caleb, 'Caleb', 'You\u2019re the smith. The one with the paper out on him.', 2.8);
    yield mine('Where\u2019d you see a paper, all the way out here?', 2.6);
    yield speak(this.crew.caleb, 'Caleb', 'On a tree. I don\u2019t know. Some tree.', 2.4);
  }
  private *withAmos(): Scene {
    if (this.flags.seep) {
      yield speak(
        this.folk.amos,
        'Amos',
        'She packed it with that weed of yours. It\u2019s quit throbbing. I\u2019d dance, but Dinah would sing.',
        5,
      );
    } else {
      yield speak(this.folk.amos, 'Amos', 'It\u2019s only hot when I think about it.', 2.4);
      yield mine('Then think about biscuits.', 1.8);
    }
  }
  // ---------------------------------------------------------------- pens
  private openPen(id: 'girl' | 'men', n: number) {
    const q = G.world.ref['pen_' + id],
      F = this.flags,
      key = G.inv.has('penkey');
    const open = () => {
      F['pen_' + id] = 1;
      q.lock.visible = q.col.on = false;
      q.open = 0.01;
      G.world.nav.bake(q.x - 3, q.z - 3, q.x + 3, q.z + 3);
      sound.play('unlock', { v: 1 });
      sound.play('door', { x: q.x, y: 1, z: q.z, v: 1 });
      if (id === 'girl') {
        later(() => {
          this.need('lettie', q.x, q.z);
          G.cine.play(scenes.lettie(this), () => this.freed());
        }, 600);
      } else {
        for (const w of ['gabriel', 'ned'] as const) this.need(w, q.x, q.z).follow();
        this.say('Ned', 'Is it a trick?', 1.4);
        later(() => this.say('Gabriel', 'He\u2019s got a hammer and no hat, Ned. It ain\u2019t a trick.', 3), 1600);
        this.freed();
      }
    };
    if (key) {
      G.player.use('interact', 1.0, open, q.knob);
      return;
    }
    G.player.use('hammer1', 0.75, () => (n < 2 ? this.openPen(id, n + 1) : open()), q.knob);
    later(() => {
      sound.play('clang', { x: q.knob.x, y: 1.1, z: q.knob.z, v: 1 });
      G.stage.fx.sparks(q.knob.x, q.y + 1, q.knob.z, 18, 0, 0.3, 0.6);
      G.cam.shake(0.25);
      G.pursuit.noise(q.knob.x, q.knob.z, 26, 'iron');
    }, 260);
  }
  private freed() {
    const F = this.flags,
      R = G.world.ref;
    if (F.pen_girl && F.pen_men) {
      this.goal('Take them north, up the hill road.', { x: 0, z: -110 });
      this.once('ring0', () => {
        const g = R.gongs[1];
        later(() => {
          sound.play('bell', { x: g.x, y: 1.6, z: g.z, v: 1, r: 1.5, wet: 0.7, ref: 30 });
          this.run(this.farIron());
        }, 3500);
      });
    } else
      this.goal(
        F.pen_girl ? 'Open the other pen.' : 'Find Lettie. She is in the pen by the trees.',
        F.pen_girl ? R.pen_men.front : R.pen_girl.front,
      );
    this.checkpointSoon();
  }
  private *farIron(): Scene {
    yield 0.8;
    yield speak(this.crew.ned, 'Ned', 'That\u2019s his iron. That\u2019s him calling.', 2.4);
    yield speak(this.crew.caleb, 'Caleb', 'He\u2019s between us and the hill. He\u2019s always between.', 2.8);
    yield mine('Stay behind me. All of you.', 2);
  }
  private need(n: CrewName, x: number, z: number) {
    return (this.crew[n] ??= this.bring(n, x, z, 0));
  }
  protected bring(n: any, x: number, z: number, yaw: number, idle = 'stand') {
    const c = new Npc(n, x, z, yaw);
    c.idle = n === 'lettie' ? 'stand_k' : idle;
    G.npcs.push(c);
    return c;
  }
  protected gather() {
    const p = G.player.pos;
    if (!this.mate) this.mate = this.bring('moses', p.x + 1, p.z + 1, 0);
    for (const n of ['dinah', 'amos', 'esther'] as const) if (!this.folk[n]) this.folk[n] = this.bring(n, 0, LODGE.z, 0);
    for (const n of ['hester', 'ruby', 'caleb'] as const) this.need(n, 1, LODGE.z);
  }
  protected people(at: Stage) {
    const p = G.player,
      n = this.idx(at),
      F = this.flags,
      R = G.world.ref;
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    const by = (k: number) =>
      G.world.nav.nearest(p.pos.x + s * 2.3 + c * 1.1 * k, p.pos.z + c * 2.3 - s * 1.1 * k) || [p.pos.x, p.pos.z];
    const q = by(1);
    this.mate = this.bring('moses', q[0], q[1], p.yaw, 'idle');
    this.mate.follow();
    if (at === 'hungry') {
      this.folk.dinah = this.bring('dinah', -3.3, 113.6, 1.7, 'crouch');
      this.folk.amos = this.bring('amos', -2.5, 115, 2.3, 'sit');
      this.folk.esther = this.bring('esther', 0.1, 115.1, -2.4, 'crouch');
    }
    if (at === 'lodge' || at === 'night') {
      const L = R.lodge,
        put = (w: Npc, x: number, z: number, yaw: number, clip = 'stand') => {
          const a = L.at(x, z);
          w.put(a.x, a.z, yaw);
          w.stay();
          w.faceP = false;
          w.mode = 'act';
          w.play(clip, true);
        };
      this.gather();
      const late = at === 'night';
      if (late) put(this.crew.hester!, -2.9, -2.2, -0.9, 'sit');
      else put(this.crew.hester!, -2.5, -0.5, 1.6);
      if (late) put(this.crew.ruby!, 3.9, 1.75, 1.9, 'crouch');
      else put(this.crew.ruby!, 2.1, -1, -1.2);
      put(this.crew.caleb!, 3, -3, 0.2);
      put(this.mate, -3.6, 1.9, 2.4, 'sit');
      if (late) put(this.folk.dinah!, 0.6, 3.1, 0.4, 'crouch');
      else put(this.folk.dinah!, 3.5, 0.3, -2.2);
      put(this.folk.amos!, 1.5, 2.75, -1.6, 'sit');
      put(this.folk.esther!, 0.8, 2.2, 0.9, 'crouch');
    }
    if (at === 'camp' || at === 'hunt') {
      const w = by(-1);
      this.need('caleb', w[0], w[1]).follow();
      const g = R.pen_girl,
        m = R.pen_men;
      const L = this.need('lettie', g.x, g.z),
        A = this.need('gabriel', m.at(-0.8, -0.3).x, m.at(-0.8, -0.3).z),
        N = this.need('ned', m.at(0.9, 0.2).x, m.at(0.9, 0.2).z);
      if (F.pen_girl) (L.put(q[0], q[1]), L.follow());
      else ((L.mode = 'act'), L.play('stand_k', true));
      for (const o of [A, N])
        if (F.pen_men) (o.put(w[0], w[1]), o.follow());
        else ((o.mode = 'act'), o.play(o === N ? 'sit' : 'stand', true));
    }
    if (at === 'hunt') this.line();
    if (at === 'dawn') {
      this.gather();
      for (const w of ['lettie', 'gabriel', 'ned'] as const) this.need(w, 0, -150);
    }
    void n;
  }
  /** they wait at the mouth of the clearing, out of his reach */
  private line() {
    const S: [Npc | null | undefined, number, number][] = [
      [this.mate, -1.9, -105.4],
      [this.crew.caleb, 1.5, -105.2],
      [this.crew.lettie, 0.6, -103.6],
      [this.crew.gabriel, 2.9, -104.2],
      [this.crew.ned, -3, -103.8],
    ];
    for (const [n, x, z] of S) {
      if (!n) continue;
      const q = G.world.nav.nearest(x, z) || [x, z];
      n.put(q[0], q[1], Math.PI);
      n.stay();
    }
  }
  // ---------------------------------------------------------------- who is out there
  protected groupsFor(s: Stage) {
    return (({ hungry: ['road'], stars: ['road', 'forks'], night: [], camp: ['camp'] } as Partial<Record<Stage, string[]>>)[s] ||
      []) as string[];
  }
  spawn(g: string) {
    if (this.spawned.has(g)) return;
    this.spawned.add(g);
    const hard = settings.difficulty === 'harrowing',
      easy = settings.difficulty === 'story',
      R = G.world.ref;
    if (g === 'road') {
      this.foe('hollow', { id: 'r_h1', x: -21, z: 92, dormant: true });
      this.foe('overseer', {
        id: 'r_1',
        x: 13,
        z: 94,
        route: [
          [13, 94, 3],
          [22, 88, 2],
          [12, 83, 4],
        ],
      });
      if (hard) this.foe('hollow', { id: 'r_h2', x: 24, z: 96, dormant: true });
    }
    if (g === 'forks') {
      const e = (id: string) => R['end_' + id];
      this.foe('overseer', { id: 'k_1', x: e('w1').x + 2.2, z: e('w1').z + 2.4, yaw: 1.2, still: true });
      this.foe('hollow', { id: 'k_h1', x: e('e1').x - 1, z: e('e1').z + 1.4 });
      this.foe('hollow', { id: 'k_h2', x: e('w2').x + 0.4, z: e('w2').z + 1.6, dormant: true });
      this.foe('hollow', { id: 'k_h3', x: 15.4, z: 21.4 });
      this.foe('hollow', { id: 'k_h4', x: 2.4, z: -9 });
      if (!easy) {
        this.foe('hollow', { id: 'k_h5', x: e('w2').x - 1.2, z: e('w2').z + 0.4, dormant: true });
        const d = this.foe('hound', { id: 'k_d', x: e('e3').x - 1, z: e('e3').z + 1.6 }) as Hound | null,
          o = this.foe('overseer', { id: 'k_2', x: e('e3').x - 0.6, z: e('e3').z + 2.4, yaw: 0, still: true });
        if (d) d.handler = o as Overseer;
      }
    }
    if (g === 'camp') {
      const c = R.camp;
      this.foe('overseer', { id: 'c_1', x: c.x - 1.6, z: c.z + 1.4, yaw: 2.4, still: true });
      const h = this.foe('overseer', {
        id: 'c_2',
        x: 19,
        z: -83,
        route: [
          [19, -83, 4],
          [18.4, -89.4, 4],
          [12.6, -90.8, 3],
        ],
      });
      const tries = this.flags.camptries || 0;
      if (hard || tries < 2)
        this.foe('overseer', {
          id: 'c_3',
          x: 5,
          z: -76,
          route: [
            [5, -76, 4],
            [1.4, -84, 3],
            [5, -93, 3],
          ],
        });
      if (hard) this.foe('overseer', { id: 'c_4', x: 20.4, z: -92.4, yaw: 0.6, still: true });
      if (hard)
        this.foe('overseer', {
          id: 'c_5',
          x: 14,
          z: -98,
          route: [
            [14, -98, 4],
            [7, -97, 4],
          ],
        });
      const D = [
        this.foe('hound', { id: 'c_d1', x: 17.4, z: -80.6 }),
        easy || (tries > 0 && !hard) ? null : this.foe('hound', { id: 'c_d2', x: 10.8, z: -88.2 }),
      ] as (Hound | null)[];
      for (const d of D) {
        if (!d) continue;
        d.handler = h as Overseer;
        // he has been feeding them since September
        if (this.flags.caleb === 'beside') {
          d.sight = 2.6;
          d.hearing = 0.3;
        }
      }
    }
  }
  // ---------------------------------------------------------------- what happens where
  protected triggers(at: Stage) {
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
    void at;
    const near = (x: number, z: number, r: number) => dist2(P.x, P.z, x, z) < r;
    t(
      'bend',
      ['hungry'],
      () => +!!F.persimmon + +!!F.rabbit + +!!F.seep >= 2 && near(-0.4, 87.6, 4) && G.pursuit.level < 4,
      () => {
        G.inv.take('rabbit', 9);
        G.cine.play(scenes.shared(this), () => this.to('stars'));
      },
    );
    t(
      'fork1',
      ['stars'],
      () => near(4, 60, 6.5),
      () => {
        this.say('Moses', 'There\u2019s your three roads. Don\u2019t ask me. Ask it.', 3.2);
        bus.emit(
          'tip',
          'Three roads. Look up for the crooked W of five stars. The North Star stands alone below it. Hold your gaze on it, and see which road runs under it.',
        );
      },
    );
    t(
      'tree',
      ['stars'],
      () => near(3, 38, 6),
      () => {
        this.run(
          (function* (ch: Chapter3): Scene {
            yield speak(ch.mate, 'Moses', 'Two pines been struck. One on each hand.', 2.8);
            yield mine('Opened. And couldn\u2019t kill.', 2);
          })(this),
        );
        this.goal('Go by the pine that lightning opened and couldn\u2019t kill.');
      },
    );
    t(
      'water',
      ['stars'],
      () => near(10, 12, 6),
      () => {
        this.run(
          (function* (ch: Chapter3): Scene {
            yield mine('Hear that?', 1.2);
            yield speak(ch.mate, 'Moses', 'I hear it. Which hand?', 1.8);
          })(this),
        );
        this.goal('Keep the branch on your left hand till it quits talking.');
      },
    );
    t(
      'quit',
      ['stars'],
      () => P.z < -14 && Math.abs(P.x) < 9,
      () => {
        this.say('Isaiah', 'It\u2019s stopped. It just went into the ground.', 2.8);
        this.goal('Knock at the lodge.', { x: 0, z: LODGE.z + LODGE.hz + 1 });
        this.checkpointSoon();
      },
    );
    for (const [id, x, z, say] of [
      ['w1', -20, 47.4, 'The star\u2019s on my right hand. This ain\u2019t it.'],
      ['e1', 24, 50, 'The star\u2019s on my left. We\u2019re walking wrong.'],
      ['w2', -15, 27, 'That one\u2019s dead clean through. Wrong tree.'],
      ['w3', -6, 11, 'The water\u2019s on my right.'],
      ['e3', 24, 9, 'I can\u2019t hear the branch at all from here.'],
    ] as [string, number, number, string][])
      t(
        'no_' + id,
        ['stars'],
        () => near(x, z, 4),
        () => {
          this.say('Isaiah', say, 3);
          later(() => this.say('Moses', 'Then we know one more road it isn\u2019t.', 2.4), 3200);
        },
      );
    // the way out of the house
    t(
      'meet',
      ['night'],
      () => near(MEET.x, MEET.z, 8.6) && !this.crew.caleb?.goal,
      () => {
        G.cine.play(scenes.stump(this), () => this.choose());
      },
    );
    t(
      'see',
      ['camp'],
      () => P.z < -72 && P.x > -6,
      () => {
        this.run(
          (function* (ch: Chapter3): Scene {
            yield speak(
              ch.crew.caleb,
              'Caleb',
              'She\u2019s in the little one, by the trees. There\u2019s two men in the long one.',
              4,
            );
            yield speak(ch.crew.caleb, 'Caleb', 'He keeps the key on his table. Under the lamp.', 2.8);
          })(this),
        );
        this.goal('Free Lettie and the men. Crowe\u2019s key is on his table.', G.world.ref.desk);
      },
    );
    t(
      'hunt',
      ['camp'],
      () => !!F.pen_girl && !!F.pen_men && P.z < -108.2 && Math.abs(P.x) < 6,
      () => this.to('hunt'),
    );
    t(
      'turnback',
      ['camp'],
      () => !(F.pen_girl && F.pen_men) && P.z < -101 && P.x < 9,
      () => {
        delete F.t_turnback;
        this.say('Caleb', 'Not without her.', 1.8);
      },
    );
  }
  private choose() {
    const c = (k: string) => {
      this.flags.caleb = k;
      later(() => G.cine.play(scenes.ridge(this), () => this.to('camp')), 300);
    };
    bus.emit('ask', {
      q: 'He is sixteen, and he has told a man named Gideon Crowe how many people are asleep in that house. How does he walk with you?',
      o: [
        [
          '\u201cWalk beside me.\u201d',
          'Crowe\u2019s dogs know his hand. They will not bark while he is next to you.',
          () => c('beside'),
        ],
        [
          '\u201cWalk in front, where I can see you.\u201d',
          'He laid some of that steel himself. He will spring it before you reach it.',
          () => c('front'),
        ],
      ],
    });
  }
  // ---------------------------------------------------------------- moving on
  protected enter(s: Stage, loaded: boolean) {
    const R = G.world.ref,
      F = this.flags;
    this.goal(OBJ[s] || '');
    if (s === 'hungry') {
      this.spawn('road');
      const n = +!!F.persimmon + +!!F.rabbit + +!!F.seep;
      if (n >= 1) this.larder();
      else this.mk = R.persimmon;
      const m = this.mate!;
      if (loaded) m.put(0.4, 87.2, 2);
      else m.walk(0.4, 87.2);
      m.idle = 'idle';
    }
    if (s === 'stars') {
      this.spawn('forks');
      this.mate?.follow();
      if (F.t_quit) this.goal('Knock at the lodge.', { x: 0, z: LODGE.z + LODGE.hz + 1 });
      else if (F.t_water) this.goal('Keep the branch on your left hand till it quits talking.');
      else if (F.t_tree) this.goal('Go by the pine that lightning opened and couldn\u2019t kill.');
      else if (F.star3) this.goal('Take the road that runs under the star.');
    }
    if (s === 'lodge') {
      for (const e of G.enemies) e.dispose();
      G.enemies.length = 0;
      G.pursuit.reset();
      R.lodge.fire.set(true);
      R.lodge.lt.on = true;
      if (loaded) this.seat(-0.2, 1.4);
      this.goal('Rest at the lodge. Eat, talk to them, then lie down.', R.lodge.at(-0.9, 2.7));
    }
    if (s === 'night') {
      R.lodge.fire.set(true);
      this.warned = 0;
      if (!loaded) G.cine.play(scenes.wakes(this), () => this.slip());
      else {
        G.world.setDoor(R.lodge.back, true, true);
        this.seat(1.2, -1.2);
        this.crew.caleb!.put(2.8, -42.4, Math.PI);
        this.slip();
      }
    }
    if (s === 'camp') {
      this.spawn('camp');
      if (F.caleb === 'front') this.known();
      this.mate?.follow();
      this.crew.caleb?.follow();
      this.goal(OBJ.camp!, { x: 6, z: -80 });
      if (F.t_see) this.freed();
      if (F.t_see && !F.pen_girl && !F.desk) this.goal('Free Lettie and the men. Crowe\u2019s key is on his table.', R.desk);
      for (const w of ['lettie', 'gabriel', 'ned'] as const) if (!this.crew[w]) this.penned(w);
    }
    if (s === 'hunt') this.stalk(loaded);
    if (s === 'dawn') {
      this.gather();
      for (const w of ['lettie', 'gabriel', 'ned'] as const) this.need(w, 0, -150);
      G.cine.play(scenes.hilltop(this), () => this.finish());
    }
    if (s === 'end') G.mode = 'end';
  }
  private penned(w: CrewName) {
    const q = G.world.ref[w === 'lettie' ? 'pen_girl' : 'pen_men'],
      a = w === 'lettie' ? q.at(0, 0) : w === 'ned' ? q.at(0.9, 0.2) : q.at(-0.8, -0.3);
    const n = this.need(w, a.x, a.z);
    n.mode = 'act';
    n.play(w === 'lettie' ? 'stand_k' : w === 'ned' ? 'sit' : 'stand', true);
  }
  private seat(x: number, z: number) {
    const a = G.world.ref.lodge.at(x, z);
    G.player.pos.set(a.x, a.y, a.z);
    G.player.place();
  }
  /** out by the back, down through the pines, with somebody walking ahead who keeps stopping */
  private slip() {
    const c = this.crew.caleb!,
      W: [number, number][] = [
        [-3, -42.6],
        [-11, -46.4],
        [-16, -51.6],
        [MEET.x - 0.2, MEET.z + 1],
      ];
    let i = 0;
    const go = () => {
      if (this.stage !== 'night' || c !== this.crew.caleb) return;
      if (i >= W.length) return;
      const [x, z] = W[i++];
      c.walk(x, z, false, go);
    };
    go();
    this.goal(OBJ.night!);
    bus.emit(
      'tip',
      G.input.device === 'touch'
        ? 'Crouch, and keep well back. He looks behind him when he hears something.'
        : `Crouch [${G.input.label('crouch')}], and keep well back. He looks behind him when he hears something.`,
    );
  }
  // ---------------------------------------------------------------- Gideon Crowe
  private stalk(loaded: boolean) {
    const F = this.flags,
      R = G.world.ref,
      p = G.player;
    for (const e of G.enemies) e.dispose();
    G.enemies.length = 0;
    G.pursuit.reset();
    this.bg = null;
    this.drop();
    for (const [id, x, z, y] of RING) this.steel(id, x, z, y);
    this.line();
    G.mercy = Math.max(0.5, 0.95 - 0.1 * (F.tries || 0));
    const b = this.hunter();
    G.use.item('h_salve', 'salve', 1, HUNT.x - 1.4, null, HUNT.z + 10.4);
    G.use.item('h_ball', 'ball', 6, HUNT.x + 1.6, null, HUNT.z + 10.8);
    if (F.beast) {
      // the stand is down already
      this.topple(true);
      b.fall();
      b.at = 'ground';
      b.change();
      b.put(HUNT.x, HUNT.z + 1.5);
      R.ring(true);
      p.reset(HUNT.x + 0.6, HUNT.z + 9.5, Math.PI);
      this.unleash(false);
      return;
    }
    const go = () => {
      b.active = true;
      this.cue = null;
      this.goal(OBJ.hunt!, R.stand);
      R.ring(true);
      if (!loaded) this.say('Moses', 'The legs of it! Knock the legs out!', 2.4);
      bus.emit(
        'tip',
        'He cannot be reached up there. Keep a pine between you and the barrel, then break both front legs of the stand with the hammer.',
      );
    };
    if (loaded) {
      b.put(R.stand.x, R.stand.z + 0.3, R.stand.top, 0);
      p.reset(0, HUNT.z + 11.5, Math.PI);
      go();
    } else {
      p.reset(0, HUNT.z + 11.5, Math.PI);
      this.checkpoint();
      G.cine.play(scenes.huntsman(this), go);
    }
  }
  /** what got up is not listening to anybody, and hears everything */
  private unleash(first: boolean) {
    const b = this.hunter();
    this.flags.beast = 1;
    b.active = true;
    this.cue = null;
    this.goal('He hunts by ear. Stand still, strike the hanging iron, or lead him over his own steel.');
    if (first) {
      G.player.hp = Math.max(G.player.hp, 60);
      this.checkpoint();
    }
    bus.emit(
      'tip',
      'He is blind and hears everything. Go slow or stand still and he loses you. Strike one of the four hanging irons to bring him to his knees, then hit him.',
    );
  }
  private topple(now = false) {
    const S = G.world.ref.stand;
    if (S.fall) return;
    S.fall = now ? 1 : 0.001;
    for (const q of S.posts) q.col.on = false;
    for (const c of S.back) c.on = false;
    if (now) return;
    sound.play('collapse', { x: S.x, y: 1, z: S.z, v: 1 });
    sound.play('woodfall', { x: S.x, y: 1, z: S.z, v: 1 });
    G.cam.shake(0.8);
    G.stage.fx.splinters(S.x, S.y + 1.4, S.z + 1, 30);
  }
  knot(p: { x: number; z: number }) {
    if (this.stage !== 'hunt') return null;
    const R = G.world.ref,
      b = G.boss as any;
    if (b?.form === 'man' && b.at === 'perch') {
      const q = R.stand.posts.find((s: any) => s.hp > 0 && dist2(s.x, s.z, p.x, p.z) < 1.9);
      if (q) return q;
    }
    return R.gongs.find((g: any) => dist2(g.x, g.z, p.x, p.z) < 1.9) || null;
  }
  protected struck(h: any) {
    const tag: string = h.col?.tag || '',
      R = G.world.ref;
    if (tag.startsWith('stand')) {
      const q = R.stand.posts[+tag.slice(5)],
        b = G.boss as any;
      if (!q || q.hp <= 0 || this.stage !== 'hunt') return;
      q.hp -= h.heavy ? 2 : 1;
      sound.play('wood', { x: q.x, y: 1, z: q.z, v: 1, r: 0.8 });
      G.stage.fx.splinters(q.x, q.y + 1, q.z, 14);
      R.stand.g.rotation.z = (q === R.stand.posts[0] ? 0.02 : -0.02) * (3 - q.hp);
      if (q.hp > 0) return;
      sound.play('woodfall', { x: q.x, y: 1, z: q.z, v: 1 });
      if (R.stand.posts.every((s: any) => s.hp <= 0)) {
        this.topple();
        b?.fall?.();
        this.goal('Finish what he started.');
      } else {
        this.say('Moses', 'One more!', 1.2);
        q.col.on = false;
      }
    }
    if (tag === 'gong') this.beat3(R.gongs.find((g: any) => g.col === h.col));
    const t = this.traps.find((q) => !q.shut && dist2(q.x, q.z, h.x, h.z) < 0.7);
    t?.spring();
  }
  protected shot(h: any) {
    const g = G.world.ref.gongs.find((q: any) => dist2(q.x, q.z, h.x, h.z) < 0.75 && h.y > q.y + 0.8);
    if (g) this.beat3(g);
  }
  /** strike one of his irons */
  private beat3(g: any, them = false) {
    if (!g) return;
    g.swing = 1;
    sound.play('bell', { x: g.x, y: 1.6, z: g.z, v: 1, r: 1.5, wet: 0.5, ref: 12 });
    sound.play('clang', { x: g.x, y: 1.6, z: g.z, v: 1 });
    G.stage.fx.sparks(g.x, g.y + 1.5, g.z, 16, 0, 0.4, 0);
    G.pursuit.noise(g.x, g.z, 40, 'iron', 'world');
    if (g.ready > 0 && !them) {
      this.once('hint_ready', () => this.say('Moses', 'Not that one again. He\u2019s braced for it. Another!', 2.6));
      return;
    }
    const b = G.boss as any;
    if (b?.form === 'beast' && b.ring(g.x, g.z, them ? 3 : 4.6)) {
      g.ready = 14;
      this.once('hint_ring', () =>
        bus.emit(
          'tip',
          'The ringing has him on his knees. Hit him now. That iron needs a while before it will work on him again.',
        ),
      );
    }
  }
  // ---------------------------------------------------------------- every frame
  update(dt: number) {
    this.flow(dt);
    if (G.mode === 'play') {
      if (G.input.hit.has('command') && this.mate) this.command();
      if (this.stage === 'stars') this.gaze(dt);
      if (this.stage === 'night') this.shadow(dt);
      this.tidy();
    }
    for (const t of this.traps) t.update(dt);
    this.machines(dt);
    this.weather(dt);
    this.score(dt);
  }
  command() {
    if (this.stage === 'stars' || this.stage === 'camp') super.command();
  }
  /** find it, and hold it */
  private gaze(dt: number) {
    const F = this.flags,
      p = G.player.pos;
    if (F.star3 || dist2(p.x, p.z, 4, 60) > 11) return;
    if (G.cam.fwd.dot(POLARIS) > 0.9935 && G.pursuit.level < 5) {
      this.starHold += dt;
      if (this.starHold > 1.6) {
        F.star3 = 1;
        bus.emit('star', -1);
        this.learn('star');
        sound.play('bell', { v: 0.12, r: 0.5 });
        this.say('Isaiah', 'There you are. And there\u2019s the road under you.', 3);
        this.goal('Take the road that runs under the star.');
        this.checkpoint();
        return;
      }
    } else this.starHold = Math.max(0, this.starHold - dt * 2);
    bus.emit('star', clamp(this.starHold / 1.6));
  }
  /** he is frightened, and frightened people hear things */
  private shadow(dt: number) {
    const c = this.crew.caleb,
      p = G.player;
    if (!c || c.mode === 'act') return;
    const d = dist2(c.pos.x, c.pos.z, p.pos.x, p.pos.z),
      loud = p.speed > 3 ? 13 : p.crouching ? 2.6 : p.speed > 0.5 ? 6.5 : 3;
    this.seen = d < loud ? this.seen + dt * 1.4 : Math.max(0, this.seen - dt * 0.7);
    if (this.seen > 1 && G.time > this.lick) {
      this.seen = 0;
      this.lick = G.time + 6;
      this.warned++;
      this.say('Caleb', this.warned > 1 ? 'I know somebody\u2019s there.' : 'Who\u2019s that? Who\u2019s there?', 2);
      const g = c.goal;
      c.stay();
      c.yaw = Math.atan2(p.pos.x - c.pos.x, p.pos.z - c.pos.z);
      later(() => {
        if (this.stage === 'night' && g) c.walk(g.x, g.z, this.warned > 1, g.then);
      }, 2600);
      this.once('hint_back', () => bus.emit('tip', 'Too close. Hang back and stay low until he walks on.'));
    }
  }
  protected machines(dt: number) {
    const R = G.world.ref;
    for (const id of ['pen_girl', 'pen_men']) {
      const q = R[id];
      if (q.open > 0 && q.open < 1) q.open = Math.min(1, q.open + dt * 1.8);
      q.door.rotation.y = q.yaw - 1.9 * q.open * q.open;
    }
    for (const g of R.gongs) {
      g.ready = Math.max(0, g.ready - dt);
      g.swing = damp(g.swing, 0, 0.9, dt);
      g.g.rotation.x = 0.34 * g.swing * Math.sin(G.time * 9);
    }
    const S = R.stand;
    if (S.fall > 0) {
      S.fall = Math.min(1, S.fall + dt * 1.5);
      const k = S.fall * S.fall;
      S.g.rotation.x = k * 1.25;
      S.g.position.y = S.y - k * 0.3;
    }
    const b = G.boss as any;
    if (this.stage === 'hunt' && b?.active && b.form === 'beast' && b.phase >= 3 && G.mode === 'play' && !b.beaten) {
      // the people he caught have picked up whatever was lying there
      this.iron -= dt;
      if (this.iron < 0) {
        this.iron = 15;
        const g = R.gongs[R.gongs[0].ready < R.gongs[1].ready ? 0 : 1];
        this.say(
          rnd.pick(['Gabriel', 'Ned', 'Caleb', 'Lettie']),
          rnd.pick(['Over here!', 'Hear that? Hear THAT!', 'Come on! Come on, then!']),
          1.6,
        );
        this.beat3(g, true);
      }
    }
  }
  protected weather(dt: number) {
    const s = G.stage,
      p = G.player.pos,
      z = p.z,
      st = this.stage;
    s.rain.u.amount.value = damp(s.rain.u.amount.value, 0, 0.6, dt);
    const inside = s.rain.indoors(s.cam.position.x, s.cam.position.y, s.cam.position.z),
      hunt = st === 'hunt',
      dawn = st === 'dawn' || st === 'end';
    s.sky.u.clear.value = damp(s.sky.u.clear.value, hunt ? 0.55 : 1, 0.6, dt);
    s.lift = damp(s.lift, inside ? 1.7 : dawn ? 3.1 : hunt ? 4 : 4.3, 1.5, dt);
    s.fogTo.c.set(dawn ? 0x9a7f86 : hunt ? 0x2a3f62 : z > 72 ? 0x24476a : z > -20 ? 0x1f4260 : 0x24486a);
    s.fogTo.d = (dawn ? 0.006 : hunt ? 0.012 : 0.011) * (inside ? 0.6 : 1);
    this.owl -= dt;
    if (this.owl < 0) {
      this.owl = rnd.range(7, 18);
      const a = rnd.range(0, 6.28);
      if (!hunt)
        sound.play(rnd.pick(['owl', 'owl', 'frog', 'crow']), {
          x: p.x + Math.sin(a) * 20,
          y: 5,
          z: z + Math.cos(a) * 20,
          v: 0.5,
        });
    }
    sound.indoor = damp(sound.indoor, inside ? 1 : 0, 3, dt);
    if (G.mode === 'title') return;
    sound.loop('rain', 'L_rain', 0);
    sound.loop('wind', 'L_wind', inside ? 0.12 : hunt ? 0.4 : 0.32);
    sound.loop('crick', 'L_crickets', (inside ? 0.1 : 0.34) * (hunt ? 0.3 : 1));
    // it is a direction, not a decoration: loud beside it, gone where it goes into the ground
    const w = distPath(p.x, z, BRANCH).d;
    sound.loop('creek', 'L_water', clamp(1 - w / 15) * (z < -16 ? 0 : 0.95));
    const R = G.world.ref;
    sound.loop(
      'fire',
      'L_fire',
      clamp(1 - dist2(p.x, z, R.camp.x, R.camp.z) / 11) * 0.7 +
        (st === 'lodge' || st === 'night' ? clamp(1 - dist2(p.x, z, R.lodge.x - 4.8, R.lodge.z) / 10) * 0.6 : 0),
    );
  }
  protected mood(): Want | null {
    const s = this.stage as Stage3;
    if (s === 'stars') return 'north';
    if (s === 'lodge') return 'sanctuary';
    if (s === 'night') return 'dread';
    return null;
  }
  protected preludes(s: Stage) {
    const N: Partial<Record<Stage, any[]>> = {
      hungry: ['sorrow', 'explore', 'stealth', 'combat'],
      stars: ['north', 'combat', 'stealth'],
      lodge: ['sanctuary', 'dread'],
      night: ['dread', 'sorrow'],
      camp: ['stealth', 'suspicion', 'combat', 'combat_high'],
      hunt: ['boss', 'dread'],
      dawn: ['freedom', 'sorrow'],
    };
    sound.preload(...(N[s] || []));
  }
  protected star() {}
}
