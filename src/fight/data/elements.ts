import type { ElementDef, LinkDef } from '../../contracts/fight/index.ts';

export const elements: readonly ElementDef[] = [
  { id: 'vibora', region: 'padel', type: 'venom', link: 'spin', lead: { power: 0.32, onHit: [{ do: 'gain', resource: 'focus', amount: 2 }] }, burst: 'burst-vibora' },
  { id: 'diesel', region: 'running', type: 'fire', link: 'rhythm', lead: { power: 0.36, onHit: [{ do: 'gain', resource: 'breath', amount: 1 }] }, burst: 'burst-diesel' },
  { id: 'swimmer', region: 'swimming', type: 'water', link: 'oxygen', lead: { power: 0.32, onHit: [{ do: 'gain', resource: 'breath', amount: 2 }] }, burst: 'burst-swimmer' },
  { id: 'smith', region: 'crossfit', type: 'impact', link: 'heat', lead: { power: 0.45, onHit: [] }, burst: 'burst-smith' },
  { id: 'sleeper', region: 'sleep', type: 'dream', link: 'calm', lead: { power: 0.3, onHit: [{ do: 'rest', element: 'mostTired', share: 0.01 }] }, burst: 'burst-sleeper' },
  { id: 'cook', region: 'food', type: 'spice', link: 'nourishment', lead: { power: 0.3, onHit: [{ do: 'heal', amount: { abilityPower: 0.025 } }] }, burst: 'burst-cook' },
];

export const links: readonly LinkDef[] = [
  { id: 'spin', gives: { kind: 'ability', for: {}, also: [{ do: 'gain', resource: 'focus', amount: 6 }], strength: 0.12 } },
  { id: 'rhythm', gives: { kind: 'ability', for: {}, cooldown: -0.35 } },
  { id: 'oxygen', gives: { kind: 'ability', for: {}, cost: -0.7 } },
  { id: 'heat', gives: { kind: 'ability', for: {}, strength: 0.45, fatigue: 0.8 } },
  { id: 'calm', gives: { kind: 'ability', for: {}, fatigue: -1, also: [{ do: 'heal', amount: { abilityPower: 0.08 } }] } },
  { id: 'nourishment', gives: { kind: 'ability', for: {}, strength: 0.15, also: [{ do: 'shield', amount: { abilityPower: 0.15 } }] } },
];
