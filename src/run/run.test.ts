import { describe, expect, it } from 'vitest';
import { bosses, engine } from '../engine/index.ts';
import { createRng } from '../engine/rng.ts';
import { createSearch } from '../engine/search.ts';
import { testCatalog } from '../../tests/engine/outcomes.ts';
import { lookOf } from '../bosses/looks.ts';
import { profileShape } from './profile.ts';
import { tellStory } from './story.ts';

const search = createSearch(testCatalog);
const rng = createRng(11);
const attempts = bosses.flatMap((challenge) => Array.from({ length: 12 }, () => {
  const loadout = search.toLoadout(search.randomBuild(rng, 60));
  return { challenge, log: engine.runWithLog({ loadout, challenge }) };
}));

describe('the story of an attempt', () => {
  it('tells every tick once, in order, and nothing after the end', () => {
    for (const { challenge, log } of attempts) {
      const story = tellStory(log, challenge);
      const ticks = story.beats.flatMap((beat) => (beat.type === 'tick' ? [beat.tick] : []));
      expect(ticks).toEqual(log.ticks.map((tick) => tick.tick));
      story.beats.forEach((beat, i) => expect(beat.at).toBeGreaterThanOrEqual(story.beats[i - 1]?.at ?? 0));
      expect(story.beats.at(-1)!.at).toBeLessThan(story.end);
      for (const tick of log.ticks) {
        const during = story.beats.filter((beat) => beat.at >= tick.tick * story.tickLength - 1e-9 && beat.at < (tick.tick + 1) * story.tickLength - 1e-9);
        const strike = during.findIndex((beat) => beat.type === 'strike'), hit = during.findIndex((beat) => beat.type === 'hit');
        expect(strike).toBeGreaterThan(-1);
        expect(hit).toBeGreaterThan(strike);
      }
    }
  });

  it('shows the Reserve the motor worked out, and only hurts when some is lost', () => {
    for (const { challenge, log } of attempts) {
      const hits = tellStory(log, challenge).beats.filter((beat) => beat.type === 'hit');
      expect(hits.map((hit) => hit.reserve)).toEqual(log.ticks.map((tick) => tick.reserve));
      for (const hit of hits) if (hit.outcome === 'covered') expect(hit.lost).toBeLessThan(1e-9);
    }
  });

  it('takes about a minute against a boss', () => {
    for (const challenge of bosses) {
      const ticks = challenge.phases.reduce((sum, phase) => sum + phase.ticks, 0);
      const story = tellStory({ ...attempts[0]!.log, ticks: [] }, challenge);
      expect(story.tickLength * ticks).toBeGreaterThan(45);
      expect(story.tickLength * ticks).toBeLessThan(65);
    }
  });

  it('marks the kilometre where De Muur changes the rules, once', () => {
    const wall = bosses.find((boss) => boss.id === 'the-wall')!;
    const isFar = (log: (typeof attempts)[number]['log']): boolean => log.result.reached > 0.75;
    let far = attempts.find(({ challenge, log }) => challenge === wall && isFar(log))?.log;
    for (let i = 0; i < 5000 && !far; i++) {
      const log = engine.runWithLog({ loadout: search.toLoadout(search.randomBuild(rng, 90)), challenge: wall });
      if (isFar(log)) far = log;
    }
    const turns = tellStory(far!, wall).beats.filter((beat) => beat.type === 'trait' && beat.turning && beat.trait === 'linksOff');
    expect(turns).toHaveLength(1);
  });
});

describe('the profile', () => {
  it('stays between the ground and the top, without steps', () => {
    for (const challenge of bosses) {
      const shape = profileShape(challenge);
      for (let tick = 0; tick < shape.length; tick += 0.1) {
        expect(shape.height(tick)).toBeGreaterThan(0);
        expect(shape.height(tick)).toBeLessThanOrEqual(1);
        expect(Math.abs(shape.height(tick + 0.1) - shape.height(tick))).toBeLessThan(0.06);
        expect(shape.shares(tick).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
      }
    }
  });
});

it('every boss of the motor has a look of his own', () => {
  for (const { model } of bosses) expect(lookOf(model).strikesFrom.length).toBeGreaterThan(0);
});
