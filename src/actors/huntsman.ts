import * as T from 'three';
import { G, later } from '../game/ctx';
import { Character } from './character';
import { rayCapsule, type HitInfo } from './enemy';
import type { Trap } from './trap';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { clamp, damp, dist2, rnd, turnTo, wrap, yawOf } from '../core/math';
import { diff } from '../core/settings';
const A = new T.Vector3(),
  B = new T.Vector3();
interface Blow {
  clip: string;
  hit: number;
  reach: number;
  arc: number;
  dmg: number;
  sp: number;
  red?: boolean;
  next?: string;
  bone?: string;
}
/** what he does with a rifle when it is empty */
const MAN: Record<string, Blow> = {
  swing: { clip: 'o_swing', hit: 0.62, reach: 2.0, arc: 1.0, dmg: 17, sp: 3.6, next: 'back' },
  back: { clip: 'o_back', hit: 0.44, reach: 2.0, arc: 1.2, dmg: 15, sp: 3.2, next: 'kick' },
  heavy: { clip: 'o_heavy', hit: 0.98, reach: 2.05, arc: 0.7, dmg: 29, sp: 3.4, red: true },
  kick: { clip: 'o_kick', hit: 0.42, reach: 1.75, arc: 0.7, dmg: 9, sp: 2.4, bone: 'foot_R' },
};
/** and with his hands, after */
const BEAST: Record<string, Blow> = {
  slash: { clip: 'x_slash', hit: 0.56, reach: 2.35, arc: 1.2, dmg: 21, sp: 5.2, next: 'rake' },
  rake: { clip: 'x_back', hit: 0.46, reach: 2.35, arc: 1.25, dmg: 19, sp: 4.6, bone: 'hand_L', next: 'slash' },
};
const OUT = 1.2;
/** GIDEON CROWE. First a careful man with a rifle, standing where nobody can reach him. Then, when that is taken away, what was in the needle: no eyes to speak of, and ears that can find a held breath. */
export class Huntsman {
  id = 'crowe';
  isBoss = true;
  /** which kill belongs to him */
  fin = 'jaws';
  ch: Character;
  gun: T.Mesh | null;
  pos = new T.Vector3();
  vel = new T.Vector3();
  yaw = 0;
  radius = 0.42;
  alive = true;
  active = false;
  dark = false;
  kneeling = false;
  solid = true;
  hiddenFoe = false;
  form: 'man' | 'beast' = 'man';
  at: 'perch' | 'ground' = 'perch';
  act = 'idle';
  actT = 0;
  actDur = 1;
  hp = 400;
  max = 400;
  phase = 1;
  cd = 2.2;
  speed = 0;
  tellT = 0;
  tellRed = false;
  opt = { id: 'crowe' };
  know = { x: 0, z: 0, t: 0 };
  locked = 0;
  ride: T.Vector3 | null = null;
  /** where he last heard something, and how sure he is of it */
  ear = { x: 0, z: 0 };
  sure = 0;
  private marks = 0;
  private stun = 0;
  private turned = 0;
  private body = 0;
  private blow = '';
  private n = 0;
  private stepP = 0;
  private aim = new T.Vector3();
  private goal = { x: 0, z: 0 };
  private wait = 0;
  private strafe = 1;
  private strafeT = 0;
  private lamp: any;
  private beaten0 = false;
  private drops = 0;
  private quiet = 0;
  private from = { x: 0, z: 0 };
  private off: () => void;
  constructor(
    public home: { x: number; z: number; r: number },
    private traps: () => Trap[],
  ) {
    this.ch = new Character('crowe', G.scene, 1.04);
    this.gun = new T.Mesh(G.world.at.guns.geo.shotgun, G.world.at.guns.mat);
    this.gun.castShadow = true;
    this.ch.hold(this.gun, 'long');
    this.lamp = G.world.lights.add(0, 0, 0, 0xffa050, 6, 10, { flicker: 0.1, prio: 5 });
    // whatever makes a noise out here, he hears it
    const f = (n: any) => {
      if (G.boss !== (this as any) || this.form !== 'beast') return;
      if (n.r > 14) {
        this.ear = { x: n.x, z: n.z };
        this.sure = Math.max(this.sure, n.r > 30 ? 1 : 0.75);
      }
    };
    bus.on('noise', f);
    this.off = () => (this.form = 'man');
    this.ch.an.set('both', 'long_idle');
  }
  put(x: number, z: number, y?: number, yaw = this.yaw) {
    this.pos.set(x, y ?? G.world.floorAt(x, z), z);
    this.yaw = yaw;
    this.vel.set(0, 0, 0);
    this.place();
  }
  place() {
    this.ch.g.position.copy(this.ride || this.pos);
    this.ch.g.rotation.y = this.yaw;
  }
  say(n: string, v = 1, r = 1, gap = 0) {
    sound.play(n, {
      x: this.pos.x,
      y: this.pos.y + 1.6,
      z: this.pos.z,
      v,
      r,
      ref: 6,
      gap,
      wet: this.form === 'beast' ? 0.35 : 0.1,
    });
  }
  chest(v: T.Vector3) {
    return this.ch.bonePos('spine_003', v);
  }
  begin(a: string, clip: string, o: { rate?: number; loop?: boolean; fade?: number } = {}) {
    this.act = a;
    this.actT = 0;
    this.marks = 0;
    this.actDur = this.ch.an.dur(clip) / (o.rate ?? 1);
    this.ch.an.set('both', clip, { rate: o.rate ?? 1, loop: o.loop ?? false, fade: o.fade ?? 14, restart: true });
  }
  private mark(n: number, t: number) {
    if (!(this.marks & (1 << n)) && this.actT >= t) {
      this.marks |= 1 << n;
      return true;
    }
    return false;
  }
  tell(t: number, red = false, bone = 'hand_R') {
    this.tellT = t;
    this.tellRed = red;
    const v = new T.Vector3();
    G.player.glints.put(() => (this.alive && this.tellT > 0 ? this.ch.bonePos(bone, v) : null), red, 1.5, 0.35);
    bus.emit('tell', { e: this, t, red });
  }
  push(p: T.Vector3) {
    if (!this.solid || this.at === 'perch') return;
    const dx = p.x - this.pos.x,
      dz = p.z - this.pos.z,
      d = Math.hypot(dx, dz),
      m = this.radius + 0.32;
    if (d < m && d > 1e-4 && Math.abs(p.y - this.pos.y) < 1.4) {
      p.x += (dx / d) * (m - d);
      p.z += (dz / d) * (m - d);
    }
  }
  hear() {}
  told() {}
  shoved() {}
  canTakedown() {
    return false;
  }
  meleePart(hv: boolean) {
    return hv ? 'head' : 'body';
  }
  /** on his knees and out of tricks */
  get beaten() {
    return this.beaten0 && this.alive && this.form === 'beast' && (this.act === 'down' || this.act === 'downin');
  }
  /** can he be hurt properly just now */
  get open() {
    return this.kneeling;
  }
  // ---------------------------------------------------------------- the man
  /** both legs of the stand are gone */
  fall() {
    if (this.at !== 'perch') return;
    this.at = 'ground';
    this.begin('fall', 'thrown', { fade: 20 });
    this.vel.set(0, 1.2, 4.4);
    this.tellT = 0;
    this.say('ov_shout', 1, 0.95);
  }
  private shoot(k: number) {
    const m = this.gun!.localToWorld(A.set(0, 0.03, 0.95)).clone(),
      p = G.player;
    const tx = this.aim.x - m.x,
      ty = this.aim.y - m.y,
      tz = this.aim.z - m.z,
      L = Math.hypot(tx, ty, tz) || 1;
    G.stage.fx.muzzle(m.x, m.y, m.z, tx / L, ty / L, tz / L, 1.8);
    sound.play('shotgun', { x: m.x, y: m.y, z: m.z, v: 1, r: 1.25, ref: 12, wet: 0.5 });
    const Lt = G.world.lights.add(m.x, m.y, m.z, 0xffc070, 30, 15, { prio: 99, flicker: 0 });
    later(() => G.world.lights.remove(Lt), 80);
    this.ch.an.set('hi', 'long_fire', { loop: false, restart: true, fade: 24 });
    const h = G.world.col.ray(m.x, m.y, m.z, tx / L, ty / L, tz / L, L + 2, 'shot');
    const far = h ? h.t : L + 1.2;
    const ex = m.x + (tx / L) * far,
      ey = m.y + (ty / L) * far,
      ez = m.z + (tz / L) * far;
    if (h) G.stage.fx.splinters(ex, ey, ez, 14);
    else G.stage.fx.dust(ex, G.world.H(ex, ez) + 0.1, ez, 8, 0.12);
    // does the line pass through him where he is now
    const px = p.pos.x - m.x,
      py = p.pos.y + (p.crouching ? 0.7 : 1.1) - m.y,
      pz = p.pos.z - m.z,
      along = (px * tx + py * ty + pz * tz) / L;
    if (along > 0 && along < far + 0.4) {
      const o = Math.hypot(px - (tx / L) * along, py - (ty / L) * along, pz - (tz / L) * along);
      if (o < 0.62) p.hit(27 * k * G.mercy, this.pos.x, this.pos.z, { heavy: true, bleed: 0.55, kind: 'shot' });
    }
  }
  private man(dt: number, d: number, dx: number, dz: number, ang: number) {
    const p = G.player,
      agg = diff().aggro;
    if (this.act === 'fall') {
      this.vel.y -= 14 * dt;
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      this.pos.y += this.vel.y * dt;
      const y = G.world.floorAt(this.pos.x, this.pos.z);
      if (this.pos.y <= y) {
        this.pos.y = y;
        this.vel.set(0, 0, 0);
        this.say('ov_hurt', 1);
        sound.play('slam', { x: this.pos.x, y: 0, z: this.pos.z, v: 1 });
        G.stage.fx.dust(this.pos.x, y + 0.1, this.pos.z, 18, 0.2, 0.7);
        G.cam.shake(0.6);
        this.stun = 3.4;
        this.kneeling = true;
        this.begin('daze', 'splat', { fade: 30, rate: 0.8 });
        bus.emit('crowedoes', 'fell');
      }
      return;
    }
    if (this.act === 'daze') {
      this.stun -= dt;
      if (this.actT > this.actDur * 0.96 && !(this.marks & 1)) {
        this.marks |= 1;
        this.ch.an.set('both', 'kneel_loop', { fade: 8 });
      }
      if (this.stun <= 0) {
        this.kneeling = false;
        this.begin('up', 'kneel_out', { rate: 1.2 });
      }
      return;
    }
    if (this.act === 'up' || this.act === 'flinch' || this.act === 'lay') {
      if (this.act === 'lay' && this.mark(0, 0.45))
        bus.emit('crowetrap', { x: this.pos.x + Math.sin(this.yaw) * 0.8, z: this.pos.z + Math.cos(this.yaw) * 0.8 });
      if (this.act === 'lay') {
        this.vel.x = -Math.sin(this.yaw) * (this.actT > 0.5 ? 3 : 0);
        this.vel.z = -Math.cos(this.yaw) * (this.actT > 0.5 ? 3 : 0);
      }
      if (this.actT > this.actDur * 0.94) {
        this.act = 'idle';
        this.cd = 0.5;
      }
      return;
    }
    if (this.act === 'blow') return this.strike(dt, d, MAN);
    if (this.act === 'reload') {
      this.yaw = turnTo(this.yaw, yawOf(dx, dz), 2.4 * dt);
      if (this.mark(0, 0.8)) this.say('ram', 1);
      if (this.actT > this.actDur) {
        this.act = 'idle';
        this.cd = rnd.range(0.4, 0.9) / agg;
      }
      return;
    }
    if (this.act === 'aim') {
      const T0 = (this.at === 'perch' ? 1.45 : 1.05) / agg;
      if (this.actT < T0 - 0.26) {
        this.yaw = turnTo(this.yaw, yawOf(dx, dz), 3.4 * dt);
        this.aim.set(p.pos.x + p.vel.x * 0.1, p.pos.y + (p.crouching ? 0.7 : 1.1), p.pos.z + p.vel.z * 0.1);
      }
      if (this.mark(1, T0 - 0.3)) this.say('cock', 1);
      if (this.actT > T0) {
        this.shoot(1);
        this.begin('reload', 'long_reload', { rate: this.at === 'perch' ? 1.15 : 1.5 });
      }
      return;
    }
    // standing, or walking him down
    this.yaw = turnTo(this.yaw, yawOf(dx, dz), 3 * dt);
    if (this.at === 'perch') {
      if (this.cd <= 0 && p.alive && G.mode === 'play') {
        // no use wasting powder on a tree
        const see = G.world.col.clear(this.pos.x, this.pos.y + 1.4, this.pos.z, p.pos.x, p.pos.y + 1.2, p.pos.z, 'shot');
        if (!see || d < 3.4) this.cd = 0.3;
        else {
          this.begin('aim', 'long_aim', { loop: true });
          this.tell(1.45 / agg, true);
        }
      }
      return;
    }
    this.strafeT -= dt;
    if (this.strafeT < 0) {
      this.strafeT = rnd.range(0.9, 1.8);
      this.strafe = rnd.sign();
    }
    if (d > 2.9) this.go(p.pos.x, p.pos.z, d > 6 ? 3.9 : 2.4, dt);
    else {
      const back = d < 1.5 ? -1 : 0,
        f = this.yaw,
        s = this.strafe * 0.9;
      this.drive(Math.sin(f) * back + Math.cos(f) * s, Math.cos(f) * back - Math.sin(f) * s, dt);
    }
    if (this.cd > 0 || !p.alive || G.mode !== 'play' || p.fin) return;
    if (d > 5.6 && rnd.next() < 0.5) {
      this.begin('aim', 'long_aim', { loop: true });
      this.tell(1.05 / agg, true);
      return;
    }
    if (d < 2.8 && Math.abs(ang) < 0.9) {
      if (++this.n % 4 === 0 && this.drops < 4) {
        // he gives ground, and leaves something on it
        this.drops++;
        this.begin('lay', 'interact', { rate: 1.3 });
        this.say('ov', 0.8);
        return;
      }
      const r = rnd.next();
      this.throwBlow(d < 1.6 && r < 0.3 ? 'kick' : r > 0.72 ? 'heavy' : 'swing', MAN);
    } else this.cd = 0.3;
  }
  private throwBlow(b: string, S: Record<string, Blow>) {
    const q = S[b];
    this.blow = b;
    const r = S === BEAST ? (this.phase >= 3 ? 1.12 : 1) : 1;
    this.begin('blow', q.clip, { fade: 18, rate: r });
    this.tell(q.hit / r, q.red, q.bone);
    if (S === BEAST) this.say('warden_grunt', 1, 1.5);
    else this.say(q.red ? 'ov_shout' : 'ov', 0.9);
  }
  private strike(dt: number, d: number, S: Record<string, Blow>) {
    const q = S[this.blow],
      p = G.player,
      r = this.ch.an.dur(q.clip) / this.actDur,
      t = this.actT * r,
      beast = S === BEAST;
    // he goes for where he heard it, not for where you are
    const tx = beast ? this.ear.x : p.pos.x,
      tz = beast ? this.ear.z : p.pos.z,
      ta = yawOf(tx - this.pos.x, tz - this.pos.z),
      td = dist2(tx, tz, this.pos.x, this.pos.z);
    if (t < q.hit) {
      this.yaw = turnTo(this.yaw, ta, (t < q.hit - 0.14 ? 5 : 1.2) * dt);
      const s = t > q.hit - 0.24 ? clamp((td - 1.0) * 6, 0, q.sp) : td > 2.2 ? 1.2 : 0;
      this.drive(Math.sin(this.yaw) * s, Math.cos(this.yaw) * s, dt, 14);
    } else this.drive(0, 0, dt);
    if (this.mark(0, (q.hit - 0.1) / r))
      sound.play('whoosh', { x: this.pos.x, y: 1.3, z: this.pos.z, v: 1, r: beast ? 0.75 : 0.9 });
    if (this.mark(1, q.hit / r)) {
      this.tellT = 0;
      const a = Math.abs(wrap(yawOf(p.pos.x - this.pos.x, p.pos.z - this.pos.z) - this.yaw));
      if (d < q.reach && a < q.arc)
        p.hit(q.dmg * G.mercy, this.pos.x, this.pos.z, {
          heavy: q.red || beast,
          red: q.red,
          bleed: beast ? 0.45 : 0.15,
          by: this,
        });
      if (q.red) sound.play('slam', { x: this.pos.x, y: 0.2, z: this.pos.z, v: 0.7 });
    }
    if ((this.act as string) !== 'blow') return;
    if (q.next && t > q.hit + 0.26 && !(this.marks & 8)) {
      this.marks |= 8;
      const again = beast ? (this.phase === 1 ? 0.45 : this.phase === 2 ? 0.7 : 0.85) : 0.55;
      if (
        d < 3 &&
        this.chain < (this.phase >= 3 ? 3 : 2) &&
        rnd.next() < again &&
        (!beast || dist2(this.ear.x, this.ear.z, p.pos.x, p.pos.z) < 1.6)
      ) {
        this.chain++;
        return this.throwBlow(q.next, S);
      }
    }
    if (this.actT > this.actDur * 0.93) {
      this.act = 'idle';
      this.chain = 0;
      this.cd = (beast ? rnd.range(0.9, 1.5) : rnd.range(0.6, 1.2)) / diff().aggro;
    }
  }
  private chain = 0;
  // ---------------------------------------------------------------- what it made of him
  /** the needle has gone in */
  change() {
    const g = this.ch.g;
    this.ch.dispose();
    void g;
    this.gun = null;
    this.ch = new Character('huntsman', G.scene, 1.16);
    this.ch.ownMats();
    this.form = 'beast';
    this.at = 'ground';
    this.dark = true;
    this.radius = 0.6;
    this.hp = this.max = 900;
    this.phase = 1;
    this.kneeling = false;
    this.solid = true;
    this.beaten0 = false;
    this.act = 'idle';
    this.cd = 1.4;
    this.sure = 0;
    this.lamp.color?.set?.(0xff5a30);
    this.ch.an.set('both', 'x_idle', { fade: 99 });
    this.place();
  }
  private listen(dt: number, d: number) {
    const p = G.player;
    if (!p.alive) return;
    const loud =
      p.act === 'swing' || p.act === 'dodge' ? 0.95 : p.speed > 3.1 ? 1 : p.speed > 0.4 ? (p.crouching ? 0.1 : 0.55) : 0;
    let k = loud * clamp(1.3 - d / 18) * 2.6;
    if (d < 2.1) k += 1.1;
    if (k > 0.03) {
      this.sure = Math.min(1, this.sure + k * dt);
      const f = clamp(k * 3 * dt + 0.06);
      this.ear.x += (p.pos.x - this.ear.x) * (this.sure > 0.5 ? 1 : f);
      this.ear.z += (p.pos.z - this.ear.z) * (this.sure > 0.5 ? 1 : f);
    } else this.sure = Math.max(0, this.sure - (this.phase >= 3 ? 0.24 : 0.36) * dt);
    this.quiet = loud < 0.15 ? this.quiet + dt : 0;
    if (this.quiet > 1.2 && this.sure < 0.3) bus.emit('unheard');
    // blood is as good as a bell
    if (p.bleeding) {
      this.wait -= dt;
      if (this.wait < 0) {
        this.wait = 1.4;
        this.ear = { x: p.pos.x, z: p.pos.z };
        this.sure = Math.max(this.sure, 0.6);
        bus.emit('crowedoes', 'blood');
      }
    }
  }
  private beast(dt: number, d: number) {
    const p = G.player,
      agg = diff().aggro,
      ed = dist2(this.ear.x, this.ear.z, this.pos.x, this.pos.z),
      ea = yawOf(this.ear.x - this.pos.x, this.ear.z - this.pos.z),
      true_ = dist2(this.ear.x, this.ear.z, p.pos.x, p.pos.z);
    this.listen(dt, d);
    switch (this.act) {
      case 'idle':
      case 'walk': {
        this.act = 'idle';
        if (this.sure > 0.42) {
          if (ed > 1.7) this.go(this.ear.x, this.ear.z, this.sure > 0.72 ? 5.2 + this.phase * 0.35 : 2.2, dt);
          else {
            this.drive(0, 0, dt);
            this.yaw = turnTo(this.yaw, ea, 4 * dt);
          }
          if (this.cd > 0 || !p.alive || G.mode !== 'play' || p.fin) break;
          const off = Math.abs(wrap(ea - this.yaw));
          if (ed > 3.6 && ed < 8.6 && this.sure > 0.7 && off < 0.5 && rnd.next() < 0.5) this.pounce();
          else if (ed < 2.7 && off < 1) {
            this.throwBlow(rnd.next() < 0.7 ? 'slash' : 'rake', BEAST);
            // there was nothing there
            if (true_ > 2.6) this.sure = 0.2;
          } else if (ed > 3.6) this.cd = 0.35;
        } else {
          // casting about
          this.goalT -= dt;
          if (this.goalT < 0) {
            if (rnd.next() < 0.55) {
              this.begin('sniff', 'x_sniff');
              this.say('breath', 1, 0.55);
              this.goalT = 0.2;
              break;
            }
            this.goalT = rnd.range(2.2, 4);
            const a = rnd.range(0, 6.28),
              r = rnd.range(2, 5.5);
            this.goal = { x: p.pos.x + Math.sin(a) * r, z: p.pos.z + Math.cos(a) * r };
            const h = this.home,
              q = dist2(this.goal.x, this.goal.z, h.x, h.z);
            if (q > h.r - 3)
              this.goal = { x: h.x + ((this.goal.x - h.x) / q) * (h.r - 3), z: h.z + ((this.goal.z - h.z) / q) * (h.r - 3) };
          }
          if (dist2(this.goal.x, this.goal.z, this.pos.x, this.pos.z) > 0.8) this.go(this.goal.x, this.goal.z, 1.45, dt);
          else this.drive(0, 0, dt);
        }
        break;
      }
      case 'sniff':
        this.drive(0, 0, dt);
        if (this.sure > 0.6) {
          this.act = 'idle';
          this.cd = Math.max(this.cd, 0.15);
        } else if (this.actT > this.actDur * 0.95) this.act = 'idle';
        break;
      case 'blow':
        this.strike(dt, d, BEAST);
        break;
      case 'pounce': {
        const t = this.actT * this.rate;
        if (t < 0.74) {
          this.yaw = turnTo(this.yaw, ea, 4 * dt);
          this.drive(0, 0, dt);
          this.from = { x: this.ear.x, z: this.ear.z };
        } else if (t < 1.18) {
          if (this.mark(0, 0.74 / this.rate)) {
            this.say('hollow_scream', 1, 0.7);
            this.solid = false;
            const L = clamp(dist2(this.from.x, this.from.z, this.pos.x, this.pos.z) - 0.6, 1, 8.4);
            this.leap = (L / 0.44) * this.rate;
          }
          this.vel.x = Math.sin(this.yaw) * this.leap;
          this.vel.z = Math.cos(this.yaw) * this.leap;
        } else {
          this.solid = true;
          this.drive(0, 0, dt, 16);
          if (this.mark(1, 1.18 / this.rate)) {
            const x = this.pos.x + Math.sin(this.yaw) * 0.8,
              z = this.pos.z + Math.cos(this.yaw) * 0.8,
              e = dist2(x, z, p.pos.x, p.pos.z);
            sound.play('slam', { x, y: 0.2, z, v: 1, ref: 8 });
            G.stage.fx.dust(x, this.pos.y + 0.1, z, 18, 0.2, 0.7);
            G.cam.shake(clamp(0.9 - d / 14));
            if (e < 1.75) p.hit(32 * G.mercy, x, z, { heavy: true, red: true, bleed: 0.6, by: this });
            else if (e < 2.8) p.hit(9 * G.mercy, x, z, { heavy: true, red: true, by: this });
            this.steel(1.1);
          }
          if (this.act === 'pounce' && this.actT > this.actDur * 0.95) {
            this.act = 'idle';
            this.cd = (this.phase >= 2 && this.twice < 1 ? 0.12 : 1.5) / agg;
            this.twice = this.twice < 1 ? this.twice + 1 : 0;
          }
        }
        break;
      }
      case 'howl':
        this.drive(0, 0, dt);
        if (this.mark(0, 0.75)) {
          this.say('dog_howl', 1, 0.62);
          this.say('warden_roar', 0.8, 1.3);
          G.cam.shake(0.5);
        }
        if (this.actT > this.actDur * 0.96) {
          this.act = 'idle';
          this.cd = 0.5;
        }
        break;
      case 'flinch':
        this.drive(0, 0, dt);
        if (this.actT > this.actDur * 0.92) {
          this.act = 'idle';
          this.cd = Math.min(this.cd, 0.4);
        }
        break;
      case 'downin':
        this.drive(0, 0, dt);
        if (this.actT > this.actDur * 0.95) {
          this.act = 'down';
          this.actT = 0;
          this.ch.an.set('both', 'x_down', { fade: 12 });
        }
        break;
      case 'down':
        this.vel.set(0, 0, 0);
        if (this.beaten0) break;
        this.stun -= dt;
        if (this.stun <= 0) this.rise();
        break;
      case 'trapin':
        this.vel.set(0, 0, 0);
        if (this.actT > this.actDur * 0.94) {
          this.act = 'trap';
          this.actT = 0;
          this.ch.an.set('both', 'x_trap', { fade: 12 });
        }
        break;
      case 'trap':
        this.vel.set(0, 0, 0);
        if (rnd.next() < dt * 1.6) this.say('warden_hurt', 0.8, 1.3, 0.8);
        this.stun -= dt;
        if (this.stun <= 0) {
          sound.play('irondoor', { x: this.pos.x, y: 0.4, z: this.pos.z, v: 1, r: 1.4 });
          this.kneeling = false;
          this.begin('flinch', 'x_flinch', { fade: 16 });
          this.passed();
        }
        break;
      case 'downout':
        if (this.actT > this.actDur * 0.94) {
          this.act = 'idle';
          this.cd = 0.4;
          this.passed();
        }
        break;
    }
    // running, he does not remember where he put them
    if ((this.act === 'idle' || this.act === 'blow') && this.speed > 2.6) this.steel(0.55);
  }
  private goalT = 0;
  private twice = 0;
  private rate = 1;
  private leap = 0;
  private pounce() {
    this.rate = this.phase >= 3 ? 1.12 : 1;
    this.begin('pounce', 'x_pounce', { rate: this.rate, fade: 14 });
    this.tell(1.18 / this.rate, true, 'head');
    this.say('dog_growl', 1, 0.55);
  }
  /** has he put a foot in one */
  private steel(r: number) {
    for (const t of this.traps()) {
      if (t.shut || t.gone || dist2(t.x, t.z, this.pos.x, this.pos.z) > r) continue;
      t.bite(this, 5);
      this.pos.x = t.x;
      this.pos.z = t.z;
      this.vel.set(0, 0, 0);
      this.solid = true;
      this.kneeling = true;
      this.stun = 5;
      this.tellT = 0;
      this.chain = 0;
      this.begin('trapin', 'x_trap_in', { fade: 20 });
      this.say('hollow_scream', 1, 0.6);
      G.cam.shake(0.5);
      bus.emit('crowedoes', 'steel');
      return true;
    }
    return false;
  }
  /** an iron tire, struck: everything he has instead of eyes, all at once */
  ring(x: number, z: number, t = 4.4) {
    if (this.form !== 'beast' || !this.alive || this.beaten0) return false;
    const d = dist2(x, z, this.pos.x, this.pos.z);
    if (d > 17 || this.act === 'down' || this.act === 'downin' || this.act === 'held') return false;
    if (this.act === 'trap' || this.act === 'trapin') {
      this.stun = Math.max(this.stun, 3);
      return true;
    }
    this.solid = true;
    this.down(t * clamp(1.25 - d / 30, 0.6, 1.1));
    this.say('hollow_scream', 1, 0.75);
    return true;
  }
  private down(t: number) {
    this.kneeling = true;
    this.stun = t;
    this.tellT = 0;
    this.chain = 0;
    this.vel.set(0, 0, 0);
    this.begin('downin', 'x_down_in', { fade: 18 });
  }
  private rise() {
    this.kneeling = false;
    this.begin('downout', 'x_down_out');
    this.say('warden_grunt', 1, 1.4);
  }
  /** each third of him is worse than the last */
  private passed() {
    const want = this.hp < this.max / 3 ? 3 : this.hp < (this.max * 2) / 3 ? 2 : 1;
    if (want <= this.phase) return;
    this.phase = want;
    this.begin('howl', 'x_howl');
    bus.emit('crowephase', want);
  }
  // ---------------------------------------------------------------- both of them
  private drive(vx: number, vz: number, dt: number, k = 8) {
    this.vel.x = damp(this.vel.x, vx, k, dt);
    this.vel.z = damp(this.vel.z, vz, k, dt);
  }
  private go(x: number, z: number, s: number, dt: number) {
    const N = G.world.nav.path(this.pos.x, this.pos.z, x, z, 900),
      n = N?.find((q: number[]) => dist2(q[0], q[1], this.pos.x, this.pos.z) > 0.5) || [x, z],
      y = yawOf(n[0] - this.pos.x, n[1] - this.pos.z);
    this.yaw = turnTo(this.yaw, y, (this.form === 'beast' ? 5 : 4) * dt);
    const k = Math.max(0, Math.cos(wrap(y - this.yaw)));
    this.drive(Math.sin(this.yaw) * s * k, Math.cos(this.yaw) * s * k, dt, 6);
  }
  /** a blow of his, turned */
  opened() {
    this.tellT = 0;
    if (this.kneeling) return;
    G.stage.fx.sparks(
      this.pos.x + Math.sin(this.yaw) * 0.7,
      this.pos.y + 1.3,
      this.pos.z + Math.cos(this.yaw) * 0.7,
      20,
      0,
      0.6,
      0,
      1.2,
    );
    if (this.form === 'beast' && ++this.turned >= 2) {
      this.turned = 0;
      this.down(3.2);
      return;
    }
    this.chain = 0;
    this.begin('flinch', this.form === 'beast' ? 'x_flinch' : 'stagger', { fade: 20, rate: this.form === 'beast' ? 0.55 : 0.75 });
    if (this.form === 'beast') this.say('warden_grunt', 1, 1.4);
    else this.say('ov_hurt', 0.8);
  }
  hold(clip: string) {
    this.act = 'held';
    this.actT = 0;
    this.tellT = 0;
    this.solid = false;
    this.vel.set(0, 0, 0);
    this.ch.an.set('both', clip, { loop: false, fade: 14, restart: true });
  }
  finish() {
    if (!this.alive) return;
    this.alive = false;
    this.kneeling = false;
    this.act = 'dead';
    this.lamp.on = false;
    G.stats.kills++;
    bus.emit('crowedead', this);
  }
  hit(h: HitInfo) {
    if (!this.alive || !this.active || this.act === 'held' || this.act === 'spent' || this.beaten0) return;
    const fx = G.stage.fx,
      melee = h.kind === 'melee';
    const beast = this.form === 'beast',
      k = beast ? (this.kneeling ? OUT : melee ? 0.36 : 0.3) : this.at === 'perch' ? 0.3 : this.kneeling ? 0.72 : 0.62;
    const was = this.hp;
    this.hp -= (h.dmg * k) / diff().enemyHp;
    if (!beast && this.at === 'perch') this.hp = Math.max(this.hp, this.max * 0.8);
    // no third of him is taken in the same breath as the last
    const floor = beast && this.phase < 3 ? (this.max * (3 - this.phase)) / 3 : -1;
    if (floor > 0 && this.hp <= floor) {
      this.hp = floor - 1;
      if (this.act === 'down' || this.act === 'trap') this.stun = Math.min(this.stun, 0.25);
      else if (!this.kneeling) this.passed();
    }
    fx.blood(h.x, h.y, h.z, h.dx, h.dz, h.heavy ? 20 : 10, this.dark);
    sound.play(melee ? 'hit' : 'flesh', { x: h.x, y: h.y, z: h.z, v: 1, r: beast ? 0.8 : 1 });
    if (h.heavy) sound.play('bone', { x: h.x, y: h.y, z: h.z, v: 0.7 });
    // a shot rings in his head too
    if (beast && !melee) {
      this.ear = { x: G.player.pos.x, z: G.player.pos.z };
      this.sure = 1;
    }
    this.body += h.stagger * (beast ? 0.5 : 0.9);
    if (this.hp <= 0) {
      this.hp = 0;
      if (!beast) {
        this.act = 'spent';
        this.tellT = 0;
        this.vel.set(0, 0, 0);
        this.kneeling = false;
        this.ch.an.set('both', 'kneel_loop', { fade: 14 });
        this.say('ov_hurt', 1);
        bus.emit('crowespent', this);
        return;
      }
      this.beaten0 = true;
      this.down(99);
      this.say('warden_hurt', 1, 1.2);
      bus.emit('kneel', this);
      bus.emit('crowebeaten', this);
      return;
    }
    if (this.kneeling) {
      if (rnd.next() < 0.5) this.say(beast ? 'warden_hurt' : 'ov_hurt', 0.8, beast ? 1.35 : 1, 0.4);
      return;
    }
    const busy = this.act === 'pounce' || this.act === 'fall' || this.act === 'howl' || (this.act === 'blow' && this.tellRed);
    if (this.body > (beast ? 105 : 70) && !busy && this.at !== 'perch') {
      this.body = 0;
      this.tellT = 0;
      this.chain = 0;
      this.begin(
        'flinch',
        beast ? 'x_flinch' : h.dx * Math.cos(this.yaw) - h.dz * Math.sin(this.yaw) > 0 ? 'r_left' : 'r_right',
        { fade: 26 },
      );
      this.say(beast ? 'warden_grunt' : 'ov_hurt', 1, beast ? 1.4 : 1);
    }
    void was;
  }
  rayHit(o: T.Vector3, d: T.Vector3, max: number) {
    const dx = this.pos.x - o.x,
      dz = this.pos.z - o.z,
      L = Math.hypot(d.x, d.z) || 1e-6;
    if (Math.abs(dx * d.z - dz * d.x) / L > 1.6) return null;
    this.ch.g.updateMatrixWorld();
    const c = this.ch;
    let b: any = null;
    const t = (n: number, part: string) => {
      if (n >= 0 && n < max && (!b || n < b.t)) b = { t: n, part };
    };
    c.bonePos('head', A);
    B.copy(A);
    B.y += 0.1;
    t(rayCapsule(o, d, A, B, 0.16), 'head');
    t(rayCapsule(o, d, c.bonePos('hips', A), c.bonePos('neck', B), 0.26), 'body');
    for (const s of ['L', 'R']) {
      t(rayCapsule(o, d, c.bonePos('thigh_' + s, A), c.bonePos('foot_' + s, B), 0.14), 'legs');
      t(rayCapsule(o, d, c.bonePos('upper_arm_' + s, A), c.bonePos('hand_' + s, B), 0.11), 'body');
    }
    return b;
  }
  update(dt: number) {
    this.actT += dt;
    if (this.act === 'held' || !this.alive) {
      this.place();
      this.ch.update(dt);
      return;
    }
    if (!this.active || this.act === 'spent') {
      this.place();
      this.ch.update(dt);
      return this.light();
    }
    this.cd -= dt;
    this.tellT = Math.max(0, this.tellT - dt);
    const p = G.player,
      dx = p.pos.x - this.pos.x,
      dz = p.pos.z - this.pos.z,
      d = Math.hypot(dx, dz);
    if (this.form === 'man') this.man(dt, d, dx, dz, wrap(yawOf(dx, dz) - this.yaw));
    else this.beast(dt, d);
    if (this.at === 'ground' && this.act !== 'fall') {
      if (this.form === 'man' && !['idle', 'blow', 'lay'].includes(this.act)) this.drive(0, 0, dt);
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      G.world.col.resolve(this.pos, Math.min(this.radius, 0.5), 1.8);
      const h = this.home,
        q = dist2(this.pos.x, this.pos.z, h.x, h.z);
      if (q > h.r - 0.4) {
        this.pos.x = h.x + ((this.pos.x - h.x) / q) * (h.r - 0.4);
        this.pos.z = h.z + ((this.pos.z - h.z) / q) * (h.r - 0.4);
      }
      this.pos.y = damp(this.pos.y, G.world.col.floor(this.pos.x, this.pos.z, this.pos.y, 0.5).h, 14, dt);
    }
    this.speed = damp(this.speed, Math.hypot(this.vel.x, this.vel.z), 12, dt);
    this.place();
    this.gait(dt);
    this.ch.update(dt);
    this.light();
  }
  private gait(dt: number) {
    const an = this.ch.an;
    if (this.form === 'man') {
      if (this.act !== 'idle' || this.at === 'perch') {
        if (this.act === 'idle') an.set('both', 'long_idle', { fade: 6 });
        return;
      }
      const k = clamp(this.speed / 0.6),
        j = clamp((this.speed - 2) / 1.2);
      an.phase += (this.speed / (1.4 + 2.4 * j)) * dt;
      if (k < 0.05) an.set('lo', 'o_guard', { fade: 7 });
      else
        an.gait('lo', [
          ['o_guard', 1 - k],
          ['walk', k * (1 - j)],
          ['jog', k * j],
        ]);
      an.set('hi', 'o_guard', { fade: 7 });
      this.foot(0.5);
      return;
    }
    if (this.act !== 'idle') return;
    const k = clamp(this.speed / 0.6),
      j = clamp((this.speed - 2.2) / 1.4);
    an.phase += (this.speed / (1.45 + 2.5 * j)) * dt;
    if (k < 0.05) an.set('both', 'x_idle', { fade: 6 });
    else
      an.gait('both', [
        ['x_idle', 1 - k],
        ['x_walk', k * (1 - j)],
        ['x_run', k * j],
      ]);
    this.foot(1);
    if (rnd.next() < dt * 0.4) this.say('breath', 0.9, 0.5, 2);
  }
  private foot(v: number) {
    const s = Math.floor(this.ch.an.phase * 2);
    if (s === this.stepP || this.speed < 0.3) return;
    this.stepP = s;
    sound.play(this.form === 'beast' ? 'step_dirt' : 'step_leaf', {
      x: this.pos.x,
      y: 0,
      z: this.pos.z,
      v: v * clamp(0.4 + this.speed / 6),
      r: this.form === 'beast' ? 0.7 : 1,
      ref: 5,
    });
    if (this.form === 'beast' && this.speed > 3) G.cam.shake(0.05);
  }
  private light() {
    // firelight finds him, so he is never only a shape against the trees
    const L = this.lamp,
      cx = G.stage.cam.position.x - this.pos.x,
      cz = G.stage.cam.position.z - this.pos.z,
      cl = Math.hypot(cx, cz) || 1,
      pulse = 0.5 + 0.5 * Math.sin(G.time * 8);
    L.on = this.alive;
    L.power = this.form === 'man' ? 5.5 : this.act === 'held' ? 4.5 : this.kneeling ? 6.5 + 1.5 * pulse : 6;
    L.x = this.pos.x + (cx / cl) * 1.4 + (cz / cl) * 0.9;
    L.y = this.pos.y + 2.3;
    L.z = this.pos.z + (cz / cl) * 1.4 - (cx / cl) * 0.9;
    if (this.form === 'beast') {
      const m = this.ch.mats.skin as any;
      if (m?.emissive) {
        m.emissive.setRGB(0.55, 0.07, 0.02);
        m.emissiveIntensity = this.kneeling && this.act !== 'held' ? 0.07 + 0.12 * pulse : 0.03;
      }
    }
  }
  dispose() {
    this.off();
    this.gun?.removeFromParent();
    this.ch.dispose();
    G.world.lights.remove(this.lamp);
  }
}
