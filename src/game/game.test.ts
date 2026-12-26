import { describe, expect, it } from 'vitest';
import type { AttemptInput, AttemptLog, FinishedAttempt, GameData, SaveState } from '../contracts/index.ts';
import { items, opening, ordinary, starters } from '../content/index.ts';
import { bigStars, bosses, canBeWon, duoStars, engine, parts, smallKinds } from '../engine/index.ts';
import { generateSky } from '../sky/map/index.ts';
import { dailyShape, dailyTemplates } from './daily.ts';
import { dayKey, dayNumber } from './days.ts';
import { createGameRules, discoveries, LEVEL_COST, POINTS } from './index.ts';

const sky = generateSky({ smallKinds, bigStars, duoStars, bosses: bosses.map((boss) => boss.id) });
const data: GameData = { catalog: { parts, sky, smallKinds, bigStars, duoStars, items }, bosses, ordinary, starters, discoveries: [], opening };
const rules = createGameRules(data);
const START = '2030-01-01';
const begin = (): SaveState => rules.giveStart(rules.newGame(START)).state;
const pointsOf = (state: SaveState): number => Object.values(state.pointsEarned).reduce((sum, count) => sum + count, 0);

const log = (reached: number): AttemptLog => ({
  result: { won: reached >= 1, reached, reserveLeft: reached >= 1 ? 0.2 : 0, lastPhase: 3 }, stockCap: [20, 20, 20, 20], ticks: [],
});
const tried = (challenge: FinishedAttempt['challenge'], reached: number, hardenings: string[] = []): FinishedAttempt =>
  ({ build: starters[0]!.build, challenge, hardenings, log: log(reached) });
const tennis = bosses[0]!;
const reasons = (outcome: { earned: readonly { why: { for: string } }[] }): string[] => outcome.earned.map((one) => one.why.for);

describe('points', () => {
  it('start at thirty, once', () => {
    const state = begin();
    expect(rules.pointsLeft(rules.newGame(START)).plain).toBe(0);
    expect(rules.pointsLeft(state).plain).toBe(30);
    expect(rules.giveStart(state)).toEqual({ state, earned: [] });
  });

  it('come back in their own colour, and never go below zero', () => {
    const state = rules.recordDay(begin(), { day: START, activities: ['padel'] }, 'padel').state;
    const build = { ...state.current, stars: { a: 'padel', b: 'plain' } } as const;
    expect(rules.pointsLeft(state, build)).toMatchObject({ padel: 0, plain: 29 });
    expect(rules.pointsLeft(state)).toMatchObject({ padel: 1, plain: 30 });
    expect(rules.pointsLeft(state, { ...build, stars: { a: 'white' } }).white).toBe(0);
  });

  it('are at most 40% of the stars after sixty days of doing everything', () => {
    const most = POINTS.start + 60 * POINTS.day + bosses.length * (3 * POINTS.milestone + POINTS.boss) + ordinary.length * POINTS.ordinary + discoveries.length * POINTS.discovery;
    expect(most / (sky.stars.length - 1)).toBeLessThanOrEqual(0.4);
  });
});

describe('days', () => {
  it('keep their point waiting, also over summer time and a new year', () => {
    const state = begin();
    expect(rules.waitingDays(state, '2030-01-03')).toEqual(['2030-01-01', '2030-01-02', '2030-01-03']);
    expect(rules.waitingDays(state, '2029-12-31')).toEqual([]);
    expect(rules.waitingDays({ ...state, firstDay: '2030-03-30' }, '2030-04-01')).toHaveLength(3);
    expect(rules.waitingDays({ ...state, firstDay: '2029-12-31' }, '2030-01-01')).toHaveLength(2);
  });

  it('give one point each, whatever was done', () => {
    const once = rules.recordDay(begin(), { day: '2030-01-02', activities: ['rest'] }, 'sleep');
    expect(once.earned).toEqual([{ why: { for: 'day' }, what: [{ reward: 'points', count: 1, color: 'sleep' }] }]);
    expect(rules.recordDay(once.state, { day: '2030-01-02', activities: ['running'] }, 'running')).toEqual({ state: once.state, earned: [] });
    expect(rules.waitingDays(once.state, '2030-01-02')).toEqual([START]);
    expect(rules.recordDay(begin(), { day: 'nonsense', activities: [] }, 'white').earned).toEqual([]);
  });
});

