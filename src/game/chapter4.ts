import * as T from 'three';
import { G, later, newStats } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Want } from '../audio/score';
import { clamp, damp, dist2, distPath, rnd, yawOf } from '../core/math';
import { Hollow } from '../actors/foes';
import type { Enemy } from '../actors/enemy';
import { Drover, Yoke } from '../actors/yoke';
import { Npc } from '../actors/npc';
import { Trap } from '../actors/trap';
import { Chapter, type SaveState, type Stage, type Stage4 } from './chapter1';
import { freshInv, type InvState } from './inventory';
import { settings } from '../core/settings';
import { BRANCH4, CHURCH, FREIGHT, type Breach } from '../world/chapel';
import * as scenes from './scenes4';
import { speak, mine } from './scenes';
import type { Scene } from './cinematic';
export const ORDER4: Stage[] = ['lane', 'rest', 'ledgers', 'ready', 'siege', 'yoke', 'wake', 'end'];
const OBJ: Partial<Record<Stage, string>> = {
  lane: 'Follow the lane to the lamp under the bell.',
  ledgers: 'Look at what Ruth has kept.',
  yoke: 'Two brothers under one yoke. Make them run into something that won\u2019t move.',
  wake: 'Walk west along the creek to the ford.',
};
const KIT = (): InvState => ({
  ...freshInv(),
  slots: [
    { id: 'hammer', n: 1 },
    { id: 'knife', n: 1 },
    { id: 'revolver', n: 1 },
    { id: 'shotgun', n: 1 },
    { id: 'ball', n: 8 },
    { id: 'shell', n: 3 },
    { id: 'salve', n: 1 },
    { id: 'cloth', n: 1 },
  ],
  quest: ['star', 'ledger'],
  mags: { revolver: 3, shotgun: 1 },
  quick: ['hammer', 'revolver', 'shotgun', 'knife'],
});
type Who = 'hester' | 'ruby' | 'caleb' | 'lettie' | 'gabriel' | 'ned' | 'ruth' | 'june';
/** who goes down the ladder, and in what order */
const BANDS: string[][] = [
  ['hester', 'ned'],
  ['ruby', 'june'],
  ['amos', 'dinah', 'esther'],
  ['caleb', 'lettie'],
];
const BAND_SAY = [
  ['Hester', 'One at a time. Feel for the rung before you trust it.'],
  ['Ruby', 'Hold on to my skirt, June. Don\u2019t look back up.'],
  ['Dinah', 'Good foot first, Amos. No, your other good foot.'],
  ['Caleb', 'Go on, Lettie. I\u2019m right behind you. I am.'],
];
const JOBS = ['west', 'east', 'pitch', 'bell', 'rifle', 'steel'] as const;
type Job = (typeof JOBS)[number];
/** where his iron went, when it was their turn to lay it */
const IRON: [string, number, number, number][] = [
  ['s1', -6.6, -3.4, 0.4],
  ['s2', -7.2, -6.2, 1.1],
  ['s3', 6.8, 3.2, 0.2],
  ['s4', 7.4, 0.4, 0.8],
  ['s5', -1.4, 12.4, 1.3],
  ['s6', 2.0, 14.6, 0.5],
];
const inside = (x: number, z: number, m = 0) => Math.abs(x - CHURCH.x) < CHURCH.hx + m && Math.abs(z - CHURCH.z) < CHURCH.hz + m;
/** Chapter Four, Sanctuary */
export class Chapter4 extends Chapter {
  n = 4;
  guards = 'Drover';
  crew: Partial<Record<Who, Npc>> = {};
  traps: Trap[] = [];
  /** seconds this band has been going down */
  private going = 0;
  private wave = 0;
  private waveT = 0;
  private queue: { t: number; f: () => void }[] = [];
  private shotT = 6;
  private ruthT = 5;
  private callT = 0;
  private bellT = 0;
  private bellSwing = 0;
  private healT = 0;
  private hearT = 0;
  private hatchHit = 0;
  private revolver: T.Mesh | null = null;
  constructor() {
    super();
    const on = (k: string, f: (v: any) => void) => bus.on(k, (v: any) => G.ch === (this as any) && f(v));
    on('drove', (d: Drover) => this.driven(d));
    on('yokejam', (why: string) => {
      const L: Record<string, string> = {
        wall: 'Now! While they\u2019re down! The iron, not the men!',
        steel: 'That\u2019s Crowe\u2019s iron doing some good for once!',
        bell: 'They know that bell. They knew it all their lives.',
        fire: 'The ditch has got them!',
        turned: 'You turned it! Hit the pins!',
      };
      this.say(why === 'bell' ? 'Ruth Bell' : 'Moses', L[why] || L.wall, 2.4);
    });
    on('yokepin', () => {
      this.checkpointSoon();
      later(() => this.say('Ruth Bell', 'One pin\u2019s out! Eli, hold still, hold still!', 2.6), 700);
      if (settings.difficulty !== 'story')
        later(() => {
          if (this.stage !== 'yoke') return;
          this.teamsters(['tully2', 3, 27]);
          this.say('Mr. Tully', 'That\u2019s company property!', 1.8);
        }, 4200);
    });
    on('yokespent', () => {
      this.goal('Lift the yoke off them.', this.pair().pos);
      this.calm();
      this.cue = 'none';
    });
    on('killed', ({ e }: any) => {
      if (this.stage === 'siege' && e instanceof Drover)
        this.once('hint_drover2', () =>
          this.say('Moses', 'Bell\u2019s stopped! Look at them, they don\u2019t know where they are!', 3),
        );
    });
  }
  helper() {
    return !!this.mate;
  }
  idx(s: Stage = this.stage) {
    return ORDER4.indexOf(s);
  }
  say(who: string, t: string, d?: number) {
    super.say(who, t, d);
    const k = who === 'Ruth Bell' ? 'ruth' : who.toLowerCase();
    const n = who === 'Esther' ? this.folk.esther : (this.crew as any)[k];
    n?.talk(d ?? 1.3 + t.length * 0.05);
  }
  doc0(id: string, title: string) {
    if (!G.inv.s.docs.includes(id)) G.inv.s.docs.push(id);
    bus.emit('toast', 'Added to the journal: ' + title);
  }
  // ---------------------------------------------------------------- beginning
  start(c3: SaveState | null) {
    this.flags = {
      told: c3?.flags.told ?? 1,
      caleb: c3?.flags.caleb ?? 'beside',
      hint_over: 1,
      hint_bare: 1,
      ...(c3 ? { hint_kneel: 1, hint_bleed: 1, hint_stir: 1, hint_fists: 1 } : {}),
    };
    this.dead.clear();
    this.headshots = 0;
    G.stats = newStats();
    G.use.taken.clear();
    this.stage = 'lane';
    this.reset();
    G.inv.load(c3 ? c3.inv : KIT());
    for (const w of ['knife', 'revolver', 'shotgun']) if (!G.inv.has(w)) G.inv.add(w, 1);
    for (const j of ['persimmon', 'rabbit', 'penkey']) G.inv.take(j, 9);
    if (G.inv.count('ball') < 6) G.inv.add('ball', 6 - G.inv.count('ball'));
    if (!G.inv.count('shell')) G.inv.add('shell', 2);
    if (!G.inv.count('salve')) G.inv.add('salve', 1);
    // two states of it. It wants an anvil
    G.inv.s.dur.hammer = Math.min(62, G.inv.s.dur.hammer ?? 100);
    const p = G.player,
      s = G.world.ref.start;
    p.hp = 74;
    p.stam = 100;
    p.bleeding = false;
    p.reset(s.x, s.z, Math.PI);
    this.build('lane');
    this.preludes('lane');
    G.stage.fogNow();
    G.cine.play(scenes.stubble(this), () => {
      this.enter('lane', false);
      this.checkpoint();
    });
  }
  async newGame() {
    this.start(null);
  }
  private hourFor(s: Stage) {
    const n = this.idx(s);
    if (n < 1) return 'dusk' as const;
    if (n < 3) return 'gold' as const;
    if (n < 4) return (this.flags.light || 0) >= 3 ? ('night' as const) : ('dusk' as const);
    if (n < 6) return 'night' as const;
    return 'morning' as const;
  }
  hour(h: 'dusk' | 'gold' | 'night' | 'morning') {
    G.stage.setHour(h);
    G.world.daylight(h === 'gold' || h === 'morning');
  }
  protected reset() {
    super.resetBase();
    this.crew = {};
    this.drop();
    this.dropTeamster();
    this.revolver?.removeFromParent();
    this.revolver = null;
    this.queue = [];
    this.going = this.wave = this.waveT = this.callT = this.bellT = this.healT = this.hatchHit = 0;
    this.shotT = 6;
    this.ruthT = 5;
    const R = G.world.ref;
    this.hour(this.hourFor(this.stage));
    G.stage.rain.u.amount.value = 0;
    R.freight.g.visible = R.freight.col.on = false;
    R.hatch.open = 0;
    for (const f of R.ditch.F) f.set(false);
    for (const b of R.breach as Breach[]) {
      b.hp = b.max = 100;
      b.broken = false;
      b.shake = 0;
      b.door.g.position.y = b.y;
      b.door.g.rotation.x = 0;
      b.door.g.visible = true;
      for (const q of b.boards) q.visible = false;
    }
  }
  leave() {
    this.drop();
    this.dropTeamster();
    this.revolver?.removeFromParent();
    this.revolver = null;
    this.crew = {};
    this.hour('night');
  }
  wipe() {
    super.wipe();
    this.crew = {};
    this.team = null;
  }
  private drop() {
    for (const t of this.traps) t.dispose();
    this.traps = [];
  }
  async retry() {
    const F = this.flags,
      k = this.stage === 'siege' ? 'siegetries' : this.stage === 'yoke' ? 'yoketries' : '';
    if (k) F[k] = (F[k] || 0) + 1;
    const l = this.last;
    if (l && k) {
      l.flags[k] = F[k];
      l.p.hp = 100;
      if (!l.inv.slots.some((s) => s.id === 'salve')) l.inv.slots.push({ id: 'salve', n: 1 });
    }
    await super.retry();
  }
  // ---------------------------------------------------------------- people
  need(n: Who, x: number, z: number) {
    return (this.crew[n] ??= this.bring(n, x, z, 0));
  }
  protected bring(n: any, x: number, z: number, yaw: number, idle = 'stand') {
    const c = new Npc(n, x, z, yaw);
    c.idle = n === 'lettie' || n === 'june' ? 'stand_k' : idle;
    G.npcs.push(c);
    return c;
  }
  ruth() {
    return this.need('ruth', 0, 4);
  }
  who(n: string): Npc | undefined {
    return n === 'moses' ? this.mate || undefined : (this.crew as any)[n] || (this.folk as any)[n];
  }
  /** her revolver, in her right hand or put away */
  gun(on: boolean) {
    const r = this.ruth();
    if (!this.revolver) {
      this.revolver = new T.Mesh(G.world.at.guns.geo.revolver, G.world.at.guns.mat);
      this.revolver.castShadow = true;
      r.ch.hold(this.revolver, 'pistol');
    }
    this.revolver.visible = on;
  }
  private set(n: string, x: number, z: number, yaw: number, clip = 'stand') {
    const w =
      n === 'moses'
        ? (this.mate ??= this.bring('moses', x, z, yaw))
        : ['amos', 'dinah', 'esther'].includes(n)
          ? ((this.folk as any)[n] ??= this.bring(n, x, z, yaw))
          : this.need(n as Who, x, z);
    w.put(x, z, yaw);
    w.stay();
    w.faceP = false;
    w.mode = 'act';
    w.hidden = false;
    w.ch.g.visible = true;
    w.play((n === 'lettie' || n === 'june') && clip === 'stand' ? 'stand_k' : clip, true);
    return w as Npc;
  }
  /** strung out behind him down the lane */
  trail() {
    const { x, z } = G.world.ref.start,
      L: [string, number, number][] = [
        ['moses', 1.4, -1.0],
        ['caleb', -1.5, 1.2],
        ['lettie', -0.7, 1.9],
        ['hester', 1.7, 2.3],
        ['ruby', 0.7, 3.1],
        ['june', 0.0, 2.8],
        ['gabriel', -1.9, 3.7],
        ['ned', 1.9, 4.1],
        ['dinah', -0.6, 4.6],
        ['amos', 0.6, 4.9],
        ['esther', -1.4, 5.3],
      ];
    for (const [n, a, b] of L) this.set(n, x + a, z + b * 0.8, Math.PI);
    if (this.stage === 'lane') {
      for (const [n] of L) {
        const w = this.who(n)!;
        w.faceP = true;
        w.mode = 'stay';
        w.act = '';
      }
      this.mate!.follow();
    }
  }
  /** all of them across the lane, waiting to be counted */
  line(z: number) {
    const L = ['caleb', 'lettie', 'hester', 'ruby', 'june', 'gabriel', 'ned', 'dinah', 'amos', 'esther'];
    L.forEach((n, i) =>
      this.set(
        n,
        (i % 5) * 1.05 - 2.1 + (i > 4 ? 0.45 : 0) + Math.sin(i * 3) * 0.18,
        z + (i > 4 ? 1.3 : 0) + Math.cos(i * 5) * 0.25,
        Math.PI + Math.sin(i * 7) * 0.2,
      ),
    );
  }
  dayPlaces() {
    const C = G.world.ref.church,
      a = (x: number, z: number) => [C.x + x, C.z + z] as const;
    this.set('ruth', ...a(-1.0, -3.6), 0.2);
    this.set('hester', ...a(2.7, -4.4), 1.9);
    this.set('ruby', 7.2, 13.7, 2.3);
    this.set('june', 6.2, 10.4, 0.9, 'crouch');
    this.set('dinah', 9.9, 13.2, -1.3);
    this.set('amos', 11.3, 14.9, -2.4, 'sit');
    this.set('esther', 18.8, 4.2, 2.6, 'crouch');
    this.set('gabriel', G.world.ref.block.x - 1.2, G.world.ref.block.z + 0.9, 2.2);
    this.set('ned', G.world.ref.graves.x + 2.2, G.world.ref.graves.z + 1.6, -2.4);
    this.set('caleb', ...a(-1.7, 9.4), 0.5, 'sit');
    this.set('lettie', ...a(-0.7, 9.9), -0.9, 'stand');
    this.set('moses', -13.6, 9.4, -2.2);
  }
  duskPlaces() {
    this.dayPlaces();
    const C = G.world.ref.church,
      a = (x: number, z: number) => [C.x + x, C.z + z] as const;
    this.set('hester', ...a(2.2, 2.2), 2.4);
    this.set('ruby', ...a(-2.2, 0.6), 1.2, 'sit');
    this.set('june', ...a(-1.3, 1.1), -0.4);
    this.set('dinah', ...a(2.4, -0.6), -2.2);
    this.set('amos', ...a(2.5, 0.95), 2.9, 'sit');
    this.set('esther', ...a(3.0, -3.8), -0.6, 'crouch');
    this.set('gabriel', -5.4, 9.2, 0.5);
    this.set('caleb', 3.2, 9.8, -0.4);
    this.set('lettie', ...a(-2.6, -2.2), 0.4);
    this.set('ned', 1.6, 16.4, 0.1);
  }
  /** at the end of the talking, everybody goes to where they are needed */
  hold() {
    this.set('ruth', 0.6, 9.3, 0.1);
    this.set('ned', 0.4, 18.4, 0);
    this.set('moses', -3.6, 12.6, -1);
    this.mate!.follow();
  }
  siegePlaces() {
    const C = G.world.ref.church,
      a = (x: number, z: number) => [C.x + x, C.z + z] as const,
      gone = this.flags.below || 0;
    const P: Record<string, [number, number, number, string]> = {
      hester: [1.9, -4.7, -1.6, 'stand'],
      ned: [2.3, -3.8, -1.4, 'stand'],
      ruby: [-0.2, -3.0, 2.6, 'stand'],
      june: [0.5, -2.8, 3.0, 'stand'],
      dinah: [2.6, -2.2, 2.6, 'stand'],
      amos: [2.5, 0.5, 2.9, 'sit'],
      esther: [3.2, -1.2, 2.8, 'stand'],
      caleb: [-2.9, 5.9, 0.2, 'stand'],
      lettie: [-2.6, -1.6, 2.4, 'stand'],
    };
    BANDS.forEach((b, i) => {
      for (const n of b) {
        const q = P[n];
        if (i >= gone) this.set(n, ...a(q[0], q[1]), q[2], q[3]);
      }
    });
    this.set('ruth', ...a(-0.6, -5.9), 0.35);
    this.set('gabriel', ...a(-3.5, 4.0), -Math.PI / 2);
    this.set('moses', ...a(3.0, 3.2), Math.PI / 2);
  }
  fordPlaces(x: number, z: number) {
    const P: [string, number, number, number, string][] = [
      ['moses', 1.0, 0.7, 1.9, 'stand'],
      ['ruth', 2.6, 2.3, -2.6, 'stand'],
      ['june', -0.2, 0.9, 1.4, 'stand'],
      ['ruby', -0.7, 1.5, 1.7, 'crouch'],
      ['hester', -1.9, -0.5, 1.2, 'stand'],
      ['caleb', -2.8, 0.7, 1.9, 'crouch'],
      ['lettie', -2.2, 1.2, 1.6, 'stand'],
      ['gabriel', -1.4, 2.9, 2.3, 'stand'],
      ['ned', -3.3, 2.3, 1.5, 'sit'],
      ['dinah', -3.6, -0.6, 1.1, 'stand'],
      ['amos', -2.9, -1.0, 0.9, 'sit'],
      ['esther', -1.7, 0.1, 2.2, 'crouch'],
    ];
    for (const [n, a, b, y, c] of P) this.set(n, x + a, z + b, y, c);
    this.gun(false);
  }
  /** the man in the lane, until there is no more use in talking */
  private team: Npc | null = null;
  teamster(x: number, z: number, yaw: number) {
    const n = (this.team = new Npc('overseer', x, z, yaw));
    G.npcs.push(n);
    return n;
  }
  dropTeamster() {
    const n = this.team;
    if (!n) return;
    this.team = null;
    const i = G.npcs.indexOf(n);
    if (i >= 0) {
      G.npcs.splice(i, 1);
      n.dispose();
    }
  }
  /** nothing left standing out there */
  calm() {
    for (const e of G.enemies) e.dispose();
    G.enemies.length = 0;
    this.queue = [];
    G.pursuit.reset();
  }
  last1(x: number, z: number, yaw: number) {
    const h = new Npc('hollow_a', x, z, yaw);
    G.npcs.push(h);
    return (this.one = h);
  }
  private one: Npc | null = null;
  unlast() {
    const h = this.one;
    this.one = null;
    const i = h ? G.npcs.indexOf(h) : -1;
    if (i < 0) return;
    G.npcs.splice(i, 1);
    h!.dispose();
  }
  // ---------------------------------------------------------------- everything that can be touched
  protected build(at: Stage) {
    const R = G.world.ref,
      U = G.use,
      F = this.flags,
      item = U.item.bind(U),
      n = this.idx(at),
      p = G.player;
    if (n <= this.idx('rest')) {
      item('4l_cloth', 'cloth', 1, 6.4, null, 58.6);
      item('4l_ball', 'ball', 3, -8.4, null, 44.6);
      const b = R.bench4;
      item('4f_iron', 'iron', 3, b.x - 0.4, b.y - 0.05, b.z);
      item('4f_leather', 'leather', 2, b.x + 0.1, b.y - 0.05, b.z);
      item('4f_lead', 'lead', 2, SHEDX - 2.4, R.anvil.y + 0.1, 8.1);
      item('4f_powder', 'powder', 2, SHEDX - 2.1, R.anvil.y + 0.1, 8.0);
    }
    item('4y_yarrow', 'yarrow', 2, 22.6, null, 5.4);
    if (n < this.idx('wake')) {
      const C = R.church;
      item('4c_salve', 'salve', 2, C.x - 3.7, C.y + 0.62, C.z + 6.3);
      item('4c_ball', 'ball', 6, C.x - 3.5, C.y + 0.62, C.z + 6.2);
      item('4c_shell', 'shell', 4, C.x + 3.8, C.y + 0.92, C.z + 6.3);
    }
    // ---- a day with nothing wrong in it
    const rest = () => this.stage === 'rest' && !this.bg,
      did = (k: string) => {
        F[k] = 1;
        this.rested();
      };
    U.add({
      id: 'eat',
      ...R.church.at(3.2, -4.6, 0.8),
      r: 1.9,
      label: 'Have a plate of beans',
      when: () => rest() && !F.ate,
      act: () =>
        p.use(
          'interact',
          1.1,
          () => {
            G.player.hp = 100;
            sound.play('cloth', { v: 0.5 });
            bus.emit('healed', 'bread');
            this.say('Hester', 'I put the last ham bone in. Don\u2019t anybody tell me it\u2019s Sunday.', 3.4);
            did('ate');
          },
          R.church.at(3.4, -5.2),
        ),
    });
    U.add({
      id: 'forge4',
      ...R.anvil,
      r: 1.9,
      label: 'Use the forge',
      when: () => this.stage === 'rest' || this.stage === 'ready',
      act: () => {
        F.forge4 = 1;
        bus.emit('open', 'forge');
        this.once('hint_forge4', () =>
          this.say('Isaiah', 'Whoever had this kept it clean. Look at that. He hung everything up.', 3.6),
        );
      },
    });
    U.add({
      id: 'split',
      ...R.block,
      r: 1.9,
      label: 'Split wood for the stove',
      when: () => rest() && !F.wood,
      act: () => this.chop(0, did),
    });
    U.add({
      id: 'boards4',
      ...R.graves,
      r: 2.4,
      label: 'Read the boards',
      when: () => (this.stage === 'rest' || this.stage === 'ready') && !F.names && !this.bg,
      act: () => {
        did('names');
        this.doc('names');
        this.learn('naming');
        this.run(this.withNed());
      },
    });
    const talk = (who: string, label: string, act: () => void, when: () => boolean) =>
      U.add({
        id: 'talk_' + who,
        get x() {
          return self.who(who)?.pos.x ?? 0;
        },
        get y() {
          return (self.who(who)?.pos.y ?? -50) + 1.0;
        },
        get z() {
          return self.who(who)?.pos.z ?? 0;
        },
        r: 1.9,
        label,
        when: () => !!self.who(who) && when() && !this.bg,
        act,
      } as any);
    const self = this;
    const chat = (k: string, g: () => Scene) => () => {
      did(k);
      this.run(g());
    };
    talk(
      'june',
      'Look at what June is writing',
      () => {
        F.june = 1;
        G.cine.play(scenes.june(this), () => did('june'));
      },
      () => rest() && !F.june,
    );
    talk(
      'caleb',
      'Sit down by Caleb',
      chat('tk_caleb', () => this.withCaleb()),
      () => rest() && !F.tk_caleb,
    );
    talk(
      'gabriel',
      'Talk to Gabriel',
      chat('tk_gabriel', () => this.withGabriel()),
      () => rest() && !F.tk_gabriel && !!F.wood,
    );
    talk(
      'amos',
      'Talk to Amos',
      chat('tk_amos', () => this.withAmos()),
      () => rest() && !F.tk_amos,
    );
    talk(
      'esther',
      'Talk to Esther',
      chat('tk_esther', () => this.withEsther()),
      () => rest() && !F.tk_esther,
    );
    talk(
      'moses',
      'Talk to Moses',
      chat('tk_moses', () => this.withMoses()),
      () => rest() && !F.tk_moses,
    );
    talk(
      'ruth',
      'Tell Ruth you\u2019re ready',
      () => G.cine.play(scenes.down(this), () => this.to('ledgers')),
      () => this.stage === 'rest' && this.restN() >= 3 && !this.bg,
    );
    // ---- what she has kept
    const K = R.cellar,
      look = (id: string, x: number, z: number, h: number, label: string, doc: string, say: string, d: number, l?: string) =>
        U.add({
          id: 'look_' + id,
          ...K.at(x, z, h),
          r: 1.75,
          label,
          when: () => this.stage === 'ledgers' && !F['lk_' + id],
          act: () => {
            F['lk_' + id] = 1;
            this.doc(doc);
            if (l) this.learn(l);
            this.say('Ruth Bell', say, d);
            this.looked();
          },
        });
    look(
      'bills',
      -1.7,
      2.9,
      1.5,
      'Look at the bills on the wall',
      'freight',
      'Weigh them yourself. A plow doesn\u2019t eat on the road.',
      3,
      'still',
    );
    look(
      'cert',
      -2.9,
      1.8,
      0.9,
      'Unfold the certificates',
      'certificate',
      'I put the stones back. I didn\u2019t know what else to do with them.',
      3.6,
      'graves',
    );
    look(
      'roll',
      -4.6,
      -1.4,
      1.1,
      'Look at the church roll',
      'churchroll',
      'I taught two of those men\u2019s children to read.',
      3,
    );
    look(
      'county',
      -0.9,
      -2.5,
      0.7,
      'Open the tin box',
      'county',
      'I kept writing. I thought if I got the wording right.',
      3.2,
      'freeblack',
    );
    U.add({
      id: 'askruth',
      get x() {
        return self.crew.ruth?.pos.x ?? 0;
      },
      y: K.y + 1,
      get z() {
        return self.crew.ruth?.pos.z ?? 0;
      },
      r: 1.9,
      prio: 0.6,
      label: 'Give Ruth the ledger',
      when: () => this.stage === 'ledgers' && this.lookN() >= 4 && !this.bg,
      act: () => G.cine.play(scenes.letters(this), () => this.confess()),
    } as any);
    // ---- six things, and light for four
    this.jobs();
    // ---- the doors, the rope and the ditch
    for (const b of R.breach as Breach[]) {
      U.add({
        id: 'nail_' + b.id,
        x: b.in.x,
        y: b.y + 1,
        z: b.in.z,
        r: 1.7,
        prio: 0.5,
        label: () => (b.broken ? 'Stand the door back up' : 'Nail it up again'),
        when: () => this.stage === 'siege' && (b.broken ? !this.crowd(b, 2.8) : b.hp < b.max * 0.86),
        act: () => this.mend(b),
      });
    }
    U.add({
      id: 'rope',
      ...R.rope,
      r: 1.6,
      prio: 0.4,
      label: () => (this.bellT > 0 ? 'The bell is still swinging' : 'Pull the bell rope'),
      when: () => !!F.j_bell && (this.stage === 'siege' || this.stage === 'yoke'),
      act: () => this.toll(),
    });
    U.add({
      id: 'burn4',
      ...R.church.at(0, 6.2, 1),
      r: 1.5,
      prio: 0.35,
      label: 'Throw a lamp in the ditch',
      when: () => !!F.j_pitch && !F.burnt && (this.stage === 'siege' || this.stage === 'yoke'),
      act: () => this.burnDitch(),
    });
    U.add({
      id: 'lift',
      get x() {
        return G.boss?.pos.x ?? 0;
      },
      get y() {
        return (G.boss?.pos.y ?? -50) + 0.9;
      },
      get z() {
        return G.boss?.pos.z ?? 0;
      },
      r: 2.6,
      prio: 2,
      label: 'Lift the yoke off them',
      when: () => this.stage === 'yoke' && (G.boss as any)?.act === 'spent',
      act: () => {
        const self2 = this;
        G.cine.play(
          (function* () {
            yield* scenes.yokeOff(self2);
            yield* scenes.wound(self2);
          })(),
          () => this.to('wake'),
        );
      },
    } as any);
    item('4y_salve', 'salve', 1, -9.2, null, 12.4);
    item('4y_ball', 'ball', 4, 9.6, null, 10.2);
    this.triggers(at);
    this.people(at);
    if (at === 'lane') this.spawn('lane');
    if (at === 'wake') this.spawn('creek');
    void n;
  }
  private restN() {
    const F = this.flags;
    return ['ate', 'wood', 'names', 'june', 'tk_caleb', 'tk_gabriel', 'tk_amos', 'tk_esther', 'tk_moses'].filter((k) => F[k])
      .length;
  }
  private rested() {
    const n = this.restN();
    if (n < 3)
      this.goal(
        n ? 'Rest. Mend the hammer, eat, sit with somebody.' : 'Rest. Mend the hammer at the forge, eat, sit with somebody.',
        this.flags.forge4 ? undefined : G.world.ref.anvil,
      );
    else this.goal('Ruth is waiting in the meeting house, when you\u2019re ready.', this.crew.ruth?.pos);
    this.checkpointSoon();
  }
  private lookN() {
    return ['bills', 'cert', 'roll', 'county'].filter((k) => this.flags['lk_' + k]).length;
  }
  private looked() {
    const n = this.lookN();
    if (n < 4) this.goal(`Look at what Ruth has kept. ${['', 'Three', 'Two', 'One'][n]} more.`);
    else this.goal('Give Ruth the ledger.', this.crew.ruth?.pos);
    this.checkpointSoon();
  }
  protected checkpointSoon() {
    later(() => G.mode === 'play' && (G.pursuit.level < 5 || this.stage === 'yoke') && G.player.alive && this.checkpoint(), 1500);
  }
  private chop(n: number, did: (k: string) => void) {
    const R = G.world.ref.block;
    G.player.use(
      'hammer1',
      0.8,
      () => {
        if (n < 3) return this.chop(n + 1, did);
        this.say('Gabriel', 'My arms had forgot there was any other use for that.', 2.8);
        did('wood');
      },
      R,
    );
    later(() => {
      sound.play('wood', { x: R.x, y: R.y, z: R.z, v: 1, r: 0.9 + n * 0.05 });
      G.stage.fx.splinters(R.x, R.y, R.z, 10);
    }, 270);
  }
  // ---------------------------------------------------------------- talk
  private *withCaleb(): Scene {
    const c = this.crew.caleb;
    yield speak(c, 'Caleb', 'I told them. Hester and all of them. What I did.', 2.8);
    yield mine('What\u2019d she say?', 1.2);
    yield speak(c, 'Caleb', 'She handed me the baby to hold.', 2.4);
    yield 0.6;
    yield speak(this.crew.lettie, 'Lettie', 'He held it like it was hot.', 2);
  }
  private *withGabriel(): Scene {
    const g = this.crew.gabriel;
    yield speak(
      g,
      'Gabriel',
      'Miss Ruth\u2019s got a rifle in the rafters. Her daddy\u2019s. I was a boy the last time anybody let me touch one.',
      5,
    );
    yield mine('What happened?', 1.1);
    yield speak(g, 'Gabriel', 'I hit what I looked at. So they never let me again.', 3);
  }
  private *withAmos(): Scene {
    yield speak(this.folk.amos, 'Amos', 'Look at that. Ten toes. I counted them twice in case one was visiting.', 3.8);
    yield speak(this.folk.dinah, 'Dinah', 'He counted them out loud. In the night. To me.', 2.6);
  }
  private *withEsther(): Scene {
    const e = this.folk.esther;
    yield speak(e, 'Esther', 'I keep putting my hand in this dirt. Nobody\u2019s told me to stop yet.', 3.4);
    yield mine('You all right?', 1.1);
    yield speak(
      e,
      'Esther',
      'They kept us in a room with no window. Sarah would describe one. What was going by. She was good at it. She\u2019d put a dog in.',
      6,
    );
    yield 0.8;
    yield speak(e, 'Esther', 'There was always a dog.', 1.8);
  }
  private *withMoses(): Scene {
    yield speak(
      this.mate,
      'Moses',
      'I brought four people here in \u201951. Abigail was the fifth. I told her a Tuesday, and I came on the Wednesday.',
      5.6,
    );
    yield mine('You told me one day late.', 1.8);
    yield speak(this.mate, 'Moses', 'I never told you it was this door I was bringing her to.', 3.2);
  }
  private *withNed(): Scene {
    yield speak(this.crew.ned, 'Ned', 'She sanded that last one herself. I asked who it was for.', 3);
    yield mine('What did she say?', 1.2);
    yield speak(this.crew.ned, 'Ned', '\u201cI like to be ahead.\u201d', 2);
  }
  /** the voice on the water had his boy\u2019s name in its mouth */
  private confess() {
    const go = (k: number) => {
      this.flags.told4 = k;
      this.run(k ? this.toldRuth() : this.keptIt());
    };
    bus.emit('ask', {
      q: 'Something has been calling you by name since the bayou. Ruth has asked what you know. Do you tell her?',
      o: [
        [
          '\u201cIt talks to me.\u201d',
          'She writes it down. She will know what she is looking at if it ever comes to that.',
          () => go(1),
        ],
        ['\u201cThat\u2019s all I know.\u201d', 'You have seen the revolver. You keep it to yourself.', () => go(0)],
      ],
    });
  }
  private *toldRuth(): Scene {
    const r = this.crew.ruth;
    yield mine('It talks to me. On the water it had Samuel\u2019s voice.', 3);
    yield speak(r, 'Ruth Bell', 'And you didn\u2019t go to it.', 1.6);
    yield mine('I wanted to.', 1.3);
    yield speak(r, 'Ruth Bell', 'That\u2019s not what I wrote down. Take this. I was saving it for somebody.', 3.6);
    G.inv.add('salve', 2);
    bus.emit('got', { item: 'salve', n: 2 });
    this.toDusk();
  }
  private *keptIt(): Scene {
    yield mine('That\u2019s all I know.', 1.6);
    yield speak(this.crew.ruth, 'Ruth Bell', 'All right.', 1);
    yield 1;
    yield speak(this.crew.ruth, 'Ruth Bell', 'If it stops being all, you come to me first. Not Moses. Me.', 3.4);
    this.toDusk();
  }
  private toDusk() {
    later(() => this.stage === 'ledgers' && G.cine.play(scenes.noLamp(this), () => this.to('ready')), 900);
  }
  // ---------------------------------------------------------------- getting ready
  private jobs() {
    const R = G.world.ref,
      U = G.use,
      F = this.flags,
      B = R.breach as Breach[],
      ok = (j: Job) => () => this.stage === 'ready' && !F['j_' + j] && (F.light || 0) < 4 && !this.bg;
    const nails = (j: Job, at: any, n: number, done: () => void) => {
      G.player.use('hammer1', 0.72, () => (n > 0 ? nails(j, at, n - 1, done) : (done(), this.jobDone(j))), at);
      later(() => {
        sound.play('wood', { x: at.x, y: at.y, z: at.z, v: 1 });
        sound.play('iron', { x: at.x, y: at.y, z: at.z, v: 0.5, r: 1.3 });
        G.stage.fx.splinters(at.x, at.y, at.z, 4);
      }, 260);
    };
    for (const [j, b] of [
      ['west', B[1]],
      ['east', B[2]],
    ] as [Job, Breach][]) {
      if (F['j_' + j]) b.boards.forEach((q) => (q.visible = true));
      for (const s of ['in', 'out'] as const)
        U.add({
          id: `job_${j}_${s}`,
          x: b[s].x,
          y: b.y + 1,
          z: b[s].z,
          r: 1.9,
          prio: 0.6,
          label: `Board up the ${b.name}`,
          when: ok(j),
          act: () => {
            G.world.setDoor(b.door, false);
            nails(j, { x: b.x, y: b.y + 1.2, z: b.z }, 2, () => b.boards.forEach((q) => (q.visible = true)));
          },
        });
    }
    U.add({
      id: 'job_pitch',
      ...R.ditch,
      y: R.ditch.y + 0.4,
      r: 2.8,
      prio: 0.6,
      label: 'Pour the pitch along the ditch',
      when: ok('pitch'),
      act: () =>
        G.player.use(
          'interact',
          2.2,
          () => {
            sound.play('water', { v: 0.7 });
            this.jobDone('pitch');
          },
          R.ditch,
        ),
    });
    U.add({
      id: 'job_bell',
      ...R.rope,
      r: 1.7,
      prio: 0.7,
      label: 'Mend the bell',
      when: ok('bell'),
      act: () => nails('bell', { ...R.rope, y: R.rope.y + 0.4 }, 1, () => later(() => this.swing(0.5), 300)),
    });
    const self = this;
    const give = (j: Job, who: Who, label: string) =>
      U.add({
        id: 'job_' + j,
        get x() {
          return self.crew[who]?.pos.x ?? 0;
        },
        get y() {
          return (self.crew[who]?.pos.y ?? -50) + 1;
        },
        get z() {
          return self.crew[who]?.pos.z ?? 0;
        },
        r: 2,
        prio: 0.7,
        label,
        when: () => ok(j)() && !!self.crew[who],
        act: () =>
          G.player.use(
            'interact',
            1.4,
            () => {
              sound.play(j === 'rifle' ? 'cock' : 'chain', { v: 0.9 });
              if (j === 'steel') this.laySteel();
              this.jobDone(j);
            },
            self.crew[who]!.pos,
          ),
      } as any);
    give('rifle', 'gabriel', 'Get the rifle down for Gabriel');
    give('steel', 'caleb', 'Lay Crowe\u2019s traps with Caleb');
  }
  private laySteel() {
    for (const [id, x, z, y] of IRON) {
      if (this.traps.some((t) => t.id === id)) continue;
      const t = new Trap(id, x, z, y);
      this.traps.push(t);
    }
  }
  private jobDone(j: Job) {
    const F = this.flags;
    F['j_' + j] = 1;
    F.light = (F.light || 0) + 1;
    const L: Record<Job, [string, string]> = {
      west: ['Isaiah', 'That\u2019ll make them work for it.'],
      east: ['Isaiah', 'Good oak. Somebody loved this door.'],
      pitch: ['Moses', 'One lamp will do for all of that. Don\u2019t stand near it.'],
      bell: [
        'Ruth Bell',
        'That bell hasn\u2019t spoken since my father. They all grew up under it, you know. Every one of them.',
      ],
      rifle: ['Gabriel', 'I hit what I look at.'],
      steel: ['Caleb', 'I carried these for him. I know just how he\u2019d lay them. So I didn\u2019t.'],
    };
    this.say(L[j][0], L[j][1], 3.4);
    const left = 4 - F.light;
    if (left > 0) {
      if (left === 1) this.hour('night');
      this.light();
      this.checkpointSoon();
      return;
    }
    this.goal('That\u2019s the light gone.');
    later(() => this.stage === 'ready' && G.cine.play(scenes.wagon(this), () => this.to('siege')), 3600);
  }
  private light() {
    const n = 4 - (this.flags.light || 0);
    this.goal(`Get ready. Light left for ${['nothing', 'one more thing', 'two more', 'three more', 'four things'][n]}.`);
    this.mk = null;
  }
  // ---------------------------------------------------------------- the doors
  /** everything closed that will close */
  shut() {
    const F = this.flags,
      B = G.world.ref.breach as Breach[],
      easy = settings.difficulty === 'story' ? 1.3 : settings.difficulty === 'harrowing' ? 0.85 : 1;
    for (const b of B) G.world.setDoor(b.door, false, true);
    B[0].max = 150 * easy;
    B[1].max = (F.j_west ? 150 : 70) * easy;
    B[2].max = (F.j_east ? 150 : 70) * easy;
    B[0].boards.forEach((q) => (q.visible = true));
    B.forEach((b, i) => {
      b.hp = b.max * (F.doors?.[i] ?? 1);
      b.broken = false;
      this.dress(b);
    });
  }
  private dress(b: Breach) {
    const k = b.hp / b.max,
      n = b.max > 100 || b.id === 'church' ? 4 : 0;
    b.boards.forEach((q, i) => (q.visible = !b.broken && i < Math.ceil(n * k)));
  }
  private crowd(b: Breach, r: number) {
    return G.enemies.some((e) => e.alive && dist2(e.pos.x, e.pos.z, b.x, b.z) < r);
  }
  private mend(b: Breach) {
    const at = { x: b.x, y: b.y + 1.2, z: b.z },
      was = b.broken;
    G.player.use(
      'hammer1',
      was ? 1.5 : 0.85,
      () => {
        if (was && this.crowd(b, 1.2)) return;
        if (was) {
          b.broken = false;
          b.hp = b.max * 0.34;
          b.door.g.rotation.x = 0;
          b.door.g.position.y = b.y;
          G.world.setDoor(b.door, false, true);
        } else b.hp = Math.min(b.max, b.hp + b.max * 0.3);
        this.dress(b);
      },
      at,
    );
    later(() => {
      sound.play('wood', { ...at, v: 1 });
      sound.play('iron', { ...at, v: 0.5, r: 1.3 });
      G.stage.fx.splinters(at.x, at.y, at.z, 5);
    }, 260);
  }
  private batter(b: Breach, k: number, by: Enemy) {
    if (b.broken) return;
    b.hp -= k;
    b.shake = 1;
    sound.play('wood', { x: b.x, y: b.y + 1, z: b.z, v: 1, r: 0.7, ref: 8 });
    G.stage.fx.splinters(b.x, b.y + 1.3, b.z, 5);
    const f = b.hp / b.max;
    if (this.callT <= 0 && f < 0.6) {
      this.callT = 7;
      const W = b.id === 'cwest' ? 'Gabriel' : b.id === 'ceast' ? 'Moses' : 'Ruth Bell';
      this.say(W, f < 0.3 ? `The ${b.name}! It\u2019s going!` : `They\u2019re at the ${b.name}!`, 2);
      this.mk = b.in;
    }
    this.dress(b);
    if (b.hp <= 0) this.breaks(b);
    void by;
  }
  private breaks(b: Breach) {
    b.hp = 0;
    b.broken = true;
    this.dress(b);
    G.world.setDoor(b.door, true);
    sound.play('collapse', { x: b.x, y: b.y + 1, z: b.z, v: 1 });
    sound.play('woodfall', { x: b.x, y: b.y + 1, z: b.z, v: 1 });
    G.stage.fx.splinters(b.x, b.y + 1.2, b.z, 30);
    G.stage.fx.dust(b.x, b.y + 0.4, b.z, 16, 0.3, 0.7);
    G.cam.shake(0.5);
    if (this.stage === 'siege') this.say('Ruth Bell', `The ${b.name}! They\u2019re in!`, 2);
  }
  /** the front, all at once */
  burst() {
    const b = G.world.ref.breach[0] as Breach;
    if (!b.broken) this.breaks(b);
    for (const c of ['church']) void c;
  }
  // ---------------------------------------------------------------- the night
  /** what one of them has been told to do about a door */
  private set2(e: Hollow, b: Breach) {
    const p = G.player,
      H = G.world.ref.hatch;
    e.aware = 1.1;
    e.setAlert('hunting');
    e.job = (dt) => {
      const d = dist2(e.pos.x, e.pos.z, p.pos.x, p.pos.z),
        fast = G.time < e.goad;
      e.know = { x: p.pos.x, z: p.pos.z, t: G.time };
      if (e.act === 'pound') {
        e.brake(dt);
        e.face(b.x, b.z, 5, dt);
        if (e.mark(0, 0.5) && !b.broken) this.batter(b, fast ? 11 : 6.5, e);
        if (e.actT > 1.15 || b.broken) {
          e.act = 'none';
          e.cd = fast ? 0.15 : rnd.range(0.3, 0.8);
        }
        return e.act === 'pound';
      }
      const same = inside(e.pos.x, e.pos.z) === inside(p.pos.x, p.pos.z);
      if (
        (G.time - e.struckT < 6 && d < 9) ||
        (d < 4.4 && same) ||
        (inside(e.pos.x, e.pos.z) && inside(p.pos.x, p.pos.z) && d < 8)
      )
        return false;
      if (inside(e.pos.x, e.pos.z, 0.1)) {
        // nobody has got in its way, so it goes for the people
        if (e.moveTo(H.x - 0.3, H.z + 0.9, fast ? 3.4 : 1.7, dt, 0.7)) this.hatchHit = Math.max(this.hatchHit, 0.3);
        return true;
      }
      if (b.broken) {
        const out = dist2(e.pos.x, e.pos.z, b.out.x, b.out.z) > 0.9 && !e.passed;
        if (!out) e.passed = true;
        e.moveTo(out ? b.out.x : b.in.x, out ? b.out.z : b.in.z, fast ? 3.4 : 1.9, dt, 0.5);
        return true;
      }
      e.passed = false;
      const near = dist2(e.pos.x, e.pos.z, b.out.x, b.out.z);
      if (near < 1.25 || dist2(e.pos.x, e.pos.z, b.x, b.z) < 1.35) {
        e.brake(dt);
        e.face(b.x, b.z, 4, dt);
        if (e.cd <= 0) {
          e.begin('pound', 'h_swipe', { rate: fast ? 1.3 : 1 });
          if (rnd.next() < 0.3) e.say('hollow', 0.9);
        }
      } else
        e.moveTo(
          b.out.x + e.lane,
          b.out.z + (b.id === 'church' ? 0 : e.lane),
          near > 9 ? (fast ? 4.2 : 2.7) : fast ? 3 : 1.5,
          dt,
          0.5,
        );
      return true;
    };
  }
  private n4 = 0;
  /** which: 0 front, 1 west, 2 east */
  private send(which: number, n: number) {
    const B = G.world.ref.breach as Breach[],
      S = [
        [0, 37],
        [-36, 2],
        [36, 8],
      ][which];
    for (let i = 0; i < n; i++) {
      const id = 'w' + this.n4++,
        x = S[0] + rnd.range(-3, 3) * (which ? 0.6 : 1.3),
        z = S[1] + rnd.range(-3, 3),
        q = G.world.nav.nearest(x, z) || [x, z];
      const e = this.foe('hollow', {
        id,
        x: q[0],
        z: q[1],
        armored: settings.difficulty === 'harrowing' && rnd.next() < 0.25,
      }) as Hollow | null;
      if (!e) continue;
      (e as any).lane = rnd.range(-0.7, 0.7);
      if (settings.difficulty !== 'harrowing') e.hp = e.maxHp = 78;
      this.set2(e, B[which]);
    }
  }
  /** a man with a bell, who would rather not come any closer */
  private teamsters(...L: [string, number, number][]) {
    for (const [id, x, z] of L) {
      if (this.dead.has(id)) continue;
      const q = G.world.nav.nearest(x, z) || [x, z],
        d = new Drover({ id, x: q[0], z: q[1], yaw: yawOf(-q[0], -q[1]) });
      d.aware = 0;
      const p = G.player,
        spot = { x: q[0] * 0.62, z: Math.abs(q[0]) > 12 ? q[1] : 15.5 };
      d.job = (dt) => {
        d.ring(dt);
        const r = dist2(d.pos.x, d.pos.z, p.pos.x, p.pos.z);
        if ((G.time - d.struckT < 9 && r < 14) || (r < 6.5 && !inside(p.pos.x, p.pos.z))) return false;
        if (d.moveTo(spot.x, spot.z, 1.5, dt, 1)) d.face(0, 0, 3, dt);
        return true;
      };
      G.enemies.push(d);
      this.once('hint_drover', () =>
        later(() => {
          this.say('Moses', 'Hear that? Every time he rings, they don\u2019t feel a thing!', 3);
          bus.emit(
            'tip',
            'Drovers ring the Hollow on. While the handbell is ringing they run, and hit twice as hard. Go out and put a stop to him.',
          );
        }, 5200),
      );
    }
  }
  private driven(d: Drover) {
    for (const e of G.enemies)
      if (e instanceof Hollow && e.alive && dist2(e.pos.x, e.pos.z, d.pos.x, d.pos.z) < 30) e.goad = G.time + 4.6;
    const b = G.boss as any as Yoke;
    if (this.stage === 'yoke' && b?.active) b.cd = Math.min(b.cd, 0.2);
  }
  private plan(k: number) {
    const hard = settings.difficulty === 'harrowing',
      easy = settings.difficulty === 'story',
      soft = easy || (!hard && (this.flags.siegetries || 0) >= 2),
      at = (t: number, f: () => void) => this.queue.push({ t, f });
    const more = hard ? 1 : 0,
      less = soft ? 1 : 0;
    if (k === 0) {
      at(1, () => this.send(0, 2 + more));
      at(9, () => this.send(0, 1));
    }
    if (k === 1) {
      at(0.5, () => this.send(1, 2 + more));
      at(4, () => this.teamsters(['dr1', -27, 0]));
      at(10, () => this.send(0, 2 - less));
    }
    if (k === 2) {
      at(0.5, () => this.send(2, 2 + more));
      at(7, () => this.send(1, 2 - less));
      at(8, () => this.teamsters(['dr2', 27, 6]));
    }
    if (k === 3) {
      at(0.5, () => this.send(0, 2 + more));
      at(4, () => this.teamsters(['tully', 2, 34]));
      at(7, () => this.send(2, 2 - less));
      at(13, () => this.send(1, 2 - less));
    }
    this.wave = k;
    this.waveT = 0;
    const L: [string, string][] = [
      ['Moses', 'Front! They\u2019re coming up the lane!'],
      ['Gabriel', 'West side! By the forge!'],
      ['Moses', 'East now! Through the orchard!'],
      ['Ruth Bell', 'That\u2019s Tully himself. That\u2019s all of it. Last ones, go!'],
    ];
    this.say(L[k][0], L[k][1], 2.4);
    if (k > 0) {
      G.inv.add('ball', 4);
      bus.emit('got', { item: 'ball', n: 4 });
      later(
        () =>
          this.stage === 'siege' &&
          this.say(
            k < 3 ? 'Caleb' : 'Ruth Bell',
            ['', 'Here! These are all made up!', 'I found more in the drawer!', 'That\u2019s the bottom of the box.'][k],
            2,
          ),
        3200,
      );
    }
  }
  private siege(dt: number) {
    const F = this.flags,
      R = G.world.ref,
      H = R.hatch,
      B = R.breach as Breach[],
      p = G.player,
      alive = G.enemies.filter((e) => e.alive);
    this.waveT += dt;
    this.callT -= dt;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      q.t -= dt;
      const cap = settings.difficulty === 'harrowing' ? 8 : 6;
      if (q.t <= 0 && alive.length < cap) {
        this.queue.splice(i, 1);
        q.f();
        break;
      }
    }
    const inn = alive.filter((e) => inside(e.pos.x, e.pos.z) && e.act !== 'lie'),
      k = F.below || 0;
    H.open = 1;
    if (k < 4) {
      // the ladder stops while anything is in the room
      const free = !inn.length;
      const len = k === 2 ? 27 : 23;
      if (free) this.going += dt;
      else {
        this.once('hint_in', () =>
          bus.emit(
            'tip',
            'Nobody will start down the ladder while something is in the room. Clear it, then nail the door up again.',
          ),
        );
      }
      if (this.hatchHit > 0) {
        this.hatchHit -= dt;
        this.going = Math.max(0, this.going - dt * 1.4);
      }
      const L = BANDS[k],
        n = Math.floor((this.going / len) * L.length + 0.25);
      L.forEach((w, i) => {
        const c = this.who(w);
        if (!c) return;
        if (i <= n && this.going > 2 && c.mode !== 'go' && !c.hidden && free)
          c.walk(H.x - 0.1, H.z + 0.75, false, () => this.under(c));
        if (!free && c.mode === 'go') c.stay();
      });
      if (this.going > len && L.every((w) => !this.who(w) || this.who(w)!.hidden)) {
        F.below = k + 1;
        F.doors = B.map((b) => Math.max(0.35, b.hp / b.max));
        this.going = 0;
        if (F.below < 4) {
          this.plan(F.below);
          this.say(BAND_SAY[F.below][0], BAND_SAY[F.below][1], 3.2);
          later(() => this.stage === 'siege' && G.player.alive && this.checkpoint(), 200);
        }
      }
      this.tellGoal(k, inn.length);
    } else if (!this.queue.length && !alive.some((e) => !this.quits(e, dt)) && this.waveT > 8 && !F.t_burst) {
      F.t_burst = 1;
      later(() => this.stage === 'siege' && G.cine.play(scenes.yoke(this), () => this.to('yoke')), 1400);
    } else this.goal('Everybody is below. Hold until it\u2019s quiet.');
    this.helpers(dt, alive, inn);
    // the bodies of the first wave are not left for the fourth to walk over
    const D = G.enemies.filter((e) => !e.alive && e.deadT > 12);
    if (D.length > 3) {
      const e = D[0],
        f = G.cam.fwd,
        dx = e.pos.x - G.cam.pos.x,
        dz = e.pos.z - G.cam.pos.z;
      if (dx * f.x + dz * f.z < 0 || e.deadT > 30 || dist2(e.pos.x, e.pos.z, p.pos.x, p.pos.z) > 14) {
        G.enemies.splice(G.enemies.indexOf(e), 1);
        e.dispose();
      }
    }
  }
  /** with nobody left to ring at, the men with the bells go back to their wagon. True once this one no longer counts */
  private quits(e: Enemy, dt: number) {
    if (!(e instanceof Drover) || G.enemies.some((q) => q.alive && q instanceof Hollow)) return false;
    if (!e.gone) {
      e.gone = true;
      this.once('t_quit', () => this.say('Drover', 'That\u2019s the last of them! I\u2019m not dying in a churchyard!', 2.6));
      const x = e.pos.x > 12 ? 40 : e.pos.x < -12 ? -40 : 0,
        q = G.world.nav.nearest(x, x ? 6 : 44) || [x, 44];
      e.job = (t) => (e.moveTo(q[0], q[1], 4.4, t, 1), true);
    }
    void dt;
    return dist2(e.pos.x, e.pos.z, G.player.pos.x, G.player.pos.z) > 17;
  }
  private lastGoal = '';
  private tellGoal(k: number, inn: number) {
    const B = G.world.ref.breach as Breach[],
      w = B.filter((b) => b.broken).map((b) => b.name),
      n = 4 - k,
      left = `${['', 'One more family', 'Two more families', 'Three more families', 'Four families'][n]} to go down.`;
    const t = inn
      ? `They\u2019re inside. Clear the room. ${left}`
      : w.length
        ? `Stand the ${w[0]} back up. ${left}`
        : `Hold the doors. ${left}`;
    if (t === this.lastGoal && this.objective === t) return;
    this.lastGoal = t;
    const mk = this.mk;
    this.goal(t);
    this.mk = w.length ? B.find((b) => b.broken)!.in : mk;
  }
  private under(c: Npc) {
    c.hidden = true;
    c.stay();
    c.ch.g.visible = false;
    c.pos.set(CELLX, -0.02, CELLZ);
    c.mode = 'act';
    c.ch.g.position.copy(c.pos);
    sound.play('wood', { x: G.world.ref.hatch.x, y: 2, z: G.world.ref.hatch.z, v: 0.5, r: 1.2 });
  }
  /** he is not the only one in the room with something in their hands */
  private helpers(dt: number, alive: Enemy[], inn: Enemy[]) {
    const F = this.flags,
      fire = (n: Npc, e: Enemy, dmg: number, snd: string) => {
        const c = e.chest(new T.Vector3()),
          h = n.ch.bonePos('hand_R', new T.Vector3()),
          l = c.distanceTo(h) || 1,
          x = (c.x - h.x) / l,
          y = (c.y - h.y) / l,
          z = (c.z - h.z) / l;
        n.yaw = yawOf(c.x - n.pos.x, c.z - n.pos.z);
        G.stage.fx.muzzle(h.x + x * 0.4, h.y + 0.1, h.z + z * 0.4, x, y, z, 1.2);
        sound.play(snd, { x: h.x, y: h.y, z: h.z, v: 0.8, wet: 0.3 });
        n.ch.an.set('hi', snd === 'shotgun' ? 'long_fire' : 'pistolfire', { loop: false, restart: true, fade: 24 });
        const know = e.struckT;
        e.hit({
          dmg,
          part: 'body',
          x: c.x,
          y: c.y,
          z: c.z,
          dx: x,
          dz: z,
          stagger: 40,
          kind: 'shot',
          heavy: false,
          weapon: 'revolver',
        });
        e.struckT = know;
      };
    this.ruthT -= dt;
    if (this.ruthT < 0 && inn.length) {
      this.ruthT = 5.5;
      const r = this.ruth(),
        e = inn.reduce((a, b) => (dist2(a.pos.x, a.pos.z, r.pos.x, r.pos.z) < dist2(b.pos.x, b.pos.z, r.pos.x, r.pos.z) ? a : b));
      this.gun(true);
      fire(r, e, 26, 'revolver');
    }
    if (F.j_rifle) {
      this.shotT -= dt;
      const g = this.crew.gabriel;
      if (this.shotT < 0 && g) {
        const L = alive.filter((e) => !inside(e.pos.x, e.pos.z) && dist2(e.pos.x, e.pos.z, g.pos.x, g.pos.z) < 24);
        const e = L.find((q) => q instanceof Drover) || L[(rnd.next() * L.length) | 0];
        if (e) {
          this.shotT = this.stage === 'yoke' ? 10 : 6.5;
          fire(g, e, 52, 'shotgun');
        } else this.shotT = 1;
      }
    }
  }
  /** the bell they all grew up under */
  private toll() {
    if (this.bellT > 0) return this.say('Isaiah', 'Let it come to rest first.', 1.4);
    G.player.use(
      'interact',
      0.8,
      () => {
        this.bellT = 32;
        this.swing(1);
        let n = 0;
        for (const e of G.enemies)
          if (e instanceof Hollow && e.alive && e.act !== 'lie' && dist2(e.pos.x, e.pos.z, 0, 0) < 34) {
            e.goad = -9;
            e.kneel(4.2);
            n++;
          }
        const b = G.boss as any as Yoke;
        if (this.stage === 'yoke' && b?.active) b.jam(5, 'bell');
        if (n) this.once('hint_bell4', () => this.say('Ruth Bell', 'Look at them. Look at them listen.', 2.6));
      },
      G.world.ref.rope,
    );
  }
  private swing(k: number) {
    this.bellSwing = k;
    const c = G.world.ref.church.bell.position;
    for (let i = 0; i < 3; i++)
      later(() => sound.play('bell', { x: c.x, y: c.y, z: c.z, v: k * (1 - i * 0.22), ref: 30, wet: 0.5 }), i * 1250);
  }
  private burnDitch() {
    G.player.use(
      'interact',
      0.7,
      () => {
        this.flags.burnt = 1;
        const D = G.world.ref.ditch;
        sound.play('ignite', { x: D.x, y: 1, z: D.z, v: 1 });
        D.F.forEach((f: any, i: number) =>
          later(() => (f.set(true), sound.play('ignite', { x: f.x, y: 1, z: f.z, v: 0.8 })), 250 * i),
        );
        this.fireT = 46;
        this.say('Moses', 'There it goes!', 1.4);
      },
      G.world.ref.ditch,
    );
  }
  private fireT = 0;
  // ---------------------------------------------------------------- the brothers
  pair() {
    if (!G.boss) (G as any).boss = new Yoke({ x: 0, z: 15.6, r: 12.4 }, () => this.traps);
    return G.boss as any as Yoke;
  }
  private face4(loaded: boolean) {
    const b = this.pair(),
      F = this.flags;
    this.calm();
    // what is left of the front door is lying in the yard
    const fd = (G.world.ref.breach[0] as Breach).door;
    later(() => (fd.g.visible = false), 50);
    G.mercy = Math.max(0.5, 0.95 - 0.1 * (F.yoketries || 0));
    this.burst();
    G.world.ref.freight.g.visible = G.world.ref.freight.col.on = true;
    if (F.j_steel) this.laySteel();
    if (loaded) {
      b.put(0, 21, Math.PI);
      G.player.reset(0.6, 11.6, 0);
    }
    this.set('moses', -3.4, 8.7, 0.4);
    this.set('ruth', 2.2, 8.6, -0.2);
    this.set('gabriel', -3.5, 4.4, -0.3);
    this.gun(true);
    b.active = true;
    b.cd = 1.6;
    this.cue = null;
    this.goal(OBJ.yoke!);
    bus.emit(
      'tip',
      'They run straight, and they can\u2019t stop. Stand in front of a gatepost, a hitching post, the well or the meeting house wall, and step aside. While they\u2019re down, strike the iron pins.',
    );
  }
  // ---------------------------------------------------------------- after
  /** what closed the wound does not go away */
  awaken() {
    const u = G.inv.s.up;
    if (!u.includes('awake')) u.push('awake');
    G.player.hp = 22;
    G.player.bleeding = false;
  }
  protected people(at: Stage) {
    const n = this.idx(at);
    if (at === 'lane') this.trail();
    else if (at === 'rest') this.dayPlaces();
    else if (at === 'ledgers') {
      this.dayPlaces();
      const a = G.world.ref.cellar.at(-1.0, 0.4);
      this.set('ruth', a.x, a.z, -1.4);
    } else if (at === 'ready') {
      this.duskPlaces();
      this.hold();
    } else if (at === 'siege') this.siegePlaces();
    else if (at === 'yoke') {
      this.flags.below = 4;
      this.siegePlaces();
    } else if (n >= this.idx('wake')) this.fordPlaces(-33.5, -45.6);
  }
  spawn(g: string) {
    if (this.spawned.has(g)) return;
    this.spawned.add(g);
    const hard = settings.difficulty === 'harrowing',
      easy = settings.difficulty === 'story';
    if (g === 'lane') {
      this.foe('hollow', { id: 'l_1', x: -9.4, z: 53, yaw: 1.4, still: true });
      this.foe('hollow', { id: 'l_2', x: 11.5, z: 44, yaw: -1.6, still: true });
      this.foe('hollow', { id: 'l_3', x: -5.4, z: 36.4, dormant: true });
      if (!easy) this.foe('hollow', { id: 'l_4', x: 7.4, z: 33.4, yaw: -2, still: true });
      if (hard) this.foe('hollow', { id: 'l_5', x: -13, z: 41, yaw: 1, still: true });
    }
    if (g === 'creek') {
      this.foe('hollow', { id: 'c4_1', x: -10.4, z: -47.0, yaw: 1.4, still: true });
      this.foe('hollow', { id: 'c4_2', x: -21, z: -45.4, yaw: 1.2, still: true });
      if (!easy) this.foe('hollow', { id: 'c4_3', x: -23.6, z: -46.8, dormant: true });
    }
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
    const near = (x: number, z: number, r: number) => dist2(P.x, P.z, x, z) < r;
    t(
      'corn',
      ['lane'],
      () => P.z < 61,
      () => {
        this.run(
          (function* (ch: Chapter4): Scene {
            yield speak(ch.mate, 'Moses', 'That\u2019s not a scarecrow.', 1.8);
            yield mine('No.', 0.7);
            yield speak(
              ch.mate,
              'Moses',
              'They come up out of the fields at dark and just stand there. Like they\u2019re waiting on a bell.',
              4.6,
            );
          })(this),
        );
      },
    );
    t(
      'gate',
      ['lane'],
      () => P.z < 25.6 && Math.abs(P.x) < 5 && G.pursuit.level < 5,
      () => {
        this.calm();
        G.cine.play(scenes.challenge(this), () => this.to('rest'));
      },
    );
    t(
      'ford',
      ['wake'],
      () => near(-33.5, -45.6, 6) || P.x < -31,
      () => G.cine.play(scenes.ford(this), () => this.finish()),
    );
    t(
      'heal',
      ['wake'],
      () => G.player.hp > 44,
      () => {
        this.say('Isaiah', 'It doesn\u2019t hurt. It ought to hurt.', 2.6);
      },
    );
  }
  protected enter(s: Stage, loaded: boolean) {
    const R = G.world.ref,
      F = this.flags;
    this.hour(this.hourFor(s));
    if (OBJ[s]) this.goal(OBJ[s]!);
    if (s === 'lane') {
      this.spawn('lane');
      this.mate?.follow();
      this.mk = { x: 0, z: 16 };
    }
    if (s === 'rest') {
      this.calm();
      if (!F.t_morning) {
        F.t_morning = 1;
        G.player.hp = 100;
        G.cine.play(scenes.morning(this), () => {
          this.rested();
          this.checkpoint();
        });
      } else this.rested();
    }
    if (s === 'ledgers') {
      R.hatch.open = 1;
      if (loaded) {
        const a = R.cellar.at(-2.4, 0.2);
        G.player.pos.set(a.x, a.y, a.z);
        G.player.place();
        if (F.told4 !== undefined) return this.toDusk();
      }
      this.looked();
    }
    if (s === 'ready') {
      R.hatch.open = 0;
      G.world.setDoor(R.breach[0].door, true, true);
      if (F.j_steel) this.laySteel();
      if ((F.light || 0) >= 4) later(() => G.cine.play(scenes.wagon(this), () => this.to('siege')), 600);
      else {
        this.light();
        if (!loaded)
          bus.emit(
            'tip',
            'Six things want doing: the west door, the east door, the ditch, the bell, Gabriel\u2019s rifle, Crowe\u2019s traps. There is light for four. What you leave undone, you do without.',
          );
      }
    }
    if (s === 'siege') {
      this.calm();
      this.shut();
      R.freight.g.visible = R.freight.col.on = true;
      R.hatch.open = 1;
      if (F.j_steel) this.laySteel();
      this.gun(true);
      if (loaded) {
        this.siegePlaces();
        G.player.reset(0, CHURCH.z + 3.8, 0);
      }
      F.below ??= 0;
      if (F.below > 3) F.below = 3;
      this.n4 = F.below * 20;
      this.plan(F.below);
      this.say(BAND_SAY[F.below][0], BAND_SAY[F.below][1], 3.2);
      this.once('hint_siege', () =>
        later(
          () =>
            bus.emit(
              'tip',
              F.j_bell
                ? 'Keep the doors standing while the families go down. Nail up what they break. The bell rope by the front doors will put them all on their knees, once in a while.'
                : 'Keep the doors standing while the families go down. Nail up what they break.',
            ),
          2600,
        ),
      );
    }
    if (s === 'yoke') this.face4(loaded);
    if (s === 'wake') {
      this.calm();
      const b = G.boss as any;
      b?.dispose();
      (G as any).boss = null;
      G.mercy = 1;
      this.drop();
      this.spawned.delete('creek');
      const go = () => {
        this.spawn('creek');
        this.goal(OBJ.wake!, { x: -33.5, z: -45.6 });
        later(
          () =>
            bus.emit(
              'tip',
              'Awakening: your wounds close by themselves, slowly, up to a point. While they do, the Hollow can hear it. Nothing it gives you is free.',
            ),
          2500,
        );
      };
      if (loaded) go();
      else
        G.cine.play(scenes.wakes(this), () => {
          this.fordPlaces(-33.5, -45.6);
          go();
          this.checkpoint();
        });
    }
    if (s === 'end') G.mode = 'end';
  }
  // ---------------------------------------------------------------- moment to moment
  update(dt: number) {
    this.flow(dt);
    if (G.mode === 'play') {
      if (G.input.hit.has('command') && this.mate && this.stage === 'lane') super.command();
      if (this.stage === 'siege') this.siege(dt);
      if (this.stage === 'yoke' && (G.boss as any)?.act !== 'spent') this.helpers(dt, [...G.enemies.filter((e) => e.alive)], []);
      if (this.stage !== 'siege') this.tidy();
    }
    for (const t of this.traps) t.update(dt);
    this.machines(dt);
    this.weather(dt);
    this.score(dt);
  }
  command() {}
  protected machines(dt: number) {
    const R = G.world.ref,
      H = R.hatch;
    H.k = damp(H.k ?? 0, H.open, 5, dt);
    H.g.rotation.z = H.k * 1.9;
    this.bellT = Math.max(0, this.bellT - dt);
    this.bellSwing = damp(this.bellSwing, 0, 0.55, dt);
    R.church.bell.rotation.z = 0.7 * this.bellSwing * Math.sin(G.time * 5);
    for (const b of R.breach as Breach[]) {
      b.shake = damp(b.shake, 0, 9, dt);
      if (!b.broken) b.door.g.position.y = b.y + b.shake * 0.02 * Math.sin(G.time * 60);
      b.boards.forEach((q, i) => (q.rotation.z = b.shake * 0.05 * Math.sin(G.time * 50 + i)));
    }
    if (this.fireT > 0 && G.mode === 'play') {
      this.fireT -= dt;
      if (this.fireT <= 0) for (const f of R.ditch.F) f.set(false);
      for (const e of G.enemies)
        if (e.alive && e.onFire <= 0)
          for (const f of R.ditch.F)
            if (dist2(f.x, f.z, e.pos.x, e.pos.z) < 1.25)
              ((e.onFire = 5), sound.play('ignite', { x: e.pos.x, y: 1, z: e.pos.z, v: 0.9 }));
      for (const f of R.ditch.F)
        if (dist2(f.x, f.z, G.player.pos.x, G.player.pos.z) < 0.9) G.player.hit(6 * dt * 8, f.x, f.z, { through: true });
    }
  }
  protected weather(dt: number) {
    const s = G.stage,
      p = G.player.pos,
      h = s.hour as string,
      cp = s.cam.position;
    s.rain.u.amount.value = damp(s.rain.u.amount.value, 0, 0.6, dt);
    const ins = s.rain.indoors(cp.x, cp.y, cp.z),
      low = ins && cp.z < -30;
    s.sky.u.clear.value = damp(s.sky.u.clear.value, h === 'gold' ? 0.8 : 1, 0.6, dt);
    const lift =
      h === 'gold'
        ? low
          ? 4.5
          : ins
            ? 1.9
            : 1.15
        : h === 'dusk'
          ? ins
            ? 1.9
            : 2.5
          : h === 'morning'
            ? ins
              ? 2.2
              : 2.0
            : ins
              ? 2.7
              : 4.2;
    s.lift = damp(s.lift, lift, G.mode === 'cine' ? 40 : 2, dt);
    s.fogTo.c.set(low ? 0x2a211c : h === 'gold' ? 0xc2b99e : h === 'dusk' ? 0x8f6a72 : h === 'morning' ? 0xa9b0ac : 0x24476a);
    s.fogTo.d = (low ? 0.012 : h === 'gold' ? 0.0055 : h === 'dusk' ? 0.008 : h === 'morning' ? 0.017 : 0.0095) * (ins ? 0.6 : 1);
    this.owl -= dt;
    if (this.owl < 0) {
      this.owl = rnd.range(7, 18);
      const a = rnd.range(0, 6.28);
      if (this.stage !== 'siege' && this.stage !== 'yoke')
        sound.play(h === 'gold' || h === 'morning' ? 'crow' : 'owl', {
          x: p.x + Math.sin(a) * 22,
          y: 6,
          z: p.z + Math.cos(a) * 22,
          v: 0.4,
        });
    }
    sound.indoor = damp(sound.indoor, ins ? 1 : 0, 3, dt);
    if (G.mode === 'title') return;
    sound.loop('rain', 'L_rain', 0);
    sound.loop('wind', 'L_wind', ins ? 0.1 : 0.3);
    sound.loop('crick', 'L_crickets', h === 'night' || h === 'dusk' ? (ins ? 0.1 : 0.3) : 0.05);
    sound.loop('creek', 'L_water', clamp(1 - distPath(p.x, p.z, BRANCH4).d / 15) * 0.9);
    const R = G.world.ref;
    sound.loop(
      'fire',
      'L_fire',
      clamp(1 - dist2(p.x, p.z, R.forge4.x, R.forge4.z) / 10) * 0.7 +
        (this.fireT > 0 ? clamp(1 - Math.abs(p.z - R.ditch.z) / 16) * 0.9 : 0),
    );
  }
  protected mood(): Want | null {
    const s = this.stage as Stage4;
    if (s === 'rest') return 'sanctuary';
    if (s === 'ledgers') return 'sorrow';
    if (s === 'ready') return 'dread';
    if (s === 'siege') return 'pursuit';
    if (s === 'wake') return 'sorrow';
    return null;
  }
  protected preludes(s: Stage) {
    const N: Partial<Record<Stage, any[]>> = {
      lane: ['sorrow', 'explore', 'stealth', 'combat', 'dread'],
      rest: ['sanctuary', 'sorrow'],
      ledgers: ['dread', 'sorrow'],
      ready: ['dread', 'pursuit'],
      siege: ['pursuit', 'combat', 'combat_high'],
      yoke: ['boss', 'sorrow'],
      wake: ['sorrow', 'combat', 'freedom'],
    };
    sound.preload(...(N[s] || []));
  }
  protected star() {}
}
const SHEDX = -17.5,
  CELLX = 1.2,
  CELLZ = -36.4;
void FREIGHT;
