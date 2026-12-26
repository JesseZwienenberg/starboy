/** The workshop of the second proof on its own: open /src/ui/preview/workshop.html on the development server. */
import { createAudio } from '../../audio/index.ts';
import { trialStarters } from '../../content/fight-starters.ts';
import { fightUi } from '../../content/fight-ui.ts';
import { trialTexts } from '../../content/fight-trial.ts';
import { texts } from '../../content/index.ts';
import { bursts, deepBosses, fightEngine, trialBuilds } from '../../fight/index.ts';
import { trialArc } from '../../game/trial.ts';
import { createFightView } from '../../run/index.ts';
import { createFightSkyView, createStage } from '../../sky/index.ts';
import { createFightWorkshop } from '../fight/workshop/index.ts';
import { workshopCatalog } from './workshop-data.ts';

const stage = createStage(document.querySelector('canvas')!);
const workshop = createFightWorkshop({
  host: document.querySelector<HTMLElement>('#app')!, stage, view: createFightView(stage), audio: createAudio(), engine: fightEngine,
  sky: createFightSkyView(stage, { names: Object.fromEntries(Object.entries(texts.regions).map(([id, { name }]) => [id, name])) as never }),
  catalog: workshopCatalog, bursts, bosses: deepBosses, starters: trialStarters, arc: trialArc, practice: trialBuilds.find(({ id }) => id === 'trial-smith')!.loadout,
  texts: { fight: trialTexts, ui: fightUi, elements: texts.parts, opponents: texts.challenges, regions: texts.regions },
});
workshop.start();
Object.assign(window, { starboy: workshop.test });
