/** The practice fight: which card comes when, and what the player may press. Knows nothing of the screen. */
import type {
  AbilityId, AttackDef, AttackId, Command, FightBossDef, FightEvent, FightLoadout, FightState, Slot, Ticks,
} from '../../contracts/fight/index.ts';
import { winding } from './answers.ts';

/** A part of the screen a card can point at. Abilities go by `ability-<place>-<which>`, elements by `column-<place>`. */
export type Spot = 'foe' | 'foeChips' | 'ownChips' | 'coming' | 'then' | 'life' | 'shield' | 'breath' | 'focus' | 'basic' | 'crit' | 'abilities' | 'dodge' | 'pause' | 'burst' | `ability-${string}` | `column-${number}`;

export interface LessonMoment {
  state: FightState;
  /** Everything that happened since the last card. */
  events: readonly FightEvent[];
  /** Ticks since the last card. */
  ticks: Ticks;
  /** Whether this can be used now and answers the attack that is coming. */
  timely(command: Command): boolean;
}

export interface LessonStep {
  /** Its texts are `lesson.<id>`, `lesson.<id>.line` and, with something to press, `lesson.<id>.do`. */
  id: string;
  when(moment: LessonMoment): boolean;
  spots: readonly Spot[];
  /** The one thing that takes the card away. Left out: a button to go on. */
  press?: Command | { do: 'pause' };
  /** What works after this card, until the next. Left out: nothing, he only has to watch. */
  opens?: 'attacks' | 'all';
}

const sameSlot = (a: Slot, b: Slot) => a.place === b.place && a.which === b.which;
const same = (a: Command | { do: 'pause' }, b: Command | { do: 'pause' }) => a.do === 'ability' && b.do === 'ability' ? sameSlot(a.slot, b.slot) : a.do === b.do;

export class Lesson {
  readonly steps: readonly LessonStep[];
  readonly #defends: (slot: Slot) => boolean;
  #next = 0;
  #showing = false;
  #opens: LessonStep['opens'];
  #events: FightEvent[] = [];
  #since: Ticks = 0;

  constructor(steps: readonly LessonStep[], defends: (slot: Slot) => boolean) {
    this.steps = steps;
    this.#defends = defends;
  }

