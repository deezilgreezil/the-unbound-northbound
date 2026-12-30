import * as T from 'three';
import { G, later, newStats } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Want } from '../audio/score';
import { clamp, damp, dampAngle, dist2, rnd, yawOf } from '../core/math';
import { Hollow } from '../actors/foes';
import { Kin, Shepherd } from '../actors/shepherd';
import { Npc } from '../actors/npc';
import type { CastName } from '../actors/character';
import { Chapter, type SaveState, type Stage, type Stage6 } from './chapter1';
import { freshInv, type InvState } from './inventory';
import { settings } from '../core/settings';
import { CHURCH, GREEN, UNDER, type Held } from '../world/accord';
import type { Echo } from './sense';
import * as scenes from './scenes6';
import type { Scene } from './cinematic';
export const ORDER6: Stage[] = ['ridge6', 'accord', 'night6', 'under', 'chamber', 'shepherd', 'end'];
const Q = Math.PI / 2;
const KIT = (): InvState => ({
  ...freshInv(),
  slots: [
    { id: 'hammer', n: 1 },
    { id: 'knife', n: 1 },
    { id: 'revolver', n: 1 },
    { id: 'shotgun', n: 1 },
    { id: 'ball', n: 10 },
    { id: 'shell', n: 5 },
    { id: 'salve', n: 2 },
    { id: 'cloth', n: 1 },
  ],
  quest: ['star', 'ledger'],
  mags: { revolver: 4, shotgun: 2 },
  quick: ['hammer', 'revolver', 'shotgun', 'knife'],
  up: ['awake'],
});
/** figure, size, and the shade of their clothes */
const WHO: Record<string, [CastName, number?, number?]> = {
  moses: ['moses'],
  sarah: ['sarah'],
  voss: ['voss'],
  abigail: ['abigail'],
  amiel: ['brother'],
  prudence: ['sister'],
  br2: ['brother_b', 0.97, 0xd8d0c4],
  br3: ['brother_c', 1.03, 0xc8ccd8],
  br4: ['brother_d', 0.99, 0xe0d8c8],
  br5: ['brother', 1.01, 0xccc4b8],
  si2: ['sister_b', 0.97, 0xd8dce8],
  si3: ['sister_c', 1.02, 0xe0d4c8],
  si4: ['sister_d', 0.98, 0xc8c8d4],
  si5: ['sister', 1.0, 0xd8d0d0],
  h1: ['ida_c', 0.97, 0xc8c0b0],
  h2: ['solomon_c', 0.97, 0xc0bcb4],
  h3: ['ida_b', 0.92, 0xb8c4d4],
  h4: ['solomon_b', 1.03, 0xb4b8a8],
  h5: ['ida_d', 1.0, 0xd0c0b8],
  h6: ['solomon_d', 0.93, 0xc8ccd0],
};
const FOLK = ['amiel', 'prudence', 'br2', 'si2', 'br3', 'si3', 'br4', 'si4', 'br5', 'si5'];
const NAMES: Record<string, string> = {
  Sarah: 'sarah',
  Moses: 'moses',
  'Brother Amiel': 'amiel',
  'Sister Prudence': 'prudence',
};
/** where the congregation stands when it sleeps */
const ASLEEP: [number, number][] = [
  [-3.4, 25],
  [4.2, 22.5],
  [-2.6, 13.6],
  [5.4, 11],
  [-6.8, 4.6],
  [1.4, 3.6],
  [7.6, -1.2],
  [-3.6, -4.6],
  [3.2, -10.4],
];
/** seconds of singing, and of listening */
const SING = [7.5, 5.6, 8, 6.2],
  HUSH = [3.8, 4.4, 3.6, 4.8];
