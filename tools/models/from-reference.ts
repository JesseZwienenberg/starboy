import bosses from '../../reference/stijl/bosses.js';
import type { Mesh } from './mesh.ts';

/** The two bosses of the style study, taken out of their 2 MB of text. */
export function fromReference(name: 'tennis' | 'hydra'): Mesh {
  const source = bosses[name];
  const words = (text: string): Uint16Array => {
    const bytes = Uint8Array.from(Buffer.from(text, 'base64'));
    return new Uint16Array(bytes.buffer);
  };
  const positions = Array.from(words(source.p), (value, i) =>
    source.lo[i % 3]! + (value / 65535) * (source.hi[i % 3]! - source.lo[i % 3]!));
  // One byte per point there: the head in the high half, the swaying in the low half.
  const packed = [...Buffer.from(source.k, 'base64')];
  const sways = name === 'hydra';
  return {
    positions,
    indices: [...words(source.i)],
    part: packed.map((value) => value >> 4),
    sway: packed.map((value) => (sways ? (value & 15) * 17 : 0)),
    mark: packed.map(() => 0),
    eyes: source.eyes.map(([x, y, z, part]) => [x!, y!, z!, part!, sways ? 255 : 0] as const),
  };
}
