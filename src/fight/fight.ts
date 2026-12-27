/** The fight itself, in turns: one move, one basic attack, one attack of the boss. No chance, no clock, only plain arithmetic. */
import type {
  AbilityDef, AbilityEffect, AilmentId, Amount, AttackDef, AttackHit, Blow, BossStep, ComingAttack, Command, DamageType, DefenceLayer,
  Effect, Fight, FightEvent, FightInput, FightResult, FightRule, FightRuleId, FightRuleParams, FightState, FigureDef, FoeDef, FoeState, Fork,
  MoveShape, NotNow, PlayerStep, Sees, Sign, Slot, SlotState, StatId, StatusId, TimedCommand, TriggerMoment, WhichElement,
} from '../contracts/fight/index.ts';
import { LONGEST_FIGHT, TICKS_PER_SECOND, TICKS_PER_TURN, TRIGGER_WAIT } from '../contracts/fight/index.ts';
import { bursts } from './data/abilities.ts';
import { elements, links } from './data/elements.ts';
import { reactions, statuses } from './data/statuses.ts';
import { TUNING } from './data/tuning.ts';
import { createFigures, signsOf, type PlainMove } from './figures.ts';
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
  /** He does not see through repeats. */
  unread?: boolean;
  /** Nothing bounces off him. */
  soft?: boolean;
}

type Place = 0 | 1 | 2 | 3;
interface OnFoe { stacks: number; left: number; perSecond: number }
interface Opponent {
  def: FoeDef; hp: number; maxHp: number; balance: number; brokenFor: number;
  openFor: number; openBonus: number; readyFor: number; stored: number;
  /** Armor from an attack of his own, and armor that grew. */
  extraArmor: number; extraFor: number; grown: number;
  /** He was knocked over after his attack, so he has none in the next turn. */
  skips: boolean;
  /** Share by which his next blow is weaker. */
  weakened: number;
  statuses: Map<StatusId, OnFoe>; built: Map<StatusId, number>; fellAt: number;
  has(status: StatusId): boolean;
}
/** Whoever works through a script: the boss as a whole, or one foe with attacks of his own. They take turns. */
interface Actor { foe?: Opponent; at: number }
/** The attack of this turn, known from the moment the player may choose. */
interface Announced {
  def: AttackDef; actor: Actor; lock?: number;
  /** Turns in which he still gathers, before the one in which it lands. */
  gathers: number;
}
interface Landing { def: AttackDef; hit: AttackHit; left: number; foe: Opponent; last: boolean; cast: { landed: boolean } }
interface Holder { ability: AbilityDef; place: Place; which: 0 | 1; charges: number; most: number; wait: number; locked: number; out: boolean; signs: readonly Sign[]; usedIn: number }
interface Lit { place: Place; from: Place; share: number; skipped: boolean }

const ELEMENT = new Map(elements.map((one) => [one.id, one]));
const LINK = new Map(links.map((one) => [one.id, one.gives]));
const STATUS = new Map(statuses.map((one) => [one.id, one]));
const STATUS_OF = new Map(statuses.map((one) => [one.type, one]));
const BURST = new Map(bursts.map((one) => [one.id, one]));
const { turn: AT } = TUNING;
const SECONDS = TICKS_PER_TURN / TICKS_PER_SECOND;
/** Everything that lasts, lasts whole turns. */
const wholeTurns = (ticks: number): number => Math.max(1, Math.floor(ticks / TICKS_PER_TURN + 0.5)) * TICKS_PER_TURN;
/** What the boss starts after the player has moved, does not count for the turn that is going on. */
const fromNext = (ticks: number): number => wholeTurns(ticks) + TICKS_PER_TURN;

/** How many attacks the player sees coming, the one of this turn included. */
const PLANNED = 4;

export interface OpenFight extends Fight {
  /** A stat as it is now, for the sheet. */
  stat(id: StatId): number;
  /** Remembers this moment between two turns. What it returns goes back to it, as often as asked: for thinking ahead. */
  keep(): () => void;
}

