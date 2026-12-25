/**
 * Shows the sky on its own, with stand-in data. Run `npm run dev` and open
 * /src/sky/preview/?lit=60. Not part of the game.
 *
 * lit: how many stars are lit. rings: 13 gives 3,000 stars. bosses: ids of beaten bosses.
 * focus: a star, a region, heart or all. filter: a kind. asleep, calm, manual: on when present.
 */
import '@fontsource/cormorant-garamond/latin-600.css';
import type { PointColor, StarId } from '../../contracts/index.ts';
import type { SkyViewState } from '../../contracts/view.ts';
import { createGraph, createSkyView, createStage, generateSky, visibleSky } from '../index.ts';
import { hash } from '../map/hash.ts';
import { sampleInput } from '../map/sample.ts';

const query = new URLSearchParams(location.search);
const full = generateSky({ ...sampleInput, rings: Number(query.get('rings') ?? 4) });
const map = visibleSky(full, (query.get('bosses') ?? '').split(','));
const graph = createGraph(map);

/** Grows a build that likes some regions more than others and heads for big stars. */
function sampleBuild(count: number) {
  const love: Record<string, number> = { padel: 1, running: 0.55, swimming: 0.8, crossfit: 0.25, sleep: 0.65, food: 0.4 };
  const lit: Record<StarId, PointColor> = {};
  const goals = map.stars.filter((star) => star.kind === 'big' || star.kind === 'duo')
    .map((star) => ({ star, wish: love[star.region]! * (0.6 + hash(`${star.id}?`)) / (3 + graph.depth(star.id)) }))
    .sort((a, b) => b.wish - a.wish);
  for (const { star } of goals) for (const id of graph.route(new Set(Object.keys(lit)), star.id)) {
    if (Object.keys(lit).length >= count) return lit;
    const at = graph.star(id)!;
    const roll = hash(`${id}!`);
    lit[id] = roll < 0.35 && at.kind !== 'heart' ? at.region : roll < 0.5 ? 'white' : 'plain';
  }
  return lit;
}

const filter = query.get('filter');
let state: SkyViewState = {
  map, lit: sampleBuild(Number(query.get('lit') ?? 60)),
  ...(filter ? { matching: new Set(map.stars.flatMap((star) => (star.kind === 'small' && star.smallKind === filter ? [star.id] : []))) } : {}),
  ...(query.has('asleep') ? { asleep: true, lit: {} } : {}),
};
const stage = createStage(document.querySelector('canvas')!, { manual: query.has('manual') });
if (query.has('calm')) stage.setCalm(true);
const view = createSkyView(stage, {
  names: { padel: 'Padel', running: 'Hardlopen', swimming: 'Zwemmen', crossfit: 'CrossFit', sleep: 'Slaap', food: 'Eten' },
});
view.set(state);
void stage.show(view.scene);
view.onSelect((selected) => {
  const { selected: _, ...rest } = state;
  state = selected ? { ...rest, selected } : rest;
  view.set(state);
});
const focus = query.get('focus');
if (focus) view.focus(focus);

Object.assign(window, {
  preview: { stage, view, graph, get state() { return state; }, set: (next: Partial<SkyViewState>) => view.set(state = { ...state, ...next }) },
});
