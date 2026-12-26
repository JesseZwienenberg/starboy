/** Alles wat de speler leest, en de data die geen getallen van de motor zijn. */
import type { Texts } from '../contracts/index.ts';
import { challengeTexts } from './challenge-texts.ts';
import { discoveryTexts } from './discovery-texts.ts';
import { itemTexts } from './item-texts.ts';
import { rule } from './rules.ts';
import * as sentences from './sentences.ts';
import { bigStarTexts, duoStarTexts, hardeningTexts, smallKindTexts } from './stars.ts';
import { ui } from './ui.ts';
import * as words from './words.ts';

export const texts: Texts = {
  ...words,
  smallKinds: smallKindTexts,
  bigStars: bigStarTexts,
  duoStars: duoStarTexts,
  items: itemTexts,
  challenges: challengeTexts,
  hardenings: hardeningTexts,
  discoveries: discoveryTexts,
  ui,
  rule,
  ...sentences,
};

export { opening, ordinary } from './challenges.ts';
export { items } from './items.ts';
export { starters } from './starters.ts';
export { ui } from './ui.ts';
