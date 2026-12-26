import * as T from 'three';
import { G } from '../game/ctx';
import { Overseer } from './foes';
import type { HitInfo } from './enemy';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { rnd } from '../core/math';
import { WATER } from '../world/terrain';
/** The Order's own. They were paid once. Now they wear the iron, and the Root wears them. While the collar is locked it holds them together. */
export class Enforcer extends Overseer {
  name = 'Enforcer';
  collar: number;
  private lock: T.Object3D;
  private tossed: { v: T.Vector3; t: number } | null = null;
  /** has stopped, and turned to look at the river */
  called = false;
  constructor(o: any) {
    super({ ...o, club: true, cast: 'enforcer' });
    this.dark = true;
    this.barks = false;
    this.maxHp = this.hp = 175;
    this.collar = o.collar ?? 2;
    this.canKneel = this.collar <= 0;
    this.edge = 1;
    // a sledge, not a stick
    this.gun.visible = false;
    const s = G.world.one('tools' as any, 'sledge', 0, 0, 0);
    s.removeFromParent();
    this.ch.hold(s, 'haft');
    // and no lantern: they do not need one
    this.lamp.color?.setHex?.(0xff7a30);
    this.lamp.power = 3.2;
    for (const c of [...this.ch.an.bones.hips.children]) if (!(c as any).isBone) c.visible = false;
    this.lock = G.world.one('guns', 'padlock', 0, 0, 0);
    this.lock.removeFromParent();
    const n = this.ch.an.bones.neck || this.ch.an.bones.head;
    n.add(this.lock);
    this.lock.position.set(0, -0.045, 0.175);
    this.lock.scale.setScalar(2.1);
    this.lock.visible = this.collar > 0;
  }
  say(n: string, v = 1, gap = 0) {
    super.say(({ ov: 'hollow', ov_shout: 'warden_grunt', ov_hurt: 'hollow_hurt', ov_die: 'hollow_die' } as any)[n] || n, v, gap);
  }
  braced(h: HitInfo) {
    return this.collar > 0 ? !(h.heavy || h.react === 'drive') : super.braced(h);
  }
  hit(h: HitInfo) {
    if (!this.alive || this.act === 'held') return;
    if (this.collar > 0) {
      const big = h.kind === 'melee' && (h.heavy || h.react === 'drive' || h.react === 'down') && h.weapon === 'hammer',
        blast = h.kind === 'shot' && h.weapon === 'shotgun' && h.part === 'head';
      sound.play('clang', { x: h.x, y: h.y, z: h.z, v: big ? 1 : 0.55, r: big ? 0.8 : 1.3 });
      G.stage.fx.sparks(h.x, h.y, h.z, big ? 26 : 9, -h.dx, 0.6, -h.dz, 1.1);
      if (big || blast) {
        this.collar--;
        this.poise = 100;
        if (this.collar <= 0) {
          this.open(h);
          return;
        }
        this.lock.rotation.z = 0.7;
        this.begin('stagger', 'stagger', { rate: 1, fade: 26 });
        this.vel.x += h.dx * 3;
        this.vel.z += h.dz * 3;
        this.hurtSound();
      } else {
        bus.emit('collared', this);
        this.vel.x += h.dx * 0.6;
        this.vel.z += h.dz * 0.6;
      }
      // it is iron: next to nothing gets through
      this.hp = Math.max(1, this.hp - h.dmg * (big ? 0.3 : 0.12));
      this.struckT = G.time;
      return;
    }
    super.hit(h);
  }
  private open(h: HitInfo) {
    this.canKneel = true;
    const b = this.ch.bonePos('head', new T.Vector3());
    G.scene.attach(this.lock);
    this.tossed = { v: new T.Vector3(h.dx * 4 + rnd.range(-1, 1), 4.6, h.dz * 4 + rnd.range(-1, 1)), t: 0 };
    G.stage.fx.sparks(b.x, b.y - 0.1, b.z, 40, -h.dx, 1, -h.dz, 1.5);
    G.stage.fx.blood(b.x, b.y - 0.15, b.z, h.dx, h.dz, 34, true);
    sound.play('slam', { x: b.x, y: b.y, z: b.z, v: 0.8, r: 1.4 });
    G.hitstop = 0.09;
    G.cam.shake(0.4);
    this.hp = Math.min(this.hp, 110);
    this.say('hollow_scream', 0.9);
    this.kneel(3);
    bus.emit('uncollared', this);
  }
  animate(dt: number) {
    const f = this.tossed;
    if (f) {
      f.t += dt;
      f.v.y -= 14 * dt;
      this.lock.position.addScaledVector(f.v, dt);
      this.lock.rotation.x += 9 * dt;
      this.lock.rotation.z += 7 * dt;
      const y = Math.max(WATER, G.world.floorAt(this.lock.position.x, this.lock.position.z)) + 0.05;
      if (this.lock.position.y < y) {
        this.lock.position.y = y;
        if (f.v.y < -2) sound.play('clang', { x: this.lock.position.x, y, z: this.lock.position.z, v: 0.4, r: 1.7 });
        f.v.set(f.v.x * 0.4, -f.v.y * 0.3, f.v.z * 0.4);
        if (f.t > 1.4) this.tossed = null;
      }
    }
    super.animate(dt);
  }
  perceive(dt: number) {
    if (this.called) this.aware = 0;
    else super.perceive(dt);
  }
  // ---- told where to be, in scenes
  private clip = 'stand';
  put7(x: number, z: number, yaw: number, clip = 'stand') {
    this.called = true;
    this.pos.set(x, G.world.floorAt(x, z), z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.clip = clip;
    this.ch.an.set('both', clip, { loop: clip === 'stand' || clip === 'walk' || clip === 'o_guard', restart: true, fade: 14 });
    this.ch.g.position.copy(this.pos);
    this.ch.g.rotation.set(0, yaw, 0);
  }
  fall7(x: number, z: number, wet = false) {
    this.called = true;
    this.clip = 'thrown';
    this.ch.an.set('both', 'thrown', { loop: false, restart: true, fade: 20 });
    this.slide = { x, z, wet, t: 0 };
  }
  private slide: { x: number; z: number; wet: boolean; t: number } | null = null;
  /** walking north, and not stopping for the river */
  wade = 0;
  private drift(dt: number) {
    const s = this.slide;
    if (s) {
      s.t += dt;
      const k = 1 - Math.exp(-6 * dt);
      this.pos.x += (s.x - this.pos.x) * k;
      this.pos.z += (s.z - this.pos.z) * k;
      this.pos.y = s.wet ? this.pos.y - 2.4 * dt * Math.min(1, s.t * 1.6) : G.world.floorAt(this.pos.x, this.pos.z);
    } else if (this.wade) {
      if (this.clip !== 'walk') {
        this.clip = 'walk';
        this.ch.an.set('both', 'walk', { loop: true, fade: 5, rate: 0.8 });
      }
      this.pos.z -= this.wade * dt;
      this.pos.y = Math.max(G.world.H(this.pos.x, this.pos.z), -3.4);
    }
    this.ch.g.position.copy(this.pos);
    this.ch.g.rotation.set(0, this.yaw, 0);
  }
  update(dt: number) {
    if (this.called && this.alive) {
      this.lamp.on = false;
      this.drift(dt);
      this.ch.update(dt);
      return;
    }
    super.update(dt);
  }
  dispose() {
    this.lock.removeFromParent();
    super.dispose();
  }
}
