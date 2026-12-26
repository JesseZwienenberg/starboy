/** Compares the rules of the first proof with the new ones: `node tools/fight-depth/run.ts`, about half a minute. */
import { mulberry } from '../fight-proof/players.ts';
import { begin, BOSSES, choose, CHOICES, FIGURES, moveOf, MOVES, play, possible, type Boss, type Build, type Rules, type State } from './model.ts';

const BUILDS = Number(process.env['BUILDS'] ?? 160);
const pct = (x: number): string => `${Math.round(x * 100)}%`;
const middle = (list: number[]): number => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

function randomBuild(seed: number): Build {
  const rng = mulberry(seed * 7919 + 5);
  const take = <T>(from: T[]): T => from.splice(Math.floor(rng() * from.length), 1)[0]!;
  const all = [...new Set(MOVES.map((m) => m.element!))];
  const row = [take(all), take(all), take(all), take(all)];
  const moves = row.flatMap((e) => { const own = MOVES.filter((m) => m.element === e); take(own); return own; });
  const pool = [...FIGURES]; const figures = [take(pool), take(pool), take(pool)];
  const lean = [rng(), rng(), rng(), rng()]; const sum = lean.reduce((a, b) => a + b);
  return { row, moves, figures, hits: 1 + 0.9 * lean[0]! / sum, life: 1000 + 900 * lean[1]! / sum, shield: 700 * lean[2]! / sum, soak: 0.5 * lean[3]! / sum };
}
interface Told { s: State; picks: number[]; differs: number; defended: number }
function whole(build: Build, boss: Boss, rules: Rules, depth: number, compare = false): Told {
  let s = begin(build, boss); const picks: number[] = []; let differs = 0; let defended = 0;
  while (!s.done) {
    const i = choose(s, build, boss, rules, depth);
    if (compare && i !== choose(s, build, boss, rules, 1)) differs++;
    if (moveOf(build, i).sign === 'D') defended++;
    picks.push(i); s = play(s, build, boss, rules, i);
  }
  return { s, picks, differs, defended };
}
/** The best short series of moves to repeat without looking. What cannot be done becomes a rest. */
function bestLoop(build: Build, boss: Boss, rules: Rules, seed: number): boolean {
  const rng = mulberry(seed);
  const run = (loop: number[]): number => {
    let s = begin(build, boss); let k = 0;
    while (!s.done) { if (possible(s, build, 10)) { s = play(s, build, boss, rules, 10); continue; } const i = loop[k++ % loop.length]!; s = play(s, build, boss, rules, possible(s, build, i) ? i : 9); }
    return s.done === 1 ? 2 : 1 - s.foe / boss.hp;
  };
  for (const size of [4, 5, 6, 8]) for (let start = 0; start < 3; start++) {
    let loop = Array.from({ length: size }, () => Math.floor(rng() * (CHOICES - 1))); let v = run(loop);
    for (let step = 0; step < 250; step++) {
      const other = [...loop]; other[Math.floor(rng() * size)] = Math.floor(rng() * (CHOICES - 1)); if (rng() < 0.4) other[Math.floor(rng() * size)] = Math.floor(rng() * (CHOICES - 1));
      const w = run(other); if (w >= v) { loop = other; v = w; }
      if (v >= 2) return true;
    }
  }
  return false;
}

