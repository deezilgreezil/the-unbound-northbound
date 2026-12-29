import { G } from '../game/ctx';
import { PATHS, CREEK, DITCH } from '../world/terrain';
import { BAYOU_PATHS } from '../world/bayou';
import { BRANCH, PINEY_PATHS } from '../world/piney';
import { BRANCH4, CELLAR, CHAPEL_PATHS, HOUSE, SHED, WELL, YARD } from '../world/chapel';
import { HALL, LANDING_PATHS, LONG, PEN, SMITHY } from '../world/landing';
import { BARN, FERRY7, FLATS, OHIO_PATHS, SLIP, STORE } from '../world/ohio';
import { FORKS9, HEADINGS, HEART9, PARLOR9, TRUNK9, WARD } from '../world/deep';
import { BUNK, CAST, CELL8, COOK, COUNT, HARROW_PATHS, HELVE, SPOUT, STACK } from '../world/harrow';
import { ACCORD_PATHS, CHURCH, GUEST, SHED as SHED6, UNDER } from '../world/accord';
import { GLASS, PIT, STAGE10, VAULT, WORK } from '../world/below';
import { CREEK11, DAY_PATHS, MILL11, SCHOOL11, SHOP11 } from '../world/daybreak';
import { Rng } from '../core/math';
import { settings } from '../core/settings';
const ONE = [
  { n: 'Ashcroft Plantation', z0: 126, z1: 24 },
  { n: 'The cotton and the wood', z0: 32, z1: -112 },
  { n: 'The gin and the water', z0: -104, z1: -206 },
];
const TWO = [
  { n: 'The wet wood', z0: 124, z1: 22 },
  { n: 'The settlement and the ferry', z0: 34, z1: -62 },
  { n: 'The channel', z0: -40, z1: -146 },
];
const THREE = [
  { n: 'The hungry road', z0: 124, z1: 52 },
  { n: 'The sunken roads and the lodge', z0: 70, z1: -48 },
  { n: 'Crowe\u2019s ground', z0: -30, z1: -166 },
];
const FOUR = [
  { n: 'The corn lane', z0: 90, z1: 14 },
  { n: 'Ruth Bell\u2019s meeting house', z0: 34, z1: -36 },
  { n: 'The creek', z0: -22, z1: -64 },
];
const FIVE = [
  { n: 'The road down', z0: 92, z1: 26 },
  { n: 'Mercy Landing', z0: 44, z1: -24 },
  { n: 'The long room and the water', z0: -6, z1: -68 },
];
const SIX = [
  { n: 'The ridge', z0: 90, z1: 26 },
  { n: 'Good Accord', z0: 34, z1: -46 },
  { n: 'Under the church', z0: -104, z1: -174 },
];
const SEVEN = [
  { n: 'The hill', z0: 98, z1: 34 },
  { n: 'The landing', z0: 40, z1: -24 },
  { n: 'The river', z0: -8, z1: -136 },
];
const EIGHT = [
  { n: 'The hill above', z0: -36, z1: -102 },
  { n: 'The works', z0: 26, z1: -40 },
  { n: 'Under the hill', z0: 104, z1: 62 },
];
const NINE = [
  { n: 'The old workings', z0: 124, z1: 38 },
  { n: 'The round room', z0: 44, z1: -24 },
  { n: 'The root of it', z0: -18, z1: -92 },
];
const TEN = [
  { n: 'The doctor\u2019s rooms', z0: 122, z1: 52 },
  { n: 'The wheel house and the vault', z0: 58, z1: -20 },
  { n: 'The bank', z0: -10, z1: -62 },
];
const ELEVEN = [
  { n: 'The school', z0: -14, z1: -62 },
  { n: 'The road', z0: 26, z1: -26 },
  { n: 'The mill', z0: 60, z1: 14 },
];
const sheets = () =>
  G.ch.n === 11
    ? ELEVEN
    : G.ch.n === 10
    ? TEN
    : G.ch.n === 9
    ? NINE
    : G.ch.n === 8
    ? EIGHT
    : G.ch.n === 7
    ? SEVEN
    : G.ch.n === 6
      ? SIX
      : G.ch.n === 5
        ? FIVE
        : G.ch.n === 4
          ? FOUR
          : G.ch.n === 3
            ? THREE
            : G.ch.n === 2
              ? TWO
              : ONE;
export const sheetNames = () =>
  G.ch.n === 11
    ? ['The school', 'The road', 'The mill']
    : G.ch.n === 10
    ? ['The doctor\u2019s rooms', 'The wheel and the vault', 'The bank']
    : G.ch.n === 9
    ? ['The old workings', 'The round room', 'The root of it']
    : G.ch.n === 8
    ? ['The hill above', 'The works', 'Under the hill']
    : G.ch.n === 7
    ? ['The hill', 'The landing', 'The river']
    : G.ch.n === 6
      ? ['The ridge', 'The settlement', 'Under the church']
      : G.ch.n === 5
        ? ['The road down', 'The street', 'The water']
        : G.ch.n === 4
          ? ['The lane', 'The church', 'The creek']
          : G.ch.n === 3
            ? ['The hungry road', 'The sunken roads', 'Crowe\u2019s ground']
            : G.ch.n === 2
              ? ['The wet wood', 'The settlement', 'The channel']
              : ['The plantation', 'Cotton and wood', 'Barn and water'];
