/** A quick look while tuning: node tools/gate/quick.ts [tried] [players] [climbs] */
import { bosses } from '../../src/engine/data/bosses.ts';
import { bigStars } from '../../src/engine/data/big-stars.ts';
import { calibrate, measureBoss, POINTS, TARGET, searchForAll } from './measure.ts';
import { KITS } from './kits.ts';
import { Pool } from './pool.ts';

const [tried = 20000, players = 100, climbs = 0] = process.argv.slice(2).map(Number);
const pool = new Pool();
const start = performance.now();
const pct = (x: number): string => String(Math.round(100 * x));
const tuned = process.env.FIXED ? [...bosses] : await Promise.all(bosses.map(async (boss) => ({ ...boss, scale: await calibrate(pool, boss, POINTS[boss.id]!, TARGET[boss.id]!, 16000) })));
const all = await Promise.all(tuned.map((boss) => measureBoss(pool, boss, POINTS[boss.id]!, tried, players)));
for (const m of all) {
  console.log(`\n== ${m.boss} sets>=8%: ${m.sets.filter(([, x]) => x >= 0.08).length} scale ${m.scale} wins ${m.wins}/${m.tried} blind ${m.blind.quarter}/${m.blind.median}/${m.blind.threeQuarters} swap|orders ${pct(m.swapOrOrders)} (swap ${pct(m.swap)} orders ${pct(m.orders)} ordersDecide ${pct(m.ordersDecide)})`);
  console.log('parts', m.parts.map(([id, x]) => `${id} ${pct(x)}`).join(' '));
  if (!process.env.BRIEF) console.log('sets', m.sets.slice(0, 7).map(([id, x]) => `${id} ${pct(x)}`).join(' | '));
}
console.log('\nbig stars: share of winners per boss');
for (const star of process.env.BRIEF ? [] : bigStars) {
  const row = all.map((m) => m.big.find(([id]) => id === star.id)?.[1] ?? 0);
  const flag = Math.max(...row) < 0.05 ? ' LOW' : Math.max(...row) > 0.7 ? ' HIGH' : '';
  if (flag || !process.env.SHORT) console.log(star.id.padEnd(16), row.map((x) => pct(x).padStart(4)).join(''), flag);
}
if (climbs) console.log('\none build for all, bosses beaten 0..4:', await searchForAll(pool, tuned, KITS.everything.points, climbs, 1000));
console.log(`${((performance.now() - start) / 1000).toFixed(0)}s`);
await pool.close();
