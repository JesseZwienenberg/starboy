/** What works against an attack. Only reads: the engine decides what happens. */
import type { AbilityDef, AttackDef, PlayerStep } from '../../contracts/fight/index.ts';

export type AnswerKind = 'evade' | 'guard' | 'interrupt';
export const ANSWERS: readonly AnswerKind[] = ['evade', 'guard', 'interrupt'];

export const worksAgainst = (attack: AttackDef, kind: AnswerKind): boolean =>
  (kind === 'interrupt' ? attack.answers.interrupt !== undefined : attack.answers[kind]);

/** Whether the player has anything to do about it. Light attacks are for the stats. */
export const wantsAnswer = (attack: AttackDef): boolean =>
  attack.weight !== 'minor' && ANSWERS.some((kind) => worksAgainst(attack, kind));

/** Whether this ability answers this attack. A move holds for the whole turn, so when is never a question. */
export const answersAttack = (ability: AbilityDef, attack: AttackDef): boolean => ability.steps.some((step) =>
  (step.do === 'evade' && attack.answers.evade) || (step.do === 'guard' && attack.answers.guard)
  || (step.do === 'interrupt' && step.strength >= (attack.answers.interrupt ?? 9)));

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
