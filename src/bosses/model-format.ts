/**
 * The file format of a boss model (`public/models/*.bin`). Written by
 * `tools/models/encode.ts`, read here, in the browser as well as in Node.
 *
 *   4 bytes  'SBM1'
 *   4 bytes  length of the JSON header, little endian
 *   JSON     `ModelHeader`
 *   rest     deflate-raw of the arrays, see `readPayload`
 *
 * Every number is stored as the difference with a prediction, low bytes apart
 * from high bytes, because that is what deflate squeezes best.
 */
export const MODEL_MAGIC = 'SBM1';

/** x, y, z, part, sway: an eye moves along with the part it sits on. */
export type Eye = readonly [x: number, y: number, z: number, part: number, sway: number];

/** A flat face that something can be written on. `right` and `up` are half its size. */
export interface FaceFrame {
  center: readonly [number, number, number];
  right: readonly [number, number, number];
  up: readonly [number, number, number];
}

export interface ModelHeader {
  vertices: number;
  triangles: number;
  stars: number;
  links: number;
  /** Position = `origin + step * stored whole number`. */
  origin: readonly [number, number, number];
  step: number;
  eyes: readonly Eye[];
  face?: FaceFrame;
}

export interface BossModel {
  positions: Float32Array;
  indices: Uint16Array;
  /** Which part of the body a point belongs to: a head of the hydra, a loose sheet. */
  part: Uint8Array;
  /** How far a point moves along with the swaying, 0 to 255. */
  sway: Uint8Array;
  /** Seams between stones, folds in paper, 0 to 255. */
  mark: Uint8Array;
  /** Points that carry a star, and the pairs of them (indices into `stars`) joined by a line. */
  stars: Uint16Array;
  links: Uint16Array;
  eyes: readonly Eye[];
  face?: FaceFrame;
}

export const zigzag = (value: number): number => (value < 0 ? -2 * value - 1 : 2 * value);
export const unzigzag = (value: number): number => (value % 2 ? -(value + 1) / 2 : value / 2);

export async function decodeModel(file: ArrayBuffer): Promise<BossModel> {
  const start = new Uint8Array(file, 0, 4);
  if (String.fromCharCode(...start) !== MODEL_MAGIC) throw new Error('Not a Starboy model');
  const headerLength = new DataView(file).getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 8, headerLength))) as ModelHeader;
  const packed = new Blob([new Uint8Array(file, 8 + headerLength)]);
  const stream = packed.stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return readPayload(header, new Uint8Array(await new Response(stream).arrayBuffer()));
}

function readPayload(header: ModelHeader, bytes: Uint8Array): BossModel {
  let at = 0;
  const words = (count: number): Uint16Array => {
    const out = new Uint16Array(count);
    for (let i = 0; i < count; i++) out[i] = bytes[at + i]! | (bytes[at + count + i]! << 8);
    at += 2 * count;
    return out;
  };
  const differences = (count: number): Uint8Array => {
    const out = new Uint8Array(count);
    let value = 0;
    for (let i = 0; i < count; i++) out[i] = value = (value + bytes[at + i]!) & 255;
    at += count;
    return out;
  };

  const { vertices, triangles, origin, step } = header;
  const positions = new Float32Array(vertices * 3);
  for (let axis = 0; axis < 3; axis++) {
    const stored = words(vertices);
    let value = 0;
    for (let i = 0; i < vertices; i++) {
      value += unzigzag(stored[i]!);
      positions[i * 3 + axis] = origin[axis]! + value * step;
    }
  }
  // An index counts back from the first point not used yet; 0 is that point itself.
  const indices = words(triangles * 3);
  let next = 0;
  for (let i = 0; i < indices.length; i++) {
    const back = indices[i]!;
    indices[i] = next - back;
    if (back === 0) next++;
  }
  const part = differences(vertices);
  const sway = differences(vertices);
  const mark = differences(vertices);
  const stars = words(header.stars);
  const links = words(header.links * 2);
  if (at !== bytes.length) throw new Error('Starboy model is damaged');
  return {
    positions, indices, part, sway, mark, stars, links, eyes: header.eyes,
    ...(header.face && { face: header.face }),
  };
}
