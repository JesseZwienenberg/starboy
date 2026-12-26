/** Numbers of the fight itself. Everything in ticks unless it says otherwise. */
export const TUNING = {
  /** After an ability, before the next one can start. */
  afterAbility: 8,
  /** Ordinary dodge. */
  dodgeTicks: 20,
  /** An asked command waits at most this long. What cannot happen within it is refused. */
  waiting: 30,
  /** What is left of an ability of a completely tired element. */
  tiredDrag: 0.5,
  /** `strength`: extra for the first, second, third and fourth in a row. */
  chain: { strength: [0, 0.2, 0.5, 1.4], steps: 4, focus: 12, burst: 1 / 3 },
  burstBusy: 10,
  hitFocus: 0.5, critFocus: 1.5, evadeFocus: 4, meterFocus: 2, guardFocus: 6, interruptFocus: 12,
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
  /** Ticks over which delayed damage drips in, with a least amount per tick. */
  delayOver: 60, delayLeast: 0.5,
  /** Room for shield from abilities, for who has little of his own. */
  shieldRoom: 300,
  firstPause: 25, interruptedPause: 20,
  ailments: {
    bleeding: { perSecond: 14 }, scorched: { perSecond: 6, healing: 0.6 }, chilled: { speed: 0.75 },
    heavy: { breath: 1.3 }, doubt: { focus: 0.5 }, exposed: { damage: 1.2 },
  },
  reviveShare: 0.5,
  /** `regrowsArmor` stops at this many times his own armor. */
  regrowMost: 2,
} as const;
