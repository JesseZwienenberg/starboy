/**
 * Do the bosses of docs/GEVECHT.md ask for different builds? Plays the same random builds with the real engine against
 * the two that exist and the sketches in `drafts.ts`: `node tools/fight-depth/rivals.ts` takes some minutes, `BUILDS=60` about one.
 * The weight of a sketch is a guess, so it compares the best tenth of the builds per boss: chance alone gives 10%.
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { TICKS_PER_TURN } from '../../src/contracts/fight/index.ts';
import { createFight } from '../../src/fight/fight.ts';
import { createPlanner, playTurn } from '../../src/fight/planner.ts';
import { deepLoadout, deepPlan, starNames } from '../fight-gate/deep-builds.ts';
import { drafts } from './drafts.ts';

interface Task { at: number; index: number; swapped?: true }
interface Played extends Task { score: number; won: boolean; turns: number; most: number; guards: number; traits: string[] }

function perform({ at, index, swapped }: Task): Played {
  const { opponent, lasts } = drafts[at]!;
  const plan = deepPlan(index, 20);
  if (swapped) plan.row.reverse();
  const loadout = deepLoadout(plan);
  const input = { loadout, opponent: opponent(loadout) };
  const fight = createFight(input);
  const bot = createPlanner(input, { answers: true, chains: true, ahead: true });
  const by = new Map<string, number>(); let dealt = 0; let guards = 0; let turns = 0;
  while (!fight.state.result && !(lasts && turns >= lasts)) {
    const [move] = bot(fight.state);
    const sign = move!.do === 'ability' ? fight.state.elements[move!.slot.place]!.slots[move!.slot.which].shape!.signs[0] : undefined;
    if (move!.do === 'dodge' || sign === 'guard') guards++;
    for (const event of playTurn(fight, move!)) if (event.type === 'damage') {
      dealt += event.amount;
      if (event.ability !== 'basic') by.set(event.ability!, (by.get(event.ability!) ?? 0) + event.amount);
    }
    turns++;
  }
  const { result, hp, maxHp } = fight.state;
  const stands = lasts !== undefined && !result;
  const won = stands || (result?.won ?? false);
  const score = won ? 1 + (stands ? hp / maxHp : result!.hpLeft) : lasts ? result!.ticks / TICKS_PER_TURN / lasts : result!.reached;
  return {
    at, index, ...(swapped ? { swapped } : {}), score, won, turns, most: Math.max(0, ...by.values()) / Math.max(1, dealt), guards: guards / turns,
    traits: [...plan.row, ...loadout.abilities.flat().map(({ id }) => id), ...plan.figures, ...plan.items, ...new Set(starNames(plan))],
  };
}

if (!isMainThread) parentPort!.on('message', (task: Task) => parentPort!.postMessage(perform(task)));
else {
  const BUILDS = Number(process.env['BUILDS'] ?? 300);
  const only = process.env['BOSS'];
  const chosen = drafts.map((_, at) => at).filter((at) => !only || only.split(',').includes(drafts[at]!.id));
  const tasks: Task[] = Array.from({ length: BUILDS }, (_, index) => chosen.flatMap((at): Task[] => [{ at, index }, { at, index, swapped: true }])).flat();
  const all: Played[] = [];
  await Promise.all(Array.from({ length: availableParallelism() }, () => new Promise<void>((done, failed) => {
    const worker = new Worker(new URL(import.meta.url));
    const next = (): void => { const task = tasks.pop(); if (task) worker.postMessage(task); else void worker.terminate().then(() => done()); };
    worker.on('error', failed);
    worker.on('message', (played: Played) => { all.push(played); next(); });
    next();
  })));
  const pct = (share: number): string => `${Math.round(share * 100)}%`.padStart(4);
  const middle = (list: readonly number[]): number => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
  const best = new Map<number, Set<number>>();
  for (const at of chosen) {
    const played = all.filter((one) => one.at === at && !one.swapped);
    const top = [...played].sort((a, b) => b.score - a.score).slice(0, Math.max(1, Math.round(BUILDS / 10)));
    best.set(at, new Set(top.map(({ index }) => index)));
    const other = new Map(all.filter((one) => one.at === at && one.swapped).map((one) => [one.index, one]));
    const order = top.filter((one) => Math.abs(one.score - other.get(one.index)!.score) >= 0.1).length / top.length;
    const often = [...new Set(played.flatMap(({ traits }) => traits))].map((trait): [string, number] => {
      const share = (list: readonly Played[]): number => list.filter(({ traits }) => traits.includes(trait)).length / list.length;
      return [trait, share(played) < 0.05 ? 0 : share(top) / share(played)];
    }).sort((a, b) => b[1] - a[1]);
    const say = (list: [string, number][]): string => list.map(([id, n]) => `${id} ${n.toFixed(1)}`).join(', ');
    console.log(`\n${drafts[at]!.id}: ${pct(played.filter(({ won }) => won).length / BUILDS)} win, middle score ${middle(played.map(({ score }) => score)).toFixed(2)}, turns ${middle(played.map(({ turns }) => turns))}, guards ${pct(middle(top.map(({ guards }) => guards)))}, one move ${pct(middle(top.map(({ most }) => most)))}, row reversed matters ${pct(order)}`);
    console.log(`  more in the best: ${say(often.slice(0, 9))}\n  less: ${say(often.filter(([, n]) => n > 0).slice(-6))}`);
  }
  console.log(`\nOf the best tenth against the row, also in the best tenth against the column:\n${''.padEnd(15)}${chosen.map((at) => drafts[at]!.id.slice(0, 9).padStart(11)).join('')}`);
  for (const a of chosen) console.log(drafts[a]!.id.padEnd(15) + chosen.map((b) => (a === b ? '-' : pct([...best.get(a)!].filter((i) => best.get(b)!.has(i)).length / best.get(a)!.size)).padStart(11)).join(''));
}
