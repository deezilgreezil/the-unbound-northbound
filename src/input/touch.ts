import { G } from '../game/ctx';
import { bus } from '../core/events';
import { settings, saveSettings } from '../core/settings';
import { clamp } from '../core/math';
import type { Act, Input } from './input';
/** Phone controls. Every finger is tracked by its own identifier and re-checked against the browser's live touch list, so a lost "touchend" can never leave the stick or a button stuck on. */
export const ICON: Record<string, string> = {
  fists:
    '<path d="M10 17c0-3 4-4 5-1 0-4 5-4 6 0 1-3 5-3 6 1 1-2 4-1 4 2v7c0 5-4 8-9 8h-3c-5 0-9-3-9-8zM15 16v5M21 16v5M27 17v4M10 24c4 2 9 1 11-2"/>',
  hammer: '<path d="M12 27 23 16M18 9l13 13-4 4L14 13z" class="f"/>',
  hatchet: '<path d="M11 29 24 12M20 8c5-1 9 2 10 9-4 0-7-1-10-4z" class="f"/>',
  knife: '<path d="M9 31l6-6M14 22l4 4 13-14c1-3 1-4 0-5-7 1-13 8-17 15z" class="f"/>',
  revolver: '<path d="M7 13h22v5H18l-2 3h-3l-2 8H6l2-10z" class="f"/>',
  shotgun: '<path d="M4 25l8-6h5L34 11v4L18 23h-4l-7 7z" class="f"/>',
  knee: '<path d="M13 8c2 5 5 8 10 9l8-1M31 16l-3 9 5 2"/><circle cx="31" cy="15" r="3"/><path d="M36 9l2-3M38 14h3M36 19l3 2" class="f"/>',
  heavy: '<path d="M9 31 20 20M16 13l11 11 4-4L20 9zM29 28l3 3M31 24h4M25 31v4" class="f"/>',
  finish: '<path d="M20 7v16M12 17l8 8 8-8M9 32h22"/>',
  guard: '<path d="M20 7 31 11v9c0 7-5 11-11 14C14 31 9 27 9 20v-9z"/>',
  view: '<path d="M6 20c5-8 9-10 14-10s9 2 14 10c-5 8-9 10-14 10S11 28 6 20z"/><circle cx="20" cy="20" r="5"/>',
  aim: '<circle cx="20" cy="20" r="9"/><path d="M20 6v8M20 26v8M6 20h8M26 20h8"/>',
  dodge: '<path d="M8 27c1-10 8-14 19-13M22 8l7 6-6 7"/>',
  crouch: '<path d="M11 13l9 8 9-8M11 21l9 8 9-8"/>',
  cover: '<path d="M8 9v23M8 14h6M8 22h6M8 30h6"/><circle cx="22" cy="13" r="3.4"/><path d="M20 18l-2 8 5 3 1 6M19 21l8 3"/>',
  leave: '<path d="M8 9v23M14 20h17M25 13l7 7-7 7"/>',
  stand: '<path d="M11 21l9-8 9 8M11 29l9-8 9 8"/>',
  reload: '<path d="M30 20a10 10 0 1 1-3-7M28 7v7h-7"/>',
  heal: '<path d="M17 10h6v7h7v6h-7v7h-6v-7h-7v-6h7z"/>',
  interact:
    '<path d="M13 21v-8a2 2 0 0 1 4 0v-3a2 2 0 0 1 4 0v3a2 2 0 0 1 4 0v3a2 2 0 0 1 4 0v8c0 5-3 8-8 8-4 0-6-2-8-5l-4-6c1-2 3-1 4 0z"/>',
  lantern: '<path d="M14 15h12v14H14zM16 15c0-7 8-7 8 0M20 19c3 3 2 6 0 6s-3-3 0-6"/>',
  inventory: '<path d="M9 16h22v14H9zM15 16v-5h10v5M9 21h22M18 21v3h4v-3"/>',
  pause: '<path d="M15 11v18M25 11v18"/>',
  next: '<path d="M10 15h18l-4-4M30 25H12l4 4"/>',
  sense:
    '<path d="M20 8c-6 0-9 4-9 9 0 4 3 5 3 9 0 3 2 6 5 6s4-2 4-5c0-4 5-4 5-10 0-5-3-9-8-9z"/><path d="M16 18c0-3 1.5-5 4-5s4 2 4 4-3 3-3 5M6 12v14M34 12v14"/>',
  map: '<path d="M7 11l8-3 10 4 8-3v20l-8 3-10-4-8 3zM15 8v20M25 12v20"/>',
  lure: '<path d="M9 27c-2-5 1-9 5-9 4 0 8 3 7 8-1 4-10 5-12 1zM18 14c4-5 8-6 13-4M27 6l4 4-5 3"/>',
};
/** one word on each button, so nobody has to guess at a picture */
const NAME: Record<string, string> = {
  fire: 'Strike',
  aim: 'Guard',
  dodge: 'Dodge',
  crouch: 'Crouch',
  reload: 'Load',
  heal: 'Treat',
  interact: 'Use',
  heavy: 'Heavy',
  next: 'Swap',
  inventory: 'Satchel',
  pause: 'Menu',
  view: 'View',
  lantern: 'Lamp',
  lure: 'Stone',
  sense: 'Listen',
  wheel: 'Gear',
};
/** presses after which a button's name is no longer needed */
const LEARN = 5;
interface B {
  el: HTMLElement;
  a: Act;
  id: number | null;
  look?: boolean;
}
/** a label that opens with one of these names what the button does; anything else is something to look at */
const VERB =
  /^(Take|Read|Work|Forge|Use|Drive|Try|Close|Open|Knock|Ring|Drink|Unlock|Fit|Turn|Push|Pull|Cut|Throw|Break|Light|Give|Shape|Speak|Talk|Go|Look|Strike|Bellows|Quench|Pick|Free|Climb|Wash|Call|Rest|Wait|Kneel|Help|Lift|Hang|Leave|Follow|Set|Hide|Listen|Examine|Untie|Carry|Search|Eat|Feed|Spring|Lay|Lie|Sit|Tell|Ask|Bury|Board|Nail|Stand|Pour|Mend|Split|Unfold|Have|Get|Show|Heat|Uncover|Put|Haul|Bring)$/;
