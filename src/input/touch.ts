import { G } from '../game/ctx';
import { bus } from '../core/events';
import { settings } from '../core/settings';
import { clamp } from '../core/math';
import type { Act, Input } from './input';
/** Phone controls. Every finger is tracked by its own identifier and re-checked against the browser's live touch list, so a lost "touchend" can never leave the stick or a button stuck on. */
const ICON: Record<string, string> = {
  fire: '<path d="M7 25 18 14m-2-6 8 8 5-5-8-8zM18 14l-3-3" />',
  aim: '<circle cx="16" cy="16" r="9"/><path d="M16 3v7M16 22v7M3 16h7M22 16h7"/>',
  dodge: '<path d="M7 20c2-9 12-12 17-5M24 8v7h-7M6 26h14"/>',
  crouch: '<path d="M8 12l8 8 8-8M8 25h16"/>',
  reload: '<path d="M25 16a9 9 0 1 1-3-6.700M25 5v6h-6"/>',
  heal: '<path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z"/>',
  interact: '<path d="M11 17V8a2 2 0 0 1 4 0v7-9a2 2 0 0 1 4 0v9-6a2 2 0 0 1 4 0v10c0 5-3 8-7 8s-6-2-8-6l-2-4c1-2 3-1 5 2z"/>',
  heavy: '<path d="M6 26 17 15M13 7l12 12 4-4L17 3zM22 24l2 5M27 22l4 1"/>',
  next: '<path d="M6 11h17l-5-5M26 21H9l5 5"/>',
  inventory: '<path d="M7 12h18v15H7zM12 12V8a4 4 0 0 1 8 0v4M7 18h18"/>',
  pause: '<path d="M11 7v18M21 7v18"/>',
  lure: '<path d="M8 22c-3-5 0-12 6-13M24 22c3-5 0-12-6-13M16 14v9"/>',
  guard: '<path d="M16 4 26 8v8c0 6-4 10-10 13C10 26 6 22 6 16V8z"/>',
  finish: '<path d="M16 4v14M9 12l7 7 7-7M7 27h18"/>',
  view: '<path d="M4 16c5-8 19-8 24 0-5 8-19 8-24 0z"/><circle cx="16" cy="16" r="3.600"/>',
  lantern: '<path d="M11 12h10l2 12H9zM12 12a4 4 0 0 1 8 0M16 3v5M16 16v4"/>',
};
/** one word on each button, so nobody has to guess at a picture */
const NAME: Record<string, string> = {
  fire: 'Strike',
  aim: 'Guard',
  dodge: 'Dodge',
  crouch: 'Crouch',
  reload: 'Load',
  heal: 'Heal',
  interact: 'Use',
  heavy: 'Heavy',
  next: 'Swap',
  inventory: 'Satchel',
  pause: 'Pause',
  view: 'View',
  lantern: 'Lantern',
};
interface B {
  el: HTMLElement;
  a: Act;
  id: number | null;
  look?: boolean;
}
export class TouchLayer {
  root: HTMLElement;
  stick: HTMLElement;
  knob: HTMLElement;
  mid: number | null = null;
  ox = 0;
  oy = 0;
  lid: number | null = null;
  lxp = 0;
  lyp = 0;
  btns: B[] = [];
  R = 54;
  private lt = 0;
  private walk: HTMLElement;
  private look: HTMLElement;
  private gone = { walk: 0, look: 0 };
  constructor(
    public inp: Input,
    parent: HTMLElement,
  ) {
    const r = (this.root = document.createElement('div'));
    r.className = 'touch';
    parent.append(r);
    this.stick = document.createElement('div');
    this.stick.className = 'stick';
    this.knob = document.createElement('i');
    this.stick.append(this.knob);
    r.append(this.stick);
    const add = (a: Act, cls: string, label: string, look = false) => {
      const e = document.createElement('div');
      e.className = 'tb ' + cls;
      e.dataset.a = a;
      e.setAttribute('role', 'button');
      e.setAttribute('aria-label', label);
      e.innerHTML = `<svg viewBox="0 0 32 32">${ICON[a] || ''}</svg><em></em><b>${NAME[a] || ''}</b>`;
      r.append(e);
      this.btns.push({ el: e, a, id: null, look });
    };
    add('fire', 'b-fire', 'Attack', true);
    add('aim', 'b-aim', 'Aim', true);
    add('dodge', 'b-dodge', 'Dodge');
    add('crouch', 'b-crouch', 'Crouch');
    add('reload', 'b-reload', 'Reload');
    add('heavy', 'b-heavy', 'Heavy strike');
    add('interact', 'b-use', 'Use');
    add('next', 'b-next', 'Next weapon');
    add('heal', 'b-heal', 'Treat wounds');
    add('lure', 'b-lure', 'Strike iron to lure');
    add('lantern', 'b-lantern', 'Lantern');
    add('view', 'b-view', 'First or third person');
    add('inventory', 'b-inv', 'Satchel');
    add('pause', 'b-pause', 'Pause');
    // until each thumb has been used once, say what it does
    this.walk = document.createElement('p');
    this.walk.className = 'teach walk';
    this.walk.textContent = 'Hold here to walk';
    this.look = document.createElement('p');
    this.look.className = 'teach look';
    this.look.textContent = 'Drag here to look';
    r.append(this.walk, this.look);
    const o = { passive: false } as any;
    r.addEventListener('touchstart', (e) => this.start(e), o);
    r.addEventListener('touchmove', (e) => this.move(e), o);
    for (const n of ['touchend', 'touchcancel']) {
      r.addEventListener(n, (e) => this.end(e as TouchEvent), o);
      window.addEventListener(n, (e) => this.sync((e as TouchEvent).touches), { passive: true });
    }
    // a first finger can land before the layer is up, and a touch never changes its target: take those here
    const stray = (e: Event) => !r.contains(e.target as Node);
    window.addEventListener(
      'touchstart',
      (e) => {
        this.inp.touchT = performance.now();
        this.inp.setDev('touch');
        if (!stray(e) || G.mode !== 'play' || G.ui?.open || (e.target as HTMLElement).closest?.('.menu,button,a,input')) return;
        this.show(true);
        this.start(e as TouchEvent);
      },
      o,
    );
    window.addEventListener('touchmove', (e) => stray(e) && (this.mid !== null || this.lid !== null) && this.move(e as TouchEvent), o);
    bus.on('inputclear', () => this.reset());
    for (const n of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault(), o);
    this.show(false);
  }
  show(v: boolean) {
    this.root.style.display = v ? 'block' : 'none';
    if (!v) this.reset();
  }
  reset() {
    this.mid = this.lid = null;
    for (const b of this.btns) {
      b.id = null;
      b.el.classList.remove('on');
      this.inp.release('touch', b.a);
    }
    this.inp.touch.mx = this.inp.touch.my = 0;
    this.inp.touch.sprint = false;
    this.stick.classList.remove('on', 'run');
    this.knob.style.transform = '';
    this.stick.style.left = this.stick.style.top = '';
  }
  private start(e: TouchEvent) {
    e.preventDefault();
    this.inp.setDev('touch');
    this.sync(e.touches);
    this.R = 54 * settings.touchScale;
    for (const t of Array.from(e.changedTouches)) {
      const el = (t.target as HTMLElement).closest?.('.tb') as HTMLElement | null;
      const b = el && this.btns.find((q) => q.el === el);
      if (b) {
        b.id = t.identifier;
        b.el.classList.add('on');
        this.inp.press('touch', b.a);
        if (b.look && this.lid === null) {
          this.lid = t.identifier;
          this.lxp = t.clientX;
          this.lyp = t.clientY;
        }
        continue;
      }
      const left = settings.leftHanded ? t.clientX > innerWidth * 0.55 : t.clientX < innerWidth * 0.45;
      if (left && this.mid === null) {
        this.mid = t.identifier;
        this.ox = clamp(t.clientX, this.R + 12, innerWidth - this.R - 12);
        this.oy = clamp(t.clientY, this.R + 12, innerHeight - this.R - 12);
        this.stick.style.left = this.ox + 'px';
        this.stick.style.top = this.oy + 'px';
        this.stick.classList.add('on');
        this.stickTo(t.clientX, t.clientY);
      } else if (this.lid === null) {
        this.lid = t.identifier;
        this.lxp = t.clientX;
        this.lyp = t.clientY;
        const n = performance.now();
        if (n - this.lt < 260) this.inp.press('touch', 'shoulder', true);
        this.lt = n;
      }
    }
  }
  private stickTo(x: number, y: number) {
    let dx = (x - this.ox) / this.R,
      dy = (y - this.oy) / this.R;
    const l = Math.hypot(dx, dy);
    const run = l > 1.28 && dy < 0.35;
    if (l > 1) {
      dx /= l;
      dy /= l;
    }
    if (l > 1.7) {
      this.ox = x - dx * this.R * 1.7;
      this.oy = y - dy * this.R * 1.7;
      this.stick.style.left = this.ox + 'px';
      this.stick.style.top = this.oy + 'px';
    }
    const m = Math.min(1, l),
      k = m < 0.14 ? 0 : (m - 0.14) / 0.86 / (m || 1);
    this.inp.touch.mx = dx * k;
    this.inp.touch.my = -dy * k;
    this.inp.touch.sprint = run;
    if (l > 0.5 && ++this.gone.walk === 25) this.walk.remove();
    this.stick.classList.toggle('run', run);
    this.knob.style.transform = `translate(${dx * this.R}px,${dy * this.R}px)`;
  }
  private move(e: TouchEvent) {
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === this.mid) this.stickTo(t.clientX, t.clientY);
      if (t.identifier === this.lid) {
        const k = 0.0052 * settings.touchSens * (this.inp.aimToggle ? 0.62 : 1);
        this.inp.touch.lx += (t.clientX - this.lxp) * k;
        this.inp.touch.ly += (t.clientY - this.lyp) * k * 0.8;
        this.lxp = t.clientX;
        this.lyp = t.clientY;
        if (++this.gone.look === 25) this.look.remove();
      }
    }
  }
  /** every control in its own place, drawn for the page that explains them */
  guide() {
    const g = document.createElement('div');
    g.className = 'touch how';
    const st = this.stick.cloneNode(true) as HTMLElement;
    st.className = 'stick';
    g.append(st);
    for (const b of this.btns) {
      if (['lure', 'heal', 'reload'].includes(b.a)) continue;
      const e = b.el.cloneNode(true) as HTMLElement;
      e.classList.remove('hide', 'on', 'held');
      e.removeAttribute('role');
      e.querySelector('em')!.textContent = '';
      delete e.dataset.cue;
      if (b.a === 'aim') e.querySelector('svg')!.innerHTML = ICON.guard;
      g.append(e);
    }
    return g;
  }
  private end(e: TouchEvent) {
    e.preventDefault();
    this.sync(e.touches);
  }
  /** trust only fingers the browser says are still down */
  sync(list: TouchList) {
    const live = new Set<number>();
    for (let i = 0; i < list.length; i++) live.add(list[i].identifier);
    if (this.mid !== null && !live.has(this.mid)) {
      this.mid = null;
      this.inp.touch.mx = this.inp.touch.my = 0;
      this.inp.touch.sprint = false;
      this.stick.classList.remove('on', 'run');
      this.knob.style.transform = '';
      this.stick.style.left = this.stick.style.top = '';
    }
    if (this.lid !== null && !live.has(this.lid)) this.lid = null;
    for (const b of this.btns)
      if (b.id !== null && !live.has(b.id)) {
        b.id = null;
        b.el.classList.remove('on');
        this.inp.release('touch', b.a);
      }
  }
  /** what a button would do now, and whether a blow it answers is on its way */
  mark(a: Act, icon: string, word: string, cue = '') {
    const b = this.btns.find((q) => q.a === a)! as B & { w?: string; k?: string; c?: string };
    if (b.k !== icon) {
      b.k = icon;
      b.el.querySelector('svg')!.innerHTML = ICON[icon] || '';
    }
    if (b.w !== word) {
      b.w = word;
      b.el.querySelector('em')!.textContent = word;
    }
    if (b.c !== cue) {
      b.c = cue;
      b.el.dataset.cue = cue;
    }
  }
  state(o: Record<string, boolean>) {
    for (const b of this.btns) if (o[b.a] !== undefined) b.el.classList.toggle('hide', !o[b.a]);
    this.btns[1].el.classList.toggle('held', this.inp.aimToggle);
  }
}
