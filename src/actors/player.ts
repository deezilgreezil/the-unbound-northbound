import * as T from 'three';
import { G, later } from '../game/ctx';
import { Character } from './character';
import { UP, spineTwist } from './pose';
import { WEAPONS, type Weapon } from '../game/items';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { diff, settings } from '../core/settings';
import { clamp, damp, dampAngle, dist2, rnd, wrap, yawOf } from '../core/math';
import { WATER } from '../world/terrain';
import type { Enemy, HitInfo } from './enemy';
type Act =
  | 'none'
  | 'dodge'
  | 'light'
  | 'heavy'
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
const v1 = new T.Vector3(),
  v2 = new T.Vector3();
/** Isaiah Freeman: movement, gunplay, hammer work, wounds. */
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
  act: Act = 'none';
  actT = 0;
  actDur = 1;
  private marks = 0;
  combo = 0;
  private buf = 0;
  private bufKind: 'fire' | 'heavy' = 'fire';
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
    for (const [id, w] of Object.entries(WEAPONS)) {
      const a = (G.world.at as any)[w.model[0]];
      const m = new T.Mesh(a.geo[w.model[1]], a.mat);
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
    st('shotgun', 'spine_002', [-0.2, -0.1, -0.165], [-Math.PI / 2, 0.8, 0]);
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
    this.lampSrc = G.world.lights.add(0, 0, 0, 0xffab5a, 5, 10, { flicker: 0.1, prio: 3, on: false });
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
    return WEAPONS[G.inv.s.equip] || WEAPONS.hammer;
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
    this.over = '';
    this.alive = true;
    this.aiming = false;
    this.crouching = false;
    this.hurtK = 0;
    this.grabber = null;
    this.vault = null;
    this.inv = 0;
    this.freeze = false;
    this.walkTo = null;
    this.useAnim = null;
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
    if (!id || !G.inv.has(id) || G.inv.s.equip === id) return;
    G.inv.s.equip = id;
    this.over = 'swap';
    this.overT = 0;
    this.overDur = 0.32;
    this.cool = 0.25;
    sound.play(WEAPONS[id].kind === 'gun' ? 'cock' : 'cloth', { v: 0.5 });
    bus.emit('equip', id);
  }
  cycle(d: number) {
    const q = G.inv.s.quick.filter(Boolean);
    if (q.length < 2) return;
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
    this.buf = Math.max(0, this.buf - dt);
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
    const cy = G.cam.yaw;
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
    const water = clamp((WATER - this.pos.y) / 0.6);
    const hurt = this.hp < 28 ? 0.78 : 1;
    let sprint = false;
    const canMove = this.act === 'none' || (this.act === 'hurt' && this.actT > 0.35);
    let tgt = 0;
    if (canMove && mag > 0.05) {
      sprint = live && I.down.has('sprint') && !this.aiming && !this.over && this.stam > 1 && mag > 0.7;
      if (sprint && this.crouching) this.crouching = false;
      const an = I.device === 'kbm' ? 1 : mag;
      tgt = this.crouching
        ? 1.35 * an
        : this.aiming
          ? 1.25 * an
          : sprint
            ? 5.3
            : an < 0.6
              ? 1.7 * clamp(an / 0.55, 0.4, 1)
              : 3.4 * clamp(an, 0.8, 1);
      tgt *= hurt * (1 - 0.5 * water);
      if (this.over) tgt = Math.min(tgt, 1.9);
    }
    if (sprint) {
      this.stam = Math.max(0, this.stam - dt * 11);
      this.noRegen = 0.7;
    } else if (this.noRegen <= 0) this.stam = Math.min(100, this.stam + dt * (this.speed < 0.5 ? 26 : 17));
    const k = tgt > 0 ? 10 : 12;
    this.vel.x = damp(this.vel.x, dx * tgt, k, dt);
    this.vel.z = damp(this.vel.z, dz * tgt, k, dt);
    if (!canMove) this.actionMove(dt);
    const ox = this.pos.x,
      oz = this.pos.z;
    if (this.act !== 'vault' && this.act !== 'grab') {
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      W.col.resolve(this.pos, 0.3, this.crouching ? 1.05 : 1.7);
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
    if (canMove) {
      if (this.aiming) this.yaw = dampAngle(this.yaw, cy, 20, dt);
      else if (tgt > 0.1) this.yaw = dampAngle(this.yaw, yawOf(this.vel.x, this.vel.z), this.crouching ? 9 : 12, dt);
    }
    this.actions(dt);
    this.steps(dt, real, W);
    this.wounds(dt);
    this.assist(dt);
    this.anim(dt);
  }
  private controls(dt: number) {
    const I = G.input,
      H = I.hit;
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
    this.aiming =
      I.down.has('aim') && this.gun && (free || this.act === 'hurt') && this.over !== 'reload' && this.over !== 'heal';
    if (this.aiming && !was) {
      sound.play('cloth', { v: 0.35 });
      this.snapAim();
    }
    if (!this.gun && I.device === 'touch') I.aimToggle = false;
    if (H.has('crouch') && free) this.crouching = !this.crouching;
    if (H.has('shoulder')) G.cam.side *= -1;
    if (H.has('lantern')) this.setLamp(!this.lantern);
    if (H.has('next')) this.cycle(1);
    if (H.has('prev')) this.cycle(-1);
    for (let i = 0; i < 4; i++) if (H.has(('slot' + (i + 1)) as any)) this.equip(G.inv.s.quick[i]);
    if (H.has('heal')) this.startHeal();
    if (H.has('reload')) this.startReload();
    if (H.has('lure') && free) this.lure();
    if (H.has('dodge')) {
      if (free || (this.act === 'light' && this.actT > 0.42) || (this.act === 'hurt' && this.actT > 0.3)) this.tryDodge();
    }
    if (H.has('melee') || H.has('heavy')) {
      this.buf = 0.28;
      this.bufKind = H.has('heavy') ? 'heavy' : 'fire';
    }
    if (this.gun && !H.has('melee') && !H.has('heavy')) {
      if (I.down.has('fire') && H.has('fire') && !this.aiming && I.device !== 'kbm' && free) {
        this.snapAim();
        this.fire();
      } else if (H.has('fire')) this.fire();
    } else if (!this.gun && H.has('fire')) {
      this.buf = 0.28;
      this.bufKind = 'fire';
    }
    if (!this.gun && I.down.has('aim') && H.has('fire')) this.bufKind = 'heavy';
    if (this.buf > 0) this.tryMelee();
    void dt;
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
    if (!this.aiming || settings.aimAssist <= 0) return 1;
    const n = this.near(0.16);
    return n ? 1 - 0.55 * settings.aimAssist * (1 - Math.hypot(n.dy, n.dp) / 0.16) : 1;
  }
  private snapAim() {
    if (settings.aimAssist <= 0 || G.input.device === 'kbm') return;
    const n = this.near(0.3 + 0.35 * settings.aimAssist);
    if (n) {
      G.cam.yaw = wrap(G.cam.yaw + n.dy * 0.92);
      G.cam.pitch += n.dp * 0.92;
    }
  }
  private assist(dt: number) {
    if (!this.aiming || settings.aimAssist <= 0) return;
    const n = this.near(0.13);
    if (n && (G.input.device !== 'kbm' || settings.aimAssist > 0.5)) {
      const k = settings.aimAssist * 2.4 * dt;
      G.cam.yaw = wrap(G.cam.yaw + n.dy * k);
      G.cam.pitch += n.dp * k;
    }
  }
  // ---- melee
  private pickTarget(): Enemy | null {
    let best: any = null,
      bs = 1e9;
    const mvx = G.input.mx,
      mvy = G.input.my;
    const dir =
      Math.hypot(mvx, mvy) > 0.3
        ? yawOf(Math.sin(G.cam.yaw) * mvy - Math.cos(G.cam.yaw) * mvx, Math.cos(G.cam.yaw) * mvy + Math.sin(G.cam.yaw) * mvx)
        : G.cam.yaw;
    const L: any[] = [...G.enemies];
    if (G.boss?.active) L.push(G.boss);
    for (const e of L) {
      if (!e.alive) continue;
      const dx = e.pos.x - this.pos.x,
        dz = e.pos.z - this.pos.z,
        d = Math.hypot(dx, dz) - (e.radius - 0.35);
      if (d > 3) continue;
      const a = Math.abs(wrap(yawOf(dx, dz) - dir));
      if (a > 1.7) continue;
      const s = d + a * 1.1;
      if (s < bs) {
        bs = s;
        best = e;
      }
    }
    return best;
  }
  private tryMelee() {
    const w = this.weapon.kind === 'melee' ? this.weapon : WEAPONS.hammer;
    const chain = this.act === 'light' && this.actT > 0.46 / w.rate;
    if (!(this.act === 'none' || chain) || this.over === 'swap') return;
    this.buf = 0;
    this.over = '';
    this.aiming = false;
    const t = (this.target = this.pickTarget());
    if (t && !(t as any).isBoss) {
      const d = dist2(t.pos.x, t.pos.z, this.pos.x, this.pos.z);
      if (t.kneeling && d < 2.1) return this.finisher(t);
      if (d < 1.7 && t.canTakedown(this.pos.x, this.pos.z)) return this.takedown(t);
    }
    if (t) this.yaw = yawOf(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
    else this.yaw = G.cam.yaw;
    const hv = this.bufKind === 'heavy';
    if (hv && this.stam < 12) return;
    this.stam -= hv ? 20 : 5;
    this.noRegen = 0.6;
    if (hv) this.begin('heavy', 'heavy', { rate: w.rate });
    else {
      this.combo = chain ? (this.combo + 1) % 2 : 0;
      this.begin('light', this.combo ? 'hammer2' : 'hammer1', { rate: 1.08 * w.rate });
    }
    if (hv) sound.play('isa_effort', { v: 0.5 });
    this.crouching = false;
  }
  private meleeHit(hv: boolean) {
    const w = this.weapon.kind === 'melee' ? this.weapon : WEAPONS.hammer;
    const reach = w.range + (hv ? 0.2 : 0);
    const fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw);
    let dmg = hv ? w.heavy! : w.dmg;
    const dur = G.inv.s.dur[w.id] ?? 100;
    if (w.wear && dur < 25) dmg *= 0.7;
    if (w.id === 'hammer' && G.inv.up('reinforce')) dmg *= 1.25;
    let any = false;
    const L: any[] = [...G.enemies];
    if (G.boss?.active) L.push(G.boss);
    for (const e of L) {
      if (!e.alive) continue;
      const dx = e.pos.x - this.pos.x,
        dz = e.pos.z - this.pos.z,
        d = Math.hypot(dx, dz);
      if (d - (e.radius - 0.35) > reach || Math.abs(e.pos.y - this.pos.y) > 1.6) continue;
      const a = Math.abs(wrap(yawOf(dx, dz) - this.yaw));
      if (a > (hv ? 0.75 : 0.95)) continue;
      if (!G.world.col.clear(this.pos.x, this.pos.y + 1.1, this.pos.z, e.pos.x, e.pos.y + 1, e.pos.z, 'solid')) continue;
      const pt = v2.set(e.pos.x - (dx / d) * 0.25, this.pos.y + (hv ? 1.35 : 1.25), e.pos.z - (dz / d) * 0.25);
      const part = e.meleePart ? e.meleePart(hv) : hv ? 'head' : rnd.next() < 0.28 ? 'head' : 'body';
      e.hit({
        dmg: dmg * (part === 'head' && !e.isBoss ? w.head : 1),
        part,
        x: pt.x,
        y: pt.y,
        z: pt.z,
        dx: fx,
        dz: fz,
        stagger: w.stagger * (hv ? 2.1 * (G.inv.up('collar') ? 1.35 : 1) : 1),
        kind: 'melee',
        heavy: hv,
        weapon: w.id,
      });
      any = true;
      if (!hv) break;
    }
    if (any) {
      G.hitstop = hv ? 0.09 : 0.055;
      G.cam.shake(hv ? 0.42 : 0.26);
      G.input.rumble(hv ? 0.9 : 0.55, 0.4, hv ? 160 : 90);
      if (G.inv.wear(w.id, hv ? 1.6 : 1)) sound.play('wood', { v: 0.8 });
      G.pursuit.noise(this.pos.x, this.pos.z, w.noise + 4, 'hit');
    } else {
      const h = G.world.col.ray(this.pos.x, this.pos.y + 1.15, this.pos.z, fx, -0.05, fz, reach, 'solid');
      if (h) {
        const iron = h.col?.surf === 'iron' || h.col?.tag === 'gate';
        bus.emit('struck', { ...h, heavy: hv, weapon: w.id });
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
    }
  }
  private finisher(e: Enemy) {
    this.target = e;
    this.yaw = yawOf(e.pos.x - this.pos.x, e.pos.z - this.pos.z);
    this.begin('finisher', 'finisher');
    e.locked = 2;
    this.inv = 1.4;
    sound.play('isa_effort', { v: 0.6 });
    bus.emit('finisher');
  }
  private takedown(e: Enemy) {
    this.target = e;
    this.crouching = false;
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
    const o = id ? [id] : this.bleeding || need > 35 ? ['salve', 'cloth', 'bread'] : ['cloth', 'bread', 'salve'];
    const it = o.find((q) => G.inv.has(q));
    if (!it || (need < 2 && !this.bleeding)) {
      bus.emit('toast', need < 2 && !this.bleeding ? 'He is not hurt.' : 'Nothing left to treat the wound with.');
      return;
    }
    this.healId = it;
    this.over = 'heal';
    this.overT = 0;
    this.overDur = it === 'bread' ? 1.1 : 1.55;
    this.aiming = false;
    G.input.aimToggle = false;
    this.ch.an.set('hi', 'heal', { loop: false, restart: true, rate: this.ch.an.dur('heal') / this.overDur });
    sound.play('cloth', { v: 0.8 });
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
  private tryDodge() {
    const I = G.input;
    if (Math.hypot(I.mx, I.my) < 0.2 || I.my > 0.55) {
      const v = this.findVault();
      if (v) {
        this.vault = v;
        this.begin('vault', 'vault');
        this.yaw = yawOf(v.bx - v.ax, v.bz - v.az);
        this.inv = 0.3;
        sound.play('cloth', { v: 0.7 });
        sound.play('wood', { v: 0.4, delay: 0.2 });
        return;
      }
    }
    if (this.stam < 14) {
      sound.play('breath', { v: 0.5, gap: 1.5 });
      return;
    }
    this.stam -= 18;
    this.noRegen = 0.8;
    const cy = G.cam.yaw;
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
    this.begin('dodge', 'roll', { rate: 1.85, fade: 22 });
    this.inv = 0.42;
    sound.play('cloth', { v: 0.8 });
    G.pursuit.noise(this.pos.x, this.pos.z, 6, 'step');
  }
  findVault() {
    const fx = Math.sin(this.yaw),
      fz = Math.cos(this.yaw),
      W = G.world.col;
    const h = W.ray(this.pos.x, this.pos.y + 0.75, this.pos.z, fx, 0, fz, 0.95, 'solid', false);
    if (!h?.col || !h.col.vault || h.col.y1 - this.pos.y > 1.3) return null;
    for (let d = 0.7; d < 2.4; d += 0.2) {
      const x = h.x + fx * d,
        z = h.z + fz * d,
        y = W.floor(x, z, this.pos.y, 0.7).h;
      if (!W.blocked(x, z, y, 0.32, 1.6) && Math.abs(y - this.pos.y) < 1.2)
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
    } else if (this.act === 'light' || this.act === 'heavy') {
      const t = this.target;
      const d = t ? dist2(t.pos.x, t.pos.z, this.pos.x, this.pos.z) - (t.radius - 0.35) : 9;
      const hitAt = this.act === 'heavy' ? 0.66 : 0.34;
      s = this.actT < hitAt ? (t ? clamp((d - 1.05) * 4.2, 0, 4.2) : 1.1) : 0;
    } else if (this.act === 'hurt') s = -1.6 * Math.max(0, 1 - this.actT * 4);
    this.vel.x = damp(this.vel.x, Math.sin(dir) * s, 22, dt);
    this.vel.z = damp(this.vel.z, Math.cos(dir) * s, 22, dt);
  }
  private actions(dt: number) {
    const t = this.actT,
      d = this.actDur;
    const mark = (n: number, at: number, f: () => void) => {
      if (!(this.marks & (1 << n)) && t >= at) {
        this.marks |= 1 << n;
        f();
      }
    };
    const r = this.weapon.kind === 'melee' ? this.weapon.rate : 1;
    switch (this.act) {
      case 'light': {
        const h = (this.combo ? 0.31 : 0.34) / 1.08 / r;
        mark(0, h - 0.13, () => sound.play('whoosh', { v: 0.5 }));
        mark(1, h, () => this.meleeHit(false));
        if (t > d * 0.86 || (t > d * 0.62 && Math.hypot(G.input.mx, G.input.my) > 0.3)) this.end();
        break;
      }
      case 'heavy':
        mark(0, 0.5 / r, () => sound.play('whoosh', { v: 0.8, r: 0.8 }));
        mark(1, 0.66 / r, () => this.meleeHit(true));
        if (t > d * 0.9) this.end();
        break;
      case 'finisher':
        mark(0, 0.6, () => sound.play('whoosh', { v: 0.9, r: 0.75 }));
        mark(1, 0.78, () => {
          const e = this.target!;
          e.finish(this);
          G.hitstop = 0.12;
          G.cam.shake(0.6);
          G.input.rumble(1, 0.8, 220);
          G.inv.wear('hammer', 1);
        });
        if (t > d * 0.95) this.end();
        break;
      case 'takedown':
        if (t > d * 0.96) this.end();
        break;
      case 'dodge':
        if (t > d * 0.86) this.end();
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
          const h = ({ salve: 45, cloth: 10, bread: 18 } as any)[it];
          this.hp = Math.min(100, this.hp + h * (settings.difficulty === 'story' ? 1.25 : 1));
          if (it !== 'bread') this.bleeding = false;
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
      this.act === 'takedown' ||
      G.mode !== 'play'
    )
      return false;
    this.grabber = e;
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
  hit(dmg: number, x: number, z: number, o: { heavy?: boolean; bleed?: number; kind?: string; through?: boolean } = {}) {
    if (!this.alive || G.mode !== 'play') return false;
    if (this.inv > 0 && !o.through) {
      bus.emit('evaded');
      return false;
    }
    const d = dmg * diff().taken;
    this.hp -= d;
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
    if (o.heavy || d > 13 || this.act === 'none') {
      if (this.act !== 'finisher' && this.act !== 'takedown' && this.act !== 'vault') {
        this.yaw = o.heavy ? yawOf(x - this.pos.x, z - this.pos.z) : this.yaw;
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
    this.aiming = false;
    this.over = '';
    this.grabber = null;
    bus.emit('struggle', -1);
    this.begin('dead', 'death');
    this.vel.set(0, 0, 0);
    bus.emit('died');
  }
  private wounds(dt: number) {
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
    if (this.act === 'dodge' || this.act === 'vault' || real < 0.35) return;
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
      if (this.aiming && s > 0.25) {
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
          jg = clamp((s - 1.9) / 1.1),
          sp = clamp((s - 4.1) / 0.9);
        const wn = limp ? 'n_limp' : 'walk';
        mix.push(['idle', 1 - wk], [wn, wk * (1 - jg)], ['jog', jg * (1 - sp)], ['sprint', sp]);
        stride = 1.4 + (3.9 - 1.4) * jg + 0.7 * sp;
      }
      an.phase += (s / stride) * dt * (back ? -1 : 1);
      if (an.phase < 0) an.phase += 1000;
      if (s < 0.3) an.phase += dt * 0.0;
      const idle = mix[0][1] > 0.98;
      if (idle) an.set('lo', this.crouching ? 'crouch' : 'idle', { fade: 9 });
      else an.gait('lo', mix);
      if (this.over !== 'reload' && this.over !== 'heal' && this.recoil <= 0) {
        if (this.aiming) {
          an.set('hi', w.id === 'shotgun' ? 'long_aim' : 'pistol', { fade: 16 });
        } else if (w.id === 'shotgun' && s < 4.2) an.set('hi', 'long_idle', { fade: 9 });
        else if (idle) an.set('hi', this.crouching ? 'crouch' : 'idle', { fade: 9 });
        else an.gait('hi', mix);
      }
    }
    this.legYaw = damp(this.legYaw, lyaw, 10, dt);
    const aimP = this.aiming ? G.cam.pitch + G.cam.kickP * 0.6 : 0;
    this.pitch = damp(this.pitch, aimP, 16, dt);
    this.ch.g.position.copy(this.pos);
    if (this.act === 'grab') this.ch.g.position.y += 0;
    this.ch.g.rotation.set(0, this.yaw + this.legYaw, 0);
    this.ch.morph(
      'strain',
      this.act === 'heavy' || this.act === 'finisher' || this.act === 'grab'
        ? 0.9
        : this.act === 'light'
          ? 0.5
          : this.hp < 30
            ? 0.3
            : 0,
    );
    this.ch.morph('mouth', this.act === 'hurt' || this.act === 'grab' || !this.alive ? 0.6 : this.stam < 25 ? 0.25 : 0);
    this.ch.update(dt);
    const c = this.corr[w.id];
    const ak = (this.aimW = damp(this.aimW, this.aiming ? 1 : 0, 14, dt));
    if (ak > 0.01 && c && this.ch.body.visible !== undefined)
      spineTwist(an, c[0] * ak - this.legYaw, (this.pitch + c[1]) * ak, this.yaw);
    else if (Math.abs(this.legYaw) > 0.01) spineTwist(an, -this.legYaw, 0, this.yaw);
    const eq =
      this.act === 'light' ||
      this.act === 'heavy' ||
      this.act === 'finisher' ||
      (this.act === 'use' && this.useAnim?.clip === 'hammer1')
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
  private aimW = 0;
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
