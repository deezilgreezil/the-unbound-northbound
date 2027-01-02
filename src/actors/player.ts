import { soak } from './drawn';
import * as T from 'three';
import { G, later } from '../game/ctx';
import { Character } from './character';
import { UP, spineTwist, twist } from './pose';
import { Feet } from './feet';
import { INK } from '../render/ink';
import { WEAPONS, type Weapon } from '../game/items';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { diff, saveSettings, settings } from '../core/settings';
import { clamp, damp, dampAngle, dist2, rnd, wrap, yawOf } from '../core/math';
import { WATER } from '../world/terrain';
import { along, findCover, muddy, mudHere, mudU, seekCover, shields, threat, type Spot } from './cover';
import { GAP, MOVES, COUNTER, PARRY, SLIP, pickMove, winded, type Choice, type Move } from '../game/moves';
import { choose, partner, FINS, type Anchor, type Fin } from './finish';
import { ChainLine, Glints, Trail } from '../render/strike';
import { RANK } from '../game/pursuit';
import type { Enemy, HitInfo } from './enemy';
type Act =
  | 'none'
  | 'dodge'
  | 'step'
  | 'swing'
  | 'parry'
  | 'finisher'
  | 'takedown'
  | 'vault'
  | 'hurt'
  | 'grab'
  | 'shove'
  | 'use'
  | 'dead'
  | 'down'
  | 'cine';
/** what each hammer posture becomes with empty hands */
const FOOD = ['bread', 'persimmon', 'rabbit'];
const BARE: Record<string, string> = {
  guard: 'f_stance',
  brace: 'f_guard',
  blocked: 'f_block',
  parry: 'f_slip',
  step_l: 'fs_l',
  step_r: 'fs_r',
  step_b: 'fs_b',
  step_f: 'fs_f',
};
/** how far along a chain each blow leaves him */
const CHAIN: Record<string, number> = {
  one: 1,
  rush: 1,
  answer: 1,
  two: 2,
  rise: 1,
  jab: 1,
  drive_in: 1,
  back: 1,
  cross: 2,
  body: 3,
  upper: 2,
  knee: 1,
};
/** a held breath: the world slows and the view with it */
export const slowTime = (t: number, k: number) => {
  G.slowT = Math.max(G.slowT, t);
  G.slow = k;
};
const v1 = new T.Vector3(),
  v2 = new T.Vector3();
/** Isaiah Freeman: movement, gunplay, hammer work, wounds. */
/** For the drawn look: a smith's hammer with a head heavy enough to read as a shape. Same grip and reach as the painted one. */
function drawnHammer() {
  const part = (pts: [number, number][], d: number, bevel: number) => {
    const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
    const g = new T.ExtrudeGeometry(s, {
      depth: d,
      bevelEnabled: true,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
    });
    g.translate(0, 0, -d / 2);
    return g;
  };
  const head = part(
    [
      [-0.078, 0.146],
      [-0.07, 0.138],
      [0.07, 0.138],
      [0.078, 0.146],
      [0.078, 0.202],
      [0.07, 0.21],
      [-0.07, 0.21],
      [-0.078, 0.202],
    ],
    0.052,
    0.008,
  );
  const haft = part(
    [
      [-0.013, -0.17],
      [0.013, -0.17],
      [0.01, 0.0],
      [0.012, 0.225],
      [-0.012, 0.225],
      [-0.01, 0.0],
    ],
    0.014,
    0.005,
  );
  const m = new T.Mesh(haft, new T.MeshStandardMaterial({ color: 0x4a3526, roughness: 0.8 }));
  const h = new T.Mesh(head, new T.MeshStandardMaterial({ color: 0x474d5c, roughness: 0.6 }));
  h.castShadow = true;
  m.add(h);
  return m;
}

