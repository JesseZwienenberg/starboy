/** Attempts that together touch every star, rule, order and boss. Runs in Node and in the browser. */
import type { Catalog, SkyMap } from '../../src/contracts/index.ts';
import { bigStars, bosses, duoStars, engine, parts, smallKinds } from '../../src/engine/index.ts';
import { createRng } from '../../src/engine/rng.ts';
import { createSearch } from '../../src/engine/search.ts';

/** Its own small sky, so the outcomes only change when the motor does. */
const sky: SkyMap = (() => {
  const place = { x: 0, y: 0 };
  const stars: SkyMap['stars'] = [
    { kind: 'heart', id: 'heart', ...place },
    ...bigStars.map((star) => ({ kind: 'big' as const, id: `at-${star.id}`, region: star.region, bigStar: star.id, ...place })),
    ...duoStars.map((star) => ({
      kind: 'duo' as const, id: `at-${star.id}`, region: star.regions[0], otherRegion: star.regions[1], duoStar: star.id, ...place,
    })),
    ...smallKinds.flatMap((kind) => [1, 2, 3].map((n) => ({
      kind: 'small' as const, id: `at-${kind.id}-${n}`, region: kind.region ?? 'padel', smallKind: kind.id, ...place,
    }))),
  ];
  return { stars, paths: stars.slice(1).map((star) => ['heart', star.id] as const) };
})();
export const testCatalog: Catalog = { parts, sky, smallKinds, bigStars, duoStars, items: [] };

/** One number for everything that happened, down to the last digit. */
export function outcomes(): { attempts: number; won: number; digest: string } {
  const search = createSearch(testCatalog);
  const rng = createRng(2030);
  let hash = 0x811c9dc5;
  let attempts = 0;
  let won = 0;
  for (let i = 0; i < 60; i++) {
    const loadout = search.toLoadout(search.randomBuild(rng, 30 + i));
    for (const boss of bosses) for (const on of [[], ...boss.hardenings.map((one) => [one.id]), boss.hardenings.map((one) => one.id)]) {
      const log = engine.runWithLog({ loadout, challenge: engine.withHardenings(boss, on) });
      attempts++;
      if (log.result.won) won++;
      const text = JSON.stringify(log);
      for (let c = 0; c < text.length; c++) hash = Math.imul(hash ^ text.charCodeAt(c), 0x01000193);
    }
  }
  return { attempts, won, digest: (hash >>> 0).toString(16) };
}
