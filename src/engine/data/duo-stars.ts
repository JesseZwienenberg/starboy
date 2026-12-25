import type { DuoStarDef } from '../../contracts/index.ts';
import { rule } from './build-helpers.ts';

/** One on every border of the sky. They only work with both parts in the row. */
export const duoStars: readonly DuoStarDef[] = [
  { id: 'padel-running', regions: ['padel', 'running'], effects: [rule('duoOverflow', { from: 'vibora', to: 'diesel', share: 0.5 })] },
  { id: 'running-swimming', regions: ['running', 'swimming'], effects: [rule('duoOverflow', { from: 'diesel', to: 'swimmer', share: 0.5 })] },
  { id: 'swimming-crossfit', regions: ['swimming', 'crossfit'], effects: [rule('duoOverflow', { from: 'swimmer', to: 'smith', share: 0.5 })] },
  { id: 'crossfit-food', regions: ['crossfit', 'food'], effects: [rule('duoOverflow', { from: 'smith', to: 'cook', share: 0.5 })] },
  { id: 'food-sleep', regions: ['food', 'sleep'], effects: [rule('duoOverflow', { from: 'cook', to: 'sleeper', share: 0.4 })] },
  { id: 'padel-sleep', regions: ['padel', 'sleep'], effects: [rule('duoWhileIdle', { strong: 'vibora', idle: 'sleeper', gain: 0.35 })] },
];
