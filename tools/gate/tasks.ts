import type { AttemptResult, BossDef, ChallengeDef } from '../../src/contracts/index.ts';
import { simulate } from '../../src/engine/simulate.ts';
import { createRng } from '../../src/engine/rng.ts';
import type { KitId } from './kits.ts';
import { playersWith, type GateBuild } from './players.ts';

interface Base {
  seed: number; count: number; points: number;
  /** Items, colours and the stars of beaten bosses. */
  kit?: KitId;
}
/** How many of `count` random builds win at each scale; `scales` go up. */
export interface SurviveTask extends Base { do: 'survive'; boss: BossDef; scales: number[] }
/** Random builds that win, with what they depend on. */
export interface WinnersTask extends Base { do: 'winners'; boss: BossDef }
/** Players who change one thing at a time and keep it when it is not worse. */
export interface BlindTask extends Base { do: 'blind'; boss: BossDef; limit: number }
/** Targeted search for one build that beats every boss. */
export interface AllTask extends Base { do: 'all'; bosses: BossDef[]; steps: number }
export type Task = SurviveTask | WinnersTask | BlindTask | AllTask;

export interface Winner {
  parts: string;
  big: string[];
  reserve: number;
  /** One random swap of two parts: did it lose, and how much Reserve did it change? */
  swap: Change;
  /** The same for all six swaps: how many matter. */
  swapsThatMatter: number;
  noOrders: Change;
}
export interface Change { lost: boolean; reserve: number }

/** Where one targeted search ended; `build` only when it beats every boss. */
export interface Climb { best: number; beaten: number; lost: string[]; build?: GateBuild }

export type TaskResult<T extends Task> =
  T extends SurviveTask ? number[] :
  T extends WinnersTask ? Winner[] :
  T extends BlindTask ? number[] :
  Climb[];

const score = (result: AttemptResult): number => (result.won ? 1 + result.reserveLeft : result.reached);
export const matters = (change: Change): boolean => change.lost || change.reserve >= 0.1;

export function perform(task: Task): unknown {
  const rng = createRng(task.seed);
  const { bigStarsOf, mutate, randomBuild, toLoadout } = playersWith(task.kit);
  const run = (build: GateBuild, challenge: ChallengeDef): AttemptResult => simulate({ loadout: toLoadout(build), challenge });
  switch (task.do) {
    case 'survive': {
      const wins = task.scales.map(() => 0);
      for (let i = 0; i < task.count; i++) {
        const loadout = toLoadout(randomBuild(rng, task.points));
        for (let s = 0; s < task.scales.length; s++) {
          if (!simulate({ loadout, challenge: { ...task.boss, scale: task.scales[s]! } }).won) break;
          wins[s]!++;
        }
      }
      return wins;
    }
    case 'winners': {
      const winners: Winner[] = [];
      for (let i = 0; i < task.count; i++) {
        const build = randomBuild(rng, task.points);
        const result = run(build, task.boss);
        if (!result.won) continue;
        const compare = (other: GateBuild): Change => {
          const now = run(other, task.boss);
          return { lost: !now.won, reserve: Math.abs(now.reserveLeft - result.reserveLeft) };
        };
        const swaps: Change[] = [];
        for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
          const parts = [...build.parts];
          [parts[a], parts[b]] = [parts[b]!, parts[a]!];
          swaps.push(compare({ ...build, parts }));
        }
        winners.push({
          parts: [...build.parts].sort().join('+'), big: bigStarsOf(build), reserve: result.reserveLeft,
          swap: swaps[i % 6]!, swapsThatMatter: swaps.filter(matters).length,
          noOrders: compare({ ...build, orders: [] }),
        });
      }
      return winners;
    }
    case 'blind': {
      const tries: number[] = [];
      for (let i = 0; i < task.count; i++) {
        let build = randomBuild(rng, task.points);
        let best = score(run(build, task.boss));
        let attempts = 1;
        while (best <= 1 && attempts < task.limit) {
          const next = mutate(rng, build, task.points);
          const value = score(run(next, task.boss));
          attempts++;
          if (value >= best) { build = next; best = value; }
        }
        tries.push(attempts);
      }
      return tries;
    }
    case 'all': {
      const found: Climb[] = [];
      for (let i = 0; i < task.count; i++) {
        const judge = (build: GateBuild): { best: number; beaten: number } => {
          let best = 0; let beaten = 0;
          for (const boss of task.bosses) {
            const result = run(build, boss);
            best += result.reached;
            if (result.won) beaten++;
          }
          return { best, beaten };
        };
        let build = randomBuild(rng, task.points);
        let value = judge(build);
        let most = value.beaten;
        for (let step = 0; step < task.steps && value.beaten < task.bosses.length; step++) {
          const next = mutate(rng, build, task.points);
          const now = judge(next);
          if (now.best >= value.best) { build = next; value = now; most = Math.max(most, now.beaten); }
        }
        found.push({
          best: value.best, beaten: most, lost: task.bosses.filter((boss) => !run(build, boss).won).map((boss) => boss.id),
          ...(value.beaten === task.bosses.length ? { build } : {}),
        });
      }
      return found;
    }
  }
}
