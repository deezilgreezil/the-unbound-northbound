import { INK } from '../render/ink';
import * as T from 'three';
import { Rng, clamp, lerp } from '../core/math';
import type { Collision } from './collision';
/** Collects board-by-board geometry into merged buffers per material and map band, and registers matching colliders. */
class Buf {
  p: number[] = [];
  n: number[] = [];
  u: number[] = [];
  c: number[] = [];
  i: number[] = [];
  /** for the drawn look: where each corner sits on its own face, and how big that face is */
  e: number[] = [];
}
export interface Opening {
  a: number;
  b: number;
  y0: number;
  y1: number;
}
export class Builder {
  bufs = new Map<string, Buf>();
  /** every window cut, so the light can find its way in */
  panes: { c: T.Vector3; u: T.Vector3; w: number; h: number }[] = [];
  rng = new Rng(77);
  m = new T.Matrix4();
  private stack: T.Matrix4[] = [];
  yaw = 0;
  ox = 0;
  oy = 0;
  oz = 0;
  tint = 1;
  warm = 0;
  private v = new T.Vector3();
  private nn = new T.Vector3();
  aoY = 0;
  /** whatever is laid flat or sloping above head height, gathered by the square */
  private over = new Map<string, [number, number]>();
  constructor(
    public col: Collision,
    public band = 40,
  ) {}
  /** place following calls in a local frame */
  at(x: number, y: number, z: number, yaw = 0) {
    this.ox = x;
    this.oy = y;
    this.oz = z;
    this.yaw = yaw;
    this.m.makeRotationY(yaw).setPosition(x, y, z);
    this.aoY = 0;
    return this;
  }
  world(x: number, y: number, z: number) {
    return new T.Vector3(x, y, z).applyMatrix4(this.m);
  }
  buf(mat: string, z: number, x = 0) {
    const k = mat + '|' + Math.floor(z / this.band) + '|' + Math.floor((x + 16) / 32);
    let b = this.bufs.get(k);
    if (!b) this.bufs.set(k, (b = new Buf()));
    return b;
  }
  quad(b: Buf, P: number[][], N: number[], U: number[][], shade: number[], E?: number[][]) {
    const o = b.p.length / 3;
    for (let k = 0; k < 4; k++) {
      this.v.set(P[k][0], P[k][1], P[k][2]).applyMatrix4(this.m);
      b.p.push(this.v.x, this.v.y, this.v.z);
      this.nn.set(N[0], N[1], N[2]).transformDirection(this.m);
      b.n.push(this.nn.x, this.nn.y, this.nn.z);
      b.u.push(U[k][0], U[k][1]);
      if (INK) E ? b.e.push(...E[k]) : b.e.push(0, 0, 0, 0);
      const s = shade[k] * this.tint;
      b.c.push(s * (1 + this.warm), s, s * (1 - this.warm));
    }
    b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  /** a timber: axis-aligned in local space with optional rotation about its centre. grain runs along the longest side. */
  board(
    mat: string,
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    o: { v0?: number; rx?: number; ry?: number; rz?: number; plank?: boolean; shade?: number; uv?: number; skip?: string } = {},
  ) {
    const wp = this.world(cx, cy, cz);
    const b = this.buf(mat, wp.z, wp.x);
    const q = new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0));
    const h = [sx / 2, sy / 2, sz / 2];
    if (cy > 1.8 && sx > 0.18 && sz > 0.18 && sx * sz > 0.09) {
      const n = new T.Vector3(0, 1, 0).applyQuaternion(q);
      if (n.y > 0.45) {
        const m = Math.hypot(n.x, n.z) / n.y,
          CELL = 0.7;
        for (let i = Math.floor((wp.x - Math.max(h[0], h[2]) * 0.7) / CELL); i <= Math.floor((wp.x + Math.max(h[0], h[2]) * 0.7) / CELL); i++)
          for (let j = Math.floor((wp.z - Math.max(h[0], h[2]) * 0.7) / CELL); j <= Math.floor((wp.z + Math.max(h[0], h[2]) * 0.7) / CELL); j++) {
            // only the squares this board really lies over, in its own frame
            const l = new T.Vector3((i + 0.5) * CELL - wp.x, 0, (j + 0.5) * CELL - wp.z).applyAxisAngle(new T.Vector3(0, 1, 0), -this.yaw - (o.ry || 0));
            if (Math.abs(l.x) > h[0] + CELL / 2 || Math.abs(l.z) > h[2] + CELL / 2) continue;
            const r = m * Math.min(CELL / 2, Math.max(h[0], h[2])) + h[1],
              k2 = i + ',' + j + ',' + Math.round(wp.y / 1.6),
              v2 = this.over.get(k2);
            if (v2) (v2[0] = Math.min(v2[0], wp.y - r)), (v2[1] = Math.max(v2[1], wp.y + r));
            else this.over.set(k2, [wp.y - r, wp.y + r]);
          }
      }
    }
    const L = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2;
    const k = this.rng.int(0, 7),
      off = this.rng.next();
    const base = (o.shade ?? 1) * this.rng.range(0.82, 1.1);
    const sc = o.uv ?? 0.5;
    const e = new T.Vector3();
    for (let ax = 0; ax < 3; ax++)
      for (const s of [-1, 1]) {
        if (o.skip && o.skip.includes((s < 0 ? '-' : '+') + 'xyz'[ax])) continue;
        const a = (ax + 1) % 3,
          c = (ax + 2) % 3;
        const N = [0, 0, 0];
        N[ax] = s;
        const P: number[][] = [],
          U: number[][] = [],
          E: number[][] = [],
          S: number[] = [];
        const cs =
          s > 0
            ? [
                [-1, -1],
                [1, -1],
                [1, 1],
                [-1, 1],
              ]
            : [
                [-1, -1],
                [-1, 1],
                [1, 1],
                [1, -1],
              ];
        for (const [i, j] of cs) {
          const p = [0, 0, 0];
          p[ax] = s * h[ax];
          p[a] = i * h[a];
          p[c] = j * h[c];
          let along: number, across: number, w: number;
          if (ax === L) {
            along = p[a];
            across = p[c];
            w = 0;
          } else {
            const o2 = 3 - ax - L;
            along = p[L];
            across = p[o2];
            w = h[o2];
          }
          if (o.plank !== false)
            U.push([
              ax === L ? k / 8 + 0.03 + (across + 0.5) * 0.06 : (k + 0.06 + 0.88 * clamp((across + w) / (2 * w || 1))) / 8,
              along * sc + off,
            ]);
          else if (INK && mat === 'brick') {
            // courses lie level on every face
            const f = ax === 1 ? [p[0] + cx, p[2] + cz] : [ax === 0 ? p[2] + cz : p[0] + cx, p[1] + cy - (o.v0 ?? 0)];
            U.push([f[0] * sc + (ax === 0 ? 0.31 : 0), f[1] * sc]);
          } else U.push([across * sc + off, along * sc + off * 0.7]);
          if (INK) E.push([p[a], p[c], h[a], h[c]]);
          e.set(p[0], p[1], p[2]).applyQuaternion(q);
          const y = e.y + cy - this.aoY;
          S.push(base * lerp(0.55, 1, clamp(y / 0.7 + 0.15)));
          P.push([e.x + cx, e.y + cy, e.z + cz]);
        }
        e.set(N[0], N[1], N[2]).applyQuaternion(q);
        this.quad(b, P, [e.x, e.y, e.z], U, S, INK ? E : undefined);
      }
  }
  /** plain textured slab with world-scaled uvs (brick, earth, tin) */
  slab(mat: string, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, uv = 0.5, shade = 1, v0 = 0) {
    this.board(mat, cx, cy, cz, sx, sy, sz, { plank: false, uv, shade, v0 });
  }
  solid(cx: number, cz: number, sx: number, sz: number, y0: number, y1: number, o: any = {}) {
    const w = this.world(cx, 0, cz);
    return this.col.add({
      x: w.x,
      z: w.z,
      hx: sx / 2,
      hz: sz / 2,
      y0: this.oy + y0,
      y1: this.oy + y1,
      yaw: this.yaw,
      ...o,
    } as any);
  }
  /** wall along local x from x0 to x1 at depth z, built of upright or lapped boards with openings cut through */
  wall(
    mat: string,
    x0: number,
    x1: number,
    z: number,
    y0: number,
    y1: number,
    op: Opening[] = [],
    o: {
      horiz?: boolean;
      w?: number;
      t?: number;
      gap?: number;
      axis?: 'x' | 'z';
      col?: any;
      ragged?: number;
      gable?: (t: number) => number;
    } = {},
  ) {
    if (mat === 'siding') {
      mat = 'planks';
      o = { horiz: true, ...o };
    }
    const w0 = o.w ?? (o.horiz ? 0.19 : 0.21),
      t = o.t ?? 0.035,
      ax = o.axis ?? 'x',
      g = o.gap ?? (INK ? -0.003 : 0.006); // drawn walls carry their own ink lines
    for (const q of op)
      if (q.y0 > 0.4 && q.b - q.a < 2.6 && q.y1 - q.y0 < 2.4) {
        const c = (q.a + q.b) / 2,
          y = (q.y0 + q.y1) / 2;
        this.panes.push({
          c: ax === 'x' ? this.world(c, y, z) : this.world(z, y, c),
          u: (ax === 'x' ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1)).transformDirection(this.m),
          w: q.b - q.a,
          h: q.y1 - q.y0,
        });
      }
    const put = (u: number, y: number, du: number, dy: number, dz = 0) => {
      if (dy < 0.03 || du < 0.03) return;
      ax === 'x'
        ? this.board(mat, u, y, z + dz, du, dy, t, { rz: this.rng.range(-0.004, 0.004) })
        : this.board(mat, z + dz, y, u, t, dy, du, { rx: this.rng.range(-0.004, 0.004) });
    };
    const cuts = (a: number, b: number) => op.filter((q) => q.a < b - 0.02 && q.b > a + 0.02);
    if (!o.horiz) {
      let x = x0;
      while (x < x1 - 0.01) {
        const w = Math.min(w0 * this.rng.range(0.85, 1.18), x1 - x);
        const c = x + w / 2;
        let segs: [number, number][] = [[y0, o.gable ? y1 + o.gable((c - x0) / (x1 - x0)) : y1]];
        for (const q of cuts(x, x + w))
          segs = segs.flatMap(([a, b]) => {
            const r: [number, number][] = [];
            if (q.y0 > a) r.push([a, Math.min(b, q.y0)]);
            if (q.y1 < b) r.push([Math.max(a, q.y1), b]);
            if (q.y0 <= a && q.y1 >= b) return [];
            return r.filter((s) => s[1] - s[0] > 0.02);
          });
        const j = o.ragged ? this.rng.range(0, o.ragged) : 0;
        for (const [a, b] of segs)
          put(c, (a + b) / 2 + (a === y0 ? j / 2 : 0), w - g, b - a - (a === y0 ? j : 0), this.rng.range(-0.007, 0.007));
        x += w;
      }
    } else {
      let y = y0;
      while (y < y1 - 0.01) {
        const h = Math.min(w0, y1 - y),
          c = y + h / 2;
        let segs: [number, number][] = [[x0, x1]];
        for (const q of op)
          if (q.y0 < c && q.y1 > c)
            segs = segs.flatMap(([a, b]) =>
              (
                [
                  [a, Math.min(b, q.a)],
                  [Math.max(a, q.b), b],
                ] as [number, number][]
              ).filter((s) => s[1] - s[0] > 0.03),
            );
        for (const [a, b] of segs) {
          // break long runs into separate boards
          let s = a;
          while (s < b - 0.01) {
            const l = Math.min(b - s, b - s > 3.4 ? this.rng.range(2, 3.2) : b - s);
            put(s + l / 2, c, l - g, h - g * 0.5 + 0.02, (Math.round(c / w0) % 2 ? 1 : -1) * 0.004);
            s += l;
          }
        }
        y += h;
      }
      if (o.gable) {
        let y2 = y1;
        for (;;) {
          const mid = 0.5;
          if (o.gable(mid) < y2 - y1 + 0.05) break;
          let a = 0,
            b = 1;
          for (let k = 0; k <= 60; k++) {
            if (o.gable(k / 60) > y2 - y1 + 0.06) {
              a = k / 60;
              break;
            }
          }
          b = 1 - a;
          put(lerp(x0, x1, (a + b) / 2), y2 + w0 / 2, (x1 - x0) * (b - a), w0);
          y2 += w0;
        }
      }
    }
    // colliders: solid runs beside openings, plus sills and lintels
    if (o.col !== false) {
      const es = [...new Set([x0, x1, ...op.flatMap((q) => [clamp(q.a, x0, x1), clamp(q.b, x0, x1)])])].sort((a, b) => a - b);
      for (let k = 0; k < es.length - 1; k++) {
        const a = es[k],
          b = es[k + 1],
          c = (a + b) / 2;
        if (b - a < 0.02) continue;
        const q = op.filter((e) => e.a < c && e.b > c);
        const add = (yy0: number, yy1: number) => {
          if (yy1 - yy0 < 0.03) return;
          ax === 'x' ? this.solid(c, z, b - a, 0.14, yy0, yy1, o.col) : this.solid(z, c, 0.14, b - a, yy0, yy1, o.col);
        };
        if (!q.length) add(y0, y1);
        else {
          add(y0, Math.min(...q.map((e) => e.y0)));
          add(Math.max(...q.map((e) => e.y1)), y1);
        }
      }
    }
  }
  floor(
    mat: string,
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y: number,
    o: { along?: 'x' | 'z'; w?: number; col?: boolean; t?: number; hole?: number[] } = {},
  ) {
    const al = o.along ?? 'z',
      w0 = o.w ?? 0.2,
      t = o.t ?? 0.04;
    let u = al === 'z' ? x0 : z0;
    const U = al === 'z' ? x1 : z1;
    while (u < U - 0.01) {
      const w = Math.min(w0 * this.rng.range(0.9, 1.1), U - u),
        c = u + w / 2,
        dy = this.rng.range(-0.004, 0.004);
      const [a, b] = al === 'z' ? [z0, z1] : [x0, x1];
      let s = a;
      while (s < b - 0.01) {
        const l = Math.min(b - s, this.rng.range(1.8, 3.4));
        al === 'z'
          ? this.board(mat, c, y - t / 2 + dy, s + l / 2, w - 0.008, t, l - 0.006, { skip: '-y' })
          : this.board(mat, s + l / 2, y - t / 2 + dy, c, l - 0.006, t, w - 0.008, { skip: '-y' });
        s += l;
      }
      u += w;
    }
    if (o.col !== false)
      this.solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, y - 0.3, y, {
        walk: true,
        solid: false,
        sight: false,
        surf: 'wood',
      });
  }
  post(mat: string, x: number, z: number, y0: number, y1: number, s = 0.14, col = true) {
    this.board(mat, x, (y0 + y1) / 2, z, s, y1 - y0, s, { plank: false, uv: 0.7, ry: this.rng.range(-0.05, 0.05) });
    if (col) this.solid(x, z, s, s, y0, y1, { sight: false });
  }
  beam(mat: string, a: number[], b: number[], s = 0.13) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      L = d.length();
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), d.normalize());
    const e = new T.Euler().setFromQuaternion(q);
    this.board(mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, s, s, L, {
      rx: e.x,
      ry: e.y,
      rz: e.z,
      plank: false,
      uv: 0.7,
    });
  }
  /** shingled gable roof, ridge along local z (or x) */
  gable(
    mat: string,
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y: number,
    rise: number,
    o: { over?: number; ridge?: 'x' | 'z'; holes?: number; under?: string } = {},
  ) {
    const ov = o.over ?? 0.35,
      rz = (o.ridge ?? 'z') === 'z';
    const half = (rz ? x1 - x0 : z1 - z0) / 2,
      mid = rz ? (x0 + x1) / 2 : (z0 + z1) / 2;
    const run = half + ov,
      ang = Math.atan2(rise, half),
      sl = run / Math.cos(ang),
      rows = Math.ceil(sl / 0.34),
      a0 = (rz ? z0 : x0) - ov,
      a1 = (rz ? z1 : x1) + ov;
    for (const s of [-1, 1])
      for (let r = 0; r < rows; r++) {
        const d = (r + 0.5) * (sl / rows);
        const off = d * Math.cos(ang),
          yy = y + rise - d * Math.sin(ang) + 0.05;
        let p = a0;
        while (p < a1 - 0.01) {
          const w = Math.min(a1 - p, this.rng.range(0.45, 0.95));
          if (!(o.holes && this.rng.next() < o.holes)) {
            const c = p + w / 2,
              sh = this.rng.range(0.75, 1);
            rz
              ? this.board(mat, mid + s * off, yy, c, sl / rows + 0.1, 0.024, w - 0.01, { rz: -s * (ang - 0.055), shade: sh })
              : this.board(mat, c, yy, mid + s * off, w - 0.01, 0.024, sl / rows + 0.1, { rx: s * (ang - 0.055), shade: sh });
          }
          p += w;
        }
      }
    for (const s of [-1, 1])
      for (let q = a0 + 0.35; q < a1; q += 0.9) {
        const A = [mid, y + rise, q],
          B = [mid + s * run, y + rise - (run / half) * rise, q];
        rz ? this.beam('beam', A, B, 0.09) : this.beam('beam', [A[2], A[1], A[0]], [B[2], B[1], B[0]], 0.09);
      }
  }
  door(mat: string, w: number, h: number) {
    /* a loose ledged door as its own mesh; hinge at x=0 */ const b = new Builder(this.col);
    b.rng = this.rng;
    const n = Math.round(w / 0.2);
    for (let i = 0; i < n; i++) b.board(mat, (i + 0.5) * (w / n), h / 2, 0, w / n - 0.008, h, 0.035);
    for (const y of [0.25, h * 0.5, h - 0.25]) b.board(mat, w / 2, y, 0.034, w - 0.06, 0.13, 0.03);
    b.board(mat, w / 2, h * 0.38, 0.034, Math.hypot(w - 0.1, h * 0.25), 0.11, 0.028, { rz: 0.5 });
    return b;
  }
  /** roofs and ceilings, for the camera alone */
  roofs() {
    for (const [k, v] of this.over) {
      const [i, j] = k.split(',').map(Number);
      this.col.add({ x: (i + 0.5) * 0.7, z: (j + 0.5) * 0.7, hx: 0.35, hz: 0.35, y0: v[0], y1: v[1], solid: false, sight: false, shot: false, lens: true });
    }
    this.over.clear();
  }
  mesh(mats: Record<string, T.Material>, shadow = true) {
    const g = new T.Group();
    for (const [k, b] of this.bufs) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
      const nn = new Int8Array(b.n.length);
      for (let i = 0; i < nn.length; i++) nn[i] = Math.round(b.n[i] * 127);
      geo.setAttribute('normal', new T.BufferAttribute(nn, 3, true));
      geo.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2));
      const cc = new Uint8Array(b.c.length);
      for (let i = 0; i < cc.length; i++) cc[i] = clamp(b.c[i] * 0.82) * 255;
      geo.setAttribute('color', new T.BufferAttribute(cc, 3, true));
      if (INK && b.e.length) geo.setAttribute('ed', new T.Float32BufferAttribute(b.e, 4));
      geo.setIndex(b.i);
      geo.computeBoundingSphere();
      const name = k.split('|')[0];
      const m = new T.Mesh(geo, mats[name]);
      m.castShadow = shadow;
      m.receiveShadow = true;
      m.name = k;
      m.matrixAutoUpdate = false;
      g.add(m);
    }
    return g;
  }
}
