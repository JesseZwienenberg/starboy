import { describe, expect, it } from 'vitest';
import { fightUi } from '../../content/fight-ui.ts';
import type { Command, FightBossDef, FightEvent, FightState } from '../../contracts/fight/index.ts';
import { bosses, deepBosses, deepCatalog, fightEngine, trialBuilds } from '../../fight/index.ts';
import { answersAttack } from './answers.ts';
import { forecast } from './forecast.ts';
import { Lesson, LESSON_BUILD, lessonLevels, lessonLoadout, practiceOf, slotOf, workshopLevels, type Level } from './lesson.ts';
import { sumTurn } from './story.ts';

const build = trialBuilds.find(({ id }) => id === LESSON_BUILD)!.loadout;
const tennis = (list: typeof bosses) => list.find(({ id }) => id === 'tennis-player')!;
/** The practice fights of both proofs, each with its own rules. */
const proofs = [
  { proof: 'first', levels: lessonLevels(build), boss: tennis(bosses) },
  { proof: 'second', levels: workshopLevels(build), boss: tennis(deepBosses) },
];
const all = proofs.flatMap(({ proof, levels, boss }) => levels.map((level) => ({ name: `${proof} ${level.id}`, level, boss })));

/** Plays a level turn by turn: what a card asks for, and else what `choose` picks from what can be used. */
function play(level: Level, boss: FightBossDef, choose: (boss: FightBossDef, state: FightState, able: readonly Command[]) => Command) {
  const input = { loadout: lessonLoadout(build, level, deepCatalog.figures), opponent: practiceOf(boss, level) };
  const fight = fightEngine.start(input);
  const lesson = new Lesson(level);
  const cards: string[] = [];
  while (!fight.state.result) {
    const { state } = fight;
    const card = lesson.card(state);
    if (card && cards.at(-1) !== card.id) cards.push(card.id);
    const able: Command[] = [
      ...level.abilities.map((id): Command => ({ do: 'ability', slot: slotOf(build, id) })).filter((move) => move.do === 'ability' && !state.elements[move.slot.place]!.slots[move.slot.which].notNow),
      ...(state.dodges > 0 ? [{ do: 'dodge' } as const] : []), ...(state.burst >= 0.999 && level.shows.includes('burst') ? [{ do: 'burst' } as const] : []), { do: 'rest' },
    ];
    const move = card?.must ?? choose(boss, state, able);
    expect(able, `${level.id}: ${card?.id}`).toContainEqual(move);
    const said = forecast(fightEngine, input, fight.commands, state.tick, move);
    const events: FightEvent[] = [...fight.step([move])];
    while (!fight.state.turn.choosing && !fight.state.result) events.push(...fight.step());
    const { foe, you } = sumTurn(events);
    expect(said.foe).toBeCloseTo(foe, 6);
    expect(said.you).toBeCloseTo(you, 6);
  }
  return { cards, result: fight.state.result, turns: fight.state.turn.number };
}
/** Answers a heavy blow when he can, follows the chain, and else uses the first thing that hurts. */
const sensible = (boss: FightBossDef, state: FightState, able: readonly Command[]): Command => {
  const attack = boss.attacks.find(({ id }) => id === state.coming[0]?.attack)!;
  const abilityOf = (move: Command) => (move.do === 'ability' ? build.abilities[move.slot.place]![move.slot.which] : undefined);
  const hurts = able.filter((move) => abilityOf(move)?.steps.some((step) => step.do === 'damage'));
  return (attack.weight !== 'minor' && able.find((move) => (move.do === 'dodge' ? attack.answers.evade : abilityOf(move) && answersAttack(abilityOf(move)!, attack))))
    || able.find(({ do: what }) => what === 'burst') || hurts.find((move) => move.do === 'ability' && move.slot.place === state.chain.next) || hurts[0] || { do: 'rest' };
};

describe('the practice fights', () => {
  it.each(proofs)('of the $proof proof have words for every level and card', ({ levels }) => {
    const wanted = levels.flatMap(({ id, cards }, i) => [`level.${id}`, `level.${id}.learned`, ...(i < levels.length - 1 ? [`level.${id}.next`] : []), ...cards.flatMap((card) => [`lesson.${card.id}`, `lesson.${card.id}.line`])]);
    expect(wanted.filter((key) => fightUi[key] === undefined)).toEqual([]);
  });

  it.each(proofs)('of the $proof proof only ever add buttons', ({ levels }) => {
    for (const [i, level] of levels.entries()) if (i > 0) expect(level.abilities).toEqual(expect.arrayContaining([...levels[i - 1]!.abilities]));
  });

  it.each(all)('$name is short, shows its cards and is won by playing sensibly', ({ level, boss }) => {
    const { cards, result, turns } = play(level, boss, sensible);
    expect(result!.won).toBe(true);
    expect(turns).toBeGreaterThanOrEqual(4);
    expect(turns).toBeLessThanOrEqual(12);
    expect(cards).toEqual(expect.arrayContaining(level.cards.filter(({ id }) => id !== 'status').map(({ id }) => id)));
  });

  it('forgive someone who just taps', () => {
    let n = 0;
    for (const { levels, boss } of proofs) for (const level of levels.slice(0, 2)) expect(play(level, boss, (_, __, able) => able[n++ % able.length]!).result!.won).toBe(true);
  });

  it('take only what a card asks for', () => {
    const lesson = new Lesson(proofs[0]!.levels[0]!);
    const { state } = fightEngine.start({ loadout: build, opponent: proofs[0]!.boss });
    expect(lesson.card(state)?.id).toBe('hit');
    expect(lesson.allows({ do: 'dodge' })).toBe(false);
    expect(lesson.allows({ do: 'ability', slot: slotOf(build, 'hammer') })).toBe(true);
  });
});
