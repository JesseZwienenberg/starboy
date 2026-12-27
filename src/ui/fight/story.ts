/** Tells one turn in a few short lines: what happened, and by what. Reads the events of the fight and nothing else. */
import type { AbilityId, AttackId, FightEvent } from '../../contracts/fight/index.ts';
import type { FightTexts } from '../../contracts/fight/texts.ts';
import { rounded, type Say } from './describe.ts';

export type Mood = 'you' | 'good' | 'bad' | 'gold' | 'soft';
export interface Line { mood: Mood; text: string; /** What a tap on it explains. */ about?: string; /** Your move or his attack. */ main?: true }

export interface Teller {
  t: Say;
  texts: FightTexts;
  abilityName(id: AbilityId): string;
  attackName(id: AttackId): string;
}

/** Less healing than this only distracts. */
const WORTH_TELLING = 10;

/** In the order in which it happened: your move, what goes by itself, his attack, and what that leads to. */
export function tellTurn(events: readonly FightEvent[], teller: Teller): Line[] {
  const { t, texts } = teller;
  const lines: Line[] = [];
  const damageBy = (id: string) => events.reduce((sum, event) => sum + (event.type === 'damage' && event.ability === id ? event.amount : 0), 0);
  const total = (type: 'healed' | 'hurt') => events.reduce((sum, event) => sum + (event.type === type ? event.hp : 0), 0);

  for (const event of events) if (event.type === 'figure') lines.push({ mood: 'gold', main: true, about: event.figure, text: t('story.figure', { name: texts.figures?.[event.figure]?.name ?? event.figure }) });

  // The move. Damage of an ability that answers comes later in the turn and still belongs to it.
  const used = events.find((event) => event.type === 'used');
  if (used?.type === 'used') {
    // What it sets off belongs to it as well: one move, one number.
    const own = damageBy(used.ability);
    const amount = own >= 1 ? own + damageBy('reaction') : own;
    const crit = events.some((event) => event.type === 'damage' && event.ability === used.ability && event.crit);
    const name = teller.abilityName(used.ability);
    lines.push({ main: true, mood: 'you', about: used.ability, text: amount >= 1 ? t(crit ? 'story.hits.crit' : 'story.hits', { name, n: rounded(amount) }) : name });
  }
  const healed = total('healed');
  if (healed >= WORTH_TELLING) lines.push({ mood: 'good', text: t('story.healed', { n: rounded(healed) }) });
  const reactions = events.filter((event) => event.type === 'reaction');
  const extra = damageBy('reaction');
  if (reactions.length > 0) {
    const { reaction } = reactions[0]!;
    const { name = reaction, line = '' } = texts.reactions[reaction] ?? {};
    lines.push({ mood: 'gold', about: reaction, text: extra >= 1 ? t(used?.type === 'used' && damageBy(used.ability) >= 1 ? 'story.reaction' : 'story.reaction.alone', { name, n: rounded(extra), why: line.split(':')[0]! }) : `${name}. ${line}` });
  }
  if (events.some(({ type }) => type === 'chainFull')) lines.push({ mood: 'gold', text: t('story.chainFull') });

  // His attack: one line, however many hits it had.
  const landed = events.filter((event) => event.type === 'hurt');
  const answers = events.filter((event) => event.type === 'answered');
  const attack = landed[0]?.attack ?? answers[0]?.attack;
  if (attack) {
    const name = teller.attackName(attack);
    const lost = total('hurt');
    const how = answers.find((event) => !event.byMeter)?.how;
    const told: Line = how === 'interrupted' ? { mood: 'good', text: t('story.interrupted', { name }) }
      : how === 'evaded' && lost < 1 ? { mood: 'good', text: t('story.evaded', { name }) }
      : how === 'guarded' ? { mood: 'good', text: t(lost >= 1 ? 'story.guarded' : 'story.guarded.all', { name, n: rounded(lost) }) }
      : lost >= 1 ? { mood: 'bad', text: t('story.hurt', { name, n: rounded(lost) }) } : { mood: 'good', text: t(landed.some(({ stopped }) => stopped.shield) ? 'story.shield' : 'story.nothing', { name }) };
    lines.push({ ...told, main: true });
  }
  const seeped = events.reduce((sum, event) => sum + (event.type === 'seeped' ? event.hp : 0), 0);
  if (seeped >= WORTH_TELLING) lines.push({ mood: 'bad', text: t('story.seeped', { n: rounded(seeped) }) });
  for (const event of events) {
    if (event.type === 'opening') lines.push({ mood: 'gold', about: 'open', text: t('story.open') });
    if (event.type === 'broken') lines.push({ mood: 'gold', about: 'broken', text: t('story.broken') });
    if (event.type === 'phase' && event.phase > 0) lines.push({ mood: 'bad', text: t('story.phase') });
  }

  const basic = damageBy('basic');
  const status = damageBy('status');
  const itself = [basic >= 1 && t('story.basic', { n: rounded(basic) }), status >= 1 && t('story.status', { n: rounded(status) })].filter((one) => one !== false);
  if (itself.length > 0) lines.push({ mood: 'soft', about: 'basic', text: t('story.itself', { list: itself.join(', ') }) });
  return lines;
}

/** What it all came down to. Damage that no ability did counts too. */
export function sumTurn(events: readonly FightEvent[]) {
  let foe = 0; let you = 0; let healed = 0; let shield = 0;
  for (const event of events) {
    if (event.type === 'damage') foe += event.amount;
    else if (event.type === 'hurt') { you += event.hp; shield += event.stopped.shield ?? 0; }
    else if (event.type === 'seeped') you += event.hp;
    else if (event.type === 'healed') healed += event.hp;
  }
  return { foe, you, healed, shield };
}

/** The few lines worth remembering: your move and his attack first, then what they led to. In the order they were told. */
export function shorten(lines: readonly Line[], most: number): Line[] {
  const rank = ({ mood, main }: Line) => (main ? 0 : mood === 'gold' || mood === 'bad' ? 1 : mood === 'soft' ? 3 : 2);
  const kept = new Set([...lines].sort((a, b) => rank(a) - rank(b)).slice(0, most));
  return lines.filter((line) => kept.has(line));
}