/** what is left of them, for anybody who can hear it */
const ECHO: Record<string, [string, string]> = {
  w0: ['A man', 'I had a mule named Captain. I had a mule named Captain. I had a mule.'],
  e0: ['A boy', 'It\u2019s dark, but somebody\u2019s got my hand.'],
  w1: ['A woman', 'I was at the wash. I had one sleeve on the line.'],
  e1: ['A man', 'Eleven feet of chain. He counted it out loud so we would know.'],
  w2: ['An old woman', 'Don\u2019t let go the tune, children. Don\u2019t let go of it.'],
  e2: ['A girl', 'My name begins with a P. I know that much. It begins with a P.'],
};
/** Chapter Six, The Congregation */
export class Chapter6 extends Chapter {
  n = 6;
  guards = 'Keeper';
  who6: Record<string, Npc> = {};
  /** how loud the hymn is, 0 to 1 */
  sing = 0;
  /** while they stand asleep: whether they are singing, and how long till that changes */
  hymn: { on: boolean; left: number; len: number } | null = null;
  /** how nearly awake they are */
  sus = 0;
  private hi = 0;
  private sway = 0;
  private beatT = 0;
  private drill = 0;
  private seated = false;
  private dz: Kin[] = [];
  private grave: T.Group | null = null;
  constructor() {
    super();
    const on = (k: string, f: (v: any) => void) => bus.on(k, (v: any) => G.ch === (this as any) && f(v));
    on('echo', (e: Echo) => {
      this.say(e.who, e.t, 1.6 + e.t.length * 0.05);
      sound.play('gasp', { x: e.x, y: e.y, z: e.z, v: 0.5 });
      this.flags.echo6 = [...(this.flags.echo6 || []), e.id];
      if (e.id === 'w0')
        this.once('h6_echo', () =>
          bus.emit('tip', 'Pale lights are what is left of somebody. Stand close to one while you listen.'),
        );
    });
    on('sense', (v: boolean) => v && (this.flags.used6 = (this.flags.used6 || 0) + 1));
    on('gripped', () => {
      if (this.stage === 'shepherd')
        this.say(
          'All of them',
          rnd.pick(['There. It doesn\u2019t hurt at all.', 'Come in. Come in out of the cold.', 'You see how easy it is?']),
          2.2,
        );
      this.once('h6_grip', () =>
        bus.emit(
          'tip',
          'It has hold of you. Push against it until it lets go. Listen in short spells and the ring round the button stays low.',
        ),
      );
    });
    on('dulled', () =>
      this.once('h6_dull', () => {
        this.say('Isaiah', 'He didn\u2019t feel that. She did.', 2);
        bus.emit(
          'tip',
          this.key(
            'sense',
            'Nothing hurts Voss while he can hand it to the others. {Listen}: every thread runs to him, and one is brighter. Hit that one.',
          ),
        );
      }),
    );
    on('wrongvoice', () => this.say('Isaiah', rnd.pick(['Not her. Not him either.', 'Wrong one.']), 1.4));
    on('snapped', () => {
      this.once('h6_snap', () => {
        this.say('Isaiah', 'That\u2019s all of them loose. Now.', 1.8);
        bus.emit('tip', 'He has nobody to hide behind until he gathers them up again. Hit him.');
      });
      this.count();
    });
    on('peal', () =>
      this.once('h6_peal', () =>
        bus.emit(
          'tip',
          'When he opens his hands it goes out along the ground. Dodge as the ring reaches you, or it takes hold of you a little more.',
        ),
      ),
    );
    on('unheld', () => later(() => this.count(), 60));
    on('called', () => this.say('All of them', rnd.pick(['Brother.', 'Sister, bring him in.', 'Go and fetch him.']), 1.4));
    on('shepherdphase', (p: number) => {
      this.checkpointSoon();
      const at = [p === 2 ? -7 : 7, 6];
      G.use.item('6boss_salve' + p, 'salve', 1, at[0], null, at[1], true);
      G.use.item('6boss_shot' + p, p === 2 ? 'ball' : 'shell', p === 2 ? 6 : 4, at[0] + 0.5, null, at[1] + 0.3, true);
      if (p === 2) this.say('Reverend Voss', 'Lift up your voices! All of you! One voice!', 2.8);
      else {
        this.say('Reverend Voss', 'You\u2019ll be alone! Do you hear me? You\u2019ll be alone in there for ever!', 3.2);
        this.once('h6_three', () =>
          bus.emit('tip', 'He is letting everything out at once. You can hurt him now, and hurt him worse with the threads cut.'),
        );
      }
    });
    on('shepherdspent', () => {
      this.cue = 'none';
      G.pursuit.reset();
      later(() => {
        if (this.stage === 'shepherd') G.cine.play(scenes.fold(this), () => this.dawn(), false);
      }, 1800);
    });
  }
  /** a tip that names whatever is under his thumb */
  private key(a: string, t: string) {
    const l = G.input.device === 'touch' ? 'Tap Listen' : `Press [${G.input.label(a as any)}]`;
    return t.replace('{Listen}', l);
  }
  private count() {
    const b = G.boss as any as Shepherd;
    if (this.stage !== 'shepherd' || !b?.held) return;
    const n = b.held().length;
    this.goal(n ? `Get them away from him. ${n} still held.` : 'Finish it.');
  }
  private dawn() {
    if (!G.inv.s.docs.includes('future6')) G.inv.s.docs.push('future6');
    if (!G.inv.s.docs.includes('board6')) G.inv.s.docs.push('board6');
    G.cine.play(scenes.oak(this), () => this.finish());
  }
  helper() {
    return false;
  }
  idx(s: Stage = this.stage) {
    return ORDER6.indexOf(s);
  }
  say(who: string, t: string, d?: number) {
    super.say(who, t, d);
    this.who6[NAMES[who]]?.talk(d ?? 1.3 + t.length * 0.05);
  }
  // ---------------------------------------------------------------- beginning
  start(c5: SaveState | null) {
    this.flags = {
      told: c5?.flags.told ?? 1,
      told4: c5?.flags.told4 ?? 1,
      caleb: c5?.flags.caleb ?? 'beside',
      names5: c5?.flags.names5 ?? 1,
      hint_over: 1,
      hint_bare: 1,
      ...(c5 ? { hint_kneel: 1, hint_bleed: 1, hint_stir: 1, hint_fists: 1, hint_cover: 1, hint_mud: 1 } : {}),
      deacon: (rnd.next() * 3) | 0,
    };
    this.dead.clear();
    this.headshots = 0;
    G.stats = newStats();
    G.use.taken.clear();
    this.stage = 'ridge6';
    this.reset();
    G.inv.load(c5 ? c5.inv : KIT());
    for (const w of ['knife', 'revolver', 'shotgun']) if (!G.inv.has(w)) G.inv.add(w, 1);
    if (!G.inv.s.up.includes('awake')) G.inv.s.up.push('awake');
    if (G.inv.count('ball') < 8) G.inv.add('ball', 8 - G.inv.count('ball'));
    if (G.inv.count('shell') < 3) G.inv.add('shell', 3);
    if (!G.inv.count('salve')) G.inv.add('salve', 1);
    const p = G.player,
      s = G.world.ref.start;
    p.hp = 100;
    p.stam = 100;
    p.bleeding = false;
    p.reset(s.x, s.z, Math.PI);
    this.build('ridge6');
    this.preludes('ridge6');
    G.stage.fogNow();
    G.cine.play(scenes.ridge(this), () => {
      this.enter('ridge6', false);
      this.checkpoint();
    });
  }
  async newGame() {
    this.start(null);
  }
  hour(h: 'gold' | 'dusk' | 'night' | 'morning') {
    G.stage.setHour(h);
    const sun = h === 'gold' || h === 'morning';
    G.world.daylight(sun);
    for (const l of G.world.ref.windows6) l.on = !sun;
  }
  protected reset() {
    super.resetBase();
    this.who6 = {};
    this.sing = this.sus = this.hi = this.sway = this.beatT = this.drill = 0;
    this.hymn = null;
    this.seated = false;
    this.dz = [];
    this.board(false);
    const R = G.world.ref;
    this.hour(this.idx() < 2 ? 'gold' : 'night');
    G.stage.rain.u.amount.value = 0;
    R.hatch.out = [...(this.flags.pins || [])];
    R.hatch.set(this.idx() > 2 ? 2 : 0);
    R.under.dead(false);
    for (const l of R.church.lights) l.on = true;
  }
  leave() {
    this.who6 = {};
    this.dz = [];
    this.board(false);
    this.hour('night');
    G.sense.reset();
  }
  wipe() {
    super.wipe();
    this.who6 = {};
    this.dz = [];
  }
  async retry() {
    const F = this.flags,
      l = this.last;
    if (l) {
      if (this.stage === 'shepherd') {
        F.vosstries = (F.vosstries || 0) + 1;
        l.flags.vosstries = F.vosstries;
      }
      if (!l.inv.slots.some((s) => s.id === 'salve')) l.inv.slots.push({ id: 'salve', n: 1 });
      l.p.hp = 100;
    }
    await super.retry();
  }
  // ---------------------------------------------------------------- people
  need(n: string, x: number, z: number) {
    const [cast, k, tint] = WHO[n];
    let w = this.who6[n];
    if (!w) {
      w = this.who6[n] = new Npc(cast, x, z, 0);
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
    const w = this.who6[n];
    if (!w) return;
    delete this.who6[n];
    const i = G.npcs.indexOf(w);
    if (i >= 0) G.npcs.splice(i, 1);
    w.dispose();
  }
  private set(n: string, x: number, z: number, yaw: number, clip = 'stand') {
    const w = this.need(n, x, z);
    w.put(x, z, yaw);
    w.stay();
    w.faceP = false;
    w.mode = 'act';
    w.hidden = false;
    w.ch.g.visible = true;
    w.ch.g.rotation.z = 0;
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
  /** everybody where they are by daylight, doing what they do */
  party(at: 'ridge6' | 'accord') {
    const p = G.player.pos;
    this.friend('sarah', p.x + 1.1, p.z + 1.4);
    this.friend('moses', p.x - 1.2, p.z + 1.8);
    this.work();
    if (at === 'ridge6') {
      this.set('amiel', -0.5, 18.5, 0);
      this.set('prudence', 0.5, 18.5, 0);
    }
  }
  private axes: T.Object3D[] = [];
  private work() {
    const W = G.world.ref.wood6;
    ['br2', 'br3'].forEach((n, i) => {
      const w = this.set(n, W[i][0] - 0.75, W[i][1], Q);
      if (!w.ch.hand?.children.some((o: any) => o.userData.axe)) {
        const a = G.world.one('tools' as any, 'axe', 0, 0, 0);
        a.userData.axe = 1;
        a.removeFromParent();
        w.ch.hold(a, 'haft');
      }
    });
    this.set('si2', -6.9, 16.4, -Q);
    this.set('si3', -6.9, 19.3, -Q);
    this.set('br4', -9.9, 16.4, Q);
    this.set('si4', 7.4, 16.6, Q);
    this.set('br5', 9.6, 18.1, -Q + 0.6);
    this.set('si5', -14.6, -21, 2.4);
    for (const n of ['amiel', 'prudence']) if (this.stage === 'accord') this.set(n, n === 'amiel' ? -0.5 : 0.5, -13.4, 0);
    this.beatT = 0;
  }
  /** eight of them in the pews, and one thought */
  pews() {
    this.seated = true;
    this.friendless();
    const C = G.world.ref.church,
      P: [number, number][] = [
        [-1.9, 3.35],
        [-3.0, 3.35],
        [-1.9, 1.4],
        [-3.0, 1.4],
        [1.9, -0.55],
        [3.0, -0.55],
        [-1.9, -0.55],
        [-3.0, -0.55],
        [2.4, -2.5],
        [-2.4, -2.5],
      ];
    FOLK.forEach((n, i) => {
      const w = this.set(n, C.x + P[i][0], C.z + P[i][1] - 0.12, Math.PI, 'sit');
      w.pos.y = C.y + 0.02;
      w.ch.g.position.y = w.pos.y;
      w.ch.hand?.children.filter((o: any) => o.userData.axe).forEach((o) => (o.visible = false));
    });
  }
  turnPews(v: boolean) {
    for (const n of FOLK) {
      const w = this.who6[n];
      if (w) w.yaw = v ? yawOf(G.player.pos.x - w.pos.x, G.player.pos.z - w.pos.z) : Math.PI;
    }
  }
  noPews() {
    this.seated = false;
    for (const n of FOLK) this.drop(n);
  }
  private friendless() {
    for (const n of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']) this.drop(n);
  }
  /** the green after midnight */
  sleepers() {
    ASLEEP.forEach(([x, z], i) => this.set(FOLK[i], x, z, Math.PI));
    const C = G.world.ref.church,
      w = this.set(FOLK[9], C.x - 3.0, C.z + 1.4, Math.PI, 'sit');
    w.pos.y = C.y + 0.02;
    w.ch.g.position.y = w.pos.y;
    for (const d of C.doors) G.world.setDoor(d, true, true);
    this.hymn = { on: true, left: SING[0], len: SING[0] };
    this.hi = 0;
    this.sus = 0;
    G.sense.kin = () => FOLK.map((n) => this.who6[n]).filter(Boolean) as any;
  }
  noSleepers() {
    for (const n of FOLK) this.drop(n);
    this.hymn = null;
    this.sus = 0;
    G.sense.kin = () => [];
  }
  /** people in the rooms off the passage, and in the wall of the chamber */
  private held(which: 'passage' | 'chamber') {
    const U = G.world.ref.under,
      L: [string, Held, string][] =
        which === 'passage'
          ? [
              ['h1', U.held[1], 'kneel_loop'],
              ['h2', U.held[3], 'kneel_loop'],
              ['h3', U.held[5], 'kneel_loop'],
            ]
          : U.stand.map((h: Held, i: number) => ['h' + (i + 1), h, 'stand']);
    for (const [n, h, c] of L) this.set(n, h.x, h.z, h.yaw, c).ch.morph('blink', 1);
    G.sense.kin = () => ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'abigail'].map((n) => this.who6[n]).filter(Boolean) as any;
  }
  abby() {
    this.held('chamber');
    const A = G.world.ref.under.abby;
    this.set('abigail', A.x, A.z, 0).ch.morph('blink', 1);
    G.world.ref.under.dead(false);
  }
  /** they come away from the wall */
  release6() {
    G.world.ref.under.dead(true);
    const S = G.world.ref.under.stand as Held[];
    S.forEach((h, i) => {
      const w = this.set(
        'h' + (i + 1),
        h.x - Math.sign(h.x) * (1.3 + (i % 2) * 0.5),
        h.z + 0.3,
        h.yaw,
        i % 2 ? 'sit' : 'n_grief',
      );
      w.ch.morph('blink', 0);
    });
    this.drop('abigail');
  }
  private flockAt(i: number, n: number) {
    const a = (i / n) * 6.283 + 0.3;
    return { a, x: GREEN.x + Math.sin(a) * 9.2, z: GREEN.z + Math.cos(a) * 9.2 };
  }
  private kin(i: number, n: number) {
    const q = this.flockAt(i, n),
      k = new Kin({
        id: 'fl' + i,
        x: q.x,
        z: q.z,
        yaw: q.a + Math.PI,
        sister: i % 2 === 0,
        tint: [0xffffff, 0xd8d0c4, 0xc8ccd8, 0xe0d8c8][i % 4],
      });
    k.slot = q.a;
    k.ring = true;
    return k;
  }
  /** just let go of, and not knowing what to do about it */
  dazed() {
    const L: Npc[] = [];
    ['prudence', 'amiel', 'si2', 'br2', 'si3', 'br3', 'si4', 'br4'].forEach((n, i) => {
      const q = this.flockAt(i, 8);
      L.push(
        this.set(n, q.x * 0.72, GREEN.z + (q.z - GREEN.z) * 0.72, q.a + 2, ['n_grief', 'n_hurt', 'n_limp', 'kneel_loop'][i % 4]),
      );
    });
    return L;
  }
  taken() {
    for (const n of FOLK) {
      const w = this.who6[n];
      if (!w) continue;
      w.play('stand', true);
      w.yaw = yawOf(G.player.pos.x - w.pos.x, G.player.pos.z - w.pos.z);
    }
  }
  noDazed() {
    for (const n of FOLK) this.drop(n);
  }
  /** in the graveyard, with their hands */
  diggers() {
    const g = G.world.ref.graves6;
    ['prudence', 'amiel', 'si2', 'br2', 'si3', 'br3'].forEach((n, i) =>
      this.set(n, g.x - 3.2 + i * 1.35, g.z - 5.4 - (i % 3) * 1.6, Math.PI, 'kneel_loop'),
    );
  }
  board(v: boolean) {
    this.grave?.removeFromParent();
    this.grave = null;
    if (!v) return;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d')!;
    g.fillStyle = '#7a5b3c';
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#1d130c';
    g.font = '700 78px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('ABIGAIL', 256, 112);
    g.fillText('CARTER', 256, 200);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    const G0 = new T.Group(),
      m = new T.Mesh(new T.BoxGeometry(0.92, 0.5, 0.06), new T.MeshStandardMaterial({ map: t, color: 0xa09890, roughness: 0.9 })),
      e = new T.Mesh(new T.SphereGeometry(1, 14, 8), new T.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 1 }));
    m.position.set(0, 0.62, 0);
    m.castShadow = true;
    const post = new T.Mesh(new T.BoxGeometry(0.09, 0.9, 0.05), new T.MeshStandardMaterial({ color: 0x5a4026, roughness: 0.9 }));
    post.position.set(0, 0.0, 0);
    e.scale.set(0.55, 0.16, 1.05);
    e.position.set(0, 0, 1.25);
    G0.add(m, post, e);
    const x = -9.0,
      z = 68.3;
    G0.position.set(x, G.world.H(x, z), z);
    G.scene.add(G0);
    this.grave = G0;
  }
  clearFoes() {
    for (const e of G.enemies) e.dispose();
    G.enemies.length = 0;
    G.pursuit.reset();
  }
  hush() {
    this.clearFoes();
  }
  // ---------------------------------------------------------------- everything that can be touched
  protected build(at: Stage) {
    const R = G.world.ref,
      U = G.use,
      F = this.flags,
      p = G.player,
      item = U.item.bind(U);
    const look = (
      id: string,
      w: any,
      r: number,
      label: string,
      doc: string,
      when: () => boolean,
      say = '',
      l = '',
      then?: () => void,
    ) =>
      U.add({
        id: 'lk6_' + id,
        ...w,
        r,
        label,
        when: () => !F['l_' + id] && when() && !this.bg,
        act: () => {
          F['l_' + id] = 1;
          if (doc) this.doc(doc);
          if (l) this.learn(l);
          if (say) this.say('Isaiah', say, 3.2);
          then?.();
          this.checkpointSoon();
        },
      });
    const day = () => this.stage === 'accord';
    look('waybill', R.freight6, 2, 'Read the waybill', 'waybill6', day, '', '', () => this.trail());
    look('boxes', R.boxes6, 2.2, 'Look at the long boxes', '', day, 'Holes bored in the one end. At the height of a face.');
    look('slate', R.table6, 2, 'Read the kitchen slate', 'loaves', day, '', 'nashoba');
    look('graves', R.graves6, 2.6, 'Look at the boards', '', day, 'Numbers. And none of these is long enough to hold anybody.');
    U.add({
      id: 'bulk',
      ...R.bulk,
      r: 2.2,
      prio: 1.2,
      label: 'Put your hand on the cellar door',
      when: () => day() && !F.heard6,
      act: () =>
        G.cine.play(scenes.hear(this), () => {
          F.heard6 = 1;
          this.give();
        }),
    });
    // ---- a word with either of them
    const TALK: Record<string, string[]> = {
      moses: [
        'They leave one place empty at that table. See it? Every one\u2019s laid but that.',
        'Two dozen people, and not a child among them. Not one.',
        'I\u2019ll know where I heard that tune when I stop trying to.',
      ],
      sarah: [
        'That woman has a burn on her hand to the bone, and she\u2019s kneading with it.',
        'They blink together. I wish I hadn\u2019t seen it.',
        'It\u2019s not like the others. Nobody took these. They came and stood in line for it.',
      ],
    };
    for (const n of ['moses', 'sarah'])
      U.add({
        id: 'talk_' + n,
        get x() {
          return self.who6[n]?.pos.x ?? 0;
        },
        get y() {
          return (self.who6[n]?.pos.y ?? -50) + 1.4;
        },
        get z() {
          return self.who6[n]?.pos.z ?? 0;
        },
        r: 1.7,
        prio: -1,
        label: n === 'moses' ? 'Talk to Moses' : 'Talk to Sarah',
        when: () => day() && !this.bg && (F['tk_' + n] || 0) < 3 && !!this.who6[n],
        act: () => {
          const k = F['tk_' + n] || 0;
          F['tk_' + n] = k + 1;
          this.say(n === 'moses' ? 'Moses' : 'Sarah', TALK[n][k], 3.4);
        },
      } as any);
    const self = this;
    // ---- the church, after midnight
    look('sermon', R.pulpit6, 1.7, 'Read the notes on the pulpit', 'sermon6', () => this.stage === 'night6', '', 'widest');
    const C = R.church;
    look(
      'coven',
      { x: C.x + 3.7, y: C.y + 1.1, z: C.z - 7.9 },
      1.7,
      'Read the church book',
      'covenant',
      () => this.stage === 'night6',
      '',
      'onesimus',
    );
    U.add({
      id: 'pulpit',
      x: C.x - 0.9,
      y: C.y + 1.2,
      z: C.z - 6.4,
      r: 1.9,
      prio: 1,
      label: 'Push the pulpit aside',
      when: () => this.stage === 'night6' && !F.moved6,
      act: () =>
        p.use(
          'shove',
          1.1,
          () => {
            F.moved6 = 1;
            R.hatch.set(1);
            sound.play('wood', { x: C.x, y: C.y, z: C.z - 6, v: 1, r: 0.6 });
            this.say('Isaiah', 'Three pins. That\u2019s hammer work.', 2);
            this.pinGoal();
            this.once('h6_pins', () => bus.emit('tip', 'Strike the pins only while they are singing. Wait through the quiet.'));
            this.checkpointSoon();
          },
          { x: C.x, z: C.z - 6.3 },
        ),
    });
    U.add({
      id: 'pin',
      ...R.hatch,
      r: 2.1,
      prio: 2,
      label: () => `Strike out a pin (${3 - R.hatch.out.length} left)`,
      when: () => this.stage === 'night6' && !!F.moved6 && R.hatch.out.length < 3,
      act: () => this.pin(),
    } as any);
    // ---- below
    look(
      'jars',
      R.jars6,
      1.8,
      'Look at the shelves',
      '',
      () => this.stage === 'under',
      'Broth. All of it. Thirty-five measures, and a tube.',
    );
    look(
      'keeper',
      R.desk6,
      2,
      'Read the keeper\u2019s book',
      'keeper6',
      () => this.stage === 'under',
      '',
      '',
      () => {
        const m = this.who6.moses;
        if (m) later(() => this.say('Moses', 'Let me see that. \u2026Let me see that.', 2.6), 900);
        F.t_kept = 1;
      },
    );
    for (const c of R.under.cells)
      U.add({
        id: 'vd' + c.i,
        x: c.x + 0.3,
        y: 1.1,
        z: c.z,
        r: 1.7,
        prio: 1,
        label: 'Open the door',
        when: () => this.stage === 'under' && !F['vd' + c.i],
        act: () => this.vault(c),
      });
    U.add({
      id: 'bar6',
      x: 0,
      y: 1.1,
      z: UNDER.bar + 0.3,
      r: 1.9,
      prio: 1,
      label: () => (F.key6 ? 'Unlock the door' : 'Try the door'),
      when: () => this.stage === 'under',
      act: () => {
        if (!F.key6) {
          sound.play('rattle', { x: 0, y: 1, z: UNDER.bar, v: 0.8 });
          F.t_bar = 1;
          this.say('Isaiah', 'Iron. The keeper will have it on him.', 2);
          this.barGoal();
          this.once('h6_bar', () =>
            bus.emit(
              'tip',
              this.key(
                'sense',
                'Three shut doors down the west side. One man sits alone behind one of them, and he has the key. {Listen} before you open anything.',
              ),
            ),
          );
          return;
        }
        p.use(
          'interact',
          0.9,
          () => {
            sound.play('unlock', { x: 0, y: 1, z: UNDER.bar, v: 1 });
            G.world.setDoor(R.under.bar, true);
            this.to('chamber');
          },
          { x: 0, z: UNDER.bar },
        );
      },
    } as any);
    item('6s_ball', 'ball', 4, 17.9, null, -24.6);
    item('6g_cloth', 'cloth', 2, 12.5, null, 12.4);
    item('6u_salve', 'salve', 1, 3.6, 1.2, -115.6);
    item('6u_ball', 'ball', 6, 5.9, 0.92, -138.6);
    item('6u_shell', 'shell', 3, -10.6, 0.05, [-134.6, -139, -143.4][(F.deacon + 1) % 3]);
    item('6u_salve2', 'salve', 1, -10.6, 0.05, [-134.6, -139, -143.4][(F.deacon + 2) % 3]);
    G.sense.echoes = (R.under.held as Held[]).map((h) => ({
      id: h.id,
      x: h.x,
      y: 1.0,
      z: h.z + 0.4,
      who: ECHO[h.id][0],
      t: ECHO[h.id][1],
      r: 3.1,
      when: () => this.stage === 'under',
    }));
    G.sense.echoes.push({
      id: 'deac',
      x: -5.2,
      y: 1.2,
      z: UNDER.vault,
      who: 'The keeper',
      t: 'I brought them my boy to be made well. He is behind the next door to mine, and he does not know me.',
      r: 2.6,
      when: () => this.stage === 'under',
    });
    G.sense.echoes.push({
      id: 'tues',
      x: 0,
      y: 1.3,
      z: UNDER.bar - 1,
      who: 'Somebody young',
      t: 'Is it Tuesday?',
      r: 3.6,
      when: () => this.stage === 'under' || this.stage === 'chamber',
    });
    for (const e of F.echo6 || []) G.sense.heard.add(e);
    this.triggers(at);
    this.people(at);
  }
  protected checkpointSoon() {
    later(
      () =>
        G.mode === 'play' &&
        (G.pursuit.level < 5 || this.stage === 'shepherd') &&
        G.player.alive &&
        this.sus < 0.2 &&
        this.checkpoint(),
      1500,
    );
  }
  /** a few feet of its hearing, lent to him */
  private give() {
    if (!G.inv.s.up.includes('aware')) G.inv.s.up.push('aware');
    bus.emit('toast', 'Awareness: hear those the Root has hold of, through walls');
    this.beneath();
    this.goal('Listen at the cellar door.', G.world.ref.bulk);
    bus.emit(
      'tip',
      this.key(
        'sense',
        '{Listen} to hear the ones the Root has hold of, even through walls. The longer you listen, the more of you listens back. Stop before the ring fills.',
      ),
    );
    this.checkpointSoon();
  }
  /** six of them, a man\u2019s height under the grass */
  private beneath() {
    ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].forEach((n, i) => {
      const w = this.set(
        n,
        CHURCH.x - 3.4 + (i % 3) * 3.2,
        CHURCH.z - 6 + Math.floor(i / 3) * 5,
        i,
        i % 2 ? 'stand' : 'kneel_loop',
      );
      w.pos.y -= 3.6;
      // nobody can see them but by listening, so nothing else of them is drawn
      w.ch.body.traverse((o: any) => {
        if (o.isSkinnedMesh && !o.userData.ghost) o.visible = false;
      });
      w.ch.g.position.y = w.pos.y;
    });
    G.sense.kin = () => [...FOLK, 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((n) => this.who6[n]).filter(Boolean) as any;
  }
  private trail() {
    if (this.stage === 'accord' && !this.flags.heard6)
      this.goal(
        this.flags.l_waybill
          ? 'Follow the wheel marks round behind the church.'
          : 'Find where the long boxes went before the bell rings.',
        this.flags.l_waybill ? G.world.ref.bulk : G.world.ref.freight6,
      );
  }
  private pinGoal() {
    const R = G.world.ref;
    if (!this.flags.moved6)
      this.goal('Cross the green to the church. Move while they sing. Stand still when they stop.', { x: 0, z: CHURCH.z - 6 });
    else this.goal(`Strike out the pins while they sing. ${3 - R.hatch.out.length} left.`, R.hatch);
  }
  private pin() {
    const T0 = G.world.ref.hatch;
    G.player.use(
      'hammer1',
      0.72,
      () => {
        T0.out.push(T0.out.length);
        this.flags.pins = [...T0.out];
        T0.set(1);
        if (T0.out.length >= 3) return G.cine.play(scenes.below(this), () => this.to('under'));
        this.pinGoal();
      },
      T0,
    );
    later(() => {
      sound.play('clang', { x: T0.x, y: T0.y, z: T0.z, v: 1 });
      G.stage.fx.sparks(T0.x, T0.y + 0.1, T0.z, 18, 0, 1, 0.4, 1.3);
      if (this.hymn && !this.hymn.on) this.sus = 1;
    }, 270);
  }
  // ---------------------------------------------------------------- the ones who keep the door
  private keeper(id: string, x: number, z: number, o: any = {}, hot = false) {
    if (this.dead.has(id) || G.enemies.some((e) => e.id === id)) return null;
    const e = new Kin({ id, x, z, ...o });
    G.enemies.push(e);
    if (hot) {
      e.know = { x: G.player.pos.x, z: G.player.pos.z, t: G.time };
      e.aware = 1.1;
      e.setAlert('hunting');
    }
    return e;
  }
  private down(id: string, x: number, z: number) {
    if (this.dead.has(id) || G.enemies.some((e) => e.id === id)) return null;
    const e = new Hollow({ id, x, z, yaw: Q, dormant: true });
    G.enemies.push(e);
    return e;
  }
  spawn(g: string) {
    if (this.spawned.has(g)) return;
    this.spawned.add(g);
    if (g !== 'under6') return;
    const easy = settings.difficulty === 'story',
      hard = settings.difficulty === 'harrowing';
    this.keeper('k1', 0, -128.6, {
      yaw: 0,
      route: [
        [0, -129.6, 3],
        [0, -122.4, 3],
      ],
    });
    this.keeper('k2', 3.4, -139, {
      yaw: Math.PI,
      sister: true,
      route: [
        [4.2, -135, 4],
        [4.2, -143.4, 4],
      ],
    });
    if (!easy)
      this.keeper('k3', -1.4, -143.6, {
        yaw: 0,
        tint: 0xc8ccd8,
        route: [
          [-1.4, -143.6, 5],
          [-1.4, -135, 3],
        ],
      });
    for (const c of G.world.ref.under.cells) {
      if (this.flags['vd' + c.i]) continue;
      if (c.i === this.flags.deacon) this.deacon(c);
      else {
        this.down('v' + c.i + 'a', c.cx - 0.7, c.cz - 0.8);
        if (!easy) this.down('v' + c.i + 'b', c.cx - 0.5, c.cz + 0.9);
        if (hard) this.down('v' + c.i + 'c', c.cx - 1.3, c.cz);
      }
    }
  }
  private deacon(c: any) {
    const e = this.keeper('deacon', c.cx - 0.8, c.cz, { yaw: Q, still: true, tint: 0x77706c });
    if (!e) return;
    e.maxHp = e.hp = 120;
    e.sight = 0.5;
    e.hearing = 0;
  }
  private vault(c: any) {
    const F = this.flags;
    G.player.use(
      'interact',
      0.6,
      () => {
        F['vd' + c.i] = 1;
        G.world.setDoor(c.door, true);
        sound.play('door_open', { x: c.x, y: 1, z: c.z, v: 1 });
        if (c.i === F.deacon) {
          const e = G.enemies.find((q) => q.id === 'deacon');
          if (e?.alive) {
            e.sight = 14;
            e.hearing = 1;
            e.know = { x: G.player.pos.x, z: G.player.pos.z, t: G.time };
            e.aware = 1.1;
            later(() => e.alive && e.setAlert('hunting'), 700);
            this.say('The keeper', 'It isn\u2019t your time to be fed.', 2);
          }
        } else {
          for (const e of G.enemies) if (e.id.startsWith('v' + c.i)) later(() => (e as Hollow).wake?.(), 260 + rnd.range(0, 500));
          this.say('Isaiah', 'Not this one.', 1.2);
        }
      },
      c,
    );
  }
  private barGoal() {
    const F = this.flags;
    if (F.key6) this.goal('Unlock the iron door at the north end of the vault.', { x: 0, z: UNDER.bar });
    else if (F.t_bar || F.t_vault) this.goal('Find the keeper. He has the key to the iron door.');
    else this.goal('Follow the singing.', { x: 0, z: UNDER.vault });
  }
  // ---------------------------------------------------------------- the boss
  private stand6() {
    const b = new Shepherd(GREEN),
      F = this.flags;
    this.clearFoes();
    this.noDazed();
    for (const n of Object.keys(this.who6)) this.drop(n);
    (G as any).boss = b;
    const n = settings.difficulty === 'story' ? 7 : 8;
    for (let i = 0; i < n; i++) {
      const k = this.kin(i, n);
      k.lead = b;
      b.flock.push(k);
      G.enemies.push(k);
    }
    G.mercy = Math.max(0.5, 0.95 - 0.12 * (F.vosstries || 0));
    b.put(GREEN.x, GREEN.z + 3.4, Math.PI);
    G.player.reset(GREEN.x, GREEN.z - 5.4, 0);
    b.active = true;
    b.cd = 2.2;
    b.through();
    const V = new T.Vector3(),
      W = new T.Vector3();
    G.sense.reset();
    G.sense.rate = 0.9;
    G.sense.hub = () => (b.slack > 0 || b.act === 'spent' ? null : b.chest(V));
    G.sense.mark = () => (b.slack <= 0 && b.voice ? b.voice.chest(W) : null);
    this.sing = 0.55;
    this.cue = null;
    this.count();
    bus.emit(
      'tip',
      this.key(
        'sense',
        'He has them all by a thread, and he speaks through one of them. {Listen} to see which. Strike that one and every thread goes at once.',
      ),
    );
    if (F.vosstries) return;
    later(
      () =>
        this.stage === 'shepherd' &&
        G.mode === 'play' &&
        this.say('Sarah', 'Isaiah! They\u2019re people! They\u2019re only people!', 2.6),
      5200,
    );
  }
  // ---------------------------------------------------------------- where everybody is
  protected people(at: Stage) {
    const F = this.flags,
      p = G.player.pos;
    if (at === 'ridge6' || at === 'accord') {
      this.party(at);
      if (F.heard6) this.beneath();
    }
    if (at === 'night6') {
      const g = G.world.ref.guest;
      this.sleepers();
      this.set('sarah', g.x + 0.2, g.z - 0.9, -Q);
    }
    if (at === 'under') {
      this.held('passage');
      const m = this.friend('moses', p.x, p.z + 1.4);
      m.put(p.x, Math.min(-110.4, p.z + 1.4), Math.PI);
    }
    if (at === 'chamber') {
      this.abby();
      this.friend('moses', p.x + 0.6, p.z + 1.2);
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
    t(
      'house',
      ['ridge6'],
      () => P.z < 48,
      () => this.say('Sarah', 'Every one of those houses is the same house.', 2.4),
    );
    t(
      'green',
      ['ridge6'],
      () => P.z < 26,
      () => G.cine.play(scenes.welcome(this), () => this.to('accord')),
    );
    t(
      'stare',
      ['accord'],
      () => dist2(P.x, P.z, 0, 0) < 13 && !this.bg,
      () => this.run(this.stare()),
    );
    t(
      'shed',
      ['accord'],
      () => dist2(P.x, P.z, 19, -23) < 6.5,
      () => this.say('Moses', 'There they are. Same boxes.', 1.8),
    );
    t(
      'bell',
      ['accord'],
      () => !!F.heard6 && !this.bg && G.sense.root > 22 && !G.sense.on,
      () => this.run(this.bell()),
    );
    t(
      'steps',
      ['night6'],
      () => P.z < -14.6 && Math.abs(P.x) < 5,
      () => {
        this.say('Isaiah', 'Door\u2019s standing open. They\u2019re not afraid of anybody.', 2.6);
        this.checkpointSoon();
      },
    );
    t(
      'cots',
      ['under'],
      () => P.z < -119.5,
      () => this.say('Moses', 'Cots. Blankets folded square. Somebody thinks this is kindness.', 3),
    );
    t(
      'vault',
      ['under'],
      () => P.z < -133.4,
      () => {
        this.barGoal();
        this.checkpointSoon();
      },
    );
    t(
      'abby',
      ['chamber'],
      () => P.z < -152.4,
      () =>
        G.cine.play(scenes.abigail(this), () => {
          G.mode = 'play';
          bus.emit('ask', {
            q: 'Moses holds out his hand for the knife.',
            o: [
              ['Stay beside him', 'He should not have to be the only one who remembers it.', () => this.tuesday(1)],
              ['Give them the room', 'It is his daughter. Stand in the passage, and keep the door.', () => this.tuesday(0)],
            ],
          });
        }),
    );
  }
  private tuesday(k: number) {
    this.flags.abby = k;
    G.cine.play(scenes.tuesday(this, !!k), () => this.to('shepherd'));
  }
  /** a hoe, an axe and a spoon are put down in the same moment */
  private *stare(): Scene {
    this.drill = 1;
    this.sing = 0;
    yield 0.3;
    for (const n of FOLK) this.who6[n]?.play('stand', true);
    yield 3.4;
    this.say('Isaiah', 'Don\u2019t stop walking.', 1.4);
    yield 1.8;
    this.drill = 0;
    this.beatT = 0;
    this.sing = 0.5;
  }
  private *bell(): Scene {
    yield 1.2;
    const B = G.world.ref.bell6;
    for (let k = 0; k < 4; k++) {
      sound.play('bell', { x: B.x, y: B.y, z: B.z, v: 1, r: 0.8, ref: 40 });
      yield 1.7;
      if (k === 0) this.say('Moses', 'That\u2019s us sent for.', 1.6);
    }
    if (G.mode !== 'play') yield 0.5;
    G.sense.toggle(false);
    G.cine.play(scenes.sermon(this), () => {
      this.flags.sermon = 1;
      G.cine.play(scenes.awake(this), () => {
        this.to('night6');
        this.learn('preaching');
      });
    });
  }
  protected enter(s: Stage, loaded: boolean) {
    const R = G.world.ref,
      F = this.flags,
      p = G.player,
      n = this.idx(s);
    this.hour(n < 2 ? 'gold' : 'night');
    G.mercy = 1;
    if (s === 'ridge6') {
      this.sing = 0.32;
      this.goal('Follow the wheel marks down into the settlement.', { x: 0, z: 24 });
    }
    if (s === 'accord') {
      this.sing = 0.5;
      if (F.heard6) this.goal('Listen at the cellar door.', R.bulk);
      else this.trail();
    }
    if (s === 'night6') {
      this.friendlessDay();
      this.pinGoal();
      if (F.moved6) R.hatch.set(1);
      if (!loaded)
        bus.emit(
          'tip',
          'They sleep standing. While the hymn goes on you can walk between them. When it stops they are listening: stand still until it starts again. The eye shows how near they are to waking.',
        );
    }
    if (s === 'under') {
      if (!loaded) {
        p.reset(UNDER.foot.x, UNDER.foot.z, Math.PI);
        this.noSleepers();
        this.drop('sarah');
        this.held('passage');
        this.friend('moses', 0.8, -110.4);
        fadeIn();
      }
      this.sing = 0.34;
      this.spawn('under6');
      for (const c of R.under.cells) if (F['vd' + c.i]) G.world.setDoor(c.door, true, true);
      this.barGoal();
    }
    if (s === 'chamber') {
      G.world.setDoor(R.under.bar, true, loaded);
      this.sing = 0.4;
      if (!loaded) this.abby();
      this.goal('Go on. It is louder in here.', { x: 0, z: -157 });
    }
    if (s === 'shepherd') {
      this.sing = 0;
      const go = () => {
        this.stand6();
        if (!loaded) this.checkpoint();
      };
      if (loaded) go();
      else {
        p.hp = Math.max(p.hp, 80);
        G.inv.add('ball', 6);
        if (!G.inv.count('salve')) G.inv.add('salve', 1);
        this.clearFoes();
        for (const w of Object.keys(this.who6)) this.drop(w);
        G.cine.play(scenes.flockstand(this), go);
      }
    }
    if (s === 'end') G.mode = 'end';
  }
  private friendlessDay() {
    this.friendless();
    this.drop('moses');
  }
  // ---------------------------------------------------------------- moment to moment
  update(dt: number) {
    this.flow(dt);
    if (G.mode === 'play') {
      if (this.stage === 'night6') this.listen(dt);
      if (this.stage === 'under') this.below6();
      if (this.stage !== 'shepherd') this.tidy();
    }
    if (this.idx() < 2) this.day(dt);
    if (this.hymn) this.breathe(dt);
    this.weather(dt);
    this.score(dt);
  }
  private below6() {
    const F = this.flags;
    if (!F.key6 && F['vd' + F.deacon] && !G.enemies.some((e) => e.id === 'deacon' && e.alive)) {
      F.key6 = 1;
      sound.play('keys', { v: 1 });
      this.say('Isaiah', 'Here it is. He had it tied to his wrist.', 2);
      this.barGoal();
      this.checkpointSoon();
    }
  }
  /** by day: every arm goes up together */
  private day(dt: number) {
    if (this.seated) return;
    this.beatT -= dt;
    if (this.drill || this.beatT > 0) {
      if (this.drill)
        for (const n of FOLK) {
          const w = this.who6[n],
            p = G.player.pos;
          if (w && w.mode === 'act') w.yaw = dampAngle(w.yaw, yawOf(p.x - w.pos.x, p.z - w.pos.z), 5, dt);
        }
      return;
    }
    this.beatT = 2.4;
    const C: Record<string, string> = {
      br2: 'hammer2',
      br3: 'hammer2',
      si2: 'interact',
      si3: 'interact',
      br4: 'interact',
      si4: 'bellows',
      br5: 'bellows',
    };
    const home: Record<string, number> = { br2: Q, br3: Q, si2: -Q, si3: -Q, br4: Q, si4: Q, br5: -Q + 0.6 };
    for (const n in C) {
      const w = this.who6[n];
      if (!w || w.mode !== 'act') continue;
      w.yaw = home[n];
      w.play(C[n], false, { fade: 8 });
    }
    later(() => {
      if (this.idx() > 1 || this.drill || G.mode === 'title') return;
      for (const [x, z] of G.world.ref.wood6) sound.play('wood', { x, y: 1, z, v: 0.9, r: 0.9, ref: 7 });
    }, 420);
  }
  /** the rise and fall of nine people who are one person */
  private breathe(dt: number) {
    const H = this.hymn!;
    this.sway += dt * (H.on ? 1.5 : 0);
    for (let i = 0; i < FOLK.length; i++) {
      const w = this.who6[FOLK[i]];
      if (!w) continue;
      w.ch.g.rotation.z = Math.sin(this.sway) * 0.045 * (H.on ? 1 : 0.2);
      w.ch.morph('mouth', H.on ? 0.22 + 0.2 * Math.sin(this.sway * 2.4) : 0);
      w.ch.morph('blink', this.sus > 0.6 ? 0 : 1);
    }
  }
  private listen(dt: number) {
    const H = this.hymn;
    if (!H) return;
    const p = G.player;
    H.left -= dt;
    if (H.left <= 0) {
      if (!H.on) this.hi++;
      H.on = !H.on;
      const k = settings.difficulty === 'story' ? 1.25 : settings.difficulty === 'harrowing' ? 0.85 : 1;
      H.len = H.left = H.on ? SING[this.hi % 4] * k : HUSH[this.hi % 4];
      if (H.on) this.once('h6_again', () => this.say('Isaiah', 'Again. Go.', 1.1));
      else sound.play('gasp', { v: 0.45, r: 0.8 });
    }
    // it thins out for a second and a half before it stops
    this.sing = H.on ? 0.55 * clamp(H.left / 1.6 + 0.12) : 0;
    let d = 99;
    for (const n of FOLK) {
      const w = this.who6[n];
      if (w) d = Math.min(d, dist2(w.pos.x, w.pos.z, p.pos.x, p.pos.z));
    }
    const v = Math.hypot(p.vel.x, p.vel.z),
      into = H.len - H.left;
    let k = 0;
    if (!H.on) {
      if (into > 0.55 && d < 15) {
        if (v > 0.55) k = (v > 3 ? 2.6 : p.crouching ? 0.9 : 1.5) * clamp(1.35 - d / 16, 0.35, 1);
        if (p.act === 'swing' || p.act === 'dodge' || p.act === 'finisher') k = 3;
      }
    } else if (v > 5 && d < 3.4) k = 0.55;
    if (d < 0.75) k = Math.max(k, 1.3);
    this.sus = clamp(this.sus + (k ? k * dt : -dt * (H.on ? 0.4 : 0.05)), 0, 1.01);
    if (this.sus > 0.5) this.once('h6_near', () => this.say('Isaiah', 'Be still. Be still.', 1.2));
    if (this.sus >= 1 && !this.flags.busy) this.caught();
  }
  private caught() {
    this.hymn = null;
    this.sing = 0;
    const self = this;
    G.cine.play(
      (function* (): Scene {
        for (const n of FOLK) {
          const w = self.who6[n];
          if (w) {
            w.yaw = yawOf(G.player.pos.x - w.pos.x, G.player.pos.z - w.pos.z);
            w.ch.morph('blink', 0);
            w.ch.g.rotation.z = 0;
          }
        }
        sound.play('choir', { v: 1 });
        yield 1.4;
        bus.emit('fade', { to: 0, d: 0.7 });
        yield 1;
        bus.emit('lines', [
          'They all turned round at once. Nobody ran.',
          'They only put their hands on him, one after another, until there was no more room to move.',
        ]);
        yield 5.4;
        bus.emit('lines', null);
        yield 0.4;
        bus.emit('fade', { to: 1, d: 0.6 });
      })(),
      () => this.retry(),
    );
  }
  command() {}
  protected weather(dt: number) {
    const s = G.stage,
      p = G.player.pos,
      h = s.hour as string,
      cp = s.cam.position,
      ins = s.rain.indoors(cp.x, cp.y, cp.z),
      deep = cp.z < -100,
      R = G.world.ref;
    s.rain.u.amount.value = 0;
    s.sky.u.clear.value = damp(s.sky.u.clear.value, 1, 0.6, dt);
    const lift = deep
      ? 4.4
      : ins
        ? h === 'night'
          ? 1.9
          : 1.7
        : h === 'gold'
          ? 1.15
          : h === 'morning'
            ? 1.2
            : h === 'dusk'
              ? 2.5
              : 4.0;
    s.lift = damp(s.lift, lift, G.mode === 'cine' ? 40 : 2, dt);
    s.fogTo.c.set(
      deep
        ? 0x1c1620
        : ins
          ? 0x2a2426
          : h === 'gold'
            ? 0xd8b48a
            : h === 'morning'
              ? 0xc3cdd8
              : h === 'dusk'
                ? 0x8f6a72
                : 0x24476a,
    );
    s.fogTo.d = deep ? 0.012 : ins ? 0.004 : h === 'gold' ? 0.0028 : h === 'morning' ? 0.005 : h === 'dusk' ? 0.007 : 0.0085;
    s.sky.u.glow.value.w = damp(s.sky.u.glow.value.w, 0, 0.5, dt);
    this.owl -= dt;
    if (this.owl < 0) {
      this.owl = rnd.range(8, 18);
      const a = rnd.range(0, 6.28);
      if (h === 'night' && !deep && this.stage !== 'shepherd')
        sound.play('owl', { x: p.x + Math.sin(a) * 22, y: 6, z: p.z + Math.cos(a) * 22, v: 0.3 });
    }
    sound.indoor = damp(sound.indoor, ins ? 1 : 0, 3, dt);
    if (G.mode === 'title') return;
    sound.loop('rain', 'L_rain', 0);
    sound.loop('wind', 'L_wind', deep ? 0.03 : ins ? 0.06 : 0.24);
    sound.loop('crick', 'L_crickets', deep || ins ? 0.02 : h === 'night' ? 0.2 : 0.07);
    sound.loop('creek', 'L_water', 0);
    sound.loop('fire', 'L_fire', 0);
    // the hymn is over the green by day and by night, and comes up out of the floor once he is under it
    const b = G.boss as any as Shepherd | null,
      near = deep ? clamp(1.1 - Math.abs(p.z - UNDER.heart.z) / 70, 0.25, 1) : clamp(1.15 - Math.abs(p.z - 0) / 90, 0.25, 1),
      v = this.stage === 'shepherd' ? (b?.active ? (b.singing ? 0.5 : 0) : 0) : this.sing * (G.mode === 'cine' ? 1 : near);
    this.vol = damp(this.vol, v, v < this.vol ? 9 : 2.5, dt);
    sound.loop('hymn', 'L_hymn', this.vol < 0.01 ? 0 : Math.round(this.vol * 50) / 50);
    void R;
  }
  private vol = 0;
  protected mood(): Want | null {
    const s = this.stage as Stage6;
    if (s === 'ridge6' || s === 'accord') return 'dread';
    if (s === 'night6') return 'stealth';
    if (s === 'under') return 'dread';
    if (s === 'chamber') return 'sorrow';
    if (s === 'shepherd') return 'boss';
    return null;
  }
  protected preludes(s: Stage) {
    const N: Partial<Record<Stage, any[]>> = {
      ridge6: ['dread', 'sorrow'],
      accord: ['dread', 'stealth'],
      night6: ['stealth', 'dread'],
      under: ['dread', 'combat', 'sorrow'],
      chamber: ['sorrow', 'boss'],
      shepherd: ['boss', 'sorrow'],
    };
    sound.preload(...(N[s] || []));
  }
  protected star() {}
  protected machines() {}
}
const fadeIn = () => later(() => bus.emit('fade', { to: 1, d: 1.2 }), 60);
