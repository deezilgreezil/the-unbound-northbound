/** What each blow is: when it lands, when the next may follow, and what it does to whoever is under it. Times are in seconds at rate 1. */
export type React = 'left' | 'right' | 'gut' | 'up' | 'drive' | 'down' | 'head';
export interface Move {
  id: string;
  clip: string;
  rate: number;
  /** when it lands; `to` keeps the blow live for a sweep */
  hit: number;
  to?: number;
  /** earliest moment the next blow, or a step away, may take over */
  chain: number;
  dmg: number;
  heavy?: boolean;
  react: React;
  reach: number;
  arc: number;
  /** forward speed while winding up, and how close it tries to get */
  step: number;
  stag: number;
  stop: number;
  shake: number;
  punch: number;
  stam: number;
  spin?: boolean;
  quake?: number;
  hold?: number;
  whoosh: number;
  lift?: number;
}
const m = (id: string, clip: string, o: Partial<Move>): Move => ({
  id,
  clip,
  rate: 1,
  hit: 0.34,
  chain: 0.46,
  dmg: 1,
  react: 'left',
  reach: 0,
  arc: 0.95,
  step: 4.2,
  stag: 1,
  stop: 0.06,
  shake: 0.26,
  punch: 0.35,
  stam: 4,
  whoosh: 0.12,
  ...o,
});
export const MOVES: Record<string, Move> = Object.fromEntries(
  [
    m('one', 'hammer1', { rate: 1.14, react: 'right' }),
    m('two', 'hammer2', { rate: 1.14, hit: 0.31, chain: 0.43, react: 'left' }),
    m('three', 'hammer3', { rate: 1.08, hit: 0.42, chain: 0.66, dmg: 1.55, react: 'drive', stag: 1.7, step: 5, stop: 0.11, shake: 0.45, punch: 0.8, stam: 9, arc: 1.15, reach: 0.15 }),
    m('smash', 'heavy', { hit: 0.66, chain: 0.92, dmg: 1, heavy: true, react: 'down', stag: 2.6, step: 4.6, stop: 0.13, shake: 0.6, punch: 1.1, stam: 18, arc: 0.75, reach: 0.2, quake: 1.7, hold: 0.5, whoosh: 0.16 }),
    m('rise', 'rise', { rate: 1.06, hit: 0.38, chain: 0.56, dmg: 0.62, heavy: true, react: 'up', stag: 1.4, step: 4.6, stop: 0.1, shake: 0.42, punch: 0.8, stam: 13, arc: 0.8, reach: 0.1, lift: 5.4 }),
    m('cleave', 'cleave', { rate: 1.04, hit: 0.42, to: 0.72, chain: 0.9, dmg: 0.78, heavy: true, react: 'drive', stag: 1.6, step: 2, stop: 0.09, shake: 0.4, punch: 0.7, stam: 20, arc: 3.2, reach: 0.35, spin: true }),
    m('rush', 'rush', { hit: 0.34, chain: 0.5, dmg: 0.95, react: 'gut', stag: 1.5, step: 11, stop: 0.09, shake: 0.4, punch: 0.9, stam: 14, reach: 0.25 }),
    m('answer', 'answer', { hit: 0.24, chain: 0.44, dmg: 1.5, heavy: true, react: 'head', stag: 3.4, step: 7, stop: 0.15, shake: 0.55, punch: 1.2, stam: 0, arc: 1.2, reach: 0.25, whoosh: 0.08 }),
    m('spike', 'heavy', { rate: 1.55, hit: 0.66, chain: 0.9, dmg: 0.95, heavy: true, react: 'down', stag: 3, step: 6, stop: 0.16, shake: 0.75, punch: 1.3, stam: 14, arc: 1.3, reach: 0.5, quake: 1.9 }),
    m('stamp', 'stamp', { rate: 1.15, hit: 0.42, chain: 0.62, dmg: 1.5, heavy: true, react: 'down', stag: 0, step: 3, stop: 0.1, shake: 0.45, punch: 0.7, stam: 8, arc: 1.6, reach: -0.2 }),
  ].map((x) => [x.id, x]),
);
/** pushed past his strength he can still swing, but slowly and with less behind it */
export const winded = (stam: number) => stam < 6;
export const PARRY = { story: 0.32, standard: 0.22, harrowing: 0.16 } as const;
export const COUNTER = 1.05;
export const SLIP = 0.2;
/** least time between two enemy blows landing, so each one can be answered */
export const GAP = 0.44;
export interface Choice {
  heavy: boolean;
  /** blows already landed in this chain */
  n: number;
  counter: boolean;
  air: boolean;
  downed: boolean;
  far: boolean;
  stam: number;
  light: boolean;
}
/** what a press means right now */
export function pickMove(c: Choice): string {
  if (c.counter) return c.heavy ? 'rise' : 'answer';
  if (c.air) return c.heavy ? 'spike' : 'three';
  if (c.downed) return 'stamp';
  if (c.light) return c.heavy ? 'smash' : c.n % 2 ? 'two' : 'one';
  if (c.heavy) return c.n >= 2 ? 'cleave' : c.n === 1 ? 'rise' : 'smash';
  if (c.far && c.n === 0 && c.stam > 16) return 'rush';
  return ['one', 'two', 'three'][c.n % 3];
}
/** the word a touch button carries, so a thumb knows what it is about to do */
export function heavyWord(c: Choice & { finish: boolean }) {
  if (c.finish) return 'Finish';
  return { smash: 'Heavy', rise: 'Launch', cleave: 'Sweep', spike: 'Slam', stamp: 'Stamp', answer: 'Answer' }[pickMove({ ...c, heavy: true })] || 'Heavy';
}
