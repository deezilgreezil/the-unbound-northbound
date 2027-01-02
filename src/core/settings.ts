import { bus } from './events';
export interface Settings {
  quality: 'auto' | 'low' | 'medium' | 'high' | 'ultra';
  brightness: number;
  fov: number;
  /** seen through his own eyes, or over his shoulder */
  first: boolean;
  sens: number;
  touchSens: number;
  /** up and down, as a share of left and right */
  sensY: number;
  /** the view comes round behind him by itself while he walks and nobody is turning it */
  follow: boolean;
  invertY: boolean;
  aimAssist: number;
  /** find the nearest of them, turn to him and hold there while he shoots or swings */
  autoAim: boolean;
  shake: number;
  subtitles: boolean;
  textSize: number;
  contrast: boolean;
  simpleNav: boolean;
  arrow: boolean;
  /** the mark over the next place: always there, faint, only for a moment when something changes, or never */
  way: 'always' | 'faint' | 'brief' | 'off';
  /** nothing on the screen that he could not see: no mark, no errand, no glints */
  immersive: boolean;
  difficulty: 'story' | 'standard' | 'harrowing';
  gore: boolean;
  master: number;
  music: number;
  sfx: number;
  ambience: number;
  vibration: boolean;
  holdAim: boolean;
  tapToSprint: boolean;
  touchScale: number;
  /** how solid the phone buttons are, and how big the rest of the picture's writing and bars */
  hudOpacity: number;
  hudScale: number;
  /** the thumb stick waits in one place instead of coming to the thumb */
  fixedStick: boolean;
  stickScale: number;
  /** quiet walking clears the screen */
  hudFade: boolean;
  /** the short lessons that come up as things first happen, and which have been learned */
  hints: boolean;
  leftHanded: boolean;
  binds: Record<string, string>;
  /** how often each phone button has been pressed, so its name can fade */
  known: Record<string, number>;
}
export const defaultBinds: Record<string, string> = {
  forward: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  sprint: 'ShiftLeft',
  crouch: 'KeyC',
  dodge: 'Space',
  interact: 'KeyE',
  reload: 'KeyR',
  melee: 'KeyF',
  heavy: 'KeyV',
  heal: 'KeyH',
  lantern: 'KeyL',
  lure: 'KeyG',
  sense: 'KeyZ',
  shoulder: 'KeyQ',
  view: 'KeyX',
  wheel: 'KeyB',
  inventory: 'Tab',
  journal: 'KeyJ',
  map: 'KeyM',
  slot1: 'Digit1',
  slot2: 'Digit2',
  slot3: 'Digit3',
  slot4: 'Digit4',
  slot5: 'Digit5',
  command: 'KeyT',
  lock: 'KeyN',
};
export const isTouch =
  typeof window !== 'undefined' &&
  (matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window || /[?&]touch/.test(location.search));
const def = (): Settings => ({
  quality: 'auto',
  brightness: 1,
  fov: 62,
  first: false,
  sens: 1,
  touchSens: 1,
  sensY: 1,
  follow: isTouch,
  invertY: false,
  aimAssist: isTouch ? 0.7 : 0.25,
  autoAim: isTouch,
  shake: 1,
  subtitles: true,
  textSize: 1,
  contrast: false,
  simpleNav: false,
  way: 'always',
  immersive: false,
  arrow: true,
  difficulty: 'standard',
  gore: true,
  master: 0.9,
  music: 0.7,
  sfx: 1,
  ambience: 0.8,
  vibration: true,
  holdAim: !isTouch,
  tapToSprint: true,
  touchScale: 1,
  hudOpacity: 1,
  hudScale: 1,
  fixedStick: false,
  stickScale: 1,
  hudFade: true,
  hints: true,
  leftHanded: false,
  binds: { ...defaultBinds },
  known: {},
});
const KEY = 'unbound.settings.v1';
export const settings: Settings = def();
try {
  const s = JSON.parse(localStorage.getItem(KEY) || 'null');
  // the old switch for the arrow said only yes or no
  if (s && s.way === undefined && s.arrow === false) s.way = 'off';
  if (s) Object.assign(settings, s, { binds: { ...defaultBinds, ...(s.binds || {}) } });
} catch {
  /* private mode */
}
export function saveSettings() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
  bus.emit('settings', settings);
}
export function resetSettings() {
  Object.assign(settings, def());
  saveSettings();
}
/** how each difficulty bends the numbers */
export const diff = () =>
  ({
    story: { taken: 0.5, enemyHp: 0.75, sense: 0.75, loot: 1.5, aggro: 0.8 },
    standard: { taken: 1, enemyHp: 1, sense: 1, loot: 1, aggro: 1 },
    harrowing: { taken: 1.45, enemyHp: 1.2, sense: 1.2, loot: 0.7, aggro: 1.2 },
  })[settings.difficulty];
