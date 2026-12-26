/**
 * The Star of the Day: every day another profile with a strange rule, the same for
 * the same day. How heavy it is depends on what the player has: as heavy as a short,
 * repeatable search can still win.
 */
import type { Build, ChallengeDef, DayKey, EngineWorker, Force, Means, PartId, PartRow, Phase, Trait } from '../contracts/index.ts';
import { FORCES } from '../contracts/index.ts';
import { resolveBuild } from '../engine/resolve.ts';
import { createRng, type Rng } from '../engine/rng.ts';
import { dayNumber } from './days.ts';

interface Template {
  id: string;
  traits: readonly Trait[];
  partCount?: 3;
  /** A force that has to be asked, because the rule is about it. */
  asks?: Force;
  /** Every phase asks mainly the same. */
  oneForce?: true;
  ticks?: number;
}

const off = (part: PartId): Trait => ({ trait: 'partOut', params: { part } });

export const dailyTemplates: readonly Template[] = [
  { id: 'daily-mirror', traits: [{ trait: 'rowReversed', params: {} }] },
  { id: 'daily-islands', traits: [{ trait: 'linksOff', params: {} }] },
  { id: 'daily-bucket', traits: [{ trait: 'stockLeaks', params: { share: 0.2 } }] },
  { id: 'daily-no-pockets', traits: [{ trait: 'stockSize', params: { factor: 0.35 } }] },
  { id: 'daily-empty-house', traits: [{ trait: 'emptyStart', params: {} }, { trait: 'stockSize', params: { factor: 2.5 } }] },
  { id: 'daily-lost-plan', traits: [{ trait: 'ordersLimited', params: { count: 0 } }] },
  { id: 'daily-one-thing', traits: [{ trait: 'ordersLimited', params: { count: 1 } }] },
  { id: 'daily-boomerang', traits: [{ trait: 'returnsOverflow', params: { share: 1, max: 8 } }] },
  { id: 'daily-short-night', traits: [{ trait: 'poorRest', params: { factor: 0.3 } }] },
  { id: 'daily-new-shoes', traits: [{ trait: 'tiring', params: { factor: 1.6 } }] },
  { id: 'daily-snowball', traits: [{ trait: 'shortageBuilds', params: { growth: 0.35 } }] },
  { id: 'daily-false-flat', traits: [{ trait: 'demandGrows', params: { perPhase: 0.14 } }] },
  { id: 'daily-downhill', traits: [{ trait: 'demandGrows', params: { perPhase: -0.13 } }] },
  { id: 'daily-small-table', traits: [], partCount: 3 },
  { id: 'daily-off-smith', traits: [off('smith')], asks: 'strength' },
  { id: 'daily-off-diesel', traits: [off('diesel')], asks: 'tempo' },
  { id: 'daily-off-cook', traits: [off('cook')] },
  { id: 'daily-thin-ice', traits: [{ trait: 'reserveSize', params: { factor: 0.35 } }] },
  { id: 'daily-thick-skin', traits: [{ trait: 'reserveSize', params: { factor: 2.5 } }, { trait: 'shortageHurts', params: { factor: 1.8 } }] },
  { id: 'daily-breathe-first', traits: [{ trait: 'frozenUntil', params: { force: 'breath', amount: 18, output: 0.15 } }], asks: 'breath' },
  { id: 'daily-second-half', traits: [{ trait: 'linksOff', params: {}, until: 0.5 }] },
  { id: 'daily-last-minute', traits: [{ trait: 'demandScale', params: { factor: 2.2 }, from: 0.85 }] },
  { id: 'daily-one-note', traits: [], oneForce: true, ticks: 9 },
  { id: 'daily-no-breaks', traits: [{ trait: 'fatigueStays', params: {} }] },
];

function shuffled<T>(rng: Rng, list: readonly T[]): T[] {
  const left = [...list];
  return list.map(() => left.splice(rng.below(left.length), 1)[0]!);
}