  /** The card on screen now. */
  get card(): LessonStep | undefined { return this.#showing ? this.steps[this.#next] : undefined; }
  /** Counted from 1. */
  get number() { return this.#next + 1; }

  /** Call after every step of the fight. True when a card should come up. */
  turn({ state, events, timely }: Omit<LessonMoment, 'ticks'>): boolean {
    if (this.#showing) return true;
    this.#events.push(...events);
    if (!this.steps[this.#next]?.when({ state, timely, events: this.#events, ticks: state.tick - this.#since })) return false;
    this.#showing = true;
    return true;
  }

  /** The card has been read or its button pressed. False when this was not what it asked for. */
  take(tick: Ticks, pressed?: Command | { do: 'pause' }): boolean {
    const { card } = this;
    if (!card || (card.press ? !pressed || !same(card.press, pressed) : pressed)) return false;
    this.#opens = card.opens;
    this.#showing = false;
    this.#next++;
    this.#events = [];
    this.#since = tick;
    return true;
  }

  /** What may be pressed while no card is up. */
  allows(command: Command): boolean {
    if (this.#opens === 'all') return true;
    return this.#opens === 'attacks' && command.do === 'ability' && !this.#defends(command.slot);
  }
}

const used = (events: readonly FightEvent[], ability: AbilityId) => events.some((event) => event.type === 'used' && event.ability === ability);
const coming = (state: FightState, attack: AttackId) => winding(state)?.attack === attack;
/** A move that was asked for has happened, and the next one can start. */
const after = (ability: AbilityId) => ({ state, events }: LessonMoment) => used(events, ability) && state.busyFor <= 0;

/** The build the practice fight is written for, and its row filled by one chain. */
export const LESSON_BUILD = 'trial-smith';
export function lessonLoadout(loadout: FightLoadout): FightLoadout {
  const source = { from: 'big', id: 'lesson' } as const;
  return {
    ...loadout,
    effects: [...loadout.effects,
      { source, strength: 1, effect: { kind: 'rule', rule: 'burstCharge', params: { chains: 1 } } },
      { source, strength: 1, effect: { kind: 'stat', stat: 'startFocus', op: 'add', value: 25 } }],
  };
}

/** Share of his usual damage: enough to see, too little to lose by. */
const GENTLE: Readonly<Record<AttackDef['weight'], number>> = { minor: 0.35, major: 0.3, deadly: 0.25 };

/** The same boss warming up: the attacks look the same, hurt little and leave room to look around. */
export function practiceOf(boss: FightBossDef): FightBossDef {
  return {
    ...boss,
    timeLimit: 3000,
    foes: boss.foes.map((foe) => ({ ...foe, hp: 26000 })),
    attacks: boss.attacks.map((attack) => ({ ...attack, hits: attack.hits.map((hit) => ({ ...hit, damage: Math.round(hit.damage * GENTLE[attack.weight]) })) })),
    phases: [{ from: 1, script: ['rally', 'top-spin', 'top-spin', 'ace', 'ready-stance'], between: 45 }],
  };
}

export function lessonSteps(loadout: FightLoadout): readonly LessonStep[] {
  const slot = (id: AbilityId): Slot => {
    for (const [place, pair] of loadout.abilities.entries()) {
      const which = pair.findIndex((one) => one.id === id);
      if (which >= 0) return { place, which } as Slot;
    }
    throw new Error(`The practice fight needs ${id}`);
  };
  const use = (id: AbilityId): Command => ({ do: 'ability', slot: slot(id) });
  const button = (id: AbilityId): Spot => `ability-${slot(id).place}-${slot(id).which}`;
  const dodge: Command = { do: 'dodge' };
  const now = () => true;
  const guard = use('anvil-guard');

  return [
    { id: 'hello', when: now, spots: ['foe'] },
    { id: 'you', when: now, spots: ['life'] },
    { id: 'basic', when: now, spots: ['basic'] },
    { id: 'light', when: ({ state }) => coming(state, 'rally'), spots: ['coming'] },
    { id: 'ability', when: ({ events, state }) => events.some((one) => one.type === 'hurt') && !winding(state) && state.tick > 45, spots: ['abilities'] },
    { id: 'first', when: now, spots: [button('hammer')], press: use('hammer') },
    { id: 'breath', when: after('hammer'), spots: ['breath', button('hammer')] },
    { id: 'chain', when: now, spots: [`column-${slot('lullaby').place}`], press: use('lullaby') },
    { id: 'chain2', when: after('lullaby'), spots: [`column-${slot('sting').place}`], press: use('sting') },
    { id: 'chain3', when: after('sting'), spots: [`column-${slot('pepper').place}`], press: use('pepper') },
    { id: 'full', when: ({ events }) => events.some(({ type }) => type === 'chainFull'), spots: ['burst'] },
    { id: 'coming', when: ({ state }) => coming(state, 'top-spin'), spots: ['coming'] },
    { id: 'dodge', when: ({ timely }) => timely(dodge), spots: ['dodge', 'coming'], press: dodge },
    { id: 'dodged', when: ({ events }) => events.some((one) => one.type === 'answered'), spots: ['dodge'] },
    { id: 'pause', when: ({ ticks }) => ticks > 5, spots: ['pause'], press: { do: 'pause' }, opens: 'attacks' },
    { id: 'try', when: ({ ticks }) => ticks > 0, spots: ['abilities'], opens: 'attacks' },
    { id: 'guard', when: ({ timely }) => timely(guard), spots: [button('anvil-guard'), 'coming'], press: guard },
    { id: 'guarded', when: ({ events }) => events.some((one) => one.type === 'answered'), spots: ['ownChips'] },
    { id: 'status', when: ({ ticks, state }) => ticks > 5 && state.foes[0]!.statuses.length > 0, spots: ['foeChips'], opens: 'attacks' },
    { id: 'ace', when: ({ state, timely }) => coming(state, 'ace') && timely(dodge), spots: ['coming', 'dodge'], press: dodge },
    { id: 'open', when: ({ events, state }) => events.some(({ type }) => type === 'opening') && !state.elements[slot('smash-return').place]!.slots[slot('smash-return').which].notNow, spots: ['focus', button('smash-return')], press: use('smash-return') },
    { id: 'burst', when: after('smash-return'), spots: ['burst'], press: { do: 'burst' } },
    { id: 'stance', when: ({ state }) => coming(state, 'ready-stance'), spots: ['coming'] },
    { id: 'finish', when: ({ events, state }) => events.some((one) => one.type === 'windup' && one.attack !== 'ready-stance') || (state.foes[0]!.readyFor <= 0 && !winding(state)), spots: [], opens: 'all' },
  ];
}