export class TouchLayer {
  root: HTMLElement;
  stick: HTMLElement;
  knob: HTMLElement;
  /** the button with the meter round it */
  get sense() {
    return this.btns.find((q) => q.a === 'sense')!.el;
  }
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
  /** a finger that has only touched the glass so far: lifted quickly, it points at somebody */
  private pt: { id: number; x: number; y: number; t: number } | null = null;
  private lab: HTMLElement;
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
    const rn = document.createElement('em');
    rn.textContent = 'Run';
    this.stick.append(this.knob, rn);
    r.append(this.stick);
    const add = (a: Act, cls: string, label: string, look = false) => {
      const e = document.createElement('div');
      e.className = 'tb ' + cls;
      e.dataset.a = a;
      e.setAttribute('role', 'button');
      e.setAttribute('aria-label', label);
      e.innerHTML = `<svg viewBox="0 0 40 40">${ICON[a === 'fire' ? 'hammer' : a] || ''}</svg><em></em><b>${NAME[a] || ''}</b>`;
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
    add('heal', 'b-heal', 'Treat wounds');
    add('sense', 'b-sense', 'Listen for the others');
    add('lure', 'b-lure', 'Throw a stone where he is looking');
    add('wheel', 'b-gear', 'Gear: weapons, lamp, satchel, map and view');
    add('pause', 'b-pause', 'Pause');
    this.names();
    // until each thumb has been used once, say what it does
    this.walk = document.createElement('p');
    this.walk.className = 'teach walk';
    this.walk.textContent = 'Hold here to walk';
    this.look = document.createElement('p');
    this.look.className = 'teach look';
    this.look.textContent = 'Drag here to look';
    this.lab = document.createElement('p');
    this.lab.className = 'ulab';
    r.append(this.walk, this.look, this.lab);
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
    window.addEventListener(
      'touchmove',
      (e) => stray(e) && (this.mid !== null || this.lid !== null) && this.move(e as TouchEvent),
      o,
    );
    bus.on('inputclear', () => this.reset());
    for (const n of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault(), o);
    this.show(false);
  }
  private learn(b: B) {
    const n = (settings.known[b.a] = (settings.known[b.a] || 0) + 1);
    if (n !== LEARN) return;
    saveSettings();
    this.names();
  }
  /** which names are still worth showing */
  names() {
    for (const b of this.btns) b.el.classList.toggle('known', (settings.known[b.a] || 0) >= LEARN);
  }
  /** light up the button a lesson is about */
  teach(a?: Act[]) {
    for (const b of this.btns) b.el.classList.toggle('lesson', !!a?.includes(b.a));
  }
  name(a: Act, w: string) {
    const b = this.btns.find((q) => q.a === a)! as B & { nm?: string };
    if (b.nm === w) return;
    b.nm = w;
    b.el.querySelector('b')!.textContent = w;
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
    if (e.cancelable) e.preventDefault();
    this.inp.setDev('touch');
    this.sync(e.touches);
    this.R = 58 * settings.touchScale * settings.stickScale;
    for (const t of Array.from(e.changedTouches)) {
      const el = (t.target as HTMLElement).closest?.('.tb') as HTMLElement | null;
      const b = el && this.btns.find((q) => q.el === el);
      if (b) {
        b.id = t.identifier;
        b.el.classList.add('on');
        this.inp.press('touch', b.a);
        this.learn(b);
        if (b.look && this.lid === null) {
          this.lid = t.identifier;
          this.lxp = t.clientX;
          this.lyp = t.clientY;
        }
        continue;
      }
      if (t.clientY < innerHeight * 0.26) bus.emit('peek');
      this.pt = { id: t.identifier, x: t.clientX, y: t.clientY, t: performance.now() };
      let left = settings.leftHanded ? t.clientX > innerWidth * 0.55 : t.clientX < innerWidth * 0.45;
      let hx = t.clientX,
        hy = t.clientY;
      if (settings.fixedStick && left && this.mid === null) {
        // it waits where it was put: a thumb near it steers, a thumb anywhere else looks
        const q = this.stick.getBoundingClientRect();
        hx = q.left + q.width / 2;
        hy = q.top + q.height / 2;
        left = Math.hypot(t.clientX - hx, t.clientY - hy) < this.R * 2;
      }
      if (left && this.mid === null) {
        this.mid = t.identifier;
        this.ox = clamp(hx, this.R + 12, innerWidth - this.R - 12);
        this.oy = clamp(hy, this.R + 12, innerHeight - this.R - 12);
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
    if (l > 1.7 && !settings.fixedStick) {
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
    if (e.cancelable) e.preventDefault();
    for (const t of Array.from(e.changedTouches)) {
      if (this.pt?.id === t.identifier && Math.hypot(t.clientX - this.pt.x, t.clientY - this.pt.y) > 14) this.pt = null;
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
      if (['lure', 'heal', 'reload', 'sense'].includes(b.a)) continue;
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
    if (e.cancelable) e.preventDefault();
    this.sync(e.touches);
  }
  /** trust only fingers the browser says are still down */
  sync(list: TouchList) {
    const live = new Set<number>();
    for (let i = 0; i < list.length; i++) live.add(list[i].identifier);
    if (this.pt && !live.has(this.pt.id)) {
      const q = { x: this.pt.x, y: this.pt.y, took: false };
      if (performance.now() - this.pt.t < 260) bus.emit('point', q);
      if (q.took) this.lt = 0;
      this.pt = null;
    }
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
  /** the one button for whatever is in reach: a verb on it, the rest of the sentence beside it, and how far a hold has got */
  use(t: string, held = 0) {
    const b = this.btns.find((q) => q.a === 'interact')! as B & { h?: number };
    if (t && this.lab.textContent !== t) {
      this.lab.textContent = t;
      const w = t.split(' ')[0];
      this.name('interact', VERB.test(w) ? w : 'Look');
    }
    this.lab.classList.toggle('on', !!t && t.includes(' '));
    if (b.h !== held) b.el.style.setProperty('--h', String((b.h = held)));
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
