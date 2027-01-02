import { shared } from '../render/materials';
import { G } from './ctx';
import { bus } from '../core/events';
import { WATER } from '../world/terrain';
import { clamp, dist2 } from '../core/math';
import { diff } from '../core/settings';
export type Alert = 'unaware' | 'suspicious' | 'investigating' | 'searching' | 'hunting' | 'engaged' | 'recovering';
export interface Track {
  x: number;
  z: number;
  t: number;
  k: number;
  blood: boolean;
  scent: boolean;
  print: boolean;
  id: number;
}
export const RANK: Record<Alert, number> = {
  unaware: 0,
  recovering: 1,
  suspicious: 2,
  investigating: 3,
  searching: 4,
  hunting: 5,
  engaged: 6,
};
/** THE PURSUIT. The player writes a trail into the world and everything hunting them reads it back: sound, sight, footprints, blood, scent, and doors left open. */
export class Pursuit {
  tracks: Track[] = [];
  private lx = 0;
  private lz = 0;
  private id = 0;
  private bt = 0;
  noises: { x: number; z: number; r: number; t: number }[] = [];
  level = 0;
  calm = 0;
  exposure = 0;
  private still = 0;
  lastSeen = { x: 0, z: 0, t: -99 };
  disturbed: { x: number; z: number; t: number; body?: boolean }[] = [];
  /** where each of them is looking, and where somebody has looked already, so that two do not turn over the same ground */
  /** what gave him away last, in words he can learn from */
  why = { t: '', at: -99 };
  tellWhy(t: string) {
    if (G.time - this.why.at > 2.5 || !this.why.t) this.why = { t, at: G.time };
  }
  /** the plainest reason he could be seen just now */
  plain() {
    const p = G.player;
    return p.lantern ? 'Saw your lamp' : p.speed > 4 ? 'Saw you running' : G.world.lights.at(p.pos.x, p.pos.y + 1, p.pos.z) > 0.45 ? 'Saw you in the light' : p.speed > 0.6 ? (p.crouching ? 'Saw you move' : 'Saw you walking') : p.crouching ? 'Saw you' : 'Saw you standing there';
  }
  sweep: { x: number; z: number; t: number; e: any }[] = [];
  reset() {
    this.tracks = [];
    this.noises = [];
    this.disturbed = [];
    this.sweep = [];
    this.why = { t: '', at: -99 };
    this.level = 0;
    this.exposure = 0;
    this.lastSeen.t = -99;
  }
  rainK = () => G.stage.rain.u.amount.value;
  /** lay down footprints, scent and blood as the player moves; rain ages them, running water breaks them */
  update(dt: number) {
    const p = G.player;
    const t = G.time;
    const inWater = p.pos.y < WATER + 0.12;
    if (!inWater && p.alive && dist2(p.pos.x, p.pos.z, this.lx, this.lz) > 0.85) {
      this.lx = p.pos.x;
      this.lz = p.pos.z;
      const s = G.world.surf(p.pos.x, p.pos.z, p.pos.y);
      const print = s === 'mud' || s === 'soil';
      this.tracks.push({ x: p.pos.x, z: p.pos.z, t, k: 1, blood: p.bleeding, scent: p.mud < 0.35, print, id: this.id++ });
      if (print)
        G.stage.fx.decals.put(
          p.pos.x + (this.id % 2 ? 0.1 : -0.1) * Math.cos(p.yaw),
          p.pos.z - (this.id % 2 ? 0.1 : -0.1) * Math.sin(p.yaw),
          0.26,
          'print',
          p.yaw,
        );
      if (this.tracks.length > 260) this.tracks.shift();
    }
    if (inWater) {
      this.lx = p.pos.x;
      this.lz = p.pos.z;
    }
    if (p.bleeding && !inWater) {
      this.bt -= dt * (0.6 + p.speed * 0.4);
      if (this.bt < 0) {
        this.bt = 1.1;
        G.stage.fx.decals.put(p.pos.x, p.pos.z, 0.07 + Math.random() * 0.07, 'blood');
      }
    }
    const life = 95 - 45 * this.rainK();
    while (this.tracks.length && t - this.tracks[0].t > life * (this.tracks[0].blood ? 1.7 : 1)) this.tracks.shift();
    this.noises = this.noises.filter((n) => t - n.t < 1);
    this.disturbed = this.disturbed.filter((d) => t - d.t < 60);
    if (this.sweep.length) this.sweep = this.sweep.filter((q) => t - q.t < 22 && q.e.alive);
    let L = 0;
    for (const e of G.enemies) if (e.alive) L = Math.max(L, RANK[e.alert]);
    if (G.boss?.active) L = 6;
    this.calm = L >= 5 ? 0 : this.calm + dt;
    this.level = L;
  }
  /** freshest trail point near (x,z) that is newer than `after`; hounds use scent, men need prints or blood */
  trail(x: number, z: number, r: number, mode: 'scent' | 'eyes', after = -1): Track | null {
    let best: Track | null = null;
    for (const q of this.tracks) {
      if (q.id <= after) continue;
      if (mode === 'eyes' && !q.print && !q.blood) continue;
      if (mode === 'scent' && !q.scent && !q.blood) continue;
      if (dist2(x, z, q.x, q.z) > r) continue;
      if (!best || q.id > best.id) best = q;
    }
    return best;
  }
  /** a sound everyone within r may hear. Rain hides soft sounds; walls halve them. */
  noise(
    x: number,
    z: number,
    r: number,
    kind: 'step' | 'hit' | 'shot' | 'iron' | 'door' | 'bell' | 'voice' | 'stone' | 'bird' = 'step',
    by: 'player' | 'world' = 'player',
  ) {
    const k =
      r *
      diff().sense *
      (kind === 'step' ? 1 - 0.32 * this.rainK() : kind === 'shot' || kind === 'bell' ? 1 : 1 - 0.18 * this.rainK());
    this.noises.push({ x, z, r: k, t: G.time });
    if (kind !== 'step' || r > 9) bus.emit('noise', { x, z, r: k });
    for (const e of G.enemies) {
      if (!e.alive) continue;
      const d = dist2(x, z, e.pos.x, e.pos.z);
      if (d > k) continue;
      let l = 1 - d / k;
      if (
        kind !== 'shot' &&
        kind !== 'bell' &&
        d > 4 &&
        !G.world.col.clear(x, 1.4 + G.world.H(x, z), z, e.pos.x, e.pos.y + 1.5, e.pos.z)
      )
        l *= 0.55;
      if (l > 0.04) e.hear(x, z, l, kind, by);
    }
  }
  disturb(x: number, z: number, body = false) {
    this.disturbed.push({ x, z, t: G.time, body });
  }
  /** how visible the player is right now, 0..1 */
  visibility() {
    const p = G.player;
    let v = 0.4 + 0.6 * clamp(G.world.lights.at(p.pos.x, p.pos.y + 1, p.pos.z) * 1.4 + (p.lantern ? 0.6 : 0));
    const cr = p.crouching;
    if (cr) v *= 0.6;
    const c = this.cover(p.pos.x, p.pos.z);
    if (c) v *= cr ? 0.18 : 0.75;
    if (p.cv && !p.aiming) v *= p.cv.low ? 0.4 : 0.5;
    if (p.mud > 0) v *= 1 - 0.5 * p.mud;
    if (p.lying) v *= 0.12;
    v *= p.speed > 4 ? 1.25 : p.speed < 0.3 ? 0.8 : 1;
    // keep quite still and low, and after a breath or two the eye goes over him
    this.still = p.speed < 0.15 && cr ? Math.min(3, this.still + G.dt) : 0;
    v *= 1 - 0.14 * clamp((this.still - 0.8) / 1.6);
    // lightning shows everybody to everybody, if he is out in it
    const fl = shared.flash.value;
    if (fl > 0.3 && !p.lying && !G.stage.rain.indoors(p.pos.x, p.pos.y + 1, p.pos.z)) v = Math.max(v, (c ? 0.35 : 0.72) * fl);
    this.exposure = clamp(v);
    return this.exposure;
  }
  cover(x: number, z: number) {
    if (G.ch && G.ch.n !== 1) return G.world.cover.some((c: any) => dist2(x, z, c.x, c.z) < c.r);
    return (
      (z < 25 && z > -17 && Math.abs(x) < 42 && G.world.H(x, z) > -0.35 && G.world.isClear(x, z, 0.3) && Math.abs(x) > 2) ||
      (z < 6 && z > -2 && G.world.H(x, z) < -0.5)
    );
  }
  alarm(x: number, z: number, r: number, tx: number, tz: number, from: any) {
    for (const e of G.enemies) if (e !== from && e.alive && dist2(x, z, e.pos.x, e.pos.z) < r) e.told(tx, tz);
    this.lastSeen = { x: tx, z: tz, t: G.time };
  }
}
