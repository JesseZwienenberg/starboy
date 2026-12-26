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
  best: number;
  /** Practice fights won. */
  level: number;
}

export interface ChooseActions {
  change(next: Partial<Choice>): void;
  fight(): void;
  learn(): void;
  guide(): void;
}

/** The first page: the boss, three ways to go at him, and what they can do. */
export function choosePage(kit: Kit, choice: Choice, levels: number, { change, fight, learn, guide }: ChooseActions) {
  const { t, input } = kit;
  const { builds, boss, texts } = input;
  const learned = choice.level >= levels;
  const opponent = texts.opponents[boss.id]!;
  const chosen = builds.find(({ id }) => id === choice.build) ?? builds[0]!;
  return h('section', { class: 'panel choose', test: 'choose' },
    h('div', { class: 'body' },
      h('div', { class: 'versus' },
        h('h2', {}, opponent.name), h('p', { class: 'soft' }, opponent.line),
        choice.best > 0 && h('p', { class: 'label', test: 'best' }, choice.best >= 1 ? t('choose.beaten') : t('choose.best', { n: percent(Math.min(0.99, choice.best)) }))),
      !learned && h('p', { class: 'new-here' }, t('choose.new')),
      h('p', { class: 'center' }, t('choose.lead')),
      h('div', { class: 'list', role: 'radiogroup' }, builds.map(({ id, loadout }) =>
        h('button', { class: `trial-build${id === chosen.id ? ' on' : ''}`, test: `build-${id}`, role: 'radio', 'aria-checked': String(id === chosen.id), on: { click: () => change({ build: id }) } },
          h('b', {}, t(`build.${id}`)), h('span', { class: 'soft' }, t(`build.${id}.line`)),
          h('span', { class: 'trial-row' }, loadout.row.map((element, i) => [i > 0 && h('i', {}), kit.token(element, 40)]))))),
      h('details', { test: 'moves' }, h('summary', {}, t('choose.moves')), moves(kit, chosen.loadout)),
      h('details', { test: 'stats' }, h('summary', {}, t('choose.stats')), statSheet(kit, chosen.loadout)),
      h('button', { class: 'button quiet', test: 'how', on: { click: guide } }, t('choose.how'))),
    h('footer', { class: 'choose-go' },
      h('button', { class: `button ${learned ? 'quiet' : 'main'}`, test: 'learn', on: { click: learn } }, learned ? t('choose.learn.again') : t('choose.learn', { n: choice.level + 1, all: levels })),
      h('button', { class: `button ${learned ? 'main' : 'quiet'}`, test: 'begin', on: { click: fight } }, learned && sign('play', 20), t(learned ? 'choose.go' : 'choose.straight'))));
}

function moves(kit: Kit, loadout: FightLoadout) {
  return loadout.abilities.map((pair, place) => {
    const element = loadout.row[place]!;
    return h('div', { class: 'moves', style: `--own:${partColor(element)}` },
      h('h3', {}, kit.elementName(element)),
      h('p', { class: 'soft small' }, kit.t('choose.link', { link: kit.t(`link.${kit.element(element).link}.line`) })),
      pair.map((ability) => h('div', { class: 'move' }, kindSign(kindOf(ability)),
        h('span', { class: 'grow' }, h('b', {}, kit.abilityName(ability.id)), h('span', { class: 'soft small' }, kit.texts.abilities[ability.id]?.line)))));
  });
}
