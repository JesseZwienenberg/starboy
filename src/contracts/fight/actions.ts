/**
 * What can happen in a fight, as data. Abilities, stars, items, reactions and boss
 * attacks are all made of these steps, so a new one never needs new code.
 */
import type { Share } from '../vocabulary.ts';
import type { Effect } from './effects.ts';
import type { AilmentId, DamageType, ElementId, Resource, StatusId, Ticks } from './vocabulary.ts';

/** `base + power x stat + abilityPower x stat`. */
export interface Amount {
  base?: number;
  power?: number;
  abilityPower?: number;
  /** Share of the player's own maximum life, shield or armor, for builds that hit with their defence. */
  ofMaxHp?: number;
  ofMaxShield?: number;
  ofArmor?: number;
}

export type WhichElement = 'self' | 'next' | 'previous' | 'mostTired' | 'all' | ElementId;

export type PlayerStep =
  | {
      do: 'damage'; type: DamageType; amount: Amount;
      /** Left out: 1. The amount is per hit. */
      hits?: number;
      /** Left out: the chosen foe. */
      to?: 'target' | 'all';
      /** Left out: 1. How hard it is on the balance of the foe. */
      breaks?: number;
      /** Left out: 1. How much status it builds up. */
      builds?: number;
      /** More damage for each of these on the foe. */
      perStatus?: { status: StatusId; bonus: Share };
      /** More damage while the foe is open or out of balance: worth saving for. */
      whenOpen?: Share;
    }
  | { do: 'status'; status: StatusId; buildUp: number; to?: 'target' | 'all' }
  /** Uses up a status and does what was left of it at once. */
  | { do: 'burstStatus'; status: StatusId | 'any'; factor: number }
  /** Everything evadable misses. */
  | { do: 'evade'; ticks: Ticks }
  /** Everything guardable is reduced; `riposte` runs once when it stops something. */
  | { do: 'guard'; share: Share; ticks: Ticks; riposte?: readonly PlayerStep[] }
  /** Stops an interruptible windup with at most this strength. */
  | { do: 'interrupt'; strength: 1 | 2 | 3 }
  | { do: 'heal'; amount: Amount }
  | { do: 'shield'; amount: Amount }
  /** Removes delayed damage; `heals` is the share of it that comes back as life. */
  | { do: 'clearDelayed'; share: Share; heals?: Share }
  | { do: 'cureAilment'; ailment: AilmentId | 'any' }
  | { do: 'gain'; resource: Resource; amount: number }
  | { do: 'rest'; element: WhichElement; share: Share }
  | { do: 'speedUp'; element: WhichElement; ticks: Ticks }
  /** Lights the figures that went dark. */
  | { do: 'relight' }
  /** His next blow does this much less. The strongest one counts. */
  | { do: 'weaken'; share: Share }
  /**
   * Effects for a while. The same buff again renews it and adds a stack up to `stacks`.
   * `uses`: it also ends after this many abilities that it changed.
   */
  | { do: 'buff'; id: string; effects: readonly Effect[]; ticks: Ticks; stacks?: number; uses?: number };

export type BossStep =
  | { do: 'ailment'; ailment: AilmentId; ticks: Ticks }
  | { do: 'drain'; resource: Resource; amount: number }
  /** One ability cannot be used for a while. Announced from the start of the windup. */
  | { do: 'lock'; which: 'lastUsed' | 'longestUnused' | 'nextInChain'; ticks: Ticks }
  | { do: 'tire'; element: WhichElement; share: Share }
  | { do: 'healFoe'; share: Share }
  | { do: 'armorFoe'; armor: number; ticks: Ticks }
  | { do: 'reviveFoe'; share: Share }
  | { do: 'breakChain' };
