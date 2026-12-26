import type { DayPointColor } from '../contracts/index.ts';
import type { App } from './app.ts';
import { colorOfPoint } from './day.ts';
import { h } from './dom.ts';

/** What the points in hand are, and what the coloured ones among them do. */
export function pointsPanel(app: App) {
  const { session, words, t } = app;
  const { plain: _, ...left } = session.points();
  const colored = (Object.entries(left) as [DayPointColor, number][]).filter(([, n]) => n > 0);
  return app.panel({
    title: words.count('points', session.pointCount), test: 'points-panel', size: 'sheet',
    body: () => [
      h('p', { class: 'soft' }, t('points.lead')),
      colored.map(([color, n]) => h('p', { class: 'point-line' }, h('i', { class: 'dot', style: `--own:${colorOfPoint(color)}` }),
        h('span', {}, color === 'white' ? t('points.white', { n }) : t('points.color', { n, region: words.texts.regions[color].name })))),
      colored.length > 0 && h('p', { class: 'soft' }, t('points.goes')),
    ],
  });
}
