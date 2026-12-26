import * as T from 'three';
import { G, later } from '../game/ctx';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { damp, dist2 } from '../core/math';
import { inkify } from '../render/ink';
import { settings } from '../core/settings';
/** Gideon Crowe's steel. It does not care whose leg it is, which is the only fair thing about him. */
let mat: T.Material | null = null,
  rust: T.Material | null = null;
const parts: { plate?: T.BufferGeometry; jaw?: T.BufferGeometry } = {};
function shapes() {
  if (parts.jaw) return;
  mat = inkify(new T.MeshStandardMaterial({ color: 0x8b93a3, roughness: 0.5, metalness: 0.25 }), 'prop');
  rust = inkify(new T.MeshStandardMaterial({ color: 0x7a4a30, roughness: 0.8 }), 'prop');
  // half a hoop with teeth standing in off it; the hinge line is x
  const pos: number[] = [],
    nor: number[] = [];
  const add = (g: T.BufferGeometry) => {
    const n = g.index ? g.toNonIndexed() : g;
    pos.push(...(n.attributes.position.array as any));
    nor.push(...(n.attributes.normal.array as any));
  };
  add(new T.TorusGeometry(0.3, 0.021, 5, 14, Math.PI));
  for (let k = 1; k < 8; k++) {
    const a = (k / 8) * Math.PI,
      c = new T.ConeGeometry(0.021, 0.09, 4);
    c.rotateX(-Math.PI / 2);
    c.translate(Math.cos(a) * 0.3, Math.sin(a) * 0.3, -0.045);
    add(c);
  }
  const j = new T.BufferGeometry();
  j.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  j.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  parts.jaw = j;
  parts.plate = new T.CylinderGeometry(0.1, 0.1, 0.016, 10);
}
/** the thing itself, for the ground or for his hands: k 0 is wide open, 1 is shut */
export function steel() {
  shapes();
  const g = new T.Group(),
    a = new T.Mesh(parts.jaw!, mat!),
    b = new T.Mesh(parts.jaw!, mat!),
    pl = new T.Mesh(parts.plate!, rust!),
    bar = new T.Mesh(new T.BoxGeometry(0.98, 0.022, 0.045), rust!);
  pl.position.y = 0.035;
  bar.position.y = 0.012;
  const jaws = new T.Group();
  jaws.add(a, b);
  g.add(jaws, pl, bar);
  for (const s of [-1, 1]) {
    const l = new T.Mesh(new T.BoxGeometry(0.2, 0.03, 0.075), mat!);
    l.position.set(s * 0.41, 0.045, 0);
    l.rotation.z = s * 0.16;
    g.add(l);
  }
  g.traverse((o) => (o.castShadow = true));
  const set = (k: number) => {
    // open they lie flat on either side; shut they stand up together
    a.rotation.x = (1 - k) * 1.5 + k * 0.1;
    b.rotation.set((1 - k) * 1.5 + k * 0.1, Math.PI, 0, 'YXZ');
    a.position.y = b.position.y = 0.03;
  };
  set(0);
  return { g, set, pl };
}
export class Trap {
  m = steel();
  y: number;
  k = 0;
  shut = false;
  gone = false;
  /** who it has, and for how long yet */
  has: any = null;
  t = 0;
  /** he set it and he knows where it is */
  his = true;
  private seen = 0;
  constructor(
    public id: string,
    public x: number,
    public z: number,
    yaw = 0,
  ) {
    this.y = G.world.floorAt(x, z);
    this.m.g.position.set(x, this.y + 0.01, z);
    this.m.g.rotation.y = yaw;
    G.scene.add(this.m.g);
  }
  /** close it on nothing */
  spring(quiet = false) {
    if (this.shut) return;
    this.shut = true;
    if (!quiet) this.clap(0.7);
    else sound.play('iron', { x: this.x, y: 0.2, z: this.z, v: 0.35 });
  }
  reset() {
    this.shut = false;
    this.has = null;
    this.t = 0;
  }
  private clap(v: number) {
    sound.play('irondoor', { x: this.x, y: 0.2, z: this.z, v, r: 1.7, ref: 5 });
    sound.play('clang', { x: this.x, y: 0.2, z: this.z, v, r: 1.3, ref: 5 });
    G.stage.fx.sparks(this.x, this.y + 0.25, this.z, 10, 0, 0.6, 0, 0.8);
    G.pursuit.noise(this.x, this.z, 22, 'iron', 'world');
    bus.emit('trapped', { x: this.x, z: this.z });
  }
  bite(who: any, t: number) {
    this.shut = true;
    this.has = who;
    this.t = t;
    this.clap(1);
    G.stage.fx.blood(this.x, this.y + 0.3, this.z, 0, 0, 16, !!who.dark);
    sound.play('bone', { x: this.x, y: 0.3, z: this.z, v: settings.gore ? 0.9 : 0.4 });
  }
  update(dt: number) {
    if (this.gone) return;
    this.k = damp(this.k, this.shut ? 1 : 0, this.shut ? 34 : 6, dt);
    this.m.set(this.k);
    const p = G.player;
    if (this.has) {
      this.t -= dt;
      const w = this.has;
      if (w === p) {
        // it has him by the boot: he goes nowhere till it is off
        p.pos.x = damp(p.pos.x, this.x, 18, dt);
        p.pos.z = damp(p.pos.z, this.z, 18, dt);
        p.vel.x = p.vel.z = 0;
      }
      if (this.t <= 0 || !w.alive) this.has = null;
      return;
    }
    if (this.shut || G.mode !== 'play') return;
    const d = dist2(p.pos.x, p.pos.z, this.x, this.z);
    if (d < 7 && !this.seen) {
      this.seen = 1;
      bus.emit('steel', this);
    }
    if (d < 0.36 && p.alive && Math.abs(p.pos.y - this.y) < 0.5 && !p.fin && p.act !== 'vault') {
      this.bite(p, 1.0);
      p.hit(17, this.x, this.z, { heavy: true, bleed: 0.75, through: true });
      later(() => bus.emit('snared'), 700);
      return;
    }
    for (const e of G.enemies as any[]) {
      if (!e.alive || !e.solid || e.name === 'Hound' || dist2(e.pos.x, e.pos.z, this.x, this.z) > 0.42) continue;
      // men who work for him walk round them until they are running
      if (e.name === 'Overseer' && e.speed < 1.9) continue;
      this.bite(e, 3.4);
      e.hit({ dmg: 38, part: 'legs', x: this.x, y: this.y + 0.3, z: this.z, dx: 0, dz: 0, stagger: 120, kind: 'world', heavy: false, weapon: 'trap' });
      if (e.alive) {
        e.pos.x = this.x;
        e.pos.z = this.z;
        e.kneel(3.4);
      }
      return;
    }
  }
  dispose() {
    this.gone = true;
    this.m.g.removeFromParent();
  }
}
