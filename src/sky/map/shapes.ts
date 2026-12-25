import type { ChallengeId, RegionId } from '../../contracts/index.ts';

/** Points and lines around 0,0 with y up. Points stay within about 1 of the middle. */
export interface Shape {
  points: readonly (readonly [x: number, y: number])[];
  lines: readonly (readonly [from: number, to: number])[];
}

/** A small constellation with room for a special star. */
export interface Motif extends Shape {
  hub: readonly [x: number, y: number];
  /** Points the special star is tied to. */
  hubLines: readonly number[];
}

/** Every region repeats its own figure, so you can tell where you are by shape as well as colour. */
export const MOTIFS: Readonly<Record<RegionId, Motif>> = {
  /** A racket. */
  padel: {
    points: [[0, -1.05], [-0.62, -0.2], [-0.6, 0.6], [0, 1], [0.6, 0.6], [0.62, -0.2]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]],
    hub: [0, 0.2], hubLines: [1, 4],
  },
  /** A flame. */
  running: {
    points: [[0, -0.95], [-0.78, -0.4], [-0.62, 0.38], [0.05, 1.1], [0.42, 0.36], [0.8, -0.32]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]],
    hub: [-0.06, -0.12], hubLines: [2, 5],
  },
  /** Two waves. */
  swimming: {
    points: [[-1, -0.62], [-0.2, -0.88], [0.72, -0.5], [-0.72, 0.5], [0.2, 0.88], [1, 0.62]],
    lines: [[0, 1], [1, 2], [2, 5], [5, 4], [4, 3], [3, 0]],
    hub: [0, 0], hubLines: [1, 4],
  },
  /** A hammer. */
  crossfit: {
    points: [[0, -1.12], [0, -0.42], [-0.85, -0.22], [-0.85, 0.72], [0.85, 0.72], [0.85, -0.22]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1]],
    hub: [0, 0.26], hubLines: [3, 5],
  },
  /** A crescent with a star between its horns. */
  sleep: {
    points: [[0.55, -0.92], [-0.35, -0.8], [-0.9, 0], [-0.35, 0.8], [0.55, 0.92], [-0.16, 0]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]],
    hub: [0.62, 0], hubLines: [5],
  },
  /** A pan with something rising from it. */
  food: {
    points: [[-0.86, 0.12], [-0.6, -0.72], [0.28, -0.72], [0.52, 0.12], [1.2, 0.42], [-0.62, 0.95]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [0, 5]],
    hub: [0.05, 0.78], hubLines: [3, 5],
  },
};

export interface BossFigure extends Shape {
  region: RegionId;
  /** The point that is tied to the rest of the sky. */
  root: number;
}

/** What is left in the sky of a beaten boss. Any other boss gets `ANY_BOSS` in a region that is still free. */
export const BOSS_FIGURES: Readonly<Record<ChallengeId, BossFigure>> = {
  /** Someone about to serve. */
  'tennis-player': {
    region: 'padel', root: 0,
    points: [[0.1, -1.05], [0.05, -0.25], [-0.65, 0], [0.7, 0.05], [0.15, 0.4], [-0.95, 0.75], [-0.5, 1.25]],
    lines: [[0, 1], [1, 2], [1, 3], [1, 4], [2, 5], [5, 6]],
  },
  /** Stacked stones. */
  'the-wall': {
    region: 'running', root: 0,
    points: [[0, -0.9], [-1, -0.55], [1, -0.55], [-0.85, 0.35], [0.05, 0.1], [0.9, 0.35], [0, 1]],
    lines: [[0, 1], [0, 2], [1, 3], [0, 4], [2, 5], [3, 4], [4, 5], [3, 6], [6, 5]],
  },
  /** A sheet with a folded corner. */
  'empty-page': {
    region: 'sleep', root: 0,
    points: [[-0.1, -1.1], [-0.85, -0.85], [-0.7, 0.85], [0.2, 1.1], [0.25, 0.5], [0.85, 0.4], [0.75, -0.95]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [3, 5], [5, 6], [6, 0]],
  },
  /** Necks from one body. */
  'eight-headed': {
    region: 'crossfit', root: 0,
    points: [[0, -1], [0, -0.25], [-0.95, 0.2], [-0.6, 0.85], [0.05, 1.1], [0.65, 0.8], [0.95, 0.15]],
    lines: [[0, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6]],
  },
};

export const ANY_BOSS: Omit<BossFigure, 'region'> = {
  root: 0,
  points: [[0, -1], [-0.8, -0.35], [0.8, -0.35], [-0.5, 0.55], [0.5, 0.55], [0, 0], [0, 1.1]],
  lines: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 6], [4, 6], [0, 5]],
};
