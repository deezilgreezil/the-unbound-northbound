import type * as T from 'three';
import type { Stage } from '../render/stage';
import type { World } from '../world/world';
import type { Input } from '../input/input';
import type { TouchLayer } from '../input/touch';
import type { Player } from '../actors/player';
import type { Enemy } from '../actors/enemy';
import type { Pursuit } from './pursuit';
import type { Inventory } from './inventory';
import type { Ui } from '../ui/ui';
import type { Chapter } from './chapter1';
import type { CineRunner } from './cinematic';
import type { Interacts } from './interact';
import type { CameraRig } from '../actors/camera';
import type { Warden } from '../actors/warden';
import type { Sense } from './sense';
import type { Npc } from '../actors/npc';
/** One shared context. Systems talk through this and the event bus rather than importing each other. */
export interface Ctx {
  stage: Stage;
  world: World;
  input: Input;
  touch: TouchLayer;
  wheel: import('../ui/wheel').Wheel;
  player: Player;
  cam: CameraRig;
  enemies: Enemy[];
  boss: Warden | null;
  npcs: Npc[];
  pursuit: Pursuit;
  inv: Inventory;
  ui: Ui;
  ch: Chapter;
  cine: CineRunner;
  use: Interacts;
  sense: Sense;
  stones: import('./stones').Stones;
  air: import('../render/air').Air;
  scene: T.Scene;
  mode: 'boot' | 'title' | 'play' | 'cine' | 'pause' | 'dead' | 'end';
  time: number;
  dt: number;
  slow: number;
  slowT: number;
  hitstop: number;
  /** eases the boss a little after each death to it, never below half */
  mercy: number;
  debug: boolean;
  stats: {
    kills: number;
    spared: number;
    shots: number;
    hits: number;
    heads: number;
    damage: number;
    alerts: number;
    time: number;
    deaths: number;
  };
}
export const G = {} as Ctx;
export const newStats = () => ({ kills: 0, spared: 0, shots: 0, hits: 0, heads: 0, damage: 0, alerts: 0, time: 0, deaths: 0 });
/** game-time scheduler with setTimeout's shape: pauses with the game, clears on reload */
let q: { t: number; f: () => void }[] = [];
export const later = (f: () => void, ms: number) => {
  q.push({ t: G.time + ms / 1000, f });
};
export const runLater = () => {
  if (!q.length) return;
  const now = G.time,
    due = q.filter((e) => e.t <= now);
  if (due.length) {
    q = q.filter((e) => e.t > now);
    due.forEach((e) => e.f());
  }
};
export const clearLater = () => {
  q = [];
};
