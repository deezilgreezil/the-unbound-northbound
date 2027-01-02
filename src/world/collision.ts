import { clamp } from '../core/math';
/** Static world made of upright boxes (any yaw) and cylinders in a hash grid. Chosen over a general physics engine: it is deterministic, tiny, needs no WebAssembly, and runs a phone's whole AI crowd in a fraction of a millisecond. */
export interface Col {
  id: number;
  kind: 0 | 1;
  x: number;
  z: number;
  hx: number;
  hz: number;
  r: number;
  c: number;
  s: number;
  y0: number;
  y1: number;
  solid: boolean;
  sight: boolean;
  shot: boolean;
  /** stops the eye that follows him, and nothing else: roofs, hoods, anything overhead */
  lens: boolean;
  walk: boolean;
  vault: boolean;
  surf: string;
  on: boolean;
  tag?: string;
  stamp: number;
}
export interface Hit {
  t: number;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  col: Col | null;
}
const CS = 4;
export class Collision {
  cols: Col[] = [];
  grid = new Map<number, Col[]>();
  ground: (x: number, z: number) => number = () => 0;
  private st = 0;
  bounds = { x0: -60, x1: 60, z0: -220, z1: 140 };
  private key(i: number, j: number) {
    return (i + 512) * 2048 + (j + 1024);
  }
  add(o: Partial<Col> & { x: number; z: number; y0: number; y1: number }): Col {
    const yaw = (o as any).yaw || 0;
    const c: Col = {
      id: this.cols.length,
      kind: 0,
      hx: 0.5,
      hz: 0.5,
      r: 0,
      c: Math.cos(yaw),
      s: Math.sin(yaw),
      solid: true,
      sight: true,
      shot: true,
      lens: false,
      walk: false,
      vault: false,
      surf: 'wood',
      on: true,
      stamp: 0,
      ...o,
    } as Col;
    this.cols.push(c);
    const e = c.kind ? c.r : Math.hypot(c.hx, c.hz);
    for (let i = Math.floor((c.x - e) / CS); i <= Math.floor((c.x + e) / CS); i++)
      for (let j = Math.floor((c.z - e) / CS); j <= Math.floor((c.z + e) / CS); j++) {
        const k = this.key(i, j);
        let a = this.grid.get(k);
        if (!a) this.grid.set(k, (a = []));
        a.push(c);
      }
    return c;
  }
  near(x: number, z: number, r: number, f: (c: Col) => void) {
    this.st++;
    for (let i = Math.floor((x - r) / CS); i <= Math.floor((x + r) / CS); i++)
      for (let j = Math.floor((z - r) / CS); j <= Math.floor((z + r) / CS); j++) {
        const a = this.grid.get(this.key(i, j));
        if (a)
          for (const c of a)
            if (c.stamp !== this.st && c.on) {
              c.stamp = this.st;
              f(c);
            }
      }
  }
  /** highest walkable surface not above y+step */
  floor(x: number, z: number, y: number, step = 0.45, r = 0.12) {
    let h = this.ground(x, z);
    let surf = '';
    this.near(x, z, r, (c) => {
      if (!c.walk || c.y1 > y + step || c.y1 < h) return;
      const dx = x - c.x,
        dz = z - c.z;
      if (c.kind) {
        if (dx * dx + dz * dz < (c.r + r) ** 2) {
          h = c.y1;
          surf = c.surf;
        }
      } else {
        const lx = dx * c.c - dz * c.s,
          lz = dx * c.s + dz * c.c;
        if (Math.abs(lx) < c.hx + r && Math.abs(lz) < c.hz + r) {
          h = c.y1;
          surf = c.surf;
        }
      }
    });
    return { h, surf };
  }
  /** slide an upright capsule out of everything it touches; returns the collider pushed hardest */
  resolve(p: { x: number; y: number; z: number }, r: number, h: number, step = 0.45): Col | null {
    let touched: Col | null = null;
    for (let it = 0; it < 4; it++) {
      let moved = false;
      this.near(p.x, p.z, r, (c) => {
        if (!c.solid || c.y1 <= p.y + step || c.y0 >= p.y + h) return;
        const dx = p.x - c.x,
          dz = p.z - c.z;
        if (c.kind) {
          const d = Math.hypot(dx, dz),
            m = c.r + r;
          if (d < m) {
            const k = d > 1e-5 ? (m - d) / d : 1;
            p.x += (d > 1e-5 ? dx : 1) * k;
            p.z += dz * k;
            touched = c;
            moved = true;
          }
        } else {
          const lx = dx * c.c - dz * c.s,
            lz = dx * c.s + dz * c.c;
          const qx = clamp(lx, -c.hx, c.hx),
            qz = clamp(lz, -c.hz, c.hz);
          let ex = lx - qx,
            ez = lz - qz;
          const d = Math.hypot(ex, ez);
          if (d >= r) return;
          let ox: number, oz: number;
          if (d > 1e-5) {
            ox = (ex / d) * (r - d);
            oz = (ez / d) * (r - d);
          } else {
            const px = c.hx - Math.abs(lx),
              pz = c.hz - Math.abs(lz);
            if (px < pz) {
              ox = Math.sign(lx || 1) * (px + r);
              oz = 0;
            } else {
              ox = 0;
              oz = Math.sign(lz || 1) * (pz + r);
            }
          }
          p.x += ox * c.c + oz * c.s;
          p.z += -ox * c.s + oz * c.c;
          touched = c;
          moved = true;
        }
      });
      if (!moved) break;
    }
    p.x = clamp(p.x, this.bounds.x0, this.bounds.x1);
    p.z = clamp(p.z, this.bounds.z0, this.bounds.z1);
    return touched;
  }
  /** ease a ball out of whatever would show its inside */
  ease(p: { x: number; y: number; z: number }, r: number) {
    for (let it = 0; it < 2; it++)
      this.near(p.x, p.z, r, (c) => {
        if (!(c.shot || c.lens) || p.y <= c.y0 - r || p.y >= c.y1 + r) return;
        const dx = p.x - c.x,
          dz = p.z - c.z;
        if (c.kind) {
          const d = Math.hypot(dx, dz),
            m = c.r + r;
          if (d < m && d > 1e-4 && p.y > c.y0 && p.y < c.y1) {
            p.x += (dx / d) * (m - d);
            p.z += (dz / d) * (m - d);
          }
          return;
        }
        const lx = dx * c.c - dz * c.s,
          lz = dx * c.s + dz * c.c,
          ex = lx - clamp(lx, -c.hx, c.hx),
          ey = p.y - clamp(p.y, c.y0, c.y1),
          ez = lz - clamp(lz, -c.hz, c.hz),
          d = Math.hypot(ex, ey, ez);
        if (d >= r || d < 1e-4) return;
        const k = (r - d) / d;
        p.x += (ex * c.c + ez * c.s) * k;
        p.y += ey * k;
        p.z += (-ex * c.s + ez * c.c) * k;
      });
  }
  blocked(x: number, z: number, y: number, r: number, h = 1.5, step = 0.45) {
    let b = false;
    this.near(x, z, r, (c) => {
      if (b || !c.solid || c.y1 <= y + step || c.y0 >= y + h) return;
      const dx = x - c.x,
        dz = z - c.z;
      if (c.kind) b = dx * dx + dz * dz < (c.r + r) ** 2;
      else {
        const lx = dx * c.c - dz * c.s,
          lz = dx * c.s + dz * c.c;
        const ex = Math.max(0, Math.abs(lx) - c.hx),
          ez = Math.max(0, Math.abs(lz) - c.hz);
        b = ex * ex + ez * ez < r * r;
      }
    });
    return b;
  }
  /** the inside of a cave is no set of boxes. What the lens must stay this side of, face by face */
  private skin = new Map<number, number[]>();
  private face: number[] = [];
  shell(p: ArrayLike<number>) {
    for (let i = 0; i + 8 < p.length; i += 9) {
      const at = this.face.length;
      for (let k = 0; k < 9; k++) this.face.push(p[i + k]);
      for (
        let a = Math.floor(Math.min(p[i], p[i + 3], p[i + 6]) / CS);
        a <= Math.floor(Math.max(p[i], p[i + 3], p[i + 6]) / CS);
        a++
      )
        for (
          let b = Math.floor(Math.min(p[i + 2], p[i + 5], p[i + 8]) / CS);
          b <= Math.floor(Math.max(p[i + 2], p[i + 5], p[i + 8]) / CS);
          b++
        ) {
          const k = this.key(a, b),
            l = this.skin.get(k);
          if (l) l.push(at);
          else this.skin.set(k, [at]);
        }
    }
  }
  private pierce(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, grow: number): Hit | null {
    let best = max + grow,
      hit: Hit | null = null;
    const F = this.face,
      x1 = ox + dx * best,
      z1 = oz + dz * best;
    for (let a = Math.floor(Math.min(ox, x1) / CS); a <= Math.floor(Math.max(ox, x1) / CS); a++)
      for (let b = Math.floor(Math.min(oz, z1) / CS); b <= Math.floor(Math.max(oz, z1) / CS); b++) {
        const l = this.skin.get(this.key(a, b));
        if (!l) continue;
        for (const i of l) {
          const ax = F[i + 3] - F[i],
            ay = F[i + 4] - F[i + 1],
            az = F[i + 5] - F[i + 2],
            bx = F[i + 6] - F[i],
            by = F[i + 7] - F[i + 1],
            bz = F[i + 8] - F[i + 2];
          let nx = ay * bz - az * by,
            ny = az * bx - ax * bz,
            nz = ax * by - ay * bx;
          const D = -(dx * nx + dy * ny + dz * nz);
          if (Math.abs(D) < 1e-9) continue;
          const qx = ox - F[i],
            qy = oy - F[i + 1],
            qz = oz - F[i + 2],
            t = (qx * nx + qy * ny + qz * nz) / D;
          if (t < 1e-4 || t >= best) continue;
          const cx = qy * dz - qz * dy,
            cy = qz * dx - qx * dz,
            cz = qx * dy - qy * dx,
            u = (bx * cx + by * cy + bz * cz) / D,
            v = -(ax * cx + ay * cy + az * cz) / D;
          if (u < 0 || v < 0 || u + v > 1) continue;
          const len = Math.hypot(nx, ny, nz) * Math.sign(D),
            at = Math.max(0.02, t - grow);
          nx /= len;
          ny /= len;
          nz /= len;
          best = t;
          hit = { t: at, x: ox + dx * at, y: oy + dy * at, z: oz + dz * at, nx, ny, nz, col: null };
        }
      }
    return hit;
  }
  /** mask: 'shot' | 'sight' | 'solid' */
  ray(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    max: number,
    mask: 'shot' | 'sight' | 'solid' | 'lens' = 'shot',
    terrain = true,
    grow = 0,
  ): Hit | null {
    let best = max,
      hit: Hit | null = null;
    const st = ++this.st;
    const L = Math.hypot(dx, dz);
    const test = (c: Col) => {
      if (c.stamp === st || !c.on || !(c[mask] || (mask === 'lens' && c.shot))) return;
      c.stamp = st;
      const rx = ox - c.x,
        rz = oz - c.z;
      let t0 = 0,
        t1 = best,
        cy0 = c.y0 - grow,
        cy1 = c.y1 + grow,
        cr = c.r + grow,
        nx = 0,
        ny = 0,
        nz = 0; // slabs
      if (Math.abs(dy) < 1e-9) {
        if (oy < cy0 || oy > cy1) return;
      } else {
        let a = (cy0 - oy) / dy,
          b = (cy1 - oy) / dy,
          s = -1;
        if (a > b) {
          const q = a;
          a = b;
          b = q;
          s = 1;
        }
        if (a > t0) {
          t0 = a;
          ny = s;
        }
        if (b < t1) t1 = b;
        if (t0 > t1) return;
      }
      if (c.kind) {
        const A = dx * dx + dz * dz,
          B = rx * dx + rz * dz,
          C = rx * rx + rz * rz - cr * cr;
        if (A < 1e-9) {
          if (C > 0) return;
        } else {
          const D = B * B - A * C;
          if (D < 0) return;
          const q = Math.sqrt(D),
            a = (-B - q) / A,
            b = (-B + q) / A;
          if (a > t0) {
            t0 = a;
            ny = 0;
            nx = (rx + dx * a) / cr;
            nz = (rz + dz * a) / cr;
          }
          if (b < t1) t1 = b;
          if (t0 > t1) return;
        }
      } else {
        const lx = rx * c.c - rz * c.s,
          lz = rx * c.s + rz * c.c,
          ex = dx * c.c - dz * c.s,
          ez = dx * c.s + dz * c.c;
        for (let k = 0; k < 2; k++) {
          const o = k ? lz : lx,
            d = k ? ez : ex,
            h = (k ? c.hz : c.hx) + grow;
          if (Math.abs(d) < 1e-9) {
            if (Math.abs(o) > h) return;
            continue;
          }
          let a = (-h - o) / d,
            b = (h - o) / d,
            s = -1;
          if (a > b) {
            const q = a;
            a = b;
            b = q;
            s = 1;
          }
          if (a > t0) {
            t0 = a;
            ny = 0;
            if (k) {
              nx = s * c.s;
              nz = s * c.c;
            } else {
              nx = s * c.c;
              nz = -s * c.s;
            }
          }
          if (b < t1) t1 = b;
          if (t0 > t1) return;
        }
      }
      if (t0 > 1e-4 && t0 < best) {
        best = t0;
        hit = { t: t0, x: ox + dx * t0, y: oy + dy * t0, z: oz + dz * t0, nx, ny, nz, col: c };
      }
    };
    // walk the grid
    if (grow) {
      // a ball can touch what stands in the next square over
      const e = grow + 0.01,
        x0 = Math.min(ox, ox + dx * max) - e,
        x1 = Math.max(ox, ox + dx * max) + e,
        z0 = Math.min(oz, oz + dz * max) - e,
        z1 = Math.max(oz, oz + dz * max) + e;
      for (let i = Math.floor(x0 / CS); i <= Math.floor(x1 / CS); i++)
        for (let j = Math.floor(z0 / CS); j <= Math.floor(z1 / CS); j++) this.grid.get(this.key(i, j))?.forEach(test);
    } else if (L < 1e-6) {
      const a = this.grid.get(this.key(Math.floor(ox / CS), Math.floor(oz / CS)));
      a?.forEach(test);
    } else {
      let i = Math.floor(ox / CS),
        j = Math.floor(oz / CS);
      const si = Math.sign(dx) || 1,
        sj = Math.sign(dz) || 1;
      const tdx = Math.abs(CS / dx),
        tdz = Math.abs(CS / dz);
      let tx = Math.abs(dx) < 1e-9 ? 1e9 : ((i + (si > 0 ? 1 : 0)) * CS - ox) / dx,
        tz = Math.abs(dz) < 1e-9 ? 1e9 : ((j + (sj > 0 ? 1 : 0)) * CS - oz) / dz;
      let t = 0;
      while (t <= best) {
        const a = this.grid.get(this.key(i, j));
        if (a) for (const c of a) test(c);
        if (tx < tz) {
          t = tx;
          tx += tdx;
          i += si;
        } else {
          t = tz;
          tz += tdz;
          j += sj;
        }
      }
    }
    if (mask === 'lens' && this.face.length) {
      const q = this.pierce(ox, oy, oz, dx, dy, dz, best, grow);
      if (q && q.t < best) {
        hit = q;
        best = q.t;
      }
    }
    if (terrain) {
      const n = Math.max(2, Math.ceil(best / 0.9));
      let pt = 0;
      for (let k = 1; k <= n; k++) {
        const t = (best * k) / n;
        if (oy + dy * t < this.ground(ox + dx * t, oz + dz * t)) {
          let a = pt,
            b = t;
          for (let q = 0; q < 6; q++) {
            const m = (a + b) / 2;
            if (oy + dy * m < this.ground(ox + dx * m, oz + dz * m)) b = m;
            else a = m;
          }
          hit = { t: a, x: ox + dx * a, y: oy + dy * a, z: oz + dz * a, nx: 0, ny: 1, nz: 0, col: null };
          break;
        }
        pt = t;
      }
    }
    return hit;
  }
  clear(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    mask: 'shot' | 'sight' | 'solid' | 'lens' = 'sight',
  ) {
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      L = Math.hypot(dx, dy, dz) || 1e-6;
    const h = this.ray(ax, ay, az, dx / L, dy / L, dz / L, L - 0.05, mask);
    return !h;
  }
}
