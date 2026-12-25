/**
 * Finds a way to beat a boss with changes a player can make with a few taps. It is
 * worked out during the test, so other numbers in the motor do not break the story.
 */
import { data } from '../src/app/rules.ts';
import type { Build, PartRow, RegionId, StarId } from '../src/contracts/index.ts';
import { PART_IDS } from '../src/contracts/index.ts';
import { engine } from '../src/engine/index.ts';
import { createGraph, visibleSky } from '../src/sky/map/index.ts';

export type Change =
  | { do: 'swap'; part: string; with: string }
  | { do: 'giveBack'; star: StarId }
  | { do: 'light'; star: StarId };

/** `colored`: the region of one coloured point the player has. The plan works on whichever star it ends up. */
export function planToWin(starter: string, bossId: string, points: number, colored: RegionId): Change[] {
  const graph = createGraph(visibleSky(data.catalog.sky, []));
  const boss = data.bosses.find(({ id }) => id === bossId)!;
  const goals = data.catalog.sky.stars.filter((star) => star.kind === 'big' || star.kind === 'duo').map(({ id }) => id);
  const brighter = new Set(data.catalog.sky.stars.filter((star) => star.kind === 'small' && star.region === colored).map(({ id }) => id));
  const scoreOf = (build: Build) => {
    const result = engine.run({ loadout: engine.resolveBuild(build, data.catalog, { items: [], moments: [] }), challenge: boss });
    return result.won ? 1 + result.reserveLeft : result.reached;
  };
  const score = (build: Build) => Math.min(scoreOf(build), ...Object.keys(build.stars).filter((id) => brighter.has(id))
    .map((id) => scoreOf({ ...build, stars: { ...build.stars, [id]: colored } })));
  let build = data.starters.find(({ id }) => id === starter)!.build;
  let best = score(build);
  const plan: Change[] = [];
  while (best <= 1) {
    let top: { score: number; build: Build; changes: Change[] } | undefined;
    const consider = (next: Build, ...changes: Change[]) => {
      const value = score(next);
      if (value > (top?.score ?? best)) top = { score: value, build: next, changes };
    };
    for (const part of build.parts) for (const other of PART_IDS) {
      if (other === part) continue;
      const row = build.parts.map((one) => (one === part ? other : one === other ? part : one)) as unknown as PartRow;
      consider({ ...build, parts: row }, { do: 'swap', part, with: other });
    }
    const lit = new Set(Object.keys(build.stars));
    for (const star of [undefined, ...lit]) {
      const left = new Set(lit);
      if (star) for (const gone of [star, ...graph.stranded(lit, star)]) left.delete(gone);
      for (const goal of goals) {
        const route = graph.route(left, goal);
        if (route.length === 0 || goal === star || left.size + route.length > points) continue;
        consider(
          { ...build, stars: Object.fromEntries([...left, ...route].map((id) => [id, 'plain'])) },
          ...(star ? [{ do: 'giveBack', star } as const] : []), { do: 'light', star: goal },
        );
      }
    }
    if (!top) throw new Error(`No way found to beat ${bossId} from ${starter}`);
    ({ build, score: best } = top);
    plan.push(...top.changes);
  }
  return plan;
}
