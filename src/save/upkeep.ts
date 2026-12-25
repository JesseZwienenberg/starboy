import type { Build, DayKey, PartRow, SaveState } from '../contracts/index.ts';

const withoutStars = (build: Build): Build => ({ ...build, stars: {} });

/**
 * When a rule of the motor has changed, every point comes back. What was won,
 * earned or reached stays; only the previous attempt can no longer be compared with.
 */
export function afterRulesChange(state: SaveState, rulesVersion: number): { state: SaveState; changed: boolean } {
  if (state.rulesVersion === rulesVersion) return { state, changed: false };
  const challenges = Object.fromEntries(Object.entries(state.challenges).map(([id, { previous: _, ...progress }]) =>
    [id, progress]));
  return { changed: true, state: { ...state, rulesVersion, challenges, current: withoutStars(state.current) } };
}

/** Keeps one copy of the build for every month played, for an opponent that comes later. */
export function withMonthlyCopy(state: SaveState, today: DayKey): SaveState {
  const month = today.slice(0, 7);
  if (state.monthlyBuilds.some((one) => one.month === month) || Object.keys(state.current.stars).length === 0) return state;
  return { ...state, monthlyBuilds: [...state.monthlyBuilds, { month, rulesVersion: state.rulesVersion, build: state.current }] };
}

/** Drops stars that no longer hang together with the Heart, so a new sky never breaks a build. */
export function withStars(build: Build, keep: ReadonlySet<string>): Build {
  const stars = Object.fromEntries(Object.entries(build.stars).filter(([id]) => keep.has(id)));
  return Object.keys(stars).length === Object.keys(build.stars).length ? build : { ...build, stars };
}

/** Swaps two places in the row. */
export function swapped(row: PartRow, a: number, b: number): PartRow {
  const next = [...row];
  [next[a], next[b]] = [next[b]!, next[a]!];
  return next as unknown as PartRow;
}
