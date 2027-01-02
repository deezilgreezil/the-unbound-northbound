import { ICON } from '../input/touch';
import { DEMO } from '../core/demo';
import '@fontsource/old-standard-tt/latin-400.css';
import '@fontsource/old-standard-tt/latin-400-italic.css';
import '@fontsource/im-fell-english-sc/latin-400.css';
import './style.css';
import { G, later } from '../game/ctx';
import { bus } from '../core/events';
import { settings, saveSettings, resetSettings, defaultBinds } from '../core/settings';
import { ITEMS, RECIPES, WEAPONS } from '../game/items';
import { titleGone } from '../game/scenes';
import { DOCS, HISTORY } from '../game/story';
import {
  chapterFive,
  chapterEight,
  chapterNine,
  chapterTen,
  epilogue,
  chapterSeven,
  chapterSix,
  chapterFour,
  chapterThree,
  chapterTwo,
  endEight,
  endNine,
  endTen,
  endEleven,
  endFive,
  endSeven,
  endSix,
  endFour,
  endOne,
  endThree,
  endTwo,
  begin,
  closed,
  load,
  newGame,
  resume,
  roaming,
  travel,
} from '../game/chapters';
import { doneIn, LAST, latest, road, unpack } from '../game/road';
import { NAMES, NEXT, PLACES } from '../game/places';
import { drawRoad } from './roadmap';
import * as save from '../core/save';
import { sound } from '../audio/audio';
import { keyName, type Act } from '../input/input';
import { drawMap, sheetNames, nearText, sheetNow } from './map';
import { Icons, drawn } from './icons';
import { clamp, dist2, wrap, yawOf } from '../core/math';
import { PARRY, heavyWord } from '../game/moves';
import * as T3 from 'three';
import type { SaveState } from '../game/chapter1';
type Kid = Node | string | null | undefined | false;
const h = (tag: string, cls = '', kids: Kid[] | string = [], on: Record<string, any> = {}) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (typeof kids === 'string') e.textContent = kids;
  else for (const k of kids) if (k) e.append(k as any);
  for (const k in on) k.startsWith('on') ? e.addEventListener(k.slice(2), on[k]) : e.setAttribute(k, on[k]);
  return e;
};
const btn = (t: string, f: () => void, cls = '') =>
  h('button', 'btn ' + cls, t, {
    onclick: () => {
      sound.play('paper', { v: 0.35 });
      f();
    },
  }) as HTMLButtonElement;
