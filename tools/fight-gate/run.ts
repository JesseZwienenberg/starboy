/**
 * Measures the requirements of docs/GEVECHT.md that can be measured without a sky:
 * `node tools/fight-gate/run.ts`. With `WEIGH=1` it first looks for the right life and strength of the boss.
 */
import type { BotStyle } from '../../src/contracts/fight/index.ts';
import { bosses, play, trialBuilds } from '../../src/fight/index.ts';
import { ELEMENTS, type Layer } from './players.ts';
import { Pool } from './pool.ts';
import type { Played, Task } from './worker.ts';

const BUILDS = Number(process.env['BUILDS'] ?? 2000);
/** About what a player has at the first boss, and a little more. */
const SPEND = 40;
const WINS = 0.05;
const careful: BotStyle = { reaction: 6, answers: true, chains: true };
const styles: Record<string, BotStyle> = {
  '0.2 s': { ...careful, reaction: 2 }, '0.6 s': careful, '1.0 s': { ...careful, reaction: 10 },
  'no chain': { ...careful, chains: false }, 'no answers': { ...careful, answers: false },
};
const pct = (share: number): string => `${Math.round(share * 1000) / 10}%`;
const middle = (list: number[], at = 0.5): number => [...list].sort((a, b) => a - b)[Math.floor(list.length * at)] ?? 0;
const share = (list: Played[]): number => list.filter(({ won }) => won).length / list.length;

const pool = new Pool();
for (const boss of bosses) {
  const base: Task = { boss: boss.id, from: 0, count: BUILDS, spend: SPEND, style: careful };
  let weight = { hp: 1, damage: 1 };
  if (process.env['WEIGH']) {
    const search = async (low: number, high: number, test: (x: number) => Promise<boolean>): Promise<number> => {
      for (let i = 0; i < 7; i++) { const x = Math.sqrt(low * high); if (await test(x)) low = x; else high = x; }
      return low;
    };
    // The better builds win about three times as fast as the middle one would.
    for (let round = 0; round < 2; round++) {
      const damage = await search(0.2, 8, async (x) => share(await pool.play({ ...base, from: 50000, count: 300, hp: weight.hp, damage: x })) > WINS);
      const hp = await search(0.3, 4, async (x) =>
        middle((await pool.play({ ...base, from: 50000, count: 400, hp: x, damage: damage * weight.hp / x })).filter(({ won }) => won).map(({ seconds }) => seconds)) < 185);
      weight = { hp, damage: damage * weight.hp / hp };
    }
    weight.damage = await search(0.2, 8, async (x) => share(await pool.play({ ...base, from: 50000, count: 800, hp: weight.hp, damage: x })) > WINS);
    console.log(`${boss.id}: life x ${weight.hp.toFixed(3)}, damage x ${weight.damage.toFixed(3)}`);
  }
  const all = { ...base, ...weight };
  const played = Object.fromEntries(await Promise.all(Object.entries(styles).map(async ([name, style]) => [name, await pool.play({ ...all, style })] as const)));
  const normal = played['0.6 s']!;
  const winners = normal.filter(({ won }) => won);
  const seconds = winners.map((one) => one.seconds);
  console.log(`\n== ${boss.id}: ${winners.length} of ${BUILDS} builds win`);
  console.log(`1. length: middle ${middle(seconds)} s, 5% to 95%: ${middle(seconds, 0.05)} to ${middle(seconds, 0.95)} s; full chains ${middle(winners.map((one) => one.fullChains))}, reactions ${middle(winners.map((one) => one.reactions))}`);
  console.log(`2, 3, 6. wins per style: ${Object.entries(played).map(([name, list]) => `${name} ${pct(share(list))}`).join(', ')}`);
  console.log(`   no answers / 0.6 s ${pct(share(played['no answers']!) / share(normal))} (at most 5%); 1.0 s / 0.2 s ${pct(share(played['1.0 s']!) / share(played['0.2 s']!))} (at least 80%); no chain / chain ${pct(share(played['no chain']!) / share(normal))} (at most 60%)`);

  const swapped = await Promise.all(([[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] as const).map((swap) =>
    Promise.all(winners.slice(0, 60).map((one) => pool.play({ ...all, from: one.index, count: 1, swap })))));
  const matters = swapped.flatMap((list) => list.map(([after], i) => !after!.won || Math.abs(after!.hpLeft - winners[i]!.hpLeft) >= 0.1));
  console.log(`7. swapping two places matters: ${pct(matters.filter(Boolean).length / matters.length)} (at least 80%)`);

  const sets = new Map<string, number>(); const picks = new Map<string, number>();
  for (const { row, picks: own } of winners) {
    const key = [...row].sort().join('+'); sets.set(key, (sets.get(key) ?? 0) + 1);
    for (const pick of own) picks.set(pick, (picks.get(pick) ?? 0) + 1);
  }
  console.log(`8. elements: ${ELEMENTS.map((one) => `${one} ${pct(winners.filter(({ row }) => row.includes(one)).length / winners.length)}`).join(', ')}; sets above 8%: ${[...sets.values()].filter((n) => n / winners.length >= 0.08).length}`);
  console.log(`   first place: ${ELEMENTS.map((one) => `${one} ${pct(winners.filter(({ row }) => row[0] === one).length / winners.length)}`).join(', ')}`);
  console.log(`9. abilities: ${[...picks].sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id} ${pct(n / winners.length)}`).join(', ')}`);

  const layers: Layer[] = ['evasion', 'armor', 'shield', 'delay', 'life', 'resist'];
  const long = { ...all, hp: 1e4, from: 90000, count: 200, spend: 28 };
  const time = async (task: Task): Promise<number> => { const list = await pool.play(task); return list.reduce((sum, one) => sum + one.seconds, 0) / list.length; };
  const without = await time(long);
  const gains = await Promise.all(layers.map(async (layer) => `${layer} +${((await time({ ...long, extra: { layer, count: 12 } })) - without).toFixed(0)}`));
  console.log(`5. seconds longer on your feet than ${without.toFixed(0)} with twelve points in: ${gains.join(', ')}`);

  if (boss.id !== 'tennis-player') continue;
  console.log('trial builds');
  const rules = [...boss.rules, { rule: 'bossHp', params: { factor: weight.hp } } as const, { rule: 'bossDamage', params: { factor: weight.damage } } as const];
  for (const { id, loadout } of trialBuilds) {
    console.log(`  ${id}: ${Object.entries({ ...styles, '1.5 s': { ...careful, reaction: 15 } }).map(([name, style]) => {
      const { result } = play({ loadout, opponent: { ...boss, rules } }, style);
      return `${name} ${result.won ? `wins ${pct(result.hpLeft)} left` : `${result.why} at ${pct(result.reached)}`} ${result.ticks / 10} s`;
    }).join('; ')}`);
  }
}
await pool.close();
