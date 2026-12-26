/**
 * A small working version of the fight, to test the rules before anyone builds on them.
 * It knows only what `data.ts` uses. The real engine in `src/fight` replaces it.
 */
import type {
  AbilityDef, DamageType, ElementId, FightResult, LinkDef, PlainStat, PlayerStep, StatusId,
} from '../../src/contracts/fight/index.ts';
import { AILMENT_IDS, LONGEST_FIGHT } from '../../src/contracts/fight/index.ts';
import { abilities, BASE, bursts, elements, links, reactions, statuses, type TimedAttack, type TimedBoss, type TimedStyle } from './data.ts';

export interface Fighter {
  row: readonly ElementId[];
  /** Two per place. */
  picks: readonly (readonly [string, string])[];
  stats: Partial<Record<PlainStat | 'resistAll', number>>;
}
export interface Weight { hp: number; damage: number }
export interface Outcome extends FightResult {
  fullChains: number; reactions: number; answered: number; asked: number;
  /** Damage per layer, and what reached life. */
  layers: Record<'evasion' | 'guard' | 'armor' | 'resist' | 'delay' | 'shield' | 'hp', number>;
}

const by = <T extends { id: string }>(list: readonly T[]) => new Map(list.map((one) => [one.id, one]));
const ABILITY = by(abilities);
const BURST = by(bursts);
const ELEMENT = by(elements);
const LINK = by(links as readonly (LinkDef & { id: string })[]);
const STATUS = by(statuses);
const STATUS_OF = new Map(statuses.map((one) => [one.type, one]));
const isDefence = (a: AbilityDef) => a.steps.some((s) => s.do === 'evade' || s.do === 'guard');
const isHeal = (a: AbilityDef) => a.tags.includes('heal');
const interrupts = (a: AbilityDef) => a.steps.some((s) => s.do === 'interrupt');

interface Foe { hp: number; max: number; armor: number; extra: number; extraFor: number; resist: Partial<Record<DamageType, number>>; needs: Partial<Record<StatusId, number>>; balance: number; maxBalance: number; broken: number; open: number; openBonus: number; built: Map<StatusId, number>; on: Map<StatusId, { stacks: number; left: number; dps: number }> }

