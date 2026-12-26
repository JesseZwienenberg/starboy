/** Turns steps and stats into lines with numbers, for who stops to read. All words come from `src/content`. */
import type { AbilityDef, Amount, Effect, FightTexts, PlayerStep, StatDef, StatSheet, Ticks, WhichElement } from '../../contracts/fight/index.ts';

export type Say = (key: string, values?: Readonly<Record<string, string | number>>) => string;

const whole = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 });
const tenth = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 1 });
const countdown = new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const rounded = (value: number) => whole.format(value);
export const percent = (share: number) => `${Math.round(share * 100)}%`;
/** For a length: "9 s", "2,5 s". */
export const seconds = (ticks: Ticks) => `${tenth.format(ticks / 10)} s`;
/** For something that runs down: always with a decimal, so the line stands still. */
export const ticking = (ticks: Ticks) => countdown.format(Math.max(0, ticks) / 10);
export const minutes = (ticks: Ticks) => {
  const all = Math.ceil(ticks / 10);
  return `${Math.floor(all / 60)}:${String(all % 60).padStart(2, '0')}`;
};

export function amountOf(amount: Amount, sheet: StatSheet): number {
  return (amount.base ?? 0) + (amount.power ?? 0) * sheet.power + (amount.abilityPower ?? 0) * sheet.abilityPower
    + (amount.ofMaxHp ?? 0) * sheet.maxHp + (amount.ofMaxShield ?? 0) * sheet.maxShield + (amount.ofArmor ?? 0) * sheet.armor;
}

export function statValue(stat: Pick<StatDef, 'show'>, value: number): string {
  switch (stat.show) {
    case 'percent': return percent(value);
    case 'seconds': return `${tenth.format(value)} s`;
    case 'perSecond': return `${tenth.format(value)}/s`;
    case 'number': return tenth.format(value);
  }
}

export class Describer {
  readonly #say: Say;
  readonly #texts: FightTexts;
  readonly #stats: ReadonlyMap<string, StatDef>;
  readonly #element: (id: string) => string;

  constructor(say: Say, texts: FightTexts, stats: readonly StatDef[], element: (id: string) => string) {
    this.#say = say;
    this.#texts = texts;
    this.#stats = new Map(stats.map((one) => [one.id, one]));
    this.#element = element;
  }

  /** One line per thing it does, before armor and resistance. */
  ability(ability: AbilityDef, sheet: StatSheet): string[] {
    return ability.steps.flatMap((step) => this.#step(step, sheet));
  }

  #which(which: WhichElement): string {
    return ['self', 'next', 'previous', 'mostTired', 'all'].includes(which) ? this.#say(`which.${which}`) : this.#element(which);
  }

  #effect(effect: Effect): string[] {
    if (effect.kind !== 'stat') return [];
    const stat = this.#stats.get(effect.stat);
    const value = effect.op === 'increase' || stat?.show === 'percent' ? percent(Math.abs(effect.value)) : tenth.format(Math.abs(effect.value));
    return [this.#say(effect.value < 0 ? 'step.stat.less' : 'step.stat.more', { n: value, stat: this.#texts.stats[effect.stat].name.toLowerCase() })];
  }

  #step(step: PlayerStep, sheet: StatSheet): string[] {
    const say = this.#say;
    switch (step.do) {
      case 'damage': {
        const values = { n: rounded(amountOf(step.amount, sheet)), hits: step.hits ?? 1, type: this.#texts.damageTypes[step.type].name };
        return [
          say((step.hits ?? 1) > 1 ? 'step.damage.many' : 'step.damage.one', values) + (step.to === 'all' ? say('step.damage.all') : ''),
          ...(step.perStatus ? [say('step.perStatus', { n: percent(step.perStatus.bonus), status: this.#texts.statuses[step.perStatus.status].name })] : []),
          ...(step.whenOpen ? [say('step.whenOpen', { n: percent(step.whenOpen) })] : []),
          ...((step.breaks ?? 1) >= 2 ? [say('step.breaks')] : []),
          ...((step.builds ?? 1) >= 1.5 ? [say('step.builds')] : []),
        ];
      }
      case 'status': return [say('step.status', { status: this.#texts.statuses[step.status].name })];
      case 'burstStatus': return [say('step.burstStatus', { n: percent(step.factor) })];
      case 'evade': return [say('step.evade', { n: seconds(step.ticks) })];
      case 'guard': return [
        say('step.guard', { n: seconds(step.ticks), share: percent(Math.min(1, step.share + sheet.guardPower)) }),
        ...(step.riposte ?? []).filter((one) => one.do === 'damage').map((one) => say('step.riposte', { n: rounded(amountOf(one.amount, sheet)) })),
      ];
      case 'interrupt': return [say('step.interrupt')];
      case 'heal': return [say('step.heal', { n: rounded(amountOf(step.amount, sheet) * sheet.healPower) })];
      case 'shield': return [say('step.shield', { n: rounded(amountOf(step.amount, sheet)) })];
      case 'clearDelayed': return [say('step.clearDelayed', { n: percent(step.share) })];
      case 'cureAilment': return [say('step.cureAilment')];
      case 'gain': return [say(`step.gain.${step.resource}`, { n: step.amount })];
      case 'rest': return [say('step.rest', { who: this.#which(step.element), n: percent(step.share) })];
      case 'speedUp': return [say('step.speedUp', { who: this.#which(step.element), n: seconds(step.ticks) })];
      case 'buff': return step.effects.flatMap((effect) => this.#effect(effect)).map((line) => say('step.buff', { line, n: seconds(step.ticks) }));
    }
  }
}
