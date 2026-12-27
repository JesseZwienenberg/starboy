/**
 * Entry point of the second fight proof on `/gevecht2/`, see "Tweede proef" in
 * docs/GEVECHT.md. What the player earns stays in this browser, apart from the game that is live.
 */
import { createAudio } from '../audio/index.ts';
import { trialElements, trialRegions, trialUi } from '../content/fight-trial-ui.ts';
import { trialTexts } from '../content/fight-trial.ts';
import { texts } from '../content/index.ts';
import { REGION_IDS, type RegionId } from '../contracts/index.ts';
import { bursts, deepBosses, deepCatalog, fightEngine, trialBuilds } from '../fight/index.ts';
import { trialArc } from '../game/trial.ts';
import { trialStarters } from '../content/fight-starters.ts';
import { createFightView } from '../run/index.ts';
import { createFightSkyView, trialSky } from '../sky/index.ts';
import { createFightWorkshop } from '../ui/fight/workshop/index.ts';
import { openStage } from './stage.ts';

const host = document.querySelector<HTMLElement>('#app')!;
const stage = openStage(host);
const names = Object.fromEntries(REGION_IDS.map((region) => [region, trialRegions[region].name])) as Record<RegionId, string>;
const sky = createFightSkyView(stage, { names });

const workshop = createFightWorkshop({
  host,
  stage,
  view: createFightView(stage),
  sky,
  audio: createAudio(),
  engine: fightEngine,
  catalog: { ...deepCatalog, sky: trialSky(deepCatalog.stars) },
  bursts,
  bosses: deepBosses,
  starters: trialStarters,
  arc: trialArc,
  // The practice fights are tuned for this build.
  practice: trialBuilds.find(({ id }) => id === 'trial-smith')!.loadout,
  texts: { fight: trialTexts, ui: trialUi, elements: trialElements, opponents: texts.challenges, regions: trialRegions },
});

// For the test that plays with taps and moves the clock itself.
Object.assign(window, { starboy: Object.assign(workshop.test, { where: sky.screenPosition.bind(sky), focus: sky.focus.bind(sky) }) });

workshop.start();
