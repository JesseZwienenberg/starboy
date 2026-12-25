/** Entry point: joins the folders into one game. */
import '@fontsource/cormorant-garamond/latin-600.css';
import { createSkyView, createStage, visibleSky } from '../sky/index.ts';
import { keepUpToDate } from './pwa/updates.ts';
import { data } from './rules.ts';

const stage = createStage(document.querySelector<HTMLCanvasElement>('#sky')!);
const view = createSkyView(stage);
view.set({ map: visibleSky(data.catalog.sky, []), lit: {}, asleep: true });
void stage.show(view.scene);

void keepUpToDate(() => true);
