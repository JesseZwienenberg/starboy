import type { AttemptLog } from './attempt.ts';
import type { Build, PointColor } from './build.ts';
import type { ChallengeDef } from './challenge.ts';
import type { ChallengeId, DiscoveryId, HardeningId, ItemId, Share } from './vocabulary.ts';

/** Shares of a boss that give a point the first time they are reached. */
export const MILESTONES = [0.25, 0.5, 0.75] as const;

export type Reward =
  | { reward: 'points'; count: number; color: PointColor }
  | { reward: 'dust'; count: number }
  | { reward: 'item'; item: ItemId }
  /** The stars with `fromBoss` set to this boss join the sky. */
  | { reward: 'bossStars'; boss: ChallengeId };

export type RewardReason =
  | { for: 'start' }
  | { for: 'day' }
  | { for: 'milestone'; challenge: ChallengeId; share: Share }
  | { for: 'record'; challenge: ChallengeId }
  | { for: 'win'; challenge: ChallengeId }
  | { for: 'hardening'; challenge: ChallengeId; hardening: HardeningId }
  /** A higher step of the climb than ever before. */
  | { for: 'height'; challenge: ChallengeId; height: number }
  /** Several hardenings at once, together for the first time. */
  | { for: 'combination'; challenge: ChallengeId; hardenings: readonly HardeningId[] }
  | { for: 'daily' }
  | { for: 'discovery'; discovery: DiscoveryId };

export interface EarnedReward {
  why: RewardReason;
  what: readonly Reward[];
}

/** What a discovery may look at. */
export interface DiscoveryContext {
  build: Build;
  challenge: ChallengeDef;
  hardenings: readonly HardeningId[];
  log: AttemptLog;
}

/** A secret achievement in building. */
export interface DiscoveryDef {
  id: DiscoveryId;
  found(context: DiscoveryContext): boolean;
}