const NONE: readonly never[] = [];
function refill<K, V>(map: Map<K, V>, entries: readonly (readonly [K, V])[]): void {
  map.clear();
  for (const [key, value] of entries) map.set(key, value);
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
  let casting: { at: number; run(): void } | undefined;
  let unhurt = 0; let hurtNow = false; let borrowed = 0; let standFor = 0; let stood = false;
  let chainSteps = 0; let lit: Lit[] = []; let litFor = 0; let skips = 0; let burst = 0;
  /** What an element passes on past its neighbour. */
  let farther: { place: Place; from: Place; share: number }[] = [];
  let lastUsed = -1; let inTrigger = false;
  let phase = 0; let target = 0;
  const ailments = new Map<AilmentId, number>();
  const buffs = new Map<string, { effects: readonly Effect[]; left: number; stacks: number; ticks: number; uses: number }>();
  let landings: Landing[] = [];
  let announced: Announced | undefined; let nextActor = 0;
  /** The turn in which two statuses last reacted: at most once a turn. */
  let reactedIn = -1;
  /** What still bounces off him in this move, the rule by which he saw it coming, and whether it is a strike. */
  let absorbs = 0; let read: FightRuleParams['readsRepeats'] | undefined; let striking = false;

  const numbers = createNumbers(loadout.effects, {
    row, fatigue,
    hpShare: () => hp / maxHp(), breathShare: () => breath / stat('maxBreath'),
    get shield() { return shield; }, get focus() { return focus; }, get chainSteps() { return chainSteps; }, get unhurt() { return unhurt; },
    get turn() { return turnNumber(); }, signsOf: (ability) => signsOf(ability, countsAs),
  });
  const { rule } = numbers;
  const countsAs = rule('countsAs');
  /** With figures the fight goes by the rules of the second proof. */
  const figures = loadout.figures && createFigures(loadout.figures, rule('oneFigure').length > 0);
  const stat = (id: StatId, about?: About): number => numbers.stat(id, about);
  const onlyShield = rule('onlyShield')[0]?.params;
  const noShield = rule('noShield')[0]?.params;
  const onePool = rule('onePool').length > 0;
  const maxHp = (): number => (onlyShield ? 1 : stat('maxHp'));
  const maxShield = (): number => (noShield ? 0 : stat('maxShield') + (onlyShield ? stat('maxHp') * onlyShield.share : 0));
  const regen = (): number => stat('regen') + (noShield ? stat('maxShield') * noShield.share : 0);

  // ---- The opponent

  /** Every rule of him, with the phase it belongs to: looked up many times a turn. */
  const ruleBook = new Map<FightRuleId, { from: number; phase?: number; params: unknown }[]>();
  opponent.rules.forEach((one) => write(one));
  opponent.phases.forEach(({ rules = [] }, at) => rules.forEach((one) => write(one, at)));
  function write({ rule: id, params, after = 0 }: FightRule, at?: number): void {
    const page = { from: after * TICKS_PER_SECOND, params, ...(at === undefined ? {} : { phase: at }) };
    const pages = ruleBook.get(id);
    if (pages) pages.push(page); else ruleBook.set(id, [page]);
  }
  function bossRules<R extends FightRuleId>(id: R): readonly FightRuleParams[R][] {
    const pages = ruleBook.get(id);
    if (!pages) return NONE;
    return pages.filter((one) => tick >= one.from && (one.phase ?? phase) === phase).map((one) => one.params as FightRuleParams[R]);
  }
  const hasRule = (id: FightRuleId): boolean => bossRules(id).length > 0;
  function factorOf(id: 'tiring' | 'breathRegen' | 'healing' | 'damageDone' | 'bossDamage' | 'bossHp' | 'bossSpeed' | 'timeLimit'): number {
    let factor = 1;
    for (const params of bossRules(id)) factor *= params.factor;
    return factor;
  }

  const foes: Opponent[] = opponent.foes.map((def) => {
    const life = def.hp * factorOf('bossHp');
    const on = new Map<StatusId, OnFoe>();
    return {
      def, hp: life, maxHp: life, balance: def.balance, brokenFor: 0, openFor: 0, openBonus: 0, readyFor: 0, stored: 0, skips: false, weakened: 0,
      extraArmor: 0, extraFor: 0, grown: 0, statuses: on, built: new Map(), fellAt: 0, has: (status) => on.has(status),
    };
  });
  const allLife = foes.reduce((sum, foe) => sum + foe.maxHp, 0);
  const lifeLeft = (): number => foes.reduce((sum, foe) => sum + Math.max(0, foe.hp), 0);
  const alive = (): Opponent[] => foes.filter((foe) => foe.hp > 0);
  const attackById = new Map(opponent.attacks.map((attack) => [attack.id, attack]));
  const actors: Actor[] = [{ at: 0 }, ...foes.filter((foe) => foe.def.script?.length).map((foe): Actor => ({ foe, at: 0 }))];
  const doer = (actor: Actor): Opponent => actor.foe ?? (foes[target]!.hp > 0 ? foes[target]! : alive()[0] ?? foes[0]!);
  const scriptOf = (actor: Actor): readonly string[] => actor.foe?.def.script ?? opponent.phases[phase]!.script;
  const timeLimit = Math.min(LONGEST_FIGHT, wholeTurns(opponent.timeLimit * factorOf('timeLimit')));

  /** Everyone has one attack a turn, so quicker means that more of it hits home. */
  function speed(foe: Opponent): number {
    let faster = factorOf('bossSpeed');
    const fallen = foes.length - alive().length;
    if (fallen > 0) for (const anger of bossRules('fallenAnger')) faster *= 1 + anger.speed * fallen;
    return faster / (1 + (foe.statuses.get('soaked')?.stacks ?? 0) * (STATUS.get('soaked')!.perStack.slows ?? 0));
  }
  const hidden = (): boolean => {
    for (const { amount } of bossRules('hiddenUntilFocus')) if (focusGathered < amount) return true;
    return false;
  };

  // ---- The player

  const holders: Holder[] = loadout.abilities.flatMap((pair, place) => pair.map((ability, which): Holder => {
    const charges = (ability.charges ?? 1) + numbers.changes({ ability, place }).reduce((sum, one) => sum + (one.extraCharges ?? 0), 0);
    return { ability, place: place as Place, which: which as 0 | 1, charges, most: charges, wait: 0, locked: 0, out: false, signs: signsOf(ability, countsAs), usedIn: -Infinity };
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
    shield = Math.max(shield, Math.min(Math.max(maxShield(), TUNING.shieldRoom), shield + amount * worn()));
  }
  /** What is left of everything that gives life or shield back. */
  const recovery = (): number => worn() * factorOf('healing');
  /** The same for shields, which `healing` leaves alone. */
  const worn = (): number => bossRules('wearsDown').reduce((left, { perTurn }) => left * Math.max(0, 1 - perTurn * (turnNumber() - 1)), 1);
  function heal(amount: number, scaled = true): void {
    const real = amount * (scaled ? stat('healPower') : 1) * recovery() * (suffers('scorched') ? TUNING.ailments.scorched.healing : 1);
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
    if (borrowed > 0 && (!figures || striking)) { damage += borrowed; borrowed = 0; }
    const built = damage;
    const soft = Math.max(0, 1 - (foe.statuses.get('cracked')?.stacks ?? 0) * (STATUS.get('cracked')!.perStack.softens ?? 0));
    if (type === 'impact') {
      const armor = (foe.def.armor + foe.extraArmor + foe.grown) * soft * (1 - stat('armorPierce', about));
      damage *= 1 - armor / (armor + TUNING.foeArmor);
    }
    const resist = whatIf.unresisted === type ? Math.min(0, foe.def.resist[type] ?? 0) : foe.def.resist[type] ?? 0;
    damage *= 1 - (resist > 0 ? resist * soft * (1 - stat('resistPierce', about)) : resist);
    const broken = foe.brokenFor > 0 ? 1 + TUNING.brokenBonus : 1; const open = foe.openFor > 0 ? 1 + foe.openBonus : 1;
    // With figures only the best of the two counts, or one hit decides the fight.
    if (figures) damage *= Math.max(broken, open); else { damage *= broken; damage *= open; }
    if (hidden()) damage = 0;
    const seen = read !== undefined && how.cause === how.about.ability?.id;
    if (read && seen) { damage *= 1 - read.weaker; foe.stored += damage * read.share; }
    let absorbed = 0;
    if (absorbs > 0 && how.cause !== 'basic' && foe.brokenFor <= 0) {
      absorbed = Math.min(damage, absorbs * soft);
      if (soft > 0) absorbs -= absorbed / soft;
      damage -= absorbed;
    }
    foe.hp -= damage;
    events.push({
      type: 'damage', to: foe.def.id, amount: damage, damage: type, crit, ability: how.cause,
      resisted: resist >= 0.25 ? 'strong' : resist < 0 ? 'weak' : 'normal',
      ...(seen ? { read: true } : {}), ...(absorbed > 0 ? { absorbed } : {}),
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
    foe.brokenFor = fromNext(foe.def.brokenFor);
    foe.balance = foe.def.balance;
    foe.readyFor = 0;
    foe.extraFor = 0; foe.extraArmor = 0;
    if (announced && doer(announced.actor) === foe) announced = undefined; else foe.skips = true;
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
      stacks, left: wholeTurns(def.ticks * stat('statusDuration', about)),
      perSecond: (def.perStack.damage ?? 0) * (stat('power', about) + stat('abilityPower', about)) / 2 * (1 + stat(`damage:${def.type}`, about)),
    });
    if (id === 'cracked') foe.grown = 0;
    events.push({ type: 'status', status: id, foe: foe.def.id, stacks });
    fire('statusStarted', (moment) => !moment.status || moment.status === id, { foe });
    react(foe, id);
  }
  function react(foe: Opponent, id: StatusId): void {
    if (reactedIn === turnNumber()) return;
    for (const reaction of reactions) {
      if (!reaction.of.includes(id)) continue;
      const other = reaction.of[0] === id ? reaction.of[1] : reaction.of[0];
      if (!foe.has(id) || !foe.has(other)) continue;
      const strength = 1 + (foe.statuses.get('seasoned')?.stacks ?? 0) * (STATUS.get('seasoned')!.perStack.enriches ?? 0);
      const keeps = rule('reactionKeeps')[0]?.params.share ?? 0;
      for (const used of [id, other]) if (keeps > 0) { const on = foe.statuses.get(used)!; on.left = wholeTurns(on.left * keeps); } else foe.statuses.delete(used);
      reactedIn = turnNumber();
      events.push({ type: 'reaction', reaction: reaction.id, foe: foe.def.id });
      run(reaction.steps, strength, { foe }, 'reaction');
      fire('reaction', undefined, { foe });
      return;
    }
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
          aimed.statuses.delete(id);
          strike(aimed, STATUS.get(id)!.type, on.perSecond * on.stacks * on.left / TICKS_PER_SECOND * step.factor, { breaks: 0, builds: 0, about, cause });
        }
        break;
      case 'evade': evadeFor = Math.max(evadeFor, wholeTurns(step.ticks) + rule('allByHand').reduce((sum, one) => sum + one.params.extraTicks, 0)); break;
      case 'guard':
        guardFor = wholeTurns(step.ticks); guardShare = Math.min(TUNING.guardMost, step.share + stat('guardPower', about)); riposte = step.riposte; guardAbout = { strength, about };
        break;
      case 'interrupt':
        if (announced && (announced.def.answers.interrupt ?? Infinity) <= step.strength && doer(announced.actor) === aimed) {
          events.push({ type: 'answered', attack: announced.def.id, how: 'interrupted' });
          announced = undefined;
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
      case 'relight': figures?.relight(); break;
      case 'weaken': aimed.weakened = Math.max(aimed.weakened, step.share); break;
      case 'buff': {
        const old = buffs.get(step.id);
        buffs.set(step.id, { effects: step.effects, left: wholeTurns(step.ticks), ticks: step.ticks, stacks: Math.min(step.stacks ?? 1, (old?.stacks ?? 0) + 1), uses: step.uses ?? Infinity });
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
    return from.map((one) => ({ gives: LINK.get(ELEMENT.get(row[one.from]!)!.link)!, share: one.share * stat('linkPower', { place: one.from }) * (figures ? TUNING.linkWithFigures : 1) }));
  }
  function plan(holder: Holder) {
    const { ability, place } = holder;
    const about: About = { ability, place, foe: foes[target]! };
    const own = numbers.changes(about);
    const passed = linksFor(place);
    const made = figures?.finishes(holder.signs) ?? [];
    const sum = (key: 'cost' | 'cooldown' | 'strength' | 'fatigue'): number =>
      own.reduce((total, one) => total + (one[key] ?? 0), 0) + passed.reduce((total, one) => total + (one.gives[key] ?? 0) * one.share, 0)
      + made.reduce((total, one) => total + (one.gives[key] ?? 0), 0);
    const price = Math.max(0, 1 + sum('cost'));
    const breathCost = (ability.cost.breath ?? 0) * price * (suffers('heavy') ? TUNING.ailments.heavy.breath : 1);
    const focusCost = (ability.cost.focus ?? 0) * Math.max(0, 1 + own.reduce((total, one) => total + (one.cost ?? 0), 0));
    return { about, own, passed, made, sum, breath: onePool ? breathCost + focusCost : breathCost, focus: onePool ? 0 : focusCost };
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
    litFor = (figures ? wholeTurns : fromNext)(stat('chainTime') * TICKS_PER_SECOND);
    farther = farther.filter((one) => one.from !== place && one.place !== place);
    for (const { params } of rule('linkReaches')) if (params.element === row[place]) farther.push({ place: at(2), from: place, share: params.share });
  }
  function use(holder: Holder): void {
    const { ability, place } = holder;
    const price = plan(holder);
    const { about, own, passed, made, sum } = price;
    if (breath < price.breath) loseLife((price.breath - breath) * maxHp() / 200);
    breath = Math.max(0, breath - price.breath);
    focus -= price.focus;
    if (whatIf.endlessBreath) breath = stat('maxBreath');
    const linked = stepChain(place);
    const inRow = figures ? 0 : TUNING.chain.strength[Math.min(TUNING.chain.steps, chainSteps) - 1]!;
    const strength = Math.max(0, 1 + sum('strength') + inRow + bonusOf(made))
      * (1 - TUNING.tiredDrag * fatigue[place]!);
    if (holder.charges === holder.most) holder.wait = cooldownOf(holder);
    holder.charges--;
    if (whatIf.tireless !== place) {
      fatigue[place] = Math.min(1, fatigue[place]! + ability.fatigue * stat('fatigueGain', about) * Math.max(0, 1 + sum('fatigue')) * factorOf('tiring'));
    }
    lastUsed = holders.indexOf(holder);
    events.push({ type: 'used', ability: ability.id, slot: slotOf(holder), linked });
    if (figures) chainSteps = 0; else events.push({ type: 'chain', steps: Math.min(TUNING.chain.steps, chainSteps) });
    const seen = seenThrough(holder) > 0 ? readRule() : undefined;
    holder.usedIn = turnNumber();
    const becomes = own.find((one) => one.becomes)?.becomes;
    // The target may change during a cast: it goes for whoever is chosen when it happens.
    const happen = (): void => {
      const { foe: _, ...rest } = about;
      read = seen; striking = holder.signs.includes('strike');
      run(ability.steps, strength, rest, ability.id, becomes);
      for (const one of own) if (one.also) run(one.also, 1, rest, ability.id);
      for (const one of passed) if (one.gives.also) run(one.gives.also, one.share, rest, ability.id);
      for (const one of made) if (one.gives.also) run(one.gives.also, 1, rest, ability.id);
      read = undefined; striking = false;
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
    finishFigures(made, holder.signs, { ability, place });
    useUp(own);
    if (ability.cast) casting = { at: Math.min(AT.castMost, ability.cast), run: happen }; else happen();
  }
  /** Buffs that last for a number of uses. */
  function useUp(changed: readonly AbilityEffect[]): void {
    for (const [id, one] of buffs) {
      if (one.uses === Infinity || !one.effects.some((effect) => effect.kind === 'ability' && changed.includes(effect))) continue;
      if (--one.uses <= 0) { buffs.delete(id); numbers.setBuffs([...buffs.values()]); }
    }
  }
  function readRule(): FightRuleParams['readsRepeats'] | undefined {
    return whatIf.unread ? undefined : bossRules('readsRepeats')[0];
  }
  /** Turns, this one included, in which he sees this ability coming. */
  function seenThrough(holder: Holder): number {
    const params = readRule();
    return params ? Math.max(0, holder.usedIn + params.turns - turnNumber() + 1) : 0;
  }
  const bonusOf = (made: readonly FigureDef[]): number => (made.length > 0 ? rule('oneFigure').reduce((sum, one) => sum + one.params.stronger, 0) : 0);
  function finishFigures(made: readonly FigureDef[], signs: readonly Sign[], about: About): void {
    if (!figures) return;
    figures.add(signs);
    const own = rule('burstCharge')[0];
    for (const { id, recipe } of made) {
      burst = Math.min(1, burst + recipe.length * TUNING.figure.burst / (own ? own.params.chains * TUNING.chain.burst : 1));
      gainFocus(recipe.length * TUNING.figure.focus);
      events.push({ type: 'figure', figure: id });
      fire('figure', (moment) => !moment.figure || moment.figure === id, about);
    }
  }
  const shapeOf = (signs: readonly Sign[]): MoveShape => ({ signs, finishes: figures!.finishes(signs).map(({ id }) => id) });
  function cooldownOf(holder: Holder): number {
    const { about, sum } = plan(holder);
    return wholeTurns(holder.ability.cooldown * Math.max(0.2, 1 + sum('cooldown')) / (1 + stat('haste', about)));
  }

  type Move = Extract<Command, { do: 'ability' | 'dodge' | 'burst' | 'rest' }>;
  const holderAt = (slot: Slot): Holder | undefined => holders.find(({ place, which }) => place === slot.place && which === slot.which);
  function possible(move: Move): boolean {
    switch (move.do) {
      case 'rest': return true;
      case 'dodge': return dodges >= 1 && !hasRule('noDodge');
      case 'burst': return burst >= 1 - 1e-9;
      case 'ability': {
        const holder = holderAt(move.slot);
        const why = holder && notNow(holder);
        if (why) events.push({ type: 'refused', slot: move.slot, why });
        return holder !== undefined && !why;
      }
    }
  }
  function make(move: Move): void {
    absorbs = 0;
    if (!whatIf.soft) for (const { amount } of bossRules('absorbsEachMove')) absorbs += amount;
    if (move.do === 'ability') { use(holderAt(move.slot)!); return; }
    const signs = signsOf(move.do, countsAs);
    const made = figures?.finishes(signs) ?? [];
    const about: About = move.do === 'burst' ? { ability: burstAbility, place: count - 1 } : {};
    striking = signs.includes('strike');
    plainMove(move.do, about, made.reduce((sum, one) => sum + (one.gives.strength ?? 0), 1 + bonusOf(made)));
    for (const one of made) if (one.gives.also) run(one.gives.also, 1, about, move.do === 'burst' ? burstAbility.id : move.do);
    striking = false;
    finishFigures(made, signs, about);
  }
  function plainMove(move: PlainMove, about: About, strength: number): void {
    switch (move) {
      case 'rest': {
        const before = breath;
        breath = Math.min(stat('maxBreath'), breath + TUNING.rest.breath * rule('restGives').reduce((share, one) => share * one.params.factor, 1));
        for (let i = 0; i < count; i++) fatigue[i] = Math.max(0, fatigue[i]! - TUNING.rest.fatigue);
        events.push({ type: 'rested', breath: breath - before });
        break;
      }
      case 'dodge': dodges--; run([{ do: 'evade', ticks: TICKS_PER_TURN }], 1, {}, 'dodge'); break;
      case 'burst': {
        burst = 0;
        events.push({ type: 'used', ability: burstAbility.id, slot: 'burst', linked: false });
        run(burstAbility.steps, strength * (figures ? TUNING.burstWithFigures : 1), about, burstAbility.id);
        fire('used', (moment) => !moment.filter || numbers.fits(moment.filter, about), about);
        break;
      }
    }
  }
  const nextDodge = (): number => (dodges >= stat('dodgeCharges') ? 0 : Math.max(1, Math.ceil((stat('dodgeRecharge') * TICKS_PER_SECOND - dodgeWait) / TICKS_PER_TURN)) * TICKS_PER_TURN);

  // ---- What the opponent does

  /** Who attacks after this one, given who had a turn before. Those who lie on the ground are passed over. */
  function actorFrom(index: number, able: (foe: Opponent) => boolean): number {
    for (let i = 0; i < actors.length; i++) {
      const at = (index + i) % actors.length;
      const foe = doer(actors[at]!);
      if (scriptOf(actors[at]!).length > 0 && foe.hp > 0 && able(foe)) return at;
    }
    return -1;
  }
  /** Whether he sees what a fork is about. */
  function sees(when: Sees, foe: Opponent): boolean {
    switch (when.sees) {
      case 'sign': return figures?.before(rule('pokerFace').length > 0 ? 2 : 1).includes(when.sign) ?? false;
      case 'focusAbove': return (onePool ? breath : focus) >= when.amount;
      case 'breathBelow': return breath < when.amount;
      case 'hpBelow': return hp / maxHp() < when.share;
      case 'shield': return shield > 0;
      case 'figure': return figures?.made ?? false;
      case 'status': return foe.has(when.status);
    }
  }
  /** What stands at this place of his script, as things are now. */
  function scripted(actor: Actor, at: number): { def: AttackDef; fork?: Fork & { otherwise: string } } {
    const script = scriptOf(actor);
    const otherwise = script[at % script.length]!;
    const fork = actor.foe ? undefined : opponent.phases[phase]!.forks?.find((one) => one.at === at % script.length);
    if (!fork) return { def: attackById.get(otherwise)! };
    return { def: attackById.get(sees(fork.when, doer(actor)) ? fork.instead : otherwise)!, fork: { ...fork, otherwise } };
  }
  function announce(): void {
    while (phase + 1 < opponent.phases.length && lifeLeft() / allLife <= opponent.phases[phase + 1]!.from) {
      phase++;
      actors[0]!.at = 0;
      early.push({ type: 'phase', phase });
    }
    if (announced && announced.gathers > 0) {
      announced.gathers--;
      if (announced.gathers === 0) windUp(announced);
      return;
    }
    announced = undefined;
    const index = actorFrom(nextActor, (foe) => !foe.skips);
    for (const foe of foes) foe.skips = false;
    if (index < 0) return;
    nextActor = (index + 1) % actors.length;
    const actor = actors[index]!;
    const { def } = scripted(actor, actor.at++);
    const lock = def.always?.find((step) => step.do === 'lock') ?? def.onLand?.find((step) => step.do === 'lock');
    announced = { def, actor, gathers: def.gathers ?? 0, ...(lock?.do === 'lock' ? { lock: whoToLock(lock.which) } : {}) };
    if (announced.gathers === 0) windUp(announced);
  }
  function windUp({ def, actor }: Announced): void {
    early.push({ type: 'windup', attack: def.id, foe: doer(actor).def.id, lands: AT.attack + (def.hits[0]?.at ?? 0) });
  }
  function whoToLock(which: 'lastUsed' | 'longestUnused' | 'nextInChain'): number {
    if (which === 'lastUsed') return Math.max(0, lastUsed);
    if (which === 'nextInChain') return Math.max(0, holders.findIndex((one) => one.place === (lit[0]?.place ?? 0)));
    return holders.reduce((best, one, i) => (one.wait <= holders[best]!.wait && one.charges >= holders[best]!.charges ? i : best), 0);
  }
  function release(): void {
    if (!announced || announced.gathers > 0) return;
    const { def, actor, lock } = announced;
    announced = undefined;
    const foe = doer(actor);
    if (foe.hp <= 0 || whatIf.withoutAttack === def.id) return;
    const last = def.hits.reduce((most, one) => Math.max(most, one.at), 0);
    const cast = { landed: false };
    if (figures && def.hits.length > 0) events.push({ type: 'blow', ...blowOf(def, foe) });
    for (const hit of def.hits) landings.push({ def, hit, left: hit.at, foe, last: hit.at === last, cast });
    if (def.always) bossSteps(def.always, foe, lock);
    if (def.hits.length === 0) {
      if (def.onLand) bossSteps(def.onLand, foe, lock);
      if (def.opening) open(def, foe);
    }
    for (const ready of bossRules('returnsWhileReady')) if (ready.attack === def.id) foe.readyFor = fromNext(ready.ticks);
  }
  function open(def: AttackDef, foe: Opponent): void {
    foe.openFor = fromNext(def.opening!.ticks); foe.openBonus = def.opening!.bonus;
    events.push({ type: 'opening', foe: foe.def.id, ticks: wholeTurns(def.opening!.ticks) });
  }
  function bossSteps(steps: readonly BossStep[], foe: Opponent, lock?: number): void {
    for (const step of steps) switch (step.do) {
      case 'ailment':
        ailments.set(step.ailment, Math.max(ailments.get(step.ailment) ?? 0, fromNext(step.ticks)));
        events.push({ type: 'ailment', ailment: step.ailment, ticks: step.ticks });
        break;
      case 'drain': if (step.resource === 'focus' && !onePool) focus = Math.max(0, focus - step.amount); else breath = Math.max(0, breath - step.amount); break;
      case 'lock': {
        const holder = holders[lock ?? whoToLock(step.which)];
        if (holder) { holder.locked = fromNext(step.ticks); events.push({ type: 'locked', slot: slotOf(holder), ticks: step.ticks }); }
        break;
      }
      case 'tire': for (const i of placesOf(step.element, Math.max(0, holders[lastUsed]?.place ?? 0))) if (whatIf.tireless !== i) fatigue[i] = Math.min(1, fatigue[i]! + step.share); break;
      case 'healFoe': foe.hp = Math.min(foe.maxHp, foe.hp + foe.maxHp * step.share); break;
      case 'armorFoe': foe.extraArmor = step.armor; foe.extraFor = fromNext(step.ticks); break;
      case 'reviveFoe': { const fallen = foes.find((one) => one.hp <= 0); if (fallen) fallen.hp = fallen.maxHp * step.share; break; }
      case 'breakChain': loseChain(); break;
    }
  }
  function loseChain(): void {
    if (litFor > 0) events.push({ type: 'chainLost' });
    litFor = 0; lit = []; farther = []; chainSteps = 0;
  }

  /** The whole attack before any defence, by the rules with figures. What he saved up only comes with a blow that can be dodged. */
  function blowOf(def: AttackDef, foe: Opponent): Blow {
    let usual = def.hits.reduce((sum, hit) => sum + hit.damage, 0) * factorOf('bossDamage') * speed(foe);
    const fallen = foes.length - alive().length;
    if (fallen > 0) for (const anger of bossRules('fallenAnger')) usual *= 1 + anger.damage * fallen;
    const grown = bossRules('growsStronger').reduce((sum, { perTurn }) => sum + usual * perTurn * (turnNumber() - 1), 0);
    const stored = def.answers.evade ? foe.stored : 0;
    const full = usual + grown + stored;
    const left = full * (1 - foe.weakened) * Math.max(0, 1 - (foe.statuses.get('drowsy')?.stacks ?? 0) * (STATUS.get('drowsy')!.perStack.weakens ?? 0));
    const exposed = suffers('exposed') ? left * (TUNING.ailments.exposed.damage - 1) : 0;
    const most = def.answers.evade ? Infinity : TUNING.unavoidableMost * (onlyShield ? maxShield() : maxHp());
    const total = Math.min(most, left + exposed);
    return { attack: def.id, usual, grown, stored, exposed, weakened: full - left, spared: left + exposed - total, total };
  }
  function strengthOf(def: AttackDef, hit: AttackDef['hits'][number], foe: Opponent): number {
    if (figures) {
      const all = def.hits.reduce((sum, one) => sum + one.damage, 0);
      const { total } = blowOf(def, foe);
      return all > 0 ? total * hit.damage / all : 0;
    }
    let damage = hit.damage * factorOf('bossDamage') * speed(foe);
    const fallen = foes.length - alive().length;
    if (fallen > 0) for (const anger of bossRules('fallenAnger')) damage *= 1 + anger.damage * fallen;
    for (const { perTurn } of bossRules('growsStronger')) damage *= 1 + perTurn * (turnNumber() - 1);
    damage += foe.stored; foe.stored = 0;
    damage *= 1 - foe.weakened;
    damage *= Math.max(0, 1 - (foe.statuses.get('drowsy')?.stacks ?? 0) * (STATUS.get('drowsy')!.perStack.weakens ?? 0));
    return suffers('exposed') ? damage * TUNING.ailments.exposed.damage : damage;
  }
  /** One hit on the player, layer by layer. */
  function land({ def, hit, foe, cast, last }: Landing): void {
    let damage = strengthOf(def, hit, foe);
    if (figures && last && def.answers.evade) foe.stored = 0;
    const past = (layer: DefenceLayer): boolean =>
      (def.ignores?.includes(layer) ?? false) && whatIf.layerHolds !== layer && !rule('layerHolds').some((one) => one.params.layer === layer);
    const stopped: Partial<Record<DefenceLayer, number>> = {};
    const stop = (layer: DefenceLayer, amount: number): void => {
      if (amount <= 0) return;
      stopped[layer] = (stopped[layer] ?? 0) + amount; damage -= amount;
    };

    // With figures, light attacks are for the meter alone: there are too many of them to step aside for.
    if (figures ? def.answers.evade || def.weight === 'minor' : def.answers.evade) {
      const byHand = evadeFor > 0 && def.answers.evade;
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
    unhurt = 0; hurtNow = true;
    events.push({ type: 'hurt', attack: def.id, damage: hit.type, hp: Math.max(0, damage), stopped });
    if (damage > 0) loseLife(damage);
    fire('hurt', (moment) => !moment.type || moment.type === hit.type);
  }

  // ---- The parts of a turn

  function basicAttack(): void {
    const { lead, type } = ELEMENT.get(row[0]!)!;
    const about: About = { place: 0 };
    // Quicker is one harder blow: there is only one a turn.
    const pace = stat('attackSpeed') * SECONDS * (suffers('chilled') ? TUNING.ailments.chilled.speed : 1);
    strike(foes[target]!, type, lead.power * stat('power', { ...about, type }) * pace, { ...TUNING.basic, about, cause: 'basic' });
    gainFocus(TUNING.hitFocus);
    run(lead.onHit, 1, about, 'basic');
  }
  /** What goes on by itself happens once a turn, in the quiet after his attack. */
  function upkeep(): void {
    /** What a status that stays costs the player. */
    let burns = 0;
    for (const foe of alive()) {
      if (!foe.has('cracked')) for (const { perSecond } of bossRules('regrowsArmor')) foe.grown = Math.min(foe.def.armor * (TUNING.regrowMost - 1), foe.grown + perSecond * SECONDS);
      if (hidden()) continue;
      for (const [id, on] of foe.statuses) {
        if (on.perSecond <= 0) continue;
        const { type } = STATUS.get(id)!;
        const resist = whatIf.unresisted === type ? Math.min(0, foe.def.resist[type] ?? 0) : foe.def.resist[type] ?? 0;
        const amount = on.perSecond * on.stacks * SECONDS * (1 - resist) * factorOf('damageDone');
        foe.hp -= amount;
        for (const { params } of rule('statusStays')) if (params.status === id) burns += amount * params.hurtsPlayer;
        events.push({
          type: 'damage', to: foe.def.id, amount, damage: type, crit: false, ability: 'status',
          resisted: resist >= 0.25 ? 'strong' : resist < 0 ? 'weak' : 'normal',
        });
      }
    }
    breath = Math.min(stat('maxBreath'), breath + stat('breathRegen') * factorOf('breathRegen') * SECONDS);
    const back = stat('fatigueRecovery') * SECONDS;
    for (let i = 0; i < count; i++) fatigue[i] = Math.max(0, fatigue[i]! - back);

    if (!hurtNow) unhurt += TICKS_PER_TURN;
    hurtNow = false;
    const most = maxShield();
    if (shield < most && unhurt >= stat('shieldWait') * TICKS_PER_SECOND && !hasRule('noShieldRecharge')) {
      if (shield <= 0) events.push({ type: 'shieldBack' });
      shield = Math.min(most, shield + most * stat('shieldRecharge') * SECONDS * worn());
      if (shield >= most) fire('shieldFull');
    }
    const grows = regen() * recovery() * SECONDS;
    if (onlyShield) shield = Math.min(most, shield + grows); else if (hp < maxHp()) hp = Math.min(maxHp(), hp + grows);
    let lost = burns; let seeping = 0;
    if (delayed > 0) { seeping = Math.min(delayed, Math.max(delayed * TUNING.delayDrips, TUNING.delayLeast)); delayed -= seeping; lost += seeping; }
    if (suffers('bleeding')) lost += TUNING.ailments.bleeding.perSecond * SECONDS;
    if (suffers('scorched')) lost += TUNING.ailments.scorched.perSecond * SECONDS;
    if (figures && lost > 0) events.push({ type: 'seeped', hp: lost, delayed: seeping });
    if (lost > 0) { if (onlyShield) shield = Math.max(0, shield - lost); else loseLife(lost); }
  }
  /** Everything that lasts counts down here and nowhere else. */
  function endTurn(): void {
    const less = (left: number): number => Math.max(0, left - TICKS_PER_TURN);
    figures?.endTurn();
    evadeFor = less(evadeFor); guardFor = less(guardFor); standFor = less(standFor);
    if (guardFor <= 0) riposte = undefined;
    if (litFor > 0) { litFor = less(litFor); if (litFor <= 0) { if (!figures) events.push({ type: 'chainLost' }); lit = []; farther = []; chainSteps = 0; } }
    const slowed = suffers('chilled') ? TUNING.ailments.chilled.speed : 1;
    for (const holder of holders) {
      holder.locked = less(holder.locked);
      if (holder.charges >= holder.most) continue;
      holder.wait -= TICKS_PER_TURN * slowed;
      if (holder.wait <= 0) { holder.charges++; holder.wait = holder.charges < holder.most ? cooldownOf(holder) : 0; }
    }
    let ended = false;
    for (const [id, one] of buffs) { one.left = less(one.left); if (one.left <= 0) { buffs.delete(id); ended = true; } }
    if (ended) numbers.setBuffs([...buffs.values()]);
    if (dodges < stat('dodgeCharges')) { dodgeWait += TICKS_PER_TURN; if (dodgeWait >= stat('dodgeRecharge') * TICKS_PER_SECOND) { dodges++; dodgeWait = 0; } }
    for (const [id, left] of ailments) if (left <= TICKS_PER_TURN) ailments.delete(id); else ailments.set(id, less(left));
    for (const foe of foes) {
      if (foe.hp <= 0) {
        if (foe.fellAt > 0) for (const { ticks } of bossRules('fallenReturns')) if (tick - foe.fellAt >= ticks) { foe.hp = foe.maxHp * TUNING.reviveShare; foe.fellAt = 0; }
        continue;
      }
      foe.brokenFor = less(foe.brokenFor); foe.openFor = less(foe.openFor); foe.readyFor = less(foe.readyFor); foe.extraFor = less(foe.extraFor);
      if (foe.extraFor <= 0) foe.extraArmor = 0;
      for (const [id, on] of foe.statuses) {
        if (rule('statusStays').some(({ params }) => params.status === id)) continue;
        on.left = less(on.left);
        if (on.left <= 0) foe.statuses.delete(id);
      }
    }
    announce();
  }
  function hitsLand(): void {
    const now = landings.filter((one) => one.left <= 0);
    landings = landings.filter((one) => one.left > 0);
    for (const one of landings) one.left--;
    for (const one of now) {
      if (one.foe.hp <= 0) continue;
      land(one);
      if (one.last) {
        one.foe.weakened = 0;
        if (one.def.onLand && one.cast.landed) bossSteps(one.def.onLand, one.foe);
        if (one.def.opening) open(one.def, one.foe);
      }
    }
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

  function turnNumber(): number { return Math.floor(tick / TICKS_PER_TURN) + 1; }
  /** Events that belong to the first step of the next turn. The state shows what they tell already. */
  let early: FightEvent[] = [];

  function step(asked: readonly Command[] = []): readonly FightEvent[] {
    if (result) return [];
    events = [];
    snapshot = undefined;
    const at = tick % TICKS_PER_TURN;
    let move: Move | undefined;
    for (const command of asked) {
      if (command.do === 'giveUp') { commands.push({ tick, command }); finish('gaveUp'); return events; }
      if (command.do === 'target') {
        const found = foes.findIndex((foe) => foe.def.id === command.foe && foe.hp > 0);
        if (found >= 0) { commands.push({ tick, command }); target = found; }
      } else move ??= command;
    }
    if (at === 0) {
      // What is not possible costs nothing: the turn has not begun yet.
      if (move && !possible(move)) return events;
      if (move) commands.push({ tick, command: move });
      events.push({ type: 'turn', number: turnNumber() }, ...early);
      early = [];
      make(move ?? { do: 'rest' });
    }
    if (casting && at >= casting.at) { const { run: happen } = casting; casting = undefined; happen(); }
    if (at === AT.basic) basicAttack();
    if (at === AT.attack) release();
    if (landings.length > 0) hitsLand();
    if (at === AT.upkeep) upkeep();
    if (tick > 0) fire('everyTicks', (moment) => tick % moment.ticks === 0);
    falls();
    tick++;
    if (lifeLeft() <= 0) finish('won');
    else if (hp <= 0) finish('fell');
    else if (tick >= timeLimit) finish('timeUp');
    else if (tick % TICKS_PER_TURN === 0) endTurn();
    return events;
  }

  // ---- What the screens see

  let snapshot: FightState | undefined;
  function slotState(holder: Holder): SlotState {
    const price = plan(holder);
    const why = notNow(holder, price);
    return {
      ability: holder.ability.id, charges: holder.charges, wait: holder.charges >= 1 ? 0 : Math.ceil(holder.wait / TICKS_PER_TURN) * TICKS_PER_TURN,
      cost: { breath: price.breath, focus: price.focus },
      ...(why ? { notNow: why } : {}), ...(holder.locked > 0 ? { lockedFor: holder.locked } : {}),
      ...(figures ? { shape: { signs: holder.signs, finishes: price.made.map(({ id }) => id) } } : {}),
      ...(seenThrough(holder) > 0 ? { read: seenThrough(holder) } : {}),
    };
  }
  function coming(): ComingAttack[] {
    const list: ComingAttack[] = [];
    const at = tick % TICKS_PER_TURN;
    const first = (def: AttackDef): number => AT.attack + (def.hits[0]?.at ?? 0);
    if (announced) list.push({ attack: announced.def.id, foe: doer(announced.actor).def.id, lands: announced.gathers * TICKS_PER_TURN + first(announced.def) - at, planned: false, ...(figures && announced.gathers === 0 && announced.def.hits.length > 0 ? { blow: blowOf(announced.def, doer(announced.actor)) } : {}) });
    // The same order in which `announce` will come to them.
    const seen = actors.map((actor) => actor.at);
    let next = nextActor;
    let gathering = announced?.gathers ?? 0;
    for (let turn = 1; list.length < PLANNED && turn <= PLANNED + 1; turn++) {
      const index = actorFrom(next, (foe) => turn > 1 || !foe.skips);
      if (index < 0) continue;
      next = (index + 1) % actors.length;
      const actor = actors[index]!;
      const { def, fork } = scripted(actor, seen[index]!++);
      gathering += def.gathers ?? 0;
      list.push({ attack: def.id, foe: doer(actor).def.id, lands: (turn + gathering) * TICKS_PER_TURN - at + first(def), planned: true, ...(fork ? { fork } : {}) });
    }
    return list;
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
      ...(foe.extraFor > 0 ? { platedFor: foe.extraFor } : {}), ...(foe.weakened > 0 ? { weakened: foe.weakened } : {}),
      statuses: [...foe.statuses].map(([status, on]) => ({ status, stacks: on.stacks, ticks: on.left })),
      buildUp: buildUps,
    };
  }
  function look(): FightState {
    const next = litFor > 0 ? lit[0]?.place : undefined;
    return {
      tick, turn: { number: Math.floor(tick / TICKS_PER_TURN) + 1, choosing: !result && tick % TICKS_PER_TURN === 0 }, timeLeft: Math.max(0, timeLimit - tick), phase,
      hp: Math.max(0, hp), maxHp: maxHp(), shield, maxShield: maxShield(), delayed,
      breath, maxBreath: stat('maxBreath'), focus: onePool ? breath : focus, maxFocus: onePool ? stat('maxBreath') : stat('maxFocus'),
      critMeter, evasionMeter, dodges, nextDodge: nextDodge(),
      dodgeTicks: TICKS_PER_TURN + rule('allByHand').reduce((sum, one) => sum + one.params.extraTicks, 0),
      evadeFor, guardFor, busyFor: tick % TICKS_PER_TURN === 0 ? 0 : TICKS_PER_TURN - tick % TICKS_PER_TURN,
      elements: row.map((element, place) => {
        const [upper, lower] = holders.filter((one) => one.place === place).map(slotState);
        return { element, fatigue: fatigue[place]!, slots: [upper!, lower!] as const };
      }),
      chain: {
        steps: chainSteps, ticks: litFor, also: litFor > 0 ? lit.slice(1).map((one) => one.place) : [],
        ...(next === undefined ? {} : { next }),
      },
      burst: burst >= 1 - 1e-9 ? 1 : burst,
      ...(figures ? {
        ...figures.look(),
        shapes: { dodge: shapeOf(signsOf('dodge', countsAs)), rest: shapeOf(signsOf('rest', countsAs)), burst: shapeOf(signsOf('burst', countsAs)) },
      } : {}),
      ailments: [...ailments].map(([ailment, ticks]) => ({ ailment, ticks })),
      buffs: [...buffs].map(([id, one]) => ({ id, stacks: one.stacks, ticks: one.left })),
      foes: foes.map(foeState), target: foes[target]!.def.id, coming: coming(),
      ...(result ? { result } : {}),
    };
  }

  function keep(): () => void {
    const numbersThen = [
      hp, shield, delayed, breath, focus, focusGathered, critMeter, evasionMeter, dodges, dodgeWait, evadeFor, guardFor, guardShare,
      unhurt, borrowed, standFor, chainSteps, litFor, skips, burst, lastUsed, phase, target, nextActor, reactedIn, tick,
    ] as const;
    const othersThen = [riposte, guardAbout, hurtNow, stood, lit, farther, result, early] as const;
    const announcedThen = announced && { ...announced };
    const tiredThen = [...fatigue];
    const said = [...commands];
    const suffering = [...ailments];
    const buffsThen = [...buffs].map(([id, one]) => [id, { ...one }] as const);
    const held = holders.map(({ charges, wait, locked, usedIn }) => ({ charges, wait, locked, usedIn }));
    const seen = numbers.triggers.map(({ seen, done, readyAt }) => ({ seen, done, readyAt }));
    const places = actors.map(({ at }) => at);
    const bodies = foes.map((foe) => ({ ...foe, statuses: [...foe.statuses].map(([id, on]) => [id, { ...on }] as const), built: [...foe.built] }));
    const figuresBack = figures?.keep();
    return () => {
      [
        hp, shield, delayed, breath, focus, focusGathered, critMeter, evasionMeter, dodges, dodgeWait, evadeFor, guardFor, guardShare,
        unhurt, borrowed, standFor, chainSteps, litFor, skips, burst, lastUsed, phase, target, nextActor, reactedIn, tick,
      ] = numbersThen;
      [riposte, guardAbout, hurtNow, stood, lit, farther, result] = othersThen;
      early = [...othersThen[7]];
      announced = announcedThen && { ...announcedThen };
      landings = []; casting = undefined; snapshot = undefined;
      tiredThen.forEach((value, i) => { fatigue[i] = value; });
      commands.splice(0, commands.length, ...said);
      refill(ailments, suffering);
      const buffed = buffs.size > 0 || buffsThen.length > 0;
      refill(buffs, buffsThen.map(([id, one]) => [id, { ...one }] as const));
      if (buffed) numbers.setBuffs([...buffs.values()]);
      held.forEach((one, i) => Object.assign(holders[i]!, one));
      seen.forEach((one, i) => Object.assign(numbers.triggers[i]!, one));
      places.forEach((at, i) => { actors[i]!.at = at; });
      bodies.forEach(({ statuses: on, built, ...plain }, i) => {
        const foe = foes[i]!;
        Object.assign(foe, plain);
        refill(foe.statuses, on.map(([id, one]) => [id, { ...one }] as const));
        refill(foe.built, built);
      });
      figuresBack?.();
    };
  }

  // Before the first turn: what a build brings along, and his first attack.
  for (const holder of holders) {
    holder.out = (holder.which === 1 && hasRule('oneAbilityEach')) || bossRules('elementOut').some((one) => one.element === holder.ability.element);
  }
  fire('fightStart');
  early.push(...events);
  if (opponent.phases[0]) announce();

  return {
    get state() { return (snapshot ??= look()); },
    commands, step, keep,
    stat: (id) => (id === 'maxHp' ? maxHp() : id === 'maxShield' ? maxShield() : id === 'regen' ? regen() : stat(id)),
  };
}