/** Every rule comes by once before any comes back. */
function templateFor(day: number): Template {
  const round = Math.floor(day / dailyTemplates.length);
  return shuffled(createRng(round * 7919 + 11), dailyTemplates)[day - round * dailyTemplates.length]!;
}

/** Without its weight. */
export function dailyShape(day: DayKey): ChallengeDef {
  const number = dayNumber(day);
  const template = templateFor(number);
  const rng = createRng(number * 104729 + 3);
  const count = 4 + rng.below(3);
  const tenth = (value: number): number => Math.round(value * 10) / 10;
  const mains: Force[] = [];
  while (mains.length < count) mains.push(...shuffled(rng, FORCES));
  mains.length = count;
  if (template.oneForce) mains.fill(rng.pick(FORCES));
  if (template.asks && !mains.includes(template.asks)) mains[1] = template.asks;
  const phases = mains.map((main): Phase => {
    const second = rng.pick(FORCES.filter((force) => force !== main));
    const third = rng.pick(FORCES.filter((force) => force !== main && force !== second));
    const amount: Readonly<Partial<Record<Force, number>>> = {
      [main]: tenth(2.2 + rng.next() * 1.4), [second]: tenth(0.6 + rng.next() * 1.2), [third]: tenth(rng.next() * 0.5),
    };
    return {
      ticks: template.ticks ?? 5 + rng.below(5),
      demand: [amount.strength ?? 0, amount.tempo ?? 0, amount.breath ?? 0, amount.focus ?? 0],
    };
  });
  return {
    id: template.id, kind: 'daily', scale: 1, phases, traits: template.traits,
    ...(template.partCount ? { partCount: template.partCount } : {}),
  };
}

/** So few that the player, who sees why things go wrong, is done in an evening. */
const TRIES = 60;
const STEPS = 6;
const HEAVIEST = 12;
/** What the best build someone already has may keep of its Reserve. More would be no puzzle. */
const ROOM = 0.15;

/** Every order of a row. */
function orders(row: readonly PartId[]): PartId[][] {
  return row.length === 0 ? [[]] : row.flatMap((part) => orders(row.filter((one) => one !== part)).map((rest) => [part, ...rest]));
}

/**
 * As heavy as can still be won with what the player has. Nothing when even a feather is too heavy.
 * `own`: builds the player has at hand. When one of them, in whatever order of its row, would
 * win with plenty to spare, it gets heavier until that same build only just wins.
 */
export async function makeDaily(day: DayKey, means: Means, own: readonly Build[], worker: Pick<EngineWorker, 'canBeWon' | 'runMany'>): Promise<ChallengeDef | undefined> {
  const shape = dailyShape(day);
  const at = (scale: number): ChallengeDef => ({ ...shape, scale: Math.round(scale * 100) / 100 });
  const possible = (scale: number): Promise<boolean> => worker.canBeWon(at(scale), means, TRIES);
  let low = 2;
  let high = HEAVIEST;
  while (!(await possible(low))) {
    high = low;
    low /= 2;
    if (low < 0.1) return undefined;
  }
  for (let step = 0; step < STEPS; step++) {
    const middle = (low + high) / 2;
    if (await possible(middle)) low = middle; else high = middle;
  }
  const loadouts = own.flatMap((build) => orders(build.parts).map((parts) =>
    resolveBuild({ ...build, parts: parts as unknown as PartRow }, means.catalog, means.owned)));
  const tooEasy = async (scale: number): Promise<boolean> =>
    (await worker.runMany(loadouts.map((loadout) => ({ loadout, challenge: at(scale) })))).some((result) => result.won && result.reserveLeft > ROOM);
  if (!(await tooEasy(low))) return at(low);
  let heavier = low * 4;
  for (let step = 0; step < STEPS + 2; step++) {
    const middle = (low + heavier) / 2;
    if (await tooEasy(middle)) low = middle; else heavier = middle;
  }
  return at(low);
}
