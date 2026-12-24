import * as T from 'three';
import { G } from './ctx';
import { bus } from '../core/events';
import { smooth } from '../core/math';
/** Scenes are generator functions: `yield 1.2` waits, everything between is direction. They run on game time, so they can be skipped, paused and tested. */
export type Scene = Generator<number, void, unknown>;
export class CineRunner {
  gen: Scene | null = null;
  wait = 0;
  skipping = false;
  onEnd: (() => void) | null = null;
  cam: { a: number[]; b: number[]; t: number; d: number; ease: boolean } | null = null;
  skippable = true;
  hold = 0;
  play(g: Scene, onEnd?: () => void, skippable = true) {
    this.gen = g;
    this.wait = 0;
    this.skipping = false;
    this.onEnd = onEnd || null;
    this.skippable = skippable;
    G.mode = 'cine';
    G.cam.cine = {
      p: new T.Vector3().copy(G.stage.cam.position),
      l: new T.Vector3().copy(G.stage.cam.position).add(G.cam.fwd),
      fov: G.cam.fov,
    };
    G.player.aiming = false;
    G.input.aimToggle = false;
    bus.emit('cine', true);
    this.step(0);
  }
  /** camera move: [px,py,pz, lx,ly,lz, fov] to the same over d seconds */
  shot(a: number[], b: number[] | null = null, d = 1, ease = true) {
    this.cam = { a, b: b || a, t: 0, d, ease };
    this.apply();
  }
  private apply() {
    const s = this.cam,
      c = G.cam.cine;
    if (!s || !c) return;
    let k = Math.min(1, s.t / s.d);
    if (s.ease) k = smooth(0, 1, k);
    const f = (i: number) => s.a[i] + (s.b[i] - s.a[i]) * k;
    c.p.set(f(0), f(1), f(2));
    c.l.set(f(3), f(4), f(5));
    c.fov = f(6);
  }
  skip() {
    if (this.gen && this.skippable) this.skipping = true;
  }
  private step(dt: number) {
    this.wait -= dt;
    let n = 0;
    while (this.gen && (this.wait <= 0 || this.skipping) && n++ < 4000) {
      const r = this.gen.next();
      if (r.done) {
        this.gen = null;
        this.cam = null;
        G.cam.cine = null;
        G.mode = 'play';
        bus.emit('cine', false);
        bus.emit('sub', null);
        const f = this.onEnd;
        this.onEnd = null;
        f?.();
        return;
      }
      this.wait = r.value as number;
    }
  }
  update(dt: number) {
    if (!this.gen) return;
    if (this.cam) {
      this.cam.t += dt;
      this.apply();
    }
    this.step(dt);
  }
}
