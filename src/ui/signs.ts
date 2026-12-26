import type { Force, MomentShape, PartId, RegionId } from '../contracts/index.ts';
import { FORCE_SIGNS, PART_SIGNS } from '../run/signs.ts';
import { REGION_COLORS } from '../sky/palette.ts';
import { s } from './dom.ts';

const SHAPE: Readonly<Record<MomentShape, string>> = {
  drop: 'M12 3c4 6 6 8 6 12a6 6 0 0 1-12 0c0-4 2-6 6-12Z',
  leaf: 'M5 19C4 9 10 4 20 4c0 10-5 16-15 15ZM5 19 14 10',
  shell: 'M12 20 3 11c1-5 5-7 9-7s8 2 9 7ZM12 20V4M12 20 7 6M12 20l5-14',
  key: 'M8 4a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM11.500 12l8.500 8.500M16 16.500l2.500-2.500',
  feather: 'M4 20 15 9M6 18c-1-8 5-14 14-14 0 9-6 15-14 14ZM9 15h5',
  stone: 'M7 6l7-2 6 6-2 8-9 2-6-7ZM7 6l4 6 9-2M11 12l-2 8',
};

const SIGN = {
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6 6 18',
  search: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13ZM15.500 15.500 21 21',
  menu: 'M4 7h16M4 12h16M4 17h16',
  chest: 'M4 11V8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v3M3 11h18v9H3ZM10 11v4h4v-4',
  star: 'M12 2.500 14.300 9.700 21.500 12l-7.200 2.300L12 21.500l-2.300-7.200L2.500 12l7.200-2.300Z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  arrow: 'M4 12h15M14 7l5 5-5 5',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  swap: 'M4 8h15l-4-4M20 16H5l4 4',
  play: 'M7 4.500 19 12 7 19.500Z',
  skip: 'M5 5l9 7-9 7ZM18 5v14',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  dust: 'M8 3l1.200 3.800L13 8 9.200 9.200 8 13 6.800 9.200 3 8l3.800-1.200ZM17 11l1 3 3 1-3 1-1 3-1-3-3-1 3-1ZM8 17v.01M12 21v.01M20 5v.01',
  self: 'M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM12 9v7M12 16l-4 5M12 16l4 5M6 12l6-1 6 1',
  whole: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 1v4M12 19v4M1 12h4M19 12h4',
  check: 'M5 12.500 10 17.500 20 7',
  undo: 'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3',
} as const;
export type SignId = keyof typeof SIGN;

export const draw = (path: string, size: number, color?: string) =>
  s('svg', { viewBox: '0 0 24 24', width: size, height: size, class: 'sign', 'aria-hidden': 'true', ...(color ? { style: `color:${color}` } : {}) }, s('path', { d: path }));

export const PART_REGION: Readonly<Record<PartId, RegionId>> = {
  vibora: 'padel', diesel: 'running', swimmer: 'swimming', smith: 'crossfit', sleeper: 'sleep', cook: 'food',
};
export const REGION_PART: Readonly<Record<RegionId, PartId>> = {
  padel: 'vibora', running: 'diesel', swimming: 'swimmer', crossfit: 'smith', sleep: 'sleeper', food: 'cook',
};
export const FORCE_COLORS: Readonly<Record<Force, string>> = {
  strength: REGION_COLORS.crossfit, tempo: REGION_COLORS.running, breath: REGION_COLORS.swimming, focus: REGION_COLORS.sleep,
};
export const partColor = (part: PartId) => REGION_COLORS[PART_REGION[part]];
export const forcePath = (force: Force) => FORCE_SIGNS[force];

export const sign = (id: SignId, size = 24) => draw(SIGN[id], size);
export const forceSign = (force: Force, size = 20) => draw(FORCE_SIGNS[force], size, FORCE_COLORS[force]);
export const partSign = (part: PartId, size = 30) => draw(PART_SIGNS[part], size, partColor(part));
export const shapeSign = (shape: MomentShape, size = 28) => draw(SHAPE[shape], size);
