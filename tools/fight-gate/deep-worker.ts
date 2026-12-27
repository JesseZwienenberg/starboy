import { parentPort } from 'node:worker_threads';
import type { BotStyle, Command, FightInput, FightLoadout, FightResult, FightRule, OpponentDef } from '../../src/contracts/fight/index.ts';
import { TICKS_PER_TURN } from '../../src/contracts/fight/index.ts';
import { createFight } from '../../src/fight/fight.ts';
import { deepBosses } from '../../src/fight/index.ts';
import { createPlanner, createThinker, playTurn } from '../../src/fight/planner.ts';
import { mulberry } from '../fight-proof/players.ts';
import { deepLoadout, deepPlan, starNames } from './deep-builds.ts';

/** One build against one boss, in one way. */
export interface DeepTask {
  boss: string; index: number; points: number; hp: number; damage: number; style: BotStyle;
  swap?: readonly [number, number];
  withoutFigures?: true;
  /** Also what someone would do who looks at this turn only. */
  compare?: true;
  /** Looks for a short series of moves that wins by itself, instead of playing. */
  loop?: true;
}
export interface DeepPlayed {
  index: number; won: boolean; why: FightResult['why']; hpLeft: number; reached: number; turns: number;
  row: string[]; abilities: string[]; figures: string[]; items: string[]; stars: string[];
  moves: string[]; differs: number; guards: number; made: string[]; reactions: number;
  /** Share of all damage that came from one ability. */
  most: number;
  /** The last twelve moves were the same four, five or fewer over and over. */
  circles: boolean;
}

export function heavier(boss: OpponentDef, hp: number, damage: number): OpponentDef {
  const rules: FightRule[] = [...boss.rules, { rule: 'bossHp', params: { factor: hp } }, { rule: 'bossDamage', params: { factor: damage } }];
  return { ...boss, rules };
}

function perform(task: DeepTask): DeepPlayed | boolean {
  const plan = deepPlan(task.index, task.points);
  if (task.swap) { const [a, b] = task.swap; [plan.row[a], plan.row[b]] = [plan.row[b]!, plan.row[a]!]; }
  const full = deepLoadout(plan);
  const loadout: FightLoadout = task.withoutFigures ? { ...full, figures: [] } : full;
  const input: FightInput = { loadout, opponent: heavier(deepBosses.find(({ id }) => id === task.boss)!, task.hp, task.damage) };
  if (task.loop) return winsByRepeating(input, task.index);

  const fight = createFight(input);
  const bot = createPlanner(input, task.style);
  const think = createThinker(input, { ...task.style, ahead: false });
  const moves: string[] = []; const made: string[] = []; let differs = 0; let guards = 0; let reactions = 0;
  const by = new Map<string, number>(); let dealt = 0;
  while (!fight.state.result) {
    const { state } = fight;
    const [move] = bot(state);
    if (task.compare && JSON.stringify(think(fight)) !== JSON.stringify(move)) differs++;
    const shape = move!.do === 'ability' ? state.elements[move!.slot.place]!.slots[move!.slot.which] : undefined;
    if (move!.do === 'dodge' || shape?.shape!.signs[0] === 'guard') guards++;
    moves.push(shape?.ability ?? move!.do);
    for (const event of playTurn(fight, move!)) {
      if (event.type === 'figure') made.push(event.figure);
      if (event.type === 'reaction') reactions++;
      if (event.type === 'damage') { dealt += event.amount; if (event.ability !== 'basic') by.set(event.ability!, (by.get(event.ability!) ?? 0) + event.amount); }
    }
  }
  const { won, why, hpLeft, reached, ticks } = fight.state.result;
  return {
    index: task.index, won, why, hpLeft, reached, turns: Math.ceil(ticks / TICKS_PER_TURN), row: plan.row,
    abilities: loadout.abilities.flat().map(({ id }) => id), figures: plan.figures, items: plan.items, stars: starNames(plan), moves, differs, guards, made, reactions,
    most: Math.max(0, ...by.values()) / dealt, circles: circles(moves),
  };
}
const circles = (moves: readonly string[]): boolean => {
  const end = moves.slice(-12);
  return end.length === 12 && [1, 2, 3, 4, 5].some((size) => end.every((move, i) => i < size || move === end[i - size]));
};
/** The best series of four to eight moves that hill climbing finds; what cannot be done becomes a rest. */
function winsByRepeating(input: FightInput, seed: number): boolean {
  const rng = mulberry(seed + 11);
  const all: Command[] = [
    ...([0, 1, 2, 3] as const).flatMap((place) => ([0, 1] as const).map((which): Command => ({ do: 'ability', slot: { place, which } }))), { do: 'dodge' }, { do: 'rest' },
  ];
  const fight = createFight(input);
  const start = fight.keep();
  const reach = (loop: readonly number[]): number => {
    start();
    for (let at = 0; ;) {
      let events = fight.state.burst >= 1 ? fight.step([{ do: 'burst' }]) : fight.step([all[loop[at++ % loop.length]!]!]);
      if (events.length === 0 || events.at(-1)?.type === 'refused') events = fight.step([{ do: 'rest' }]);
      for (let i = 1; i < TICKS_PER_TURN && events.at(-1)?.type !== 'end'; i++) events = fight.step();
      const last = events.at(-1);
      if (last?.type === 'end') return last.result.won ? 2 : last.result.reached;
    }
  };
  const any = (): number => Math.floor(rng() * all.length);
  for (const size of [4, 5, 6, 7, 8]) for (let round = 0; round < 3; round++) {
    let loop = Array.from({ length: size }, any); let best = reach(loop);
    for (let step = 0; step < 200 && best < 2; step++) {
      const other = [...loop];
      for (let k = rng() < 0.4 ? 2 : 1; k > 0; k--) other[Math.floor(rng() * size)] = any();
      const found = reach(other);
      if (found >= best) { loop = other; best = found; }
    }
    if (best >= 2) return true;
  }
  return false;
}
parentPort?.on('message', (task: DeepTask) => parentPort!.postMessage(perform(task)));
