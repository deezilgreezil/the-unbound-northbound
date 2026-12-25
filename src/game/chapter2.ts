import * as T from 'three';
import { G, later, newStats } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Want } from '../audio/score';
import { clamp, damp, dist2, rnd, wrap, yawOf } from '../core/math';
import { Hound, Overseer } from '../actors/foes';
import { Npc } from '../actors/npc';
import { Widow } from '../actors/widow';
import { Chapter, type SaveState, type Stage, type Stage2 } from './chapter1';
import { freshInv, type InvState } from './inventory';
import { FERRY } from '../world/bayou';
import { WATER } from '../world/terrain';
import { settings } from '../core/settings';
import * as scenes from './scenes2';
import { speak, mine } from './scenes';
export const ORDER2: Stage[] = ['trail', 'walk', 'docks', 'wagon', 'mend', 'heads', 'cross', 'widow', 'far', 'end'];
const OBJ: Partial<Record<Stage, string>> = {
  trail: 'Follow the dry ground north with Moses.',
  walk: 'Cross the plank walk to the fishing settlement.',
  docks: 'Find Nathaniel, who works the ferry.',
  wagon: 'Somebody is locked in the wagon on the east road.',
  mend: 'Light the stove in the boat shed.',
  heads: 'Break the Root\u2019s hold on the ferry cable.',
  widow: 'Keep off the edges. Strike when her head is on the boards.',
};
/** what a man carries out of Chapter One, if he did not play it */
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
    { id: 'cloth', n: 2 },
  ],
  quest: ['star', 'ledger'],
  mags: { revolver: 6, shotgun: 2 },
  quick: ['hammer', 'revolver', 'shotgun', 'knife'],
});
/** Chapter Two, Blood in the Bayou */
export class Chapter2 extends Chapter {
  n = 2;
  guards = 'Slave catcher';
  /** what looks like Samuel */
  sam: Npc | null = null;
  private samLight: any = null;
  lit = false;
  swallowed = false;
  private fl: any = null;
  private flL: any = null;
  private calls = -9;
  private bob = 0;
  constructor() {
    super();
    const on = (k: string, f: (v: any) => void) => bus.on(k, (v: any) => G.ch === (this as any) && f(v));
    on('tell', ({ e, red }: any) => {
      if (e.id === 'widow') this.whichSide(e, red);
    });
    on('widowphase', (p: number) => {
      const z = FERRY.z;
      G.use.item('w_salve' + p, 'salve', 1, -1.6, FERRY.y, z + (p === 2 ? -4 : 4.4), true);
      G.use.item('w_shot' + p, p === 2 ? 'ball' : 'shell', p === 2 ? 6 : 4, -1.1, FERRY.y, z + (p === 2 ? -4.4 : 4.7), true);
      if (p === 2) this.say('Dinah', 'It bled. It bleeds!', 2.4);
      if (p === 3) this.say('Moses', 'She\u2019s slowing down up top. Watch your feet!', 3);
    });
    on('widowdoes', (k: string) => {
      if (k === 'heave') {
        this.say('Moses', 'She\u2019s pulling us over! Hit her hands!', 2.8);
        bus.emit('tip', 'She is tipping the raft toward her mouth. Stay back from that side, or strike the hand that holds it.');
      }
    });
    on('widowadds', () => {
      const z = FERRY.z,
        e = settings.difficulty === 'story';
      this.foe('hollow', { id: 'wr_1', x: 2.4, z: z + 4.6 }, true);
      if (!e) later(() => this.stage === 'widow' && this.foe('hollow', { id: 'wr_2', x: 0.6, z: z - 5 }, true), 1600);
      G.stage.fx.splash(2.4, FERRY.y, z + 5.2, 20, 1.2);
      this.say('Esther', 'There\u2019s more of them climbing!', 2.2);
    });
    on('widowspent', () => {
      this.goal('Give her the fire.', { x: 3.2, z: FERRY.z + 3.8 });
      later(() => this.say('Moses', 'She\u2019s got the raft and she won\u2019t let go. Isaiah! The fire!', 3.4), 900);
      for (const e of G.enemies) if (e.alive) e.hit({ dmg: 999, part: 'head', x: e.pos.x, y: e.pos.y + 1, z: e.pos.z, dx: 0, dz: 0, stagger: 99, kind: 'shot' } as any);
    });
    on('widowfire', () => this.burnHer());
  }
  helper() {
    return !!this.mate;
  }
  idx(s: Stage = this.stage) {
    return ORDER2.indexOf(s);
  }
  say(who: string, t: string, d?: number) {
    super.say(who, t, d);
    if (who === 'Esther') this.folk.esther?.talk(d ?? 1.3 + t.length * 0.05);
  }
  /** begin here, carrying what Chapter One left him with */
  start(c1: SaveState | null) {
    this.flags = { c1: c1?.flags.moses || 'with' };
    this.dead.clear();
    this.headshots = 0;
    G.stats = newStats();
    G.use.taken.clear();
    this.stage = 'trail';
    this.reset();
    G.inv.load(c1 ? c1.inv : KIT());
    for (const w of ['knife', 'revolver', 'shotgun']) if (!G.inv.has(w)) G.inv.add(w, 1);
    // three weeks of nothing is no way to meet what is coming
    const top = (id: string, n: number) => G.inv.count(id) < n && G.inv.add(id, n - G.inv.count(id));
    top('ball', 12);
    top('shell', 6);
    top('salve', 2);
    G.inv.s.dur.hammer = 100;
    const q = G.inv.s.quick;
    for (const w of ['hammer', 'revolver', 'shotgun', 'knife']) if (G.inv.has(w) && !q.includes(w) && q.includes('')) q[q.indexOf('')] = w;
    const p = G.player;
    p.hp = p.stam = 100;
    p.bleeding = false;
    p.reset(2, 114, Math.PI);
    this.build('trail');
    this.preludes('trail');
    G.stage.fogNow();
    G.cine.play(scenes.wetWood(this), () => {
      this.enter('trail', false);
      this.checkpoint();
    });
  }
  async newGame() {
    this.start(null);
  }
  protected reset() {
    super.resetBase();
    this.lose();
    this.lit = false;
    this.swallowed = false;
    this.beat = null;
    const R = G.world.ref;
    R.afloat(this.stage === 'widow');
    for (const h of R.heads) {
      h.hp = 5;
      h.m.visible = h.pod.visible = h.vines.visible = h.fist.visible = h.glow.on = h.col.on = true;
    }
    R.wagon.open = 0;
    R.wagon.door.rotation.y = 0;
    R.wagon.lock.visible = true;
    R.shed.on = false;
    R.stove.light.on = false;
    R.stove.fire.visible = R.stove.coals.visible = false;
    R.rest.fire.set(false);
    R.raft.basket.visible = true;
    R.raft.basket.position.set(FERRY.hx - 0.9, 0, FERRY.hz - 1.0);
    R.raft.basket.rotation.set(0, 0, 0);
    R.raft.g.position.set(0, FERRY.y, this.stage === 'widow' ? FERRY.z : -54.6);
    R.raft.g.rotation.set(0, 0, 0);
    if (!this.fl) {
      this.fl = G.world.fires.add(0, -9, 0, 0.9, 1.2);
      this.flL = G.world.lights.add(0, -9, 0, 0xff7a30, 0, 13, { flicker: 0.35, prio: 5 });
    }
    this.flame(0, -9, 0, 0);
  }
  /** the ground under him changed: nothing here points at the old world any more */
  leave() {
    this.lose();
    this.fl = this.flL = null;
  }
  flame(x: number, y: number, z: number, k: number) {
    if (!this.fl) return;
    this.fl.visible = k > 0;
    this.fl.position.set(x, y, z);
    this.fl.scale.set(0.9 * k, 1.2 * k, 1);
    this.flL.on = k > 0;
    this.flL.power = 15 * k;
    this.flL.x = x;
    this.flL.y = y + 1;
    this.flL.z = z;
  }
  /** the iron basket's fire goes where the flat goes */
  basket(z = G.world.ref.raft.g.position.z) {
    const b = G.world.ref.raft.basket.position;
    if (this.lit && !this.swallowed) this.flame(b.x, FERRY.y + b.y + 1.0, z + b.z, 0.8);
  }
  widow() {
    if (!G.boss) (G as any).boss = new Widow(FERRY.x, FERRY.y, FERRY.z, FERRY.hx, FERRY.hz);
    return G.boss as any as Widow;
  }
  /** a boy standing on water */
  ghost(x: number, z: number) {
    if (!this.sam) {
      this.sam = new Npc('samuel', x, z, 0);
      G.npcs.push(this.sam);
      this.sam.idle = 'stand_k';
      this.sam.mode = 'act';
      this.samLight = G.world.lights.add(x, 1.4, z, 0x9fc4ff, 9, 8, { prio: 4 });
    }
    this.sam.pos.set(x, WATER - 0.12, z);
    this.sam.play('stand_k', true);
    this.samLight.x = x + 0.6;
    this.samLight.z = z + 0.8;
  }
  lose() {
    const s = this.sam;
    if (s) {
      G.stage.fx.splash(s.pos.x, WATER + 0.05, s.pos.z, 14, 0.9);
      s.dispose();
      const i = G.npcs.indexOf(s);
      if (i >= 0) G.npcs.splice(i, 1);
    }
    if (this.samLight) G.world.lights.remove(this.samLight);
    this.sam = this.samLight = null;
  }
  doc0(id: string) {
    if (!G.inv.s.docs.includes(id)) G.inv.s.docs.push(id);
    bus.emit('toast', 'Added to the journal: Sarah\u2019s stitch');
  }
  load(s: SaveState) {
    if (s.stage === 'cross') s = { ...s, stage: 'heads' };
    super.load(s);
  }
  async retry() {
    if (this.stage === 'widow') this.flags.tries = (this.flags.tries || 0) + 1;
    const t = this.flags.tries;
    const l = this.last;
    if (l) {
      l.flags.tries = t;
      if (l.stage === 'widow' || l.stage === 'heads') l.p.hp = 100;
    }
    await super.retry();
  }
  protected build(at: Stage) {
    const R = G.world.ref,
      W = G.world,
      U = G.use,
      F = this.flags,
      item = U.item.bind(U);
    const H = (h: any, x: number, z: number, y = 0) => {
      const p = h.at(x, z, y);
      return [p.x, p.y, p.z] as [number, number, number];
    };
    const put = (id: string, it: string, n: number, p: [number, number, number]) => item(id, it, n, ...p);
    // camp
    const c = R.camp;
    item('2c_shell', 'shell', 4, c.x + 3.9, null, c.z - 1.4);
    item('2c_ball', 'ball', 8, c.x - 1.7, null, c.z + 1.2);
    item('2c_salve', 'salve', 1, c.x - 4.2, null, c.z + 3.6);
    item('2c_bread', 'bread', 1, c.x + 1.2, null, c.z + 1.4);
    U.add({
      id: 'notice',
      x: c.x + 3.6,
      y: c.y + 0.7,
      z: c.z - 2.4,
      r: 1.7,
      label: 'Read the handbill',
      when: () => !F.notice,
      act: () => {
        F.notice = 1;
        this.doc('notice');
        this.learn('catchers');
      },
    });
    item('2t_yarrow', 'yarrow', 1, 9, null, 91);
    item('2s_cloth', 'cloth', 1, 20.6, null, 74);
    item('2s_silver', 'silver', 2, 18.6, null, 63);
    // settlement
    put('2n_cloth', 'cloth', 2, H(R.hut_net, 0.9, -1.4, 0.45));
    put('2n_iron', 'iron', 2, H(R.hut_net, -0.4, -1.2));
    put('2h_salve', 'salve', 1, H(R.hut_home, 1.3, -1.3, 0.62));
    put('2h_ball', 'ball', 6, H(R.hut_home, -1.2, 0.6));
    put('2l_shell', 'shell', 4, H(R.hut_last, 0.2, -1.2));
    put('2b_iron', 'iron', 1, H(R.hut_boat, -2.2, 0.4));
    put('2b_powder', 'powder', 1, H(R.hut_boat, 1.9, -0.2));
    item('2d_yarrow', 'yarrow', 1, 20, null, -5);
    U.add({
      id: 'logbook',
      ...(() => {
        const p = R.hut_last.at(-1.5, -1.05, 0.95);
        return { x: p.x, y: p.y, z: p.z };
      })(),
      r: 1.9,
      prio: 0.6,
      label: 'Read the ferry book',
      when: () => !F.logbook,
      act: () => {
        F.logbook = 1;
        this.doc('ferrybook');
        this.learn('swamps');
        this.on('heard', () => G.mode === 'play' && !this.reading && this.stage === 'docks', () => this.to('wagon'));
      },
    });
    const g = R.wagon;
    if (F.esther) {
      g.open = 1;
      g.lock.visible = false;
    }
    U.add({
      id: 'lock',
      x: g.at.x,
      y: g.y + 1.2,
      z: g.at.z,
      r: 1.9,
      prio: 0.4,
      label: 'Break the lock',
      when: () => !F.esther && this.stage !== 'trail',
      act: () => {
        if (this.catchers()) {
          this.say('A woman\u2019s voice', 'Not yet! Behind you!', 1.8);
          return;
        }
        this.breakLock(0);
      },
    });
    U.add({
      id: 'manifest',
      x: g.x + 2.7,
      y: g.y + 0.7,
      z: g.z + 3,
      r: 1.7,
      label: 'Read the paper',
      when: () => !F.manifest,
      act: () => {
        F.manifest = 1;
        this.doc('manifest');
      },
    });
    const s = R.stove;
    U.add({
      id: 'stove',
      x: s.x,
      y: s.y,
      z: s.z - 0.3,
      r: 1.7,
      prio: 0.4,
      label: 'Light the stove',
      when: () => this.stage === 'mend' && !F.stove,
      act: () =>
        G.player.use(
          'interact',
          1.1,
          () => {
            F.stove = 1;
            this.stove(true);
            sound.play('ignite', { x: s.x, y: 1, z: s.z, v: 0.9 });
            this.say('Isaiah', 'Pine and lamp oil. It\u2019ll get hot enough to bend.', 3);
            this.goal('Forge a pin for the drum.', { x: R.anvil.x, z: R.anvil.z });
          },
          s,
        ),
    });
    if (F.esther) R.shed.on = true;
    if (F.stove) this.stove(true);
    U.add({
      id: 'pinforge',
      x: R.anvil.x,
      y: R.anvil.y,
      z: R.anvil.z,
      r: 1.7,
      prio: 0.5,
      label: 'Forge the pin',
      when: () => this.stage === 'mend' && !!F.stove && !F.pin && !this.beat,
      act: () =>
        this.startBeat(() => {
          F.pin = 1;
          G.inv.add('pin', 1);
          bus.emit('got', { item: 'pin', n: 1 });
          sound.play('water', { v: 0.8 });
          this.run(this.pinDone());
        }, 3),
    });
    U.add({
      id: 'stovebench',
      x: R.anvil.x,
      y: R.anvil.y,
      z: R.anvil.z,
      r: 1.6,
      label: 'Use the stove',
      when: () => !!F.stove && !!F.pin,
      act: () => bus.emit('open', 'forge'),
    });
    R.heads.forEach((h: any, i: number) => {
      if (F['head' + i]) {
        h.hp = 0;
        h.m.visible = h.pod.visible = h.vines.visible = h.fist.visible = h.glow.on = h.col.on = false;
      }
    });
    U.add({
      id: 'board',
      x: 0,
      y: 0.9,
      z: -49.6,
      r: 2.2,
      prio: 0.5,
      label: () => (F.head0 && F.head1 ? 'Fit the pin and call the others' : 'The Root has hold of the cable'),
      when: () => this.stage === 'heads',
      act: () => {
        if (!(F.head0 && F.head1)) {
          this.say('Isaiah', 'It\u2019s grown right round the cable. Those two knots on the bank are where it comes up.', 4);
          return;
        }
        if (G.pursuit.level >= 5) {
          this.say('Moses', 'Not with them on our heels!', 2);
          return;
        }
        this.to('cross');
      },
    });
    U.add({
      id: 'fire',
      x: FERRY.x + 2.9,
      y: FERRY.y + 1,
      z: FERRY.z + 3.4,
      r: 3.4,
      prio: 2,
      label: 'Give her the fire',
      when: () => this.stage === 'widow' && !!(G.boss as any)?.beaten,
      act: () => this.burnHer(),
    });
    item('w_salve0', 'salve', 1, -1.7, FERRY.y, FERRY.z - 4.8);
    this.triggers(at);
    for (const q of this.groupsFor(at)) this.spawn(q);
    this.people(at);
  }
  protected *pinDone() {
    const R = G.world.ref;
    yield 0.5;
    yield mine('Straight enough. Nathaniel would have something to say about it.', 3);
    yield speak(this.mate, 'Moses', 'Nathaniel would say thank you. Come on. The landing\u2019s north, past the end of the dock.', 4);
    this.to('heads');
    void R;
  }
  protected stove(v: boolean) {
    const s = G.world.ref.stove;
    s.light.on = v;
    s.fire.visible = s.coals.visible = v;
  }
  /** how many of the men at the wagon are still standing */
  protected catchers() {
    return G.enemies.filter((e) => e.alive && e.id.startsWith('wg_')).length;
  }
  protected breakLock(n: number) {
    const g = G.world.ref.wagon;
    G.player.use(
      'hammer1',
      0.75,
      () => {
        if (n < 2) return this.breakLock(n + 1);
        this.flags.esther = 1;
        G.world.ref.shed.on = true;
        g.lock.visible = false;
        g.open = 0.01;
        sound.play('unlock', { v: 1 });
        sound.play('door', { x: g.x, y: 1, z: g.z, v: 1 });
        later(() => {
          if (!this.folk.esther) this.folk.esther = this.bring('esther', g.inside.x, g.inside.z, 0, 'crouch');
          this.gather();
          bus.emit('fade', { to: 0, d: 0.3 });
          G.cine.play(scenes.esther(this), () => this.to('mend'));
        }, 700);
      },
      g.at,
    );
    later(() => {
      sound.play('clang', { x: g.at.x, y: 1.2, z: g.at.z, v: 1 });
      G.stage.fx.sparks(g.at.x + (g.x - g.at.x) * 0.25, g.y + 1.7, g.at.z + (g.z - g.at.z) * 0.25, 18, 0, 0.3, -0.6);
      G.cam.shake(0.25);
      G.pursuit.noise(g.at.x, g.at.z, 15, 'iron');
    }, 260);
  }
  protected bring(n: 'moses' | 'dinah' | 'amos' | 'esther', x: number, z: number, yaw: number, idle = 'stand') {
    const c = new Npc(n, x, z, yaw);
    c.idle = idle;
    G.npcs.push(c);
    return c;
  }
  /** bring everyone who should be here into being */
  protected gather() {
    if (!this.mate) this.mate = this.bring('moses', G.player.pos.x + 1, G.player.pos.z + 1, 0);
    for (const n of ['dinah', 'amos', 'esther'] as const) if (!this.folk[n]) this.folk[n] = this.bring(n, 12, 8, 0);
  }
  protected groupsFor(s: Stage) {
    return ((
      {
        trail: ['camp'],
        walk: ['camp', 'gap'],
        docks: ['docks', 'wagon'],
        wagon: ['docks', 'wagon'],
        mend: [],
        heads: ['landing'],
      } as Partial<Record<Stage, string[]>>
    )[s] || []) as string[];
  }
  spawn(g: string) {
    if (this.spawned.has(g)) return;
    this.spawned.add(g);
    const hard = settings.difficulty === 'harrowing',
      easy = settings.difficulty === 'story';
    const c = G.world.ref.camp;
    if (g === 'camp') {
      const a = this.foe('overseer', { id: 'cp_1', x: c.x + 1.6, z: c.z + 1.5, yaw: -2.4, still: true });
      const d = this.foe('hound', { id: 'cp_d', x: c.x + 2.6, z: c.z + 0.6 }) as Hound | null;
      if (d) d.handler = a as Overseer;
      this.foe('overseer', {
        id: 'cp_2',
        x: -10,
        z: 72,
        route: [
          [-10, 72, 3],
          [-3, 83, 3],
          [-12, 78, 1],
          [c.x + 3, c.z + 3, 4],
        ],
      });
      if (!easy) this.foe('overseer', { id: 'cp_3', x: c.x - 2.6, z: c.z + 0.6, yaw: 1.6, still: true });
      if (hard) this.foe('overseer', { id: 'cp_4', x: 2, z: 58, route: [[2, 58, 4], [-5, 62, 2]] });
    }
    if (g === 'gap') {
      this.foe('hollow', { id: 'g_h1', x: 6.2, z: 34.4, dormant: true });
      this.foe('hollow', { id: 'v_h1', x: 13.2, z: 30.4, dormant: true });
      this.foe('hollow', { id: 'v_h2', x: 17.4, z: 33.6, dormant: true });
      if (!easy) this.foe('hollow', { id: 'v_h3', x: 14.8, z: 35.6, dormant: true });
    }
    if (g === 'docks') {
      this.foe('hollow', { id: 'k_h1', x: 1.6, z: -1.6 });
      this.foe('hollow', { id: 'k_h2', x: -7.4, z: 3.4 });
      this.foe('hollow', { id: 'k_h3', x: 9.6, z: -8 });
      const h = G.world.ref.hut_home.at(0, -0.6),
        l = G.world.ref.hut_last.at(1.0, 0.2);
      this.foe('hollow', { id: 'k_h4', x: h.x, z: h.z, dormant: true });
      this.foe('hollow', { id: 'k_h5', x: l.x, z: l.z, dormant: true });
      if (!easy) this.foe('hollow', { id: 'k_h6', x: 1.6, z: -18, armored: true });
      if (hard) this.foe('hollow', { id: 'k_h7', x: 2.4, z: -23 });
    }
    if (g === 'wagon') {
      const w = G.world.ref.wagon;
      this.foe('overseer', { id: 'wg_1', x: w.at.x - 0.6, z: w.at.z - 0.6, yaw: 0.5, still: true });
      const o = this.foe('overseer', {
        id: 'wg_2',
        x: 29,
        z: -11,
        route: [
          [29, -11, 4],
          [36, -11, 2],
          [30, -20, 2],
        ],
      });
      const d = !easy && (this.foe('hound', { id: 'wg_d', x: 30, z: -12 }) as Hound | null);
      if (d) d.handler = o as Overseer;
    }
    if (g === 'landing') {
      this.foe('hollow', { id: 'l_h1', x: -5.6, z: -38 });
      if (!easy) this.foe('hollow', { id: 'l_h2', x: 6.4, z: -45 });
    }
  }
  protected people(at: Stage) {
    const n = this.idx(at),
      F = this.flags,
      p = G.player;
    // a few steps ahead and to the left, out of his way
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    const q = G.world.nav.nearest(p.pos.x + s * 2.3 + c * 1.1, p.pos.z + c * 2.3 - s * 1.1) || [p.pos.x, p.pos.z];
    this.mate = this.bring('moses', q[0], q[1], p.yaw, 'idle');
    this.mate.follow();
    if (n < this.idx('walk')) {
      this.folk.dinah = this.bring('dinah', 3.4, 109.6, 2.6, 'crouch');
      this.folk.amos = this.bring('amos', 4.5, 110.9, 2.9, 'crouch');
    }
    if (n >= this.idx('mend')) {
      this.folk.esther = this.bring('esther', 16.6, 11.2, -1.6, 'crouch');
      this.folk.dinah = this.bring('dinah', 11.9, 8.4, 2.4);
      this.folk.amos = this.bring('amos', 17.2, 8.5, -2.4);
    }
    if (at === 'widow') {
      this.lit = true;
      scenes.seat(this, FERRY.z);
      this.low();
    }
    void F;
  }
  /** flat to the boards while it lasts; only Moses keeps his head up */
  protected low() {
    for (const n of [this.mate, this.folk.dinah, this.folk.amos, this.folk.esther]) n?.play('crouch', true);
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
    const c = G.world.ref.camp;
    t('smoke2', ['trail'], () => P.z < 95, () => {
      this.run(this.fireAhead());
    });
    t('toWalk', ['trail'], () => P.z < 50 && Math.abs(P.x - 3) < 9, () => this.to('walk'));
    t('campclear', ['trail'], () => ['cp_1', 'cp_2'].every((i) => this.dead.has(i)) && dist2(P.x, P.z, c.x, c.z) < 9 && G.pursuit.level < 3, () => {
      this.say('Moses', 'They\u2019d have had supper by it, after. Take what\u2019s useful.', 3.6);
      this.goal('Go on to the plank walk.', { x: 3, z: 48 });
    });
    t('voice', ['walk'], () => P.z < 45.5 && G.pursuit.level < 4, () => this.voiceScene());
    t('lured', ['walk'], () => !!this.sam && !!F.voice && dist2(P.x, P.z, this.sam.pos.x, this.sam.pos.z) < 6.6, () => {
      F.lured = 1;
      this.run(scenes.notHim(this));
    });
    t('toDocks', ['walk'], () => P.z < 16.2 && Math.abs(P.x) < 6, () => this.to('docks'));
    t('knots', ['docks'], () => P.z < 6 && P.z > -4 && Math.abs(P.x - 1.5) < 3, () => {
      this.run(
        (function* (ch: Chapter2) {
          yield mine('It\u2019s come up through the boards.', 2.2);
          yield speak(ch.mate, 'Moses', 'It came up through everybody. Look at how they\u2019re lying. All facing the water.', 4.4);
        })(this),
      );
    });
    t('road', ['docks'], () => P.x > 19.5, () => this.to('wagon'));
    t('wagonclear', ['wagon'], () => this.dead.has('wg_1') && this.dead.has('wg_2') && (!G.enemies.some((e) => e.id === 'wg_d' && e.alive)), () => {
      this.say('A woman\u2019s voice', 'Is it quiet because you won, or because they did?', 3.4);
      this.goal('Break the lock on the wagon.', G.world.ref.wagon.at);
    });
    t('landing', ['heads'], () => P.z < -33, () => {
      this.say('Moses', 'There. Two of them. It\u2019s got the cable like a man holds a rope.', 3.6);
      bus.emit('tip', 'Strike the two glowing knots of Root with the hammer. Heavy blows do more.');
    });
  }
  protected voiceScene() {
    G.cine.play(scenes.aVoice(this), () => {
      this.mate?.follow();
      if (!this.sam) this.ghost(15.5, 32);
      bus.emit('open', 'voice');
    });
  }
  protected *fireAhead() {
    yield speak(this.mate, 'Moses', 'Hold up. That\u2019s a cook fire.', 2);
    yield mine('Patrol?', 1);
    yield speak(this.mate, 'Moses', 'Catchers. Nobody\u2019s changed them. They were like that already.', 3.6);
    yield speak(this.mate, 'Moses', 'We can go wide through the water, on the right. Or we can go through them.', 3.8);
    this.goal('Get past the slave catchers, round by the water or straight through.', { x: 3, z: 48 });
  }
  protected enter(s: Stage, loaded: boolean) {
    const R = G.world.ref,
      F = this.flags;
    this.goal(OBJ[s] || '');
    if (s === 'trail') this.mk = { x: -1, z: 84 };
    if (s === 'trail' && F.t_smoke2) this.goal('Get past the slave catchers, round by the water or straight through.', { x: 3, z: 48 });
    if (s === 'walk') {
      this.spawn('gap');
      this.mk = { x: 1, z: 15 };
      if (loaded && F.voice && !F.lured) this.ghost(15.5, 32);
      if (loaded && F.t_voice && !F.voice) this.voiceScene();
    }
    if (s === 'docks') {
      this.lose();
      this.cue = null;
      this.spawn('docks');
      this.spawn('wagon');
      this.goal(OBJ.docks!, { x: R.hut_last.x, z: R.hut_last.z + 2.4 });
      if (!loaded)
        this.run(
          (function* (ch: Chapter2) {
            yield speak(ch.mate, 'Moses', 'Nathaniel ran the ferry from the last house, west side. He\u2019d have a lamp in the window.', 4.6);
            yield mine('There\u2019s no lamp.', 1.6);
          })(this),
        );
    }
    if (s === 'wagon') {
      this.spawn('wagon');
      this.goal(OBJ.wagon!, { x: R.wagon.x, z: R.wagon.z });
      if (!loaded) {
        sound.play('ov_shout', { x: 32, y: 1.5, z: -14, v: 1, ref: 16 });
        this.run(
          (function* (ch: Chapter2) {
            yield 0.5;
            yield scenesSub('A man\u2019s voice', 'Kick that door again and I\u2019ll nail it!', 2.6);
            yield scenesSub('A woman\u2019s voice', 'Then you\u2019ll be explaining a nailed door to the doctor!', 3);
            yield speak(ch.mate, 'Moses', 'East road. They\u2019ve got somebody.', 2.2);
          })(this),
        );
      }
    }
    if (s === 'mend') {
      this.learn('medicine');
      this.goal(F.pin ? 'Go north to the ferry landing.' : F.stove ? 'Forge a pin for the drum.' : OBJ.mend!, F.stove ? R.anvil : R.stove);
      if (loaded && F.pin) later(() => this.to('heads'), 300);
    }
    if (s === 'heads') {
      this.spawn('landing');
      this.mk = { x: 0, z: -43 };
      this.mate?.follow();
      if (F.head0 && F.head1) this.goal('Fit the pin in the ferry drum.', { x: 0, z: -49 });
    }
    if (s === 'cross') {
      this.gather();
      for (const e of G.enemies) e.dispose();
      G.enemies.length = 0;
      G.inv.take('pin');
      G.cine.play(scenes.crossing(this), () => this.to('widow'), true);
    }
    if (s === 'widow') {
      this.fight(loaded);
    }
    if (s === 'far') {
      G.cine.play(scenes.farBank(this), () => this.finish());
    }
    if (s === 'end') G.mode = 'end';
  }
  to(s: Stage) {
    super.to(s);
  }
  protected fight(loaded: boolean) {
    const F = this.flags,
      p = G.player,
      b = this.widow();
    this.lit = true;
    G.world.ref.afloat(true);
    if (!loaded) {
      // the crossing may have been skipped: everything is put where it ends
      p.freeze = false;
      p.reset(1.0, FERRY.z - 0.6, Math.PI / 2);
      p.pos.y = FERRY.y;
      p.place();
      scenes.seat(this, FERRY.z);
      this.low();
      this.checkpoint();
    } else {
      p.pos.y = FERRY.y;
      p.place();
    }
    this.basket(FERRY.z);
    G.mercy = Math.max(0.5, 0.92 - 0.1 * (F.tries || 0));
    this.goal(OBJ.widow!);
    const go = () => {
      b.active = true;
      b.back();
      this.cue = null;
      if (!loaded) bus.emit('tip', 'She comes over the side he is not watching. Listen for the water. When her head comes down on the boards, hit it.');
    };
    if (loaded) G.cine.play(scenes.widowAgain(this), go);
    else go();
  }
  /** what he told Moses, or did not, is worth something now */
  protected whichSide(e: any, red: boolean) {
    if (G.time - this.calls < 2.2) return;
    this.calls = G.time;
    void red;
    if (e.act === 'ram') return this.say('Moses', 'Under us! Move, move!', 1.4);
    if (this.flags.told) {
      // called from where he is looking, so it can be acted on
      const [x, z] = ({ e: [1, 0], n: [0, -1], s: [0, 1] } as any)[e.side],
        a = wrap(yawOf(x, z) - G.cam.yaw);
      this.say('Moses', Math.abs(a) < 0.7 ? 'Dead ahead of you!' : Math.abs(a) > 2.3 ? 'Behind you!' : a > 0 ? 'On your left!' : 'On your right!', 1.4);
    } else {
      sound.play('breath', { x: e.H?.x ?? 0, y: 1, z: e.H?.z ?? FERRY.z, v: 1, r: 1.6, ref: 7, wet: 0.7 });
      if (rnd.next() < 0.5) bus.emit('sub', { who: 'Samuel', t: 'Here, Papa.', d: 1.3, dim: true });
    }
  }
  protected burnHer() {
    const b = G.boss as any;
    if (!b?.beaten || this.stage !== 'widow') return;
    b.beaten = false;
    G.cine.play(
      scenes.widowFalls(this),
      () => {
        G.boss?.dispose();
        G.boss = null;
        this.lit = false;
        this.swallowed = false;
        G.player.freeze = false;
        G.world.ref.afloat(false);
        const p = G.player;
        p.reset(0, -120, Math.PI);
        p.hp = 100;
        G.world.ref.raft.g.position.z = -101.4;
        bus.emit('fade', { to: 0, d: 0 });
        this.to('far');
      },
      true,
    );
  }
  protected struck(h: any) {
    if (h.col?.tag !== 'roothead') return;
    const R = G.world.ref,
      i = R.heads.findIndex((q: any) => q.col === h.col),
      q = R.heads[i];
    if (!q || q.hp <= 0) return;
    q.hp -= h.heavy ? 2 : 1;
    G.stage.fx.blood(q.x, q.y + 0.9, q.z, 0, 0, 14, true);
    sound.play('splat', { x: q.x, y: 1, z: q.z, v: 1, r: 0.9 });
    q.pod.scale.multiplyScalar(1.06);
    if (this.stage !== 'heads') {
      q.hp = 5;
      return;
    }
    if (q.hp > 0) return;
    this.flags['head' + i] = 1;
    q.m.visible = q.pod.visible = q.vines.visible = q.fist.visible = q.glow.on = q.col.on = false;
    G.world.nav.bake(q.x - 2, q.z - 2, q.x + 2, q.z + 2);
    G.stage.fx.blood(q.x, q.y + 0.8, q.z, 0, 0, 46, true);
    G.stage.fx.embers(q.x, q.y + 0.8, q.z, 0.6, 24);
    G.cam.shake(0.6);
    sound.play('hollow_scream', { x: q.x, y: 1, z: q.z, v: 1, r: 0.6 });
    sound.play('chain', { x: -4, y: 1.9, z: -46, v: 1 });
    // what it was drawing on gets up
    const A: [number, number][] = i ? [[7.4, -39.6], [5.4, -46.4]] : [[-7.6, -45], [-6.2, -40.6]];
    A.forEach(([x, z], k) => {
      if (k && settings.difficulty === 'story') return;
      const e = this.foe('hollow', { id: `rh_${i}${k}`, x, z, dormant: true }) as any;
      later(() => e?.wake?.(), 350 + k * 500);
    });
    if (this.flags.head0 && this.flags.head1) {
      this.say('Moses', 'Cable\u2019s free!', 1.8);
      this.goal('Fit the pin in the ferry drum.', { x: 0, z: -49 });
    } else {
      this.say('Isaiah', 'One.', 1.2);
      this.mk = i ? { x: -3.6, z: -44.6 } : { x: 3.4, z: -41.2 };
    }
    this.checkpointSoon();
  }
  protected checkpointSoon() {
    later(() => G.mode === 'play' && G.pursuit.level < 5 && this.checkpoint(), 1500);
  }
  knot(p: { x: number; z: number }) {
    if (this.stage !== 'heads') return null;
    return G.world.ref.heads.find((h: any) => h.hp > 0 && dist2(h.x, h.z, p.x, p.z) < 2.1) || null;
  }
  update(dt: number) {
    this.flow(dt);
    if (G.mode === 'play') {
      if (G.input.hit.has('command') && this.mate) this.command();
      this.tidy();
    }
    this.machines(dt);
    this.weather(dt);
    this.score(dt);
  }
  command() {
    if (this.stage !== 'widow') super.command();
  }
  protected machines(dt: number) {
    const R = G.world.ref,
      w = R.wagon;
    if (w.open > 0 && w.open < 1) w.open = Math.min(1, w.open + dt * 1.8);
    w.door.rotation.y = -2.0 * w.open * w.open;
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 2.6);
    for (const h of R.heads) if (h.hp > 0) (h.pod.material as any).emissiveIntensity = 0.7 + 1.1 * pulse;
    if (this.sam) {
      // not quite standing on it, not quite looking at him
      const s = this.sam,
        p = G.player.pos;
      s.pos.y = WATER - 0.12 + 0.03 * Math.sin(G.time * 1.1);
      s.yaw = Math.atan2(p.x - s.pos.x, p.z - s.pos.z);
      this.samLight.power = 8 + 1.5 * Math.sin(G.time * 2.1);
    }
    if (this.stage === 'widow' && G.mode === 'play') {
      // nobody goes over the side, whatever hits them
      const keep = (q: { x: number; y: number; z: number }) => {
        q.x = clamp(q.x, FERRY.x - FERRY.hx + 0.35, FERRY.x + FERRY.hx - 0.35);
        q.z = clamp(q.z, FERRY.z - FERRY.hz + 0.35, FERRY.z + FERRY.hz - 0.35);
        if (q.y < FERRY.y - 0.05) q.y = FERRY.y;
      };
      keep(G.player.pos);
      for (const e of G.enemies) keep(e.pos);
    }
    if (this.stage === 'widow') {
      const b = G.boss as any,
        g = R.raft.g;
      this.bob = damp(this.bob, b?.bump ? 0.12 : 0, 9, dt);
      g.position.y = FERRY.y + 0.012 * Math.sin(G.time * 1.6) + this.bob * 0.4;
      g.rotation.x = 0.004 * Math.sin(G.time * 1.1) + (b?.tilt?.z || 0);
      g.rotation.z = 0.005 * Math.sin(G.time * 0.9) - (b?.tilt?.x || 0);
      if (G.mode === 'play') this.basket(FERRY.z);
    }
  }
  protected weather(dt: number) {
    const s = G.stage,
      p = G.player.pos,
      z = p.z,
      st = this.stage;
    const rain = st === 'widow' || st === 'cross' ? 0.35 : z > 48 ? 0.08 : 0.14;
    s.rain.u.amount.value = damp(s.rain.u.amount.value, rain, 0.4, dt);
    const inside = s.rain.indoors(s.cam.position.x, s.cam.position.y, s.cam.position.z);
    const mid = st === 'widow' || st === 'cross';
    s.sky.u.clear.value = damp(s.sky.u.clear.value, mid ? 0.4 : 0.55, 0.5, dt);
    s.lift = damp(s.lift, inside ? 2.4 : mid ? 3.4 : st === 'far' ? 2.4 : 3.6, 1.5, dt);
    s.fogTo.c.set(mid ? 0x27507a : z > 48 ? 0x215058 : z > -30 ? 0x23566f : 0x245270);
    s.fogTo.d = (mid ? 0.010 : z > 48 ? 0.014 : z > -30 ? 0.012 : 0.012) * (inside ? 0.7 : 1);
    this.thunder -= dt;
    if (this.thunder < 0) {
      this.thunder = rnd.range(22, 50);
      if (mid) s.lightning();
      sound.play('thunder', { v: mid ? 0.8 : 0.35, delay: rnd.range(1, 3), wet: 0.6 });
    }
    this.owl -= dt;
    if (this.owl < 0 && !mid) {
      this.owl = rnd.range(5, 14);
      const a = rnd.range(0, 6.28);
      sound.play(rnd.pick(['frog', 'frog', 'owl', 'frog']), { x: p.x + Math.sin(a) * 18, y: 1, z: z + Math.cos(a) * 18, v: 0.55 });
    }
    sound.indoor = damp(sound.indoor, inside ? 1 : 0, 3, dt);
    if (G.mode === 'title') return;
    const hush = this.sam || mid ? 0.15 : 1;
    sound.loop('rain', 'L_rain', rain * (inside ? 0.4 : 0.8));
    sound.loop('wind', 'L_wind', 0.24);
    sound.loop('crick', 'L_crickets', 0.32 * hush);
    sound.loop('swamp', 'L_swamp', 0.62 * hush);
    sound.loop('creek', 'L_water', clamp(1 - Math.abs(z + 78) / 46) * 0.6);
    const R = G.world.ref;
    sound.loop(
      'fire',
      'L_fire',
      clamp(1 - dist2(p.x, z, R.camp.x, R.camp.z) / 11) * 0.7 + (this.flags.stove ? clamp(1 - dist2(p.x, z, R.stove.x, R.stove.z) / 8) * 0.5 : 0) + (st === 'far' ? 0.5 : 0) + (mid && this.lit ? 0.4 : 0),
    );
  }
  protected mood(): Want | null {
    const s = this.stage as Stage2;
    if (s === 'docks' || s === 'heads') return 'dread';
    if (s === 'mend') return 'sanctuary';
    return null;
  }
  protected preludes(s: Stage) {
    const N: Partial<Record<Stage, any[]>> = {
      trail: ['north', 'stealth', 'combat', 'pursuit'],
      walk: ['dread', 'combat'],
      docks: ['dread', 'combat', 'combat_high'],
      wagon: ['sorrow', 'sanctuary', 'combat'],
      heads: ['north', 'dread', 'combat'],
      cross: ['boss'],
      widow: ['boss', 'freedom'],
      far: ['sorrow', 'freedom'],
    };
    sound.preload(...(N[s] || []));
  }
  protected star() {}
}
const scenesSub = (who: string, t: string, d: number) => {
  bus.emit('sub', { who, t, d });
  return d + 0.2;
};
export type { T };
