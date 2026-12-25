import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { drawConstellation } from '../../tools/models/constellation.ts';
import { encodeModel } from '../../tools/models/encode.ts';
import { ellipsoid, surface } from '../../tools/models/shapes.ts';
import { FIRST_BOSS_IDS } from '../contracts/index.ts';
import { decodeModel } from './model-format.ts';

const bufferOf = (bytes: Uint8Array): ArrayBuffer => Uint8Array.from(bytes).buffer;

describe('the model format', () => {
  it('gives back the shape that went in', async () => {
    const egg = surface(ellipsoid([0, 3, 0], [1.5, 2, 1]), {
      low: [-2, 0, -2], high: [2, 6, 2], cell: 0.2, slack: 0.3,
      describe: (x, y) => ({ part: x > 0 ? 3 : 0, sway: y / 6, mark: 1 }),
    });
    egg.eyes.push([0.1, 4, 1, 3, 1]);
    const back = await decodeModel(bufferOf(encodeModel(egg, drawConstellation(egg, { seed: 1, count: 20, apart: 0.5 }))));

    // Points come back in another order, so compare the corners of all triangles.
    const corners = (positions: ArrayLike<number>, indices: ArrayLike<number>, extra: ArrayLike<number>): string[] => {
      const all: string[] = [];
      for (let i = 0; i < indices.length; i += 3) {
        const three = [0, 1, 2].map((k) => {
          const v = indices[i + k]!;
          return [0, 1, 2].map((axis) => Math.round((positions[v * 3 + axis]! + 10) / 0.05)).join() + ':' + extra[v];
        });
        const first = three.indexOf([...three].sort()[0]!);
        all.push([...three.slice(first), ...three.slice(0, first)].join(' '));
      }
      return all.sort();
    };
    // Rounded to the step of the file first, so that both sides round the same way.
    const low = [0, 1, 2].map((axis) => Math.min(...egg.positions.filter((_, i) => i % 3 === axis)));
    const stored = egg.positions.map((value, i) => low[i % 3]! + Math.round((value - low[i % 3]!) / 0.002) * 0.002);
    expect(back.indices.length).toBeGreaterThan(1000);
    expect(corners(back.positions, back.indices, back.part)).toEqual(corners(stored, egg.indices, egg.part));
    expect(back.eyes).toEqual(egg.eyes);
    expect(back.stars.length).toBeGreaterThan(5);
  });

  it('refuses a file that is something else', async () => {
    await expect(decodeModel(bufferOf(new TextEncoder().encode('<!doctype html>')))).rejects.toThrow('Not a Starboy model');
  });
});

describe.each(FIRST_BOSS_IDS)('the model of %s', (name) => {
  it('is small, whole and stands where the camera looks', async () => {
    const file = await readFile(new URL(`../../public/models/${name}.bin`, import.meta.url));
    expect(file.length).toBeLessThan(400 * 1024);
    const model = await decodeModel(bufferOf(file));
    const points = model.positions.length / 3;
    expect(model.indices.every((i) => i < points)).toBe(true);
    expect(model.stars.every((i) => i < points)).toBe(true);
    expect(model.links.every((i) => i < model.stars.length)).toBe(true);
    expect(model.stars.length).toBeGreaterThan(150);
    expect(model.eyes.length).toBeGreaterThan(1);
    const heights = model.positions.filter((_, i) => i % 3 === 1);
    const top = heights.reduce((a, b) => Math.max(a, b)), bottom = heights.reduce((a, b) => Math.min(a, b));
    expect(top).toBeGreaterThan(11);
    expect(top).toBeLessThan(13.5);
    expect(bottom).toBeLessThan(0.5);
  });
});
