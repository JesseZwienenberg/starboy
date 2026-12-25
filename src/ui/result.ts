import { FORCES, type AttemptLog, type ChallengeDef, type EarnedReward, type Explanation, type Reward } from '../contracts/index.ts';
import type { App } from './app.ts';
import { h, s, type Child } from './dom.ts';
import type { Layer } from './layers.ts';
import { profile, wantsMost } from './profile.ts';
import { forceSign, FORCE_COLORS, partColor, partSign, sign, type SignId } from './signs.ts';

export interface ResultInput {
  title: string;
  boss: boolean;
  challenge: ChallengeDef;
  log: AttemptLog;
  previous?: AttemptLog | undefined;
  explanation: Explanation;
  earned: readonly EarnedReward[];
  /** The furthest before this attempt. */
  bestBefore: number;
  /** During the opening there is only one way on. */
  opening?: boolean;
  toBuild(): void;
  again(): void;
}

const REWARD_SIGN: Readonly<Record<Reward['reward'], SignId>> = { points: 'star', dust: 'dust', item: 'chest', bossStars: 'whole' };

export function rewardCards(app: App, earned: readonly EarnedReward[]): Child {
  return earned.length > 0 && h('div', { class: 'rewards', test: 'rewards' }, earned.map((one, i) =>
    h('div', { class: 'reward', style: `--i:${i}` },
      h('span', { class: 'reward-signs' }, one.what.map((what) => sign(REWARD_SIGN[what.reward], 22))),
      h('p', {}, app.words.texts.reward(one)))));
}

export function resultPanel(app: App, input: ResultInput): Layer {
  const { words, t } = app;
  const { challenge, log, previous, explanation, earned } = input;
  const { result } = log;
  let phase: number | undefined;
  let deeper = false;

  const layer = app.panel({
    title: input.title, test: 'result',
    body: () => [
      h('div', { class: `verdict${result.won ? ' won' : ''}` },
        h('p', { class: 'verdict-word', test: 'verdict' }, result.won ? t(input.boss ? 'result.beaten' : 'result.won') : t('result.lost', { n: words.reached(result.reached) })),
        h('p', { class: 'soft' }, result.won ? t('result.reserveLeft', { n: words.percent(result.reserveLeft) })
          : result.reached > input.bestBefore && input.bestBefore > 0 ? t('result.furthest') : null)),
      h('p', { class: 'main-sentence', test: 'main-sentence' }, words.rich(words.texts.mainSentence(explanation, result.won))),
      h('div', { class: 'bleed' }, profile({
        challenge, log, previous, height: 252, selected: phase,
        label: (index, wants) => t('phase.label', { n: index + 1, force: words.force(wants) }),
        onPhase: (index) => {
          phase = phase === index ? undefined : index;
          app.sound('tap');
          layer.render();
          if (phase !== undefined) layer.element.querySelector('.phase-detail')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        },
      })),
      h('p', { class: 'legend' },
        h('span', { class: 'line-now' }), t('legend.reserve'),
        previous && [h('span', { class: 'line-before' }), t('legend.previous')],
        log.ticks.some(({ shortage }) => shortage.some((one) => one > 0)) && [h('span', { class: 'line-drip' }), t('legend.shortage')]),
      phase === undefined ? h('p', { class: 'soft center hint' }, t('phase.tap')) : phaseDetail(app, challenge, log, phase),
      rewardCards(app, earned),
      h('div', { class: 'lesson', test: 'lesson' }, sign('star', 18), h('p', {}, words.rich(words.texts.lesson(explanation.lesson)))),
      explanation.others.length > 0 && !input.opening && (deeper
        ? h('div', { class: 'others' }, h('p', { class: 'label' }, t('result.others')), explanation.others.slice(0, 3).map((finding) => h('p', {}, words.rich(words.texts.finding(finding)))))
        : app.button(t('result.more'), () => { deeper = true; layer.render(); }, { test: 'more-causes', kind: 'plain' })),
    ],
    foot: () => (input.opening
      ? app.button(result.won ? t('next') : t('result.toBuild'), input.toBuild, { test: 'to-build', kind: 'main' })
      : [
        app.button(t('result.toBuild'), input.toBuild, { test: 'to-build', kind: 'main' }),
        app.button([sign('play', 18), t('result.again')], input.again, { test: 'again' }),
      ]),
  });
  return layer;
}

/** One phase, tick by tick: what was in stock and how tired everyone was. */
function phaseDetail(app: App, challenge: ChallengeDef, log: AttemptLog, phase: number): Child {
  const { words, t } = app;
  const ticks = log.ticks.filter((tick) => tick.phase === phase);
  const total = challenge.phases[phase]!.ticks;
  const wants = wantsMost(challenge.phases[phase]!.demand);
  const heading = h('h3', {}, t('phase.title', { n: phase + 1 }), h('span', { class: 'wants' }, forceSign(wants, 18), t('phase.wants', { force: words.force(wants) })));
  if (!ticks.length) return h('div', { class: 'phase-detail card' }, heading, h('p', { class: 'soft' }, t('phase.notReached')));

  const bars = (color: string, values: readonly number[], marks: readonly boolean[]) => {
    const width = 220 / total;
    return s('svg', { viewBox: '0 0 220 30', class: 'bars', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
      s('path', { d: 'M0 29.500H220', class: 'ground' }),
      values.map((value, i) => [
        s('rect', { x: i * width + 1, y: 2, width: width - 2, height: 27, rx: 2, fill: '#fff', 'fill-opacity': 0.05 }),
        s('rect', { x: i * width + 1, y: 29 - Math.max(1, value * 27), width: width - 2, height: Math.max(1, value * 27), rx: 2, fill: color, 'fill-opacity': 0.85 }),
        marks[i] && s('rect', { x: i * width + 1, y: 2, width: width - 2, height: 27, rx: 2, class: 'short' }),
      ]));
  };
  const line = (label: Child, color: string, values: readonly number[], marks: readonly boolean[], said: string) =>
    h('div', { class: 'detail-line' }, h('span', { class: 'detail-name' }, label), bars(color, values, marks), h('span', { class: 'detail-end' }, said));
  const last = ticks.at(-1)!;
  return h('div', { class: 'phase-detail card', test: 'phase-detail' }, heading,
    h('p', { class: 'label' }, h('button', { class: 'term', 'data-term': 'stock' }, words.texts.terms.stock.name)),
    FORCES.flatMap((force, i) => {
      const used = ticks.some((tick) => tick.stock[i]! > 0 || tick.demand[i]! > 0);
      const share = (stock: number) => Math.min(1, stock / (log.stockCap[i] || 1));
      return used ? [line([forceSign(force, 18), words.force(force)], FORCE_COLORS[force], ticks.map((tick) => share(tick.stock[i]!)),
        ticks.map((tick) => tick.shortage[i]! > 0), words.percent(share(last.stock[i]!)))] : [];
    }),
    h('p', { class: 'label' }, h('button', { class: 'term', 'data-term': 'fatigue' }, words.texts.terms.fatigue.name)),
    last.parts.map(({ part, fatigue }, i) => line([partSign(part, 18), words.part(part)], partColor(part),
      ticks.map((tick) => tick.parts[i]?.fatigue ?? 0), ticks.map(() => false), words.percent(fatigue))),
    h('p', { class: 'soft small' }, t('phase.legend')));
}
