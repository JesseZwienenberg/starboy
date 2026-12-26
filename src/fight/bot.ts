/**
 * A player made of rules: for measuring, and to check that a fight can be won. It sees only
 * what the screens see, gives only the commands a player can give, and thinks in rough numbers.
 */
import type {
  AbilityDef, AttackDef, BotStyle, Command, Fight, FightEvent, FightInput, FightResult, FightState, PlayerStep, Slot,
} from '../contracts/fight/index.ts';
import { TICKS_PER_TURN } from '../contracts/fight/index.ts';
import { elements, links } from './data/elements.ts';
import { TUNING } from './data/tuning.ts';
import { createFight } from './fight.ts';
import { createPlanner } from './planner.ts';

/** How many turns it thinks through. */
const DEPTH = 4;
const PLACES = [0, 1, 2, 3] as const;
/** What a point of power, a point of life and what is left over are worth to it, in damage. */
const WORTH = { power: 110, life: 2.2, breath: 5, focus: 5, dodge: 160, steps: 110, burst: 900 };
/** Rough: what comes back each turn, and what the layers let through. */
const EACH_TURN = { breath: 5, focus: 4 };
const THROUGH = 0.8;

interface Own {
  ability: AbilityDef; slot: Slot; index: number; hurts: number;
  shields: number; heals: number; breath: number; focus: number; waits: number; saved: number;
}
/** What it expects of a turn: his attack, and whether he lies open or stands ready. */
interface Expected { attack?: AttackDef; damage: number; open: boolean; ready: boolean }
/** The part of the fight it keeps in mind while planning. */
interface Mind {
  waits: readonly number[]; tired: readonly number[]; breath: number; focus: number; dodges: number;
  next: number; steps: number; lit: number; burst: number; life: number; shield: number;
}

