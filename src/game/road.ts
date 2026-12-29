import * as save from '../core/save';
import type { SaveState } from './chapter1';
/** What the road remembers. Chapters end; the places they happened in do not. */
export interface LandState {
  flags: Record<string, any>;
  taken: string[];
  /** how often he has come back */
  visits: number;
}
export interface RoadState {
  /** the last chapter he has come through */
  done: number;
  lands: Record<number, LandState>;
  /** names he has set down */
  names: string[];
  /** where the story was when he turned round */
  story: SaveState | null;
}
export const LAST = 11;
export const road: RoadState = { done: 0, lands: {}, names: [], story: null };
const slot = (n: number) => `ch${n}end`;
const land = (s: any): LandState => ({ flags: structuredClone(s?.flags || {}), taken: [...(s?.taken || [])], visits: 0 });
/** nothing behind him but what the chapters before this one left, if they were played */
export async function freshRoad(done: number) {
  road.done = done;
  road.lands = {};
  road.names = [];
  road.story = null;
  for (let n = 1; n <= done; n++) road.lands[n] = land(await save.get(slot(n)));
}
/** a chapter is over, and its ground is open from now on */
export function opened(n: number, s: SaveState) {
  road.done = Math.max(road.done, n);
  const v = road.lands[n];
  road.lands[n] = { ...land(s), visits: v?.visits || 0 };
  // what he set down there on an earlier walk stays set down
  if (v) for (const k in v.flags) if (k.startsWith('rv_')) road.lands[n].flags[k] = v.flags[k];
}
/** a story save without a road folded up inside it */
export const bare = (s: SaveState): SaveState => {
  const c = structuredClone(s) as SaveState;
  delete c.road;
  return c;
};
/** the road as it goes into a save */
export const pack = (): RoadState | undefined => (road.done ? structuredClone(road) : undefined);
/** take the road out of a save; one made before there was a road gets the ground it has already covered */
export async function unpack(s: SaveState) {
  if (s.road) return void Object.assign(road, structuredClone(s.road));
  await freshRoad((s.ch || 1) - 1);
  if (s.over) opened(s.ch || 1, s);
}
export const doneIn = (s: SaveState | null) => (s ? (s.road?.done ?? (s.ch || 1) - (s.over ? 0 : 1)) : 0);
/** the newest thing there is to go on from, a finished chapter included */
export async function latest(): Promise<SaveState | null> {
  const all = Object.values(await save.list()).filter(Boolean) as SaveState[];
  for (let n = 1; n <= LAST; n++) {
    const e = (await save.get(slot(n))) as SaveState | null;
    if (e) all.push({ ...e, ch: n, over: 1 });
  }
  // on a tie the checkpoint knows more than the chapter's own page
  return all.sort((a, b) => b.when - a.when || (b.road ? 1 : 0) - (a.road ? 1 : 0))[0] || null;
}
