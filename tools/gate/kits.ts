/**
 * What a player carries besides points when a boss is their next goal. Taken from four
 * players of `tools/simulate`, at the moment they had these points.
 */
import { createHash } from 'node:crypto';
import type { ChallengeId, ItemId, ItemLevel, RegionId } from '../../src/contracts/index.ts';
import { items } from '../../src/content/items.ts';

export interface Kit {
  points: number;
  items: readonly ItemId[];
  level: ItemLevel;
  /** Points that are not plain. */
  colors: readonly (RegionId | 'white')[];
  /** Their stars have joined the sky. */
  beaten: readonly ChallengeId[];
}

const ordinary: readonly ItemId[] = [
  'wet-towel', 'bike-bag', 'last-banana', 'grandmas-scarf', 'loose-lace', 'borrowed-pen', 'spare-key', 'creased-ticket',
];
const round: Kit['colors'] = ['padel', 'running', 'white', 'crossfit', 'swimming', 'sleep', 'food'];

export const KITS = {
  'tennis-player': { points: 35, items: ordinary.slice(0, 3), level: 2, colors: round.slice(0, 1), beaten: [] },
  'the-wall': { points: 55, items: [...ordinary, 'old-racket'], level: 3, colors: round.slice(0, 4), beaten: ['tennis-player'] },
  'empty-page': {
    points: 72, items: [...ordinary, 'old-racket', 'loose-brick'], level: 3, colors: round, beaten: ['tennis-player', 'the-wall'],
  },
  'eight-headed': {
    points: 92, items: [...ordinary, 'old-racket', 'loose-brick', 'blank-sheet', 'fifth-ball', 'left-glove'], level: 3,
    colors: [...round, ...round.slice(0, 6)], beaten: ['tennis-player', 'the-wall', 'empty-page'],
  },
  /** For one build against every boss. Few players have this much with 45 points. */
  everything: { points: 45, items: [...ordinary, 'old-racket'], level: 3, colors: round.slice(0, 4), beaten: ['tennis-player'] },
} satisfies Record<string, Kit>;
export type KitId = keyof typeof KITS;

/** Changes with every number of an item and with every kit, so a test can ask for a new measurement. */
export const kitsDigest = (): string => createHash('sha256').update(JSON.stringify([items, KITS])).digest('hex').slice(0, 8);
