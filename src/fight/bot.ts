/**
 * A player made of rules: for measuring, and to check that a fight can be won. It sees only
 * what the screens see and gives only the commands a player can give.
 */
import type {
  AbilityDef, AttackDef, BotStyle, Command, Fight, FightEvent, FightInput, FightResult, FightState, PlayerStep, Slot,
} from '../contracts/fight/index.ts';
import { createFight } from './fight.ts';

/** Ticks it waits for the next element of the chain. */
const PATIENCE = 30;
/** Breath a second it counts on. */
const BREATH = 6;
const PLACES = [0, 1, 2, 3] as const;
const has = (ability: AbilityDef, what: PlayerStep['do']): boolean => ability.steps.some((step) => step.do === what);
const isAnswer = (ability: AbilityDef): boolean => has(ability, 'evade') || has(ability, 'guard');

export function createBot({ loadout, opponent }: FightInput, style: BotStyle): (state: FightState) => readonly Command[] {
  const attacks = new Map(opponent.attacks.map((attack) => [attack.id, attack]));
  const own = loadout.abilities.flatMap((pair, place) => pair.map((ability, which) =>
    ({ ability, slot: { place: PLACES[place]!, which: which as 0 | 1 } satisfies Slot })));
  const canInterrupt = opponent.attacks.some((attack) => attack.answers.interrupt !== undefined);
  let seen: { attack: AttackDef; since: number; lands: number; done: boolean } | undefined;
  let noticedReady = -1;

  /** Someone who reacts slowly is also less exact. The same tick always gives the same mistake. */
  const wobble = (tick: number): number => (((tick * 7919 + 13) % 97) / 97 - 0.5) * style.reaction;
  const free = (state: FightState, { slot }: { slot: Slot }): boolean => state.elements[slot.place]!.slots[slot.which].notNow === undefined;

  return (state) => {
    const { tick } = state;
    const now = state.coming.find((one) => !one.planned && attacks.get(one.attack)!.weight !== 'minor');
    const lands = now ? tick + now.lands : -1;
    if (!now) seen = undefined;
    else if (!seen || seen.attack.id !== now.attack || Math.abs(seen.lands - lands) > 3) seen = { attack: attacks.get(now.attack)!, since: tick, lands, done: false };

    if (style.answers && seen && now && !seen.done && tick - seen.since >= style.reaction) {
      const { answers } = seen.attack;
      const interrupt = answers.interrupt;
      if (interrupt !== undefined) {
        const how = own.find((one) => free(state, one) && one.ability.steps.some((step) => step.do === 'interrupt' && step.strength >= interrupt));
        if (how && state.busyFor === 0) { seen.done = true; return [{ do: 'ability', slot: how.slot }]; }
      }
      if (answers.evade || answers.guard) {
        const how = own.find((one) => free(state, one) && ((answers.guard && has(one.ability, 'guard')) || (answers.evade && has(one.ability, 'evade'))));
        const press = 11 + wobble(seen.since);
        if (now.lands <= press) {
          if (how && state.busyFor === 0) { seen.done = true; return [{ do: 'ability', slot: how.slot }]; }
          if (answers.evade && state.dodges > 0 && (!how || now.lands <= 6) && !saveForLater(state, seen.attack)) { seen.done = true; return [{ do: 'dodge' }]; }
        } else if (how && now.lands - press < 9) return NOTHING;
      }
    }
    if (state.busyFor > 0) return NOTHING;

    const ready = state.foes.some((foe) => foe.readyFor > 0);
    if (!ready) noticedReady = -1; else if (noticedReady < 0) noticedReady = tick;
    const holdBack = style.answers && ready && tick - noticedReady >= style.reaction;
    if (state.burst >= 1 && !holdBack) return [{ do: 'burst' }];

    const aim = style.answers && tick % 10 === 0 ? bestTarget(state) : undefined;
    // A chain is worth a short wait, for as long as the next place stays lit.
    if (style.chains && style.answers && state.chain.next !== undefined && state.chain.steps > 0) {
      const soon = state.elements[state.chain.next]!.slots.some((slot, which) =>
        !isAnswer(loadout.abilities[state.chain.next!]![which]!) && (slot.notNow === 'cooldown' || slot.notNow === 'breath')
        && Math.max(slot.wait, (slot.cost.breath - state.breath) / BREATH * 10) <= Math.min(PATIENCE, state.chain.ticks - 1) && slot.cost.focus <= state.focus);
      const ready = own.some((one) => one.slot.place === state.chain.next && !isAnswer(one.ability) && free(state, one));
      if (soon && !ready) return NOTHING;
    }
    let choice: (typeof own)[number] | undefined; let best = 0;
    const thirsty = state.breath / state.maxBreath < 0.4;
    own.forEach((one, i) => {
      if (!free(state, one)) return;
      const { ability, slot } = one;
      const hurts = has(ability, 'damage');
      let score = ability.tags.includes('heavy') ? 3 : ability.tags.includes('support') ? 2.5 : 2;
      if (style.answers) {
        if (isAnswer(ability) || (holdBack && hurts)) return;
        if (canInterrupt && has(ability, 'interrupt')) score -= 1.5;
        if (ability.tags.includes('heal') || has(ability, 'shield')) {
          const clears = has(ability, 'clearDelayed') && state.delayed > state.maxHp * 0.15;
          const shields = has(ability, 'shield') && state.shield < state.maxHp * 0.1;
          score = state.hp < state.maxHp * 0.65 || clears ? 6 : shields ? 2.5 : has(ability, 'rest') && state.elements.some((element) => element.fatigue > 0.7) ? 3 : -3;
        }
        if (thirsty && ability.steps.some((step) => step.do === 'gain' && step.resource === 'breath')) score += 3;
        if (state.elements[slot.place]!.fatigue > 0.75) score -= 2;
      } else score = 1 + ((i * 31 + tick * 17) % 97) / 97;
      // Something it does not need still keeps the chain going.
      if (style.chains && (state.chain.next === slot.place || state.chain.also.includes(slot.place))) score += 5;
      if (score > best) { best = score; choice = one; }
    });
    return [...(aim ? [aim] : []), ...(choice ? [{ do: 'ability', slot: choice.slot } as const] : [])];
  };

  /** The last dodge is for a deadly attack, when one comes before the next dodge does. */
  function saveForLater(state: FightState, attack: AttackDef): boolean {
    return attack.weight !== 'deadly' && state.dodges < 2
      && state.coming.some((one) => one.planned && attacks.get(one.attack)!.weight === 'deadly' && attacks.get(one.attack)!.answers.evade && one.lands < state.nextDodge);
  }

  /** The one closest to falling, counting what he resists. */
  function bestTarget(state: FightState): Command | undefined {
    const standing = state.foes.filter((foe) => foe.hp > 0);
    if (standing.length < 2) return undefined;
    const types = loadout.abilities.flat().flatMap((ability) => ability.steps.flatMap((step) => (step.do === 'damage' ? [step.type] : [])));
    const effort = (id: string, hp: number): number =>
      hp * (1 + types.reduce((sum, type) => sum + Math.max(0, opponent.foes.find((foe) => foe.id === id)!.resist[type] ?? 0), 0));
    const best = standing.reduce((a, b) => (effort(b.id, b.hp) < effort(a.id, a.hp) ? b : a));
    return best.id === state.target ? undefined : { do: 'target', foe: best.id };
  }
}
const NOTHING: readonly Command[] = [];

/** Plays a whole fight. */
export function play(input: FightInput, style: BotStyle, keepEvents = false): { fight: Fight; result: FightResult; events: readonly FightEvent[] } {
  const fight = createFight(input);
  const bot = createBot(input, style);
  const events: FightEvent[] = [];
  for (;;) {
    const now = fight.step(bot(fight.state));
    if (keepEvents) events.push(...now);
    const last = now.at(-1);
    if (last?.type === 'end') return { fight, result: last.result, events };
  }
}
