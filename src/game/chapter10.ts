import * as T from 'three';
import { G, later, newStats } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Want } from '../audio/score';
import { clamp, damp, dist2, rnd, smooth, yawOf } from '../core/math';
import { Enforcer } from '../actors/enforcer';
import { Mother } from '../actors/mother';
import { Npc } from '../actors/npc';
import type { CastName } from '../actors/character';
import { Chapter, type SaveState, type Stage, type Stage10 } from './chapter1';
import { freshInv, type InvState } from './inventory';
import { settings } from '../core/settings';
import { DRAIN, FIELD10, GLASS, OVER10, PIT, STAGE10, VAULT, WORK } from '../world/below';
import { WATER } from '../world/terrain';
import * as scenes from './scenes10';
import { put } from './scenes8';
export const ORDER10: Stage[] = ['room10', 'house10', 'hand10', 'run10', 'river10', 'end'];
const KIT = (): InvState => ({
  ...freshInv(),
  slots: [
    { id: 'hammer', n: 1 },
    { id: 'knife', n: 1 },
    { id: 'revolver', n: 1 },
    { id: 'shotgun', n: 1 },
    { id: 'ball', n: 16 },
    { id: 'shell', n: 8 },
    { id: 'salve', n: 2 },
    { id: 'cloth', n: 1 },
  ],
  quest: ['star', 'names'],
  mags: { revolver: 5, shotgun: 2 },
  quick: ['hammer', 'revolver', 'shotgun', 'knife'],
  up: ['awake', 'aware', 'resist', 'disrupt', 'liberate'],
});
const Q = Math.PI / 2;
/** what she needs, and where he kept it */
const JARS = [
  { id: 'spirits', at: 'spirits10', label: 'Take the spirits', got: 'Spirits. He\u2019s got more of this than he\u2019s got bandages.' },
  { id: 'iron', at: 'iron10', label: 'Take the tincture of iron', got: 'Iron. Smells like the shop.' },
  { id: 'salt', at: 'salt10', label: 'Take the saltpeter', got: 'Saltpeter. They dug this out of the hill and made powder of it.' },
] as const;
/** the three wrong houses. `r`: which of the doors a boy would know */
const HOUSE = [
  {
    id: 'true',
    r: 1,
    word: ['BOY', 'SAMUEL', 'NO. 31'],
    ask: ['What do they call me?', 'It keeps getting that one wrong. What\u2019s my name?'],
    no: ['Come here, boy.', '', 'Thirty-one. Subject is a male child, about nine.'],
    look: [
      ['table', 'Look at the paper on the table', 'His letters. He always did put the S on backwards.'],
      ['bed', 'Look at the bed', 'Third time I mended that leg. It never did stand straight.'],
    ],
  },
  {
    id: 'giant',
    r: 2,
    word: ['GOLD', 'LOCK', 'IRON'],
    ask: ['What\u2019s my star made out of?', 'You made it. You know what it\u2019s made of.'],
    no: ['It is worth a great deal more than that, surely.', 'It opens. Everything that is shut wants to open.', ''],
    look: [
      ['table', 'Look up at the table', 'This is how big it was. I never knew it looked this big.'],
      ['bed', 'Look up at the bed', 'That\u2019s his mother\u2019s quilt. You could plough it.'],
    ],
  },
  {
    id: 'long',
    r: 1,
    word: ['THE MASTER', 'THE MOON', 'THE RAIN'],
    ask: ['Mama said we\u2019d go when it was gone. When what was gone?', 'Three nights, she said. What were we waiting on?'],
    no: ['He is never gone. I have him here. I have all of them here.', '', 'It rained. It rained, and nobody went.'],
    look: [],
  },
] as const;
/** who is standing in the field, and the last thing they had to say. Samuel knows all of them */
const STANDING: { id: string; cast: string; nm: string; knows: string; says: string }[] = [
  { id: 'nell', cast: 'nell', nm: 'Nell', knows: 'That\u2019s Nell. She\u2019s nineteen. She does the voices.', says: 'Is it all right if I go first? I never got to go first.' },
  { id: 'primus', cast: 'hollow_a', nm: 'Primus Tate', knows: 'That\u2019s Mr. Primus. He fell off a roof once.', says: 'Tell her I got down. Tell her I came down by the ladder.' },
  { id: 'sukey', cast: 'sukey', nm: 'Sukey', knows: 'That\u2019s Sukey. She\u2019s six. She\u2019s been six the whole time.', says: 'I can count to a hundred now. Samuel showed me.' },
  { id: 'scipio', cast: 'scipio', nm: 'Scipio', knows: 'Mr. Scipio remembers the ship.', says: 'I\u2019d have liked to see how it came out. You tell somebody it was me that asked.' },
  { id: 'dorcas', cast: 'hollow_b', nm: 'Dorcas', knows: 'Miss Dorcas always thinks there\u2019s somebody at the door.', says: 'There\u2019s a light. Well, I\u2019ll be. Somebody did bring the light.' },
  { id: 'candace', cast: 'candace', nm: 'Candace', knows: 'Miss Candace caught all the babies.', says: 'Twenty years I was the first thing they saw. I\u2019ll go on ahead, and be there.' },
  { id: 'cato', cast: 'cato', nm: 'Cato', knows: 'Cato\u2019s the one with the jokes.', says: 'I had one saved for the end. It\u2019s no good now. I\u2019d only laugh.' },
  { id: 'phillis', cast: 'phillis', nm: 'Phillis', knows: 'Miss Phillis sings when it\u2019s dark.', says: 'You were good company, child. You go on home. I know the rest of the words.' },
  { id: 'jeremiah', cast: 'jeremiah', nm: 'Jeremiah', knows: 'He said he knows you.', says: 'You carried them. All that way. Put me down now, son. Put me down with the rest.' },
  { id: 'moses', cast: 'moses', nm: 'Moses Carter', knows: 'He only just came. He said he\u2019d wait till you did.', says: 'A hundred and twenty-two, with you three. I never lost one I had hold of. Go on. Don\u2019t look round.' },
];
const NAMES: Record<string, string> = { Sarah: 'sarah', Samuel: 'samuel', 'Ruth Bell': 'ruth', Solomon: 'solomon', 'Kit Marrow': 'kit' };
const PARTY = ['samuel', 'sarah', 'ruth', 'solomon'] as const;
interface Fall {
  x: number;
  y: number;
  z: number;
  t: number;
  ring: T.Mesh;
  m: T.Mesh;
  hit: boolean;
}
const RING = new T.RingGeometry(0.84, 1, 28).rotateX(-Math.PI / 2);
/** Chapter Ten, Unbound */
export class Chapter10 extends Chapter {
  n = 10;
  guards = 'Steward';
  who10: Record<string, Npc> = {};
  /** the lamps, when he hurts the boy by mistake */
  dim10 = 0;
  /** how far it has let go of him */
  eased10 = 0;
  /** the works on the hill, going */
  roll10 = 0;
  row10 = 0;
  walk10 = 0;
  /** the light in the last of it, going out */
  fade10 = 0;
  private dimK = 0;
  private wave = -1;
  private waveT = 0;
  private shotT: Record<string, number> = { ruth: 3, solomon: 4.5 };
  private room = 0;
  private wrongN = 0;
  private askT = 0;
  private pushN = 0;
  private bar = 0;
  private falls: Fall[] = [];
  private fallT = 3;
  private hold = 0;
  private boyT = 0;
  private ride: { a: number[]; b: number[]; t: number; d: number; hide?: string } | null = null;
  private works0: any = null;
  constructor() {
    super();
    const on = (k: string, f: (v: any) => void) => bus.on(k, (v: any) => G.ch === (this as any) && f(v));
    on('motherdoes', (k: string) => this.does(k));
  }
  helper() {
    return false;
  }
  private checkpointSoon() {
    later(() => G.ch === (this as any) && G.mode === 'play' && G.player.alive && this.checkpoint(), 500);
  }
  idx(s: Stage = this.stage) {
    return ORDER10.indexOf(s);
  }
  say(who: string, t: string, d?: number) {
    super.say(who, t, d);
    this.who10[NAMES[who] || who]?.talk(d ?? 1.3 + t.length * 0.05);
  }
  private key(a: string, touch: string) {
    return G.input.device === 'touch' ? touch : `[${G.input.label(a as any)}]`;
  }
  // ---------------------------------------------------------------- beginning
  start(c9: SaveState | null) {
    const o = c9?.flags || {};
    this.flags = {
      told: o.told ?? 1,
      caleb: o.caleb ?? 'beside',
      names5: o.names5 ?? 1,
      abby: o.abby ?? 1,
      books7: o.books7 ?? 1,
      hands8: o.hands8 ?? 1,
      burnt8: o.burnt8 ?? 0,
      papers9: o.papers9 ?? 0,
      freed9: o.freed9 ?? 6,
      hint_over: 1,
      hint_bare: 1,
      ...(c9 ? { hint_kneel: 1, hint_bleed: 1, hint_stir: 1, hint_fists: 1, hint_cover: 1, hint_mud: 1, h8_collar: 1 } : {}),
    };
    this.dead.clear();
    this.headshots = 0;
    G.stats = newStats();
    G.use.taken.clear();
    this.stage = 'room10';
    this.reset();
    G.inv.load(c9 ? c9.inv : KIT());
    for (const w of ['knife', 'revolver', 'shotgun']) if (!G.inv.has(w)) G.inv.add(w, 1);
    for (const u of ['awake', 'aware', 'resist', 'disrupt', 'liberate']) if (!G.inv.s.up.includes(u)) G.inv.s.up.push(u);
    if (G.inv.count('ball') < 14) G.inv.add('ball', 14 - G.inv.count('ball'));
    if (G.inv.count('shell') < 8) G.inv.add('shell', 8 - G.inv.count('shell'));
    if (G.inv.count('salve') < 2) G.inv.add('salve', 2 - G.inv.count('salve'));
    const p = G.player,
      s = G.world.ref.start;
    p.hp = 100;
    p.stam = 100;
    p.bleeding = false;
    p.reset(s.x, s.z, Math.PI);
    this.build('room10');
    this.preludes('room10');
    G.stage.fogNow();
    G.cine.play(scenes.cot(this), () => {
      this.enter('room10', false);
      this.checkpoint();
      this.learn('healers');
    });
  }
  async newGame() {
    this.start(null);
  }
  protected reset() {
    super.resetBase();
    const R = G.world.ref,
      F = this.flags,
      n = F.st10 || 0;
    G.stage.setHour('night');
    G.world.daylight(false);
    G.stage.rain.u.amount.value = 0;
    this.unboss();
    this.who10 = {};
    this.dim10 = this.dimK = 0;
    this.eased10 = F.dosed10 ? 0.55 : 0;
    this.roll10 = this.row10 = this.walk10 = this.fade10 = 0;
    this.ride = null;
    this.wave = -1;
    this.waveT = 0;
    this.room = F.room10 || 0;
    this.wrongN = 0;
    this.pushN = 0;
    this.bar = 0;
    this.hold = 0;
    this.noFalls();
    G.player.disarm = false;
    if (R.works10) {
      this.works0 ??= { y: R.works10.g.position.y };
      R.works10.g.position.y = this.works0.y;
      R.works10.g.rotation.set(0, 0, 0);
      R.works10.stack.rotation.z = 0;
      for (const f of R.blaze10) if (f?.g) f.g.visible = true;
    }
    R.skiff10.g.position.set(R.skiff10.x, R.skiff10.y, R.skiff10.z);
    R.skiff10.g.rotation.y = 0;
    R.hold10.visible = !F.loose10;
    const past = this.idx() > this.idx('run10');
    if (past) {
      this.roll10 = 20;
      this.going(0);
    }
    G.world.setDoor(R.door_work10, !!F.loose10 || (F.wv10 || 0) >= 2, true);
    G.world.setDoor(R.door_glass10, past || n > 1, true);
    R.grate10.set(past || n > 2 ? 1 : (F.turn10 || 0) / 5);
    R.web10.visible = !(past || n >= 4);
  }
  private unboss() {
    G.boss?.dispose();
    (G as any).boss = null;
  }
  leave() {
    this.noFalls();
    this.who10 = {};
    G.player.disarm = false;
  }
  wipe() {
    super.wipe();
    this.noFalls();
    this.who10 = {};
  }
  async retry() {
    const F = this.flags,
      l = this.last;
    if (l) {
      if (this.stage === l.stage && this.stage === 'run10') {
        l.flags.tries10 = (F.tries10 || 0) + 1;
        for (const k of ['st10', 'hb10', 'turn10', 'h10_arm', 'h10_grab', 'h10_open']) if (F[k] !== undefined) l.flags[k] = F[k];
        if (F.st10 === 1) l.flags.bar10 = Math.min(0.7, this.bar);
        l.p.hp = 100;
      }
      if (l.stage === 'room10') {
        // he comes to beside the boy, not out in the open with a jar in his hand
        l.flags.tries10 = (F.tries10 || 0) + 1;
        Object.assign(l.p, { x: WORK.x + 1.6, z: WORK.z + 8.2, hp: 100 });
      }
      if (!l.inv.slots.some((s) => s.id === 'salve')) l.inv.slots.push({ id: 'salve', n: 1 });
    }
    await super.retry();
  }
  // ---------------------------------------------------------------- people
  need(n: string, x: number, z: number, key = n) {
    let w = this.who10[key];
    if (!w) {
      w = this.who10[key] = new Npc(n as CastName, x, z, 0);
      G.npcs.push(w);
    }
    return w;
  }
  drop(n: string) {
    const w = this.who10[n];
    if (!w) return;
    delete this.who10[n];
    const i = G.npcs.indexOf(w);
    if (i >= 0) G.npcs.splice(i, 1);
    w.dispose();
  }
  private calm(n: Npc) {
    n.ch.ownMats?.();
    const m = (n.ch as any).mats?.skin;
    if (m?.emissive) m.emissiveIntensity = 0;
  }
  /** on his back on the doctor's good linen */
  boy10() {
    const c = G.world.ref.cot10,
      s = this.need('samuel', c.x, c.head.z + 1.12);
    put(s, c.x, c.head.z + 1.12, 0, 'stand_k');
    s.pos.y = s.ch.g.position.y = c.y + 0.1;
    s.ch.g.rotation.order = 'YXZ';
    s.ch.g.rotation.x = -Q;
    s.ch.morph('blink', 1);
    return s;
  }
  private up(s: Npc) {
    s.ch.morph('blink', 0);
    s.ch.g.rotation.x = 0;
  }
  /** on the end of his own bed */
  sit10() {
    const b = G.world.ref.rooms10.last,
      s = this.need('samuel', b.bed.x + 0.5, b.bed.z + 0.3);
    this.up(s);
    put(s, b.bed.x + 0.5, b.bed.z + 0.3, Q, 'sit');
    s.pos.y = s.ch.g.position.y = b.y + 0.1;
    return s;
  }
  /** out of the door, with hold of him */
  hand10() {
    const F = FIELD10,
      s = this.need('samuel', F.x0 + 1.2, F.z + 0.7);
    this.up(s);
    this.stage = 'house10';
    G.player.reset(F.x0 + 1.4, F.z - 0.4, Q);
    s.put(F.x0 + 1.2, F.z + 0.6, Q);
    s.idle = 'stand_k';
    s.follow();
  }
  /** everybody it had, gone quiet at once */
  quietAll() {
    for (const q of STANDING) this.drop('f_' + q.id);
    sound.loop('field', 'L_sense', 0);
  }
  /** back in the workroom, on his knees by the cot */
  wake10() {
    const F = this.flags;
    F.in10 = 0;
    F.dosed10 = 1;
    G.player.disarm = false;
    G.player.pos.set(WORK.x + 1.1, WORK.y, WORK.z + 9.8);
    this.eased10 = 0.55;
  }
  cutLoose() {
    this.flags.loose10 = 1;
    G.world.ref.hold10.visible = false;
    this.eased10 = 1;
  }
  /** on his own two feet, and everybody ready to run */
  stand10() {
    const { x: X, z: Z } = WORK,
      p = G.player;
    this.up(this.need('samuel', X, Z));
    G.world.setDoor(G.world.ref.door_work10, true, true);
    p.reset(X + 0.2, Z - 3.6, Math.PI);
    this.party(X, Z - 2.0, Math.PI);
  }
  private party(x: number, z: number, yaw: number) {
    const D = [
      [-0.5, 0],
      [0.6, 0.5],
      [1.7, 0.2],
      [-1.6, 0.9],
    ];
    PARTY.forEach((n, i) => {
      const w = this.need(n, x + D[i][0], z + D[i][1]);
      this.up(w);
      w.hidden = false;
      w.ch.g.visible = true;
      w.put(x + D[i][0], z + D[i][1], yaw);
      w.idle = n === 'samuel' ? 'stand_k' : n === 'ruth' ? 'hold_k' : 'stand';
      w.follow();
    });
  }
  private come() {
    for (const n of PARTY) {
      const w = this.who10[n];
      if (!w) continue;
      w.stop();
      w.faceP = true;
      w.follow();
    }
  }
  clearFoes() {
    for (const e of G.enemies) e.dispose();
    G.enemies.length = 0;
    G.pursuit.reset();
  }
  // ---------------------------------------------------------------- everything that can be touched
  protected build(at: Stage) {
    const R = G.world.ref,
      U = G.use,
      F = this.flags,
      p = G.player,
      item = U.item.bind(U);
    for (const j of JARS)
      U.add({
        id: 'jar_' + j.id,
        ...R[j.at],
        r: 2.1,
        prio: 2,
        label: j.label,
        when: () => this.stage === 'room10' && !F['j_' + j.id],
        act: () =>
          p.use(
            'interact',
            0.6,
            () => {
              F['j_' + j.id] = 1;
              sound.play('pick', { v: 0.8 });
              G.inv.add('jar10_' + j.id, 1);
              bus.emit('got', { item: 'jar10_' + j.id, n: 1 });
              this.say('Isaiah', j.got, 2.8);
              this.roomGoal();
              this.checkpointSoon();
            },
            R[j.at],
          ),
      } as any);
    U.add({
      id: 'give10',
      x: R.cot10.x,
      y: R.cot10.y,
      z: R.cot10.z,
      r: 2.6,
      prio: 2.4,
      label: () => (this.jars() < 3 ? 'Look at Samuel' : 'Give Sarah the jars'),
      when: () => this.stage === 'room10' && G.mode === 'play',
      act: () => {
        if (this.jars() < 3) return this.say('Sarah', ['Spirits, iron, saltpeter. He\u2019s breathing. Go on.', 'He\u2019s still with us. Two more.', 'That\u2019s two. One more.'][this.jars()], 2.4);
        if (this.foes() || !this.waved()) return this.say('Sarah', 'Not with them in the room. I need both hands.', 2.2);
        for (const j of JARS) G.inv.take('jar10_' + j.id, 1);
        G.cine.play(scenes.dose(this), () => {
          F.dosed10 = 1;
          this.to('house10');
        });
      },
    } as any);
    U.add({
      id: 'desk10',
      ...R.desk10,
      r: 2.0,
      label: 'Read what is on the desk',
      when: () => this.stage === 'room10' && !F.l_desk && !this.foes(),
      act: () => {
        F.l_desk = 1;
        this.doc('desk10');
        this.say('Isaiah', 'He\u2019s put down what the boy had for supper. He\u2019s put down that he cried.', 3.6);
        this.checkpointSoon();
      },
    });
    // ---- the house
    HOUSE.forEach((h, i) => {
      const r = R.rooms10[h.id];
      r.doors.forEach((d: any, k: number) =>
        U.add({
          id: `dr10_${i}_${k}`,
          x: d.x,
          y: r.y + 1.1,
          z: d.z,
          r: h.id === 'giant' ? 2.3 : 1.5,
          prio: 1.6,
          label: `Open the door marked ${h.word[k]}`,
          when: () => this.stage === 'house10' && this.room === i && G.mode === 'play',
          act: () => this.choose(i, k, d),
        } as any),
      );
      for (const [at, label, says] of h.look) {
        const q = at === 'bed' ? { x: r.bed.x + (h.id === 'giant' ? 1.7 : 0.9), z: r.bed.z } : { x: r.table.x - (h.id === 'giant' ? 1.4 : 0.6), z: r.table.z };
        U.add({
          id: `lk10_${i}_${at}`,
          x: q.x,
          y: r.y + 0.8,
          z: q.z,
          r: 1.5,
          label,
          when: () => this.stage === 'house10' && this.room === i && !F[`l_${h.id}_${at}`],
          act: () => {
            F[`l_${h.id}_${at}`] = 1;
            this.say('Isaiah', says, 3.2);
          },
        });
      }
    });
    // ---- the field
    STANDING.forEach((q, i) => {
      const a = this.spot(i);
      U.add({
        id: 'by10_' + q.id,
        x: a.x,
        y: G.world.floorAt(a.x, a.z) + 1.2,
        z: a.z,
        r: 2.3,
        prio: 2,
        hold: 0.6,
        label: `Say goodbye to ${q.nm}`,
        when: () => this.stage === 'hand10' && !(F.by10 || []).includes(q.id) && G.mode === 'play',
        act: () => this.goodbye(i),
      } as any);
    });
    U.add({
      id: 'wall10',
      x: R.wall10.x - 1.6,
      y: 1.5,
      z: R.wall10.z,
      r: 2.9,
      prio: 3,
      hold: 1.5,
      label: () => (this.left() ? 'Look at it' : 'Hold it back, with Samuel'),
      when: () => this.stage === 'hand10' && G.mode === 'play',
      act: () => this.push(),
      tick: () => {
        if (this.left()) return;
        G.cam.shake(0.05);
        sound.play('heart', { v: 0.9, gap: 0.3 });
        sound.play('choir', { v: 0.5, r: 0.6, gap: 1.6 });
      },
    } as any);
    // ---- the way out
    U.add({
      id: 'winch10',
      x: R.wheel10.x,
      y: R.wheel10.y,
      z: R.wheel10.z,
      r: 2.4,
      prio: 3,
      hold: 1.05,
      label: 'Turn the wheel',
      when: () => this.stage === 'run10' && this.hold === 2 && (F.turn10 || 0) < 5,
      act: () => this.winch(),
      tick: () => {
        sound.play('ratchet', { x: R.wheel10.x, y: 2, z: R.wheel10.z, v: 0.9, gap: 0.45 });
        R.wheel10.g.rotation.z -= 0.022;
        R.grate10.set(clamp(((F.turn10 || 0) + 0.5) / 5));
      },
    } as any);
    // ---- the bank
    const T0: [string, string, string, string][] = [
      ['ruth', 'Talk to Ruth', 'Ruth Bell', 'My mother used to say the river was cold. She was wrong, you know. She\u2019d only ever put her hand in it.'],
      ['solomon', 'Talk to Solomon', 'Solomon', 'I counted the bolts on that last door. Sixteen. I expect that\u2019s the last one I\u2019ll do.'],
      ['sarah', 'Talk to Sarah', 'Sarah', 'I said to the front door, and I said in daylight. I\u2019ll take this.'],
    ];
    for (const [n, label, who, says] of T0)
      U.add({
        id: 'tk10_' + n,
        x: 0,
        y: 1.2,
        z: 0,
        r: 2.2,
        label,
        when: () => {
          const w = this.who10[n],
            u = U.list.find((q) => q.id === 'tk10_' + n);
          if (w && u) ((u.x = w.pos.x), (u.y = w.pos.y + 1.2), (u.z = w.pos.z));
          return this.stage === 'river10' && !!w && !F['tk_' + n] && G.mode === 'play';
        },
        act: () => {
          F['tk_' + n] = 1;
          this.say(who, says, 4.2);
          if (n === 'sarah') later(() => this.stage === 'river10' && G.mode === 'play' && this.say('Isaiah', 'It\u2019s near enough daylight.', 1.8), 4600);
        },
      });
    U.add({
      id: 'boat10',
      x: STAGE10.x,
      y: 1,
      z: STAGE10.z - 0.4,
      r: 2.4,
      prio: 2,
      label: 'Get in the boat',
      when: () => this.stage === 'river10' && G.mode === 'play',
      act: () => G.cine.play(scenes.cross(this), () => this.finish(), false),
    });
    // ---- what is lying about
    if (at !== 'river10') {
      const y = null as any;
      item('10_ball1', 'ball', 8, WORK.x + 9.0, y, WORK.z + 3.6);
      item('10_shell1', 'shell', 5, WORK.x - 8.8, y, WORK.z + 8.8);
      item('10_salve1', 'salve', 1, WORK.x + 5.4, y, WORK.z + 6.6);
      item('10_cloth1', 'cloth', 1, WORK.x - 5.2, y, WORK.z - 10.4);
      item('10_ball2', 'ball', 6, GLASS.x - 3.2, y, GLASS.z + 8.6);
      item('10_salve2', 'salve', 1, GLASS.x + 3.4, y, GLASS.z + 3.2);
      item('10_shell2', 'shell', 6, PIT.x + 4.4, y, PIT.z + 8.4);
      item('10_salve3', 'salve', 1, PIT.x - 9.6, y, PIT.z + 0.4);
      item('10_shell3', 'shell', 6, VAULT.x + 8.6, y, VAULT.z + 7.6);
      item('10_ball3', 'ball', 8, VAULT.x - 8.8, y, VAULT.z + 3.4);
      item('10_salve4', 'salve', 2, VAULT.x + 9.4, y, VAULT.z - 5.8);
    }
    this.triggers(at);
    this.people(at);
  }
  // ---------------------------------------------------------------- the workroom
  private jars() {
    return JARS.filter((j) => this.flags['j_' + j.id]).length;
  }
  private foes() {
    return G.enemies.filter((e) => e.alive).length;
  }
  private waves() {
    return settings.difficulty === 'story' ? 2 : settings.difficulty === 'harrowing' ? 4 : 3;
  }
  private waved() {
    return (this.flags.wv10 || 0) >= this.waves();
  }
  private roomGoal() {
    if (this.stage !== 'room10') return;
    const F = this.flags,
      l = JARS.filter((j) => !F['j_' + j.id]);
    if (l.length) {
      const w = { spirits: 'spirits', iron: 'tincture of iron', salt: 'saltpeter' },
        n = l.map((j) => w[j.id]);
      this.goal(`Find the ${n.length > 1 ? n.slice(0, -1).join(', ') + ' and the ' + n[n.length - 1] : n[0]}.`, G.world.ref[l[0].at]);
    } else if (!this.waved()) this.goal('Hold the room until they stop coming.');
    else this.goal('Take the jars to Sarah.', { x: WORK.x, z: WORK.z + 7.6 });
  }
  private siege(dt: number) {
    const F = this.flags,
      n = F.wv10 || 0;
    if (this.wave < 0) {
      this.waveT -= dt;
      if (this.waveT > 0 || n >= this.waves()) return;
      this.wave = n;
      this.send(n);
      return;
    }
    if (this.foes()) return;
    // (nobody is left of that lot)
    this.waveT += dt;
    if (this.waveT < 1.2) return;
    F.wv10 = this.wave + 1;
    this.wave = -1;
    this.waveT = 3.4;
    if (this.waved()) {
      this.say('Ruth Bell', 'I don\u2019t hear the hoist.', 1.8);
      later(() => this.stage === 'room10' && this.say('Solomon', 'That\u2019s because I cut the rope.', 2), 2100);
    }
    this.roomGoal();
    this.checkpointSoon();
  }
  private send(n: number) {
    const R = G.world.ref,
      h = R.hoist10,
      hard = settings.difficulty === 'harrowing',
      easy = settings.difficulty === 'story',
      dz = WORK.z - WORK.hz;
    this.waveT = 0;
    for (const k of [...this.dead]) if (k.startsWith(`w${n}_`)) this.dead.delete(k);
    if (n % 2 === 0) {
      sound.play('ratchet', { x: h.x, y: 4, z: h.z, v: 1 });
      sound.play('bell', { x: h.x, y: 4, z: h.z, v: 0.8, r: 1.3 });
      if (n) this.say('Ruth Bell', 'Hoist!', 0.8);
      this.steward(`w${n}_a`, h.x, h.z + 0.5);
      this.steward(`w${n}_b`, h.x - 1.2, h.z - 0.4, true);
      if (n || hard) this.enforcer(`w${n}_c`, h.x - 0.2, h.z - 1.0, hard ? 2 : 1);
      if (n && !easy) this.steward(`w${n}_d`, h.x - 1.4, h.z + 0.8);
    } else {
      // the other way in
      sound.play('crash', { x: 0, y: 1, z: dz, v: 1 });
      G.cam.shake(0.5);
      G.stage.fx.splinters?.(0, WORK.y + 1.2, dz + 0.3, 24);
      G.world.setDoor(R.door_work10, true, true);
      this.say('Solomon', 'Door!', 0.7);
      this.enforcer(`w${n}_a`, 0.2, dz - 1.6, 1);
      this.steward(`w${n}_b`, -0.7, dz - 2.8, true);
      if (!easy) this.steward(`w${n}_c`, 0.8, dz - 3.4);
      if (hard) this.enforcer(`w${n}_d`, 0, dz - 4.8, 1);
    }
  }
  private steward(id: string, x: number, z: number, club = false) {
    return this.foe('overseer', { id, x, z, yaw: Math.PI, cast: 'steward', club } as any, true);
  }
  private enforcer(id: string, x: number, z: number, collar = 1) {
    if (this.dead.has(id) || G.enemies.some((e) => e.id === id)) return null;
    const e = new Enforcer({ id, x, z, collar, yaw: 0 } as any);
    e.nm = 'him';
    G.enemies.push(e);
    e.know = { x: G.player.pos.x, z: G.player.pos.z, t: G.time };
    e.aware = 1.1;
    e.setAlert('hunting');
    return e;
  }
  /** what Ruth and Solomon are doing about it */
  private allies(dt: number) {
    const V = new T.Vector3(),
      O = new T.Vector3(),
      m = G.boss as any as Mother | null;
    for (const [n, every, dmg] of [
      ['ruth', 4.4, 34],
      ['solomon', 5.6, 22],
    ] as [string, number, number][]) {
      const w = this.who10[n];
      if (!w || w.mode !== 'act' || (n === 'ruth' && this.hold === 1)) continue;
      this.shotT[n] -= dt;
      let t: any = null,
        c: T.Vector3 | null = null;
      if (this.stage === 'room10') {
        t = G.enemies.filter((e) => e.alive && !(e as any).kneeling && dist2(e.pos.x, e.pos.z, w.pos.x, w.pos.z) < 15).sort((a, b) => dist2(a.pos.x, a.pos.z, w.pos.x, w.pos.z) - dist2(b.pos.x, b.pos.z, w.pos.x, w.pos.z))[0];
        if (t) c = t.chest(V);
      } else if (m?.active) c = m.aim10(V);
      if (!c) continue;
      w.yaw = yawOf(c.x - w.pos.x, c.z - w.pos.z);
      if (this.shotT[n] > 0) continue;
      this.shotT[n] = every * rnd.range(0.85, 1.2);
      const h = w.ch.bonePos('hand_R', O),
        l = c.distanceTo(h) || 1,
        [x, y, z] = [(c.x - h.x) / l, (c.y - h.y) / l, (c.z - h.z) / l];
      G.stage.fx.muzzle(h.x + x * 0.6, h.y + 0.1, h.z + z * 0.6, x, y, z, 1.2);
      sound.play(n === 'ruth' ? 'shotgun' : 'revolver', { x: h.x, y: h.y, z: h.z, v: 0.75, wet: 0.4 });
      w.play(n === 'ruth' ? 'long_fire' : 'pistolfire', false, { next: n === 'ruth' ? 'long_aim' : 'pistol' });
      if (t) t.hit({ dmg, part: 'body', x: c.x, y: c.y, z: c.z, dx: x, dy: y, dz: z, stagger: 40, kind: 'shot', heavy: false, weapon: 'shotgun' } as any);
      else m!.aid(dmg);
    }
  }
  // ---------------------------------------------------------------- in his head
  private within(k: number) {
    const R = G.world.ref.rooms10[HOUSE[k].id],
      p = G.player;
    this.flags.in10 = 1;
    this.flags.room10 = this.room = k;
    this.askT = 1.4;
    this.wrongN = 0;
    p.disarm = true;
    p.reset(R.start.x, R.start.z, R.start.yaw);
    G.cam.yaw = R.start.yaw;
    G.cam.snap();
    G.stage.fogNow();
    this.goal('Find the door that only his father would know.');
  }
  private choose(i: number, k: number, d: any) {
    const h = HOUSE[i];
    if (G.mode !== 'play' || this.shut10) return;
    this.shut10 = 1;
    sound.play('door_open', { x: d.x, y: 1, z: d.z, v: 0.9, r: k === h.r ? 1 : 0.6 });
    bus.emit('fade', { to: 0, d: 0.45 });
    const right = k === h.r;
    if (!right) {
      this.wrongN++;
      sound.play('hollow', { v: 0.5, r: 0.5 });
      this.say('It', h.no[k], 3);
      G.player.hp = Math.max(30, G.player.hp - (settings.difficulty === 'story' ? 0 : 8));
    }
    later(() => {
      this.shut10 = 0;
      if (this.stage !== 'house10') return;
      if (!right) {
        const w = this.wrongN;
        this.within(i);
        this.wrongN = w;
        bus.emit('fade', { to: 1, d: 0.6 });
        later(() => this.stage === 'house10' && this.say('Samuel', w > 1 ? HOUSE[i].ask[1] : 'No. That\u2019s what it says.', 2.6), 2600);
        return;
      }
      if (i < 2) {
        this.within(i + 1);
        this.checkpoint();
        bus.emit('fade', { to: 1, d: 0.7 });
        if (i === 0) later(() => this.stage === 'house10' && this.say('Isaiah', 'Lord. Was it this big?', 1.8), 900);
        else later(() => this.stage === 'house10' && this.say('Isaiah', 'One bed after another. This is one night. This is him lying awake.', 3.4), 900);
      } else G.cine.play(scenes.stay(this), () => this.to('hand10'));
    }, 900);
  }
  private shut10 = 0;
  private asking(dt: number) {
    if ((this.askT -= dt) > 0) return;
    const h = HOUSE[this.room];
    this.askT = 15;
    this.say('Samuel', h.ask[this.wrongN ? 1 : 0], 3);
  }
  // ---------------------------------------------------------------- the field
  private spot(i: number) {
    const F = FIELD10;
    return { x: F.x0 + 6 + i * 3.9, z: F.z + (i % 2 ? 1 : -1) * 2.3, yaw: i % 2 ? Math.PI : 0 };
  }
  left() {
    return STANDING.length - (this.flags.by10 || []).length;
  }
  field() {
    STANDING.forEach((q, i) => {
      if ((this.flags.by10 || []).includes(q.id)) return;
      const a = this.spot(i),
        w = this.need(q.cast, a.x, a.z, 'f_' + q.id);
      put(w, a.x, a.z, a.yaw, 'stand');
      if (q.cast.startsWith('hollow')) this.calm(w);
      if (q.id === 'sukey') w.play('stand_k', true);
    });
  }
  private fieldGoal() {
    const n = this.left();
    if (n) {
      const i = STANDING.findIndex((q) => !(this.flags.by10 || []).includes(q.id));
      this.goal(n === 1 ? 'Say goodbye to the last of them.' : `Say goodbye to them. ${n} are still standing up.`, this.spot(i));
    } else this.goal('There is only it left. Hold it back together.', { x: G.world.ref.wall10.x - 1, z: FIELD10.z });
  }
  private goodbye(i: number) {
    const F = this.flags,
      q = STANDING[i],
      w = this.who10['f_' + q.id];
    if ((F.by10 ||= []).includes(q.id)) return;
    F.by10.push(q.id);
    this.say(q.nm, q.says, 4);
    w?.talk(3.4);
    const a = this.spot(i),
      y = G.world.floorAt(a.x, a.z);
    later(() => {
      if (G.ch !== (this as any) || this.stage !== 'hand10') return;
      sound.play('choir', { x: a.x, y: 1.4, z: a.z, v: 0.8, r: 1.1 + 0.05 * i });
      for (let k = 0; k < 5; k++) G.stage.fx.embers(a.x, y + 0.3 + k * 0.34, a.z, 0.3, 9);
      this.drop('f_' + q.id);
      if (!this.left()) later(() => this.stage === 'hand10' && this.say('Samuel', 'It\u2019s only it, now.', 1.8), 1200);
    }, 3900);
    this.fieldGoal();
    this.checkpointSoon();
  }
  private push() {
    if (this.left()) return this.say('Samuel', 'Not yet. Not while they\u2019re still standing up.', 2.4);
    this.pushN++;
    G.cam.shake(0.8);
    sound.play('hollow_scream', { x: G.world.ref.wall10.x, y: 2, z: FIELD10.z, v: 0.9, r: 0.45 });
    if (this.pushN < 3) {
      this.say('It', ['I kept them warm. Nobody else kept them.', 'You\u2019ll be cold. You\u2019ll all be so cold.'][this.pushN - 1], 3);
      return;
    }
    G.cine.play(scenes.apart(this), () => this.to('run10'));
  }
  // ---------------------------------------------------------------- getting out
  private mercyFor() {
    return Math.max(0.4, 0.92 - 0.1 * (this.flags.tries10 || 0));
  }
  /** one of the three places it has to be stopped. `k`: which */
  private standoff(k: number) {
    const R = G.world.ref,
      F = this.flags,
      p = G.player,
      a = R.stand10[k - 1],
      s = this.who10.samuel || this.need('samuel', a.x, a.z),
      w = this.who10.sarah || this.need('sarah', a.x, a.z),
      r = this.who10.ruth || this.need('ruth', a.x, a.z),
      o = this.who10.solomon || this.need('solomon', a.x, a.z),
      easy = settings.difficulty === 'story',
      hard = settings.difficulty === 'harrowing';
    F.st10 = k;
    this.hold = k;
    // Ruth does not start again from nothing because he fell over
    this.bar = k === 1 ? F.bar10 || 0 : 0;
    this.unboss();
    const m = new Mother(R.anchors10[k - 1], k === 3 ? R.heart10 : null, k === 3 ? 3 : k);
    (G as any).boss = m;
    m.boy = () => (this.stage === 'run10' && s.mode === 'act' ? { x: s.pos.x, y: s.pos.y, z: s.pos.z } : null);
    m.most = k === 3 ? 2 : 1;
    if (k === 3 && F.hb10) m.body = F.hb10;
    m.active = true;
    m.cd = 1.6;
    G.mercy = this.mercyFor();
    p.hp = Math.max(p.hp, easy ? 100 : hard ? 65 : 80);
    if (p.weapon?.id !== 'hammer' && (p.weapon as any)?.id === 'fists') p.equip?.('hammer');
    this.boyT = 0;
    // everybody gets to where they are going to be
    const at = (n: Npc, x: number, z: number, yaw: number, clip: string) => {
      n.faceP = false;
      if (dist2(n.pos.x, n.pos.z, x, z) < 0.7 || dist2(n.pos.x, n.pos.z, x, z) > 26) return put(n, x, z, yaw, clip);
      n.stop();
      n.walk(x, z, true, () => this.hold === k && put(n, x, z, yaw, clip));
    };
    const N = Math.PI;
    if (k === 1) {
      at(s, a.x, a.z, 0, 'stand_k');
      at(w, a.x + 1.0, a.z + 0.1, 0.2, 'stand');
      at(r, -0.9, GLASS.z - GLASS.hz + 0.75, N, 'kneelfix');
      at(o, -2.2, a.z + 1.4, 0, 'pistol');
      this.goal('Keep it off Samuel while Ruth gets the door open.', a);
      this.say('Ruth Bell', 'It\u2019s barred this side with a bar as long as I am. Give me a minute.', 3.4);
    }
    if (k === 2) {
      at(s, a.x, a.z, 0, 'stand_k');
      at(w, a.x - 1.0, a.z + 0.1, 0.2, 'stand');
      at(r, a.x + 1.4, a.z + 1.6, 0.4, 'long_aim');
      at(o, R.wheel10.x - 1.2, R.wheel10.z + 1.4, 0, 'pistol');
      this.turnGoal();
      this.say('Solomon', 'That wheel lifts it. I\u2019ll keep the pawl in. You turn.', 3);
    }
    if (k === 3) {
      at(s, a.x, a.z, N - 0.5, 'stand_k');
      at(w, a.x + 0.6, a.z + 0.8, N - 0.5, 'stand');
      at(r, a.x + 1.9, a.z - 0.6, N - 0.3, 'long_aim');
      at(o, 6.2, a.z - 0.4, N + 0.4, 'pistol');
      this.goal('Cut its arms, and it has to open. Then hit what is inside.', R.heart10);
    }
    this.cue = k === 3 ? 'boss' : 'combat_high';
    if (k === 1)
      this.once('h10_arm', () =>
        later(() => bus.emit('tip', `Get out of the ring before the arm comes down. While it is stuck in the floor, cut it with ${this.key('heavy', 'heavy')} blows.`), 1500),
      );
    this.checkpointSoon();
  }
  private does(k: string) {
    if (this.stage !== 'run10') return;
    const F = this.flags;
    if (k === 'grab') {
      this.say('Samuel', rnd.pick(['Daddy!', 'Daddy, it\u2019s got me!', 'It wants me back!']), 1.2);
      this.once('h10_grab', () => bus.emit('tip', 'It is reaching for Samuel. Get to that arm and cut it before it closes on him.'));
    }
    if (k === 'sweep') this.once('h10_sweep', () => bus.emit('tip', `When it draws back low, it is going to sweep the floor. ${this.key('dodge', 'Dodge')} over it.`));
    if (k === 'cut') {
      if (this.hold === 1 && rnd.next() < 0.4) this.say('Sarah', rnd.pick(['Behind you!', 'There\u2019s another one!', 'By the glass!']), 1.1);
    }
    if (k === 'open') {
      this.once('h10_open', () => bus.emit('tip', 'It is open. Hit the light inside it.'));
      const m = G.boss as any as Mother;
      // the last of the jar
      if (!F['jar_' + m.body]) {
        F['jar_' + m.body] = 1;
        const w = this.who10.sarah,
          h = G.world.ref.heart10;
        if (w) {
          w.play('push', false, { next: 'stand' });
          this.say('Sarah', ['', 'Swallow that!', 'And that\u2019s for the spoon!', 'Open wide!'][m.body] || 'Now!', 1.4);
          later(() => {
            if (this.hold !== 3) return;
            sound.play('crash', { x: h.x, y: 1, z: h.z, v: 0.9, r: 1.6 });
            G.stage.fx.sparks(h.x, h.y, h.z + 0.6, 40, 0, 0.6, 1, 2);
            (G.boss as any)?.dosed?.(2.6);
          }, 700);
        }
      }
    }
    if (k === 'less') {
      F.hb10 = (G.boss as any)?.body;
      this.say('It', rnd.pick(['Please.', 'I can be good. I can be warm.', 'Who will remember them, if I go?']), 2.4);
      G.stage.fx.dust(0, VAULT.y + 6, VAULT.z, 50, 0.8, 2);
    }
    if (k === 'had') this.say('Sarah', 'Let go of him! Let GO!', 1.4);
    if (k === 'spent') {
      F.st10 = 3.5;
      this.hold = 0;
      this.cue = 'none';
      this.goal('');
      later(() => this.stage === 'run10' && this.last10(), 1200);
    }
  }
  private last10() {
    G.mode = 'play';
    this.noFalls();
    G.cine.play(scenes.small(this), () =>
      bus.emit('ask', {
        q: 'There is not much of it left, and it is frightened.',
        o: [
          ['End it quickly', 'One blow, as hard as he can. He has never let a thing suffer that he could help.', () => this.mercy(0)],
          ['Stay until it goes out', 'The roof is coming down. But Samuel sat up with it every night, and he would like to see it to sleep.', () => this.mercy(1)],
        ],
      }),
    );
  }
  private mercy(k: number) {
    this.flags.mercy10 = k;
    G.cine.play(scenes.mercy(this, k), () => {
      this.flags.st10 = 4;
      this.goal('Out. North, down the culvert.', { x: 0, z: DRAIN.z1 });
      this.checkpointSoon();
    });
  }
  /** it, whole, and shut up tight round what it has left */
  show10() {
    this.whole();
  }
  shrink10() {
    const m = this.whole();
    m.still();
    m.shrink(1);
  }
  private whole() {
    if (!G.boss) {
      const R = G.world.ref;
      (G as any).boss = new Mother(R.anchors10[2], R.heart10, 3);
      (G.boss as any).body = 0;
    }
    return G.boss as any as Mother;
  }
  out10() {
    this.fade10 = 0;
    this.whole().end();
    G.world.ref.web10.visible = false;
  }
  free10() {
    this.come();
    this.unboss();
    this.party(0, DRAIN.z0 + 1.4, Math.PI);
  }
  private barred(dt: number) {
    const m = G.boss as any as Mother;
    if (this.hold !== 1 || !m) return;
    const got = m.limbs.some((l) => l.s === 'grab');
    if (this.who10.ruth?.mode !== 'act') return;
    if (!got) this.bar += dt / (settings.difficulty === 'story' ? 24 : 34);
    if (this.bar > 0.5) m.most = settings.difficulty === 'story' ? 1 : 2;
    if (this.bar > 0.34) this.once('b10_1', () => this.say('Ruth Bell', 'One end\u2019s up!', 1.2));
    if (this.bar > 0.72) this.once('b10_2', () => this.say('Ruth Bell', 'Nearly. Nearly!', 1.2));
    if (Math.random() < dt * 1.6) sound.play('wood', { x: 0, y: 1, z: GLASS.z - GLASS.hz, v: 0.7, r: 0.8 });
    if (this.bar < 1) return;
    this.clear(1.5);
    sound.play('door_open', { x: 0, y: 1, z: GLASS.z - GLASS.hz, v: 1 });
    G.world.setDoor(G.world.ref.door_glass10, true);
    this.say('Ruth Bell', 'It\u2019s open! Go on, go on!', 1.6);
    this.goal('Go through, into the wheel house.', { x: 0, z: PIT.z + PIT.hz - 1 });
  }
  private turnGoal() {
    const n = 5 - (this.flags.turn10 || 0);
    this.goal(n === 5 ? 'Turn the wheel to lift the grate, and keep it off Samuel.' : `Turn the wheel. ${n} more ${n > 1 ? 'turns' : 'turn'}.`, G.world.ref.wheel10);
  }
  private winch() {
    const F = this.flags,
      R = G.world.ref,
      m = G.boss as any as Mother;
    F.turn10 = (F.turn10 || 0) + 1;
    R.grate10.set(F.turn10 / 5);
    sound.play('chain', { x: R.grate10.x, y: 2, z: R.grate10.z, v: 1 });
    if (F.turn10 >= 3 && m) m.most = settings.difficulty === 'story' ? 1 : 2;
    if (F.turn10 < 5) return this.turnGoal();
    this.clear(2.5);
    this.say('Solomon', 'That\u2019s her up! Under it, under it!', 1.8);
    this.goal('Get them under the grate.', { x: R.grate10.x, z: R.grate10.z - 2 });
  }
  /** that place is held. They all run for the next */
  private clear(n: number) {
    const m = G.boss as any as Mother;
    m?.still();
    this.flags.st10 = n;
    this.hold = 0;
    this.cue = null;
    this.come();
    later(() => G.ch === (this as any) && !this.hold && G.boss === (m as any) && this.unboss(), 1600);
    this.checkpointSoon();
  }
  // ---------------------------------------------------------------- the roof
  private noFalls() {
    for (const f of this.falls) {
      f.ring.removeFromParent();
      (f.ring.material as any).dispose();
      f.m.removeFromParent();
    }
    this.falls = [];
  }
  private roof(dt: number) {
    const p = G.player,
      inn = p.pos.z > DRAIN.z0 + 1;
    this.fallT -= dt;
    if (this.fallT <= 0 && inn && this.flags.st10 !== undefined && G.mode === 'play') {
      const s = settings.difficulty;
      this.fallT = rnd.range(2.6, 4.6) * (s === 'story' ? 1.7 : s === 'harrowing' ? 0.75 : 1) * (this.hold ? 1.6 : 1);
      const a = rnd.range(0, 6.28),
        d = rnd.range(0, 2.4),
        x = p.pos.x + p.vel.x * 0.7 + Math.sin(a) * d,
        z = p.pos.z + p.vel.z * 0.7 + Math.cos(a) * d,
        y = G.world.floorAt(x, z);
      if (Math.abs(y - p.pos.y) < 0.7) {
        const ring = new T.Mesh(RING, new T.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, depthWrite: false, fog: false }));
        ring.position.set(x, y + 0.06, z);
        ring.scale.setScalar(1.15);
        ring.renderOrder = 7;
        const m = new T.Mesh(new T.BoxGeometry(0.62, 0.42, 0.5), (G.world.mats as any).brick || new T.MeshStandardMaterial({ color: 0x5b3a30 }));
        m.position.set(x, y + 6, z);
        m.rotation.set(rnd.range(0, 3), rnd.range(0, 3), 0);
        m.visible = false;
        G.scene.add(ring, m);
        this.falls.push({ x, y, z, t: 0, ring, m, hit: false });
        G.stage.fx.dust(x, y + 4.2, z, 10, 0.3, 0.7);
        sound.play('woodfall', { x, y: 4, z, v: 0.4, r: 1.2 });
      }
    }
    for (let i = this.falls.length - 1; i >= 0; i--) {
      const f = this.falls[i],
        M = f.ring.material as T.MeshBasicMaterial;
      f.t += dt;
      if (f.t < 1.15) M.opacity = 0.25 + 0.45 * Math.abs(Math.sin(f.t * 9));
      else if (!f.hit) {
        const k = clamp((f.t - 1.15) / 0.26);
        f.m.visible = true;
        f.m.position.y = f.y + 6 - 5.8 * k * k;
        f.m.rotation.x += dt * 6;
        if (k >= 1) {
          f.hit = true;
          f.ring.visible = false;
          sound.play('slam', { x: f.x, y: 0, z: f.z, v: 0.8, r: 1.1 });
          G.stage.fx.dust(f.x, f.y + 0.1, f.z, 20, 0.3, 0.9);
          const d = dist2(f.x, f.z, p.pos.x, p.pos.z);
          G.cam.shake(clamp(0.6 - d / 14));
          if (d < 1.15 && G.mode === 'play') p.hit(9 * G.mercy, f.x, f.z + 0.01, { through: true });
          for (const e of G.enemies) if (e.alive && dist2(f.x, f.z, e.pos.x, e.pos.z) < 1.2) e.hit({ dmg: 60, part: 'head', x: f.x, y: 1.6, z: f.z, dx: 0, dz: 1, stagger: 90, kind: 'world', heavy: true, weapon: 'roof' } as any);
        }
      } else if (f.t > 6) {
        f.ring.removeFromParent();
        M.dispose();
        f.m.removeFromParent();
        this.falls.splice(i, 1);
      }
    }
  }
  // ---------------------------------------------------------------- the river
  shore10() {
    const y = Math.PI;
    G.stage.setHour('dusk');
    put(this.need('ruth', 0, 0), 2.6, -26.5, y, 'hold_k');
    put(this.need('solomon', 0, 0), 3.6, -28.0, y);
    for (const n of ['samuel', 'sarah']) {
      const w = this.need(n, 0, 0);
      w.put(n === 'samuel' ? -0.4 : -1.4, -23.4, y);
      w.idle = n === 'samuel' ? 'stand_k' : 'stand';
      w.stop();
      w.follow();
    }
    put(this.need('kit', 0, 0), STAGE10.x + 0.2, STAGE10.z - 1.4, 0.2);
    this.stage = 'river10';
    this.shoreGoal();
  }
  private shoreGoal() {
    this.goal('Take them down to the boat.', { x: STAGE10.x, z: STAGE10.z });
  }
  /** everybody who is going, in it */
  aboard10() {
    this.seats = [
      ['kit', 0, 0.05, 0],
      ['sarah', 0.34, 1.35, Math.PI + 0.15],
      ['samuel', -0.32, 1.35, Math.PI - 0.1],
    ];
    for (const [n, , , yaw] of this.seats) {
      const w = this.need(n, 0, 0);
      put(w, w.pos.x, w.pos.z, yaw, 'sit');
    }
    this.drop('ruth');
    this.drop('solomon');
    scenes.sit();
    this.afloat(0);
  }
  private seats: [string, number, number, number][] = [];
  private afloat(dt: number) {
    if (!this.row10) return;
    this.row10 += dt;
    const R = G.world.ref.skiff10,
      g = R.g as T.Object3D,
      t = this.row10,
      d = Math.min(R.z - OVER10.z - 8, 2.0 * t + 0.16 * Math.sin(t * 2.6));
    g.position.set(R.x - 2.3 * smooth(0, 20, d), WATER + 0.02 + 0.03 * Math.sin(t * 1.3), R.z - d);
    g.rotation.set(0.012 * Math.sin(t * 1.9), 0, 0.02 * Math.sin(t * 1.3));
    const y = g.position.y - 0.06;
    for (const [n, x, z] of this.seats) {
      const w = this.who10[n];
      if (w) w.pos.set(g.position.x + x, y, g.position.z + z);
    }
    const p = G.player;
    p.pos.set(g.position.x, y, g.position.z - 1.35);
    p.yaw = 0;
    p.place();
    if (Math.floor(t / 2.4) !== Math.floor((t - dt) / 2.4)) sound.play('step_water', { x: g.position.x, y: 0, z: g.position.z, v: 0.5, r: 0.7 });
    if (this.ride && G.cine.cam) {
      const r = this.ride;
      r.t += dt;
      const k = smooth(0, 1, clamp(r.t / r.d)),
        o = g.position,
        a = r.a.map((v, i) => v + (r.b[i] - v) * k + [o.x, o.y, o.z, o.x, o.y, o.z, 0][i]);
      G.cine.cam = { a, b: a, t: 0, d: 1, ease: false } as any;
    }
  }
  ride10(a: number[], b: number[], d = 9, hide = '') {
    for (const n of ['kit', 'sarah', 'samuel']) if (this.who10[n]) this.who10[n].ch.g.visible = n !== hide;
    this.ride = { a, b, t: 0, d, hide };
    this.afloat(0);
  }
  landed10() {
    this.ride = null;
    this.row10 = 0;
    this.drop('kit');
    G.stage.setHour('morning');
    G.world.daylight(true);
    G.stage.fogNow();
    const X = OVER10.x,
      Z = OVER10.z;
    this.seats = [];
    for (const [n, x, z] of [
      ['sarah', -0.6, -0.6],
      ['samuel', -0.05, -0.1],
    ] as [string, number, number][]) {
      const w = this.need(n, X + x, Z + z);
      put(w, X + x, Z + z, Math.PI, n === 'sarah' ? 'walkf' : 'walk');
      w.ch.g.visible = true;
    }
  }
  private strolling(dt: number) {
    if (!this.walk10) return;
    const s = this.walk10 * dt,
      p = G.player;
    for (const n of ['sarah', 'samuel']) {
      const w = this.who10[n];
      if (w) ((w.pos.z -= s), (w.pos.y = G.world.floorAt(w.pos.x, w.pos.z)));
    }
    p.pos.z -= s;
    p.pos.y = G.world.floorAt(p.pos.x, p.pos.z);
    p.place();
  }
  /** the furnace, and the house over it, and the chimney last */
  private going(dt: number) {
    if (!this.roll10) return;
    this.roll10 += dt;
    const W = G.world.ref.works10,
      t = this.roll10,
      k = smooth(1.6, 9, t);
    W.g.position.y = this.works0.y - 9.5 * k * k;
    W.g.rotation.z = 0.05 * k;
    W.g.rotation.x = -0.1 * k;
    W.stack.rotation.z = -1.25 * smooth(3.4, 7.4, t) ** 2;
    if (t < 10 && Math.random() < dt * 9) {
      const x = rnd.range(-22, 24);
      G.stage.fx.embers(x, 13 + rnd.range(0, 6), DRAIN.z1 + 7, 2, 14);
      G.stage.fx.dust(x, 12, DRAIN.z1 + 5, 10, 0.16, 5);
    }
  }
  // ---------------------------------------------------------------- where everybody is
  protected people(at: Stage) {
    const { x: X, z: Z } = WORK,
      F = this.flags;
    if (at === 'room10') {
      this.boy10();
      put(this.need('sarah', X, Z), X - 0.95, Z + 8.7, yawOf(0.95, -0.2), 'hold_k');
      put(this.need('ruth', X, Z), X - 5.9, Z - 0.6, Math.PI, 'long_aim');
      put(this.need('solomon', X, Z), X + 5.8, Z + 6.4, Math.PI, 'pistol');
    }
    if (at === 'hand10') this.field();
    if (at === 'run10') {
      const n = F.st10 || 0,
        q: any = n >= 4 ? { x: 0, z: DRAIN.z0 + 2.4 } : { x: G.player.pos.x, z: G.player.pos.z + 1.6 };
      this.party(q.x, Math.min(q.z, WORK.z + 6), Math.PI);
    }
  }
  protected triggers(_at: Stage) {
    const F = this.flags,
      P = G.player.pos,
      t = (id: string, s: Stage[], f: () => boolean, act: () => void) => {
        if (!F['t_' + id])
          this.on(
            id,
            () => s.includes(this.stage) && G.mode === 'play' && f(),
            () => {
              F['t_' + id] = 1;
              act();
            },
          );
      };
    STANDING.forEach((q, i) =>
      t(
        'k_' + q.id,
        ['hand10'],
        () => !(F.by10 || []).includes(q.id) && Math.abs(P.x - this.spot(i).x) < 3.0,
        () => this.say('Samuel', q.knows, 2.6),
      ),
    );
    t(
      'culvert',
      ['run10'],
      () => F.st10 === 4 && P.z < DRAIN.z1 + 1.2,
      () =>
        G.cine.play(scenes.dawn(this), () => {
          this.stage = 'river10';
          bus.emit('stage', 'river10');
          this.cue = null;
          this.checkpoint();
        }),
    );
    t(
      'near10',
      ['river10'],
      () => dist2(P.x, P.z, STAGE10.x, STAGE10.z) < 8,
      () => this.say('Kit Marrow', 'She\u2019ll take four and me. Step in the middle of her.', 2.8),
    );
  }
  /** the three places, each time they come to one */
  private running() {
    const F = this.flags,
      P = G.player.pos,
      n = F.st10 || 0;
    if (this.hold || G.mode !== 'play') return;
    if (n === 0 && P.z < GLASS.z + GLASS.hz - 2.4) this.standoff(1);
    else if (n === 1.5 && P.z < PIT.z + PIT.hz - 1.8) this.standoff(2);
    else if (n === 2.5 && P.z < VAULT.z + VAULT.hz - 1.2) {
      this.hold = 9;
      G.cine.play(scenes.across(this), () => this.standoff(3));
    }
  }
  spawn(_g: string) {}
  protected enter(s: Stage, loaded: boolean) {
    const F = this.flags,
      p = G.player;
    G.mercy = 1;
    this.echoes();
    if (s === 'room10') {
      this.waveT = loaded ? 3 : 4;
      G.mercy = this.mercyFor();
      this.roomGoal();
    }
    if (s === 'house10') {
      this.clearFoes();
      F.in10 = 1;
      if (loaded) {
        this.boy10();
        this.within(F.room10 || 0);
      } else {
        this.within(0);
        G.cine.play(scenes.latch(this), () => {
          this.askT = 6;
          this.goal('Find the door that only his father would know.');
        });
      }
    }
    if (s === 'hand10') {
      F.in10 = 1;
      p.disarm = true;
      if (loaded) {
        const w = this.need('samuel', p.pos.x - 1, p.pos.z + 0.5);
        this.up(w);
        w.idle = 'stand_k';
        w.follow();
      } else this.field();
      this.fieldGoal();
      G.stage.fogNow();
    }
    if (s === 'run10') {
      F.in10 = 0;
      p.disarm = false;
      p.hp = Math.max(p.hp, 80);
      if (!G.inv.count('salve')) G.inv.add('salve', 1);
      this.fallT = 4;
      const n = F.st10 || 0;
      F.st10 = n;
      G.stage.fogNow();
      if (n === 0) this.goal('Get them out. North, through the glass ward.', { x: 0, z: GLASS.z + 8 });
      if (n === 1 || n === 2 || n === 3) {
        const q = [{ x: 0.8, z: GLASS.z + 7 }, { x: 0.4, z: PIT.z + 7.4 }, { x: 1.6, z: VAULT.z + 5.2 }][n - 1];
        p.reset(q.x, q.z, Math.PI);
        G.cam.yaw = Math.PI;
        G.cam.snap();
        this.standoff(n);
      }
      if (n === 1.5) this.goal('Go through, into the wheel house.', { x: 0, z: PIT.z + PIT.hz - 1 });
      if (n === 2.5) this.goal('Get them under the grate.', { x: G.world.ref.grate10.x, z: G.world.ref.grate10.z - 2 });
      if (n === 3.5) later(() => this.stage === 'run10' && this.last10(), 300);
      if (n === 4) this.goal('Out. North, down the culvert.', { x: 0, z: DRAIN.z1 });
    }
    if (s === 'river10') {
      F.in10 = 0;
      this.shore10();
      this.roll10 = 20;
      G.stage.fogNow();
    }
    if (s === 'end') G.mode = 'end';
  }
  private echoes() {
    const L: [string, number, number, string, string, Stage[]][] = [
      ['w1', -7, 96, 'Somebody on one of the tables', 'He said count backwards from a hundred. I said I never learned to count forwards.', ['room10']],
      ['w2', 7.4, 100, 'A nurse, perhaps', 'I only held the lamp. I want that written down. I only held the lamp.', ['room10']],
    ];
    const r = G.world.ref.rooms10,
      h: [string, any, number, string, string][] = [
        ['h1', r.true, 1, 'Sarah, laughing', 'Samuel Freeman, you come in here and wash those hands before I wash them for you.'],
        ['h2', r.giant, 2, 'Himself, a while ago', 'It\u2019s only iron. It won\u2019t shine unless you carry it about.'],
        ['h3', r.long, 1, 'Sarah, very quietly', 'When there\u2019s no moon. Three nights.'],
      ];
    G.sense.echoes = [
      ...L.map(([id, x, z, who, t, st]) => ({ id: 'e10_' + id, x, y: WORK.y + 1.2, z, who, t, r: 3, when: () => st.includes(this.stage) })),
      ...h.map(([id, q, k, who, t], i) => ({ id: 'e10_' + id, x: q.doors[k].x, y: q.y + 1.2, z: q.doors[k].z, who, t, r: 4, when: () => this.stage === 'house10' && this.room === i })),
    ];
  }
  // ---------------------------------------------------------------- moment to moment
  update(dt: number) {
    this.flow(dt);
    if (G.mode === 'play') {
      if (this.stage === 'room10') this.siege(dt);
      if (this.stage === 'house10') this.asking(dt);
      if (this.stage === 'run10') {
        this.barred(dt);
        this.running();
      }
      if (this.stage === 'room10' || this.stage === 'run10') this.allies(dt);
      this.tidy();
    }
    if (this.stage === 'run10' || this.falls.length) this.roof(dt);
    if (this.fade10 && G.boss) {
      this.fade10 = Math.min(1, this.fade10 + dt / 11);
      (G.boss as any).shrink(1 - 0.75 * this.fade10);
    }
    this.going(dt);
    this.afloat(dt);
    this.strolling(dt);
    this.weather(dt);
    this.score(dt);
  }
  command() {}
  protected weather(dt: number) {
    const s = G.stage,
      R = G.world.ref,
      cp = s.cam.position,
      z = cp.z,
      at = z < -166 ? (cp.x > FIELD10.x0 ? 6 : 5) : z < DRAIN.z1 - 0.4 ? 4 : z < DRAIN.z0 + 21 ? 3 : z < 53 ? 2 : z < 86 ? 1 : 0;
    this.dimK = damp(this.dimK, this.dim10, 6, dt);
    s.rain.u.amount.value = 0;
    s.sky.u.clear.value = at >= 5 ? 0.2 : 1;
    s.lift = damp(s.lift, [4.6, 5.2, 4.8, 4.9, 1.15, 5.0 - 0.7 * Math.min(3, this.wrongN), 3.2][at] * (1 - 0.7 * this.dimK), at === 4 ? 6 : 3, dt);
    s.fogTo.c.set([0x1a120e, 0x142023, 0x1a1410, 0x1c100c, 0x1c2238, 0x1c130c, 0x2a1c16][at]);
    s.fogTo.d = [0.009, 0.012, 0.012, 0.012, 0.0075, 0.02, 0.034][at];
    s.sky.u.glow.value.w = 0;
    R.mawL.power = (22 + 9 * Math.sin(G.time * 1.7)) * (1 - 0.6 * this.eased10);
    sound.indoor = damp(sound.indoor, at === 4 ? 0 : at === 6 ? 0.2 : 1, 3, dt);
    if (G.mode === 'title') return;
    const run = this.stage === 'run10' ? 1 : 0;
    sound.loop('rain', 'L_rain', 0);
    sound.loop('crick', 'L_crickets', at === 4 ? 0.1 : 0);
    sound.loop('fire', 'L_fire', at === 5 ? 0.1 : at === 4 ? 0.12 : 0);
    sound.loop('inferno', 'L_inferno', at === 4 ? 0.3 : run * 0.16);
    sound.loop('wind', 'L_wind', at === 6 ? 0.16 : at === 4 ? 0.1 : 0);
    sound.loop('creek', 'L_water', at === 4 ? 0.3 : at === 3 ? 0.14 : 0);
    sound.loop('field', 'L_sense', at === 6 && this.stage === 'hand10' ? 0.05 + 0.025 * this.left() : 0);
  }
  protected mood(): Want | null {
    const s = this.stage as Stage10;
    if (s === 'room10') return 'dread';
    if (s === 'house10') return 'dread';
    if (s === 'hand10') return 'sorrow';
    if (s === 'run10') return this.flags.st10 === 4 ? 'pursuit' : 'combat_high';
    if (s === 'river10') return 'sanctuary';
    return null;
  }
  protected preludes(s: Stage) {
    const N: Partial<Record<Stage, any[]>> = {
      room10: ['dread', 'combat', 'combat_high', 'sorrow'],
      house10: ['dread', 'sorrow'],
      hand10: ['sorrow', 'combat_high'],
      run10: ['combat_high', 'boss', 'sorrow', 'pursuit'],
      river10: ['sanctuary', 'sorrow', 'freedom'],
    };
    sound.preload(...(N[s] || []));
  }
  protected star() {}
  protected machines() {}
}
