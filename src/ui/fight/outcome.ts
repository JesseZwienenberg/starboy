import type { AttackDef, FightReport } from '../../contracts/fight/index.ts';
import { h, type Child } from '../dom.ts';
import { TICKS_PER_TURN } from '../../contracts/fight/index.ts';
import { percent, rounded } from './describe.ts';
import type { Kit } from './kit.ts';
import type { Level } from './lesson.ts';

export interface OutcomeActions {
  again(): void;
  other(): void;
  /** What the way back is called. Left out: another build. */
  otherWord?: string;
  /** Comes right below the verdict. */
  extra?: Child;
}

/** How it went: one main sentence, and the facts behind it for who wants them. */
export function outcomePage(kit: Kit, report: FightReport, { again, other, otherWord = 'end.other', extra }: OutcomeActions) {
  const { t, texts } = kit;
  const { result, attacks, reactions, fullChains, figures } = report;
  // Who won does not need to hear which blow came through; the list of attacks says so already.
  const others = report.others.filter(({ cause }) => !(result.won && cause === 'attack'));
  // What only heals or protects would stand here with an empty bar.
  const damage = report.damage.filter(({ amount }) => amount >= 1);
  const most = Math.max(1, ...damage.map(({ amount }) => amount));
  const total = Math.max(1, damage.reduce((sum, { amount }) => sum + amount, 0));
  return h('section', { class: 'panel outcome', test: 'outcome' },
    h('div', { class: 'body' },
      h('div', { class: `verdict${result.won ? ' won' : ''}` },
        h('p', { class: 'verdict-word', test: 'verdict' }, result.won ? t('end.won') : t('end.lost', { n: percent(Math.min(0.99, result.reached)) })),
        h('p', { class: 'soft' }, t('end.time', { n: Math.ceil(result.ticks / TICKS_PER_TURN) }))),
      h('p', { class: 'main-sentence', test: 'main-sentence' }, texts.headline(report)),
      extra,
      others.length > 0 && result.why !== 'gaveUp' && h('div', {}, h('h3', { class: 'section' }, t('end.others')),
        h('ul', { class: 'others' }, others.slice(0, 2).map((cause) => h('li', { class: 'lesson' }, texts.cause(cause))))),
      attacks.length > 0 && h('div', {}, h('h3', { class: 'section' }, t('end.attacks')),
        h('ul', { class: 'facts' }, attacks.map((one) => {
          const attack = kit.attack(one.attack);
          const stopped = Object.entries(one.stopped).filter(([, amount]) => amount >= 1).sort(([, a], [, b]) => b - a);
          return h('li', {}, h('span', { class: 'fact-top' }, h('b', { class: 'grow' }, kit.attackName(one.attack)),
            h('span', { class: one.cost >= 1 ? 'down' : 'up' }, one.cost >= 1 ? t('end.attacks.cost', { n: rounded(one.cost) }) : t('end.attacks.free'))),
          h('span', { class: 'soft small' }, answerable(attack) ? t('end.attacks.line', { answered: one.answered, times: one.times }) : t('end.attacks.light', { times: one.times })),
          stopped.length > 0 && h('span', { class: 'soft small' }, t('end.stopped', { list: stopped.map(([layer, amount]) => `${texts.layers[layer as keyof typeof texts.layers].name} ${rounded(amount)}`).join(', ') })));
        }))),
      damage.length > 0 && h('div', {}, h('h3', { class: 'section' }, t('end.damage')),
        h('ul', { class: 'facts' }, [...damage].sort((a, b) => b.amount - a.amount).map(({ ability, amount, uses }) =>
          h('li', {}, h('span', { class: 'fact-top' }, h('b', { class: 'grow' }, own(ability) ? kit.abilityName(ability) : t(`end.damage.${ability}`),
            own(ability) && h('span', { class: 'soft small' }, ` ${t('end.damage.uses', { n: uses })}`)), h('span', {}, percent(amount / total))),
          h('span', { class: 'fact-bar' }, h('i', { style: `width:${(amount / most) * 100}%` })))))),
      figures ? h('div', { test: 'end-figures' }, h('h3', { class: 'section' }, t('end.figures')),
        h('p', {}, [...figures.filter(({ times }) => times > 0).map(({ figure, times }) => `${times}× ${texts.figures?.[figure]?.name ?? figure}`),
          ...reactions.map(({ reaction, times }) => `${times}× ${texts.reactions[reaction]?.name ?? reaction}`)].join(', ') || t('end.figures.none')))
      : h('div', {}, h('h3', { class: 'section' }, t('end.reactions')),
        h('p', {}, [fullChains === 0 ? t('end.chains.none') : fullChains === 1 ? t('end.chains.one') : t('end.chains.many', { n: fullChains }),
          ...reactions.map(({ reaction, times }) => `${times}× ${texts.reactions[reaction]?.name ?? reaction}`)].join(', ')))),
    h('footer', {}, kit.button(t(otherWord), other, { test: 'other' }), kit.button(t('end.again'), again, { test: 'again', kind: 'main' })));
}

/** Damage that no ability did by itself. */
const own = (id: string) => !['basic', 'status', 'reaction'].includes(id);
const answerable = (attack: AttackDef) => attack.weight !== 'minor' && (attack.answers.evade || attack.answers.guard || attack.answers.interrupt !== undefined);

/** After a practice fight: what he can do now, and what comes next. */
export function lessonEndPage(kit: Kit, { level, won, last, next, again }: { level: Level; won: boolean; last: boolean; next(): void; again(): void }) {
  const { t, by } = kit;
  return h('section', { class: 'panel outcome', test: 'lesson-end' },
    h('div', { class: 'body' },
      h('h2', { class: 'center' }, t(won ? 'level.won' : 'level.lost')),
      h('p', { class: 'center' }, t(won ? `level.${level.id}.learned` : 'level.lost.line')),
      won && h('p', { class: 'center soft' }, by(last ? 'level.last' : `level.${level.id}.next`))),
    h('footer', { class: won ? 'choose-go' : '' },
      h('button', { class: `button ${won ? 'quiet' : 'main'}`, test: 'lesson-again', on: { click: again } }, t('end.again')),
      won && h('button', { class: 'button main', test: 'lesson-next', on: { click: next } }, t(last ? 'level.real' : 'level.next'))));
}