export function fight(fighter: Fighter, boss: TimedBoss, weight: Weight, style: TimedStyle): Outcome {
  const stat = { ...BASE, resistAll: 0 } as Record<PlainStat | 'resistAll', number>;
  for (const [key, value] of Object.entries(fighter.stats)) stat[key as PlainStat] += value as number;
  stat.delay = Math.min(stat.delay, 0.6); stat.evasion = Math.min(stat.evasion, 0.6); stat.resistAll = Math.min(stat.resistAll, 0.75);
  stat.shieldWait = Math.max(stat.shieldWait, 2); stat.fatigueGain = Math.max(stat.fatigueGain, 0.3); stat.dodgeRecharge = Math.max(stat.dodgeRecharge, 6);
  const buffs = new Map<string, { stat: PlainStat; value: number; left: number }>();
  const now = (key: PlainStat): number => { let more = 1; let plus = 0; for (const b of buffs.values()) if (b.stat === key) { if (stat[key] === 0) plus += b.value; else more += b.value; } return stat[key] * more + plus; };

  const foes: Foe[] = boss.foes.map((f) => ({ hp: f.hp * weight.hp, max: f.hp * weight.hp, armor: f.armor, extra: 0, extraFor: 0, resist: f.resist, needs: f.statusNeeds ?? {}, balance: f.balance, maxBalance: f.balance, broken: 0, open: 0, openBonus: 0, built: new Map(), on: new Map() }));
  const total = foes.reduce((sum, f) => sum + f.max, 0);
  const left = () => foes.reduce((sum, f) => sum + Math.max(0, f.hp), 0);
  let target = 0;
  let hp = stat.maxHp, shield = stat.maxShield, delayed = 0, breath = stat.maxBreath, focus = stat.startFocus, focusTotal = 0;
  let crit = 0, evasion = 0, dodges = stat.dodgeCharges, dodgeWait = 0, evade = 0, guard = 0, guardShare = 0, busy = 0, basic = 0, unhurt = 99;
  let riposte: readonly PlayerStep[] = [];
  let bleeding = 0, exposed = 0;
  let next = -1, lit = 0, steps = 0, burst = 0, lastUsed = -1;
  const slots = fighter.picks.flatMap((pair, place) => pair.map((id) => ({ ability: ABILITY.get(id)!, place, wait: 0, locked: 0 })));
  const tired = fighter.row.map(() => 0);
  let casting: { run: () => void; left: number } | undefined;
  const out: Outcome = { won: false, reached: 0, hpLeft: 0, ticks: 0, why: 'timeUp', fullChains: 0, reactions: 0, answered: 0, asked: 0, layers: { evasion: 0, guard: 0, armor: 0, resist: 0, delay: 0, shield: 0, hp: 0 } };
  const attacks = by(boss.attacks);
  let at = 0, pause = 20, phase = 0;
  let current: { def: TimedAttack; windup: number; since: number; answered: boolean; pressAt: number; stored: number } | undefined;
  let hitQueue: { in: number; damage: number; type: DamageType; def: TimedAttack }[] = [];
  let ready = 0, stored = 0;
  const rule = <R extends string>(name: R) => boss.rules.find((r) => r.rule === name)?.params as Record<string, number> | undefined;
  const phaseRule = (name: string) => boss.phases[phase]!.rules?.some((r) => r.rule === name) ?? false;
  const hidden = () => { const h = rule('hiddenUntilFocus'); return h ? focusTotal < h['amount']! : false; };

  const gainFocus = (n: number) => { const g = n * stat.focusGain; focus = Math.min(stat.maxFocus, focus + g); focusTotal += g; };
  const heal = (n: number) => { hp = Math.min(stat.maxHp, hp + n * stat.healPower); };

  function strike(f: Foe, type: DamageType, raw: number, breaks: number, builds: number, canCrit = true): void {
    if (f.hp <= 0 || hidden()) return;
    let damage = raw;
    if (canCrit) { crit += stat.critChance; if (crit >= 1) { crit -= 1; damage *= 1 + stat.critDamage; gainFocus(3); } }
    const soft = 1 - (f.on.get('cracked')?.stacks ?? 0) * STATUS.get('cracked')!.perStack.softens!;
    if (type === 'impact') { const armor = (f.armor + f.extra) * soft * Math.max(0, 1 - stat.armorPierce); damage *= 1 - armor / (armor + 150); }
    const r = f.resist[type] ?? 0;
    damage *= 1 - (r > 0 ? r * soft * Math.max(0, 1 - stat.resistPierce) : r);
    if (f.broken > 0) damage *= 1.35;
    if (f.open > 0) damage *= 1 + f.openBonus;
    f.hp -= damage;
    if (ready > 0) stored += damage * (rule('returnsWhileReady')?.['share'] ?? 0);
    f.balance -= breaks * stat.breakPower;
    if (f.balance <= 0 && f.broken <= 0) { f.broken = 40; f.balance = f.maxBalance; if (current && f === foes[target]) { current = undefined; pause = 30; } }
    const s = STATUS_OF.get(type)!;
    build(f, s.id, raw * builds * stat.statusPower);
  }
  function build(f: Foe, id: StatusId, amount: number): void {
    const def = STATUS.get(id)!;
    let sum = (f.built.get(id) ?? 0) + amount;
    const need = def.threshold * (f.needs[id] ?? 1) * (1 + Math.max(0, f.resist[def.type] ?? 0));
    if (sum >= need) {
      sum = 0;
      const old = f.on.get(id);
      f.on.set(id, { stacks: Math.min(def.maxStacks, (old?.stacks ?? 0) + 1), left: def.ticks * stat.statusDuration, dps: (def.perStack.damage ?? 0) * (now('power') + now('abilityPower')) / 2 });
      for (const reaction of reactions) {
        const other = reaction.of[0] === id ? reaction.of[1] : reaction.of[1] === id ? reaction.of[0] : undefined;
        if (!other || !f.on.has(other)) continue;
        const rich = 1 + (f.on.get('seasoned')?.stacks ?? 0) * 0.3;
        f.on.delete(id); f.on.delete(other);
        out.reactions++;
        run(reaction.steps, rich, 0, foes.indexOf(f), false);
        break;
      }
    }
    f.built.set(id, sum);
  }
  function run(list: readonly PlayerStep[], strength: number, place: number, aim: number, canBuild = true): void {
    for (const s of list) switch (s.do) {
      case 'damage': {
        const raw = ((s.amount.base ?? 0) + (s.amount.power ?? 0) * now('power') + (s.amount.abilityPower ?? 0) * now('abilityPower')) * strength;
        const who = s.to === 'all' ? foes.filter((f) => f.hp > 0) : [foes[aim]!];
        for (const f of who) for (let i = 0; i < (s.hits ?? 1); i++) {
          const bonus = s.perStatus ? 1 + (f.on.get(s.perStatus.status)?.stacks ?? 0) * s.perStatus.bonus : 1;
          strike(f, s.type, raw * bonus * (s.to === 'all' && who.length > 1 ? 0.45 : 1), (s.breaks ?? 1) * 3, canBuild ? s.builds ?? 1 : 0);
        }
        break;
      }
      case 'burstStatus': { const f = foes[aim]!; for (const id of ['burning', 'poisoned'] as const) { const on = f.on.get(id); if (on) { strike(f, STATUS.get(id)!.type, on.dps * on.stacks * on.left / 10 * s.factor, 0, 0); f.on.delete(id); } } break; }
      case 'evade': evade = Math.max(evade, s.ticks); break;
      case 'guard': guard = s.ticks; guardShare = Math.min(0.95, s.share + stat.guardPower); riposte = s.riposte ?? []; break;
      case 'interrupt': if (current && (current.def.answers.interrupt ?? 9) <= s.strength) { current = undefined; pause = 20; out.answered++; gainFocus(10); } break;
      case 'heal': heal(((s.amount.base ?? 0) + (s.amount.abilityPower ?? 0) * now('abilityPower')) * strength); break;
      case 'shield': shield = Math.min(Math.max(stat.maxShield, 300), shield + (s.amount.abilityPower ?? 0) * now('abilityPower') * strength); break;
      case 'clearDelayed': heal(delayed * s.share * (s.heals ?? 0)); delayed *= 1 - s.share; break;
      case 'gain': if (s.resource === 'breath') breath = Math.min(stat.maxBreath, breath + s.amount); else gainFocus(s.amount); break;
      case 'rest': {
        if (s.element === 'all') tired.forEach((t, i) => { tired[i] = Math.max(0, t - s.share); });
        else { const i = s.element === 'mostTired' ? tired.indexOf(Math.max(...tired)) : place; tired[i] = Math.max(0, tired[i]! - s.share); }
        break;
      }
      case 'buff': for (const e of s.effects) if (e.kind === 'stat') buffs.set(s.id + e.stat, { stat: e.stat as PlainStat, value: e.value, left: s.ticks }); break;
      default: throw new Error(`The proof does not know ${s.do}`);
    }
  }
  function usable(i: number): boolean {
    const s = slots[i]!;
    const linked = s.place === next && lit > 0 && !phaseRule('linksOff') ? LINK.get(ELEMENT.get(fighter.row[(s.place + 3) % 4]!)!.link)!.gives : undefined;
    const cost = (s.ability.cost.breath ?? 0) * Math.max(0, 1 + (linked?.cost ?? 0) * stat.linkPower);
    return busy <= 0 && s.wait <= 0 && s.locked <= 0 && breath >= cost && focus >= (s.ability.cost.focus ?? 0) && tired[s.place]! < 1;
  }
  function use(i: number): void {
    const { ability, place } = slots[i]!;
    const linked = place === next && lit > 0;
    const link = linked && !phaseRule('linksOff') ? LINK.get(ELEMENT.get(fighter.row[(place + 3) % 4]!)!.link)!.gives : undefined;
    const lp = stat.linkPower;
    breath -= (ability.cost.breath ?? 0) * Math.max(0, 1 + (link?.cost ?? 0) * lp);
    focus -= ability.cost.focus ?? 0;
    const strength = (1 + (link?.strength ?? 0) * lp) * (1 - 0.5 * tired[place]!);
    slots[i]!.wait = ability.cooldown * Math.max(0.2, 1 + (link?.cooldown ?? 0) * lp) / (1 + now('haste'));
    tired[place] = Math.min(1, tired[place]! + ability.fatigue * stat.fatigueGain * Math.max(0, 1 + (link?.fatigue ?? 0) * lp) * (phaseRule('tiring') ? 1.5 : 1));
    steps = linked ? steps + 1 : 1;
    if (steps >= 4) { steps = 0; out.fullChains++; burst = Math.min(1, burst + 0.34); gainFocus(10); }
    next = (place + 1) % 4; lit = stat.chainTime * 10; lastUsed = i;
    const aim = target;
    const go = () => { run(ability.steps, strength, place, aim); if (link?.also) run(link.also, lp, place, aim); };
    busy = 8 + (ability.cast ?? 0);
    if (ability.cast) casting = { run: go, left: ability.cast }; else go();
  }
  function land(def: TimedAttack, type: DamageType, base: number): boolean {
    const anger = rule('fallenAnger'); const fallen = foes.filter((f) => f.hp <= 0).length;
    let damage = base * weight.damage * (1 + (anger ? anger['damage']! * fallen : 0));
    if (damage <= 0) return false;
    const drowsy = Math.max(...foes.map((f) => f.on.get('drowsy')?.stacks ?? 0));
    damage *= 1 - drowsy * 0.08;
    if (exposed > 0) damage *= 1.2;
    const past = def.ignores ?? [];
    if (def.answers.evade && evade > 0) { out.layers.evasion += damage; gainFocus(4); return false; }
    if (def.answers.evade && def.weight === 'minor' && !past.includes('evasion')) { evasion += stat.evasion; if (evasion >= 1) { evasion -= 1; out.layers.evasion += damage; gainFocus(3); return false; } }
    if (def.answers.guard && guard > 0) { out.layers.guard += damage * guardShare; damage *= 1 - guardShare; if (riposte.length) { const r = riposte; riposte = []; run(r, 1, 0, target); } gainFocus(4); }
    if (type === 'impact' && !past.includes('armor')) { const stop = damage * Math.min(0.85, stat.armor / (stat.armor + 2.2 * damage)); out.layers.armor += stop; damage -= stop; }
    if (type !== 'impact') { const stop = damage * stat.resistAll; out.layers.resist += stop; damage -= stop; }
    if (!past.includes('delay')) { const later = damage * stat.delay; out.layers.delay += later; delayed += later; damage -= later; }
    if (!past.includes('shield')) { const stop = Math.min(shield, damage); out.layers.shield += stop; shield -= stop; damage -= stop; }
    out.layers.hp += damage; hp -= damage; unhurt = 0;
    return true;
  }

  const wobble = (n: number) => { const x = Math.imul(n * 7919 + at * 104729 + 13, 2654435761) >>> 0; return (x / 4294967296 - 0.5) * style.reaction; };
  const answersReady = (def: TimedAttack): number | 'dodge' | undefined => {
    if (def.answers.interrupt) { const i = slots.findIndex((s, k) => interrupts(s.ability) && usable(k)); return i < 0 ? undefined : i; }
    for (let i = 0; i < slots.length; i++) if (usable(i) && slots[i]!.ability.steps.some((s) => (s.do === 'guard' && def.answers.guard) || (s.do === 'evade' && def.answers.evade))) return i;
    return def.answers.evade && dodges > 0 ? 'dodge' : undefined;
  };
  function think(tick: number): void {
    if (style.answers && current && !current.answered && current.def.weight !== 'minor' && tick >= current.since + style.reaction) {
      const interrupt = current.def.answers.interrupt !== undefined;
      if (interrupt || tick >= current.pressAt) {
        const how = busy > 0 ? undefined : answersReady(current.def);
        if (how === 'dodge') { dodges--; evade = 20; current.answered = true; out.answered++; return; }
        if (how !== undefined) { current.answered = true; if (!interrupt) out.answered++; use(how); return; }
      }
      // Nothing long just before the blow.
      if (!interrupt && (current.def.answers.evade || current.def.answers.guard) && current.pressAt - tick < 9 && tick <= current.pressAt + 5 && answersReady(current.def) !== undefined) return;
    }
    if (busy > 0) return;
    if (style.answers && ready > 0) return;
    if (burst >= 1) { burst = 0; busy = 10; run(BURST.get(`burst-${fighter.row[3]}`)!.steps, 1, 3, target); return; }
    if (foes.length > 1 && tick % 10 === 0) {
      // Whoever is weakest against what this row does, and closest to falling.
      let best = Infinity;
      foes.forEach((f, i) => { if (f.hp <= 0) return; const r = fighter.row.reduce((sum, e) => sum + Math.max(0, f.resist[ELEMENT.get(e)!.type] ?? 0), 0); const score = f.hp * (1 + (style.answers ? r : 0)); if (score < best) { best = score; target = i; } });
    }
    let choice = -1, best = -Infinity;
    for (let i = 0; i < slots.length; i++) {
      if (!usable(i)) continue;
      const { ability, place } = slots[i]!;
      let score = ability.tags.includes('heavy') ? 3 : ability.tags.includes('support') ? 2.5 : 2;
      if (style.answers) {
        if (isDefence(ability)) continue;
        if (interrupts(ability) && boss.attacks.some((a) => a.answers.interrupt) && !(current?.def.answers.interrupt)) score -= 1.5;
        if (isHeal(ability)) score = hp < stat.maxHp * 0.65 || (ability.steps.some((s) => s.do === 'clearDelayed') && delayed > stat.maxHp * 0.15) ? 6 : ability.id === 'nap' && Math.max(...tired) > 0.7 ? 3 : -3;
        if (ability.steps.some((s) => s.do === 'gain' && s.resource === 'breath') && breath < 40) score += 3;
        if (tired[place]! > 0.75) score -= 2;
        if (score < 0) continue;
      } else score = 1 + ((i * 31 + tick * 17) % 97) / 97;
      if (style.chains && lit > 0 && place === next) score += 3;
      if (score > best) { best = score; choice = i; }
    }
    if (choice >= 0) use(choice);
  }

  const limit = Math.min(boss.timeLimit, LONGEST_FIGHT);
  for (let tick = 0; tick < limit; tick++) {
    out.ticks = tick + 1;
    breath = Math.min(stat.maxBreath, breath + stat.breathRegen / 10);
    if (busy > 0) busy--; if (evade > 0) evade--; if (guard > 0) guard--; if (exposed > 0) exposed--;
    if (lit > 0 && --lit <= 0) steps = 0;
    for (const s of slots) { if (s.wait > 0) s.wait--; if (s.locked > 0) s.locked--; }
    for (let i = 0; i < 4; i++) tired[i] = Math.max(0, tired[i]! - stat.fatigueRecovery / 10);
    for (const [key, b] of buffs) if (--b.left <= 0) buffs.delete(key);
    if (dodges < stat.dodgeCharges && ++dodgeWait >= stat.dodgeRecharge * 10) { dodges++; dodgeWait = 0; }
    unhurt += 0.1;
    if (unhurt >= stat.shieldWait && shield < stat.maxShield) shield = Math.min(stat.maxShield, shield + stat.maxShield * stat.shieldRecharge / 10);
    hp = Math.min(stat.maxHp, hp + now('regen') / 10);
    if (delayed > 0) { const now10 = Math.max(delayed / 60, 0.5); const n = Math.min(delayed, now10); delayed -= n; hp -= n; }
    if (bleeding > 0) { bleeding--; hp -= 2 * weight.damage; }
    for (const f of foes) {
      if (f.hp <= 0) continue;
      if (f.broken > 0) f.broken--; if (f.open > 0) f.open--; if (f.extraFor > 0 && --f.extraFor === 0) f.extra = 0;
      for (const [id, on] of f.on) {
        if (on.dps > 0) f.hp -= on.dps * on.stacks / 10 * (1 - (f.resist[STATUS.get(id)!.type] ?? 0));
        if (--on.left <= 0) f.on.delete(id);
      }
    }
    if (casting && --casting.left <= 0) { casting.run(); casting = undefined; }

    // The boss.
    while (phase + 1 < boss.phases.length && left() / total <= boss.phases[phase + 1]!.from) { phase++; at = 0; }
    const speed = 1 + (rule('fallenAnger')?.['speed'] ?? 0) * foes.filter((f) => f.hp <= 0).length;
    if (ready > 0) ready--;
    if (current) {
      if (--current.windup <= 0) {
        const def = current.def;
        def.hits.forEach((h, i) => hitQueue.push({ in: h.at, damage: h.damage + (i === 0 ? stored / weight.damage / def.hits.length : 0), type: h.type, def }));
        if (def.hits.length) stored = 0;
        for (const s of def.always ?? []) {
          if (s.do === 'lock' && lastUsed >= 0) slots[lastUsed]!.locked = s.ticks;
          if (s.do === 'armorFoe') { foes[0]!.extra = s.armor; foes[0]!.extraFor = s.ticks; }
        }
        if (def.id === 'ready-stance') ready = 30;
        pause = def.recovery + boss.phases[phase]!.between + (def.hits.at(-1)?.at ?? 0);
        if (def.opening) for (const f of foes) { f.open = def.opening.ticks; f.openBonus = def.opening.bonus; }
        current = undefined;
      }
    } else if (--pause <= 0 && (foes[target]!.broken <= 0 || foes.length > 1)) {
      const script = boss.phases[phase]!.script;
      const def = attacks.get(script[at % script.length]!)!;
      at++;
      const slow = 1 + Math.max(...foes.map((f) => f.on.get('soaked')?.stacks ?? 0)) * 0.1;
      const windup = Math.round(def.windup * slow / speed);
      const answerable = def.answers.evade || def.answers.guard || def.answers.interrupt;
      if (def.weight !== 'minor' && answerable) out.asked++;
      current = { def, windup, since: tick, answered: false, pressAt: tick + windup - 10 + wobble(tick), stored: 0 };
    }
    const landing = hitQueue.filter((h) => h.in <= 0);
    hitQueue = hitQueue.filter((h) => h.in > 0);
    for (const h of hitQueue) h.in--;
    for (const h of landing) if (land(h.def, h.type, h.damage)) for (const s of h.def.onLand ?? []) {
      if (s.do === 'drain') { if (s.resource === 'focus') focus = Math.max(0, focus - s.amount); else breath = Math.max(0, breath - s.amount); }
      if (s.do === 'tire') tired.forEach((t, i) => { tired[i] = Math.min(1, t + s.share); });
      if (s.do === 'ailment') { if (s.ailment === AILMENT_IDS[0]) bleeding = s.ticks; if (s.ailment === 'exposed') exposed = s.ticks; }
    }

    // The player.
    basic += now('attackSpeed') / 10;
    if (basic >= 1 && !(style.answers && ready > 0)) { basic -= 1; const lead = ELEMENT.get(fighter.row[0]!)!; if (hidden()) gainFocus(2); strike(foes[target]!, lead.type, lead.lead.power * now('power'), 1, 0.6); run(lead.lead.onHit, 1, 0, target); }
    think(tick);
    if (foes[target]!.hp <= 0) { const other = foes.findIndex((f) => f.hp > 0); if (other >= 0) target = other; }
    if (left() <= 0) { out.won = true; out.why = 'won'; break; }
    if (hp <= 0) { out.why = 'fell'; break; }
  }
  out.reached = out.won ? 1 : 1 - left() / total;
  out.hpLeft = out.won ? Math.max(0, hp) / stat.maxHp : 0;
  return out;
}
