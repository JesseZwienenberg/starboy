/** Plays 60 days with a few players: `node tools/simulate/run.ts [seed] [attemptsPerDay]`. */
import { rules } from '../../src/app/rules.ts';
import { canBeWon, engine } from '../../src/engine/index.ts';
import { directWorker, longestDrought, play } from './player.ts';

const [seed = '1', attemptsPerDay = '40'] = process.argv.slice(2);
const start = performance.now();
const { days, state } = await play(rules, engine, directWorker(engine, canBeWon), {
  seed: Number(seed), days: 60, attemptsPerDay: Number(attemptsPerDay), firstDay: '2030-01-01',
});
for (const { day, points, share, bossesWon, hardenings, heights, dailyWon, news } of days) {
  const what = news.map(({ why }) => ('challenge' in why ? `${why.for}:${why.challenge}` : why.for === 'discovery' ? why.discovery : why.for));
  console.log(day, String(points).padStart(3), `${(share * 100).toFixed(0)}%`, `b${bossesWon} h${hardenings} k${heights}`, dailyWon ? '*' : ' ', what.join(' ').slice(0, 150));
}
console.log({
  drought: longestDrought(days), discoveries: state.discoveries.length, items: state.items.length, dust: state.dustEarned,
  dailies: days.filter((day) => day.dailyWon).length, seconds: Math.round((performance.now() - start) / 1000),
});
