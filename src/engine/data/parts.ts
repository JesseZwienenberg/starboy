import type { PartDef } from '../../contracts/index.ts';

export const parts: readonly PartDef[] = [
  { id: 'vibora', region: 'padel', output: [0.3, 1.7, 0, 2.7], rest: 0, fatigue: 0.046, link: 'spin' },
  { id: 'diesel', region: 'running', output: [0, 4.2, 0.4, 0], rest: 0, fatigue: 0.044, link: 'rhythm' },
  { id: 'swimmer', region: 'swimming', output: [0.4, 0.5, 3.9, 0.4], rest: 0, fatigue: 0.042, link: 'oxygen' },
  { id: 'smith', region: 'crossfit', output: [6.2, 0, 0, 0], rest: 0, fatigue: 0.065, link: 'heat' },
  { id: 'sleeper', region: 'sleep', output: [0, 0, 0.2, 1.6], rest: 1.6, fatigue: 0.008, link: 'calm' },
  { id: 'cook', region: 'food', output: [0.8, 0.8, 0.8, 0.8], rest: 0, fatigue: 0.031, link: 'nourishment' },
];
