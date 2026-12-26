import { ACTIVITY_COLOR, ACTIVITY_IDS, type ActivityId, type DayPointColor } from '../contracts/index.ts';
import { REGION_COLORS } from '../sky/palette.ts';
import type { App } from './app.ts';
import { h } from './dom.ts';
import { partSign, REGION_PART, sign } from './signs.ts';

export const colorOfPoint = (color: DayPointColor | 'plain') => (color === 'white' ? '#ffffff' : color === 'plain' ? '#cdd6f6' : REGION_COLORS[color]);

export function dayPanel(app: App, done: () => void) {
  const { session, words, t } = app;
  const { rules, clock } = session.input;
  const waiting = () => rules.waitingDays(session.state, clock.today());
  let day = waiting().at(-1);
  let did = new Set<ActivityId>();
  let color: DayPointColor | undefined;
  const colors = () => [...new Set([...did].map((id): DayPointColor => ACTIVITY_COLOR[id]))];

  const layer = app.panel({
    title: t('day.title'), test: 'day', size: 'sheet',
    body: () => {
      if (!day) return null;
      const days = waiting();
      const at = days.indexOf(day);
      const step = (by: number, label: string, icon: 'back' | 'forward') => h('button', {
        class: 'icon', 'aria-label': label, disabled: !days[at + by], test: by < 0 ? 'day-before' : 'day-after',
        on: { click: () => { day = days[at + by]; did = new Set(); color = undefined; app.sound('tap'); layer.render(); } },
      }, sign(icon, 20));
      const options = colors();
      // Only sideways: up and down everything stays where it is.
      queueMicrotask(() => {
        const chosen = layer.element.querySelector<HTMLElement>('.colors .on');
        const line = chosen?.parentElement;
        if (chosen && line) line.scrollLeft = chosen.offsetLeft - (line.clientWidth - chosen.offsetWidth) / 2;
      });
      return [
        h('div', { class: 'day-name' }, days.length > 1 && step(-1, t('day.before'), 'back'), h('b', { test: 'day-name' }, words.day(day, clock.today())),
          days.length > 1 && step(1, t('day.after'), 'forward')),
        h('p', { class: 'soft center' }, t('day.lead')),
        h('div', { class: 'activities' }, ACTIVITY_IDS.map((id) => {
          const own = ACTIVITY_COLOR[id];
          return h('button', {
            class: `activity${did.has(id) ? ' on' : ''}`, 'aria-pressed': did.has(id), test: `activity-${id}`, style: `--own:${colorOfPoint(own)}`,
            on: { click: () => {
              did = new Set(did);
              if (!did.delete(id)) did.add(id);
              if (!color || !colors().includes(color)) color = colors()[0];
              app.sound('tap', own === 'white' ? undefined : own);
              layer.render();
            } },
          }, own === 'white' ? sign('star', 26) : partSign(REGION_PART[own], 26), words.texts.activities[id]);
        })),
        // Always there, so that nothing moves under a finger that wants to choose more.
        h('div', { class: `colors${options.length ? '' : ' away'}` }, h('p', { class: 'label' }, t('day.color')),
          h('div', { class: 'chips scroll' }, options.map((one) => h('button', {
            class: `chip${color === one ? ' on' : ''}`, 'aria-pressed': color === one, test: `color-${one}`,
            on: { click: () => { color = one; app.sound('tap', one === 'white' ? undefined : one); layer.render(); } },
          }, h('span', { class: 'dot', style: `--own:${colorOfPoint(one)}` }), one === 'white' ? t('color.white') : words.texts.regions[one].name)))),
        h('p', { class: 'soft center small color-does' }, color && (color === 'white' ? t('day.whiteDoes') : t('day.colorDoes', { region: words.texts.regions[color].name }))),
      ];
    },
    foot: () => app.button(t('day.take'), () => {
      if (!day || !color) return;
      const { state } = rules.recordDay(session.state, { day, activities: [...did] }, color);
      app.sound('reward', color === 'white' ? undefined : color);
      app.layers.close(layer);
      session.commit(state);
      done();
    }, { test: 'day-take', kind: 'main', off: !color }),
  });
  return layer;
}
