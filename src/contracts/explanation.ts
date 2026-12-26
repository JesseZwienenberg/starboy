/**
 * Why an attempt ended the way it did, as facts. The motor finds them by running
 * the attempt again with one thing changed; the sentences are in `src/content`.
 */
import type { AttemptResult } from './attempt.ts';
import type { EffectSource } from './build.ts';
import type { Trait } from './challenge.ts';
import type { LinkId } from './parts.ts';
import type { Force, PartId, Share } from './vocabulary.ts';

export type Cause =
  /** "In fase 5 kwam je Tempo tekort, omdat de Diesel op 88% vermoeidheid zat." */
  | { cause: 'partTired'; part: PartId; fatigue: Share }
  /** The row does not make enough of this force. `makers`: who makes it, and in which share of the ticks of that phase it worked. */
  | { cause: 'tooLittleMade'; makers: readonly { part: PartId; worked: Share }[] }
  /** What a part passed on did more harm than good. */
  | { cause: 'link'; giver: PartId; receiver: PartId; link: LinkId }
  | { cause: 'order'; order: number }
  /** A mean rule of the challenge, with its numbers. */
  | { cause: 'trait'; rule: Trait }
  /** The price of a star or an item. */
  | { cause: 'effect'; source: EffectSource }
  /** Too much was made earlier and lost, and it was missing here. */
  | { cause: 'stockFull'; lostInPhase: number };

export interface Finding {
  /** Where it went wrong, or where it was closest when won. */
  phase: number;
  force: Force;
  why: Cause;
  /** The result without this cause. This is the proof, and how causes are ranked. */
  without: AttemptResult;
}

/** What this attempt teaches. There is always one, and it never gives the solution. */
export type Lesson =
  | { lesson: 'record'; before: Share; now: Share }
  | { lesson: 'comparison'; before: AttemptResult; now: AttemptResult; change: BuildChange }
  | { lesson: 'question'; about: Finding };

/** The one difference between two builds that mattered most. */
export type BuildChange =
  | { changed: 'order-of-parts' }
  | { changed: 'part'; out: PartId; in: PartId }
  | { changed: 'effect'; source: EffectSource; added: boolean }
  | { changed: 'orders' }
  | { changed: 'several' }
  | { changed: 'nothing' };

export interface Explanation {
  main: Finding;
  /** Less important causes, for who taps deeper. */
  others: readonly Finding[];
  lesson: Lesson;
}
