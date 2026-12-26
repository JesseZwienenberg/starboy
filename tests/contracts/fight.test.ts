/** The placeholder data of the proof shows that the contracts hold the design, and guards its promises. */
import { describe, expect, it } from 'vitest';
import { LONGEST_FIGHT, SHORTEST_WARNING, STATUS_IDS } from '../../src/contracts/fight/index.ts';
import { abilities, bosses, bursts, elements, links, reactions, statuses } from '../../tools/fight-proof/data.ts';
import { mulberry, randomFighter } from '../../tools/fight-proof/players.ts';
import { fight } from '../../tools/fight-proof/sim.ts';

const careful = { reaction: 6, answers: true, chains: true };

describe('the fight as data', () => {
  it('is JSON-safe', () => {
    const data = { abilities, bosses, bursts, elements, links, reactions, statuses };
    expect(JSON.parse(JSON.stringify(data))).toEqual(data);
  });

  it('gives every element two abilities to begin with, a link and a burst', () => {
    for (const { id, link, burst } of elements) {
      expect(abilities.filter((one) => one.element === id && one.known), id).toHaveLength(2);
      expect(links.some((one) => one.id === link), id).toBe(true);
      expect(bursts.some((one) => one.id === burst), id).toBe(true);
    }
  });

  it('has a reaction for every pair of statuses', () => {
    const pairs = STATUS_IDS.flatMap((a, i) => STATUS_IDS.slice(i + 1).map((b) => [a, b].sort().join('+')));
    expect(reactions.map(({ of }) => [...of].sort().join('+')).sort()).toEqual(pairs.sort());
  });

  it('never lasts longer than five minutes', () => {
    expect(LONGEST_FIGHT).toBe(3000);
    for (const { id, timeLimit } of bosses) expect(timeLimit, id).toBeLessThanOrEqual(LONGEST_FIGHT);
  });

  it('announces everything the player has to answer', () => {
    for (const boss of bosses) for (const { id, weight, windup } of boss.attacks) {
      if (weight !== 'minor') expect(windup, id).toBeGreaterThanOrEqual(SHORTEST_WARNING);
    }
  });

  it('only plans attacks that exist', () => {
    for (const boss of bosses) for (const id of boss.phases.flatMap(({ script }) => script)) {
      expect(boss.attacks.some((one) => one.id === id), id).toBe(true);
    }
  });
});

describe('the proof', () => {
  it('gives the same fight for the same build', () => {
    for (const boss of bosses) {
      const run = () => fight(randomFighter(mulberry(3), 40), boss, { hp: 2, damage: 3 }, careful);
      expect(run()).toEqual(run());
    }
  });
});
