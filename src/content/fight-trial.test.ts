import { describe, expect, it } from 'vitest';
import { DEFENCE_LAYERS, FIGURES_CARRIED, type FightCatalog, type FightCause, type FightTexts } from '../contracts/fight/index.ts';
import { deepBosses, deepCatalog, fightEngine, play } from '../fight/index.ts';
import { trialArc } from '../game/trial.ts';
import { createGraph } from '../sky/map/graph.ts';
import { trialSky } from '../sky/map/trial-sky.ts';
import { trialStarters } from './fight-starters.ts';
import { trialElements, trialRegions, trialUi } from './fight-trial-ui.ts';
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

describe('the words of the second proof', () => {
  /** Only the first proof shows these: it has a chain and no figures. */
  const FIRST_ONLY = /^(build\.|end\.chains|end\.reactions$|level\.chain|level\.guard\.next$|level\.moment|lesson\.chain|lesson\.burst(\.line)?$|guide\.(chain|breath|burst)(\.line)?$|move\.burst\.none$|story\.chainFull$)/;
  const data = deepBosses.flatMap(({ rules, phases }) => [...rules, ...phases.flatMap((phase) => phase.rules ?? [])]);
  const causes: FightCause[] = [
    ...deepBosses.flatMap(({ attacks }) => attacks.flatMap(({ id }) => (['notUsed', 'notReady', 'none'] as const).map((answer) => ({ cause: 'attack', attack: id, answer }) as const))),
    ...DEFENCE_LAYERS.map((layer) => ({ cause: 'layerIgnored', layer, attack: 'ace' }) as const),
    { cause: 'resisted', type: 'impact', share: 0.4 }, { cause: 'outOfBreath', ticks: 120 }, { cause: 'tired', element: 'smith', fatigue: 0.5 },
    { cause: 'figuresRarely', turns: 6 }, { cause: 'readRepeats', share: 0.4 }, { cause: 'absorbed', share: 0.4 },
    { cause: 'openingMissed', attack: 'ace', times: 2 }, { cause: 'tooSlow', reached: 0.8 },
  ];
  const lines = (value: unknown): string[] => (typeof value === 'string' ? [value] : typeof value === 'object' && value !== null ? Object.values(value).flatMap(lines) : []);

  it('are the same everywhere: a move is a zet and one of the six is a figuur', () => {
    const { abilities, ...rest } = trialTexts;
    const all = [
      ...lines(rest), ...deepCatalog.abilities.flatMap(({ id }) => lines(abilities[id])), ...lines(trialElements), ...lines(trialRegions),
      ...Object.entries(trialUi).filter(([key]) => !FIRST_ONLY.test(key)).map(([, line]) => line),
      ...data.flatMap((rule) => lines(trialTexts.fightRule(rule))), ...causes.map((cause) => trialTexts.cause(cause)),
    ];
    expect(all.filter((line) => /abilit|element|tweesprong|uitstel|uitgesteld|\bvaart\b|keten/i.test(line))).toEqual([]);
  });

  it('say after a loss what happened, and then what could go differently', () => {
    for (const cause of causes) {
      const line = trialTexts.cause(cause);
      expect(line, line).not.toMatch(/undefined|NaN/);
      expect(line.match(/[.!?](\s|$)/g)!.length, line).toBeGreaterThanOrEqual(2);
    }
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
