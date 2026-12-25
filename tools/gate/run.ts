/**
 * The gate from docs/BRIEF.md: measures every requirement and writes docs/POORT.md.
 * `npm run gate` takes a few minutes and ends with an error when a requirement is not met.
 */
import { writeFileSync } from 'node:fs';
import { bigStars, bosses } from '../../src/engine/data/index.ts';
import { withHardenings } from '../../src/engine/hardenings.ts';
import { measureBoss, POINTS, searchForAll, type BossMeasure } from './measure.ts';
import { outcomes } from '../../tests/engine/outcomes.ts';
import { KITS, kitsDigest, type KitId } from './kits.ts';
import { Pool } from './pool.ts';

const TRIED = 100_000;
const PLAYERS = 400;
const CLIMBS = 200;
const STEPS = 1000;
const ALL_POINTS = KITS.everything.points;
/** Points on top of what the boss itself was measured with. */
const HARD_EXTRA = { one: 15, all: 35 };
const HARD_PLAYERS = 40;
const HARD_LIMIT = 1000;

const NAMES: Readonly<Record<string, string>> = {
  'tennis-player': 'De Tennisser', 'the-wall': 'De Muur', 'empty-page': 'De Lege Pagina', 'eight-headed': 'De Achtkoppige',
  vibora: 'Víbora', diesel: 'Diesel', swimmer: 'Zwemmer', smith: 'Smid', sleeper: 'Slaper', cook: 'Kok',
};
const name = (id: string): string => NAMES[id] ?? id;
const nameSet = (id: string): string => id.split('+').map(name).join(', ');
const pct = (share: number, digits = 0): string => `${(100 * share).toFixed(digits).replace('.', ',')}%`;
const row = (...cells: (string | number)[]): string => `| ${cells.join(' | ')} |`;

const pool = new Pool();
const start = performance.now();
const measures: BossMeasure[] = [];
for (const boss of bosses) measures.push(await measureBoss(pool, boss, POINTS[boss.id]!, TRIED, PLAYERS));
const all = await searchForAll(pool, [...bosses], ALL_POINTS, CLIMBS, STEPS);
const hard = await Promise.all(bosses.flatMap((boss) =>
  [...boss.hardenings.map((h) => [h.id]), boss.hardenings.map((h) => h.id)].map(async (on) => {
    const points = POINTS[boss.id]! + (on.length > 1 ? HARD_EXTRA.all : HARD_EXTRA.one);
    const challenge = { ...boss, ...withHardenings(boss, on), kind: 'boss' as const };
    const parts = await Promise.all([0, 1, 2, 3].map((i) =>
      pool.run({ do: 'blind', kit: boss.id as KitId, boss: challenge, points, count: HARD_PLAYERS / 4, limit: HARD_LIMIT, seed: 3e8 + i })));
    const tries = parts.flat().sort((a, b) => a - b);
    return { boss: boss.id, on, won: tries.filter((n) => n < HARD_LIMIT).length, median: tries[HARD_PLAYERS / 2]! };
  })));
await pool.close();

const highestOf = (id: string): number => Math.max(...measures.map((m) => m.big.find(([star]) => star === id)?.[1] ?? 0));
const goodSets = (m: BossMeasure): number => m.sets.filter(([, share]) => share >= 0.08).length;
const nearlyRequired = new Map<string, string[]>();
for (const m of measures) for (const [part, share] of m.parts) if (share > 0.9) nearlyRequired.set(part, [...(nearlyRequired.get(part) ?? []), m.boss]);
const weakest = bigStars.map((star) => ({ id: star.id, share: highestOf(star.id) })).sort((a, b) => a.share - b.share);

const checks: { asks: string; measured: string; ok: boolean }[] = [
  {
    asks: '0,2% tot 1% van de willekeurige builds wint',
    measured: measures.map((m) => pct(m.wins / m.tried, 2)).join(', '),
    ok: measures.every((m) => m.wins / m.tried >= 0.002 && m.wins / m.tried <= 0.01),
  },
  {
    asks: 'De blinde speler wint in het midden na 50 tot 120 pogingen (de eerste baas mag sneller)',
    measured: measures.map((m) => m.blind.median).join(', '),
    ok: measures.every((m, i) => m.blind.median <= 120 && (i === 0 || m.blind.median >= 50)),
  },
  {
    asks: 'Minstens vier viertallen, elk goed voor minstens 8% van de winnaars',
    measured: measures.map(goodSets).join(', '),
    ok: measures.every((m) => goodSets(m) >= 4),
  },
  {
    asks: 'Geen onderdeel zit bij meer dan één baas in meer dan 90% van de winnaars',
    measured: [...nearlyRequired].map(([part, where]) => `${name(part)}: ${where.map(name).join(' en ')}`).join('; ') || 'geen enkel onderdeel boven 90%',
    ok: [...nearlyRequired.values()].every((where) => where.length <= 1),
  },
  {
    asks: 'Geen grote ster zit in meer dan 70% van de winnaars',
    measured: `hoogste: \`${weakest.at(-1)!.id}\` met ${pct(weakest.at(-1)!.share)}`,
    ok: weakest.at(-1)!.share <= 0.7,
  },
  {
    asks: 'Elke grote ster zit bij minstens één baas in minstens 5% van de winnaars',
    measured: `laagste: \`${weakest[0]!.id}\` met ${pct(weakest[0]!.share)}`,
    ok: weakest[0]!.share >= 0.05,
  },
  {
    asks: 'Bij vier van de vijf winnaars verandert de uitslag of minstens 10% Reserve door twee onderdelen te wisselen of de orders weg te halen',
    measured: measures.map((m) => pct(m.swapOrOrders)).join(', '),
    ok: measures.every((m) => m.swapOrOrders >= 0.8),
  },
  {
    asks: `Met ${ALL_POINTS} punten vindt gericht zoeken in ${CLIMBS} pogingen geen build die alle bazen verslaat`,
    measured: `${all.beaten[4]} van ${CLIMBS}`,
    ok: all.beaten[4] === 0,
  },
];
const passed = checks.every((check) => check.ok);

