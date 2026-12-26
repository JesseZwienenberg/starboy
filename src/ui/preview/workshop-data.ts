/** The second proof as the workshop gets it. For its preview and its tests. */
import type { FightCatalog } from '../../contracts/fight/index.ts';
import { deepCatalog } from '../../fight/index.ts';
import { trialSky } from '../../sky/map/index.ts';

export const workshopCatalog: FightCatalog = { ...deepCatalog, sky: trialSky(deepCatalog.stars) };