/** Life for a fight of about eighteen turns, and strength for about a third of the builds to win. */
function weigh(boss: Boss, rules: Rules): Boss {
  const at = (hp: number, hurts: number): Boss => ({
    ...boss, hp: boss.hp * hp, ...(boss.big ? { big: boss.big } : {}),
    attacks: Object.fromEntries(Object.entries(boss.attacks).map(([id, a]) => [id, { ...a, hurts: a.hurts * hurts }])),
  });
  const some = Array.from({ length: 48 }, (_, i) => randomBuild(5000 + i));
  let [hp, hurts] = [1, 1];
  const find = (low: number, high: number, enough: (x: number) => boolean): number => {
    for (let k = 0; k < 6; k++) { const x = Math.sqrt(low * high); if (enough(x)) low = x; else high = x; }
    return Math.sqrt(low * high);
  };
  for (let round = 0; round < 2; round++) {
    hp = find(0.6, 4, (x) => { const t = some.map((b) => whole(b, at(x, hurts), rules, 4).s).filter((e) => e.done === 1); return t.length > 0 && middle(t.map((e) => e.turn)) < 18; });
    hurts = find(0.5, 5, (x) => some.filter((b) => whole(b, at(hp, x), rules, 4).s.done === 1).length / some.length > 0.35);
  }
  console.log(`${boss.id}: life x ${hp.toFixed(2)}, damage x ${hurts.toFixed(2)}`);
  return at(hp, hurts);
}

const cases: [Boss, Rules][] = [[BOSSES.before, { figures: false, chain: true }], [BOSSES.tennis, { figures: true, chain: false }], [BOSSES.wall, { figures: true, chain: false }]];
// `WITHOUT=forks|reads|dark|figures` leaves one rule out for the tennis player, to see what it is for.
const without = process.env['WITHOUT'];
if (without) {
  const plain = BOSSES.tennis;
  const first = plain.phases.map((phase) => ({ ...phase, script: phase.script.map((one) => (typeof one === 'string' ? one : one.then)) }));
  const { reads: _, ...unread } = plain;
  cases.splice(0, 3, [without === 'forks' ? { ...plain, phases: first } : without === 'reads' ? unread : plain, { figures: without !== 'figures', chain: false, ...(without === 'dark' ? { alwaysLit: true } : {}) }]);
}
const builds = Array.from({ length: BUILDS }, (_, i) => randomBuild(i));
const won = cases.map(([plain, rules]) => {
  const boss = weigh(plain, rules);
  const told = builds.map((b) => whole(b, boss, rules, 5, true));
  const winners = told.flatMap((t, i) => (t.s.done === 1 ? [i] : []));
  const share = (test: (t: Told, b: Build) => number): number => winners.reduce((sum, i) => sum + test(told[i]!, builds[i]!), 0) / winners.length;
  const now = winners.filter((i) => whole(builds[i]!, boss, rules, 1).s.done === 1).length;
  const loops = winners.slice(0, 40).filter((i) => bestLoop(builds[i]!, boss, rules, i)).length / Math.min(40, winners.length);
  const bare = rules.figures ? winners.filter((i) => whole({ ...builds[i]!, figures: [] }, boss, rules, 5).s.done === 1).length / winners.length : NaN;
  console.log(`\n${boss.id}: ${pct(winners.length / BUILDS)} of the builds win, middle ${middle(winners.map((i) => told[i]!.s.turn))} turns`);
  console.log(`  winners that also win by repeating 4 to 8 moves: ${pct(loops)}; by looking at this turn only: ${pct(now / winners.length)}${rules.figures ? `; without figures: ${pct(bare)}` : ''}`);
  console.log(`  turns where looking ahead chooses otherwise: ${pct(share((t) => t.differs / t.picks.length))}; turns spent defending: ${pct(share((t) => t.defended / t.picks.length))}`);
  console.log(`  different moves used: ${share((t) => new Set(t.picks).size).toFixed(1)}; most used move: ${pct(share((t) => Math.max(...t.picks.map((p) => t.picks.filter((q) => q === p).length)) / t.picks.length))}; ${rules.chain ? 'full chains' : 'figures'} ${share((t) => t.s.full).toFixed(1)}`);
  if (rules.figures) console.log(`  figures among the winners against all: ${FIGURES.map((f) => `${f.id} ${(winners.filter((i) => builds[i]!.figures.includes(f)).length / winners.length / 0.25).toFixed(1)}`).join(', ')}`);
  return new Set(winners);
});
if (!without) {
const both = [...won[1]!].filter((i) => won[2]!.has(i)).length;
console.log(`\nbeats the tennis player and also the wall: ${pct(both / won[1]!.size)}; the other way round: ${pct(both / won[2]!.size)}`);
}
