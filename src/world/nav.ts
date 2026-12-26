import type { Collision } from './collision';
import { clamp } from '../core/math';
/** A* over a 0.7 m grid baked from the colliders. Doors and barriers re-bake their patch when they change. */
export class Nav {
  cs = 0.5;
  nx: number;
  nz: number;
  x0: number;
  z0: number;
  w: Uint8Array;
  cost: Uint8Array;
  g: Float32Array;
  from: Int32Array;
  mark: Int32Array;
  closed: Int32Array;
  run = 0;
  heap: Int32Array;
  hf: Float32Array;
  hn = 0;
  expanded = 0;
  /** where there are decks over water: remember how high each cell is, and never step more than a man can */
  tall: Float32Array | null = null;
  deck = 2.4;
  rise = 0.5;
  constructor(public col: Collision) {
    const b = col.bounds;
    this.x0 = b.x0;
    this.z0 = b.z0;
    this.nx = Math.ceil((b.x1 - b.x0) / this.cs);
    this.nz = Math.ceil((b.z1 - b.z0) / this.cs);
    const n = this.nx * this.nz;
    this.w = new Uint8Array(n);
    this.cost = new Uint8Array(n);
    this.g = new Float32Array(n);
    this.from = new Int32Array(n);
    this.mark = new Int32Array(n);
    this.closed = new Int32Array(n);
    this.heap = new Int32Array(n);
    this.hf = new Float32Array(n);
  }
  i(x: number) {
    return clamp(Math.floor((x - this.x0) / this.cs), 0, this.nx - 1);
  }
  j(z: number) {
    return clamp(Math.floor((z - this.z0) / this.cs), 0, this.nz - 1);
  }
  cx(i: number) {
    return this.x0 + (i + 0.5) * this.cs;
  }
  cz(j: number) {
    return this.z0 + (j + 0.5) * this.cs;
  }
  bake(ax = -1e9, az = -1e9, bx = 1e9, bz = 1e9, slow?: (x: number, z: number, y: number) => number, r = 0.33) {
    for (let j = this.j(az); j <= this.j(bz); j++)
      for (let i = this.i(ax); i <= this.i(bx); i++) {
        const x = this.cx(i),
          z = this.cz(j),
          k = j * this.nx + i;
        const y = this.col.floor(x, z, this.col.ground(x, z) + (this.tall ? this.deck : 0.9), 0.3).h;
        if (this.tall) this.tall[k] = y;
        const open = !this.col.blocked(x, z, y, r, 1.5);
        this.w[k] = open ? 1 : 0;
        if (slow) this.cost[k] = slow(x, z, y);
      }
  }
  /** a narrow opening: allow only the cells down its middle */
  gap(x: number, z: number, yaw: number, w: number) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (let j = this.j(z - 1.2); j <= this.j(z + 1.2); j++)
      for (let i = this.i(x - 1.2); i <= this.i(x + 1.2); i++) {
        const dx = this.cx(i) - x,
          dz = this.cz(j) - z,
          al = dx * c - dz * s,
          ac = dx * s + dz * c;
        if (Math.abs(al) < Math.max(0.27, w / 2 - 0.33) && Math.abs(ac) < 0.75) this.w[j * this.nx + i] = 1;
      }
  }
  ok(x: number, z: number) {
    return this.w[this.j(z) * this.nx + this.i(x)] === 1;
  }
  nearest(x: number, z: number, R = 6): [number, number] | null {
    const ci = this.i(x),
      cj = this.j(z);
    if (this.w[cj * this.nx + ci]) return [x, z];
    for (let r = 1; r <= R; r++) {
      let best = 1e9,
        bi = -1,
        bj = -1;
      for (let dj = -r; dj <= r; dj++)
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const i = ci + di,
            j = cj + dj;
          if (i < 0 || j < 0 || i >= this.nx || j >= this.nz || !this.w[j * this.nx + i]) continue;
          const d = di * di + dj * dj;
          if (d < best) {
            best = d;
            bi = i;
            bj = j;
          }
        }
      if (bi >= 0) return [this.cx(bi), this.cz(bj)];
    }
    return null;
  }
  private push(k: number, f: number) {
    let i = this.hn++;
    const H = this.heap,
      F = this.hf;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (F[H[p]] <= f) break;
      H[i] = H[p];
      i = p;
    }
    H[i] = k;
    F[k] = f;
  }
  private pop() {
    const H = this.heap,
      F = this.hf,
      r = H[0],
      l = H[--this.hn];
    let i = 0;
    const f = F[l];
    for (;;) {
      let c = 2 * i + 1;
      if (c >= this.hn) break;
      if (c + 1 < this.hn && F[H[c + 1]] < F[H[c]]) c++;
      if (F[H[c]] >= f) break;
      H[i] = H[c];
      i = c;
    }
    H[i] = l;
    return r;
  }
  straight(ax: number, az: number, bx: number, bz: number) {
    const d = Math.hypot(bx - ax, bz - az),
      n = Math.ceil(d / (this.cs * 0.5));
    let h = 1e9;
    for (let k = 0; k <= n; k++) {
      const t = k / Math.max(1, n);
      const x = ax + (bx - ax) * t,
        z = az + (bz - az) * t;
      if (!this.ok(x, z)) return false;
      if (this.tall) {
        const y = this.tall[this.j(z) * this.nx + this.i(x)];
        if (h < 1e8 && Math.abs(y - h) > 0.5) return false;
        h = y;
      }
    }
    return true;
  }
  path(ax: number, az: number, bx: number, bz: number, limit = 9000): number[][] | null {
    const s = this.nearest(ax, az),
      e = this.nearest(bx, bz);
    if (!s || !e) return null;
    if (this.straight(s[0], s[1], e[0], e[1])) return [[e[0], e[1]]];
    const S = this.j(s[1]) * this.nx + this.i(s[0]),
      G = this.j(e[1]) * this.nx + this.i(e[0]),
      gi = G % this.nx,
      gj = (G / this.nx) | 0,
      nx = this.nx,
      run = ++this.run;
    this.hn = 0;
    this.g[S] = 0;
    this.mark[S] = run;
    this.from[S] = -1;
    const h = (k: number) => {
      const dx = Math.abs((k % nx) - gi),
        dy = Math.abs(((k / nx) | 0) - gj);
      return dx + dy - 0.586 * Math.min(dx, dy);
    };
    this.push(S, h(S));
    let n = 0,
      best = S,
      bh = h(S),
      found = false;
    while (this.hn && n++ < limit) {
      const k = this.pop();
      if (this.closed[k] === run) continue;
      this.closed[k] = run;
      if (k === G) {
        found = true;
        best = k;
        break;
      }
      const i = k % nx,
        j = (k / nx) | 0;
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const a = i + di,
            b = j + dj;
          if (a < 0 || b < 0 || a >= nx || b >= this.nz) continue;
          const q = b * nx + a;
          if (!this.w[q] || this.closed[q] === run) continue;
          if (di && dj && (!this.w[j * nx + a] || !this.w[b * nx + i])) continue;
          if (this.tall && Math.abs(this.tall[q] - this.tall[k]) > this.rise) continue;
          const g = this.g[k] + (di && dj ? 1.414 : 1) * (1 + this.cost[q] * 0.1);
          if (this.mark[q] !== run || g < this.g[q]) {
            this.mark[q] = run;
            this.g[q] = g;
            this.from[q] = k;
            const hh = h(q);
            if (hh < bh) {
              bh = hh;
              best = q;
            }
            this.push(q, g + hh);
          }
        }
    }
    this.expanded = n;
    const P: number[][] = [];
    let k = best;
    while (k !== -1 && k !== S) {
      P.push([this.cx(k % nx), this.cz((k / nx) | 0)]);
      k = this.from[k];
    }
    P.reverse();
    if (!P.length) return found ? [[e[0], e[1]]] : null;
    if (found) P[P.length - 1] = [e[0], e[1]];
    // string pulling
    const o: number[][] = [];
    let cx = s[0],
      cz = s[1],
      a = 0;
    while (a < P.length) {
      let b = Math.min(P.length - 1, a + 20);
      while (b > a && !this.straight(cx, cz, P[b][0], P[b][1])) b--;
      o.push(P[b]);
      cx = P[b][0];
      cz = P[b][1];
      a = b + 1;
    }
    return o;
  }
}