export class Player {
  ch: Character;
  pos = new T.Vector3();
  vel = new T.Vector3();
  yaw = Math.PI;
  speed = 0;
  hp = 100;
  stam = 100;
  bleeding = false;
  alive = true;
  aiming = false;
  crouching = false;
  /** the thing he has his back to */
  cv: Spot | null = null;
  /** something he could put his back to, from where he is */
  near4: Spot | null = null;
  /** there is somebody it would stop a ball from */
  need4 = false;
  /** and that somebody has a gun, whether or not he has seen him yet */
  gun4 = false;
  /** on his way to it, head down */
  dash: { s: Spot; t: number; stuck: number; d: number } | null = null;
  private nearT = 0;
  private awayT = 0;
  /** which way along the wall he last went, and whether the end of it is there */
  cvDir = 1;
  private peek = 0;
  private cvHome: { x: number; z: number } | null = null;
  /** how much mud is on him, 1 to 0, and whether he is lying in it now */
  mud = 0;
  lying = false;
  private stillT = 0;
  /** who the gun has settled on, and how long it goes on looking without a finger on it */
  held: any = null;
  private heldLost = 0;
  private autoT = 0;
  private flick = 0;
  act: Act = 'none';
  actT = 0;
  actDur = 1;
  private marks = 0;
  /** the swing under way, and how many have landed in a row */
  mv: Move | null = null;
  combo = 0;
  chainT = 0;
  private want: '' | 'light' | 'heavy' = '';
  private want2: '' | 'light' | 'heavy' = '';
  /** a heavy blow thrown from behind the haft: the guard stays out of it until it is let go */
  private offGuard = false;
  private wantT = 0;
  private struck = new Set<any>();
  private heldT = 0;
  private charge = 0;
  private stepClip = '';
  guard = false;
  private guardAge = 9;
  private guardGap = 9;
  counterT = 0;
  counterFoe: any = null;
  private slipAt = -9;
  /** fights pull the camera back and keep the nearest threat in frame */
  fightK = 0;
  foe: any = null;
  lastLook = 0;
  /** the one he has chosen to keep his eyes on. He faces them, steps round them, and his blows are for them */
  eye: any = null;
  private eyeLost = 0;
  private eyeFlick = 0;
  private every(): any[] {
    return G.boss?.active && G.boss.alive ? [...G.enemies, G.boss] : G.enemies;
  }
  /** who there is to choose: `dir` asks for the next one over to that side */
  private choose(dir = 0, range = 13): any {
    let b: any = null,
      bs = 1e9;
    for (const e of this.every()) {
      if (!e.alive || e.hiddenFoe || e.act === 'held' || e.beaten || (dir && e === this.eye)) continue;
      const d = dist2(e.pos.x, e.pos.z, this.pos.x, this.pos.z);
      if (d > range) continue;
      const a = wrap(yawOf(e.pos.x - this.pos.x, e.pos.z - this.pos.z) - G.cam.yaw);
      if (dir ? Math.sign(a) !== dir || Math.abs(a) > 2.2 : Math.abs(a) > 1.3) continue;
      if (!G.world.col.clear(this.pos.x, this.pos.y + 1.5, this.pos.z, e.pos.x, e.pos.y + 1.3, e.pos.z)) continue;
      const s = (dir ? Math.abs(a) * 4 : Math.abs(a) * 6) + d * 0.5 + (e.act === 'downed' || e.kneeling ? 3 : 0);
      if (s < bs) {
        bs = s;
        b = e;
      }
    }
    return b;
  }
  setEye(e: any) {
    if (this.eye === e) return;
    this.eye = e;
    this.eyeLost = this.eyeFlick = 0;
    sound.play('cloth', { v: e ? 0.3 : 0.16, r: e ? 1.2 : 0.9 });
    if (e) {
      settings.known.lock = (settings.known.lock || 0) + 1;
      if (settings.known.lock < 3) saveSettings();
    }
  }
  private eyes(dt: number) {
    const I = G.input;
    I.fight = !!(this.foe || this.eye) && !this.crouching && !this.cv && !this.near4 && this.alive;
    if (I.hit.has('lock')) this.setEye(this.eye ? null : this.choose());
    const e = this.eye;
    if (!e) return;
    const d = dist2(e.pos.x, e.pos.z, this.pos.x, this.pos.z);
    if (!e.alive || e.hiddenFoe || e.freed || e.beaten) {
      // that one is done with. If others are already on him, the nearest of them is next
      this.eye = null;
      const n = this.fin ? null : this.choose(0, 7);
      if (n && (n.isBoss || RANK[(n as Enemy).alert] >= 5)) this.setEye(n);
      return;
    }
    const seen = G.world.col.clear(this.pos.x, this.pos.y + 1.5, this.pos.z, e.pos.x, e.pos.y + 1.3, e.pos.z);
    this.eyeLost = seen && d < 15 ? 0 : this.eyeLost + dt;
    if (this.eyeLost > 2.2 || d > 22 || this.cv) return this.setEye(null);
    if (this.fin || G.mode !== 'play') return;
    // a flick of the view asks for the next one over
    this.eyeFlick = damp(this.eyeFlick, 0, 5, dt) + I.lx;
    if (Math.abs(this.eyeFlick) > 0.3) {
      const n = this.choose(-Math.sign(this.eyeFlick));
      this.eyeFlick = 0;
      if (n) {
        this.setEye(n);
        this.lastLook = -9;
      }
    }
    if (this.gun && this.aiming && this.auto) {
      this.held = this.eye;
      return;
    }
    if (this.aiming || G.time - this.lastLook < 0.45) return;
    // close to, straight ahead is behind his own back: the view stands off to one side so that both can be seen
    const q = this.eye,
      w = wrap(yawOf(q.pos.x - this.pos.x, q.pos.z - this.pos.z) - G.cam.yaw) + (G.cam.first ? 0 : (G.cam.side || 1) * clamp(0.95 / Math.max(d, 0.9), 0.1, 0.52)),
      o = Math.max(0, Math.abs(w) - 0.07) * Math.sign(w);
    G.cam.yaw = wrap(G.cam.yaw + clamp(o * 5, -5.5, 5.5) * dt);
    G.cam.pitch = damp(G.cam.pitch, d < 3 ? -0.14 : -0.07, 1.6, dt);
  }
  /** a finger put on somebody: those, or not those any more */
  point(q: { x: number; y: number; took: boolean }) {
    if (G.mode !== 'play' || !this.alive || this.fin) return;
    let b: any = null,
      bd = 1;
    for (const e of this.every()) {
      if (!e.alive || e.hiddenFoe || e.beaten) continue;
      const d = dist2(e.pos.x, e.pos.z, this.pos.x, this.pos.z);
      if (d > 14) continue;
      const a = v1.set(e.pos.x, e.pos.y + 1.1, e.pos.z).project(G.stage.cam),
        ax = ((a.x + 1) / 2) * innerWidth,
        ay = ((1 - a.y) / 2) * innerHeight,
        away = a.z > 1,
        h = v2.set(e.pos.x, e.pos.y + 1.95, e.pos.z).project(G.stage.cam),
        half = Math.abs(((1 - h.y) / 2) * innerHeight - ay);
      if (away) continue;
      const u = Math.max(Math.abs(q.x - ax) / Math.max(34, half * 0.62), Math.abs(q.y - ay) / Math.max(44, half * 1.25));
      if (u < bd) {
        bd = u;
        b = e;
      }
    }
    if (!b) return;
    q.took = true;
    this.setEye(this.eye === b ? null : b);
  }
  trail: Trail;
  glints: Glints;
  chain: ChainLine;
  private finLight: any;
  fin: {
    f: Fin;
    e: Enemy;
    a: Anchor;
    from: { x: number; z: number; yaw: number };
    vf: { x: number; z: number; yaw: number };
    i: number;
    killed: boolean;
  } | null = null;
  cool = 0;
  over: '' | 'reload' | 'heal' | 'swap' = '';
  overT = 0;
  overDur = 1;
  inv = 0;
  lantern = false;
  lampSrc: any;
  lampMesh: T.Object3D;
  models: Record<string, T.Object3D> = {};
  stow: Record<string, T.Object3D> = {};
  shown = '';
  wet = 0;
  struggle = 0;
  grabber: Enemy | null = null;
  private stepP = 0;
  private legYaw = 0;
  private yawV = 0;
  /** what the body does on top of the clips: banking, pushing off, looking about, breathing */
  private sway = { yaw: 0, sp: 0, rate: 0, acc: 0, roll: 0, push: 0, look: 0, tilt: 0, br: 0, easy: 0, spent: 0, still: true };
  private pitch = 0;
  spread = 0;
  private healId = '';
  vault: { ax: number; ay: number; az: number; bx: number; by: number; bz: number } | null = null;
  target: Enemy | null = null;
  private noRegen = 0;
  hurtK = 0;
  private corr: Record<string, [number, number]> = {};
  useAnim: { clip: string; dur: number; done?: () => void } | null = null;
  private hidden = false;
  freeze = false;
  private beatT = 0;
  walkTo: { x: number; z: number; run?: boolean } | null = null;
  warm = 0;
  flinch = 0;
  dodgeDir = 0;
  lastHurt = -99;
  hunted = 0;
  constructor() {
    this.ch = new Character('isaiah', G.scene, 1);
    this.ch.ownMats();
    for (const k in this.ch.mats)
      if (k !== 'eye') muddy(this.ch.mats[k], k === 'skin' || k === 'drawnface' || k.startsWith('hair'));
    for (const [id, w] of Object.entries(WEAPONS)) {
      if (id === 'fists') continue;
      const a = (G.world.at as any)[w.model[0]];
      const m: T.Mesh<any, any> = INK && id === 'hammer' ? drawnHammer() : new T.Mesh(a.geo[w.model[1]], a.mat);
      m.castShadow = true;
      m.visible = false;
      this.ch.hold(m, w.grip);
      this.models[id] = m;
    } // carried on the body when not in hand
    const st = (id: string, bone: string, p: number[], e: number[]) => {
      const b = this.ch.an.bones[bone];
      if (!b) return;
      const w = WEAPONS[id],
        a = (G.world.at as any)[w.model[0]];
      const m = new T.Mesh(a.geo[w.model[1]], a.mat);
      m.castShadow = true;
      m.position.set(p[0], p[1], p[2]);
      m.rotation.set(e[0], e[1], e[2]);
      b.add(m);
      m.visible = false;
      this.stow[id] = m;
    };
    st('shotgun', 'spine_003', [-0.09, -0.3, -0.115], [-Math.PI / 2 + 0.05, 0.26, 0]);
    st('hammer', 'hips', [-0.2, -0.02, 0.03], [Math.PI + 0.1, 0, 0.12]);
    this.lampMesh = G.world.one('props', 'lantern', 0, 0, 0, 0, 0.42);
    this.lampMesh.removeFromParent();
    const hb = this.ch.an.bones.hips;
    hb.add(this.lampMesh);
    this.lampMesh.position.set(0.21, -0.2, 0.05);
    this.lampMesh.visible = false;
    const g = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), G.world.mats.glow);
    g.position.y = 0.17;
    this.lampMesh.add(g);
    this.lampSrc = G.world.lights.add(0, 0, 0, 0xffab5a, 5, 10, { flicker: 0.1, prio: 3, on: false, keep: true });
    this.feet = new Feet(this.ch.an);
    this.trail = new Trail(G.scene);
    this.glints = new Glints(G.scene);
    this.chain = new ChainLine(G.scene, G.world.mats.iron);
    this.finLight = G.world.lights.add(0, 0, 0, 0xc9d4ff, 0, 13, { flicker: 0, prio: 60, on: false, keep: true });
    this.calibrate();
  }
  /** measure where each aim pose really points, then cancel the error through the spine */
  private calibrate() {
    for (const [id, clip] of [
      ['revolver', 'pistol'],
      ['shotgun', 'long_aim'],
    ]) {
      this.ch.an.set('lo', 'idle', { fade: 99 });
      this.ch.an.set('hi', clip, { fade: 99 });
      for (let i = 0; i < 12; i++) this.ch.an.update(0.2);
      this.ch.g.updateMatrixWorld(true);
      const d = v1.set(0, 0, 1).applyQuaternion(this.models[id].getWorldQuaternion(new T.Quaternion()));
      this.corr[id] = [wrap(-Math.atan2(d.x, d.z)), -Math.asin(clamp(d.y, -1, 1))];
    }
    this.ch.an.set('both', 'idle', { fade: 99 });
  }
  get weapon(): Weapon {
    return this.disarm ? WEAPONS.fists : WEAPONS[G.inv.s.equip] || WEAPONS.hammer;
  }
  /** nothing in his hands but his hands */
  get bare() {
    return this.weapon.id === 'fists';
  }
  /** the same moves have their own shape when he is not holding anything */
  private way(c: string) {
    return this.bare ? BARE[c] || c : c;
  }
  get gun() {
    return this.weapon.kind === 'gun';
  }
  get busy() {
    return this.act !== 'none';
  }
  reset(x: number, z: number, yaw: number) {
    this.pos.set(x, G.world.floorAt(x, z), z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.act = 'none';
    this.eye = null;
    this.over = '';
    this.alive = true;
    this.ch.ground = null;
    this.aiming = false;
    this.crouching = false;
    this.cv = this.near4 = this.cvHome = null;
    this.dash = null;
    this.mud = 0;
    this.lying = false;
    this.held = null;
    this.autoT = 0;
    this.hurtK = 0;
    this.grabber = null;
    this.vault = null;
    this.inv = 0;
    this.freeze = false;
    this.walkTo = null;
    this.useAnim = null;
    this.mv = null;
    this.fin = null;
    this.guard = false;
    this.want = this.want2 = '';
    this.combo = this.chainT = this.counterT = this.fightK = 0;
    this.trail.clear();
    this.chain.hide();
    G.input.aimToggle = false;
    this.ch.an.set('both', 'idle', { fade: 99 });
    G.cam.yaw = yaw;
    G.cam.pitch = -0.06;
    G.cam.snap();
    this.place();
  }
  place() {
    this.ch.g.position.copy(this.pos);
    this.ch.g.rotation.y = this.yaw;
  }
  fadeNear(arm: number) {
    const h = arm < 0.55;
    if (h !== this.hidden) {
      this.hidden = h;
      this.ch.body.visible = !h;
    }
  }
  begin(a: Act, clip: string, o: { rate?: number; fade?: number; layer?: 'both' | 'hi' | 'lo' } = {}) {
    this.act = a;
    this.actT = 0;
    this.marks = 0;
    const r = o.rate ?? 1;
    this.actDur = this.ch.an.dur(clip) / r;
    this.ch.an.set(o.layer ?? 'both', clip, { rate: r, loop: false, fade: o.fade ?? 14, restart: true });
    if (a !== 'none') this.over = this.over === 'heal' || this.over === 'reload' ? '' : this.over;
  }
  end() {
    this.act = 'none';
    this.actT = 0;
    this.useAnim = null;
    this.mv = null;
  }
  /** play a hands-busy animation then run a callback */
  use(clip: string, dur: number, done?: () => void, face?: { x: number; z: number }) {
    if (this.busy || !this.alive) return false;
    if (face) this.yaw = yawOf(face.x - this.pos.x, face.z - this.pos.z);
    this.begin('use', clip, { rate: this.ch.an.dur(clip) / dur });
    this.useAnim = { clip, dur, done };
    return true;
  }
  equip(id: string) {
    if (!id || this.disarm || (id !== 'fists' && !G.inv.has(id)) || G.inv.s.equip === id) return;
    G.inv.s.equip = id;
    this.over = 'swap';
    this.overT = 0;
    this.overDur = 0.32;
    this.cool = 0.25;
    sound.play(WEAPONS[id].kind === 'gun' ? 'cock' : 'cloth', { v: 0.5 });
    bus.emit('equip', id);
  }
  cycle(d: number) {
    // his own hands are always the last stop on the way round
    const q = [...G.inv.s.quick.filter(Boolean), 'fists'];
    const i = q.indexOf(G.inv.s.equip);
    this.equip(q[(i + d + q.length) % q.length]);
  }
  update(dt: number) {
    const I = G.input,
      W = G.world;
    if (this.freeze) {
      this.anim(dt);
      return;
    }
    const live = this.alive && G.mode === 'play';
    this.actT += dt;
    this.cool = Math.max(0, this.cool - dt);
    this.inv = Math.max(0, this.inv - dt);
    if (this.act !== 'swing') this.wantT -= dt;
    if (this.wantT <= 0 && this.act !== 'swing') this.want = this.want2 = '';
    if (this.act !== 'swing' && (this.chainT -= dt) <= 0) this.combo = 0;
    this.counterT = Math.max(0, this.counterT - dt);
    this.guardAge += dt;
    this.hurtK = damp(this.hurtK, this.hp < 30 ? 0.35 : 0, 2.2, dt);
    this.flinch = Math.max(0, this.flinch - dt * 3);
    this.noRegen -= dt;
    if (live) {
      this.controls(dt);
    }
    let mx = 0,
      my = 0;
    if (live && !this.walkTo) {
      mx = I.mx;
      my = I.my;
    }
    const cy = G.cam.yaw + G.cam.turn;
    let dx = Math.sin(cy) * my - Math.cos(cy) * mx,
      dz = Math.cos(cy) * my + Math.sin(cy) * mx;
    let mag = Math.min(1, Math.hypot(dx, dz));
    if (this.walkTo) {
      const w = this.walkTo;
      dx = w.x - this.pos.x;
      dz = w.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.15) {
        mag = 0;
        this.walkTo = null;
      } else {
        mag = w.run ? 1 : 0.5;
        dx /= d;
        dz /= d;
      }
    }
    if (mag > 0.01) {
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
    }
    if (live && G.sense.grip > 0) [dx, dz, mag] = G.sense.bend(dx, dz, mag);
    if (live) this.hide(dt, dx, dz, mag);
    else this.dash = null;
    if (this.dash) {
      const s = this.dash.s,
        tx = s.via ? s.via[0] : s.x,
        tz = s.via ? s.via[1] : s.z,
        d = Math.hypot(tx - this.pos.x, tz - this.pos.z) || 1;
      dx = (tx - this.pos.x) / d;
      dz = (tz - this.pos.z) / d;
      mag = 1;
    }
    if (this.cv) {
      // along the wall and nowhere else
      const s = this.cv,
        k = dx * -s.nz + dz * s.nx;
      mag = this.act === 'none' && !this.aiming ? Math.min(1, Math.abs(k) * mag) : 0;
      dx = -s.nz * Math.sign(k);
      dz = s.nx * Math.sign(k);
      if (mag > 0.1) {
        const d = Math.sign(k),
          q = along(s, this.pos.x + dx * 0.3, this.pos.z + dz * 0.3);
        this.cvDir = d;
        if (!q) mag = 0;
        else if (q.nx * s.nx + q.nz * s.nz < 0.995 || q.low !== s.low) this.cv = { ...q };
      }
    }
    const water = clamp((WATER - this.pos.y) / 0.6);
    const hurt = this.hp < 28 ? 0.78 : 1;
    let sprint = false;
    const canMove = this.act === 'none' || (this.act === 'hurt' && this.actT > 0.35);
    let tgt = 0;
    if (canMove && mag > 0.05) {
      sprint =
        live && I.down.has('sprint') && !this.cv && !this.aiming && !this.guard && !this.over && this.stam > 1 && mag > 0.7;
      if (sprint && this.crouching) this.crouching = false;
      const an = I.device === 'kbm' ? 1 : mag;
      tgt = this.crouching
        ? 1.35 * an
        : this.aiming
          ? 1.25 * an
          : sprint
            ? 5.8
            : an < 0.6
              ? 1.7 * clamp(an / 0.55, 0.4, 1)
              : 3.75 * clamp(an, 0.8, 1);
      if (this.cv) tgt = 1.5;
      if (this.dash) tgt = this.crouching ? 2.5 : clamp(this.dash.d * 9, 2.2, 5.9);
      tgt *= hurt * (1 - 0.5 * water);
      if (this.over) tgt = Math.min(tgt, 1.9);
      if (this.guard) tgt = Math.min(tgt, 1.5);
      // going round somebody he is facing, he does not run
      else if (this.squared && !sprint && tgt > 2.9) tgt = 2.9;
    }
    if (sprint) {
      this.stam = Math.max(0, this.stam - dt * 11);
      this.noRegen = 0.7;
    } else if (this.noRegen <= 0) this.stam = Math.min(100, this.stam + dt * (this.speed < 0.5 ? 26 : 17));
    // a man this size takes a stride to get going, and one to stop; flung the other way at a run, he plants first
    const going = Math.hypot(this.vel.x, this.vel.z);
    if (
      tgt > 3 &&
      going > 3.4 &&
      this.plantT <= -0.4 &&
      canMove &&
      this.act === 'none' &&
      (this.vel.x * dx + this.vel.z * dz) / going < -0.4
    ) {
      this.plantT = 0.15;
      G.stage.fx.dust(this.pos.x, this.pos.y, this.pos.z, 3, 0.1, 0.25);
      sound.play(W.surf(this.pos.x, this.pos.z, this.pos.y) === 'wood' ? 'step_wood' : 'step_dirt', { v: 0.7 });
    }
    this.plantT -= dt;
    if (this.plantT > 0) tgt *= 0.15;
    const k = tgt > 0 ? (this.plantT > 0 ? 16 : going < 0.8 ? 7.5 : 10) : going > 4.4 ? 8 : 12;
    this.vel.x = damp(this.vel.x, dx * tgt, k, dt);
    this.vel.z = damp(this.vel.z, dz * tgt, k, dt);
    if (!canMove) this.actionMove(dt);
    const ox = this.pos.x,
      oz = this.pos.z;
    if (this.act !== 'vault' && this.act !== 'grab' && !this.fin) {
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      const against = W.col.resolve(this.pos, 0.3, this.crouching ? 1.05 : 1.7);
      // chest deep and pushing at the edge of a dock: up he goes
      this.climbT =
        against?.tag === 'deck' && this.act === 'none' && G.mode === 'play' && Math.hypot(G.input.mx, G.input.my) > 0.4
          ? this.climbT + dt
          : 0;
      if (this.climbT > 0.22) {
        this.climbT = 0;
        this.haul();
      }
      for (const e of G.enemies)
        if (e.alive && e.solid) {
          const ex = this.pos.x - e.pos.x,
            ez = this.pos.z - e.pos.z,
            d = Math.hypot(ex, ez),
            m = 0.32 + e.radius;
          if (d < m && d > 1e-4) {
            this.pos.x += (ex / d) * (m - d) * 0.7;
            this.pos.z += (ez / d) * (m - d) * 0.7;
          }
        }
      if (G.boss?.active) G.boss.push(this.pos);
      // a shove must never carry him through a wall
      const mx = this.pos.x - ox,
        mz = this.pos.z - oz;
      if (mx * mx + mz * mz > 1e-6 && !W.col.clear(ox, this.pos.y + 0.9, oz, this.pos.x, this.pos.y + 0.9, this.pos.z, 'solid')) {
        this.pos.x = ox;
        this.pos.z = oz;
      }
      W.col.resolve(this.pos, 0.3, this.crouching ? 1.05 : 1.7);
      const f = W.col.floor(this.pos.x, this.pos.z, this.pos.y, 0.5);
      const up = f.h > this.pos.y;
      this.pos.y =
        Math.abs(f.h - this.pos.y) < 0.6
          ? damp(this.pos.y, f.h, up ? 18 : 14, dt)
          : up
            ? f.h
            : Math.max(f.h, this.pos.y - 7 * dt);
    }
    const real = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-4);
    this.speed = damp(this.speed, Math.min(real, 7), 14, dt); // facing
    let turning = false;
    if (canMove) {
      if (this.cv && !this.aiming && !G.cam.first) {
        const s = this.cv,
          mv = tgt > 0.1;
        this.yaw = dampAngle(this.yaw, mv ? yawOf(dx, dz) : yawOf(s.nx, s.nz), 12, dt);
      } else if (this.aiming || (G.cam.first && !this.walkTo)) this.yaw = dampAngle(this.yaw, cy, 20, dt);
      else if (this.guard) {
        const f = this.foe;
        this.yaw = dampAngle(this.yaw, f ? yawOf(f.pos.x - this.pos.x, f.pos.z - this.pos.z) : cy, 14, dt);
      } else if (this.squared && !sprint) {
        this.yaw = dampAngle(this.yaw, yawOf(this.eye.pos.x - this.pos.x, this.eye.pos.z - this.pos.z), 13, dt);
      } else if (tgt > 0.1) {
        // he turns the way a heavy man does: into it, round, and out of it
        const om = this.crouching ? 13 : 17,
          d = -wrap(yawOf(this.vel.x, this.vel.z) - this.yaw),
          q = (this.yawV + om * d) * dt,
          e = Math.exp(-om * dt);
        this.yaw = wrap(this.yaw - d + (d + q) * e);
        this.yawV = (this.yawV - om * q) * e;
        turning = true;
      }
    }
    if (!turning) this.yawV *= Math.exp(-14 * dt);
    this.actions(dt);
    this.eyes(dt);
    this.fight(dt);
    this.steps(dt, real, W);
    this.wounds(dt);
    this.assist(dt);
    this.anim(dt);
  }
  private controls(dt: number) {
    const I = G.input,
      H = I.hit;
    I.guardMode = !this.gun;
    const free = this.act === 'none';
    const sl = this.aiming ? 0.62 : 1;
    const slow = this.friction();
    G.cam.look(I.lx * sl * slow, I.ly * sl * slow);
    if (this.act === 'grab') {
      if (H.has('interact') || H.has('fire') || H.has('dodge') || H.has('melee')) {
        this.struggle += G.inv.has('knife') ? 0.3 : 0.17;
        I.rumble(0.3, 0.4, 60);
        sound.play('isa_effort', { v: 0.4, gap: 0.5 });
      }
      return;
    }
    const was = this.aiming;
    this.autoT = Math.max(0, this.autoT - dt);
    this.aiming =
      (I.down.has('aim') || this.autoT > 0) &&
      this.gun &&
      (free || this.act === 'hurt') &&
      this.over !== 'reload' &&
      this.over !== 'heal';
    if (this.aiming && !was) {
      sound.play('cloth', { v: 0.35 });
      this.snapAim();
    }
    if (!this.gun && I.device === 'touch') I.aimToggle = false;
    if (H.has('crouch') && free) {
      if (this.dash) this.dash = null;
      else if (this.near4) this.goCover(this.near4);
      else if (this.cv) this.leaveCover();
      else this.crouching = !this.crouching;
    }
    if (H.has('shoulder')) G.cam.side *= -1;
    if (H.has('view')) {
      // a pad has one button for it, so it goes round all three
      if (I.device === 'pad' && !settings.first && G.cam.side > 0) G.cam.side = -1;
      else {
        settings.first = !settings.first;
        G.cam.side = 1;
        saveSettings();
      }
      sound.play('cloth', { v: 0.25 });
    }
    if (H.has('lantern')) this.setLamp(!this.lantern);
    if (H.has('next')) this.cycle(1);
    if (H.has('prev')) this.cycle(-1);
    for (let i = 0; i < 4; i++) if (H.has(('slot' + (i + 1)) as any)) this.equip(G.inv.s.quick[i]);
    if (H.has('slot5')) this.equip('fists');
    if (H.has('heal')) this.startHeal();
    if (H.has('reload')) this.startReload();
    I.listens = G.sense.has;
    // a tap strikes iron where he stands. Held, he has a stone in his hand, and it goes where he is looking when he lets go
    const on = I.device === 'pad' && I.listens ? 'reload' : 'lure',
      may = free && !this.disarm && !this.walkTo && !(on === 'reload' && this.gun) && G.stones.wait <= 0;
    if (H.has(on) && may) this.stoneT = 0.001;
    else if (this.stoneT > 0) {
      const up = !I.down.has(on),
        show = this.stoneT > (I.device === 'touch' ? 0.02 : 0.24);
      if (!may) {
        this.stoneT = 0;
        G.stones.aim(false);
      } else if (up) {
        this.stoneT = 0;
        if (show || I.device === 'touch') this.toss();
        else this.lure();
      } else {
        this.stoneT += dt;
        if (show) G.stones.aim(true);
      }
    }
    // the haft comes up: a fresh press turns a blow aside, a held one only softens it
    const g =
      !this.gun &&
      I.down.has('aim') &&
      this.over !== 'heal' &&
      this.over !== 'swap' &&
      (free || (this.act === 'swing' && !this.offGuard && this.canLeave(true)));
    if (!I.down.has('aim') || free) this.offGuard = false;
    if (g && !this.guard) {
      this.guardGap = this.guardAge;
      this.guardAge = 0;
      if (this.act === 'swing') this.end();
      this.crouching = false;
      sound.play('cloth', { v: 0.35 });
    }
    this.guard = g;
    if (H.has('dodge')) {
      if (
        free ||
        (this.act === 'swing' && this.canLeave(false)) ||
        (this.act === 'step' && this.actT > 0.14) ||
        (this.act === 'dodge' && this.actT > this.actDur * 0.62) ||
        (this.act === 'parry' && this.actT > 0.1) ||
        (this.act === 'hurt' && this.actT > 0.26)
      )
        this.tryDodge();
    }
    const melee = !this.gun || H.has('melee') || H.has('heavy');
    if (I.lx || I.ly) this.lastLook = G.time;
    if (this.gun && !H.has('melee') && !H.has('heavy')) {
      if (H.has('fire') && this.auto && free) this.autoFire();
      else if (I.down.has('fire') && H.has('fire') && !this.aiming && I.device !== 'kbm' && free) {
        this.snapAim();
        this.fire();
      } else if (H.has('fire')) this.fire();
    }
    // presses are kept, not dropped: one for the next blow and one for the blow after it
    let k: '' | 'light' | 'heavy' = '';
    if (H.has('heavy') || (!this.gun && this.guard && H.has('fire'))) k = 'heavy';
    else if (H.has('melee') || (!this.gun && H.has('fire'))) k = 'light';
    if (k && melee) {
      if (this.act === 'swing' && this.want && this.mv && this.actT * this.mv.rate > this.mv.chain - 0.16) this.want2 = k;
      else this.want = k;
      this.wantT = 0.32;
    }
    // held down, a thumb keeps the hammer going
    this.heldT = !this.gun && I.down.has('fire') && !this.guard ? this.heldT + dt : 0;
    if (this.heldT > 0.26 && !this.want && (this.act === 'none' || this.act === 'swing') && (this.foe || this.act === 'swing')) {
      this.want = 'light';
      this.wantT = 0.2;
    }
    if (this.want) this.tryMelee();
  }
  /** a swing lets go once it has landed, or before it has truly begun */
  private canLeave(guard: boolean) {
    const m = this.mv;
    if (!m) return true;
    const t = this.actT * m.rate;
    return t < m.hit - (guard ? 0.12 : 0.06) || t > (m.to ?? m.hit) + 0.07;
  }
  // ---- aim assist: gentle friction near a target, and a snap when aiming begins on a pad or phone
  private near(cone: number): { e: any; dy: number; dp: number; d: number } | null {
    let best: any = null,
      bs = 1e9;
    const c = G.cam.pos;
    const list: any[] = [...G.enemies];
    if (G.boss?.active) list.push(G.boss);
    for (const e of list) {
      if (!e.alive || e.hiddenFoe) continue;
      const p = e.chest(v1);
      const dx = p.x - c.x,
        dy = p.y - c.y,
        dz = p.z - c.z,
        d = Math.hypot(dx, dy, dz);
      if (d > 26) continue;
      const a = wrap(yawOf(dx, dz) - G.cam.yaw),
        b = Math.asin(dy / d) - G.cam.pitch;
      const s = Math.hypot(a, b);
      if (s > cone) continue;
      if (!G.world.col.clear(c.x, c.y, c.z, p.x, p.y, p.z, 'shot')) continue;
      if (s + d * 0.004 < bs) {
        bs = s + d * 0.004;
        best = { e, dy: a, dp: b, d };
      }
    }
    return best;
  }
  private friction() {
    if (this.auto) return 1;
    if (!this.aiming || settings.aimAssist <= 0) return 1;
    const n = this.near(0.16);
    return n ? 1 - 0.55 * settings.aimAssist * (1 - Math.hypot(n.dy, n.dp) / 0.16) : 1;
  }
  private snapAim() {
    if (this.auto || settings.aimAssist <= 0 || G.input.device === 'kbm') return;
    const n = this.near(0.3 + 0.35 * settings.aimAssist);
    if (n) {
      G.cam.yaw = wrap(G.cam.yaw + n.dy * 0.92);
      G.cam.pitch += n.dp * 0.92;
    }
  }
  /** facing the one he has his eye on, and stepping round them */
  private get squared() {
    return !!this.eye && !this.cv && !this.crouching && !this.walkTo && !this.dash && (!this.gun || this.aiming);
  }
  get auto() {
    return settings.autoAim;
  }
  /** one press: up with it, round to him, and fire once it is on him */
  private wantShot = 0;
  private autoFire() {
    if (this.mag() <= 0 || this.over === 'reload') return this.fire();
    const was = this.aiming;
    this.autoT = 1.5;
    if (!was) {
      this.aiming = true;
      this.held = this.pick4();
      sound.play('cloth', { v: 0.35 });
    }
    this.wantShot = 0.5;
  }
  /** the one he means: close, in front, and in plain sight */
  private pick4(dir = 0): any {
    const c = G.cam.pos;
    let b: any = null,
      bs = 1e9;
    const L: any[] = G.boss?.active ? [...G.enemies, G.boss] : G.enemies;
    for (const e of L) {
      if (!e.alive || e.hiddenFoe || e.act === 'held' || (dir && e === this.held)) continue;
      const q = e.chest(v1),
        d = Math.hypot(q.x - this.pos.x, q.z - this.pos.z);
      if (d > 24) continue;
      const a = wrap(yawOf(q.x - c.x, q.z - c.z) - G.cam.yaw);
      if (Math.abs(a) > (d < 5 ? 2.2 : 1.15) || (dir && Math.sign(a) !== dir)) continue;
      if (!G.world.col.clear(this.pos.x, this.pos.y + 1.4, this.pos.z, q.x, q.y, q.z, 'shot')) continue;
      // one who has not seen him yet is only a target when he has chosen to look at him
      const calm = !e.isBoss && RANK[(e as Enemy).alert] < 4;
      if (calm && Math.abs(a) > 0.3) continue;
      const s = d * 0.55 + Math.abs(a) * 5 + (e.kneeling ? 3 : 0) + (calm ? 4 : 0) - (e.tellT > 0 ? 3 : 0);
      if (s < bs) {
        bs = s;
        b = e;
      }
    }
    return b;
  }
  private lockOn(dt: number) {
    if (!this.auto || !this.aiming || !this.gun) {
      this.held = null;
      this.flick = 0;
      return;
    }
    const I = G.input;
    // a drag across the glass asks for somebody else
    this.flick = damp(this.flick, 0, 4, dt) + I.lx;
    if (Math.abs(this.flick) > 0.2) {
      const n = this.pick4(-Math.sign(this.flick));
      this.flick = 0;
      if (n) this.held = n;
      else {
        this.held = null;
        this.heldLost = -0.7;
      }
    }
    const h = this.held;
    if (h) {
      const q = h.chest(v1),
        ok = h.alive && !h.hiddenFoe && G.world.col.clear(this.pos.x, this.pos.y + 1.45, this.pos.z, q.x, q.y, q.z, 'shot');
      this.heldLost = ok ? 0 : this.heldLost + dt;
      if (!h.alive || this.heldLost > 0.5) this.held = null;
    } else {
      this.heldLost += dt;
      if (this.heldLost > 0) this.held = this.pick4();
    }
    let off = 0;
    if (this.held) {
      const c = G.cam.pos,
        q = this.held.chest(v1);
      q.x += (this.held.vel?.x || 0) * 0.05;
      q.z += (this.held.vel?.z || 0) * 0.05;
      const dx = q.x - c.x,
        dy = q.y + 0.08 - c.y,
        dz = q.z - c.z,
        dy4 = wrap(yawOf(dx, dz) - G.cam.yaw),
        dp = Math.atan2(dy, Math.hypot(dx, dz)) - G.cam.pitch;
      off = Math.hypot(dy4, dp);
      const k = 1 - Math.exp(-(this.wantShot > 0 ? 22 : 13) * dt);
      G.cam.yaw = wrap(G.cam.yaw + dy4 * k);
      G.cam.pitch = clamp(G.cam.pitch + dp * k, -1.05, 1.12);
    }
    if (this.wantShot > 0) {
      this.wantShot -= dt;
      // no higher or lower than he can hold it, and not before it is up
      if ((off < 0.05 && this.aimW > 0.55) || this.wantShot <= 0) {
        this.wantShot = 0;
        this.autoT = 1.5;
        this.fire();
      }
    }
  }
  // ---- cover, and mud
  /** he sees it, and he is behind it */
  goCover(s: Spot) {
    const d = Math.hypot(s.x - this.pos.x, s.z - this.pos.z);
    this.near4 = null;
    settings.known.cover = (settings.known.cover || 0) + 1;
    if (settings.known.cover < 4) saveSettings();
    if (d < 0.5) return this.takeCover(s);
    if (this.cv) this.leaveCover();
    // seen, he runs for it; not seen, he keeps low and quiet
    this.crouching = G.pursuit.level < 5;
    this.guard = false;
    this.dash = { s, t: 0, stuck: 0, d };
    sound.play('cloth', { v: 0.5 });
  }
  takeCover(s: Spot) {
    this.dash = null;
    this.cv = s;
    this.near4 = null;
    this.awayT = 0;
    this.cvLow = this.crouching;
    this.crouching = s.low;
    this.cvHome = null;
    this.guard = false;
    sound.play('cloth', { v: 0.5 });
    sound.play('wood', { v: 0.14, r: 0.8 });
    bus.emit('cover', s);
  }
  /** he was down before he got to it, so he goes on down */
  private cvLow = false;
  leaveCover(stand = true) {
    if (!this.cv) return;
    this.cv = null;
    this.cvHome = null;
    this.peek = 0;
    if (stand) this.crouching = this.cvLow && G.pursuit.level < 6 && !G.input.down.has('sprint');
  }
  /** cover is from somebody. With nobody about, a wall is a wall */
  private foesNear() {
    const p = this.pos;
    return (
      (G.boss?.active && G.boss.alive) ||
      G.pursuit.level > 4 ||
      G.enemies.some((e) => e.alive && !(e as any).hiddenFoe && dist2(e.pos.x, e.pos.z, p.x, p.z) < 34)
    );
  }
  private hide(dt: number, dx: number, dz: number, mag: number) {
    const p = this.pos;
    this.nearT -= dt;
    if (this.dash) {
      const q = this.dash,
        v = q.s.via,
        rest = v ? Math.hypot(q.s.x - v[0], q.s.z - v[1]) : 0,
        d = v ? Math.hypot(v[0] - p.x, v[1] - p.z) + rest : Math.hypot(q.s.x - p.x, q.s.z - p.z);
      if (v && d - rest < 0.35) q.s.via = undefined;
      q.t += dt;
      q.stuck = d > q.d - 0.6 * dt ? q.stuck + dt : 0;
      q.d = d;
      if (this.act !== 'none' || this.fin || !this.alive || q.t > (this.crouching ? 5 : 3.2) || q.stuck > 0.35) this.dash = null;
      // pulled back the other way, he goes the other way
      else if (q.t > 0.2 && !v && mag > 0.6 && (dx * (q.s.x - p.x) + dz * (q.s.z - p.z)) / (d || 1) < -0.5) this.dash = null;
      else if (!v && d < 0.3) {
        this.takeCover(q.s);
        G.input.rumble(0.25, 0.1, 60);
      }
      return;
    }
    if (this.nearT < 0) {
      this.nearT = 0.12;
      let c: Spot | null = null;
      this.need4 = this.gun4 = false;
      if (this.act === 'none' && !this.disarm && !this.walkTo && !this.fin && p.y > WATER - 0.4 && G.mode === 'play') {
        const foes = this.foesNear(),
          t = foes ? threat(p.x, p.z) : null,
          a = G.cam.yaw + G.cam.turn,
          push = mag > 0.45;
        const dir: [number, number] = push ? [dx, dz] : [Math.sin(a), Math.cos(a)];
        // out of one and into the next: hold the way to it
        if (this.cv) c = push && !this.aiming ? seekCover(p.x, p.y, p.z, 7.5, t, dir, 1.5, 0.82) : null;
        else if (foes) {
          c = (t && seekCover(p.x, p.y, p.z, t.gun && G.pursuit.level > 4 ? 8 : 1.6, t, dir)) || findCover();
          this.gun4 = !!c && !!t && t.gun;
          this.need4 = this.gun4 && G.pursuit.level > 4;
        }
      }
      this.near4 = c;
    }
    const s = this.cv;
    if (s) {
      if (
        this.act === 'dodge' ||
        this.act === 'step' ||
        this.act === 'vault' ||
        this.act === 'grab' ||
        this.act === 'hurt' ||
        this.act === 'swing' ||
        this.guard ||
        this.fin ||
        !this.alive
      )
        this.leaveCover(this.act !== 'hurt');
      else if (this.aiming) {
        // over the top of it, or round the end of it, and back when the gun comes down
        this.cvHome ??= { x: s.x, z: s.z };
        const tx = -s.nz * this.cvDir,
          tz = s.nx * this.cvDir;
        if (s.low) this.crouching = false;
        else {
          let e = 0;
          for (const d of [this.cvDir, -this.cvDir])
            if (!e && !along(s, this.cvHome.x - s.nz * d * 0.55, this.cvHome.z + s.nx * d * 0.55)) e = d;
          const k = e || this.cvDir;
          const gx = e ? this.cvHome.x - s.nz * k * 0.62 : this.cvHome.x + s.nx * 0.55 + tx * 0.1,
            gz = e ? this.cvHome.z + s.nx * k * 0.62 : this.cvHome.z + s.nz * 0.55 + tz * 0.1;
          p.x = damp(p.x, gx, 11, dt);
          p.z = damp(p.z, gz, 11, dt);
          G.cam.side = k > 0 ? -1 : 1;
        }
        this.peek = 1;
      } else {
        if (this.cvHome) {
          p.x = damp(p.x, this.cvHome.x, 12, dt);
          p.z = damp(p.z, this.cvHome.z, 12, dt);
          this.crouching = s.low;
          if (Math.hypot(p.x - this.cvHome.x, p.z - this.cvHome.z) < 0.05) this.cvHome = null;
        } else {
          // held against it
          const k = (p.x - s.x) * s.nx + (p.z - s.z) * s.nz;
          p.x -= s.nx * k * Math.min(1, 10 * dt);
          p.z -= s.nz * k * Math.min(1, 10 * dt);
          const t = (p.x - s.x) * -s.nz + (p.z - s.z) * s.nx;
          s.x -= s.nz * t;
          s.z += s.nx * t;
          this.crouching = s.low;
        }
        this.peek = 0;
        const away = dx * s.nx + dz * s.nz;
        this.awayT = away > 0.72 && mag > 0.5 ? this.awayT + dt : 0;
        if (this.awayT > 0.26 || G.input.down.has('sprint')) this.leaveCover();
      }
    }
    // mud: put on by hand, washed off by water, worn off by time
    const wet = p.y < WATER - 0.22;
    if (this.mud > 0) {
      this.mud = Math.max(0, this.mud - dt * (wet ? 0.45 : 1 / 150 + (this.wet > 0.5 ? 0.006 * G.pursuit.rainK() : 0)));
      if (!this.mud) bus.emit('mudgone');
    }
    const still =
      this.mud > 0.1 &&
      this.crouching &&
      !this.cv &&
      this.speed < 0.25 &&
      this.act === 'none' &&
      !this.aiming &&
      !this.lantern &&
      mudHere(p.x, p.z, p.y);
    this.stillT = still ? this.stillT + dt : 0;
    const was = this.lying;
    this.lying = this.stillT > 0.7;
    if (this.lying && !was) bus.emit('lying');
  }
  private assist(dt: number) {
    if (this.auto) return this.lockOn(dt);
    if (!this.aiming || settings.aimAssist <= 0) return;
    const n = this.near(0.13);
    if (n && (G.input.device !== 'kbm' || settings.aimAssist > 0.5)) {
      const k = settings.aimAssist * 2.4 * dt;
      G.cam.yaw = wrap(G.cam.yaw + n.dy * k);
      G.cam.pitch += n.dp * k;
    }
  }
  // ---- melee
  private pickTarget(range = 3): Enemy | null {
    const own = this.eye;
    if (own?.alive && own.act !== 'held' && dist2(own.pos.x, own.pos.z, this.pos.x, this.pos.z) - (own.radius - 0.35) <= range)
      return own;
    let best: any = null,
      bs = 1e9;
    const mvx = G.input.mx,
      mvy = G.input.my;
    const dir =
      Math.hypot(mvx, mvy) > 0.3
        ? yawOf(
            Math.sin(G.cam.yaw + G.cam.turn) * mvy - Math.cos(G.cam.yaw + G.cam.turn) * mvx,
            Math.cos(G.cam.yaw + G.cam.turn) * mvy + Math.sin(G.cam.yaw + G.cam.turn) * mvx,
          )
        : G.cam.yaw;
    const L: any[] = [...G.enemies];
    if (G.boss?.active) L.push(G.boss);
    for (const e of L) {
      if (!e.alive) continue;
      const dx = e.pos.x - this.pos.x,
        dz = e.pos.z - this.pos.z,
        d = Math.hypot(dx, dz) - (e.radius - 0.35);
      if (d > range || (e as any).hiddenFoe || (e as any).act === 'held') continue;
      const a = Math.abs(wrap(yawOf(dx, dz) - dir));
      if (a > (this.auto && Math.hypot(mvx, mvy) < 0.3 && d < 2.6 ? 3.2 : d > 3 ? 0.5 : this.auto ? 2.1 : 1.7)) continue;
      const s = d + a * 1.6 + ((e as any).act === 'downed' ? 1.2 : 0);
      if (s < bs) {
        bs = s;
        best = e;
      }
    }
    return best;
  }
  /** who is worth keeping in view, and how close the fight is */
  private fight(dt: number) {
    let best: any = null,
      bs = 1e9;
    const L: any[] = G.boss?.active && G.boss.alive ? [...G.enemies, G.boss] : G.enemies;
    for (const e of L) {
      if (!e.alive || e.hiddenFoe) continue;
      if (!e.isBoss && RANK[(e as Enemy).alert] < 5) continue;
      const d = dist2(e.pos.x, e.pos.z, this.pos.x, this.pos.z);
      if (d > (e.isBoss ? 14 : 7.5)) continue;
      const a = Math.abs(wrap(yawOf(e.pos.x - this.pos.x, e.pos.z - this.pos.z) - G.cam.yaw));
      const s = d + a * 1.5 - (e === this.foe ? 1.2 : 0) - (e.tellT > 0 ? 1.5 : 0);
      if (s < bs) {
        bs = s;
        best = e;
      }
    }
    if (this.eye) best = this.eye;
    this.foe = best;
    this.fightK = damp(this.fightK, best && !this.gun ? 1 : 0, best ? 3 : 1.6, dt);
    // with a thumb on the stick and one on the blows there is no third to turn the view
    if (
      best &&
      !this.eye &&
      G.mode === 'play' &&
      this.alive &&
      !this.aiming &&
      !this.fin &&
      G.input.device !== 'kbm' &&
      G.time - this.lastLook > 0.7
    ) {
      const w = wrap(yawOf(best.pos.x - this.pos.x, best.pos.z - this.pos.z) - G.cam.yaw),
        o = Math.max(0, Math.abs(w) - 0.32) * Math.sign(w);
      G.cam.yaw = wrap(G.cam.yaw + clamp(o * 2.6, -2.6, 2.6) * dt);
      G.cam.pitch = damp(G.cam.pitch, -0.1, 0.8, dt);
    }
    this.glints.update(dt);
    const h = this.models[this.shown];
    if (this.act === 'swing' && this.mv && h && this.weapon.kind === 'melee') {
      const t = this.actT * this.mv.rate;
      if (t > this.mv.hit - 0.16 && t < (this.mv.to ?? this.mv.hit) + 0.12) {
        h.updateWorldMatrix(true, false);
        this.trail.add(h.localToWorld(v1.set(0, 0.12, 0)), h.localToWorld(v2.set(0, 0.4, 0)), G.time);
      }
    }
    this.trail.update(G.time);
  }
  choice(heavy: boolean): Choice {
    const t: any = this.target;
    const d = t ? dist2(t.pos.x, t.pos.z, this.pos.x, this.pos.z) - (t.radius - 0.35) : 9;
    return {
      heavy,
      n: this.combo,
      counter: this.counterT > 0,
      air: !!t?.air && d < 3,
      downed: !!t && !t.air && t.act === 'downed' && d < 1.9,
      far: d > 2.15 && d < 5.4 && !!this.foe,
      stam: this.stam,
      light: this.weapon.id === 'knife',
      fists: this.bare,
      hold: !!t && !t.isBoss && !t.air && t.canKneel && t.act !== 'downed' && !t.kneeling && t.ch?.name !== 'hound' && d < 1.75,
    };
  }
  /** someone on their knees, close enough to end it */
  finishable(): Enemy | null {
    if (this.act !== 'none' && this.act !== 'swing') return null;
    let b: Enemy | null = null,
      bd = 2.5;
    if (G.boss?.alive && G.boss.beaten && dist2(G.boss.pos.x, G.boss.pos.z, this.pos.x, this.pos.z) < 3) return G.boss as any;
    for (const e of G.enemies) {
      if (!e.alive || !e.kneeling || e.locked > 0) continue;
      const d = dist2(e.pos.x, e.pos.z, this.pos.x, this.pos.z);
      if (d < bd && Math.abs(e.pos.y - this.pos.y) < 0.9) {
        bd = d;
        b = e;
      }
    }
    return b;
  }
  private tryMelee() {
    const m0 = this.mv,
      T0 = m0 ? this.actT * m0.rate : 0;
    const open =
      this.act === 'none' ||
      (this.act === 'swing' && m0 && T0 >= m0.chain) ||
      (this.act === 'step' && this.actT > 0.2) ||
      (this.act === 'dodge' && this.actT > this.actDur * 0.6) ||
      (this.act === 'parry' && this.actT > 0.08);
    if (!open || this.over === 'swap') return;
    const w = this.weapon.kind === 'melee' ? this.weapon : WEAPONS.hammer;
    const hv = this.want === 'heavy';
    this.offGuard = hv && G.input.down.has('aim');
    const fe = hv || !this.foe || this.foe.kneeling ? this.finishable() : null;
    if (fe && (hv || fe === this.pickTarget())) {
      this.want = this.want2 = '';
      return this.finisher(fe);
    }
    const c = this.counterFoe?.alive && this.counterT > 0 ? this.counterFoe : null;
    const t = (this.target = c || this.pickTarget(this.act === 'none' && this.combo === 0 ? 5.4 : 3.4));
    if (t && !(t as any).isBoss) {
      const d = dist2(t.pos.x, t.pos.z, this.pos.x, this.pos.z);
      if (d < 1.7 && t.canTakedown(this.pos.x, this.pos.z)) {
        this.want = this.want2 = '';
        return this.takedown(t);
      }
    }
    const id = pickMove(this.choice(hv));
    if (id === 'throw' && t) {
      this.want = this.want2 = '';
      this.stam = Math.max(0, this.stam - 14);
      this.noRegen = 0.7;
      this.counterT = 0;
      const yaw = yawOf(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
      return this.finisher(t, { f: FINS.reap, a: { x: this.pos.x, z: this.pos.z, yaw } });
    }
    const m = MOVES[id];
    if (t) this.yaw = yawOf(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
    else if (G.ch.knot(this.pos)) this.yaw = yawOf(G.ch.knot(this.pos)!.x - this.pos.x, G.ch.knot(this.pos)!.z - this.pos.z);
    else if (Math.hypot(G.input.mx, G.input.my) < 0.3) this.yaw = G.cam.yaw;
    else
      this.yaw = yawOf(
        Math.sin(G.cam.yaw + G.cam.turn) * G.input.my - Math.cos(G.cam.yaw + G.cam.turn) * G.input.mx,
        Math.cos(G.cam.yaw + G.cam.turn) * G.input.my + Math.sin(G.cam.yaw + G.cam.turn) * G.input.mx,
      );
    this.want = this.want2;
    this.want2 = '';
    this.wantT = 0.3;
    this.swing(m, w);
  }
  private swing(m: Move, w: Weapon) {
    const tired = winded(this.stam);
    this.over = '';
    this.aiming = this.guard = false;
    this.crouching = false;
    this.stam = Math.max(0, this.stam - m.stam);
    this.noRegen = 0.65;
    this.counterT = 0;
    const r = m.rate * w.rate * (tired ? 0.8 : 1);
    this.mv = { ...m, rate: r, dmg: m.dmg * (tired ? 0.62 : 1), chain: m.chain + (tired ? 0.12 : 0) };
    const chained = this.act === 'swing';
    this.begin('swing', m.clip, { rate: r, fade: chained ? 26 : 20 });
    this.actT = 0;
    this.struck.clear();
    this.charge = 0;
    this.combo = CHAIN[m.id] ?? 0;
    this.chainT = G.input.device === 'touch' ? 0.65 : 0.45;
    if (m.heavy || m.id === 'three') sound.play('isa_effort', { v: 0.55, gap: 0.25 });
    if (m.id === 'rush') sound.play('cloth', { v: 0.8 });
  }
  /** a blow lands on whoever is in its arc, each of them once */
  private meleeHit(m: Move) {
    const w = this.weapon.kind === 'melee' ? this.weapon : WEAPONS.hammer;
    const reach = w.range + m.reach + 0.1;
    const fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw);
    const ck = 1 + this.charge * 0.7;
    let dmg = (m.heavy && m.id !== 'answer' ? w.heavy! : w.dmg) * m.dmg * ck;
    const dur = G.inv.s.dur[w.id] ?? 100;
    if (w.wear && dur < 25) dmg *= 0.7;
    if (w.id === 'hammer' && G.inv.up('reinforce')) dmg *= 1.25;
    if (w.id === 'hammer' && G.inv.up('n14')) dmg *= 1.15;
    let any = false;
    const L: any[] = [...G.enemies];
    if (G.boss?.active) L.push(G.boss);
    for (const e of L) {
      if (!e.alive || this.struck.has(e) || e.act === 'held') continue;
      if (e.act === 'downed' && m.id !== 'stamp' && m.id !== 'pound' && m.id !== 'smash' && m.id !== 'spike') continue;
      const dx = e.pos.x - this.pos.x,
        dz = e.pos.z - this.pos.z,
        d = Math.hypot(dx, dz) || 1e-3;
      if (d - (e.radius - 0.35) > reach || Math.abs(e.pos.y - this.pos.y) > 2) continue;
      if (Math.abs(wrap(yawOf(dx, dz) - this.yaw)) > m.arc) continue;
      if (!G.world.col.clear(this.pos.x, this.pos.y + 1.1, this.pos.z, e.pos.x, e.pos.y + 1, e.pos.z, 'solid')) continue;
      const part = e.meleePart
        ? e.meleePart(!!m.heavy)
        : m.react === 'head' || m.react === 'down' || m.react === 'up'
          ? 'head'
          : 'body';
      const hy = m.react === 'gut' ? 1.05 : m.react === 'down' ? 1.55 : 1.35;
      this.struck.add(e);
      e.hit({
        dmg: dmg * (part === 'head' && !e.isBoss && !m.heavy ? w.head : 1),
        part,
        x: e.pos.x - (dx / d) * (this.bare ? 0.36 : 0.22),
        y: e.pos.y + (e.act === 'downed' ? 0.3 : hy),
        z: e.pos.z - (dz / d) * (this.bare ? 0.36 : 0.22),
        dx: m.spin ? dx / d : fx,
        dz: m.spin ? dz / d : fz,
        stagger: w.stagger * m.stag * ck * (m.heavy && G.inv.up('collar') ? 1.35 : 1),
        kind: 'melee',
        heavy: !!m.heavy,
        weapon: w.id,
        react: m.react,
        lift: m.lift,
        move: m.id,
      });
      any = true;
      if (!m.spin && m.arc < 1) break;
    }
    if (any) {
      G.hitstop = Math.max(G.hitstop, m.stop * (1 + this.charge * 0.4));
      G.cam.shake(m.shake);
      G.cam.punch = Math.max(G.cam.punch, m.punch);
      G.input.rumble(m.heavy ? 0.9 : 0.55, 0.4, m.heavy ? 160 : 90);
      if (G.inv.wear(w.id, m.heavy ? 1.5 : 0.8)) sound.play('wood', { v: 0.8 });
      G.pursuit.noise(this.pos.x, this.pos.z, w.noise + 4, 'hit');
    }
    return any;
  }
  /** what the hammer meets when it meets nobody */
  private meleeMiss(m: Move) {
    const w = this.weapon.kind === 'melee' ? this.weapon : WEAPONS.hammer;
    const fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw);
    const k = G.ch.knot(this.pos);
    if (k) {
      G.hitstop = Math.max(G.hitstop, m.stop);
      G.cam.shake(m.shake);
      return bus.emit('struck', { x: k.x, y: k.y + 1, z: k.z, col: k.col, heavy: !!m.heavy, weapon: w.id });
    }
    const h = G.world.col.ray(this.pos.x, this.pos.y + 1.15, this.pos.z, fx, -0.05, fz, w.range + (m.heavy ? 0.2 : 0), 'solid');
    if (!h) return;
    const iron = h.col?.surf === 'iron' || h.col?.tag === 'gate';
    bus.emit('struck', { ...h, heavy: !!m.heavy, weapon: w.id });
    if (iron || h.col?.surf === 'brick') {
      G.stage.fx.sparks(h.x, h.y, h.z, 16, h.nx, 0.3, h.nz);
      sound.play('clang', { x: h.x, y: h.y, z: h.z, v: 0.7 });
    } else {
      G.stage.fx.splinters(h.x, h.y, h.z, 5);
      sound.play('wood', { x: h.x, y: h.y, z: h.z, v: 0.7 });
    }
    G.cam.shake(0.16);
    G.input.rumble(0.4, 0.2, 70);
    G.pursuit.noise(this.pos.x, this.pos.z, iron ? 18 : 10, 'hit');
  }
  /** iron into the ground: whoever stands close is thrown off their feet */
  private quake(m: Move) {
    const R = m.quake! * (1 + this.charge * 0.45),
      x = this.pos.x + Math.sin(this.yaw) * 1.15,
      z = this.pos.z + Math.cos(this.yaw) * 1.15;
    G.stage.fx.dust(x, this.pos.y + 0.05, z, 12, 0.22, 0.5);
    G.stage.fx.sparks(x, this.pos.y + 0.1, z, 10, 0, 1, 0, 0.8);
    sound.play('slam', { v: 0.7, r: 1.2 });
    G.cam.shake(0.35);
    for (const e of G.enemies) {
      if (!e.alive || this.struck.has(e) || e.act === 'held' || e.hiddenFoe) continue;
      const d = dist2(e.pos.x, e.pos.z, x, z);
      if (d > R || Math.abs(e.pos.y - this.pos.y) > 1) continue;
      this.struck.add(e);
      const l = d || 1;
      e.hit({
        dmg: 12 * (1 + this.charge),
        part: 'legs',
        x: e.pos.x,
        y: e.pos.y + 0.5,
        z: e.pos.z,
        dx: (e.pos.x - x) / l,
        dz: (e.pos.z - z) / l,
        stagger: 30,
        kind: 'melee',
        heavy: false,
        weapon: 'hammer',
        react: 'gut',
        move: 'quake',
      });
    }
  }
  private finisher(e: Enemy, set?: { f: Fin; a: Anchor }) {
    // the Widow is not a thing to take by the neck
    if ((e as any).id === 'widow') return (e as any).finish();
    const { f, a } = set || choose(e);
    this.target = e;
    const q = partner(f, a);
    this.fin = {
      f,
      e,
      a,
      from: { x: this.pos.x, z: this.pos.z, yaw: this.yaw },
      vf: { x: e.pos.x, z: e.pos.z, yaw: e.yaw },
      i: 0,
      killed: false,
    };
    this.mv = null;
    this.guard = this.aiming = false;
    this.begin('finisher', f.a, { fade: 16 });
    this.vel.set(0, 0, 0);
    e.hold(f.v, f.id === 'swift');
    this.inv = f.dur + 0.3;
    this.combo = 0;
    const [oy, dist, p] = f.cam;
    // look from whichever side is open
    const c = G.world.col,
      mx = (a.x + q.x) / 2,
      mz = (a.z + q.z) / 2,
      y = this.pos.y + 1.35;
    // look for the side-on view with the most room, and favor the side the view is already on
    let best = -1e9,
      hy = a.yaw + oy;
    for (const s of [1, -1])
      for (const k of [1, 1.35, 0.7]) {
        const w = a.yaw + oy * k * s;
        let r = 9;
        for (const o of [0, 0.22, -0.22]) {
          const h = c.ray(mx - Math.cos(w) * o, y, mz + Math.sin(w) * o, -Math.sin(w), 0, -Math.cos(w), dist + 0.5, 'shot');
          if (h) r = Math.min(r, h.t);
        }
        const v = Math.min(r, dist + 0.3) * 2 - Math.abs(k - 1) * 0.6 - Math.abs(wrap(w - G.cam.yaw)) * 0.35;
        if (v > best) ((best = v), (hy = w));
      }
    G.cam.hold = { yaw: hy, pitch: p, dist, x: mx, z: mz, low: f.slow || f.id === 'mercy' ? 0.42 : 0 };
    sound.play('isa_effort', { v: 0.5 });
    bus.emit('finisher', f.id);
  }
  private finTick(dt: number) {
    const q = this.fin!;
    const t = this.actT,
      { f, e, a } = q,
      k = clamp(t / 0.22),
      s = k * k * (3 - 2 * k);
    this.pos.x = q.from.x + (a.x - q.from.x) * s;
    this.pos.z = q.from.z + (a.z - q.from.z) * s;
    this.yaw = q.from.yaw + wrap(a.yaw - q.from.yaw) * s;
    this.vel.set(0, 0, 0);
    const v = partner(f, a);
    if (f.path) {
      const L = f.path;
      let i = 0;
      while (i < L.length - 2 && t >= L[i + 1][0]) i++;
      const [t0, f0, u0] = L[i],
        [t1, f1, u1] = L[i + 1],
        n = clamp((t - t0) / (t1 - t0 || 1));
      const fw = f0 + (f1 - f0) * n,
        // a fall gathers speed
        up = u0 + (u1 - u0) * (u1 < u0 - 1 ? n * n : n);
      e.ride = e.ride || new T.Vector3();
      const x = v.x + Math.sin(a.yaw) * fw,
        z = v.z + Math.cos(a.yaw) * fw;
      e.pos.x = q.vf.x + (x - q.vf.x) * s;
      e.pos.z = q.vf.z + (z - q.vf.z) * s;
      e.yaw = q.vf.yaw + wrap(v.yaw - q.vf.yaw) * s;
      e.ride.set(e.pos.x, this.pos.y + up, e.pos.z);
    } else if (e.act === 'held' || !q.killed) {
      e.pos.x = q.vf.x + (v.x - q.vf.x) * s;
      e.pos.z = q.vf.z + (v.z - q.vf.z) * s;
      e.yaw = q.vf.yaw + wrap(v.yaw - q.vf.yaw) * s;
    }
    if (f.float) {
      const up = clamp(WATER - 0.2 - e.pos.y, 0, 0.42);
      e.ride = e.ride || new T.Vector3();
      e.ride.set(e.pos.x, e.pos.y + up * clamp((t - 0.45) / 0.25) * (1 - 0.35 * clamp((t - f.kill) / 1.6)), e.pos.z);
    }
    // his lantern gutters; what light there is comes from above, wide and even
    const lamp = (e as any).lamp;
    if (lamp?.on && lamp.power > 0) lamp.power = Math.max(0, lamp.power - dt * 30);
    const L = this.finLight;
    L.on = true;
    L.x = (a.x + v.x) / 2 - Math.sin(G.cam.yaw) * 1.1;
    L.z = (a.z + v.z) / 2 - Math.cos(G.cam.yaw) * 1.1;
    L.y = this.pos.y + 3;
    L.power = (f.float ? 4 : 9) * Math.min(clamp(t / 0.3), clamp((this.actDur - t) / 0.5));
    while (q.i < f.marks.length && t >= f.marks[q.i][0]) f.marks[q.i++][1](e, { at: e.pos });
    if (!q.killed && t >= f.kill) {
      q.killed = true;
      if (f.spare) e.floored(f.spare);
      else e.finish(this, f.id);
      if (f.hammer) G.inv.wear('hammer', 1);
      // the last one standing: let it land
      if (!f.quiet && !f.spare && !e.dark && !G.enemies.some((o) => o !== e && o.alive && o.alert === 'engaged'))
        slowTime(0.4, 0.35);
    }
    if (f.chain) {
      const L = this.ch.bonePos('hand_L', new T.Vector3()),
        R = this.ch.bonePos('hand_R', new T.Vector3());
      const nk =
        t > 0.36 && t < 1.95
          ? e.ch.bonePos('neck', new T.Vector3()).add(new T.Vector3(Math.sin(a.yaw) * 0.1, 0.04, Math.cos(a.yaw) * 0.1))
          : null;
      this.chain.set(L, R, nk);
    }
    if (t > f.dur - 0.45 && G.cam.hold) G.cam.hold = null;
    if (
      t > this.actDur * 0.97 ||
      (t > f.kill + (f.path ? 1.1 : 0.6) && f.id !== 'mercy' && !f.slow && !f.quiet && Math.hypot(G.input.mx, G.input.my) > 0.5)
    ) {
      G.cam.hold = null;
      this.chain.hide();
      L.on = false;
      if (f.path && f.path[f.path.length - 1][2] === 0) e.ride = null;
      this.fin = null;
      this.inv = 0.35;
      this.end();
    }
  }
  private takedown(e: Enemy) {
    this.target = e;
    // with a knife on him, and someone it was made for
    if (settings.gore && !this.bare && !e.dark && e.ch.name !== 'hound' && G.inv.has('knife')) {
      this.crouching = false;
      const yaw = yawOf(e.pos.x - this.pos.x, e.pos.z - this.pos.z);
      this.finisher(e, { f: FINS.hush, a: { x: this.pos.x, z: this.pos.z, yaw } });
      G.pursuit.noise(this.pos.x, this.pos.z, 2.5, 'hit');
      return;
    }
    this.crouching = false;
    if (this.bare && !e.dark && e.ch.name !== 'hound') {
      const yaw = yawOf(e.pos.x - this.pos.x, e.pos.z - this.pos.z);
      this.finisher(e, { f: FINS.sleep, a: { x: this.pos.x, z: this.pos.z, yaw } });
      G.pursuit.noise(this.pos.x, this.pos.z, 2, 'hit');
      return;
    }
    this.begin('takedown', 'takedown');
    this.inv = 1.8;
    e.takenDown(this);
    G.pursuit.noise(this.pos.x, this.pos.z, 3.5, 'hit');
  }
  // ---- guns
  mag() {
    return G.inv.s.mags[this.weapon.id] ?? 0;
  }
  private fire() {
    if (this.act !== 'none' || this.cool > 0 || this.over === 'swap' || this.over === 'heal') return;
    const w = this.weapon;
    if (this.over === 'reload') {
      if (this.mag() > 0 && w.id === 'shotgun') this.over = '';
      else return;
    }
    if (this.mag() <= 0) {
      sound.play('dry', { v: 0.7 });
      this.cool = 0.35;
      if (G.inv.count(w.ammo!) > 0) this.startReload();
      else bus.emit('empty');
      return;
    }
    this.aiming = true;
    G.inv.s.mags[w.id]--;
    bus.emit('ammo');
    this.cool = w.rate;
    const c = G.cam;
    const b = this.models[w.id];
    const mz = b.localToWorld(v2.set(0, w.id === 'shotgun' ? 0.03 : 0.07, w.id === 'shotgun' ? 0.95 : 0.33));
    const M = { x: mz.x, y: mz.y, z: mz.z };
    let sp =
      w.spread! *
        (G.input.down.has('aim') ? 1 : 2.4) *
        (1 + this.speed * 0.5) *
        (w.id === 'revolver' && G.inv.up('trigger') ? 0.6 : 1) +
      this.spread;
    G.stats.shots++;
    const n = w.pellets || 1;
    const hits = new Map<any, HitInfo>();
    let far = 0;
    for (let i = 0; i < n; i++) {
      const a = rnd.range(0, 6.283),
        r = Math.sqrt(rnd.next()) * sp;
      const d = c.fwd.clone();
      const rx = new T.Vector3(-Math.cos(c.yaw), 0, Math.sin(c.yaw)),
        up = new T.Vector3().crossVectors(rx, d).negate();
      d.addScaledVector(rx, Math.cos(a) * r)
        .addScaledVector(up, Math.sin(a) * r)
        .normalize();
      this.trace(c.pos, d, w, hits, i, M);
    }
    void far;
    for (const [e, h] of hits) e.hit(h);
    if (hits.size) {
      G.stats.hits++;
      bus.emit(
        'hitmark',
        [...hits.values()].some((h) => h.part === 'head' || h.part === 'pod'),
      );
    }
    const f = c.fwd;
    G.stage.fx.muzzle(M.x, M.y, M.z, f.x, f.y, f.z, w.id === 'shotgun' ? 1.7 : 1);
    const L = G.world.lights.add(M.x, M.y, M.z, 0xffc070, 30, 14, { prio: 99, flicker: 0 });
    later(() => G.world.lights.remove(L), 70);
    sound.play(w.id, { v: 1, wet: 0.3 });
    c.kick(w.kick! * (0.8 + rnd.next() * 0.4), (rnd.next() - 0.5) * w.kick! * 0.5);
    c.shake(w.id === 'shotgun' ? 0.4 : 0.2);
    G.input.rumble(w.id === 'shotgun' ? 1 : 0.6, 0.5, 130);
    this.spread = Math.min(0.05, this.spread + w.kick! * 0.35);
    if (w.id === 'shotgun') this.ch.an.set('hi', 'long_fire', { loop: false, restart: true, fade: 20 });
    else this.ch.an.set('hi', 'pistolfire', { loop: false, restart: true, fade: 20 });
    this.recoil = w.id === 'shotgun' ? 0.45 : 0.3;
    G.pursuit.noise(this.pos.x, this.pos.z, w.noise, 'shot');
    if (this.mag() === 0)
      later(() => {
        if (this.alive && G.mode === 'play' && this.weapon.id === w.id && this.mag() === 0) this.startReload();
      }, 420);
  }
  recoil = 0;
  private trace(o: T.Vector3, d: T.Vector3, w: Weapon, hits: Map<any, HitInfo>, i: number, M: any) {
    let max = w.range;
    const wall = G.world.col.ray(o.x, o.y, o.z, d.x, d.y, d.z, max, 'shot');
    if (wall) max = wall.t;
    let best: any = null;
    const skip = G.cam.arm0();
    const L: any[] = [...G.enemies];
    if (G.boss?.active) L.push(G.boss);
    for (const e of L) {
      if (!e.alive) continue;
      const h = e.rayHit(o, d, max);
      if (h && h.t > skip && h.t < max) {
        max = h.t;
        best = { e, ...h };
      }
    }
    const x = o.x + d.x * max,
      y = o.y + d.y * max,
      z = o.z + d.z * max;
    if (best) {
      const fall = w.pellets ? clamp(1.15 - (max - 4) / 17, 0.12, 1) : clamp(1.1 - (max - 18) / 70, 0.6, 1);
      const mult = best.part === 'head' ? w.head : best.part === 'legs' ? 0.7 : 1;
      const k = hits.get(best.e);
      if (k) {
        k.dmg += w.dmg * fall * mult;
        k.stagger += w.stagger * fall;
        if (best.part === 'head' && k.part !== 'pod') k.part = 'head';
      } else
        hits.set(best.e, {
          dmg: w.dmg * fall * mult,
          part: best.part,
          x,
          y,
          z,
          dx: d.x,
          dz: d.z,
          stagger: w.stagger * fall * (best.part === 'legs' ? 1.5 : best.part === 'head' ? 1.7 : 1),
          kind: 'shot',
          heavy: !!w.pellets && max < 5,
          weapon: w.id,
          pod: best.pod,
        });
      if (i < 4) G.stage.fx.blood(x, y, z, d.x, d.z, 5, best.e.dark);
    } else if (wall) {
      bus.emit('shot', { ...wall });
      if (wall.col) {
        if (wall.col.surf === 'iron') G.stage.fx.sparks(x, y, z, 8, wall.nx, wall.ny, wall.nz);
        else G.stage.fx.splinters(x, y, z, 3);
        if (i === 0) sound.play(wall.col.surf === 'iron' ? 'iron' : 'wood', { x, y, z, v: 0.5 });
      } else if (y < WATER + 0.1) {
        G.stage.fx.splash(x, WATER, z, 8, 1.3);
      } else G.stage.fx.dust(x, y, z, 3, 0.09);
    }
    void M;
  }
  startReload() {
    const w = this.weapon;
    if (w.kind !== 'gun' || this.over || this.act !== 'none' || this.mag() >= w.mag! || !G.inv.count(w.ammo!)) return;
    this.over = 'reload';
    this.overT = 0;
    this.overDur = w.reload!;
    this.aiming = false;
    G.input.aimToggle = false;
    const c = w.id === 'shotgun' ? 'long_reload' : 'rev_reload';
    this.ch.an.set('hi', c, { loop: false, restart: true, rate: this.ch.an.dur(c) / w.reload! });
    sound.play('reload_a', { v: 0.7 });
    sound.play('ram', { v: 0.6, delay: w.reload! * 0.45 });
    sound.play('cock', { v: 0.6, delay: w.reload! * 0.85 });
  }
  startHeal(id?: string) {
    if (this.over || this.act !== 'none' || !this.alive) return;
    const need = 100 - this.hp;
    const o = id
      ? [id]
      : this.bleeding || need > 35
        ? ['salve', 'cloth', 'bread', 'rabbit', 'persimmon']
        : ['persimmon', 'cloth', 'bread', 'rabbit', 'salve'];
    const it = o.find((q) => G.inv.has(q));
    if (!it || (need < 2 && !this.bleeding)) {
      bus.emit('toast', need < 2 && !this.bleeding ? 'He is not hurt.' : 'Nothing left to treat the wound with.');
      return;
    }
    this.healId = it;
    this.over = 'heal';
    this.overT = 0;
    this.overDur = FOOD.includes(it) ? 1.1 : 1.55;
    this.aiming = false;
    G.input.aimToggle = false;
    this.ch.an.set('hi', 'heal', { loop: false, restart: true, rate: this.ch.an.dur('heal') / this.overDur });
    sound.play('cloth', { v: 0.8 });
  }
  private stoneT = 0;
  private toss() {
    this.yaw = G.cam.yaw;
    G.stones.aim(false);
    const low = this.crouching;
    if (!this.use('f_over', 0.72)) return;
    this.crouching = low;
    later(() => this.alive && G.mode === 'play' && G.stones.throw(), 190);
  }
  lure() {
    const f = this.use('hammer1', 0.7, undefined);
    if (!f) return;
    later(() => {
      sound.play('anvil', { x: this.pos.x, y: this.pos.y + 1, z: this.pos.z, v: 0.8 });
      const h = this.ch.hand!.getWorldPosition(v1);
      G.stage.fx.sparks(h.x, h.y, h.z, 8);
      G.pursuit.noise(this.pos.x, this.pos.z, 17, 'iron');
    }, 260);
  }
  setLamp(v: boolean) {
    this.lantern = v;
    this.lampMesh.visible = v;
    this.lampSrc.on = v;
    sound.play('ignite', { v: 0.35 });
    bus.emit('lamp', v);
  }
  // ---- evasion
  private climbT = 0;
  private haul() {
    let v = this.findVault();
    // at a corner, or with a wall in the way: whichever way does go up
    if (!v && this.pos.y < WATER + 0.3)
      for (const a of [0.6, -0.6, 1.2, -1.2]) if ((v = this.findVault(this.yaw + a)) && v.by > this.pos.y + 0.3) break;
    if (!v) return false;
    this.vault = v;
    this.begin('vault', 'vault');
    this.yaw = yawOf(v.bx - v.ax, v.bz - v.az);
    this.inv = 0.3;
    sound.play('cloth', { v: 0.7 });
    sound.play('wood', { v: 0.4, delay: 0.2 });
    return true;
  }
  private tryDodge() {
    const I = G.input;
    if ((Math.hypot(I.mx, I.my) < 0.2 || I.my > 0.55) && this.haul()) return;
    const f = this.foe;
    if (f && this.act !== 'step' && !I.down.has('sprint') && this.stam >= 6) return this.sidestep(f);
    if (this.stam < 14) {
      sound.play('breath', { v: 0.5, gap: 1.5 });
      return;
    }
    this.stam -= 18;
    this.noRegen = 0.8;
    const cy = G.cam.yaw + G.cam.turn;
    let mx = I.mx,
      my = I.my;
    if (Math.hypot(mx, my) < 0.2) {
      mx = 0;
      my = -1;
    }
    this.dodgeDir = yawOf(Math.sin(cy) * my - Math.cos(cy) * mx, Math.cos(cy) * my + Math.sin(cy) * mx);
    this.yaw = this.dodgeDir;
    this.aiming = false;
    G.input.aimToggle = false;
    this.crouching = false;
    this.begin('dodge', 'roll', { rate: 1.9, fade: 24 });
    this.inv = 0.42;
    this.want = this.want2 = '';
    sound.play('cloth', { v: 0.8 });
    G.pursuit.noise(this.pos.x, this.pos.z, 6, 'step');
  }
  /** with someone in front of him he never turns his back: a short step, eyes on them. Pressed again, it becomes a roll. */
  private sidestep(f: any) {
    const I = G.input,
      cy = G.cam.yaw + G.cam.turn;
    const to = yawOf(f.pos.x - this.pos.x, f.pos.z - this.pos.z);
    let dir = to + Math.PI;
    if (Math.hypot(I.mx, I.my) > 0.25)
      dir = yawOf(Math.sin(cy) * I.my - Math.cos(cy) * I.mx, Math.cos(cy) * I.my + Math.sin(cy) * I.mx);
    this.stam -= 9;
    this.noRegen = 0.6;
    this.yaw = to;
    this.dodgeDir = dir;
    this.aiming = this.guard = false;
    G.input.aimToggle = false;
    this.crouching = false;
    this.want = this.want2 = '';
    const r = wrap(dir - to),
      a = Math.abs(r);
    this.stepClip = a < 0.7 ? 'step_f' : a > 2.2 ? 'step_b' : r > 0 ? 'step_l' : 'step_r';
    this.begin('step', this.way(this.stepClip), { rate: 1.1, fade: 30 });
    this.inv = 0.27;
    sound.play('cloth', { v: 0.7 });
    sound.play('step_dirt', { v: 0.6 });
    G.stage.fx.dust(this.pos.x, this.pos.y, this.pos.z, 3, 0.14, 0.2);
  }
  findVault(yaw = this.yaw) {
    const fx = Math.sin(yaw),
      fz = Math.cos(yaw),
      W = G.world.col;
    const h = W.ray(this.pos.x, this.pos.y + 0.75, this.pos.z, fx, 0, fz, 0.95, 'solid', false);
    if (!h?.col || !h.col.vault || h.col.y1 - this.pos.y > (h.col.tag === 'deck' ? 1.9 : 1.3)) return null;
    for (let d = 0.7; d < 2.4; d += 0.2) {
      const x = h.x + fx * d,
        z = h.z + fz * d,
        y = W.floor(x, z, h.col.tag === 'deck' ? h.col.y1 : this.pos.y, 0.7).h;
      if (!W.blocked(x, z, y, 0.32, 1.6) && Math.abs(y - this.pos.y) < (h.col.tag === 'deck' ? 1.95 : 1.2))
        return { ax: this.pos.x, ay: this.pos.y, az: this.pos.z, bx: x, by: y, bz: z };
    }
    return null;
  }
  private actionMove(dt: number) {
    const f = this.actT / this.actDur;
    let s = 0,
      dir = this.yaw;
    if (this.act === 'dodge') {
      s = f < 0.72 ? 6.4 * (1 - f * 0.6) : 1.2;
      dir = this.dodgeDir;
    } else if (this.act === 'step') {
      s = this.actT < 0.2 ? 7.4 : this.actT < 0.28 ? 2.5 : 0;
      dir = this.dodgeDir;
    } else if (this.act === 'swing' && this.mv) {
      const m = this.mv,
        q = this.target as any,
        T0 = this.actT * m.rate;
      const d = q?.alive ? dist2(q.pos.x, q.pos.z, this.pos.x, this.pos.z) - (q.radius - 0.35) : 9;
      if (T0 < m.hit) {
        if (q?.alive)
          this.yaw = dampAngle(this.yaw, yawOf(q.pos.x - this.pos.x, q.pos.z - this.pos.z), T0 < m.hit - 0.1 ? 14 : 3, dt);
        dir = this.yaw;
        s = q?.alive
          ? clamp((d - (m.near ?? 1.02) - (this.bare ? 0.2 * G.cam.fp : 0)) * 9, this.bare ? -2.6 : 0, m.step)
          : m.id === 'rush'
            ? 6
            : 1.7;
        // time waits while he is still on the way in
        if (m.id === 'rush' && q?.alive && d > 1.35 && T0 > m.hit - 0.09 && this.charge < 0.4) {
          this.charge += dt;
          this.actT -= dt;
          this.ch.an.lo.t -= dt * m.rate;
          this.ch.an.hi.t -= dt * m.rate;
        }
      } else if (m.spin && T0 < (m.to ?? 0)) s = 1.6;
    } else if (this.act === 'parry') s = this.actT < 0.1 ? 0.8 : 0;
    else if (this.act === 'hurt') s = -1.6 * Math.max(0, 1 - this.actT * 4);
    this.vel.x = damp(this.vel.x, Math.sin(dir) * s, 22, dt);
    this.vel.z = damp(this.vel.z, Math.cos(dir) * s, 22, dt);
  }
  private chargeHold = false;
  private actions(dt: number) {
    const t = this.actT,
      d = this.actDur;
    const mark = (n: number, at: number, f: () => void) => {
      if (!(this.marks & (1 << n)) && t >= at) {
        this.marks |= 1 << n;
        f();
      }
    };
    switch (this.act) {
      case 'swing': {
        const m = this.mv!;
        const T0 = t * m.rate;
        // keep holding and the hammer waits overhead, gathering
        if (m.hold && T0 >= m.hold && T0 < m.hold + 0.06 && this.charge < 1 && (G.input.down.has('heavy') || this.chargeHold)) {
          this.chargeHold = G.input.down.has('heavy');
          this.charge = Math.min(1, this.charge + dt / 0.75);
          this.actT = m.hold / m.rate;
          this.ch.an.lo.t = this.ch.an.hi.t = m.hold;
          if (this.charge >= 1 && this.chargeHold) G.input.rumble(0.3, 0.3, 50);
          break;
        }
        mark(0, (m.hit - m.whoosh) / m.rate, () => sound.play('whoosh', { v: m.heavy ? 0.85 : 0.55, r: m.heavy ? 0.78 : 1 }));
        if (m.to) {
          if (T0 >= m.hit && T0 <= m.to) {
            this.meleeHit(m);
          }
        } else
          mark(1, m.hit / m.rate, () => {
            const any = this.meleeHit(m);
            if (m.quake) this.quake(m);
            if (!any) this.meleeMiss(m);
          });
        const go = Math.hypot(G.input.mx, G.input.my) > 0.3;
        if (t > d * 0.92 || (go && !this.want && T0 > m.chain + 0.05)) this.end();
        break;
      }
      case 'finisher':
        this.finTick(dt);
        break;
      case 'step':
        if (t > d * 0.9 || (t > 0.24 && Math.hypot(G.input.mx, G.input.my) > 0.3)) this.end();
        break;
      case 'parry':
        if (t > d * 0.9 || (t > 0.22 && Math.hypot(G.input.mx, G.input.my) > 0.3)) this.end();
        break;
      case 'takedown':
        if (t > d * 0.96) this.end();
        break;
      case 'dodge':
        if (t > d * 0.86 || (t > d * 0.66 && Math.hypot(G.input.mx, G.input.my) > 0.3)) this.end();
        break;
      case 'hurt':
        if (t > d * 0.8) this.end();
        break;
      case 'use':
        if (t >= d) {
          const u = this.useAnim;
          this.end();
          u?.done?.();
        }
        break;
      case 'shove':
        if (t > d * 0.9) this.end();
        break;
      case 'vault': {
        const f = clamp(t / (d * 0.86)),
          v = this.vault!;
        const e = f * f * (3 - 2 * f);
        this.pos.set(v.ax + (v.bx - v.ax) * e, v.ay + (v.by - v.ay) * e + Math.sin(f * Math.PI) * 0.42, v.az + (v.bz - v.az) * e);
        if (f >= 1) {
          this.vault = null;
          this.end();
          this.vel.set(Math.sin(this.yaw) * 2, 0, Math.cos(this.yaw) * 2);
        }
        break;
      }
      case 'grab': {
        const g = this.grabber;
        if (!g || !g.alive) {
          this.release(false);
          break;
        }
        this.struggle = Math.max(0, this.struggle - dt * 0.24);
        this.yaw = dampAngle(this.yaw, yawOf(g.pos.x - this.pos.x, g.pos.z - this.pos.z), 14, dt);
        bus.emit('struggle', this.struggle);
        if (this.struggle >= 1) this.release(true);
        break;
      }
    }
    if (this.over) {
      this.overT += dt;
      if (this.over === 'reload' && this.overT >= this.overDur * 0.9) {
        const w = this.weapon,
          need = w.mag! - this.mag();
        G.inv.s.mags[w.id] += G.inv.take(w.ammo!, need);
        bus.emit('ammo');
        this.over = '';
      } else if (this.over === 'heal' && this.overT >= this.overDur * 0.9) {
        const it = this.healId;
        if (G.inv.take(it, 1)) {
          const h = ({ salve: 45, cloth: 10, bread: 18, persimmon: 8, rabbit: 30 } as any)[it];
          this.hp = Math.min(100, this.hp + h * (settings.difficulty === 'story' ? 1.25 : 1));
          if (!FOOD.includes(it)) this.bleeding = false;
          bus.emit('healed', it);
        }
        this.over = '';
      } else if (this.over === 'swap' && this.overT >= this.overDur) this.over = '';
    }
    this.spread = damp(this.spread, 0, 6, dt);
    this.recoil = Math.max(0, this.recoil - dt);
  }
  // ---- being hurt
  grab(e: Enemy) {
    if (
      !this.alive ||
      this.inv > 0 ||
      this.act === 'grab' ||
      this.act === 'finisher' ||
      this.parried(e) ||
      this.act === 'takedown' ||
      G.mode !== 'play'
    )
      return false;
    this.grabber = e;
    this.guard = false;
    this.mv = null;
    this.struggle = 0;
    this.over = '';
    this.aiming = false;
    this.begin('grab', 'grappled');
    this.ch.an.set('both', 'grappled', { loop: true });
    sound.play('isa_hurt', { v: 0.8 });
    bus.emit('grabbed', e);
    G.cam.shake(0.4);
    return true;
  }
  release(win: boolean) {
    const e = this.grabber;
    this.grabber = null;
    bus.emit('struggle', -1);
    if (!this.alive) return;
    if (win && e) {
      this.begin('shove', 'shove');
      this.inv = 0.9;
      if (G.inv.has('knife')) {
        e.hit({
          dmg: 40,
          part: 'body',
          x: e.pos.x,
          y: e.pos.y + 1.3,
          z: e.pos.z,
          dx: Math.sin(this.yaw),
          dz: Math.cos(this.yaw),
          stagger: 80,
          kind: 'melee',
          heavy: false,
          weapon: 'knife',
        });
        sound.play('flesh', { v: 0.9 });
      } else e.shoved();
      G.cam.shake(0.3);
      G.input.rumble(0.7, 0.5, 140);
    } else this.end();
  }
  /** a blow met by a haft that has only just come up is turned, and whoever threw it is open */
  private parried(e: any) {
    const late = G.input.device === 'touch' ? 0.05 : 0;
    if (!this.guard || !e || this.guardAge > PARRY[settings.difficulty] + late || this.guardGap < 0.28) return false;
    if (Math.abs(wrap(yawOf(e.pos.x - this.pos.x, e.pos.z - this.pos.z) - this.yaw)) > 1.5) return false;
    this.yaw = yawOf(e.pos.x - this.pos.x, e.pos.z - this.pos.z);
    this.guard = false;
    G.input.aimToggle = false;
    this.begin('parry', this.way('parry'), { fade: 40 });
    this.inv = Math.max(this.inv, 0.5);
    this.stam = Math.min(100, this.stam + 14);
    this.guardGap = 9;
    const x = this.pos.x + Math.sin(this.yaw) * 0.6,
      z = this.pos.z + Math.cos(this.yaw) * 0.6;
    if (this.bare) {
      // his head is not where it was
      sound.play('whoosh', { v: 1, r: 0.7 });
      sound.play('cloth', { v: 0.8 });
    } else {
      G.stage.fx.sparks(x, this.pos.y + 1.45, z, 34, Math.sin(this.yaw) * 0.4, 0.6, Math.cos(this.yaw) * 0.4, 1.3);
      sound.play('clang', { v: 1, r: 1.25 });
      sound.play('anvil', { v: 0.5, r: 1.3 });
    }
    G.hitstop = Math.max(G.hitstop, 0.13);
    G.cam.punch = Math.max(G.cam.punch, 1.1);
    G.cam.shake(0.35);
    G.input.rumble(0.7, 0.9, 140);
    slowTime(0.34, 0.34);
    this.counterT = COUNTER;
    this.counterFoe = e;
    e.opened?.();
    bus.emit('parry', e);
    return true;
  }
  hit(
    dmg: number,
    x: number,
    z: number,
    o: { heavy?: boolean; bleed?: number; kind?: string; through?: boolean; red?: boolean; by?: any } = {},
  ) {
    if (!this.alive || G.mode !== 'play') return false;
    // nobody's arm goes through a wall
    if (
      o.by &&
      !o.by.isBoss &&
      !o.through &&
      o.kind !== 'shot' &&
      o.by.pos &&
      !G.world.col.clear(o.by.pos.x, o.by.pos.y + 1.15, o.by.pos.z, this.pos.x, this.pos.y + 1.15, this.pos.z, 'solid')
    )
      return false;
    if (this.inv > 0 && !o.through) {
      // it passed through where he was a moment ago
      if (
        (this.act === 'step' || this.act === 'dodge') &&
        this.actT < SLIP + (G.input.device === 'touch' ? 0.05 : 0) &&
        G.time - this.slipAt > 0.6 &&
        o.by
      ) {
        this.slipAt = G.time;
        slowTime(0.36, 0.32);
        this.inv = Math.max(this.inv, 0.45);
        this.counterT = COUNTER * 0.9;
        this.counterFoe = o.by;
        this.stam = Math.min(100, this.stam + 8);
        sound.play('whoosh', { v: 0.9, r: 0.6 });
        bus.emit('slip', o.by);
      }
      bus.emit('evaded');
      return false;
    }
    if (this.guard && o.kind !== 'shot' && !o.through && Math.abs(wrap(yawOf(x - this.pos.x, z - this.pos.z) - this.yaw)) < 1.5) {
      if (!o.red && this.parried(o.by)) return false;
      if (!o.red) {
        this.stam -= dmg * 1.15;
        if (this.bare) sound.play('hit', { v: 0.8, r: 0.8 });
        else {
          sound.play('wood', { v: 0.9 });
          sound.play('clang', { v: 0.35 });
        }
        G.cam.shake(0.3);
        G.input.rumble(0.5, 0.5, 110);
        this.vel.x += Math.sin(yawOf(this.pos.x - x, this.pos.z - z)) * 3.4;
        this.vel.z += Math.cos(yawOf(this.pos.x - x, this.pos.z - z)) * 3.4;
        this.noRegen = 0.8;
        bus.emit('blocked');
        if (this.stam > 0) {
          this.ch.an.set('both', this.way('blocked'), { loop: false, restart: true, fade: 30 });
          this.blockT = 0.3;
          this.hp = Math.max(1, this.hp - dmg * diff().taken * (this.bare ? 0.24 : 0.12));
          return false;
        }
        this.stam = 0;
        this.guard = false;
        o = { ...o, heavy: true };
        dmg *= 0.6;
      } else {
        this.guard = false;
        G.input.aimToggle = false;
      }
    }
    // the wall takes it
    if (o.kind === 'shot' && this.cv && !this.aiming && shields(this.cv, x, z)) {
      const s = this.cv,
        hx = this.pos.x - s.nx * 0.36,
        hz = this.pos.z - s.nz * 0.36;
      G.stage.fx.splinters(hx, this.pos.y + (s.low ? 0.8 : 1.3), hz, 12);
      sound.play('wood', { x: hx, y: this.pos.y + 1, z: hz, v: 1 });
      G.cam.shake(0.25);
      bus.emit('stopped');
      return false;
    }
    if (o.kind === 'shot' && this.cv) dmg *= 0.6;
    if (this.fin) return false;
    const d = dmg * diff().taken;
    this.hp -= d;
    this.knitT = 6;
    G.stats.damage += d;
    this.noRegen = 0.5;
    this.lastHurt = G.time;
    this.hurtK = Math.min(1, this.hurtK + 0.35 + d / 60);
    if (o.bleed && rnd.next() < o.bleed) {
      if (!this.bleeding) bus.emit('bleed');
      this.bleeding = true;
    }
    G.cam.shake(clamp(0.25 + d / 55));
    G.input.rumble(clamp(d / 35, 0.4, 1), 0.5, 200);
    sound.play(this.hp > 0 ? 'isa_hurt' : 'isa_die', { v: 0.85, gap: 0.25 });
    G.stage.fx.blood(this.pos.x, this.pos.y + 1.25, this.pos.z, this.pos.x - x, this.pos.z - z, 8);
    bus.emit('hurt', { x, z, d });
    if (this.over && d > 6) this.over = '';
    if (this.hp <= 0) {
      this.die();
      return true;
    }
    if (this.act === 'grab') return true;
    if (o.heavy || d > 13 || this.act === 'none' || (this.act === 'swing' && !this.mv?.heavy)) {
      if (this.act !== 'finisher' && this.act !== 'takedown' && this.act !== 'vault') {
        this.yaw = o.heavy ? yawOf(x - this.pos.x, z - this.pos.z) : this.yaw;
        this.mv = null;
        this.want = this.want2 = '';
        this.combo = 0;
        this.begin('hurt', d > 20 ? 'hithead' : 'hitchest', { rate: 1.15, fade: 20, layer: d > 9 ? 'both' : 'hi' });
        if (d <= 9) this.end();
        this.inv = Math.max(this.inv, 0.5);
      }
    }
    return true;
  }
  die() {
    this.hp = 0;
    this.alive = false;
    this.ch.ground = (x, z) => G.world.col.floor(x, z, this.pos.y, 0.4, 0.05).h;
    this.aiming = false;
    this.over = '';
    this.grabber = null;
    bus.emit('struggle', -1);
    this.begin('dead', 'death');
    this.vel.set(0, 0, 0);
    sound.sting('last_blow', 0);
    bus.emit('died');
  }
  private blockT = 0;
  /** Awakening: seconds until the Root in him starts closing what is open, and what it costs to have it done */
  knitT = 0;
  private knitCry = 0;
  private knit(dt: number) {
    if (!this.alive || G.mode !== 'play' || !G.inv.s.up.includes('awake')) return;
    this.knitT -= dt;
    if (this.knitT > 0 || this.hp >= 60) return;
    if (this.bleeding) this.bleeding = false;
    this.hp = Math.min(60, this.hp + 2.4 * dt);
    this.knitCry -= dt;
    if (this.knitCry < 0) {
      // every one of them near by can hear it being done
      this.knitCry = 2.6;
      sound.play('heart', { v: 0.45, wet: 0 });
      sound.play('hollow', { v: 0.12, r: 0.5, wet: 0.7 });
      G.pursuit.noise(this.pos.x, this.pos.z, 11, 'voice');
      const h = this.ch.bonePos('hips', new T.Vector3());
      G.stage.fx.embers(h.x, h.y + 0.2, h.z, 0.25, 2);
    }
  }
  private wounds(dt: number) {
    this.knit(dt);
    mudU.mudK.value =
      this.act === 'use' ? mudU.mudK.value : damp(mudU.mudK.value, this.mud > 0 ? 0.5 + 0.5 * this.mud : 0, 3, dt);
    if (this.bleeding && this.alive && G.mode === 'play') {
      if (this.hp > 18) this.hp -= dt * 0.55 * diff().taken;
    }
    this.wet = damp(this.wet, G.stage.rain.indoors(this.pos.x, this.pos.y + 1, this.pos.z) ? 0 : 1, 0.2, dt);
    if (this.alive && this.hp < 34) {
      this.beatT -= dt;
      if (this.beatT < 0) {
        this.beatT = 0.62 + this.hp / 60;
        sound.play('heart', { v: 0.75 - this.hp / 70, wet: 0 });
      }
    }
  }
  private steps(dt: number, real: number, W: any) {
    if (this.act === 'dodge' || this.act === 'step' || this.act === 'vault' || this.fin || real < 0.35) return;
    const an = this.ch.an;
    const p = an.phase * 2;
    if (Math.floor(p) !== this.stepP) {
      this.stepP = Math.floor(p);
      const s = W.surf(this.pos.x, this.pos.z, this.pos.y);
      const n =
        s === 'water'
          ? 'step_water'
          : s === 'wood'
            ? 'step_wood'
            : s === 'leaf' || s === 'grass'
              ? 'step_leaf'
              : s === 'dirt'
                ? 'step_dirt'
                : 'step_mud';
      const v = this.crouching ? 0.12 : real > 4.2 ? 0.75 : real > 2.2 ? 0.45 : 0.24;
      sound.play(n, { v: v * 0.9, wet: 0.05 });
      const r = this.crouching ? 1.5 : real > 4.2 ? 16 : real > 2.2 ? 10 : 4.5;
      const m = s === 'water' ? 1.35 : s === 'leaf' ? 1.2 : s === 'mud' ? 0.9 : 1;
      G.pursuit.noise(this.pos.x, this.pos.z, r * m, 'step');
      if (s === 'water') G.stage.fx.splash(this.pos.x, WATER, this.pos.z, real > 3 ? 8 : 4, real > 3 ? 1.2 : 0.7);
      else if (real > 4 && s !== 'wood') G.stage.fx.dust(this.pos.x, this.pos.y, this.pos.z, 1, 0.07, 0.16);
      if (G.pursuit.cover(this.pos.x, this.pos.z)) sound.play('rustle', { v: v * 0.7 });
    }
  }
  // ---- body
  private anim(dt: number) {
    const an = this.ch.an,
      w = this.weapon;
    const s = this.speed;
    let lyaw = 0;
    if (this.act === 'none' || this.act === 'cine') {
      const mvY = yawOf(this.vel.x, this.vel.z);
      let back = false;
      this.blockT -= dt;
      const eyes = G.cam.first && !this.walkTo && !this.disarm;
      if ((this.aiming || this.guard || (this.squared && s < 4.2) || (G.cam.first && !this.walkTo)) && s > 0.25) {
        let d = wrap(mvY - this.yaw);
        if (Math.abs(d) > 1.75) {
          d = wrap(d + Math.PI);
          back = true;
        }
        lyaw = clamp(d, -1.35, 1.35);
      }
      const limp = this.hp < 28 && !this.crouching;
      const mix: [string, number][] = [];
      let stride = 1.4;
      if (this.crouching) {
        const k = clamp(s / 0.6);
        mix.push(['crouch', 1 - k], ['crouchwalk', k]);
        stride = 1.44;
      } else {
        const wk = clamp(s / 0.7),
          j0 = clamp((s - 1.7) / 2.3),
          jg = j0 * j0 * (3 - 2 * j0),
          sp = clamp((s - 4.1) / 0.9);
        const wn = limp ? 'n_limp' : 'walk';
        mix.push(['idle', 1 - wk], [wn, wk * (1 - jg)], ['jog', jg * (1 - sp)], ['sprint', sp]);
        stride = 1.45 + 3.05 * jg + 0.6 * sp;
      }
      // turning on the spot with a weapon up: the feet step round instead of sliding
      const pivot = s < 0.3 && (this.aiming || this.guard || eyes) ? clamp((Math.abs(this.sway.rate) - 0.7) / 2.2) * 0.55 : 0;
      if (pivot > 0.02) {
        mix[0][1] = 1 - pivot;
        mix[1][1] = pivot;
        an.phase += Math.abs(this.sway.rate) * 0.22 * dt;
      }
      // he sets off on the foot that is already behind him
      if (s < 0.25 && pivot < 0.02) this.sway.still = true;
      else if (this.sway.still) {
        this.sway.still = false;
        an.phase = Math.floor(an.phase) + 1.08;
        this.stepP = Math.floor(an.phase * 2);
      }
      an.phase += (s / stride) * dt * (back ? -1 : 1);
      if (an.phase < 0) an.phase += 1000;
      if (s < 0.3) an.phase += dt * 0.0;
      const idle = mix[0][1] > 0.98;
      if (this.lying && !eyes) {
        an.set('both', 'mud_lie', { fade: 5 });
        lyaw = 0;
      } else if (this.cv && idle && !this.aiming && !this.guard && !eyes && !this.over && this.recoil <= 0) {
        an.set('both', this.cv.low ? 'cv_low' : 'cv_tall', { fade: 9 });
        lyaw = 0;
      } else {
        if (idle) an.set('lo', this.crouching ? 'crouch' : 'idle', { fade: 9 });
        else an.gait('lo', mix);
        if (this.over !== 'reload' && this.over !== 'heal' && this.recoil <= 0) {
          if (this.guard) {
            if (this.blockT <= 0) an.set('hi', this.bare && eyes ? 'f_fpb' : this.way('brace'), { fade: 24 });
            if (idle && this.blockT <= 0) an.set('lo', this.way('brace'), { fade: 14 });
          } else if (eyes && w.kind === 'melee' && s < 4.2 && (!this.bare || this.fightK > 0.15)) {
            // carried where his eyes can see it
            an.set('hi', this.bare ? 'f_fp' : 'guard', { fade: 8 });
          } else if (eyes && this.gun && !this.aiming && s < 4.2) {
            // the gun is held low and ready, where he can see it
            an.set('hi', w.id === 'shotgun' ? 'long_aim' : 'pistol', { fade: 8 });
          } else if (idle && this.fightK > 0.4 && w.kind === 'melee') {
            an.set('both', this.way('guard'), { fade: 9 });
          } else if (this.aiming) {
            an.set('hi', w.id === 'shotgun' ? 'long_aim' : 'pistol', { fade: 16 });
          } else if (w.id === 'shotgun' && s < 4.2) an.set('hi', 'long_idle', { fade: 9 });
          else if (idle) an.set('hi', this.crouching ? 'crouch' : 'idle', { fade: 9 });
          else an.gait('hi', mix);
        }
      }
    }
    this.legYaw = damp(this.legYaw, lyaw, 10, dt);
    const aimP = this.aiming ? G.cam.pitch + G.cam.kickP * 0.6 : 0;
    this.pitch = damp(this.pitch, aimP, 16, dt);
    this.ch.g.position.copy(this.pos);
    this.ch.g.position.y += this.feet.drop;
    if (this.act === 'grab') this.ch.g.position.y += 0;
    let turn = 0;
    if (this.act === 'swing' && this.mv?.spin) {
      const f = clamp((this.actT * this.mv.rate - this.mv.hit + 0.06) / (this.mv.to! - this.mv.hit + 0.06));
      turn = f * f * (3 - 2 * f) * Math.PI * 2;
    }
    this.ch.g.rotation.set(0, this.yaw + this.legYaw + turn, 0);
    this.ch.morph(
      'strain',
      (this.act === 'swing' && this.mv?.heavy) ||
        (this.act === 'finisher' && this.fin?.f.id !== 'mercy' && !this.fin?.f.slow) ||
        this.act === 'grab'
        ? 1
        : this.act === 'swing' || this.act === 'parry' || this.guard
          ? 0.6
          : this.hp < 30
            ? 0.3
            : 0,
    );
    this.ch.morph(
      'mouth',
      this.act === 'hurt' || this.act === 'grab' || !this.alive
        ? 0.6
        : this.act === 'swing' && this.mv?.heavy
          ? 0.7
          : this.stam < 25
            ? 0.25
            : 0,
    );
    this.ch.update(dt);
    this.live(dt, s);
    const own =
      (this.act === 'none' || this.act === 'swing' || this.act === 'parry') &&
      this.alive &&
      !this.lying &&
      !this.fin &&
      !this.walkTo &&
      this.pos.y > WATER - 0.25 &&
      G.mode === 'play';
    if (own || this.feet.drop < -0.002) {
      this.ch.g.updateMatrixWorld(true);
      this.feet.update(dt, this.pos.y, this.yaw + this.legYaw, own, (x, z) => G.world.col.floor(x, z, this.pos.y, 0.42, 0.03).h);
    }
    const c = this.corr[w.id];
    const ak = (this.aimW = damp(this.aimW, this.aiming ? 1 : 0, 14, dt));
    if (ak > 0.01 && c && this.ch.body.visible !== undefined)
      spineTwist(an, c[0] * ak - this.legYaw, (this.pitch + c[1]) * ak, this.yaw);
    else {
      // in first person the hammer rides up into the bottom of the picture
      const see = G.cam.first && this.act === 'none' && !this.disarm && !this.over && s < 4.2;
      const up = (this.carry = damp(
        this.carry,
        !see
          ? 0
          : this.gun
            ? clamp(G.cam.pitch, -0.8, 0.8) * 0.9 - 0.13
            : (this.bare ? 0 : 0.34) + clamp(G.cam.pitch, -0.6, 0.6) * 0.7,
        9,
        dt,
      ));
      if (Math.abs(this.legYaw) > 0.01 || Math.abs(up) > 0.01) spineTwist(an, -this.legYaw, up, this.yaw);
    }
    const eq =
      this.fin && !this.fin.f.hammer
        ? this.fin.f.tool || ''
        : this.act === 'swing' || this.act === 'finisher' || (this.act === 'use' && this.useAnim?.clip === 'hammer1')
          ? w.kind === 'melee' && this.act !== 'finisher'
            ? w.id
            : 'hammer'
          : this.over === 'heal' ||
              this.act === 'dodge' ||
              this.act === 'vault' ||
              (this.act === 'use' && this.useAnim?.clip !== 'forge')
            ? ''
            : this.act === 'use'
              ? 'hammer'
              : w.id;
    // rain soaks him in under a minute; under a roof he dries slowly. Wind reaches only what is out of doors
    const rk = this.wet > 0.5 ? G.pursuit.rainK() : 0;
    soak.value = Math.max(0, Math.min(1, soak.value + dt * (rk > 0.08 ? rk / 40 : -1 / 110)));
    this.ch.drawn?.cloth(dt, this.wet * (0.28 + 0.85 * G.pursuit.rainK()));
    if (this.disarm) this.setModels('');
    else this.setModels(eq);
    if (this.lantern) {
      this.lampMesh.getWorldPosition(v1);
      this.lampSrc.x = v1.x + Math.sin(this.yaw) * 0.75;
      this.lampSrc.y = v1.y + 0.3;
      this.lampSrc.z = v1.z + Math.cos(this.yaw) * 0.75;
    }
    void UP;
  }
  /** the weight of him: he banks into a turn, leans into a start, sits back into a stop, looks where the view looks, and breathes */
  private live(dt: number, s: number) {
    const S = this.sway,
      an = this.ch.an,
      free = this.act === 'none' && !this.fin && this.alive;
    const t = Math.max(dt, 1e-3);
    if (dt > 1e-3) {
      S.rate = damp(S.rate, clamp(wrap(this.yaw - S.yaw) / t, -9, 9), 14, dt);
      S.acc = damp(S.acc, clamp((s - S.sp) / t, -16, 16), 11, dt);
    }
    S.yaw = this.yaw;
    S.sp = s;
    const k = (free ? 1 : 0) * (1 - this.aimW) * (1 - G.cam.fp) * (this.crouching ? 0.5 : 1);
    S.roll = damp(S.roll, clamp(S.rate * clamp((s - 1) / 3) * 0.05, -0.2, 0.2) * k, 9, dt);
    S.push = damp(S.push, clamp(S.acc * 0.013, -0.13, 0.15) * k, 9, dt);
    let d = wrap(G.cam.yaw - this.yaw),
      dip = 0;
    // left alone with something worth looking at, he looks at it
    const it = free && G.mode === 'play' && G.time - this.lastLook > 1.5 && s < 2.5 ? this.foe || G.use.cur : null;
    if (it) {
      const ix = (it.pos ? it.pos.x : it.x) - this.pos.x,
        iz = (it.pos ? it.pos.z : it.z) - this.pos.z,
        q = wrap(yawOf(ix, iz) - this.yaw);
      if (Math.abs(q) < 1.5) {
        d = q;
        if (!it.pos && it.y !== undefined)
          dip = clamp(Math.atan2(it.y - this.pos.y - 1.6, Math.hypot(ix, iz) + 0.2) * 0.6, -0.4, 0.2);
      }
    }
    const see = free && !this.walkTo && G.mode === 'play' && !this.guard && Math.abs(d) < 2.1;
    S.look = damp(S.look, see ? clamp(d, -0.85, 0.85) * (1 - this.aimW) * (1 - G.cam.fp) : 0, 5, dt);
    S.tilt = damp(S.tilt, see ? clamp(dip || G.cam.pitch + 0.05, -0.4, 0.35) * 0.6 * (1 - this.aimW) * (1 - G.cam.fp) : 0, 5, dt);
    const tired = 1 - this.stam / 100;
    S.br += dt * (1.7 + tired * 3.6);
    if (!this.alive || this.freeze) return;
    an.root.updateWorldMatrix(true, true);
    const y = this.yaw + this.legYaw,
      f = v1.set(Math.sin(y), 0, Math.cos(y)).clone(),
      r = v1.set(Math.cos(y), 0, -Math.sin(y)).clone();
    if (Math.abs(S.roll) > 0.002) {
      twist(an, 'hips', f, -S.roll * 0.55);
      twist(an, 'spine_001', f, -S.roll * 0.45);
      twist(an, 'neck', f, S.roll * 0.7);
    }
    // standing easy, his feet come in under him; a fight sets them wide again
    S.easy = damp(
      S.easy,
      free && !this.guard && !this.crouching ? (1 - clamp(s / 0.7)) * (1 - this.fightK) * (1 - this.aimW) : 0,
      6,
      dt,
    );
    if (S.easy > 0.01) {
      twist(an, 'thigh_L', f, -0.08 * S.easy);
      twist(an, 'thigh_R', f, 0.08 * S.easy);
    }
    if (Math.abs(S.push) > 0.002) {
      twist(an, 'spine_001', r, S.push * 0.6);
      twist(an, 'spine_002', r, S.push * 0.4);
    }
    // a long gun held across him still rides with his stride
    if (free && this.weapon.id === 'shotgun' && s > 0.4 && s < 4.2 && this.aimW < 0.5) {
      const p = an.phase * Math.PI * 2,
        m = clamp(s / 3.4);
      twist(an, 'spine_002', UP, Math.sin(p) * 0.085 * m);
      twist(an, 'spine_002', r, Math.cos(p * 2) * 0.03 * m);
    }
    // run out of breath, he folds over it until it comes back
    S.spent = damp(
      S.spent,
      free && !this.guard && !this.crouching
        ? clamp((tired - 0.62) / 0.33) * (1 - this.fightK * 0.7) * (1 - clamp((s - 3) / 2))
        : 0,
      2.6,
      dt,
    );
    if (S.spent > 0.01) {
      twist(an, 'spine_001', r, 0.16 * S.spent);
      twist(an, 'spine_002', r, 0.14 * S.spent);
      twist(an, 'neck', r, -0.16 * S.spent);
    }
    if (free) twist(an, 'spine_003', r, -Math.sin(S.br) * (0.012 + 0.03 * tired) * (1 - this.aimW));
    if (Math.abs(S.look) + Math.abs(S.tilt) > 0.004) {
      twist(an, 'neck', UP, S.look * 0.4);
      twist(an, 'head', UP, S.look * 0.5);
      twist(an, 'head', r, -S.tilt);
    }
  }
  private aimW = 0;
  private plantT = -1;
  private feet!: Feet;
  private carry = 0;
  disarm = false;
  private setModels(id: string) {
    if (id === this.shown) {
      for (const k in this.stow)
        this.stow[k].visible = !this.disarm && G.inv.has(k) && k !== id && !(k === 'shotgun' && this.aimW > 0.3);
      return;
    }
    this.shown = id;
    for (const k in this.models) this.models[k].visible = k === id;
    for (const k in this.stow) this.stow[k].visible = !this.disarm && G.inv.has(k) && k !== id;
  }
}

void GAP;
