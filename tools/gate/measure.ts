import type { BossDef } from '../../src/contracts/index.ts';
import { KITS, type KitId } from './kits.ts';
import type { Pool } from './pool.ts';
import { matters, type Winner } from './tasks.ts';

/** Roughly the points the player has when each boss is their next goal. */
export const POINTS: Readonly<Record<string, number>> = Object.fromEntries(Object.entries(KITS).map(([id, kit]) => [id, kit.points]));

/** Which share of random builds should win. The gate allows 0.2% to 1%. */
export const TARGET: Readonly<Record<string, number>> = {
  'tennis-player': 0.006, 'the-wall': 0.0058, 'empty-page': 0.0034, 'eight-headed': 0.0027,
};

const split = (total: number, size: number): number[] =>
  Array.from({ length: Math.ceil(total / size) }, (_, i) => Math.min(size, total - i * size));

/** The scale at which this share of random builds wins. */
export async function calibrate(pool: Pool, boss: BossDef, points: number, target: number, count: number, seed = 1000): Promise<number> {
  let low = boss.scale * 0.8;
  for (;;) {
    const scales = Array.from({ length: 22 }, (_, i) => low * 1.045 ** i);
    const parts = await Promise.all(split(count, 1000).map((n, i) =>
      pool.run({ do: 'survive', kit: boss.id as KitId, boss, scales, points, count: n, seed: seed + i })));
    const share = scales.map((_, s) => parts.reduce((sum, wins) => sum + wins[s]!, 0) / count);
    if (share[0]! <= target) { low *= 0.5; continue; }
    const next = share.findIndex((value) => value <= target);
    if (next < 0) { low = scales.at(-1)!; continue; }
    const [a, b] = [share[next - 1]!, share[next]!];
    return Math.round((scales[next - 1]! + (scales[next]! - scales[next - 1]!) * ((a - target) / (a - b))) * 1000) / 1000;
  }
}

export interface BossMeasure {
  boss: string; points: number; scale: number; tried: number; wins: number;
  /** Shares of the winners, highest first. */
  sets: [string, number][]; parts: [string, number][]; big: [string, number][];
  /** Winners for whom a random swap, or taking the orders away, matters. */
  swapOrOrders: number; swap: number; anySwap: number; orders: number; ordersDecide: number; swapDecides: number;
  blind: { quarter: number; median: number; threeQuarters: number };
}

const shares = (winners: Winner[], of: (winner: Winner) => string[]): [string, number][] => {
  const count = new Map<string, number>();
  for (const winner of winners) for (const id of of(winner)) count.set(id, (count.get(id) ?? 0) + 1);
  return [...count].map(([id, n]): [string, number] => [id, n / winners.length]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
};

export async function measureBoss(pool: Pool, boss: BossDef, points: number, tried: number, players: number, seed = 1): Promise<BossMeasure> {
  const [found, blind] = await Promise.all([
    Promise.all(split(tried, 2000).map((count, i) => pool.run({ do: 'winners', kit: boss.id as KitId, boss, points, count, seed: seed * 1e6 + i }))),
    Promise.all(split(players, 10).map((count, i) => pool.run({ do: 'blind', kit: boss.id as KitId, boss, points, count, limit: 2000, seed: seed * 1e6 + 5e5 + i }))),
  ]);
  const winners = found.flat();
  const tries = blind.flat().sort((a, b) => a - b);
  const share = (test: (winner: Winner) => boolean): number => winners.filter(test).length / winners.length;
  return {
    boss: boss.id, points, scale: boss.scale, tried, wins: winners.length,
    sets: shares(winners, (w) => [w.parts]), parts: shares(winners, (w) => w.parts.split('+')), big: shares(winners, (w) => w.big),
    swapOrOrders: share((w) => matters(w.swap) || matters(w.noOrders)),
    swap: share((w) => matters(w.swap)), anySwap: share((w) => w.swapsThatMatter > 0), orders: share((w) => matters(w.noOrders)),
    ordersDecide: share((w) => w.noOrders.lost), swapDecides: share((w) => w.swap.lost),
    blind: { quarter: tries[Math.floor(players / 4)]!, median: tries[Math.floor(players / 2)]!, threeQuarters: tries[Math.floor(players * 3 / 4)]! },
  };
}

export async function searchForAll(pool: Pool, bosses: BossDef[], points: number, climbs: number, steps: number, seed = 77): Promise<{ beaten: number[]; blockers: Record<string, number> }> {
  const parts = await Promise.all(split(climbs, 5).map((count, i) =>
    pool.run({ do: 'all', kit: 'everything', bosses, points, count, steps, seed: seed * 1e6 + i })));
  const beaten = [0, 0, 0, 0, 0];
  const blockers: Record<string, number> = {};
  for (const { beaten: n, lost } of parts.flat()) {
    beaten[n]!++;
    for (const boss of lost) blockers[boss] = (blockers[boss] ?? 0) + 1;
  }
  return { beaten, blockers };
}
