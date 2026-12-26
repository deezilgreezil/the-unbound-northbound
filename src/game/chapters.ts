import { G, clearLater } from './ctx';
import { bus } from '../core/events';
import * as save from '../core/save';
import { standOn } from '../world/lands';
import { loadWidow } from '../actors/widow';
import { Chapter, type SaveState } from './chapter1';
import { Chapter2 } from './chapter2';
import { Chapter3 } from './chapter3';
import { Chapter4 } from './chapter4';
import { Chapter5 } from './chapter5';
import { Chapter6 } from './chapter6';
import { Chapter7 } from './chapter7';
import { loadCastFive, loadCastFour, loadCastSeven, loadCastSix, loadCastThree } from '../actors/character';
/** Which chapter is being played, and the ground that belongs to it. */
let one: Chapter, two: Chapter2, three: Chapter3, four: Chapter4, five: Chapter5, six: Chapter6, seven: Chapter7;
export const makeChapters = () => {
  one = new Chapter();
  two = new Chapter2();
  three = new Chapter3();
  four = new Chapter4();
  five = new Chapter5();
  six = new Chapter6();
  seven = new Chapter7();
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
  if (G.ch === (four as any)) four.leave();
  if (G.ch === (five as any)) five.leave();
  if (G.ch === (six as any)) six.leave();
  if (G.ch === (seven as any)) seven.leave();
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
async function toFour() {
  await loadCastFour();
  quiet();
  standOn('chapel');
  G.ch = four as any;
}
async function toFive() {
  await loadCastFive();
  quiet();
  standOn('landing');
  G.ch = five as any;
}
async function toSix() {
  await loadCastSix();
  quiet();
  standOn('accord');
  G.ch = six as any;
}
async function toSeven() {
  await loadCastSeven();
  quiet();
  standOn('ohio');
  G.ch = seven as any;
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
/** Chapter Four, carrying whatever a finished Chapter Three left */
export async function chapterFour(from: SaveState | null = null) {
  const c3 = from ?? ((await save.get('ch3end')) as SaveState | null);
  await toFour();
  four.start(c3);
}
/** Chapter Five, carrying whatever a finished Chapter Four left */
export async function chapterFive(from: SaveState | null = null) {
  const c4 = from ?? ((await save.get('ch4end')) as SaveState | null);
  await toFive();
  five.start(c4);
}
/** Chapter Six, carrying whatever a finished Chapter Five left */
export async function chapterSix(from: SaveState | null = null) {
  const c5 = from ?? ((await save.get('ch5end')) as SaveState | null);
  await toSix();
  six.start(c5);
}
/** Chapter Seven, carrying whatever a finished Chapter Six left */
export async function chapterSeven(from: SaveState | null = null) {
  const c6 = from ?? ((await save.get('ch6end')) as SaveState | null);
  await toSeven();
  seven.start(c6);
}
export async function load(s: SaveState) {
  if (s.ch === 7) await toSeven();
  else if (s.ch === 6) await toSix();
  else if (s.ch === 5) await toFive();
  else if (s.ch === 4) await toFour();
  else if (s.ch === 3) await toThree();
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
/** and for Chapter Three */
export function endThree() {
  const s = three.snapshot();
  save.put('ch3end', s);
  bus.emit('saved', { slot: 'ch3end', ok: true });
  return s;
}
/** and for Chapter Four */
export function endFour() {
  const s = four.snapshot();
  save.put('ch4end', s);
  bus.emit('saved', { slot: 'ch4end', ok: true });
  return s;
}
/** and for Chapter Five */
export function endFive() {
  const s = five.snapshot();
  save.put('ch5end', s);
  bus.emit('saved', { slot: 'ch5end', ok: true });
  return s;
}
/** and for Chapter Six */
export function endSix() {
  const s = six.snapshot();
  save.put('ch6end', s);
  bus.emit('saved', { slot: 'ch6end', ok: true });
  return s;
}
/** and for Chapter Seven */
export function endSeven() {
  const s = seven.snapshot();
  save.put('ch7end', s);
  bus.emit('saved', { slot: 'ch7end', ok: true });
  return s;
}
