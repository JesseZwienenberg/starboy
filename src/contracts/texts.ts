/**
 * The shape of everything the player reads. `src/content` fills it in natural
 * Dutch. Other folders never contain Dutch: they ask for a text by id.
 */
import type { Explanation, Finding, Lesson, Setback } from './explanation.ts';
import type { Trait } from './challenge.ts';
import type { ActivityId } from './day.ts';
import type { LinkId } from './parts.ts';
import type { EarnedReward } from './progress.ts';
import type { Order } from './orders.ts';
import type { ImportProblem } from './save.ts';
import type { MomentShape } from './items.ts';
import type {
  BigStarId, ChallengeId, DiscoveryId, DuoStarId, Force, HardeningId, ItemId, PartId, RegionId,
  SmallStarKindId, StarterBuildId,
} from './vocabulary.ts';

export interface Named {
  name: string;
  /** One sentence in plain language, without numbers where possible. */
  line: string;
}

/** Words that mean exactly the same everywhere. Tapping one shows its line. */
export type TermId = 'rest' | 'reserve' | 'fatigue' | 'stock' | 'order' | 'dust' | 'dayPoint' | 'climb';

export interface Texts {
  forces: Readonly<Record<Force, Named>>;
  regions: Readonly<Record<RegionId, Named>>;
  parts: Readonly<Record<PartId, Named>>;
  /** `short`: a few words for next to the name. */
  links: Readonly<Record<LinkId, Named & { short: string }>>;
  terms: Readonly<Record<TermId, Named>>;
  activities: Readonly<Record<ActivityId, string>>;
  momentShapes: Readonly<Record<MomentShape, string>>;
  importProblems: Readonly<Record<ImportProblem, string>>;
  smallKinds: Readonly<Record<SmallStarKindId, Named>>;
  bigStars: Readonly<Record<BigStarId, Named>>;
  duoStars: Readonly<Record<DuoStarId, Named>>;
  /** `choices`: one line for each of the two changes at levels 3 and 5. */
  items: Readonly<Record<ItemId, Named & { choices: Readonly<Record<3 | 5, readonly [string, string]>> }>>;
  challenges: Readonly<Record<ChallengeId, Named & { beaten: string }>>;
  hardenings: Readonly<Record<HardeningId, Named>>;
  /** `hint` is what a player sees before finding it. */
  discoveries: Readonly<Record<DiscoveryId, Named & { hint: string }>>;
  starterBuilds: Readonly<Record<StarterBuildId, Named>>;
  /** Buttons, headings and the steps of the first quarter of an hour. */
  ui: Readonly<Record<string, string>>;

  /** A mean rule, in words that follow its numbers and when it counts. */
  rule(rule: Trait): Named;
  /** The one sentence at the top of the result. */
  mainSentence(explanation: Explanation, won: boolean): string;
  finding(finding: Finding): string;
  lesson(lesson: Lesson): string;
  /** One short sentence about why a change makes things worse. */
  whyWorse(setback: Setback): string;
  order(order: Order): string;
  reward(earned: EarnedReward): string;
}
