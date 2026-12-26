/** Measures whether the rules of docs/GEVECHT.md do what they promise. `node tools/fight-proof/run.ts` prints the tables. */
import type { ElementId } from '../../src/contracts/fight/index.ts';
import { bosses, points, type TimedBoss, type TimedStyle } from './data.ts';
import { ELEMENTS, mulberry, randomPlan, toFighter, type Plan } from './players.ts';
import { fight, type Outcome, type Weight } from './sim.ts';

const POINTS = 40;
const BUILDS = Number(process.env['BUILDS'] ?? 4000);
const SAMPLE = 500;
/** How many random builds should win. */
const WINS = 0.03;
const careful: TimedStyle = { reaction: 6, answers: true, chains: true };
const percent = (x: number) => `${Math.round(x * 1000) / 10}%`;
const middle = (list: number[]) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
const plans = (seed: number, count: number) => { const rng = mulberry(seed); return Array.from({ length: count }, () => randomPlan(rng, POINTS)); };
const play = (plan: Plan, boss: TimedBoss, weight: Weight, style = careful): Outcome => fight(toFighter(plan), boss, weight, style);

function search(test: (x: number) => boolean, low: number, high: number): number {
  for (let i = 0; i < 9; i++) { const x = Math.sqrt(low * high); if (test(x)) low = x; else high = x; }
  return low;
}
/** Life of the boss for a fight of the wanted length, then his strength for the wanted share of winners. */
function weigh(boss: TimedBoss): Weight {
  const some = plans(5, 200);
  const hp = search((x) => middle(some.map((p) => play(p, boss, { hp: x, damage: 0 }).ticks)) < 2150, 0.5, 12);
  const many = plans(6, 1500);
  const damage = search((x) => many.filter((p) => play(p, boss, { hp, damage: x }).won).length / many.length > WINS, 0.1, 12);
  return { hp, damage };
}

const weights = bosses.map(weigh);
const all = plans(1, BUILDS);
const results = bosses.map((boss, b) => all.map((plan) => play(plan, boss, weights[b]!)));
const winners = results.map((list) => all.filter((_, i) => list[i]!.won));
const table = (head: string[], rows: string[][]) => console.log(['', `| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n'));

console.log('## Length and winners');
table(['boss', 'life x', 'damage x', 'wins', 'winning fight: middle, 5% to 95%', 'full chains', 'reactions', 'heavy attacks'], bosses.map((boss, b) => {
  const won = results[b]!.filter((r) => r.won); const t = won.map((r) => r.ticks / 10).sort((x, y) => x - y);
  return [boss.id, weights[b]!.hp.toFixed(2), weights[b]!.damage.toFixed(2), percent(won.length / BUILDS), `${middle(t).toFixed(0)} s, ${t[Math.floor(t.length * 0.05)]?.toFixed(0)} to ${t[Math.floor(t.length * 0.95)]?.toFixed(0)}`,
    `${middle(won.map((r) => r.fullChains))}`, `${middle(won.map((r) => r.reactions))}`, `${middle(won.map((r) => r.asked))}`];
}));

console.log('\n## Timing or fingers: share of the same builds that wins');
const styles: [string, TimedStyle][] = [
  ['0.2 s', { ...careful, reaction: 2 }], ['0.6 s', careful], ['1.0 s', { ...careful, reaction: 10 }], ['1.5 s', { ...careful, reaction: 15 }],
  ['no chain', { ...careful, chains: false }], ['no answers', { ...careful, answers: false }],
];
table(['boss', ...styles.map(([name]) => name)], bosses.map((boss, b) => [boss.id, ...styles.map(([, style]) =>
  percent(all.slice(0, 2500).filter((p) => play(p, boss, weights[b]!, style).won).length / 2500))]));

console.log('\n## Of the winners of one boss, how many beat another');
table(['wins against', ...bosses.map((b) => b.id)], bosses.map((from, a) => [from.id, ...bosses.map((_, b) =>
  a === b ? '-' : percent(results[b]!.filter((r, i) => r.won && results[a]![i]!.won).length / winners[a]!.length))]));

console.log('\n## Elements among the winners');
table(['boss', ...ELEMENTS, 'sets with at least 8%', 'swap of two places matters'], bosses.map((boss, b) => {
  const own = winners[b]!; const sets = new Map<string, number>();
  for (const p of own) { const key = [...p.row].sort().join(); sets.set(key, (sets.get(key) ?? 0) + 1); }
  let matters = 0; const tried = own.slice(0, SAMPLE);
  for (const p of tried) {
    const row = [...p.row]; [row[0], row[2]] = [row[2]!, row[0]!];
    const before = play(p, boss, weights[b]!); const after = play({ ...p, row }, boss, weights[b]!);
    if (!after.won || Math.abs(after.hpLeft - before.hpLeft) >= 0.1) matters++;
  }
  return [boss.id, ...ELEMENTS.map((e) => percent(own.filter((p) => p.row.includes(e)).length / own.length)), `${[...sets.values()].filter((n) => n / own.length >= 0.08).length}`, percent(matters / tried.length)];
}));

console.log('\n## Twelve points in one layer: seconds longer on your feet than without');
const groups = ['evasion', 'armor', 'shield', 'delay', 'life', 'resist'] as const;
table(['boss', ...groups], bosses.map((boss, b) => {
  const base = plans(9, 150).map((p) => ({ ...p, spent: p.spent.slice(0, 28) }));
  // Without an end, so only the defence is measured.
  const heavy = { hp: 1e6, damage: weights[b]!.damage };
  const endless = { ...boss, foes: boss.foes, timeLimit: 3000 };
  const time = (list: Plan[]) => mean(list.map((p) => play(p, endless, heavy).ticks / 10));
  const without = time(base);
  return [boss.id, ...groups.map((group) => {
    const own = points.flatMap((p, i) => (p.group === group ? [i] : []));
    return `+${(time(base.map((p) => ({ ...p, spent: [...p.spent, ...Array.from({ length: 12 }, (_, k) => own[k % own.length]!)] }))) - without).toFixed(0)}`;
  })];
}));

console.log('\n## One build for everything');
{
  const rng = mulberry(77); let found = 0; let best = 0; const tries = 16;
  for (let t = 0; t < tries; t++) {
    let plan = all[results[t % 4]!.findIndex((r, i) => r.won && i > t * 150)] ?? randomPlan(rng, POINTS);
    const score = (p: Plan) => bosses.map((boss, b) => play(p, boss, weights[b]!)).reduce((s, r) => s + (r.won ? 1.5 : r.reached), 0);
    let now = score(plan);
    for (let step = 0; step < 200; step++) {
      const next: Plan = { row: [...plan.row], picks: { ...plan.picks }, spent: [...plan.spent] };
      const what = rng();
      if (what < 0.6) for (let k = 0; k < 3; k++) next.spent[Math.floor(rng() * POINTS)] = Math.floor(rng() * points.length);
      else if (what < 0.8) { const i = Math.floor(rng() * 4), j = Math.floor(rng() * 4); [next.row[i], next.row[j]] = [next.row[j]!, next.row[i]!]; }
      else { const out = ELEMENTS.filter((e) => !next.row.includes(e)); next.row[Math.floor(rng() * 4)] = out[Math.floor(rng() * out.length)] as ElementId; }
      const s = score(next); if (s >= now) { plan = next; now = s; }
    }
    const wins = bosses.filter((boss, b) => play(plan, boss, weights[b]!).won).length;
    best = Math.max(best, wins); if (wins === 4) found++;
  }
  console.log(`\n${found} of ${tries} directed searches of 200 steps end with a build that beats all four (best: ${best}).`);
}
