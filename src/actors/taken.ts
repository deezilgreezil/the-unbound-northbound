import { Hollow } from './foes';
import { Tokens, type EnemyOpt, type HitInfo } from './enemy';
import { G } from '../game/ctx';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { clamp, damp, dampAngle, rnd, wrap, yawOf } from '../core/math';
import { diff } from '../core/settings';
/** each blow: when it lands, how far it carries him, and whether a guard will hold it */
const B: Record<
  string,
  { clip: string; rate: number; hit: number; reach: number; arc: number; dmg: number; from: number; sp: number; red?: boolean }
> = {
  claw: { clip: 'h_swipe', rate: 1, hit: 0.5, reach: 1.6, arc: 0.85, dmg: 12, from: 0.1, sp: 2.6 },
  again: { clip: 'o_back', rate: 1.05, hit: 0.42, reach: 1.75, arc: 1.05, dmg: 12, from: 0.12, sp: 3 },
  /** the iron on his wrist, brought down with all of him behind it */
  iron: { clip: 'o_heavy', rate: 1, hit: 0.98, reach: 1.85, arc: 0.65, dmg: 24, from: 0.72, sp: 3.6, red: true },
};
/** JEREMIAH, and what has hold of him. It has a strong man's body and has not learned the use of it: it stands too still, then it is
 *  on you; it sets off and thinks better of it. Twice he gets a hand on the wheel himself, and for a moment the face is his. */
