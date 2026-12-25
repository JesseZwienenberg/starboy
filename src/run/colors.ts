import { Color } from 'three';
import type { Force, PartId, RegionId } from '../contracts/index.ts';
import { REGION_COLORS } from '../sky/palette.ts';

export const PART_REGION: Readonly<Record<PartId, RegionId>> = {
  vibora: 'padel', diesel: 'running', swimmer: 'swimming', smith: 'crossfit', sleeper: 'sleep', cook: 'food',
};
/** Kracht red, Tempo orange, Adem blue, Focus purple. */
const FORCE_REGION: Readonly<Record<Force, RegionId>> = {
  strength: 'crossfit', tempo: 'running', breath: 'swimming', focus: 'sleep',
};
export const partColor = (part: PartId): Color => new Color(REGION_COLORS[PART_REGION[part]]);
export const forceColor = (force: Force): Color => new Color(REGION_COLORS[FORCE_REGION[force]]);
export const WARM = new Color('#ffdca4');
