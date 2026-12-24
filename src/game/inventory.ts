import { ITEMS, RECIPES, WEAPONS, type Recipe } from './items';
import { bus } from '../core/events';
export interface Slot {
  id: string;
  n: number;
}
export interface InvState {
  slots: Slot[];
  size: number;
  quest: string[];
  mags: Record<string, number>;
  dur: Record<string, number>;
  up: string[];
  docs: string[];
  equip: string;
  quick: string[];
}
export const freshInv = (): InvState => ({
  slots: [{ id: 'hammer', n: 1 }],
  size: 12,
  quest: [],
  mags: { revolver: 0, shotgun: 0 },
  dur: { hammer: 100, hatchet: 100, knife: 100 },
  up: [],
  docs: [],
  equip: 'hammer',
  quick: ['hammer', '', '', ''],
});
/** the satchel: few pockets, honest limits */
export class Inventory {
  s: InvState = freshInv();
  load(s: InvState) {
    this.s = structuredClone(s);
    bus.emit('inv');
  }
  count(id: string) {
    if (ITEMS[id]?.quest) return this.s.quest.includes(id) ? 1 : 0;
    return this.s.slots.reduce((a, s) => a + (s.id === id ? s.n : 0), 0);
  }
  has(id: string, n = 1) {
    return this.count(id) >= n;
  }
  /** returns how many did not fit */
  add(id: string, n = 1): number {
    const it = ITEMS[id];
    if (!it) return n;
    if (it.quest) {
      if (!this.s.quest.includes(id)) this.s.quest.push(id);
      bus.emit('inv');
      return 0;
    }
    if (it.cat === 'weapon' && this.has(id)) {
      if (id === 'hatchet') {
        this.s.dur.hatchet = 100;
        bus.emit('inv');
        return 0;
      }
      return n;
    }
    let left = n;
    for (const s of this.s.slots)
      if (s.id === id && s.n < it.max) {
        const k = Math.min(left, it.max - s.n);
        s.n += k;
        left -= k;
        if (!left) break;
      }
    while (left > 0 && this.s.slots.length < this.s.size) {
      const k = Math.min(left, it.max);
      this.s.slots.push({ id, n: k });
      left -= k;
    }
    if (left < n && it.cat === 'weapon') {
      if (id !== 'hammer') this.s.dur[id] = 100;
      const q = this.s.quick.indexOf('');
      if (!this.s.quick.includes(id) && q >= 0) this.s.quick[q] = id;
    }
    bus.emit('inv');
    return left;
  }
  take(id: string, n = 1): number {
    let left = n;
    if (ITEMS[id]?.quest) {
      this.s.quest = this.s.quest.filter((q) => q !== id);
      bus.emit('inv');
      return n;
    }
    for (let i = this.s.slots.length - 1; i >= 0 && left > 0; i--) {
      const s = this.s.slots[i];
      if (s.id !== id) continue;
      const k = Math.min(left, s.n);
      s.n -= k;
      left -= k;
      if (!s.n) this.s.slots.splice(i, 1);
    }
    if (!this.has(id)) this.s.quick = this.s.quick.map((q) => (q === id ? '' : q));
    bus.emit('inv');
    return n - left;
  }
  drop(i: number) {
    const s = this.s.slots[i];
    if (!s || s.id === 'hammer') return null;
    this.s.slots.splice(i, 1);
    if (WEAPONS[s.id]) {
      this.s.quick = this.s.quick.map((q) => (q === s.id ? '' : q));
      if (this.s.equip === s.id) this.s.equip = 'hammer';
    }
    bus.emit('inv');
    return s;
  }
  sort() {
    const o = ['weapon', 'ammo', 'medicine', 'food', 'material', 'valuable'];
    this.s.slots.sort((a, b) => o.indexOf(ITEMS[a.id].cat) - o.indexOf(ITEMS[b.id].cat) || a.id.localeCompare(b.id));
    bus.emit('inv');
  }
  swap(a: number, b: number) {
    const s = this.s.slots;
    if (!s[a] || !s[b]) return;
    [s[a], s[b]] = [s[b], s[a]];
    bus.emit('inv');
  }
  can(r: Recipe) {
    return (
      Object.entries(r.need).every(([k, v]) => this.has(k, v)) &&
      !(r.once && this.s.up.includes(r.id)) &&
      (!r.req || this.s.up.includes(r.req))
    );
  }
  craft(id: string) {
    const r = RECIPES.find((q) => q.id === id);
    if (!r || !this.can(r)) return false;
    for (const [k, v] of Object.entries(r.need)) this.take(k, v);
    if (r.give) {
      const left = this.add(r.give[0], r.give[1]);
      if (left === r.give[1]) {
        for (const [k, v] of Object.entries(r.need)) this.add(k, v);
        return false;
      }
    }
    if (r.act === 'repair') this.s.dur.hammer = 100;
    else if (r.act === 'satchel') this.s.size += 4;
    if (r.once) this.s.up.push(r.id);
    if (r.act === 'reinforce') this.s.dur.hammer = 100;
    bus.emit('inv');
    return true;
  }
  up(id: string) {
    return this.s.up.includes(id);
  }
  wear(id: string, k = 1) {
    const w = WEAPONS[id].wear || 0;
    if (!w) return false;
    const h = id === 'hammer' && this.up('reinforce') ? 0.5 : 1;
    this.s.dur[id] = Math.max(0, (this.s.dur[id] ?? 100) - w * k * h);
    if (id === 'hatchet' && this.s.dur[id] <= 0) {
      this.take(id, 1);
      if (this.s.equip === id) this.s.equip = 'hammer';
      bus.emit('broke', id);
      return true;
    }
    return false;
  }
}
