/** Points, dust, rewards and days. Pure: a state goes in, a new one comes out. */
import type {
  ChallengeProgress, DayKey, EarnedReward, FinishedAttempt, GameData, GameRules, HardeningId, ItemId, Outcome, OwnedItem,
  PointColor, Reward, SaveState,
} from '../contracts/index.ts';
import { MILESTONES, REGION_IDS, SAVE_VERSION } from '../contracts/index.ts';
import { engine } from '../engine/index.ts';
import { visibleSky } from '../sky/map/index.ts';
import { makeDaily } from './daily.ts';
import { dayNumber, daysFrom } from './days.ts';
import { DISCOVERIES_AT_ONCE, DUST, HEIGHT_STEP, ITEM_OF_CHALLENGE, ITEM_OF_HARDENING, LEVEL_COST, POINTS } from './rewards.ts';

export { discoveries } from './discoveries.ts';
export { DUST, ITEM_OF_CHALLENGE, ITEM_OF_HARDENING, LEVEL_COST, POINTS } from './rewards.ts';

const COLORS: readonly PointColor[] = ['plain', 'white', ...REGION_IDS];
const NOT_PLAYED: ChallengeProgress = { best: 0, milestones: [], won: false, hardeningsBeaten: [] };

const plain = (count: number): Reward => ({ reward: 'points', count, color: 'plain' });
const dustOf = (count: number): Reward => ({ reward: 'dust', count });
const itemOf = (item: ItemId | undefined): Reward[] => (item ? [{ reward: 'item', item }] : []);
const keyOf = (set: readonly HardeningId[]): string => [...set].sort().join('+');

/** The only place where points, dust and items are added. */
function hand(state: SaveState, earned: readonly EarnedReward[]): Outcome {
  const points: Partial<Record<PointColor, number>> = { ...state.pointsEarned };
  const items: OwnedItem[] = [...state.items];
  let dust = state.dustEarned;
  for (const what of earned.flatMap((one) => one.what)) {
    if (what.reward === 'points') points[what.color] = (points[what.color] ?? 0) + what.count;
    if (what.reward === 'dust') dust += what.count;
    if (what.reward === 'item' && !items.some((one) => one.item === what.item)) items.push({ item: what.item, level: 1, choices: {} });
  }
  return { state: { ...state, pointsEarned: points, dustEarned: dust, items }, earned };
}