/** Isaiah's own map: drawn from memory and corrected as he finds things. It never shows a dot unless simplified navigation is on. */
export function sheetNow() {
  const z = G.player.pos.z;
  if (G.ch.n === 11) return z < -20 ? 0 : z < 20 ? 1 : 2;
  if (G.ch.n === 10) return z > 55 ? 0 : z > -14 ? 1 : 2;
  if (G.ch.n === 9) return z > 41 ? 0 : z > -20 ? 1 : 2;
  if (G.ch.n === 8) return z > 60 ? 2 : z > -38 ? 1 : 0;
  if (G.ch.n === 7) return z > 38 ? 0 : z > -22 ? 1 : 2;
  if (G.ch.n === 6) return z > 30 ? 0 : z > -80 ? 1 : 2;
  if (G.ch.n === 5) return z > 34 ? 0 : z > -20 ? 1 : 2;
  if (G.ch.n === 4) return z > 27 ? 0 : z > -30 ? 1 : 2;
  if (G.ch.n === 3) return z > 62 ? 0 : z > -42 ? 1 : 2;
  if (G.ch.n === 2) return z > 28 ? 0 : z > -52 ? 1 : 2;
  return z > 28 ? 0 : z > -108 ? 1 : 2;
}
export function drawMap(c: HTMLCanvasElement, k: number) {
  const s = sheets()[k],
    dpr = Math.min(2, devicePixelRatio || 1);
  const W = c.clientWidth || 600,
    H = c.clientHeight || 400;
  c.width = W * dpr;
  c.height = H * dpr;
  const g = c.getContext('2d')!;
  g.scale(dpr, dpr);
  const span = (s.z0 - s.z1) * 1.1,
    sc = Math.min(H / span, W / 104);
  const X = (x: number) => W / 2 + x * sc,
    Y = (z: number) => H / 2 + (z - (s.z0 + s.z1) / 2) * sc;
  const r = new Rng(k + 3);
  const ink = '#2b2018';
  g.lineCap = 'round';
  g.strokeStyle = ink;
  g.fillStyle = ink;
  const line = (p: number[][], w: number, dash: number[] = [], a = 0.8) => {
    g.globalAlpha = a;
    g.lineWidth = w;
    g.setLineDash(dash);
    g.beginPath();
    p.forEach(([x, z], i) => {
      const px = X(x) + r.range(-1, 1),
        py = Y(z) + r.range(-1, 1);
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    });
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
  };
  const box = (x: number, z: number, w: number, h: number) => {
    line(
      [
        [x - w, z - h],
        [x + w, z - h],
        [x + w, z + h],
        [x - w, z + h],
        [x - w, z - h],
      ],
      1.6,
    );
    line(
      [
        [x - w, z],
        [x + w, z],
      ],
      0.7,
      [],
      0.5,
    );
  };
  const fs = Math.max(11, Math.min(15, W / 44));
  const text = (t: string, x: number, z: number, o = 0.95, it = false) => {
    g.globalAlpha = o;
    g.font = `${it ? 'italic ' : ''}${fs}px "IM Fell English", serif`;
    g.textAlign = 'center';
    g.fillText(t, X(x), Y(z));
    g.globalAlpha = 1;
  };
  const tree = (x: number, z: number) => {
    const px = X(x),
      py = Y(z),
      q = 3 + r.next() * 3;
    g.globalAlpha = 0.45;
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(px, py + q);
    g.lineTo(px, py);
    g.arc(px, py - q * 0.6, q * 0.8, 1.6, 7.6);
    g.stroke();
    g.globalAlpha = 1;
  };
  /** the second chapter's country: mostly water, and what stands in it */
  const pines = () => {
    const F = G.ch.flags,
      st = G.ch.idx(),
      at = (q: string) => st >= G.ch.idx(q as any);
    const P = PINEY_PATHS,
      show = (id: string, v: boolean, a = 0.7) => v && line(P[id], id[0] === 'n' || id === 'hungry' ? 2.2 : 1.4, [6, 5], a);
    show('hungry', true);
    show('n1', at('stars'));
    show('n2', !!F.t_tree || at('lodge'));
    show('n3', !!F.t_water || at('lodge'));
    // the roads he tried and knows better about
    for (const id of ['w1', 'e1', 'w2', 'w3', 'e3']) show(id, !!F['t_no_' + id], 0.35);
    show('sneak', at('camp'));
    show('over', at('camp'));
    show('run', !!(F.pen_girl && F.pen_men));
    for (let i = 0; i < 150; i++) {
      const x = r.range(-46, 46),
        z = r.range(s.z1, s.z0);
      let d = 99;
      for (const id in P) for (const [a, b] of P[id]) d = Math.min(d, Math.hypot(a - x, b - z));
      if (d > 7 && Math.hypot(x, z + 34) > 11 && Math.hypot(x - 14, z + 86) > 14 && Math.hypot(x, z + 124) > 17) tree(x, z);
    }
    if (k === 0) {
      text('we laid up here', 4, 118, 0.7, true);
      text(F.persimmon ? 'persimmon, picked' : 'persimmon', -18, 101);
      text(F.rabbit ? 'snare, set again' : 'snares', 20, 97);
      if (at('stars')) text('three roads', 14, 63);
    }
    if (k === 1) {
      if (F.t_tree || at('lodge')) text('the opened pine', 17, 39, 0.8, true);
      if (F.t_water || at('lodge')) {
        line(BRANCH, 1.4);
        text('branch', -10, 4, 0.7, true);
      }
      if (F.t_no_w1) text('a blind. He watches here', -30, 44, 0.7);
      if (at('lodge')) {
        box(0, -34, 5.4, 3.8);
        text('her house. Not to be written down', 0, -44, 0.7, true);
      }
    }
    if (k === 2) {
      if (at('camp')) {
        text('stump', -22, -52, 0.7, true);
        box(14, -86, 9, 7);
        text(F.pen_girl && F.pen_men ? 'the pens, empty' : 'Crowe. Lettie is here', 15, -97);
      }
      if (at('hunt')) {
        for (const g of R.gongs) box(g.x, g.z, 0.8, 0.8);
        text('his iron', 0, -141);
      }
      if (at('camp')) text('Tennessee, Moses says', 0, -160, 0.8, true);
    }
  };
  const bayou = () => {
    const F = G.ch.flags;
    for (const id in BAYOU_PATHS)
      if (id !== 'slip' || F.t_smoke2)
        line(BAYOU_PATHS[id], id === 'walk' ? 2.6 : 1.5, id === 'walk' ? [2, 3] : id === 'slip' ? [1, 5] : [6, 5], 0.7);
    for (let i = 0; i < 110; i++) {
      const x = r.range(-46, 46),
        z = r.range(s.z1, s.z0);
      if (z < 18 && z > -110 && Math.abs(x) < 24) continue;
      i % 3
        ? tree(x, z)
        : line(
            [
              [x, z],
              [x + 3, z],
            ],
            0.7,
            [],
            0.35,
          );
    }
    if (k === 0) {
      text('where we came in', 3, 118, 0.7, true);
      if (F.t_smoke2) text('catchers\u2019 fire', -24, 60);
      if (F.t_smoke2) text('deep to the knee', 27, 72, 0.7, true);
      text('plank walk', 13, 33, 0.9, true);
      if (F.voice) text('Sam?', 20, 31, 0.6, true);
    }
    if (k === 1) {
      box(1.5, -5, 2.1, 20.5);
      box(-12.6, 6.6, 2.6, 2);
      box(14.6, 11.2, 3, 2.2);
      box(12.6, -12.1, 2.6, 2.4);
      box(-10.6, -21, 2.4, 2);
      text('nets', -13, 12, 0.7, true);
      text(F.esther ? 'boat shed: a stove' : 'boat shed', 15, 16.5);
      text('last house: Nathaniel', -16, -26);
      if (G.ch.idx() >= G.ch.idx('wagon') || F.t_road) text(F.esther ? 'the wagon, empty' : 'a wagon', 34, -23);
      text('ferry landing', 11, -47, 0.9, true);
      if (F.esther && !(F.head0 && F.head1)) text('the Root has the cable', 13, -39, 0.8, true);
    }
    if (k === 2) {
      line(
        [
          [-4, -46],
          [-4, -113],
        ],
        1.2,
      );
      text('ferry landing', 12, -47, 0.8, true);
      text('no bottom', 14, -80, 0.8, true);
      text('the far bank', 2, -134);
    }
  };
  const chapel = () => {
    const F = G.ch.flags;
    for (const id in CHAPEL_PATHS) line(CHAPEL_PATHS[id], id === 'lane' ? 2.2 : 1.4, [6, 5], 0.7);
    line(BRANCH4, 1.6);
    line(
      BRANCH4.map(([x, z]) => [x, z - 2.4]),
      1,
      [],
      0.6,
    );
    for (let i = 0; i < 22; i++)
      line(
        [
          [-40 + i * 3.7, 78],
          [-40 + i * 3.7, 28],
        ],
        0.5,
        [1, 4],
        Math.abs(-40 + i * 3.7) < 4 ? 0 : 0.4,
      );
    text('corn, cut', -22, 54, 0.9, true);
    box(0, 0, 4.4, 7);
    text('meeting house', 0, -10);
    box(SHED.x, SHED.z, 3, 2.7);
    text('forge', SHED.x, SHED.z + 6);
    box(HOUSE.x, HOUSE.z, 2.6, 3);
    text('Ruth', HOUSE.x, HOUSE.z - 6);
    text('well', WELL.x, WELL.z + 3, 0.7, true);
    text('the boards', YARD.x, YARD.z - 7, 0.8, true);
    text('garden', 21, 1, 0.7, true);
    if (F.lk_bills || G.ch.idx() >= G.ch.idx('ledgers' as any)) {
      box(CELLAR.x, CELLAR.z, CELLAR.hx, CELLAR.hz);
      text('under the bank', CELLAR.x, CELLAR.z + 7);
    }
    if (G.ch.idx() >= G.ch.idx('ready' as any)) text('the ford', -33, -40);
    for (let i = 0; i < 40; i++) tree(r.sign() * r.range(4, 46), r.range(-70, -56));
  };
  const landing = () => {
    for (const id in LANDING_PATHS) line(LANDING_PATHS[id], id === 'road' ? 2.2 : 1.4, [6, 5], 0.7);
    for (const z of [-54, -57, -61])
      line(
        [
          [-44, z],
          [-20, z - 1],
          [0, z],
          [22, z + 1],
          [44, z],
        ],
        z === -54 ? 1.6 : 0.9,
        [],
        0.7,
      );
    box(HALL.x, HALL.z, HALL.hx, HALL.hz);
    text('the big house', HALL.x, HALL.z + 1);
    box(SMITHY.x, SMITHY.z, 3.2, 3);
    text('smithy', SMITHY.x, SMITHY.z + 6);
    box(PEN.x, PEN.z, 6.2, 5.4);
    text('traders\u2019 yard', PEN.x, PEN.z - 8, 0.8, true);
    for (const [x, z, a] of [
      [-14.2, 37.5, 'clothing'],
      [14.2, 36.5, 'assurance'],
      [14.4, 23.5, 'rooms'],
    ] as [number, number, string][]) {
      box(x, z, 3.2, 3.6);
      text(a, x, z + 6, 0.7, true);
    }
    if (G.ch.flags.pike) text('side door', -17, -18, 0.8, true);
    if (G.ch.idx() >= G.ch.idx('house5' as any)) {
      box(LONG.x, LONG.z, LONG.hx, LONG.hz);
      text('the long room', LONG.x, LONG.z);
    }
    text('wharf', 2, -51, 0.8, true);
    text('the river. It runs north', 8, -64, 0.9, true);
    for (let i = 0; i < 40; i++) tree(r.sign() * r.range(28, 46), r.range(-46, 90));
  };
  const accord = () => {
    for (const id in ACCORD_PATHS) line(ACCORD_PATHS[id], id === 'down' ? 2.2 : 1.4, [6, 5], 0.7);
    box(CHURCH.x, CHURCH.z, CHURCH.hx, CHURCH.hz);
    text('the church', CHURCH.x, CHURCH.z + 1);
    for (const z of [22, 10.5, -1, -12.5]) {
      box(-18.6, z, 2.3, 2.7);
      if (z > -12) box(18.6, z, 2.3, 2.7);
    }
    text('all the one house', -18.6, 28.5, 0.7, true);
    box(GUEST.x, GUEST.z, 2.3, 2.7);
    text('lent to us', GUEST.x, GUEST.z + 6, 0.8, true);
    box(-8.4, 17.5, 1, 4.7);
    text('one table', -6, 10.2, 0.7, true);
    text('the green', 0, -3, 0.9, true);
    if (G.ch.flags.t_shed) {
      box(SHED6.x, SHED6.z, 3, 3.4);
      text('freight', SHED6.x, SHED6.z + 6, 0.8, true);
    }
    if (G.ch.flags.l_graves) text('boards, no names', -18.6, -30, 0.8, true);
    text('the oak', -11.5, 66, 0.8, true);
    if (G.ch.idx() >= G.ch.idx('under' as any)) {
      box(0, -113.8, 4, 4.3);
      box(0, -125, 1.5, 7);
      box(0, -139, 7, 7);
      for (const z of [-134.6, -139, -143.4]) box(-9.2, z, 2.2, 1.9);
      text('the vault', 1, -138);
      if (G.ch.idx() >= G.ch.idx('chamber' as any)) {
        box(0, UNDER.heart.z + 1.9, 9, 9.5);
        text('where she was', 0, -158);
      }
    }
    for (let i = 0; i < 50; i++) tree(r.sign() * r.range(28, 46), r.range(-46, 90));
  };
  const works = () => {
    for (const id in HARROW_PATHS) line(HARROW_PATHS[id], id === 'ridge' ? 2.2 : 1.4, [6, 5], 0.7);
    line([[0, -43], [0, -36]], 4);
    box(STACK.x, STACK.z, 5.4, 5.4);
    text('the furnace', STACK.x + 14, STACK.z, 0.9, true);
    text('the charging bridge', -15, -40, 0.8, true);
    text('coal', -9, -53, 0.8, true);
    text('ore', 11, -55, 0.8, true);
    for (const p of G.world.ref.pits8) box(p.x, p.z, p.r * 0.7, p.r * 0.7);
    text('pits', 11.5, -73.5, 0.8, true);
    box(CAST.x, CAST.z, CAST.hx, CAST.hz);
    text('the casting house', CAST.x, CAST.z + 9);
    text('hammer', HELVE.x, HELVE.z, 0.7, true);
    text('spout', SPOUT.x, SPOUT.z, 0.7, true);
    line([[-10.3, -29], [-10.3, -17]], 3);
    text('the long stair', -19, -24, 0.8, true);
    box(BUNK.x, BUNK.z, BUNK.hx, BUNK.hz);
    text(G.ch.flags.bunk8 ? 'they are awake' : 'barred', BUNK.x, BUNK.z + 7, 0.8, true);
    box(COOK.x, COOK.z, COOK.hx, COOK.hz);
    text('cookhouse', COOK.x, COOK.z + 6.6, 0.8, true);
    box(COUNT.x, COUNT.z, COUNT.hx, COUNT.hz);
    text('pay office', COUNT.x, COUNT.z + 7.6);
    if (G.ch.flags.under8) {
      box(CELL8.x, CELL8.z, CELL8.hx, CELL8.hz);
      text('forty steps', CELL8.x + 14, CELL8.z, 0.8, true);
    }
    for (let i = 0; i < 40; i++) tree(r.sign() * r.range(24, 46), r.range(-100, -40));
  };
  const round = (x: number, z: number, q: number, w = 2) => line(Array.from({ length: 25 }, (_, i) => [x + Math.sin((i / 24) * 6.283) * q, z + Math.cos((i / 24) * 6.283) * q]), w);
  const deeps = () => {
    const F9 = G.ch.flags;
    for (const q of HEADINGS) line(q.pts, q.hw > 3 ? 9 : 4, [], q.hw > 3 ? 0.35 : 0.7);
    text('the hole in the bricks', 9, 116, 0.8, true);
    text('tubs', -13, 87, 0.8, true);
    text('the hoist', 13, 66, 0.8, true);
    FORKS9.forEach((f, i) => F9['t_wrong' + i] && text('not him', f.wrong[0] + 5, f.wrong[1] - 1, 0.8, true));
    round(WARD.x, WARD.z, WARD.r2);
    round(WARD.x, WARD.z, WARD.r1, 1.2);
    round(WARD.x, WARD.z, WARD.r0, 2);
    text(F9.dark9 ? 'the lamp. Out' : 'the lamp', WARD.x, WARD.z - 4.6, 0.7, true);
    const C = G.world.ref.ward?.cells;
    if (C)
      for (const [id, t] of [['sarah', 'Sarah'], ['samuel', 'Samuel'], ['isaiah', 'me'], ['records', 'papers'], ['se', F9.easter9 ? 'Easter' : 'beds'], ['sw', 'beds']] as const) text(t, C[id].x, C[id].z, 0.75, true);
    box(PARLOR9.x, PARLOR9.z, PARLOR9.hx, PARLOR9.hz);
    text('his front room', PARLOR9.x + 16, PARLOR9.z, 0.9, true);
    round(HEART9.x, HEART9.z, 17);
    round(TRUNK9.x, TRUNK9.z, 3, 3);
    for (let i = 0; i < 9; i++) {
      const a = -2.4 + i * 0.6;
      line([[TRUNK9.x + Math.sin(a) * 3, TRUNK9.z + Math.cos(a) * 3], [TRUNK9.x + Math.sin(a + 0.15) * 9, TRUNK9.z + Math.cos(a + 0.15) * 9], [TRUNK9.x + Math.sin(a) * 17, TRUNK9.z + Math.cos(a) * 17]], 1.2, [], 0.5);
    }
    text('down, and round', 15, -44, 0.8, true);
  };
  const below = () => {
    const F = G.ch.flags;
    for (const [q, t] of [[WORK, 'the doctor\u2019s workroom'], [GLASS, 'the glass ward'], [PIT, 'the wheel house'], [VAULT, 'the vault']] as [any, string][]) {
      box(q.x, q.z, q.hx, q.hz);
      text(t, q.x + q.hx + 14, q.z, 0.85, true);
    }
    text('Samuel', 0, WORK.z + 9, 0.8, true);
    text('hoist', 10.6, WORK.z - 11.4, 0.7, true);
    round(PIT.x, PIT.z, 2.8);
    text('the wheel', 8, PIT.z - 7, 0.7, true);
    text('grate', -5.4, PIT.z - 10, 0.7, true);
    line([[-1.7, 4], [-1.7, -16]], 1.8);
    line([[1.7, 4], [1.7, -16]], 1.8);
    text('the culvert', 12, -8, 0.8, true);
    line(Array.from({ length: 22 }, (_, i) => [-48 + i * 4.6, -39 + Math.sin(i * 1.9) * 0.9]), 2.2, [], 0.9);
    box(STAGE10.x, STAGE10.z, 1.4, 3);
    text('Kit', STAGE10.x + 7, STAGE10.z + 1, 0.85, true);
    text('the Ohio', 16, -52, 1);
    void F;
  };
  const day = () => {
    for (const id in DAY_PATHS) line(DAY_PATHS[id], id === 'road' ? 2.4 : 1.6, [6, 5], 0.7);
    line(CREEK11, 2.2, [], 0.8);
    const R = G.world.ref;
    for (const [id, t] of [['own', 'home'], ['tully', 'Mr. Tully'], ['ida', 'Ida'], ['ruby', 'Ruby and June'], ['gab', 'Gabriel'], ['far1', ''], ['far2', '']] as const) {
      const h = R['h11_' + id];
      if (!h) continue;
      box(h.x, h.z, 3.9, 2.9);
      if (t) text(t, h.x, h.z + (h.z > 6 ? 8.6 : -6), 0.85, true);
    }
    box(SHOP11.x, SHOP11.z, SHOP11.hx, SHOP11.hz);
    text(G.ch.flags.hung11 ? 'Freeman & Son' : 'my shop', SHOP11.x + 3, SHOP11.z - 6, 0.95, true);
    box(SCHOOL11.x, SCHOOL11.z, SCHOOL11.hx, SCHOOL11.hz);
    text('the school', SCHOOL11.x + 13, SCHOOL11.z, 0.95, true);
    box(MILL11.x, MILL11.z, 5.4, 3);
    text('the mill', MILL11.x + 14, MILL11.z - 3, 0.95, true);
    round(1.6, 6.4, 1.2, 2);
    for (let i = 0; i < 46; i++) tree(r.sign() * r.range(6, 50), r.range(-60, 58));
  };
  const river = () => {
    for (const id in OHIO_PATHS) line(OHIO_PATHS[id], id === 'road' ? 2.2 : 1.4, [6, 5], 0.7);
    line(
      Array.from({ length: 22 }, (_, i) => [-48 + i * 4.6, -16.6 + Math.sin(i * 1.9) * 0.9]),
      2.2,
      [],
      0.9,
    );
    line(
      Array.from({ length: 22 }, (_, i) => [-48 + i * 4.6, -121 + Math.sin(i * 1.4) * 0.9]),
      2.2,
      [],
      0.9,
    );
    box(BARN.x, BARN.z, BARN.hx, BARN.hz);
    text('Ruth is here', BARN.x, BARN.z + 8, 0.8, true);
    box(STORE.x, STORE.z, STORE.hx, STORE.hz);
    text('the forwarding house', STORE.x, STORE.z + 8, 0.8, true);
    box(SLIP.x, SLIP.z, 2.4, 2.9);
    text(G.ch.idx() < 3 ? 'the slip. Chained' : 'the slip', SLIP.x - 16, SLIP.z + 7, 0.8, true);
    box(FLATS.x, FLATS.z, FLATS.hx, FLATS.hz);
    text('coal boats', FLATS.x, FLATS.z);
    text('men on the path', 12, 56, 0.8, true);
    text('the river road', -30, 11, 0.8, true);
    text('the Ohio', 10, -70, 1);
    text('one lamp, all night', FERRY7.x, -130, 0.9, true);
    for (let i = 0; i < 50; i++) tree(r.sign() * r.range(28, 46), r.range(2, 96));
  };
  g.save();
  g.beginPath();
  g.rect(0, 0, W, H);
  g.clip();
  const F = G.ch.flags,
    R = G.world.ref,
    st = G.ch.idx();
  if (G.ch.n === 11) day();
  else if (G.ch.n === 10) below();
  else if (G.ch.n === 9) deeps();
  else if (G.ch.n === 8) works();
  else if (G.ch.n === 7) river();
  else if (G.ch.n === 6) accord();
  else if (G.ch.n === 5) landing();
  else if (G.ch.n === 4) chapel();
  else if (G.ch.n === 3) pines();
  else if (G.ch.n === 2) bayou();
  else {
    for (const id in PATHS)
      if (id !== 'bog' || F.t_bog) line(PATHS[id], id === 'walk' ? 2.4 : 1.6, id === 'walk' ? [2, 3] : [6, 5], 0.7);
    line(CREEK, 1.4);
    line(
      CREEK.map(([x, z]) => [x, z + 2.2]),
      1.0,
      [],
      0.6,
    );
    line(DITCH, 1, [3, 3]);
    line(
      [
        [-46, 28],
        [-3, 28],
      ],
      2.2,
    );
    line(
      [
        [3, 28],
        [46, 28],
      ],
      2.2,
    );
    if (k === 0) {
      box(-14, 112, 4, 4.5);
      text('forge', -14, 121);
      for (const [x, z] of [
        [-17, 86],
        [-17, 70],
        [15, 88],
        [15, 72],
      ])
        box(x, z, 2.4, 3);
      text('quarters', 0, 91, 0.8, true);
      box(22, 42, 6.6, 5.6);
      text('the house', 23, 34.5);
      box(-34, 50, 2, 2);
      text(F.heard && !F.smoke ? 'smokehouse: people inside' : 'smokehouse', -33, 57);
      box(-31, 90, 2, 3);
      text(F.crib || F.t_gate_see ? 'corn crib: the wheel?' : 'crib', -31, 98);
      text('gate', 0, 26);
      text('well', 8, 98, 0.7, true);
      text('bell', 5, 77, 0.7, true);
      if (F.post) text('the post', -4, 63, 0.7, true);
    }
    if (k === 1) {
      for (let i = 0; i < 26; i++)
        line(
          [
            [-42 + i * 3.3, 24],
            [-42 + i * 3.3, -16],
          ],
          0.5,
          [1, 4],
          0.45,
        );
      text('cotton', -22, 10, 0.9, true);
      for (let i = 0; i < 90; i++) {
        const x = r.range(-46, 46),
          z = r.range(-108, -26);
        tree(x, z);
      }
      if (st >= G.ch.idx('forest')) {
        if (F.t_harbor) text('hush harbor', -22, -94);
        else text('they pray west of the creek?', -20, -94, 0.6, true);
        text('creek', 26, -62, 0.7, true);
        if (F.t_bog) text('drowning ground', 34, -92);
        if (F.fork) text('broken post', 14, -55, 0.8, true);
      }
    }
    if (k === 2) {
      for (let i = 0; i < 30; i++) tree(r.sign() * r.range(20, 46), r.range(-204, -110));
      if (st >= G.ch.idx('gin') || F.pot) {
        box(4, -134, 11, 8);
        text(st > G.ch.idx('boss') ? 'gin house, burning' : 'the long barn', 4, -121);
        text('landing', 12, -148, 0.8, true);
      }
      if (st >= G.ch.idx('boss') || F.pot) {
        box(-10, -188, 3.3, 3.3);
        text('her lamp', -10, -196);
      }
      for (let i = 0; i < 26; i++) {
        const x = r.range(-44, 44),
          z = r.range(-204, -158);
        line(
          [
            [x, z],
            [x + 3, z],
          ],
          0.7,
          [],
          0.35,
        );
      }
    }
  }
  // the arrow is only honest once he has seen the star
  const nx = W - 34,
    ny = 44;
  g.lineWidth = 1.6;
  if (F.star || G.ch.n >= 2) {
    g.beginPath();
    g.moveTo(nx, ny + 22);
    g.lineTo(nx, ny - 14);
    g.moveTo(nx - 6, ny - 6);
    g.lineTo(nx, ny - 16);
    g.lineTo(nx + 6, ny - 6);
    g.stroke();
    g.font = `${fs + 4}px "IM Fell English", serif`;
    g.textAlign = 'center';
    g.fillText('\u2726', nx, ny - 20);
  } else {
    g.globalAlpha = 0.6;
    g.font = `italic ${fs}px "IM Fell English", serif`;
    g.textAlign = 'right';
    g.fillText('north?', W - 14, 24);
    g.globalAlpha = 1;
  }
  if (settings.simpleNav) {
    const p = G.player.pos;
    if (p.z < s.z0 && p.z > s.z1) {
      g.fillStyle = '#8c1f12';
      g.beginPath();
      const a = Math.PI - G.player.yaw;
      const px = X(p.x),
        py = Y(p.z);
      g.moveTo(px + Math.sin(a) * 9, py - Math.cos(a) * 9);
      g.lineTo(px + Math.sin(a + 2.5) * 7, py - Math.cos(a + 2.5) * 7);
      g.lineTo(px + Math.sin(a - 2.5) * 7, py - Math.cos(a - 2.5) * 7);
      g.fill();
    }
    const m = G.ch.mk;
    if (m && m.z < s.z0 && m.z > s.z1) {
      g.strokeStyle = '#8c1f12';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(X(m.x), Y(m.z), 8, 0, 7);
      g.stroke();
    }
  }
  g.restore();
  void R;
  return sheets().map((q) => q.n);
}
export function nearText() {
  const p = G.player.pos,
    R = G.world.ref;
  const L: [string, number, number][] =
    G.ch.n === 11
      ? [
          ['my own shop', -3, -5],
          ['my own gate', -17, -6],
          ['the well', 1.6, 6.4],
          ['the school', 8, -40],
          ['the road up to the school', 6, -22],
          ['the mill', -33, 40],
          ['the mill lane', -27, 22],
          ['Mr. Tully\u2019s gate', 25, -3],
          ['Ida\u2019s gate', 40, 6],
          ['Ruby\u2019s washing', 8, 12],
          ['Gabriel\u2019s place', -36, 0],
          ['the west end', -50, 7],
        ]
      : G.ch.n === 10
      ? p.z < -166
        ? [['somewhere that is not a place', p.x, p.z]]
        : [
            ['Samuel', 0, 112],
            ['the doctor\u2019s workroom', 0, 102],
            ['the north doors', 0, 91],
            ['the glass ward', 0, 70],
            ['the wheel house', 0, 40],
            ['the grate', -5.4, 31],
            ['the vault', 0, 14],
            ['the culvert', 0, -8],
            ['the bank', 0, -26],
            ['Kit\u2019s boat', -4, -40],
          ]
      : G.ch.n === 9
      ? [
          ['the hole in the bricks', 0, 116],
          ['the first parting of the ways', 2, 99],
          ['the big room', -4.5, 82],
          ['the hoist', 4.5, 64],
          ['the long straight', 0, 50],
          ['the round room', 0, 30],
          ['the far side of the round room', 0, 18],
          ['the hall with the carpet', 0, 2],
          ['his front room', 0, -12],
          ['the throat', 0, -30],
          ['the way down', 14, -48],
          ['the foot of it', 6, -58],
          ['the pool', 0, -70],
        ]
      : G.ch.n === 8
      ? [
          ['the top of the ridge', 2, -94],
          ['the charcoal pits', -8, -78],
          ['the head of the yard', 0, -56],
          ['the scale house', 4, -48],
          ['the charging bridge', 0, -40],
          ['the furnace top', 0, -30],
          ['the long stair', -10.3, -23],
          ['the casting house', 2.5, -11],
          ['the bunkhouse', -22, -9],
          ['the cookhouse', -21, 9],
          ['the bell', -11, 5],
          ['the pay office', 15, 15],
          ['the brick room', 0, 78],
          ['the end of the brick room', 0, 90],
        ]
      : G.ch.n === 7
      ? [
          ['the top of the hill', 2, 88],
          ['the path down', 0, 62],
          ['the foot of the hill', 0, 40],
          ['the tobacco barn', -18, 26],
          ['the river road', 0, 14],
          ['the forwarding house', 18, -3.5],
          ['the big sycamore', -13, -9],
          ['the slip', -5, -17],
          ['the coal boats', 13, -31],
          ['the windlass', 4.5, -32],
        ]
      : G.ch.n === 6
        ? [
            ['the ridge', -2, 69],
            ['the first of the houses', 0, 32],
            ['the long table', -8, 17],
            ['the well', 8.6, 17],
            ['the woodyard', 12, 3.5],
            ['the green', 0, 0],
            ['the church door', 0, -15],
            ['the inside of the church', 0, -26],
            ['the cellar door', 0, -38],
            ['the freight shed', 19, -23],
            ['the boards', -18.6, -27],
            ['the foot of the ladder', 0, -112],
            ['the rooms with cots in them', 0, -125],
            ['the vault', 0, -139],
            ['the chamber', 0, -161],
          ]
        : G.ch.n === 5
          ? [
              ['the road above the town', 3, 80],
              ['the top of the street', 0, 50],
              ['the notice board', -4.6, 44],
              ['the smithy', -17, 22],
              ['the middle of the street', 0, 22],
              ['the traders\u2019 yard', 17, 8],
              ['the steps of the big house', 0, 2],
              ['the west lane', -16, -4],
              ['the gallery', 0, -8],
              ['the side door', -12, -18],
              ['the office', 6, -18],
              ['the covered yard', -5, -23],
              ['the long room', -5, -36],
              ['the wharf', -5, -55],
            ]
          : G.ch.n === 4
            ? [
                ['the start of the lane', 4, 78],
                ['the cut corn', -2, 50],
                ['the gateposts', 0, 23],
                ['the front of the church', 0, 10],
                ['the meeting house', 0, 0],
                ['the forge', -17, 6],
                ['the well', 8, 12],
                ['Ruth\u2019s house', 17, -11],
                ['the garden', 20, 2],
                ['the boards under the oak', -17, -17],
                ['the cellar', -1, -38],
                ['the creek path', 6, -45],
                ['the ford', -33, -45],
              ]
            : G.ch.n === 3
              ? [
                  ['where we lay up', 0, 112],
                  ['the persimmon', -17, 97],
                  ['somebody\u2019s snares', 19, 92],
                  ['the bend', 0, 86],
                  ['the three roads', 4, 60],
                  ['the opened pine', 6, 36],
                  ['the branch', 8, 12],
                  ['Hester\u2019s lodge', 0, -30],
                  ['the stump', -20, -57],
                  ['Crowe\u2019s camp', 14, -86],
                  ['the hill road', 6, -104],
                  ['the hunting ground', 0, -124],
                  ['the last hill', 0, -154],
                ]
              : G.ch.n === 2
                ? [
                    ['the start of the trail', 2, 114],
                    ['the catchers\u2019 camp', -22, 66],
                    ['the head of the plank walk', 3, 48],
                    ['the broken length of the walk', 6.5, 35],
                    ['the long dock', 1.5, 4],
                    ['the boat shed', 14.6, 11],
                    ['the net house', -12.6, 6.6],
                    ['the last house', -10.6, -21],
                    ['the east road', 33, -14],
                    ['the ferry landing', 0, -45],
                    ['the middle of the channel', 0, -78],
                    ['the far bank', 2, -124],
                  ]
                : [
                    ['the forge', -14, 112],
                    ['the quarters', -8, 80],
                    ['the bell', 5, 79],
                    ['the main house', 22, 42],
                    ['the smokehouse', -34, 50],
                    ['the corn crib', -31, 90],
                    ['the north gate', 0, 30],
                    ['the cotton', 0, 8],
                    ['the ditch', 0, 1],
                    ['the edge of the wood', 0, -26],
                    ['the broken post', 8, -58],
                    ['the creek', 0, -75],
                    ['the drowning ground', 34, -86],
                    ['the hush harbor', -20, -88],
                    ['the gin house', 4, -130],
                    ['the landing', 4, -150],
                    ['the causeway', -5, -166],
                    ['the bayou', -10, -188],
                  ];
  void R;
  let b = L[0],
    d = 1e9;
  for (const l of L) {
    const q = Math.hypot(p.x - l[1], p.z - l[2]);
    if (q < d) {
      d = q;
      b = l;
    }
  }
  return d < 9 ? `You are at ${b[0]}.` : `You judge you are ${d < 22 ? 'close to' : 'some way from'} ${b[0]}.`;
}
