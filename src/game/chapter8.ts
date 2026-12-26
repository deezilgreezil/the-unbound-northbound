import * as T from 'three';
import { G, later, newStats } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Want } from '../audio/score';
import { clamp, damp, dist2, rnd } from '../core/math';
import { Enforcer } from '../actors/enforcer';
import { Hand } from '../actors/foes';
import { Ironbound } from '../actors/ironbound';
import type { Enemy } from '../actors/enemy';
import { Npc } from '../actors/npc';
import type { CastName } from '../actors/character';
import { Chapter, type SaveState, type Stage, type Stage8 } from './chapter1';
import { freshInv, type InvState } from './inventory';
import { settings } from '../core/settings';
import { BUNK, CAST, CELL8, COOK, COUNT, HELVE, RUNS, SPOUT, STACK, TOP } from '../world/harrow';
import * as scenes from './scenes8';
export const ORDER8: Stage[] = ['ridge8', 'bridge8', 'quart8', 'pay8', 'iron8', 'boy8', 'end'];
const Q = Math.PI / 2;
const KIT = (): InvState => ({
  ...freshInv(),
  slots: [
    { id: 'hammer', n: 1 },
    { id: 'knife', n: 1 },
    { id: 'revolver', n: 1 },
    { id: 'shotgun', n: 1 },
    { id: 'ball', n: 12 },
    { id: 'shell', n: 6 },
    { id: 'salve', n: 2 },
    { id: 'cloth', n: 1 },
  ],
  quest: ['star', 'names'],
  mags: { revolver: 5, shotgun: 2 },
  quick: ['hammer', 'revolver', 'shotgun', 'knife'],
  up: ['awake', 'aware', 'resist'],
});
const NAMES: Record<string, string> = {
  Viney: 'viney',
  'Ambrose Tull': 'ambrose',
  Cyrus: 'cyrus',
  Tobias: 'tobias',
  Royal: 'royal',
  Dovie: 'dovie',
};
const FOLK = ['ambrose', 'viney', 'royal', 'tobias', 'dovie', 'cyrus'];
/** how far it is from a point to where the iron runs, and whether it has got that far */
function toRun(x: number, z: number, t: number) {
  let b = 99;
  for (const q of RUNS) {
    const f = clamp((t - q.t0) / (q.t1 - q.t0));
    if (f <= 0) continue;
    const ex = q.a[0] + (q.b[0] - q.a[0]) * f,
      ez = q.a[1] + (q.b[1] - q.a[1]) * f,
      dx = ex - q.a[0],
      dz = ez - q.a[1],
      l = dx * dx + dz * dz || 1e-6,
      k = clamp(((x - q.a[0]) * dx + (z - q.a[1]) * dz) / l);
    b = Math.min(b, Math.hypot(x - q.a[0] - dx * k, z - q.a[1] - dz * k));
  }
  return b;
}
/** how long the iron runs, and how long before there is enough to run again */
const RUN = 8,
  FILL = 17;
