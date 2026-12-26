import { PLAIN_STATS, type FightLoadout, type StatGroup } from '../../contracts/fight/index.ts';
import { h } from '../dom.ts';
import { statValue } from './describe.ts';
import type { Kit } from './kit.ts';

const GROUPS = Object.keys(PLAIN_STATS) as StatGroup[];

/** Every stat that differs from the Heart, or that every fighter needs to know. */
export function statSheet(kit: Kit, loadout: FightLoadout) {
  const sheet = kit.input.engine.sheet(loadout);
  return GROUPS.map((group) => {
    const stats = kit.input.catalog.stats.filter((stat) => stat.group === group
      && (sheet[stat.id] !== 0 || stat.base !== 0));
    return stats.length > 0 && h('section', { class: 'stat-group' },
      h('h3', { class: 'section' }, kit.t(`group.${group}`)),
      stats.map((stat) => {
        const value = sheet[stat.id];
        const mood = Math.abs(value - stat.base) < 1e-9 ? '' : (value > stat.base) !== !!stat.lessIsBetter ? ' up' : ' down';
        const { name, line } = kit.texts.stats[stat.id];
        return h('details', { class: 'stat' }, h('summary', {}, h('span', { class: 'grow' }, name), h('b', { class: `stat-value${mood}` }, statValue(stat, value, kit.t))),
          h('p', { class: 'soft small' }, line));
      }));
  });
}
