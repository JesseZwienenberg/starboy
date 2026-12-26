/**
 * Shows a fight that plays itself. Run `npm run dev` and open /src/run/preview/fight.html. Not part of the game.
 *
 * build: 0, 1 or 2. script: ids of attacks, over and over. careless: the player answers nothing.
 * end: seconds until it ends anyway, with won or without. calm: less movement.
 * manual: nothing moves until `preview.to(seconds)`. Tap to stand still.
 */
import type { FightBossDef } from '../../contracts/fight/index.ts';
import { bosses, createBot, fightEngine, trialBuilds } from '../../fight/index.ts';
import { createStage } from '../../sky/stage/index.ts';
import { createFightView } from '../index.ts';

const query = new URLSearchParams(location.search);
const { loadout } = trialBuilds[Number(query.get('build') ?? 0)]!;
const boss = bosses.find(({ id }) => id === (query.get('boss') ?? 'tennis-player'))!;
const script = query.get('script')?.split(',');
const opponent: FightBossDef = script ? { ...boss, phases: boss.phases.map((phase) => ({ ...phase, script })) } : boss;
const fight = fightEngine.start({ loadout, opponent });
const player = createBot({ loadout, opponent }, { reaction: 3, answers: !query.has('careless'), chains: true });

const stage = createStage(document.querySelector('canvas')!, { manual: query.has('manual') });
if (query.has('calm')) stage.setCalm(true);
const view = createFightView(stage);
view.setInsets({ top: Number(query.get('top') ?? 150), bottom: Number(query.get('bottom') ?? 330) });

const end = Number(query.get('end') ?? Infinity);
let fighting = false, ended = false, paused = false, fought = 0, steps = 0, time = 0, shown = 0;
/** The screens do this from their own clock. */
function pass(delta: number): void {
  if (!fighting || paused) return;
  fought += delta;
  while (fought > (steps + 1) / 10) {
    const { result } = fight.state;
    if (result || steps / 10 >= end) {
      fighting = false;
      void view.end(result?.won ?? query.has('won')).then(() => { ended = true; });
      return;
    }
    steps++;
    const events = fight.step(player(fight.state));
    view.update(fight.state, events);
  }
}
void stage.show(view.scene);
const begun = view.begin({ opponent, loadout, model: opponent.model, starCount: 60 }).then(() => { fighting = true; });
const pause = (): void => { paused = !paused; view.setPaused(paused); };
if (!query.has('manual')) {
  stage.canvas.addEventListener('pointerdown', pause);
  let last = performance.now();
  const loop = (now: number): void => { pass(Math.min(0.1, (now - last) / 1000)); last = now; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
Object.assign(window, {
  preview: {
    view, stage, pause,
    get ended() { return ended; },
    /** Lets time pass without drawing it all, then draws. Zero is the start of the fight. */
    async to(seconds: number) {
      if (!fighting && steps === 0) {
        // Drawn for real, because the stage fades in while it draws.
        for (let i = 0; i < 20; i++, time += 0.1) stage.step(0.1);
        await begun;
      }
      for (; shown < seconds; shown += 1 / 60, time += 1 / 60) {
        pass(1 / 60);
        view.scene.update(time, 1 / 60);
        await Promise.resolve();
      }
      stage.step(1 / 1000);
    },
  },
});