describe('attempts', () => {
  it('reward going further, each share once', () => {
    const first = rules.finishAttempt(begin(), tried(tennis, 0.55));
    expect(reasons(first)).toEqual(['milestone', 'milestone', 'record']);
    expect(rules.finishAttempt(first.state, tried(tennis, 0.5)).earned).toEqual([]);
    expect(reasons(rules.finishAttempt(first.state, tried(tennis, 0.76)))).toEqual(['milestone', 'record']);
  });

  it('give a beaten boss its points, item and stars, once', () => {
    const won = rules.finishAttempt(begin(), tried(tennis, 1));
    expect(won.earned[0]).toMatchObject({ why: { for: 'win' }, what: [{ count: POINTS.boss }, { item: 'old-racket' }, { reward: 'bossStars' }] });
    expect(won.state.items).toEqual([{ item: 'old-racket', level: 1, choices: {} }]);
    expect(won.state.challenges[tennis.id]).toMatchObject({ won: true, best: 1, previous: { rulesVersion: engine.rulesVersion } });
    const again = rules.finishAttempt(won.state, tried(tennis, 1));
    expect(again.earned).toEqual([]);
    expect(rules.finishAttempt(again.state, tried(tennis, 0.2)).state.challenges[tennis.id]).toMatchObject({ won: true, best: 1 });
  });

  it('reward every hardening and every new combination', () => {
    const won = rules.finishAttempt(begin(), tried(tennis, 1)).state;
    const one = rules.finishAttempt(won, tried(tennis, 1, ['left-handed']));
    expect(reasons(one)).toEqual(['hardening']);
    const two = rules.finishAttempt(one.state, tried(tennis, 1, ['left-handed', 'fifth-set']));
    expect(reasons(two)).toEqual(['hardening', 'combination']);
    expect(rules.finishAttempt(two.state, tried(tennis, 1, ['fifth-set', 'left-handed'])).earned).toEqual([]);
    expect(two.state.items.map((item) => item.item)).toEqual(['old-racket', 'left-glove', 'fifth-ball']);
  });

  it('let a beaten boss come back heavier, without end', () => {
    expect(rules.nextHeight(begin(), tennis.id)).toBeUndefined();
    const won = rules.finishAttempt(begin(), tried(tennis, 1)).state;
    expect(rules.nextHeight(won, tennis.id)).toBe(1);
    expect(rules.heavier(tennis, [], 0)).toEqual(engine.withHardenings(tennis, []));
    const up = rules.finishAttempt(won, { ...tried(rules.heavier(tennis, [], 1), 1), height: 1 });
    expect(reasons(up)).toEqual(['height']);
    expect(rules.nextHeight(up.state, tennis.id)).toBe(2);
    expect(rules.finishAttempt(up.state, { ...tried(rules.heavier(tennis, [], 1), 1), height: 1 }).earned).toEqual([]);
    expect(rules.finishAttempt(up.state, { ...tried(rules.heavier(tennis, [], 2), 0.9), height: 2 }).state.challenges[tennis.id]?.height).toBe(1);
  });

  it('reward going further in a heavier version too', () => {
    const won = rules.finishAttempt(begin(), tried(tennis, 1)).state;
    const first = rules.finishAttempt(won, tried(tennis, 0.4, ['left-handed']));
    expect(reasons(first)).toEqual(['record']);
    expect(rules.finishAttempt(first.state, tried(tennis, 0.4, ['left-handed'])).earned).toEqual([]);
    expect(reasons(rules.finishAttempt(first.state, tried(tennis, 0.5, ['left-handed'])))).toEqual(['record']);
    const beaten = rules.finishAttempt(first.state, tried(tennis, 1, ['left-handed'])).state;
    expect(beaten.challenges[tennis.id]?.heavierBest).toBeUndefined();
    expect(rules.finishAttempt(beaten, tried(tennis, 0.9, ['left-handed'])).earned).toEqual([]);
  });

  it('give nothing for the opening, but do remember it', () => {
    const { state, earned } = rules.finishAttempt(rules.newGame(START), tried(opening.challenge, 1));
    expect(earned).toEqual([]);
    expect(pointsOf(state)).toBe(0);
    expect(state.challenges[opening.challenge.id]?.won).toBe(true);
  });

  it('keep all dust that goes into an item', () => {
    const state = { ...begin(), dustEarned: 100, items: [{ item: 'old-racket', level: 4, choices: {} }] } as SaveState;
    expect(rules.dustLeft(state)).toBe(40);
    expect(rules.nextLevelCost({ item: 'old-racket', level: 4, choices: {} })).toBe(LEVEL_COST[3]);
    expect(rules.nextLevelCost({ item: 'old-racket', level: 5, choices: {} })).toBeUndefined();
  });
});

