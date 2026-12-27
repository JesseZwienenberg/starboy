/**
 * The practice fights: four short ones, each with a few buttons more than the last. Data and
 * plain logic; the battle decides how it looks.
 */
import type { AbilityId, AttackDef, AttackId, Command, FightBossDef, FightLoadout, FightState, FigureDef, FigureId, Fork, Slot } from '../../contracts/fight/index.ts';

/** Parts of a fight that a beginner does not see yet. */
export type Feature = 'chain' | 'status' | 'focus' | 'burst' | 'forks';

export interface Card {
  /** Its texts are `lesson.<id>` and `lesson.<id>.line`. */
  id: string;
  when(state: FightState): boolean;
  /** The one move that works while this card is up. Left out: he is free to choose. */
  must?: Command;
}
export interface Level {
  id: string;
  hp: number;
  script: readonly AttackId[];
  abilities: readonly AbilityId[];
  shows: readonly Feature[];
  cards: readonly Card[];
  /** For the second proof: the figures in sight, and where he looks at the player. Left out: by the rules of the first. */
  figures?: readonly FigureId[];
  forks?: readonly Fork[];
  /** He leaves his own rules out. With figures he always does. */
  plain?: true;
}

/** The build the practice fights are written for. */
export const LESSON_BUILD = 'trial-smith';

export function slotOf(loadout: FightLoadout, id: AbilityId): Slot {
  for (const [place, pair] of loadout.abilities.entries()) {
    const which = pair.findIndex((one) => one.id === id);
    if (which >= 0) return { place, which } as Slot;
  }
  throw new Error(`The practice fights need ${id}`);
}

export function lessonLevels(loadout: FightLoadout): readonly Level[] {
  const use = (id: AbilityId): Command => ({ do: 'ability', slot: slotOf(loadout, id) });
  const ready = (state: FightState, id: AbilityId) => { const { place, which } = slotOf(loadout, id); return !state.elements[place]!.slots[which].notNow; };
  const turn = (number: number) => (state: FightState) => state.turn.number >= number;
  const against = (attack: AttackId) => (state: FightState) => state.coming[0]?.attack === attack;
  const open = (state: FightState) => state.foes[0]!.openFor > 0;
  return [
    { id: 'strike', hp: 3900, script: ['rally', 'top-spin'], abilities: ['hammer', 'sting'], shows: [], cards: [
      { id: 'hit', when: turn(1), must: use('hammer') },
      { id: 'dodge', when: (state) => against('top-spin')(state) && state.dodges > 0, must: { do: 'dodge' } },
      { id: 'basic', when: turn(3) },
    ] },
    { id: 'guard', hp: 6000, script: ['rally', 'top-spin', 'top-spin'], abilities: ['hammer', 'sting', 'anvil-guard', 'lullaby', 'broth'], shows: [], cards: [
      { id: 'breath', when: turn(1) },
      { id: 'guard', when: (state) => against('top-spin')(state) && ready(state, 'anvil-guard'), must: use('anvil-guard') },
      { id: 'plan', when: turn(3) },
    ] },
    { id: 'chain', hp: 8000, script: ['rally', 'rally', 'top-spin', 'rally'], abilities: ['hammer', 'sting', 'anvil-guard', 'lullaby', 'broth', 'pepper', 'nap'], shows: ['chain', 'status'], cards: [
      { id: 'chain', when: (state) => turn(1)(state) && ready(state, 'hammer'), must: use('hammer') },
      { id: 'chain2', when: (state) => state.chain.next === slotOf(loadout, 'lullaby').place && ready(state, 'lullaby'), must: use('lullaby') },
      { id: 'chain3', when: (state) => state.chain.steps >= 2 },
      { id: 'status', when: (state) => state.foes[0]!.statuses.length > 0 && state.turn.number > 4 },
    ] },
    { id: 'moment', hp: 13400, script: ['rally', 'top-spin', 'ace', 'rally', 'ready-stance', 'top-spin'], abilities: ['hammer', 'sting', 'anvil-guard', 'lullaby', 'broth', 'pepper', 'nap', 'smash-return'], shows: ['chain', 'status', 'focus', 'burst'], cards: [
      { id: 'focus', when: turn(1) },
      { id: 'ace', when: (state) => against('ace')(state) && state.dodges > 0, must: { do: 'dodge' } },
      { id: 'open', when: open },
      { id: 'stance', when: against('ready-stance') },
      { id: 'burst', when: (state) => state.burst >= 0.999 },
    ] },
  ];
}

/**
 * The practice fights of the second proof: the first two are the same, then come signs with their figures, and
 * last a boss who looks at what you do.
 */
