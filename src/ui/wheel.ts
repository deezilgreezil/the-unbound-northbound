import { G } from '../game/ctx';
import { ICON } from '../input/touch';
import { WEAPONS } from '../game/items';
import { sound } from '../audio/audio';
import { bus } from '../core/events';
import { settings, saveSettings } from '../core/settings';
interface Slot {
  icon: string;
  name: string;
  note: string;
  on: boolean;
  go: () => void;
}
/** Everything he carries on one ring, with the world slowed to a crawl while it is open.
 *  A thumb taps a slot; a stick or a mouse leans toward one and lets go. */
export class Wheel {
  el = document.createElement('div');
  open = false;
  private mid = document.createElement('div');
  private slots: Slot[] = [];
  private els: HTMLElement[] = [];
  private sel = -1;
  private ax = 0;
  private ay = 0;
  /** opened by holding something down, so letting go chooses */
  private held = false;
  constructor(parent: HTMLElement) {
    this.el.className = 'wheel';
    this.el.setAttribute('role', 'menu');
    this.mid.className = 'mid';
    parent.append(this.el);
    const stop = (e: Event) => {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
    };
    const pick = (e: Event) => {
      if (!this.open) return;
      stop(e);
      G.input.touchT = performance.now();
      const t = (e.target as HTMLElement).closest?.('.ws') as HTMLElement | null;
      this.sel = t ? this.els.indexOf(t) : -1;
      this.close(true);
    };
    this.el.addEventListener('touchstart', pick, { passive: false });
    this.el.addEventListener('mousedown', (e) => performance.now() - G.input.touchT > 1200 && pick(e));
    this.el.addEventListener('touchmove', stop, { passive: false });
    bus.on('inputclear', () => this.close(false));
  }
  private list(): Slot[] {
    const p = G.player,
      o: Slot[] = [];
    for (const id of G.inv.s.quick.filter(Boolean)) {
      const w = WEAPONS[id];
      const n = w.kind === 'gun' ? `${G.inv.s.mags?.[id] ?? 0} / ${G.inv.count(w.ammo!)}` : '';
      o.push({ icon: id, name: w.name, note: n, on: G.inv.s.equip === id, go: () => p.equip(id) });
    }
    o.push({ icon: 'fists', name: 'Bare hands', note: '', on: G.inv.s.equip === 'fists', go: () => p.equip('fists') });
    o.push({ icon: 'heal', name: 'Treat wounds', note: p.bleeding ? 'Bleeding' : '', on: false, go: () => p.startHeal() });
    o.push({ icon: 'lantern', name: p.lantern ? 'Put out the lamp' : 'Light the lamp', note: '', on: p.lantern, go: () => p.setLamp(!p.lantern) });
    o.push({ icon: 'inventory', name: 'Satchel', note: '', on: false, go: () => G.ui.satchel() });
    o.push({ icon: 'map', name: 'Map', note: '', on: false, go: () => G.ui.map() });
    o.push({
      icon: 'view',
      name: settings.first ? 'Over his shoulder' : 'Through his eyes',
      note: '',
      on: false,
      go: () => {
        settings.first = !settings.first;
        G.cam.side = 1;
        saveSettings();
      },
    });
    return o;
  }
  toggle(held = false) {
    if (this.open) return this.close(false);
    const p = G.player;
    if (G.mode !== 'play' || G.ui.open || !p.alive || p.fin || p.disarm || p.act === 'grab') return;
    this.open = true;
    this.held = held;
    this.ax = this.ay = 0;
    this.slots = this.list();
    this.sel = held ? this.slots.findIndex((s) => s.on) : -1;
    const n = this.slots.length;
    this.els = this.slots.map((s, i) => {
      const e = document.createElement('div'),
        a = (i / n) * Math.PI * 2 - Math.PI / 2;
      e.className = 'ws' + (s.on ? ' cur' : '');
      e.setAttribute('role', 'menuitem');
      e.setAttribute('aria-label', s.name);
      e.style.setProperty('--cx', Math.cos(a).toFixed(4));
      e.style.setProperty('--cy', Math.sin(a).toFixed(4));
      e.innerHTML = `<svg viewBox="0 0 40 40">${ICON[s.icon] || ICON.inventory}</svg><b></b>`;
      e.querySelector('b')!.textContent = s.name;
      return e;
    });
    this.el.replaceChildren(...this.els, this.mid);
    this.el.classList.add('on');
    document.documentElement.classList.add('wheeling');
    this.draw();
    sound.play('cloth', { v: 0.3 });
  }
  close(pick: boolean) {
    if (!this.open) return;
    this.open = false;
    this.el.classList.remove('on');
    document.documentElement.classList.remove('wheeling');
    G.slowT = 0;
    const s = pick ? this.slots[this.sel] : null;
    if (s && G.mode === 'play') s.go();
  }
  private draw() {
    this.els.forEach((e, i) => e.classList.toggle('sel', i === this.sel));
    const s = this.slots[this.sel] || this.slots.find((q) => q.on);
    this.mid.textContent = s ? s.name : '';
    if (s?.note) {
      const t = document.createElement('small');
      t.textContent = s.note;
      this.mid.append(t);
    }
  }
  /** before he moves: the ring takes the looking hand, and leaves him his feet */
  update() {
    const I = G.input;
    if (!this.open) {
      if (G.mode === 'play' && I.hit.has('wheel')) this.toggle(I.device !== 'touch');
      return;
    }
    if (G.mode !== 'play' || !G.player.alive) return this.close(false);
    G.slow = 0.12;
    G.slowT = 0.1;
    this.ax = Math.max(-1, Math.min(1, this.ax * 0.96 + I.lx * 7));
    this.ay = Math.max(-1, Math.min(1, this.ay * 0.96 + I.ly * 7));
    if (Math.hypot(this.ax, this.ay) > 0.3) {
      const n = this.slots.length,
        a = Math.atan2(this.ay, this.ax) + Math.PI / 2,
        i = ((Math.round((a / (Math.PI * 2)) * n) % n) + n) % n;
      if (i !== this.sel) {
        this.sel = i;
        this.draw();
        sound.play('cloth', { v: 0.12 });
      }
    }
    const ok = I.hit.has('interact') || I.hit.has('fire'),
      no = I.hit.has('dodge') || I.hit.has('pause');
    I.lx = I.ly = 0;
    for (const a of ['fire', 'aim', 'interact', 'dodge', 'melee', 'heavy', 'pause', 'reload', 'heal', 'crouch', 'next', 'prev', 'lure', 'sense', 'lantern', 'view', 'shoulder'] as const) {
      I.hit.delete(a);
      I.down.delete(a);
    }
    if (ok) this.close(true);
    else if (no) this.close(false);
    else if (this.held && !I.down.has('wheel')) this.close(true);
  }
}