export function createGameRules(data: GameData): GameRules {
  const bosses = new Map(data.bosses.map((boss) => [boss.id, boss]));
  const ordinary = new Set(data.ordinary.map((challenge) => challenge.id));

  function finishDaily(state: SaveState, { challenge, log }: FinishedAttempt): Outcome {
    const { daily } = state;
    if (!daily || daily.won || !log.result.won || daily.challenge.id !== challenge.id) return { state, earned: [] };
    return { state: { ...state, daily: { ...daily, won: true } }, earned: [{ why: { for: 'daily' }, what: [dustOf(DUST.daily)] }] };
  }

  function finishChallenge(state: SaveState, attempt: FinishedAttempt): Outcome {
    const { build, challenge, log: { result } } = attempt;
    const { id } = challenge;
    const before = (Object.hasOwn(state.challenges, id) ? state.challenges[id] : undefined) ?? NOT_PLAYED;
    const boss = bosses.get(id);
    const counts = boss !== undefined || ordinary.has(id);
    const reached = result.won ? 1 : result.reached;
    const earned: EarnedReward[] = [];
    const milestones = [...before.milestones];
    const hardeningsBeaten = [...before.hardeningsBeaten];

    if (result.won && !before.won && counts) {
      earned.push({
        why: { for: 'win', challenge: id },
        what: boss
          ? [plain(POINTS.boss), ...itemOf(data.catalog.items.find((item) => item.fromBoss === id)?.id), { reward: 'bossStars', boss: id }]
          : [plain(POINTS.ordinary), ...itemOf(ITEM_OF_CHALLENGE[id]), dustOf(DUST.ordinary)],
      });
    }
    if (boss && result.won && attempt.hardenings.length > 0) {
      const on = [...new Set(attempt.hardenings)].sort();
      for (const hardening of on) {
        if (hardeningsBeaten.some((set) => set.includes(hardening))) continue;
        earned.push({
          why: { for: 'hardening', challenge: id, hardening },
          what: [...itemOf(ITEM_OF_HARDENING[hardening]), dustOf(DUST.hardening)],
        });
      }
      if (!hardeningsBeaten.some((set) => keyOf(set) === keyOf(on))) {
        if (on.length > 1) {
          earned.push({ why: { for: 'combination', challenge: id, hardenings: on }, what: [dustOf(DUST.combination * on.length)] });
        }
        hardeningsBeaten.push(on);
      }
    }
    const height = Math.max(before.height ?? 0, boss && result.won && before.won ? attempt.height ?? 0 : 0);
    if (height > (before.height ?? 0)) earned.push({ why: { for: 'height', challenge: id, height }, what: [dustOf(DUST.height)] });
    for (const share of boss ? MILESTONES : []) {
      if (reached < share || milestones.includes(share)) continue;
      milestones.push(share);
      earned.push({ why: { for: 'milestone', challenge: id, share }, what: [plain(POINTS.milestone)] });
    }
    if (counts && reached > before.best) {
      const full = boss ? DUST.recordBoss : DUST.recordOrdinary;
      earned.push({ why: { for: 'record', challenge: id }, what: [dustOf(Math.max(1, Math.round((reached - before.best) * full)))] });
    }
    // A beaten boss still has records to break in his heavier versions.
    const heavierBest: Record<string, number> = { ...before.heavierBest };
    const version = (attempt.height ?? 0) > 0 ? 'height' : keyOf(attempt.hardenings);
    const done = version === 'height' ? (attempt.height ?? 0) <= (before.height ?? 0) : before.hardeningsBeaten.some((set) => keyOf(set) === version);
    if (boss && before.won && version !== '' && !done) {
      const further = reached - (heavierBest[version] ?? 0);
      if (result.won) delete heavierBest[version];
      else if (further > 0) {
        heavierBest[version] = reached;
        earned.push({ why: { for: 'record', challenge: id }, what: [dustOf(Math.max(1, Math.round(further * DUST.recordHeavier)))] });
      }
    }
    const progress: ChallengeProgress = {
      best: Math.max(before.best, reached), milestones, won: before.won || result.won, hardeningsBeaten,
      ...(height > 0 ? { height } : {}),
      ...(Object.keys(heavierBest).length > 0 ? { heavierBest } : {}),
      previous: { build, challenge, result, rulesVersion: engine.rulesVersion },
    };
    return { state: { ...state, challenges: { ...state.challenges, [id]: progress } }, earned };
  }

  return {
    data,
    newGame: (today): SaveState => ({
      version: SAVE_VERSION, rulesVersion: engine.rulesVersion, pointsEarned: {}, dustEarned: 0, firstDay: today, days: {},
      current: { stars: {}, parts: data.opening.row, orders: [], partItems: {} },
      builds: [], items: [], moments: [], challenges: {}, discoveries: [], introduced: [], monthlyBuilds: [],
      settings: { music: true, sound: true, motion: 'system', explanations: true },
    }),
    giveStart: (state) => ((state.pointsEarned.plain ?? 0) >= POINTS.start
      ? { state, earned: [] }
      : hand(state, [{ why: { for: 'start' }, what: [plain(POINTS.start)] }])),
    pointsLeft(state, build = state.current) {
      const left = Object.fromEntries(COLORS.map((color) => [color, state.pointsEarned[color] ?? 0])) as Record<PointColor, number>;
      for (const color of Object.values(build.stars)) left[color]--;
      for (const color of COLORS) left[color] = Math.max(0, left[color]);
      return left;
    },
    dustLeft: (state) => Math.max(0, state.dustEarned -
      state.items.reduce((sum, item) => sum + LEVEL_COST.slice(0, item.level - 1).reduce((total, cost) => total + cost, 0), 0)),
    nextLevelCost: (item) => LEVEL_COST[item.level - 1],
    waitingDays: (state, today): readonly DayKey[] => daysFrom(state.firstDay, today).filter((day) => !Object.hasOwn(state.days, day)),
    recordDay(state, { day, activities }, color) {
      if (Object.hasOwn(state.days, day) || !(dayNumber(day) >= dayNumber(state.firstDay))) return { state, earned: [] };
      return hand(
        { ...state, days: { ...state.days, [day]: { activities: [...activities], color } } },
        [{ why: { for: 'day' }, what: [{ reward: 'points', count: POINTS.day, color }] }],
      );
    },
    finishAttempt(state, attempt) {
      const { state: after, earned } = attempt.challenge.kind === 'daily' ? finishDaily(state, attempt) : finishChallenge(state, attempt);
      if (attempt.challenge.id === data.opening.challenge.id) return hand(after, earned);
      const fresh = data.discoveries
        .filter((one) => !after.discoveries.includes(one.id) && one.found(attempt)).slice(0, DISCOVERIES_AT_ONCE);
      return hand({ ...after, discoveries: [...after.discoveries, ...fresh.map((one) => one.id)] }, [
        ...earned,
        ...fresh.map((one): EarnedReward => ({ why: { for: 'discovery', discovery: one.id }, what: [plain(POINTS.discovery)] })),
      ]);
    },
    nextHeight: (state, boss) => (state.challenges[boss]?.won ? (state.challenges[boss].height ?? 0) + 1 : undefined),
    heavier(boss, hardenings, height) {
      const challenge = engine.withHardenings(boss, hardenings);
      if (height <= 0) return challenge;
      return { ...challenge, traits: [...challenge.traits, { trait: 'demandScale', params: { factor: 1 + HEIGHT_STEP * height } }] };
    },
    async withDaily(state, today, worker) {
      if (state.daily?.day === today) return state;
      const beaten = data.bosses.filter((boss) => state.challenges[boss.id]?.won).map((boss) => boss.id);
      const challenge = await makeDaily(today, {
        catalog: { ...data.catalog, sky: visibleSky(data.catalog.sky, beaten) },
        points: COLORS.reduce((sum, color) => sum + (state.pointsEarned[color] ?? 0), 0),
        owned: { items: state.items, moments: state.moments },
      }, [state.current, ...state.builds.slice(-6).map(({ build }) => build)], worker);
      return challenge ? { ...state, daily: { day: today, challenge, won: false } } : state;
    },
  };
}
