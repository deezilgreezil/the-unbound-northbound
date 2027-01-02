import { DEMO } from '../core/demo';
import * as T from 'three';
import { G, clearLater, later, newStats } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Cue, Want } from '../audio/score';
import { clamp, damp, dist2, rnd, yawOf } from '../core/math';
import { Hollow, Hound, Overseer } from '../actors/foes';
import { Taken } from '../actors/taken';
import { Tokens, type EnemyOpt } from '../actors/enemy';
import { Warden } from '../actors/warden';
import { Npc } from '../actors/npc';
import { freshInv, type InvState } from './inventory';
import { BARKS, DOCS } from './story';
import * as save from '../core/save';
import { settings } from '../core/settings';
import { POLARIS } from '../render/sky';
import { WATER } from '../world/terrain';
import type { Scene } from './cinematic';
import * as scenes from './scenes';
import { Prologue } from './prologue';
import { pack, type RoadState } from './road';
export type Stage1 = 'pro' | 'open' | 'fight' | 'forge' | 'yard' | 'gate' | 'field' | 'forest' | 'gin' | 'boss' | 'end';
export type Stage2 = 'trail' | 'walk' | 'docks' | 'wagon' | 'mend' | 'heads' | 'cross' | 'widow' | 'far';
export type Stage3 = 'hungry' | 'stars' | 'lodge' | 'night' | 'camp' | 'hunt' | 'dawn';
export type Stage4 = 'lane' | 'rest' | 'ledgers' | 'ready' | 'siege' | 'yoke' | 'wake';
export type Stage5 = 'gate5' | 'smith5' | 'house5' | 'cells' | 'mirrors' | 'unlock' | 'books' | 'wharf';
export type Stage6 = 'ridge6' | 'accord' | 'night6' | 'under' | 'chamber' | 'shepherd';
export type Stage7 = 'bluff7' | 'barn7' | 'wharf7' | 'stand7' | 'moses7' | 'drowned';
export type Stage8 = 'ridge8' | 'bridge8' | 'quart8' | 'pay8' | 'iron8' | 'boy8';
export type Stage9 = 'drift9' | 'ward9' | 'parlor9' | 'heart9';
export type Stage10 = 'room10' | 'house10' | 'hand10' | 'run10' | 'river10';
export type Stage11 = 'shop11' | 'town11' | 'sign11' | 'table11';
export type Stage = Stage1 | Stage2 | Stage3 | Stage4 | Stage5 | Stage6 | Stage7 | Stage8 | Stage9 | Stage10 | Stage11 | 'roam';
export const ORDER: Stage[] = ['pro', 'open', 'fight', 'forge', 'yard', 'gate', 'field', 'forest', 'gin', 'boss', 'end'];
export interface SaveState {
  v: 1;
  /** absent for Chapter One */
  ch?: number;
  stage: Stage;
  flags: Record<string, any>;
  p: { x: number; z: number; yaw: number; hp: number; stam: number; bleeding: boolean; lamp: boolean };
  inv: InvState;
  taken: string[];
  dead: string[];
  stats: any;
  when: number;
  diff: string;
  /** the chapter was finished when this was kept */
  over?: number;
  /** kept while walking back through a place already finished */
  roam?: number;
  place?: string;
  road?: RoadState;
}
const OBJ: Partial<Record<Stage, string>> = {
  pro: '',
  open: '',
  fight: 'Survive what Jeremiah has become.',
  forge: 'The door is barred from outside. Forge a way through it.',
  yard: 'Get into the main house. Find out where they took Sarah and Samuel.',
  gate: 'Raise the north gate.',
  field: 'Cross the cotton without being run down.',
  forest: 'Go north through the trees.',
  gin: 'Get through the cotton barn.',
  boss: 'Silas Rusk is between you and the fence line.',
  end: '',
};
/** what he shouts. He has been shouting it for twenty years. */
const ORDERS = [
  'Kneel!',
  'Stand where I put you!',
  'I count you every morning!',
  'Eyes down when I talk!',
  'You\u2019ll stop when I say stop!',
  'Back to your work!',
];
/** Chapter One, The Breaking: what happens, in what order, and what it remembers. */
export class Chapter {
  stage: Stage = 'open';
  flags: Record<string, any> = {};
  dead = new Set<string>();
  bg: Scene | null = null;
  protected bgWait = 0;
  /** Moses Carter, once they have met */
  mate: Npc | null = null;
  folk: { dinah?: Npc; amos?: Npc; esther?: Npc } = {};
  jeremiah: Hollow | null = null;
  pro = new Prologue(this);
  protected order = 9;
  spawned = new Set<string>();
  protected trig: { id: string; f: () => boolean; act: () => void }[] = [];
  heat = 0;
  strikes = 0;
  protected crank = 0;
  objective = '';
  hint = '';
  mk: { x: number; z: number } | null = null;
  protected barkQ = 0;
  protected fireOn = 0;
  headshots = 0;
  protected thunder = 6;
  protected owl = 9;
  starHold = 0;
  protected last: SaveState | null = null;
  starting = false;
  /** a paper is on its way up; nothing else should start under it */
  reading = false;
  /** what the armed men are called in the subtitles */
  guards = 'Overseer';
  n = 1;
  constructor() {
    // two chapters exist at once; only the one being played listens
    const on = (k: string, f: (v: any) => void) => bus.on(k, (v: any) => G.ch === this && f(v));
    on('bark', ({ e, k }) => {
      const L = BARKS[k];
      if (L && G.time > this.barkQ && dist2(e.pos.x, e.pos.z, G.player.pos.x, G.player.pos.z) < 30) {
        this.barkQ = G.time + 2.2;
        bus.emit('sub', { who: this.guards, t: rnd.pick(L), d: 2.1, dim: true });
      }
    });
    on('noticed', ({ e, d }) => {
      if (e.name === 'Overseer' && !d?.body) bus.emit('bark', { e, k: 'door' });
    });
    on('killed', ({ e, h }) => {
      this.dead.add(e.id);
      if (h.part === 'head' && h.kind === 'shot') this.headshots++;
      if (e.id === 'jeremiah') later(() => this.afterJeremiah(), 1500);
      if ((e.id === 'cobb' || e.id === 'teague') && this.stage === 'fight') bus.emit('patroldown', e.id);
    });
    on('struck', (h: any) => this.struck(h));
    on('shot', (h: any) => this.shot(h));
    on('bossadds', () => {
      this.foe('hollow', { id: 'ga1', x: -4, z: -140.5 }, true);
      if (settings.difficulty !== 'story') this.foe('hollow', { id: 'ga2', x: 12, z: -128 }, true);
      this.say('Silas Rusk', 'You. And you. Hold him down.', 3);
      later(() => this.say('Isaiah', 'He told them to. And they did it.'), 3300);
    });
    on('bossphase', (p: number) => this.bossPhase(p));
    on('bosscrash', () =>
      this.once('hint_crash', () =>
        this.say('Isaiah', 'He can\u2019t turn all that iron. Now, while he\u2019s down. Where it glows.'),
      ),
    );
    on('bossarmor', () =>
      this.say(
        this.helper() ? 'Moses' : 'Isaiah',
        this.helper()
          ? 'That\u2019s iron you\u2019re hitting! Make him run at the posts!'
          : 'Nothing. It\u2019s all iron. He charges like a bull. Let him.',
      ),
    );
    on('bossdead', (e: any) => later(() => G.cine.play(scenes.wardenFalls(this, e.press), () => this.finish(), false), 2600));
    on('howl', () =>
      this.once('hint_howl', () => {
        this.say('Isaiah', 'They have the scent. Water. Dogs can\u2019t follow through water.');
      }),
    );
    on('stirring', () =>
      this.once('hint_stir', () =>
        bus.emit('tip', 'Some of the Hollow get up again. Break the skull while it still twitches, or burn it.'),
      ),
    );
    on('crustbroken', () => this.once('hint_crust2', () => this.say('Isaiah', 'Iron breaks it.')));
    on('grabbed', () => bus.emit('tipnow', 'struggle'));
    on('kneel', () => this.once('hint_kneel', () => bus.emit('tip', 'finish')));
    on('bleed', () => this.once('hint_bleed', () => bus.emit('tip', 'bleed')));
    on('equip', (id: string) => id === 'fists' && this.once('hint_fists', () => bus.emit('tip', 'fists')));
    on('spotted', (e: any) => {
      if (e.name === 'Overseer' && this.stage !== 'fight')
        this.once('hint_bare', () => later(() => bus.emit('tip', 'bare'), 14000));
      this.once('hint_over', () =>
        bus.emit(
          'tip',
          'Overseers call to each other. Break their sight, then leave no prints: keep to grass, planks and water.',
        ),
      );
    });
  }
  helper() {
    return !!this.mate && (this.flags.moses === 'with' || !!this.flags.regroup);
  }
  /** something fixed in place that a hammer should find */
  knot(_p: { x: number; z: number }): { x: number; y: number; z: number; col: any } | null {
    return null;
  }
  // ---- small tools
  once(k: string, f: () => void) {
    if (this.flags[k]) return false;
    this.flags[k] = 1;
    f();
    return true;
  }
  say(who: string, t: string, d?: number) {
    bus.emit('sub', { who, t, d: d ?? 1.5 + t.length * 0.052 });
    const n =
      who === 'Moses'
        ? this.mate
        : who === 'Dinah'
          ? this.folk.dinah
          : who === 'Amos'
            ? this.folk.amos
            : who === 'Samuel'
              ? this.pro.who.samuel
              : null;
    n?.talk(d ?? 1.3 + t.length * 0.05);
  }
  /** run a scene behind play without taking control away */
  run(g: Scene) {
    this.bg = g;
    this.bgWait = 0;
  }
  goal(t: string, mk?: { x: number; z: number }) {
    this.objective = t;
    this.mk = mk || null;
    bus.emit('objective', t);
  }
  on(id: string, f: () => boolean, act: () => void) {
    this.trig.push({ id, f, act });
  }
  inBox(x0: number, x1: number, z0: number, z1: number) {
    const p = G.player.pos;
    return p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1;
  }
  doc(id: string) {
    if (!G.inv.s.docs.includes(id)) G.inv.s.docs.push(id);
    bus.emit('doc', id);
  }
  learn(id: string) {
    const k = 'h:' + id;
    if (!G.inv.s.docs.includes(k)) {
      G.inv.s.docs.push(k);
      bus.emit('learned', id);
    }
  }
  foe(kind: 'hollow' | 'overseer' | 'hound', o: EnemyOpt & { cast?: any }, hot = false) {
    if (this.dead.has(o.id) || G.enemies.some((e) => e.id === o.id)) return null;
    const e =
      kind === 'hollow'
        ? o.id === 'jeremiah' && this.n === 1
          ? new Taken(o)
          : new Hollow({ ...o, armored: o.armored ?? (this.headshots >= 5 && rnd.next() < 0.45) })
        : kind === 'overseer'
          ? new Overseer(o)
          : new Hound(o);
    if (kind === 'hollow' && (o.armored || (e as Hollow).shield > 0))
      this.once('hint_crust', () =>
        bus.emit(
          'tip',
          'The Root has grown a crust over this one\u2019s skull. Shot won\u2019t open it. A heavy hammer blow will.',
        ),
      );
    G.enemies.push(e);
    if (hot) {
      e.know = { x: G.player.pos.x, z: G.player.pos.z, t: G.time };
      e.aware = 1.1;
      e.setAlert('hunting');
    }
    return e;
  }
  wipe() {
    for (const e of G.enemies) e.dispose();
    G.enemies.length = 0;
    Tokens.held.clear();
    G.boss?.dispose();
    G.boss = null;
    for (const n of G.npcs) n.dispose();
    G.npcs.length = 0;
    this.mate = null;
    this.folk = {};
    this.pro.who = {};
    this.jeremiah = null;
    this.spawned.clear();
  }
  // ---- life cycle
  async newGame(skip = false) {
    G.stats = newStats();
    this.flags = {};
    this.dead.clear();
    this.headshots = 0;
    this.reset();
    G.inv.load(freshInv());
    G.player.hp = 100;
    G.player.stam = 100;
    G.player.bleeding = false;
    if (DEMO) return this.begin();
    if (skip) {
      this.pro.out();
      return G.cine.skip();
    }
    this.stage = 'pro';
    this.flags.pro = 0;
    this.build('pro');
    const s = G.world.ref.start;
    G.player.reset(s.x, s.z, 0);
    G.player.disarm = true;
    G.stage.fogNow();
    G.cine.play(this.pro.first(), () => {
      this.pro.enter();
      this.checkpoint();
    });
  }
  /** three weeks later: past midnight, the forge still lit */
  begin() {
    this.flags = { proDone: 1 };
    this.dead.clear();
    this.reset();
    G.use.taken.clear();
    const s = G.world.ref.start;
    G.player.hp = G.player.stam = 100;
    G.player.reset(s.x, s.z, Math.PI * 0.1);
    this.stage = 'open';
    this.build('open');
    G.stage.fogNow();
    G.cine.play(scenes.opening(this), () => this.to('fight'));
  }
  rebuild(s: Stage) {
    this.reset();
    this.stage = s;
    this.build(s);
  }
  /** the forge scene from the moment before Cobb comes through the door */
  toCobb() {
    this.stage = 'fight';
    this.flags = { josCam: 1 };
    this.dead = new Set(['jeremiah']);
    G.player.hp = 100;
    G.player.stam = 100;
    G.player.bleeding = false;
    G.player.pos.x = -14.3;
    G.player.pos.z = 111;
    G.inv.load(freshInv());
    const s = this.snapshot();
    this.last = s;
    this.load(s);
  }
  /** the part of starting over that every chapter needs */
  protected resetBase() {
    clearLater();
    this.wipe();
    G.use.clear();
    this.trig = [];
    this.bg = null;
    G.pursuit.reset();
    this.heat = 0;
    this.strikes = 0;
    this.crank = 0;
    this.fireOn = 0;
    for (const d of G.world.doors) G.world.setDoor(d, false, true);
    this.order = 9;
    G.stage.sky.u.clear.value = 0.4;
    G.stage.sky.u.glow.value.w = 0;
    G.player.disarm = false;
    G.player.freeze = false;
    G.sense?.reset();
    this.cue = null;
    this.fightT = this.hotT = 0;
    sound.score?.hush();
    bus.emit('sub', null);
    bus.emit('reset');
  }
  protected reset() {
    this.resetBase();
    const R = G.world.ref;
    R.gate.h = 0;
    R.gate.open = false;
    R.gate.leaf.position.y = R.gate.y0;
    R.gate.col.on = true;
    R.drum.g2.visible = false;
    R.padlock.visible = true;
    R.hoist.state = 0;
    R.hoist.bale.position.y = R.hoist.y0;
    R.press.block.position.y = R.press.y0;
    R.press.drop = false;
    for (const f of R.barnFire) f.set(false);
    R.roofFire.set(false);
    this.pro.end();
    R.panel.g.rotation.y = 0;
    this.order = 9;
    G.stage.sky.u.clear.value = 0.4;
    R.forgeLight.power = 19;
    G.world.mats.coal && ((G.world.mats.coal as any).uniforms.heat.value = 0.45);
    G.world.nav.bake(-4, 24, 4, 32);
    G.stage.sky.u.glow.value.w = 0;
    G.stage.rain.u.amount.value = 1;
  }
  snapshot(): SaveState {
    const p = G.player;
    return {
      v: 1,
      ...(this.n > 1 ? { ch: this.n } : {}),
      stage: this.stage,
      flags: structuredClone(this.flags),
      p: { x: p.pos.x, z: p.pos.z, yaw: p.yaw, hp: Math.max(1, p.hp), stam: p.stam, bleeding: p.bleeding, lamp: p.lantern },
      inv: structuredClone(G.inv.s),
      taken: [...G.use.taken],
      dead: [...this.dead],
      stats: { ...G.stats },
      when: Date.now(),
      diff: settings.difficulty,
      ...(pack() ? { road: pack() } : {}),
    };
  }
  async checkpoint(slot = 'auto') {
    if (!G.player.alive) return false;
    const s = this.snapshot();
    if (slot === 'auto') this.last = s;
    const ok = await save.put(slot, s);
    bus.emit('saved', { slot, ok });
    return ok;
  }
  /** rebuild the world from a save: every flag re-applies itself */
  load(s: SaveState) {
    this.stage = s.stage === 'boss' ? 'gin' : s.stage;
    this.flags = structuredClone(s.flags);
    this.dead = new Set(s.dead);
    G.stats = { ...newStats(), ...s.stats };
    this.reset();
    G.use.taken = new Set(s.taken);
    G.inv.load(s.inv);
    const p = G.player;
    p.hp = s.p.hp;
    p.stam = s.p.stam;
    p.bleeding = s.p.bleeding;
    p.reset(s.p.x, s.p.z, s.p.yaw);
    p.setLamp(s.p.lamp);
    G.stage.fogNow();
    G.cine.gen = null;
    G.cam.cine = null;
    G.mode = 'play';
    this.build(this.stage);
    if (this.stage === 'pro') p.disarm = true;
    this.enter(this.stage, true);
    bus.emit('loaded');
  }
  async retry() {
    const s = this.last || (await save.get('auto'));
    if (s) {
      const d = G.stats.deaths + 1;
      if (this.stage === 'boss') s.flags.bossTries = (s.flags.bossTries || 0) + 1;
      s.p.hp = Math.max(s.p.hp, s.stage === 'gin' || s.stage === 'boss' ? 100 : 70);
      this.load(s);
      G.stats.deaths = d;
    } else this.newGame();
  }
  to(s: Stage) {
    if (this.stage === s) return;
    this.stage = s;
    bus.emit('stage', s);
    this.cue = null;
    this.preludes(s);
    this.enter(s, false);
    if (s !== 'boss' && s !== 'open' && s !== 'end')
      later(() => {
        if (this.stage === s && G.mode === 'play') this.checkpoint();
      }, 400);
  }
  idx(s: Stage = this.stage) {
    return ORDER.indexOf(s);
  }
  // ---- everything that can be touched, wired from flags so it is the same after loading
  protected build(at: Stage) {
    const R = G.world.ref,
      W = G.world,
      U = G.use,
      F = this.flags,
      n = ORDER.indexOf(at);
    if (at === 'pro') {
      this.pro.build();
      return;
    }
    const open = (id: string, inst = true) => W.setDoor(R['door_' + id], true, inst);
    const item = U.item.bind(U);
    const S = R.start,
      sx = -14,
      sz = 112,
      sy = W.H(sx, sz);
    // smithy
    item('s_iron', 'iron', 2, sx + 3.3, sy + 0.92, sz - 1.9);
    item('s_iron2', 'iron', 1, sx - 3.3, sy + 0.05, sz - 1.0);
    item('s_cloth', 'cloth', 1, sx + 3.4, sy + 0.92, sz + 0.0);
    item('s_bread', 'bread', 1, sx + 3.2, sy + 0.92, sz + 3.6);
    U.add({
      id: 'circ',
      x: sx + 3.7,
      y: sy + 1.3,
      z: sz - 0.9,
      r: 1.5,
      label: 'Read the circular',
      when: () => this.stage !== 'fight',
      act: () => {
        this.doc('circular');
        this.learn('smiths');
      },
    });
    void S;
    U.add({
      id: 'bellows',
      x: R.forge.x - 0.4,
      y: sy + 0.8,
      z: R.forge.z - 1.6,
      r: 1.75,
      prio: 0.3,
      label: 'Work the bellows',
      when: () => this.stage === 'forge' && !G.inv.has('punch') && !F.door && this.heat < 1,
      act: () => {
        G.player.use(
          'bellows',
          1.1,
          () => {
            this.heat = Math.min(1, this.heat + 0.36);
            bus.emit('forge', this.heat);
            if (this.heat >= 1) this.say('Isaiah', 'Hot enough. Yellow, not white.');
          },
          { x: R.forge.x - 0.4, z: R.forge.z - 0.8 },
        );
        sound.play('whoosh', { x: R.forge.x, y: 1, z: R.forge.z, v: 1, r: 0.5 });
        later(() => {
          for (let i = 0; i < 16; i++) G.stage.fx.embers(R.forge.x, R.forge.y, R.forge.z, 0.4, 1);
          sound.play('ignite', { v: 0.6 });
        }, 500);
      },
    });
    U.add({
      id: 'anvil',
      x: R.anvil.x,
      y: sy + 0.9,
      z: R.anvil.z,
      r: 1.7,
      prio: 0.35,
      label: () => (this.heat < 1 ? 'The iron is still cold' : 'Forge a drift punch'),
      when: () => this.stage === 'forge' && !G.inv.has('punch') && !F.door && !this.beat,
      act: () => {
        if (this.heat < 1) {
          this.say('Isaiah', 'Cold iron only breaks. Bellows first.');
          return;
        }
        this.startBeat();
      },
    });
    U.add({
      id: 'forgebench',
      x: R.anvil.x,
      y: sy + 0.9,
      z: R.anvil.z,
      r: 1.7,
      label: 'Use the forge',
      when: () => (this.stage === 'forge' && G.inv.has('punch')) || this.idx() > this.idx('forge'),
      act: () => bus.emit('open', 'forge'),
    });
    U.add({
      id: 'sdoor',
      x: R.hinges.x + 0.4,
      y: sy + 1.1,
      z: R.hinges.z + 0.2,
      r: 1.6,
      prio: 0.2,
      label: () => (G.inv.has('punch') ? 'Drive out the hinge pins' : 'Try the door'),
      when: () => !F.door && this.stage !== 'fight',
      act: () => {
        if (!G.inv.has('punch')) {
          sound.play('locked', { v: 0.9 });
          this.once('triedDoor', () => {
            this.say(
              'Isaiah',
              'Barred. But the hinges are on this side. Two pins and they\u2019d walk right out, if I had something to drive them with.',
              6,
            );
            this.goal('Work the bellows, then forge a drift punch at the anvil.', { x: R.anvil.x, z: R.anvil.z });
          });
          return;
        }
        this.pins();
      },
    });
    if (F.door) {
      open('smithy');
    }
    // quarters
    const q1 = R.cab_q1,
      q3 = R.cab_q3;
    const P = (c: any, x: number, z: number, h = 0) => c.at(x, z, h);
    const drs = (id: string, x: number, z: number, lab = 'Open the door') =>
      U.add({
        id: 'd_' + id,
        x,
        y: W.floorAt(x, z) + 1,
        z,
        r: 1.4,
        label: () => (R['door_' + id].open ? 'Close the door' : lab),
        act: () => {
          const d = R['door_' + id];
          W.setDoor(d, !d.open);
          if (d.open) G.pursuit.disturb(x, z);
          G.pursuit.noise(x, z, G.player.crouching ? 3 : 7, 'door');
        },
      });
    for (const [id, d] of [
      ['q1', R.door_q1],
      ['q3', R.door_q3],
      ['ohb', R.door_ohb],
      ['office', R.door_office],
      ['crib', R.door_crib],
    ] as any[])
      drs(id, d.x, d.z);
    for (const id of ['q2', 'q4']) {
      const d = R['door_' + id];
      U.add({
        id: 'd_' + id,
        x: d.x,
        y: W.floorAt(d.x, d.z) + 1,
        z: d.z,
        r: 1.3,
        label: 'Knock softly',
        act: () => {
          sound.play('wood', { x: d.x, y: 1, z: d.z, v: 0.4 });
          this.once('knock_' + id, () => this.run(scenes.knock(this, id)));
        },
      });
    }
    let a = P(q1, 1.4, -1.3, 0.72);
    item('q1_salve', 'salve', 1, a.x, a.y, a.z);
    a = P(q1, -1.9, -1.5);
    item('q1_yarrow', 'yarrow', 1, a.x, a.y, a.z);
    a = P(q3, 1.4, -1.3, 0.72);
    item('q3_cloth', 'cloth', 2, a.x, a.y, a.z);
    a = P(q3, 1.75, 0.75, 0.45);
    item('q3_knife', 'knife', 1, a.x, a.y, a.z);
    a = P(q3, -1.6, -1.4);
    item('q3_bread', 'bread', 1, a.x, a.y, a.z);
    item('w_hatchet', 'hatchet', 1, 11.3, W.H(11.3, 97) + 0.02, 97.2);
    item('y_yarrow', 'yarrow', 2, -20.5, null, 78);
    item('y_iron', 'iron', 2, 9.3, null, 83.1);
    item('y_leather', 'leather', 1, -4, W.H(-4, 54) + 0.9, 55);
    item('y_powder', 'powder', 1, 26, W.H(26, 84) + 0.9, 84.4);
    item('y_silver', 'silver', 1, -4.3, null, 67.2);
    U.add({
      id: 'post',
      x: R.post.x,
      y: R.post.y,
      z: R.post.z,
      r: 1.5,
      label: 'The post',
      when: () => !F.post,
      act: () => {
        F.post = 1;
        this.say('Isaiah', 'I forged that ring. They stood over me while I did it.');
        this.learn('collar');
      },
    });
    U.add({
      id: 'bell',
      x: R.bellPos.x,
      y: R.bellPos.y,
      z: R.bellPos.z,
      r: 1.4,
      label: 'Ring the plantation bell',
      act: () => {
        sound.play('bell', { x: R.bellPos.x, y: 3, z: R.bellPos.z, v: 1, ref: 14, wet: 0.5 });
        this.bellK = 1;
        G.pursuit.noise(R.bellPos.x, R.bellPos.z, 90, 'bell');
        this.once('bellhint', () => this.say('Isaiah', 'Every one of them will come to that. So be somewhere else.'));
      },
    });
    U.add({
      id: 'well',
      x: R.well.x,
      y: R.well.y,
      z: R.well.z,
      r: 1.7,
      label: 'Drink and wash the wound',
      when: () => G.time - (F.wellT ?? -99) > 60 && (G.player.hp < 99 || G.player.bleeding),
      act: () => {
        F.wellT = G.time;
        G.player.use(
          'interact',
          1.6,
          () => {
            G.player.hp = Math.min(100, G.player.hp + 15);
            G.player.bleeding = false;
            sound.play('drink', { v: 0.8 });
          },
          R.well,
        );
      },
    });
    // crib
    const cr = R.crib;
    item('c_gear', 'gear', 1, cr.x - 1.4, cr.y + 0.48, cr.z - 2.3);
    item('c_lead', 'lead', 2, cr.x + 1.2, cr.y, cr.z + 2.1);
    item('c_iron', 'iron', 2, cr.x - 1.5, cr.y, cr.z + 1.2);
    item('c_yarrow', 'yarrow', 1, cr.x + 1.5, cr.y, cr.z - 2.2);
    U.add({
      id: 'marks',
      x: cr.x + 1.8,
      y: cr.y + 1.2,
      z: cr.z + 0.6,
      r: 1.3,
      label: 'Marks on the wall',
      when: () => !F.marks,
      act: () => {
        F.marks = 1;
        this.doc('marks');
      },
    });
    // the main house
    const o = R.oh;
    U.add({
      id: 'd_oh',
      x: R.door_oh.x,
      y: o.y + 1,
      z: R.door_oh.z,
      r: 1.4,
      label: () =>
        R.door_oh.locked && !F.ohfront
          ? G.player.pos.x > o.x - o.hx
            ? 'Draw the bolt'
            : 'Bolted from inside'
          : R.door_oh.open
            ? 'Close the door'
            : 'Open the door',
      act: () => {
        if (!F.ohfront) {
          if (G.player.pos.x < o.x - o.hx) {
            sound.play('locked', { x: R.door_oh.x, y: 1, z: R.door_oh.z, v: 0.7 });
            this.once('ohhint', () => {
              this.say('Isaiah', 'Bolted. There\u2019s a back door. It\u2019s the only one I was ever let through.');
              this.goal('Go round to the back of the house.', { x: o.x + o.hx + 1.5, z: o.z });
            });
            return;
          }
          F.ohfront = 1;
          sound.play('unlock', { v: 0.7 });
        }
        W.setDoor(R.door_oh, !R.door_oh.open);
      },
    });
    item('o_rev', 'revolver', 1, o.x + 3.4, o.y + 0.82, o.z + 4.05);
    item('o_ball', 'ball', 12, o.x + 5.1, o.y + 0.82, o.z + 2.2);
    item('o_powder', 'powder', 1, o.x - 3.7, o.y + 1.04, o.z + 3.3);
    item('o_bread', 'bread', 1, o.x - 2.9, o.y + 1.04, o.z + 3.9);
    item('o_silver', 'silver', 2, o.x - 5.1, o.y + 1.02, o.z + 2.4);
    item('o_salve', 'salve', 1, o.x - 1.75, o.y + 0.9, o.z + 1.05);
    item('o_cloth', 'cloth', 2, o.x - 4.35, o.y + 0.9, o.z - 4.7);
    item('o_key', 'smokekey', 1, R.keyhook.x, R.keyhook.y - 0.1, R.keyhook.z - 0.05);
    U.add({
      id: 'daybook',
      x: o.x - 1.1,
      y: o.y + 0.95,
      z: o.z + 1.0,
      r: 1.3,
      label: 'Read Rusk\u2019s daybook',
      when: () => !F.daybook,
      act: () => {
        F.daybook = F.crib = 1;
        this.doc('daybook');
      },
    });
    U.add({
      id: 'desk',
      x: R.desk.x,
      y: R.desk.y,
      z: R.desk.z - 0.3,
      r: 1.6,
      label: 'Read the letter on the desk',
      when: () => !F.letter,
      act: () => {
        F.letter = 1;
        this.doc('whitmore');
      },
    });
    if (F.ledger) R.panel.g.rotation.y = 1.9;
    U.add({
      id: 'shelf',
      x: R.panel.x,
      y: R.panel.y,
      z: R.panel.z,
      r: 1.6,
      prio: 0.3,
      label: () => (F.shelf ? 'Knock out the hinge pin' : 'Look along the shelves'),
      when: () => !F.ledger,
      act: () => {
        if (!F.shelf) {
          F.shelf = 1;
          this.say('Isaiah', 'Those are my hinges. I made him nine. He told me they were for a cupboard.', 5);
          return;
        }
        G.player.use(
          'hammer1',
          0.75,
          () => {
            F.ledger = 1;
            G.inv.add('ledger', 1);
            R.panel.g.rotation.y = 1.9;
            sound.play('woodfall', { v: 0.7 });
            G.stage.fx.dust(R.panel.x, R.panel.y, R.panel.z, 8);
            G.pursuit.noise(R.panel.x, R.panel.z, 7, 'iron');
            sound.sting('reveal');
            later(() => {
              this.doc('ledger');
              this.on(
                'led',
                () => G.mode === 'play' && !this.reading,
                () => {
                  this.say('Isaiah', 'Not sold. Providence. They\u2019re alive, and he wrote down where.', 5);
                  this.learn('families');
                  this.goal('Get out of the house with the ledger.', { x: o.x + o.hx + 2.5, z: o.z });
                  this.checkpoint();
                },
              );
            }, 700);
          },
          R.panel,
        );
        later(() => sound.play('iron', { v: 0.8 }), 260);
      },
    });
    // smokehouse
    if (F.smoke) {
      open('smoke');
      R.padlock.visible = false;
    }
    U.add({
      id: 'smoke',
      x: R.door_smoke.x,
      y: R.smoke.y + 1,
      z: R.door_smoke.z + 0.3,
      r: 1.5,
      label: () => (F.moses && G.inv.has('smokekey') ? 'Unlock the smokehouse' : F.heard ? 'Padlocked' : 'Listen at the door'),
      when: () => !F.smoke,
      act: () => {
        if (F.moses && G.inv.has('smokekey')) {
          sound.play('unlock', { v: 0.8 });
          this.openSmoke();
          return;
        }
        if (!F.heard) {
          F.heard = 1;
          this.run(scenes.throughDoor(this));
        } else {
          sound.play('locked', { v: 0.7 });
          this.say(
            'Isaiah',
            F.moses
              ? 'The key hangs by the back door of the house. Or the hammer, if I don\u2019t mind who hears.'
              : 'If I let them out now, they\u2019ve got nowhere to run to. The house first.',
          );
        }
      },
    });
    // gate
    if (F.gate) {
      R.gate.open = true;
      R.gate.h = 2.55;
      R.gate.leaf.position.y = R.gate.y0 + 2.55;
      R.gate.col.on = false;
      W.nav.bake(-4, 24, 4, 32);
    }
    if (F.gear) R.drum.g2.visible = true;
    U.add({
      id: 'drum',
      x: R.drum.x,
      y: R.drum.y,
      z: R.drum.z + 0.3,
      r: 1.8,
      label: () => (!F.gear ? (G.inv.has('gear') ? 'Fit the gear' : 'Examine the gate drum') : 'Turn the crank'),
      when: () => !F.gate,
      hold: undefined,
      act: () => {
        if (!F.smoke) {
          this.say('Isaiah', F.ledger ? 'Not without the ones in the smokehouse.' : 'Not yet. Not till I know where they are.');
          return;
        }
        if (F.gear) {
          this.to('gate');
          return;
        }
        if (!G.inv.has('gear')) {
          this.once('drumhint', () => {
            this.say(
              'Isaiah',
              'The small wheel\u2019s been pulled out of the drum. Somebody was buying time. Good for them. Bad for me.',
              5.5,
            );
            this.goal('Find the missing gear for the gate drum. Try the corn crib.', { x: cr.x, z: cr.z + 3 });
          });
          return;
        }
        G.player.use(
          'interact',
          1.5,
          () => {
            G.inv.take('gear');
            F.gear = 1;
            R.drum.g2.visible = true;
            sound.play('ratchet', { v: 1 });
            this.to('gate');
          },
          R.drum,
        );
      },
    });
    U.add({
      id: 'crank',
      x: R.drum.x,
      y: R.drum.y,
      z: R.drum.z + 0.3,
      r: 1.9,
      prio: 0.5,
      label: 'Turn the crank',
      hold: 999,
      when: () => this.stage === 'gate' && !F.gate && !(this.helper() && this.mate!.mode === 'act'),
      act: () => {},
      tick: (_f, dt) => this.turn(dt, 1),
    });
    // field, wood
    item('f_cloth', 'cloth', 1, 13.6, null, 10.4);
    item('f_ball', 'ball', 4, 24.4, null, -3.2);
    item('f_silver', 'silver', 1, -10.6, null, 13.4);
    item('f_yarrow', 'yarrow', 1, -30, null, -12);
    item('f_salve', 'salve', 1, -16, W.H(-16, -9) + 0.9, -9);
    item('w_powder', 'powder', 1, -12.6, null, -43.4);
    item('w_shell', 'shell', 3, 10.2, null, -50.2);
    item('w_iron', 'iron', 1, 3.6, null, -58.6);
    item('w_yarrow', 'yarrow', 2, -4.4, null, -69);
    item('b_silver', 'silver', 3, 33.6, R.skiff.y, -87.4);
    item('b_salve', 'salve', 1, 34.5, R.skiff.y, -88.7);
    item('b_lead', 'lead', 2, 31, null, -78);
    const h = R.harbor;
    U.add({
      id: 'pot',
      x: h.x,
      y: h.y + 0.4,
      z: h.z,
      r: 1.7,
      label: 'Turn over the pot',
      when: () => !F.pot,
      act: () => {
        G.player.use(
          'pickup',
          0.8,
          () => {
            F.pot = 1;
            sound.play('iron', { v: 0.4 });
            this.doc('harbor');
            this.learn('harbor');
            item('h_salve', 'salve', 1, h.x + 0.5, null, h.z + 0.2);
            item('h_shell', 'shell', 4, h.x - 0.45, null, h.z + 0.35);
            item('h_ball', 'ball', 6, h.x - 0.1, null, h.z - 0.5);
            if (!F.star) this.goal('Find the North Star.');
          },
          h,
        );
      },
    });
    if (F.pot) {
      item('h_salve', 'salve', 1, h.x + 0.5, null, h.z + 0.2);
      item('h_shell', 'shell', 4, h.x - 0.45, null, h.z + 0.35);
      item('h_ball', 'ball', 6, h.x - 0.1, null, h.z - 0.5);
    }
    U.add({
      id: 'fork',
      x: R.fork.x,
      y: R.fork.y,
      z: R.fork.z,
      r: 1.7,
      label: 'Read the broken post',
      when: () => !F.fork,
      act: () => {
        F.fork = 1;
        this.say(
          'Isaiah',
          'Arms torn off. One path goes east, wide and easy. One goes west through the brush. Nobody hides a hard road.',
          6,
        );
      },
    });
    // gin house
    const g = R.gin;
    item('g_ball', 'ball', 6, g.x + 9.7, g.y, g.z + 2.2);
    item('g_shell', 'shell', 4, g.x - 9.6, g.y, g.z - 6.3);
    item('g_salve', 'salve', 1, g.x + 4.1, g.y + 0.9, g.z - 7.3);
    item('g_cloth', 'cloth', 1, g.x - 3.2, g.y, g.z + 6.2);
    item('g_salve3', 'salve', 1, g.x + 2.7, null, g.z + g.hz + 1.5);
    item('g_salve2', 'salve', 1, g.x - 10, g.y + 0.9, g.z - 7);
    U.add({
      id: 'gindoor',
      x: g.x,
      y: g.y + 1,
      z: g.z + g.hz + 0.4,
      r: 1.9,
      label: 'Push open the barn doors',
      when: () => !R.door_gin.open && this.idx() >= this.idx('forest') && this.idx() < this.idx('boss'),
      act: () => {
        W.setDoor(R.door_gin, true);
        W.setDoor(R.door_gin2, true);
        sound.play('door_open', { v: 1 });
        if (this.stage === 'forest') this.to('gin');
      },
    });
    U.add({
      id: 'cleat',
      x: R.hoist.cleat.x,
      y: R.hoist.cleat.y,
      z: R.hoist.cleat.z - 0.2,
      r: 1.5,
      prio: 0.6,
      label: 'Cut the hoist rope',
      when: () => this.stage === 'boss' && !R.hoist.state,
      act: () => this.dropBale(),
    });
    U.add({
      id: 'press',
      x: R.press.lever.x,
      y: g.y + 1,
      z: R.press.lever.z,
      r: 1.6,
      prio: 0.8,
      label: 'Throw the press lever',
      when: () => this.stage === 'boss' && !R.press.drop && !!G.boss?.active,
      act: () => this.dropPress(),
    });
    U.add({
      id: 'fitting',
      x: g.x - 9.4,
      y: g.y + 1.2,
      z: g.z + 2.4,
      r: 1.8,
      label: 'Read the order',
      when: () => !F.fitting && this.stage !== 'boss',
      act: () => {
        F.fitting = 1;
        this.doc('fitting');
      },
    });
    this.triggers(at);
    if (n >= 1) for (const f of this.groupsFor(at)) this.spawn(f);
    this.people(at);
  }
  protected groupsFor(s: Stage) {
    return {
      pro: [],
      open: [],
      fight: [],
      forge: [],
      yard: ['yard'],
      gate: ['yard'],
      field: ['field'],
      forest: ['field', 'wood'],
      gin: ['wood'],
      boss: [],
      end: [],
    }[s] as string[];
  }
  spawn(g: string) {
    if (this.spawned.has(g)) return;
    this.spawned.add(g);
    const hard = settings.difficulty === 'harrowing',
      easy = settings.difficulty === 'story';
    if (g === 'yard') {
      this.foe('overseer', {
        id: 'y_o1',
        x: 9,
        z: 46,
        route: [
          [9, 46, 3],
          [2, 40, 1],
          [-10, 44, 3],
          [-6, 60, 1],
          [6, 62, 2],
        ],
      });
      this.foe('hollow', { id: 'y_h1', x: -9, z: 82, yaw: 0.5 });
      this.foe('hollow', { id: 'y_h2', x: -27, z: 80 });
      if (!easy) this.foe('hollow', { id: 'y_h3', x: 21, z: 78 });
      this.foe('hollow', { id: 'y_h4', x: -31, z: 86.2, dormant: true });
      const o = G.world.ref.oh;
      this.foe('hollow', { id: 'y_p1', x: o.x - 2.2, z: o.z - 3.2, still: true, yaw: 2.4 });
      if (!easy) this.foe('hollow', { id: 'y_p2', x: o.x - 1.4, z: o.z + 4.4, dormant: true });
      if (hard)
        this.foe('overseer', {
          id: 'y_o2',
          x: -24,
          z: 54,
          route: [
            [-24, 54, 3],
            [-30, 62, 2],
            [-14, 66, 2],
          ],
        });
    }
    if (g === 'gatewave2') {
      const o = this.foe('overseer', { id: 'gw_o', x: 38, z: 46 }, true);
      const d = this.foe('hound', { id: 'gw_d', x: 37, z: 44 }, true) as Hound | null;
      if (d && o) d.handler = o;
      if (this.helper()) this.say('Moses', 'Lamp by the big house. Here they come!');
    }
    if (g === 'gatewave') {
      this.foe('hollow', { id: 'gw_h1', x: -26, z: 40 }, true);
      if (!easy) this.foe('hollow', { id: 'gw_h2', x: -22, z: 34 }, true);
    }
    if (g === 'field') {
      const o = this.foe('overseer', {
        id: 'f_o1',
        x: 20,
        z: -1,
        route: [
          [20, -1, 3],
          [6, -6, 2],
          [-8, -4, 2],
          [4, 9, 2],
        ],
      });
      const d = this.foe('hound', { id: 'f_d1', x: 21, z: 0 }) as Hound | null;
      if (d) d.handler = o;
      this.foe('hollow', { id: 'f_h1', x: -4, z: 11, dormant: true });
      this.foe('hollow', { id: 'f_h2', x: 9, z: -12, dormant: true });
      if (!easy)
        this.foe('overseer', {
          id: 'f_o2',
          x: -26,
          z: -14,
          route: [
            [-26, -14, 4],
            [-20, 4, 2],
            [-34, 8, 2],
          ],
        });
    }
    if (g === 'wood') {
      this.foe('hollow', { id: 'w_h1', x: -7, z: -44 });
      this.foe('hollow', { id: 'w_h2', x: 5, z: -52, armored: true });
      this.foe('hollow', { id: 'w_b1', x: 30, z: -74, dormant: true });
      this.foe('hollow', { id: 'w_b2', x: 35, z: -84, dormant: true });
      if (!easy) this.foe('hollow', { id: 'w_h3', x: -8, z: -70 });
      const o = this.foe('overseer', {
        id: 'w_o1',
        x: 0,
        z: -104,
        route: [
          [0, -104, 2],
          [-9, -99, 2],
          [4, -114, 3],
        ],
      });
      const d = this.foe('hound', { id: 'w_d1', x: 2, z: -105 }) as Hound | null;
      if (d) d.handler = o;
      if (hard) {
        const e = this.foe('hound', { id: 'w_d2', x: 4, z: -106 }) as Hound | null;
        if (e) e.handler = o;
      }
    }
  }
  protected people(at: Stage) {
    if (DEMO) return;
    const n = ORDER.indexOf(at),
      F = this.flags,
      R = G.world.ref;
    const mk = (nm: 'dinah' | 'amos' | 'moses', x: number, z: number, y: number, idle = 'stand') => {
      const c = new Npc(nm, x, z, y);
      c.idle = idle;
      G.npcs.push(c);
      return c;
    };
    const beside = () => {
      const p = G.player,
        q = G.world.nav.nearest(p.pos.x + 1, p.pos.z + 1) || [p.pos.x, p.pos.z];
      this.mate = mk('moses', q[0], q[1], p.yaw);
      this.mate.follow();
    };
    if (n <= this.idx('gate') && !F.smoke) {
      this.folk.dinah = mk('dinah', R.smoke.x - 0.6, R.smoke.z - 0.9, 0, 'crouch');
      this.folk.amos = mk('amos', R.smoke.x + 0.8, R.smoke.z - 1.0, 0.2, 'crouch');
    }
    if (F.moses === 'known') this.mate = mk('moses', R.smoke.x + 3.2, R.smoke.z + 1.2, 1.2, 'crouch');
    const h = R.harbor;
    if (n >= this.idx('field') && n < this.idx('gin')) {
      this.folk.dinah = mk('dinah', h.x - 1.6, h.z - 1.4, 0.8);
      this.folk.amos = mk('amos', h.x + 1.7, h.z - 1.5, -0.6);
    }
    if (F.moses === 'with' || F.regroup) beside();
    else if (F.moses === 'ahead' && n >= this.idx('field')) this.mate = mk('moses', h.x - 0.2, h.z - 2.3, 0.2);
  }
  protected triggers(at: Stage) {
    const F = this.flags,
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
      'gate_see',
      ['yard'],
      () => this.inBox(-7, 9, 28, 38),
      () => {
        if (!F.gear && !G.inv.has('gear'))
          this.say('Isaiah', 'Gate runs off a chain drum. Somebody\u2019s had the wheel out of it.');
      },
    );
    t(
      'house_in',
      ['yard'],
      () => {
        const o = G.world.ref.oh;
        return Math.abs(G.player.pos.x - o.x) < o.hx - 0.3 && Math.abs(G.player.pos.z - o.z) < o.hz - 0.3;
      },
      () => {
        this.say('Isaiah', 'Twenty years I\u2019ve mended this house. The Colonel\u2019s office is on the south side.', 5);
        this.goal('Search Ashcroft\u2019s office.', G.world.ref.desk);
      },
    );
    t(
      'moses',
      ['yard'],
      () => {
        const o = G.world.ref.oh;
        return !!F.ledger && (Math.abs(G.player.pos.x - o.x) > o.hx + 0.9 || Math.abs(G.player.pos.z - o.z) > o.hz + 0.6);
      },
      () => {
        this.mate = new Npc('moses', G.player.pos.x, G.player.pos.z - 3, 0);
        G.npcs.push(this.mate);
        F.moses = 'known';
        G.cine.play(scenes.meetMoses(this), () => {
          this.learn('railroad');
          this.goal(
            G.inv.has('smokekey')
              ? 'Unlock the smokehouse.'
              : 'Free the people in the smokehouse. The key hangs by the back door.',
            G.inv.has('smokekey') ? { x: -34, z: 53 } : G.world.ref.keyhook,
          );
          this.checkpoint();
        });
      },
    );
    t(
      'smoke_near',
      ['yard', 'gate'],
      () => dist2(G.player.pos.x, G.player.pos.z, G.world.ref.smoke.x, G.world.ref.smoke.z) < 9 && !F.smoke,
      () => {
        sound.play('wood', { x: G.world.ref.smoke.x, y: 1, z: G.world.ref.smoke.z, v: 0.8 });
        if (!F.moses) this.say('Isaiah', 'Somebody\u2019s in the smokehouse. Somebody alive.');
      },
    );
    t(
      'stealth',
      ['yard'],
      () => this.inBox(-20, 20, 60, 98),
      () => bus.emit('tip', 'stealth'),
    );
    t(
      'field_in',
      ['gate', 'field'],
      () => G.player.pos.z < 26 && !!F.gate,
      () => {
        this.to('field');
      },
    );
    t(
      'cotton',
      ['field'],
      () => G.player.pos.z < 20,
      () => {
        bus.emit('tip', 'Crouch in the cotton and it closes over you. The ditch hides prints and scent.');
        this.learn('ginning');
      },
    );
    t(
      'wood_in',
      ['field'],
      () => G.player.pos.z < -22,
      () => {
        this.to('forest');
      },
    );
    t(
      'fork',
      ['forest'],
      () => dist2(G.player.pos.x, G.player.pos.z, 8, -60) < 7,
      () => {
        if (this.helper()) this.say('Moses', 'Not east. East road belongs to them.');
      },
    );
    t(
      'bog',
      ['forest'],
      () => this.inBox(24, 42, -96, -70),
      () => this.say('Isaiah', 'This is a drowning place. Turn back west.'),
    );
    t(
      'harbor',
      ['forest'],
      () => dist2(G.player.pos.x, G.player.pos.z, G.world.ref.harbor.x, G.world.ref.harbor.z) < 6.5,
      () => {
        if (!F.regroup) {
          F.regroup = 1;
          this.run(scenes.atHarbor(this));
        }
        if (!F.pot) this.goal('Search the hush harbor.', G.world.ref.harbor);
      },
    );
    t(
      'barn',
      ['forest'],
      () => G.player.pos.z < -96,
      () => {
        this.blaze(3);
        this.say(
          this.helper() ? 'Moses' : 'Isaiah',
          this.helper()
            ? 'That\u2019s the cotton barn, and it\u2019s burning. There\u2019s no way round it but the water.'
            : 'The cotton barn\u2019s on fire, and there\u2019s no way round it.',
          5,
        );
        this.goal('Go through the burning barn. The fence line is behind it.', { x: 4, z: -126 });
      },
    );
    t(
      'boss',
      ['gin'],
      () => G.player.pos.z < -129.5 && Math.abs(G.player.pos.x - 4) < 10.5,
      () => {
        delete F.t_boss;
        this.startBoss();
      },
    );
  }
  protected enter(s: Stage, loaded: boolean) {
    const R = G.world.ref,
      F = this.flags;
    if (s === 'pro') {
      this.pro.enter();
      return;
    }
    this.goal(OBJ[s] || '');
    if (s === 'fight' && this.dead.has('jeremiah')) {
      if (loaded) later(() => this.patrol(), 600);
      else this.patrol();
      return;
    }
    if (s === 'fight') {
      this.jeremiah = this.foe(
        'hollow',
        {
          id: 'jeremiah',
          x: scenes.JOS.x,
          z: scenes.JOS.z,
          cast: 'jeremiah',
          yaw: yawOf(G.player.pos.x - scenes.JOS.x, G.player.pos.z - scenes.JOS.z),
        },
        false,
      ) as Hollow;
      if (this.jeremiah) {
        this.jeremiah.nograb = true;
        this.jeremiah.maxHp = this.jeremiah.hp = 110;
        // the scene leaves him standing; from a saved game he gets up first
        if (loaded) this.jeremiah.begin('getup', 'h_rise', { fade: 30 });
        else this.jeremiah.cd = 1.3;
        this.jeremiah.know = { x: G.player.pos.x, z: G.player.pos.z, t: G.time };
        this.jeremiah.aware = 1.1;
        this.jeremiah.alert = 'hunting';
      }
      later(() => bus.emit('tip', 'melee'), 1200);
    }
    if (s === 'forge') {
      this.goal('The door is barred from outside. Find a way through it.', { x: R.hinges.x, z: R.hinges.z });
    }
    if (s === 'yard') {
      this.spawn('yard');
      this.learn('year');
      const o = R.oh;
      if (!F.ledger)
        this.goal(F.ohhint ? 'Go round to the back of the house.' : OBJ.yard!, {
          x: o.x + (F.ohhint ? o.hx + 1.5 : -o.hx - 2),
          z: o.z,
        });
      else if (!F.smoke) this.goal('Free the people in the smokehouse.', G.inv.has('smokekey') ? { x: -34, z: 53 } : R.keyhook);
      else this.gateGoal();
      if (!loaded) this.run(scenes.outside(this));
    }
    if (s === 'gate') {
      this.spawn('yard');
      if (!F.gate) {
        this.goal('Turn the crank until the gate is up.', R.drum);
        if (this.helper()) {
          this.say('Moses', 'I\u2019ll turn it. You keep them off my back.');
          this.mate!.walk(R.drum.x, R.drum.z + 0.75, true, () => {
            const d = this.mate!;
            d.mode = 'act';
            d.yaw = Math.PI;
            d.play('interact', true);
          });
        }
      }
    }
    if (s === 'field') {
      this.spawn('field');
      this.mk = { x: 0, z: -22 };
    }
    if (s === 'forest') {
      this.spawn('wood');
      this.mk = F.star ? { x: 4, z: -124 } : { x: -20, z: -88 };
      if (!loaded) {
        later(() => {
          this.say('Isaiah', 'Which way\u2019s north, with no sky to ask?');
          this.goal('Follow the track west to the hush harbor. The others are waiting there.', { x: -20, z: -88 });
        }, 1500);
      } else
        this.goal(
          F.star
            ? 'Keep the star ahead of you. Reach the cotton barn.'
            : F.pot
              ? 'Find the North Star.'
              : 'Go north through the trees.',
          this.mk!,
        );
    }
    if (s === 'gin') {
      this.blaze(3);
      this.mk = { x: 4, z: -134 };
      this.learn('collar');
    }
    if (s === 'end') {
      G.mode = 'end';
    }
  }
  /** have the music a stage may need decoded before it is needed */
  protected preludes(s: Stage) {
    const N: Partial<Record<Stage, Cue[]>> = {
      pro: ['sanctuary', 'sorrow'],
      open: ['dread', 'combat'],
      fight: ['combat', 'combat_high'],
      forge: ['explore', 'stealth'],
      yard: ['stealth', 'suspicion', 'pursuit', 'combat', 'reveal'],
      gate: ['pursuit', 'combat', 'combat_high'],
      field: ['stealth', 'pursuit', 'suspicion'],
      forest: ['sanctuary', 'north', 'combat'],
      gin: ['boss', 'triumph'],
      boss: ['boss', 'triumph', 'freedom'],
    };
    sound.preload(...(N[s] || []));
  }
  /** what the gate still needs, said plainly */
  gateGoal() {
    if (this.flags.gear || G.inv.has('gear')) this.goal('Raise the north gate, and make it loud.', { x: 0, z: 29 });
    else this.goal('Find the gate wheel in the corn crib.', { x: -31, z: 93 });
  }
  /** light the barn, a bale at a time */
  blaze(n: number) {
    this.fireOn = Math.max(this.fireOn, n);
    G.world.ref.barnFire.forEach((f: any, i: number) => {
      if (i < this.fireOn && !f.s.on) f.set(true);
    });
    G.world.ref.roofFire.set(true);
    G.stage.sky.u.glow.value.set(0, 0, -1, 0.4);
  }
  // ---- set pieces
  protected afterJeremiah() {
    if (this.stage !== 'fight') return;
    this.goal('');
    this.run(scenes.jeremiahGone(this));
  }
  /** the bar comes up: two patrol men, one after the other, and the first blow he strikes for himself */
  patrol() {
    if (this.stage !== 'fight') return;
    if (this.dead.has('cobb') && this.dead.has('teague')) {
      this.to('forge');
      return;
    }
    this.run(scenes.patrolComes(this));
  }
  /** four walls and one door: nobody backs out of it, or is knocked out of it, while it stands open */
  protected forgeRoom() {
    const z = G.world.ref.hinges.z + 0.36,
      p = G.player;
    if (p.pos.z < z) p.pos.z = z;
    for (const e of G.enemies) {
      if (e.id !== 'cobb' && e.id !== 'teague') continue;
      if (e.pos.z > z + 0.3) this.inside.add(e.id);
      const in1 = this.inside.has(e.id);
      e.arriving = !in1;
      if (in1 && e.pos.z < z) e.pos.z = z;
      if (e.alive) {
        if (!this.inside.has(e.id)) e.locked = Math.max(e.locked, 0.1);
        e.alert = 'engaged';
        e.aware = 1.4;
        e.know = { x: p.pos.x, z: p.pos.z, t: G.time };
      }
    }
  }
  inside = new Set<string>();
  /** through the door and in: the club men start outside it */
  clubman(id: string) {
    const R = G.world.ref;
    this.inside.delete(id);
    const e = this.foe(
      'overseer',
      { id, x: R.hinges.x + 0.45, z: R.hinges.z - 0.9, yaw: 0, club: true } as any,
      true,
    ) as Overseer | null;
    if (e) e.arriving = true;
    if (e) e.maxHp = e.hp = settings.difficulty === 'story' ? 130 : id === 'cobb' ? 200 : 230;
    return e;
  }
  beat: { n: number; t: number; hits: number; per: number; need: number; done?: () => void } | null = null;
  startBeat(done?: () => void, need = 4) {
    const R = G.world.ref;
    this.beat = { n: 0, t: 0, hits: 0, per: 1.25, need, done };
    G.player.freeze = false;
    G.player.act = 'cine';
    G.player.pos.x = R.anvil.x + 0.2;
    G.player.pos.z = R.anvil.z - 0.72;
    G.player.yaw = 0.0;
    G.player.vel.set(0, 0, 0);
    G.player.ch.an.set('both', 'forge', { loop: true, t: 0.4, rate: 0 });
    bus.emit('beat', this.beat);
    G.cam.yaw = 0.55;
    G.cam.pitch = -0.32;
  }
  protected tickBeat(dt: number) {
    const b = this.beat!,
      I = G.input,
      R = G.world.ref;
    b.t += dt / b.per;
    const p = G.player;
    p.act = 'cine';
    p.vel.set(0, 0, 0);
    if (b.t > 1.28) b.t = 0;
    if (I.hit.has('back') || I.hit.has('dodge')) {
      this.beat = null;
      p.end();
      bus.emit('beat', null);
      return;
    }
    if (I.hit.has('interact') || I.hit.has('fire') || I.hit.has('melee')) {
      const good = Math.abs(b.t - 1) < 0.17;
      p.ch.an.set('both', 'forge', { loop: false, restart: true, rate: 1.9, fade: 30 });
      later(() => {
        sound.play('anvil', { v: good ? 1 : 0.5, r: good ? 1 : 0.8 });
        G.stage.fx.sparks(R.anvil.x, R.anvil.y + 0.12, R.anvil.z, good ? 34 : 8, 0, 0.6, -0.3, good ? 1.4 : 0.8);
        G.cam.shake(good ? 0.3 : 0.12);
        I.rumble(good ? 0.8 : 0.3, 0.3, 90);
      }, 105);
      if (good) b.hits++;
      b.n++;
      b.t = 0;
      b.per = Math.max(0.85, b.per - 0.12);
      bus.emit('beat', b);
      if (b.hits >= b.need) {
        this.beat = null;
        bus.emit('beat', null);
        later(() => {
          p.end();
          if (b.done) return b.done();
          G.inv.add('punch', 1);
          bus.emit('got', { item: 'punch', n: 1 });
          sound.play('water', { v: 0.8 });
          for (let i = 0; i < 8; i++)
            G.stage.fx.smoke(R.anvil.x, R.anvil.y + 0.2, R.anvil.z + 1.6, { s: 0.3, a: 0.4, c: 0.5, v: 1.4 });
          this.say('Isaiah', 'Ugly. It\u2019ll do.');
          this.goal('Drive out the hinge pins.', { x: R.hinges.x, z: R.hinges.z });
        }, 600);
      }
    }
  }
  protected pins() {
    const R = G.world.ref,
      p = G.player;
    let k = 0;
    const hit = () => {
      if (
        !p.use(
          'hammer1',
          0.75,
          () => {
            k++;
            if (k < 3) hit();
            else {
              this.flags.door = 1;
              G.inv.take('punch');
              sound.play('irondoor', { x: R.hinges.x, y: 1, z: R.hinges.z, v: 1 });
              sound.play('woodfall', { x: R.hinges.x, y: 1, z: R.hinges.z, v: 1 });
              G.world.setDoor(R.door_smithy, true);
              G.stage.fx.dust(R.hinges.x + 0.4, 0.4, R.hinges.z - 0.4, 10);
              G.cam.shake(0.4);
              G.pursuit.noise(R.hinges.x, R.hinges.z, 16, 'iron');
              later(() => {
                if (this.stage === 'forge') G.cine.play(scenes.intoTheRain(this), () => this.to('yard'));
              }, 500);
            }
          },
          R.hinges,
        )
      )
        return;
      later(() => {
        sound.play('iron', { x: R.hinges.x, y: 1.4, z: R.hinges.z, v: 1 });
        G.stage.fx.sparks(R.hinges.x, 1.0 + (k % 2) * 0.7 + p.pos.y, R.hinges.z, 12, 0, 0.3, 0.6);
        G.cam.shake(0.18);
      }, 250);
    };
    hit();
  }
  bellK = 0;
  openSmoke() {
    const R = G.world.ref;
    if (this.flags.smoke) return;
    this.flags.smoke = 1;
    G.inv.take('smokekey');
    R.padlock.visible = false;
    G.world.setDoor(R.door_smoke, true);
    for (const n of [this.folk.dinah, this.folk.amos]) if (n) n.idle = 'stand';
    G.cine.play(scenes.freed(this), () => bus.emit('open', 'moses'));
  }
  protected struck(h: any) {
    const F = this.flags;
    if (h.col?.tag === 'door:smoke' && !F.smoke && F.moses) {
      this.smash = (this.smash || 0) + (h.heavy ? 2 : 1);
      sound.play('clang', { x: h.x, y: h.y, z: h.z, v: 1 });
      G.stage.fx.sparks(h.x, h.y, h.z, 18, 0, 0.3, 1);
      G.pursuit.noise(h.x, h.z, 24, 'iron');
      if (this.smash >= 4) {
        sound.play('iron', { v: 1 });
        F.brokeLock = 1;
        this.openSmoke();
      }
    }
    if (h.col?.tag === 'gate')
      this.once('gatehint', () => this.say('Isaiah', 'Two inches of oak. That\u2019s a job for the drum.'));
  }
  protected smash = 0;
  protected shot(h: any) {
    const W = G.world;
    const R = W.ref.hoist;
    if (this.stage === 'boss' && !R.state && Math.hypot(h.x - R.cleat.x, h.z - R.cleat.z) < 0.7 && h.y > R.y + 0.8)
      this.dropBale();
  }
  protected turn(dt: number, k: number) {
    const R = G.world.ref;
    if (this.flags.gate) return;
    if (this.crank === 0) this.spawn('gatewave');
    if (this.crank > 0.42) this.spawn('gatewave2');
    this.crank += (dt * k) / (settings.difficulty === 'story' ? 8 : 11.5);
    R.gate.h = 2.55 * clamp(this.crank);
    R.gate.leaf.position.y = R.gate.y0 + R.gate.h;
    R.drum.g1.rotation.x += dt * 1.6;
    R.drum.g2.rotation.x -= dt * 2.2;
    sound.play('ratchet', { x: R.drum.x, y: 1, z: R.drum.z, v: 0.8, gap: 0.5 });
    sound.play('chain', { x: 0, y: 2.5, z: 28, v: 0.5, gap: 0.9 });
    if (rnd.next() < dt * 1.2) G.pursuit.noise(R.drum.x, R.drum.z, 26, 'iron');
    bus.emit('crank', clamp(this.crank));
    if (this.crank >= 1) {
      this.flags.gate = 1;
      R.gate.open = true;
      R.gate.col.on = false;
      G.world.nav.bake(-4, 24, 4, 32);
      sound.play('slam', { x: 0, y: 2, z: 28, v: 0.8 });
      bus.emit('crank', -1);
      this.goal('Go through. North.', { x: 0, z: 20 });
      if (this.helper()) {
        const d = this.mate!;
        d.stop();
        d.follow();
        this.say('Moses', 'It\u2019s up! Move!');
      } else this.say('Isaiah', 'It\u2019s up.');
    }
  }
  protected startBoss() {
    const R = G.world.ref;
    this.checkpoint();
    if (G.boss) return;
    G.mercy = Math.max(0.5, 0.88 - 0.1 * (this.flags.bossTries || 0));
    G.boss = new Warden(R.gin.x, R.gin.z - 5.2, 0);
    this.stage = 'boss';
    bus.emit('stage', 'boss');
    this.goal(OBJ.boss!);
    this.blaze(3);
    if (this.helper()) {
      this.mate!.put(R.gin.x - 6.4, R.gin.z + 5.6, Math.PI);
      this.mate!.stay();
    }
    const again = this.flags.sawBoss;
    this.flags.sawBoss = 1;
    if (this.last) this.last.flags.sawBoss = 1;
    G.cine.play(again ? scenes.wardenAgain() : scenes.wardenRises(this), () => {
      G.boss!.active = true;
      G.boss!.act = 'idle';
      G.boss!.cd = 1.2;
      for (const id of ['gin', 'gin2']) G.world.setDoor(R['door_' + id], false);
      sound.play('door', { v: 1 });
    });
  }
  protected dropBale() {
    const h = G.world.ref.hoist;
    if (h.state) return;
    h.state = 1;
    h.v = 0;
    sound.play('whoosh', { x: h.x, y: 3, z: h.z, v: 1, r: 0.6 });
    sound.play('chain', { v: 0.7 });
  }
  protected dropPress() {
    const p = G.world.ref.press;
    p.drop = true;
    p.v = 0;
    p.t = 0;
    sound.play('ratchet', { v: 1 });
    sound.play('chain', { v: 1 });
  }
  protected bossPhase(p: number) {
    const F = G.world.ref.barnFire;
    if ((p === 2 || p === 3) && G.boss) {
      const g = G.world.ref.gin;
      const at = G.world.nav.nearest(g.x + (p === 2 ? -3 : 3), g.z + 2) || [g.x, g.z];
      G.use.item('boss_salve' + p, 'salve', 1, at[0], null, at[1], true);
      G.use.item('boss_shot' + p, p === 2 ? 'ball' : 'shell', p === 2 ? 6 : 4, at[0] + 0.5, null, at[1] + 0.3, true);
    }
    if (p === 2) {
      this.fireOn = 4;
      this.say(
        this.helper() ? 'Moses' : 'Isaiah',
        this.helper()
          ? 'That bale on the hoist! Get him under it!'
          : 'Fire\u2019s in the lint. That bale on the hoist would flatten a mule.',
        5,
      );
    }
    if (p === 3) {
      this.fireOn = 6;
      this.say('Silas Rusk', 'Nobody walks off my count. Nobody!', 3);
    }
    if (p === 4) {
      this.fireOn = 7;
      this.goal('Drop the cotton press on him, or finish it with the hammer.', G.world.ref.press);
      this.say(
        this.helper() ? 'Moses' : 'Isaiah',
        this.helper()
          ? 'The press! Isaiah, the press!'
          : 'Still standing. The press, then. Five hundred pounds of screw and oak.',
        5,
      );
      if (this.helper()) this.mate!.play('point', false);
    }
    F.forEach((f: any, i: number) => {
      if (i < this.fireOn && !f.s.on) {
        f.set(true);
        sound.play('ignite', { x: f.x, y: 1, z: f.z, v: 1 });
      }
    });
  }
  /** the star puzzle: stand under open sky, look for it, hold steady */
  protected star(dt: number) {
    const F = this.flags,
      h = G.world.ref.harbor;
    const near = this.stage === 'forest' && !F.star && dist2(G.player.pos.x, G.player.pos.z, h.x, h.z) < 9;
    const want =
      near && F.pot
        ? 1
        : F.star && this.stage === 'forest'
          ? 0.55
          : this.stage === 'pro'
            ? [0.75, 0.6, 0.35, 0.7][this.flags.pro || 0]
            : near
              ? 0.45
              : this.stage === 'forest' && !F.star
                ? 0.2
                : 0.42;
    const u = G.stage.sky.u.clear;
    u.value = damp(u.value, want, 0.5, dt);
    if (!near || !F.pot) return;
    this.once('starTip', () => {
      bus.emit(
        'tip',
        'The cloud is breaking. Look up and north for the crooked W of five stars. The North Star stands alone beneath it. Hold your gaze on it.',
      );
    });
    const d = G.cam.fwd.dot(POLARIS);
    if (d > 0.9935 && u.value > 0.6 && G.pursuit.level < 5) {
      this.starHold += dt;
      bus.emit('star', clamp(this.starHold / 1.6));
      if (this.starHold > 1.6) {
        F.star = 1;
        bus.emit('star', -1);
        this.learn('star');
        this.say('Isaiah', 'There you are.');
        sound.play('bell', { v: 0.12, r: 0.5 });
        this.goal('Keep the star ahead of you. Reach the cotton barn.', { x: 4, z: -124 });
        this.checkpoint();
      }
    } else {
      this.starHold = Math.max(0, this.starHold - dt * 2);
      bus.emit('star', clamp(this.starHold / 1.6));
    }
  }
  /** background scenes, the next thing waiting to happen, and work at an anvil */
  protected flow(dt: number) {
    if (this.bg && G.mode === 'play') {
      this.bgWait -= dt;
      let n = 0;
      while (this.bg && this.bgWait <= 0 && n++ < 50) {
        const r = this.bg.next();
        if (r.done) this.bg = null;
        else this.bgWait = r.value as number;
      }
    }
    if (G.mode !== 'play') return;
    // the ground itself is worth something: say so once, when it would help
    const p = G.player,
      foe = G.enemies.some((e) => e.alive && !(e as any).hiddenFoe && dist2(e.pos.x, e.pos.z, p.pos.x, p.pos.z) < 24);
    const pad = G.input.device === 'touch' ? '' : G.input.label('crouch');
    if (foe && p.near4 && p.gun4 && !p.cv && this.stage !== 'fight' && (settings.known.cover || 0) < 2)
      this.once('hint_cover2', () =>
        bus.emit(
          'tip',
          pad
            ? `Cover close by. Press [${pad}] and he runs to it and gets behind it.`
            : 'Cover close by. When the Crouch button lights up and says Cover, tap it and he runs to it and gets behind it.',
        ),
      );
    else if (p.cv && foe && (settings.known.cover || 0) < 4)
      this.once('hint_cover3', () =>
        bus.emit(
          'tip',
          pad
            ? `Aim to lean out. Push toward other cover and press [${pad}] again to run to it. Walk away to leave.`
            : 'Aim or Fire to lean out. Push the stick toward other cover and tap Move to run to it. Walk away to leave.',
        ),
      );
    else if (foe && G.use.cur?.id === 'mud')
      this.once('hint_mud', () => bus.emit('tip', 'This ground is wet. Get down and cover yourself in it, and lie still.'));
    for (let i = 0; i < this.trig.length; i++) {
      const t = this.trig[i];
      if (t.f()) {
        this.trig.splice(i, 1);
        t.act();
        break;
      }
    }
    if (this.beat) this.tickBeat(dt);
  }
  update(dt: number) {
    this.flow(dt);
    if (this.stage === 'fight') this.forgeRoom();
    if (G.mode === 'play') {
      this.star(dt);
      if (this.stage === 'boss' && G.boss?.active && G.boss.alive && (this.order -= dt) < 0) {
        this.order = rnd.range(11, 18);
        this.say('Silas Rusk', rnd.pick(ORDERS), 1.8);
      }
      if (this.stage === 'gate' && this.helper() && this.mate!.mode === 'act') this.turn(dt, 0.8);
      if (G.input.hit.has('command') && this.helper()) this.command();
      this.tidy();
    }
    this.machines(dt);
    this.weather(dt);
    this.score(dt);
  }
  command() {
    const d = this.mate!;
    if (d.mode === 'follow') {
      d.stay();
      this.say('Moses', 'I\u2019ll hold here.');
    } else if (d.mode === 'stay' && this.stage !== 'boss') {
      d.follow();
      this.say('Moses', 'Right behind you.');
    }
  }
  /** forget foes the story has left behind */
  protected tidy() {
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      const far = dist2(e.pos.x, e.pos.z, G.player.pos.x, G.player.pos.z);
      if ((!e.alive && e.deadT > 45 && far > 25) || (far > 95 && this.idx() >= this.idx('forest'))) {
        e.dispose();
        G.enemies.splice(i, 1);
      }
    }
  }
  protected machines(dt: number) {
    const R = G.world.ref;
    const h = R.hoist;
    if (h.state === 1) {
      h.v += 14 * dt;
      h.bale.position.y -= h.v * dt;
      if (h.bale.position.y <= h.y + 0.02) {
        h.bale.position.y = h.y + 0.02;
        h.state = 2;
        sound.play('crash', { x: h.x, y: 0.5, z: h.z, v: 1, ref: 8 });
        G.cam.shake(0.8);
        G.stage.fx.dust(h.x, h.y + 0.3, h.z, 24, 0.45, 0.8);
        G.boss?.bale(h.x, h.z);
        if (dist2(G.player.pos.x, G.player.pos.z, h.x, h.z) < 1.3) G.player.hit(40, h.x, h.z, { heavy: true });
        G.world.col.add({
          x: h.x,
          z: h.z,
          hx: 0.65,
          hz: 1.0,
          y0: h.y - 0.2,
          y1: h.y + 1.1,
          sight: false,
          vault: true,
          tag: 'bale',
        } as any);
        G.world.nav.bake(h.x - 2, h.z - 2, h.x + 2, h.z + 2);
      }
    }
    const p = R.press;
    if (p.drop) {
      p.t += dt;
      if (p.t < 0.75) {
        p.v += 16 * dt;
        const lo = p.y + 0.62;
        p.block.position.y = Math.max(lo, p.block.position.y - p.v * dt);
        if (p.block.position.y <= lo && !p.done) {
          p.done = true;
          sound.play('slam', { x: p.x, y: 1, z: p.z, v: 1, ref: 9 });
          G.cam.shake(0.7);
          G.stage.fx.dust(p.x, p.y + 0.5, p.z, 14, 0.3, 0.6);
          const b = G.boss;
          if (b?.active && b.alive && dist2(b.pos.x, b.pos.z, p.x, p.z) < 2.0) {
            b.crush();
          } else if (this.stage === 'boss')
            this.say(
              this.helper() ? 'Moses' : 'Isaiah',
              this.helper() ? 'Missed him! It\u2019s winding back up!' : 'Missed. It\u2019s winding back.',
            );
          if (dist2(G.player.pos.x, G.player.pos.z, p.x, p.z) < 1.1) G.player.hit(55, p.x, p.z, { heavy: true });
        }
      } else if (p.t > 1.6) {
        p.block.position.y = Math.min(p.y0, p.block.position.y + dt * 0.55);
        if (p.block.position.y >= p.y0 - 0.01) {
          p.drop = false;
          p.done = false;
        } else sound.play('ratchet', { x: p.x, y: 2, z: p.z, v: 0.5, gap: 0.55 });
      }
    }
    if (this.bellK > 0) {
      this.bellK -= dt * 0.25;
      R.bell.rotation.z = Math.sin(G.time * 5) * 0.5 * Math.max(0, this.bellK);
    }
    if (this.stage === 'boss' || this.stage === 'gin')
      for (let i = 0; i < Math.min(this.fireOn, R.barnFire.length); i++) {
        const f = R.barnFire[i];
        if (dist2(f.x, f.z, G.player.pos.x, G.player.pos.z) < 1.15 && G.mode === 'play') {
          this.burnT -= dt;
          if (this.burnT < 0) {
            this.burnT = 0.7;
            G.player.hit(4 * G.mercy, f.x, f.z, { through: true });
          }
        }
        for (const e of G.enemies) if (e.alive && dist2(f.x, f.z, e.pos.x, e.pos.z) < 1.2) e.onFire = 2;
      }
    const c = (G.world.mats.coal as any).uniforms;
    c.heat.value = damp(
      c.heat.value,
      this.stage === 'forge' || this.stage === 'open' || this.stage === 'fight' || this.stage === 'pro'
        ? 0.42 + this.heat * 0.5
        : 0.4,
      2,
      dt,
    );
    if (this.stage === 'forge') R.forgeLight.power = 17 + this.heat * 12;
  }
  protected burnT = 0;
  flick = 0;
  protected weather(dt: number) {
    const z = G.player.pos.z,
      s = G.stage;
    const st = this.stage;
    const rain =
      st === 'pro'
        ? 0
        : st === 'forest'
          ? this.flags.star
            ? 0.25
            : 0.55
          : st === 'end' || st === 'boss' || st === 'gin'
            ? 0.12
            : st === 'field'
              ? 0.8
              : 1;
    s.rain.u.amount.value = st === 'pro' ? 0 : damp(s.rain.u.amount.value, rain, 0.25, dt);
    const inside = s.rain.indoors(s.cam.position.x, s.cam.position.y, s.cam.position.z);
    const col = z > 28 ? 0x25446f : z > -20 ? 0x27497a : z > -112 ? 0x1d4052 : z > -150 ? 0x2b3a58 : 0x24505f;
    s.lift = damp(
      s.lift,
      st === 'boss' && inside ? 1.7 : inside || st === 'pro' ? 1 : z < -25 ? 3.1 : z < 28 ? 2.7 : 2.45,
      1.5,
      dt,
    );
    s.fogTo.c.set(col);
    s.fogTo.d = (z > 28 ? 0.013 : z > -20 ? 0.011 : z > -112 ? 0.02 : z > -150 ? 0.014 : 0.024) * (inside ? 0.6 : 1);
    if (st === 'pro') {
      const H = [
        [0xc9b68c, 0.0052],
        [0x8f5a55, 0.0075],
        [0xd2c4aa, 0.0075],
        [0x24303b, 0.015],
      ][this.flags.pro || 0];
      s.fogTo.c.set(H[0]);
      s.fogTo.d = H[1];
    }
    if (st === 'boss' || st === 'end' || (this.fireOn && z < -112)) {
      s.fogTo.c.set(0x6a3018);
      s.fogTo.d = (inside ? 0.006 : 0.011) + 0.0012 * this.fireOn;
    }
    this.thunder -= dt;
    if (this.thunder < 0 && rain > 0.4) {
      this.thunder = rnd.range(14, 34);
      s.lightning();
      sound.play('thunder', { v: 0.8, delay: rnd.range(0.6, 2.4), wet: 0.4 });
    }
    this.owl -= dt;
    if (this.owl < 0) {
      this.owl = rnd.range(11, 26);
      const a = rnd.range(0, 6.28);
      const n =
        st === 'forest'
          ? rnd.pick(['owl', 'crow', 'frog'])
          : st === 'pro'
            ? ['crow', 'frog', 'crow', 'owl'][this.flags.pro || 0]
            : 'owl';
      sound.play(n, { x: G.player.pos.x + Math.sin(a) * 22, y: 6, z: z + Math.cos(a) * 22, v: 0.6 });
    }
    sound.indoor = damp(sound.indoor, inside ? 1 : 0, 3, dt);
    if (G.mode === 'title') return;
    const near = clamp(1 - Math.abs(z + 170) / 70);
    sound.loop('rain', 'L_rain', rain * (inside ? 0.34 : 0.72));
    sound.loop('wind', 'L_wind', inside ? 0.12 : 0.34);
    sound.loop('crick', 'L_crickets', (1 - rain * 0.8) * (z < 28 || st === 'pro' ? 0.3 : 0.06));
    sound.loop('swamp', 'L_swamp', near * 0.6);
    const d = Math.hypot(z + 75, 0);
    sound.loop('creek', 'L_water', clamp(1 - d / 22) * 0.5);
    sound.loop('inferno', 'L_inferno', this.fireOn && z < -110 && z > -176 ? clamp(this.fireOn / 7) * 0.85 : 0);
    sound.loop(
      'fire',
      'L_fire',
      clamp(1 - dist2(G.player.pos.x, z, G.world.ref.forge.x, G.world.ref.forge.z) / 11) * 0.7 +
        clamp(1 - dist2(G.player.pos.x, z, -7, -188) / 9) * 0.5,
    );
  }
  /** scenes may name the music for themselves; otherwise it follows danger, place and story */
  cue: Want | null = null;
  protected fightT = 0;
  protected hotT = 0;
  /** what a quiet stretch of this chapter sounds like, if not the usual */
  protected mood(): Want | null {
    return null;
  }
  protected score(dt: number) {
    const st = this.stage,
      p = G.player,
      E = G.enemies.filter((e) => e.alive && !(e as any).hiddenFoe && !((e as any).dormant && e.alert === 'unaware'));
    const at = (k: string) => E.filter((e) => e.alert === k).length;
    const fighting = E.filter((e) => e.alert === 'engaged' && dist2(e.pos.x, e.pos.z, p.pos.x, p.pos.z) < 14).length;
    let near = 99;
    for (const e of E) near = Math.min(near, dist2(e.pos.x, e.pos.z, p.pos.x, p.pos.z));
    this.fightT = fighting ? 3 : Math.max(0, this.fightT - dt);
    this.hotT = fighting >= 3 || (fighting && p.hp < 35) ? 6 : Math.max(0, this.hotT - dt);
    const o = G.world.ref.oh,
      house = !!o && Math.abs(p.pos.x - o.x) < o.hx && Math.abs(p.pos.z - o.z) < o.hz;
    const mood = this.mood();
    let t: Want = 'none',
      k = 0.5;
    if (G.mode === 'dead') t = 'none';
    else if (this.cue !== null) t = this.cue;
    else if (st === 'end') t = 'freedom';
    else if (st === 'pro') t = (this.flags.pro || 0) < 2 ? 'sanctuary' : 'sorrow';
    else if (st === 'open') t = 'none';
    else if (
      st === 'boss' ||
      st === 'widow' ||
      st === 'hunt' ||
      st === 'yoke' ||
      st === 'mirrors' ||
      st === 'iron8' ||
      st === 'heart9'
    )
      t = G.boss?.active && G.boss.alive ? 'boss' : 'none';
    else if (this.fightT > 0) {
      t = this.hotT > 0 ? 'combat_high' : 'combat';
      k = 1;
    } else if (at('hunting') || G.pursuit.level >= 5) {
      t = 'pursuit';
      k = clamp(1.25 - near / 40, 0.35, 1);
    } else if (at('suspicious') || at('investigating') || at('searching') || G.pursuit.level >= 2) {
      t = 'suspicion';
      k = clamp(1.1 - near / 26, 0.3, 1);
    } else if (house) {
      t = 'dread';
      k = clamp(1 - near / 14, 0.25, 0.9);
    } else if (near < (p.crouching ? 22 : 13)) {
      t = 'stealth';
      k = clamp(1.1 - near / 20, 0.25, 0.9);
    } else if (mood) t = mood;
    else if (st === 'fight') t = 'dread';
    else if (st === 'forest' && dist2(p.pos.x, p.pos.z, G.world.ref.harbor.x, G.world.ref.harbor.z) < 9 && !this.flags.star)
      t = 'sanctuary';
    else if ((st === 'forest' || st === 'gin') && this.flags.star) t = 'north';
    // leave room for the rain: the quiet piece comes and goes
    else if (G.pursuit.calm > 5) t = Math.sin(G.time * 0.021) > -0.35 ? 'explore' : 'none';
    if (sound.score) sound.score.intensity = k;
    sound.music(t, dt);
  }
  finish() {
    this.stage = 'end';
    G.mode = 'end';
    bus.emit('stage', 'end');
    bus.emit('chapterend');
  }
}
export { DOCS, T, yawOf, WATER };