export function workshopLevels(loadout: FightLoadout): readonly Level[] {
  const [strike, guard] = lessonLevels(loadout) as [Level, Level];
  const use = (id: AbilityId): Command => ({ do: 'ability', slot: slotOf(loadout, id) });
  const ready = (state: FightState, id: AbilityId) => { const { place, which } = slotOf(loadout, id); return !state.elements[place]!.slots[which].notNow; };
  const left = (state: FightState, figure: FigureId) => state.figures?.find((one) => one.figure === figure);
  const near = (figure: FigureId) => (state: FightState) => { const now = left(state, figure); return !!now && now.dark <= 0 && now.missing.length === 1; };
  return [
    { ...strike, hp: 3300, plain: true }, { ...guard, hp: 3500, plain: true },
    { id: 'signs', hp: 5000, script: ['top-spin', 'rally', 'rally'], abilities: guard.abilities, shows: [], figures: ['counter', 'set-up'], cards: [
      { id: 'signs', when: (state) => state.coming[0]?.attack === 'top-spin' && state.dodges > 0, must: { do: 'dodge' } },
      { id: 'counter', when: (state) => near('counter')(state) && ready(state, 'hammer'), must: use('hammer') },
      { id: 'dark', when: (state) => (left(state, 'counter')?.dark ?? 0) > 0 && ready(state, 'lullaby'), must: use('lullaby') },
      { id: 'setup', when: (state) => near('set-up')(state) },
    ] },
    { id: 'forks', hp: 5600, script: ['rally', 'drop-shot', 'rally'], abilities: [...guard.abilities, 'pepper', 'nap'],
      shows: ['chain', 'status', 'forks'], figures: ['counter', 'set-up'], forks: [{ at: 1, when: { sees: 'sign', sign: 'strike' }, instead: 'top-spin' }], cards: [
        { id: 'fork', when: (state) => !!state.coming[1]?.fork },
        { id: 'pass', when: (state) => state.chain.next !== undefined && state.turn.number > 1 },
      ] },
    { id: 'finale', hp: 5400, script: ['rally', 'top-spin', 'ace', 'rally', 'top-spin'], abilities: loadout.abilities.flat().map(({ id }) => id),
      shows: ['chain', 'status', 'focus', 'burst', 'forks'], figures: ['counter', 'set-up', 'rested'], cards: [
        { id: 'focus', when: (state) => state.turn.number >= 1 },
        { id: 'ace', when: (state) => state.coming[0]?.attack === 'ace' && state.dodges > 0, must: { do: 'dodge' } },
        { id: 'open', when: (state) => state.foes[0]!.openFor > 0 },
        { id: 'burst.figures', when: (state) => state.burst >= 0.999 },
      ] },
  ];
}

/** Shows every card once, at the first choice where it fits. One at a time. */
export class Lesson {
  readonly level: Level;
  readonly #shown = new Set<string>();
  #card: Card | undefined;
  #turn = 0;

  constructor(level: Level) { this.level = level; }

  /** Call when he may choose. */
  card(state: FightState): Card | undefined {
    if (state.turn.number !== this.#turn) {
      this.#turn = state.turn.number;
      this.#card = this.level.cards.find((card) => !this.#shown.has(card.id) && card.when(state));
      if (this.#card) this.#shown.add(this.#card.id);
    }
    return this.#card;
  }
  allows(command: Command): boolean {
    const must = this.#card?.must;
    return !must || sameMove(must, command);
  }
}
export const sameMove = (a: Command | undefined, b: Command): boolean => !!a && (a.do === 'ability' && b.do === 'ability'
  ? a.slot.place === b.slot.place && a.slot.which === b.slot.which : a.do === b.do);

/** Share of his usual damage: enough to notice, too little to lose by at once. */
const GENTLE: Readonly<Record<AttackDef['weight'], number>> = { minor: 1, major: 0.45, deadly: 0.45 };

/** The same boss warming up, for one level. */
export function practiceOf(boss: FightBossDef, level: Level): FightBossDef {
  // He keeps his own rules for the real fight when the lesson is about something else.
  const plain = level.figures || level.plain ? { rules: [] } : {};
  return {
    ...boss, ...plain,
    foes: boss.foes.map((foe) => ({ ...foe, hp: level.hp })),
    attacks: boss.attacks.map((attack) => ({ ...attack, hits: attack.hits.map((hit) => ({ ...hit, damage: Math.round(hit.damage * GENTLE[attack.weight]) })) })),
    phases: [{ ...boss.phases[0]!, from: 1, script: level.script, ...plain, forks: level.forks ?? [] }],
  };
}

/** In the last level the burst fills quickly, so it gets used. */
export function lessonLoadout(loadout: FightLoadout, level: Level, known: readonly FigureDef[] = []): FightLoadout {
  const now = level.figures ? { ...loadout, figures: level.figures.flatMap((id) => known.filter((one) => one.id === id)) } : loadout;
  if (!level.shows.includes('burst')) return now;
  const source = { from: 'big', id: 'lesson' } as const;
  return {
    ...now,
    effects: [...now.effects,
      { source, strength: 1, effect: { kind: 'rule', rule: 'burstCharge', params: { chains: 1 } } },
      { source, strength: 1, effect: { kind: 'stat', stat: 'startFocus', op: 'add', value: 20 } }],
  };
}
