/** The thirty secret achievements. Every one looks only at the build and what happened. */
import type { DiscoveryContext, DiscoveryDef, PartId, RegionId, RuleId } from '../contracts/index.ts';
import { REGION_IDS } from '../contracts/index.ts';
import { bigStars, duoStars, parts } from '../engine/index.ts';

const bigRegion = new Map(bigStars.map((star) => [star.id, star.region]));
const duoIds = new Set(duoStars.map((star) => star.id));
/** Ids on the map say where a star is: `padel-3-1-b`. Those left behind by bosses do not. */
const regionOf = (star: string): RegionId | undefined =>
  duoIds.has(star) ? undefined : bigRegion.get(star) ?? REGION_IDS.find((region) => star.startsWith(`${region}-`));

type Test = (context: DiscoveryContext) => boolean;
const won: Test = ({ log }) => log.result.won;
const beatBoss: Test = (context) => won(context) && context.challenge.kind === 'boss';
const without = (part: PartId): Test => (context) => beatBoss(context) && !context.build.parts.includes(part);
const starsOf = ({ build }: DiscoveryContext): string[] => Object.keys(build.stars);
const bigOf = (context: DiscoveryContext): number => starsOf(context).filter((star) => bigRegion.has(star)).length;
const perRegion = (context: DiscoveryContext): number[] => {
  const all = starsOf(context).map(regionOf);
  return REGION_IDS.map((region) => all.filter((one) => one === region).length);
};
const rulesFired = ({ log }: DiscoveryContext): Set<RuleId> =>
  new Set(log.ticks.flatMap((tick) => tick.events.flatMap((event) => (event.type === 'ruleFired' ? [event.rule] : []))));
const ordersUsed = ({ log }: DiscoveryContext): number =>
  new Set(log.ticks.flatMap((tick) => tick.events.flatMap((event) => (event.type === 'orderStarted' ? [event.order] : [])))).size;
const carried = ({ build }: DiscoveryContext): number =>
  build.parts.filter((part) => build.partItems[part]).length + (build.selfItem ? 1 : 0);

const tests: Readonly<Record<string, Test>> = {
  'no-sleeper': without('sleeper'),
  'no-vibora': without('vibora'),
  'no-smith': without('smith'),
  'hair-breadth': (c) => beatBoss(c) && c.log.result.reserveLeft < 0.03,
  roomy: (c) => beatBoss(c) && c.log.result.reserveLeft > 0.5,
  'no-orders': (c) => beatBoss(c) && c.build.orders.length === 0,
  'all-orders': (c) => beatBoss(c) && ordersUsed(c) === 3,
  'no-big-stars': (c) => won(c) && starsOf(c).length > 0 && bigOf(c) === 0,
  'few-stars': (c) => won(c) && starsOf(c).length > 0 && starsOf(c).length <= 15,
  'one-region': (c) => beatBoss(c) && perRegion(c).some((count) => count >= 20),
  'six-regions': (c) => beatBoss(c) && perRegion(c).every((count) => count >= 1),
  'many-big': (c) => beatBoss(c) && bigOf(c) >= 8,
  'duo-works': (c) => won(c) && (rulesFired(c).has('duoOverflow') || rulesFired(c).has('duoWhileIdle')),
  'three-duos': (c) => won(c) && starsOf(c).filter((star) => duoIds.has(star)).length >= 3,
  passenger: (c) => won(c) && (c.log.ticks[0]?.parts ?? []).some(({ part, state }) => state !== 'out' &&
    c.log.ticks.filter((tick) => tick.parts.some((one) => one.part === part && one.state === 'working')).length <= c.log.ticks.length * 0.15),
  'fresh-legs': (c) => won(c) && c.log.ticks.every((tick) => tick.parts.every((part) => part.fatigue <= 0.5)),
  'last-legs': (c) => won(c) && (c.log.ticks.at(-1)?.parts ?? []).some((part) => part.fatigue >= 0.9),
  'full-shelves': ({ log }) => log.ticks.some((tick) => tick.stock.every((have, f) => have >= log.stockCap[f]! * 0.8)),
  'empty-shelves': (c) => won(c) && c.log.ticks.some((tick) => tick.tick > 0 && tick.stock.every((have, f) => have <= c.log.stockCap[f]! * 0.1)),
  flawless: (c) => won(c) && c.log.ticks.every((tick) => tick.shortage.every((short) => short <= 0.01)),
  'false-start': ({ challenge, log }) => challenge.kind === 'boss' && !log.result.won && log.result.lastPhase === 0,
  'so-close': ({ challenge, log }) => challenge.kind === 'boss' && !log.result.won && log.result.reached >= 0.96,
  comeback: (c) => beatBoss(c) && c.log.ticks.slice(0, Math.floor(c.log.ticks.length / 2)).some((tick) => tick.reserve < 0.25),
  clockwise: (c) => {
    const around = c.build.parts.map((id) => REGION_IDS.indexOf(parts.find((part) => part.id === id)!.region));
    return won(c) && around.every((at, i) => i === 0 || at === (around[i - 1]! + 1) % REGION_IDS.length);
  },
  'fully-packed': (c) => won(c) && carried(c) === 5,
  'empty-handed': (c) => beatBoss(c) && c.hardenings.length > 0 && carried(c) === 0,
  'right-place': (c) => won(c) && Object.entries(c.build.stars).filter(([star, color]) => regionOf(star) === color).length >= 10,
  'white-light': (c) => won(c) && Object.values(c.build.stars).filter((color) => color === 'white').length >= 5,
  'second-life': (c) => won(c) && (rulesFired(c).has('hibernation') || rulesFired(c).has('secondWind')),
  'chain-reaction': (c) => rulesFired(c).size >= 5,
};

export const discoveries: readonly DiscoveryDef[] = Object.entries(tests).map(([id, found]) => ({ id, found }));
