import { Rng } from '../core/math';
import { road, LAST } from '../game/road';
import { NEXT, PLACES } from '../game/places';
const WORDS = [[8, 95, 8], [38, 94, 9], [80, 64, 9], [60, 27, 8]];
/** The whole of it on one sheet: Louisiana at the bottom, Ohio at the top. The country is real. The places in it are not. */
export function drawRoad(c: HTMLCanvasElement, here: number, sel: number) {
  const dpr = Math.min(2, devicePixelRatio || 1),
    W = c.clientWidth || 600,
    H = c.clientHeight || 340;
  c.width = W * dpr;
  c.height = H * dpr;
  const g = c.getContext('2d')!;
  g.scale(dpr, dpr);
  const r = new Rng(41),
    X = (x: number) => (x / 100) * W,
    Y = (y: number) => (y / 100) * H,
    ink = '#2b2018';
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = g.fillStyle = ink;
  const curve = (P: number[][], w: number, a: number, dash: number[] = [], jig = 0) => {
    g.globalAlpha = a;
    g.lineWidth = w;
    g.setLineDash(dash);
    g.beginPath();
    const Q = P.map(([x, y]) => [X(x) + r.range(-jig, jig), Y(y) + r.range(-jig, jig)]);
    g.moveTo(Q[0][0], Q[0][1]);
    for (let i = 1; i < Q.length - 1; i++) g.quadraticCurveTo(Q[i][0], Q[i][1], (Q[i][0] + Q[i + 1][0]) / 2, (Q[i][1] + Q[i + 1][1]) / 2);
    g.lineTo(Q[Q.length - 1][0], Q[Q.length - 1][1]);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
  };
  const fs = Math.max(10, Math.min(15, W / 46));
  const word = (t: string, x: number, y: number, a = 0.55, k = 1, it = true) => {
    g.globalAlpha = a;
    g.font = `${it ? 'italic ' : ''}${fs * k}px "IM Fell English", "Old Standard TT", serif`;
    g.textAlign = 'center';
    g.fillText(t, X(x), Y(y));
    g.globalAlpha = 1;
  };
  // the Mississippi, wandering down the left hand side
  const miss = [[47, 3], [42, 12], [44, 22], [36, 30], [38, 40], [28, 47], [27, 57], [15, 60], [16, 71], [4, 77], [5, 90], [16, 99]];
  curve(miss, 5, 0.16);
  curve(miss, 1.6, 0.75, [], 1);
  curve(miss.map(([x, y]) => [x + 1.1, y + 0.6]), 0.8, 0.5, [], 1);
  // and the Ohio, which is the line that matters
  const ohio = [[45, 12], [54, 20], [62, 13], [70, 19], [78, 15], [84, 20], [92, 12], [101, 17]];
  curve(ohio, 7, 0.2);
  curve(ohio, 2.4, 0.9, [], 1);
  curve(ohio.map(([x, y]) => [x + 0.2, y + 2]), 1, 0.6, [], 1);
  // borders, faint, because nobody walking could see them
  curve([[33, 47], [52, 47.5], [74, 53], [101, 56]], 0.8, 0.4, [2, 5]);
  curve([[47, 31], [66, 29], [85, 33], [101, 32]], 0.8, 0.4, [2, 5]);
  curve([[17, 70], [30, 88], [45, 90], [46, 100]], 0.8, 0.32, [2, 5]);
  curve([[49, 48], [50, 66], [47, 90]], 0.8, 0.32, [2, 5]);
  word('LOUISIANA', 8, 95, 0.5, 0.85, false);
  word('MISSISSIPPI', 38, 94, 0.5, 0.85, false);
  word('TENNESSEE', 80, 64, 0.42, 0.85, false);
  word('KENTUCKY', 60, 27, 0.5, 0.85, false);
  word('OHIO', 88, 9, 0.95, 1.2, false);
  // and past that, the lake, and the side of it nobody can be sent back from
  curve([[63, 8.4], [70, 5.4], [80, 3.4], [92, 1.4]], 5, 0.18);
  curve([[63, 8.4], [70, 5.4], [80, 3.4], [92, 1.4]], 1.4, 0.8, [], 1);
  word('CANADA WEST', 70, 3.2, 0.8, 0.85, false);
  // hills and woods
  const near = (x: number, y: number) => PLACES.some((p) => Math.hypot(p.m[0] - x, (p.m[1] - y) * 0.6) < 7) || (!!NEXT && Math.hypot(NEXT.m[0] - x, NEXT.m[1] - y) < 8);
  for (let i = 0; i < 90; i++) {
    const x = r.range(12, 98),
      y = r.range(24, 96);
    if (near(x, y) || y < 30 - x * 0.1 || WORDS.some(([a, b, w]) => Math.abs(a - x) < w && Math.abs(b - 1.5 - y) < 5)) continue;
    const px = X(x),
      py = Y(y),
      hill = x > 62 && y < 62,
      q = r.range(3, 5.5);
    g.globalAlpha = 0.3;
    g.lineWidth = 0.9;
    g.beginPath();
    if (hill) g.arc(px, py, q * 1.6, 3.5, 5.9);
    else {
      g.moveTo(px, py + q);
      g.lineTo(px, py);
      g.arc(px, py - q * 0.6, q * 0.8, 1.6, 7.6);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
  // the road: what he has walked in ink, what he has not only as a guess
  for (let i = 0; i < PLACES.length; i++) {
    const a = PLACES[i].m,
      b = i + 1 < PLACES.length ? PLACES[i + 1].m : NEXT?.m,
      walked = road.done > i + 1 || (road.done === i + 1 && i + 1 < LAST && here !== 0),
      mx = !b ? 0 : (a[0] + b[0]) / 2 + (i % 2 ? 2 : -2),
      my = !b ? 0 : (a[1] + b[1]) / 2 + (i % 2 ? 4 : -4);
    if (b) curve([a, [mx, my], b], walked ? 2.4 : 1.1, walked ? 0.85 : 0.35, walked ? [8, 5] : [1, 6]);
  }
  void sel;
  // the star he has been walking under
  const sx = W * 0.955,
    sy = H * 0.09;
  void sx;
  g.globalAlpha = 0.9;
  g.font = `${fs * 1.7}px serif`;
  g.textAlign = 'center';
  g.fillText('\u2726', X(24), sy + fs);
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(X(24), sy + fs * 3.4);
  g.lineTo(X(24), sy + fs * 1.5);
  g.stroke();
  g.globalAlpha = 1;
}
