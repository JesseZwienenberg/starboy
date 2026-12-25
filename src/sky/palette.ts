import type { RegionId } from '../contracts/index.ts';

/** The colour of each region, wherever it is drawn. */
export const REGION_COLORS: Readonly<Record<RegionId, string>> = {
  padel: '#c3e645',
  running: '#ff8638',
  swimming: '#2fb4f2',
  crossfit: '#f2455c',
  sleep: '#9b7cff',
  food: '#ffc83a',
};

/** Fine lines, rings and titles. */
export const GOLD = '#eebf78';
/** What is not lit yet. */
export const COOL = '#8797c4';
