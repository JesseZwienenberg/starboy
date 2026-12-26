import type { FightSkyMap, FightStarDef } from '../../contracts/fight/index.ts';
import { REGION_IDS, type RegionId, type StarId } from '../../contracts/index.ts';
import { HEART, letter } from './common.ts';

type Place = readonly [x: number, y: number];

interface Drawing {
  /** Places for small stars. */
  small: readonly Place[];
  lines: readonly (readonly [from: number, to: number])[];
  /** The small star that is tied to the Heart. */
  entry: number;
  /** One big star within the figure and one at the edge. Both are side branches: nobody has to take a rule with a price to get past. */
  near: { at: Place; ties: readonly number[] };
  far: { at: Place; ties: readonly number[] };
  /** The way to the next region: a small star here and one over there. */
  next: readonly [here: number, there: number];
}

const AROUND = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]] as const;

/** Drawn by hand, in the figures of the large sky. The near star costs 3 points and the far one 5. */
const DRAWINGS: Readonly<Record<RegionId, Drawing>> = {
  /** A racket. */
  padel: {
    small: [[0, 2.02], [-0.76, 3.06], [-0.73, 4.03], [0, 4.52], [0.73, 4.03], [0.76, 3.06]],
    lines: AROUND, entry: 0,
    near: { at: [0, 3.54], ties: [1, 5] }, far: { at: [0, 5.5], ties: [3] }, next: [1, 4],
  },
  /** A flame. */
  running: {
    small: [[-2.86, 0.49], [-3.81, 1.16], [-3.61, 2.11], [-2.8, 2.99], [-2.35, 2.09], [-1.88, 1.26]],
    lines: AROUND, entry: 5,
    near: { at: [-2.93, 1.5], ties: [0, 4] }, far: { at: [-4.5, 2.62], ties: [2] }, next: [0, 4],
  },
  /** Two waves. */
  swimming: {
    small: [[-4.08, -2.41], [-3.1, -2.72], [-1.98, -2.26], [-3.74, -1.04], [-2.61, -0.58], [-1.64, -0.89]],
    lines: [[0, 1], [1, 2], [2, 5], [5, 4], [4, 3], [3, 0]], entry: 5,
    near: { at: [-2.86, -1.65], ties: [2, 4] }, far: { at: [-4.92, -2.9], ties: [0] }, next: [2, 3],
  },
  /** A hammer. */
  crossfit: {
    small: [[0, -4.67], [0, -3.81], [-1.04, -3.57], [-1.04, -2.42], [1.04, -2.42], [1.04, -3.57]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1]], entry: 3,
    near: { at: [0, -2.98], ties: [2, 4] }, far: { at: [0, -5.62], ties: [0] }, next: [4, 1],
  },
  /** A pan with something rising from it. */
  food: {
    small: [[1.81, -1.5], [2.13, -2.53], [3.2, -2.53], [3.49, -1.5], [4.32, -1.14], [2.1, -0.49]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [0, 5]], entry: 5,
    near: { at: [2.92, -0.7], ties: [0] }, far: { at: [5.3, -1.4], ties: [4] }, next: [5, 1],
  },
  /** A crescent with a star between its horns. */
  sleep: {
    small: [[3.53, 0.53], [2.43, 0.67], [1.76, 1.65], [2.43, 2.63], [3.53, 2.77], [2.66, 1.65]],
    lines: AROUND, entry: 1,
    near: { at: [3.61, 1.65], ties: [0, 5] }, far: { at: [4.4, 3.36], ties: [4] }, next: [2, 5],
  },
};

/**
 * The piece of tree for the second proof: 48 places that never move. Every region takes two big stars, the
 * near one first, and as many kinds of small stars as there are, in the order given.
 */
export function trialSky(defs: readonly FightStarDef[]): FightSkyMap {
  const stars: FightSkyMap['stars'][number][] = [];
  const paths: [StarId, StarId][] = [];
  const small = (region: RegionId, index: number) => `trial.${region}.${letter(index)}`;
  REGION_IDS.forEach((region, turn) => {
    const { small: places, lines, entry, near, far, next } = DRAWINGS[region];
    const kinds = defs.filter((def) => def.kind === 'small' && def.regions.includes(region));
    const big = defs.filter((def) => def.kind === 'big' && def.regions[0] === region);
    if (!kinds.length || kinds.length > places.length || big.length !== 2) {
      throw new Error(`${region} has room for 1 to ${places.length} kinds of small stars and 2 big ones, not ${kinds.length} and ${big.length}`);
    }
    places.forEach(([x, y], i) => stars.push({ id: small(region, i), star: kinds[i % kinds.length]!.id, region, x, y }));
    paths.push([HEART, small(region, entry)]);
    for (const [a, b] of lines) paths.push([small(region, a), small(region, b)]);
    [near, far].forEach(({ at: [x, y], ties }, i) => {
      const id = `trial.${region}.${i ? 'far' : 'near'}`;
      stars.push({ id, star: big[i]!.id, region, x, y });
      for (const tie of ties) paths.push([small(region, tie), id]);
    });
    paths.push([small(region, next[0]), small(REGION_IDS[(turn + 1) % REGION_IDS.length]!, next[1])]);
  });
  return { stars, paths };
}
