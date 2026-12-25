/**
 * Someone who plays every evening without knowing what is good: changes one thing,
 * keeps it when it is not worse, and moves on when stuck. Uses the same rules as the game.
 */
import type {
  ActivityId, Build, ChallengeDef, DayKey, EarnedReward, Engine, EngineWorker, GameRules, HardeningId,
  ItemId, Orders, PartId, PartRow, PointColor, SaveState, StarId,
} from '../../src/contracts/index.ts';
import { ACTIVITY_COLOR, ACTIVITY_IDS, PART_IDS } from '../../src/contracts/index.ts';
import { createRng } from '../../src/engine/rng.ts';
import { createSearch, type Search, type SearchBuild } from '../../src/engine/search.ts';
import { createGraph, visibleSky, type SkyGraph } from '../../src/sky/map/index.ts';

export interface PlayerOptions {
  seed: number;
  days: number;
  attemptsPerDay: number;
  firstDay: DayKey;
}

export interface PlayedDay {
  day: DayKey;
  attempts: number;
  /** Everything earned, apart from the point of the day and the Star of the Day. */
  news: EarnedReward[];
  dailyWon: boolean;
  points: number;
  /** Share of all stars in the sky that could be lit. */
  share: number;
  bossesWon: number;
  hardenings: number;
  /** All steps climbed, over all bosses. */
  heights: number;
}

interface Target { challenge: ChallengeDef; hardenings: HardeningId[]; height: number }
const nameOf = ({ challenge, hardenings, height }: Target): string => `${challenge.id}+${hardenings.join('+')}+${height}`;
/** The stars, parts and orders someone is working on for one target. */
interface Work { build: SearchBuild; items: Pick<Build, 'partItems' | 'selfItem'>; best: number; points: number; tries: number }

/** After this share of the attempts of an evening without anything earned, someone tries something else. */
const PATIENCE = 0.25;

const nextDay = (day: DayKey): DayKey => new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const sum = (numbers: Iterable<number>): number => [...numbers].reduce((a, b) => a + b, 0);

/** The worker of the game, without a worker. */
export function directWorker(engine: Engine, canBeWon: (challenge: ChallengeDef, means: never, candidates: number) => boolean): EngineWorker {
  return {
    explain: async (input, previous) => engine.explain(input, previous),
    runMany: async (inputs) => inputs.map((input) => engine.run(input)),
    canBeWon: async (challenge, means, candidates) => canBeWon(challenge, means as never, candidates),
  };
}

