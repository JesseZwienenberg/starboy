/**
 * Shows a fight that plays itself. Run `npm run dev` and open /src/run/preview/fight.html. Not part of the game.
 *
 * deep: the rules of the second trial, with figures; then `boss=the-wall` is there too.
 * build: 0, 1 or 2. script: ids of attacks, over and over. careless: the player answers nothing.
 * end: seconds until it ends anyway, with won or without. calm: less movement.
 * think: seconds he waits for the move of every turn. card: shows where the screens put theirs meanwhile.
 * manual: nothing moves until `preview.to(seconds)`. Tap to stand still.
 */
import type { FightBossDef } from '../../contracts/fight/index.ts';
import { bosses, createBot, deepBosses, deepCatalog, fightEngine, trialBuilds } from '../../fight/index.ts';
import { createStage } from '../../sky/stage/index.ts';
import { createFightView } from '../index.ts';

const query = new URLSearchParams(location.search);
const { loadout: plain } = trialBuilds[Number(query.get('build') ?? 0)]!;
const deep = query.has('deep');
const figures = (deepCatalog.figures ?? []).filter(({ known }) => known).slice(0, 3);
const loadout = deep ? { ...plain, figures } : plain;
const boss = (deep ? deepBosses : bosses).find(({ id }) => id === (query.get('boss') ?? 'tennis-player'))!;
const script = query.get('script')?.split(',');
const opponent: FightBossDef = script ? { ...boss, phases: boss.phases.map((phase) => ({ ...phase, script })) } : boss;
const fight = fightEngine.start({ loadout, opponent });
const player = createBot({ loadout, opponent }, { answers: !query.has('careless'), chains: true, ahead: true });

const stage = createStage(document.querySelector('canvas')!, { manual: query.has('manual') });
if (query.has('calm')) stage.setCalm(true);
const view = createFightView(stage);
view.setInsets({ top: Number(query.get('top') ?? 150), bottom: Number(query.get('bottom') ?? 330) });

const think = Number(query.get('think') ?? 1.5);
const card = document.createElement('div');
card.style.cssText = `position:fixed;inset:auto 8px ${query.get('bottom') ?? 330}px;height:150px;border-radius:12px;background:#101635e0;visibility:hidden`;
document.body.append(card);

const end = Number(query.get('end') ?? Infinity);
let fighting = false, ended = false, paused = false, fought = 0, steps = 0, time = 0, shown = 0, thinking = 0, thought = 0;
/** The screens do this from their own clock. */
function pass(delta: number): void {
  if (!fighting || paused) return;
  const { turn } = fight.state;
  if (turn.choosing && thought !== turn.number) {
    if (thinking === 0) view.setPaused(true);
    thinking += delta;
    const chosen = thinking >= think;
    card.style.visibility = query.has('card') && !chosen ? 'visible' : 'hidden';
    if (!chosen) return;
    thinking = 0;
    thought = turn.number;
    view.setPaused(false);
  }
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
    if (fight.state.turn.choosing && !fight.state.result) return;
  }
}
void stage.show(view.scene);
const begun = view.begin({ opponent, loadout, model: opponent.model, starCount: 60 }).then(() => { fighting = true; view.update(fight.state, []); });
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
    get state() { return fight.state; },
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
