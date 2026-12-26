/** What works against an attack, and when. Only reads: the engine decides what happens. */
import type { AbilityDef, AttackDef, ComingAttack, FightState, PlayerStep, Ticks } from '../../contracts/fight/index.ts';

/** How long a dodge lasts when the engine does not say so. */
export const DODGE_TICKS: Ticks = 20;

export type AnswerKind = 'evade' | 'guard' | 'interrupt';
export const ANSWERS: readonly AnswerKind[] = ['evade', 'guard', 'interrupt'];

export const worksAgainst = (attack: AttackDef, kind: AnswerKind): boolean =>
  (kind === 'interrupt' ? attack.answers.interrupt !== undefined : attack.answers[kind]);

/** Whether the player has anything to do about it. Light attacks are for the stats. */
export const wantsAnswer = (attack: AttackDef): boolean =>
  attack.weight !== 'minor' && ANSWERS.some((kind) => worksAgainst(attack, kind));

export interface Answer {
  kind: AnswerKind;
  /** Time between pressing and working. */
  after: Ticks;
  /** How long it works. Interrupting works at once, or not at all. */
  lasts: Ticks;
}

/** How this ability answers this attack, if it does. */
export function answerOf(ability: AbilityDef, attack: AttackDef): Answer | undefined {
  const after = ability.cast ?? 0;
  for (const step of ability.steps) {
    if (step.do === 'evade' && attack.answers.evade) return { kind: 'evade', after, lasts: step.ticks };
    if (step.do === 'guard' && attack.answers.guard) return { kind: 'guard', after, lasts: step.ticks };
    if (step.do === 'interrupt' && step.strength >= (attack.answers.interrupt ?? 9)) return { kind: 'interrupt', after, lasts: 0 };
  }
  return undefined;
}
export const dodgeAnswer = (attack: AttackDef, lasts: Ticks = DODGE_TICKS): Answer | undefined =>
  (attack.answers.evade ? { kind: 'evade', after: 0, lasts } : undefined);

export type Timing = 'early' | 'now' | 'late';

/** Whether pressing now is in time. `lands`: ticks until the first hit. */
export function timing({ kind, after, lasts }: Answer, attack: AttackDef, lands: Ticks): Timing {
  if (lands <= after) return 'late';
  if (kind === 'interrupt') return 'now';
  // One tick to spare on both sides. A volley longer than the answer is met at its first hit.
  const volley = Math.min(attack.hits.at(-1)?.at ?? 0, Math.max(0, lasts - 6));
  return lands + volley <= after + lasts - 1 ? 'now' : 'early';
}

/** The announced attack, once he has started on it. */
export const winding = (state: FightState): ComingAttack | undefined => {
  const first = state.coming[0];
  return first && !first.planned ? first : undefined;
};

/** Whether what the player already did will meet it. */
export function covered(state: FightState, attack: AttackDef, lands: Ticks): 'evade' | 'guard' | undefined {
  if (attack.answers.evade && state.evadeFor >= Math.max(1, lands)) return 'evade';
  if (attack.answers.guard && state.guardFor >= Math.max(1, lands)) return 'guard';
  return undefined;
}

/** The sign an ability gets: what the player mostly uses it for. */
export type AbilityKind = AnswerKind | 'shield' | 'heal' | 'breath' | 'speed' | 'heavy' | 'spell' | 'strike' | 'burst';
export function kindOf(ability: AbilityDef): AbilityKind {
  const does = (what: PlayerStep['do']) => ability.steps.some((step) => step.do === what);
  if (does('evade')) return 'evade';
  if (does('guard')) return 'guard';
  if (does('interrupt')) return 'interrupt';
  if (does('heal') || ability.tags.includes('heal')) return 'heal';
  if (does('shield')) return 'shield';
  if (does('clearDelayed')) return 'heal';
  if (does('buff')) return 'speed';
  if (!does('damage')) return 'breath';
  if (ability.tags.includes('heavy')) return 'heavy';
  return ability.tags.includes('spell') ? 'spell' : 'strike';
}
