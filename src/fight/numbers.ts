/** Reads stats and changes to abilities from everything that is active now. */
import type {
  AbilityDef, AbilityEffect, AbilityFilter, ConvertEffect, DamageType, Effect, ElementId, FightSource, RuleEffect, RuleId,
  RuleParams, Sign, StatEffect, StatId, StatusId, TriggerEffect, When,
} from '../contracts/fight/index.ts';
import { statById } from './data/stats.ts';

/** What a number is asked for. Without it only effects that always count do so. */
export interface About {
  ability?: AbilityDef;
  /** Left out: any type the ability has. */
  type?: DamageType;
  place?: number;
  foe?: { has(status: StatusId): boolean; readonly brokenFor: number };
}

/** What conditions look at. */
export interface Situation {
  readonly row: readonly ElementId[];
  readonly fatigue: readonly number[];
  hpShare(): number;
  breathShare(): number;
  readonly shield: number;
  readonly focus: number;
  readonly chainSteps: number;
  /** Ticks. */
  readonly unhurt: number;
  readonly turn: number;
  /** What an ability counts as. */
  signsOf(ability: AbilityDef): readonly Sign[];
}

export interface Active {
  source: FightSource;
  effect: Effect;
  strength: number;
}
type Trigger = { source: FightSource; effect: TriggerEffect; seen: number; done: number; readyAt: number };

const typesOf = (ability: AbilityDef): DamageType[] => ability.steps.flatMap((step) => (step.do === 'damage' ? [step.type] : []));

export function createNumbers(own: readonly Active[], now: Situation) {
  const triggers: Trigger[] = own.flatMap(({ source, effect }) =>
    (effect.kind === 'trigger' ? [{ source, effect, seen: 0, done: 0, readyAt: 0 }] : []));
  const rules = new Map<RuleId, { source: FightSource; params: RuleEffect['params'] }[]>();
  const converts: ConvertEffect[] = [];
  for (const { source, effect } of own) {
    if (effect.kind === 'rule') rules.set(effect.rule, [...(rules.get(effect.rule) ?? []), { source, params: effect.params }]);
    if (effect.kind === 'convert') converts.push(effect);
  }
  let byStat = new Map<StatId, { effect: StatEffect; strength: number }[]>();
  let byAbility: AbilityEffect[] = [];
  /** Values that depend on nothing that can change before the next buff. */
  let fixed = new Map<StatId, number>();

  function setBuffs(buffs: readonly { effects: readonly Effect[]; stacks: number }[]): void {
    byStat = new Map(); byAbility = []; fixed = new Map();
    const take = (effect: Effect, strength: number): void => {
      if (effect.kind === 'ability') byAbility.push(effect);
      if (effect.kind !== 'stat') return;
      const list = byStat.get(effect.stat);
      if (list) list.push({ effect, strength }); else byStat.set(effect.stat, [{ effect, strength }]);
    };
    for (const { effect, strength } of own) take(effect, strength);
    for (const { effects, stacks } of buffs) for (const effect of effects) take(effect, stacks);
  }
  setBuffs([]);

  function fits(filter: AbilityFilter, about: About | undefined): boolean {
    if (!about) return false;
    if (filter.element && (about.place === undefined || now.row[about.place] !== filter.element)) return false;
    if (filter.ability && about.ability?.id !== filter.ability) return false;
    if (filter.tag && !about.ability?.tags.includes(filter.tag)) return false;
    if (filter.sign && !(about.ability && now.signsOf(about.ability).includes(filter.sign))) return false;
    if (filter.type && !(about.type ? about.type === filter.type : about.ability && typesOf(about.ability).includes(filter.type))) return false;
    return true;
  }

  /** `subject`: the element an effect is about, when it names one. */
  function holds(when: When | undefined, about: About | undefined, subject?: ElementId): boolean {
    if (!when) return true;
    const place = about?.place ?? (subject ? now.row.indexOf(subject) : -1);
    if (when.hpBelow !== undefined && now.hpShare() >= when.hpBelow) return false;
    if (when.hpAbove !== undefined && now.hpShare() <= when.hpAbove) return false;
    if (when.shieldUp !== undefined && (now.shield > 0) !== when.shieldUp) return false;
    if (when.focusAbove !== undefined && now.focus <= when.focusAbove) return false;
    if (when.breathBelow !== undefined && now.breathShare() >= when.breathBelow) return false;
    if (when.foeHas !== undefined && !about?.foe?.has(when.foeHas)) return false;
    if (when.foeBroken !== undefined && (about?.foe ? about.foe.brokenFor > 0 : false) !== when.foeBroken) return false;
    if (when.chainAtLeast !== undefined && now.chainSteps < when.chainAtLeast) return false;
    if (when.tiredAbove !== undefined || when.tiredBelow !== undefined) {
      const tired = place >= 0 ? now.fatigue[place]! : now.fatigue.reduce((most, one) => Math.max(most, one), 0);
      if (when.tiredAbove !== undefined && tired <= when.tiredAbove) return false;
      if (when.tiredBelow !== undefined && tired >= when.tiredBelow) return false;
    }
    if (when.everyTurn !== undefined && now.turn % when.everyTurn !== 0) return false;
    if (when.unhurtFor !== undefined && now.unhurt < when.unhurtFor * 10) return false;
    if (when.after !== undefined && (place < 0 || now.row[(place + now.row.length - 1) % now.row.length] !== when.after)) return false;
    if (when.place !== undefined) {
      const here = place < 0 ? undefined : place === 0 ? 'first' : place === now.row.length - 1 ? 'last' : 'middle';
      if (here !== when.place) return false;
    }
    return when.with === undefined || now.row.includes(when.with);
  }

  /** Adding first, then every increase at once. */
  function plain(stat: StatId, about?: About): { value: number; always: boolean } {
    const def = statById.get(stat)!;
    let add = 0; let increase = 0; let always = true;
    for (const { effect, strength } of byStat.get(stat) ?? []) {
      if (effect.for || effect.when) {
        always = false;
        if (effect.for && !fits(effect.for, about)) continue;
        if (!holds(effect.when, about, effect.for?.element)) continue;
      }
      if (effect.op === 'add') add += effect.value * strength; else increase += effect.value * strength;
    }
    return { value: limit((def.base + add) * Math.max(0, 1 + increase), def.min, def.max), always };
  }

  function stat(id: StatId, about?: About): number {
    const known = fixed.get(id);
    if (known !== undefined) return known;
    let { value, always } = plain(id, about);
    if (converts.length > 0) {
      const own = value;
      for (const { from, to, share, rate } of converts) {
        if (from === id) value -= own * share;
        if (to === id) { const other = plain(from, about); value += other.value * share * rate; always &&= other.always; }
      }
      const def = statById.get(id)!;
      value = limit(value, def.min, def.max);
    }
    if (always) fixed.set(id, value);
    return value;
  }

  return {
    stat, holds, fits, setBuffs, triggers,
    /** Everything that changes this ability now. */
    changes: (about: About): AbilityEffect[] => byAbility.filter((effect) => fits(effect.for, about) && holds(effect.when, about, effect.for.element)),
    rule: <R extends RuleId>(id: R): readonly { source: FightSource; params: RuleParams[R] }[] =>
      (rules.get(id) ?? NONE) as readonly { source: FightSource; params: RuleParams[R] }[],
  };
}
export type Numbers = ReturnType<typeof createNumbers>;

const NONE: readonly never[] = [];
const limit = (value: number, min = -Infinity, max = Infinity): number => Math.min(max, Math.max(min, value));
