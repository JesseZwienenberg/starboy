import { Color } from 'three';
import type { DamageType, StatusId } from '../contracts/fight/index.ts';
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

/** Every element has its own type of damage, and every type leaves its own status. */
const TYPE_PART: Readonly<Record<DamageType, PartId>> = {
  impact: 'smith', fire: 'diesel', water: 'swimmer', venom: 'vibora', dream: 'sleeper', spice: 'cook',
};
export const STATUS_TYPE: Readonly<Record<StatusId, DamageType>> = {
  cracked: 'impact', burning: 'fire', soaked: 'water', poisoned: 'venom', drowsy: 'dream', seasoned: 'spice',
};
export const typeOf = (part: PartId): DamageType => (Object.keys(TYPE_PART) as DamageType[]).find((type) => TYPE_PART[type] === part)!;
export const typeColor = (type: DamageType): Color => partColor(TYPE_PART[type]);
