import { G, clearLater } from './ctx';
import { bus } from '../core/events';
import * as save from '../core/save';
import { standOn } from '../world/lands';
import { loadWidow } from '../actors/widow';
import { Chapter, type SaveState } from './chapter1';
import { Chapter2 } from './chapter2';
import { Chapter3 } from './chapter3';
import { loadCastThree } from '../actors/character';
/** Which chapter is being played, and the ground that belongs to it. */
let one: Chapter, two: Chapter2, three: Chapter3;
export const makeChapters = () => {
  one = new Chapter();
  two = new Chapter2();
  three = new Chapter3();
  G.ch = one;
};
const quiet = () => {
  clearLater();
  G.cine.gen = null;
  G.cam.cine = null;
  G.ch.wipe();
  G.use.clear();
  if (G.ch === (two as any)) two.leave();
  if (G.ch === (three as any)) three.leave();
};
/** back on Ashcroft land, with nobody on it */
export function toOne() {
  quiet();
  standOn('ashcroft');
  G.ch = one;
}
async function toTwo() {
  await loadWidow();
  quiet();
  standOn('bayou');
  G.ch = two as any;
}
async function toThree() {
  await loadCastThree();
  quiet();
  standOn('piney');
  G.ch = three as any;
}
export function newGame(skip = false) {
  toOne();
  return one.newGame(skip);
}
/** Chapter Two, carrying whatever a finished Chapter One left */
export async function chapterTwo(from: SaveState | null = null) {
  const c1 = from ?? ((await save.get('ch1end')) as SaveState | null);
  await toTwo();
  two.start(c1);
}
/** Chapter Three, carrying whatever a finished Chapter Two left */
export async function chapterThree(from: SaveState | null = null) {
  const c2 = from ?? ((await save.get('ch2end')) as SaveState | null);
  await toThree();
  three.start(c2);
}
export async function load(s: SaveState) {
  if (s.ch === 3) await toThree();
  else if (s.ch === 2) await toTwo();
  else toOne();
  G.ch.load(s);
}
/** Chapter One is over: remember what he walked out with */
export function endOne() {
  const s = one.snapshot();
  save.put('ch1end', s);
  bus.emit('saved', { slot: 'ch1end', ok: true });
  return s;
}
/** and the same for Chapter Two */
export function endTwo() {
  const s = two.snapshot();
  save.put('ch2end', s);
  bus.emit('saved', { slot: 'ch2end', ok: true });
  return s;
}
