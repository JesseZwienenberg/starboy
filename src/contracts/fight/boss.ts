import type { ChallengeId, HardeningId, Share } from '../vocabulary.ts';
import type { BossStep } from './actions.ts';
import type { AilmentId, AttackId, DamageType, DefenceLayer, ElementId, FoeId, StatusId, Ticks } from './vocabulary.ts';

/** No fight is longer than this, whatever the data says. */
export const LONGEST_FIGHT: Ticks = 3000;
/** Every hit of an attack comes at most this long after its first moment, so a turn stays one turn. */
export const LONGEST_VOLLEY: Ticks = 10;

export interface AttackHit {
  /** Ticks after the moment his attack begins to land. */
  at: Ticks;
  type: DamageType;
  damage: number;
}

export interface AttackDef {
  id: AttackId;
  /**
   * `minor`: part of the background, handled by stats alone. `major`: announced, and worth an answer.
   * `deadly`: ends most fights when it is not answered.
   */
  weight: 'minor' | 'major' | 'deadly';
  hits: readonly AttackHit[];
  /** What works against it. The player sees this as signs while choosing a move. */
  answers: {
    evade: boolean;
    guard: boolean;
    /** Strength needed. Left out: cannot be interrupted. */
    interrupt?: 1 | 2 | 3;
  };
  /** Layers it goes straight through. */
  ignores?: readonly DefenceLayer[];
  /** Happens when at least one hit was not evaded or interrupted. */
  onLand?: readonly BossStep[];
  /** Happens anyway, unless interrupted. */
  always?: readonly BossStep[];
  /** After it he is open for this long, from the next turn on, and takes `bonus` more damage. */
  opening?: { ticks: Ticks; bonus: Share };
  /** Which movement the model makes. The Bosses thread draws one for each. */
  motion: AttackMotion;
}

export const ATTACK_MOTIONS = ['swing', 'smash', 'throw', 'sweep', 'beam', 'breath', 'summon', 'gather', 'grab', 'still'] as const;
export type AttackMotion = (typeof ATTACK_MOTIONS)[number];

/** Something that can be hit on its own. Most bosses have one; the eight-headed has eight. */
export interface FoeDef {
  id: FoeId;
  hp: number;
  armor: number;
  /** Share stopped per type. Negative: weak to it. */
  resist: Readonly<Partial<Record<DamageType, number>>>;
  /** Build-up needed is multiplied by this. Zero: immune. */
  statusNeeds?: Readonly<Partial<Record<StatusId, number>>>;
  /** Balance: at zero he falls out of balance for `brokenFor`. */
  balance: number;
  brokenFor: Ticks;
  /** Its own attacks, next to those of the phase. It stops when the foe falls. */
  script?: readonly AttackId[];
}

export interface FightPhase {
  /** It starts when the total life left drops to this share. The first is 1. */
  from: Share;
  /** Attacks in a fixed order, over and over. Known order is what makes planning possible. */
  script: readonly AttackId[];
  rules?: readonly FightRule[];
}

/** The fixed set of building blocks for mean rules, for bosses, hardenings and the Star of the Day. */
export interface FightRuleParams {
  /** Hits above this share of his life come back. Punishes one huge blow. */
  returnsBigHits: { above: Share; share: Share };
  /** From the turn after this attack he stands ready for a while: a share of what abilities do to him then joins his next hit. */
  returnsWhileReady: { attack: AttackId; ticks: Ticks; share: Share };
  /** Elements pass nothing on. */
  linksOff: Record<never, never>;
  /** The chain runs from right to left. */
  rowReversed: Record<never, never>;
  tiring: { factor: number };
  breathRegen: { factor: number };
  /** He cannot be hurt until the player has gathered this much Focus in total. */
  hiddenUntilFocus: { amount: number };
  /** Shield does not come back by itself. */
  noShieldRecharge: Record<never, never>;
  healing: { factor: number };
  /** His armor grows back over time unless it is cracked. */
  regrowsArmor: { perSecond: number };
  /** Each foe that falls makes the others stronger and quicker. */
  fallenAnger: { damage: Share; speed: Share };
  /** A foe who fell comes back unless all fall within this time. */
  fallenReturns: { ticks: Ticks };
  /** The player gets this all the time. */
  weather: { ailment: AilmentId };
  damageDone: { factor: number };
  bossDamage: { factor: number };
  bossHp: { factor: number };
  /** He keeps to one attack a turn: quicker means that more of it lands. */
  bossSpeed: { factor: number };
  timeLimit: { factor: number };
  elementOut: { element: ElementId };
  /** Only this many abilities per element. */
  oneAbilityEach: Record<never, never>;
  startHp: { share: Share };
  noDodge: Record<never, never>;
}
export type FightRuleId = keyof FightRuleParams;
export type FightRule = {
  [R in FightRuleId]: {
    rule: R;
    params: FightRuleParams[R];
    /** Seconds into the fight at which it starts. Left out: from the beginning. */
    after?: number;
  };
}[FightRuleId];

export interface OpponentDef {
  id: ChallengeId;
  kind: 'ordinary' | 'boss' | 'daily';
  foes: readonly FoeDef[];
  attacks: readonly AttackDef[];
  phases: readonly FightPhase[];
  rules: readonly FightRule[];
  /** At most `LONGEST_FIGHT`. When it is over the attempt ends where it is. */
  timeLimit: Ticks;
}

export interface FightHardeningDef {
  id: HardeningId;
  rules: readonly FightRule[];
  /** Attacks that join the script of every phase, at the end. */
  attacks?: readonly AttackDef[];
}

export interface FightBossDef extends OpponentDef {
  kind: 'boss';
  hardenings: readonly [FightHardeningDef, FightHardeningDef, FightHardeningDef];
  model: string;
  theme: string;
}
