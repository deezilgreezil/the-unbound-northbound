import * as T from 'three';
import { G, later } from './ctx';
import { bus } from '../core/events';
import { clamp, damp } from '../core/math';
import { settings } from '../core/settings';
import { sound } from '../audio/audio';
import type { Src } from '../render/lights';
/** Work at the anvil. A piece is described once, here, and the forge does the rest: heat, hammer, water. To make something new, add it to WORKS and start it. */
export interface Work {
  name: string;
  /** good blows it takes */
  need: number;
  /** the bar as it comes from the fire, and what it is to become: length, width, height, and how far the end is drawn out */
  from: [number, number, number, number];
  to: [number, number, number, number];
}
export const WORKS = {
  punch: { name: 'Drift punch', need: 4, from: [0.3, 0.036, 0.036, 0], to: [0.36, 0.03, 0.03, 0.8] },
  pin: { name: 'Linch pin', need: 3, from: [0.24, 0.034, 0.034, 0], to: [0.28, 0.026, 0.026, 0.35] },
  star: { name: 'Iron star', need: 3, from: [0.2, 0.036, 0.036, 0], to: [0.13, 0.12, 0.016, 0] },
} satisfies Record<string, Work>;
export type WorkId = keyof typeof WORKS;
type Phase = 'strike' | 'heat' | 'dip' | 'over';
/** black, red, orange, straw */
const RAMP: [number, number, number, number][] = [
  [0, 0.05, 0.045, 0.05],
  [0.22, 0.42, 0.03, 0.01],
  [0.45, 1.5, 0.22, 0.03],
  [0.75, 2.9, 0.95, 0.12],
  [1, 4.2, 2.5, 0.7],
];
export function heatColor(h: number, out = new T.Color()) {
  for (let i = 1; i < RAMP.length; i++)
    if (h <= RAMP[i][0] || i === RAMP.length - 1) {
      const a = RAMP[i - 1],
        b = RAMP[i],
        k = clamp((h - a[0]) / (b[0] - a[0]));
      return out.setRGB(a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k);
    }
  return out;
}
const VIEWS = [
  { yaw: 0.66, pitch: -0.3, dist: 1.95 },
  { yaw: 2.5, pitch: -0.2, dist: 2.0 },
  { yaw: -0.95, pitch: -0.34, dist: 1.8 },
];
export class Forging {
  /** where the hammer is in its swing: 1 is the moment */
  t = 0;
  n = 0;
  hits = 0;
  per = 1.25;
  need: number;
  heat = 1;
  phase: Phase = 'strike';
  /** where the next blow is wanted along the bar, and where the hammer is, -1 to 1 */
  mark = 0;
  aim = 0;
  last = '';
  lastT = 0;
  work: Work;
  private bar: T.Mesh;
  private light: Src;
  private col = new T.Color();
  private clock = 0;
  private pump = 0;
  private home = { x: 0, z: 0, yaw: 0 };
  private R = G.world.ref;
  constructor(
    id: WorkId,
    public done: () => void,
  ) {
    this.work = WORKS[id];
    this.need = this.work.need;
    const R = this.R,
      g = new T.BoxGeometry(1, 1, 1, 14, 1, 1);
    g.setAttribute('base', g.attributes.position.clone());
    this.bar = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xffffff }));
    this.bar.position.set(R.anvil.x + 0.02, R.anvil.y + 0.035, R.anvil.z);
    this.bar.rotation.y = 0.24;
    this.bar.renderOrder = 1;
    this.bar.name = 'work';
    G.scene.add(this.bar);
    this.light = G.world.lights.add(R.anvil.x, R.anvil.y + 0.22, R.anvil.z, 0xff8a38, 7, 4.5, { flicker: 0.06, prio: 2 });
    this.home = { x: R.anvil.x + 0.2, z: R.anvil.z - 0.72, yaw: 0 };
    this.shape();
    this.stand();
  }
  get label() {
    return this.phase === 'heat' ? 'Bellows' : this.phase === 'dip' ? 'Quench' : 'Strike';
  }
  get tip() {
    if (this.phase === 'heat') return 'Going cold. Hold to work the bellows';
    if (this.phase === 'dip') return 'Into the water with it';
    if (G.time - this.lastT < 0.9 && this.last) return this.last;
    return this.mark && !this.touch ? 'Bring the hammer over the mark' : 'Strike as the ring closes';
  }
  /** on a phone the thumb that would move the hammer is the one that strikes */
  private get touch() {
    return G.input.device === 'touch';
  }
  get good() {
    return this.phase === 'strike' && Math.abs(this.t - 1) < 0.17;
  }
  private stand() {
    const p = G.player;
    p.freeze = false;
    p.act = 'cine';
    p.pos.x = this.home.x;
    p.pos.z = this.home.z;
    p.yaw = this.home.yaw;
    p.vel.set(0, 0, 0);
    p.ch.an.set('both', 'forge', { loop: true, t: 0.4, rate: 0 });
    this.look();
  }
  /** the picture moves round the work as the work gets on */
  private look() {
    const R = this.R,
      v = VIEWS[Math.min(2, Math.floor((this.hits / this.need) * 2.99))],
      q = this.phase === 'heat' && R.forge ? { yaw: -0.75, pitch: -0.16, dist: 2.3, x: R.forge.x - 0.1, z: R.forge.z - 0.95, low: 0.15 } : { ...v, x: R.anvil.x + 0.08, z: R.anvil.z - 0.25, low: 0.28 };
    if (settings.first) return;
    G.cam.hold = q;
  }
  /** the bar as far along as it is */
  private shape() {
    const k = clamp(this.hits / this.need),
      a = this.work.from,
      b = this.work.to,
      m = (i: number) => a[i] + (b[i] - a[i]) * k,
      L = m(0),
      W = m(1),
      H = m(2),
      taper = m(3),
      P = this.bar.geometry.attributes.position as T.BufferAttribute,
      B = this.bar.geometry.attributes.base as T.BufferAttribute;
    for (let i = 0; i < P.count; i++) {
      const u = B.getX(i) + 0.5,
        // drawn out toward the end, with the flats of the blows left on it
        n = 1 - taper * clamp((u - 0.35) / 0.65) + 0.05 * k * Math.sin(u * 23);
      P.setXYZ(i, (u - 0.5) * L, B.getY(i) * H * n, B.getZ(i) * W * n);
    }
    P.needsUpdate = true;
    this.bar.geometry.computeBoundingSphere();
  }
  private paint() {
    heatColor(this.heat, this.col);
    (this.bar.material as T.MeshBasicMaterial).color.copy(this.col);
    this.light.power = 7 * clamp(this.heat * 1.1 - 0.1);
  }
  private dip(f: () => void) {
    bus.emit('fade', { to: 0, d: 0.13 });
    later(() => {
      f();
      bus.emit('fade', { to: 1, d: 0.22 });
    }, 150);
  }
  /** false when he has left it */
  update(dt: number): boolean {
    const I = G.input,
      p = G.player,
      press = I.hit.has('interact') || I.hit.has('fire') || I.hit.has('melee'),
      held = I.down.has('interact') || I.down.has('fire') || I.down.has('melee');
    p.act = 'cine';
    p.vel.set(0, 0, 0);
    this.clock += dt;
    if (this.phase !== 'dip' && this.phase !== 'over' && (I.hit.has('back') || I.hit.has('dodge'))) {
      this.close();
      p.end();
      return false;
    }
    this.paint();
    if (this.phase === 'heat') this.bellows(dt, held);
    else if (this.phase === 'dip') {
      if ((press && this.clock > 0.35) || this.clock > 2.6) this.water();
    } else if (this.phase === 'strike') this.hammer(dt, press);
    return true;
  }
  private hammer(dt: number, press: boolean) {
    const I = G.input,
      p = G.player,
      R = this.R;
    this.heat = Math.max(R.forge ? 0 : 0.5, this.heat - dt * 0.042);
    this.aim = damp(this.aim, this.touch ? 0 : clamp(I.mx, -1, 1), 12, dt);
    this.t += dt / this.per;
    if (this.t > 1.28) this.t = 0;
    // gone red: a blow now would only crack it
    if (this.heat < 0.3) return this.reheat();
    if (!press) return;
    const good = this.good,
      on = Math.abs(this.aim - this.mark * 0.75) < 0.5,
      k = good ? (on ? 1 : 0.5) : 0;
    p.ch.an.set('both', 'forge', { loop: false, restart: true, rate: 1.9, fade: 30 });
    const s = Math.cos(G.cam.yaw) >= 0 ? -1 : 1,
      x = R.anvil.x + this.mark * 0.1 * s;
    later(() => {
      sound.play('anvil', { v: good ? 1 : 0.5, r: good ? (on ? 1 : 0.9) : 0.8 });
      G.stage.fx.sparks(x, R.anvil.y + 0.1, R.anvil.z, Math.round((good ? 34 : 8) * (0.4 + 0.8 * this.heat)), 0, 0.6, -0.3, good ? 1.4 : 0.8);
      if (k === 1) G.stage.fx.embers(x, R.anvil.y + 0.1, R.anvil.z, 0.1, 5);
      G.cam.shake(good ? 0.3 : 0.12);
      I.rumble(good ? 0.8 : 0.3, 0.3, 90);
      if (k === 1) {
        G.slow = 0.3;
        G.slowT = 0.07;
      }
      this.shape();
    }, 105);
    this.hits += k;
    this.last = !good ? (this.t < 1 ? 'Too soon' : 'Too late') : on ? 'True' : 'A glancing blow';
    this.lastT = G.time;
    this.heat -= 0.02;
    this.n++;
    this.t = 0;
    this.per = Math.max(0.85, this.per - 0.1);
    this.mark = this.touch || this.n < 2 ? 0 : [1, 0, -1, 1, -1, 0][this.n % 6];
    if (this.hits >= this.need - 0.01) {
      this.phase = 'over';
      later(() => {
        if (!this.bar.parent) return;
        this.phase = 'dip';
        this.clock = 0;
        bus.emit('beat', this);
      }, 620);
    } else this.look();
    bus.emit('beat', this);
  }
  private reheat() {
    const R = this.R,
      p = G.player;
    this.phase = 'heat';
    this.pump = 0;
    this.clock = 0;
    sound.play('iron', { x: R.anvil.x, y: R.anvil.y, z: R.anvil.z, v: 0.5 });
    bus.emit('beat', this);
    this.dip(() => {
      if (!this.bar.parent) return;
      p.pos.x = R.forge.x - 0.4;
      p.pos.z = R.forge.z - 1.55;
      p.yaw = 0;
      p.ch.an.set('both', 'bellows', { loop: true, rate: 0 });
      this.bar.position.set(R.forge.x + 0.05, R.forge.y + 0.05, R.forge.z - 0.1);
      this.look();
    });
  }
  private bellows(dt: number, held: boolean) {
    const R = this.R,
      p = G.player;
    if (this.clock < 0.3) return;
    this.heat = clamp(this.heat + dt * (held ? 0.42 : 0.03));
    R.forgeLight.power = 17 + this.heat * 12;
    if (held) {
      this.pump -= dt;
      if (this.pump <= 0) {
        this.pump = 0.62;
        sound.play('whoosh', { x: R.forge.x, y: 1, z: R.forge.z, v: 0.9, r: 0.5 });
        p.ch.an.set('both', 'bellows', { loop: false, restart: true, rate: 1.7, fade: 20 });
        G.stage.fx.embers(R.forge.x, R.forge.y, R.forge.z, 0.4, 12);
      }
    }
    if (this.heat >= 0.99) {
      this.phase = 'over';
      this.dip(() => {
        if (!this.bar.parent) return;
        this.phase = 'strike';
        this.t = 0;
        this.bar.position.set(R.anvil.x + 0.02, R.anvil.y + 0.035, R.anvil.z);
        this.stand();
        bus.emit('beat', this);
      });
    }
  }
  /** steam, a hiss, and the color gone out of it */
  private water() {
    const R = this.R,
      x = this.bar.position.x - 0.3,
      z = R.anvil.z - 0.1;
    this.phase = 'over';
    bus.emit('beat', null);
    sound.play('water', { v: 0.9 });
    sound.play('step_water', { x, y: 0.8, z, v: 1, r: 0.5 });
    let k = 0;
    const puff = () => {
      if (k++ > 9) return;
      this.heat = Math.max(0, this.heat - 0.13);
      this.paint();
      for (let i = 0; i < 2; i++) G.stage.fx.smoke(x + (Math.random() - 0.5) * 0.25, R.anvil.y + 0.05, z + (Math.random() - 0.5) * 0.25, { s: 0.16 + k * 0.02, a: 0.34 - k * 0.022, c: 0.5, v: 1.6, life: 1.5, soft: true });
      later(puff, 70);
    };
    puff();
    later(() => {
      this.close();
      G.player.end();
      this.done();
    }, 900);
  }
  close() {
    this.phase = 'over';
    this.bar.removeFromParent();
    this.bar.geometry.dispose();
    (this.bar.material as T.Material).dispose();
    G.world.lights.remove(this.light);
    G.cam.hold = null;
    bus.emit('beat', null);
  }
}