/** a wheelbarrow, with something in it */
function barrow(kind: 'ore' | 'coal' | 'pigs') {
  const g = new T.Group(),
    M = G.world.mats as any,
    add = (m: T.Material, x: number, y: number, z: number, a: number, b: number, c: number, rx = 0) => {
      const q = new T.Mesh(new T.BoxGeometry(a, b, c), m);
      q.position.set(x, y, z);
      q.rotation.x = rx;
      g.add(q);
      return q;
    };
  const wood = barrow.wood || (barrow.wood = new T.MeshStandardMaterial({ map: M.planks.map, color: 0x9a7a58, roughness: 0.9 })),
    iron = barrow.iron || (barrow.iron = new T.MeshStandardMaterial({ color: 0x3c3a40, roughness: 0.7 })),
    load = new T.MeshStandardMaterial({ color: kind === 'ore' ? 0x6a3826 : kind === 'coal' ? 0x17161a : 0x4a4850, roughness: 0.95 });
  add(wood, 0, 0.52, 0.35, 0.6, 0.05, 0.85);
  for (const s of [-1, 1]) {
    add(wood, s * 0.3, 0.66, 0.35, 0.05, 0.3, 0.9);
    add(wood, s * 0.27, 0.6, -0.35, 0.05, 0.06, 0.9, -0.14);
    add(wood, s * 0.24, 0.24, 0.0, 0.05, 0.5, 0.05);
  }
  add(wood, 0, 0.66, 0.78, 0.6, 0.3, 0.05);
  const w = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.07, 12).rotateZ(Q), iron);
  w.position.set(0, 0.24, 0.95);
  g.add(w);
  if (kind === 'pigs') for (let k = 0; k < 4; k++) add(load, -0.2 + k * 0.13, 0.66 + (k % 2) * 0.08, 0.35, 0.11, 0.1, 1.0);
  else for (let k = 0; k < 7; k++) add(load, Math.sin(k * 2.3) * 0.17, 0.68 + (k % 3) * 0.06, 0.35 + Math.cos(k * 1.7) * 0.26, 0.24, 0.2, 0.24, k).rotation.y = k;
  return g;
}
barrow.wood = null as T.Material | null;
barrow.iron = null as T.Material | null;
/** Chapter Eight, The Foundry */
export class Chapter8 extends Chapter {
  n = 8;
  guards = 'Works guard';
  who8: Record<string, Npc> = {};
  /** seconds since the plug was struck, or -1 */
  tap = -1;
  fill = 0;
  /** the great hammer: 1 up, 0 down */
  ham = { k: 1, fall: false, v: 0, cool: 0 };
  water = { t: 0, cool: 0 };
  /** strokes on the blank */
  private blows = 0;
  hot8 = false;
  private singe = 0;
  private helpT = 0;
  private near: T.Object3D[] = [];
  /** the last of the lamps is out */
  gone8 = false;
  private glare: [any, T.Material][] = [];
  private lift8 = 0;
  constructor() {
    super();
    const on = (k: string, f: (v: any) => void) => bus.on(k, (v: any) => G.ch === (this as any) && f(v));
    on('stirred', () => {
      this.once('h8_stir', () => {
        this.say('Isaiah', 'They\u2019ve stopped. They\u2019ve all stopped.', 1.8);
        bus.emit('tip', 'The ones at work do not mind you until they are struck, run into, or leaned on. When one stops, those near it stop too.');
      });
    });
    on('collared', () => this.once('h8_collar', () => bus.emit('tip', 'Heavy hammer blows break the lock on an iron collar.')));
    on('disrupted', () => {
      this.flags.broke8 = (this.flags.broke8 || 0) + 1;
      if (this.flags.broke8 === 1) this.say('Isaiah', 'Let go. You can let go.', 1.8);
    });
    on('ironplate', (n: number) => {
      this.flags.plates8 = n;
      if (n === 5) this.say('Isaiah', 'That\u2019s one.', 1.1);
      else if (n && rnd.next() < 0.5) this.say('Isaiah', rnd.pick(['Off.', 'And that one.', 'You feel that? That\u2019s air.']), 1.2);
    });
    on('ironphase', (p: number) => {
      this.checkpointSoon();
      const x = p === 2 ? -5.4 : 10.8,
        z = p === 2 ? -19.4 : -9.8;
      G.use.item('8b_salve' + p, 'salve', 1, x, 0.06, z, true);
      G.use.item('8b_shot' + p, p === 2 ? 'ball' : 'shell', p === 2 ? 6 : 4, x + 0.7, 0.06, z + 0.3, true);
      if (p === 2) {
        later(() => this.say('Ephraim Harrow', 'Mine! All of it! Mine!', 1.8), 700);
        if (this.flags.hands8) later(() => this.scald(), 3400);
        later(() => this.adds(settings.difficulty === 'story' ? 1 : 2), 5200);
      } else later(() => this.say('Isaiah', 'There you are. There\u2019s only a man under it.', 2.4), 900);
    });
    on('irondoes', (k: string) => {
      const F = this.flags;
      if (k === 'cold') {
        F.cold8 = (F.cold8 || 0) + 1;
        if (F.cold8 === 1) {
          this.say('Isaiah', 'Cold. I might as well hit the stack.', 2);
          this.how(0);
        } else if (F.cold8 === 6 || F.cold8 === 14) this.how(0);
      }
      if (k === 'hot') {
        this.once('h8_hot', () => {
          this.say('Isaiah', 'That\u2019s cherry. Now.', 1.4);
          this.how(1);
        });
      }
      if (k === 'quenched') this.once('h8_wet', () => this.say('Isaiah', 'Heard it crack. It\u2019s glass now.', 1.8));
      if (k === 'hook') this.once('h8_hook', () => bus.emit('tip', 'Guard turns his chain aside. If it lands, it pulls you in to him.'));
      if (k === 'wind') this.once('h8_wind', () => bus.emit('tip', 'He is about to charge. Put a post, a wall or a run of hot iron between you, and step aside late.'));
      if (k === 'crash') this.once('h8_crash', () => this.say('Isaiah', 'That post was here before you.', 1.6));
    });
    on('ironspent', () => {
      this.cue = 'none';
      this.clearFoes();
      G.pursuit.reset();
      this.goal('Finish it, under his own hammer.', G.boss ? { x: G.boss.pos.x, z: G.boss.pos.z } : undefined);
    });
  }
  private how(k: number) {
    bus.emit(
      'tip',
      k
        ? 'He is hot, and the iron will move. Heavy hammer blows take a plate off him. The great hammer takes two, and so does cold water.'
        : 'Cold iron turns everything. Strike the clay out of the furnace at the north end and get him to stand in what runs out.',
    );
  }
  helper() {
    return false;
  }
  idx(s: Stage = this.stage) {
    return ORDER8.indexOf(s);
  }
  say(who: string, t: string, d?: number) {
    super.say(who, t, d);
    this.who8[NAMES[who]]?.talk(d ?? 1.3 + t.length * 0.05);
  }
  // ---------------------------------------------------------------- beginning
  start(c7: SaveState | null) {
    const o = c7?.flags || {};
    this.flags = {
      told: o.told ?? 1,
      caleb: o.caleb ?? 'beside',
      names5: o.names5 ?? 1,
      abby: o.abby ?? 1,
      books7: o.books7 ?? 1,
      hint_over: 1,
      hint_bare: 1,
      ...(c7 ? { hint_kneel: 1, hint_bleed: 1, hint_stir: 1, hint_fists: 1, hint_cover: 1, hint_mud: 1, h8_collar: 1 } : {}),
    };
    this.dead.clear();
    this.headshots = 0;
    G.stats = newStats();
    G.use.taken.clear();
    this.stage = 'ridge8';
    this.reset();
    G.inv.load(c7 ? c7.inv : KIT());
    for (const w of ['knife', 'revolver', 'shotgun']) if (!G.inv.has(w)) G.inv.add(w, 1);
    for (const u of ['awake', 'aware', 'resist']) if (!G.inv.s.up.includes(u)) G.inv.s.up.push(u);
    if (G.inv.count('ball') < 8) G.inv.add('ball', 8 - G.inv.count('ball'));
    if (G.inv.count('shell') < 4) G.inv.add('shell', 4 - G.inv.count('shell'));
    if (!G.inv.count('salve')) G.inv.add('salve', 1);
    const p = G.player,
      s = G.world.ref.start;
    p.hp = 100;
    p.stam = 100;
    p.bleeding = false;
    p.reset(s.x, s.z, 0);
    this.build('ridge8');
    this.preludes('ridge8');
    this.spawn('pits8');
    G.stage.fogNow();
    G.cine.play(scenes.hill(this), () => {
      this.enter('ridge8', false);
      this.checkpoint();
      this.learn('colliers');
    });
  }
  async newGame() {
    this.start(null);
  }
  hour(h: 'dusk' | 'gold' | 'night' | 'morning') {
    G.stage.setHour(h);
    G.world.daylight(h === 'gold' || h === 'morning');
  }
  protected reset() {
    super.resetBase();
    const R = G.world.ref,
      F = this.flags;
    G.stage.setHour('night');
    G.world.daylight(false);
    this.who8 = {};
    this.near = [];
    this.tap = -1;
    this.fill = 0;
    this.ham = { k: 1, fall: false, v: 0, cool: 0 };
    this.water = { t: 0, cool: 0 };
    this.blows = 0;
    this.hot8 = false;
    this.gone8 = false;
    this.lift8 = 0;
    this.eyes8(null, false);
    R.throat.set(true);
    R.tap8.glow.on = R.tap8.eye.visible = true;
    R.iron8.set(0, 0);
    R.helve8.set(this.idx() > 4 ? 0 : 0.95);
    R.turn8.on = this.idx() < 5;
    R.spout8.fall.visible = false;
    R.spout8.gate.position.y = 4.6;
    R.drop8.set(this.idx() > 4 ? 1 : 0);
    R.gate8.set(!!F.gate8);
    this.shut(false);
    for (const l of R.lamps8) {
      l.s.on = true;
      l.m.visible = true;
      if (l.halo) l.halo.m.visible = true;
    }
    G.world.setDoor(R.door_bunk8, !!F.bunk8, true);
    G.world.setDoor(R.door_count8, !!F.open8, true);
  }
  leave() {
    this.who8 = {};
    this.near = [];
    this.eyes8(null, false);
  }
  wipe() {
    super.wipe();
    this.who8 = {};
  }
  async retry() {
    const F = this.flags,
      l = this.last;
    if (l) {
      if (this.stage === 'iron8') {
        F.irontries = (F.irontries || 0) + 1;
        l.flags.irontries = F.irontries;
        // what has come off him stays off
        if (settings.difficulty !== 'harrowing' || F.irontries > 2) l.flags.plates8 = F.plates8 = Math.min(F.plates8 ?? 6, (G.boss as any)?.left ?? 6);
        if (F.plates8 === 0 && (G.boss as any)?.body) F.body8 = l.flags.body8 = Math.round((G.boss as any).body + 90);
        for (const k of ['cold8', 'burnt8', 'h8_hot', 'h8_hook', 'h8_wind']) if (F[k]) l.flags[k] = F[k];
        l.p.hp = 100;
      }
      if (!l.inv.slots.some((s) => s.id === 'salve')) l.inv.slots.push({ id: 'salve', n: 1 });
    }
    await super.retry();
  }
  // ---------------------------------------------------------------- people
  need(n: string, x: number, z: number) {
    let w = this.who8[n];
    if (!w) {
      w = this.who8[n] = new Npc(n as CastName, x, z, 0);
      G.npcs.push(w);
    }
    return w;
  }
  drop(n: string) {
    const w = this.who8[n];
    if (!w) return;
    delete this.who8[n];
    const i = G.npcs.indexOf(w);
    if (i >= 0) G.npcs.splice(i, 1);
    w.dispose();
  }
  private set(n: string, x: number, z: number, yaw: number, clip = 'stand') {
    const w = this.need(n, x, z);
    scenes.put(w, x, z, yaw, clip);
    return w;
  }
  bunkfolk() {
    const { x, z } = BUNK,
      stay = this.flags.hands8;
    this.set('ambrose', x + 1.3, z + 0.7, Q);
    this.set('royal', x - 2.6, z - 1.5, 0.6, 'kneel_loop');
    this.set('dovie', x - 0.8, z + 1.6, Q + 0.6);
    this.set('tobias', x - 1.8, z - 0.4, Q);
    if (!this.flags.wax8 && this.flags.bunk8 && stay === undefined) this.set('viney', x + 1.4, z + 1.7, Q);
  }
  /** Viney goes back to her kitchen, because somebody has to be seen to be in it */
  private cookhouse() {
    this.set('viney', COOK.x + 1.5, COOK.z - 1.4, 0.2);
  }
  /** out of the gate, just walking */
  walkout() {
    this.bunkfolk();
    this.drop('viney');
    ['dovie', 'tobias', 'royal', 'ambrose'].forEach((n, i) => {
      const w = this.who8[n];
      if (!w) return;
      later(() => {
        if (this.who8[n] !== w) return;
        w.walk(-31.5, 18.2 + (i % 2) * 0.8, i < 2, () => this.drop(n));
      }, 600 + i * 1500);
    });
    // and anyone who has not got there by the time he looks round has gone all the same
    later(() => ['dovie', 'tobias', 'royal', 'ambrose'].forEach((n) => this.who8[n]?.mode === 'go' && this.drop(n)), 60000);
  }
  after() {
    for (const n of [...FOLK, 'whitmore']) this.drop(n);
    if (this.flags.hands8) {
      this.set('ambrose', 0.6, -21.2, Math.PI);
      this.set('tobias', 4.6, 6.8, 0.4);
      this.set('dovie', -10.6, -6, 0.8, 'kneel_talk');
      this.set('cyrus', -9.6, -6.6, -0.6, 'kneel_talk');
      this.set('royal', -11.6, 1.6, 0.6);
      this.set('viney', 8.6, 13.2, Q + 0.4);
    } else this.set('viney', 8.6, 13.2, Q + 0.4);
    G.world.ref.iron8.set(0, 0);
  }
  clearFoes() {
    for (const e of G.enemies) e.dispose();
    G.enemies.length = 0;
    G.pursuit.reset();
  }
  /** whoever is working nearby is not in the picture */
  aside(v: boolean) {
    if (v) this.near = G.enemies.flatMap((e) => [e.ch.body, ...((e as any).load ? [(e as any).load] : [])]);
    for (const o of this.near) o.visible = !v;
    if (!v) this.near = [];
  }
  first() {
    return G.enemies.find((e) => e instanceof Hand) || null;
  }
  shut(v: boolean) {
    G.world.ref.shut8.set(v ? 1 : 0);
  }
  /** two small fires where a boy's eyes were */
  eyes8(s: Npc | null, on: boolean) {
    for (const [m, was] of this.glare) m.material = was;
    this.glare = [];
    if (!on || !s) return;
    s.ch.body.traverse((o: any) => {
      if (!o.isSkinnedMesh || o.material?.name !== 'eye') return;
      this.glare.push([o, o.material]);
      o.material = new T.MeshBasicMaterial({ color: new T.Color(3.4, 1.1, 0.25), fog: false });
    });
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
    const look = (id: string, w: any, r: number, label: string, doc: string, when: () => boolean, say = '', l = '') =>
      U.add({
        id: 'lk8_' + id,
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
    look('tally', R.scale8, 1.7, 'Read the charge book', 'charge8', () => this.idx() < 5);
    look('slate', R.slate8, 1.8, 'Read the slate', 'overwork8', () => !!F.bunk8, '', 'overwork');
    look('desk', R.desk8, 1.9, 'Read what he was writing', 'whitmore8', () => this.stage === 'boy8', '', 'kyiron');
    const TALK: Record<string, [string, () => boolean, string[]]> = {
      ambrose: ['Ambrose Tull', () => F.hands8 === 1 && this.stage === 'quart8', [
        'Listen to her. That\u2019s a good blast. You could read a paper by that sound.',
        'My wife\u2019s at Mount Sterling. I had two hundred and twelve dollars put by toward her. Then he moved the price.',
        'You hear a thing long enough, you forget it\u2019s a noise.',
      ]],
      tobias: ['Tobias', () => F.hands8 === 1 && this.stage === 'quart8', ['I ran that hammer nine years. It\u2019s never missed me yet.', 'He measured my arm once. With a string. Then he went away and thought about it.']],
      royal: ['Royal', () => F.hands8 === 1 && this.stage === 'quart8', ['I don\u2019t talk much.', 'That was me talking.']],
      dovie: ['Dovie', () => F.hands8 === 1 && this.stage === 'quart8', ['My sister\u2019s out there. Pushing the third barrow. She doesn\u2019t look at me.', 'I say good morning to her anyway.']],
      viney: ['Viney', () => !!F.wax8 && this.stage === 'quart8', ['Go on. I\u2019m only standing here so there\u2019s smoke in the chimney.', 'He says thank you to the plate, you know. I can hear him through the wall.']],
    };
    for (const n in TALK)
      U.add({
        id: 'talk_' + n,
        get x() {
          return self.who8[n]?.pos.x ?? 0;
        },
        get y() {
          return (self.who8[n]?.pos.y ?? -50) + 1.4;
        },
        get z() {
          return self.who8[n]?.pos.z ?? 0;
        },
        r: 1.7,
        prio: -1,
        label: 'Talk to ' + TALK[n][0].split(' ')[0],
        when: () => !this.bg && TALK[n][1]() && (F['tk_' + n] || 0) < TALK[n][2].length && !!this.who8[n],
        act: () => {
          const k = F['tk_' + n] || 0;
          F['tk_' + n] = k + 1;
          this.say(TALK[n][0], TALK[n][2][k], 3.4);
        },
      } as any);
    U.add({
      id: 'fire8',
      x: STACK.x,
      y: TOP + 0.9,
      z: STACK.z - 1.7,
      r: 2.3,
      prio: 2,
      label: 'Listen to the fire',
      when: () => this.stage === 'bridge8' && !F.voice8,
      act: () => {
        if (hot()) return this.say('Isaiah', 'Not with them at my back.', 1.4);
        F.voice8 = 1;
        G.cine.play(scenes.voice(this), () => this.told8());
      },
    });
    U.add({
      id: 'bar8',
      x: R.bunk8.door.x + 0.2,
      y: 1.2,
      z: R.bunk8.door.z,
      r: 1.9,
      prio: 2,
      label: 'Lift the bar',
      when: () => this.stage === 'quart8' && !F.bunk8,
      act: () => {
        if (hot()) return this.say('Isaiah', 'Not with them at my back. They\u2019d follow me in.', 1.8);
        p.use(
          'shove',
          0.8,
          () => {
            sound.play('irondoor', { x: R.bunk8.door.x, y: 1, z: R.bunk8.door.z, v: 0.8 });
            G.world.setDoor(R.door_bunk8, true);
            F.bunk8 = 1;
            G.cine.play(scenes.keeper(this), () => this.ask8());
          },
          BUNK,
        );
      },
    });
    U.add({
      id: 'wax8',
      x: COOK.x + 1.6,
      y: 1.4,
      z: COOK.z - 0.8,
      r: 2.4,
      prio: 2,
      label: 'Ask Viney for the wax',
      when: () => this.stage === 'quart8' && F.hands8 !== undefined && !F.wax8,
      act: () => {
        if (hot()) return this.say('Isaiah', 'Not with them at my back.', 1.4);
        F.wax8 = 1;
        G.cine.play(scenes.plate(this), () => {
          G.inv.add('wax', 1);
          G.inv.add('bread8', 1);
          bus.emit('got', { item: 'wax', n: 1 });
          this.yardGoal();
          this.checkpointSoon();
        });
      },
    });
    U.add({
      id: 'lock8',
      ...R.lock8,
      r: 1.7,
      prio: 2,
      label: () => (F.key8 ? 'Unlock the pay office' : F.wax8 && !F.print8 ? 'Press the wax to the lock' : 'Look at the lock'),
      when: () => (this.stage === 'quart8' || this.stage === 'pay8') && !F.open8,
      act: () => {
        if (hot()) return this.say('Isaiah', 'Not with them at my back.', 1.4);
        if (F.key8)
          return void p.use(
            'interact',
            1.0,
            () => {
              sound.play('unlock', { v: 1 });
              F.open8 = 1;
              G.world.setDoor(R.door_count8, true);
              if (this.stage === 'quart8') this.to('pay8');
              later(() => G.mode === 'play' && G.cine.play(scenes.bargain(this), () => this.sent8()), 500);
            },
            { x: COUNT.x, z: COUNT.z },
          );
        if (F.wax8 && !F.print8)
          return void p.use(
            'interact',
            1.4,
            () => {
              F.print8 = 1;
              G.inv.take('wax', 1);
              G.inv.add('print', 1);
              sound.play('pick', { v: 0.8 });
              bus.emit('got', { item: 'print', n: 1 });
              this.say('Isaiah', 'Eight, and a false one. That\u2019s pretty work, Ambrose.', 2.4);
              this.yardGoal();
              this.checkpointSoon();
            },
            { x: COUNT.x, z: COUNT.z },
          );
        this.say('Isaiah', F.print8 ? 'I\u2019ve got the shape. Now I want a fire.' : 'I can\u2019t open that with a hammer. Not and have him not hear.', 2.2);
      },
    } as any);
    // ---- a third key
    U.add({
      id: 'heat8',
      ...R.forge8,
      r: 1.9,
      prio: 2,
      label: 'Heat the blank',
      hold: 2.4,
      when: () => this.stage === 'quart8' && !!F.print8 && !F.key8 && !this.hot8,
      act: () => {
        this.hot8 = true;
        sound.play('ignite', { ...R.forge8, v: 0.8 });
        this.yardGoal();
      },
      tick: () => sound.play('breath', { ...R.forge8, v: 0.8, r: 0.5, gap: 0.8 }),
    } as any);
    U.add({
      id: 'beat8',
      ...R.anvil8,
      r: 1.8,
      prio: 2.2,
      label: () => (this.blows < 5 ? 'Draw it out' : 'File the teeth to the wax'),
      when: () => this.stage === 'quart8' && this.hot8 && !F.key8,
      act: () => {
        const A = R.anvil8;
        if (this.blows < 5)
          return void p.use(
            'hammer1',
            0.46,
            () => {
              this.blows++;
              sound.play('anvil', { x: A.x, y: 1, z: A.z, v: 0.9, r: 0.95 + this.blows * 0.03 });
              G.stage.fx.sparks(A.x, 0.95, A.z, 26, 0, 1, 0, 1.2);
              G.pursuit.noise(A.x, A.z, 11, 'hit', 'player');
              if (this.blows === 1) this.say('Isaiah', 'Quiet, now. Little ones.', 1.4);
            },
            A,
          );
        p.use(
          'interact',
          2.4,
          () => {
            F.key8 = 1;
            this.hot8 = false;
            G.inv.take('print', 1);
            G.inv.add('paykey', 1);
            sound.play('keys', { v: 0.9 });
            bus.emit('got', { item: 'paykey', n: 1 });
            this.say('Isaiah', 'Some locks ain\u2019t made of iron. This one is.', 2.6);
            this.yardGoal();
            this.checkpointSoon();
          },
          A,
        );
      },
    } as any);
    // ---- what the works can do to a man
    const fight = () => this.stage === 'iron8' && !!G.boss?.active && (G.boss as any).act !== 'spent';
    U.add({
      id: 'tap8',
      x: 1.0,
      y: 0.9,
      z: -23.7,
      r: 2.1,
      prio: 1.5,
      label: () => (this.fill > 0 ? 'The hearth is filling' : 'Strike out the clay'),
      when: () => fight() && this.tap < 0,
      act: () => (this.fill > 0 ? void sound.play('locked', { v: 0.6 }) : void p.use('hammer1', 0.42, () => this.run8(), { x: 0, z: -25 })),
    } as any);
    U.add({
      id: 'ham8',
      ...R.helve8.pull,
      r: 2.1,
      prio: 1.5,
      label: () => (this.ham.k > 0.96 ? 'Drop the great hammer' : 'The wheel is lifting it'),
      when: fight,
      act: () => (this.ham.k > 0.96 ? void p.use('shove', 0.5, () => this.fall8(), R.helve8) : void sound.play('locked', { v: 0.6 })),
    } as any);
    U.add({
      id: 'wet8',
      ...R.spout8.pull,
      r: 2.1,
      prio: 1.5,
      label: () => (this.water.cool > 0 ? 'The trough is filling' : 'Let the water down'),
      when: () => fight() && this.water.t <= 0,
      act: () => (this.water.cool > 0 ? void sound.play('locked', { v: 0.6 }) : void p.use('shove', 0.5, () => this.wet8(), R.spout8)),
    } as any);
    U.add({
      id: 'end8',
      get x() {
        return (G.boss?.pos.x ?? 0) as number;
      },
      y: 1.0,
      get z() {
        return (G.boss?.pos.z ?? 0) as number;
      },
      r: 2.8,
      prio: 4,
      label: 'Put him under the hammer',
      when: () => this.stage === 'iron8' && (G.boss as any)?.act === 'spent',
      act: () => G.cine.play(scenes.undone(this), () => G.cine.play(scenes.over(this), () => this.to('boy8'), false), false),
    } as any);
    // ---- the way under the hill
    U.add({
      id: 'cage8',
      ...R.gate8,
      r: 1.8,
      prio: 2,
      label: 'Unlock the cage',
      when: () => this.stage === 'boy8' && !F.gate8,
      act: () =>
        p.use(
          'interact',
          0.9,
          () => {
            F.gate8 = 1;
            sound.play('unlock', { v: 1 });
            sound.play('irondoor', { x: R.gate8.x, y: 1, z: R.gate8.z, v: 0.7 });
            R.gate8.set(true);
            this.boyGoal();
          },
          { x: R.gate8.x + 2, z: R.gate8.z },
        ),
    });
    U.add({
      id: 'under8',
      ...R.drop8,
      r: 1.9,
      prio: 2,
      label: 'Go under the hill',
      when: () => this.stage === 'boy8' && !!F.gate8 && !this.lift8,
      act: () => this.below(),
    });
    item('8r_ball', 'ball', 4, 5.0, null, -87.6);
    item('8r_salve', 'salve', 1, -15.4, null, -77.4);
    item('8r_cloth', 'cloth', 2, 15.6, null, -72.6);
    item('8t_shell', 'shell', 3, -13.2, null, -53.4);
    item('8t_ball', 'ball', 4, 15.8, null, -51.6);
    item('8g_salve', 'salve', 1, 4.4, TOP + 0.02, -26.4);
    item('8y_ball', 'ball', 6, -15.8, null, 4.4);
    item('8y_shell', 'shell', 3, -21, null, 17.4);
    item('8k_salve', 'salve', 1, COOK.x + 3.2, 0.26, COOK.z + 1.8);
    item('8k_cloth', 'cloth', 2, BUNK.x - 5.0, 0.24, BUNK.z);
    item('8c_shell', 'shell', 4, 11.6, 0.06, -19.4);
    item('8c_ball', 'ball', 6, -6.2, 0.06, -5.6);
    item('8c_salve', 'salve', 1, 12.0, 0.06, -6.6);
    this.triggers(at);
    this.people(at);
  }
  protected checkpointSoon() {
    later(() => G.mode === 'play' && (G.pursuit.level < 5 || this.stage === 'iron8') && G.player.alive && this.checkpoint(), 1500);
  }
  private yardGoal() {
    const F = this.flags,
      R = G.world.ref;
    if (!F.bunk8) this.goal('Somebody is alive in the bunkhouse. Lift the bar on the door.', R.bunk8.door);
    else if (!F.wax8) this.goal('Get wax from Viney in the cookhouse.', { x: COOK.x + 4.8, z: COOK.z });
    else if (!F.print8) this.goal('Press the wax to the lock on the pay office door.', R.lock8);
    else if (!F.key8) this.goal(this.hot8 ? 'Draw the blank out on the anvil, and file it.' : 'Forge a key at the hearth in the casting house.', this.hot8 ? R.anvil8 : R.forge8);
    else this.goal('Open the pay office.', R.lock8);
  }
  private boyGoal() {
    const R = G.world.ref;
    this.goal(this.flags.gate8 ? 'Go in under the hill.' : 'Back to the pay office. Unlock the cage.', this.flags.gate8 ? R.drop8 : R.gate8);
  }
  /** what Jeremiah gave him, and the first use for it */
  private told8() {
    if (!G.inv.s.up.includes('disrupt')) G.inv.s.up.push('disrupt');
    bus.emit('toast', 'Disruption: listen, then break their hold');
    this.goal('Hold the furnace top.');
    const at: [number, number][] = [
      [-0.6, -41.2],
      [0.9, -42.6],
      [-0.9, -44.4],
      [0.6, -46.2],
    ];
    const n = settings.difficulty === 'story' ? 2 : settings.difficulty === 'harrowing' ? 4 : 3;
    this.flags.top8 = 1;
    for (const e of [...G.enemies]) if (e instanceof Hand && e.pos.z > -47 && e.pos.z < -24) (e.dispose(), G.enemies.splice(G.enemies.indexOf(e), 1));
    for (let i = 0; i < n; i++) {
      const e = this.foe('hollow', { id: 'vo' + i, x: at[i][0], z: at[i][1], yaw: 0 }, true);
      void e;
    }
    this.spawned.add('top8');
    later(
      () =>
        this.stage === 'bridge8' &&
        bus.emit(
          'tip',
          G.input.device === 'touch'
            ? 'They are coming as one. Tap Listen, and when they are close press the gold button to break their hold. They drop to their knees. It costs you: the Root takes a little more of you each time.'
            : `They are coming as one. Press [${G.input.label('sense')}] to listen, and when they are close press [${G.input.label('interact')}] to break their hold. They drop to their knees. It costs you: the Root takes a little more of you each time.`,
        ),
      500,
    );
    this.checkpointSoon();
  }
  private ask8() {
    G.mode = 'play';
    this.learn('overwork');
    bus.emit('ask', {
      q: 'Nineteen people are still themselves. Harrow will come when the pay office opens.',
      o: [
        ['Send them out now', 'They walk for the river and are clear of it. You will work the furnace and the hammer by yourself.', () => this.hands(0)],
        ['Keep the furnace crew', 'Ambrose works the tap and Tobias the great hammer while you fight. It puts them in the way of him.', () => this.hands(1)],
      ],
    });
  }
  private hands(k: number) {
    this.flags.hands8 = k;
    G.cine.play(scenes.chosen(this, !!k), () => {
      this.cookhouse();
      this.yardGoal();
      this.checkpointSoon();
    });
  }
  private sent8() {
    this.to('iron8');
  }
  private below() {
    this.lift8 = 1;
    G.cine.play(
      (function* (ch: Chapter8) {
        bus.emit('fade', { to: 0, d: 0.7 });
        sound.play('irondoor', { v: 0.6, r: 0.7 });
        yield 0.9;
        ch.down8();
        yield 0.5;
        bus.emit('fade', { to: 1, d: 1.2 });
        yield 0.3;
      })(this),
      () => {
        this.checkpoint();
      },
      false,
    );
  }
  /** at the top of the long room */
  down8() {
    const p = G.player;
    this.flags.under8 = 1;
    this.lift8 = 1;
    for (const n of FOLK) this.drop(n);
    p.act = 'none';
    p.reset(CELL8.x, CELL8.z - CELL8.hz + 1.2, 0);
    G.cam.yaw = 0;
    G.cam.pitch = -0.04;
    G.cam.snap();
    this.set('samuel', CELL8.x + 1.5, CELL8.z + CELL8.hz - 2.1, 0, 'stand_k');
    this.goal('Walk to the end of the room.');
  }
  // ---------------------------------------------------------------- the machinery
  private run8() {
    if (this.tap >= 0 || this.fill > 0) return;
    this.tap = 0;
    this.fill = FILL;
    sound.play('crash', { x: 0, y: 0.5, z: -24, v: 0.8, r: 0.7 });
    sound.play('ignite', { x: 0, y: 0.5, z: -23, v: 1, r: 0.6 });
    G.stage.fx.sparks(0, 0.5, -24, 60, 0, 0.8, 1, 2.4);
    G.cam.shake(0.3);
  }
  private fall8() {
    if (this.ham.k <= 0.96) return;
    this.ham.fall = true;
    this.ham.v = 0;
    sound.play('chain', { x: HELVE.x, y: 3, z: HELVE.z, v: 1, r: 1.2 });
  }
  private wet8() {
    if (this.water.cool > 0 || this.water.t > 0) return;
    this.water.t = 4.6;
    this.water.cool = 13;
    sound.play('water', { x: SPOUT.x, y: 2, z: SPOUT.z, v: 1, r: 0.7 });
    sound.play('wood', { x: SPOUT.x, y: 4, z: SPOUT.z, v: 0.9, r: 0.6 });
  }
  private works(dt: number) {
    const R = G.world.ref,
      b = G.boss as any as Ironbound | null,
      p = G.player,
      live = !!b?.active;
    // iron
    this.fill = Math.max(0, this.fill - dt);
    if (this.tap >= 0) {
      this.tap += dt;
      const t = this.tap,
        k = t < RUN - 2.4 ? 1 : clamp((RUN - t) / 2.4);
      R.iron8.set(t, k);
      R.tap8.glow.power = 46 + 50 * k;
      if (Math.random() < dt * 30 * k) {
        const q = RUNS[(Math.random() * RUNS.length) | 0],
          f = clamp((t - q.t0) / (q.t1 - q.t0)) * Math.random();
        G.stage.fx.embers(q.a[0] + (q.b[0] - q.a[0]) * f, 0.2, q.a[1] + (q.b[1] - q.a[1]) * f, 0.3);
      }
      sound.loop('iron8', 'L_fire', 0.5 * k);
      if (k > 0.25) {
        if (live && toRun(b!.pos.x, b!.pos.z, t) < 1.05) b!.warm(dt * 1.5);
        for (const e of G.enemies)
          if (e.alive && e.onFire <= 0 && toRun(e.pos.x, e.pos.z, t) < 0.4) e.onFire = 3;
        this.singe -= dt;
        if (this.singe <= 0 && toRun(p.pos.x, p.pos.z, t) < 0.36 && p.pos.y < 0.4 && G.mode === 'play') {
          this.singe = 0.45;
          p.hit(9 * G.mercy, p.pos.x, p.pos.z + 0.1, { through: true, kind: 'fire' });
          this.once('h8_foot', () => this.say('Isaiah', 'Off. Off it.', 1));
        }
      }
      if (t > RUN) {
        this.tap = -1;
        R.iron8.set(0, 0);
        R.tap8.glow.power = 46;
        sound.loop('iron8', 'L_fire', 0);
      }
    }
    // hammer
    const h = this.ham;
    if (h.fall) {
      h.v += 26 * dt;
      h.k -= h.v * dt * 0.55;
      if (h.k <= 0) {
        h.k = 0;
        h.fall = false;
        h.cool = 0.8;
        G.cam.shake(clamp(1.3 - dist2(p.pos.x, p.pos.z, HELVE.x, HELVE.z) / 14));
        sound.play('slam', { x: HELVE.x, y: 0.5, z: HELVE.z, v: 1, r: 0.6, ref: 9 });
        sound.play('clang', { x: HELVE.x, y: 0.5, z: HELVE.z, v: 1, r: 0.55, ref: 9 });
        G.stage.fx.sparks(HELVE.x, 0.7, HELVE.z, 40, 0, 0.8, 0, 2);
        if (live && dist2(b!.pos.x, b!.pos.z, HELVE.x, HELVE.z) < 2.3) b!.hammered();
        for (const e of G.enemies) if (e.alive && dist2(e.pos.x, e.pos.z, HELVE.x, HELVE.z) < 1.2) e.hit({ dmg: 400, part: 'head', x: e.pos.x, y: 1.5, z: e.pos.z, dx: 0, dz: 1, stagger: 100, kind: 'world', heavy: true, weapon: 'helve' } as any);
        if (dist2(p.pos.x, p.pos.z, HELVE.x, HELVE.z) < 1.1) p.hit(60, HELVE.x + 1, HELVE.z, { heavy: true, red: true });
      }
      R.helve8.set(h.k);
    } else if (h.k < 1 && R.turn8.on) {
      h.cool -= dt;
      if (h.cool <= 0) {
        h.k = Math.min(1, h.k + dt / 9);
        R.helve8.set(h.k);
        sound.play('wood', { x: HELVE.x + 4, y: 1.4, z: HELVE.z, v: 0.5, r: 0.6, gap: 0.9 });
      }
    }
    R.helve8.cam.rotation.z -= dt * (R.turn8.on ? 0.55 : 0);
    // water
    const w = this.water;
    w.cool = Math.max(0, w.cool - dt);
    if (w.t > 0) {
      w.t -= dt;
      R.spout8.fall.visible = true;
      R.spout8.gate.position.y = 5.1;
      R.spout8.fall.children.forEach((c: T.Object3D, i: number) => (c.position.z = Math.sin(G.time * 17 + i * 2) * 0.2));
      if (Math.random() < dt * 30) G.stage.fx.splash(SPOUT.x - 0.3 + rnd.range(-0.5, 0.5), 0.15, SPOUT.z + rnd.range(-0.5, 0.5), 6, 1.2);
      sound.play('water', { x: SPOUT.x, y: 1, z: SPOUT.z, v: 0.7, r: 0.8, gap: 0.9 });
      if (live && dist2(b!.pos.x, b!.pos.z, SPOUT.x - 0.3, SPOUT.z) < 1.9) {
        if (b!.soft) (b!.quench(), (this.flags.cold8 = 0));
        else b!.quench();
      }
      if (w.t <= 0) {
        R.spout8.fall.visible = false;
        R.spout8.gate.position.y = 4.6;
      }
    }
  }
  // ---------------------------------------------------------------- the boss
  iron() {
    if (!G.boss) (G as any).boss = new Ironbound(0.2, -21, 0, { x: CAST.x, z: CAST.z, hx: CAST.hx - 1.3, hz: CAST.hz - 1.2 });
    return G.boss as any as Ironbound;
  }
  private begin8() {
    const b = this.iron(),
      F = this.flags,
      p = G.player,
      n = F.plates8 ?? 6;
    this.clearFoes();
    this.shut(true);
    G.mercy = Math.max(0.5, 0.95 - 0.12 * (F.irontries || 0));
    if (n < 6) b.wear(n);
    if (settings.difficulty === 'harrowing') b.body = 470;
    if (settings.difficulty === 'story') b.body = 340;
    // and what he has already lost, he has lost
    if (!n && F.body8) b.body = Math.min(b.body, Math.max(settings.difficulty === 'harrowing' ? 240 : 150, F.body8));
    b.put(-0.2, -17.6, 0);
    b.active = true;
    b.cd = 1.2;
    p.reset(1.2, -1.6, Math.PI);
    G.cam.yaw = Math.PI;
    G.cam.snap();
    if (p.weapon?.id !== 'hammer') p.equip?.('hammer');
    this.cue = null;
    this.tap = -1;
    this.fill = 3;
    this.helpT = 4;
    if (F.hands8) this.crew();
    this.goal('Heat him, hit him, quench him.');
    if (!F.irontries) later(() => this.stage === 'iron8' && this.how(0), 1200);
  }
  /** Ambrose at the tap, Tobias on the ring, and the others out of it */
  private crew() {
    for (const n of FOLK) this.drop(n);
    if (!this.flags.burnt8) this.set('ambrose', -2.6, -23.6, 0.4);
    this.set('tobias', 12.0, -11.0, -Q - 0.4);
  }
  private crewWork(dt: number) {
    const F = this.flags,
      b = G.boss as any as Ironbound | null,
      p = G.player.pos;
    if (!F.hands8 || !b?.active || b.act === 'spent') return;
    this.helpT -= dt;
    const a = this.who8.ambrose,
      t = this.who8.tobias;
    if (this.helpT > 0) return;
    if (a && !F.burnt8 && this.tap < 0 && this.fill <= 0 && b.left && !b.soft && b.brittle <= 0 && toRun(b.pos.x, b.pos.z, 99) < 2.0 && toRun(p.x, p.z, 99) > 0.6) {
      this.helpT = 9;
      a.play('hammer1');
      this.say('Ambrose Tull', rnd.pick(['Stand clear! She\u2019s running!', 'Iron! Iron on the floor!']), 1.5);
      later(() => this.stage === 'iron8' && this.run8(), 420);
      later(() => this.who8.ambrose === a && a.play('stand', true), 1300);
      return;
    }
    if (t && this.ham.k > 0.96 && dist2(b.pos.x, b.pos.z, HELVE.x, HELVE.z) < 1.9 && dist2(p.x, p.z, HELVE.x, HELVE.z) > 1.3) {
      this.helpT = 5;
      t.play('shove');
      this.say('Tobias', rnd.pick(['Heads!', 'Mind yourself!']), 1);
      this.fall8();
      later(() => this.who8.tobias === t && t.play('stand', true), 1000);
    }
  }
  /** what it costs to have asked them */
  private scald() {
    const a = this.who8.ambrose;
    if (!a || this.flags.burnt8 || this.stage !== 'iron8') return;
    this.flags.burnt8 = 1;
    sound.play('ignite', { x: a.pos.x, y: 1, z: a.pos.z, v: 1 });
    G.stage.fx.sparks(a.pos.x + 0.6, 1.1, a.pos.z + 0.4, 50, -0.3, 0.8, 0, 2);
    a.play('n_hurt', true);
    this.say('Ambrose Tull', 'Ah! God. My arm. It\u2019s only my arm.', 2.2);
    later(() => {
      if (this.stage !== 'iron8') return;
      this.say('Tobias', 'I\u2019ve got him! I\u2019ve got him! You\u2019ll have to work the tap!', 2.4);
      a.walk(-6.6, -20.2, true, () => a.play('kneel_loop', true));
    }, 2300);
  }
  private adds(n: number) {
    if (this.stage !== 'iron8' || !G.boss?.active || (G.boss as any).act === 'spent') return;
    const at: [number, number][] = [
      [-6.6, -14.4],
      [11.4, -17.4],
    ];
    for (let i = 0; i < n; i++) this.foe('hollow', { id: 'ib' + i + '_' + (this.flags.irontries || 0), x: at[i][0], z: at[i][1] }, true);
  }
  // ---------------------------------------------------------------- where everybody is
  protected people(at: Stage) {
    const F = this.flags;
    if (at === 'quart8' || at === 'pay8') {
      if (!F.bunk8) this.bunkfolk();
      else if (F.hands8 === undefined) later(() => this.stage === 'quart8' && this.ask8(), 300);
      else {
        if (F.hands8) this.bunkfolk();
        this.cookhouse();
      }
    }
    if (at === 'boy8') {
      if (F.under8) this.down8();
      else this.after();
    }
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
    t(
      'pit',
      ['ridge8'],
      () => P.z > -84,
      () => this.say('Isaiah', 'Two with lanterns. The rest of them only work here.', 2.6),
    );
    t(
      'boy',
      ['ridge8'],
      () => P.z > -57 && G.pursuit.level < 5,
      () => G.cine.play(scenes.boy(this), () => this.to('bridge8')),
    );
    t(
      'cross',
      ['bridge8'],
      () => P.z > -42.6 && P.y > 7,
      () => this.say('Isaiah', 'Soup. I\u2019m carrying soup.', 1.8),
    );
    t(
      'stair',
      ['bridge8'],
      () => !!F.voice8 && P.z > -18.4 && P.y < 1.2,
      () => this.to('quart8'),
    );
    t(
      'cast',
      ['quart8'],
      () => Math.abs(P.x - CAST.x) < CAST.hx && Math.abs(P.z - CAST.z) < CAST.hz,
      () => this.say('Isaiah', 'That hammer\u2019s got to be four hundred pounds. I\u2019d have liked to see this place with people in it.', 3.6),
    );
    t(
      'door',
      ['iron8'],
      () => !G.boss && Math.abs(P.x - CAST.x) < CAST.hx - 0.4 && P.z < 2 && P.z > -22,
      () => this.meet(),
    );
    t(
      'echo1',
      ['boy8'],
      () => !!F.under8 && P.z > CELL8.z - 7,
      () => this.say('Isaiah', 'It\u2019s clean. Who scrubs a place like this?', 2.4),
    );
    t(
      'sam',
      ['boy8'],
      () => !!F.under8 && P.z > CELL8.z + 3.6,
      () => G.cine.play(scenes.samuel(this), () => this.finish(), false),
    );
  }
  private meet() {
    this.flags.t_door = 0;
    G.cine.play(scenes.loosed(this), () => {
      this.begin8();
      this.flags.met8 = 1;
      this.checkpoint();
    });
  }
  private hand(id: string, round: number[][], start: number, kind: 'ore' | 'coal' | 'pigs' | '' = '') {
    if (this.dead.has(id) || G.enemies.some((e) => e.id === id)) return null;
    const q = round[start % round.length],
      e = new Hand({ id, x: q[0], z: q[1] }, round, start + 1, kind ? barrow(kind) : null);
    G.enemies.push(e);
    return e;
  }
  private enforcer(id: string, x: number, z: number, o: any = {}) {
    if (this.dead.has(id) || G.enemies.some((e) => e.id === id)) return null;
    const e = new Enforcer({ id, x, z, ...o });
    G.enemies.push(e);
    return e;
  }
  spawn(g: string) {
    if (this.spawned.has(g)) return;
    this.spawned.add(g);
    const easy = settings.difficulty === 'story',
      hard = settings.difficulty === 'harrowing';
    if (g === 'pits8') {
      this.foe('overseer', { id: 'c1', x: 2, z: -80, yaw: Math.PI, route: [[4.2, -82, 4], [-4.6, -76, 3], [1.6, -70, 3]] } as any);
      this.foe('overseer', { id: 'c2', x: -5, z: -66, yaw: 0, club: true, route: [[-6, -66.5, 4], [6.6, -69.6, 4]] } as any);
      if (hard) this.foe('hound', { id: 'c3', x: 9, z: -73 } as any);
      this.hand('h1', [[-6.6, -83.6, 5], [-9.2, -78.4, 5], [-14.8, -80.4, 4], [-9.2, -78.4, 1]], 0);
      this.hand('h2', [[7.4, -77.4, 5], [9.6, -75.2, 6], [7.2, -82, 4]], 1);
      if (!easy) this.hand('h3', [[-9, -72, 5], [-12.4, -68.8, 5], [-15.8, -72.4, 4], [-12.4, -68.8, 1]], 0);
    }
    if (g === 'bridge8') {
      const loop = (x: number, z: number): number[][] => [
        [x, z, 3],
        [-1.6, -46.4],
        [-0.75, -42.6],
        [-0.8, -36.2],
        [-2.6, -32.2, 2.2],
        [-2.9, -28.4],
        [2.9, -28.4],
        [3.0, -32.4],
        [0.85, -36.2],
        [0.85, -42.6],
        [2.2, -46.6],
      ];
      this.hand('b1', loop(-6.8, -53), 0, 'coal');
      this.hand('b2', loop(7.0, -53.6), 3, 'ore');
      this.hand('b3', loop(-6.4, -51.2), 7, 'coal');
      if (!easy) this.hand('b4', loop(8.4, -49.4), 9, 'ore');
      if (hard) this.hand('b5', loop(-6.8, -53), 5, 'coal');
      this.foe('overseer', { id: 'b6', x: 3, z: -48.6, yaw: Math.PI, club: true, route: [[2.6, -49.4, 6], [-3.4, -48.8, 5]] } as any);
    }
    if (g === 'yard8') {
      this.enforcer('y1', -12, 2, { collar: easy ? 1 : 2, yaw: 0, route: [[-12, 2, 5], [-9.4, 10.4, 3], [2, 15.6, 4], [-9.4, 10.4, 2]] });
      this.foe('overseer', { id: 'y2', x: 9, z: 17, yaw: Math.PI, route: [[9.4, 18.6, 4], [9, 11.6, 5], [3.6, 6.4, 3]] } as any);
      if (!easy) this.foe('overseer', { id: 'y3', x: -17, z: 12, yaw: 0, club: true, route: [[-16.6, 13.4, 5], [-25, 17.2, 4]] } as any);
      if (hard) this.enforcer('y4', 6, 14.6, { collar: 1, yaw: Q });
      this.hand('y5', [[-11.2, -12.6, 4], [-10.8, 1.0], [-7.2, 7.4, 4], [-10.8, 1.0]], 0, 'pigs');
      this.hand('y6', [[-6.6, -11.4, 4], [-10.4, -10.8], [-13.6, -3.2, 4], [-10.4, -10.8]], 2, 'pigs');
      this.hand('y7', [[3.2, -13.4, 6], [-2.2, -13.0, 5]], 0);
      this.hand('y8', [[4.6, -6.6, 6], [-2.4, -6.6, 6]], 1);
    }
  }
  protected enter(s: Stage, loaded: boolean) {
    const F = this.flags,
      p = G.player,
      R = G.world.ref;
    G.mercy = 1;
    this.echoes8();
    if (s === 'ridge8') {
      this.spawn('pits8');
      this.goal('Go down through the charcoal yard to the furnace.', { x: 0, z: -56 });
    }
    if (s === 'bridge8') {
      if (!F.top8) this.spawn('bridge8');
      if (F.voice8) {
        if (loaded && !this.done8()) this.told8();
        else this.stairGoal();
      } else this.goal('Walk in over the charging bridge with the barrows. Do not run.', { x: 0, z: -36 });
    }
    if (s === 'quart8') {
      this.spawn('yard8');
      this.yardGoal();
      if (!loaded) this.checkpointSoon();
    }
    if (s === 'pay8' && loaded) {
      later(() => this.stage === 'pay8' && G.cine.play(scenes.bargain(this), () => this.sent8()), 500);
    }
    if (s === 'iron8') {
      if (loaded && F.met8) this.begin8();
      else {
        this.clearFoes();
        this.shut(false);
        F.met8 = 0;
        p.hp = Math.max(p.hp, 90);
        if (!G.inv.count('salve')) G.inv.add('salve', 1);
        if (G.inv.count('shell') < 4) G.inv.add('shell', 4 - G.inv.count('shell'));
        this.goal('Raise the gate from the big wheel in the casting house.', { x: 2.5, z: 1 });
      }
    }
    if (s === 'boy8') {
      R.drop8.set(1);
      R.turn8.on = false;
      if (!F.under8) this.boyGoal();
    }
    if (s === 'end') G.mode = 'end';
  }
  private done8() {
    return ['vo0', 'vo1'].every((k) => this.dead.has(k));
  }
  private stairGoal() {
    this.goal('Take the long stair down to the works. The bunkhouse is on the west side.', { x: -10.5, z: -18 });
  }
  private echoes8() {
    const L: [string, number, number, number, string, string][] = [
      ['e1', -10.6, 9.4, -86.6, 'A collier', 'Wake me every two hours. Don\u2019t let me sleep through. If it takes light I\u2019ll be walking on it.'],
      ['e2', 6.4, 9.6, -52.6, 'Somebody at the ore', 'Break it small. Break it small. She likes it small.'],
      ['e3', -12.4, 1.2, 6.4, 'Whoever rang the bell', 'I rang it for dinner. I rang it for the shift. I rang it when Harmon fell in, and nobody came off for that.'],
      ['e4', 6.4, 1.2, -16.6, 'A moulder', 'I put my thumb in the sand by every tenth one. So there\u2019d be something of mine went out of the gate.'],
      ['e5', 10.6, 1.2, 12.0, 'Waiting to be paid', 'It says eleven dollars. I had it eleven dollars. He says it says seven.'],
    ];
    G.sense.echoes = L.map(([id, x, y, z, who, t]) => ({ id, x, y: G.world.floorAt(x, z) + 1.2, z, who, t, r: 3, when: () => this.idx() < 4 && y > 0 }));
  }
  // ---------------------------------------------------------------- moment to moment
  update(dt: number) {
    this.flow(dt);
    if (G.mode === 'play') {
      if (this.stage === 'iron8') this.crewWork(dt);
      else this.tidy();
      if (this.stage === 'bridge8' && this.flags.voice8 && !this.flags.t_clear) {
        const v = G.enemies.filter((e) => e.id.startsWith('vo'));
        if (!v.some((e) => e.alive) && G.pursuit.level < 5) {
          this.flags.t_clear = 1;
          this.stairGoal();
          this.say('Isaiah', this.flags.broke8 ? 'It works. God help me, it works.' : 'They were holding hands.', 2.2);
          this.checkpointSoon();
        }
      }
    }
    this.works(dt);
    this.weather(dt);
    this.score(dt);
  }
  command() {}
  protected weather(dt: number) {
    const s = G.stage,
      cp = s.cam.position,
      under = cp.z > 60,
      ins = s.rain.indoors(cp.x, cp.y, cp.z);
    s.rain.u.amount.value = 0;
    s.sky.u.clear.value = damp(s.sky.u.clear.value, 1, 0.6, dt);
    s.lift = damp(s.lift, this.gone8 ? 0.12 : under ? 1.7 : ins ? 2.7 : 4.1, G.mode === 'cine' ? (this.gone8 ? 5 : 40) : 2, dt);
    s.fogTo.c.set(this.gone8 ? 0x040304 : under ? 0x1c1a20 : ins ? 0x2c2422 : 0x3a2c3e);
    s.fogTo.d = this.gone8 ? 0.12 : under ? 0.012 : ins ? 0.004 : 0.0055;
    s.sky.u.glow.value.w = damp(s.sky.u.glow.value.w, 0, 0.5, dt);
    sound.indoor = damp(sound.indoor, ins ? 1 : 0, 3, dt);
    if (G.mode === 'title') return;
    const near = (x: number, z: number, r: number) => clamp(1 - Math.hypot(cp.x - x, cp.z - z) / r);
    sound.loop('rain', 'L_rain', 0);
    sound.loop('wind', 'L_wind', under ? 0 : ins ? 0.06 : 0.2);
    sound.loop('crick', 'L_crickets', cp.z < -60 ? 0.08 : 0);
    sound.loop('creek', 'L_water', under ? 0 : Math.round(Math.max(near(2, -38, 26), near(16, -12, 24)) * 24) / 50);
    if (this.tap < 0) sound.loop('fire', 'L_fire', under ? 0 : Math.round(near(STACK.x, STACK.z, 34) * 24) / 50);
  }
  protected mood(): Want | null {
    const s = this.stage as Stage8;
    if (s === 'ridge8' || s === 'quart8') return 'stealth';
    if (s === 'bridge8') return this.flags.voice8 ? 'suspicion' : 'dread';
    if (s === 'pay8') return 'dread';
    if (s === 'iron8') return G.boss?.active && (G.boss as any).act !== 'spent' ? 'boss' : 'none';
    if (s === 'boy8') return this.flags.under8 ? 'none' : 'sorrow';
    return null;
  }
  protected preludes(s: Stage) {
    const N: Partial<Record<Stage, any[]>> = {
      ridge8: ['stealth', 'dread', 'suspicion'],
      bridge8: ['dread', 'sorrow', 'combat'],
      quart8: ['stealth', 'sorrow', 'suspicion'],
      pay8: ['dread', 'boss'],
      iron8: ['boss', 'sorrow'],
      boy8: ['sorrow', 'freedom'],
    };
    sound.preload(...(N[s] || []));
  }
  protected star() {}
  protected machines() {}
}
void (0 as any as Enemy);
