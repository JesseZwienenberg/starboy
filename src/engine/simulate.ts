/** The motor itself: one attempt, tick by tick. No chance, no time, only plain arithmetic. */
import type {
  AttemptEvent, AttemptInput, AttemptLog, AttemptResult, EffectSource, ForceVec, LinkId, Order,
  OrderAction, PartState, PartTick, RuleId, TickLog, TraitId,
} from '../contracts/index.ts';
import {
  compile, forceIndex, largest, slotOf, STAT, type ActiveTrait, type Compiled, type LiveEffect,
} from './compile.ts';
import { TUNING } from './tuning.ts';

/** Changes that only exist to find out what an attempt depended on. */
export interface WhatIf {
  /** This part in the row never gets tired. */
  tireless?: number;
  /** This part passes nothing on. */
  noLinkFrom?: number;
  /** The stock never overflows. */
  endlessStock?: boolean;
  /** Orders keep their numbers, but this one never counts. */
  withoutOrder?: number;
}

/** 0.2 adds a fifth. Below zero it divides, so a cost can shrink forever without becoming free. */
const costFactor = (sum: number): number => (sum >= 0 ? 1 + sum : 1 / (1 - sum));
const gainFactor = (sum: number): number => Math.max(0, 1 + sum);

/** Shared, so an absent rule costs nothing. */
const NONE: readonly never[] = [];
const EXHAUSTED: PartState = 'exhausted';

