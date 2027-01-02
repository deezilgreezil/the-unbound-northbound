import { settings } from '../core/settings';
import * as T from 'three';
import { G } from './ctx';
import { ITEMS } from './items';
import { bus } from '../core/events';
import { sound } from '../audio/audio';
import { wrap, yawOf } from '../core/math';
import { mudHere, smear } from '../actors/cover';
export interface Use {
  id: string;
  x: number;
  y: number;
  z: number;
  r: number;
  label: string | (() => string);
  hold?: number;
  when?: () => boolean;
  act: () => void;
  tick?: (f: number, dt: number) => void;
  prio?: number;
  mark?: boolean;
}
export interface Loot {
  id: string;
  item: string;
  n: number;
  x: number;
  y: number;
  z: number;
  m: T.Object3D;
  use: Use;
  dropped?: boolean;
}
/** things within reach, and the one the player probably means */
export class Interacts {
  list: Use[] = [];
  cur: Use | null = null;
  holdT = 0;
  loot: Loot[] = [];
  taken = new Set<string>();
  private spin = 0;
  glint: T.Points;
  private gp: T.BufferAttribute;
  constructor() {
    const g = new T.BufferGeometry();
    this.gp = new T.Float32BufferAttribute(new Float32Array(120 * 3), 3) as any;
    g.setAttribute('position', this.gp);
    this.glint = new T.Points(
      g,
      new T.ShaderMaterial({
        uniforms: { t: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `uniform float t; varying float a; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; float p=fract(t*.45+position.x*3.1+position.z*1.7); a=pow(max(0.,sin(p*3.1416)),6.)*smoothstep(14.,5.,-v.z); gl_PointSize=min(60.,190./max(.6,-v.z)); }`,
        fragmentShader: `varying float a; void main(){ vec2 p=gl_PointCoord-.5; float s=max(0.,1.-abs(p.x)*26.*(abs(p.y)*3.+.12))*max(0.,1.-abs(p.y)*2.)+max(0.,1.-abs(p.y)*26.*(abs(p.x)*3.+.12))*max(0.,1.-abs(p.x)*2.); gl_FragColor=vec4(vec3(1.,.86,.6)*s*a*1.3,1.); }`,
      }),
    );
    this.glint.frustumCulled = false;
    this.glint.renderOrder = 8;
    G.scene.add(this.glint);
  }
  add(u: Use) {
    this.remove(u.id);
    this.list.push(u);
    return u;
  }
  remove(id: string) {
    const i = this.list.findIndex((u) => u.id === id);
    if (i >= 0) this.list.splice(i, 1);
  }
  clear() {
    this.list = [];
    for (const l of this.loot) l.m.removeFromParent();
    this.loot = [];
    this.cur = null;
    this.taken.clear();
  }
  /** something lying in the world to pick up */
  item(id: string, item: string, n: number, x: number, y: number | null, z: number, dropped = false) {
    if (this.taken.has(id)) return;
    const it = ITEMS[item];
    const [a, name, s] = it.model || ['guns', 'pouch', 1.5];
    const at = (G.world.at as any)[a];
    const m = new T.Mesh(at.geo[name], at.mat);
    m.castShadow = true;
    m.scale.setScalar(a === 'guns' || a === 'tools' ? Math.min(1.15, s) : s * 0.45);
    const h = y ?? G.world.floorAt(x, z);
    m.position.set(x, h + (name === 'pouch' || name === 'medicine' ? 0.07 : 0.03), z);
    if (a === 'tools' || name === 'revolver' || name === 'shotgun' || name === 'bowie' || name === 'key') {
      m.rotation.set(0, (x * 7) % 6, Math.PI / 2);
    } else m.rotation.y = (x * 5 + z) % 6;
    G.world.group.add(m);
    const l: Loot = { id, item, n, x, y: h, z, m, dropped, use: null as any };
    l.use = this.add({
      id: 'loot:' + id,
      x,
      y: h + 0.12,
      z,
      r: 1.45,
      label: () => `Take ${it.name.toLowerCase()}${l.n > 1 ? ` (${l.n})` : ''}`,
      act: () => this.pick(l),
    });
    this.loot.push(l);
  }
  pick(l: Loot) {
    const left = G.inv.add(l.item, l.n);
    if (left === l.n) {
      bus.emit('toast', 'The satchel is full.');
      sound.play('locked', { v: 0.4 });
      return;
    }
    sound.play(ITEMS[l.item].cat === 'weapon' ? 'cock' : 'pick', { v: 0.7 });
    bus.emit('got', { item: l.item, n: l.n - left });
    if (left > 0) {
      l.n = left;
      return;
    }
    this.taken.add(l.id);
    this.remove(l.use.id);
    l.m.removeFromParent();
    this.loot.splice(this.loot.indexOf(l), 1);
    bus.emit('loot', l);
  }
  /** any wet ground will do, when there is somebody to hide from */
  private mud: Use = {
    id: 'mud',
    x: 0,
    y: 0,
    z: 0,
    r: 9,
    label: () => (G.player.mud > 0.1 ? 'Hide in the mud again' : 'Hide in the mud'),
    act: () =>
      smear(
        () => (
          (G.player.mud = 1),
          G.ch.once('hint_mud2', () =>
            bus.emit(
              'tip',
              'Stay low and still in the mud and they can walk right past you. It stays on you for a while after, and dogs lose your scent. Water washes it off.',
            ),
          )
        ),
      ),
  };
  /** what Jeremiah told him: there is a link, and it can be hit. Only while he is listening, and it takes hold of him for it */
  private brk: Use = {
    id: 'break',
    x: 0,
    y: 0,
    z: 0,
    r: 9,
    prio: 9,
    label: 'Break its hold',
    act: () => G.sense.disrupt(),
  };
  /** and what comes after the link is hit: the name */
  private lib: Use = {
    id: 'liberate',
    x: 0,
    y: 0,
    z: 0,
    r: 9,
    prio: 10,
    hold: 0.75,
    label: () => (this.kin ? `Call ${this.kin.nm} back` : ''),
    act: () => G.sense.liberate(this.kin),
    tick: (k: number) => {
      const e = this.kin;
      if (!e) return;
      // nobody gets up again while they are being spoken to
      e.kneelFor = Math.max(e.kneelFor, e.actT + 0.7);
      sound.play('heart', { v: 0.5 + k * 0.5, gap: 0.3 });
    },
  } as any;
  private kin: any = null;
  private mudT = 0;
  private mudOk = false;
  private muddy(dt: number) {
    this.mudT -= dt;
    if (this.mudT > 0) return this.mudOk;
    this.mudT = 0.2;
    const p = G.player,
      near = G.enemies.some((e) => e.alive && !e.hiddenFoe && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 30);
    return (this.mudOk =
      p.act === 'none' &&
      !p.lying &&
      !p.disarm &&
      p.mud < 0.5 &&
      !p.cv &&
      G.pursuit.level < 6 &&
      (near || p.crouching) &&
      !G.boss?.active &&
      mudHere(p.pos.x, p.pos.z, p.pos.y));
  }
  update(dt: number) {
    this.spin += dt;
    this.glint.visible = !settings.immersive && G.pursuit.level < 5;
    (this.glint.material as any).uniforms.t.value = this.spin;
    const P = this.gp;
    for (let i = 0; i < 120; i++) {
      const l = this.loot[i];
      if (l) P.setXYZ(i, l.x, l.y + 0.13, l.z);
      else P.setXYZ(i, 0, -99, 0);
    }
    P.needsUpdate = true;
    const p = G.player;
    let best: Use | null = null,
      bs = 1e9;
    if (G.mode === 'play' && p.alive && p.act !== 'grab')
      for (const u of this.list) {
        const d = Math.hypot(u.x - p.pos.x, u.z - p.pos.z),
          dy = Math.abs(u.y - p.pos.y - 0.8);
        if (d > u.r || dy > 1.9) continue;
        if (u.when && !u.when()) continue;
        const a = Math.min(
          Math.abs(wrap(yawOf(u.x - p.pos.x, u.z - p.pos.z) - G.cam.yaw)),
          Math.abs(wrap(yawOf(u.x - p.pos.x, u.z - p.pos.z) - p.yaw)),
        );
        const s = d + a * 0.9 - (u.prio || 0);
        if (a > 1.9 && d > 0.7) continue;
        if (s < bs) {
          bs = s;
          best = u;
        }
      }
    if (!best && G.mode === 'play' && p.alive && this.muddy(dt)) {
      best = this.mud;
      best.x = p.pos.x + Math.sin(p.yaw) * 0.5;
      best.y = p.pos.y;
      best.z = p.pos.z + Math.cos(p.yaw) * 0.5;
    }
    if (G.mode === 'play' && p.alive && p.act !== 'grab' && G.sense?.linked().length) {
      best = this.brk;
      best.x = p.pos.x;
      best.y = p.pos.y;
      best.z = p.pos.z;
    }
    const kin = G.mode === 'play' && p.alive && p.act !== 'grab' ? G.sense?.callable() : null;
    if (kin) {
      if (kin !== this.kin) this.holdT = 0;
      this.kin = kin;
      best = this.lib;
      best.x = kin.pos.x;
      best.y = kin.pos.y;
      best.z = kin.pos.z;
    }
    if (best !== this.cur) {
      this.cur = best;
      this.holdT = 0;
    }
    if (!best) return;
    const I = G.input;
    if (best.hold) {
      if (I.down.has('interact') && !p.busy) {
        this.holdT += dt;
        best.tick?.(this.holdT / best.hold, dt);
        if (this.holdT >= best.hold) {
          this.holdT = 0;
          best.act();
        }
      } else this.holdT = Math.max(0, this.holdT - dt * 1.5);
    } else if (I.hit.has('interact') && !p.busy) best.act();
  }
  label() {
    const c = this.cur;
    return c ? (typeof c.label === 'function' ? c.label() : c.label) : '';
  }
}
