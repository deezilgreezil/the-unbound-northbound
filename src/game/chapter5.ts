import { G, later, newStats } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Want } from '../audio/score';
import { clamp, damp, dampAngle, dist2, rnd, yawOf } from '../core/math';
import { Overseer } from '../actors/foes';
import type { Enemy } from '../actors/enemy';
import { Collector } from '../actors/collector';
import { Npc } from '../actors/npc';
import type { CastName } from '../actors/character';
import { Chapter, type SaveState, type Stage, type Stage5 } from './chapter1';
import { freshInv, type InvState } from './inventory';
import { settings } from '../core/settings';
import { HALL, LONG, SMITHY, wholeGlass, type Cell, type Mirror } from '../world/landing';
import * as scenes from './scenes5';
import { mine, speak } from './scenes';
import type { Scene } from './cinematic';
export const ORDER5: Stage[] = ['gate5', 'smith5', 'house5', 'cells', 'mirrors', 'unlock', 'books', 'wharf', 'end'];
const Q = Math.PI / 2;
const KIT = (): InvState => ({
  ...freshInv(),
  slots: [
    { id: 'hammer', n: 1 },
    { id: 'knife', n: 1 },
    { id: 'revolver', n: 1 },
    { id: 'shotgun', n: 1 },
    { id: 'ball', n: 8 },
    { id: 'shell', n: 4 },
    { id: 'salve', n: 1 },
    { id: 'cloth', n: 1 },
  ],
  quest: ['star', 'ledger'],
  mags: { revolver: 3, shotgun: 1 },
  quick: ['hammer', 'revolver', 'shotgun', 'knife'],
  up: ['awake'],
});
/** everybody in the chapter: which figure they are drawn from, and what shade their clothes are */
const WHO: Record<string, [CastName, number?, number?]> = {
  moses: ['moses'],
  ruth: ['ruth'],
  gabriel: ['gabriel'],
  sarah: ['sarah'],
  solomon: ['solomon'],
  ida: ['ida'],
  pearl: ['ida_b', 0.9, 0xc8d4e8],
  tempe: ['ida_c', 0.97, 0xe8dcc0],
  ann: ['ida_d', 0.95, 0xd8c8c0],
  wash: ['solomon_b', 0.95, 0xb8b0a0],
  henry: ['solomon_c', 1.05, 0xd0c4a8],
  lhenry: ['solomon_d', 0.9, 0xc0ccd8],
  pike: ['steward_d', 1.02],
  st1: ['steward_c'],
  st2: ['steward_b', 0.98],
  w1: ['steward_b'],
  w2: ['steward', 0.98],
  w3: ['steward_c', 1.02],
  beaumont: ['beaumont'],
  gent: ['gent'],
  gent2: ['gent_b', 0.96, 0xc8b8a8],
  gent3: ['gent_c', 1.03, 0xa8b0c8],
  lady: ['lady'],
  lady2: ['lady_b', 0.97, 0xd89aa8],
};
const NAMES: Record<string, string> = {
  Sarah: 'sarah',
  'Ruth Bell': 'ruth',
  Moses: 'moses',
  Solomon: 'solomon',
  Ida: 'ida',
  'Mr. Pike': 'pike',
};
/** which rooms have whom in them. Number six had Sarah; number five is not to be opened */
const ROOMS: Record<number, string[]> = { 1: ['henry', 'pearl'], 2: ['tempe', 'ann'], 3: ['wash'], 4: ['lhenry'] };
/** behind each shut door, one line, in a low voice */
const WICKET: Record<number, [string, string]> = {
  1: ['A man', 'You\u2019re not one of them. You\u2019ve got mud on your boots.'],
  2: ['Two voices', 'We\u2019re sisters. If you\u2019re writing it down, write it down together.'],
  3: ['An old man', 'What night is it? I had it scratched up here, and they painted.'],
  4: ['A boy\u2019s voice', 'There\u2019s a woman at the end. She\u2019s got all our names.'],
  7: ['Ida', 'Go on by, baby. Six. She\u2019s in Six.'],
  8: ['Solomon', 'That\u2019s a good lock. You make it? Then you know how it opens.'],
  10: ['Somebody', 'Is it morning?'],
};
/** men who watch the street, and which way they are looking */
const WATCH: [string, number, number, number][] = [
  ['w1', 3.3, 49.5, 0.1],
  ['w2', -4.8, 26.4, 1.4],
  ['w3', 2.4, 2.4, 0],
];
/** Chapter Five, The Auction */
export class Chapter5 extends Chapter {
  n = 5;
  guards = 'Steward';
  who5: Record<string, Npc> = {};
  /** how closely he is being looked at */
  sus = 0;
  private stopT = 0;
  private stopBy: Npc | null = null;
  private wary = 0;
  private wave = 0;
  private queue: { t: number; f: () => void }[] = [];
  private fireT = 0;
  private lit = 0;
  private smokeT = 0;
  constructor() {
    super();
    const on = (k: string, f: (v: any) => void) => bus.on(k, (v: any) => G.ch === (this as any) && f(v));
    on('glass', () =>
      this.once('h5_glass', () => {
        this.say('Isaiah', 'She can\u2019t look away from it. Now.', 2.2);
        bus.emit(
          'tip',
          'While she is looking at herself she is wide open. Hit her with everything you have, before she breaks the glass.',
        );
      }),
    );
    on('glassbroken', () => {
      const n = (G.world.ref.hall.mirrors as Mirror[]).filter((m) => !m.broken).length;
      if (this.stage === 'mirrors') this.goal(n ? `Uncover the glasses. ${n} left.` : 'Finish it.');
    });
    on('collectorphase', (p: number) => {
      this.checkpointSoon();
      if (p === 2) {
        this.say('Madame Beaumont', 'Now look what you\u2019ve made me do.', 2.6);
        this.once('h5_two', () =>
          later(
            () =>
              bus.emit('tip', 'Her points come down where you were standing. Keep moving, and draw her toward a covered glass.'),
            3200,
          ),
        );
      } else this.say('Madame Beaumont', 'I was pretty! I was so pretty!', 2.4);
    });
    on('collectorspent', () => {
      this.cue = 'none';
      G.pursuit.reset();
      later(() => {
        if (this.stage === 'mirrors') G.cine.play(scenes.beauty(this), () => this.to('unlock'), false);
      }, 1700);
    });
  }
  helper() {
    return false;
  }
  idx(s: Stage = this.stage) {
    return ORDER5.indexOf(s);
  }
  say(who: string, t: string, d?: number) {
    super.say(who, t, d);
    this.who5[NAMES[who]]?.talk(d ?? 1.3 + t.length * 0.05);
  }
  // ---------------------------------------------------------------- beginning
  start(c4: SaveState | null) {
    this.flags = {
      told: c4?.flags.told ?? 1,
      told4: c4?.flags.told4 ?? 1,
      caleb: c4?.flags.caleb ?? 'beside',
      hint_over: 1,
      hint_bare: 1,
      ...(c4 ? { hint_kneel: 1, hint_bleed: 1, hint_stir: 1, hint_fists: 1, hint_cover: 1, hint_mud: 1 } : {}),
    };
    this.dead.clear();
    this.headshots = 0;
    G.stats = newStats();
    G.use.taken.clear();
    this.stage = 'gate5';
    this.reset();
    G.inv.load(c4 ? c4.inv : KIT());
    for (const w of ['knife', 'revolver', 'shotgun']) if (!G.inv.has(w)) G.inv.add(w, 1);
    if (!G.inv.s.up.includes('awake')) G.inv.s.up.push('awake');
    if (G.inv.count('ball') < 6) G.inv.add('ball', 6 - G.inv.count('ball'));
    if (G.inv.count('shell') < 2) G.inv.add('shell', 2);
    if (!G.inv.count('salve')) G.inv.add('salve', 1);
    const p = G.player,
      s = G.world.ref.start;
    p.hp = 100;
    p.stam = 100;
    p.bleeding = false;
    p.reset(s.x, s.z, Math.PI);
    this.build('gate5');
    this.preludes('gate5');
    G.stage.fogNow();
    G.cine.play(scenes.dusk(this), () => {
      this.doc('pass5');
      this.learn('passes');
      this.enter('gate5', false);
      this.checkpoint();
    });
  }
  async newGame() {
    this.start(null);
  }
  hour(h: 'dusk' | 'night') {
    G.stage.setHour(h);
    G.world.daylight(false);
  }
  protected reset() {
    super.resetBase();
    this.who5 = {};
    this.queue = [];
    this.sus = this.stopT = this.wary = this.wave = this.fireT = this.lit = this.smokeT = 0;
    this.stopBy = null;
    const R = G.world.ref;
    this.hour(this.idx() < 2 ? 'dusk' : 'night');
    G.stage.rain.u.amount.value = 0;
    R.hall.seats(true);
    for (const f of R.hall.fires) f.set(false);
    for (const l of R.hall.lights) l.on = true;
    for (const m of R.hall.mirrors as Mirror[]) {
      m.open = m.broken = false;
      m.k = 0;
      m.cloth.position.y = m.y + 3.2;
      m.cloth.scale.y = 1;
      m.cloth.rotation.x = 0;
      m.shards.visible = false;
      (m.glass.material as any).map = wholeGlass();
      (m.glass.material as any).color.set(0xa8a8a8);
      m.glass.parent!.rotation.set(0, m.yaw, 0, 'YXZ');
    }
  }
  leave() {
    this.who5 = {};
    this.hour('night');
    G.player.disarm = false;
  }
  wipe() {
    super.wipe();
    this.who5 = {};
  }
  async retry() {
    const F = this.flags,
      l = this.last,
      k = this.stage === 'mirrors' ? 'glasstries' : this.stage === 'unlock' ? 'locktries' : '';
    if (l) {
      if (k) {
        F[k] = (F[k] || 0) + 1;
        l.flags[k] = F[k];
        if (!l.inv.slots.some((s) => s.id === 'salve')) l.inv.slots.push({ id: 'salve', n: 1 });
      }
      l.p.hp = 100;
    }
    await super.retry();
  }
  // ---------------------------------------------------------------- people
  need(n: string, x: number, z: number) {
    const [cast, k, tint] = WHO[n];
    let w = this.who5[n];
    if (!w) {
      w = this.who5[n] = new Npc(cast, x, z, 0);
      if (k) w.ch.body.scale.multiplyScalar(k);
      if (tint) {
        w.ch.ownMats();
        for (const q in w.ch.mats)
          if (!q.startsWith('skin') && q !== 'eye' && q !== 'hair') (w.ch.mats[q] as any).color?.set(tint);
      }
      G.npcs.push(w);
    }
    return w;
  }
  drop(n: string) {
    const w = this.who5[n];
    if (!w) return;
    delete this.who5[n];
    const i = G.npcs.indexOf(w);
    if (i >= 0) G.npcs.splice(i, 1);
    w.dispose();
  }
  /** those who go round by the river */
  away() {
    for (const n of ['moses', 'ruth', 'gabriel']) this.drop(n);
  }
  private set(n: string, x: number, z: number, yaw: number, clip = 'stand') {
    const w = this.need(n, x, z);
    w.put(x, z, yaw);
    w.stay();
    w.faceP = false;
    w.mode = 'act';
    w.hidden = false;
    w.ch.g.visible = true;
    w.play(clip, true);
    return w;
  }
  /** the friends of the Society, and their hostess */
  party() {
    const a = G.world.ref.hall.at;
    const s = (n: string, x: number, z: number, y: number, c = 'stand') => {
      const q = a(x, z);
      return this.set(n, q.x, q.z, y, c);
    };
    const beau = s('beaumont', 0.4, -3.4, 0);
    const lady = s('lady', 1.9, 0.9, Math.PI - 0.2),
      gent = s('gent', 0.9, 1.6, Math.PI),
      gent2 = s('gent2', -1.6, 1.2, Math.PI + 0.2);
    s('gent3', -2.9, 2.6, Math.PI + 0.3);
    s('lady2', 3.4, 2.2, Math.PI - 0.4);
    return { beau, lady, gent, gent2 };
  }
  noParty() {
    for (const n of ['beaumont', 'lady', 'lady2', 'gent', 'gent2', 'gent3']) this.drop(n);
  }
  clearFoes() {
    for (const e of G.enemies) e.dispose();
    G.enemies.length = 0;
    this.queue = [];
    G.pursuit.reset();
  }
  hush() {
    this.clearFoes();
  }
  places(at: 'unlock' | 'books' | 'river') {
    const L = G.world.ref.long,
      W = G.world.ref.wharf,
      o = (n: string, x: number, z: number, y: number, c = 'stand') => this.set(n, L.x + x, L.z + z, y, c);
    if (at === 'unlock') {
      const s = o('sarah', 0.5, 3.4, 0.4);
      s.mode = 'stay';
      s.act = '';
      o('ida', 0.9, -9.4, 0.2);
      o('solomon', -0.8, -9.3, 0);
    }
    if (at === 'books') {
      for (const n of Object.keys(this.who5)) if (n !== 'sarah') this.drop(n);
      o('sarah', 0.6, -9.0, Math.PI);
    }
    if (at === 'river') {
      const P: [string, number, number, number, string][] = [
        ['solomon', 4.0, -0.9, -2.2, 'stand'],
        ['ida', -4.3, -1.6, 0.6, 'stand'],
        ['tempe', -5.6, -0.4, 0.9, 'sit'],
        ['ann', -5.1, 0.2, 1.4, 'sit'],
        ['wash', 5.4, -1.8, -1.1, 'sit'],
        ['henry', 5.0, 0.6, -2.0, 'stand'],
        ['pearl', -3.4, 1.0, 0.4, 'stand'],
        ['gabriel', 2.9, -2.0, 2.8, 'stand'],
      ];
      for (const [n, x, z, y, c] of P) this.set(n, W.x + x, W.z + z, y, c);
    }
  }
  // ---------------------------------------------------------------- everything that can be touched
  protected build(at: Stage) {
    const R = G.world.ref,
      U = G.use,
      F = this.flags,
      item = U.item.bind(U),
      n = this.idx(at),
      p = G.player,
      self = this;
    p.disarm = n < 3 && !F.armed;
    const look = (id: string, w: any, r: number, label: string, doc: string, when: () => boolean, say = '', l = '') =>
      U.add({
        id: 'lk5_' + id,
        ...w,
        r,
        label,
        when: () => !F['l_' + id] && when() && !this.bg,
        act: () => {
          F['l_' + id] = 1;
          if (doc) this.doc(doc);
          if (l) this.learn(l);
          if (say) this.say('Isaiah', say, 3.2);
          this.checkpointSoon();
        },
      });
    const street = () => this.stage === 'gate5' || this.stage === 'smith5';
    // ---- what the town leaves out where anybody can see it
    look('board', R.board5, 2, 'Read the bills on the board', 'bill5', street);
    look('assure', R.assure, 2.2, 'Look in the lit window', 'policy', street, '', 'assurance');
    look(
      'suits',
      R.suits,
      2.6,
      'Look at the suits',
      '',
      street,
      'All cut the one size. They\u2019ll hang on some and split on others.',
      'market',
    );
    look('shoes', R.shoes, 2.1, 'Look at the shoes', '', street, 'They go down to nothing. That last pair would fit in my hand.');
    look(
      'block',
      R.block5,
      2,
      'Look at the steps',
      '',
      street,
      'Two steps. That\u2019s all it is. I\u2019ve made better for a mule.',
    );
    // ---- the men on the street
    U.add({
      id: 'pass',
      get x() {
        return (self.stopBy || self.gateMan())?.pos.x ?? 0;
      },
      get y() {
        return ((self.stopBy || self.gateMan())?.pos.y ?? -50) + 1;
      },
      get z() {
        return (self.stopBy || self.gateMan())?.pos.z ?? 0;
      },
      r: 3.2,
      prio: 3,
      label: 'Show the pass',
      when: () => street() && (!!this.stopBy || (!F.passed && !!this.gateMan())),
      act: () => this.show(),
    } as any);
    // ---- the lock, and the other key
    U.add({
      id: 'lock5',
      ...R.anvil5,
      r: 2,
      prio: 1,
      label: () => ['Heat the iron', 'Shape the lock', 'Cut the key', 'Cut a second key'][F.lock5 || 0],
      when: () => this.stage === 'smith5' && !!F.pike && (F.lock5 || 0) < 4 && !this.bg,
      act: () => this.work5(),
    });
    U.add({
      id: 'forge5',
      ...R.bench5,
      r: 1.7,
      label: 'Use the forge',
      when: () => this.stage === 'smith5' && (F.lock5 || 0) >= 4,
      act: () => bus.emit('open', 'forge'),
    });
    U.add({
      id: 'sidedoor',
      x: R.hall.x - R.hall.hx - 0.3,
      y: R.hall.y + 1.1,
      z: R.hall.z - 7.5,
      r: 2,
      label: 'Knock at the side door',
      when: () => this.stage === 'smith5' && (F.lock5 || 0) >= 4,
      act: () => {
        sound.play('wood', { x: R.hall.x - R.hall.hx, y: R.hall.y + 1, z: R.hall.z - 7.5, v: 0.9, r: 1.2 });
        G.cine.play(scenes.sale(this), () => this.to('house5'));
      },
    });
    // ---- the passage
    U.add({
      id: 'stash',
      ...R.stash,
      r: 2,
      prio: 1,
      label: 'Get your things from the toolbox',
      when: () => this.stage === 'house5' && !F.armed,
      act: () =>
        p.use(
          'interact',
          1.1,
          () => {
            F.armed = 1;
            p.disarm = false;
            sound.play('cock', { v: 0.8 });
            this.say('Isaiah', 'Nobody looks under iron.', 1.8);
            this.openRear();
            this.goal('Get out to the long room without being seen.', { x: LONG.x, z: LONG.z + LONG.hz + 1 });
            this.checkpointSoon();
          },
          R.stash,
        ),
    });
    look(
      'card',
      { ...R.slit, x: R.slit.x - 1.8 },
      1.6,
      'Pick up the card on the tray',
      'prospectus',
      () => this.stage === 'house5',
    );
    item('5h_ball', 'ball', 6, HALL.x + 1.4, R.hall.y + 0.1, HALL.z - 8.8);
    item('5h_salve', 'salve', 1, HALL.x - 8.9, R.hall.y + 1.26, HALL.z - 5.4);
    item('5y_shell', 'shell', 3, -19.4, null, -26.4);
    item('5y_cloth', 'cloth', 2, -20.2, null, -34.2);
    U.add({
      id: 'longdoor',
      x: R.long.x,
      y: R.long.y + 1.1,
      z: R.long.z + R.long.hz + 0.3,
      r: 1.9,
      prio: 1,
      label: 'Try your own key',
      when: () => this.stage === 'house5' && !!F.armed && !R.long.south.open,
      act: () =>
        p.use(
          'interact',
          0.9,
          () => {
            sound.play('unlock', { x: R.long.x, y: R.long.y + 1, z: R.long.z + R.long.hz, v: 1 });
            G.world.setDoor(R.long.south, true);
            F.longopen = 1;
            this.to('cells');
          },
          { x: R.long.x, z: R.long.z + R.long.hz },
        ),
    });
    // ---- the long room
    look(
      'lots',
      { x: R.long.x + 1.4, y: R.long.y + 1.2, z: R.long.z + 10.2 },
      1.8,
      'Read the book on the nail',
      'lots',
      () => this.stage === 'cells',
    );
    for (const c of R.long.cells as Cell[]) {
      const q = WICKET[c.n];
      if (q)
        U.add({
          id: 'wick' + c.n,
          x: c.x,
          y: R.long.y + 1.5,
          z: c.z,
          r: 1.35,
          label: 'Look in at the wicket',
          when: () => this.stage === 'cells' && !F['w' + c.n],
          act: () => {
            F['w' + c.n] = 1;
            this.say(q[0], q[1], 3.2);
          },
        });
    }
    const six = R.long.cells[5] as Cell;
    U.add({
      id: 'six',
      x: six.x,
      y: R.long.y + 1.5,
      z: six.z,
      r: 1.5,
      prio: 1,
      label: 'Speak at the door of Number Six',
      when: () => this.stage === 'cells',
      act: () => G.cine.play(scenes.sarah(this), () => this.to('mirrors')),
    });
    // ---- six cloths
    for (const m of R.hall.mirrors as Mirror[])
      U.add({
        id: 'glass' + m.i,
        x: m.at.x,
        y: m.y + 1.4,
        z: m.at.z,
        r: 1.8,
        prio: 1.4,
        label: 'Pull down the cloth',
        when: () => this.stage === 'mirrors' && !m.open && !!G.boss?.active,
        act: () => this.uncover(m),
      });
    // ---- four locks that want breaking
    for (const k of [1, 2, 3, 4]) {
      const c = R.long.cells[k - 1] as Cell;
      U.add({
        id: 'break' + k,
        x: c.x + 0.4,
        y: R.long.y + 1.1,
        z: c.z,
        r: 1.6,
        prio: 1.2,
        label: 'Break the lock',
        when: () => this.stage === 'unlock' && !(F.freed || []).includes(k),
        act: () => this.breakLock(c, 0),
      });
    }
    U.add({
      id: 'five',
      x: (R.long.cells[4] as Cell).x + 0.4,
      y: R.long.y + 1.1,
      z: (R.long.cells[4] as Cell).z,
      r: 1.7,
      prio: 1,
      label: 'Ask about Number Five',
      when: () => this.stage === 'unlock' && (F.freed || []).length >= 4 && !this.queue.length && !G.enemies.some((e) => e.alive),
      act: () => G.cine.play(scenes.five(this), () => this.to('books')),
    });
    // ---- her books
    const O = R.hall;
    look('safe', R.safe, 1.9, 'Open the safe with her keys', 'motherroot', () => this.stage === 'books', '');
    look('letter', R.desk5, 1.8, 'Read the letter on the desk', 'seventyone', () => this.stage === 'books', '');
    U.add({
      id: 'shelves',
      ...R.shelves,
      r: 2.3,
      prio: 1.2,
      label: 'Take down the clerk\u2019s book',
      when: () => this.stage === 'books' && !!F.l_safe && F.names5 === undefined && !this.bg,
      act: () => this.choose(),
    });
    U.add({
      id: 'burn5',
      ...R.desk5,
      r: 2.2,
      prio: 1.6,
      label: 'Throw the lamp at the shelves',
      when: () => this.stage === 'books' && F.names5 !== undefined && !this.bg && !F.burn5,
      act: () => this.burn(),
    });
    void O;
    this.triggers(at);
    this.people(at);
  }
  protected checkpointSoon() {
    later(
      () => G.mode === 'play' && (G.pursuit.level < 5 || this.stage === 'mirrors') && G.player.alive && this.checkpoint(),
      1500,
    );
  }
  // ---------------------------------------------------------------- being looked at
  private gateMan() {
    const w = this.who5.w1;
    return this.stage === 'gate5' && w ? w : undefined;
  }
  private show() {
    const by = this.stopBy || this.gateMan()!,
      F = this.flags,
      first = !F.passed;
    F.passed = 1;
    this.stopBy = null;
    this.sus = 0;
    sound.play('paper', { v: 0.8 });
    G.player.use(
      'interact',
      1,
      () => {
        if (first) this.run(this.atGate(by));
        else {
          this.wary++;
          this.say(
            'Steward',
            this.wary > 1
              ? 'You again. Walk like you\u2019ve got somewhere to be. Slowly.'
              : 'Tully\u2019s. Go on, then. And don\u2019t run at me.',
            2.6,
          );
        }
      },
      by.pos,
    );
  }
  private *atGate(w: Npc): Scene {
    yield speak(w, 'Steward', 'Tully\u2019s smith. You\u2019re two days late. Where\u2019s Tully?', 2.8);
    yield mine('He\u2019s laid up, sir.', 1.2);
    yield speak(w, 'Steward', 'Laid up with what?', 1.2);
    yield mine('A yoke of oxen, sir.', 1.6);
    yield 0.5;
    yield speak(w, 'Steward', 'Smithy\u2019s on the left. Mr. Pike will want you before dark. Don\u2019t run in this street.', 4);
    this.goal('Walk to the smithy. Keep your eyes down, and don\u2019t hurry.', SMITHY);
    bus.emit(
      'tip',
      'You are allowed to be here only as long as you look it. Running, crouching or standing too close to a steward draws eyes. If one stops you, show the pass.',
    );
    this.checkpointSoon();
  }
  private watch(dt: number) {
    const p = G.player,
      F = this.flags;
    let k = 0,
      by: Npc | null = null;
    const v = Math.hypot(p.vel.x, p.vel.z);
    for (const [n, , , yaw] of WATCH) {
      const w = this.who5[n];
      if (!w) continue;
      const dx = p.pos.x - w.pos.x,
        dz = p.pos.z - w.pos.z,
        d = Math.hypot(dx, dz);
      // he turns his head for anybody who is worth it
      const see = d < 12 && G.world.col.clear(w.pos.x, w.pos.y + 1.5, w.pos.z, p.pos.x, p.pos.y + 1.3, p.pos.z, 'sight');
      w.yaw = dampAngle(w.yaw, d < 9 ? yawOf(dx, dz) : yaw, 2.2, dt);
      if (!see) continue;
      let q = 0;
      if (v > 4.4) q = 0.75;
      if (p.crouching) q = Math.max(q, 0.7);
      if (p.act === 'swing' || p.act === 'finisher') q = Math.max(q, 1.6);
      if (d < 1.5 && n !== 'w1') q = Math.max(q, 0.34);
      if (n === 'w3' && p.pos.z < 2.6 && Math.abs(p.pos.x) < 9) q = Math.max(q, 0.8);
      if (q > k) ((k = q), (by = w));
    }
    if (!F.passed && p.pos.z < 47 && !this.stopBy) {
      by = this.who5.w1;
      k = 9;
    }
    if (this.stopBy) {
      this.stopT -= dt;
      if (dist2(p.pos.x, p.pos.z, this.stopBy.pos.x, this.stopBy.pos.z) > 14) this.stopT -= dt * 2;
      if (this.stopT <= 0) this.caught();
      return;
    }
    if (this.bg) return;
    this.sus = clamp(this.sus + (k ? k * dt : -dt * 0.22), 0, 1.01);
    if (this.sus > 0.45 && by)
      this.once('h5_walk' + this.wary, () =>
        this.say('Steward', by!.name && by === this.who5.w3 ? 'Not that door. Round the side.' : 'You there. Walk.', 1.8),
      );
    if (this.sus >= 1 && by) {
      if (this.wary >= 3) return this.caught();
      this.stopBy = by;
      this.stopT = 9;
      this.sus = 0;
      sound.play('ov_shout', { x: by.pos.x, y: 1.6, z: by.pos.z, v: 0.7 });
      this.say('Steward', 'Stop where you are! Let\u2019s have your paper.', 2.6);
      this.mk = { x: by.pos.x, z: by.pos.z };
    }
  }
  private caught() {
    if (this.flags.busy) return;
    this.stopBy = null;
    G.cine.play(
      (function* (): Scene {
        bus.emit('fade', { to: 0, d: 0.7 });
        yield 1;
        bus.emit('lines', [
          'Three of them walked him behind the yard.',
          'The pass went into the stove. It had been a good blot.',
        ]);
        yield 5;
        bus.emit('lines', null);
        yield 0.4;
        bus.emit('fade', { to: 1, d: 0.6 });
      })(),
      () => this.retry(),
    );
  }
  // ---------------------------------------------------------------- the lock
  private work5() {
    const F = this.flags,
      R = G.world.ref,
      k = F.lock5 || 0,
      p = G.player;
    const next = () => {
      F.lock5 = k + 1;
      this.lockGoal();
      if (k === 2) this.say('Isaiah', 'One key. That\u2019s what he asked for.', 2.2);
      if (k === 3) {
        sound.play('keys', { v: 0.8 });
        this.say('Isaiah', 'And that\u2019s mine.', 1.6);
        this.checkpointSoon();
      }
    };
    if (k === 0) {
      p.use('bellows', 2.2, next, R.forge5);
      sound.play('ignite', { x: R.forge5.x, y: 1, z: R.forge5.z, v: 0.6 });
      return;
    }
    const n = k === 1 ? 3 : 2;
    const blow = (i: number) => {
      p.use(k === 1 ? 'hammer1' : 'interact', k === 1 ? 0.72 : 0.9, () => (i > 1 ? blow(i - 1) : next()), R.anvil5);
      later(
        () => {
          const a = R.anvil5;
          sound.play(k === 1 ? 'anvil' : 'pick', { x: a.x, y: a.y, z: a.z, v: 0.9 });
          if (k === 1) G.stage.fx.sparks(a.x, a.y + 0.1, a.z, 22, 0, 1, 0, 1.4);
        },
        k === 1 ? 270 : 420,
      );
    };
    blow(n);
  }
  private lockGoal() {
    const k = this.flags.lock5 || 0,
      a = G.world.ref.anvil5;
    this.goal(
      [
        'Make Mr. Pike his lock.',
        'Shape the lock on the anvil.',
        'Cut a key for it.',
        'Cut another. He won\u2019t have asked for that one.',
        'Take the lock round to the side door of the big house.',
      ][k],
      k < 4 ? a : { x: HALL.x - HALL.hx - 1, z: HALL.z - 7.5 },
    );
  }
  // ---------------------------------------------------------------- the house, the yard, the long room
  private openRear() {
    const D = G.world.ref.hall.doors;
    G.world.setDoor(D.rear, true);
    G.world.setDoor(D.side, true, true);
  }
  private steward(id: string, x: number, z: number, o: any = {}, hot = false) {
    if (this.dead.has(id) || G.enemies.some((e) => e.id === id)) return null;
    const q = G.world.nav.nearest(x, z) || [x, z],
      e = new Overseer({ id, x: q[0], z: q[1], club: true, cast: 'steward', ...o } as any);
    if (settings.difficulty !== 'harrowing') e.hp = e.maxHp = o.club === false ? 90 : 118;
    G.enemies.push(e);
    if (hot) {
      e.know = { x: G.player.pos.x, z: G.player.pos.z, t: G.time };
      e.aware = 1.1;
      e.setAlert('hunting');
    }
    return e as Enemy;
  }
  spawn(g: string) {
    if (this.spawned.has(g)) return;
    this.spawned.add(g);
    const easy = settings.difficulty === 'story',
      hard = settings.difficulty === 'harrowing';
    if (g === 'yard5') {
      this.steward('y5_1', -4.2, -24.0, {
        yaw: Q,
        route: [
          [-2.6, -23.4, 4],
          [-8.6, -23.2, 3],
          [-12.8, -20, 4],
        ],
      });
      this.steward('y5_2', -15.6, -29, {
        yaw: 0,
        route: [
          [-15.4, -25, 5],
          [-15.6, -38, 4],
        ],
      });
      if (!easy) this.steward('y5_3', -14.4, -42, { yaw: 2.6, club: false, still: true });
      if (hard) this.steward('y5_4', -17, -14, { yaw: 1, still: true });
    }
  }
  private uncover(m: Mirror) {
    const b = G.boss as any as Collector;
    G.player.use(
      'interact',
      0.42,
      () => {
        m.open = true;
        sound.play('cloth', { x: m.x, y: m.y + 2, z: m.z, v: 1 });
        later(() => !m.broken && b.alive && b.see(m), 320);
      },
      m,
    );
  }
  private glasses() {
    const b = new Collector({ x: HALL.x, z: HALL.z + 2.4, hx: 9.0, hz: 6.6 }, G.world.ref.hall.mirrors);
    (G as any).boss = b;
    return b;
  }
  private face5() {
    const R = G.world.ref.hall,
      b = this.glasses(),
      F = this.flags;
    this.clearFoes();
    R.seats(false);
    for (const d of [...R.doors.front, R.doors.stage]) G.world.setDoor(d, false, true);
    G.mercy = Math.max(0.5, 0.95 - 0.12 * (F.glasstries || 0));
    b.put(R.x, R.z - 1.4, 0);
    G.player.reset(R.x, R.z + 5.4, Math.PI);
    b.active = true;
    b.cd = 1.4;
    this.cue = null;
    this.goal('Uncover the glasses. 6 left.');
    bus.emit('tip', 'She comes to you. Keep near a covered glass, and pull the cloth down when she is close enough to see it.');
  }
  // ---------------------------------------------------------------- everybody out
  private breakLock(c: Cell, i: number) {
    const F = this.flags,
      at = { x: c.x, y: G.world.ref.long.y + 1.0, z: c.z };
    G.player.use(
      i < 2 ? 'hammer1' : 'hammer2',
      0.72,
      () => {
        if (i < 2) return this.breakLock(c, i + 1);
        sound.play('irondoor', { ...at, v: 1 });
        G.world.setDoor(c.door, true);
        F.freed = [...(F.freed || []), c.n];
        this.release(c.n);
        const left = 4 - F.freed.length;
        this.lockLeft();
        this.send(F.freed.length);
        if (left) later(() => this.stage === 'unlock' && G.player.alive && this.checkpoint(), 300);
      },
      at,
    );
    later(() => {
      sound.play('clang', { ...at, v: 1 });
      G.stage.fx.sparks(at.x + 0.1, at.y, at.z, 22, 1, 0.5, 0, 1.4);
      G.pursuit.noise(at.x, at.z, 20, 'metal' as any, 'player' as any);
    }, 260);
  }
  private lockLeft() {
    const n = 4 - (this.flags.freed || []).length;
    this.goal(
      n
        ? `Break the locks. ${['', 'One room', 'Two rooms', 'Three rooms', 'Four rooms'][n]} still shut.`
        : 'Hold the long room until it\u2019s quiet.',
    );
  }
  /** they come out, and somebody has hold of them */
  private release(n: number, quiet = false) {
    const L = G.world.ref.long,
      c = L.cells[n - 1] as Cell;
    (ROOMS[n] || []).forEach((w, i) => {
      const gx = L.x + ((n * 2 + i) % 4) * 0.55 - 0.85,
        gz = L.z - 9.6 + (n % 3) * 0.5;
      if (quiet) return void this.set(w, gx, gz, 0.2);
      const q = this.set(w, c.cx + i * 0.5, c.cz + 0.6 - i, Q);
      later(
        () => {
          q.act = '';
          q.walk(gx, gz, true);
        },
        500 + i * 500,
      );
    });
    if (quiet) return;
    const T: Record<number, [string, string]> = {
      1: ['Sarah', 'Henry, put your arm round Pearl. Don\u2019t look at the lamp, look at Ida.'],
      2: ['Sarah', 'Tempe. Ann. Hold on to each other. That\u2019s right. Nobody\u2019s going to part you.'],
      3: ['Sarah', 'Mr. Wash, it\u2019s Friday. It\u2019s Friday night, and you\u2019re going outside.'],
      4: ['Sarah', 'Come on, little Henry. I told you I\u2019d say it to your face.'],
    };
    this.say(T[n][0], T[n][1], 3.4);
    this.who5.sarah?.walk(L.x + 0.6, c.z, true);
  }
  private send(k: number) {
    const L = G.world.ref.long,
      easy = settings.difficulty === 'story' || (this.flags.locktries || 0) >= 2,
      hard = settings.difficulty === 'harrowing',
      at = (t: number, f: () => void) => this.queue.push({ t, f }),
      in5 = (id: string, o: any = {}) => this.steward(id, L.x + rnd.range(-0.6, 0.6), L.z + L.hz + 1.6, o, true);
    if (k === 0) at(5, () => in5('u0a'));
    if (k === 1) {
      at(1.5, () => in5('u1a'));
      if (!easy) at(5, () => in5('u1b'));
    }
    if (k === 2) {
      at(2, () => in5('u2a', { club: false }));
      if (hard) at(4, () => in5('u2b'));
    }
    if (k === 3) {
      at(1.5, () => in5('u3a'));
      at(4, () => in5('u3b'));
    }
    if (k === 4) {
      at(1, () => {
        in5('u4p');
        this.say('Mr. Pike', 'That\u2019s Madame\u2019s stock! Shut those doors!', 2.2);
      });
      if (!easy) at(3, () => in5('u4a', { club: false }));
      if (hard) at(5, () => in5('u4b'));
    }
  }
  private hold(dt: number) {
    const live = G.enemies.filter((e) => e.alive).length;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      q.t -= dt;
      if (q.t <= 0 && live < 4) {
        this.queue.splice(i, 1);
        q.f();
        break;
      }
    }
    const F = this.flags;
    if ((F.freed || []).length >= 4 && !this.queue.length && !live && !F.t_quiet) {
      F.t_quiet = 1;
      const c = G.world.ref.long.cells[4] as Cell;
      this.goal('One door is still shut. Ask Sarah.', { x: c.x, z: c.z });
      this.who5.sarah?.walk(G.world.ref.long.x - 0.2, c.z - 1.2, false);
      later(() => this.checkpoint(), 400);
    }
    const D = G.enemies.filter((e) => !e.alive && e.deadT > 14);
    if (D.length > 3) {
      G.enemies.splice(G.enemies.indexOf(D[0]), 1);
      D[0].dispose();
    }
  }
  // ---------------------------------------------------------------- paper
  private choose() {
    const go = (k: number) => {
      this.flags.names5 = k;
      if (k) this.run(this.cut());
      else {
        this.say('Isaiah', 'Let it all burn.', 1.6);
        this.goal('Burn it.', G.world.ref.desk5);
      }
      this.checkpointSoon();
    };
    bus.emit('ask', {
      q: 'The clerk kept a second book, for himself. In it every number still has a name, and where they were sent, and who they were taken from.',
      o: [
        ['Cut out the names', 'It will take time you don\u2019t have. Somebody may be able to find somebody.', () => go(1)],
        ['Burn all of it', 'Quick, and nobody can ever hunt them with it.', () => go(0)],
      ],
    });
  }
  private *cut(): Scene {
    this.goal('Keep them off while you cut the pages.');
    this.flags.busy = 1;
    const p = G.player,
      s = G.world.ref.shelves;
    p.use('interact', 1.6, () => sound.play('paper', { v: 1 }), s);
    yield 1.7;
    p.use('interact', 1.6, () => sound.play('paper', { v: 1 }), s);
    yield 1.7;
    yield mine('Tempe. Ann. Henry. Eleven pages of it.', 2.4);
    this.steward('b5_1', HALL.x - 7.6, HALL.z - 7.6, {}, true);
    if (settings.difficulty !== 'story') this.steward('b5_2', HALL.x - 5, HALL.z - 9.2 + 1.2, {}, true);
    this.doc0('namepages', 'Eleven pages of names');
    this.learn('lastseen');
    this.flags.busy = 0;
    this.goal('Burn the rest.', G.world.ref.desk5);
  }
  private doc0(id: string, title: string) {
    if (!G.inv.s.docs.includes(id)) G.inv.s.docs.push(id);
    bus.emit('toast', 'Added to the journal: ' + title);
  }
  private burn() {
    const R = G.world.ref.hall;
    this.flags.burn5 = 1;
    G.player.use(
      'interact',
      0.6,
      () => {
        sound.play('drink', { x: R.fires[0].x, y: R.y + 1, z: R.fires[0].z, v: 1, r: 1.4 });
        this.blaze(2);
        this.to('wharf');
      },
      G.world.ref.shelves,
    );
  }
  blaze(n: number) {
    const F = G.world.ref.hall.fires;
    for (; this.lit < Math.min(n, F.length); this.lit++) {
      F[this.lit].set(true);
      sound.play('ignite', { x: F[this.lit].x, y: 1, z: F[this.lit].z, v: 1 });
    }
  }
  // ---------------------------------------------------------------- where everybody is
  protected people(at: Stage) {
    const n = this.idx(at);
    if (n < 2) for (const [w, x, z, y] of WATCH) this.set(w, x, z, y).mode = 'act';
    if (at === 'unlock') {
      this.places('unlock');
      for (const k of this.flags.freed || []) this.release(k, true);
    }
    if (at === 'books' || at === 'wharf') this.places('books');
  }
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
    t(
      'smithy',
      ['gate5'],
      () => !!F.passed && !this.bg && dist2(P.x, P.z, SMITHY.x, SMITHY.z) < 4.6,
      () =>
        G.cine.play(scenes.pike(this), () => {
          F.pike = 1;
          this.to('smith5');
        }),
    );
    t(
      'street',
      ['gate5', 'smith5'],
      () => P.z < 32 && !!F.passed && !this.bg,
      () => this.say('Isaiah', 'It\u2019s only a street. That\u2019s the worst of it. Somebody sweeps it.', 3.4),
    );
    t(
      'penin',
      ['gate5', 'smith5'],
      () => P.x > 12 && P.z < 13 && P.z > 3 && !this.bg,
      () => this.say('Isaiah', 'They\u2019ve all gone home to their suppers.', 2.6),
    );
    t(
      'out',
      ['house5'],
      () => !!F.armed && P.z < -21.6,
      () => {
        this.say('Isaiah', 'Two of them. Good coats. They\u2019ll be looking at the lamp.', 2.6);
      },
    );
    t(
      'water5',
      ['wharf'],
      () => P.z < LONG.z - LONG.hz - 1.5,
      () => G.cine.play(scenes.river(this), () => this.finish()),
    );
  }
  protected enter(s: Stage, loaded: boolean) {
    const R = G.world.ref,
      F = this.flags,
      p = G.player,
      n = this.idx(s);
    this.hour(n < 2 ? 'dusk' : 'night');
    p.disarm = n < 3 && !F.armed;
    G.mercy = 1;
    if (s === 'gate5') {
      if (F.passed) this.goal('Walk to the smithy. Keep your eyes down, and don\u2019t hurry.', SMITHY);
      else this.goal('Go down into Mercy Landing. Show the pass at the top of the street.', { x: 3.3, z: 49.5 });
    }
    if (s === 'smith5') {
      this.set('w1', 3.3, 49.5, 0.1);
      this.lockGoal();
    }
    if (s === 'house5') {
      for (const w of ['w1', 'w2', 'w3']) this.drop(w);
      this.spawn('yard5');
      if (F.armed) {
        this.openRear();
        this.goal('Get out to the long room without being seen.', { x: LONG.x, z: LONG.z + LONG.hz + 1 });
      } else this.goal('Get your things out of the toolbox.', R.stash);
    }
    if (s === 'cells') {
      G.world.setDoor(R.long.south, true, true);
      this.openRear();
      if (loaded) this.clearFoes();
      this.goal('Find Number Six.');
    }
    if (s === 'mirrors') {
      const go = () => this.face5();
      if (loaded) go();
      else {
        later(() => this.checkpoint(), 0);
        G.cine.play(scenes.masks(this), go);
      }
    }
    if (s === 'unlock') {
      G.boss?.dispose();
      (G as any).boss = null;
      this.clearFoes();
      this.openRear();
      G.world.setDoor(R.long.south, true, true);
      for (const c of R.long.cells as Cell[]) if (c.n > 5 || (F.freed || []).includes(c.n)) G.world.setDoor(c.door, true, true);
      const go = () => {
        this.lockLeft();
        this.queue = [];
        this.send((F.freed || []).length);
        this.checkpoint();
      };
      if (loaded) {
        p.reset(R.long.x, R.long.z + 5, Math.PI);
        if ((F.freed || []).length >= 4 && F.t_quiet) {
          const c = R.long.cells[4] as Cell;
          this.goal('One door is still shut. Ask Sarah.', { x: c.x, z: c.z });
        } else {
          this.lockLeft();
          this.queue = [];
          for (const k of [...this.dead]) if (k.startsWith('u' + (F.freed || []).length)) this.dead.delete(k);
          this.send((F.freed || []).length);
        }
      } else {
        F.freed ??= [];
        p.hp = Math.max(p.hp, 70);
        G.inv.add('ball', 6);
        G.inv.add('shell', 2);
        this.doc0('knotcloth', 'A strip of hem');
        G.cine.play(scenes.half(this), go);
      }
    }
    if (s === 'books' || s === 'wharf') {
      this.openRear();
      G.world.setDoor(R.long.south, true, true);
      G.world.setDoor(R.long.north, true, true);
      G.world.setDoor(R.hall.doors.office, true, true);
      for (const c of R.long.cells as Cell[]) if (c.n !== 5) G.world.setDoor(c.door, true, true);
    }
    if (s === 'books') {
      this.queue = [];
      if (F.busy) F.busy = 0;
      if (!F.l_safe) this.goal('Go back to the house. Find her office, and the doctor\u2019s book.', R.safe);
      else if (F.names5 === undefined) this.goal('Now the sale books.', R.shelves);
      else this.goal('Burn it.', R.desk5);
    }
    if (s === 'wharf') {
      this.blaze(loaded ? 4 : 2);
      this.fireT = 0;
      this.goal('Get out. Through the long room, to the water.', { x: LONG.x, z: LONG.z - LONG.hz - 2 });
      if (!loaded) this.say('Isaiah', 'Every number they ever wrote.', 2);
      if (settings.difficulty !== 'story') this.steward('f5_1', LONG.x, LONG.z + LONG.hz + 1.4, {}, true);
    }
    if (s === 'end') G.mode = 'end';
  }
  // ---------------------------------------------------------------- moment to moment
  update(dt: number) {
    this.flow(dt);
    if (G.mode === 'play') {
      if (this.stage === 'gate5' || this.stage === 'smith5') this.watch(dt);
      if (this.stage === 'unlock') this.hold(dt);
      if (this.stage === 'books' && !this.bg) this.reading5();
      if (this.stage === 'wharf') this.burning(dt);
      if (this.stage !== 'unlock') this.tidy();
    }
    this.weather(dt);
    this.score(dt);
  }
  private reading5() {
    const F = this.flags;
    if (F.l_safe && F.names5 === undefined && !F.t_shelf) {
      F.t_shelf = 1;
      this.say('Isaiah', 'He wrote it all down. He was proud of it.', 2.6);
      this.goal('Now the sale books.', G.world.ref.shelves);
    }
  }
  private burning(dt: number) {
    const F = G.world.ref.hall.fires,
      p = G.player;
    this.fireT += dt;
    this.blaze(2 + Math.floor(this.fireT / 3.2));
    for (let i = 0; i < this.lit; i++)
      if (!F[i].up && dist2(F[i].x, F[i].z, p.pos.x, p.pos.z) < 1.1) p.hit(7 * dt * 8, F[i].x, F[i].z, { through: true });
    const h = Math.abs(p.pos.x - HALL.x) < HALL.hx && Math.abs(p.pos.z - HALL.z) < HALL.hz;
    this.smokeT += h ? dt : -dt;
    if (h && this.smokeT > 24) p.hit(3 * dt, p.pos.x, p.pos.z, { through: true });
    if (h && this.smokeT > 14) this.once('h5_smoke', () => this.say('Isaiah', 'Can\u2019t breathe in this. Out the back.', 2.2));
  }
  command() {}
  protected weather(dt: number) {
    const s = G.stage,
      p = G.player.pos,
      h = s.hour as string,
      cp = s.cam.position,
      R = G.world.ref,
      ins = s.rain.indoors(cp.x, cp.y, cp.z),
      hall = ins && Math.abs(cp.x - HALL.x) < HALL.hx && Math.abs(cp.z - HALL.z) < HALL.hz,
      long = ins && cp.z < LONG.z + LONG.hz + 0.5,
      back = hall && cp.z < -16;
    s.rain.u.amount.value = 0;
    s.sky.u.clear.value = damp(s.sky.u.clear.value, 1, 0.6, dt);
    const lift = long ? 3.6 : back ? 3.0 : hall ? 1.9 : h === 'dusk' ? (ins ? 1.9 : 2.5) : 4.0;
    s.lift = damp(s.lift, lift, G.mode === 'cine' ? 40 : 2, dt);
    s.fogTo.c.set(ins ? 0x2a2426 : h === 'dusk' ? 0x8f6a72 : 0x24476a);
    s.fogTo.d = ins ? 0.004 : h === 'dusk' ? 0.007 : 0.0085;
    const fire = this.lit ? clamp(this.lit / 6) : 0;
    s.sky.u.glow.value.w = damp(s.sky.u.glow.value.w, fire * 0.5, 0.5, dt);
    this.owl -= dt;
    if (this.owl < 0) {
      this.owl = rnd.range(8, 18);
      const a = rnd.range(0, 6.28);
      if (this.stage !== 'mirrors') sound.play('owl', { x: p.x + Math.sin(a) * 22, y: 6, z: p.z + Math.cos(a) * 22, v: 0.35 });
    }
    sound.indoor = damp(sound.indoor, ins ? 1 : 0, 3, dt);
    if (G.mode === 'title') return;
    sound.loop('rain', 'L_rain', 0);
    sound.loop('wind', 'L_wind', ins ? 0.06 : 0.22);
    sound.loop('crick', 'L_crickets', ins ? 0.06 : 0.3);
    sound.loop('creek', 'L_water', clamp(1 - Math.abs(p.z + 58) / 24) * 0.9);
    sound.loop(
      'fire',
      'L_fire',
      clamp(1 - dist2(p.x, p.z, R.forge5.x, R.forge5.z) / 10) * 0.7 +
        (this.lit ? clamp(1 - dist2(p.x, p.z, HALL.x, HALL.z) / 34) : 0),
    );
  }
  protected mood(): Want | null {
    const s = this.stage as Stage5;
    if (s === 'gate5' || s === 'smith5') return 'dread';
    if (s === 'house5') return 'stealth';
    if (s === 'cells') return 'sorrow';
    if (s === 'unlock') return 'pursuit';
    if (s === 'books') return 'dread';
    if (s === 'wharf') return 'pursuit';
    return null;
  }
  protected preludes(s: Stage) {
    const N: Partial<Record<Stage, any[]>> = {
      gate5: ['sorrow', 'dread'],
      smith5: ['dread', 'stealth'],
      house5: ['stealth', 'combat', 'sorrow'],
      cells: ['sorrow', 'dread'],
      mirrors: ['boss', 'dread', 'sorrow'],
      unlock: ['pursuit', 'combat', 'sorrow'],
      books: ['dread', 'combat', 'pursuit'],
      wharf: ['pursuit', 'freedom'],
    };
    sound.preload(...(N[s] || []));
  }
  protected star() {}
  protected machines() {}
}
