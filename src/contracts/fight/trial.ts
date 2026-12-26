/** The small arc of the second proof on `/gevecht2/`: what the player starts with and what fighting brings. */
import type { ChallengeId, ItemId, Share } from '../vocabulary.ts';
import type { FigureId } from './vocabulary.ts';

export interface TrialReward {
  points?: number;
  figures?: readonly FigureId[];
  items?: readonly ItemId[];
}
export interface TrialStep {
  boss: ChallengeId;
  /** Share of his life that has to go in one attempt: a quarter, half, three quarters, or 1 for the win. */
  at: Share;
  gives: TrialReward;
}
/** The save keeps the furthest attempt per boss; everything earned follows from that and this list. */
export interface TrialArc {
  /** Points at the very start. */
  points: number;
  steps: readonly TrialStep[];
}
