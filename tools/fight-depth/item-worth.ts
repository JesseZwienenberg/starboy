/**
 * Whom does an item suit? Plays random builds without items, and again with one, in the real engine: a good item is a gift
 * for some builds and a burden for others. `node tools/fight-depth/item-worth.ts` takes a few minutes, `BUILDS=8` one.
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { createFight } from '../../src/fight/fight.ts';
import { deepCatalog } from '../../src/fight/index.ts';
import { createPlanner, playTurn } from '../../src/fight/planner.ts';
import { deepLoadout, deepPlan } from '../fight-gate/deep-builds.ts';
import { drafts } from './drafts.ts';
import { itemIdeas, type ItemIdea } from './item-ideas.ts';

const BOSSES = ['tennis-player', 'the-wall', 'empty-page'];
const items: readonly ItemIdea[] = [
  ...deepCatalog.items.map(({ id, slot, levels }): ItemIdea => ({ id, slot: slot === 'element' ? 'bag' : slot, effects: levels[0] })), ...itemIdeas,
];
interface Task { boss: string; index: number; item: number }
interface Played extends Task { score: number }

/** For an item of one element: builds that have it. */
const fits = (index: number, { slot }: ItemIdea): boolean => slot === 'pocket' || slot === 'wrist' || slot === 'bag' || deepPlan(index, 20).row.includes(slot);

function perform(task: Task): Played {
  const full = deepLoadout(deepPlan(task.index, 20));
  const item = items[task.item];
  const loadout = { ...full, effects: [
    ...full.effects.filter(({ source }) => source.from !== 'item'),
    ...(item?.effects ?? []).map((effect) => ({ source: { from: 'item' as const, id: item!.id, carrier: item!.slot }, effect, strength: 1 })),
  ] };
  const input = { loadout, opponent: drafts.find(({ id }) => id === task.boss)!.opponent(loadout) };
  const fight = createFight(input);
  const bot = createPlanner(input, { answers: true, chains: true, ahead: true });
  while (!fight.state.result) playTurn(fight, bot(fight.state)[0]!);
  const { won, hpLeft, reached } = fight.state.result;
  return { ...task, score: won ? 1 + hpLeft : reached };
}

if (!isMainThread) parentPort!.on('message', (task: Task) => parentPort!.postMessage(perform(task)));
else {
  const BUILDS = Number(process.env['BUILDS'] ?? 40);
  const tasks: Task[] = [];
  for (const boss of BOSSES) for (let item = -1; item < items.length; item++) {
    for (let index = 0, found = 0; found < BUILDS; index++) if (item < 0 ? index < BUILDS * 3 : fits(index, items[item]!)) { found++; tasks.push({ boss, index, item }); } else if (item < 0) break;
  }
  // Every build that some item is tried on also plays without one.
  const bare = new Set(tasks.filter(({ item }) => item < 0).map(({ boss, index }) => `${boss} ${index}`));
  for (const { boss, index } of [...tasks]) if (!bare.has(`${boss} ${index}`)) { bare.add(`${boss} ${index}`); tasks.push({ boss, index, item: -1 }); }
  const all: Played[] = [];
  await Promise.all(Array.from({ length: availableParallelism() }, () => new Promise<void>((done, failed) => {
    const worker = new Worker(new URL(import.meta.url));
    const next = (): void => { const task = tasks.pop(); if (task) worker.postMessage(task); else void worker.terminate().then(() => done()); };
    worker.on('error', failed);
    worker.on('message', (played: Played) => { all.push(played); next(); });
    next();
  })));
  const without = new Map(all.filter(({ item }) => item < 0).map((one) => [`${one.boss} ${one.index}`, one.score]));
  const pct = (share: number): string => `${Math.round(share * 100)}%`.padStart(4);
  console.log('Builds that get at least 10% further with it / less far, and the middle change, per boss');
  items.forEach(({ id }, item) => {
    const say = BOSSES.map((boss) => {
      const change = all.filter((one) => one.item === item && one.boss === boss).map((one) => one.score - without.get(`${boss} ${one.index}`)!).sort((a, b) => a - b);
      const share = (is: (by: number) => boolean): string => pct(change.filter(is).length / change.length);
      return `${share((by) => by >= 0.1)} /${share((by) => by <= -0.1)} ${change[Math.floor(change.length / 2)]!.toFixed(2).padStart(6)}`;
    });
    console.log(`${id.padEnd(16)}${say.join('   |')}`);
  });
}
