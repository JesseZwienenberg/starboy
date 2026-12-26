import type { Sign } from '../../contracts/fight/index.ts';
import { s } from '../dom.ts';
import { draw } from '../signs.ts';
import type { AbilityKind } from './answers.ts';

/** What an ability is for, so its place, name and colour are not all there is to go by. Lines on 24 by 24. */
const KIND: Readonly<Record<AbilityKind, string>> = {
  /** A step aside. */
  evade: 'M14 4.500a2 2 0 1 0 0 .01M12.500 8.500 9 13l4 2.500-1 5M9 13l-4 1M12.500 8.500l4 3 3-1M3 6h4M2 9.500h4',
  /** A shield. */
  guard: 'M12 3l7.500 2.700v5.800c0 4.700-3 7.700-7.500 9.500-4.500-1.800-7.500-4.800-7.500-9.500V5.700Z',
  /** A hand that stops. */
  interrupt: 'M8 12.500V6a1.500 1.500 0 0 1 3 0v5M11 10.500V4.500a1.500 1.500 0 0 1 3 0v6M14 10.500V6a1.500 1.500 0 0 1 3 0v8.500c0 3.500-2.300 6-5.500 6-2.700 0-4-1.200-5.200-3.300L4 13.500c-.6-1.200 1-2.300 2-1.200l2 2.200',
  /** A bubble. */
  shield: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17ZM7.500 10a5 5 0 0 1 3.500-3',
  heal: 'M12 20C5.500 15.500 3.500 12 3.500 8.800A4.300 4.300 0 0 1 12 7.600a4.300 4.300 0 0 1 8.500 1.200C20.500 12 18.500 15.500 12 20ZM12 10v5M9.500 12.500h5',
  breath: 'M3 9.500h10.500a2.900 2.900 0 1 0-2.800-3.700M3 13.200h15a2.700 2.700 0 1 1-2.600 3.500M3 16.900h7.300a2 2 0 1 1-1.900 2.600',
  speed: 'M5 5.500l6.500 6.500L5 18.500M12.500 5.500L19 12l-6.500 6.500',
  /** A blow that cracks what it hits. */
  heavy: 'M12 2.500l2 6 6-2.500-3 5.500 5 3-6 .5.500 6.500-4.500-4.500-4.500 4.500.500-6.500-6-.5 5-3L4 6l6 2.500Z',
  spell: 'M12 3l1.800 6.200L20 11l-6.200 1.800L12 19l-1.800-6.200L4 11l6.200-1.800ZM19 17v4M17 19h4',
  /** A slash. */
  strike: 'M20 3.500C17 11 11.500 17 4 20.500M20 3.500C14 6 8.500 9.500 5.500 14',
  burst: 'M12 2.500 14.300 9.700 21.500 12l-7.200 2.300L12 21.500l-2.300-7.200L2.500 12l7.200-2.300Z',
};
export const kindSign = (kind: AbilityKind, size = 22) => draw(KIND[kind], size);

/** The two bars of standing still. */
export const pauseSign = (size = 20) => draw('M8 5v14M16 5v14', size);

/** The four signs, bold enough to tell apart in a row of three at a glance. Filled where the others are lines. */
const MARK: Readonly<Record<Sign | 'any', string>> = {
  /** A slash. */
  strike: 'M20.500 2.500C18.500 11.500 12.500 18.500 3 21.500 8.500 16 12 11 13.500 6.500 16 5.500 18.500 4 20.500 2.500Z',
  /** A mask with two eyes. */
  craft: 'M2.500 7c3.500-1.500 6.500-1 9.500.8C15 6 18 5.500 21.500 7c.5 5.500-2 10-6 10-1.700 0-2.700-1.200-3.500-2.200-.8 1-1.800 2.200-3.500 2.200-4 0-6.500-4.500-6-10ZM5.700 11c1.500 1.800 3 1.800 4.200.5-1-1.300-2.700-1.500-4.200-.5ZM18.300 11c-1.500 1.800-3 1.800-4.200.5 1-1.300 2.700-1.500 4.200-.5Z',
  /** A shield. */
  guard: 'M12 2l8.500 3v6.500c0 5-3.300 8.500-8.500 10.500-5.200-2-8.500-5.500-8.500-10.500V5Z',
  /** The moon. */
  breathe: 'M15.500 2.800A9.500 9.500 0 1 0 21.200 15 8 8 0 0 1 15.500 2.800Z',
  any: 'M12 1.800 14.600 9.400 22.200 12l-7.600 2.600L12 22.200l-2.600-7.600L1.800 12l7.600-2.600Z',
};
export const signMark = (of: Sign | 'any', size = 20) =>
  s('svg', { viewBox: '0 0 24 24', width: size, height: size, class: `mark mark-${of}`, 'aria-hidden': 'true' }, s('path', { d: MARK[of], 'fill-rule': 'evenodd' }));
