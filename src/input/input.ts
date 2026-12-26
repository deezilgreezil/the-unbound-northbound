import { bus } from '../core/events';
import { isTouch, settings } from '../core/settings';
import { clamp } from '../core/math';
export type Act =
  | 'sprint'
  | 'crouch'
  | 'dodge'
  | 'interact'
  | 'reload'
  | 'melee'
  | 'heavy'
  | 'heal'
  | 'lantern'
  | 'lure'
  | 'sense'
  | 'shoulder'
  | 'view'
  | 'inventory'
  | 'journal'
  | 'map'
  | 'slot1'
  | 'slot2'
  | 'slot3'
  | 'slot4'
  | 'slot5'
  | 'command'
  | 'fire'
  | 'aim'
  | 'pause'
  | 'next'
  | 'prev'
  | 'ok'
  | 'back'
  | 'up'
  | 'down'
  | 'left'
  | 'right';
const PAD: [number, Act][] = [
  [0, 'interact'],
  [0, 'ok'],
  [1, 'dodge'],
  [1, 'back'],
  [2, 'reload'],
  [3, 'heal'],
  [4, 'lure'],
  [4, 'sense'],
  [5, 'melee'],
  [6, 'aim'],
  [7, 'fire'],
  [8, 'inventory'],
  [9, 'pause'],
  [10, 'sprint'],
  [11, 'crouch'],
  [12, 'next'],
  [12, 'up'],
  [13, 'lantern'],
  [13, 'down'],
  [14, 'view'],
  [14, 'left'],
  [15, 'map'],
  [15, 'right'],
];
/** One set of actions fed by keyboard+mouse, any standard gamepad, or the touch layer. */
export class Input {
  mx = 0;
  my = 0;
  lx = 0;
  ly = 0;
  device: 'kbm' | 'pad' | 'touch' = matchMedia('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'kbm';
  touchT = -1e9;
  keys = new Set<string>();
  down = new Set<Act>();
  hit = new Set<Act>();
  up = new Set<Act>();
  private queue: Act[] = [];
  private src: Record<string, Set<Act>> = { key: new Set(), pad: new Set(), touch: new Set(), mouse: new Set() };
  touch = { mx: 0, my: 0, lx: 0, ly: 0, sprint: false };
  private dx = 0;
  private dy = 0;
  locked = false;
  wantLock = false;
  aimToggle = false;
  /** with iron in hand the aim button raises a guard, and a guard is held */
  guardMode = false;
  capture: ((code: string) => void) | null = null;
  ui = true;
  script: Partial<{ mx: number; my: number; lx: number; ly: number; down: Act[] }> | null = null;
  private padPrev = new Set<Act>();
  constructor(public el: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (this.capture) {
        e.preventDefault();
        const f = this.capture;
        this.capture = null;
        f(e.code);
        return;
      }
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;
      this.setDev('kbm');
      this.keys.add(e.code);
      for (const a of this.map(e.code)) this.press('key', a);
    });
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      for (const a of this.map(e.code)) this.src.key.delete(a);
    });
    addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.clear();
        bus.emit('hidden');
      }
    });
    const ghost = () => performance.now() - this.touchT < 1500; // browsers replay a tap as a mouse
    el.addEventListener('mousedown', (e) => {
      if (ghost()) return;
      if (this.device === 'touch' && isTouch) return;
      this.setDev('kbm');
      if (!this.ui && !this.locked) this.lock();
      this.press('mouse', e.button === 2 ? 'aim' : e.button === 1 ? 'melee' : 'fire');
      if (e.button === 1) e.preventDefault();
    });
    addEventListener('mouseup', (e) => {
      this.src.mouse.delete(e.button === 2 ? 'aim' : e.button === 1 ? 'melee' : 'fire');
    });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (ghost()) return;
      if (this.ui || this.device === 'touch') return;
      const k = 0.0021 * settings.sens;
      this.dx += clamp(e.movementX, -160, 160) * k;
      this.dy += clamp(e.movementY, -160, 160) * k;
    });
    addEventListener(
      'wheel',
      (e) => {
        if (!this.ui) this.press('mouse', e.deltaY > 0 ? 'next' : 'prev', true);
      },
      { passive: true },
    );
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === el;
      if (was && !this.locked && this.wantLock && !this.ui) {
        this.wantLock = false;
        bus.emit('unlock');
      }
    });
    addEventListener('gamepadconnected', () => this.setDev('pad'));
  }
  private map(code: string): Act[] {
    const o: Act[] = [];
    for (const k in settings.binds) if (settings.binds[k] === code) o.push(k as Act);
    if (code === 'Escape') o.push('pause', 'back');
    if (code === 'Enter') o.push('ok');
    if (code === 'ArrowUp') o.push('up');
    if (code === 'ArrowDown') o.push('down');
    if (code === 'ArrowLeft') o.push('left');
    if (code === 'ArrowRight') o.push('right');
    return o;
  }
  setDev(d: Input['device']) {
    if (this.device !== d) {
      this.device = d;
      bus.emit('device', d);
    }
  }
  lock() {
    if (this.device !== 'kbm') return;
    try {
      const p: any = (this.el as any).requestPointerLock?.();
      this.wantLock = true;
      p?.catch?.(() => {
        this.wantLock = false;
      });
    } catch {
      this.wantLock = false;
    }
  }
  unlock() {
    this.wantLock = false;
    if (document.pointerLockElement) document.exitPointerLock();
  }
  press(s: string, a: Act, tap = false) {
    if (!tap) this.src[s].add(a);
    this.queue.push(a);
  }
  release(s: string, a: Act) {
    this.src[s].delete(a);
  }
  clear() {
    this.keys.clear();
    for (const k in this.src) this.src[k].clear();
    this.touch.mx = this.touch.my = this.touch.lx = this.touch.ly = 0;
    this.touch.sprint = false;
    this.queue.length = 0;
    bus.emit('inputclear');
  }
  poll(dt: number) {
    const prev = new Set(this.down);
    let pad: Gamepad | null = null;
    try {
      for (const p of navigator.getGamepads?.() || [])
        if (p && p.connected && p.mapping === 'standard') {
          pad = p;
          break;
        }
    } catch {
      /* blocked in some frames */
    }
    let px = 0,
      py = 0,
      plx = 0,
      ply = 0;
    if (pad) {
      const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
      px = dz(pad.axes[0]);
      py = dz(pad.axes[1]);
      plx = dz(pad.axes[2]);
      ply = dz(pad.axes[3]);
      const now = new Set<Act>();
      for (const [i, a] of PAD) if (pad.buttons[i]?.pressed || (pad.buttons[i]?.value || 0) > 0.4) now.add(a);
      if (now.size || px || py || plx || ply) this.setDev('pad');
      for (const a of now) if (!this.padPrev.has(a)) this.queue.push(a);
      this.padPrev = now;
      this.src.pad = now;
    } else if (this.padPrev.size) {
      this.padPrev.clear();
      this.src.pad.clear();
    }
    this.down = new Set([...this.src.key, ...this.src.mouse, ...this.src.pad, ...this.src.touch]);
    this.hit = new Set(this.queue);
    this.queue.length = 0;
    const k = this.keys,
      b = settings.binds;
    let x = (k.has(b.right) ? 1 : 0) - (k.has(b.left) ? 1 : 0),
      y = (k.has(b.forward) ? 1 : 0) - (k.has(b.back) ? 1 : 0);
    x += px + this.touch.mx;
    y += -py + this.touch.my;
    const cr = (v: number) => v * Math.abs(v) ** 0.7;
    const ps = 3.0 * settings.sens * (this.down.has('aim') ? 0.55 : 1);
    this.lx = this.dx + cr(plx) * ps * dt + this.touch.lx;
    this.ly = (this.dy + cr(ply) * ps * 0.75 * dt + this.touch.ly) * (settings.invertY ? -1 : 1);
    this.dx = this.dy = this.touch.lx = this.touch.ly = 0;
    if (this.touch.sprint) this.down.add('sprint');
    if ((!settings.holdAim || this.device === 'touch') && !this.guardMode) {
      if (this.hit.has('aim')) this.aimToggle = !this.aimToggle;
      this.aimToggle ? this.down.add('aim') : this.down.delete('aim');
    } else this.aimToggle = false;
    if (this.script) {
      const s = this.script;
      x = s.mx ?? x;
      y = s.my ?? y;
      this.lx = s.lx ?? this.lx;
      this.ly = s.ly ?? this.ly;
      if (s.down) {
        for (const a of s.down) {
          if (!prev.has(a)) this.hit.add(a);
          this.down.add(a);
        }
      }
    }
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    this.mx = x;
    this.my = y;
    this.up.clear();
    for (const a of prev) if (!this.down.has(a)) this.up.add(a);
  }
  rumble(strong: number, weak: number, ms: number) {
    if (!settings.vibration) return;
    try {
      if (this.device === 'pad')
        for (const p of navigator.getGamepads?.() || [])
          (p as any)?.vibrationActuator?.playEffect?.('dual-rumble', {
            duration: ms,
            strongMagnitude: clamp(strong),
            weakMagnitude: clamp(weak),
          });
      else if (this.device === 'touch') navigator.vibrate?.(Math.min(80, ms * (0.3 + strong * 0.6)));
    } catch {
      /* not supported */
    }
  }
  label(a: Act): string {
    if (this.device === 'pad')
      return (
        (
          {
            interact: 'A',
            dodge: 'B',
            reload: 'X',
            heal: 'Y',
            aim: 'LT',
            fire: 'RT',
            melee: 'RB',
            lure: 'LB',
            sprint: 'L3',
            crouch: 'R3',
            inventory: 'View',
            pause: 'Menu',
            next: 'D-pad up',
            lantern: 'D-pad down',
            view: 'D-pad left',
            map: 'D-pad right',
          } as any
        )[a] || a
      );
    if (a === 'fire') return 'Left mouse';
    if (a === 'aim') return 'Right mouse';
    return keyName(settings.binds[a] || a);
  }
}
export const keyName = (c: string) =>
  c
    .replace(/^Key|^Digit/, '')
    .replace('ShiftLeft', 'Shift')
    .replace('ControlLeft', 'Ctrl')
    .replace('Arrow', 'Arrow ');