export async function play(rules: GameRules, engine: Engine, worker: EngineWorker, options: PlayerOptions): Promise<{ days: PlayedDay[]; state: SaveState }> {
  const { data } = rules;
  const rng = createRng(options.seed);
  const allStars = data.catalog.sky.stars.length - 1;
  let state = rules.giveStart(rules.newGame(options.firstDay)).state;
  const works = new Map<string, Work>();
  const log: PlayedDay[] = [];

  let search: Search;
  let graph: SkyGraph;
  let stars: readonly { id: StarId }[] = [];
  let beaten = -1;
  const beatenBosses = () => data.bosses.filter((boss) => state.challenges[boss.id]?.won).map((boss) => boss.id);
  /** The sky grows with every beaten boss, and places in the list then change. */
  const look = () => {
    const won = beatenBosses();
    if (won.length === beaten) return;
    beaten = won.length;
    const sky = visibleSky(data.catalog.sky, won);
    stars = sky.stars;
    search = createSearch({ ...data.catalog, sky });
    graph = createGraph(sky);
    works.clear();
  };

  /** Gives every star a point, coloured ones at home first. */
  function toBuild(work: Work): Build {
    const left: Record<string, number> = { ...rules.pointsLeft(state, { ...state.current, stars: {}, partItems: {} }) };
    const take = (color: string) => ((left[color] ?? 0) > 0 ? (left[color]!--, color as PointColor) : undefined);
    const lit: Record<StarId, PointColor> = {};
    const waiting: StarId[] = [];
    const regionOf = new Map(data.catalog.sky.stars.map((star) => [star.id, star.kind === 'heart' ? '' : star.region]));
    for (const index of work.build.stars) {
      const id = stars[index]!.id;
      const color = take(regionOf.get(id)!);
      if (color) lit[id] = color; else waiting.push(id);
    }
    for (const id of waiting) {
      const color = take('white') ?? take('plain') ?? take(Object.keys(left).find((key) => left[key]! > 0) ?? '');
      if (color) lit[id] = color;
    }
    return { stars: lit, parts: work.build.parts as unknown as PartRow, orders: work.build.orders as unknown as Orders, ...work.items };
  }

  /** Spends points earned since last time on stars next to the path. */
  function grow(build: SearchBuild, points: number): SearchBuild {
    const lit = new Set(build.stars.map((index) => stars[index]!.id));
    while (lit.size < points) {
      const options = [...graph.choosable(lit)];
      if (options.length === 0) break;
      lit.add(rng.pick(options));
    }
    return { ...build, stars: stars.flatMap(({ id }, index) => (lit.has(id) ? [index] : [])) };
  }

  /** Hands out items the player has, at random. */
  function dress(parts: readonly PartId[]): Work['items'] {
    const own = state.items.map(({ item }) => data.catalog.items.find(({ id }) => id === item)!).filter(Boolean);
    const used = new Set<ItemId>();
    const partItems: Partial<Record<PartId, ItemId>> = {};
    for (const part of parts) {
      const fits = own.filter((item) => item.slot === 'part' && !used.has(item.id) && (!item.onlyFor || item.onlyFor === part));
      if (fits.length === 0) continue;
      const { id } = rng.pick(fits);
      used.add(id);
      partItems[part] = id;
    }
    const self = own.filter((item) => item.slot === 'self');
    return self.length ? { partItems, selfItem: rng.pick(self).id } : { partItems };
  }

  /** What there is left to win: first everything new, then heavier versions, the least tried first. */
  function targets(): Target[] {
    const ordinary = data.ordinary.filter(({ id }) => !state.challenges[id]?.won).map((challenge) => ({ challenge, hardenings: [], height: 0 }));
    const bosses = data.bosses.filter(({ id }) => !state.challenges[id]?.won).map((challenge) => ({ challenge, hardenings: [], height: 0 }));
    const heavier = data.bosses.filter(({ id }) => state.challenges[id]?.won).flatMap((boss): Target[] => {
      const done = state.challenges[boss.id]!.hardeningsBeaten.map((set) => [...set].sort().join());
      const ids = boss.hardenings.map(({ id }) => id);
      const sets = [1, 2, 4, 3, 5, 6, 7].map((mask) => ids.filter((_, i) => mask & (1 << i)));
      const height = rules.nextHeight(state, boss.id)!;
      return [
        ...sets.filter((set) => !done.includes([...set].sort().join())).slice(0, 1)
          .map((hardenings) => ({ challenge: rules.heavier(boss, hardenings, 0), hardenings, height: 0 })),
        { challenge: rules.heavier(boss, [], height), hardenings: [], height },
      ];
    });
    const tries = (target: Target) => works.get(nameOf(target))?.tries ?? 0;
    return [...ordinary, ...bosses.slice(0, 2), ...heavier.sort((a, b) => tries(a) - tries(b))];
  }

  function attempt(target: Target): { earned: readonly EarnedReward[] } {
    look();
    const points = sum(Object.values(rules.pointsLeft(state, { ...state.current, stars: {}, partItems: {} })));
    const key = nameOf(target);
    const known = works.get(key);
    // A new start now and then helps more than climbing on from a dead end.
    const fresh = !known || known.tries % 60 === 59;
    const next: Work = fresh
      ? { build: search.randomBuild(rng, points), items: dress(PART_IDS), best: -1, points, tries: (known?.tries ?? 0) + 1 }
      : { ...known, build: search.mutate(rng, grow(known.build, points), points), points, tries: known.tries + 1 };
    if (!fresh && rng.next() < 0.15) next.items = dress(next.build.parts);
    const build = toBuild(next);
    state = { ...state, current: build };
    const loadout = engine.resolveBuild(build, data.catalog, state);
    const log = engine.runWithLog({ loadout, challenge: target.challenge });
    const score = log.result.won ? 1 + log.result.reserveLeft : log.result.reached;
    if (!known || fresh || score >= known.best) works.set(key, { ...next, best: score });
    else known.tries++;
    const done = rules.finishAttempt(state, { build, ...target, log });
    state = done.state;
    return { earned: done.earned };
  }

  function spendDust(): void {
    for (let i = 0; i < 3 && state.items.length > 0; i++) {
      const item = rng.pick(state.items);
      const cost = rules.nextLevelCost(item);
      if (cost === undefined || cost > rules.dustLeft(state)) continue;
      const level = (item.level + 1) as typeof item.level;
      const choices = level === 3 || level === 5 ? { ...item.choices, [level]: rng.below(2) as 0 | 1 } : item.choices;
      state = { ...state, items: state.items.map((own) => (own.item === item.item ? { ...own, level, choices } : own)) };
    }
  }

  let day = options.firstDay;
  for (let i = 0; i < options.days; i++, day = nextDay(day)) {
    const today: PlayedDay = { day, attempts: 0, news: [], dailyWon: false, points: 0, share: 0, bossesWon: 0, hardenings: 0, heights: 0 };
    // Now and then a day is skipped; its point is still there the next day.
    if (rng.next() > 0.1) for (const waiting of rules.waitingDays(state, day)) {
      const activity: ActivityId = rng.pick(ACTIVITY_IDS);
      state = rules.recordDay(state, { day: waiting, activities: [activity] }, ACTIVITY_COLOR[activity]).state;
    }
    state = await rules.withDaily(state, day, worker);
    const note = (earned: readonly EarnedReward[]) => today.news.push(...earned.filter(({ why }) => why.for !== 'day' && why.for !== 'daily'));
    for (; state.daily && !state.daily.won && today.attempts < options.attemptsPerDay / 3; today.attempts++) {
      note(attempt({ challenge: state.daily.challenge, hardenings: [], height: 0 }).earned);
    }
    today.dailyWon = state.daily?.won ?? false;
    const tired = new Map<string, number>();
    while (today.attempts < options.attemptsPerDay) {
      const open = targets();
      if (open.length === 0) break;
      const target = open.find((one) => (tired.get(nameOf(one)) ?? 0) < options.attemptsPerDay * PATIENCE) ?? rng.pick(open);
      const key = nameOf(target);
      const { earned } = attempt(target);
      tired.set(key, earned.length > 0 ? 0 : (tired.get(key) ?? 0) + 1);
      note(earned);
      today.attempts++;
    }
    spendDust();
    // A save has to survive being written down.
    state = JSON.parse(JSON.stringify(state)) as SaveState;
    today.points = sum(Object.values(state.pointsEarned));
    today.share = today.points / allStars;
    today.bossesWon = beatenBosses().length;
    today.hardenings = sum(data.bosses.map(({ id }) => state.challenges[id]?.hardeningsBeaten.length ?? 0));
    today.heights = sum(data.bosses.map(({ id }) => state.challenges[id]?.height ?? 0));
    log.push(today);
  }
  return { days: log, state };
}

/** The longest row of days in which nothing new was earned. */
export function longestDrought(days: readonly PlayedDay[]): number {
  let longest = 0;
  let now = 0;
  for (const { news } of days) longest = Math.max(longest, now = news.length === 0 ? now + 1 : 0);
  return longest;
}
