/** The fight itself, a tenth of a second at a time. No chance, no clock, only plain arithmetic. */
import type {
  AbilityDef, AbilityEffect, AilmentId, Amount, AttackDef, AttackHit, BossStep, ComingAttack, Command, DamageType, DefenceLayer,
  Effect, Fight, FightEvent, FightInput, FightResult, FightRuleId, FightRuleParams, FightState, FoeDef, FoeState, NotNow, PlayerStep,
  Slot, SlotState, StatId, StatusId, TimedCommand, TriggerMoment, WhichElement,
} from '../contracts/fight/index.ts';
import { LONGEST_FIGHT, SHORTEST_WARNING, TICKS_PER_SECOND, TICKS_PER_TURN, TRIGGER_WAIT } from '../contracts/fight/index.ts';
import { bursts } from './data/abilities.ts';
import { elements, links } from './data/elements.ts';
import { reactions, statuses } from './data/statuses.ts';
import { TUNING } from './data/tuning.ts';
import { createNumbers, type About } from './numbers.ts';

/** Changes that only exist to find out what a fight depended on. */
export interface WhatIf {
  /** This attack does nothing. */
  withoutAttack?: string;
  /** No attack goes past this layer. */
  layerHolds?: DefenceLayer;
  /** Foes do not resist this type. */
  unresisted?: DamageType;
  endlessBreath?: boolean;
  /** This place never gets tired. */
  tireless?: number;
}

type Place = 0 | 1 | 2 | 3;
interface OnFoe { stacks: number; left: number; perSecond: number; pending: number }
interface Opponent {
  def: FoeDef; hp: number; maxHp: number; balance: number; brokenFor: number;
  openFor: number; openBonus: number; readyFor: number; stored: number;
  /** Armor from an attack of his own, and armor that grew. */
  extraArmor: number; extraFor: number; grown: number;
  statuses: Map<StatusId, OnFoe>; built: Map<StatusId, number>; fellAt: number;
  has(status: StatusId): boolean;
}
/** Whoever works through a script: the boss as a whole, or one foe with attacks of his own. */
interface Actor {
  foe?: Opponent; at: number; pause: number;
  winding?: { def: AttackDef; left: number; lock?: number };
}
interface Landing { def: AttackDef; hit: AttackHit; left: number; foe: Opponent; last: boolean; cast: { landed: boolean } }
interface Holder { ability: AbilityDef; place: Place; which: 0 | 1; charges: number; most: number; wait: number; locked: number; out: boolean }
interface Lit { place: Place; from: Place; share: number; skipped: boolean }

const ELEMENT = new Map(elements.map((one) => [one.id, one]));
const LINK = new Map(links.map((one) => [one.id, one.gives]));
const STATUS = new Map(statuses.map((one) => [one.id, one]));
const STATUS_OF = new Map(statuses.map((one) => [one.type, one]));
const BURST = new Map(bursts.map((one) => [one.id, one]));
/** Damage over time per status, in a fixed order. */
const REPORT_EVERY = 10;

export interface OpenFight extends Fight {
  /** A stat as it is now, for the sheet. */
  stat(id: StatId): number;
}

