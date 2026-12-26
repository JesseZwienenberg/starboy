import { describe, expect, it } from 'vitest';
import { fightUi } from '../../content/fight-ui.ts';
import type { Command, FightEvent, FightState } from '../../contracts/fight/index.ts';
import { bosses, fightEngine, trialBuilds } from '../../fight/index.ts';
import { answerOf, covered, dodgeAnswer, timing, winding } from './answers.ts';
import { Lesson, LESSON_BUILD, lessonLoadout, lessonSteps, practiceOf } from './lesson.ts';

const loadout = lessonLoadout(trialBuilds.find(({ id }) => id === LESSON_BUILD)!.loadout);
const boss = practiceOf(bosses.find(({ id }) => id === 'tennis-player')!);
const steps = lessonSteps(loadout);
const attack = (id: string) => boss.attacks.find((one) => one.id === id)!;
const allMoves: Command[] = [0, 1, 2, 3].flatMap((place) => [0, 1].map((which) => ({ do: 'ability', slot: { place, which } }) as Command));

/** Plays the practice fight like the screen does: every card gets what it asks for, `free` chooses in between. */
function play(free: (state: FightState, allowed: readonly Command[]) => Command | undefined) {
  const fight = fightEngine.start({ loadout, opponent: boss });
  const lesson = new Lesson(steps, ({ place, which }) => boss.attacks.some((one) => ['evade', 'guard'].includes(answerOf(loadout.abilities[place]![which], one)?.kind ?? '')));
  const timely = (command: Command) => {
    const coming = winding(fight.state);
    if (!coming) return false;
    const slot = command.do === 'ability' ? command.slot : undefined;
    if (slot ? fight.state.elements[slot.place]!.slots[slot.which].notNow : fight.state.dodges < 1) return false;
    const answer = slot ? answerOf(loadout.abilities[slot.place]![slot.which], attack(coming.attack)) : dodgeAnswer(attack(coming.attack), fight.state.dodgeTicks);
    return !!answer && !covered(fight.state, attack(coming.attack), coming.lands) && timing(answer, attack(coming.attack), coming.lands) === 'now';
  };
  const cards: { id: string; tick: number }[] = [];
  const hurtBy: string[] = [];
  let events: readonly FightEvent[] = [];
  let queue: Command[] = [];
  while (!fight.state.result && fight.state.tick < 3000) {
    while (lesson.turn({ state: fight.state, events, timely })) {
      const card = lesson.card!;
      cards.push({ id: card.id, tick: fight.state.tick });
      expect(lesson.take(fight.state.tick, card.press)).toBe(true);
      events = [];
      if (card.press && card.press.do !== 'pause') { queue = [card.press]; break; }
    }
    if (queue.length === 0) {
      const chosen = free(fight.state, allMoves.filter((move) => lesson.allows(move)));
      if (chosen) queue = [chosen];
    }
    events = fight.step(queue);
    queue = [];
    for (const event of events) if (event.type === 'hurt' && cards.length < steps.length) hurtBy.push(event.attack);
  }
  return { cards, hurtBy, result: fight.state.result };
}
const canUse = (state: FightState, move: Command) => move.do === 'ability' && !state.elements[move.slot.place]!.slots[move.slot.which].notNow;

describe('the practice fight', () => {
  it('has words for every card', () => {
    const wanted = steps.flatMap(({ id, press }) => [`lesson.${id}`, `lesson.${id}.line`, ...(press ? [`lesson.${id}.do`] : [])]);
    expect(wanted.filter((key) => fightUi[key] === undefined)).toEqual([]);
  });

  it('shows every card once and in order, also to who only watches in between', () => {
    const { cards, hurtBy } = play(() => undefined);
    expect(cards.map(({ id }) => id)).toEqual(steps.map(({ id }) => id));
    // Never a long wait in between, and what the cards let him dodge does not land.
    expect(Math.max(...cards.slice(1).map(({ tick }, i) => tick - cards[i]!.tick))).toBeLessThan(65);
    expect(hurtBy).not.toContain('ace');
  });

  it('is won by whoever just presses what works', () => {
    const { cards, result } = play((state, allowed) => (state.busyFor > 0 ? undefined
      : allowed.find((move) => canUse(state, move) && move.do === 'ability' && move.slot.place === state.chain.next) ?? allowed.find((move) => canUse(state, move))));
    expect(cards).toHaveLength(steps.length);
    expect(result).toMatchObject({ won: true });
    expect(result!.hpLeft).toBeGreaterThan(0.4);
  });

  it('takes only what a card asks for', () => {
    const lesson = new Lesson([{ id: 'dodge', when: () => true, spots: [], press: { do: 'dodge' } }], () => false);
    const { state } = fightEngine.start({ loadout, opponent: boss });
    expect(lesson.turn({ state, events: [], timely: () => false })).toBe(true);
    expect(lesson.take(0)).toBe(false);
    expect(lesson.take(0, { do: 'burst' })).toBe(false);
    expect(lesson.take(0, { do: 'dodge' })).toBe(true);
    expect(lesson.allows({ do: 'dodge' })).toBe(false);
  });
});
