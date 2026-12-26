import type { DamageType } from './vocabulary.ts';

export type StatGroup = 'offence' | 'defence' | 'resources';

const OFFENCE = [
  /** Scales weapon-like damage: the basic attack and abilities that say so. */
  'power',
  /** Scales everything else abilities do, healing and shields included. */
  'abilityPower',
  /** Basic attacks per second. */
  'attackSpeed',
  /** Shortens cooldowns: 0.25 makes them 1 / 1.25 as long. */
  'haste',
  /** Fills the crit meter by this much per hit. A full meter makes the next hit a critical one: never chance. */
  'critChance',
  /** Extra damage of a critical hit; 0.5 is half as much again. */
  'critDamage',
  'armorPierce',
  'resistPierce',
  /** How fast a status builds up on a foe. */
  'statusPower',
  'statusDuration',
  /** How fast the balance of a foe goes down. Out of balance, he drops his attack and takes more damage. */
  'breakPower',
] as const;

const DEFENCE = [
  'maxHp',
  'regen',
  'healPower',
  /** Share of damage done that comes back as life. */
  'lifesteal',
  /** Against impact. Strong against many small hits, weak against one huge one. */
  'armor',
  /** Fills the evasion meter by this much per incoming hit that can be evaded. A full meter evades it whole. */
  'evasion',
  /** Holds hits before life does and comes back by itself after a while without a hit. */
  'maxShield',
  'shieldRecharge',
  /** Seconds without a hit before the shield comes back. Less is better. */
  'shieldWait',
  /** Share of a hit that does not land now but drips in over some seconds, and can be cleared in the meantime. */
  'delay',
  /** How much an active guard stops on top of what the ability says. */
  'guardPower',
] as const;

const RESOURCES = [
  'maxBreath', 'breathRegen',
  'maxFocus', 'focusGain', 'startFocus',
  /** Fatigue per use of an element. Less is better. */
  'fatigueGain',
  'fatigueRecovery',
  /** How strong the thing is that an element passes on. */
  'linkPower',
  /** Seconds the next element stays lit. */
  'chainTime',
  'dodgeCharges',
  /** Seconds per dodge. Less is better. */
  'dodgeRecharge',
] as const;

export type PlainStat = (typeof OFFENCE)[number] | (typeof DEFENCE)[number] | (typeof RESOURCES)[number];
/** Impact has no resistance: that is what armor is for. */
export type StatId = PlainStat | `damage:${DamageType}` | `resist:${Exclude<DamageType, 'impact'>}`;

export const PLAIN_STATS: Readonly<Record<StatGroup, readonly PlainStat[]>> = {
  offence: OFFENCE, defence: DEFENCE, resources: RESOURCES,
};

export interface StatDef {
  id: StatId;
  group: StatGroup;
  /** What the Heart gives. */
  base: number;
  /** Hard limits, for the few stats that would break the game without one. */
  min?: number;
  max?: number;
  show: 'number' | 'percent' | 'perSecond' | 'seconds';
  lessIsBetter?: true;
}

/** Every stat with its value: the sheet the player can open at any time. */
export type StatSheet = Readonly<Record<StatId, number>>;

/** What a change to the build does to the sheet. Never compared with a boss: the player works that out. */
export interface StatChange {
  stat: StatId;
  before: number;
  after: number;
}
