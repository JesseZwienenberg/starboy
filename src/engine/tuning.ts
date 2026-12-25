/** The numbers of the motor itself. Stars, items and bosses change them through data. */
export const TUNING = {
  /** What the stock holds of each force. */
  stockCap: 20,
  startStock: 8,
  reserve: 100,
  /** Reserve lost per unit of shortage. */
  shortageCost: 1.6,
  /** Share of the output that is gone at full fatigue. */
  fatigueDrag: 0.65,
  /** From here a part stops by itself, until it is back at `freshEnough`. */
  exhausted: 0.95,
  freshEnough: 0.6,
  /** With the order to save. */
  saveFrom: 0.45,
  saveUntil: 0.25,
  /** From here an order calls a part tired. */
  tired: 0.6,
  /** Fatigue a resting part loses per tick. */
  recovery: 0.08,
  /** Rest: how much can be used per tick, and how much fatigue one unit takes away. */
  restPerTick: 3,
  restPower: 0.022,
  /** Between phases: how much fatigue goes and how much stock stays. */
  phaseRecovery: 0.35,
  phaseStockKept: 0.7,
  /** A part works while the stock of something it makes is below this share. */
  fullEnough: 0.75,
  /** From here an order calls a stock full. */
  stockFull: 0.9,
  /** A part makes a force when it gives at least this much of it per tick. */
  makes: 0.6,
  /** The Sleeper has nothing to do when nobody is more tired than this and its force is stocked. */
  sleeperIdle: 0.2,
  longPhase: 9,
  shortPhase: 6,
  links: {
    spin: { share: 0.4, rate: 1.3 },
    rhythm: { fatigue: 0.45 },
    oxygen: { output: 0.12, fatigue: 0.2 },
    heat: { output: 0.3, fatigue: 0.5 },
    calm: { recovery: 1, fatigue: 0.4 },
    nourishment: { max: 1.5, share: 0.2, rate: 1.7 },
  },
  /** The Diesel starts slow and gains every tick it keeps going. */
  diesel: { start: 0.7, gain: 0.05, max: 1.3 },
  /** The Cook trades from the fullest stock to the emptiest. */
  trade: { max: 3, share: 0.5, rate: 0.85, ahead: 2.5 },
  deliver: { output: 0.2, others: 0.4 },
  allOut: { output: 0.25, fatigue: 0.6 },
} as const;
