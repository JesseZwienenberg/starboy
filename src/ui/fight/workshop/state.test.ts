import { describe, expect, it } from 'vitest';
import { trialArc } from '../../../game/trial.ts';
import { fightEngine } from '../../../fight/index.ts';
import { trialStarters } from '../../../content/fight-starters.ts';
import { workshopCatalog } from '../../preview/workshop-data.ts';
import { Workshop, type WorkshopSave } from './state.ts';

const anvil = trialStarters.find(({ id }) => id === 'anvil')!;
/** Every point still to spend. */
const plain = { ...anvil, build: { ...anvil.build, stars: {} } };

function open(saved?: unknown) {
  let kept: unknown = saved;
  const shop = new Workshop({ engine: fightEngine, catalog: workshopCatalog, starters: [plain], arc: trialArc },
    { read: () => kept, write: (save) => { kept = JSON.parse(JSON.stringify(save)) as unknown; } });
  return { shop, kept: () => kept as WorkshopSave };
}
const far = 'trial.padel.far';

describe('the workshop', () => {
  it('begins with twelve points and lights the way to a star', () => {
    const { shop, kept } = open();
    const route = shop.route(far);
    expect(shop.pointsLeft).toBe(12);
    expect(route.at(-1)).toBe(far);
    shop.change({ build: shop.withStars(route) });
    expect(shop.pointsLeft).toBe(12 - route.length);
    expect(open(kept()).shop.build).toEqual(shop.build);
  });
  it('gives a point back with everything that hung on it', () => {
    const { shop } = open();
    const route = shop.route(far);
    shop.change({ build: shop.withStars(route) });
    shop.change({ build: shop.withoutStar(route[0]!) });
    expect(shop.pointsLeft).toBe(12);
  });
  it('earns every step once, and never loses one', () => {
    const { shop } = open();
    expect(shop.record('tennis-player', 0.6)).toHaveLength(2);
    expect(shop.pointsEarned).toBe(16);
    expect(shop.record('tennis-player', 0.3)).toHaveLength(0);
    expect(shop.pointsEarned).toBe(16);
    expect(shop.record('tennis-player', 1)).toHaveLength(2);
    expect(shop.knowsFigure('quiet-force')).toBe(true);
    shop.record('the-wall', 1);
    expect(shop.pointsEarned).toBe(28);
    expect(shop.figures.every(({ id }) => shop.knowsFigure(id))).toBe(true);
    expect(shop.owned.items).toHaveLength(workshopCatalog.items.length);
  });
  it('carries three figures at most and says which signs are missing', () => {
    const { shop } = open();
    expect(shop.withFigure('savour')).toBe(shop.build);
    shop.change({ build: shop.withFigure('counter') });
    shop.change({ build: shop.withFigure('savour') });
    expect(shop.build.figures).toEqual(['set-up', 'rested', 'savour']);
    expect(shop.lacks(shop.figure('counter')!)).toEqual([]);
  });
  it('swaps elements and abilities without ever having one twice', () => {
    const { shop } = open();
    expect(shop.traded('smith', 'cook').row).toEqual(['cook', 'sleeper', 'vibora', 'smith']);
    expect(shop.traded('smith', 'diesel').row).toEqual(['diesel', 'sleeper', 'vibora', 'cook']);
    const nap = workshopCatalog.abilities.find(({ id }) => id === 'nap')!;
    expect(shop.withAbility(nap, 0).abilities.sleeper).toEqual(['nap', 'lullaby']);
  });
  it('reads a damaged save without losing what is still good', () => {
    const { shop } = open({ version: 1, best: { 'tennis-player': 0.5, 'the-wall': 'far' }, build: { row: ['smith', 'smith'], stars: { gone: 'plain', [far]: 'plain' }, figures: ['masterpiece', 'counter'], selfItems: { pocket: 'loose-lace', wrist: 'loose-lace' } } });
    expect(shop.pointsEarned).toBe(16);
    expect(shop.build.row).toHaveLength(4);
    expect(shop.build.stars).toEqual({});
    expect(shop.build.figures).toEqual(['counter']);
    expect(shop.build.selfItems).toEqual({ pocket: 'loose-lace' });
    expect(open('nonsense').shop.build.row).toEqual(plain.build.row);
  });
});