const lines = [
  '# De poort', '',
  'Gemaakt door `npm run gate`. Pas dit bestand niet met de hand aan.', '',
  passed ? '**Alle eisen zijn gehaald.**' : '**Niet alle eisen zijn gehaald.**', '',
  'Vier getallen op een rij horen steeds bij De Tennisser, De Muur, De Lege Pagina en De Achtkoppige.', '',
  row('Eis', 'Gemeten', 'Gehaald'), row('---', '---', '---'),
  ...checks.map((check) => row(check.asks, check.measured, check.ok ? 'ja' : '**nee**')), '',
  '## Hoe er gemeten is', '',
  `- Per baas ${TRIED.toLocaleString('nl-NL')} willekeurige builds: vier onderdelen in willekeurige volgorde, drie willekeurige orders, en punten die langs echte paden van de hemel lopen, ook door sterren die niet per se helpen.`,
  '- De spelers dragen willekeurige items en hebben gekleurde punten, zoveel als vier gesimuleerde spelers hadden toen deze baas hun volgende doel was. Sterren van bazen die dan al verslagen zijn, doen mee.',
  '',
  row('Baas', 'Punten', 'waarvan gekleurd', 'Items', 'Niveau'), row('---', '---', '---', '---', '---'),
  ...Object.entries(KITS).map(([id, kit]) => row(id === 'everything' ? 'Eén build voor alles' : name(id), kit.points, kit.colors.length, kit.items.length, kit.level)),
  '',
  `- De blinde speler begint met een willekeurige build, verandert steeds één ding en houdt wat niet slechter is. ${PLAYERS} spelers per baas.`,
  '- "Twee onderdelen wisselen" is één willekeurige wissel per winnaar, niet de beste van alle zes.',
  `- Gericht zoeken naar één build voor alles: ${CLIMBS} keer opnieuw beginnen, en elke keer ${STEPS} stappen verbeteren op alle vier de bazen tegelijk.`,
  '- Alles draait met vaste startgetallen, dus opnieuw meten geeft hetzelfde.',
  `- Vingerafdruk van de regels waarmee gemeten is: \`${outcomes().digest}\`. Van de items: \`${kitsDigest()}\`.`, '',
  '## Per baas', '',
  row('Baas', 'Punten', 'Zwaarte', 'Winnaars', 'Blinde speler 25% / midden / 75%', 'Wissel telt', 'Orders tellen', 'Zonder orders verloren'),
  row(...Array<string>(8).fill('---')),
  ...measures.map((m) => row(name(m.boss), m.points, String(m.scale).replace('.', ','), m.wins,
    `${m.blind.quarter} / ${m.blind.median} / ${m.blind.threeQuarters}`, pct(m.swap), pct(m.orders), pct(m.ordersDecide))), '',
  '### Onderdelen in de winnaars', '',
  row('Baas', ...['vibora', 'diesel', 'swimmer', 'smith', 'sleeper', 'cook'].map(name)), row(...Array<string>(7).fill('---')),
  ...measures.map((m) => row(name(m.boss), ...['vibora', 'diesel', 'swimmer', 'smith', 'sleeper', 'cook']
    .map((id) => pct(m.parts.find(([part]) => part === id)?.[1] ?? 0)))), '',
  '### Viertallen met minstens 8% van de winnaars', '',
  ...measures.map((m) => `- **${name(m.boss)}:** ${m.sets.filter(([, share]) => share >= 0.08).map(([id, share]) => `${nameSet(id)} (${pct(share)})`).join('; ')}`), '',
  '### Grote sterren in de winnaars', '',
  row('Ster', ...measures.map((m) => name(m.boss))), row(...Array<string>(5).fill('---')),
  ...bigStars.map((star) => row(`\`${star.id}\``, ...measures.map((m) => pct(m.big.find(([id]) => id === star.id)?.[1] ?? 0)))), '',
  '## Eén build voor alles', '',
  `Hoeveel bazen de beste build van elke zoektocht versloeg: ${all.beaten.map((n, i) => `${i} bazen: ${n}×`).join(', ')}.`, '',
  '## Verzwaringen', '',
  `Geen eis van de poort, wel nuttig om te weten: hoe ${HARD_PLAYERS} blinde spelers het doen, met hooguit ${HARD_LIMIT} pogingen. Voor één verzwaring hebben ze ${HARD_EXTRA.one} punten meer dan bij de baas zelf, voor alle drie ${HARD_EXTRA.all} meer.`, '',
  row('Baas', 'Verzwaring', 'Gewonnen', 'Pogingen in het midden'), row('---', '---', '---', '---'),
  ...hard.map((h) => row(name(h.boss), h.on.length > 1 ? 'alle drie samen' : `\`${h.on[0]}\``, `${h.won} van ${HARD_PLAYERS}`, h.median)), '',
];
writeFileSync(new URL('../../docs/POORT.md', import.meta.url), lines.join('\n'));
for (const check of checks) console.log(check.ok ? 'ok  ' : 'NEE ', check.asks, '=>', check.measured);
console.log(`${((performance.now() - start) / 1000).toFixed(0)}s`);
process.exitCode = passed ? 0 : 1;
