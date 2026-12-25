import { MeshoptSimplifier } from 'meshoptimizer';
import type { Eye, FaceFrame } from '../../src/bosses/model-format.ts';

export type Vec3 = readonly [number, number, number];

/** A model while it is being made: plain lists that are easy to add to. */
export interface Mesh {
  positions: number[];
  indices: number[];
  part: number[];
  sway: number[];
  mark: number[];
  eyes: Eye[];
  face?: FaceFrame;
}

export const emptyMesh = (): Mesh => ({ positions: [], indices: [], part: [], sway: [], mark: [], eyes: [] });

export function append(target: Mesh, extra: Mesh): void {
  const offset = target.positions.length / 3;
  for (const value of extra.positions) target.positions.push(value);
  for (const index of extra.indices) target.indices.push(index + offset);
  for (const channel of ['part', 'sway', 'mark'] as const) {
    for (const value of extra[channel]) target[channel].push(value);
  }
  target.eyes.push(...extra.eyes);
}

/** The same series of numbers on every run, so a rebuilt model is the same file. */
export function randomFrom(seed: number): (low?: number, high?: number) => number {
  let state = seed;
  return (low = 0, high = 1) => {
    state = (state * 16807) % 2147483647;
    return low + (state / 2147483647) * (high - low);
  };
}

export function vertexNormals(positions: ArrayLike<number>, indices: ArrayLike<number>): Float32Array {
  const normals = new Float32Array(positions.length);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t]! * 3, b = indices[t + 1]! * 3, c = indices[t + 2]! * 3;
    const ux = positions[b]! - positions[a]!, uy = positions[b + 1]! - positions[a + 1]!, uz = positions[b + 2]! - positions[a + 2]!;
    const vx = positions[c]! - positions[a]!, vy = positions[c + 1]! - positions[a + 1]!, vz = positions[c + 2]! - positions[a + 2]!;
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const corner of [a, b, c]) for (let k = 0; k < 3; k++) normals[corner + k]! += n[k]!;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i]!, normals[i + 1]!, normals[i + 2]!) || 1;
    for (let k = 0; k < 3; k++) normals[i + k]! /= length;
  }
  return normals;
}

/** Drops loose crumbs: groups of connected triangles smaller than `minimum`, and unused points. */
export function dropCrumbs(mesh: Mesh, minimum: number): Mesh {
  const count = mesh.positions.length / 3;
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  const root = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
    return i;
  };
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const a = root(mesh.indices[t]!);
    parent[root(mesh.indices[t + 1]!)] = a;
    parent[root(mesh.indices[t + 2]!)] = a;
  }
  const size = new Int32Array(count);
  for (let t = 0; t < mesh.indices.length; t += 3) size[root(mesh.indices[t]!)]!++;
  const renamed = new Int32Array(count).fill(-1);
  const out: Mesh = { ...emptyMesh(), eyes: mesh.eyes, ...(mesh.face && { face: mesh.face }) };
  for (let t = 0; t < mesh.indices.length; t += 3) {
    if (size[root(mesh.indices[t]!)]! < minimum) continue;
    for (let k = 0; k < 3; k++) {
      const i = mesh.indices[t + k]!;
      if (renamed[i] === -1) {
        renamed[i] = out.part.length;
        out.positions.push(mesh.positions[i * 3]!, mesh.positions[i * 3 + 1]!, mesh.positions[i * 3 + 2]!);
        out.part.push(mesh.part[i]!);
        out.sway.push(mesh.sway[i]!);
        out.mark.push(mesh.mark[i]!);
      }
      out.indices.push(renamed[i]!);
    }
  }
  return out;
}

/** Fewer triangles where the surface is flat, while faces, edges and seams stay sharp. */
export async function simplify(mesh: Mesh, triangles: number): Promise<Mesh> {
  await MeshoptSimplifier.ready;
  const marks = Float32Array.from(mesh.mark, (value) => value / 255);
  const [indices] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(mesh.indices), Float32Array.from(mesh.positions), 3, marks, 1, [0.4], null, triangles * 3, 0.02);
  return dropCrumbs({ ...mesh, indices: [...indices] }, 1);
}
