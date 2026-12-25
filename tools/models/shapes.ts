/**
 * Shapes as distance functions: negative inside, positive outside. Bodies are
 * made by melting them together, and `surface` turns the result into triangles.
 */
import { emptyMesh, type Mesh, type Vec3 } from './mesh.ts';

export type Shape = (x: number, y: number, z: number) => number;

export const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (from: number, to: number, value: number): number => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
/** Zigzag between -1 and 1 with period 1: a pleat. */
export const zigzagWave = (t: number): number => 4 * Math.abs(t - Math.floor(t) - 0.5) - 1;

/** Melts two shapes together over a width of `k`. */
export const blend = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
/** Cuts `b` out of `a`, with a rounded edge. */
export const carve = (a: number, b: number, k: number): number => -blend(-a, b, k);

export const ellipsoid = ([cx, cy, cz]: Vec3, [rx, ry, rz]: Vec3): Shape => (x, y, z) => {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const k1 = Math.hypot(px / rx, py / ry, pz / rz);
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};

/** A limb: a line with a radius that changes along the way. */
export const limb = (a: Vec3, b: Vec3, ra: number, rb: number): Shape => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], square = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = clamp((px * dx + py * dy + pz * dz) / square);
    return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - lerp(ra, rb, t);
  };
};

/** A block with rounded edges, turned around y, x and z in that order. */
export const block = (center: Vec3, half: Vec3, round: number, turn: Vec3 = [0, 0, 0]): Shape => {
  const [cx, sx] = [Math.cos(turn[0]), Math.sin(turn[0])];
  const [cy, sy] = [Math.cos(turn[1]), Math.sin(turn[1])];
  const [cz, sz] = [Math.cos(turn[2]), Math.sin(turn[2])];
  return (x, y, z) => {
    let px = x - center[0], py = y - center[1], pz = z - center[2];
    [px, py] = [cz * px + sz * py, cz * py - sz * px];
    [py, pz] = [cx * py + sx * pz, cx * pz - sx * py];
    [px, pz] = [cy * px - sy * pz, cy * pz + sy * px];
    const qx = Math.abs(px) - half[0] + round, qy = Math.abs(py) - half[1] + round, qz = Math.abs(pz) - half[2] + round;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
  };
};

/** Repeatable noise: the same whole numbers always give the same value from 0 to 1. */
export function hash(x: number, y: number, z: number, salt = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483629) ^ Math.imul(salt, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 1597334677);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export function noise(x: number, y: number, z: number, salt = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fade = (t: number): number => t * t * (3 - 2 * t);
  const fx = fade(x - ix), fy = fade(y - iy), fz = fade(z - iz);
  const row = (j: number, k: number): number => lerp(hash(ix, iy + j, iz + k, salt), hash(ix + 1, iy + j, iz + k, salt), fx);
  return lerp(lerp(row(0, 0), row(1, 0), fy), lerp(row(0, 1), row(1, 1), fy), fz);
}

export interface Stone {
  /** Distance to the seam with the nearest other stone. */
  seam: number;
  /** Position measured from the heart of the stone. */
  x: number; y: number; z: number;
  /** Which stone: whole numbers for `hash`. */
  id: Vec3;
}

const hearts = new Float64Array(27 * 4);

/** Divides space into irregular stones of about size 1. */
export function stoneAt(x: number, y: number, z: number): Stone {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let own = 0;
  for (let n = 0, i = ix - 1; i <= ix + 1; i++) for (let j = iy - 1; j <= iy + 1; j++) for (let k = iz - 1; k <= iz + 1; k++, n += 4) {
    const dx = x - i - 0.1 - 0.8 * hash(i, j, k, 1);
    const dy = y - j - 0.1 - 0.8 * hash(i, j, k, 2);
    const dz = z - k - 0.1 - 0.8 * hash(i, j, k, 3);
    hearts[n] = dx; hearts[n + 1] = dy; hearts[n + 2] = dz;
    hearts[n + 3] = dx * dx + dy * dy + dz * dz;
    if (hearts[n + 3]! < hearts[own + 3]!) own = n;
  }
  const hx = hearts[own]!, hy = hearts[own + 1]!, hz = hearts[own + 2]!, d = hearts[own + 3]!;
  let seam = 9;
  for (let n = 0; n < hearts.length; n += 4) {
    if (n === own) continue;
    const ax = hearts[n]! - hx, ay = hearts[n + 1]! - hy, az = hearts[n + 2]! - hz;
    seam = Math.min(seam, (hearts[n + 3]! - d) / (2 * Math.sqrt(ax * ax + ay * ay + az * az)));
  }
  const n = own / 4;
  return { seam, x: hx, y: hy, z: hz, id: [ix - 1 + Math.floor(n / 9), iy - 1 + (Math.floor(n / 3) % 3), iz - 1 + (n % 3)] };
}