/** a small boxed button, for things done to a thing */
const chip = (t: string, f: () => void, cls = '') => {
  const b = btn(t, f, '');
  b.className = 'chip ' + cls;
  return b;
};
/** a line of a list with a few quieter words after it */
const row = (t: string, note: string, f: () => void) => {
  const b = btn(t, f);
  b.append(h('small', '', note));
  return b;
};
const CH = [
  'The Breaking',
  'Blood in the Bayou',
  'Follow the North Star',
  'Sanctuary',
  'The Auction',
  'The Congregation',
  'The Crossing',
  'The Foundry',
  'The Last Master',
  'Unbound',
  'A Name of His Own',
];
const STAGE: Record<string, string> = {
  pro: 'October',
  open: 'The forge',
  fight: 'The forge',
  forge: 'The forge',
  yard: 'The quarters',
  gate: 'The north gate',
  field: 'The cotton',
  forest: 'The wood',
  gin: 'The cotton barn',
  boss: 'The cotton barn',
  end: 'Chapter complete',
  trail: 'The wet wood',
  walk: 'The plank walk',
  docks: 'The settlement',
  wagon: 'The east road',
  mend: 'The boat shed',
  heads: 'The ferry landing',
  cross: 'The ferry',
  widow: 'The ferry',
  far: 'The far bank',
  hungry: 'The hungry road',
  stars: 'The sunken roads',
  lodge: 'The hunting lodge',
  night: 'Behind the lodge',
  camp: 'Crowe\u2019s camp',
  hunt: 'The hunting ground',
  dawn: 'The last hill',
  lane: 'The corn lane',
  rest: 'Ruth Bell\u2019s meeting house',
  ledgers: 'Under the bank',
  ready: 'The last of the light',
  siege: 'The meeting house',
  yoke: 'The churchyard',
  wake: 'The creek',
  gate5: 'Mercy Landing',
  smith5: 'The smithy',
  house5: 'Behind the sale house',
  cells: 'The long room',
  mirrors: 'The gallery',
  unlock: 'The long room',
  books: 'Her office',
  wharf: 'The water',
  ridge6: 'The ridge',
  accord: 'Good Accord',
  night6: 'The green, after midnight',
  under: 'Under the church',
  chamber: 'The chamber',
  shepherd: 'The green',
  bluff7: 'Above the river',
  barn7: 'The tobacco barn',
  wharf7: 'The slip',
  stand7: 'The slip',
  moses7: 'The slip',
  drowned: 'The coal flats',
  ridge8: 'The charcoal yard',
  bridge8: 'The charging bridge',
  quart8: 'The works',
  pay8: 'The pay office',
  iron8: 'The casting house',
  boy8: 'Under the hill',
  drift9: 'The old workings',
  ward9: 'The round room',
  parlor9: 'The front parlour',
  heart9: 'The root of it',
  room10: 'The doctor\u2019s workroom',
  house10: 'The house in his head',
  hand10: 'The field',
  run10: 'The way out',
  river10: 'The river, before light',
  shop11: 'His own shop',
  town11: 'Daybreak',
  sign11: 'Daybreak, evening',
  table11: 'A room in Washington',
};
const svg = (d: string, box: string) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  e.setAttribute('viewBox', box);
  e.setAttribute('aria-hidden', 'true');
  e.innerHTML = d;
  return e as unknown as HTMLElement;
};
/** Everything drawn over the world. It says little, and gets out of the way. */
interface Lesson {
  n: string;
  t: string;
  /** doing this, this many times, is knowing it */
  act?: Act[];
  of?: number;
}
export class Ui {
  root: HTMLElement;
  hud: HTMLElement;
  el: Record<string, HTMLElement> = {};
  menu: HTMLElement;
  private stack: { el: HTMLElement; back: () => void; name: string; at?: HTMLElement }[] = [];
  icons!: Icons;
  private tipT = 0;
  private tips: Lesson[] = [];
  private cur: Lesson | null = null;
  private done = 0;
  /** how long nothing has been wrong, so the screen can clear */
  private calmT = 0;
  private gearT = 0;
  private gearId = '';
  private subT = 0;
  private objT = 0;
  private fightT = 0;
  private hitT = 0;
  private invSel = 0;
  private spinT = 0;
  private spinC: HTMLCanvasElement | null = null;
  private spinId = '';
  bossCard = 0;
  open = '';
  private dirs: HTMLElement[] = [];
  private lastSub = '';
  choiceOpen = false;
  constructor() {
    const r = (this.root = document.getElementById('ui')!);
    const E = this.el;
    const mk = (id: string, cls = id, kids: Kid[] | string = []) => (E[id] = h('div', cls, kids));
    this.hud = h('div', 'hud', [
      mk('vit', 'vit', [
        h('div', 'bar hp', [h('i'), h('b')]),
        h('div', 'bar st', [h('i')]),
        h('span', 'cond'),
        h('div', 'bar rt', [h('i')]),
      ]),
      mk('obj', 'obj'),
      mk('hym', 'hym', [h('span'), h('div', '', [h('i')])]),
      mk('eye', 'eye', [
        svg('<path d="M3 17C13 3 53 3 63 17 53 31 13 31 3 17z"/><circle cx="33" cy="17" r="9"/>', '0 0 66 34'),
        h('span'),
      ]),
      mk('wpn', 'wpn', [h('span', 'wn'), h('div', 'am', [h('b'), h('small')]), h('div', 'wear', [h('i')])]),
      mk('ret', 'ret', [h('i'), h('i'), h('i'), h('i'), h('em')]),
      mk('hit', 'hitm'),
      mk('prompt', 'prompt', [h('kbd'), h('span'), h('u', '', [h('i')])]),
      mk('spot', 'spot', []),
      mk('hold', 'eyem', []),
      mk('meter', 'meter', [h('span'), h('div', '', [h('i')])]),
      mk('beat', 'beat', [h('i'), h('em'), h('span'), h('b', '', [h('i')]), h('u', '', [h('i')])]),
      mk('got', 'got'),
      mk('dirs', 'dirs'),
      mk('nav', 'nav', [h('i'), h('span')]),
      mk('fin', 'finp'),
      mk('cvm', 'cvm', [svg(ICON.cover, '0 0 40 40'), h('b')]),
    ]);
    for (let i = 0; i < 6; i++) {
      const d = h('i');
      E.dirs.append(d);
      this.dirs.push(d);
    }
    r.append(
      this.hud,
      mk('sub', 'sub'),
      mk('tip', 'tip'),
      mk('lines', 'lines'),
      mk('title', 'ttl', [h('small', '', 'Deezil Greezil Entertainment'), h('h1', '', 'The Unbound'), h('h2', '', 'Northbound')]),
      mk('card', 'card', [h('b'), h('span')]),
      mk('fade', 'fade'),
      (this.menu = h('div', 'menu')),
      mk('bars', 'bars', [h('i'), h('i')]),
      (E.skip = h(
        'button',
        'skip',
        [h('span', '', 'Skip'), h('small'), svg('<path d="M0 0l9 6-9 6zM10 0l9 6-9 6z"/>', '0 0 20 12')],
        {
          type: 'button',
          onclick: () => G.cine.skip(),
        },
      )),
      mk('dbg', 'dbg'),
    );
    this.wire();
    this.apply();
  }
  apply() {
    const d = document.documentElement;
    d.style.setProperty('--ts', String(settings.textSize));
    d.style.setProperty('--tc', String(settings.touchScale));
    d.style.setProperty('--hs', String(settings.hudScale));
    d.style.setProperty('--ho', String(settings.hudOpacity));
    d.style.setProperty('--sk', String(settings.stickScale));
    d.classList.toggle('fixstick', settings.fixedStick);
    if (!settings.hints) this.tips = this.tips.filter((q) => !q.act);
    d.classList.toggle('contrast', settings.contrast);
    d.classList.toggle('lefty', settings.leftHanded);
  }
  private wire() {
    const E = this.el,
      on = bus.on.bind(bus);
    on('settings', () => this.apply());
    on('sub', (s: any) => {
      if (!s) {
        E.sub.className = 'sub';
        this.subT = 0;
        return;
      }
      if (!settings.subtitles && !s.force) {
        return;
      }
      E.sub.replaceChildren(h('b', '', s.who), document.createTextNode(s.t));
      E.sub.className = 'sub on' + (s.dim ? ' dim' : '');
      this.subT = s.d;
      this.lastSub = s.t;
    });
    on('objective', (t: string) => {
      // the thing to do in large words, and the why of it under them until it has been read
      const m = /^(.+?[a-z\u2019])[.!] (.+)$/.exec(t || '');
      E.obj.replaceChildren(h('b', '', m ? m[1] : (t || '').replace(/\.$/, '')), h('p', '', m ? m[2] : ''));
      E.obj.classList.toggle('on', !!t);
      this.objT = 7;
      this.calmT = Math.min(this.calmT, -3);
      if (t) sound.play('paper', { v: 0.4 });
    });
    on('toast', (t: string) => this.toast(t));
    on('got', ({ item, n }: any) => this.toast(`${ITEMS[item].name}${n > 1 ? ' \u00d7' + n : ''}`, item));
    on('doc', (id: string) => {
      G.ch.reading = true;
      later0(() => {
        this.reader(DOCS[id].t, DOCS[id].by, DOCS[id].b);
        G.ch.reading = false;
      });
    });
    on('page', ({ t, by, b }: any) => {
      G.ch.reading = true;
      later0(() => {
        this.reader(t, by, b);
        G.ch.reading = false;
      });
    });
    on('travel', (o: any) => this.go(o));
    on('learned', (id: string) => this.toast('Journal: ' + HISTORY[id].t));
    on('tip', (t: string) => this.tip(t));
    on('point', (q: any) => G.player?.point(q));
    on('peek', () => ((this.calmT = Math.min(this.calmT, -2)), (this.objT = Math.max(this.objT, 5))));
    on('reset', () => {
      this.tips = [];
      this.cur = null;
      this.nextTip();
      this.tipT = 0;
    });
    on('fade', ({ to, d }: any) => {
      E.fade.style.transition = `opacity ${d}s linear`;
      E.fade.style.opacity = String(1 - to);
    });
    on('lines', (l: string[] | null) => {
      E.lines.classList.toggle('on', !!l);
      if (l) {
        E.lines.replaceChildren(...l.map((t) => h('p', '', t)));
      }
    });
    on('roll', (v: boolean) => this.roll(v));
    on('title', (v: boolean) => E.title.classList.toggle('on', v));
    on('card', ({ a, b }: any) => {
      (E.card.children[0] as any).textContent = a;
      (E.card.children[1] as any).textContent = b;
      E.card.classList.add('on');
      setTimeout(() => E.card.classList.remove('on'), 5200);
    });
    on('cine', (v: boolean) => {
      document.documentElement.classList.toggle('cine', v);
      E.skip.classList.toggle('no', !G.cine.skippable);
      E.skip.children[1].textContent = G.input.device === 'touch' ? '' : `hold ${G.input.label('interact')}`;
    });
    on('hurt', () => {
      E.vit.classList.remove('jolt');
      void E.vit.offsetWidth;
      E.vit.classList.add('jolt');
    });
    on('hitmark', (c: boolean) => {
      this.hitT = 0.16;
      E.hit.classList.toggle('crit', c);
    });
    on('struggle', (v: number) => this.meter(v, 'Break free', 'interact', true));
    on('crank', (v: number) => this.meter(v, 'Gate', 'interact'));
    on('haul', (v: number) => this.meter(v, 'Haul', 'interact'));
    on('star', (v: number) => this.meter(v, 'Hold your gaze', 'aim'));
    on('forge', (v: number) => this.meter(v >= 1 ? -1 : v, 'Heat', 'interact'));
    on('beat', (b: any) => {
      E.beat.classList.toggle('on', !!b);
    });
    on('evaded', () => this.toast('Slipped it'));
    on('empty', () => this.toast('No cartridges left'));
    on('broke', () => this.toast('The hatchet head has come off'));
    on('saved', ({ slot, ok }: any) =>
      this.toast(ok ? (slot === 'auto' ? 'Progress kept' : 'Saved') : 'Could not save in this browser'),
    );
    on('open', (n: string) => {
      if (n === 'forge') this.forge();
      else if (n === 'moses') this.moses();
      else if (n === 'voice') this.voice();
    });
    on('ask', ({ q, o }: any) => this.choice(q, o));
    on('died', () => setTimeout(() => this.dead(), 2600));
    on('chapterend', () => this.ending());
    on('sceneend', () => this.sceneEnd());
    on('unlock', () => {
      if (G.mode === 'play' && !this.open) this.pause();
    });
    on('hidden', () => {
      if (G.mode === 'play' && !this.open) this.pause();
    });
    on('device', () => this.lab());
    setTimeout(() => this.lab()); // a phone starts on touch, so no change of device is announced
    on('tipnow', () => {});
  }
  private lab() {
    const d = (document.documentElement.dataset.dev = this.root.dataset.dev = G.input?.device);
    if (d === 'pad' && this.open && !this.menu.contains(document.activeElement)) this.first(this.menu);
  }
  toast(t: string, icon?: string) {
    const e = h('div', 'gi', [
      icon && this.icons?.url[icon] ? h('img', '', [], { src: this.icons.url[icon] }) : null,
      h('span', '', t),
    ]);
    this.el.got.append(e);
    if (this.el.got.children.length > 4) this.el.got.firstChild!.remove();
    setTimeout(() => e.classList.add('out'), 2600);
    setTimeout(() => e.remove(), 3100);
  }
  /** control hints use whatever the player is holding */
  /** the lessons he is given as things first happen; the pause menu keeps them all */
  lessons(): Record<string, Lesson> {
    const L = (a: Act) => `[${G.input.label(a)}]`;
    const t = G.input.device === 'touch';
    return {
      melee: {
        n: 'Striking',
        act: ['fire', 'melee'],
        of: 3,
        t: t
          ? 'Tap or hold Strike. After one blow, Heavy lifts him off his feet. After two, it sweeps.'
          : `Strike ${L('fire')}, and again. After one blow, ${L('heavy')} lifts him off his feet. After two, it sweeps.`,
      },
      guard: {
        n: 'Guarding',
        act: ['aim'],
        of: 1,
        t: t
          ? 'A pale glint can be turned: raise Guard just before it lands, then strike back. A red one cannot. Dodge it.'
          : `A pale glint can be turned: raise the haft ${L('aim')} just before it lands, then strike back. A red one cannot. Dodge ${L('dodge')}.`,
      },
      finish: {
        n: 'Finishing',
        act: ['heavy', 'melee'],
        of: 1,
        t: t
          ? 'Beaten to the knees. Tap Finish to end it.'
          : `Beaten to the knees. End it ${L(G.input.device === 'pad' ? 'melee' : 'heavy')}.`,
      },
      bare: {
        n: 'Empty hands',
        act: ['wheel'],
        of: 1,
        t: t
          ? 'Open Gear and choose Bare hands, and Isaiah fights with his fists.'
          : `${L('slot5')} empties his hands, and Isaiah fights with his fists.`,
      },
      fists: {
        n: 'Fighting with his hands',
        act: ['fire', 'melee'],
        of: 3,
        t: t
          ? 'Hold Strike to box. Heavy is a knee, then an uppercut, then a throw. Guard just before a pale blow lands and he slips it.'
          : `Hold ${L('fire')} to box. ${L('heavy')} is a knee, then an uppercut, then a throw. ${L('aim')} covers up. Raise it just before a pale blow lands and he slips it.`,
      },
      bleed: {
        n: 'Bleeding',
        act: ['heal'],
        of: 1,
        t: t
          ? 'You are bleeding, and leaving a trail. Tap Treat to bind the wound.'
          : `You are bleeding, and leaving a trail. Bind it ${L('heal')}.`,
      },
      stealth: {
        n: 'Going quietly',
        act: ['crouch'],
        of: 1,
        t: t
          ? 'Crouch to move quietly. Strike an unaware enemy from behind to put him down.'
          : `Crouch ${L('crouch')} to move quietly. Strike an unaware enemy from behind to put him down. Strike iron ${L('lure')} to draw them somewhere else.`,
      },
      stone: {
        n: 'Stones',
        act: ['lure'],
        of: 1,
        t: t ? 'Hold Stone, look where you want it, and let go. Whoever hears it will go and look.' : `Hold ${L('lure')}, look where you want it, and let go. Whoever hears the stone will go and look. They stop believing it after two.`,
      },
      cover: {
        n: 'Cover',
        act: ['crouch'],
        of: 1,
        t: t
          ? 'Close to a wall, Crouch becomes Cover. Aim to lean out. Walk away to leave.'
          : `Close to a wall, ${L('crouch')} gets him behind it. Aim to lean out, push toward other cover and press again to run to it, walk away to leave.`,
      },
      mud: {
        n: 'Mud',
        act: ['interact'],
        of: 1,
        t: 'On wet ground with somebody near, he can lie down in the mud. Keep still and they can pass him.',
      },
      gear: {
        n: 'What he carries',
        act: ['wheel'],
        of: 1,
        t: t
          ? 'Gear holds his weapons, the lamp, the satchel and the map. Time nearly stops while it is open.'
          : `Hold ${L('wheel')} for everything he carries. Lean toward one and let go.`,
      },
      lock: {
        n: 'Keeping his eyes on one',
        act: ['lock'],
        of: 1,
        t: t
          ? 'Tap one of them to keep his eyes on them. Tap again to let go. Flick the view for the next.'
          : `${L('lock')} keeps his eyes on one of them, and again lets go. Flick the view for the next.`,
      },
      shoulder: {
        n: 'The view',
        act: ['shoulder'],
        of: 1,
        t: t ? 'Tap twice on the right side to look over his other shoulder.' : `${L('shoulder')} looks over his other shoulder.`,
      },
    };
  }
  tip(k: string) {
    const l = this.lessons()[k];
    if (l && !settings.hints) return;
    const q = l || { n: '', t: k };
    // the same words are not said twice in a row, and never while they are still up
    if (this.cur?.t === q.t || this.tips.some((o) => o.t === q.t)) return;
    this.tips.push(q);
    if (this.tipT <= 0) this.nextTip();
  }
  private nextTip() {
    const t = (this.cur = this.tips.shift() || null);
    this.done = 0;
    this.el.tip.classList.toggle('on', !!t);
    if (t) {
      this.el.tip.textContent = t.t;
      this.tipT = 3 + t.t.length * 0.055;
    }
    G.touch?.teach(t?.act);
  }
  private meter(v: number, t: string, a: Act, mash = false) {
    const m = this.el.meter;
    m.classList.toggle('on', v >= 0 && v < 1.001);
    if (v < 0) return;
    m.classList.toggle('mash', mash);
    (m.children[0] as any).textContent = mash
      ? G.input.device === 'touch'
        ? 'Tap the hand to break free'
        : `Press [${G.input.label(a)}] to break free`
      : t;
    (m.children[1].firstChild as HTMLElement).style.width = clamp(v) * 100 + '%';
    this.meterT = 0.5;
  }
  private meterT = 0;
  update(dt: number) {
    this.root.classList.toggle('calm', G.ch?.stage === 'pro');
    const E = this.el,
      p = G.player;
    if (this.subT > 0) {
      this.subT -= dt;
      if (this.subT <= 0) E.sub.className = 'sub';
    }
    if (this.tipT > 0) {
      this.tipT -= dt;
      // shown that he knows it, the lesson goes
      const a = this.cur?.act;
      if (a && G.mode === 'play' && a.some((q) => G.input.hit.has(q)) && ++this.done >= (this.cur!.of || 1))
        this.tipT = Math.min(this.tipT, 0.7);
      if (this.tipT <= 0) this.nextTip();
    }
    if (this.meterT > 0 && G.player.act !== 'grab') {
      this.meterT -= dt;
      if (this.meterT <= 0) E.meter.classList.remove('on');
    }
    if (this.objT > 0) {
      this.objT -= dt;
      if (this.objT <= 0) E.obj.classList.add('small');
      else E.obj.classList.remove('small');
    }
    this.hitT -= dt;
    E.hit.classList.toggle('on', this.hitT > 0);
    const show = G.mode === 'play';
    this.hud.classList.toggle('on', show && !this.open);
    this.root.classList.toggle('inmenu', !!this.open);
    if (!p || !show) return;
    const S = (e: Element, k: string, v: string) => {
      const q = e as any;
      if (q['_' + k] !== v) {
        q['_' + k] = v;
        (q as HTMLElement).style.setProperty(k, v);
      }
    };
    const T = (e: Element, v: string) => {
      if ((e as any)._t !== v) {
        (e as any)._t = v;
        e.textContent = v;
      }
    };
    S(E.vit.children[0].children[0], 'width', p.hp.toFixed(0) + '%');
    S(E.vit.children[1].children[0], 'width', p.stam.toFixed(0) + '%');
    {
      const s = G.sense,
        r = s?.has ? s.root : 0;
      S(E.vit.children[3].children[0], 'width', r.toFixed(0) + '%');
      E.vit.children[3].classList.toggle('on', r > 1 || !!s?.on);
      const b = G.touch.sense;
      S(b, '--r', (r / 100).toFixed(2));
      b.classList.toggle('live', !!s?.on);
    }
    T(E.vit.children[2], p.bleeding ? 'Bleeding' : p.hp < 28 ? 'Badly hurt' : '');
    E.vit.classList.toggle('low', p.hp < 34);
    const w = p.weapon;
    T(E.wpn.children[0], w.name);
    T(E.wpn.children[1].children[0], w.kind === 'gun' ? String(p.mag()) : '');
    T(E.wpn.children[1].children[1], w.kind === 'gun' ? String(G.inv.count(w.ammo!)) : '');
    const wr = E.wpn.children[2] as HTMLElement;
    const dd = G.inv.s.dur[w.id];
    wr.style.display = w.wear ? '' : 'none';
    S(wr.children[0], 'width', (dd ?? 100) + '%');
    const aim = p.aiming;
    E.ret.classList.toggle('on', aim);
    E.ret.classList.toggle('lock', !!p.held);
    if (aim) {
      const sp = 7 + (w.spread! * (1 + p.speed * 0.5) + p.spread) * 620;
      S(E.ret, '--s', sp.toFixed(1) + 'px');
    } // what they know about you
    const L = G.pursuit.level;
    const st =
      L >= 6
        ? 'Fighting'
        : L === 5
          ? 'Hunted'
          : L === 4
            ? 'They are searching'
            : L === 3
              ? 'Someone is coming to look'
              : L === 2
                ? 'Something heard you'
                : p.lying
                  ? 'Hidden in the mud'
                  : p.cv && !p.aiming
                    ? 'In cover'
                    : p.crouching
                      ? G.pursuit.exposure < 0.22
                        ? 'Hidden'
                        : 'Low'
                      : '';
    let aw = 0;
    let near: any = null;
    for (const e of G.enemies)
      if (e.alive && !e.hiddenFoe && e.aware > aw) {
        aw = e.aware;
        near = e;
      }
    void near;
    // whoever is making up their mind about him without having seen anything wrong yet
    const watched = G.mode === 'play' ? (G.ch as any).sus || 0 : 0,
      hy = G.mode === 'play' ? (G.ch as any).hymn : null;
    aw = Math.max(aw, watched);
    E.hym.classList.toggle('on', !!hy);
    if (hy) {
      E.hym.classList.toggle('hush', !hy.on);
      T(E.hym.children[0], hy.on ? 'They are singing' : 'They are listening');
      S(E.hym.children[1].children[0], 'width', ((hy.left / hy.len) * 100).toFixed(0) + '%');
    }
    E.eye.className = 'eye on l' + Math.max(L, watched > 0.55 ? 4 : 0) + (st || aw > 0.1 || hy ? '' : ' quiet');
    const Y = G.pursuit.why,
      told = !G.boss?.active && L >= 2 && L < 6 && !!Y.t && G.time - Y.at < 3.4;
    E.eye.classList.toggle('why', told);
    E.tip.style.marginTop = told ? '22px' : '';
    T(E.eye.children[1], G.boss?.active ? '' : told ? Y.t : st);
    S(E.eye.children[0], '--a', clamp(aw).toFixed(2));
    let di = 0;
    for (const e of G.enemies) {
      if (di >= 6) break;
      if (!e.alive || e.hiddenFoe || e.aware < 0.25) continue;
      const a = -wrap(yawOf(e.pos.x - p.pos.x, e.pos.z - p.pos.z) - G.cam.yaw);
      const d = this.dirs[di++];
      d.style.transform = `rotate(${a}rad)`;
      d.style.opacity = String(clamp(e.aware) * 0.9);
      d.className = e.alert === 'engaged' || e.alert === 'hunting' ? 'hot' : '';
    }
    for (; di < 6; di++) this.dirs[di].style.opacity = '0';
    const c = G.use.cur,
      pr = E.prompt;
    pr.classList.toggle('on', !!c && !p.busy && G.ch.beat === null);
    if (c) {
      T(pr.children[0], G.input.label('interact'));
      T(pr.children[1], G.use.label());
    }
    const thumb = G.input.device === 'touch';
    if (thumb) {
      const on = !!c && !p.busy && !G.ch.beat;
      G.touch.use(
        p.act === 'grab' ? 'Break free' : G.ch.beat ? G.ch.beat.label : on ? G.use.label() : '',
        c?.hold && on ? Math.min(1, G.use.holdT / c.hold) : 0,
      );
      this.spot(on ? c : null);
    } else E.spot.classList.remove('on');
    if (G.ch.beat) {
      const b = G.ch.beat;
      S(E.beat, '--r', String(clamp(2.6 - 1.6 * b.t, 0.72, 2.6)));
      S(E.beat, '--m', (b.mark * 46).toFixed(0) + 'px');
      S(E.beat, '--a', (b.aim * 62).toFixed(0) + 'px');
      S(E.beat, '--p', clamp(b.hits / b.need).toFixed(2));
      S(E.beat, '--h', clamp(b.heat).toFixed(2));
      E.beat.classList.toggle('good', b.good);
      E.beat.classList.toggle('rest', b.phase !== 'strike');
      E.beat.classList.toggle('over', b.phase === 'over');
      T(E.beat.children[2], b.tip);
    }
    this.arrow();
    // something to throw, while he is down and somebody near has not seen him
    const sly = p.crouching && !p.disarm && L < 5 && G.enemies.some((e) => e.alive && !e.hiddenFoe && dist2(e.pos.x, e.pos.z, p.pos.x, p.pos.z) < 26);
    if (sly && !settings.known.stone && L < 2) {
      settings.known.stone = 1;
      saveSettings();
      this.tip('stone');
    }
    G.touch.state({
      interact: !!c || p.act === 'grab' || !!G.ch.beat,
      reload: w.kind === 'gun' && p.mag() < (w.mag || 99) && G.inv.count(w.ammo!) > 0,
      aim: true,
      wheel: !p.disarm,
      heavy: w.kind !== 'gun' || !!(!p.fin && p.finishable()),
      heal: p.hp < 72 || p.bleeding,
      sense: G.sense.has && !G.ch.flags.nosense,
      lure: sly && !(w.kind === 'gun' && p.mag() < (w.mag || 99) && G.inv.count(w.ammo!) > 0),
    });
    this.cues();
    // nothing wrong for a while: the bars, the weapon and the errand leave the picture, and come back the moment they matter
    const fine =
      !L &&
      aw < 0.08 &&
      !G.boss?.active &&
      p.hp > 94 &&
      !p.bleeding &&
      p.stam > 70 &&
      !p.aiming &&
      !p.guard &&
      p.fightK < 0.1 &&
      !G.ch.beat &&
      !hy;
    this.calmT = fine ? this.calmT + dt : Math.min(0, this.calmT);
    this.root.classList.toggle('hush', settings.hudFade && this.calmT > 4);
    this.root.classList.toggle('bare', settings.immersive);
    // with somebody on him the middle of the screen belongs to the fight
    this.root.classList.toggle('danger', G.mode === 'play' && G.pursuit.level >= 5);
    // the weapon says its name when it changes, and its count while it has one
    if (w.id !== this.gearId) ((this.gearId = w.id), (this.gearT = 3), (this.calmT = Math.min(this.calmT, 1)));
    this.gearT -= dt;
    // the ring is worth telling about once there is something on it, and once only
    if (!settings.known.ring && this.calmT > 2 && !p.disarm && G.inv.s.quick.filter(Boolean).length > 1) {
      settings.known.ring = 1;
      saveSettings();
      this.tip('gear');
    }
    E.wpn.classList.toggle('lazy', this.gearT < 0 && w.kind !== 'gun' && (!w.wear || (dd ?? 100) > 30));
    if (thumb) G.touch.mark('wheel', w.id, '');
    G.touch.root.classList.toggle('busy', this.tipT > 0 || p.fightK > 0.1);
  }
  /** a small mark on the thing the button is about */
  private spot(c: { x: number; y: number; z: number } | null) {
    const e = this.el.spot;
    if (c) {
      const v = new T3.Vector3(c.x, c.y + 0.12, c.z).project(G.stage.cam);
      c = v.z < 1 && Math.abs(v.x) < 0.96 && Math.abs(v.y) < 0.92 ? c : null;
      if (c)
        e.style.transform = `translate(${(((v.x + 1) / 2) * innerWidth - 4.5).toFixed(1)}px,${(((1 - v.y) / 2) * innerHeight - 4.5).toFixed(1)}px)`;
    }
    e.classList.toggle('on', !!c);
  }
  /** where to go: over the place itself when it is in view, at the edge of the screen when it is not */
  private arrow() {
    const E = this.el.nav,
      way = settings.immersive ? 'off' : settings.way,
      m = way !== 'off' && (way !== 'brief' || this.objT > 0) && G.mode === 'play' ? G.ch.mk : null,
      p = G.player;
    const d = m ? Math.hypot(m.x - p.pos.x, m.z - p.pos.z) : 0;
    const on = !!m && d > 1.8 && !p.fin;
    E.classList.toggle('on', on);
    if (!on || !m) return;
    const v = new T3.Vector3(m.x, (m as any).y ?? G.world.floorAt(m.x, m.z), m.z);
    v.y += d > 14 ? 2.4 : 1.7;
    const c = G.stage.cam;
    const back = v.clone().applyMatrix4(c.matrixWorldInverse).z > -0.1;
    v.project(c);
    let x = v.x,
      y = v.y;
    const W = innerWidth,
      H = innerHeight;
    // keep clear of the pad, the buttons and the lines of text
    const ex = 1 - 110 / W,
      top = 1 - 150 / H,
      low = -0.42;
    const seen = !back && Math.abs(x) < ex && y < top && y > low;
    let a = 180;
    if (!seen) {
      const t = -wrap(yawOf(m.x - p.pos.x, m.z - p.pos.z) - G.cam.yaw);
      a = (t * 180) / Math.PI;
      x = Math.max(-0.62, Math.min(0.62, Math.sin(t) * 0.9));
      y = Math.max(low, Math.min(top, Math.cos(t) * 0.75));
    }
    E.classList.toggle('off', !seen);
    E.style.transform = `translate(${(((x + 1) / 2) * W).toFixed(0)}px,${(((1 - y) / 2) * H).toFixed(0)}px) translate(-50%,-50%)`;
    (E.children[0] as HTMLElement).style.transform = `rotate(${seen ? 0 : a.toFixed(0)}deg)`;
    E.classList.toggle('faint', way === 'faint');
    // on another floor, which way
    const at = (m as any).y,
      up = (at === undefined ? G.world.floorAt(m.x, m.z) : at - 1) - p.pos.y,
      w = Math.round(d) + ' paces' + (d < 30 && up > 1.9 ? ', above' : d < 30 && up < -1.9 ? ', below' : '');
    if (E.children[1].textContent !== w) E.children[1].textContent = w;
  }
  /** the fight, told at the edge of the eye: what the next press does, and which button answers the blow that is coming */
  private cues() {
    const p = G.player,
      t = G.touch,
      melee = p.weapon.kind === 'melee';
    let q: any = null;
    const L: any[] = G.boss?.active ? [...G.enemies, G.boss] : G.enemies;
    for (const e of L)
      if (e.alive && e.tellT > 0 && e.tellT < 0.75 && (!q || e.tellT < q.tellT) && dist2(e.pos.x, e.pos.z, p.pos.x, p.pos.z) < 6)
        q = e;
    const now = q && q.tellT < PARRY[settings.difficulty] ? ' now' : '';
    const fin = !p.fin ? p.finishable() : null;
    const cv = p.near4 && G.mode === 'play' ? p.near4 : null;
    t.mark(
      'crouch',
      cv || p.dash ? 'cover' : p.cv ? 'leave' : 'crouch',
      '',
      cv ? (p.need4 || p.cv ? 'gold' : p.gun4 ? 'pale' : '') : '',
    );
    t.name('crouch', cv ? (p.cv ? 'Move' : 'Cover') : p.cv ? 'Leave' : p.crouching ? 'Stand' : 'Crouch');
    // and the place itself, marked where he would be
    const M = this.el.cvm,
      far4 = cv ? Math.hypot(cv.x - p.pos.x, cv.z - p.pos.z) : 0;
    let on4 = !!cv && (p.gun4 || !!p.cv) && far4 > 0.6 && !p.aiming;
    if (on4) {
      const v = new T3.Vector3(
          cv!.x - cv!.nx * 0.2,
          G.world.floorAt(cv!.x, cv!.z, p.pos.y + 0.4) + (cv!.low ? cv!.top + 0.12 : 1.35),
          cv!.z - cv!.nz * 0.2,
        ),
        c = G.stage.cam;
      on4 = v.clone().sub(c.position).dot(c.getWorldDirection(new T3.Vector3())) > 0.3;
      v.project(c);
      if (Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.94) on4 = false;
      if (on4) {
        M.style.transform = `translate(${(((v.x + 1) / 2) * innerWidth).toFixed(0)}px,${(((1 - v.y) / 2) * innerHeight).toFixed(0)}px) translate(-50%,-50%)`;
        const w = G.input.device === 'touch' ? '' : G.input.label('crouch') + '  ' + (p.cv ? 'Move' : 'Cover');
        if (M.children[1].textContent !== w) M.children[1].textContent = w;
      }
    }
    M.classList.toggle('on', on4);
    M.classList.toggle('need', p.need4 || !!p.cv);
    if (G.input.device === 'touch') {
      let far = 1e9;
      for (const e of L) if (e.alive && !e.hiddenFoe) far = Math.min(far, dist2(e.pos.x, e.pos.z, p.pos.x, p.pos.z));
      t.root.classList.toggle('peace', melee && far > 15 && !fin);
      t.mark('aim', melee ? 'guard' : 'aim', '', q && melee && !q.tellRed ? 'pale' + now : '');
      t.mark('dodge', 'dodge', '', q?.tellRed ? 'red' + now : '');
      const hw = (melee && p.foe) || fin ? heavyWord({ ...p.choice(true), finish: !!fin }) : '';
      t.mark('heavy', fin ? 'finish' : p.bare ? 'knee' : 'heavy', hw === 'Heavy' ? '' : hw, fin ? 'gold' : '');
      t.mark('fire', p.weapon.id, melee && p.counterT > 0 ? 'Answer' : '', melee && p.counterT > 0 ? 'gold now' : '');
      t.name('fire', melee ? 'Strike' : 'Fire');
      t.name('aim', melee ? 'Guard' : 'Aim');
    }
    document.documentElement.classList.toggle('finning', !!p.fin);
    // the one he has his eyes on
    const Y = this.el.hold;
    let onY = !!p.eye && p.eye.act !== 'torn' && !p.fin && G.mode === 'play';
    if (onY) {
      const e = p.eye,
        v = (e.chest ? e.chest(new T3.Vector3()) : new T3.Vector3(e.pos.x, e.pos.y + 1.3, e.pos.z)).project(G.stage.cam);
      onY = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1;
      if (onY)
        Y.style.transform = `translate(${(((v.x + 1) / 2) * innerWidth).toFixed(1)}px,${(((1 - v.y) / 2) * innerHeight).toFixed(1)}px)`;
      Y.dataset.tell = e.tellT > 0 && e.tellT < 0.75 ? (e.tellRed ? 'red' : 'pale') : '';
    }
    Y.classList.toggle('on', onY);
    if (p.fightK > 0.5 && !settings.known.lock && !settings.known.locktip && !p.eye && this.fightT > 3.5 && G.stats.kills > 0) {
      settings.known.locktip = 1;
      saveSettings();
      this.tip('lock');
    }
    this.fightT = p.fightK > 0.5 ? this.fightT + 1 / 60 : 0;
    const E = this.el.fin;
    E.classList.toggle('on', !!fin);
    if (fin) {
      const v = fin.ch.bonePos('head', new T3.Vector3());
      v.y += 0.42;
      v.project(G.stage.cam);
      E.style.transform = `translate(${(((v.x + 1) / 2) * innerWidth).toFixed(0)}px,${(((1 - v.y) / 2) * innerHeight).toFixed(0)}px) translate(-50%,-100%)`;
      const w =
        (G.input.device === 'touch' ? '' : G.input.label(G.input.device === 'pad' ? 'melee' : 'heavy') + '  ') +
        (fin.dark ? 'Release' : 'Finish');
      if (E.textContent !== w) E.textContent = w;
    }
  }
  // ---- menus
  private push(name: string, el: HTMLElement, back: () => void) {
    const at = this.stack[this.stack.length - 1];
    if (at?.el.contains(document.activeElement)) at.at = document.activeElement as HTMLElement;
    this.menu.replaceChildren(el);
    this.menu.className = 'menu on ' + name;
    this.open = name;
    this.stack.push({ el, back, name });
    G.input.ui = true;
    G.input.unlock();
    G.input.clear();
    G.touch?.show(false);
    if (G.input.device !== 'touch') requestAnimationFrame(() => this.first(el));
  }
  /** where the mark starts: on what the page is for, not on the way out of it */
  private first(el: HTMLElement) {
    const q = 'button:not([disabled])';
    ((el.querySelector('section ' + q) || el.querySelector(q)) as HTMLElement)?.focus({ preventScroll: true });
  }
  private pop() {
    this.stack.pop();
    const t = this.stack[this.stack.length - 1];
    if (t) {
      this.menu.replaceChildren(t.el);
      this.menu.className = 'menu on ' + t.name;
      this.open = t.name;
      // back to where the mark was
      if (G.input.device !== 'touch') t.at?.isConnected ? t.at.focus({ preventScroll: true }) : this.first(t.el);
    } else this.close();
  }
  close() {
    this.stack = [];
    this.menu.replaceChildren();
    this.menu.className = 'menu';
    this.open = '';
    this.spinC = null;
    G.input.ui = G.mode !== 'play';
    G.input.clear();
    if (G.mode === 'play' || G.mode === 'cine') {
      G.touch.show(G.input.device === 'touch' && G.mode === 'play');
      if (G.mode === 'play') G.input.lock();
    }
  }
  back() {
    const t = this.stack[this.stack.length - 1];
    t?.back();
  }
  private page(title: string, body: Kid[], cls = '', tabs?: [string, () => void, boolean][], shut = 'Close') {
    return h('div', 'page ' + cls, [
      h('header', '', [
        h('h3', '', title),
        tabs
          ? h(
              'nav',
              '',
              tabs.map(([t, f, on]) => btn(t, f, 'tab' + (on ? ' on' : ''))),
            )
          : null,
        btn(shut, () => this.back(), 'x'),
      ]),
      h('section', '', body),
    ]);
  }
  private swap(name: string, el: HTMLElement, back: () => void) {
    if (this.stack.length) this.stack.pop();
    this.push(name, el, back);
  }
  /** the forge scene on its own */
  private sceneTitle() {
    const el = h('div', 'titlep', [
      h('div', 'tw', [
        h('small', '', 'Deezil Greezil Entertainment presents'),
        h('h1', '', 'The Unbound'),
        h('h2', '', 'Northbound'),
        h('p', 'tag', 'The forge scene, redrawn.'),
      ]),
      h('div', 'tm', [
        btn('Play the scene', () => this.start(() => newGame()), 'big'),
        btn('Straight to the fight', () => this.start(() => G.ch.toCobb())),
        btn('Settings', () => this.settings()),
      ]),
      h('p', 'ver', 'Look test, version ' + __VER__),
    ]);
    this.stack = [];
    this.push('title', el, () => {});
  }
  private sceneEnd() {
    G.mode = 'dead';
    this.stack = [];
    this.push(
      'deadm',
      h('div', 'deadp', [
        h('h2', '', 'End of the scene'),
        h('p', '', 'Everything in this room was redrawn. The rest of the game still has its first look.'),
        btn('Fight Cobb again', () => this.start(() => G.ch.toCobb()), 'big'),
        btn('From the beginning', () => this.start(() => newGame())),
        btn('Back to the title', () => bus.emit('quit')),
      ]),
      () => {},
    );
    bus.emit('fade', { to: 1, d: 0.8 });
  }
  async title() {
    G.mode = 'title';
    if (DEMO) return this.sceneTitle();
    const last = await latest();
    if ((G.mode as string) !== 'title') return;
    const been = doneIn(last);
    const el = h('div', 'titlep', [
      h('div', '', [
        h('p', 'house', 'Deezil Greezil Entertainment'),
        h('h1', '', ['The', h('br'), 'Unbound']),
        h('h2', '', 'Northbound'),
        h('p', 'tag', 'Freedom is worth surviving for.'),
      ]),
      h('div', 'list', [
        last ? btn('Continue', () => this.start(() => load(last))) : null,
        been ? btn('The whole road', () => this.fromTitle(last!)) : null,
        btn('New game', () => this.difficulty()),
        last ? btn('Load', () => this.saves('load')) : null,
        btn('How to play', () => this.controls()),
        btn('Settings', () => this.settings()),
        btn('Credits and history', () => this.credits()),
      ]),
      h(
        'p',
        'ver',
        `The whole story, version ${__VER__}. For mature players. Fiction, set within the true history of American slavery.`,
      ),
    ]);
    this.stack = [];
    this.push('title', el, () => {});
  }
  /** a question asked on the title page itself */
  private asks(q: string, l: HTMLElement[]) {
    this.push(
      'title asking',
      h('div', 'titlep', [h('h2', 'ask', q), h('div', 'list one', [...l, btn('Back', () => this.pop())])]),
      () => this.pop(),
    );
  }
  private start(f: () => any) {
    sound.unlock();
    this.goFull();
    this.stack = [];
    this.menu.replaceChildren();
    this.menu.className = 'menu';
    this.open = '';
    bus.emit('fade', { to: 0, d: 0 });
    G.mode = 'boot';
    titleGone();
    setTimeout(() => {
      Promise.resolve(f())
        .then(() => {
          G.input.ui = G.mode !== 'play';
          if (G.mode === 'play') {
            bus.emit('fade', { to: 1, d: 1.2 });
            G.input.lock();
            G.touch.show(G.input.device === 'touch');
          }
        })
        .catch(() => {
          // a file that would not come down the line: say so, and leave him somewhere he can try again
          bus.emit('fade', { to: 1, d: 0.6 });
          bus.emit('quit');
          bus.emit('toast', 'Something did not load. Check the connection and try again.');
        });
    }, 60);
  }
  goFull() {
    if (G.input.device !== 'touch') return;
    try {
      const e: any = document.documentElement;
      (e.requestFullscreen || e.webkitRequestFullscreen)
        ?.call(e)
        ?.then?.(() => (screen.orientation as any)?.lock?.('landscape')?.catch?.(() => {}))
        ?.catch?.(() => {});
    } catch {
      /* iPhone Safari has no page fullscreen */
    }
  }
  private difficulty() {
    const D: [string, any, string][] = [
      ['Story', 'story', 'Fewer of them, and more to find'],
      ['Survival', 'standard', 'As intended'],
      ['Unforgiving', 'harrowing', 'Every shot counts'],
    ];
    this.asks(
      'How hard a road?',
      D.map(([t, k, d]) =>
        row(t, d, () => {
          settings.difficulty = k;
          saveSettings();
          this.where();
        }),
      ),
    );
  }
  private where() {
    let n = 0;
    const go = (f: () => any) => {
      const k = n;
      const run = () => this.start(() => begin(k).then(f));
      G.input.device === 'touch' ? this.howto(run) : run();
    };
    const line = (a: string, b: string, f: () => void) => {
      const k = Math.max(1, i++);
      return row(a, b, () => ((n = k), f()));
    };
    let i = 0;
    Promise.all([
      save.get('ch1end'),
      save.get('ch2end'),
      save.get('ch3end'),
      save.get('ch4end'),
      save.get('ch5end'),
      save.get('ch6end'),
      save.get('ch7end'),
      save.get('ch8end'),
      save.get('ch9end'),
      save.get('ch10end'),
    ]).then(([s, s2, s3, s4, s5, s6, s7, s8, s9, s10]) =>
      this.asks('Where does it begin?', [
        line('The prologue', 'One day in October, before all of it', () => go(() => newGame())),
        line('The Breaking', 'Chapter One. The night it begins, in the forge', () => go(() => newGame(true))),
        line(
          'Blood in the Bayou',
          s
            ? 'Chapter Two. With what you carried out of Chapter One'
            : 'Chapter Two. With a hammer, two guns and a little medicine',
          () => go(() => chapterTwo()),
        ),
        line(
          'Follow the North Star',
          s2 ? 'Chapter Three. With what you carried across the water' : 'Chapter Three. Hungry, and nearly out of powder',
          () => go(() => chapterThree()),
        ),
        line(
          'Sanctuary',
          s3 ? 'Chapter Four. With what you carried over the hill' : 'Chapter Four. A church, a cellar, and one day of rest',
          () => go(() => chapterFour()),
        ),
        line(
          'The Auction',
          s4
            ? 'Chapter Five. With what you carried out of the churchyard'
            : 'Chapter Five. A forged pass, a toolbox, and a town that sells people',
          () => go(() => chapterFive()),
        ),
        line(
          'The Congregation',
          s5
            ? 'Chapter Six. With what you carried away from the river'
            : 'Chapter Six. A settlement in the Tennessee hills where nobody dies',
          () => go(() => chapterSix()),
        ),
        line(
          'The Crossing',
          s6
            ? 'Chapter Seven. With what you carried down off the ridge'
            : 'Chapter Seven. The Ohio River, one ferry, and forty-one people to put across it',
          () => go(() => chapterSeven()),
        ),
        line(
          'The Foundry',
          s7
            ? 'Chapter Eight. With what you carried down to the river, and away from it'
            : 'Chapter Eight. An ironworks that has not stopped in two months, and Samuel somewhere in it',
          () => go(() => chapterEight()),
        ),
        line(
          'The Last Master',
          s8
            ? 'Chapter Nine. With what you carried out of the casting house'
            : 'Chapter Nine. An old mine under the furnace, a boy counting in the dark, and the man who thinks he owns them both',
          () => go(() => chapterNine()),
        ),
        line(
          'Unbound',
          s9
            ? 'Chapter Ten. With what you carried down into the dark, and who you went for'
            : 'Chapter Ten. Samuel will not wake, the hill is coming down, and somebody is hammering on the door',
          () => go(() => chapterTen()),
        ),
        line(
          'A Name of His Own',
          s10
            ? 'Epilogue. Canada West, with what you brought over the river'
            : 'Epilogue. Canada West, the spring of 1858. Nobody is looking for him',
          () => go(() => epilogue()),
        ),
      ]),
    );
  }
  pause() {
    if (G.mode !== 'play') return;
    G.mode = 'pause';
    const el = this.page(
      'Catch your breath',
      [
        h('div', 'cols', [
          btn('Resume', () => this.resume()),
          btn('Satchel', () => this.satchel()),
          btn('Journal', () => this.journal()),
          btn('Map', () => this.map()),
          road.done ? btn('The whole road', () => this.road()) : null,
          btn('Save', () => this.saves('save')),
          btn('Load', () => this.saves('load')),
          btn('Settings', () => this.settings()),
          btn('Controls', () => this.controls()),
          btn('What he has learned', () => this.learned()),
          G.ch.stage === 'pro'
            ? btn('Skip the prologue', () =>
                this.ask('Go straight to the night it begins?', () => {
                  this.close();
                  G.ch.pro.out();
                }),
              )
            : null,
          btn('Quit to title', () =>
            this.ask('Leave for the title? Progress since the last save will be lost.', () => {
              bus.emit('quit');
            }),
          ),
        ]),
      ],
      'pausep',
    );
    this.push('pause', el, () => this.resume());
    sound.mute(false);
  }
  resume() {
    // a scene that began behind an open page goes on from where it was
    G.mode = G.cine.gen ? 'cine' : 'play';
    this.close();
  }
  private paused(f: () => void) {
    if (G.mode === 'play') G.mode = 'pause';
    f();
  }
  private fin = () => {
    if (this.stack.length > 1) this.pop();
    else this.resume();
  };
  ask(t: string, yes: () => void) {
    this.push(
      'small',
      h('div', 'askp', [h('p', '', t), h('div', 'row', [btn('Yes', yes), btn('No', () => this.pop(), 'big')])]),
      () => this.pop(),
    );
  }
  reader(t: string, by: string, b: string) {
    const was = G.mode;
    if (was === 'play') G.mode = 'pause';
    sound.play('paper', { v: 0.8 });
    this.push(
      'read',
      h('div', 'sheetp', [
        h('header', '', [h('div', '', [h('h3', '', t), h('em', '', by)]), btn('Close', () => this.back(), 'x')]),
        h(
          'section',
          '',
          b.split('\n\n').map((p) =>
            h(
              'p',
              '',
              p.split('\n').flatMap((l, i) => (i ? [h('br'), l] : [l])),
            ),
          ),
        ),
      ]),
      () => {
        this.fin();
      },
    );
  }
  private saves(mode: 'save' | 'load') {
    save.list().then((s) => {
      const calm = G.pursuit?.level < 3;
      const rows = save.SLOTS.map((k, i) => {
        const v = s[k] as SaveState | null;
        const lab = i ? 'Slot ' + i : 'Checkpoint';
        const dis = mode === 'save' ? k === 'auto' || !calm : !v;
        return h(
          'button',
          'opt',
          [
            h('b', '', lab),
            h(
              'span',
              '',
              v
                ? `${v.place ? 'Back at ' + v.place : v.over ? 'The end of ' + CH[(v.ch || 1) - 1] : STAGE[v.stage]}. ${Math.round(v.p.hp)} health. ${new Date(v.when).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`
                : 'Empty',
            ),
          ],
          {
            ...(dis ? { disabled: '' } : {}),
            onclick: async () => {
              if (mode === 'save') {
                await G.ch.checkpoint(k);
                this.pop();
              } else if (v) this.start(() => load(v));
            },
          },
        );
      });
      this.push(
        'small',
        this.page(mode === 'save' ? 'Save' : 'Load', [
          mode === 'save' && !calm ? h('p', '', 'Not while they are looking for you.') : null,
          ...rows,
        ]),
        () => this.pop(),
      );
    });
  }
  /** the phone's controls, each where it will be, with its name */
  howto(then?: () => void) {
    const g = G.touch.guide();
    const el = h('div', 'howp', [
      g,
      h('div', 'howt', [
        h('h3', '', 'How to play'),
        h('p', '', 'Left thumb walks. Push past the ring to run.'),
        h('p', '', 'Drag anywhere on the right to look around.'),
        h(
          'p',
          '',
          'Tap Fire or Strike and he turns to whoever is nearest. Flick the right side to change who. Auto aim can be switched off in Settings.',
        ),
        h(
          'p',
          '',
          'Close to a wall, Crouch becomes Cover: aim to lean out, walk away to leave. On wet ground with somebody near, the gold button says Hide: lie still in the mud and they can pass you.',
        ),
        h(
          'p',
          '',
          'Gear holds his weapons, his bare hands, the lamp, the satchel, the map and the view. Time nearly stops while it is open.',
        ),
        h(
          'p',
          'dimt',
          'The gold button is for whatever is in front of you. Load and Treat come up when they are needed. When all is quiet the screen clears: tap the top of it to see your errand.',
        ),
        then ? btn('Begin', then, 'big') : btn('Back', () => this.pop(), 'big'),
      ]),
    ]);
    this.push('howto', el, () => this.pop());
  }
  /** every lesson in one place, whenever it is wanted */
  learned() {
    const l = this.lessons();
    this.push(
      'small',
      this.page('What he has learned', [
        h(
          'dl',
          'keys less',
          Object.values(l).flatMap((q) => [h('dt', '', q.n), h('dd', '', q.t)]),
        ),
      ]),
      () => this.pop(),
    );
  }
  controls() {
    const t = G.input.device === 'touch';
    if (t) return this.howto();
    const L = (a: Act) => G.input.label(a);
    const rows: [string, string][] = t
      ? [
          ['Left thumb', 'Move. Push past the ring to sprint.'],
          ['Right side, drag', 'Look around'],
          ['Hammer', 'Strike or fire'],
          ['Crosshair', 'Aim (guns)'],
          ['Curved arrow', 'Step aside. Twice to roll. Vaults a low fence'],
          ['Hand', 'Use, pick up, break free'],
          ['Chevron', 'Crouch'],
          ['Double tap, right side', 'Swap shoulder'],
          ['The eye', 'First or third person'],
        ]
      : [
          [G.input.device === 'pad' ? 'Left stick' : 'W A S D', 'Move'],
          [L('sprint'), 'Sprint'],
          [
            L('crouch'),
            'Crouch. When the cover mark shows: run to it and get behind it. Aim to lean out, push toward other cover and press again to move, walk away to leave',
          ],
          [L('dodge'), 'Step aside, twice to roll, or vault a low fence'],
          [L('fire'), 'Strike or fire'],
          [L('aim'), 'Aim a gun, or guard with the hammer or bare arms'],
          [L('melee'), G.input.device === 'pad' ? 'Hammer strike, and finish a man on his knees' : 'Hammer strike'],
          [L('heavy'), 'Heavy blow, launch, sweep, finish. With bare hands: knee, uppercut, throw'],
          [G.input.device === 'pad' ? L('next') : L('slot5'), 'Bare hands'],
          [
            L('lock'),
            G.input.device === 'pad'
              ? 'In a fight: keep his eyes on one of them, or let go. Flick the right stick for the next'
              : 'Keep his eyes on one of them, or let go. Flick the view for the next',
          ],
          [L('reload'), 'Reload'],
          [L('heal'), 'Treat wounds'],
          [L('interact'), 'Use, pick up, break free. On wet ground with somebody near: hide in the mud'],
          [L('lure'), 'Tap: strike iron, and they come to it. Hold and let go: throw a stone where he is looking'],
          ...(G.sense.has ? [[L('sense'), 'Listen for the others'] as [string, string]] : []),
          [L('wheel'), 'Everything he carries, on one ring'],
          [L('lantern'), 'Lantern'],
          G.input.device === 'pad'
            ? [L('view'), 'Change view: right shoulder, left shoulder, first person']
            : [L('shoulder'), 'Swap shoulder'],
          ...(G.input.device === 'pad' ? [] : [[L('view'), 'First or third person'] as [string, string]]),
          [L('command'), 'Moses: wait or follow'],
          [L('inventory'), 'Satchel'],
        ];
    this.push(
      'small',
      this.page('Controls', [
        h(
          'dl',
          'keys',
          rows.flatMap(([a, b]) => [h('dt', '', a), h('dd', '', b)]),
        ),
      ]),
      () => this.pop(),
    );
  }
  settings(tab = 0) {
    const S = settings as any;
    const row = (t: string, c: HTMLElement, note = '') =>
      h('label', 'srow', [h('span', '', [t, note ? h('small', '', note) : null]), c]);
    const rng = (k: string, a: number, b: number, st: number) => {
      const o = h('output', '', String(Math.round(S[k] * 100) / 100));
      const i = h('input', '', [], {
        type: 'range',
        min: a,
        max: b,
        step: st,
        value: S[k],
        oninput: (e: any) => {
          S[k] = +e.target.value;
          o.textContent = String(S[k]);
          saveSettings();
        },
      });
      return h('div', 'rng', [i, o]);
    };
    const sw = (k: string) => {
      const w = h('div', 'seg');
      const draw = () =>
        w.replaceChildren(
          ...[true, false].map((v) =>
            chip(
              v ? 'On' : 'Off',
              () => {
                S[k] = v;
                saveSettings();
                draw();
              },
              S[k] === v ? 'on' : '',
            ),
          ),
        );
      draw();
      return w;
    };
    const sel = (k: string, o: [string, string][]) => {
      const w = h('div', 'seg');
      const draw = () =>
        w.replaceChildren(
          ...o.map(([v, t]) =>
            chip(
              t,
              () => {
                S[k] = v;
                saveSettings();
                if (k === 'quality') G.stage.setTier(v as any);
                draw();
              },
              S[k] === v ? 'on' : '',
            ),
          ),
        );
      draw();
      return w;
    };
    const pages: [string, () => Kid[]][] = [
      [
        'Play',
        () => [
          row(
            'Difficulty',
            sel('difficulty', [
              ['story', 'Story'],
              ['standard', 'Survival'],
              ['harrowing', 'Unforgiving'],
            ]),
          ),
          row('Aim help', rng('aimAssist', 0, 1, 0.05)),
          row(
            'Auto aim',
            sw('autoAim'),
            'Raises the gun, turns to the nearest of them and stays on him. Blows find him too. Drag to change who.',
          ),
          row(
            'Lessons',
            sw('hints'),
            'Short hints about the controls, one at a time. What he has learned, in the pause menu, keeps them all.',
          ),
        ],
      ],
      [
        'Controls',
        () => [
          row('Look speed', rng('sens', 0.2, 3, 0.05)),
          row('Up and down', rng('sensY', 0.3, 2, 0.05), 'As a share of left and right.'),
          row('Touch look speed', rng('touchSens', 0.3, 2.5, 0.05)),
          row('Invert up and down', sw('invertY')),
          row('View follows him', sw('follow'), 'With a stick or a thumb: the view comes round behind him while he walks.'),
          row('Hold to aim', sw('holdAim')),
          row('Vibration', sw('vibration')),
          row('Touch button size', rng('touchScale', 0.7, 1.4, 0.05)),
          row('Thumb stick size', rng('stickScale', 0.7, 1.5, 0.05)),
          row('Thumb stick stays put', sw('fixedStick'), 'Off, it comes to wherever the thumb lands.'),
          row('Touch button strength', rng('hudOpacity', 0.3, 1, 0.05)),
          row('Left-handed touch', sw('leftHanded')),
        ],
      ],
      [
        'Picture',
        () => [
          row(
            'Detail',
            sel('quality', [
              ['auto', 'Auto'],
              ['low', 'Low'],
              ['medium', 'Balanced'],
              ['high', 'High'],
              ['ultra', 'Ultra'],
            ]),
            'Auto starts at what suits this device, and gives up sharpness first and finish second when the picture slows. Ultra is for a strong computer. Plants, rain and lamps follow after a reload.',
          ),
          row('Brightness', rng('brightness', 0.6, 1.8, 0.05)),
          row('Field of view', rng('fov', 50, 85, 1)),
          row('First person', sw('first'), 'See through his eyes. The eye button or key switches while you play.'),
          row('Camera movement', rng('shake', 0, 1, 0.1), 'Shake, and the sway of his walk. 0 holds it still.'),
          row('Clear screen when quiet', sw('hudFade')),
          row('Bars and writing size', rng('hudScale', 0.8, 1.4, 0.05)),
          row('Blood', sw('gore')),
        ],
      ],
      [
        'Sound',
        () => [
          row('Everything', rng('master', 0, 1, 0.05)),
          row('Music', rng('music', 0, 1, 0.05)),
          row('Effects', rng('sfx', 0, 1, 0.05)),
          row('Rain and night', rng('ambience', 0, 1, 0.05)),
        ],
      ],
      [
        'Access',
        () => [
          row('Subtitles', sw('subtitles')),
          row('Text size', rng('textSize', 0.85, 1.6, 0.05)),
          row('High contrast', sw('contrast')),
          row(
            'Where to go next',
            sel('way', [
              ['always', 'Marked'],
              ['faint', 'Faintly'],
              ['brief', 'For a moment'],
              ['off', 'Never'],
            ]),
            'For a moment: when the errand changes, or when you tap the top of the screen.',
          ),
          row('Nothing but the world', sw('immersive'), 'No mark, no errand, no glints on things. The journal still keeps them.'),
          row('Simplified navigation', sw('simpleNav'), 'Shows where you are on the map.'),
          row(
            'Button names',
            chip('Show them again', () => {
              S.known = {};
              saveSettings();
              G.touch.names();
            }),
            'On the phone, a name fades after a few presses.',
          ),
          btn('Put everything back', () => {
            resetSettings();
            this.settings(tab);
          }),
        ],
      ],
      [
        'Keys',
        () => [
          h(
            'div',
            'binds',
            Object.keys(defaultBinds).flatMap((k) => {
              const b = chip(keyName(S.binds[k]), () => {
                b.textContent = 'Press a key';
                G.input.capture = (c) => {
                  if (c !== 'Escape') {
                    for (const q in S.binds) if (S.binds[q] === c) S.binds[q] = S.binds[k];
                    S.binds[k] = c;
                    saveSettings();
                  }
                  this.settings(tab);
                };
              });
              return [
                h(
                  'span',
                  '',
                  (
                    {
                      lure: 'Strike iron',
                      wheel: 'Gear',
                      command: 'Moses: wait or follow',
                      melee: 'Hammer strike',
                      heavy: 'Heavy blow',
                    } as any
                  )[k] || k.replace('slot', 'Quick slot ').replace(/^./, (c) => c.toUpperCase()),
                ),
                b,
              ];
            }),
          ),
        ],
      ],
    ];
    const el = this.page(
      'Settings',
      pages[tab][1](),
      'wide',
      pages.map(([t], i) => [t, () => this.settings(i), i === tab]),
      'Done',
    );
    this.open === 'settings' ? this.swap('settings', el, () => this.pop()) : this.push('settings', el, () => this.pop());
  }
  /** everybody's name going by, after it is over */
  private rollEl: HTMLElement | null = null;
  private roll(v: boolean) {
    this.rollEl?.remove();
    this.rollEl = null;
    if (!v) return;
    const s = (a: string, ...b: string[]) => [h('h5', '', a), ...b.map((t) => h('p', '', t))];
    const el = h('div', 'roll', [
      h('div', 'rollin', [
        h('h3', '', 'The Unbound'),
        h('p', 'sub', 'Northbound'),
        ...s('Created, written and scored by', 'Deezil Greezil'),
        ...s('A production of', 'Deezil Greezil Entertainment'),
        ...s('Music', 'The Road to Redemption', 'The Road to Zion', 'by Deezil Greezil'),
        ...s('The Freemans', 'Isaiah', 'Sarah', 'Samuel'),
        ...s(
          'On the road',
          'Moses Carter',
          'Ruth Bell',
          'Kit Marrow',
          'Jeremiah',
          'Dinah',
          'Caleb',
          'Ida and Solomon',
          'Ruby and June',
          'Gabriel',
          'Ambrose Tull',
          'Viney',
          'Tobias',
          'Dovie',
          'Easter',
        ),
        ...s('In the field', ...['Nell', 'Primus Tate', 'Sukey', 'Scipio', 'Dorcas', 'Candace', 'Cato', 'Phillis']),
        ...s('Daybreak', 'Hiram Tully', 'Miss Amelia Shaw', 'Theo'),
        ...s(
          'Set down along the way',
          ...(road.names.length
            ? NAMES.filter((q) => road.names.includes(q.id)).map((q) => q.name)
            : ['The names on the road are still there to be found.']),
        ),
        ...s(
          'Made with',
          'MakeHuman',
          'The Quaternius Universal Animation Library',
          'Poly Haven',
          'The contributors to OpenGameArt',
          'three.js',
          'IM Fell, by Igino Marini',
          'Old Standard, by Alexey Kryukov',
        ),
        ...s('The people in this story are invented.', 'The people it is about were not.'),
      ]),
    ]);
    document.body.append(el);
    this.rollEl = el;
  }
  credits() {
    this.push(
      'credits',
      this.page('Credits and history', [
        h('p', '', 'The Unbound: Northbound. Created by Deezil Greezil. A Deezil Greezil Entertainment production.'),
        h('h5', '', HISTORY.about.t),
        ...HISTORY.about.b.split('\n\n').map((t) => h('p', '', t)),
        h(
          'p',
          '',
          'This is a horror game for adults. It shows violence, blood and the machinery of slavery. It does not use slurs. Blood can be turned off in Settings.',
        ),
        h('h5', '', 'Made with'),
        h(
          'p',
          'dimt',
          'Music by Deezil Greezil. Characters, story, buildings, weapons, machinery, the plantation bell and most movement were made for this game. Human body base from MakeHuman, some movement from the Quaternius Universal Animation Library, surface photographs from Poly Haven, and many sounds from OpenGameArt contributors, all released to the public domain (CC0). Type set in IM Fell by Igino Marini and Old Standard by Alexey Kryukov (SIL Open Font License). Built with three.js. The full list of sources and licences is in the project repository.',
        ),
      ]),
      () => this.pop(),
    );
  }
  // satchel
  satchel(sel = this.invSel) {
    this.paused(() => {
      this.invSel = clamp(sel, 0, Math.max(0, G.inv.s.slots.length - 1));
      const s = G.inv.s;
      const cells: HTMLElement[] = [];
      for (let i = 0; i < s.size; i++) {
        const q = s.slots[i];
        cells.push(
          h(
            'button',
            'cell' + (i === this.invSel && q ? ' on' : '') + (q ? '' : ' none'),
            q
              ? [
                  h('img', '', [], { src: this.icons.url[q.id], alt: '' }),
                  h('span', '', ITEMS[q.id].name),
                  q.n > 1 ? h('i', '', String(q.n)) : null,
                  s.quick.includes(q.id) ? h('u', '', String(s.quick.indexOf(q.id) + 1)) : null,
                ]
              : [],
            {
              onclick: () => {
                if (q) this.satchel(i);
              },
              'aria-label': q ? ITEMS[q.id].name : 'Empty pocket',
            },
          ),
        );
      }
      const it = s.slots[this.invSel],
        d = it && ITEMS[it.id];
      const pic = it && drawn(it.id);
      const c = (pic ? h('img', 'spin', [], { src: this.icons.url[it!.id], alt: '' }) : h('canvas', 'spin')) as HTMLCanvasElement;
      const acts: Kid[] = [];
      if (d) {
        if (d.cat === 'weapon') {
          acts.push(
            chip(s.equip === it.id ? 'Put it away' : 'Take in hand', () => {
              G.player.equip(s.equip === it.id ? 'fists' : it.id);
              this.satchel();
            }),
          );
          for (let k = 0; k < 4; k++)
            acts.push(
              chip(
                String(k + 1),
                () => {
                  const j = s.quick.indexOf(it.id);
                  if (j >= 0) s.quick[j] = s.quick[k];
                  s.quick[k] = it.id;
                  this.satchel();
                },
                s.quick[k] === it.id ? 'on' : '',
              ),
            );
        }
        if (d.heal)
          acts.push(
            chip(d.cat === 'food' ? 'Eat' : 'Use', () => {
              this.resume();
              G.player.startHeal(it.id);
            }),
          );
        if (it.id !== 'hammer')
          acts.push(
            chip('Leave it here', () => {
              const o = G.inv.drop(this.invSel);
              if (o)
                G.use.item(
                  'drop' + Date.now(),
                  o.id,
                  o.n,
                  G.player.pos.x + Math.sin(G.player.yaw) * 0.6,
                  G.player.pos.y,
                  G.player.pos.z + Math.cos(G.player.yaw) * 0.6,
                  true,
                );
              this.satchel();
            }),
          );
      }
      const quest = s.quest.map((q) => h('span', 'qi', [h('img', '', [], { src: this.icons.url[q] }), ITEMS[q].name]));
      const craft = RECIPES.filter((r) => r.at === 'field').map((r) => this.recipe(r, () => this.satchel()));
      const el = this.page(
        'Satchel',
        [
          h('div', 'inv', [
            h('div', 'left', [
              h('div', 'grid', cells as any),
              h('div', 'row', [
                chip('Put in order', () => {
                  G.inv.sort();
                  this.satchel(0);
                }),
                h('span', 'dimt', `${s.slots.length} of ${s.size} pockets`),
              ]),
              quest.length ? h('h5', '', 'Kept close') : null,
              quest.length ? h('div', 'quest', quest) : null,
              h('h5', '', 'By hand'),
              ...craft,
            ]),
            h(
              'div',
              'right',
              d
                ? [c, h('h4', '', d.name), d.id in WEAPONS ? this.stats(d.id) : null, h('p', '', d.desc), h('div', 'row', acts)]
                : [h('p', '', 'Empty.')],
            ),
          ]),
        ],
        'wide',
        this.tabs('Satchel'),
      );
      this.show('satchel', el);
      if (d && !pic) {
        this.spinC = c;
        this.spinId = it.id;
      }
    });
  }
  private stats(id: string) {
    const w = WEAPONS[id];
    const b = (t: string, v: number) =>
      h('div', 'stat', [h('span', '', t), h('div', '', [Object.assign(h('i'), { style: `width:${clamp(v) * 100}%` })])]);
    return h('div', 'stats', [
      b('Harm', (w.dmg * (w.pellets || 1)) / 135),
      b('Reach', w.kind === 'gun' ? w.range / 45 : w.range / 8),
      b('Aim', w.accuracy),
      b('Quiet', 1 - w.noise / 70),
      b('Stagger', (w.stagger * (w.pellets || 1)) / 110),
      w.wear ? b('Condition', (G.inv.s.dur[id] ?? 100) / 100) : b('Speed', w.kind === 'gun' ? 0.42 / w.rate : w.rate / 1.4),
    ]);
  }
  private recipe(r: any, again: () => void) {
    const own = r.once && G.inv.up(r.id);
    const need = Object.entries(r.need)
      .map(([k, v]) => `${v} ${ITEMS[k].name.toLowerCase()} (${G.inv.count(k)})`)
      .join(', ');
    return h(
      'button',
      'opt' + (own ? ' own' : ''),
      [h('b', '', r.name + (own ? ': done' : '')), h('span', '', `${r.desc} ${own ? '' : 'Needs ' + need + '.'}`)],
      {
        ...(G.inv.can(r) ? {} : { disabled: '' }),
        onclick: () => {
          if (G.inv.craft(r.id)) {
            sound.play(r.at === 'forge' ? 'anvil' : 'cloth', { v: 0.8 });
            this.toast(r.name);
          } else this.toast('No room in the satchel.');
          again();
        },
      },
    );
  }
  private tabs(cur: string): [string, () => void, boolean][] {
    return [
      ['Satchel', () => this.satchel(), cur === 'Satchel'],
      ['Journal', () => this.journal(), cur === 'Journal'],
      ['Map', () => this.map(), cur === 'Map'],
    ];
  }
  private show(n: string, el: HTMLElement) {
    this.spinC = null;
    if (['satchel', 'journal', 'map', 'road', 'forge', 'barter'].includes(this.open)) this.swap(n, el, this.fin);
    else this.push(n, el, this.fin);
  }
  journal(tab = 0) {
    this.paused(() => {
      const docs = G.inv.s.docs;
      const now: Kid[] = [
        h('p', 'now', G.ch.objective || 'Survive.'),
        roaming()
          ? h('p', '', 'I have come back down the road. There are people on it nobody wrote down.')
          : G.ch.n === 11
            ? h(
                'p',
                '',
                G.ch.flags.sarah11
                  ? 'Freeman. I said it out loud, and nothing fell down.'
                  : 'I keep listening for the horn. There isn\u2019t one.',
              )
            : G.ch.n === 10
              ? h(
                  'p',
                  '',
                  G.ch.stage === ('river10' as any)
                    ? G.ch.flags.mercy10
                      ? 'It went at eight. Samuel says that is a good number.'
                      : 'One blow. I hope it was quick. I think it was.'
                    : G.ch.flags.loose10
                      ? 'It never was the Colonel\u2019s, or anybody\u2019s. It is only afraid, and it has got hold of my boy.'
                      : G.ch.flags.dosed10
                        ? 'It has let go of him. He has not let go of it.'
                        : 'I cut it, I cut him. So we do it Sarah\u2019s way.',
                )
              : G.ch.n === 9
                ? h(
                    'p',
                    '',
                    (G.ch.flags.phase9 || 0) >= 4
                      ? 'He asked me what he was to do. He never in his life had to find out.'
                      : (G.ch.flags.phase9 || 0) >= 1
                        ? 'They don\u2019t get up because he is strong. They get up because they are scared not to.'
                        : G.ch.flags.papers9 !== undefined
                          ? G.ch.flags.papers9
                            ? 'I took the papers. A paper is a tool. It does not get to say what I am.'
                            : 'I burned them. He can\u2019t sign for what he never had.'
                          : G.ch.flags.easter9
                            ? 'Break it off them. Then say who they are, before it can.'
                            : 'Two voices, counting. My boy never missed a number.',
                  )
                : G.ch.n === 8
                  ? h(
                      'p',
                      '',
                      G.ch.idx() >= G.ch.idx('boy8' as any)
                        ? 'He built that iron on himself. It came off the same way it went on.'
                        : G.ch.flags.hands8 === 1
                          ? 'Eighteen people heard what I asked, and nobody sat back down.'
                          : G.ch.flags.hands8 === 0
                            ? 'They are gone to the river. Viney would not go. She has a tray to carry.'
                            : G.ch.flags.voice8
                              ? 'Break the hold on one and the ones beside it wake too. Nobody in here is by himself.'
                              : 'They push the barrows and they do not look up. Walk slow. Look at the ground.',
                    )
                  : G.ch.n === 5
                    ? h(
                        'p',
                        '',
                        G.ch.idx() >= G.ch.idx('unlock' as any)
                          ? 'She had all their names. Thirty-one. She would not walk past a shut door.'
                          : G.ch.flags.w1 || G.ch.idx() >= G.ch.idx('cells' as any)
                            ? 'Number Six is Sarah.'
                            : (G.ch.flags.lock5 || 0) >= 4
                              ? 'He asked for one key. I made two.'
                              : 'I am Tully\u2019s hired smith. I walk slow and I look at the ground.',
                      )
                    : G.ch.n === 4
                      ? h(
                          'p',
                          '',
                          G.inv.s.up.includes('awake')
                            ? 'I was dead or near it, and I got up. Ruth wrote it down.'
                            : G.ch.flags.below !== undefined
                              ? 'They go down the ladder a family at a time. Nobody gets past me.'
                              : G.inv.s.docs.includes('gathering')
                                ? 'Sarah was writing to Ruth since April. She never told me. She said why.'
                                : 'Ruth Bell says rest first. She says it like it\u2019s arithmetic.',
                        )
                      : G.ch.n === 3
                        ? h(
                            'p',
                            '',
                            G.ch.flags.pen_girl
                              ? 'Lettie is out. Caleb has not let go of her hand.'
                              : G.ch.flags.caleb
                                ? 'Caleb sold us to Gideon Crowe for his sister. We are going to get her.'
                                : G.ch.flags.knocked
                                  ? 'Hester\u2019s house. Eleven people, one ham bone, and nobody raises their voice.'
                                  : 'One: the star\u2019s road. Two: the opened pine. Three: the branch on my left till it quits.',
                          )
                        : G.ch.n === 2
                          ? h(
                              'p',
                              '',
                              G.ch.flags.esther
                                ? 'Esther has seen Sarah. Alive.'
                                : G.ch.flags.voice
                                  ? G.ch.flags.told
                                    ? 'I heard Samuel on the water. I told Moses.'
                                    : 'I heard Samuel on the water. I have not said so.'
                                  : 'Moses knows a man with a boat.',
                            )
                          : G.ch.flags.moses === 'with'
                            ? h('p', '', 'Moses is with me. Dinah has the others at the hush harbor.')
                            : G.ch.flags.moses === 'ahead' && !G.ch.flags.regroup
                              ? h('p', '', 'Moses took the others ahead. They will be at the hush harbor.')
                              : null,
        h(
          'p',
          '',
          roaming()
            ? road.story && !road.story.over
              ? 'The story is where I left it. I can go on with it whenever I like.'
              : (road.story?.ch || LAST) >= LAST
                ? 'It is done, and we are home. The whole road is open to me, and I can go back down it whenever I choose. Nobody can make me.'
                : 'The next stretch of the road north is waiting for me. I can go on whenever I like.'
            : G.ch.n === 11
              ? 'Samuel is learning his letters. His S is going the right way round.'
              : G.ch.n === 10
                ? G.ch.stage === ('river10' as any)
                  ? 'All three of us. Down to the boat.'
                  : G.ch.flags.loose10
                    ? 'He is on his own feet. Get him out.'
                    : 'He is lying on the doctor\u2019s table, and he is somewhere else.'
                : G.ch.n === 9
                  ? (G.ch.flags.phase9 || 0) >= 4
                    ? 'Samuel. He can stop counting now.'
                    : G.inv.s.docs.includes('isaiah9')
                      ? 'They took two and left me, to see how hard I would pull. Samuel is past the last door.'
                      : 'Samuel is ahead of me in the dark. He is counting so I can find him.'
                  : G.ch.n === 8
                    ? G.ch.idx() >= G.ch.idx('boy8' as any)
                      ? 'He is under the pay office. There is a way down behind the cage.'
                      : G.ch.flags.plate8 || G.inv.s.docs.includes('charge8')
                        ? 'Samuel is here. They bring him food twice a day, so he is alive.'
                        : 'Samuel came here in a wagon. It is written down.'
                    : G.ch.n === 7
                      ? G.ch.idx() >= G.ch.idx('moses7' as any)
                        ? 'Sarah is over. Samuel is six miles south, at a furnace.'
                        : G.ch.flags.box7
                          ? 'Samuel came through here in a box. He kept count. Harrow Furnace, six miles south.'
                          : 'Sarah is with me. Samuel came this way. Somebody will have written it down.'
                      : G.ch.n === 6
                        ? G.ch.idx() >= G.ch.idx('shepherd' as any)
                          ? 'Sarah is with me. Abigail is out of it. Samuel is still north of us.'
                          : 'Sarah is with me again. Samuel, somewhere north on the cars.'
                        : G.ch.n === 5
                          ? G.ch.idx() >= G.ch.idx('mirrors' as any)
                            ? 'Samuel, north on the cars. Forty-one steps to the wagon.'
                            : 'Sarah. Samuel. Everything stops here first.'
                          : G.ch.n === 4
                            ? G.inv.s.docs.includes('forisaiah')
                              ? 'Samuel needs his father. Not another man consumed by hatred.'
                              : 'Samuel, by rail, to Nashville. Sarah, held at Grand Junction.'
                            : G.ch.n === 3 || G.ch.flags.esther
                              ? 'Samuel is upstairs. She counts his steps.'
                              : G.ch.n === 2 || G.ch.flags.ledger
                                ? 'Sarah. Samuel. Not sold. Providence.'
                                : G.ch.stage === 'pro'
                                  ? 'Sarah. Samuel.'
                                  : 'Sarah. Samuel. Three weeks gone.',
        ),
      ];
      const l = docs.filter((d) => !d.startsWith('h:') && DOCS[d]);
      const papers = l.length
        ? l.map((d) =>
            h('button', 'opt', [h('b', '', DOCS[d].t), h('span', '', DOCS[d].by)], {
              onclick: () => this.reader(DOCS[d].t, DOCS[d].by, DOCS[d].b),
            }),
          )
        : [h('p', 'dimt', 'Nothing gathered yet.')];
      const rec = ['about', ...docs.filter((d) => d.startsWith('h:')).map((d) => d.slice(2))];
      const record = h('div', '', [
        h('h5', '', 'The record'),
        h('p', 'dimt', 'What is true, as far as the record goes. Everything else here is invented.'),
        ...rec.map((d) => h('details', '', [h('summary', '', HISTORY[d].t), h('p', '', HISTORY[d].b)])),
      ]);
      this.show(
        'journal',
        this.page(
          'Journal',
          [
            h('div', 'cols', [
              h('div', '', [h('div', 'jr', now)]),
              h('div', '', [
                road.done ? h('h5', '', `Names set down, ${road.names.length} of ${NAMES.length}`) : null,
                ...NAMES.filter((q) => road.names.includes(q.id)).map((q) =>
                  h('button', 'opt', [h('b', '', q.name), h('span', '', q.by)], {
                    onclick: () => this.reader(q.name, q.by, q.b),
                  }),
                ),
                h('h5', '', 'Papers'),
                ...papers,
              ]),
            ]),
            record,
          ],
          '',
          this.tabs('Journal'),
        ),
      );
      if (tab === 2) record.scrollIntoView();
    });
  }
  map(k = sheetNow()) {
    this.paused(() => {
      const c = h('canvas', 'mapc') as HTMLCanvasElement;
      const names = sheetNames();
      this.show(
        'map',
        this.page(
          'The way north',
          [
            h('div', 'seg', [
              ...names.map((n, i) => chip(n, () => this.map(i), i === k ? 'on' : '')),
              road.done ? chip('The whole road', () => this.road(), 'gold') : null,
              h('span', 'dimt near', nearText()),
            ]),
            c,
          ],
          'mapp',
          this.tabs('Map'),
        ),
      );
      requestAnimationFrame(() => drawMap(c, k));
    });
  }
  // ---- the whole road
  /** from the title: whatever was kept last is the story he leaves standing */
  private fromTitle(s: SaveState) {
    unpack(s).then(() => this.road(s.roam ? null : s, s));
  }
  /** why he cannot leave just now, or nothing */
  private held(from: SaveState | null) {
    if (from || G.mode === 'title') return '';
    if (G.pursuit.level >= 3) return 'Not while they are looking for you.';
    if (G.boss?.active || (!roaming() && BUSY.has(G.ch.stage))) return 'This has to be seen through first.';
    return '';
  }
  /** every place, the way between them, and which of them are open */
  road(from: SaveState | null = null, title: SaveState | null = null, sel = 0) {
    const open = () => {
      const back = title?.roam ? title : null,
        here = title ? (back ? back.ch! : 0) : from || !roaming() ? 0 : G.ch.n,
        st = title ? (back ? road.story : title) : from || (roaming() ? road.story : null),
        at = st ? (st.over ? (st.ch || 1) + 1 : st.ch || 1) : title || roaming() ? 0 : G.ch.n,
        k = sel || here || Math.min(at || road.done, road.done) || 1,
        why = this.held(from || title),
        c = h('canvas', 'roadc') as HTMLCanvasElement;
      const pick = (n: number) => this.road(from, title, n);
      const pin = (n: number, q: { m: [number, number]; name: string }, shut: boolean) => {
        const b = h(
          'button',
          'pin' +
            (shut ? ' shut' : '') +
            (n === k ? ' on' : '') +
            (n === here ? ' here' : '') +
            (n === at ? ' story' : '') +
            (q.m[0] > 74 ? ' left' : ''),
          [h('i'), h('span', '', shut ? (n === at ? 'Your story' : 'Locked') : q.name)],
          { onclick: () => pick(n), style: `left:${q.m[0]}%;top:${q.m[1]}%` },
        );
        return b;
      };
      const n = Math.min(k, NEXT ? LAST + 1 : LAST),
        q = n > LAST ? null : PLACES[n - 1],
        shut = n > road.done,
        docs = q ? Object.keys(DOCS).filter((d) => (DOCS[d].ch ?? 1) === n) : [],
        inv = title ? title.inv : G.inv.s;
      const names = q ? q.names.filter((x) => road.names.includes(x.id)).length : 0;
      const folk = q ? q.folk.filter((f) => road.done >= f.from).map((f) => f.who) : [];
      const goes = (t: string, f: () => void, cls = '') =>
        h('button', 'btn set ' + cls, t, {
          ...(why ? { disabled: '' } : {}),
          onclick: () => (sound.play('paper', { v: 0.5 }), f()),
        });
      const side = h('div', 'roadp', [
        h('h4', '', shut ? (n === at ? 'Where the story is' : 'Not reached yet') : q!.name),
        h('p', 'dimt', shut ? (n > LAST ? '' : n === at ? q!.ch : `Opens when you finish ${CH[n - 2]}.`) : `${q!.sub}. ${q!.ch}`),
        shut ? null : h('p', '', q!.now),
        shut
          ? null
          : h('dl', 'keys', [
              h('dt', '', 'Names set down'),
              h('dd', '', `${names} of ${q!.names.length}`),
              h('dt', '', 'Papers found'),
              h('dd', '', `${docs.filter((d) => inv.docs.includes(d)).length} of ${docs.length}`),
              ...(folk.length ? [h('dt', '', 'Who is there'), h('dd', '', folk.map((w) => w.split(',')[0]).join(', '))] : []),
            ]),
        why ? h('p', 'warn', why) : null,
        n === here && !title ? h('p', 'gold', 'You are here.') : null,
        h('div', 'gos', [
          !shut && (n !== here || title) ? goes('Go there', () => this.go({ n, from, title })) : null,
          st && !(st.over && (st.ch || 1) >= LAST) && !from
            ? goes('Back to the story', () => this.go({ back: true, title }))
            : null,
        ]),
      ]);
      const el = this.page(
        'The whole road',
        [
          h('div', 'roadw', [
            h('div', 'roadm', [c, ...PLACES.map((p) => pin(p.n, p, p.n > road.done)), NEXT ? pin(LAST + 1, NEXT, true) : null]),
            side,
          ]),
        ],
        'mapp wide',
        from || title ? undefined : this.tabs('Map'),
        from || title ? 'Back' : 'Close',
      );
      const back2 = from || title ? () => this.pop() : this.fin;
      if (this.open === 'road' || (!from && !title && ['satchel', 'journal', 'map', 'forge'].includes(this.open)))
        this.swap('road', el, back2);
      else this.push('road', el, back2);
      requestAnimationFrame(() => {
        drawRoad(c, here || at, k);
        (el.querySelector('.pin.on') as HTMLElement)?.focus({ preventScroll: true });
      });
    };
    if (from || title) open();
    else this.paused(open);
  }
  /** set out: the screen goes dark, the ground changes, and he is there */
  private go(o: { n?: number; side?: 'south' | 'north'; back?: boolean; from?: SaveState | null; title?: SaveState | null }) {
    const p = o.n ? PLACES[o.n - 1] : null,
      from = o.from || (o.title && !o.title.roam ? o.title : null);
    this.start(async () => {
      bus.emit('lines', [p ? `The road to ${p.name}` : 'Back to where he left off']);
      await new Promise((r) => setTimeout(r, 90));
      try {
        // a walk that was kept from the title page picks up its satchel first
        if (o.title?.roam) (G.inv.load(o.title.inv), (G.player.hp = Math.max(45, o.title.p.hp)));
        if (o.back) {
          if (o.title && !o.title.roam) await load(o.title);
          else {
            if (o.title && road.story) road.story.inv = structuredClone(o.title.inv);
            await resume();
          }
        } else await travel(o.n!, o.side, from || (o.title ? road.story : null));
      } finally {
        bus.emit('lines', null);
      }
    });
  }
  forge() {
    this.paused(() => {
      this.show(
        'forge',
        this.page(
          'At the anvil',
          [
            h(
              'p',
              'dimt',
              `Iron ${G.inv.count('iron')}. Lead ${G.inv.count('lead')}. Powder ${G.inv.count('powder')}. Leather ${G.inv.count('leather')}. Hammer condition ${Math.round(G.inv.s.dur.hammer)}.`,
            ),
            ...RECIPES.map((r) => this.recipe(r, () => this.forge())),
          ],
          'wide',
        ),
      );
    });
  }
  moses() {
    this.choice('Moses looks at the gate, and at the people behind him.', [
      [
        '\u201cCome with me. Dinah can lead them.\u201d',
        'Moses turns the crank while you keep them off him. The others wait at the hush harbor.',
        () => this.setMoses('with'),
      ],
      [
        '\u201cTake them through yourself. I\u2019ll make the noise.\u201d',
        'They go with somebody who has done it before. You raise the gate and cross the cotton alone.',
        () => this.setMoses('ahead'),
      ],
    ]);
  }
  /** the first thing he keeps from Moses, or does not */
  private voice() {
    const c = G.ch,
      say = (told: number) => {
        c.flags.voice = 1;
        c.flags.told = told;
        c.cue = null;
        if (told) {
          c.say('Isaiah', 'My boy\u2019s out there. On the water. He\u2019s talking to me.', 3.6);
          later(
            () =>
              c.say(
                'Moses',
                'Samuel\u2019s in Providence. Whatever that is, it ain\u2019t him, and it wants you off these boards.',
                5,
              ),
            3900,
          );
          later(() => c.say('Moses', 'You hear it again, you say so. Out loud.', 2.8), 9200);
        } else {
          c.say('Isaiah', 'Nothing. Thought I dropped something.', 2.6);
          later(() => c.say('Moses', 'Hm.', 1.2), 2900);
        }
        c.goal('Cross the plank walk to the fishing settlement.', { x: 1, z: 15 });
        later(() => c.checkpoint(), 600);
      };
    this.choice(
      'Samuel is standing out on the water, forty feet from the walk. Moses is looking right at the place, and does not see anything.',
      [
        ['\u201cMy boy is out there.\u201d', 'Tell Moses about the voice. He will listen for it with you.', () => say(1)],
        ['\u201cIt\u2019s nothing.\u201d', 'Keep it to yourself. You will still hear it, and only you.', () => say(0)],
      ],
    );
  }
  private setMoses(k: string) {
    const c = G.ch,
      m = c.mate!,
      S = G.world.ref.smoke;
    c.flags.moses = k;
    c.cue = null;
    const go = [c.folk.dinah, c.folk.amos];
    if (k === 'with') {
      m.idle = 'idle';
      m.follow();
      c.say('Moses', 'Lead on. I\u2019ll be the one breathing hard.');
      bus.emit(
        'tip',
        G.input.device === 'touch'
          ? 'Moses keeps low when you do.'
          : `Moses keeps low when you do. [${G.input.label('command')}] asks him to wait or follow.`,
      );
    } else {
      c.say('Moses', 'Make it loud. We\u2019ll be at the hush harbor, west side of the wood.');
      go.push(m);
      c.mate = null;
    }
    for (const n of go)
      n?.walk(S.x - 7, S.z + 14, true, () => {
        n.dispose();
        const i = G.npcs.indexOf(n);
        if (i >= 0) G.npcs.splice(i, 1);
      });
    c.folk = {};
    if (c.stage === 'yard') c.gateGoal();
    c.checkpoint();
  }
  choice(t: string, o: [string, string, () => void][]) {
    G.mode = 'pause';
    this.choiceOpen = true;
    this.push(
      'choice',
      h('div', 'choicep', [
        h('div', '', [
          h('p', '', t),
          ...o.map(([a, b, f]) =>
            h('button', 'opt', [h('b', '', a), h('span', '', b)], {
              onclick: () => {
                this.choiceOpen = false;
                this.resume();
                f();
              },
            }),
          ),
        ]),
      ]),
      () => {},
    );
  }
  dead() {
    if (G.player.alive) return;
    G.mode = 'dead';
    const l = [
      'They will say he ran. They will be right.',
      'The rain goes on without him.',
      'Somewhere north, a lamp stays lit a little longer.',
      'Nobody rings the bell for him.',
    ];
    this.stack = [];
    this.push(
      'deadm',
      h('div', 'deadp', [
        h('h2', '', ['Not here.', h('br'), 'Not like this.']),
        h('p', '', l[(Math.random() * l.length) | 0]),
        btn('Rise again', () => this.start(() => G.ch.retry()), 'big'),
        btn('Load', () => this.saves('load')),
        btn('Quit to title', () => bus.emit('quit')),
      ]),
      () => {},
    );
  }
  ending() {
    const n = G.ch.n;
    const over = closed(
      n,
      [endOne, endTwo, endThree, endFour, endFive, endSix, endSeven, endEight, endNine, endTen, endEleven][n - 1](),
    );
    const s = G.stats,
      F = G.ch.flags,
      m = Math.floor(s.time / 60);
    const row = (a: string, b: string) => [h('dt', '', a), h('dd', '', b)];
    const C: { n: string; t: string; did: string; next: string; true: string; go?: [string, () => any] } = [
      {
        n: 'One',
        t: 'The Breaking',
        did:
          F.moses === 'ahead'
            ? 'You raised the gate alone, and nobody looked toward the crib.'
            : 'Moses turned the crank. Dinah got the others through.',
        next: 'Isaiah\u2019s story goes on in Chapter Two: Blood in the Bayou. He keeps what he is carrying.',
        true: 'Sarah, Samuel and Providence are invented. Families sold apart were not. The record is in the journal.',
        go: ['Continue to Chapter Two', () => chapterTwo()] as [string, () => any],
      },
      {
        n: 'Two',
        t: 'Blood in the Bayou',
        did: F.told
          ? 'You told Moses about the voice. He told you about Abigail.'
          : 'You kept the voice to yourself, and Moses knew it anyway.',
        next: 'The road goes on into Mississippi in Chapter Three: Follow the North Star. He keeps what he is carrying.',
        true: 'Esther, Nathaniel and Providence are invented. The people of the swamps, and what was done in the name of medicine, were not. The record is in the journal.',
        go: ['Continue to Chapter Three', () => chapterThree()] as [string, () => any],
      },
      {
        n: 'Three',
        t: 'Follow the North Star',
        did:
          F.caleb === 'beside'
            ? 'Caleb walked beside you, and the dogs never opened their mouths.'
            : 'Caleb walked in front, and nobody put a foot in his iron.',
        next: 'Nineteen people came over the hill. The road goes on to Ruth Bell\u2019s church in Chapter Four: Sanctuary. He keeps what he is carrying.',
        true: 'Hester, Caleb, Lettie and Gideon Crowe are invented. Men who hired out dogs, and the market at Natchez, were not. The record is in the journal.',
        go: ['Continue to Chapter Four', () => chapterFour()] as [string, () => any],
      },
      {
        n: 'Four',
        t: 'Sanctuary',
        did: F.told4
          ? 'You told Ruth what calls you. She wrote it down, and in the morning she knew what she was looking at.'
          : 'You kept it from Ruth, and she sat up all night not knowing what she was looking at.',
        next: 'Everybody got out. The road goes on to the river in Chapter Five: The Auction. He keeps what he is carrying.',
        true: 'Ruth Bell, the Tanner brothers and the freight company are invented. People who kept the count of the missing, and graves that were found empty, were not. The record is in the journal.',
        go: ['Continue to Chapter Five', () => chapterFive()] as [string, () => any],
      },
      {
        n: 'Five',
        t: 'The Auction',
        did: F.names5
          ? 'You stopped in a burning house to cut out eleven pages of names, and Ruth read every one of them.'
          : 'You burned all of it, names and numbers both, and nobody will ever hunt them with it.',
        next: 'Twenty-nine people went down the river, and Sarah with them. Samuel is still north. The road goes on into Tennessee in Chapter Six: The Congregation. He keeps what he is carrying.',
        true: 'Mercy Landing, Madame Beaumont and the Society are invented. The dealers\u2019 yards, the new suits, the insurance on people\u2019s lives and the notices families placed for each other afterward were not. The record is in the journal.',
        go: ['Continue to Chapter Six', () => chapterSix()] as [string, () => any],
      },
      {
        n: 'Six',
        t: 'The Congregation',
        did: F.abby
          ? 'You stood beside Moses while he told her the road.'
          : 'You kept the door, and let Moses tell her the road with nobody by.',
        next: 'Abigail Carter is under an oak that looks north. The road goes on to the Ohio River in Chapter Seven: The Crossing. He keeps what he is carrying.',
        true: 'Good Accord, Malachi Voss and Abigail Carter are invented. Sermons preached to keep people in bondage, laws against Black preachers, and the congregations that got up and walked out were not. The record is in the journal.',
        go: ['Continue to Chapter Seven', () => chapterSeven()] as [string, () => any],
      },
      {
        n: 'Seven',
        t: 'The Crossing',
        did: F.books7
          ? 'You sent Ruth\u2019s books over with the living. Nine hundred names are in Ohio tonight.'
          : 'You buried Ruth\u2019s books under the sycamore, and the ferry ran light.',
        next: 'Forty-one people are on the other side, and Sarah is one of them. Moses Carter is not. The road turns south, to Harrow Furnace, in Chapter Eight: The Foundry. He keeps what he is carrying.',
        true: 'Moses Carter, Kit Marrow, Harrow Furnace and the landing are invented. The people who rowed back across the Ohio by night, the houses that took them in, and the law that could still reach them on the other side were not. The record is in the journal.',
        go: ['Continue to Chapter Eight', () => chapterEight()] as [string, () => any],
      },
      {
        n: 'Eight',
        t: 'The Foundry',
        did: F.hands8
          ? F.burnt8
            ? 'You asked, and eighteen people stood up and worked the furnace against him. It cost Ambrose Tull the use of an arm.'
            : 'You asked, and eighteen people stood up and worked the furnace against him. Every one of them walked out.'
          : 'You sent eighteen people to the river, and ran the works against him alone. Every one of them got there.',
        next: 'The fire at Harrow is going out. Samuel is under the hill, and something is looking out of his eyes. The road goes down in Chapter Nine: The Last Master. He keeps what he is carrying.',
        true: 'Harrow Furnace, Ephraim Harrow and the people of the bunkhouse are invented. Enslaved men and women made a great part of the iron in the South, hired by the year from whoever claimed them, and some did buy a wife or a child with what they earned at night. The record is in the journal.',
        go: ['Continue to Chapter Nine', () => chapterNine()] as [string, () => any],
      },
      {
        n: 'Nine',
        t: 'The Last Master',
        did:
          (F.papers9 ? 'You kept the papers, for what a paper is good for. ' : 'You burned the papers he had signed. ') +
          ((F.freed9 || 0) === 1 ? 'One person got their name back.' : `${F.freed9 || 0} people got their names back.`),
        next: 'Colonel Ashcroft is an old man in the dark with nobody to call. Samuel has not let go. It is coming down around them in Chapter Ten: Unbound. He keeps what he is carrying.',
        true: 'The old workings, the round ward and the Colonel are invented. Enslaved people did work saltpeter under Kentucky, enslaved guides did find and map its caves, and free Black people did have to carry papers that anybody could demand. The record is in the journal.',
        go: ['Continue to Chapter Ten', () => chapterTen()] as [string, () => any],
      },
      {
        n: 'Ten',
        t: 'Unbound',
        did: F.mercy10
          ? 'You stayed with it until it went out. It went at eight.'
          : 'You ended it with one blow, as quick as you could make it.',
        next: 'All three of them are over the river, and the river is not the end of it. There is one more place on the road, and nobody in it is looking for them. He keeps what he is carrying.',
        true: 'The Root, the doctor and his rooms are invented. Enslaved women did most of the nursing there was, and were written down as knowing nothing. The law of 1850 did reach into Ohio, and did pay a commissioner twice as much to send somebody back. A great many people went on to Canada because of it. The record is in the journal.',
        go: ['Go on to the epilogue', () => epilogue()] as [string, () => any],
      },
      {
        n: 'Eleven',
        t: 'A Name of His Own',
        did: 'Isaiah Freeman, blacksmith. Sarah Freeman, nurse. Samuel Freeman, scholar.',
        next: 'That is the whole of the story of Northbound. Every place on the road is open to you, Daybreak included, and there are names in them still to be set down.',
        true: 'Daybreak is invented. The Elgin Settlement at Buxton, its school, its fifty-acre lots and its twelve hundred people were not, and nor was Mary Ann Shadd, or her newspaper, or the town of Chatham. The record is in the journal.',
      },
    ][n - 1];
    const el = h('div', 'page endp', [
      h('header', '', [
        h('h3', '', C.t),
        h('p', 'dimt', n === 11 ? 'The end of The Unbound: Northbound' : `Chapter ${C.n} is done`),
      ]),
      h('section', '', [
        h('p', 'now', C.did),
        h('div', 'cols', [
          h('dl', 'keys', [
            ...row('Time', `${m} min`),
            ...row('Put down', String(s.kills)),
            ...row('Times hunted', String(s.alerts)),
            ...row('Shots that told', s.shots ? Math.round((s.hits / s.shots) * 100) + '%' : 'none fired'),
            ...row('Deaths', String(s.deaths)),
            ...row(
              'Papers found',
              `${G.inv.s.docs.filter((d) => !d.startsWith('h:') && (DOCS[d]?.ch ?? 1) === G.ch.n).length} of ${Object.values(DOCS).filter((d) => (d.ch ?? 1) === G.ch.n).length}`,
            ),
          ]),
          h('div', '', [
            h('p', 'dimt', C.next + ''),
            h('p', 'dimt', C.true),
            C.go ? btn(C.go[0], () => this.start(C.go![1]), 'big') : null,
            btn(C.go ? 'Go back down the road' : 'Walk the whole road', () => this.road(over), C.go ? '' : 'big'),
            btn('Return to the title', () => bus.emit('quit')),
            btn('Journal', () => this.journal(2)),
          ]),
        ]),
      ]),
    ]);
    this.stack = [];
    this.push('end', el, () => {});
  }
  /** gamepad and keyboard focus for menus */
  nav(dt: number) {
    if (this.spinC && this.spinId) {
      this.spinT += dt;
      if (((this.spinT * 30) | 0) % 2 === 0) this.icons.shot(this.spinId, this.spinC, this.spinT * 0.8, 0.12);
    }
    if (!this.open) return;
    const H = G.input.hit;
    if (H.has('back') && this.open !== 'title') {
      this.back();
      return;
    }
    if (
      (this.open === 'satchel' && H.has('inventory')) ||
      (this.open === 'map' && H.has('map')) ||
      (this.open === 'journal' && H.has('journal'))
    ) {
      this.back();
      return;
    }
    if (this.open === 'pause' && H.has('pause')) return void this.back();
    // the shoulder buttons turn the tabs, and the right stick runs down a long page
    if (G.input.device === 'pad') {
      const t = Array.from(this.menu.querySelectorAll('button.tab')) as HTMLElement[],
        k = t.findIndex((b) => b.classList.contains('on')),
        w = H.has('melee') ? 1 : H.has('lure') ? -1 : 0;
      if (w && k >= 0) return void t[(k + w + t.length) % t.length].click();
      if (G.input.ly) {
        const s = ([this.menu, ...Array.from(this.menu.querySelectorAll('*'))] as HTMLElement[]).filter(
            (e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY),
          ),
          a = document.activeElement,
          b = s.filter((e) => e.contains(a)).pop() || s.sort((p, q) => q.clientHeight - p.clientHeight)[0];
        if (b) b.scrollTop += Math.sign(G.input.ly) * 900 * dt;
      }
    }
    const dir = H.has('up') ? [0, -1] : H.has('down') ? [0, 1] : H.has('left') ? [-1, 0] : H.has('right') ? [1, 0] : null;
    const cur = document.activeElement as HTMLElement;
    if (H.has('ok') && G.input.device === 'pad') {
      if (this.menu.contains(cur)) cur.click();
      else this.first(this.menu);
      return;
    }
    if (!dir) return;
    if (cur?.tagName === 'INPUT' && dir[0]) {
      const i = cur as HTMLInputElement;
      i.value = String(+i.value + dir[0] * +i.step);
      i.dispatchEvent(new Event('input'));
      return;
    }
    const all = Array.from(this.menu.querySelectorAll('button:not([disabled]),input,summary')) as HTMLElement[];
    if (!all.length) return;
    if (!all.includes(cur)) {
      all[0].focus();
      return;
    }
    const a = cur.getBoundingClientRect();
    let best: HTMLElement | null = null,
      bs = 1e9;
    for (const e of all) {
      if (e === cur) continue;
      const b = e.getBoundingClientRect();
      const dx = b.left + b.width / 2 - a.left - a.width / 2,
        dy = b.top + b.height / 2 - a.top - a.height / 2;
      const al = dx * dir[0] + dy * dir[1],
        ac = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]);
      if (al < 4) continue;
      const s = al + ac * 2.2;
      if (s < bs) {
        bs = s;
        best = e;
      }
    }
    best?.focus();
    best?.scrollIntoView({ block: 'nearest' });
  }
}
/** stretches of the story he cannot walk out of */
const BUSY = new Set<string>([
  'pro',
  'open',
  'fight',
  'forge',
  'gate',
  'gin',
  'boss',
  'end',
  'cross',
  'widow',
  'night',
  'hunt',
  'siege',
  'yoke',
  'house5',
  'cells',
  'mirrors',
  'unlock',
  'books',
  'wharf',
  'night6',
  'under',
  'chamber',
  'shepherd',
  'stand7',
  'moses7',
  'drowned',
  'pay8',
  'iron8',
  'boy8',
  'parlor9',
  'heart9',
  'room10',
  'house10',
  'hand10',
  'run10',
  'sign11',
  'table11',
]);
const later0 = (f: () => void) => setTimeout(f, 30);
declare const __VER__: string;
