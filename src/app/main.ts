/** Entry point: joins the folders into one game. */
import { createAudio } from '../audio/index.ts';
import { texts } from '../content/index.ts';
import { REGION_IDS, type RegionId } from '../contracts/index.ts';
import { createEngineWorker } from '../engine/worker/index.ts';
import { engine } from '../engine/index.ts';
import { createRunView } from '../run/index.ts';
import { createSaveStore } from '../save/index.ts';
import { createSkyView, createStage } from '../sky/index.ts';
import { createScreens } from '../ui/index.ts';
import { clock } from './clock.ts';
import { createInstallPort } from './pwa/install.ts';
import { keepUpToDate } from './pwa/updates.ts';
import { rules } from './rules.ts';

const host = document.querySelector<HTMLElement>('#app')!;
const install = createInstallPort();
const stage = openStage();

/** A phone without WebGL cannot draw the sky. Say so, instead of staying dark. */
function openStage() {
  try {
    return createStage(document.querySelector<HTMLCanvasElement>('#sky')!);
  } catch (error) {
    host.className = 'starboy';
    const message = document.createElement('p');
    message.className = 'trouble';
    message.setAttribute('role', 'alert');
    message.textContent = texts.ui['trouble.noPicture'] ?? '';
    host.append(message);
    throw error;
  }
}
const names = Object.fromEntries(REGION_IDS.map((region) => [region, texts.regions[region].name])) as Record<RegionId, string>;

const sky = createSkyView(stage, { names });

const screens = createScreens({
  host,
  stage,
  sky,
  run: createRunView(stage),
  audio: createAudio(),
  engine,
  worker: createEngineWorker(),
  rules,
  store: createSaveStore(),
  clock,
  texts,
  install,
});

// For the tests that play with taps: stars are drawn, so nothing else in the page says where they are.
Object.assign(window, { starboy: { focus: sky.focus.bind(sky), where: sky.screenPosition.bind(sky) } });

void keepUpToDate(() => screens.resting);
// Asks the phone not to throw the save away when it runs out of room.
void navigator.storage?.persist?.();
await screens.start();
