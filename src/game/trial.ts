/** The small arc of the second proof: what every step brings, and what a player has by now. */
import type { FigureId, TrialArc, TrialStep } from '../contracts/fight/index.ts';
import type { ChallengeId, ItemId, Share } from '../contracts/index.ts';

const step = (boss: ChallengeId, at: Share, figure: FigureId, item: ItemId): TrialStep =>
  ({ boss, at, gives: { points: 2, figures: [figure], items: [item] } });

/**
 * Every step brings the same three things, so there is one rule to remember. What comes early at one boss helps
 * against the next quarter of him; the wins bring what is useful against the other one.
 */
export const trialArc: TrialArc = {
  points: 12,
  steps: [
    step('tennis-player', 0.25, 'feint', 'loose-lace'),
    step('tennis-player', 0.5, 'false-bottom', 'old-racket'),
    step('tennis-player', 0.75, 'triple', 'cardboard-fan'),
    step('tennis-player', 1, 'quiet-force', 'spare-key'),
    step('the-wall', 0.25, 'wave-break', 'loose-brick'),
    step('the-wall', 0.5, 'trap', 'kitchen-timer'),
    step('the-wall', 0.75, 'masterpiece', 'silent-whistle'),
    step('the-wall', 1, 'fortress', 'half-cup'),
  ],
};

/** The furthest attempt per boss: the share of his life that went, and 1 only for a win. */
export type TrialReached = Readonly<Partial<Record<ChallengeId, Share>>>;

export interface TrialEarned {
  points: number;
  figures: readonly FigureId[];
  items: readonly ItemId[];
  /** Still to earn, in the order of the arc. */
  ahead: readonly TrialStep[];
}

const isReached = (step: TrialStep, reached: TrialReached) => (reached[step.boss] ?? 0) >= step.at;

export function trialEarned(reached: TrialReached, arc: TrialArc = trialArc): TrialEarned {
  const done = arc.steps.filter((step) => isReached(step, reached));
  return {
    points: done.reduce((sum, { gives }) => sum + (gives.points ?? 0), arc.points),
    figures: done.flatMap(({ gives }) => gives.figures ?? []),
    items: done.flatMap(({ gives }) => gives.items ?? []),
    ahead: arc.steps.filter((step) => !isReached(step, reached)),
  };
}

/** Never goes down: a worse attempt changes nothing. */
export const trialReach = (reached: TrialReached, boss: ChallengeId, share: Share): TrialReached =>
  ({ ...reached, [boss]: Math.max(reached[boss] ?? 0, share) });

/** What one attempt brought, for the result screen. */
export const trialGained = (before: TrialReached, after: TrialReached, arc: TrialArc = trialArc): readonly TrialStep[] =>
  arc.steps.filter((step) => isReached(step, after) && !isReached(step, before));
