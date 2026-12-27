/**
 * Measures the requirements of docs/GEVECHT.md for the second proof: `node tools/fight-gate/deep.ts`, a few minutes.
 * `BUILDS=120` is faster, `POINTS=20` is what a player has by then, `HP=1.1 DAMAGE=1.2` tries another weight,
 * `FROM=5000` takes other builds, `BOSS=the-wall` measures one of them, and `QUICK=1` only plays, for finding the weight.
 */
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { BotStyle } from '../../src/contracts/fight/index.ts';
import { deepBosses, deepCatalog } from '../../src/fight/index.ts';
import type { DeepPlayed, DeepTask } from './deep-worker.ts';

const BUILDS = Number(process.env['BUILDS'] ?? 400);
/** Another number tries builds that nothing was tuned on. */
const FROM = Number(process.env['FROM'] ?? 0);
const POINTS = Number(process.env['POINTS'] ?? 20);
const [hp, damage] = [Number(process.env['HP'] ?? 1), Number(process.env['DAMAGE'] ?? 1)];
/** Requirements that need many fights per build look at this many winners. */
const SOME = 80;
const PAIRS = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] as const;
const ahead: BotStyle = { answers: true, chains: true, ahead: true };
const pct = (share: number): string => `${Math.round(share * 100)}%`;
const middle = (list: readonly number[], at = 0.5): number => [...list].sort((a, b) => a - b)[Math.floor(list.length * at)] ?? 0;
const mean = (list: readonly number[]): number => list.reduce((sum, one) => sum + one, 0) / Math.max(1, list.length);

const idle = Array.from({ length: availableParallelism() }, () => new Worker(new URL('./deep-worker.ts', import.meta.url)));
const all = [...idle];
const waiting: (() => void)[] = [];
async function one<T>(task: DeepTask): Promise<T> {
  while (idle.length === 0) await new Promise<void>((resolve) => waiting.push(resolve));
  const worker = idle.pop()!;
  try {
    return await new Promise<T>((resolve, reject) => {
      const failed = (error: Error): void => reject(error);
      worker.once('error', failed);
      worker.once('message', (answer: T) => { worker.off('error', failed); resolve(answer); });
      worker.postMessage(task);
    });
  } finally { idle.push(worker); waiting.shift()?.(); }
}
const play = (tasks: readonly DeepTask[]): Promise<DeepPlayed[]> => Promise.all(tasks.map((task) => one<DeepPlayed>(task)));

