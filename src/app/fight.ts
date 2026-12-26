/**
 * Entry point of the fight proof on `/gevecht/`, see docs/GEVECHT.md. It has its own
 * build and never opens the save of the game that is live.
 */
import { createAudio } from '../audio/index.ts';
import { fightTexts } from '../content/fight.ts';
import { fightUi } from '../content/fight-ui.ts';
import { texts } from '../content/index.ts';
import { bosses, bursts, fightCatalog, fightEngine, trialBuilds } from '../fight/index.ts';
import { createFightView } from '../run/index.ts';
import { createFightTrial } from '../ui/fight/index.ts';
import { openStage } from './stage.ts';

const host = document.querySelector<HTMLElement>('#app')!;
const stage = openStage(host);
const trial = createFightTrial({
  host,
  stage,
  view: createFightView(stage),
  audio: createAudio(),
  engine: fightEngine,
  catalog: fightCatalog,
  bursts,
  boss: bosses[0]!,
  builds: trialBuilds,
  texts: { fight: fightTexts, ui: fightUi, elements: texts.parts, opponents: texts.challenges },
});

// For the test that plays with taps and moves the clock itself.
Object.assign(window, { starboy: trial.test });

trial.start();
