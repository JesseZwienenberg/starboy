/**
 * Shows the sky on its own, with stand-in data. Run `npm run dev` and open
 * /src/sky/preview/?lit=60. Not part of the game.
 *
 * fight: the large sky of the new fight instead of the one that is live now.
 * trial: the 48 stars of the second proof, the real ones.
 * lit: how many stars are lit. rings: 13 gives 3,000 stars. bosses: ids of beaten bosses.
 * focus: a star, a region, heart or all. filter: a kind of star, or the id of a small one. asleep, calm, manual: on when present.
 */
import '@fontsource/cormorant-garamond/latin-600.css';
import type { PointColor, StarId } from '../../contracts/index.ts';
import type { SkyViewState } from '../../contracts/view.ts';
import { deepCatalog } from '../../fight/index.ts';
import { createFightSkyView, createGraph, createSkyView, createStage, generateFightSky, generateSky, trialSky, visibleSky } from '../index.ts';
import { hash } from '../map/hash.ts';
import { sampleFightInput } from '../map/sample-fight.ts';
import { sampleInput } from '../map/sample.ts';
import { chartOf } from '../view/chart-star.ts';

const query = new URLSearchParams(location.search);
const beaten = (query.get('bosses') ?? '').split(',');
const trial = query.has('trial');
const fight = trial || query.has('fight');
const defs = trial ? deepCatalog.stars : sampleFightInput.stars;
const rings = query.has('rings') ? { rings: Number(query.get('rings')) } : {};
const largeMap = trial ? trialSky(defs) : visibleSky(generateFightSky({ ...sampleFightInput, ...rings }), beaten);
const oldMap = visibleSky(generateSky({ ...sampleInput, ...rings }), beaten);
const map = fight ? chartOf(largeMap, defs) : oldMap;
const graph = createGraph(map);

/** Grows a build that likes some regions more than others and heads for big stars. */
function sampleBuild(count: number) {
  const love: Record<string, number> = { padel: 1, running: 0.55, swimming: 0.8, crossfit: 0.25, sleep: 0.65, food: 0.4 };
  const lit: Record<StarId, PointColor> = {};
  const goals = map.stars.flatMap((star) => (star.kind === 'small' || star.kind === 'heart' ? [] : [star]))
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
/** Which kind of small star is where. */
const placed = new Map<StarId, string>(fight
  ? largeMap.stars.map(({ id, star }) => [id, star])
  : oldMap.stars.flatMap((star) => (star.kind === 'small' ? [[star.id, star.smallKind]] : [])));
type State = Omit<SkyViewState, 'map'>;
let state: State = {
  lit: sampleBuild(Number(query.get('lit') ?? 60)),
  ...(filter ? { matching: new Set(map.stars.filter(({ id, kind }) => kind === filter || placed.get(id) === filter).map(({ id }) => id)) } : {}),
  ...(query.has('asleep') ? { asleep: true, lit: {} } : {}),
};
const stage = createStage(document.querySelector('canvas')!, { manual: query.has('manual') });
if (query.has('calm')) stage.setCalm(true);
const options = {
  names: { padel: 'Padel', running: 'Hardlopen', swimming: 'Zwemmen', crossfit: 'CrossFit', sleep: 'Slaap', food: 'Eten' },
};
const { view, set } = fight ? showLarge() : showOld();
set(state);
void stage.show(view.scene);
view.onSelect((selected) => {
  const { selected: _, ...rest } = state;
  state = selected ? { ...rest, selected } : rest;
  set(state);
});
const focus = query.get('focus');
if (focus) view.focus(focus);

function showLarge() {
  const large = createFightSkyView(stage, options);
  return { view: large, set: (next: State) => large.set({ ...next, map: largeMap, stars: defs }) };
}
function showOld() {
  const old = createSkyView(stage, options);
  return { view: old, set: (next: State) => old.set({ ...next, map: oldMap }) };
}

Object.assign(window, {
  preview: { stage, view, graph, get state() { return state; }, set: (next: Partial<State>) => set(state = { ...state, ...next }), map },
});
