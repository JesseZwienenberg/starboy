import { describe, expect, it } from 'vitest';
import { FIGURES_CARRIED, type FightCatalog, type FightTexts } from '../contracts/fight/index.ts';
import { deepBosses, deepCatalog, fightEngine, play } from '../fight/index.ts';
import { trialArc } from '../game/trial.ts';
import { createGraph } from '../sky/map/graph.ts';
import { trialSky } from '../sky/map/trial-sky.ts';
import { trialStarters } from './fight-starters.ts';
import { trialTexts } from './fight-trial.ts';

const catalog: FightCatalog = { ...deepCatalog, sky: trialSky(deepCatalog.stars) };
const ids = (list: readonly { id: string }[]) => list.map(({ id }) => id).sort();

describe('the texts of the second proof', () => {
  it('cover exactly what is in the data', () => {
    expect(Object.keys(trialTexts.stars!).sort()).toEqual(ids(catalog.stars));
    expect(Object.keys(trialTexts.figures!).sort()).toEqual(ids(catalog.figures!));
    expect(Object.keys(trialTexts.items!).sort()).toEqual(ids(catalog.items));
    expect(Object.keys(trialTexts.starters!).sort()).toEqual(ids(trialStarters));
    for (const boss of deepBosses) {
      for (const { id } of boss.attacks) expect(trialTexts.attacks[id], id).toBeDefined();
      expect(trialTexts.turningPoints![boss.id]).toHaveLength(boss.phases.length - 1);
      for (const rule of boss.rules) expect(trialTexts.fightRule(rule).line).not.toMatch(/undefined|NaN/);
    }
  });

  it('have every number filled in, and no name twice', () => {
    const groups: (keyof FightTexts)[] = ['stars', 'figures', 'items'];
    const all = groups.flatMap((group) => Object.values(trialTexts[group] as Record<string, { name: string; line: string }>));
    for (const { line } of all) expect(line).not.toMatch(/[{}]|undefined|NaN|\b0%| {2}/);
    expect(new Set(all.map(({ name }) => name)).size).toBe(all.length);
  });
});

describe('the builds to begin with', () => {
  const graph = createGraph(catalog.sky);
  it.each(trialStarters.map((one) => [one.id, one.build] as const))('%s fits what everyone has at the start, and gets past the first quarter', (_, build) => {
    const lit = new Set(Object.keys(build.stars));
    expect(lit.size).toBe(trialArc.points);
    expect([...graph.connected(lit)].sort()).toEqual([...lit].sort());
    const loadout = fightEngine.resolve(build, catalog, { items: [], moments: [] });
    expect(loadout.figures!.map(({ id }) => id)).toEqual(build.figures);
    expect(build.figures).toHaveLength(FIGURES_CARRIED);
    expect(loadout.abilities.map((pair) => pair.map(({ id }) => id))).toEqual(build.row.map((element) => build.abilities[element]));
    // The simple player does not know figures yet, so a person can do better.
    const reached = deepBosses.map((opponent) => play({ loadout, opponent }, { answers: true, chains: true, ahead: true }).result.reached);
    expect(Math.max(...reached)).toBeGreaterThanOrEqual(0.25);
  });
});
