import type { Effect } from './effects.ts';
import type { ChallengeId, DayKey, ItemId, PartId } from './vocabulary.ts';

export type ItemLevel = 1 | 2 | 3 | 4 | 5;
/** At these levels the player picks one of two changes. */
export type ItemChoiceLevel = 3 | 5;

export interface ItemDef {
  id: ItemId;
  /** Carried by a part, or by the player. */
  slot: 'part' | 'self';
  /** Left out: any part may carry it. Effects without a `part` then work on the carrier. */
  onlyFor?: PartId;
  /** Effects at levels 1 to 5, without the choices. Each entry replaces the one before. */
  levels: readonly [
    readonly Effect[], readonly Effect[], readonly Effect[], readonly Effect[], readonly Effect[],
  ];
  /** Effects added by the choice made at that level. */
  choices: Readonly<Record<ItemChoiceLevel, readonly [readonly Effect[], readonly Effect[]]>>;
  /** Dropped by beating this boss for the first time. */
  fromBoss?: ChallengeId;
}

export interface OwnedItem {
  item: ItemId;
  level: ItemLevel;
  /** Index of the change picked at that level. */
  choices: Partial<Record<ItemChoiceLevel, 0 | 1>>;
}

export type MomentShape = 'drop' | 'leaf' | 'shell' | 'key' | 'feather' | 'stone';

/**
 * An item the player made of a good day. Its ability comes from the ordinary item
 * `effectOf`, so it needs no rules of its own. It exists only on the phone:
 * never in code, tests, examples or logs.
 */
export interface MomentItem {
  /** Always starts with `moment-`. */
  id: ItemId;
  title: string;
  day: DayKey;
  shape: MomentShape;
  effectOf: ItemId;
}
