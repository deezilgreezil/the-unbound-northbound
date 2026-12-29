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
import { Chapter8 } from './chapter8';
import { Chapter9 } from './chapter9';
import { Chapter10 } from './chapter10';
import { Chapter11 } from './chapter11';
import { Roam } from './roam';
import { place } from './places';
import { bare, freshRoad, LAST, opened, pack, road, unpack } from './road';
import { loadNames, loadCastEight, loadCastEleven, loadCastFive, loadCastFour, loadCastNine, loadCastSeven, loadCastSix, loadCastTen, loadCastThree } from '../actors/character';
/** Which chapter is being played, and the ground that belongs to it. */
let one: Chapter, two: Chapter2, three: Chapter3, four: Chapter4, five: Chapter5, six: Chapter6, seven: Chapter7, eight: Chapter8, nine: Chapter9, ten: Chapter10, eleven: Chapter11, roam: Roam;
export const makeChapters = () => {
  one = new Chapter();
  two = new Chapter2();
  three = new Chapter3();
  four = new Chapter4();
  five = new Chapter5();
  six = new Chapter6();
  seven = new Chapter7();
  eight = new Chapter8();
  nine = new Chapter9();
  ten = new Chapter10();
  eleven = new Chapter11();
  roam = new Roam(() => [one, two, three, four, five, six, seven, eight, nine, ten, eleven] as any);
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
  if (G.ch === (eight as any)) eight.leave();
  if (G.ch === (nine as any)) nine.leave();
  if (G.ch === (ten as any)) ten.leave();
  if (G.ch === (eleven as any)) eleven.leave();
  if (G.ch === (roam as any)) roam.leave();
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
async function toEight() {
  await loadCastEight();
  quiet();
  standOn('harrow');
  G.ch = eight as any;
}
async function toNine() {
  await loadCastNine();
  quiet();
  standOn('deep');
  G.ch = nine as any;
}
async function toTen() {
  await loadCastTen();
  quiet();
  standOn('below');
  G.ch = ten as any;
}
async function toEleven() {
  await loadCastEleven();
  quiet();
  standOn('daybreak');
  G.ch = eleven as any;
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
/** Chapter Eight, carrying whatever a finished Chapter Seven left */
export async function chapterEight(from: SaveState | null = null) {
  const c7 = from ?? ((await save.get('ch7end')) as SaveState | null);
  await toEight();
  eight.start(c7);
}
/** Chapter Nine, carrying whatever a finished Chapter Eight left */
export async function chapterNine(from: SaveState | null = null) {
  const c8 = from ?? ((await save.get('ch8end')) as SaveState | null);
  await toNine();
  nine.start(c8);
}
/** Chapter Ten, carrying whatever a finished Chapter Nine left */
export async function chapterTen(from: SaveState | null = null) {
  const c9 = from ?? ((await save.get('ch9end')) as SaveState | null);
  await toTen();
  ten.start(c9);
}
/** the epilogue, with whatever he brought over the river */
export async function epilogue(from: SaveState | null = null) {
  const c10 = from ?? ((await save.get('ch10end')) as SaveState | null);
  await toEleven();
  eleven.start(c10);
}
export async function load(s: SaveState) {
  await unpack(s);
  if (s.over) return onward(s);
  if (s.roam) {
    await ground(s.ch!);
    return roam.load(s);
  }
  return story(s);
}
/** put him back in the story exactly where it was */
async function story(s: SaveState) {
  if (s.ch === 11) await toEleven();
  else if (s.ch === 10) await toTen();
  else if (s.ch === 9) await toNine();
  else if (s.ch === 8) await toEight();
  else if (s.ch === 7) await toSeven();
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
/** and for Chapter Eight */
export function endEight() {
  const s = eight.snapshot();
  save.put('ch8end', s);
  bus.emit('saved', { slot: 'ch8end', ok: true });
  return s;
}
/** and for Chapter Nine */
export function endNine() {
  const s = nine.snapshot();
  save.put('ch9end', s);
  bus.emit('saved', { slot: 'ch9end', ok: true });
  return s;
}
/** and for Chapter Ten */
export function endTen() {
  const s = ten.snapshot();
  save.put('ch10end', s);
  bus.emit('saved', { slot: 'ch10end', ok: true });
  return s;
}
/** and for the epilogue, which is the end of it */
export function endEleven() {
  const s = eleven.snapshot();
  save.put('ch11end', s);
  bus.emit('saved', { slot: 'ch11end', ok: true });
  return s;
}

// ---- the road back
/** the ground of a place already finished, with only the people still in it */
async function ground(n: number) {
  const q = place(n);
  await loadNames([...new Set([...q.folk.filter((f) => road.done >= f.from).map((f) => f.cast as string), ...(q.foes.some((f) => f.k === 'e') && road.done >= 7 ? ['enforcer'] : [])])]);
  quiet();
  standOn(q.land);
  G.ch = roam as any;
}
/** go back to a place. The story waits where it is */
export async function travel(n: number, side: 'south' | 'north' = 'south', from: SaveState | null = null) {
  if (n > road.done) return;
  if (from) {
    road.story = bare(from);
    G.inv.load(from.inv);
    G.player.hp = Math.max(45, from.p.hp);
    G.stats = { ...G.stats, ...from.stats };
  } else if (G.ch !== (roam as any)) road.story = bare(G.ch.snapshot());
  await ground(n);
  roam.arrive(n, side);
}
export const roaming = () => G.ch === (roam as any);
/** back to the story, with whatever he picked up on the way */
export async function resume() {
  const s = road.story;
  if (!s) return;
  if (G.ch === (roam as any)) {
    roam.keep();
    s.inv = structuredClone(G.inv.s);
    s.p.hp = Math.max(s.p.hp, G.player.hp);
  }
  if (s.over) return onward(s);
  road.story = null;
  await story(s);
  G.ch.checkpoint();
}
/** from the end of a chapter: the next one, or, when there is none yet, the open road */
async function onward(s: SaveState) {
  const n = s.ch || 1;
  if (n >= LAST) return travel(LAST, 'south', { ...s, over: 1 });
  road.story = null;
  return [chapterTwo, chapterThree, chapterFour, chapterFive, chapterSix, chapterSeven, chapterEight, chapterNine, chapterTen, epilogue][n - 1](s);
}
/** a chapter is done: open its ground, and leave the checkpoint standing at the end of it */
export function closed(n: number, s: SaveState) {
  opened(n, s);
  const o: SaveState = { ...bare(s), ch: n, over: 1, road: pack() };
  save.put('auto', o);
  return o;
}
/** start again from a chapter, with the ones before it behind him */
export const begin = async (n: number) => freshRoad(n - 1);
