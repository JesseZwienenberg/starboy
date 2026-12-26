import type { ElementId, SelfSlot } from '../../../contracts/fight/index.ts';
import { FIGURES_CARRIED } from '../../../contracts/fight/index.ts';
import { put } from '../../app.ts';
import { h, type Child } from '../../dom.ts';
import { partColor, sign } from '../../signs.ts';
import { percent } from '../describe.ts';
import { statSheet } from '../sheet.ts';
import { signMark } from '../signs.ts';
import type { Desk } from './desk.ts';
import { abilityPage, buildsPage, elementPage, figuresPage, gives, itemPage } from './pages.ts';

export interface HomeActions {
  fight(): void;
  learn(): void;
  tree(): void;
  guide(): void;
  boss(id: string): void;
  /** What the chosen boss does by rules of his own. */
  about(): void;
}

/** The workshop: everything that makes up a build on one screen, with the way into the fight below it. */
export function homePage(desk: Desk, bosses: readonly string[], levels: number, actions: HomeActions) {
  const { shop, kit, t } = desk;
  const body = h('div', { class: 'body' });
  const foot = h('footer', { class: 'choose-go' });
  const element = h('section', { class: 'panel shop', test: 'workshop' }, body, foot);

  const bossCard = (id: string) => {
    const best = shop.bestOf(id);
    const on = id === shop.save.boss;
    return h('button', { class: `boss-card${on ? ' on' : ''}`, test: `boss-${id}`, role: 'radio', 'aria-checked': String(on), on: { click: () => actions.boss(id) } },
      h('b', {}, kit.input.texts.opponents[id]!.name),
      h('span', { class: 'boss-line' }, h('i', { style: `width:${Math.min(1, best) * 100}%` }), shop.steps(id).map((step) => h('i', { class: `boss-step${shop.has(step) ? ' got' : ''}`, style: `left:${step.at * 100}%` }))),
      h('span', { class: 'soft small' }, best >= 1 ? t('choose.beaten') : best > 0 ? t('shop.best', { n: percent(Math.min(0.99, best)) }) : t('shop.never')));
  };
  const nextStep = (): Child => {
    if (bosses.every((id) => shop.bestOf(id) >= 1)) return h('p', { class: 'soft small', test: 'all-beaten' }, t('shop.done'));
    const step = shop.steps(shop.save.boss!).find((one) => !shop.has(one));
    return step && h('p', { class: 'soft small', test: 'next-step' }, t(`shop.next.${step.at * 100}`, { what: gives(desk, step.gives) }));
  };

  const column = (id: ElementId, i: number) => h('div', { class: 'shop-column', style: `--own:${partColor(id)}` },
    h('button', { class: 'shop-element', test: `element-${id}`, on: { click: () => desk.open(elementPage(desk, id)) } }, kit.token(id, 54), h('b', {}, kit.elementName(id)), i < 3 && h('span', { class: 'passes-on' }, sign('arrow', 18))),
    shop.pair(id).map((ability, which) => h('button', { class: 'shop-ability', test: `choose-${id}-${which}`, on: { click: () => desk.open(abilityPage(desk, id, which as 0 | 1)) } },
      ability.sign && signMark(ability.sign, 18), h('span', { class: `ability-name${/\S{11}/.test(kit.abilityName(ability.id)) ? ' long' : ''}` }, kit.abilityName(ability.id)))));

  const figureSlot = (at: number) => {
    const figure = shop.figure(shop.build.figures?.[at] ?? '');
    return h('button', { class: `slot${figure ? '' : ' empty-slot'}`, test: `figure-slot-${at}`, on: { click: () => desk.open(figuresPage(desk)) } },
      figure ? [desk.recipe(figure, 17), h('b', {}, desk.figureName(figure.id)), shop.lacks(figure).length > 0 && h('span', { class: 'bad small' }, t('shop.figure.lacks.short'))] : [sign('plus', 20), h('span', { class: 'soft small' }, t('shop.figure.empty'))]);
  };
  const itemSlot = (slot: SelfSlot) => {
    const id = shop.build.selfItems[slot];
    return h('button', { class: `slot${id ? '' : ' empty-slot'}`, test: `item-slot-${slot}`, on: { click: () => desk.open(itemPage(desk, slot)) } },
      h('span', { class: 'soft small' }, t(`shop.slot.${slot}`)), id ? h('b', {}, desk.itemName(id)) : sign('plus', 20));
  };

  const render = () => {
    const learned = shop.save.practised >= levels;
    const { scrollTop } = body;
    const left = shop.pointsLeft;
    put(body, [
      h('div', { class: 'bosses', role: 'radiogroup' }, bosses.map(bossCard)), h('div', { class: 'about-row' }, nextStep(),
        h('button', { class: 'about-boss', test: 'about-boss', on: { click: actions.about } }, t('shop.about'), sign('arrow', 16))),
      h('section', { class: 'shop-part' }, h('div', { class: 'shop-row' }, shop.build.row.map(column))),
      h('section', { class: 'shop-part' }, h('h3', { class: 'shop-title' }, t('shop.figures')), h('div', { class: 'slots' }, Array.from({ length: FIGURES_CARRIED }, (_, i) => figureSlot(i)))),
      h('section', { class: 'shop-part' }, h('h3', { class: 'shop-title' }, t('shop.items')), h('div', { class: 'slots' }, shop.slots.map(itemSlot))),
      h('div', { class: 'shop-ways' },
        h('button', { class: `button quiet${left > 0 ? ' glow' : ''}`, test: 'open-tree', on: { click: actions.tree } }, sign('star', 20), left > 0 ? t(left === 1 ? 'shop.tree.point' : 'shop.tree.points', { n: left }) : t('shop.tree')),
        kit.button(t('choose.stats'), () => desk.open(desk.page({ title: t('choose.stats'), test: 'stats-page', body: () => statSheet(kit, shop.loadout()) })), { test: 'open-sheet' }),
        kit.button(t('shop.builds'), () => desk.open(buildsPage(desk)), { test: 'open-builds' }),
        kit.button(t('choose.how'), actions.guide, { test: 'how' })),
    ]);
    body.scrollTop = scrollTop;
    put(foot, [
      h('button', { class: `button ${learned ? 'quiet' : 'main'}`, test: 'learn', on: { click: actions.learn } }, learned ? t('choose.learn.again') : t('choose.learn', { n: shop.save.practised + 1, all: levels })),
      h('button', { class: `button ${learned ? 'main' : 'quiet'}`, test: 'begin', on: { click: actions.fight } }, learned && sign('play', 20), t('shop.fight')),
    ]);
  };
  return { element, render };
}
