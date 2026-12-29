import * as T from 'three';
import { G, later, newStats } from './ctx';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import { damp, dist2, rnd, yawOf } from '../core/math';
import { settings } from '../core/settings';
import type { Want } from '../audio/score';
import { Chapter, type SaveState, type Stage } from './chapter1';
import { Hollow, Hound, Overseer } from '../actors/foes';
import { Enforcer } from '../actors/enforcer';
import { Npc } from '../actors/npc';
import { ITEMS, WEAPONS } from './items';
import { tangle } from '../world/bayou';
import { NAMES, place, type At, type Name, type Place } from './places';
import { LAST, pack, road } from './road';
const DOWN = 1.1;
interface Knot {
  n: Name;
  x: number;
  y: number;
  z: number;
  col: any;
  hp: number;
  own: T.Object3D[];
  pod: T.Mesh;
  light: any;
  base: number;
}
/** A place he has already come through, with nothing left in it that has to happen. The ground is the chapter's own, put back the way he left it; everything on it is this. */
export class Roam extends Chapter {
  host!: Chapter;
  p!: Place;
  roaming = true;
  private knots: Knot[] = [];
  private folk7: { n: Npc; i: number }[] = [];
  private callT = 3;
  private calling = 0;
  private refuge = 0;
  private busyT = 0;
  constructor(private hosts: () => Chapter[]) {
    super();
    bus.on('echo', (e: any) => G.ch === (this as any) && this.heardName(e));
  }
  get land() {
    return road.lands[this.n];
  }
  idx(s?: Stage) {
    return s ? (this.host as any).idx(s) : 99;
  }
  helper() {
    return false;
  }
  // ---- arriving and leaving
  /** put the ground back the way the chapter left it, and take the chapter off it */
  private lay(n: number) {
    this.n = n;
    this.p = place(n);
    const H = (this.host = this.hosts()[n - 1]) as any,
      L = this.land || (road.lands[n] = { flags: {}, taken: [], visits: 0 });
    Object.assign(L.flags, structuredClone(this.p.sure));
    if (H.flags !== L.flags) {
      if (n === 5) L.flags.freed = [1, 2, 3, 4];
      H.flags = L.flags;
    }
    this.flags = L.flags;
    this.stage = 'roam' as Stage;
    H.stage = this.p.stage;
    H.dead = new Set();
    H.reset();
    if (this.p.hour) H.hour?.(this.p.hour);
    G.use.taken = new Set(L.taken);
    // the chapter knows where everything lay. It is asked for that and nothing else
    const lay: [string, string, number, number, number | null, number][] = [],
      U = G.use as any,
      was = U.item;
    const mute = ['spawn', 'people', 'triggers', 'jobs', 'known', 'stove'];
    for (const k of mute) if (typeof H[k] === 'function' && k !== 'stove') H[k] = () => {};
    U.item = (...a: any[]) => void lay.push(a as any);
    try {
      H.build(this.p.build);
    } finally {
      delete U.item;
      if (U.item !== was) U.item = was;
      for (const k of mute) if (Object.prototype.hasOwnProperty.call(H, k)) delete H[k];
    }
    H.stage = this.p.stage;
    H.trig = [];
    H.bg = null;
    G.use.list = G.use.list.filter((u) => KEEP.has(u.id) || /^d_/.test(u.id));
    G.sense.echoes = [];
    G.player.disarm = false;
    this.ways(n);
    return lay;
  }
  /** what stood shut stands open */
  private ways(n: number) {
    const R = G.world.ref,
      W = G.world;
    const shut = n === 1 ? [R.door_q2, R.door_q4] : n === 5 ? [R.long.cells[4].door] : [];
    for (const d of W.doors) if (!shut.includes(d)) W.setDoor(d, true, true);
    if (n === 5) {
      for (const m of R.hall.mirrors) {
        m.open = true;
        m.cloth.position.y = m.y + 1.7;
      }
      for (const l of R.hall.lights) l.on = false;
    }
    if (n === 6) {
      R.hatch.set(2);
      R.under.dead(true);
    }
    if (n === 9) {
      // the lamp has stopped going round, and nobody has wound it
      R.eye9.set(false);
      R.hedge9.set(1);
    }
    if (n === 10) {
      // it is all down, and there is nobody at the winch
      R.grate10.set(1);
      R.hold10.visible = R.web10.visible = false;
    }
    if (n === 8) {
      // nobody has fed it
      R.throat.set(false);
      R.tap8.glow.on = R.tap8.eye.visible = false;
    }
    if (n === 7) {
      R.chain7.set(false);
      R.sign7.set(false);
      for (const A of R.irons7) A.iron.visible = A.pin.visible = true;
    }
    for (const b of (n === 4 && R.breach) || []) {
      // one of the doors never was rehung
      if (b.id !== 'cwest') continue;
      b.broken = true;
      b.door.g.visible = false;
    }
  }
  arrive(n: number, side: 'south' | 'north' = 'south') {
    this.settle(this.lay(n), true);
    this.land.visits++;
    // others come where the last ones were
    this.land.flags.rv_gone = [];
    const a = this.p[side](),
      q = this.near(a.x, a.z);
    const p = G.player;
    p.reset(q[0], q[1], a.yaw ?? 0);
    p.hp = Math.max(p.hp, 45);
    p.bleeding = false;
    if (n === 1) G.stage.rain.u.amount.value = 0;
    this.begin2();
    bus.emit('card', { a: this.p.name, b: this.p.sub });
    if (this.once('rv_now', () => later(() => bus.emit('tip', this.p.now), 2600))) void 0;
    this.first();
    this.checkpoint();
  }
  /** how the walk back works, told once in the whole road */
  private first() {
    if (road.lands[0]) return;
    road.lands[0] = { flags: {}, taken: [], visits: 1 };
    later(() => bus.emit('tip', 'Nothing here can undo the story. Open the map and press The whole road to go on to another place, or back to where you left off.'), 9000);
  }
  private begin2() {
    G.stage.fogNow();
    G.cine.gen = null;
    G.cam.cine = null;
    G.mode = 'play';
    this.dead.clear();
    this.pay();
    this.tell();
  }
  private near(x: number, z: number): number[] {
    return G.world.nav.nearest(x, z) || [x, z];
  }
  leave() {
    this.keep();
    (this.host as any)?.leave?.();
  }
  keep() {
    if (this.land) this.land.taken = [...new Set([...this.land.taken, ...G.use.taken])].filter((k) => !/^(rv|fg|drop)/.test(k));
  }
  wipe() {
    super.wipe();
    for (const k of this.knots) this.lift(k);
    this.knots = [];
    this.folk7 = [];
    this.calling = 0;
    if (G.sense) G.sense.echoes = [];
  }
  // ---- what is on the ground
  private settle(lay: [string, string, number, number, number | null, number][], fresh: boolean) {
    const L = this.land,
      n = this.n;
    // things missed the first time are still where they were
    const gone: typeof lay = [];
    for (const a of lay) {
      const it = ITEMS[a[1]];
      if (!it || it.quest || SKIP.has(a[0])) continue;
      if (G.use.taken.has(a[0])) gone.push(a);
      else if (it.cat === 'weapon' && G.inv.has(a[1])) continue;
      else G.use.item(...a);
    }
    // and a little has turned up since where something was before
    if (fresh) {
      const pool = gone.filter((a) => ITEMS[a[1]].cat !== 'weapon'),
        want = settings.difficulty === 'story' ? 5 : settings.difficulty === 'harrowing' ? 2 : 3;
      L.flags.rv_found = [];
      for (let i = 0; i < want && pool.length; i++) {
        const a = pool.splice((rnd.next() * pool.length) | 0, 1)[0];
        L.flags.rv_found.push([`fg${L.visits}_${i}`, a[1], Math.max(1, Math.round(a[2] * 0.6)), a[3], a[4], a[5]]);
      }
      L.flags.rv_seed = 1 + ((rnd.next() * 1e6) | 0);
    }
    for (const a of L.flags.rv_found || []) (G.use.item as any)(...a);
    this.papers();
    this.names();
    this.people2();
    this.roads();
    if (n === 1) this.bench('anvil', G.world.ref.anvil);
    if (n === 2) this.bench('stove', G.world.ref.anvil);
    if (n === 4) this.bench('forge', G.world.ref.anvil4);
    if (n === 5) this.bench('forge', G.world.ref.bench5);
    if (n === 7) this.grave();
    if (n === 8) this.bench('forge', G.world.ref.forge8);
    if (n === 9) this.bench('fire', { x: G.world.ref.parlor9.x + 5.7, y: 8, z: G.world.ref.parlor9.z });
    this.wild();
  }
  private bench(w: string, o: any) {
    G.use.add({ id: 'rv_bench', x: o.x, y: o.y ?? 1, z: o.z, r: 1.8, label: `Use the ${w}`, act: () => bus.emit('open', 'forge') });
  }
  private papers() {
    for (const q of this.p.papers()) {
      if (G.inv.s.docs.includes(q.id)) continue;
      G.use.add({
        id: 'rv_doc_' + q.id,
        ...q.at,
        r: 1.9,
        prio: 0.2,
        label: q.label,
        when: () => !G.inv.s.docs.includes(q.id),
        act: () => {
          this.doc(q.id);
          if (q.learn) this.learn(q.learn);
          this.tell();
          this.soon();
        },
      });
    }
  }
  private names() {
    for (const q of this.p.names) {
      if (road.names.includes(q.id)) continue;
      const a = q.at(),
        [x, z] = q.k === 'look' ? [a.x, a.z] : this.near(a.x, a.z),
        y = G.world.floorAt(x, z);
      if (q.k === 'look')
        G.use.add({
          id: 'rv_' + q.id,
          x,
          y: y + 0.9,
          z,
          r: 1.9,
          prio: 0.6,
          label: q.label!,
          when: () => !road.names.includes(q.id),
          act: () =>
            G.player.use(
              'interact',
              0.9,
              () => {
                sound.play('paper', { v: 0.7 });
                this.write(q);
              },
              { x, z },
            ),
        });
      else if (q.k === 'listen') {
        G.sense.echoes.push({ id: 'rv_' + q.id, x, y: y + 1.2, z, who: q.who!, t: q.t!, r: 3, when: () => !road.names.includes(q.id) });
        G.use.add({
          id: 'rv_' + q.id,
          x,
          y: y + 0.9,
          z,
          r: 2.2,
          prio: -0.4,
          label: () => (G.sense.has ? 'Somebody is here. Listen for them' : 'Stand still a moment'),
          when: () => !road.names.includes(q.id) && !G.sense.on,
          act: () => {
            if (G.sense.has) return G.sense.toggle(true);
            sound.play('heart', { v: 0.6 });
            this.say('Isaiah', 'There\u2019s somebody here. I can\u2019t make out what they want. Not yet.', 3.2);
          },
        });
      } else this.grow(q, x, y, z);
    }
  }
  private grow(n: Name, x: number, y: number, z: number) {
    const W = G.world,
      s = 0.72;
    const m = W.one('works', 'rootmass', x, y - 0.1, z, x, s),
      pod = W.one('works', 'rootpod', x, y + 0.7, z, 0, 3.1),
      claw: number[][][] = [];
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * 6.283,
        R = s * (1.4 + 0.7 * Math.abs(Math.sin(k * 2.3))),
        top = y + 1.15 + 0.4 * Math.abs(Math.cos(k * 1.7)),
        q: number[][] = [];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6,
          r1 = R * (1 - t) ** 1.6 + s * 0.62 * Math.sin(t * Math.PI) + 0.05,
          b1 = a + t * 1.5;
        q.push([x + Math.cos(b1) * r1, y - 0.15 + (top - y + 0.15) * t ** 1.3, z + Math.sin(b1) * r1]);
      }
      claw.push(q);
    }
    const fist = tangle(W, claw, 0.14);
    pod.material = (pod.material as any).clone();
    (pod.material as any).emissive = new T.Color(0.8, 0.09, 0.02);
    const light = W.lights.add(x, y + 1.5, z + 0.7, 0xff5a30, 7, 7, { flicker: 0.12, prio: 1.4 }),
      col = W.col.add({ kind: 1, x, z, r: s, y0: y - 0.5, y1: y + 2.1, sight: false, tag: 'rvroot' } as any);
    W.nav.bake(x - 2, z - 2, x + 2, z + 2);
    this.knots.push({ n, x, y, z, col, hp: n.calls ? 8 : 6, own: [m, pod, fist as any], pod, light, base: 3.1 });
  }
  private lift(k: Knot) {
    for (const o of k.own) o?.removeFromParent?.();
    (k.pod.material as any).dispose?.();
    G.world.lights.remove(k.light);
    k.col.on = false;
    k.hp = 0;
  }
  private people2() {
    this.p.folk.forEach((f, i) => {
      if (road.done < f.from) return;
      const a = f.at(),
        c = new Npc(f.cast, a.x, a.z, a.yaw || 0);
      G.npcs.push(c);
      this.folk7.push({ n: c, i });
      const key = 'rv_talk' + i;
      G.use.add({
        id: key,
        x: c.pos.x,
        y: c.pos.y + 1.4,
        z: c.pos.z,
        r: 2.2,
        prio: 0.4,
        label: `Talk to ${f.who.startsWith('A ') ? f.who.split(',')[0].replace(/^A /, 'the ') : f.who.split(' ')[0]}`,
        act: () => {
          const F = this.flags,
            k = F[key] || 0;
          c.yaw = yawOf(G.player.pos.x - c.pos.x, G.player.pos.z - c.pos.z);
          const L = f.moses && road.done >= 7 && !F[key + 'm'] ? (F[key + 'm'] = f.moses) : ((l) => l[k % l.length])(f.or?.when() ? f.or.lines : f.lines);
          if (L !== f.moses) F[key] = k + 1;
          this.say(f.who, L, 1.8 + L.length * 0.05);
          c.talk(1.4 + L.length * 0.05);
          if (f.gift && !F[key + 'g'])
            later(() => {
              if (G.inv.add(f.gift![0], f.gift![1]) === f.gift![1]) return;
              F[key + 'g'] = 1;
              bus.emit('got', { item: f.gift![0], n: f.gift![1] });
              sound.play('pick', { v: 0.7 });
            }, 1600);
          this.soon();
        },
      });
    });
  }
  private grave() {
    const x = -13,
      z = -8.4;
    G.use.add({
      id: 'rv_grave',
      x,
      y: G.world.floorAt(x, z) + 0.9,
      z,
      r: 2.6,
      label: 'Stand with Moses',
      act: () => {
        const n = road.names.length;
        G.player.use(
          'interact',
          1.4,
          () =>
            this.say(
              'Isaiah',
              n >= NAMES.length
                ? 'That\u2019s all of them, old man. Every one I could find. You can put your book down.'
                : n
                  ? `A hundred and nineteen of yours. ${n} of mine. I\u2019m still going.`
                  : 'Morning, Moses. I haven\u2019t got anything to show you yet.',
              4,
            ),
          { x: x - 0.6, z: z - 2 },
        );
      },
    });
  }
  private hop(q: At, say = '') {
    if (this.busyT > 0) return;
    if (G.pursuit.level >= 5) return this.say('Isaiah', 'Not with them at my back.', 1.4);
    this.busyT = 2.4;
    G.player.freeze = true;
    bus.emit('fade', { to: 0, d: 0.45 });
    sound.play(this.n === 2 || this.n === 7 ? 'water' : 'wood', { v: 0.8 });
    later(() => {
      const [x, z] = this.near(q.x, q.z);
      G.player.reset(x, z, q.yaw ?? 0);
      G.pursuit.reset();
      G.stage.fogNow();
      bus.emit('fade', { to: 1, d: 0.8 });
      if (say) this.say('Isaiah', say);
      this.soon();
    }, 700);
  }
  private roads() {
    const n = this.n;
    for (const h of this.p.hops?.() || []) {
      G.use.add({
        id: 'rv_hop_' + h.id,
        x: h.at.x,
        y: h.at.y ?? G.world.floorAt(h.at.x, h.at.z) + 0.9,
        z: h.at.z,
        r: 2.1,
        prio: 0.3,
        label: h.label,
        act: () => this.hop(h.to, h.say),
      });
    }
    const gate = (side: 'south' | 'north', to: number) => {
      const a = this.p[side](),
        [x, z] = this.near(a.x, a.z),
        story = road.story && (road.story.over ? (road.story.ch || 1) + 1 : road.story.ch || 1);
      const closed = to > road.done;
      G.use.add({
        id: 'rv_' + side,
        x,
        y: G.world.floorAt(x, z) + 0.9,
        z,
        r: 2.6,
        prio: -0.6,
        label: () =>
          to < 1
            ? 'Look south'
            : closed
              ? to === story && to <= LAST
                ? 'Go on with the story'
                : this.p.shut?.[0] || 'Look up the road'
              : this.p.ways?.[side] || `Go ${side} to ${place(to).name}`,
        act: () => {
          if (G.pursuit.level >= 5) return this.say('Isaiah', 'Not with them at my back.', 1.4);
          if (to < 1) return this.say('Isaiah', 'There\u2019s nothing south of here I ever want to see.', 2.6);
          if (closed) {
            if (to === story && to <= LAST) return bus.emit('travel', { back: true });
            return this.say('Isaiah', this.p.shut?.[1] || 'Not yet.', 3);
          }
          bus.emit('travel', { n: to, side: side === 'north' ? 'south' : 'north' });
        },
      });
    };
    gate('south', n - 1);
    gate('north', n + 1);
  }
  private wild() {
    const v = this.land.visits,
      easy = settings.difficulty === 'story',
      hard = settings.difficulty === 'harrowing',
      g = this.flags.rv_gone || [];
    this.p.foes.forEach((f, i) => {
      if (f.from && road.done < f.from) return;
      if (g.includes(i)) return;
      // a different few of them each time
      const roll = Math.abs(Math.sin((this.flags.rv_seed || 1) * 12.9 + i * 78.2)) * 0.999;
      if (roll < (easy ? 0.42 : hard ? 0.05 : 0.2)) return;
      const [x, z] = this.near(f.x, f.z),
        id = `rv${v}_${i}`,
        o: any = { id, x, z, ...(f.route ? { route: f.route } : {}) };
      if (dist2(x, z, G.player.pos.x, G.player.pos.z) < 13 && v) return;
      const e =
        f.k === 'o' || f.k === 'k'
          ? new Overseer(o)
          : f.k === 's'
            ? new Overseer({ ...o, club: true })
            : f.k === 'e'
              ? new Enforcer({ ...o, collar: 2 })
              : new Hollow({ ...o, dormant: f.k === 'd', armored: f.k === 'a' });
      G.enemies.push(e);
      if (f.k === 'k') {
        const d = new Hound({ id: id + 'd', x: x + 1, z: z + 1 });
        d.handler = e as any;
        G.enemies.push(d);
      }
    });
  }
  // ---- names
  private heardName(e: any) {
    const q = NAMES.find((n) => 'rv_' + n.id === e.id);
    if (!q) return;
    this.say(e.who, e.t, 2 + e.t.length * 0.052);
    this.gather2(() => this.write(q), 2600 + e.t.length * 50);
  }
  /** wait for a quiet moment to put something in front of him */
  private gather2(f: () => void, ms: number) {
    later(() => {
      if (G.mode !== 'play' || G.pursuit.level >= 5) return this.gather2(f, 900);
      f();
    }, ms);
  }
  private write(q: Name) {
    if (road.names.includes(q.id)) return;
    road.names.push(q.id);
    const n = road.names.length;
    G.sense.toggle(false);
    bus.emit('page', { t: q.name, by: q.by, b: q.b });
    sound.play('bell', { v: 0.14, r: 0.5 });
    later(() => {
      bus.emit('toast', `Name set down: ${n} of ${NAMES.length}`);
      this.tell();
      this.pay();
      this.soon();
    }, 400);
  }
  /** what the names he carries have come to */
  private pay() {
    const n = road.names.length;
    const I = G.inv.s;
    if (n >= 7 && !I.up.includes('n7')) {
      I.up.push('n7');
      I.size += 2;
      bus.emit('inv');
      bus.emit('tip', 'Seven names. He sews the pages into the lining of the satchel, and finds room there for two more pockets.');
    }
    if (n >= 14 && !I.up.includes('n14')) {
      I.up.push('n14');
      bus.emit('tip', 'Fourteen names. He has cut a mark in the haft for each, and it sits better in the hand. The hammer hits harder.');
    }
    if (n >= NAMES.length && !I.up.includes('n21')) {
      I.up.push('n21');
      bus.emit('tip', 'Every name on the road, set down. The Root has a harder time getting a word in. Listening costs him half what it did.');
    }
  }
  knot(p: { x: number; z: number }): any {
    return this.knots.find((k) => k.hp > 0 && dist2(k.x, k.z, p.x, p.z) < 2.2 && (!k.n.calls || G.inv.up('resist'))) || null;
  }
  protected struck(h: any) {
    const k = this.knots.find((q) => q.col === h.col);
    if (!k || k.hp <= 0) return;
    if (k.n.calls && !G.inv.up('resist')) return;
    k.hp -= h.heavy ? 2 : 1;
    G.stage.fx.blood(k.x, k.y + 0.9, k.z, 0, 0, 14, true);
    sound.play('splat', { x: k.x, y: k.y + 1, z: k.z, v: 1, r: 0.9 });
    k.pod.scale.multiplyScalar(1.05);
    if (k.hp > 0) return;
    this.calling = 0;
    this.lift(k);
    G.world.nav.bake(k.x - 2, k.z - 2, k.x + 2, k.z + 2);
    G.stage.fx.blood(k.x, k.y + 0.8, k.z, 0, 0, 46, true);
    G.stage.fx.embers(k.x, k.y + 0.8, k.z, 0.6, 24);
    G.cam.shake(0.6);
    sound.play('hollow_scream', { x: k.x, y: 1, z: k.z, v: 1, r: 0.6 });
    // whatever it was feeding gets up
    const c = settings.difficulty === 'story' ? 1 : 2;
    for (let i = 0; i < c; i++) {
      const a = rnd.range(0, 6.28),
        [x, z] = this.near(k.x + Math.sin(a) * 5, k.z + Math.cos(a) * 5),
        e = new Hollow({ id: `rvk${k.n.id}${i}${this.land.visits}`, x, z, dormant: true }) as any;
      G.enemies.push(e);
      later(() => e.wake?.(), 500 + i * 600);
    }
    this.gather2(() => {
      G.player.use('pickup', 0.8, () => this.write(k.n), { x: k.x, z: k.z }) || this.write(k.n);
    }, 2600);
  }
  /** the strong ones use what they have of him */
  private call(dt: number) {
    const p = G.player,
      k = this.knots.find((q) => q.hp > 0 && q.n.calls && dist2(q.x, q.z, p.pos.x, p.pos.z) < 7 && Math.abs(q.y - p.pos.y) < 3);
    if (!k) {
      this.calling = 0;
      this.callT = Math.min(this.callT, 1.2);
      return;
    }
    if (!G.inv.up('resist')) {
      if (dist2(k.x, k.z, p.pos.x, p.pos.z) < 4.6 && G.sense.grip <= 0 && this.refuge < G.time) {
        this.refuge = G.time + 5;
        const a = yawOf(p.pos.x - k.x, p.pos.z - k.z);
        G.sense.take(1.7, { x: k.x + Math.sin(a) * 9, z: k.z + Math.cos(a) * 9 });
        this.say('Isaiah', 'It\u2019s got Samuel\u2019s voice. I can\u2019t stand near it. Not yet.', 3);
      }
      return;
    }
    if (this.calling > 0) {
      this.calling -= dt;
      if (this.calling <= 0) {
        if (!p.guard && !p.fin) {
          G.sense.take(1.9, { x: k.x, z: k.z });
          p.stam = Math.max(0, p.stam - 25);
        } else bus.emit('toast', 'He stands fast');
        this.callT = rnd.range(5, 7);
      }
      return;
    }
    this.callT -= dt;
    if (this.callT < 0) {
      this.calling = 1.7;
      sound.play('choir', { v: 0.8, r: 0.6 });
      const q = CALLS[(rnd.next() * CALLS.length) | 0];
      this.say(q[0], q[1], 1.9);
      this.once('rv_call', () =>
        bus.emit('tip', G.input.device === 'touch' ? 'It is calling him with voices he knows. Hold Guard until it stops, then go on with the hammer.' : `It is calling him with voices he knows. Hold [${G.input.label('aim')}] until it stops, then go on with the hammer.`),
      );
    }
  }
  // ---- while he is here
  tell() {
    const g = this.p.names.filter((q) => road.names.includes(q.id)).length,
      k = this.p.papers().filter((q) => !G.inv.s.docs.includes(q.id)).length,
      left = this.p.names.length - g;
    const w = (n: number, t: string) => (n ? `${n} ${t}${n > 1 ? 's' : ''}` : ''),
      l = [w(left, 'name'), w(k, 'paper')].filter(Boolean).join(' and ');
    this.goal(`${this.p.name}. ${l ? `${l} still here` : 'Every name here is set down'}`);
    this.point();
  }
  /** the nearest of what he could take up now */
  private point() {
    const p = G.player.pos;
    let b: any = null,
      d = 1e9;
    for (const q of this.p.names) {
      if (road.names.includes(q.id)) continue;
      if (q.k === 'listen' && !G.sense.has) continue;
      if (q.calls && !G.inv.up('resist')) continue;
      const a = q.at();
      const over = !!q.far !== this.across(p.z);
      const t = over ? this.p.hops!().find((h) => (this.across(h.at.z) === this.across(p.z)))!.at : a,
        w = dist2(t.x, t.z, p.x, p.z) + (over ? 60 : 0);
      if (w < d) {
        d = w;
        b = { x: t.x, z: t.z };
      }
    }
    if (!b && this.across(p.z)) {
      const h = this.p.hops!().find((q) => this.across(q.at.z));
      if (h) b = { x: h.at.x, z: h.at.z };
    }
    this.mk = b;
  }
  private across(z: number) {
    return this.n === 2 ? z < -90 : this.n === 6 ? z < -100 : this.n === 7 ? z < -70 : this.n === 8 ? z > 60 : false;
  }
  private pointT = 0;
  protected mood(): Want | null {
    return this.refugeNear() ? 'sanctuary' : (this.p.mood as Want);
  }
  private refugeNear() {
    const p = G.player.pos;
    return this.folk7.some((f) => dist2(f.n.pos.x, f.n.pos.z, p.x, p.z) < 8);
  }
  private soonT = 0;
  private soon() {
    this.soonT = 1.5;
  }
  protected tidy() {
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      if (e.alive) continue;
      const m = /^rv\d+_(\d+)$/.exec(e.id);
      if (m) {
        const g = (this.flags.rv_gone ||= []);
        if (!g.includes(+m[1])) g.push(+m[1]);
      }
      if (e.deadT > 45 && dist2(e.pos.x, e.pos.z, G.player.pos.x, G.player.pos.z) > 25) {
        e.dispose();
        G.enemies.splice(i, 1);
      }
    }
  }
  update(dt: number) {
    this.flow(dt);
    const H = this.host as any;
    this.busyT -= dt;
    if (this.busyT > 0 && this.busyT < 0.9) G.player.freeze = false;
    if (G.mode === 'play') {
      this.tidy();
      this.call(dt);
      this.pointT -= dt;
      if (this.pointT < 0) {
        this.pointT = 2;
        this.point();
      }
      if (this.soonT > 0 && (this.soonT -= dt) <= 0) {
        if (G.pursuit.level < 5) this.checkpoint();
        else this.soonT = 2;
      }
    }
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 2.6);
    for (const k of this.knots) if (k.hp > 0) (k.pod.material as any).emissiveIntensity = 0.7 + (this.calling > 0 ? 2.4 : 1.1) * pulse;
    if (this.n < 5) H.machines?.(dt);
    H.weather(dt);
    if (this.n === 1) {
      const u = G.stage.sky.u.clear;
      u.value = damp(u.value, 0.9, 0.5, dt);
      G.stage.rain.u.amount.value = damp(G.stage.rain.u.amount.value, 0, 0.6, dt);
      sound.loop('rain', 'L_rain', 0);
    }
    this.score(dt);
  }
  command() {}
  // ---- keeping it
  snapshot(): SaveState {
    this.keep();
    const s = super.snapshot();
    s.ch = this.n;
    s.roam = 1;
    s.place = this.p.name;
    s.flags = {};
    s.taken = [...G.use.taken];
    s.road = pack();
    return s;
  }
  load(s: SaveState) {
    G.stats = { ...newStats(), ...s.stats };
    G.inv.load(s.inv);
    const lay = this.lay(s.ch!);
    G.use.taken = new Set([...s.taken, ...this.land.taken]);
    const p = G.player;
    p.hp = s.p.hp;
    p.stam = s.p.stam;
    p.bleeding = s.p.bleeding;
    p.reset(s.p.x, s.p.z, s.p.yaw);
    p.setLamp(s.p.lamp);
    this.settle(lay, false);
    this.begin2();
    this.last = s;
    bus.emit('loaded');
  }
  async retry() {
    const s = this.last;
    if (!s) return;
    const d = G.stats.deaths + 1;
    s.p.hp = Math.max(s.p.hp, 75);
    s.p.bleeding = false;
    // the names he set down stay set down, whatever became of him after
    this.reset();
    this.load(structuredClone(s));
    G.stats.deaths = d;
  }
  protected reset() {
    this.resetBase();
  }
}
/** fixtures of a chapter that go on working after it */
const KEEP = new Set(['bell', 'well']);
/** things that belonged to the story and would only confuse the ground */
const SKIP = new Set(['c_gear', 'o_key', 'w_salve0']);
const CALLS: [string, string][] = [
  ['Samuel', 'Papa, it\u2019s cold. Put your hand down here.'],
  ['Moses', 'Rest a while, son. Nobody would blame you.'],
  ['Samuel', 'I counted for you. I got to the end. Papa?'],
  ['Sarah', 'Isaiah. Stop now. Let it be finished.'],
];
void DOWN;
void WEAPONS;