/** With figures it is another player, who has to be asked from the first turn on: see `planner.ts`. */
export function createBot(input: FightInput, style: BotStyle): (state: FightState) => readonly Command[] {
  if (input.loadout.figures) return createPlanner(input, style);
  const { loadout, opponent } = input;
  const attacks = new Map(opponent.attacks.map((attack) => [attack.id, attack]));
  const count = loadout.row.length;
  const sum = (ability: AbilityDef, read: (step: PlayerStep) => number): number => ability.steps.reduce((total, step) => total + read(step), 0);
  const scale = (amount: { base?: number; power?: number; abilityPower?: number }): number => (amount.base ?? 0) + ((amount.power ?? 0) + (amount.abilityPower ?? 0)) * WORTH.power;
  const own: Own[] = loadout.abilities.flatMap((pair, place) => pair.map((ability, which): Own => ({
    ability, slot: { place: PLACES[place]!, which: which as 0 | 1 }, index: place * 2 + which,
    hurts: sum(ability, (step) => (step.do === 'damage' ? scale(step.amount) * (step.hits ?? 1) : step.do === 'guard' ? 200 : 0)),
    shields: sum(ability, (step) => (step.do === 'shield' ? scale(step.amount) : 0)),
    heals: sum(ability, (step) => (step.do === 'heal' ? scale(step.amount) : step.do === 'buff' ? 120 : 0)),
    breath: (ability.cost.breath ?? 0) - sum(ability, (step) => (step.do === 'gain' && step.resource === 'breath' ? step.amount : 0)),
    focus: (ability.cost.focus ?? 0) - sum(ability, (step) => (step.do === 'gain' && step.resource === 'focus' ? step.amount : 0)),
    waits: Math.max(1, ability.cooldown / TICKS_PER_TURN),
    saved: sum(ability, (step) => (step.do === 'damage' ? step.whenOpen ?? 0 : 0)),
  })));
  const gifts = loadout.row.map((element) => links.find(({ id }) => id === elements.find((one) => one.id === element)!.link)!.gives);
  const answers = (one: Own, attack: AttackDef): 'stops' | 'softens' | undefined => {
    for (const step of one.ability.steps) {
      if (step.do === 'evade' && attack.answers.evade) return 'stops';
      if (step.do === 'interrupt' && step.strength >= (attack.answers.interrupt ?? Infinity)) return 'stops';
      if (step.do === 'guard' && attack.answers.guard) return 'softens';
    }
    return undefined;
  };

  /** The announced turns. Whatever opens him, does so for the turn after it. */
  function expect(state: FightState): Expected[] {
    const foe = state.foes.find((one) => one.id === state.target)!;
    const turns: Expected[] = Array.from({ length: DEPTH }, (_, i) => ({
      damage: 0, open: i * TICKS_PER_TURN < Math.max(foe.openFor, foe.brokenFor), ready: i === 0 && foe.readyFor > 0,
    }));
    for (const one of state.coming) {
      const at = Math.floor(one.lands / TICKS_PER_TURN);
      const attack = attacks.get(one.attack)!;
      if (at >= DEPTH) continue;
      const turn = turns[at]!;
      turn.attack = attack;
      turn.damage = attack.hits.reduce((total, hit) => total + hit.damage, 0) * THROUGH + (attack.onLand ? 100 : 0) + (attack.always ? 200 : 0);
      if (attack.opening && turns[at + 1]) turns[at + 1]!.open = true;
      if (attack.hits.length === 0 && !attack.answers.interrupt && turns[at + 1]) turns[at + 1]!.ready = true;
    }
    return turns;
  }

  function best(mind: Mind, turns: readonly Expected[], at: number, depth: number): { value: number; move: Command } {
    if (at >= depth) {
      return {
        value: mind.breath * WORTH.breath + mind.focus * WORTH.focus + mind.dodges * WORTH.dodge + mind.burst * WORTH.burst
          + (style.chains && mind.lit > 0 ? mind.steps * WORTH.steps : 0), move: REST,
      };
    }
    const turn = turns[at]!;
    let found = { value: -Infinity, move: REST };
    const after = (move: Command, gain: number, next: Mind, stops: number): void => {
      const lands = turn.attack && style.answers ? turn.damage * (1 - stops) : 0;
      const held = Math.min(next.shield, lands);
      const life = next.life - (lands - held);
      const left = best({ ...next, shield: next.shield - held, life }, turns, at + 1, depth).value;
      const value = gain - (lands - held) * WORTH.life - held * 0.5 - (life <= 0 && style.answers ? 1e5 / (at + 1) : 0) + left;
      if (value > found.value) found = { value, move };
    };
    const later = (use?: Own, waits = 0, tires = 0): Mind => ({
      ...mind,
      waits: mind.waits.map((wait, i) => Math.max(0, (use?.index === i ? waits : wait) - 1)),
      tired: mind.tired.map((tired, i) => Math.max(0, tired + (use?.slot.place === i ? tires : 0) - 0.06)),
      breath: Math.min(100, mind.breath + EACH_TURN.breath), focus: Math.min(100, mind.focus + EACH_TURN.focus), lit: mind.lit - 1,
    });

    { const next = later(); after(REST, 0, { ...next, breath: Math.min(100, next.breath + TUNING.rest.breath) }, 0); }
    if (style.answers && mind.dodges >= 1 && turn.attack?.answers.evade) { const next = later(); after(DODGE, 0, { ...next, dodges: next.dodges - 1 }, 1); }
    if (mind.burst >= 1 - 1e-9) after(BURST, turn.ready && style.answers ? -300 : WORTH.burst * (turn.open ? 2.2 : 1.4), { ...later(), burst: 0 }, 0);
    for (const one of own) {
      const { place } = one.slot;
      if (mind.waits[one.index]! > 0) continue;
      const linked = mind.lit > 0 && mind.next === place;
      const gift = linked && style.chains ? gifts[(place + count - 1) % count]! : undefined;
      const breath = one.breath > 0 ? one.breath * (1 + (gift?.cost ?? 0)) : one.breath;
      if (mind.breath < breath || mind.focus < one.focus) continue;
      const stops = turn.attack ? answers(one, turn.attack) : undefined;
      if (!style.answers && (stops || one.ability.tags.includes('defence'))) continue;
      const steps = linked ? mind.steps + 1 : 1;
      const full = steps >= TUNING.chain.steps;
      const strength = (1 + (style.chains ? (gift?.strength ?? 0) + TUNING.chain.strength[steps - 1]! : 0)) * (1 - TUNING.tiredDrag * mind.tired[place]!);
      const gain = one.hurts * strength * (turn.open ? (1.5) * (1 + one.saved) : 1) * (turn.ready && style.answers ? 0.35 : 1)
        + Math.min(one.heals * strength, (1 - mind.life / full0) * full0) * WORTH.life * 0.8;
      const next = later(one, one.waits * (1 + (gift?.cooldown ?? 0)), one.ability.fatigue);
      after({ do: 'ability', slot: one.slot }, gain, {
        ...next, breath: Math.min(100, next.breath - breath), focus: Math.min(100, next.focus - one.focus + (full ? TUNING.chain.focus : 0)),
        next: (place + 1) % count, steps: full ? 0 : steps, lit: 3, burst: Math.min(1, mind.burst + (full ? TUNING.chain.burst : 0)),
        shield: Math.min(500, mind.shield + one.shields * strength), life: mind.life + one.heals * strength,
      }, stops === 'stops' ? 1 : stops === 'softens' ? 0.8 : 0);
    }
    return found;
  }
  let full0 = 1;

  return (state) => {
    if (!state.turn.choosing) return NOTHING;
    const aim = style.answers ? bestTarget(state) : undefined;
    return [...(aim ? [aim] : []), choose(state)];
  };

  function choose(state: FightState): Command {
    const slots = own.map(({ slot }) => state.elements[slot.place]!.slots[slot.which]);
    // Whoever just presses something.
    if (!style.answers && !style.chains) {
      const moves: Command[] = own.filter((_, i) => slots[i]!.notNow === undefined).map(({ slot }) => ({ do: 'ability', slot }));
      if (state.dodges > 0) moves.push(DODGE);
      if (state.burst >= 1) moves.push(BURST);
      return moves[(state.turn.number * 7919 + 13) % 97 % Math.max(1, moves.length)] ?? REST;
    }
    full0 = state.maxHp;
    const { move } = best({
      waits: slots.map((slot) => (slot.notNow === 'out' ? 99 : Math.max(slot.wait, slot.lockedFor ?? 0) / TICKS_PER_TURN)),
      tired: state.elements.map(({ fatigue }) => fatigue), breath: state.breath, focus: state.focus, dodges: state.dodges,
      next: state.chain.next ?? -1, steps: state.chain.steps, lit: state.chain.ticks / TICKS_PER_TURN, burst: state.burst, life: state.hp, shield: state.shield,
    }, expect(state), 0, style.ahead ? DEPTH : 1);
    // It reckons roughly, and may think it can do what it cannot.
    if (move.do === 'ability' && slots[move.slot.place * 2 + move.slot.which]!.notNow !== undefined) {
      const other = own.find((one, i) => slots[i]!.notNow === undefined && !one.ability.tags.includes('defence'));
      return other ? { do: 'ability', slot: other.slot } : REST;
    }
    return move;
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
const REST: Command = { do: 'rest' };
const DODGE: Command = { do: 'dodge' };
const BURST: Command = { do: 'burst' };

/** Plays a whole fight. */
export function play(input: FightInput, style: BotStyle, keepEvents = false): { fight: Fight; result: FightResult; events: readonly FightEvent[] } {
  const fight = createFight(input);
  const bot = createBot(input, style);
  const events: FightEvent[] = [];
  for (let tick = 0; ; tick++) {
    const now = fight.step(tick % TICKS_PER_TURN === 0 ? bot(fight.state) : NOTHING);
    if (keepEvents) events.push(...now);
    const last = now.at(-1);
    if (last?.type === 'end') return { fight, result: last.result, events };
  }
}
