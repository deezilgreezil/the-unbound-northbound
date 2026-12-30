import * as T from 'three';
import { G, later, newStats } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Want } from '../audio/score';
import { clamp, damp, dist2, rnd, yawOf } from '../core/math';
import { Enforcer } from '../actors/enforcer';
import { Drowned } from '../actors/drowned';
import { Hollow } from '../actors/foes';
import type { Enemy } from '../actors/enemy';
import { Npc } from '../actors/npc';
import type { CastName } from '../actors/character';
import { Chapter, type SaveState, type Stage, type Stage7 } from './chapter1';
import { freshInv, type InvState } from './inventory';
import { settings } from '../core/settings';
import { FERRY7, FLATS, NORTH, SLIP } from '../world/ohio';
import { WATER } from '../world/terrain';
import * as scenes from './scenes7';
export const ORDER7: Stage[] = ['bluff7', 'barn7', 'wharf7', 'stand7', 'moses7', 'drowned', 'end'];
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
  quest: ['star', 'ledger'],
  mags: { revolver: 5, shotgun: 2 },
  quick: ['hammer', 'revolver', 'shotgun', 'knife'],
  up: ['awake', 'aware'],
});
/** figure, size, and the shade of their clothes */
const WHO: Record<string, [CastName, number?, number?]> = {
  moses: ['moses'],
  sarah: ['sarah'],
  ruth: ['ruth'],
  kit: ['kit'],
  june: ['june'],
  ruby: ['ruby'],
  ida: ['ida'],
  solomon: ['solomon'],
  gabriel: ['gabriel'],
  pearl: ['ida_b', 0.95, 0xb8c4d8],
  wash: ['solomon_b', 0.97, 0xc8bca8],
  tempe: ['ida_c', 0.98, 0xd8b8a0],
};
/** who goes on which trip */
const LOADS = [
  ['ida', 'june', 'ruby', 'wash'],
  ['solomon', 'pearl', 'gabriel', 'tempe'],
  ['ruth', 'sarah'],
];
const FOLK = ['ida', 'solomon', 'gabriel', 'ruby', 'pearl', 'wash', 'tempe'];
const NAMES: Record<string, string> = {
  Sarah: 'sarah',
  Moses: 'moses',
  'Ruth Bell': 'ruth',
  'Kit Marrow': 'kit',
  June: 'june',
  Ida: 'ida',
  Solomon: 'solomon',
};
/** what it has in its mouth */
const CALLS: [string, string][] = [
  ['Moses', 'Isaiah. Come on down. It\u2019s quiet down here.'],
  ['Samuel', 'Papa? It isn\u2019t cold, once you\u2019re in.'],
  ['Moses', 'You left me sitting there. Come and sit with me.'],
  ['Samuel', 'I counted, Papa. It\u2019s only four more steps.'],
];
interface Rider {
  w: Npc;
  dx: number;
  dz: number;
  yaw: number;
}
/** Chapter Seven, The Crossing */
export class Chapter7 extends Chapter {
  n = 7;
  guards = 'Slave catcher';
  who7: Record<string, Npc> = {};
  /** which way she is going, and how far over she is, 0 to 1 */
  ferry = { k: 0, go: 0, stop: false };
  /** what the flat, and the line to it, can still stand */
  hull = 100;
  /** the enforcers in a scene: they stand where they are told */
  watchers: Enforcer[] = [];
  /** the lantern on the far bank */
  swing7 = 0;
  /** in the last scene: how fast he is walking */
  walk7 = 0;
  private riders: Rider[] = [];
  private queue: { t: number; f: () => void }[] = [];
  private loadT = 0;
  private landT = 0;
  private haul = 0;
  private shotT = 0;
  private sagT = 0;
  private callN = 0;
  private vol = 0;
  private mark: T.Object3D | null = null;
  private grave: T.Object3D | null = null;
  constructor() {
    super();
    const on = (k: string, f: (v: any) => void) => bus.on(k, (v: any) => G.ch === (this as any) && f(v));
    on('collared', () =>
      this.once('h7_collar', () => {
        this.say('Isaiah', 'It\u2019s locked on. The whole of him\u2019s locked on.', 2);
        bus.emit(
          'tip',
          'The iron collar turns nearly everything. Heavy hammer blows break the lock, and then the man inside can be hurt like any other.',
        );
      }),
    );
    on('uncollared', () => this.once('h7_open', () => this.say('Isaiah', 'There. Now you can fall down.', 1.8)));
    on('drownedcall', (v: boolean) => (v ? this.voices() : void 0));
    on('drowneddoes', (k: string) => {
      if (k === 'grip') {
        this.say(
          'Kit Marrow',
          rnd.pick(['It\u2019s pulling us back!', 'The line! Get it off the line!', 'She\u2019s shipping water!']),
          1.8,
        );
        this.once('h7_grip', () =>
          bus.emit(
            'tip',
            'It has hold of the windlass, at the west end of the boats. While it holds on, the ferry is going under. Strike the hand until it lets go.',
          ),
        );
      }
      if (k === 'letgo') this.say('Isaiah', rnd.pick(['That\u2019s mine. Leave it.', 'Let go.', 'Over here.']), 1.3);
      if (k === 'slam')
        this.once('h7_slam', () =>
          bus.emit('tip', 'When an arm comes down it is stuck there for a moment. Hit it before it lifts.'),
        );
      if (k === 'crash')
        this.once('h7_crash', () =>
          bus.emit(
            'tip',
            'Its head is on the boards, and it can be hurt. If it comes down under one of the hanging anchors, strike the pin on that post.',
          ),
        );
      if (k === 'taken') this.say('Isaiah', 'That wasn\u2019t him. That wasn\u2019t him.', 1.8);
      if (k === 'held')
        this.say('Isaiah', rnd.pick(['I know where he is. He\u2019s not in there.', 'You don\u2019t get to say my name.']), 2);
    });
    on('drownedphase', (p: number) => {
      this.checkpointSoon();
      const at = p === 2 ? [FLATS.x - 7.6, FLATS.z + 3.2] : [FLATS.x + 7.4, FLATS.z + 2.6];
      G.use.item('7boss_salve' + p, 'salve', 1, at[0], FLATS.y, at[1], true);
      G.use.item('7boss_shot' + p, p === 2 ? 'ball' : 'shell', p === 2 ? 6 : 4, at[0] + 0.6, FLATS.y, at[1] + 0.2, true);
      later(() => this.climbers(p === 2 ? 2 : settings.difficulty === 'story' ? 1 : 2), 1800);
      if (p === 2) this.say('Sarah', 'Isaiah! We\u2019re past half way! Keep it there!', 2.4);
      else this.say('Kit Marrow', 'I can see the stage! I can see the lamp on it!', 2.4);
    });
    on('drownedspent', () => {
      this.cue = 'none';
      this.clearFoes();
      G.pursuit.reset();
      this.goal('Finish it.');
      this.say('Sarah', 'We\u2019re in! Isaiah! We\u2019re touching bottom!', 2.4);
    });
    on('drownedend', () => {
      if (this.stage === 'drowned') G.cine.play(scenes.sunk(this), () => this.over(), false);
    });
    on('unpinned', () => {
      for (const A of G.world.ref.irons7) if (A.on) ((A.on = false), (A.fall = true), (A.v = 0));
    });
  }
  private over() {
    for (const d of ['names7']) if (!G.inv.s.docs.includes(d)) G.inv.s.docs.push(d);
    G.cine.play(scenes.across(this), () => this.finish());
  }
  helper() {
    return false;
  }
  idx(s: Stage = this.stage) {
    return ORDER7.indexOf(s);
  }
  say(who: string, t: string, d?: number) {
    super.say(who, t, d);
    this.who7[NAMES[who]]?.talk(d ?? 1.3 + t.length * 0.05);
  }
  /** a tip that names whatever is under his thumb */
  private key(a: string, touch: string) {
    return G.input.device === 'touch' ? touch : `[${G.input.label(a as any)}]`;
  }
  // ---------------------------------------------------------------- beginning
  start(c6: SaveState | null) {
    this.flags = {
      told: c6?.flags.told ?? 1,
      told4: c6?.flags.told4 ?? 1,
      caleb: c6?.flags.caleb ?? 'beside',
      names5: c6?.flags.names5 ?? 1,
      abby: c6?.flags.abby ?? 1,
      hint_over: 1,
      hint_bare: 1,
      ...(c6 ? { hint_kneel: 1, hint_bleed: 1, hint_stir: 1, hint_fists: 1, hint_cover: 1, hint_mud: 1 } : {}),
    };
    this.dead.clear();
    this.headshots = 0;
    G.stats = newStats();
    G.use.taken.clear();
    this.stage = 'bluff7';
    this.reset();
    G.inv.load(c6 ? c6.inv : KIT());
    for (const w of ['knife', 'revolver', 'shotgun']) if (!G.inv.has(w)) G.inv.add(w, 1);
    for (const u of ['awake', 'aware']) if (!G.inv.s.up.includes(u)) G.inv.s.up.push(u);
    if (G.inv.count('ball') < 8) G.inv.add('ball', 8 - G.inv.count('ball'));
    if (G.inv.count('shell') < 4) G.inv.add('shell', 4 - G.inv.count('shell'));
    if (!G.inv.count('salve')) G.inv.add('salve', 1);
    const p = G.player,
      s = G.world.ref.start;
    p.hp = 100;
    p.stam = 100;
    p.bleeding = false;
    p.reset(s.x, s.z, Math.PI);
    this.build('bluff7');
    this.preludes('bluff7');
    G.stage.fogNow();
    G.cine.play(scenes.bluff(this), () => {
      this.enter('bluff7', false);
      this.checkpoint();
      this.learn('rankin');
    });
  }
  async newGame() {
    this.start(null);
  }
  hour(h: 'dusk' | 'night' | 'morning') {
    G.stage.setHour(h);
    G.world.daylight(h === 'morning');
    G.world.ref.shore7.hour(h);
  }
  protected reset() {
    super.resetBase();
    const R = G.world.ref,
      n = this.idx(),
      F = this.flags;
    this.who7 = {};
    this.riders = [];
    this.watchers = [];
    this.queue = [];
    this.loadT = this.landT = this.haul = this.shotT = this.swing7 = this.walk7 = this.sagT = 0;
    this.hull = 100;
    this.starmark(false);
    this.noGrave();
    this.chest();
    if (n > 2 && F.books7) this.chest(0, 0, true);
    this.ferry = { k: 0, go: 0, stop: false };
    this.dock(0);
    this.hour(n < 1 ? 'dusk' : 'night');
    R.chain7.set(n < 3);
    R.shore7.far(false);
    R.sign7.set(false);
    R.keyMesh.visible = !F.key7;
    for (const A of R.irons7) {
      A.up = true;
      A.fall = A.on = false;
      A.v = 0;
      A.iron.visible = A.pin.visible = true;
      A.iron.position.copy(A.home);
      A.iron.rotation.set(0, 0, 0);
    }
    bus.emit('haul', -1);
  }
  leave() {
    this.who7 = {};
    this.riders = [];
    this.watchers = [];
    this.starmark(false);
    this.noGrave();
    this.chest();
    this.hour('night');
  }
  wipe() {
    super.wipe();
    this.who7 = {};
    this.riders = [];
    this.watchers = [];
  }
  async retry() {
    const F = this.flags,
      l = this.last;
    if (l) {
      const k = this.stage === 'drowned' ? 'drowntries' : this.stage === 'stand7' ? 'standtries' : '';
      if (k) {
        F[k] = (F[k] || 0) + 1;
        l.flags[k] = F[k];
        // what has been cut off it stays cut off
        if (k === 'drowntries' && (settings.difficulty !== 'harrowing' || F[k] > 2))
          l.flags.hurt7 = F.hurt7 = Math.max(F.hurt7 || 1, (G.boss as any)?.phase || 1);
        l.p.hp = 100;
      }
      if (!l.inv.slots.some((s) => s.id === 'salve')) l.inv.slots.push({ id: 'salve', n: 1 });
    }
    await super.retry();
  }
  // ---------------------------------------------------------------- people
  need(n: string, x: number, z: number) {
    const [cast, k, tint] = WHO[n];
    let w = this.who7[n];
    if (!w) {
      w = this.who7[n] = new Npc(cast, x, z, 0);
      if (k) w.ch.body.scale.multiplyScalar(k);
      if (tint) {
        w.ch.ownMats();
        for (const q in w.ch.mats)
          if (!q.startsWith('skin') && q !== 'eye' && q !== 'hair') (w.ch.mats[q] as any).color?.multiply(new T.Color(tint));
      }
      G.npcs.push(w);
    }
    return w;
  }
  drop(n: string) {
    const w = this.who7[n];
    if (!w) return;
    delete this.who7[n];
    this.riders = this.riders.filter((r) => r.w !== w);
    const i = G.npcs.indexOf(w);
    if (i >= 0) G.npcs.splice(i, 1);
    w.dispose();
  }
  private set(n: string, x: number, z: number, yaw: number, clip = 'stand') {
    const w = this.need(n, x, z);
    this.riders = this.riders.filter((r) => r.w !== w);
    w.put(x, z, yaw);
    w.stay();
    w.faceP = false;
    w.mode = 'act';
    w.hidden = false;
    w.ch.g.visible = true;
    w.play(clip, true);
    return w;
  }
  private friend(n: string, x: number, z: number) {
    const w = this.set(n, x, z, Math.PI);
    w.act = '';
    w.faceP = true;
    w.follow();
    return w;
  }
  party() {
    const p = G.player.pos;
    this.friend('sarah', p.x + 1.1, p.z + 1.3);
    this.friend('moses', p.x - 1.2, p.z + 1.7);
  }
  /** along the walls of the barn, on what there is to lie on */
  families() {
    const B = G.world.ref.barn7,
      L: [number, number, number, string][] = [
        [-4.9, -3.4, Q, 'kneel_loop'],
        [-4.7, 0.2, Q, 'stand_k'],
        [-1.6, 3.6, Math.PI, 'stand'],
        [-4.8, 1.2, Q, 'kneel_loop'],
        [-1.0, -4.0, 0, 'kneel_loop'],
        [-4.9, 3.7, Q, 'n_grief'],
        [-5.0, -2.2, Q, 'stand'],
      ];
    FOLK.forEach((n, i) => {
      const [x, z, yaw, c] = L[i];
      this.set(n, B.x + x, B.z + z, yaw, c);
    });
  }
  barnfolk() {
    const B = G.world.ref.barn7,
      s = (n: string, x: number, z: number, yaw: number, c = 'stand') => this.set(n, B.x + x, B.z + z, yaw, c);
    this.families();
    s('ruth', 2.6, -2.9, 0.3);
    s('kit', 0.6, -2.0, 0.9);
    s('moses', 4.3, 3.6, -2.4);
    s('sarah', 0.6, 2.4, Q + 0.4);
    s('june', 1.5, 2.8, -Q);
  }
  /** waiting their turn, close together */
  queue7(first = false) {
    const L: [number, number][] = [
      [-8.6, -12.2],
      [-7.5, -11.6],
      [-8.2, -10.7],
      [-9.4, -11.3],
      [-6.8, -10.4],
      [-9.0, -9.8],
      [-7.6, -9.4],
      [-9.9, -10.3],
    ];
    let i = 0;
    for (const g of LOADS.slice(first ? 0 : 1, 2))
      for (const n of g) {
        const [x, z] = L[i++ % L.length];
        this.set(n, x, z, yawOf(SLIP.x - x, SLIP.z - z), i % 3 ? 'stand' : 'kneel_loop');
      }
  }
  aboard(w: Npc, dx: number, dz: number, yaw: number, clip = 'stand') {
    w.stay();
    w.faceP = false;
    w.mode = 'act';
    w.hidden = false;
    w.ch.g.visible = true;
    w.play(clip, true);
    this.riders = this.riders.filter((r) => r.w !== w);
    this.riders.push({ w, dx, dz, yaw });
    this.ride(0);
  }
  /** onto the boat with the next of them. Nobody is left standing about from the last time */
  load7(n: number) {
    for (const k of LOADS.slice(0, n).flat()) this.drop(k);
    LOADS[n].forEach((k, i) =>
      this.aboard(
        this.need(k, SLIP.x, SLIP.z),
        i % 2 ? 1.1 : -1.1,
        -2.6 + i * 1.5,
        Math.PI + (i % 2 ? -0.3 : 0.3),
        i % 4 === 3 ? 'stand' : 'kneel_loop',
      ),
    );
    this.aboard(this.need('kit', SLIP.x, SLIP.z), 0, FERRY7.hz - 0.7, Math.PI);
  }
  dock(side: number) {
    this.ferry.k = side;
    this.ferry.go = 0;
    this.ride(0);
  }
  private ride(dt: number) {
    const R = G.world.ref,
      f = this.ferry,
      g = R.ferry7.g as T.Group,
      out = clamp(f.k * 8);
    if (f.go && !f.stop && dt) f.k = clamp(f.k + (f.go * dt) / (this.stage === 'stand7' && G.mode === 'play' ? 17 : 34));
    g.position.set(
      FERRY7.x + Math.sin(G.time * 0.33) * 0.5 * out,
      FERRY7.y + 0.04 * Math.sin(G.time * 1.1) - (this.stage === 'drowned' ? 0.16 * (1 - this.hull / 100) : 0),
      FERRY7.z0 + (FERRY7.z1 - FERRY7.z0) * f.k,
    );
    g.rotation.set(0.012 * Math.sin(G.time * 0.9), 0.05 * out * Math.sin(G.time * 0.27), 0.014 * Math.sin(G.time * 0.7));
    for (const l of R.ferry7.lights) {
      const x = g.position.x + l.x,
        y = g.position.y + 1.65,
        z = g.position.z + l.z;
      Object.assign(l.s, { x, y: y + 0.05, z });
      l.halo?.m.position.set(x, y, z);
      if (l.halo) l.halo.m.scale.setScalar(1.9 + 2.6 * f.k);
    }
    for (const r of this.riders) {
      r.w.pos.set(g.position.x + r.dx, g.position.y + 0.02, g.position.z + r.dz);
      r.w.yaw = r.yaw;
      r.w.ch.g.position.copy(r.w.pos);
      r.w.ch.g.rotation.y = r.yaw;
    }
    // the line, from the windlass out to her
    const tight = this.gripping() || this.haul > 0 ? 0.3 : 1.5;
    this.sagT = damp(this.sagT, tight, 3, dt || 1);
    R.line7.draw(g.position.x + FERRY7.hx, g.position.y + 0.5, g.position.z + FERRY7.hz - 0.4, this.sagT);
    if (f.go && !f.stop && dt) R.winch7.drum.rotation.z += dt * 2.4 * f.go;
  }
  private gripping() {
    return !!(G.boss as any)?.gripped;
  }
  // ---- the ones in the road
  rank(n: number, near = 0) {
    this.unrank();
    for (let i = 0; i < n; i++) {
      const e = new Enforcer({ id: 'rk' + i, x: 0, z: 17, yaw: Math.PI, collar: 2 });
      if (near) e.put7(SLIP.x + 0.6 + (i % 2 ? -1.6 : 0.4) * i, SLIP.z + 4 + i * 1.3, Math.PI, 'walk');
      else e.put7(-1.7 + (i % 3) * 1.7, 17.4 + Math.floor(i / 3) * 1.7, Math.PI, 'stand');
      this.watchers.push(e);
      G.enemies.push(e);
    }
    return this.watchers;
  }
  unrank() {
    for (const e of this.watchers) {
      const i = G.enemies.indexOf(e);
      if (i >= 0) G.enemies.splice(i, 1);
      e.dispose();
    }
    this.watchers = [];
  }
  unwatch() {
    this.unrank();
  }
  /** standing along the bank, looking at the river */
  still() {
    const n = settings.difficulty === 'story' ? 4 : 5;
    this.rank(n);
    this.watchers.forEach((e, i) =>
      e.put7([1.6, -9.4, 5.8, -13.2, 8.6][i], [-13.6, -13.9, -14.2, -12.6, -13.0][i], Math.PI, 'stand'),
    );
  }
  wade() {
    if (!this.watchers.length) this.still();
    this.watchers.forEach((e, i) => {
      e.pos.z = Math.min(e.pos.z, -14.6);
      e.wade = 1.15 + i * 0.06;
    });
  }
  sitMoses() {
    const P = G.world.ref.post7,
      m = this.set('moses', P.x - 0.02, P.z + 0.52, 0.12, 'cv_low');
    m.pos.y = P.y + 0.02;
    m.ch.g.position.y = m.pos.y;
    this.gunOff();
  }
  noMoses() {
    this.drop('moses');
  }
  private gun: T.Object3D | null = null;
  private armMoses() {
    const m = this.who7.moses;
    if (!m || this.gun) return;
    this.gun = G.world.one('guns', 'shotgun', 0, 0, 0);
    this.gun.removeFromParent();
    m.ch.hold(this.gun, 'long');
  }
  private gunOff() {
    this.gun?.removeFromParent();
    this.gun = null;
  }
  clearFoes() {
    for (const e of G.enemies) e.dispose();
    G.enemies.length = 0;
    this.watchers = [];
    this.queue = [];
    G.pursuit.reset();
  }
  hush() {
    this.clearFoes();
  }
  /** an eight-pointed star, scratched in the lid of a box with a nail */
  starmark(v: boolean) {
    this.mark?.removeFromParent();
    this.mark = null;
    if (!v) return;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    g.strokeStyle = '#f2dfb8';
    g.lineCap = 'round';
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 - Math.PI / 2,
        l = k === 0 ? 116 : k % 2 ? 58 : 82;
      for (let q = 0; q < 3; q++) {
        g.lineWidth = 7 - q * 1.6;
        g.beginPath();
        g.moveTo(128 + rnd.range(-4, 4), 128 + rnd.range(-4, 4));
        g.lineTo(128 + Math.cos(a) * l + rnd.range(-5, 5), 128 + Math.sin(a) * l + rnd.range(-5, 5));
        g.stroke();
      }
    }
    const B = G.world.ref.box7,
      m = new T.Mesh(
        new T.PlaneGeometry(0.56, 0.56),
        new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, color: 0xb89a70 }),
      );
    // on the inside of the lid, which is lying face up beside it
    m.rotation.set(-Q, 0, 0.3);
    m.position.set(B.x - 0.08, G.world.floorAt(B.x - 1.4, B.z - 1.6) + 0.09, B.z - 0.74);
    G.scene.add(m);
    this.mark = m;
  }
  private trunk: T.Object3D | null = null;
  /** Ruth's fourteen years: on the bank, or on the boat, or neither */
  chest(x?: number, z = 0, boat = false) {
    this.trunk?.removeFromParent();
    this.trunk = null;
    if (x === undefined) return;
    const o = G.world.one('props', 'crate', 0, 0, 0, 0.12, 1.5);
    o.castShadow = true;
    if (boat) {
      G.world.ref.ferry7.g.add(o);
      o.position.set(1.7, 0.02, 1.4);
    } else {
      o.position.set(x, G.world.floorAt(x, z), z);
      G.scene.add(o);
    }
    this.trunk = o;
  }
  private near: T.Object3D[] = [];
  /** whoever is still walking about outside is not in the picture */
  aside(v: boolean) {
    if (v) this.near = G.enemies.map((e) => e.ch.body);
    for (const o of this.near) o.visible = !v;
    if (!v) this.near = [];
  }
  noGrave() {
    this.grave?.removeFromParent();
    this.grave = null;
  }
  grave7() {
    this.noGrave();
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#7a5b3c';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#1d130c';
    g.font = '700 84px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('MOSES', 256, 112);
    g.fillText('CARTER', 256, 204);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    const o = new T.Group(),
      m = new T.Mesh(new T.BoxGeometry(0.92, 0.5, 0.06), new T.MeshStandardMaterial({ map: t, color: 0xa09890, roughness: 0.9 })),
      e = new T.Mesh(new T.SphereGeometry(1, 14, 8), new T.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 1 })),
      post = new T.Mesh(new T.BoxGeometry(0.09, 0.9, 0.05), new T.MeshStandardMaterial({ color: 0x5a4026, roughness: 0.9 }));
    m.position.set(0, 0.66, 0);
    m.castShadow = true;
    e.scale.set(0.6, 0.2, 1.1);
    e.position.set(0, 0, -1.25);
    o.add(m, e, post);
    const x = -11.4,
      z = -8.9;
    o.position.set(x, G.world.H(x, z), z);
    G.scene.add(o);
    this.grave = o;
  }
  lampUp(_s: Npc) {
    this.swing7 = 1;
  }
  // ---------------------------------------------------------------- everything that can be touched
  protected build(at: Stage) {
    const R = G.world.ref,
      U = G.use,
      F = this.flags,
      p = G.player,
      self = this,
      item = U.item.bind(U);
    const look = (id: string, w: any, r: number, label: string, doc: string, when: () => boolean, say = '', l = '') =>
      U.add({
        id: 'lk7_' + id,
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
    const inBarn = () => this.stage === 'barn7';
    look(
      'bill',
      { x: -9, y: G.world.H(-9, 19) + 1.2, z: 18.8 },
      1.9,
      'Read the handbill',
      'bill7',
      () => this.idx() < 3,
      '',
      'act1850',
    );
    look('list', { x: R.chest7.x - 0.3, y: R.chest7.y, z: R.chest7.z }, 1.7, 'Read Ruth\u2019s list', 'list7', inBarn);
    const TALK: Record<string, [string, string[]]> = {
      moses: [
        'Moses',
        [
          'I\u2019m just listening to them breathe. That\u2019s forty people breathing.',
          'You\u2019ll go quieter without me. I\u2019ve got a knee that talks.',
          'When you\u2019re over there it smells different. Nobody believes me.',
        ],
      ],
      sarah: [
        'Sarah',
        [
          'I keep counting them. I expect that\u2019s where he gets it.',
          'If it\u2019s on that desk, you read it all the way down. Don\u2019t stop at the good part.',
          'Go on. I\u2019m here. I\u2019ll be here when you get back.',
        ],
      ],
      ruth: [
        'Ruth Bell',
        [
          'I buried a church to get this far. I\u2019d as soon not bury a barn.',
          'Three hundred and six, when you met me. It\u2019s nine hundred and forty now. That\u2019s only the names.',
        ],
      ],
      kit: [
        'Kit Marrow',
        [
          'I bought myself for six hundred dollars. Then I bought a boat, so it wouldn\u2019t feel like a waste.',
          'There\u2019s something in the river since October. Takes the lead off a line, clean. I don\u2019t fish now.',
          'You come up on those four from behind, or you don\u2019t come up on them.',
        ],
      ],
      june: [
        'June',
        [
          'I can write my name now. It\u2019s on the door. Don\u2019t tell Mama.',
          'Are you coming on the boat?',
          'You should come on the boat.',
        ],
      ],
    };
    for (const n in TALK)
      U.add({
        id: 'talk_' + n,
        get x() {
          return self.who7[n]?.pos.x ?? 0;
        },
        get y() {
          return (self.who7[n]?.pos.y ?? -50) + 1.4;
        },
        get z() {
          return self.who7[n]?.pos.z ?? 0;
        },
        r: 1.7,
        prio: -1,
        label: 'Talk to ' + TALK[n][0].split(' ')[0],
        when: () => inBarn() && !this.bg && (F['tk_' + n] || 0) < TALK[n][1].length && !!this.who7[n],
        act: () => {
          const k = F['tk_' + n] || 0;
          F['tk_' + n] = k + 1;
          this.say(TALK[n][0], TALK[n][1][k], 3.4);
          if (n === 'kit' && k === 0) this.learn('parker');
        },
      } as any);
    // ---- the forwarding house
    U.add({
      id: 'key7',
      ...R.keys7,
      r: 1.6,
      prio: 1,
      label: 'Take the key to the slip',
      when: () => inBarn() && !F.key7,
      act: () =>
        p.use(
          'interact',
          0.6,
          () => {
            F.key7 = 1;
            R.keyMesh.visible = false;
            sound.play('keys', { v: 0.9 });
            G.inv.add('slipkey', 1);
            bus.emit('got', { item: 'slipkey', n: 1 });
            this.storeGoal();
            this.checkpointSoon();
          },
          R.keys7,
        ),
    });
    look('desk', R.desk7, 1.7, 'Read what is on the desk', 'waybill7', inBarn, '', 'ironhands');
    U.add({
      id: 'box7',
      ...R.box7,
      r: 1.9,
      prio: 0.6,
      label: 'Look in the small box',
      when: () => inBarn() && !F.box7,
      act: () => {
        if (G.pursuit.level >= 5) return this.say('Isaiah', 'Not with them at my back.', 1.4);
        F.box7 = 1;
        G.cine.play(scenes.box(this), () => {
          for (const d of ['slate7', 'waybill7']) if (!G.inv.s.docs.includes(d)) G.inv.s.docs.push(d);
          this.learn('ironhands');
          this.storeGoal();
          this.checkpointSoon();
        });
      },
    });
    U.add({
      id: 'chain7',
      ...R.chain7,
      z: SLIP.z - 1.8,
      r: 2,
      prio: 1,
      label: () => (F.key7 ? 'Unlock the chain' : 'Look at the lock'),
      when: () => this.idx() < 3 && this.idx() > 0,
      act: () => {
        if (!F.key7) return this.say('Isaiah', 'I could break it. They\u2019d hear me in Cincinnati.', 2.4);
        if (!F.box7) return this.say('Isaiah', 'Not yet. There was a boy came through that building.', 2.4);
        if (G.pursuit.level >= 5) return this.say('Isaiah', 'Not with them at my back.', 1.4);
        p.use(
          'interact',
          0.8,
          () => {
            sound.play('unlock', { v: 1 });
            sound.play('chain', { x: R.chain7.x, y: 0.6, z: R.chain7.z, v: 0.7 });
            G.inv.take('slipkey', 1);
            this.gather();
          },
          { x: SLIP.x, z: SLIP.z - 2.6 },
        );
      },
    } as any);
    // ---- the windlass
    U.add({
      id: 'haul7',
      x: R.winch7.x + 0.5,
      y: R.winch7.y,
      z: R.winch7.z,
      r: 2.1,
      prio: 1,
      label: 'Haul the line',
      hold: 999,
      when: () => this.stage === 'stand7' && !!F.refused && this.haul < 1,
      act: () => {},
      tick: (_f: number, dt: number) => this.wind(dt),
    } as any);
    U.add({
      id: 'sit7',
      x: R.post7.x - 0.7,
      y: R.post7.y + 0.9,
      z: R.post7.z + 0.7,
      r: 2.2,
      prio: 2,
      label: 'Sit with him',
      when: () => this.stage === 'moses7' && !this.bg,
      act: () => G.cine.play(scenes.tomorrow(this), () => this.to('drowned'), false),
    });
    // ---- the hanging irons
    for (const A of R.irons7)
      U.add({
        id: 'iron' + A.i,
        x: A.x,
        y: A.y,
        z: A.z,
        r: 1.9,
        prio: 1.4,
        label: () => (A.up ? 'Strike out the pin' : 'Haul the anchor up'),
        when: () => this.stage === 'drowned' && !!G.boss?.active && !A.fall && !A.on && (G.boss as any).act !== 'last',
        act: () =>
          A.up
            ? p.use('hammer1', 0.42, () => this.dropIron(A), A)
            : p.use(
                'bellows',
                1.5,
                () => {
                  A.up = true;
                  A.iron.visible = A.pin.visible = true;
                  A.iron.position.copy(A.home);
                  A.iron.rotation.set(0, 0, 0);
                  sound.play('ratchet', { x: A.x, y: 2, z: A.z, v: 0.9 });
                },
                A,
              ),
      } as any);
    U.add({
      id: 'end7',
      get x() {
        return (G.boss?.pos.x ?? 0) as number;
      },
      y: 1.2,
      get z() {
        return ((G.boss?.pos.z ?? 0) + 1) as number;
      },
      r: 3.2,
      prio: 4,
      label: 'Bring down the anchor',
      when: () => this.stage === 'drowned' && !!(G.boss as any)?.beaten,
      act: () => bus.emit('drownedend'),
    } as any);
    item('7b_salve', 'salve', 1, 5.4, null, 60.4);
    item('7b_ball', 'ball', 4, -6.4, null, 45.8);
    item('7r_shell', 'shell', 3, 9.6, null, 19.6);
    item('7r_cloth', 'cloth', 2, -10.8, null, 10.2);
    const S = R.desk7,
      sy = G.world.floorAt(S.x + 2.2, S.z + 1.2);
    item('7s_ball', 'ball', 6, S.x + 0.7, S.y - 0.05, S.z + 0.2);
    item('7s_salve', 'salve', 1, S.x - 3.6, sy, S.z - 1.4);
    item('7s_shell', 'shell', 4, S.x + 3.4, sy, S.z + 3.6);
    item('7w_salve', 'salve', 1, 4.2, null, -10.4);
    item('7w_shell', 'shell', 4, -11.6, null, -13.0);
    item('7w_ball', 'ball', 6, 2.4, null, -12.4);
    item('7f_salve', 'salve', 1, FLATS.x - 6.6, FLATS.y, FLATS.z + 2.9);
    item('7f_shell', 'shell', 4, FLATS.x + 6.4, FLATS.y, FLATS.z + 2.8);
    this.triggers(at);
    this.people(at);
  }
  protected checkpointSoon() {
    later(
      () => G.mode === 'play' && (G.pursuit.level < 5 || this.stage === 'drowned') && G.player.alive && this.checkpoint(),
      1500,
    );
  }
  private storeGoal() {
    const F = this.flags,
      R = G.world.ref;
    if (!F.key7) this.goal('Get the key to the slip from the forwarding house.', R.keys7);
    else if (!F.box7) this.goal('Look in the small box by the south wall.', R.box7);
    else {
      this.goal('Unlock the chain across the slip.', R.chain7);
      if (this.stage === 'barn7') this.to('wharf7');
    }
  }
  // ---------------------------------------------------------------- everybody at the water
  private gather() {
    G.cine.play(scenes.parting(this), () => {
      G.mode = 'play';
      bus.emit('ask', {
        q: 'Fourteen years of names and prices, in one chest. It will be proof, if it gets there.',
        o: [
          [
            'Send the books over',
            'They will be read out in a free state. The ferry rides low, and can take less.',
            () => this.send(1),
          ],
          [
            'Bury them on the bank',
            'The ferry runs light. The proof stays on this side until somebody comes for it.',
            () => this.send(0),
          ],
        ],
      });
    });
  }
  private send(k: number) {
    this.flags.books7 = k;
    G.cine.play(scenes.sent(this, !!k), () => this.to('stand7'));
  }
  private enforcer(id: string, x: number, z: number, o: any = {}, hot = true) {
    if (this.dead.has(id) || G.enemies.some((e) => e.id === id)) return null;
    const e = new Enforcer({ id, x, z, ...o });
    G.enemies.push(e);
    if (hot) this.rouse(e);
    return e;
  }
  private rouse(e: Enemy) {
    e.know = { x: G.player.pos.x, z: G.player.pos.z, t: G.time };
    e.aware = 1.1;
    e.setAlert('hunting');
  }
  private from(k: number): [number, number] {
    return (
      [
        [-26, 14.4],
        [25, 14.6],
        [1, 33],
      ] as [number, number][]
    )[k];
  }
  private wave(k: number) {
    const hard = settings.difficulty === 'harrowing',
      easy = settings.difficulty === 'story' || (this.flags.standtries || 0) >= 2,
      at = (t: number, f: () => void) => this.queue.push({ t, f }),
      men = (id: string, w: number, c = 2) => {
        const [x, z] = this.from(w);
        this.enforcer(id, x + rnd.range(-1.5, 1.5), z, { collar: easy ? 1 : c });
      },
      hol = (id: string, w: number) => {
        const [x, z] = this.from(w);
        const e = this.foe('hollow', { id, x: x + rnd.range(-2, 2), z: z + rnd.range(-1, 1) }, true);
        if (e) this.rouse(e);
      };
    if (k === 0) {
      at(0.4, () => men('e0a', 2));
      at(2.5, () => hol('e0h', 0));
      at(7, () => men('e0b', 1, 1));
    }
    if (k === 1) {
      at(0.5, () => men('e1a', 0));
      at(3, () => hol('e1h', 1));
      at(5, () => !easy && hol('e1i', 0));
      at(9, () => men('e1b', 2));
    }
    if (k === 2) {
      at(0.2, () => men('e2a', 2, 1));
      at(4, () => hol('e2h', 1));
      at(7, () => !easy && men('e2b', 1, 1));
      if (hard) at(10, () => men('e2c', 0, 2));
    }
  }
  /** two more loads to go over, and nobody will step onto the slip with one of them near it */
  private stand(dt: number) {
    const F = this.flags,
      f = this.ferry,
      alive = G.enemies.filter((e) => e.alive);
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      q.t -= dt;
      if (q.t <= 0 && alive.length < (settings.difficulty === 'harrowing' ? 6 : 5)) {
        this.queue.splice(i, 1);
        q.f();
        break;
      }
    }
    if (F.refused) return this.guardMoses(dt, alive);
    const near = alive.some((e) => dist2(e.pos.x, e.pos.z, SLIP.x, SLIP.z + 1) < 7.5);
    if (f.go > 0 && f.k >= 1) {
      // over there, for as long as it takes to hand down four children and a grandmother
      this.landT += dt;
      if (this.landT < 1.2) this.riders = this.riders.filter((r) => r.w === this.who7.kit);
      if (this.landT > 3) {
        for (const n of LOADS[F.load || 0]) this.drop(n);
        f.go = -1;
        this.landT = 0;
      }
    } else if (f.go < 0 && f.k <= 0) {
      f.go = 0;
      F.load = (F.load || 0) + 1;
      this.loadT = 0;
      this.say('Kit Marrow', F.load === 1 ? 'Next! Come on, come on, mind the gap!' : 'Last ones! That\u2019s everybody!', 2);
      sound.play('wood', { x: SLIP.x, y: 0, z: SLIP.z - 3, v: 0.9, r: 0.7 });
      G.inv.add('shell', 2);
      bus.emit('got', { item: 'shell', n: 2 });
      this.checkpointSoon();
      if (F.load === 2) return this.refusal();
    } else if (!f.go) {
      if (!near) this.loadT += dt;
      else
        this.once('h7_near', () =>
          bus.emit('tip', 'Nobody will step down to the boat while one of them is close to the slip. Drive them off it.'),
        );
      const T0 = 11;
      LOADS[1].forEach((n, i) => {
        const w = this.who7[n];
        if (w && w.mode === 'act' && this.loadT > 1 + i * 1.7 && !this.riders.some((r) => r.w === w))
          w.walk(SLIP.x + (i % 2 ? 0.5 : -0.5), SLIP.z - 1.9, true, () =>
            this.aboard(w, i % 2 ? 1.1 : -1.1, -2.6 + i * 1.5, Math.PI, i % 4 === 3 ? 'stand' : 'kneel_loop'),
          );
      });
      if (this.loadT > T0) {
        this.load7(1);
        f.go = 1;
        this.landT = 0;
        this.wave(1);
        this.say('Kit Marrow', 'Haul away!', 1.4);
      }
    }
    const n = F.load || 0;
    this.goal(
      f.go > 0
        ? `Hold the slip. The ferry is going over. ${n ? 'Second' : 'First'} load.`
        : f.go < 0
          ? 'Hold the slip. The ferry is coming back.'
          : near
            ? 'Drive them away from the slip.'
            : 'Hold the slip while they get aboard.',
      SLIP,
    );
    this.guardMoses(dt, alive);
  }
  private guardMoses(dt: number, alive: Enemy[]) {
    const m = this.who7.moses;
    this.shotT -= dt;
    if (!m || m.mode === 'follow') return;
    const V = new T.Vector3(),
      t = alive
        .filter((e) => dist2(e.pos.x, e.pos.z, m.pos.x, m.pos.z) < 11)
        .sort((a, b) => dist2(a.pos.x, a.pos.z, m.pos.x, m.pos.z) - dist2(b.pos.x, b.pos.z, m.pos.x, m.pos.z))[0];
    if (!t) return;
    m.yaw = yawOf(t.pos.x - m.pos.x, t.pos.z - m.pos.z);
    if (this.shotT > 0) return;
    this.shotT = 4.2;
    const c = t.chest(V),
      h = m.ch.bonePos('hand_R', new T.Vector3()),
      l = c.distanceTo(h) || 1,
      [x, y, z] = [(c.x - h.x) / l, (c.y - h.y) / l, (c.z - h.z) / l];
    G.stage.fx.muzzle(h.x + x * 0.6, h.y + 0.1, h.z + z * 0.6, x, y, z, 1.4);
    sound.play('shotgun', { x: h.x, y: h.y, z: h.z, v: 0.85, wet: 0.3 });
    m.play('long_fire', false, { next: 'long_aim' });
    later(() => this.who7.moses === m && m.mode === 'act' && m.play('long_aim', true), 700);
    t.hit({
      dmg: 46,
      part: 'body',
      x: c.x,
      y: c.y,
      z: c.z,
      dx: x,
      dz: z,
      stagger: 60,
      kind: 'shot',
      heavy: false,
      weapon: 'shotgun',
    } as any);
  }
  private refusal() {
    later(() => {
      if (this.stage !== 'stand7') return;
      G.cine.play(scenes.refuse(this), () => {
        this.flags.refused = 1;
        this.post();
        this.haulGoal();
        this.wave(2);
        later(() => this.stage === 'stand7' && this.climbers(1), 9000);
        this.checkpointSoon();
      });
    }, 500);
  }
  /** at the head of the slip, with his back to the boat */
  private post() {
    const m = this.set('moses', SLIP.x - 0.4, SLIP.z + 2.4, 0, 'long_aim');
    m.pos.y = 0.18;
    this.armMoses();
  }
  private haulGoal() {
    this.goal('Get out to the coal flats and haul the ferry\u2019s line in on the windlass.', G.world.ref.winch7);
  }
  private wind(dt: number) {
    const R = G.world.ref,
      W = R.winch7;
    if (this.haul >= 1) return;
    this.haul += dt / (settings.difficulty === 'story' ? 9 : 12);
    W.drum.rotation.z += dt * 2.8;
    sound.play('ratchet', { x: W.x, y: 1, z: W.z, v: 0.8, gap: 0.5 });
    sound.play('wood', { x: W.x, y: 1, z: W.z, v: 0.4, r: 0.6, gap: 1.3 });
    bus.emit('haul', clamp(this.haul));
    if (this.haul > 0.4)
      this.once('h7_haul', () => this.say('Moses', 'I\u2019ve got them! Turn it, Isaiah! Don\u2019t look round!', 2.4));
    if (this.haul >= 1) {
      bus.emit('haul', -1);
      G.cine.play(scenes.fall(this), () => this.to('moses7'), false);
    }
  }
  // ---------------------------------------------------------------- the boss
  beast() {
    if (!G.boss) (G as any).boss = new Drowned(FLATS.x, FLATS.y, FLATS.z, FLATS.hx, FLATS.hz, G.world.ref.winch7);
    const b = G.boss as any as Drowned;
    if (settings.difficulty === 'harrowing' && b.hp === b.max && b.max > 1150) b.hp = b.max = 1150;
    return b;
  }
  private climbers(n: number) {
    if ((this.stage !== 'drowned' && this.stage !== 'stand7') || G.mode !== 'play') return;
    const b = G.boss as any as Drowned | null;
    if (this.stage === 'drowned' && (!b?.alive || b.act === 'last')) return;
    const L: [number, number][] = [
      [FLATS.x - FLATS.hx + 0.7, FLATS.z + 3.6],
      [FLATS.x + FLATS.hx - 0.8, FLATS.z - 2.6],
      [FLATS.x - 3.2, FLATS.z + FLATS.hz - 0.8],
    ];
    for (let i = 0; i < n; i++) {
      const [x, z] = L[(i + this.callN) % 3];
      this.callN++;
      G.stage.fx.splash(x, WATER + 0.05, z, 30, 1.7);
      sound.play('water', { x, y: 0, z, v: 1, r: 0.7 });
      const e = new Hollow({ id: 'cl' + this.callN, x, z });
      G.enemies.push(e);
      this.rouse(e);
    }
    this.once('h7_climb', () => this.say('Isaiah', 'It\u2019s giving them back.', 1.6));
  }
  private voices() {
    const p = G.player;
    if (!G.inv.s.up.includes('resist')) {
      G.inv.s.up.push('resist');
      bus.emit('toast', 'Resistance: hold your ground when it calls you');
    }
    const n = (this.flags.calls7 = (this.flags.calls7 || 0) + 1) - 1;
    this.say(CALLS[(n * 2) % 4][0], CALLS[(n * 2) % 4][1], 2.6);
    later(
      () =>
        this.stage === 'drowned' &&
        (G.boss as any)?.act === 'call' &&
        this.say(CALLS[(n * 2 + 1) % 4][0], CALLS[(n * 2 + 1) % 4][1], 2.4),
      2700,
    );
    sound.play('choir', { v: 0.8, r: 0.6 });
    if (n < 2)
      bus.emit(
        'tip',
        `It is using their voices, and it is walking you into the river. Hold ${this.key('aim', 'Guard')} and stand fast until it stops.`,
      );
    void p;
  }
  private dropIron(A: any) {
    if (!A.up) return;
    A.up = false;
    A.fall = true;
    A.v = 0;
    A.pin.visible = false;
    sound.play('clang', { x: A.x, y: 1.4, z: A.z, v: 1 });
    sound.play('chain', { x: A.x, y: 3, z: A.z, v: 1, r: 1.3 });
    G.stage.fx.sparks(A.pin.position.x, A.pin.position.y, A.pin.position.z, 16, 0, 1, 0.3, 1.2);
  }
  private irons(dt: number) {
    const b = G.boss as any as Drowned | null,
      V = new T.Vector3();
    for (const A of G.world.ref.irons7) {
      const o = A.iron as T.Object3D;
      if (A.on) {
        if (!b || b.act !== 'pinned') {
          A.on = false;
          A.fall = true;
          A.v = 0;
          continue;
        }
        b.crown(V);
        o.position.set(V.x, V.y + 0.1, V.z);
        o.rotation.set(0.16, 0.3, 0.1 * Math.sin(b.actT * 11));
        continue;
      }
      if (!A.fall) continue;
      A.v += 21 * dt;
      o.position.y -= A.v * dt;
      if (b && (b.act === 'down' || b.act === 'crash')) {
        b.crown(V);
        const d = Math.hypot(o.position.x - V.x, (o.position.z - V.z) * 0.62);
        if (d < 1.9 && o.position.y - 0.9 < V.y && b.pin(A)) {
          A.fall = false;
          A.on = true;
          this.once('h7_pin', () => this.say('Isaiah', 'Stay there.', 1.2));
          continue;
        }
      }
      const y = o.position.z < FLATS.z - FLATS.hz ? WATER - 2 : FLATS.y + 0.45;
      if (o.position.y < y) {
        o.position.y = y;
        A.fall = false;
        o.rotation.z = 0.5;
        sound.play('slam', { x: o.position.x, y: 0, z: o.position.z, v: 1 });
        G.stage.fx.splinters(o.position.x, 0.2, o.position.z, 14);
        G.cam.shake(0.4);
      }
    }
  }
  private stand7() {
    const b = this.beast(),
      F = this.flags,
      p = G.player;
    this.clearFoes();
    G.mercy = Math.max(0.5, 0.95 - 0.12 * (F.drowntries || 0));
    b.sink(true);
    b.back7();
    if ((F.hurt7 || 1) > 1 && b.hp === b.max) b.wounded(F.hurt7);
    b.active = true;
    p.reset(FLATS.x, FLATS.z + 3.4, Math.PI);
    if (p.weapon?.id !== 'hammer') p.equip?.('hammer');
    this.ferry.k = b.phase === 3 ? 0.76 : b.phase === 2 ? 0.6 : 0.42;
    this.ferry.go = 1;
    this.ferry.stop = true;
    this.hull = 100;
    this.cue = null;
    if (!F.drowntries)
      bus.emit(
        'tip',
        'It wants the ferry. While you are hurting it, it cannot have it. When it reaches for you, let it miss, and hit what it leaves on the boards.',
      );
  }
  private fight(dt: number) {
    const b = G.boss as any as Drowned | null,
      f = this.ferry;
    if (!b || !b.alive) return;
    this.irons(dt);
    if (b.gripped) {
      this.hull -=
        dt *
        (this.flags.books7 ? 5.2 : 4) *
        (settings.difficulty === 'story' ? 0.6 : settings.difficulty === 'harrowing' ? 1.2 : 1);
      if (this.hull <= 0) return this.foundered();
      this.once('h7_bail', () => later(() => this.say('Ruth Bell', 'Bail! Use your hats!', 1.6), 2600));
    } else if (b.act !== 'last') this.hull = Math.min(100, this.hull + dt * 0.9);
    if (b.gripped) void 0;
    else if (b.act !== 'last') f.k = Math.min(0.93, f.k + dt / 330);
    else f.k = Math.min(1, f.k + dt / 60);
    const pc = Math.round(clamp((f.k - 0.42) / 0.51) * 50 + 50),
      h = Math.max(1, Math.round(this.hull));
    if (b.act !== 'last')
      this.goal(
        b.gripped ? `Strike its hand off the windlass! Ferry ${h}% sound.` : `Keep it off the ferry. ${pc}% across, ${h}% sound.`,
        b.gripped ? G.world.ref.winch7 : undefined,
      );
  }
  private foundered() {
    const self = this;
    if (G.mode !== 'play') return;
    G.cine.play(
      (function* () {
        self.ferry.stop = true;
        const g = G.world.ref.ferry7.g.position;
        G.cine.shot([g.x + 6, 2.6, g.z + 9, g.x, 0.4, g.z, 44], [g.x + 5.2, 2.2, g.z + 8, g.x, 0, g.z, 38], 4);
        sound.play('wood', { x: g.x, y: 0, z: g.z, v: 1, r: 0.4 });
        sound.play('water', { v: 1, r: 0.5 });
        yield 1.8;
        bus.emit('fade', { to: 0, d: 0.7 });
        yield 1;
        bus.emit('lines', ['The line parted, and the lamps went out, first the one and then the other.']);
        yield 4.4;
        bus.emit('lines', null);
        yield 0.4;
        bus.emit('fade', { to: 1, d: 0.6 });
      })(),
      () => this.retry(),
    );
  }
  // ---------------------------------------------------------------- where everybody is
  protected people(at: Stage) {
    const F = this.flags;
    if (at === 'bluff7') this.party();
    if (at === 'barn7' || at === 'wharf7') this.barnfolk();
    if (at === 'stand7') {
      G.world.ref.chain7.set(false);
      this.set('sarah', -8.2, -13.0, 0.9);
      this.set('ruth', -7.0, -13.2, 0.5);
      this.post();
      if (F.refused) {
        this.dock(0);
        this.load7(2);
      } else if ((F.load || 0) >= 1) {
        this.queue7();
        this.need('kit', SLIP.x, SLIP.z);
        this.aboard(this.who7.kit, 0, FERRY7.hz - 0.7, Math.PI);
      } else {
        this.queue7();
        this.load7(0);
        this.ferry.k = 0.12;
        this.ferry.go = 1;
      }
    }
    if (at === 'moses7' || at === 'drowned') {
      this.load7(2);
      this.ferry.k = at === 'moses7' ? 0.16 : 0.42;
      this.sitMoses();
      this.ride(0);
    }
  }
  protected triggers(_at: Stage) {
    const F = this.flags,
      P = G.player.pos,
      B = G.world.ref.barn7,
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
      'men',
      ['bluff7'],
      () => P.z < 76,
      () => {
        this.say('Moses', 'Two on the path. Go round them or go through them, but don\u2019t let them shout.', 3.2);
      },
    );
    t(
      'field',
      ['bluff7'],
      () => P.z < 41,
      () => {
        this.say('Sarah', 'That\u2019s it. By the fence. There\u2019s a light in the boards.', 2.4);
        this.checkpointSoon();
      },
    );
    t(
      'barn',
      ['bluff7'],
      () => dist2(P.x, P.z, B.x + 7, B.z) < 2.6 && G.pursuit.level < 5,
      () => G.cine.play(scenes.barn(this), () => this.to('barn7')),
    );
    t(
      'store',
      ['barn7'],
      () => dist2(P.x, P.z, 18, -3.5) < 13 && G.pursuit.level < 5,
      () => this.say('Isaiah', 'Look at the necks of them.', 1.6),
    );
    t(
      'cases',
      ['barn7'],
      () => Math.abs(P.x - 18) < 4.6 && Math.abs(P.z + 3.5) < 5.2,
      () => {
        this.say('Isaiah', 'Fourteen boxes. All of them marked for the same place.', 2.6);
        this.checkpointSoon();
      },
    );
  }
  spawn(g: string) {
    if (this.spawned.has(g)) return;
    this.spawned.add(g);
    const easy = settings.difficulty === 'story',
      hard = settings.difficulty === 'harrowing';
    if (g === 'path') {
      this.foe('overseer', {
        id: 'p1',
        x: 3,
        z: 62,
        yaw: 0,
        route: [
          [4.6, 63, 4],
          [1.6, 51, 3],
        ],
      } as any);
      this.foe('overseer', {
        id: 'p2',
        x: -2,
        z: 44,
        yaw: 0,
        club: true,
        route: [
          [0, 45, 3],
          [6.5, 39.5, 4],
        ],
      } as any);
      if (hard) this.foe('hound', { id: 'p3', x: 7, z: 40 } as any);
    }
    if (g === 'store7') {
      this.enforcer(
        's1',
        9.4,
        6,
        {
          collar: 1,
          yaw: 0,
          route: [
            [9.4, 8.6, 4],
            [9.8, -9.4, 3],
          ],
        },
        false,
      );
      this.enforcer(
        's2',
        15.6,
        -12.4,
        {
          collar: 1,
          yaw: Q,
          route: [
            [14.4, -12.2, 4],
            [23.6, -12.0, 3],
            [24.8, 4.4, 4],
            [23.6, -12.0, 2],
          ],
        },
        false,
      );
      this.foe('overseer', {
        id: 's3',
        x: 0.6,
        z: 13.6,
        yaw: Q,
        route: [
          [-9, 14, 4],
          [15, 13, 4],
        ],
      } as any);
      if (!easy)
        this.enforcer(
          's4',
          18.4,
          -5.2,
          {
            collar: hard ? 2 : 1,
            yaw: Math.PI,
            route: [
              [17.6, -5.6, 7],
              [18.6, -1.2, 5],
            ],
          },
          false,
        );
    }
  }
  protected enter(s: Stage, loaded: boolean) {
    const F = this.flags,
      p = G.player,
      R = G.world.ref;
    this.hour(s === 'bluff7' ? 'dusk' : 'night');
    G.mercy = 1;
    if (s === 'bluff7') {
      this.spawn('path');
      this.goal('Go down to the tobacco barn. Stay out of the lantern light.', R.barn7.at(7, 0));
    }
    if (s === 'barn7') {
      this.spawn('store7');
      this.storeGoal();
      if (!loaded) {
        this.checkpointSoon();
        later(
          () =>
            this.stage === 'barn7' &&
            this.say('Kit Marrow', 'East side\u2019s darkest. Two doors. Don\u2019t use the one with the light on it.', 3.4),
          2600,
        );
      }
    }
    if (s === 'wharf7') {
      this.spawn('store7');
      this.goal('Unlock the chain across the slip.', R.chain7);
    }
    if (s === 'stand7') {
      R.chain7.set(false);
      R.chain7.col.on = true;
      if (!loaded) {
        p.hp = Math.max(p.hp, 80);
        G.inv.add('ball', 6);
        G.inv.add('shell', 2);
        F.load = 0;
        for (const n of ['ruth', 'sarah']) this.set(n, n === 'ruth' ? -7.0 : -8.2, -13.1, 0.7);
        this.queue7();
        this.post();
        this.load7(0);
        this.ferry.k = 0.12;
        this.ferry.go = 1;
        this.wave(0);
        this.goal('Hold the slip. The ferry is going over.', SLIP);
      } else if (F.refused) {
        this.haulGoal();
        this.wave(2);
        later(() => this.stage === 'stand7' && this.climbers(1), 9000);
      } else if ((F.load || 0) >= 2) this.refusal();
      else this.wave(F.load || 0);
    }
    if (s === 'moses7') {
      this.ferry.go = 1;
      this.ferry.stop = false;
      if (loaded || !this.watchers.length) this.still();
      this.goal('Go to him.', { x: R.post7.x - 0.7, z: R.post7.z + 0.7 });
    }
    if (s === 'drowned') {
      const go = () => {
        this.stand7();
        if (!loaded) this.checkpoint();
      };
      if (loaded) go();
      else {
        p.hp = Math.max(p.hp, 90);
        if (!G.inv.count('salve')) G.inv.add('salve', 1);
        if (G.inv.count('shell') < 4) G.inv.add('shell', 4);
        this.ferry.k = 0.42;
        G.cine.play(scenes.rises(this), go);
      }
    }
    if (s === 'end') G.mode = 'end';
  }
  // ---------------------------------------------------------------- moment to moment
  update(dt: number) {
    this.flow(dt);
    if (G.mode === 'play') {
      if (this.stage === 'stand7') this.stand(dt);
      else if (this.stage === 'drowned') this.fight(dt);
      if (this.stage !== 'drowned' && this.stage !== 'stand7') this.tidy();
      if (this.stage === 'moses7') this.ferry.k = Math.min(0.4, this.ferry.k);
    }
    this.ride(dt);
    if (this.stage === 'drowned') {
      const S = G.world.ref.sign7;
      const a = Math.sin(G.time * 2.1),
        s = this.who7.sarah;
      if (this.swing7 === 2) S.set(true, NORTH.x + a * 1.9, 2 - Math.abs(a) * 0.4, -119.4, 1.8);
      else if (this.swing7 && s) {
        const h = s.ch.bonePos('hand_R', new T.Vector3());
        S.set(true, h.x + a * 0.16, h.y - 0.4, h.z);
      } else S.set(false);
    }
    if (this.walk7 && G.mode === 'cine') {
      const p = G.player;
      p.pos.z += this.walk7 * dt;
      p.pos.y = G.world.floorAt(p.pos.x, p.pos.z);
      p.place();
    }
    this.weather(dt);
    this.score(dt);
  }
  command() {}
  protected weather(dt: number) {
    const s = G.stage,
      p = G.player.pos,
      h = s.hour as string,
      cp = s.cam.position,
      ins = s.rain.indoors(cp.x, cp.y, cp.z);
    s.rain.u.amount.value = 0;
    s.sky.u.clear.value = damp(s.sky.u.clear.value, 1, 0.6, dt);
    const lift = ins ? (h === 'night' ? 2.2 : 1.8) : h === 'morning' ? 1.5 : h === 'dusk' ? 2.5 : 4.1;
    s.lift = damp(s.lift, lift, G.mode === 'cine' ? 40 : 2, dt);
    s.fogTo.c.set(ins ? 0x2a2426 : h === 'morning' ? 0xc3cdd8 : h === 'dusk' ? 0x8f6a72 : 0x24476a);
    s.fogTo.d = ins ? 0.004 : h === 'morning' ? 0.0075 : h === 'dusk' ? 0.005 : 0.0062;
    s.sky.u.glow.value.w = damp(s.sky.u.glow.value.w, 0, 0.5, dt);
    this.owl -= dt;
    if (this.owl < 0) {
      this.owl = rnd.range(9, 20);
      const a = rnd.range(0, 6.28);
      if (h !== 'morning' && this.idx() < 3)
        sound.play('owl', { x: p.x + Math.sin(a) * 22, y: 6, z: p.z + Math.cos(a) * 22, v: 0.3 });
    }
    sound.indoor = damp(sound.indoor, ins ? 1 : 0, 3, dt);
    if (G.mode === 'title') return;
    const b = this.stage === 'drowned' && !!G.boss?.active;
    sound.loop('rain', 'L_rain', 0);
    sound.loop('wind', 'L_wind', ins ? 0.06 : 0.22);
    sound.loop('crick', 'L_crickets', this.idx() > 3 ? 0 : ins ? 0.03 : 0.14);
    sound.loop('creek', 'L_water', Math.round(clamp(1.1 - Math.max(0, cp.z + 16) / 46, 0.03, 1) * (b ? 34 : 22)) / 50);
    sound.loop('fire', 'L_fire', 0);
    this.vol = damp(this.vol, (G.boss as any)?.act === 'call' ? 0.55 : 0, 4, dt);
    sound.loop('hymn', 'L_hymn', this.vol < 0.01 ? 0 : Math.round(this.vol * 50) / 50);
  }
  protected mood(): Want | null {
    const s = this.stage as Stage7;
    if (s === 'bluff7') return 'north';
    if (s === 'barn7' || s === 'wharf7') return 'stealth';
    if (s === 'stand7') return 'pursuit';
    if (s === 'moses7') return 'sorrow';
    if (s === 'drowned') return 'boss';
    return null;
  }
  protected preludes(s: Stage) {
    const N: Partial<Record<Stage, any[]>> = {
      bluff7: ['north', 'freedom', 'sorrow'],
      barn7: ['stealth', 'sorrow', 'suspicion'],
      wharf7: ['sorrow', 'pursuit'],
      stand7: ['pursuit', 'combat', 'combat_high', 'dread'],
      moses7: ['sorrow', 'boss'],
      drowned: ['boss', 'freedom'],
    };
    sound.preload(...(N[s] || []));
  }
  protected star() {}
  protected machines() {}
}