const winnersOf = new Map<string, Set<number>>();
for (const boss of deepBosses.filter(({ id }) => !process.env['BOSS'] || id === process.env['BOSS'])) {
  const task = (index: number, more: Partial<DeepTask> = {}): DeepTask => ({ boss: boss.id, index, points: POINTS, hp, damage, style: ahead, ...more });
  const builds = Array.from({ length: BUILDS }, (_, i) => FROM + i);
  const played = await play(builds.map((i) => task(i, { compare: true })));
  const winners = played.filter(({ won }) => won);
  winnersOf.set(boss.id, new Set(winners.map(({ index }) => index)));
  if (process.env['QUICK']) { console.log(`${boss.id} life x ${hp} damage x ${damage}: ${pct(winners.length / BUILDS)} win, life left ${pct(middle(winners.map((p) => p.hpLeft)))}, turns ${middle(winners.map((p) => p.turns))}, guards ${pct(mean(winners.map((p) => p.guards / p.moves.length)))}, one ability ${pct(middle(played.map((p) => p.most)))}, circles ${pct(mean(winners.map((p) => Number(p.circles))))}, fell ${pct(played.filter(({ why }) => why === 'fell').length / BUILDS)}`); continue; }
  const again = async (more: Partial<DeepTask>): Promise<number> => (await play(winners.map(({ index }) => task(index, more)))).filter(({ won }) => won).length / winners.length;
  const some = winners.slice(0, SOME);
  const [now, unanswered, bare, loops, swapped] = await Promise.all([
    again({ style: { ...ahead, ahead: false } }), again({ style: { ...ahead, answers: false } }), again({ withoutFigures: true }),
    Promise.all(some.map(({ index }) => one<boolean>(task(index, { loop: true })))),
    Promise.all(some.flatMap(({ index, hpLeft }) => PAIRS.map(async (swap) => {
      const [after] = await play([task(index, { swap })]);
      return !after!.won || Math.abs(after!.hpLeft - hpLeft) >= 0.1;
    }))),
  ]);
  const whys = (['fell', 'timeUp'] as const).map((why) => `${why} ${pct(played.filter((p) => p.why === why).length / BUILDS)}`).join(', ');
  console.log(`\n== ${boss.id} at ${POINTS} points: ${pct(winners.length / BUILDS)} of ${BUILDS} builds win (${whys}); life left ${pct(middle(winners.map((p) => p.hpLeft)))}`);
  const turns = winners.map((p) => p.turns);
  console.log(`1. turns: middle ${middle(turns)} (15 to 24), 5% to 95%: ${middle(turns, 0.05)} to ${middle(turns, 0.95)}, most ${Math.max(...turns)} (40)`);
  console.log(`2. without answers ${pct(unanswered)} (at most 5%)`);
  console.log(`3. by repeating ${pct(mean(loops.map(Number)))} (at most 10%)`);
  console.log(`4. this turn only ${pct(now)} (at most 40%)`);
  console.log(`5. chooses otherwise ${pct(mean(winners.map((p) => p.differs / p.moves.length)))} (at least 33%); guards ${pct(mean(winners.map((p) => p.guards / p.moves.length)))} (at most 33%)`);
  console.log(`6. without figures ${pct(bare)} (at most 50%); figures made ${mean(winners.map((p) => p.made.length)).toFixed(1)}, reactions ${mean(winners.map((p) => p.reactions)).toFixed(1)}`);
  console.log(`7. swapping two places matters ${pct(mean(swapped.map(Number)))} (at least 80%)`);
  console.log(`   share of the damage by one ability: middle ${pct(middle(winners.map((p) => p.most)))}, 90%: ${pct(middle(winners.map((p) => p.most), 0.9))}; ends in a circle ${pct(mean(winners.map((p) => Number(p.circles))))}`);
  const count = (read: (p: DeepPlayed) => readonly string[]): [string, number][] => {
    const sum = new Map<string, number>();
    for (const p of winners) for (const id of new Set(read(p))) sum.set(id, (sum.get(id) ?? 0) + 1);
    return [...sum].sort((a, b) => b[1] - a[1]);
  };
  const share = (read: (p: DeepPlayed) => readonly string[]): string => count(read).map(([id, n]) => `${id} ${pct(n / winners.length)}`).join(', ');
  /** How much more often something wins than the average build does. */
  const lift = (read: (p: DeepPlayed) => readonly string[], ids: readonly string[]): string => ids.map((id): [string, number] => {
    const having = played.filter((p) => read(p).includes(id));
    return [id, having.filter(({ won }) => won).length / Math.max(1, having.length) / (winners.length / BUILDS)];
  }).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id} ${n.toFixed(1)}`).join(', ');
  console.log(`10. sets of elements above 8%: ${count((p) => [[...p.row].sort().join('+')]).filter(([, n]) => n / winners.length >= 0.08).length} (at least 4); elements ${share((p) => p.row)} (at most 90%)`);
  const big = deepCatalog.stars.filter(({ kind }) => kind === 'big').map(({ id }) => id);
  console.log(`    big stars ${share((p) => p.stars.filter((id) => big.includes(id)))} (at most 70%)`);
  console.log(`    figures ${share((p) => p.figures)}`);
  console.log(`    wins against the average: elements ${lift((p) => p.row, deepCatalog.elements.map(({ id }) => id))}`);
  console.log(`      figures ${lift((p) => p.figures, deepCatalog.figures!.map(({ id }) => id))}`);
  console.log(`      big stars ${lift((p) => p.stars, big)}`);
  console.log(`      small stars ${lift((p) => p.stars, deepCatalog.stars.map(({ id }) => id).filter((id) => !big.includes(id)))}`);
  console.log(`      items ${lift((p) => p.items, deepCatalog.items.map(({ id }) => id))}`);
  console.log(`      abilities ${lift((p) => p.abilities, deepCatalog.abilities.map(({ id }) => id))}`);
}
if (winnersOf.size === 2) {
  const [[a, first], [b, second]] = [...winnersOf] as [[string, Set<number>], [string, Set<number>]];
  const both = [...first].filter((i) => second.has(i)).length;
  console.log(`\n8. beats ${a} and also ${b}: ${pct(both / first.size)}, the other way round: ${pct(both / second.size)} (at most 25%)`);
}
await Promise.all(all.map((worker) => worker.terminate()));
