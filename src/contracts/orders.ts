import type { Force, PartId, Share } from './vocabulary.ts';

export type OrderCondition =
  | { if: 'reserveBelow'; share: Share }
  /** Left out `part`: any part. */
  | { if: 'partTired'; part?: PartId }
  | { if: 'firstPhase' }
  | { if: 'lastPhase' }
  | { if: 'phaseWants'; force: Force }
  | { if: 'stockFull'; force: Force };

export type OrderAction =
  /** Mainly deliver this force. */
  | { do: 'deliver'; force: Force }
  /** Take it easy: tired parts rest sooner. */
  | { do: 'save' }
  | { do: 'rest'; part: PartId }
  /** Everything works, tired or not. */
  | { do: 'allOut' }
  /** Do not trade or spend stock beyond what the phase asks. */
  | { do: 'keepStock' };

export interface Order {
  when: OrderCondition;
  then: OrderAction;
}

/** Most important first. Each tick the first order whose condition holds is the one that counts. */
export type Orders = readonly [] | readonly [Order] | readonly [Order, Order] | readonly [Order, Order, Order];