export function createFight({ loadout, opponent }: FightInput, whatIf: WhatIf = {}): OpenFight {
  const row = loadout.row;
  const count = row.length;
  const fatigue = row.map(() => 0);
  let tick = 0;
  let events: FightEvent[] = [];
  const commands: TimedCommand[] = [];
  let result: FightResult | undefined;

  let hp = 1; let shield = 0; let delayed = 0; let breath = 0; let focus = 0; let focusGathered = 0;
  let critMeter = 0; let evasionMeter = 0;
  let dodges = 0; let dodgeWait = 0; let evadeFor = 0;
  let guardFor = 0; let guardShare = 0; let riposte: readonly PlayerStep[] | undefined; let guardAbout: { strength: number; about: About } | undefined;
  let busyFor = 0; let casting: { left: number; run(): void } | undefined;
  let basic = 0; let unhurt = 0; let borrowed = 0; let standFor = 0; let stood = false;
  let chainSteps = 0; let lit: Lit[] = []; let litFor = 0; let skips = 0; let burst = 0;
  /** What an element passes on past its neighbour. */
  let farther: { place: Place; from: Place; share: number }[] = [];
  let waiting: { command: Command; left: number } | undefined;
  let lastUsed = -1; let inTrigger = false;
  let phase = 0; let target = 0;
  const ailments = new Map<AilmentId, number>();
  const buffs = new Map<string, { effects: readonly Effect[]; left: number; stacks: number; ticks: number }>();
  let landings: Landing[] = [];

  const numbers = createNumbers(loadout.effects, {
    row, fatigue,
    hpShare: () => hp / maxHp(), breathShare: () => breath / stat('maxBreath'),
    get shield() { return shield; }, get focus() { return focus; }, get chainSteps() { return chainSteps; }, get unhurt() { return unhurt; },
  });
  const { rule } = numbers;
  const stat = (id: StatId, about?: About): number => numbers.stat(id, about);
  const onlyShield = rule('onlyShield')[0]?.params;
  const noShield = rule('noShield')[0]?.params;
  const onePool = rule('onePool').length > 0;
  const maxHp = (): number => (onlyShield ? 1 : stat('maxHp'));
  const maxShield = (): number => (noShield ? 0 : stat('maxShield') + (onlyShield ? stat('maxHp') * onlyShield.share : 0));
  const regen = (): number => stat('regen') + (noShield ? stat('maxShield') * noShield.share : 0);

  // ---- The opponent

  function* bossRules<R extends FightRuleId>(id: R): Generator<FightRuleParams[R]> {
    for (const one of opponent.rules) if (one.rule === id && tick >= (one.after ?? 0) * TICKS_PER_SECOND) yield one.params as FightRuleParams[R];
    for (const one of opponent.phases[phase]?.rules ?? []) if (one.rule === id && tick >= (one.after ?? 0) * TICKS_PER_SECOND) yield one.params as FightRuleParams[R];
  }
  const hasRule = (id: FightRuleId): boolean => !bossRules(id).next().done;
  function factorOf(id: 'tiring' | 'breathRegen' | 'healing' | 'damageDone' | 'bossDamage' | 'bossHp' | 'bossSpeed' | 'timeLimit'): number {
    let factor = 1;
    for (const params of bossRules(id)) factor *= params.factor;
    return factor;
  }

  const foes: Opponent[] = opponent.foes.map((def) => {
    const life = def.hp * factorOf('bossHp');
    const on = new Map<StatusId, OnFoe>();
    return {
      def, hp: life, maxHp: life, balance: def.balance, brokenFor: 0, openFor: 0, openBonus: 0, readyFor: 0, stored: 0,
      extraArmor: 0, extraFor: 0, grown: 0, statuses: on, built: new Map(), fellAt: 0, has: (status) => on.has(status),
    };
  });
  const allLife = foes.reduce((sum, foe) => sum + foe.maxHp, 0);
  const lifeLeft = (): number => foes.reduce((sum, foe) => sum + Math.max(0, foe.hp), 0);
  const alive = (): Opponent[] => foes.filter((foe) => foe.hp > 0);
  const attackById = new Map(opponent.attacks.map((attack) => [attack.id, attack]));
  const actors: Actor[] = [
    { at: 0, pause: TUNING.firstPause },
    ...foes.filter((foe) => foe.def.script?.length).map((foe, i): Actor => ({ foe, at: 0, pause: TUNING.firstPause * (i + 2) })),
  ];
  const doer = (actor: Actor): Opponent => actor.foe ?? (foes[target]!.hp > 0 ? foes[target]! : alive()[0] ?? foes[0]!);
  const scriptOf = (actor: Actor): readonly string[] => actor.foe?.def.script ?? opponent.phases[phase]!.script;
  const timeLimit = Math.min(LONGEST_FIGHT, Math.floor(opponent.timeLimit * factorOf('timeLimit')));

  function speed(): number {
    let faster = factorOf('bossSpeed');
    const fallen = foes.length - alive().length;
    if (fallen > 0) for (const anger of bossRules('fallenAnger')) faster *= 1 + anger.speed * fallen;
    return faster;
  }
  function windupOf(def: AttackDef, foe: Opponent): number {
    const slower = 1 + (foe.statuses.get('soaked')?.stacks ?? 0) * (STATUS.get('soaked')!.perStack.slows ?? 0);
    const ticks = Math.floor(def.windup * slower / speed() + 0.5);
    return Math.max(def.weight === 'minor' ? 1 : SHORTEST_WARNING, ticks);
  }
  const lastHit = (def: AttackDef): number => def.hits.reduce((last, one) => Math.max(last, one.at), 0);
  /** From the end of the windup to the start of the next attack. */
  const restAfter = (def: AttackDef): number =>
    lastHit(def) + Math.max(Math.floor((def.recovery + (opponent.phases[phase]!.between)) / speed() + 0.5), def.opening?.ticks ?? 0);
  const hidden = (): boolean => {
    for (const { amount } of bossRules('hiddenUntilFocus')) if (focusGathered < amount) return true;
    return false;
  };

  // ---- The player

  const holders: Holder[] = loadout.abilities.flatMap((pair, place) => pair.map((ability, which): Holder => {
    const charges = (ability.charges ?? 1) + numbers.changes({ ability, place }).reduce((sum, one) => sum + (one.extraCharges ?? 0), 0);
    return { ability, place: place as Place, which: which as 0 | 1, charges, most: charges, wait: 0, locked: 0, out: false };
  }));
  const slotOf = (holder: Holder): Slot => ({ place: holder.place, which: holder.which });
  const burstAbility = BURST.get(ELEMENT.get(row[count - 1]!)!.burst)!;
  const burstStep = (): number => { const own = rule('burstCharge')[0]; return own ? 1 / own.params.chains : TUNING.chain.burst; };

  hp = maxHp(); breath = stat('maxBreath'); dodges = stat('dodgeCharges');
  for (const { share } of bossRules('startHp')) hp *= share;
  shield = maxShield(); focus = Math.min(stat('maxFocus'), stat('startFocus'));

  function gainFocus(amount: number): void {
    const gained = amount * stat('focusGain') * (suffers('doubt') ? TUNING.ailments.doubt.focus : 1);
    focusGathered += gained;
    if (onePool) breath = Math.min(stat('maxBreath'), breath + gained);
    else focus = Math.min(stat('maxFocus'), focus + gained);
  }
  function giveShield(amount: number): void {
    if (noShield) { heal(amount); return; }
    shield = Math.max(shield, Math.min(Math.max(maxShield(), TUNING.shieldRoom), shield + amount));
  }
  function heal(amount: number, scaled = true): void {
    const real = amount * (scaled ? stat('healPower') : 1) * factorOf('healing') * (suffers('scorched') ? TUNING.ailments.scorched.healing : 1);
    if (onlyShield) { shield = Math.min(maxShield(), shield + real); return; }
    const before = hp;
    hp = Math.min(maxHp(), hp + real);
    if (hp - before >= 1) events.push({ type: 'healed', hp: hp - before });
  }
  function suffers(ailment: AilmentId): boolean {
    if ((ailments.get(ailment) ?? 0) > 0) return true;
    for (const weather of bossRules('weather')) if (weather.ailment === ailment) return true;
    return false;
  }
  /** Life goes down, whatever the cause. */
  function loseLife(amount: number): void {
    const before = hp / maxHp();
    hp -= amount;
    if (hp <= 0 && rule('lastStand').length > 0 && (!stood || standFor > 0)) {
      if (!stood) { stood = true; standFor = rule('lastStand')[0]!.params.ticks; events.push({ type: 'triggered', source: rule('lastStand')[0]!.source }); }
      hp = 1;
    }
    const after = hp / maxHp();
    fire('hpBelow', (moment) => before >= moment.share && after < moment.share);
  }
  function placesOf(which: WhichElement, own: number): number[] {
    switch (which) {
      case 'self': return own < 0 ? [] : [own];
      case 'next': return own < 0 ? [] : [(own + 1) % count];
      case 'previous': return own < 0 ? [] : [(own + count - 1) % count];
      case 'all': return row.map((_, i) => i);
      case 'mostTired': return [fatigue.reduce((most, value, i) => (value > fatigue[most]! ? i : most), 0)];
      default: return row.includes(which) ? [row.indexOf(which)] : [];
    }
  }
  const amountOf = (amount: Amount, about: About): number =>
    (amount.base ?? 0) + (amount.power ?? 0) * stat('power', about) + (amount.abilityPower ?? 0) * stat('abilityPower', about)
    + (amount.ofMaxHp ? amount.ofMaxHp * stat('maxHp', about) : 0) + (amount.ofMaxShield ? amount.ofMaxShield * maxShield() : 0)
    + (amount.ofArmor ? amount.ofArmor * stat('armor', about) : 0);

  // ---- Triggers. Their steps never set off others.

  function fire<M extends TriggerMoment['on']>(on: M, fits?: (moment: Extract<TriggerMoment, { on: M }>) => boolean, about: About = {}): void {
    if (inTrigger) return;
    for (const trigger of numbers.triggers) {
      const { effect } = trigger;
      if (effect.moment.on !== on || (fits && !fits(effect.moment as Extract<TriggerMoment, { on: M }>))) continue;
      if (!numbers.holds(effect.when, about)) continue;
      if (++trigger.seen % (effect.every ?? 1) !== 0 || tick < trigger.readyAt) continue;
      if (effect.timesPerFight !== undefined && trigger.done >= effect.timesPerFight) continue;
      trigger.done++;
      trigger.readyAt = tick + (effect.wait ?? TRIGGER_WAIT);
      events.push({ type: 'triggered', source: trigger.source });
      inTrigger = true;
      run(effect.steps, 1, { ...(about.place === undefined ? {} : { place: about.place }) }, 'trigger');
      inTrigger = false;
    }
  }

  // ---- What the player does to a foe

  function strike(foe: Opponent, type: DamageType, raw: number, how: { breaks: number; builds: number; about: About; cause: string }): void {
    if (foe.hp <= 0) return;
    const about: About = { ...how.about, type, foe };
    let damage = raw * (1 + stat(`damage:${type}`, about)) * factorOf('damageDone');
    let crit = false;
    if (critMeter >= 1) {
      crit = true;
      critMeter = Math.min(1, critMeter - 1 + rule('critKeeps').reduce((sum, one) => sum + one.params.share, 0));
      damage *= 1 + stat('critDamage', about);
    }
    critMeter = Math.min(1, critMeter + stat('critChance', about));
    if (borrowed > 0) { damage += borrowed; borrowed = 0; }
    const built = damage;
    const soft = Math.max(0, 1 - (foe.statuses.get('cracked')?.stacks ?? 0) * (STATUS.get('cracked')!.perStack.softens ?? 0));
    if (type === 'impact') {
      const armor = (foe.def.armor + foe.extraArmor + foe.grown) * soft * (1 - stat('armorPierce', about));
      damage *= 1 - armor / (armor + TUNING.foeArmor);
    }
    const resist = whatIf.unresisted === type ? Math.min(0, foe.def.resist[type] ?? 0) : foe.def.resist[type] ?? 0;
    damage *= 1 - (resist > 0 ? resist * soft * (1 - stat('resistPierce', about)) : resist);
    if (foe.brokenFor > 0) damage *= 1 + TUNING.brokenBonus;
    if (foe.openFor > 0) damage *= 1 + foe.openBonus;
    if (hidden()) damage = 0;
    foe.hp -= damage;
    events.push({
      type: 'damage', to: foe.def.id, amount: damage, damage: type, crit, ability: how.cause,
      resisted: resist >= 0.25 ? 'strong' : resist < 0 ? 'weak' : 'normal',
    });
    const life = stat('lifesteal', about);
    if (life > 0) heal(damage * life, false);
    if (foe.readyFor > 0 && how.cause !== 'basic') for (const { share } of bossRules('returnsWhileReady')) foe.stored += damage * share;
    for (const { above, share } of bossRules('returnsBigHits')) if (damage > foe.maxHp * above) foe.stored += damage * share;
    if (foe.hp > 0) {
      if (foe.brokenFor <= 0) {
        foe.balance -= how.breaks * stat('breakPower', about);
        if (foe.balance <= 0) unbalance(foe);
      }
      if (how.builds > 0 && damage > 0) buildUp(foe, STATUS_OF.get(type)!.id, built * how.builds, about);
    }
    if (crit) { gainFocus(TUNING.critFocus); fire('crit', undefined, about); }
    fire('hit', (moment) => !moment.filter || numbers.fits(moment.filter, about), about);
  }
  function unbalance(foe: Opponent): void {
    foe.brokenFor = foe.def.brokenFor;
    foe.balance = foe.def.balance;
    foe.readyFor = 0;
    for (const actor of actors) if (doer(actor) === foe) { delete actor.winding; actor.pause = Math.max(actor.pause, foe.def.brokenFor); }
    events.push({ type: 'broken', foe: foe.def.id });
    fire('foeBroken', undefined, { foe });
  }
  function buildUp(foe: Opponent, id: StatusId, amount: number, about: About): void {
    const def = STATUS.get(id)!;
    const need = def.threshold * (foe.def.statusNeeds?.[id] ?? 1) * (1 + Math.max(0, foe.def.resist[def.type] ?? 0));
    if (foe.def.statusNeeds?.[id] === 0) return;
    const sum = (foe.built.get(id) ?? 0) + amount * stat('statusPower', about);
    if (sum < need) { foe.built.set(id, sum); return; }
    // At most one stack at a time, so one huge hit is not everything.
    foe.built.set(id, 0);
    const old = foe.statuses.get(id);
    const most = def.maxStacks + rule('statusStacks').reduce((extra, one) => extra + (one.params.status === id ? one.params.extra : 0), 0);
    const stacks = Math.min(most, (old?.stacks ?? 0) + 1);
    foe.statuses.set(id, {
      stacks, left: def.ticks * stat('statusDuration', about), pending: old?.pending ?? 0,
      perSecond: (def.perStack.damage ?? 0) * (stat('power', about) + stat('abilityPower', about)) / 2 * (1 + stat(`damage:${def.type}`, about)),
    });
    if (id === 'cracked') foe.grown = 0;
    events.push({ type: 'status', status: id, foe: foe.def.id, stacks });
    fire('statusStarted', (moment) => !moment.status || moment.status === id, { foe });
    react(foe, id);
  }
  function react(foe: Opponent, id: StatusId): void {
    for (const reaction of reactions) {
      if (!reaction.of.includes(id)) continue;
      const other = reaction.of[0] === id ? reaction.of[1] : reaction.of[0];
      if (!foe.has(id) || !foe.has(other)) continue;
      const strength = 1 + (foe.statuses.get('seasoned')?.stacks ?? 0) * (STATUS.get('seasoned')!.perStack.enriches ?? 0);
      const keeps = rule('reactionKeeps')[0]?.params.share ?? 0;
      for (const used of [id, other]) {
        settle(foe, used);
        if (keeps > 0) foe.statuses.get(used)!.left *= keeps; else foe.statuses.delete(used);
      }
      events.push({ type: 'reaction', reaction: reaction.id, foe: foe.def.id });
      run(reaction.steps, strength, { foe }, 'reaction');
      fire('reaction', undefined, { foe });
      return;
    }
  }
  /** Damage over time is shown once a second; this shows what is left of it. */
  function settle(foe: Opponent, id: StatusId): void {
    const on = foe.statuses.get(id)!;
    if (on.pending <= 0) return;
    const { type } = STATUS.get(id)!;
    const resist = foe.def.resist[type] ?? 0;
    events.push({
      type: 'damage', to: foe.def.id, amount: on.pending, damage: type, crit: false, ability: 'status',
      resisted: resist >= 0.25 ? 'strong' : resist < 0 ? 'weak' : 'normal',
    });
    on.pending = 0;
  }

  function run(steps: readonly PlayerStep[], strength: number, about: About, cause: string, becomes?: DamageType): void {
    const place = about.place ?? -1;
    const aimed = (about.foe as Opponent | undefined) ?? foes[target]!;
    const quiet = cause === 'reaction' || cause === 'trigger';
    for (const step of steps) switch (step.do) {
      case 'damage': {
        const type = becomes ?? step.type;
        const each = amountOf(step.amount, { ...about, type }) * strength;
        const all = step.to === 'all' ? alive() : [aimed];
        for (const foe of all) for (let i = 0; i < (step.hits ?? 1); i++) {
          const bonus = step.perStatus ? 1 + (foe.statuses.get(step.perStatus.status)?.stacks ?? 0) * step.perStatus.bonus : 1;
          const waited = foe.openFor > 0 || foe.brokenFor > 0 ? 1 + (step.whenOpen ?? 0) : 1;
          strike(foe, type, each * bonus * waited * (all.length > 1 ? TUNING.spread : 1), {
            breaks: (step.breaks ?? 1) * TUNING.breaks, builds: quiet ? 0 : step.builds ?? 1, about, cause,
          });
        }
        break;
      }
      case 'status': for (const foe of step.to === 'all' ? alive() : [aimed]) if (foe.hp > 0) buildUp(foe, step.status, step.buildUp * strength, { ...about, foe }); break;
      case 'burstStatus':
        for (const id of [...aimed.statuses.keys()]) {
          if (step.status !== 'any' && step.status !== id) continue;
          const on = aimed.statuses.get(id)!;
          if (on.perSecond <= 0) continue;
          settle(aimed, id);
          aimed.statuses.delete(id);
          strike(aimed, STATUS.get(id)!.type, on.perSecond * on.stacks * on.left / TICKS_PER_SECOND * step.factor, { breaks: 0, builds: 0, about, cause });
        }
        break;
      case 'evade': evadeFor = Math.max(evadeFor, step.ticks + rule('allByHand').reduce((sum, one) => sum + one.params.extraTicks, 0)); break;
      case 'guard':
        guardFor = step.ticks; guardShare = Math.min(TUNING.guardMost, step.share + stat('guardPower', about)); riposte = step.riposte; guardAbout = { strength, about };
        break;
      case 'interrupt':
        for (const actor of actors) {
          const needed = actor.winding?.def.answers.interrupt;
          if (needed === undefined || needed > step.strength || doer(actor) !== aimed) continue;
          events.push({ type: 'answered', attack: actor.winding!.def.id, how: 'interrupted' });
          delete actor.winding; actor.pause = TUNING.interruptedPause;
          gainFocus(TUNING.interruptFocus);
          fire('interrupted');
        }
        break;
      case 'heal': heal(amountOf(step.amount, about) * strength); break;
      case 'shield': giveShield(amountOf(step.amount, about) * strength); break;
      case 'clearDelayed': { const cleared = delayed * step.share; delayed -= cleared; if (step.heals) heal(cleared * step.heals); break; }
      case 'cureAilment': if (step.ailment === 'any') ailments.clear(); else ailments.delete(step.ailment); break;
      case 'gain': if (step.resource === 'focus') gainFocus(step.amount); else breath = Math.min(stat('maxBreath'), breath + step.amount); break;
      case 'rest': for (const i of placesOf(step.element, place)) fatigue[i] = Math.max(0, fatigue[i]! - step.share); break;
      case 'speedUp': { const which = placesOf(step.element, place); for (const holder of holders) if (which.includes(holder.place)) holder.wait -= step.ticks; break; }
      case 'buff': {
        const old = buffs.get(step.id);
        buffs.set(step.id, { effects: step.effects, left: step.ticks, ticks: step.ticks, stacks: Math.min(step.stacks ?? 1, (old?.stacks ?? 0) + 1) });
        numbers.setBuffs([...buffs.values()]);
        break;
      }
    }
  }

  // ---- Using abilities

  /** What the elements before it pass on to this place now. */
  function linksFor(place: Place): { gives: AbilityEffect; share: number }[] {
    if (hasRule('linksOff')) return [];
    const from = [...lit.filter((one) => one.place === place && litFor > 0), ...farther.filter((one) => one.place === place)];
    return from.map((one) => ({ gives: LINK.get(ELEMENT.get(row[one.from]!)!.link)!, share: one.share * stat('linkPower', { place: one.from }) }));
  }
  function plan(holder: Holder) {
    const { ability, place } = holder;
    const about: About = { ability, place, foe: foes[target]! };
    const own = numbers.changes(about);
    const passed = linksFor(place);
    const sum = (key: 'cost' | 'cooldown' | 'strength' | 'fatigue'): number =>
      own.reduce((total, one) => total + (one[key] ?? 0), 0) + passed.reduce((total, one) => total + (one.gives[key] ?? 0) * one.share, 0);
    const price = Math.max(0, 1 + sum('cost'));
    const breathCost = (ability.cost.breath ?? 0) * price * (suffers('heavy') ? TUNING.ailments.heavy.breath : 1);
    const focusCost = (ability.cost.focus ?? 0) * Math.max(0, 1 + own.reduce((total, one) => total + (one.cost ?? 0), 0));
    return { about, own, passed, sum, breath: onePool ? breathCost + focusCost : breathCost, focus: onePool ? 0 : focusCost };
  }
  function notNow(holder: Holder, price = plan(holder)): NotNow | undefined {
    if (holder.out) return 'out';
    if (holder.locked > 0) return 'locked';
    if (holder.charges < 1) return 'cooldown';
    if (focus < price.focus) return 'focus';
    if (breath < price.breath && !price.own.some((one) => one.paysWithHp)) return 'breath';
    return undefined;
  }
  function stepChain(place: Place): boolean {
    const found = litFor > 0 ? lit.find((one) => one.place === place) : undefined;
    if (found?.skipped) skips--;
    if (!found) skips = rule('chainSkips').reduce((sum, one) => sum + one.params.times, 0);
    chainSteps = found ? chainSteps + 1 : 1;
    return found !== undefined;
  }
  function lightNext(place: Place): void {
    const way = hasRule('rowReversed') ? count - 1 : 1;
    const at = (steps: number): Place => ((place + way * steps + count * 2) % count) as Place;
    lit = [{ place: at(1), from: place, share: 1, skipped: false }];
    if (rule('chainBackwards').length > 0) lit.push({ place: at(-1 + count), from: place, share: 1, skipped: false });
    if (skips > 0 && count > 2) lit.push({ place: at(2), from: place, share: 1, skipped: true });
    litFor = stat('chainTime') * TICKS_PER_SECOND;
    farther = farther.filter((one) => one.from !== place && one.place !== place);
    for (const { params } of rule('linkReaches')) if (params.element === row[place]) farther.push({ place: at(2), from: place, share: params.share });
  }
  function use(holder: Holder): void {
    const { ability, place } = holder;
    const price = plan(holder);
    const { about, own, passed, sum } = price;
    if (breath < price.breath) loseLife((price.breath - breath) * maxHp() / 200);
    breath = Math.max(0, breath - price.breath);
    focus -= price.focus;
    if (whatIf.endlessBreath) breath = stat('maxBreath');
    const linked = stepChain(place);
    const strength = Math.max(0, 1 + sum('strength') + TUNING.chain.strength[Math.min(TUNING.chain.steps, chainSteps) - 1]!)
      * (1 - TUNING.tiredDrag * fatigue[place]!);
    if (holder.charges === holder.most) holder.wait = cooldownOf(holder);
    holder.charges--;
    if (whatIf.tireless !== place) {
      fatigue[place] = Math.min(1, fatigue[place]! + ability.fatigue * stat('fatigueGain', about) * Math.max(0, 1 + sum('fatigue')) * factorOf('tiring'));
    }
    lastUsed = holders.indexOf(holder);
    events.push({ type: 'used', ability: ability.id, slot: slotOf(holder), linked });
    events.push({ type: 'chain', steps: Math.min(TUNING.chain.steps, chainSteps) });
    const becomes = own.find((one) => one.becomes)?.becomes;
    // The target may change during a cast: it goes for whoever is chosen when it happens.
    const happen = (): void => {
      const { foe: _, ...rest } = about;
      run(ability.steps, strength, rest, ability.id, becomes);
      for (const one of own) if (one.also) run(one.also, 1, rest, ability.id);
      for (const one of passed) if (one.gives.also) run(one.gives.also, one.share, rest, ability.id);
      fire('used', (moment) => !moment.filter || numbers.fits(moment.filter, rest), rest);
    };
    if (chainSteps >= TUNING.chain.steps) {
      chainSteps = 0;
      burst = Math.min(1, burst + burstStep());
      gainFocus(TUNING.chain.focus);
      events.push({ type: 'chainFull' });
      fire('chainFull', undefined, { place });
    }
    lightNext(place);
    busyFor = TUNING.afterAbility + (ability.cast ?? 0);
    if (ability.cast) casting = { left: ability.cast, run: happen }; else happen();
  }
  function cooldownOf(holder: Holder): number {
    const { about, sum } = plan(holder);
    return holder.ability.cooldown * Math.max(0.2, 1 + sum('cooldown')) / (1 + stat('haste', about));
  }

  /** True when it happened, or can never happen soon. */
  function attempt(command: Command, first: boolean): boolean {
    if (command.do === 'dodge') {
      if (hasRule('noDodge')) return true;
      if (casting) return false;
      if (dodges < 1) return nextDodge() > TUNING.waiting;
      dodges--;
      run([{ do: 'evade', ticks: TUNING.dodgeTicks }], 1, {}, 'dodge');
      return true;
    }
    if (command.do === 'burst') {
      if (burst < 1 - 1e-9) return true;
      if (busyFor > 0) return false;
      burst = 0; busyFor = TUNING.burstBusy;
      events.push({ type: 'used', ability: burstAbility.id, slot: 'burst', linked: false });
      const about: About = { ability: burstAbility, place: count - 1 };
      run(burstAbility.steps, 1, about, burstAbility.id);
      fire('used', (moment) => !moment.filter || numbers.fits(moment.filter, about), about);
      return true;
    }
    if (command.do !== 'ability') return true;
    const holder = holders.find(({ place, which }) => place === command.slot.place && which === command.slot.which);
    if (!holder) return true;
    const price = plan(holder);
    const why = notNow(holder, price);
    if (why) {
      const soon = why === 'cooldown' ? holder.wait <= TUNING.waiting
        : why === 'locked' ? holder.locked <= TUNING.waiting
          : why === 'breath' ? price.breath <= stat('maxBreath') && (price.breath - breath) * TICKS_PER_SECOND <= breathPerSecond() * TUNING.waiting : false;
      if (first && !soon) events.push({ type: 'refused', slot: command.slot, why });
      return first && !soon;
    }
    if (busyFor > 0) return false;
    use(holder);
    return true;
  }
  const nextDodge = (): number => (dodges >= stat('dodgeCharges') ? 0 : Math.max(0, Math.ceil(stat('dodgeRecharge') * TICKS_PER_SECOND - dodgeWait)));
  const breathPerSecond = (): number => stat('breathRegen') * factorOf('breathRegen');

  // ---- What the opponent does

  function begin(actor: Actor): void {
    const script = scriptOf(actor);
    const def = attackById.get(script[actor.at % script.length]!)!;
    actor.at++;
    const foe = doer(actor);
    const windup = windupOf(def, foe);
    actor.winding = { def, left: windup };
    const lock = def.always?.find((step) => step.do === 'lock') ?? def.onLand?.find((step) => step.do === 'lock');
    if (lock?.do === 'lock') actor.winding.lock = whoToLock(lock.which);
    events.push({ type: 'windup', attack: def.id, foe: foe.def.id, lands: windup + (def.hits[0]?.at ?? 0) });
  }
  function whoToLock(which: 'lastUsed' | 'longestUnused' | 'nextInChain'): number {
    if (which === 'lastUsed') return Math.max(0, lastUsed);
    if (which === 'nextInChain') return Math.max(0, holders.findIndex((one) => one.place === (lit[0]?.place ?? 0)));
    return holders.reduce((best, one, i) => (one.wait <= holders[best]!.wait && one.charges >= holders[best]!.charges ? i : best), 0);
  }
  function release(actor: Actor): void {
    const { def, lock } = actor.winding!;
    delete actor.winding;
    const foe = doer(actor);
    actor.pause = restAfter(def);
    if (whatIf.withoutAttack === def.id) return;
    const last = lastHit(def);
    const cast = { landed: false };
    for (const hit of def.hits) landings.push({ def, hit, left: hit.at, foe, last: hit.at === last, cast });
    if (def.always) bossSteps(def.always, foe, lock);
    if (def.hits.length === 0) {
      if (def.onLand) bossSteps(def.onLand, foe, lock);
      if (def.opening) open(def, foe);
    }
    for (const ready of bossRules('returnsWhileReady')) if (ready.attack === def.id) { foe.readyFor = ready.ticks; actor.pause = Math.max(actor.pause, ready.ticks); }
  }
  function open(def: AttackDef, foe: Opponent): void {
    foe.openFor = def.opening!.ticks; foe.openBonus = def.opening!.bonus;
    events.push({ type: 'opening', foe: foe.def.id, ticks: foe.openFor });
  }
  function bossSteps(steps: readonly BossStep[], foe: Opponent, lock?: number): void {
    for (const step of steps) switch (step.do) {
      case 'ailment':
        ailments.set(step.ailment, Math.max(ailments.get(step.ailment) ?? 0, step.ticks));
        events.push({ type: 'ailment', ailment: step.ailment, ticks: step.ticks });
        break;
      case 'drain': if (step.resource === 'focus' && !onePool) focus = Math.max(0, focus - step.amount); else breath = Math.max(0, breath - step.amount); break;
      case 'lock': {
        const holder = holders[lock ?? whoToLock(step.which)];
        if (holder) { holder.locked = step.ticks; events.push({ type: 'locked', slot: slotOf(holder), ticks: step.ticks }); }
        break;
      }
      case 'tire': for (const i of placesOf(step.element, Math.max(0, holders[lastUsed]?.place ?? 0))) if (whatIf.tireless !== i) fatigue[i] = Math.min(1, fatigue[i]! + step.share); break;
      case 'healFoe': foe.hp = Math.min(foe.maxHp, foe.hp + foe.maxHp * step.share); break;
      case 'armorFoe': foe.extraArmor = step.armor; foe.extraFor = step.ticks; break;
      case 'reviveFoe': { const fallen = foes.find((one) => one.hp <= 0); if (fallen) fallen.hp = fallen.maxHp * step.share; break; }
      case 'breakChain': loseChain(); break;
    }
  }
  function loseChain(): void {
    if (litFor > 0) events.push({ type: 'chainLost' });
    litFor = 0; lit = []; farther = []; chainSteps = 0;
  }

  /** One hit on the player, layer by layer. */
  function land({ def, hit, foe, cast }: Landing): void {
    let damage = hit.damage * factorOf('bossDamage');
    const fallen = foes.length - alive().length;
    if (fallen > 0) for (const anger of bossRules('fallenAnger')) damage *= 1 + anger.damage * fallen;
    damage += foe.stored; foe.stored = 0;
    damage *= Math.max(0, 1 - (foe.statuses.get('drowsy')?.stacks ?? 0) * (STATUS.get('drowsy')!.perStack.weakens ?? 0));
    if (suffers('exposed')) damage *= TUNING.ailments.exposed.damage;
    const past = (layer: DefenceLayer): boolean =>
      (def.ignores?.includes(layer) ?? false) && whatIf.layerHolds !== layer && !rule('layerHolds').some((one) => one.params.layer === layer);
    const stopped: Partial<Record<DefenceLayer, number>> = {};
    const stop = (layer: DefenceLayer, amount: number): void => {
      if (amount <= 0) return;
      stopped[layer] = (stopped[layer] ?? 0) + amount; damage -= amount;
    };

    if (def.answers.evade) {
      const byHand = evadeFor > 0;
      let byMeter = false;
      if (!byHand && def.weight === 'minor' && !past('evasion') && rule('allByHand').length === 0) {
        if (evasionMeter >= 1) { evasionMeter -= 1; byMeter = true; }
        evasionMeter = Math.min(1, evasionMeter + stat('evasion'));
      }
      if (byHand || byMeter) {
        events.push({ type: 'answered', attack: def.id, how: 'evaded', stopped: damage, ...(byMeter ? { byMeter } : {}) });
        for (const { params } of rule('borrowForce')) borrowed = Math.min(params.max, borrowed + damage * params.share);
        gainFocus(byMeter ? TUNING.meterFocus : TUNING.evadeFocus);
        fire('evaded');
        return;
      }
    }
    cast.landed = true;
    if (def.answers.guard && guardFor > 0) {
      stop('guard', damage * guardShare);
      events.push({ type: 'answered', attack: def.id, how: 'guarded', stopped: stopped.guard ?? 0 });
      gainFocus(TUNING.guardFocus);
      if (riposte && guardAbout) { const back = riposte; riposte = undefined; run(back, guardAbout.strength, guardAbout.about, guardAbout.about.ability?.id ?? 'trigger'); }
      fire('guarded');
    }
    if (!past('armor')) {
      const against = hit.type === 'impact' ? 1 : rule('armorAgainst').reduce((share, one) => (one.params.type === hit.type ? share + one.params.share : share), 0);
      const armor = against > 0 ? stat('armor') * against : 0;
      if (armor > 0) stop('armor', damage * Math.min(TUNING.armorMost, armor / (armor + TUNING.armorPerHit * damage)));
    }
    if (hit.type !== 'impact' && !past('resist')) {
      const resist = stat(`resist:${hit.type}`);
      if (resist > 0) stop('resist', damage * resist); else damage *= 1 - resist;
    }
    if (!past('delay')) { const later = damage * stat('delay'); delayed += later; stop('delay', later); }
    if (!past('shield') && shield > 0) {
      const held = Math.min(shield, damage);
      shield -= held; stop('shield', held);
      if (shield <= 0) { events.push({ type: 'shieldBroken' }); fire('shieldBroken'); }
    }
    unhurt = 0;
    events.push({ type: 'hurt', attack: def.id, damage: hit.type, hp: Math.max(0, damage), stopped });
    if (damage > 0) loseLife(damage);
    fire('hurt', (moment) => !moment.type || moment.type === hit.type);
  }

  // ---- One step

  function time(): void {
    breath = Math.min(stat('maxBreath'), breath + breathPerSecond() / TICKS_PER_SECOND);
    if (busyFor > 0) busyFor--;
    if (evadeFor > 0) evadeFor--;
    if (guardFor > 0) guardFor--;
    if (standFor > 0) standFor--;
    if (litFor > 0 && --litFor <= 0) loseChainQuietly();
    const slowed = suffers('chilled') ? TUNING.ailments.chilled.speed : 1;
    for (const holder of holders) {
      if (holder.locked > 0) holder.locked--;
      if (holder.charges >= holder.most) continue;
      holder.wait -= slowed;
      if (holder.wait <= 0) { holder.charges++; holder.wait = holder.charges < holder.most ? cooldownOf(holder) : 0; }
    }
    const back = stat('fatigueRecovery') / TICKS_PER_SECOND;
    for (let i = 0; i < count; i++) fatigue[i] = Math.max(0, fatigue[i]! - back);
    let ended = false;
    for (const [id, one] of buffs) if (--one.left <= 0) { buffs.delete(id); ended = true; }
    if (ended) numbers.setBuffs([...buffs.values()]);
    if (dodges < stat('dodgeCharges') && ++dodgeWait >= stat('dodgeRecharge') * TICKS_PER_SECOND) { dodges++; dodgeWait = 0; }
    for (const [id, left] of ailments) if (left <= 1) ailments.delete(id); else ailments.set(id, left - 1);

    unhurt++;
    const most = maxShield();
    if (shield < most && unhurt >= stat('shieldWait') * TICKS_PER_SECOND && !hasRule('noShieldRecharge')) {
      if (shield <= 0) events.push({ type: 'shieldBack' });
      shield = Math.min(most, shield + most * stat('shieldRecharge') / TICKS_PER_SECOND);
      if (shield >= most) fire('shieldFull');
    }
    const grows = regen() * factorOf('healing') / TICKS_PER_SECOND;
    if (onlyShield) shield = Math.min(most, shield + grows); else if (hp < maxHp()) hp = Math.min(maxHp(), hp + grows);
    let lost = 0;
    if (delayed > 0) { const now = Math.min(delayed, Math.max(delayed / TUNING.delayOver, TUNING.delayLeast)); delayed -= now; lost += now; }
    if (suffers('bleeding')) lost += TUNING.ailments.bleeding.perSecond / TICKS_PER_SECOND;
    if (suffers('scorched')) lost += TUNING.ailments.scorched.perSecond / TICKS_PER_SECOND;
    if (lost > 0) { if (onlyShield) shield = Math.max(0, shield - lost); else loseLife(lost); }
    fire('everyTicks', (moment) => tick > 0 && tick % moment.ticks === 0);
  }
  function loseChainQuietly(): void {
    events.push({ type: 'chainLost' });
    lit = []; farther = []; chainSteps = 0; litFor = 0;
  }
  function foesInTime(): void {
    for (const foe of foes) {
      if (foe.hp <= 0) {
        if (foe.fellAt > 0) for (const { ticks } of bossRules('fallenReturns')) if (tick - foe.fellAt >= ticks) { foe.hp = foe.maxHp * TUNING.reviveShare; foe.fellAt = 0; }
        continue;
      }
      if (foe.brokenFor > 0) foe.brokenFor--;
      if (foe.openFor > 0) foe.openFor--;
      if (foe.readyFor > 0) foe.readyFor--;
      if (foe.extraFor > 0 && --foe.extraFor <= 0) foe.extraArmor = 0;
      if (!foe.has('cracked')) for (const { perSecond } of bossRules('regrowsArmor')) foe.grown = Math.min(foe.def.armor * (TUNING.regrowMost - 1), foe.grown + perSecond / TICKS_PER_SECOND);
      for (const [id, on] of foe.statuses) {
        if (on.perSecond > 0 && !hidden()) {
          const { type } = STATUS.get(id)!;
          const resist = whatIf.unresisted === type ? Math.min(0, foe.def.resist[type] ?? 0) : foe.def.resist[type] ?? 0;
          const damage = on.perSecond * on.stacks / TICKS_PER_SECOND * (1 - resist) * factorOf('damageDone');
          foe.hp -= damage; on.pending += damage;
        }
        if (--on.left <= 0) { settle(foe, id); foe.statuses.delete(id); } else if (tick % REPORT_EVERY === 0) settle(foe, id);
      }
    }
  }
  function opponentActs(): void {
    while (phase + 1 < opponent.phases.length && lifeLeft() / allLife <= opponent.phases[phase + 1]!.from) {
      phase++;
      actors[0]!.at = 0;
      events.push({ type: 'phase', phase });
    }
    for (const actor of actors) {
      const foe = doer(actor);
      if (foe.hp <= 0) { delete actor.winding; continue; }
      if (actor.winding) { if (--actor.winding.left <= 0) release(actor); } else if (--actor.pause <= 0 && foe.brokenFor <= 0) begin(actor);
    }
    const now = landings.filter((one) => one.left <= 0);
    landings = landings.filter((one) => one.left > 0);
    for (const one of landings) one.left--;
    for (const one of now) {
      if (one.foe.hp <= 0) continue;
      land(one);
      if (one.last) {
        if (one.def.onLand && one.cast.landed) bossSteps(one.def.onLand, one.foe);
        if (one.def.opening) open(one.def, one.foe);
      }
    }
  }
  function basicAttack(): void {
    basic += stat('attackSpeed') * (suffers('chilled') ? TUNING.ailments.chilled.speed : 1) / TICKS_PER_SECOND;
    if (basic < 1 || casting) { basic = Math.min(basic, 1); return; }
    basic -= 1;
    const { lead, type } = ELEMENT.get(row[0]!)!;
    const about: About = { place: 0 };
    strike(foes[target]!, type, lead.power * stat('power', { ...about, type }), { ...TUNING.basic, about, cause: 'basic' });
    gainFocus(TUNING.hitFocus);
    run(lead.onHit, 1, about, 'basic');
  }
  function falls(): void {
    for (const foe of foes) if (foe.hp <= 0 && foe.fellAt === 0) { foe.fellAt = Math.max(1, tick); foe.statuses.clear(); events.push({ type: 'fell', foe: foe.def.id }); }
    if (foes[target]!.hp <= 0) { const other = foes.findIndex((foe) => foe.hp > 0); if (other >= 0) target = other; }
  }
  function finish(why: FightResult['why']): void {
    const won = why === 'won';
    result = { won, why, reached: won ? 1 : Math.min(1, Math.max(0, 1 - lifeLeft() / allLife)), hpLeft: won ? Math.max(0, onlyShield ? shield / maxShield() : hp / maxHp()) : 0, ticks: tick };
    events.push({ type: 'end', result });
  }

  function step(asked: readonly Command[] = []): readonly FightEvent[] {
    if (result) return [];
    events = [];
    snapshot = undefined;
    if (tick === 0) {
      fire('fightStart');
      for (const holder of holders) {
        holder.out = (holder.which === 1 && hasRule('oneAbilityEach')) || [...bossRules('elementOut')].some((one) => one.element === holder.ability.element);
      }
    }
    for (const command of asked) {
      commands.push({ tick, command });
      if (command.do === 'giveUp') { finish('gaveUp'); return events; }
      if (command.do === 'target') { const found = foes.findIndex((foe) => foe.def.id === command.foe && foe.hp > 0); if (found >= 0) target = found; continue; }
      waiting = attempt(command, true) ? undefined : { command, left: TUNING.waiting + TUNING.afterAbility };
    }
    tick++;
    time();
    if (casting && --casting.left <= 0) { const { run: happen } = casting; casting = undefined; happen(); }
    if (waiting && (attempt(waiting.command, false) || --waiting.left <= 0)) waiting = undefined;
    foesInTime();
    if (hp > 0) opponentActs();
    if (hp > 0) basicAttack();
    falls();
    if (lifeLeft() <= 0) finish('won');
    else if (hp <= 0) finish('fell');
    else if (tick >= timeLimit) finish('timeUp');
    return events;
  }

  // ---- What the screens see

  let snapshot: FightState | undefined;
  function slotState(holder: Holder): SlotState {
    const price = plan(holder);
    const why = notNow(holder, price);
    return {
      ability: holder.ability.id, charges: holder.charges, wait: holder.charges >= 1 ? 0 : Math.max(0, Math.ceil(holder.wait)),
      cost: { breath: price.breath, focus: price.focus },
      ...(why ? { notNow: why } : {}), ...(holder.locked > 0 ? { lockedFor: holder.locked } : {}),
    };
  }
  function coming(): ComingAttack[] {
    const list: ComingAttack[] = [];
    for (const actor of actors) {
      const foe = doer(actor);
      if (foe.hp <= 0) continue;
      const script = scriptOf(actor);
      let from = Math.max(0, actor.pause, foe.brokenFor);
      let planned = 3;
      if (actor.winding) {
        const { def, left } = actor.winding;
        list.push({ attack: def.id, foe: foe.def.id, lands: Math.max(0, left + (def.hits[0]?.at ?? 0)), planned: false });
        from = left + restAfter(def);
        planned = 2;
      }
      for (let i = 0; i < planned; i++) {
        const def = attackById.get(script[(actor.at + i) % script.length]!)!;
        const windup = windupOf(def, foe);
        list.push({ attack: def.id, foe: foe.def.id, lands: from + windup + (def.hits[0]?.at ?? 0), planned: true });
        from += windup + restAfter(def);
      }
    }
    return list.sort((a, b) => a.lands - b.lands);
  }
  function foeState(foe: Opponent): FoeState {
    const buildUps: Partial<Record<StatusId, number>> = {};
    for (const [id, built] of foe.built) {
      const def = STATUS.get(id)!;
      if (built > 0) buildUps[id] = Math.min(1, built / (def.threshold * (foe.def.statusNeeds?.[id] ?? 1) * (1 + Math.max(0, foe.def.resist[def.type] ?? 0))));
    }
    return {
      id: foe.def.id, hp: Math.max(0, foe.hp), maxHp: foe.maxHp, balance: foe.balance / foe.def.balance,
      brokenFor: foe.brokenFor, openFor: foe.openFor, readyFor: foe.readyFor, stored: foe.stored,
      statuses: [...foe.statuses].map(([status, on]) => ({ status, stacks: on.stacks, ticks: Math.max(0, Math.ceil(on.left)) })),
      buildUp: buildUps,
    };
  }
  function look(): FightState {
    const next = litFor > 0 ? lit[0]?.place : undefined;
    return {
      // The turns themselves come with the next version of the engine.
      tick, turn: { number: Math.floor(tick / TICKS_PER_TURN) + 1, choosing: false }, timeLeft: Math.max(0, timeLimit - tick), phase,
      hp: Math.max(0, hp), maxHp: maxHp(), shield, maxShield: maxShield(), delayed,
      breath, maxBreath: stat('maxBreath'), focus: onePool ? breath : focus, maxFocus: onePool ? stat('maxBreath') : stat('maxFocus'),
      critMeter, evasionMeter, dodges, nextDodge: nextDodge(),
      dodgeTicks: TUNING.dodgeTicks + rule('allByHand').reduce((sum, one) => sum + one.params.extraTicks, 0),
      evadeFor, guardFor, busyFor, ...(waiting ? { waiting: waiting.command } : {}),
      elements: row.map((element, place) => {
        const [upper, lower] = holders.filter((one) => one.place === place).map(slotState);
        return { element, fatigue: fatigue[place]!, slots: [upper!, lower!] as const };
      }),
      chain: {
        steps: chainSteps, ticks: Math.max(0, Math.ceil(litFor)), also: litFor > 0 ? lit.slice(1).map((one) => one.place) : [],
        ...(next === undefined ? {} : { next }),
      },
      burst: burst >= 1 - 1e-9 ? 1 : burst,
      ailments: [...ailments].map(([ailment, ticks]) => ({ ailment, ticks })),
      buffs: [...buffs].map(([id, one]) => ({ id, stacks: one.stacks, ticks: one.left })),
      foes: foes.map(foeState), target: foes[target]!.def.id, coming: coming(),
      ...(result ? { result } : {}),
    };
  }

  return {
    get state() { return (snapshot ??= look()); },
    commands, step,
    stat: (id) => (id === 'maxHp' ? maxHp() : id === 'maxShield' ? maxShield() : id === 'regen' ? regen() : stat(id)),
  };
}
