import type { FightLoadout } from '../../contracts/fight/index.ts';
import { h } from '../dom.ts';
import { partColor, sign } from '../signs.ts';
import { kindOf } from './answers.ts';
import { percent } from './describe.ts';
import type { Kit } from './kit.ts';
import { statSheet } from './sheet.ts';
import { kindSign } from './signs.ts';

export interface Choice {
  build: string;
  /** Stop at every attack the player has not met yet. */
  assist: boolean;
  best: number;
}

/** The first page: the boss, three ways to go at him, and what they can do. */
export function choosePage(kit: Kit, choice: Choice, change: (next: Partial<Choice>) => void, go: () => void) {
  const { t, input } = kit;
  const { builds, boss, texts } = input;
  const opponent = texts.opponents[boss.id]!;
  const chosen = builds.find(({ id }) => id === choice.build) ?? builds[0]!;
  return h('section', { class: 'panel choose', test: 'choose' },
    h('div', { class: 'body' },
      h('div', { class: 'versus' },
        h('h2', {}, opponent.name), h('p', { class: 'soft' }, opponent.line),
        choice.best > 0 && h('p', { class: 'label', test: 'best' }, choice.best >= 1 ? t('choose.beaten') : t('choose.best', { n: percent(Math.min(0.99, choice.best)) }))),
      h('p', { class: 'center' }, t('choose.lead')),
      h('div', { class: 'list', role: 'radiogroup' }, builds.map(({ id, loadout }) =>
        h('button', { class: `trial-build${id === chosen.id ? ' on' : ''}`, test: `build-${id}`, role: 'radio', 'aria-checked': String(id === chosen.id), on: { click: () => change({ build: id }) } },
          h('b', {}, t(`build.${id}`)), h('span', { class: 'soft' }, t(`build.${id}.line`)),
          h('span', { class: 'trial-row' }, loadout.row.map((element, i) => [i > 0 && h('i', {}), kit.token(element, 40)]))))),
      h('details', { test: 'moves' }, h('summary', {}, t('choose.moves')), moves(kit, chosen.loadout)),
      h('details', { test: 'stats' }, h('summary', {}, t('choose.stats')), statSheet(kit, chosen.loadout)),
      h('details', { test: 'how' }, h('summary', {}, t('choose.how')), h('ol', { class: 'how' }, [1, 2, 3, 4].map((n) => h('li', {}, t(`how.${n}`))))),
      h('button', { class: `option assist${choice.assist ? ' on' : ''}`, test: 'assist', role: 'switch', 'aria-checked': String(choice.assist), on: { click: () => change({ assist: !choice.assist }) } },
        h('span', { class: 'grow' }, h('b', {}, t('choose.assist')), h('span', { class: 'soft small' }, t('choose.assist.line'))), h('span', { class: 'switch' }))),
    h('footer', {}, h('button', { class: 'button main', test: 'begin', on: { click: go } }, sign('play', 20), t('choose.go'))));
}

function moves(kit: Kit, loadout: FightLoadout) {
  return loadout.abilities.map((pair, place) => {
    const element = loadout.row[place]!;
    return h('div', { class: 'moves', style: `--own:${partColor(element)}` },
      h('h3', {}, kit.elementName(element)),
      h('p', { class: 'soft small' }, `${kit.t(`link.${kit.element(element).link}`)}: ${kit.t(`link.${kit.element(element).link}.line`)}`),
      pair.map((ability) => h('div', { class: 'move' }, kindSign(kindOf(ability)),
        h('span', { class: 'grow' }, h('b', {}, kit.abilityName(ability.id)), h('span', { class: 'soft small' }, kit.texts.abilities[ability.id]?.line)))));
  });
}