/** Spares work: far from the ball around it, a shape only needs to say that it is far. */
export const within = (center: Vec3, radius: number, shape: Shape): Shape => (x, y, z) => {
  const away = Math.hypot(x - center[0], y - center[1], z - center[2]) - radius;
  return away > 1 ? away : shape(x, y, z);
};

export interface SurfaceOptions {
  low: Vec3;
  high: Vec3;
  /** Size of one grid cell. */
  cell: number;
  /** How far the shape may be off as a distance; blocks further away than this are skipped. */
  slack: number;
  describe(x: number, y: number, z: number): { part: number; sway: number; mark: number };
}

/** Triangles around a shape: one point per grid cell the surface passes through ("surface nets"). */
export function surface(shape: Shape, { low, high, cell, slack, describe }: SurfaceOptions): Mesh {
  const B = 8;
  const size = low.map((from, i) => Math.ceil((high[i]! - from) / cell / B) * B + 1) as [number, number, number];
  const [nx, ny, nz] = size;
  const index = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  const values = new Float32Array(nx * ny * nz).fill(NaN);
  const reach = (B * cell * Math.sqrt(3)) / 2 + slack;
  const busy: Vec3[] = [];
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
    const middle = shape(low[0] + (i + B / 2) * cell, low[1] + (j + B / 2) * cell, low[2] + (k + B / 2) * cell);
    if (Math.abs(middle) > reach) continue;
    busy.push([i, j, k]);
    for (let c = k; c <= k + B; c++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++) {
      const at = index(a, b, c);
      if (Number.isNaN(values[at]!)) values[at] = shape(low[0] + a * cell, low[1] + b * cell, low[2] + c * cell);
    }
  }

  const mesh = emptyMesh();
  const pointOf = new Int32Array(values.length).fill(-1);
  const corner = (i: number): Vec3 => [i & 1, (i >> 1) & 1, (i >> 2) & 1];
  const eachCell = (visit: (i: number, j: number, k: number) => void): void => {
    for (const [i, j, k] of busy) {
      for (let c = k; c < k + B; c++) for (let b = j; b < j + B; b++) for (let a = i; a < i + B; a++) visit(a, b, c);
    }
  };
  eachCell((i, j, k) => {
    const v: number[] = [];
    let inside = 0;
    for (let n = 0; n < 8; n++) {
      const [a, b, c] = corner(n);
      v.push(values[index(i + a, j + b, k + c)]!);
      if (v[n]! < 0) inside++;
    }
    if (inside === 0 || inside === 8) return;
    const sum = [0, 0, 0];
    let crossings = 0;
    for (let n = 0; n < 8; n++) for (const bit of [1, 2, 4]) {
      const m = n | bit;
      if (m === n || v[n]! < 0 === v[m]! < 0) continue;
      const t = v[n]! / (v[n]! - v[m]!);
      const p = corner(n), q = corner(m);
      for (let axis = 0; axis < 3; axis++) sum[axis]! += lerp(p[axis]!, q[axis]!, t);
      crossings++;
    }
    const cellAt = [i, j, k];
    const point = sum.map((total, axis) => low[axis]! + (cellAt[axis]! + total / crossings) * cell) as [number, number, number];
    pointOf[index(i, j, k)] = mesh.part.length;
    const { part, sway, mark } = describe(...point);
    mesh.positions.push(...point);
    mesh.part.push(part);
    mesh.sway.push(Math.round(255 * clamp(sway)));
    mesh.mark.push(Math.round(255 * clamp(mark)));
  });

  // Every grid line that crosses the surface gives a square between its four cells.
  const steps = [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as const;
  eachCell((i, j, k) => {
    const here = values[index(i, j, k)]! < 0;
    for (let axis = 0; axis < 3; axis++) {
      const [dx, dy, dz] = steps[axis]!;
      if (here === values[index(i + dx, j + dy, k + dz)]! < 0) continue;
      const [ax, ay, az] = steps[(axis + 1) % 3]!, [bx, by, bz] = steps[(axis + 2) % 3]!;
      if ((axis === 0 ? j && k : axis === 1 ? i && k : i && j) === 0) continue;
      const quad = [
        pointOf[index(i, j, k)]!, pointOf[index(i - ax, j - ay, k - az)]!,
        pointOf[index(i - ax - bx, j - ay - by, k - az - bz)]!, pointOf[index(i - bx, j - by, k - bz)]!,
      ] as const;
      if (quad.some((p) => p < 0)) continue;
      const [a, b, c, d] = here ? quad : [quad[3], quad[2], quad[1], quad[0]];
      mesh.indices.push(a, b, c, a, c, d);
    }
  });
  return mesh;
}
