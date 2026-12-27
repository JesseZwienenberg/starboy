/** Numbers of the fight itself. A turn is 40 ticks, and everything that lasts is counted in whole turns. */
export const TUNING = {
  /** Ticks into a turn. The move comes first; a slow one still happens before the basic attack. */
  turn: { castMost: 10, basic: 12, attack: 20, upkeep: 34 },
  /** A turn without a move. */
  rest: { breath: 35, fatigue: 0.1 },
  /** What is left of an ability of a completely tired element. */
  tiredDrag: 0.5,
  /** `strength`: extra for the first, second, third and fourth in a row. */
  chain: { strength: [0, 0.5, 1.1, 2], steps: 4, focus: 20, burst: 1 / 3 },
  /** Per sign in the recipe. */
  figure: { burst: 1 / 12, focus: 4 },
  /** With figures an element passes on this many times as much: there is no growing bonus next to it. */
  linkWithFigures: 3,
  /** And the burst comes more often, so it does this much of what it did. */
  burstWithFigures: 0.6,
  /** With figures an attack nobody can step aside for never takes more than this share of all life. */
  unavoidableMost: 0.25,
  hitFocus: 2, critFocus: 3, evadeFocus: 5, meterFocus: 2, guardFocus: 5, interruptFocus: 15,
  /** `to: 'all'` against more than one foe. */
  spread: 0.45,
  /** Balance per hit. */
  breaks: 3, brokenBonus: 0.5,
  basic: { breaks: 1, builds: 0.6 },
  /** Armor of a foe that halves impact. */
  foeArmor: 150,
  /** Armor stops `armor / (armor + this x hit)`: strong against small hits. */
  armorPerHit: 1.6, armorMost: 0.85,
  guardMost: 0.95,
  /** Share of the delayed damage that drips in every turn, with a least amount. */
  delayDrips: 0.4, delayLeast: 20,
  /** Room for shield from abilities, for who has little of his own. */
  shieldRoom: 300,
  ailments: {
    bleeding: { perSecond: 14 }, scorched: { perSecond: 6, healing: 0.6 }, chilled: { speed: 0.75 },
    heavy: { breath: 1.3 }, doubt: { focus: 0.5 }, exposed: { damage: 1.2 },
  },
  reviveShare: 0.5,
  /** `regrowsArmor` stops at this many times his own armor. */
  regrowMost: 2,
} as const;
