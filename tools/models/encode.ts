import { deflateRawSync } from 'node:zlib';
import { MODEL_MAGIC, zigzag, type ModelHeader } from '../../src/bosses/model-format.ts';
import type { Constellation } from './constellation.ts';
import type { Mesh } from './mesh.ts';

const LARGEST = 65535;
/** Finer than anyone can see: a boss is about 13 high. */
const STEP = 0.002;

/** Neighbouring triangles after each other, so that most indices lie close to the previous ones. */
function walkTriangles(indices: readonly number[], vertices: number): number[] {
  const touching: number[][] = Array.from({ length: vertices }, () => []);
  const count = indices.length / 3;
  for (let i = 0; i < indices.length; i++) touching[indices[i]!]!.push(Math.floor(i / 3));
  const done = new Uint8Array(count);
  const seen = new Uint8Array(vertices);
  const out: number[] = [];
  const fan: number[] = [];
  let fanAt = 0;
  const take = (t: number): void => {
    done[t] = 1;
    const corners = [indices[t * 3]!, indices[t * 3 + 1]!, indices[t * 3 + 2]!];
    // Turning a triangle does not change it; a fixed start makes the pattern regular.
    const pivot = Math.max(0, corners.indexOf(fan[fanAt] ?? -1));
    for (let k = 0; k < 3; k++) {
      const v = corners[(pivot + k) % 3]!;
      out.push(v);
      if (!seen[v]) { seen[v] = 1; fan.push(v); }
    }
  };
  for (let t = 0; t < count; t++) {
    if (done[t]) continue;
    take(t);
    for (; fanAt < fan.length; fanAt++) {
      const pivot = fan[fanAt]!;
      // Around the point, each triangle next to the previous one.
      let open = touching[pivot]!.filter((n) => !done[n]);
      let edge = -1;
      while (open.length > 0) {
        const near = open.find((n) => [0, 1, 2].some((k) => indices[n * 3 + k] === edge)) ?? open[0]!;
        const at = [0, 1, 2].findIndex((k) => indices[near * 3 + k] === pivot);
        edge = indices[near * 3 + ((at + 2) % 3)]!;
        take(near);
        open = open.filter((n) => n !== near);
      }
    }
  }
  return out;
}

export function encodeModel(mesh: Mesh, sky: Constellation): Uint8Array {
  const vertices = mesh.positions.length / 3;
  if (vertices > LARGEST) throw new Error(`${vertices} points, ${LARGEST} is the most`);

  const order = walkTriangles(mesh.indices, vertices);
  const renamed = new Int32Array(vertices).fill(-1);
  const old: number[] = [];
  for (const v of order) if (renamed[v] === -1) renamed[v] = old.push(v) - 1;
  if (old.length !== vertices) throw new Error('The mesh has points without a triangle');

  const origin = [Infinity, Infinity, Infinity] as [number, number, number];
  const far = [-Infinity, -Infinity, -Infinity];
  mesh.positions.forEach((value, i) => {
    origin[i % 3] = Math.min(origin[i % 3]!, value);
    far[i % 3] = Math.max(far[i % 3]!, value);
  });
  const step = Math.max(STEP, ...far.map((value, i) => (value - origin[i]!) / 32767));

  const bytes: number[] = [];
  const words = (values: readonly number[]): void => {
    for (const value of values) if (value < 0 || value > LARGEST) throw new Error(`${value} does not fit`);
    for (const value of values) bytes.push(value & 255);
    for (const value of values) bytes.push(value >> 8);
  };
  const differences = (values: readonly number[]): void => {
    let previous = 0;
    for (const value of values) { bytes.push((value - previous) & 255); previous = value; }
  };

  for (let axis = 0; axis < 3; axis++) {
    let previous = 0;
    words(old.map((v) => {
      const value = Math.round((mesh.positions[v * 3 + axis]! - origin[axis]!) / step);
      const difference = zigzag(value - previous);
      previous = value;
      return difference;
    }));
  }
  let next = 0;
  words(order.map((v) => {
    const back = next - renamed[v]!;
    if (back === 0) next++;
    return back;
  }));
  differences(old.map((v) => mesh.part[v]!));
  differences(old.map((v) => mesh.sway[v]!));
  differences(old.map((v) => mesh.mark[v]!));
  words(sky.stars.map((v) => renamed[v]!));
  words(sky.links.flat());

  const header: ModelHeader = {
    vertices, triangles: mesh.indices.length / 3, stars: sky.stars.length, links: sky.links.length,
    origin, step, eyes: mesh.eyes, ...(mesh.face && { face: mesh.face }),
  };
  const json = new TextEncoder().encode(JSON.stringify(header));
  const packed = deflateRawSync(Uint8Array.from(bytes), { level: 9 });
  const file = new Uint8Array(8 + json.length + packed.length);
  file.set(new TextEncoder().encode(MODEL_MAGIC), 0);
  new DataView(file.buffer).setUint32(4, json.length, true);
  file.set(json, 8);
  file.set(packed, 8 + json.length);
  return file;
}
