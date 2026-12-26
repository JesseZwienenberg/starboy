import type { ChallengeDef, HardeningId, Share, Trait } from '../contracts/index.ts';
import type { App } from './app.ts';
import { h, type Child } from './dom.ts';
import { profile } from './profile.ts';
import { isBoss } from './session.ts';
import { sign } from './signs.ts';

const progressOf = (app: App, id: string) => app.session.state.challenges[id];

/** How far, as a line of light. The number is only in the detail. */
const distance = (best: Share, won: boolean) => h('span', { class: `distance${won ? ' won' : ''}` },
  h('i', { style: `width:${(won ? 1 : best) * 100}%` }), !won && [0.25, 0.5, 0.75].map((at) => h('b', { class: best >= at ? 'got' : '', style: `left:${at * 100}%` })));

/** The tick at which the motor starts or ends a rule. */
const tickAt = (share: Share, total: number) => Math.ceil(share * total - 1e-9);

/** The phase in which a rule starts or ends, when it does not hold all the way. Phases count from 1. */
export function spanOf({ phases }: ChallengeDef, { from, until }: Trait): { when: 'from' | 'during' | 'through' | 'into'; phase: number } | undefined {
  const total = phases.reduce((sum, { ticks }) => sum + ticks, 0);
  const turn = from !== undefined ? tickAt(from, total) : until !== undefined ? tickAt(until, total) : undefined;
  if (turn === undefined) return undefined;
  let begun = 0;
  for (const [i, { ticks }] of phases.entries()) {
    if (from !== undefined && turn < begun + ticks) return { when: turn === begun ? 'from' : 'during', phase: i + 1 };
    if (from === undefined && turn <= begun + ticks) return { when: turn === begun + ticks ? 'through' : 'into', phase: i + 1 };
    begun += ticks;
  }
  return undefined;
}

/** Brings the ordinary challenges into view: they stand below the bosses. */
export const showOrdinary = (panel: Element) => panel.querySelector('[data-testid=ordinary]')?.scrollIntoView({ block: 'start' });

export function opponentsPanel(app: App, start: () => void) {
  const { session, words, t } = app;
  const card = (challenge: ChallengeDef) => {
    const text = words.texts.challenges[challenge.id];
    const progress = progressOf(app, challenge.id);
    const daily = challenge.kind === 'daily';
    const won = daily ? !!session.state.daily?.won : !!progress?.won;
    const best = progress?.best ?? 0;
    const beaten = progress?.hardeningsBeaten.filter((one) => one.length).length ?? 0;
    return h('button', {
      class: `opponent ${challenge.kind}${session.target.challenge.id === challenge.id ? ' target' : ''}`, test: `challenge-${challenge.id}`,
      on: { click: () => app.open(opponentPanel(app, challenge, start)) },
    },
    h('span', { class: 'opponent-text' },
      daily && h('span', { class: 'label' }, t('daily.title')),
      h('b', {}, words.challenge(challenge.id)),
      h('span', { class: 'soft' }, won ? (isBoss(challenge) ? (progress?.height ? t('climb.reached', { n: progress.height }) : beaten ? words.count('opponents.combinations', beaten) : t('opponents.returns')) : t('opponents.won')) : text?.line ?? t('daily.line'))),
    profile({ challenge, height: challenge.kind === 'boss' ? 92 : 74 }),
    !daily && (best > 0 || won) && distance(best, won),
    won && h('span', { class: 'won-mark' }, sign('star', 20)));
  };
  const layer = app.panel({
    title: t('opponents.title'), test: 'opponents',
    body: () => [
      h('button', { class: 'jump', test: 'to-ordinary', on: { click: () => { app.sound('tap'); showOrdinary(layer.element); } } }, t('opponents.ordinaryJump'), sign('down', 18)),
      session.daily && h('div', { class: 'list' }, card(session.daily)),
      h('h3', { class: 'section' }, t('opponents.bosses')),
      h('div', { class: 'list' }, session.data.bosses.map(card)),
      h('h3', { class: 'section', test: 'ordinary' }, t('opponents.ordinary')),
      h('p', { class: 'soft' }, t('opponents.ordinaryLead')),
      h('div', { class: 'list' }, session.data.ordinary.map(card)),
    ],
  });
  return layer;
}