export class Taken extends Hollow {
  private plan: 'stand' | 'round' | 'come' | 'rush' | 'off' = 'stand';
  private planT = 1.2;
  private way = rnd.sign();
  private blow = '';
  private more = 0;
  /** how many times he has fought it, and whether anybody struck him while he did */
  torn = 0;
  private spared = true;
  private gray = 1;
  private head = 0;
  private headTo = 0;
  private headT = 0;
  private bend = 0;
  constructor(o: EnemyOpt) {
    super({ ...o, cast: 'jeremiah' });
    this.nograb = true;
    this.maxHp = this.hp = 110;
    this.edge = 1;
  }
  think(dt: number) {
    const p = G.player,
      dx = p.pos.x - this.pos.x,
      dz = p.pos.z - this.pos.z,
      d = Math.hypot(dx, dz);
    if (this.kneeling && this.torn < 2 && this.act === 'kneel') return this.upAgain();
    if (this.act === 'torn') return this.fight(dt, d);
    if (this.act === 'blow') return this.strike(dt, d, yawOf(dx, dz));
    if (this.act !== 'none') {
      this.more = 0;
      return super.think(dt);
    }
    // it is he who stops it, and only between one blow and the next
    if ((this.torn === 0 && this.hp < this.maxHp * 0.64) || (this.torn === 1 && this.hp < this.maxHp * 0.34 && G.time - this.tornAt > 7)) return this.tear();
    this.know = { x: p.pos.x, z: p.pos.z, t: G.time };
    this.alert = 'engaged';
    const wild = this.torn > 0,
      ang = wrap(yawOf(dx, dz) - this.yaw),
      open = G.world.col.clear(this.pos.x, this.pos.y + 1.1, this.pos.z, p.pos.x, p.pos.y + 1.1, p.pos.z, 'solid');
    if (!open) {
      this.moveTo(p.pos.x, p.pos.z, 1.9, dt, 0.5);
      return;
    }
    if (d < 1.9 && this.cd <= 0 && Math.abs(ang) < 0.7 && p.alive && !p.fin && Tokens.take(this))
      return this.start(this.plan === 'rush' ? 'claw' : rnd.next() < (wild ? 0.34 : 0.2) ? 'iron' : 'claw');
    this.planT -= dt;
    if (this.planT < 0) this.next(d, wild);
    switch (this.plan) {
      case 'off': {
        // away from you, still facing you, until something stops it
        const x = this.pos.x - (dx / (d || 1)) * 1.2,
          z = this.pos.z - (dz / (d || 1)) * 1.2;
        if (d > 3.4 || G.world.col.blocked(x, z, this.pos.y, 0.35, 1.6)) this.planT = Math.min(this.planT, 0.1);
        this.step(x, z, wild ? 3 : 2.3, dt);
        this.face(p.pos.x, p.pos.z, 4, dt);
        break;
      }
      case 'stand':
        // dead still, with the head going over to one side
        this.brake(dt);
        this.face(p.pos.x, p.pos.z, 1.6, dt);
        break;
      case 'round': {
        // round him, near enough to touch the walls, never quite facing
        const a = yawOf(-dx, -dz) + this.way * 0.5,
          r = clamp(d, 2.5, 3.6),
          x = p.pos.x + Math.sin(a) * r,
          z = p.pos.z + Math.cos(a) * r;
        if (G.world.col.blocked(x, z, this.pos.y, 0.35, 1.6)) {
          this.way = -this.way;
          this.planT = Math.min(this.planT, 0.25);
        }
        this.step(x, z, wild ? 2 : 1.35, dt);
        // the feet go where he is going; it is the chest and the head that stay on you
        const to = yawOf(dx, dz),
          go = Math.hypot(this.vel.x, this.vel.z) > 0.3 ? clamp(wrap(yawOf(this.vel.x, this.vel.z) - to), -1.15, 1.15) : 0;
        this.yaw = dampAngle(this.yaw, to + go, 5, dt);
        break;
      }
      case 'come':
        if (d > 1.35) this.step(p.pos.x, p.pos.z, wild ? 1.9 : 1.4, dt);
        else this.brake(dt);
        this.face(p.pos.x, p.pos.z, 3.6, dt);
        break;
      case 'rush':
        // five strides of it, or only two
        this.step(p.pos.x, p.pos.z, d > 1.5 ? (wild ? 5.2 : 4.6) : 0, dt);
        this.face(p.pos.x, p.pos.z, 4.2, dt);
    }
  }
  /** straight at a place, without the walk turning him round */
  private step(x: number, z: number, sp: number, dt: number) {
    const dx = x - this.pos.x,
      dz = z - this.pos.z,
      l = Math.hypot(dx, dz) || 1,
      s = Math.min(sp, l * 4);
    this.vel.x = damp(this.vel.x, (dx / l) * s, 6, dt);
    this.vel.z = damp(this.vel.z, (dz / l) * s, 6, dt);
  }
  private next(d: number, wild: boolean) {
    const was = this.plan,
      r = rnd.next();
    if (this.cd > 0.5 && d < 2 && was !== 'off') {
      this.plan = 'off';
      this.planT = rnd.range(0.7, 1.15);
    } else if (this.cd > 0.5) {
      this.plan = r < (wild ? 0.25 : 0.45) ? 'stand' : 'round';
      this.planT = this.plan === 'stand' ? rnd.range(0.5, 1.1) : rnd.range(0.8, 1.5);
    } else if (was === 'rush') {
      this.plan = 'round';
      this.planT = 0.8;
    } else if (d > 2.15 && r < (wild ? 0.62 : 0.4)) {
      this.plan = 'rush';
      // one time in four it breaks off half way
      this.planT = rnd.next() < 0.26 ? 0.34 : 1.4;
      this.say(this.planT < 0.5 ? 'hollow' : 'hollow_scream', this.planT < 0.5 ? 0.7 : 0.85, 0.5);
    } else if (r < 0.8) {
      this.plan = 'come';
      this.planT = rnd.range(0.9, 1.7);
    } else {
      this.plan = 'stand';
      this.planT = rnd.range(0.35, 0.8);
    }
    if (rnd.next() < 0.3) this.way = -this.way;
  }
  private start(k: string) {
    const b = B[k];
    this.blow = k;
    this.begin('blow', b.clip, { rate: b.rate, fade: k === 'again' ? 20 : 14 });
    if (k === 'claw') this.more = rnd.next() < (this.torn ? 0.62 : 0.3) ? 1 : 0;
    this.tell(b.hit / b.rate, !!b.red);
    this.say('hollow', 1);
  }
  private strike(dt: number, d: number, to: number) {
    const b = B[this.blow],
      t = this.actT * b.rate,
      p = G.player;
    if (t < b.hit - 0.08) this.yaw = this.yaw + clamp(wrap(to - this.yaw), -(b.red ? 1.9 : 3) * dt, (b.red ? 1.9 : 3) * dt);
    const s = t > b.from && t < b.hit ? clamp((d - 0.95) * 4, 0, b.sp) : 0;
    this.vel.x = damp(this.vel.x, Math.sin(this.yaw) * s, 13, dt);
    this.vel.z = damp(this.vel.z, Math.cos(this.yaw) * s, 13, dt);
    if (this.mark(0, (b.hit - 0.13) / b.rate))
      sound.play('whoosh', { x: this.pos.x, y: 1.3, z: this.pos.z, v: 0.8, r: b.red ? 0.65 : 0.88 });
    if (this.mark(1, b.hit / b.rate)) {
      if (b.red) {
        sound.play('slam', { x: this.pos.x, y: 0.2, z: this.pos.z, v: 0.6 });
        sound.play('chain', { x: this.pos.x, y: 1, z: this.pos.z, v: 0.7 });
        G.stage.fx.dust(this.pos.x + Math.sin(this.yaw), this.pos.y, this.pos.z + Math.cos(this.yaw), 5, 0.12, 0.3);
      }
      if (d < b.reach && Math.abs(wrap(to - this.yaw)) < b.arc)
        p.hit(b.dmg, this.pos.x, this.pos.z, { bleed: 0.25, heavy: b.red, red: b.red, by: this });
    }
    if (this.act !== 'blow') return;
    if (this.more > 0 && t > b.hit + 0.2 && p.alive) {
      this.more--;
      if (d < 3) return this.start('again');
    }
    if (this.actT > this.actDur * 0.9) {
      this.act = 'none';
      this.cd = rnd.range(1, 1.9) / diff().aggro;
      this.planT = 0;
      Tokens.drop(this);
    }
  }
  /** driven to his knees before he has had his say, it is he who gets up */
  kneel(t: number) {
    if (this.torn < 2 && this.alive) return this.upAgain();
    super.kneel(t);
  }
  private tornAt = -99;
  private upAgain() {
    this.kneeling = false;
    this.poise = 100;
    this.hp = Math.max(this.hp, this.maxHp * (this.torn ? 0.2 : 0.52));
    if (G.time - this.tornAt > 7) return this.tear();
    this.begin('stagger', 'stagger', { rate: 0.9, fade: 18 });
    this.hurtSound();
  }
  /** his own hands come up, and stop */
  private tear() {
    this.torn++;
    this.tornAt = G.time;
    this.hp = Math.max(this.hp, this.maxHp * (this.torn === 1 ? 0.52 : 0.2));
    this.spared = true;
    this.tellT = 0;
    this.more = 0;
    Tokens.drop(this);
    this.begin('torn', 'n_grief', { fade: 7, loop: true });
    this.actDur = this.torn === 1 ? 2.9 : 3.4;
    sound.play('breath', { x: this.pos.x, y: 1.5, z: this.pos.z, v: 1, r: 0.8 });
    sound.play('chain', { x: this.pos.x, y: 1, z: this.pos.z, v: 0.6 });
    bus.emit('torn', this);
  }
  private fight(dt: number, d: number) {
    const p = G.player,
      T = this.actDur;
    this.brake(dt);
    if (this.actT < T - 0.8) this.face(p.pos.x, p.pos.z, 1.2, dt);
    // it takes him back
    if (this.mark(2, T - 0.72)) {
      this.ch.an.set('both', 'n_convulse', { fade: 12, loop: true, rate: 1.3 });
      sound.play('bone', { x: this.pos.x, y: 1.2, z: this.pos.z, v: 0.8 });
    }
    if (this.actT > T) {
      this.act = 'none';
      this.say('hollow_scream', 1, 1);
      G.cam.shake(0.35);
      G.stage.fx.embers(this.pos.x, this.pos.y + 1.3, this.pos.z, 0.4, 6);
      if (d < 1.7) {
        // whoever is standing that close is thrown off
        const l = d || 1;
        p.vel.x += ((p.pos.x - this.pos.x) / l) * 5;
        p.vel.z += ((p.pos.z - this.pos.z) / l) * 5;
      }
      // let alone while he had it, he holds on to a little of it
      this.cd = this.spared ? 1.9 : 0.5;
      this.plan = 'stand';
      this.planT = this.spared ? 1.4 : 0.4;
    }
  }
  hit(h: HitInfo) {
    if (!this.alive || this.act === 'held') return super.hit(h);
    // neither of the two times he fights it can be cut out of the story by one good run of blows
    const floor = this.torn < 1 ? 0.5 : this.torn < 2 ? 0.16 : 0,
      least = this.maxHp * floor + 1;
    if (this.act === 'torn') {
      // a blow already on its way is forgiven. Struck again while he is trying, he loses hold of it
      if (this.actT > 1.1) this.spared = false;
      h = { ...h, dmg: h.dmg * 0.4, stagger: 0 };
      if (!this.spared) this.actT = Math.max(this.actT, this.actDur - 0.72);
      this.hp = Math.max(Math.min(this.hp, least), this.hp - h.dmg / diff().enemyHp);
      G.stage.fx.blood(h.x, h.y, h.z, h.dx, h.dz, 8, true);
      sound.play('hit', { x: h.x, y: h.y, z: h.z, v: 0.9 });
      this.hurtSound();
      return;
    }
    if (floor && this.hp - h.dmg / diff().enemyHp < least) h = { ...h, dmg: Math.max(0, (this.hp - least) * diff().enemyHp) };
    if (G.time - this.reel > 2.4) this.reeled = 0;
    this.reel = G.time;
    this.reeled++;
    super.hit(h);
  }
  /** two in a row will stagger him. The third he walks through */
  private reel = -9;
  private reeled = 0;
  braced(h: HitInfo) {
    if (h.heavy || this.reeled < 3) return false;
    this.reeled = 0;
    this.cd = 0;
    this.plan = 'come';
    this.planT = 0.6;
    this.hurtSound();
    return true;
  }
  onDeath(h: any) {
    super.onDeath(h);
    this.riseAt = 0;
  }
  animate(dt: number) {
    if (this.act === 'none') this.gaits(dt, 'h_idle', 'h_walk', 1.41, 'h_run', 5, 2.8);
    const d = this.ch.drawn,
      own = this.act === 'torn' && this.actT > 0.25 && this.actT < this.actDur - 0.72;
    this.gray = damp(this.gray, own ? 0.22 : 1, own ? 3.2 : 7, dt);
    if (d) d.turn.value = this.gray;
    const a = this.act,
      hurt = a === 'stagger' || a === 'getup' || a === 'pushed' || a === 'kneel' || a === 'downed' || a === 'air';
    this.ch.morph('strain', own ? 0 : a === 'blow' || this.plan === 'rush' ? 1 : hurt ? 0 : 0.45);
    this.ch.morph('fear', own ? 1 : 0);
    this.ch.morph(
      'mouth',
      own ? 0.35 : hurt || (a === 'none' && this.plan === 'rush') ? 0.85 : a === 'blow' ? 0.35 : a === 'torn' ? 1 : 0,
    );
    // the head does not keep time with the rest of him: it goes over in jerks, and stays
    this.headT -= dt;
    if (this.headT < 0) {
      this.headT = rnd.range(0.25, this.plan === 'stand' ? 0.9 : 1.6);
      this.headTo = this.act === 'none' ? rnd.range(-0.42, 0.42) : 0;
    }
    this.head = damp(this.head, own || a !== 'none' ? 0 : this.headTo, 20, dt);
    const p = G.player.pos,
      off =
        this.act === 'none' && this.plan === 'round'
          ? clamp(wrap(yawOf(p.x - this.pos.x, p.z - this.pos.z) - this.yaw), -1, 1)
          : 0;
    this.bend = damp(this.bend, off, 6, dt);
    this.ch.update(dt);
    if (Math.abs(this.bend) > 0.03) this.aimSpine(this.bend * 0.8, 0);
    if (Math.abs(this.head) > 0.01) this.ch.an.bones.neck.rotateZ(this.head);
  }
}
