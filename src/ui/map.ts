import { G } from '../game/ctx';
import { PATHS, CREEK, DITCH } from '../world/terrain';
import { Rng } from '../core/math';
import { settings } from '../core/settings';
const SHEETS = [
  { n: 'Harrow Hall', z0: 126, z1: 24 },
  { n: 'The cotton and the wood', z0: 32, z1: -112 },
  { n: 'The gin and the water', z0: -104, z1: -206 },
];
/** Isaiah's own map: drawn from memory and corrected as he finds things. It never shows a dot unless simplified navigation is on. */
export function sheetNow() {
  const z = G.player.pos.z;
  return z > 28 ? 0 : z > -108 ? 1 : 2;
}
export function drawMap(c: HTMLCanvasElement, k: number) {
  const s = SHEETS[k],
    dpr = Math.min(2, devicePixelRatio || 1);
  const W = c.clientWidth || 600,
    H = c.clientHeight || 400;
  c.width = W * dpr;
  c.height = H * dpr;
  const g = c.getContext('2d')!;
  g.scale(dpr, dpr);
  const span = s.z0 - s.z1,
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
  g.save();
  g.beginPath();
  g.rect(0, 0, W, H);
  g.clip();
  const F = G.ch.flags,
    R = G.world.ref,
    st = G.ch.idx();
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
    box(22, 42, 4.2, 3.4);
    text('Crewe', 22, 36.5);
    box(-34, 50, 2, 2);
    text(F.heardDinah || F.smoke ? 'smokehouse: Dinah' : 'smokehouse', -33, 57);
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
    if (st >= G.ch.idx('bayou') || F.pot) {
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
  // the arrow is only honest once he has seen the star
  const nx = W - 34,
    ny = 44;
  g.lineWidth = 1.6;
  if (F.star) {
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
  return SHEETS.map((q) => q.n);
}
export function nearText() {
  const p = G.player.pos,
    R = G.world.ref;
  const L: [string, number, number][] = [
    ['the forge', -14, 112],
    ['the quarters', -8, 80],
    ['the bell', 5, 79],
    ['Crewe\u2019s house', 22, 42],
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
    ['Celestine\u2019s house', -10, -188],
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