function opponentPanel(app: App, challenge: ChallengeDef, start: () => void) {
  const { session, words, t } = app;
  const daily = challenge.kind === 'daily';
  const text = words.texts.challenges[challenge.id] ?? { name: t('daily.title'), line: t('daily.line'), beaten: t('opponents.won') };
  const current = session.target.challenge.id === challenge.id ? session.target : undefined;
  let on = new Set<HardeningId>(current?.hardenings);
  let climbing = current?.height !== undefined;
  const layer = app.panel({
    title: text.name, test: 'opponent',
    body: () => {
      const progress = progressOf(app, challenge.id);
      const won = daily ? !!session.state.daily?.won : !!progress?.won;
      const step = isBoss(challenge) ? session.rules.nextHeight(session.state, challenge.id) : undefined;
      const version = { challenge, hardenings: [...on], ...(climbing && step !== undefined ? { height: step } : {}) };
      const played = session.version(version);
      const best = session.bestOf(version);
      const traits = [...new Map(challenge.traits.map((one) => [one.trait, one])).values()];
      const beaten = new Set(progress?.hardeningsBeaten.map((one) => one.join()));
      return [
        daily && h('p', { class: 'label' }, t('daily.today')),
        h('p', { class: 'big-line' }, won ? text.beaten : text.line),
        h('div', { class: 'bleed' }, profile({ challenge: played, height: 170 })),
        best > 0 && best < 1 && h('p', { class: 'soft center' }, t('opponents.best', { n: words.reached(best) })),
        traits.length > 0 && h('div', { class: 'traits', test: 'rules' }, h('p', { class: 'label' }, t(isBoss(challenge) ? 'opponents.rules' : 'opponents.rulesHere')),
          traits.map((one) => {
            const { name, line } = words.texts.rule(one);
            const span = spanOf(challenge, one);
            return h('p', {}, h('b', {}, `${name}. `), words.rich(line), span && h('small', { class: 'soft' }, ` ${t(`span.${span.when}`, { n: span.phase })}`));
          })),
        isBoss(challenge) && won && [
          h('h3', { class: 'section' }, t('hardenings.title')),
          h('p', { class: 'soft' }, t('hardenings.lead')),
          h('div', { class: 'list' }, challenge.hardenings.map(({ id }) => {
            const { name, line } = words.texts.hardenings[id]!;
            return h('button', {
              class: `hardening${on.has(id) ? ' on' : ''}`, role: 'switch', 'aria-checked': on.has(id), test: `hardening-${id}`,
              on: { click: () => { on = new Set(on); if (!on.delete(id)) on.add(id); app.sound('tap'); layer.render(); } },
            }, h('span', { class: 'switch' }), h('span', { class: 'grow' }, h('b', {}, name), h('span', { class: 'soft' }, line)), beaten.has(id) && sign('star', 18));
          })),
          step !== undefined && h('button', {
            class: `hardening climb${climbing ? ' on' : ''}`, role: 'switch', 'aria-checked': climbing, test: 'climb',
            on: { click: () => { climbing = !climbing; app.sound('tap'); layer.render(); } },
          }, h('span', { class: 'switch' }), h('span', { class: 'grow' }, h('b', {}, t('climb.step', { n: step })), h('span', { class: 'soft' }, words.texts.terms.climb.line))),
          h('p', { class: 'soft center', test: 'combination' }, climbing ? t('climb.fresh') : on.size === 0 ? t('hardenings.none') : beaten.has([...on].sort().join()) ? t('hardenings.done') : t('hardenings.fresh')),
        ],
      ];
    },
    foot: (): Child => [
      app.button(t('opponents.choose'), () => {
        session.aimAt(challenge.id, [...on], climbing);
        app.sound('tap');
        app.layers.closeAll();
      }, { test: 'choose' }),
      app.button([sign('play', 18), t('attempt.start')], () => {
        session.aimAt(challenge.id, [...on], climbing);
        app.layers.closeAll();
        start();
      }, { test: 'start-here', kind: 'main' }),
    ],
  });
  return layer;
}
