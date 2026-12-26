import { parentPort } from 'node:worker_threads';
import type { BotStyle, FightRule } from '../../src/contracts/fight/index.ts';
import { TICKS_PER_TURN } from '../../src/contracts/fight/index.ts';
import { bosses } from '../../src/fight/data/bosses.ts';
import { play } from '../../src/fight/bot.ts';
import { loadoutOf, planOf, pointsOf, type Layer } from './players.ts';

/** Builds `from` up to `from + count`, all played in one way. */
export interface Task {
  boss: string; from: number; count: number; spend: number; style: BotStyle;
  /** On top of the data, to look for the right weight. */
  hp?: number; damage?: number;
  /** Two places change. */
  swap?: readonly [number, number];
  /** This many extra points, all in one layer. */
  extra?: { layer: Layer; count: number };
}
export interface Played {
  index: number; row: string[]; picks: string[];
  won: boolean; reached: number; hpLeft: number; turns: number; fullChains: number; reactions: number;
}

function perform(task: Task): Played[] {
  const boss = bosses.find(({ id }) => id === task.boss)!;
  const rules: FightRule[] = [...boss.rules, { rule: 'bossHp', params: { factor: task.hp ?? 1 } }, { rule: 'bossDamage', params: { factor: task.damage ?? 1 } }];
  return Array.from({ length: task.count }, (_, i) => {
    const index = task.from + i;
    const plan = planOf(index, task.spend);
    if (task.swap) { const [a, b] = task.swap; [plan.row[a], plan.row[b]] = [plan.row[b]!, plan.row[a]!]; }
    if (task.extra) { const own = pointsOf(task.extra.layer); for (let k = 0; k < task.extra.count; k++) plan.spent.push(own[k % own.length]!); }
    const { result, events } = play({ loadout: loadoutOf(plan), opponent: { ...boss, rules } }, task.style, true);
    return {
      index, row: plan.row, picks: plan.row.flatMap((element) => plan.picks[element]),
      won: result.won, reached: result.reached, hpLeft: result.hpLeft, turns: result.ticks / TICKS_PER_TURN,
      fullChains: events.filter((event) => event.type === 'chainFull').length, reactions: events.filter((event) => event.type === 'reaction').length,
    };
  });
}
parentPort!.on('message', (task: Task) => parentPort!.postMessage(perform(task)));
