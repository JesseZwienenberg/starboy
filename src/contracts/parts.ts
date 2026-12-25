import type { ForceVec, PartId, RegionId } from './vocabulary.ts';

/** What a part passes on to the next one in the row, within the same tick. */
export const LINK_IDS = ['spin', 'rhythm', 'oxygen', 'heat', 'calm', 'nourishment'] as const;
export type LinkId = (typeof LINK_IDS)[number];

export interface PartDef {
  id: PartId;
  region: RegionId;
  /** What it makes per tick when fresh. */
  output: ForceVec;
  /** Rest it makes per tick when fresh. */
  rest: number;
  /** Fatigue per tick of work, as a share. */
  fatigue: number;
  link: LinkId;
}
