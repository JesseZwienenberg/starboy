/**
 * A made-up fight against the Tennisser, only to look at the picture without the engine.
 * It knows no rules worth mentioning: the boss follows his script and the player answers on a fixed plan.
 */
import type {
  AbilityDef, AttackDef, DamageType, FightEvent, FightLoadout, FightState, OpponentDef, StatusId,
} from '../../contracts/fight/index.ts';
import { abilities, bosses } from '../../../tools/fight-proof/data.ts';

export type Answer = 'evade' | 'guard' | 'nothing';

const byId = (id: string): AbilityDef => abilities.find((one) => one.id === id)!;
export const loadout: FightLoadout = {
  row: ['vibora', 'swimmer', 'smith', 'cook'],
  abilities: [[byId('sting'), byId('smash-return')], [byId('wave'), byId('dive')], [byId('hammer'), byId('anvil-guard')], [byId('pepper'), byId('broth')]],
  effects: [],
};

export function mockFight(answer: Answer, script?: readonly string[], id = 'tennis-player'): { opponent: OpponentDef; step(): { state: FightState; events: FightEvent[] } } {
  const opponent = bosses.find((boss) => boss.id === id)!;
  const order = script ?? opponent.phases[0]!.script;
  let tick = 0, at = 0, wait = 8, hp = 1000, shield = 300, foeHp = opponent.foes[0]!.hp, evade = 0, guard = 0, open = 0, ready = 0, stored = 0, crit = 0, chain = 0, place = 0;
  let current: { def: AttackDef; lands: number } | undefined;
  let hits: { in: number; def: AttackDef; damage: number; type: DamageType }[] = [];
  const statuses = new Map<StatusId, { stacks: number; ticks: number }>();
  const types: Record<string, DamageType> = { vibora: 'venom', swimmer: 'water', smith: 'impact', cook: 'spice' };
  const left: Record<string, StatusId> = { venom: 'poisoned', water: 'soaked', impact: 'cracked', spice: 'seasoned' };

  return {
    opponent,
    step() {
      const events: FightEvent[] = [];
      tick++;
      const hurtBoss = (type: DamageType, amount: number, ability?: string): void => {
        crit = (crit + 0.22) % 1;
        const doubled = crit < 0.22;
        const dealt = amount * (doubled ? 1.6 : 1) * (open > 0 ? 1.3 : 1);
        foeHp = Math.max(0, foeHp - dealt);
        if (ready > 0) stored += dealt * 0.3;
        events.push({ type: 'damage', to: 'body', amount: dealt, damage: type, crit: doubled, resisted: type === 'venom' ? 'weak' : 'normal', ...(ability && { ability }) });
      };
      evade = Math.max(0, evade - 1); guard = Math.max(0, guard - 1); open = Math.max(0, open - 1); ready = Math.max(0, ready - 1);
      if (tick % 12 === 0) hurtBoss('venom', 38);
      if (tick % 24 === 5) {
        const ability = loadout.abilities[place]![0];
        events.push({ type: 'used', ability: ability.id, slot: { place: place as 0, which: 0 }, linked: chain > 0 });
        const type = types[loadout.row[place]!]!;
        for (let i = 0; i < (ability.id === 'sting' ? 2 : 1); i++) hurtBoss(type, 260, ability.id);
        const status = left[type]!;
        const stacks = Math.min(3, (statuses.get(status)?.stacks ?? 0) + 1);
        statuses.set(status, { stacks, ticks: 90 });
        events.push({ type: 'status', status, foe: 'body', stacks });
        if (statuses.size === 3) { statuses.delete('soaked'); events.push({ type: 'reaction', reaction: 'undertow', foe: 'body' }); hurtBoss('venom', 420, ability.id); }
        place = (place + 1) % 4;
        chain = (chain + 1) % 4;
        events.push(chain === 0 ? { type: 'chainFull' } : { type: 'chain', steps: chain });
      }
      if (tick % 97 === 60) { hp = Math.min(1000, hp + 90); events.push({ type: 'healed', hp: 90 }); }
      for (const [status, one] of statuses) if (--one.ticks <= 0) statuses.delete(status);
      if (current) {
        if (--current.lands <= 0) {
          hits.push(...current.def.hits.map((hit) => ({ in: hit.at, def: current!.def, damage: hit.damage, type: hit.type })));
          if (current.def.motion === 'still') ready = 30; else stored = 0;
          if (current.def.opening) { open = current.def.opening.ticks; events.push({ type: 'opening', foe: 'body', ticks: open }); }
          wait = current.def.recovery + (current.def.hits.at(-1)?.at ?? 0) + 12;
          current = undefined;
        } else if (current.lands === 9 && current.def.weight !== 'minor' && current.def.hits.length) {
          if (answer === 'evade') evade = 20;
          if (answer === 'guard') { guard = 28; events.push({ type: 'used', ability: 'anvil-guard', slot: { place: 2, which: 1 }, linked: false }); }
        }
      } else if (--wait <= 0) {
        const def = opponent.attacks.find((attack) => attack.id === order[at % order.length])!;
        at++;
        current = { def, lands: def.windup };
        events.push({ type: 'windup', attack: def.id, foe: 'body', lands: def.windup });
      }
      for (const hit of hits.filter((one) => one.in <= 0)) {
        const { id, answers } = hit.def;
        if (evade > 0 && answers.evade) events.push({ type: 'answered', attack: id, how: 'evaded' });
        else {
          const guarded = guard > 0 && answers.guard;
          if (guarded) events.push({ type: 'answered', attack: id, how: 'guarded' });
          let damage = hit.damage * (guarded ? 0.2 : 0.8);
          const held = Math.min(shield, damage);
          shield -= held; damage -= held;
          if (held > 0 && shield === 0) events.push({ type: 'shieldBroken' });
          hp = Math.max(1, hp - damage);
          events.push({ type: 'hurt', attack: id, damage: hit.type, hp: damage, stopped: { shield: held, armor: hit.damage * 0.2 } });
        }
      }
      hits = hits.filter((one) => one.in-- > 0);
      const slot = { ability: 'sting', wait: 0, charges: 1 };
      const state: FightState = {
        tick, timeLeft: 2700 - tick, phase: 0, hp, maxHp: 1000, shield, maxShield: 300, delayed: 0, breath: 60, maxBreath: 100, focus: 40, maxFocus: 100,
        critMeter: crit, evasionMeter: 0, dodges: 2, nextDodge: 0, evadeFor: evade, guardFor: guard, busyFor: 0,
        elements: loadout.row.map((element) => ({ element, fatigue: 0.2, slots: [slot, slot] as const })),
        chain: { steps: chain, ...(chain > 0 && { next: place as 0 }), ticks: chain > 0 ? 40 : 0 }, burst: 0.3, ailments: [], buffs: [],
        foes: opponent.foes.map((foe) => ({ id: foe.id, hp: foeHp, maxHp: foe.hp, balance: 1, brokenFor: 0, openFor: open, readyFor: ready, stored, statuses: [...statuses].map(([status, one]) => ({ status, ...one })), buildUp: {} })),
        target: 'body', coming: current ? [{ attack: current.def.id, foe: 'body', lands: current.lands, planned: false }] : [],
      };
      return { state, events };
    },
  };
}
