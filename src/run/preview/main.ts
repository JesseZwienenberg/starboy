/**
 * Shows an attempt on its own. Run `npm run dev` and open
 * /src/run/preview/?boss=the-wall. Not part of the game.
 *
 * boss: an id, or none for a short challenge without a boss. won: a winning build.
 * points: how strong the build is. seed: another build. speed: 1, 2 or 4. stars: lit stars.
 * finale: the first skip goes to the fall of the boss. calm: less movement. manual: nothing moves until `preview.to(seconds)`.
 */
import { testCatalog } from '../../../tests/engine/outcomes.ts';
import type { ChallengeDef } from '../../contracts/index.ts';
import type { RunSpeed } from '../../contracts/view.ts';
import { bosses, engine } from '../../engine/index.ts';
import { createRng } from '../../engine/rng.ts';
import { createSearch } from '../../engine/search.ts';
import { createStage } from '../../sky/stage/index.ts';
import { createRunView } from '../index.ts';

const query = new URLSearchParams(location.search);
const number = (key: string, fallback: number): number => Number(query.get(key) ?? fallback);
const boss = bosses.find((one) => one.id === (query.get('boss') ?? 'tennis-player'));
const short: ChallengeDef = {
  id: 'preview', kind: 'ordinary', scale: 3, traits: [], partCount: 2,
  phases: [{ ticks: 6, demand: [0, 2, 0, 0] }, { ticks: 6, demand: [2.4, 0, 0, 0.6] }, { ticks: 6, demand: [0.4, 2.6, 1, 0] }],
};
const challenge: ChallengeDef = boss ?? short;

const search = createSearch(testCatalog);
const rng = createRng(number('seed', 7));
const pickBuild = () => {
  for (let tries = 0; ; tries++) {
    const whole = search.toLoadout(search.randomBuild(rng, number('points', 60)));
    const loadout = challenge.partCount ? { ...whole, parts: whole.parts.slice(0, challenge.partCount) } : whole;
    const log = engine.runWithLog({ loadout, challenge });
    // A loss should at least be under way before it ends.
    if (tries > 60_000 || (query.has('won') ? log.result.won : !log.result.won && log.result.reached > 0.45)) return { loadout, log };
  }
};
const { loadout, log } = pickBuild();

const stage = createStage(document.querySelector('canvas')!, { manual: query.has('manual') });
if (query.has('calm')) stage.setCalm(true);
const view = createRunView(stage);
let ended = false;
const show = { challenge, loadout, log, ...(boss && { model: boss.model }), starCount: number('stars', 60), speed: number('speed', 1) as RunSpeed, finale: query.has('finale') };
void stage.show(view.scene);
void view.play(show).then(() => { ended = true; });

let time = 0;
Object.assign(window, {
  preview: {
    view, log, stage,
    get ended() { return ended; },
    /** Lets `seconds` pass without drawing them all, then draws. */
    to(seconds: number) {
      for (; time < seconds - 0.05; time += 1 / 30) view.scene.update(time, 1 / 30);
      for (let i = 0; i < 2; i++, time += 1 / 60) stage.step(1 / 60);
    },
  },
});
