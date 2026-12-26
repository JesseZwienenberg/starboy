import {
  DAMAGE_TYPES, PLAIN_STATS, type DamageType, type PlainStat, type StatDef, type StatGroup, type StatId,
} from '../../contracts/fight/index.ts';

type Row = Omit<StatDef, 'id' | 'group'>;
const number = (base: number, more: Partial<Row> = {}): Row => ({ base, show: 'number', ...more });
const percent = (base: number, more: Partial<Row> = {}): Row => ({ base, show: 'percent', ...more });
const perSecond = (base: number, more: Partial<Row> = {}): Row => ({ base, show: 'perSecond', ...more });
const seconds = (base: number, more: Partial<Row> = {}): Row => ({ base, show: 'seconds', ...more });

const PLAIN: Readonly<Record<PlainStat, Row>> = {
  power: number(100), abilityPower: number(100),
  attackSpeed: perSecond(0.8, { max: 3 }),
  haste: percent(0, { min: -0.5, max: 1.5 }),
  critChance: percent(0.1, { min: 0, max: 1 }), critDamage: percent(0.5, { min: 0 }),
  armorPierce: percent(0, { min: 0, max: 0.9 }), resistPierce: percent(0, { min: 0, max: 0.9 }),
  statusPower: percent(1, { min: 0 }), statusDuration: percent(1, { min: 0.25 }), breakPower: percent(1, { min: 0 }),

  maxHp: number(1000, { min: 1 }), regen: perSecond(1.5, { min: 0 }), healPower: percent(1, { min: 0 }),
  lifesteal: percent(0, { min: 0, max: 0.3 }),
  armor: number(30, { min: 0 }), evasion: percent(0.05, { min: 0, max: 0.6 }),
  maxShield: number(0, { min: 0 }), shieldRecharge: percent(0.1, { min: 0 }),
  shieldWait: seconds(8, { min: 4, lessIsBetter: true }),
  delay: percent(0, { min: 0, max: 0.6 }), guardPower: percent(0, { min: 0, max: 0.5 }),

  maxBreath: number(100, { min: 20 }), breathRegen: perSecond(1.25, { min: 0 }),
  maxFocus: number(100, { min: 0 }), focusGain: percent(1, { min: 0 }), startFocus: number(0, { min: 0 }),
  fatigueGain: percent(1, { min: 0.3, lessIsBetter: true }), fatigueRecovery: percent(0.015, { min: 0 }),
  linkPower: percent(1, { min: 0 }), chainTime: seconds(12, { min: 4, max: 28 }),
  dodgeCharges: number(2, { min: 0, max: 5 }), dodgeRecharge: seconds(20, { min: 8, lessIsBetter: true }),
};
const groupOf = (stat: PlainStat): StatGroup =>
  (['offence', 'defence', 'resources'] as const).find((group) => PLAIN_STATS[group].includes(stat))!;
const resistable = DAMAGE_TYPES.filter((type): type is Exclude<DamageType, 'impact'> => type !== 'impact');

export const stats: readonly StatDef[] = [
  ...(Object.keys(PLAIN) as PlainStat[]).map((id) => ({ id, group: groupOf(id), ...PLAIN[id] })),
  ...DAMAGE_TYPES.map((type) => ({ id: `damage:${type}` as StatId, group: 'offence' as const, ...percent(0, { min: -0.9 }) })),
  ...resistable.map((type) => ({ id: `resist:${type}` as StatId, group: 'defence' as const, ...percent(0, { max: 0.75 }) })),
];
export const statById: ReadonlyMap<StatId, StatDef> = new Map(stats.map((stat) => [stat.id, stat]));
