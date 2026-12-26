import { REGION_IDS, type ChallengeId, type RegionId, type StarId } from '../../contracts/index.ts';
import { ANY_BOSS, BOSS_FIGURES, type BossFigure } from './shapes.ts';

export const HEART: StarId = 'heart';

export const regionAngle = (region: RegionId) =>
  Math.PI / 2 + (REGION_IDS.indexOf(region) * Math.PI * 2) / REGION_IDS.length;

export interface Spot { id: StarId; x: number; y: number }

const distance = (a: Spot, b: Spot) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
/** Sine and cosine may differ in the last digit between devices. */
export const round = (value: number) => Math.round(value * 1000) / 1000 || 0;

/** The closest pair. Of pairs that are as good as equal the first wins, on every device. */
export function closest(from: readonly Spot[], to: readonly Spot[]): [Spot, Spot] {
  let best: [Spot, Spot] | undefined;
  let shortest = Infinity;
  for (const a of from) for (const b of to) {
    const d = distance(a, b);
    if (d < shortest - 0.002) {
      shortest = d;
      best = [a, b];
    }
  }
  if (!best) throw new Error('No stars to connect');
  return best;
}

export const ids = ([a, b]: [Spot, Spot]): [StarId, StarId] => [a.id, b.id];
export const letter = (index: number) => String.fromCharCode(97 + index);

/** Known bosses have a fixed region; others get one that is still free, in the order they are given. */
export function bossPlaces(bosses: readonly ChallengeId[], firstRing: number, step: number) {
  const taken = new Map<RegionId, number>();
  const known = bosses.flatMap((boss) => (BOSS_FIGURES[boss] ? [BOSS_FIGURES[boss].region] : []));
  return bosses.map((boss) => {
    let figure: BossFigure | undefined = BOSS_FIGURES[boss];
    if (!figure) {
      const load = (region: RegionId) => Math.max(taken.get(region) ?? 0, known.includes(region) ? 1 : 0);
      const region = REGION_IDS.reduce((best, next) => (load(next) < load(best) ? next : best));
      figure = { ...ANY_BOSS, region };
    }
    const before = taken.get(figure.region) ?? 0;
    // Room next to a fixed figure that comes later in the list.
    const fixedLater = !BOSS_FIGURES[boss] && before === 0 && known.includes(figure.region) ? 1 : 0;
    taken.set(figure.region, before + 1 + fixedLater);
    return { boss, figure, ring: firstRing + (before + fixedLater) * step };
  });
}