export function simulate(input: AttemptInput, log: true, whatIf?: WhatIf): AttemptLog;
export function simulate(input: AttemptInput, log?: false, whatIf?: WhatIf): AttemptResult;
export function simulate(input: AttemptInput, keepLog = false, whatIf: WhatIf = {}): AttemptLog | AttemptResult {
  const c = compile(input);
  const { parts, phases, percent, flat, rules, traits, totalTicks } = c;
  const count = parts.length;
  const { scale } = input.challenge;
  const { orders } = input.loadout;

  const stock = [0, 0, 0, 0];
  const cap = [0, 0, 0, 0];
  const demand = [0, 0, 0, 0];
  const made = [0, 0, 0, 0];
  const short = [0, 0, 0, 0];
  const over = [0, 0, 0, 0];
  const out = [0, 0, 0, 0];
  const returned = [0, 0, 0, 0];
  const bounced = [0, 0, 0, 0];
  const shelf = [0, 0, 0, 0];
  const fatigue: number[] = [];
  /** Ticks of work, or of rest, in a row. */
  const upFor: number[] = [];
  const idleFor: number[] = [];
  const recovering: boolean[] = [];
  const states: PartState[] = [];
  for (let p = 0; p < count; p++) {
    fatigue.push(0); upFor.push(0); idleFor.push(0); recovering.push(false); states.push('idle');
  }

  const ticks: TickLog[] = [];
  let events: AttemptEvent[] = [];
  const fired = (rule: RuleId, source: EffectSource, part?: number): void => {
    if (keepLog) events.push({ type: 'ruleFired', rule, source, ...(part === undefined || part < 0 ? {} : { part: parts[part]!.id }) });
  };
  const forgiven = (source: EffectSource): void => {
    if (keepLog) events.push({ type: 'shortageForgiven', source });
  };

  let phaseIndex = 0;
  let tick = 0;
  let reserveMax = 0;
  let reserve = 0;

  const holds = (effect: LiveEffect, about: number): boolean => {
    if (!effect.phases[phaseIndex]) return false;
    const { when } = effect;
    const left = reserve / reserveMax;
    if (when.reserveBelow !== undefined && left >= when.reserveBelow) return false;
    if (when.reserveAbove !== undefined && left <= when.reserveAbove) return false;
    if (when.fatigueBelow !== undefined || when.fatigueAbove !== undefined) {
      const tiredness = about >= 0 ? fatigue[about]! : maxOf(fatigue);
      if (when.fatigueBelow !== undefined && tiredness >= when.fatigueBelow) return false;
      if (when.fatigueAbove !== undefined && tiredness <= when.fatigueAbove) return false;
    }
    if (when.stockAbove !== undefined && stock[effect.stockForce]! < cap[effect.stockForce]! * when.stockAbove.share) return false;
    if (when.freshFor !== undefined && (about < 0 || upFor[about]! < 1 || upFor[about]! > when.freshFor)) return false;
    if (when.everyNth !== undefined && (about < 0 || upFor[about]! < 1 || upFor[about]! % when.everyNth !== 0)) return false;
    return true;
  };
  /** Sum of all changes of one kind. For the whole motor `part` is -1. */
  const sumOf = (table: Float64Array, isPercent: boolean, stat: number, part: number, force: number): number => {
    let sum = table[slotOf(c, stat, phaseIndex, (part < 0 ? 0 : part * 4) + force)]!;
    const live = c.live[stat * 4 + (part < 0 ? 0 : part)];
    if (live === undefined) return sum;
    for (let i = 0; i < live.length; i++) {
      const effect = live[i]!;
      if (effect.percent !== isPercent || (effect.force >= 0 && effect.force !== force)) continue;
      if (holds(effect, part < 0 ? effect.part : part)) sum += effect.value;
    }
    return sum;
  };
  const percentOf = (stat: number, part: number, force = 0): number => sumOf(percent, true, stat, part, force);
  const flatOf = (stat: number, part: number, force = 0): number =>
    c.hasFlat[stat] ? sumOf(flat, false, stat, part, force) : 0;
  const cost = (base: number, stat: number, part: number, force = 0): number =>
    Math.max(0, base * costFactor(percentOf(stat, part, force)) + flatOf(stat, part, force));
  const gain = (base: number, stat: number, part: number, force = 0, bonus = 0): number =>
    Math.max(0, base * gainFactor(percentOf(stat, part, force) + bonus) + flatOf(stat, part, force));

  // A full Reserve while reading `reserveMax` itself, so its own conditions have something to look at.
  reserveMax = 1; reserve = 1;
  let reserveBase = TUNING.reserve;
  for (const trait of traits.reserveSize ?? NONE) reserveBase *= trait.params.factor;
  const realReserve = Math.max(1, gain(reserveBase, STAT.reserveMax, -1));
  reserveMax = realReserve; reserve = realReserve;

  const readCap = (): void => {
    let base = whatIf.endlessStock ? 1e6 : TUNING.stockCap;
    for (const trait of traits.stockSize ?? NONE) if (isOn(trait, tick)) base *= trait.params.factor;
    for (let f = 0; f < 4; f++) cap[f] = Math.max(1, gain(base, STAT.stockCap, -1, f));
  };
  readCap();
  const capMoves = traits.stockSize !== undefined || c.live[STAT.stockCap * 4] !== undefined;
  const firstCap = toVec(cap);
  if (!traits.emptyStart) {
    for (let f = 0; f < 4; f++) stock[f] = Math.min(cap[f]!, gain(TUNING.startStock, STAT.startStock, -1, f));
  }

  let restPool = 0;
  let shortages = 0;
  let costlyShortages = 0;
  let restlessPhases = 0;
  let activeOrder = -1;
  const thawed = (traits.frozenUntil ?? NONE).map(() => 0);
  const windUsed = (rules.secondWind ?? NONE).map(() => false);
  let slept = false;
  let struck = false;
  /** On the anvil. */
  let kept = 0;
  const traitWasOn = new Map<TraitId, boolean>();

  for (phaseIndex = 0; phaseIndex < phases.length; phaseIndex++) {
    const phase = phases[phaseIndex]!;
    const lastPhase = phaseIndex === phases.length - 1;
    let forgivenLeft = 0;
    for (const rule of rules.callus ?? NONE) forgivenLeft += rule.params.perPhase;
    let restedThisPhase = false;

    for (const rule of rules.pantry ?? NONE) {
      if (phaseIndex === 0) continue;
      let back = 0;
      for (let f = 0; f < 4; f++) back += shelf[f]!;
      if (back > 0) fired('pantry', rule.source);
    }
    for (let f = 0; f < 4; f++) { stock[f] = stock[f]! + shelf[f]!; shelf[f] = 0; }

    for (let inPhase = 0; inPhase < phase.ticks; inPhase++, tick++) {
      events = [];
      if (keepLog) noteTraits(traits, tick, traitWasOn, events);
      if (capMoves || inPhase === 0) readCap();

      // What is asked.
      const breakfast = rules.bigBreakfast?.find((rule) => phaseIndex < rule.params.phases);
      let factor = scale;
      for (const trait of traits.demandGrows ?? NONE) if (isOn(trait, tick)) factor *= 1 + trait.params.perPhase * phaseIndex;
      for (let f = 0; f < 4; f++) {
        let asked = phase.demand[f]! * factor;
        for (const trait of traits.demandScale ?? NONE) {
          if (isOn(trait, tick) && (trait.params.force === undefined || forceIndex(trait.params.force) === f)) asked *= trait.params.factor;
        }
        demand[f] = asked > 0 && !breakfast ? cost(asked, STAT.demand, -1, f) : 0;
      }
      if (breakfast && inPhase === 0) fired('bigBreakfast', breakfast.source);
      for (const rule of rules.underWater ?? NONE) {
        if (inPhase >= rule.params.ticks) continue;
        demand[2] = demand[0]! + demand[1]! + demand[2]! + demand[3]!;
        demand[0] = 0; demand[1] = 0; demand[3] = 0;
        if (inPhase === 0) fired('underWater', rule.source);
      }
      for (let f = 0; f < 4; f++) {
        demand[f] = demand[f]! + returned[f]!; returned[f] = 0;
        stock[f] = stock[f]! + bounced[f]!; bounced[f] = 0;
      }

      // Which order counts.
      let allowed: number = orders.length;
      for (const trait of traits.ordersLimited ?? NONE) if (isOn(trait, tick)) allowed = Math.min(allowed, trait.params.count);
      let chosen = -1;
      for (let i = 0; i < allowed && chosen < 0; i++) if (i !== whatIf.withoutOrder && orderHolds(orders[i]!)) chosen = i;
      if (chosen !== activeOrder) {
        activeOrder = chosen;
        if (chosen >= 0 && keepLog) events.push({ type: 'orderStarted', order: chosen });
      }
      const action: OrderAction | undefined = chosen < 0 ? undefined : orders[chosen]!.then;
      const deliver = action?.do === 'deliver' ? forceIndex(action.force) : -1;
      const allOut = action?.do === 'allOut';
      const keep = action?.do === 'keepStock';

      // The row works.
      const linksOff = anyOn(traits.linksOff, tick);
      const reversed = anyOn(traits.rowReversed, tick);
      let tiring = 1;
      for (const trait of traits.tiring ?? NONE) if (isOn(trait, tick)) tiring *= trait.params.factor;
      let restWorth = 1;
      for (const trait of traits.poorRest ?? NONE) if (isOn(trait, tick)) restWorth *= trait.params.factor;
      let link: LinkId | undefined;
      let linkForce = 0;
      let relayed: LinkId | undefined;
      let relayedForce = 0;
      let restMade = 0;
      for (let f = 0; f < 4; f++) made[f] = 0;
      const partTicks: PartTick[] = [];

      for (let step = 0; step < count; step++) {
        const p = reversed ? count - 1 - step : step;
        const part = parts[p]!;
        if (link === undefined && relayed !== undefined) { link = relayed; linkForce = relayedForce; }
        const received = link;
        const got = linkForce;
        link = undefined; linkForce = 0;

        const state = decide(p, action, deliver, allOut, keep);
        states[p] = state;
        for (let f = 0; f < 4; f++) out[f] = 0;
        let rest = 0;

        if (state !== 'working') {
          upFor[p] = 0;
          idleFor[p] = idleFor[p]! + 1;
          if (state !== 'out') {
            if (!rules.hibernation) {
              let back = gain(TUNING.recovery, STAT.recovery, p) * restWorth;
              if (received === 'calm') back *= 1 + TUNING.links.calm.recovery * got;
              fatigue[p] = Math.max(0, fatigue[p]! - back);
            }
            if (part.id === 'diesel') restedThisPhase = true;
          }
        } else {
          idleFor[p] = 0;
          const up = (upFor[p] = upFor[p]! + 1);
          const tired = whatIf.tireless === p ? 0 : fatigue[p]!;
          let power = 1 - TUNING.fatigueDrag * tired;
          let toll = 1;
          // Stars and orders add up before they multiply, so no pile of them runs away.
          let bonus = 0;
          if (received === 'heat') {
            power *= 1 + TUNING.links.heat.output * got;
            toll *= 1 + TUNING.links.heat.fatigue * got;
          } else if (received === 'oxygen') {
            power *= 1 + TUNING.links.oxygen.output * got;
            toll /= 1 + TUNING.links.oxygen.fatigue * got;
          } else if (received === 'rhythm') toll /= 1 + (1 / TUNING.links.rhythm.fatigue - 1) * got;
          else if (received === 'calm') toll /= 1 + TUNING.links.calm.fatigue * got;

          if (part.id === 'diesel') {
            power *= Math.min(TUNING.diesel.max, TUNING.diesel.start + TUNING.diesel.gain * up);
            for (const rule of rules.noRestStreak ?? NONE) bonus += rule.params.gainPerPhase * Math.min(restlessPhases, rule.params.maxPhases);
          }
          for (const rule of rules.glowingIron ?? NONE) {
            if (rule.part !== p) continue;
            bonus += rule.params.gainPerTick * Math.min(up, rule.params.maxTicks);
            const from = forceIndex(rule.params.drains);
            stock[from] = Math.max(0, stock[from]! - rule.params.drainPerTick);
            if (up === 1) fired('glowingIron', rule.source, p);
          }
          for (const rule of rules.fuel ?? NONE) {
            if (rule.part !== p) continue;
            const from = forceIndex(rule.params.force);
            if (keep || stock[from]! < rule.params.cost) continue;
            stock[from] = stock[from]! - rule.params.cost;
            bonus += rule.params.gain;
            if (up === 1) fired('fuel', rule.source, p);
          }
          for (const rule of rules.tide ?? NONE) {
            if (rule.part !== p) continue;
            const high = tick % (rule.params.ticks * 2) < rule.params.ticks;
            power *= high ? rule.params.high : rule.params.low;
            if (tick % (rule.params.ticks * 2) === 0) fired('tide', rule.source, p);
          }
          for (const rule of rules.intervals ?? NONE) if (rule.part === p) bonus += rule.params.gain;
          for (const rule of rules.dreamCharge ?? NONE) if (rule.part === p) power *= rule.params.burst;
          for (const rule of rules.duoWhileIdle ?? NONE) {
            if (rule.part !== p || states[rule.other] === 'working') continue;
            bonus += rule.params.gain;
            if (up === 1) fired('duoWhileIdle', rule.source, p);
          }
          for (const rule of rules.venomTail ?? NONE) {
            if (part.id !== 'vibora' || up % rule.params.every !== 0) continue;
            power *= rule.params.factor;
            stock[3] = Math.max(0, stock[3]! - rule.params.focusCost);
            fired('venomTail', rule.source, p);
          }
          for (let i = 0; i < thawed.length; i++) {
            const trait = traits.frozenUntil![i]!;
            if (thawed[i]! < trait.params.amount && !part.makes[forceIndex(trait.params.force)]) power *= trait.params.output;
          }
          if (allOut) { bonus += TUNING.allOut.output; toll *= 1 + TUNING.allOut.fatigue; }
          if (deliver >= 0 && part.makes[deliver]) bonus += TUNING.deliver.output;

          for (let f = 0; f < 4; f++) {
            const base = part.output[f]!;
            out[f] = base > 0 ? gain(base, STAT.output, p, f, bonus) * power : 0;
          }
          if (part.rest > 0) rest = part.rest * gainFactor(percentOf(STAT.output, p, 3) + bonus) * power;

          if (received === 'spin') {
            const target = deliver >= 0 ? deliver : neediest(TUNING.links.spin.rate);
            const share = Math.min(0.9, TUNING.links.spin.share * got);
            let turned = 0;
            for (let f = 0; f < 4; f++) if (f !== target) { turned += out[f]! * share; out[f] = out[f]! * (1 - share); }
            out[target] = out[target]! + turned * TUNING.links.spin.rate;
          } else if (received === 'nourishment' && !keep) {
            const from = largest(stock);
            const spent = Math.min(TUNING.links.nourishment.max * got, stock[from]! * TUNING.links.nourishment.share);
            stock[from] = stock[from]! - spent;
            const into = part.id === 'cook' ? neediest(1) : part.main;
            out[into] = out[into]! + spent * TUNING.links.nourishment.rate;
          }
          if (part.id === 'cook' && !keep) {
            const { max, share, rate, ahead } = TUNING.trade;
            let most = 0; let least = 0; let high = -Infinity; let low = Infinity;
            for (let f = 0; f < 4; f++) {
              const spare = stock[f]! + made[f]! - ahead * demand[f]!;
              if (spare > high) { high = spare; most = f; }
              if (spare < low) { low = spare; least = f; }
            }
            if (deliver >= 0) least = deliver;
            if (most !== least) {
              const traded = Math.min(max * power * (1 + bonus), stock[most]! * share);
              stock[most] = stock[most]! - traded;
              out[least] = out[least]! + traded * rate;
              for (const rule of rules.tradeRest ?? NONE) rest += traded * rule.params.share;
            }
          }
          const tiredBy = cost(part.fatigue * tiring * toll, STAT.fatigueGain, p);
          fatigue[p] = whatIf.tireless === p ? 0 : Math.min(1, fatigue[p]! + tiredBy);

          if (!linksOff && whatIf.noLinkFrom !== p) {
            link = part.link;
            linkForce = gain(1, STAT.linkStrength, p);
            for (const rule of rules.relay ?? NONE) {
              if (rule.part !== p) continue;
              relayed = link; relayedForce = linkForce * rule.params.share;
            }
          }
        }
        for (const rule of rules.dreamCharge ?? NONE) {
          if (rule.part === p && state === 'idle' && !linksOff && whatIf.noLinkFrom !== p) {
            link = part.link;
            linkForce = gain(1, STAT.linkStrength, p);
          }
          if (rule.part !== p || idleFor[p] !== rule.params.idleTurns) continue;
          // It goes to everyone at once, not one by one like ordinary Rest.
          const each = rule.params.rest * gainFactor(percentOf(STAT.restGain, -1)) * TUNING.restPower * restWorth / (count - 1);
          for (let q = 0; q < count; q++) if (q !== p) fatigue[q] = Math.max(0, fatigue[q]! - each);
          rest += rule.params.rest;
          idleFor[p] = 0;
          fired('dreamCharge', rule.source, p);
        }
        for (let f = 0; f < 4; f++) made[f] = made[f]! + out[f]!;
        restMade += state === 'working' ? rest : 0;
        if (keepLog) {
          partTicks.push({
            part: part.id, state, made: toVec(out), rest, fatigue: fatigue[p]!,
            ...(received && state === 'working' ? { received } : {}),
          });
        }
      }
      for (let i = 0; i < thawed.length; i++) {
        const trait = traits.frozenUntil![i]!;
        const before = thawed[i]!;
        thawed[i] = before + made[forceIndex(trait.params.force)]!;
        if (keepLog && before < trait.params.amount && thawed[i]! >= trait.params.amount) events.push({ type: 'traitEnded', trait: 'frozenUntil' });
      }

      // Rest goes to whoever is most tired.
      restPool += restMade * gainFactor(percentOf(STAT.restGain, -1)) + flatOf(STAT.restGain, -1);
      if (rules.turningPoint) {
        for (const rule of rules.turningPoint) restPool *= rule.params.factor;
        if (restPool >= TUNING.restPerTick) {
          const p = largest(fatigue);
          fatigue[p] = Math.max(0, fatigue[p]! - restPool * TUNING.restPower * restWorth);
          restPool = 0;
          fired('turningPoint', rules.turningPoint[0]!.source, p);
        }
      } else if (restPool > 0) {
        const p = largest(fatigue);
        const used = Math.min(restPool, TUNING.restPerTick, fatigue[p]! / TUNING.restPower);
        fatigue[p] = Math.max(0, fatigue[p]! - used * TUNING.restPower * restWorth);
        restPool = Math.min(restPool - used, 12);
      }

      // Stock pays what is asked.
      if (rules.anvil && lastPhase && !struck) {
        struck = true;
        fired('anvil', rules.anvil[0]!.source);
      }
      for (let f = 0; f < 4; f++) {
        const have = stock[f]! + made[f]!;
        const paid = Math.min(have, demand[f]!);
        stock[f] = have - paid;
        short[f] = demand[f]! - paid;
      }
      for (const rule of rules.anvil ?? NONE) {
        const from = parts[rule.part]!.main;
        if (lastPhase) {
          for (let f = 0; f < 4; f++) {
            const paid = Math.min(kept, short[f]!);
            kept -= paid;
            short[f] = short[f]! - paid;
          }
        } else if (states[rule.part] === 'working') {
          const spare = Math.max(0, Math.min(made[from]!, stock[from]! - cap[from]! * TUNING.fullEnough));
          stock[from] = stock[from]! - spare;
          kept += spare * rule.params.share;
        }
      }
      for (const rule of rules.standIn ?? NONE) {
        const from = forceIndex(rule.params.from);
        const to = forceIndex(rule.params.short);
        const paid = Math.min(stock[from]!, short[to]!);
        if (paid <= 0) continue;
        stock[from] = stock[from]! - paid;
        short[to] = short[to]! - paid;
        fired('standIn', rule.source);
      }
      for (const rule of rules.leftovers ?? NONE) {
        const worth = 1 - rule.params.loss;
        let used = false;
        for (let f = 0; f < 4; f++) {
          if (short[f]! <= 0.01) continue;
          const from = largest(stock);
          const paid = Math.min(stock[from]! * worth, short[f]!);
          if (paid <= 0) continue;
          stock[from] = stock[from]! - paid / worth;
          short[f] = short[f]! - paid;
          used = true;
        }
        if (used) fired('leftovers', rule.source);
      }

      // What is still missing costs Reserve.
      const missing = short[0]! + short[1]! + short[2]! + short[3]!;
      if (missing > 0.01) {
        shortages++;
        let forgivenBy: EffectSource | undefined;
        if (forgivenLeft > 0) { forgivenLeft--; forgivenBy = rules.callus![0]!.source; }
        for (const rule of rules.offTheFence ?? NONE) if (!forgivenBy && shortages % rule.params.every === 0) forgivenBy = rule.source;
        if (forgivenBy) forgiven(forgivenBy);
        else {
          let price = 0;
          for (let f = 0; f < 4; f++) if (short[f]! > 0) price += cost(TUNING.shortageCost, STAT.shortageCost, -1, f) * short[f]!;
          for (const trait of traits.shortageHurts ?? NONE) if (isOn(trait, tick)) price *= trait.params.factor;
          for (const trait of traits.shortageBuilds ?? NONE) if (isOn(trait, tick)) price *= 1 + trait.params.growth * costlyShortages;
          costlyShortages++;
          reserve -= price;
        }
      }
      if (rules.hibernation && !slept && reserve > 0 && reserve < reserveMax * rules.hibernation[0]!.params.below) {
        slept = true;
        for (let p = 0; p < count; p++) fatigue[p] = 0;
        for (const rule of rules.hibernation) {
          reserve = Math.min(reserveMax, reserve + reserveMax * rule.params.reserveBack);
          fired('hibernation', rule.source);
        }
      }
      for (let i = 0; i < windUsed.length; i++) {
        const rule = rules.secondWind![i]!;
        if (windUsed[i] || reserve <= 0 || reserve >= reserveMax * rule.params.below) continue;
        windUsed[i] = true;
        stock[2] = stock[2]! + rule.params.breath;
        fired('secondWind', rule.source);
      }

      // Two regions together: what one part has more than enough of goes to the other.
      for (const rule of rules.duoOverflow ?? NONE) {
        const from = parts[rule.part]!;
        const to = parts[rule.other]!;
        let spare = 0;
        for (let f = 0; f < 4; f++) {
          if (from.id !== 'cook' && f !== from.main) continue;
          const taken = Math.max(0, stock[f]! - cap[f]! * TUNING.fullEnough) * rule.params.share;
          stock[f] = stock[f]! - taken;
          spare += taken;
        }
        if (spare <= 0.01) continue;
        if (to.rest > 0) restPool += spare;
        else {
          const target = to.id === 'cook' ? neediest(1) : to.main;
          bounced[target] = bounced[target]! + spare;
        }
        fired('duoOverflow', rule.source, rule.part);
      }

      // What does not fit is lost, unless somebody has a use for it.
      let lostTotal = 0;
      for (let f = 0; f < 4; f++) {
        const tooMuch = Math.max(0, stock[f]! - cap[f]!);
        over[f] = tooMuch;
        lostTotal += tooMuch;
        stock[f] = stock[f]! - tooMuch;
      }
      if (lostTotal > 0.01) {
        // Everyone who has a use for it takes from what the one before left, so nothing is made twice.
        for (const rule of rules.pantry ?? NONE) for (let f = 0; f < 4; f++) {
          const taken = Math.min(cap[f]! - shelf[f]!, over[f]! * rule.params.share);
          shelf[f] = shelf[f]! + taken;
          over[f] = over[f]! - taken;
        }
        for (const rule of rules.rebound ?? NONE) {
          let spare = 0;
          for (let f = 0; f < 4; f++) {
            const taken = over[f]! * rule.params.share;
            over[f] = over[f]! - taken;
            spare += taken;
          }
          const target = forceIndex(rule.params.as);
          bounced[target] = bounced[target]! + spare;
          fired('rebound', rule.source);
        }
        const lost = over[0]! + over[1]! + over[2]! + over[3]!;
        for (const trait of traits.returnsOverflow ?? NONE) {
          if (!isOn(trait, tick)) continue;
          const target = largest(demand);
          returned[target] = returned[target]! + Math.min(trait.params.max, lost * trait.params.share);
          if (keepLog) events.push({ type: 'traitFired', trait: 'returnsOverflow' });
        }
      }
      for (const trait of traits.stockLeaks ?? NONE) {
        if (isOn(trait, tick)) for (let f = 0; f < 4; f++) stock[f] = stock[f]! * (1 - trait.params.share);
      }

      if (keepLog) {
        ticks.push({
          tick, phase: phaseIndex, demand: toVec(demand), parts: partTicks, stock: toVec(stock), shortage: toVec(short),
          overflow: toVec(over), reserve: Math.max(0, reserve) / realReserve, events,
        });
      }
      if (reserve <= 0) return finish({ won: false, reached: tick / totalTicks, reserveLeft: 0, lastPhase: phaseIndex });
    }

    // Between phases.
    restlessPhases = restedThisPhase ? 0 : restlessPhases + 1;
    if (lastPhase) break;
    let recover: number = TUNING.phaseRecovery;
    let stays: number = TUNING.phaseStockKept;
    for (const rule of rules.longBreak ?? NONE) {
      recover = Math.max(recover, rule.params.recover);
      stays = Math.min(stays, rule.params.stockKept);
      fired('longBreak', rule.source);
    }
    if (anyOn(traits.fatigueStays, tick)) recover = rules.longBreak ? Math.max(0, recover - TUNING.phaseRecovery) : 0;
    for (let p = 0; p < count; p++) fatigue[p] = fatigue[p]! * (1 - recover);
    for (let f = 0; f < 4; f++) stock[f] = stock[f]! * stays;
  }
  return finish({ won: true, reached: 1, reserveLeft: reserve / realReserve, lastPhase: phases.length - 1 });

  function finish(result: AttemptResult): AttemptLog | AttemptResult {
    return keepLog ? { result, stockCap: firstCap, ticks } : result;
  }

  /** The force that will run out first. */
  function neediest(ahead: number): number {
    let best = 0;
    let worst = -Infinity;
    for (let f = 0; f < 4; f++) {
      const need = demand[f]! * ahead - stock[f]! - made[f]!;
      if (demand[f]! > 0 && need > worst) { worst = need; best = f; }
    }
    return worst === -Infinity ? c.wants[phaseIndex]! : best;
  }

  function orderHolds({ when }: Order): boolean {
    switch (when.if) {
      case 'reserveBelow': return reserve < reserveMax * when.share;
      case 'partTired': return when.part === undefined
        ? maxOf(fatigue) >= TUNING.tired
        : parts.some((part, p) => part.id === when.part && fatigue[p]! >= TUNING.tired);
      case 'firstPhase': return phaseIndex === 0;
      case 'lastPhase': return phaseIndex === phases.length - 1;
      case 'phaseWants': return c.wants[phaseIndex] === forceIndex(when.force);
      case 'stockFull': {
        const f = forceIndex(when.force);
        return stock[f]! >= cap[f]! * TUNING.stockFull;
      }
    }
  }

  function decide(p: number, action: OrderAction | undefined, deliver: number, allOut: boolean, keep: boolean): PartState {
    const part = parts[p]!;
    if (part.out) return 'out';
    if (action?.do === 'rest' && action.part === part.id) return 'ordered';
    for (const rule of rules.intervals ?? NONE) {
      if (rule.part === p && tick % (rule.params.work + rule.params.rest) >= rule.params.work) return 'idle';
    }
    for (const rule of rules.dreamCharge ?? NONE) {
      if (rule.part === p && tick % (rule.params.idleTurns + 1) < rule.params.idleTurns) return 'idle';
    }
    if (allOut) return 'working';
    const tired = fatigue[p]!;
    if (!rules.hibernation) {
      const saving = action?.do === 'save';
      const stop = saving ? TUNING.saveFrom : TUNING.exhausted;
      const go = saving ? TUNING.saveUntil : TUNING.freshEnough;
      if (recovering[p] ? tired > go : tired >= stop) {
        recovering[p] = true;
        return saving && tired < TUNING.exhausted ? 'ordered' : EXHAUSTED;
      }
      recovering[p] = false;
    }
    if (part.rest > 0 && maxOf(fatigue) > TUNING.sleeperIdle) return 'working';
    if (deliver >= 0 && part.makes[deliver]) return 'working';
    for (const rule of rules.anvil ?? NONE) if (rule.part === p) return 'working';
    const enough = deliver >= 0 ? TUNING.deliver.others : keep ? 1 : TUNING.fullEnough;
    for (let f = 0; f < 4; f++) if (part.makes[f] && stock[f]! < cap[f]! * enough) return 'working';
    return 'idle';
  }
}

const maxOf = (values: readonly number[]): number => values[largest(values)]!;
const toVec = (values: readonly number[]): ForceVec => [values[0]!, values[1]!, values[2]!, values[3]!];
const isOn = (trait: ActiveTrait<TraitId>, tick: number): boolean => tick >= trait.from && tick < trait.until;
const anyOn = (list: readonly ActiveTrait<TraitId>[] | undefined, tick: number): boolean =>
  list !== undefined && list.some((trait) => isOn(trait, tick));

function noteTraits(
  traits: Compiled['traits'], tick: number, wasOn: Map<TraitId, boolean>, events: AttemptEvent[],
): void {
  for (const [name, list] of Object.entries(traits)) {
    const trait = name as TraitId;
    const now = anyOn(list as ActiveTrait<TraitId>[], tick);
    const before = wasOn.get(trait) ?? false;
    if (now && !before) events.push({ type: 'traitFired', trait });
    if (!now && before) events.push({ type: 'traitEnded', trait });
    wasOn.set(trait, now);
  }
}
