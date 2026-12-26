/**
 * The player made of rules for a fight with figures. It tries its moves in a fight of its own, so it knows what the
 * player can know: nothing in a fight is chance, and the screens show every fork before it is settled.
 */
import type { BotStyle, Command, Fight, FightEvent, FightInput, FightState } from '../contracts/fight/index.ts';
import { TICKS_PER_TURN } from '../contracts/fight/index.ts';
import { createFight, type OpenFight } from './fight.ts';

/** How many turns it thinks through, and how many lines of play it keeps in mind after the first. */
const DEPTH = 5;
const WIDTH = 10;
/** What things are worth to it, as a share of the life of the boss. */
const WORTH = { life: 0.55, shield: 0.45, breath: 0.0004, focus: 0.0005, dodge: 0.012, burst: 0.07, tired: 0.02, figure: 0.012, stored: 0.7, open: 0.03, drip: 0.002, status: 0.0025 };
const PLACES = [0, 1, 2, 3] as const;
const NOTHING: readonly Command[] = [];

type Move = Extract<Command, { do: 'ability' | 'dodge' | 'rest' | 'burst' }>;
interface Line { first: Move; back(): void; value: number; over: boolean }

/** Every move that can be made now. */
export function movesOf(state: FightState): Move[] {
  const moves: Move[] = [{ do: 'rest' }];
  if (state.dodges > 0) moves.push({ do: 'dodge' });
  if (state.burst >= 1) moves.push({ do: 'burst' });
  for (const place of PLACES) for (const which of [0, 1] as const) {
    if (state.elements[place]?.slots[which].notNow === undefined) moves.push({ do: 'ability', slot: { place, which } });
  }
  return moves;
}

const isGuard = (move: Move, state: FightState): boolean =>
  move.do === 'dodge' || (move.do === 'ability' && state.elements[move.slot.place]!.slots[move.slot.which].shape!.signs.includes('guard'));

/** The best move it can find for the turn that is about to begin. Leaves the fight as it was. */
export function createThinker(input: FightInput, style: BotStyle): (fight: OpenFight) => Move {
  const figures = new Map((input.loadout.figures ?? []).map(({ id, recipe, gives }) => [id, { length: recipe.length, worth: 1 + (gives.strength ?? 0) }]));

  function value(state: FightState): number {
    const left = state.foes.reduce((sum, foe) => sum + foe.hp / foe.maxHp, 0) / state.foes.length;
    if (state.result?.won) return 10 - state.tick / 1e4 + state.hp / state.maxHp;
    if (state.result && style.answers) return -10 - left;
    const foe = state.foes.find(({ id }) => id === state.target)!;
    const statuses = foe.statuses.reduce((sum, { status, stacks, ticks }) =>
      sum + stacks * (status === 'burning' || status === 'poisoned' ? WORTH.drip * ticks / TICKS_PER_TURN : WORTH.status), 0);
    let worth = statuses - left + state.breath * WORTH.breath + state.focus * WORTH.focus + state.dodges * WORTH.dodge + state.burst * WORTH.burst
      - state.elements.reduce((sum, { fatigue }) => sum + fatigue, 0) * WORTH.tired + (foe.openFor > 0 || foe.brokenFor > 0 ? WORTH.open : 0);
    if (style.answers) {
      // With nothing but shield, that is what counts as life.
      const only = state.maxHp <= 1;
      const life = Math.max(0, (only ? state.shield : state.hp) - state.delayed - foe.stored * WORTH.stored) / (only ? state.maxShield : state.maxHp);
      // The last half is worth more than the first.
      worth += WORTH.life * life * (2 - life) + (only ? 0 : WORTH.shield * Math.min(1, state.shield / state.maxHp));
    }
    if (style.chains) for (const { figure, missing, dark } of state.figures ?? []) {
      const one = figures.get(figure)!;
      if (dark <= 1) worth += WORTH.figure * one.worth * (1 - missing.length / one.length);
    }
    return worth;
  }

  return (fight) => {
    const now = fight.keep();
    let lines: Line[] = [{ first: { do: 'rest' }, back: now, value: -Infinity, over: false }];
    for (let depth = 0; depth < (style.ahead ? DEPTH : 1); depth++) {
      const next: Line[] = [];
      for (const line of lines) {
        if (line.over) { next.push(line); continue; }
        line.back();
        const { state } = fight;
        for (const move of movesOf(state)) {
          if (!style.answers && isGuard(move, state)) continue;
          line.back();
          playTurn(fight, move);
          next.push({ first: depth === 0 ? move : line.first, back: fight.keep(), value: value(fight.state), over: fight.state.result !== undefined });
        }
      }
      next.sort((a, b) => b.value - a.value);
      lines = next.slice(0, WIDTH);
    }
    now();
    return lines[0]!.first;
  };
}

/** One whole turn. */
export function playTurn(fight: Fight, move: Command): FightEvent[] {
  const events = [...fight.step([move])];
  for (let i = 1; i < TICKS_PER_TURN && events.at(-1)?.type !== 'end'; i++) events.push(...fight.step(NOTHING));
  return events;
}

/** Give it every state of a fight from the first turn on, and make the moves it gives: it keeps its own copy. */
export function createPlanner(input: FightInput, style: BotStyle): (state: FightState) => readonly Command[] {
  const own = createFight(input);
  const think = createThinker(input, style);
  let said: Move | undefined;
  return (state) => {
    if (!state.turn.choosing) return NOTHING;
    if (said && own.state.tick < state.tick) playTurn(own, said);
    if (own.state.tick !== state.tick) throw new Error('A planner has to see every turn from the first one on');
    // Whoever just presses something.
    const moves = movesOf(state).filter((move) => move.do !== 'rest');
    said = style.answers || style.chains ? think(own) : moves[(state.turn.number * 7919 + 13) % 97 % Math.max(1, moves.length)] ?? { do: 'rest' };
    return [said];
  };
}