describe('the Star of the Day', () => {
  const worker = {
    canBeWon: (...input: Parameters<typeof canBeWon>) => Promise.resolve(canBeWon(...input)),
    explain: () => Promise.reject(new Error()),
    runMany: (inputs: readonly AttemptInput[]) => Promise.resolve(inputs.map((input) => engine.run(input))),
  };

  it('is the same all day, and another rule the next', () => {
    const first = dayNumber(START);
    expect(dailyShape(START)).toEqual(dailyShape(START));
    const round = Array.from({ length: 60 }, (_, i) => dailyShape(dayKey(first + i)));
    for (let i = 1; i < round.length; i++) expect(round[i]).not.toEqual(round[i - 1]);
    expect(new Set(round.map((one) => one.id)).size).toBe(dailyTemplates.length);
  });

  it('can be won with what the player has, pays once and leaves nothing behind when missed', async () => {
    const state = await rules.withDaily(begin(), START, worker);
    const { challenge } = state.daily!;
    expect(canBeWon(challenge, { catalog: { ...data.catalog, sky: { ...sky } }, points: 30, owned: { items: [], moments: [] } }, 400)).toBe(true);
    expect(await rules.withDaily(state, START, worker)).toBe(state);
    const won = rules.finishAttempt(state, tried(challenge, 1));
    expect(reasons(won)).toEqual(['daily']);
    expect(rules.finishAttempt(won.state, tried(challenge, 1)).earned).toEqual([]);
    expect(won.state.challenges).toEqual({});
    const next = await rules.withDaily(state, '2030-01-04', worker);
    expect(next.daily).toMatchObject({ day: '2030-01-04', won: false });
  }, 30_000);
});

describe('discoveries', () => {
  it('are thirty, and none trips over an empty log', () => {
    expect(discoveries).toHaveLength(30);
    for (const one of discoveries) expect(() => one.found(tried(tennis, 1))).not.toThrow();
  });

  it('are found once and at most three at a time', () => {
    const all = createGameRules({ ...data, discoveries: ['a', 'b', 'c', 'd'].map((id) => ({ id, found: () => true })) });
    const first = all.finishAttempt(begin(), tried(tennis, 0.1));
    expect(first.state.discoveries).toEqual(['a', 'b', 'c']);
    const second = all.finishAttempt(first.state, tried(tennis, 0.1));
    expect(second.state.discoveries).toEqual(['a', 'b', 'c', 'd']);
    expect(all.finishAttempt(second.state, tried(tennis, 0.1)).earned).toEqual([]);
  });
});
