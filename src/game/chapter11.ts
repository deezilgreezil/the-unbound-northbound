import * as T from 'three';
import { G, later, newStats } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import type { Want } from '../audio/score';
import { clamp, damp, dist2, lerp, rnd, yawOf } from '../core/math';
import { Npc } from '../actors/npc';
import type { CastName } from '../actors/character';
import { Chapter, type SaveState, type Stage, type Stage11 } from './chapter1';
import { freshInv, type InvState } from './inventory';
import { MILL11, ROOM11, SCHOOL11, SHOP11 } from '../world/daybreak';
import * as scenes from './scenes11';
import { put } from './scenes8';
export const ORDER11: Stage[] = ['shop11', 'town11', 'sign11', 'table11', 'end'];
const KIT = (): InvState => ({
  ...freshInv(),
  slots: [
    { id: 'hammer', n: 1 },
    { id: 'knife', n: 1 },
  ],
  quest: ['star', 'names'],
  quick: ['hammer', 'knife'],
  up: ['awake', 'aware', 'resist', 'disrupt', 'liberate'],
});
const NAMES: Record<string, string> = { Sarah: 'sarah', Samuel: 'samuel', 'Hiram Tully': 'hiram', 'Miss Shaw': 'amelia', Ida: 'ida', Ruby: 'ruby', June: 'june', Gabriel: 'gabriel', Theo: 'theo', Dovie: 'dovie', Tobias: 'tobias' };
/** what everybody has to say about the weather */
const TALK: { n: string; label: string; who: string; says: string[] }[] = [
  { n: 'ida', label: 'Talk to Ida', who: 'Ida', says: ['Solomon wrote. Well, Ruth wrote, and he told her where the bolts went.', 'He\u2019s coming up when the corn\u2019s in. I\u2019ve got him a door with no lock on it. I want to see his face.'] },
  { n: 'ruby', label: 'Talk to Ruby', who: 'Ruby', says: ['That\u2019s my own washing. I keep coming out to look at it.', 'I hung a sheet out on a Sunday and nobody said one word to me.'] },
  { n: 'june', label: 'Talk to June', who: 'June', says: ['I\u2019m not under the table. I just like it out here now.', 'I know nine songs and Theo only knows four.'] },
  { n: 'theo', label: 'Talk to Theo', who: 'Theo', says: ['Samuel says you hit a man with an anvil. Did you hit a man with an anvil?', 'You can tell me. I\u2019m eight.'] },
  { n: 'hiram', label: 'Talk to Mr. Tully', who: 'Hiram Tully', says: ['First year I walked the fence every morning to see was it still there. I still do. Now it\u2019s just a nice walk.', 'Lay it out straight, that sign. My wife\u2019ll be reading it to me for years.'] },
  { n: 'tobias', label: 'Talk to Tobias', who: 'Tobias', says: ['I keep waking up for the shift. I get as far as my boots.', 'It\u2019s so quiet up here a man can hear himself wanting his breakfast.'] },
];
/** the epilogue: Canada West, and a name */
export class Chapter11 extends Chapter {
  n = 11;
  guards = 'Steward';
  who11: Record<string, Npc> = {};
  /** how hot it is */
  heat = 0;
  /** the sun, going */
  set11 = 0;
  /** how lively the thing in the jar is */
  jar11 = 0;
  private bar!: T.Mesh;
  private starM: T.Mesh | null = null;
  private coldT = 0;
  private rows: Record<string, number> = {};
  constructor() {
    super();
  }
  helper() {
    return false;
  }
  idx(s: Stage = this.stage) {
    return ORDER11.indexOf(s);
  }
  say(who: string, t: string, d?: number) {
    super.say(who, t, d);
    this.who11[NAMES[who] || who]?.talk(d ?? 1.3 + t.length * 0.05);
  }
  private checkpointSoon() {
    later(() => G.ch === (this as any) && G.mode === 'play' && G.player.alive && this.checkpoint(), 500);
  }
  start(c10: SaveState | null) {
    const o = c10?.flags || {};
    this.flags = {};
    for (const k of ['told', 'caleb', 'names5', 'abby', 'books7', 'hands8', 'burnt8', 'papers9', 'freed9', 'mercy10']) this.flags[k] = o[k] ?? { told: 1, caleb: 'beside', names5: 1, abby: 1, books7: 1, hands8: 1, burnt8: 0, papers9: 0, freed9: 6, mercy10: 1 }[k];
    for (const k of ['hint_over', 'hint_bare', 'hint_kneel', 'hint_bleed', 'hint_stir', 'hint_fists', 'hint_cover', 'hint_mud']) this.flags[k] = 1;
    this.dead.clear();
    this.headshots = 0;
    G.stats = newStats();
    G.use.taken.clear();
    this.stage = 'shop11';
    this.reset();
    G.inv.load(c10 ? c10.inv : KIT());
    if (!G.inv.has('star')) G.inv.add('star', 1);
    const p = G.player,
      s = G.world.ref.start;
    p.hp = 100;
    p.stam = 100;
    p.bleeding = false;
    p.reset(s.x, s.z, Math.PI);
    this.build('shop11');
    this.preludes('shop11');
    G.stage.fogNow();
    G.cine.play(scenes.spring(this), () => {
      this.enter('shop11', false);
      this.checkpoint();
      this.learn('elgin');
    });
  }
  async newGame() {
    this.start(null);
  }
  protected reset() {
    super.resetBase();
    const R = G.world.ref,
      F = this.flags;
    G.stage.rain.u.amount.value = 0;
    this.who11 = {};
    this.heat = 0;
    this.set11 = 0;
    this.jar11 = 0;
    this.coldT = 0;
    this.rows = {};
    this.hour11(this.idx() < 1 ? 'day' : this.idx() < 2 ? 'gold' : 'dusk');
    G.player.disarm = this.idx() > 0;
    G.player.ch.g.visible = true;
    R.sign11.visible = !!F.hung11;
    R.trestle11.done.visible = this.idx() === 2;
    R.trestle11.bare.visible = this.idx() === 2;
    this.lettered(F.sg11 || 0);
    R.jar11.g.visible = R.folder11.visible = R.map11.visible = false;
    if (!this.bar) {
      const g = new T.BoxGeometry(0.34, 0.03, 0.15, 6, 1, 1),
        P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i);
        P.setZ(i, P.getZ(i) * (1 - 0.8 * clamp((x + 0.05) / 0.22)));
        P.setY(i, P.getY(i) + 0.02 * clamp(x / 0.17));
      }
      g.computeVertexNormals();
      this.bar = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x3a3634, roughness: 0.6, metalness: 0.5, emissive: 0xff5a14, emissiveIntensity: 0 }));
      this.bar.castShadow = true;
      G.scene.add(this.bar);
    }
    this.bar.visible = false;
  }
  leave() {
    this.who11 = {};
    if (this.bar) this.bar.visible = false;
    this.star11(false);
    G.player.disarm = false;
    G.player.ch.g.visible = true;
    bus.emit('roll', false);
  }
  wipe() {
    super.wipe();
    if (this.bar) this.bar.visible = false;
    this.star11(false);
    this.who11 = {};
  }
  hour11(h: 'day' | 'gold' | 'dusk' | 'night') {
    G.stage.setHour(h as any);
    G.world.daylight(h === 'day' || h === 'gold');
  }
  need(n: string, x: number, z: number, key = n) {
    let w = this.who11[key];
    if (!w) {
      w = this.who11[key] = new Npc(n as CastName, x, z, 0);
      G.npcs.push(w);
    }
    return w;
  }
  drop(n: string) {
    const w = this.who11[n];
    if (!w) return;
    delete this.who11[n];
    const i = G.npcs.indexOf(w);
    if (i >= 0) G.npcs.splice(i, 1);
    w.dispose();
  }
  /** nobody from the road is in that room */
  town11out() {
    for (const n of Object.keys(this.who11)) this.drop(n);
  }
  /** at his table in the sun */
  desk11() {
    const d = G.world.ref.desk11,
      s = this.need('samuel', d.x, d.z);
    put(s, d.x, d.z, Math.PI, 'sit');
    s.pos.y = s.ch.g.position.y = d.y + 0.02;
    return s;
  }
  porch11() {
    const h = G.world.ref.h11_own,
      a = h.at(-1.6, 3.7),
      b = h.at(-1.6, 2.95),
      c = h.at(1.9, 3.8);
    const d = this.need('dovie', b.x, b.z);
    put(d, b.x, b.z, 0, 'sit');
    d.pos.y = d.ch.g.position.y = h.y + 0.02;
    put(this.need('sarah', a.x, a.z), a.x, a.z, Math.PI, 'kneel_talk');
    put(this.need('tobias', c.x, c.z), c.x, c.z, 0.3);
  }
  /** what he made, in his hands, for the picture */
  share11(v: boolean) {
    const a = G.world.ref.anvil11;
    this.bar.visible = v;
    if (v) {
      this.bar.position.set(a.x, a.y + 0.03, a.z);
      this.bar.rotation.set(0, 0.2, 0);
      (this.bar.material as any).emissiveIntensity = 0;
    }
  }
  star11(v: boolean) {
    if (!v) {
      this.starM?.removeFromParent();
      this.starM = null;
      return;
    }
    const s = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.021 : 0.05,
        a = (i / 10) * 6.283 + Math.PI / 2;
      i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    this.starM = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false }), new T.MeshStandardMaterial({ color: 0x8b8a8e, roughness: 0.35, metalness: 0.6, emissive: 0x4a3018, emissiveIntensity: 0.7 }));
    const p = G.player,
      h = this.who11.samuel;
    if (h) this.starM.position.set(lerp(p.pos.x, h.pos.x, 0.55), p.pos.y + 0.9, lerp(p.pos.z, h.pos.z, 0.55) + 0.04);
    G.scene.add(this.starM);
  }
  hang11() {
    const R = G.world.ref;
    R.trestle11.done.visible = R.trestle11.bare.visible = false;
    R.sign11.visible = true;
    this.flags.hung11 = 1;
  }
  /** the letters come out from under the plain board, left to right */
  private lettered(k: number) {
    const t = G.world.ref.trestle11,
      q = clamp(k / 4);
    t.bare.scale.x = Math.max(0.001, 1 - q);
    t.bare.position.x = t.x0 + (3.5 / 2) * q;
    t.bare.visible = q < 1 && this.idx() === 2;
    t.done.visible = this.idx() === 2 && !this.flags.hung11;
  }
  // ---------------------------------------------------------------- everything that can be touched
  protected build(at: Stage) {
    const R = G.world.ref,
      U = G.use,
      F = this.flags,
      p = G.player,
      st = () => F.sh11 || 0;
    U.add({
      id: 'bellows11',
      ...R.bell11,
      x: R.bell11.x + 0.5,
      r: 2.0,
      prio: 2,
      hold: 1.5,
      label: () => (this.heat < 0.55 ? 'Work the bellows' : 'Hotter'),
      when: () => this.stage === 'shop11' && st() === 0 && this.heat < 0.97,
      act: () => {
        this.heat = Math.min(1, this.heat + 0.12);
        this.forgeGoal();
      },
      tick: () => {
        this.heat = Math.min(1, this.heat + 0.009);
        sound.play('breath', { x: R.bell11.x, y: 1, z: R.bell11.z, v: 0.5, r: 0.55, gap: 1.1 });
        if (rnd.next() < 0.3) G.stage.fx.embers(R.fire11.x - 0.3, R.fire11.y + 0.1, R.fire11.z - 0.5, 0.2, 2);
      },
    } as any);
    U.add({
      id: 'take11',
      ...R.fire11,
      z: R.fire11.z + 0.3,
      r: 2.0,
      prio: 1.8,
      label: () => (this.heat < 0.55 ? 'Look at the iron' : 'Take it to the anvil'),
      when: () => this.stage === 'shop11' && st() === 0,
      act: () => {
        if (this.heat < 0.55) return this.say('Isaiah', 'Not yet. It wants to be the colour of an orange.', 2.2);
        p.use(
          'interact',
          0.6,
          () => {
            F.sh11 = 1;
            this.coldT = 0;
            sound.play('iron', { x: R.fire11.x, y: 1, z: R.fire11.z, v: 0.7 });
            this.forgeGoal();
          },
          R.fire11,
        );
      },
    } as any);
    U.add({
      id: 'strike11',
      x: R.anvil11.x,
      y: R.anvil11.y,
      z: R.anvil11.z,
      r: 2.0,
      prio: 2,
      label: () => (this.heat < 0.3 ? 'Put it back in the fire' : 'Strike'),
      when: () => this.stage === 'shop11' && st() === 1,
      act: () => {
        if (this.heat < 0.3) {
          F.sh11 = 0;
          this.say('Isaiah', 'Gone cold on me. Back in.', 1.4);
          this.forgeGoal();
          return;
        }
        p.use(
          (F.bl11 || 0) % 2 ? 'hammer2' : 'hammer1',
          0.62,
          () => {
            F.bl11 = (F.bl11 || 0) + 1;
            this.heat = Math.max(0, this.heat - 0.045);
            sound.play('anvil', { x: R.anvil11.x, y: 1, z: R.anvil11.z, v: 1, r: 1 + 0.03 * F.bl11 });
            G.stage.fx.sparks(R.anvil11.x, R.anvil11.y + 0.06, R.anvil11.z, 22, 0, 0.8, 0.3, 1.5);
            G.cam.shake(0.08);
            G.input.rumble(0.5, 0.2, 90);
            if (F.bl11 >= 7) {
              F.sh11 = 2;
              this.say('Isaiah', 'There she is.', 1.1);
            }
            this.forgeGoal();
          },
          R.anvil11,
        );
      },
    } as any);
    U.add({
      id: 'quench11',
      ...R.tub11,
      r: 2.0,
      prio: 2.2,
      label: 'Quench it',
      when: () => this.stage === 'shop11' && st() === 2,
      act: () =>
        p.use(
          'interact',
          0.7,
          () => {
            F.sh11 = 3;
            this.heat = 0;
            this.bar.visible = false;
            sound.play('water', { x: R.tub11.x, y: 1, z: R.tub11.z, v: 0.9, r: 1.4 });
            sound.play('ignite', { x: R.tub11.x, y: 1, z: R.tub11.z, v: 0.5, r: 1.8 });
            for (let k = 0; k < 4; k++) G.stage.fx.dust(R.tub11.x, R.tub11.y + 0.1 + k * 0.2, R.tub11.z - 0.3, 14, 0.2, 0.7);
            this.goal('');
            const h = this.need('hiram', SHOP11.x - 5, SHOP11.z + 9);
            h.walk(SHOP11.x + 0.6, SHOP11.z + SHOP11.hz + 0.4, false);
            this.say('Hiram Tully', 'Is that mine you\u2019ve got there?', 1.8);
            later(() => this.stage === 'shop11' && G.cine.play(scenes.customer(this), () => this.to('town11')), 3600);
          },
          R.tub11,
        ),
    } as any);
    // ---- papers
    U.add({
      id: 'letter11',
      ...R.bench11,
      r: 1.9,
      label: 'Read Ruth\u2019s letter',
      when: () => !F.l_ruth && this.idx() < 3,
      act: () => {
        F.l_ruth = 1;
        this.doc('ruth11');
        this.checkpointSoon();
      },
    });
    U.add({
      id: 'copy11',
      x: R.desk11.x,
      y: R.desk11.top,
      z: R.desk11.z - 0.7,
      r: 1.9,
      label: () => (this.idx() < 1 ? 'Look over his shoulder' : 'Read his copybook'),
      when: () => !F.l_copy && this.idx() < 3,
      act: () => {
        F.l_copy = 1;
        this.doc('copy11');
        this.learn('newnames');
        this.checkpointSoon();
      },
    });
    // ---- the errand
    U.add({
      id: 'porch11',
      x: R.h11_own.at(-1, 4).x,
      y: R.h11_own.y + 1,
      z: R.h11_own.at(-1, 4).z,
      r: 2.6,
      prio: 2,
      label: 'Show Sarah',
      when: () => this.stage === 'town11' && !F.sarah11,
      act: () =>
        G.cine.play(scenes.porch(this), () => {
          F.sarah11 = 1;
          this.townGoal();
          this.checkpointSoon();
        }),
    } as any);
    U.add({
      id: 'board11',
      ...R.stack11,
      r: 2.6,
      prio: 2,
      label: 'Ask Gabriel for a board',
      when: () => this.stage === 'town11' && !F.board11,
      act: () =>
        p.use(
          'pickup',
          0.8,
          () => {
            F.board11 = 1;
            sound.play('wood', { v: 0.8 });
            G.inv.add('board11', 1);
            bus.emit('got', { item: 'board11', n: 1 });
            this.say('Gabriel', 'Take the wide one. It\u2019s cherry. I was saving it, I didn\u2019t know what for.', 3.6);
            this.townGoal();
            this.checkpointSoon();
          },
          R.stack11,
        ),
    } as any);
    U.add({
      id: 'paint11',
      ...R.paint11,
      r: 2.3,
      prio: 2,
      label: 'Ask Miss Shaw for the paint',
      when: () => this.stage === 'town11' && !F.paint11,
      act: () => {
        F.paint11 = 1;
        sound.play('pick', { v: 0.8 });
        G.inv.add('paint11', 1);
        bus.emit('got', { item: 'paint11', n: 1 });
        this.say('Miss Shaw', 'It\u2019s what we did the board with. Will you want me to write it out for you first?', 3.8);
        later(() => {
          this.say('Isaiah', 'No, ma\u2019am. Thank you. I know what it says.', 2.6);
          this.learn('shadd');
        }, 4200);
        this.townGoal();
        this.checkpointSoon();
      },
    } as any);
    U.add({
      id: 'bell11s',
      ...R.bell11s,
      r: 1.6,
      label: 'Ring the school bell',
      when: () => this.stage === 'town11' && !F.rang11,
      act: () => {
        F.rang11 = 1;
        sound.play('bell', { x: SCHOOL11.x, y: 8, z: SCHOOL11.z, v: 1, r: 1.35, ref: 30 });
        later(() => this.stage === 'town11' && this.say('Isaiah', 'I never heard one go before and stayed where I was.', 3), 1600);
      },
    });
    for (const t of TALK)
      U.add({
        id: 'tk11_' + t.n,
        x: 0,
        y: 1.2,
        z: 0,
        r: 2.1,
        label: t.label,
        when: () => {
          const w = this.who11[t.n],
            u = U.list.find((q) => q.id === 'tk11_' + t.n);
          if (w && u) ((u.x = w.pos.x), (u.y = w.pos.y + 1.1), (u.z = w.pos.z));
          return (this.stage === 'town11' || this.stage === 'sign11') && !!w && G.mode === 'play' && (this.rows[t.n] || 0) < t.says.length;
        },
        act: () => {
          const k = (this.rows[t.n] = (this.rows[t.n] || 0) + 1);
          this.say(t.who, t.says[k - 1], 1.8 + t.says[k - 1].length * 0.045);
          if (t.n === 'hiram' && k === 1) this.learn('chatham');
        },
      });
    // ---- the sign
    U.add({
      id: 'letter11s',
      x: R.trestle11.x,
      y: R.trestle11.y,
      z: R.trestle11.z + 0.6,
      r: 2.4,
      prio: 2,
      hold: 1.5,
      label: () => ['Letter the sign', 'Letter the rest of his name', 'Letter the next line', 'Finish it'][Math.min(3, F.sg11 || 0)],
      when: () => this.stage === 'sign11' && (F.sg11 || 0) < 4,
      act: () => {
        F.sg11 = Math.floor(F.sg11 || 0) + 1;
        this.lettered(F.sg11);
        const t = ['', 'F, R, double E.', 'You went over the line, Daddy. You can fix it.', 'What\u2019s the S for? Oh. That\u2019s me.', 'It\u2019s straight.'][F.sg11];
        this.say(F.sg11 === 1 || F.sg11 === 4 ? 'Isaiah' : 'Samuel', t, 2.4);
        this.signGoal();
      },
      tick: () => {
        this.lettered((F.sg11 || 0) + 0.5);
        sound.play('cloth', { v: 0.25, r: 1.7, gap: 0.5 });
      },
    } as any);
    U.add({
      id: 'hang11',
      x: R.trestle11.x,
      y: R.trestle11.y,
      z: R.trestle11.z + 0.6,
      r: 2.4,
      prio: 2.2,
      label: 'Hang it up',
      when: () => this.stage === 'sign11' && (F.sg11 || 0) >= 4 && G.mode === 'play',
      act: () => G.cine.play(scenes.sign(this), () => this.to('table11')),
    } as any);
    this.triggers(at);
    this.people(at);
  }
  private forgeGoal() {
    const R = G.world.ref,
      s = this.flags.sh11 || 0;
    if (this.stage !== 'shop11') return;
    if (s === 0) this.goal(this.heat < 0.55 ? 'Get the iron hot. Work the bellows.' : 'It is the right colour. Take it to the anvil.', this.heat < 0.55 ? R.bell11 : R.fire11);
    if (s === 1) this.goal('Draw it out, while it is hot.', R.anvil11);
    if (s === 2) this.goal('Quench it in the barrel.', R.tub11);
  }
  private townGoal() {
    const F = this.flags,
      R = G.world.ref;
    if (this.stage !== 'town11') return;
    if (!F.sarah11) return this.goal('Show Sarah what he gave you.', R.h11_own.at(-1, 4.4));
    if (!F.board11 && !F.paint11) return this.goal('A sign wants a board from the mill and paint from the school.', { x: MILL11.x + 3, z: MILL11.z - 2 });
    if (!F.board11) return this.goal('Get a board from Gabriel, down at the mill.', { x: MILL11.x - 4.6, z: MILL11.z - 2 });
    if (!F.paint11) return this.goal('Get the paint from Miss Shaw, up at the school.', { x: SCHOOL11.x, z: SCHOOL11.z + SCHOOL11.hz + 1 });
    this.goal('Take them back to the shop.', { x: SHOP11.x + 4, z: SHOP11.z + 6 });
  }
  private signGoal() {
    this.goal((this.flags.sg11 || 0) < 4 ? 'Letter the sign.' : 'Hang it up.', G.world.ref.trestle11);
  }
  // ---------------------------------------------------------------- where everybody is
  protected people(at: Stage) {
    const R = G.world.ref,
      n = ORDER11.indexOf(at);
    if (n > 2) return;
    const P = (c: string, x: number, z: number, yaw: number, clip = 'stand') => put(this.need(c, x, z), x, z, yaw, clip);
    const q = (h: any, u: number, v: number) => h.at(u, v);
    if (n < 2) {
      this.desk11();
      this.porch11();
    }
    const i = q(R.h11_ida, 1.4, 6.6),
      r = q(R.h11_ruby, 6.2, 1.6),
      t = q(R.h11_tully, -1.6, 6.8);
    P('ida', i.x, i.z, 0.4);
    P('ruby', r.x, r.z, yawOf(1, 0.2));
    P('june', r.x - 1.6, r.z - 1.4, 0.6, 'stand_k');
    P('gabriel', MILL11.x - 4.8, MILL11.z + 1.4, Math.PI - 0.4);
    P('amelia', SCHOOL11.x + 0.7, SCHOOL11.z - SCHOOL11.hz + 1.7, 0.2);
    P('theo', SCHOOL11.x - 2.4, SCHOOL11.z + SCHOOL11.hz + 3.6, 0.4, 'stand_k');
    if (n >= 1) P('hiram', t.x, t.z, 0.2);
    if (n === 2) {
      const s = this.need('samuel', R.trestle11.x + 1.2, R.trestle11.z + 1.2);
      put(s, R.trestle11.x + 1.5, R.trestle11.z + 1.2, Math.PI + 0.4, 'stand_k');
      this.drop('dovie');
      this.drop('tobias');
      const o = q(R.h11_own, 0.6, 4.2);
      P('sarah', o.x, o.z, 0.5);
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
    t('mill11', ['town11'], () => dist2(P.x, P.z, MILL11.x, MILL11.z) < 13, () => this.say('Gabriel', 'Mind the blade! It doesn\u2019t know who you are!', 2.2));
    t('school11', ['town11'], () => dist2(P.x, P.z, SCHOOL11.x, SCHOOL11.z + 6) < 8, () => this.say('Miss Shaw', 'Come in, Mr. Freeman. Wipe your feet.', 2.4));
    t(
      'back11',
      ['town11'],
      () => !!F.sarah11 && !!F.board11 && !!F.paint11 && dist2(P.x, P.z, SHOP11.x + 4, SHOP11.z + 5) < 6.5,
      () => {
        bus.emit('fade', { to: 0, d: 0.9 });
        later(() => {
          if (this.stage !== 'town11') return;
          this.to('sign11');
          bus.emit('fade', { to: 1, d: 1.6 });
        }, 1300);
      },
    );
  }
  protected enter(s: Stage, loaded: boolean) {
    const F = this.flags,
      p = G.player,
      R = G.world.ref;
    G.mercy = 1;
    G.sense.echoes = [];
    p.hp = 100;
    if (s === 'shop11') {
      p.disarm = false;
      if (!loaded) p.equip('hammer');
      this.heat = F.sh11 ? 0.8 : 0.2;
      if (F.sh11 === 3) F.sh11 = 2;
      this.bar.visible = true;
      this.forgeGoal();
      if (!F.sh11) later(() => this.stage === 'shop11' && this.say('Isaiah', 'One share for Mr. Tully.', 1.6), 900);
    }
    if (s === 'town11') {
      this.hour11('gold');
      p.disarm = true;
      this.bar.visible = false;
      if (!loaded) this.people('town11');
      this.townGoal();
    }
    if (s === 'sign11') {
      this.hour11('dusk');
      p.disarm = true;
      for (const i of ['board11', 'paint11']) if (G.inv.has(i)) G.inv.take(i, 1);
      if (!loaded) {
        this.people('sign11');
        p.reset(R.trestle11.x - 0.2, R.trestle11.z + 2.4, Math.PI);
        G.cam.yaw = Math.PI;
        G.cam.snap();
      }
      this.lettered(F.sg11 || 0);
      this.signGoal();
      G.stage.fogNow();
    }
    if (s === 'table11') G.cine.play(scenes.table(this), () => this.finish());
    if (s === 'end') G.mode = 'end';
  }
  spawn(_g: string) {}
  // ---------------------------------------------------------------- moment to moment
  private iron(dt: number) {
    if (this.stage !== 'shop11' || !this.bar || G.mode !== 'play') return;
    const R = G.world.ref,
      s = this.flags.sh11 || 0,
      M = this.bar.material as T.MeshStandardMaterial,
      f = R.fire11;
    if (s >= 3) return;
    if (s === 0) {
      this.bar.position.set(f.x - 0.25, f.y + 0.02, f.z - 0.45);
      this.heat = Math.max(0.2, this.heat - dt * 0.012);
    } else {
      this.bar.position.set(R.anvil11.x, R.anvil11.y + 0.03, R.anvil11.z);
      this.heat = Math.max(0, this.heat - dt * 0.022);
    }
    this.bar.rotation.y = 0.2;
    this.bar.visible = true;
    this.bar.scale.set(0.75 + 0.05 * Math.min(7, this.flags.bl11 || 0), 1 - 0.05 * Math.min(7, this.flags.bl11 || 0), 1);
    M.emissiveIntensity = 3.2 * this.heat * this.heat;
    M.emissive.setHSL(0.02 + 0.07 * this.heat, 1, 0.5);
    f.L.power = 12 + 22 * this.heat;
  }
  update(dt: number) {
    this.flow(dt);
    this.iron(dt);
    const R = G.world.ref;
    R.wheel11.rotation.z -= dt * 0.55;
    if (G.stage.cam.position.z > -120) for (const s of R.smoke11) if (Math.random() < dt * 1.6) G.stage.fx.dust(s.x, s.y, s.z, 2, 0.15, 0.9);
    if (this.set11 && this.set11 < 1) this.set11 = Math.min(1, this.set11 + dt / 13);
    if (this.jar11) {
      const j = R.jar11;
      j.L.power = 1.7 * this.jar11 * (0.8 + 0.2 * Math.sin(G.time * 4));
      j.live.rotation.y = 0.3 * Math.sin(G.time * 1.3 * this.jar11);
      j.live.scale.setScalar(1 + 0.05 * this.jar11 * Math.sin(G.time * 3.1));
    } else R.jar11.L.power = 0;
    if (this.starM) this.starM.rotation.y += dt * 0.6;
    this.weather(dt);
    this.score(dt);
  }
  command() {}
  protected weather(dt: number) {
    const s = G.stage,
      cp = s.cam.position,
      R = G.world.ref,
      h = s.hour as string,
      far = cp.z < ROOM11.z + 40,
      ins = s.rain.indoors(cp.x, cp.y, cp.z);
    s.rain.u.amount.value = 0;
    s.sky.u.clear.value = 1;
    const k = 1 - 0.6 * this.set11;
    s.lift = damp(s.lift, far ? 2.4 : (h === 'dusk' ? 2.5 : h === 'gold' ? 1.05 : 0.85) * k, G.mode === 'cine' ? 40 : 2, dt);
    s.fogTo.c.set(far ? 0x15100e : h === 'dusk' ? 0xa06a5c : h === 'gold' ? 0xd9c39c : 0xb9cfdc);
    if (this.set11) s.fogTo.c.lerp(new T.Color(0x2c2450), this.set11);
    s.fogTo.d = far ? 0.006 : h === 'dusk' ? 0.0045 : 0.0042;
    s.sky.u.glow.value.w = 0;
    sound.indoor = damp(sound.indoor, far ? 1 : ins ? 0.5 : 0, 3, dt);
    if (G.mode === 'title') return;
    const f = R.fire11,
      d = Math.hypot(cp.x - f.x, cp.z - f.z);
    sound.loop('rain', 'L_rain', far ? 0.12 : 0);
    sound.loop('crick', 'L_crickets', !far && h === 'dusk' ? 0.35 : 0);
    sound.loop('wind', 'L_wind', far ? 0 : 0.12);
    sound.loop('fire', 'L_fire', far ? 0.05 : clamp(1 - d / 11) * 0.7);
    sound.loop('creek', 'L_water', far ? 0 : clamp(1 - Math.abs(cp.z - 49) / 22) * 0.6);
  }
  protected mood(): Want | null {
    const s = this.stage as Stage11;
    return s === 'table11' ? 'dread' : 'sanctuary';
  }
  protected preludes(_s: Stage) {
    sound.preload(...(['sanctuary', 'sorrow', 'freedom', 'dread'] as any[]));
  }
  protected star() {}
  protected machines() {}
}
