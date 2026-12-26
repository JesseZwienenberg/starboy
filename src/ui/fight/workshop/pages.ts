import type { AbilityDef, ElementId, FightBuild, FigureDef, SelfSlot, TrialReward, TrialStep } from '../../../contracts/fight/index.ts';
import { FIGURES_CARRIED, SIGNS } from '../../../contracts/fight/index.ts';
import { h, type Child } from '../../dom.ts';
import type { Layer } from '../../layers.ts';
import { partColor, sign } from '../../signs.ts';
import { kindOf } from '../answers.ts';
import { percent, rounded, turns } from '../describe.ts';
import { signMark } from '../signs.ts';
import type { Desk } from './desk.ts';

/** What a step of the arc brings, in words. */
export function gives(desk: Desk, { points = 0, figures = [], items = [] }: TrialReward): string {
  const { t } = desk;
  const list = [
    ...(points > 0 ? [t(points === 1 ? 'shop.gives.point' : 'shop.gives.points', { n: points })] : []),
    ...figures.map((id) => t('shop.gives.figure', { name: desk.figureName(id) })), ...items.map((id) => t('shop.gives.item', { name: desk.itemName(id) })),
  ];
  return list.length > 1 ? `${list.slice(0, -1).join(', ')}${t('shop.and')}${list.at(-1)!}` : list.join('');
}
const earnedBy = (desk: Desk, step: TrialStep | undefined) =>
  (step ? desk.t(`shop.earn.${step.at * 100}`, { boss: desk.kit.input.texts.opponents[step.boss]!.name }) : desk.t('shop.earn.star'));

export const signTag = (desk: Desk, ability: AbilityDef) => ability.sign && h('span', { class: 'sign-tag' }, signMark(ability.sign, 15), desk.kit.texts.signs?.[ability.sign].name);

/** One element: what it does where it stands, and with whom it could change places. */
export function elementPage(desk: Desk, first: ElementId): Layer {
  const { shop, kit, t } = desk;
  let id = first;
  const page = desk.page({
    title: t('shop.element'), test: 'element-page', size: 'sheet',
    body: () => {
      const { row } = shop.build;
      const place = row.indexOf(id);
      const def = kit.element(id);
      const burst = kit.ability(def.burst);
      const status = kit.input.catalog.statuses.find(({ type }) => type === def.type);
      const next = row[(place + 1) % row.length]!;
      const swap = (other: ElementId) => h('button', { class: 'swap-with', test: `trade-${other}`, on: { click: () => {
        shop.change({ build: shop.traded(id, other) });
        desk.sound('link');
        // Who takes the place of someone outside the row is the one to read about now.
        if (!shop.build.row.includes(id)) { id = other; page.render(); }
      } } }, kit.token(other, 48), h('span', { class: 'small' }, kit.elementName(other)));
      const outside = kit.input.catalog.elements.filter((one) => !row.includes(one.id));
      return [
        h('div', { class: 'who', style: `--own:${partColor(id)}` }, kit.token(id, 60), h('div', { class: 'grow' }, h('h3', {}, kit.elementName(id)),
          h('p', { class: 'soft' }, t('shop.element.type', { type: kit.texts.damageTypes[def.type].name, status: status ? kit.texts.statuses[status.id].name : '' })))),
        h('ul', { class: 'says' },
          h('li', {}, t('shop.element.passes', { name: kit.elementName(next), what: t(`link.${def.link}.line`) })),
          place === 0 && h('li', {}, t('shop.element.first', { type: kit.texts.damageTypes[def.type].name })),
          place === row.length - 1 && burst && h('li', {}, t('shop.element.last', { name: kit.abilityName(burst.id), what: kit.texts.abilities[burst.id]?.line.replace(/^Je Sterrenslag: /, '') ?? '' }))),
        h('h3', { class: 'section' }, t('shop.element.move')), h('div', { class: 'swaps-with' }, row.filter((one) => one !== id).map(swap)),
        h('h3', { class: 'section' }, t('shop.element.replace')), h('div', { class: 'swaps-with' }, outside.map((one) => swap(one.id))),
      ];
    },
  });
  return page;
}

/** The three abilities of one element, for one of its two places. */
export function abilityPage(desk: Desk, element: ElementId, which: 0 | 1): Layer {
  const { shop, kit, t } = desk;
  const page = desk.page({
    title: t('shop.ability', { name: kit.elementName(element) }), test: 'ability-page', size: 'sheet',
    body: () => {
      const known = shop.learned();
      const pair = shop.pair(element).map(({ id }) => id);
      const sheet = kit.input.engine.sheet(shop.loadout());
      return h('div', { class: 'list' }, kit.input.catalog.abilities.filter((one) => one.element === element).map((ability) => {
        const at = pair.indexOf(ability.id);
        const price = [ability.cost.breath && t('fight.cost.breath', { n: rounded(ability.cost.breath) }), ability.cost.focus && t('fight.cost.focus', { n: rounded(ability.cost.focus) }),
          t('shop.ability.wait', { n: turns(t, ability.cooldown) })].filter(Boolean).join(' · ');
        return h('button', {
          class: `trial-build pick${at === which ? ' on' : ''}`, test: `ability-${ability.id}`, disabled: !known.has(ability.id), 'aria-pressed': String(at === which), style: `--own:${partColor(element)}`,
          on: { click: () => { if (at !== which) { shop.change({ build: shop.withAbility(ability, which) }); desk.sound('link'); } desk.close(page); } },
        }, h('span', { class: 'pick-top' }, h('b', { class: 'grow' }, kit.abilityName(ability.id)), signTag(desk, ability) || h('span', { class: 'soft small' }, t(`word.${kindOf(ability)}`))),
        h('span', { class: 'soft' }, kit.texts.abilities[ability.id]?.line),
        h('span', { class: 'numbers-line' }, kit.describe.ability(ability, sheet).join('. ')),
        h('span', { class: 'soft small' }, known.has(ability.id) ? price : t('shop.earn.star'), at === 1 - which && ` · ${t('shop.ability.other')}`));
      }));
    },
  });
  return page;
}

/** All figures there are: the three he carries, those he knows, and where the rest can be earned. */
export function figuresPage(desk: Desk): Layer {
  const { shop, kit, t } = desk;
  return desk.page({
    title: t('shop.figures'), test: 'figures-page',
    body: () => {
      const { signs } = kit.texts;
      const have = shop.signs();
      const carried = shop.build.figures ?? [];
      const row = (figure: FigureDef) => {
        const known = shop.knowsFigure(figure.id);
        const on = carried.includes(figure.id);
        const lacks = known ? shop.lacks(figure) : [];
        return h('button', {
          class: `trial-build pick${on ? ' on' : ''}${known ? '' : ' unknown'}`, test: `figure-${figure.id}`, 'aria-pressed': String(on), 'aria-disabled': String(!known),
          on: { click: () => {
            if (!known) return desk.sound('refused');
            const next = shop.withFigure(figure.id);
            if (next === shop.build) { desk.sound('refused'); return desk.note(t('shop.figures.full', { n: FIGURES_CARRIED })); }
            shop.change({ build: next });
            desk.sound('link');
          } },
        }, h('span', { class: 'pick-top' }, h('b', { class: 'grow' }, desk.figureName(figure.id)), desk.recipe(figure, 22)),
        h('span', { class: 'soft' }, kit.texts.figures?.[figure.id]?.line),
        (figure.gives.strength ?? 0) > 0 && h('span', { class: 'numbers-line' }, t('shop.figure.stronger', { n: percent(figure.gives.strength!) })),
        !known && h('span', { class: 'gold small' }, earnedBy(desk, shop.stepWith('figures', figure.id))),
        lacks.length > 0 && h('span', { class: 'bad small' }, t('shop.figure.lacks', { list: lacks.map((one) => signs?.[one].name ?? one).join(', ') })));
      };
      const known = shop.figures.filter(({ id }) => shop.knowsFigure(id));
      const rest = shop.figures.filter(({ id }) => !shop.knowsFigure(id));
      return [
        h('p', { class: 'lead' }, t('shop.figures.lead')),
        h('div', { class: 'have', test: 'have' }, h('span', { class: 'soft small' }, t('shop.figures.have')), h('div', { class: 'have-signs' }, SIGNS.map((one) => h('span', { class: `have-one${have[one] === 0 ? ' none' : ''}` }, signMark(one, 20), h('span', { class: 'small' }, signs?.[one].name), h('b', {}, have[one]))))),
        h('p', { class: 'label', test: 'carried' }, t('shop.figures.carried', { n: carried.length, all: FIGURES_CARRIED })),
        h('div', { class: 'list' }, known.map(row)),
        rest.length > 0 && [h('h3', { class: 'section' }, t('shop.figures.rest')), h('div', { class: 'list' }, rest.map(row))],
      ];
    },
  });
}

export function itemPage(desk: Desk, slot: SelfSlot): Layer {
  const { shop, kit, t } = desk;
  const page = desk.page({
    title: t(`shop.slot.${slot}`), test: 'item-page', size: 'sheet',
    body: () => {
      const own = new Set(shop.owned.items.map(({ item }) => item));
      const now = shop.build.selfItems[slot];
      return [
        h('p', { class: 'soft' }, t('shop.items.lead')),
        h('div', { class: 'list' }, shop.itemsFor(slot).map(({ id }) => {
          const known = own.has(id);
          const next = shop.withItem(slot, id === now ? undefined : id);
          return h('button', {
            class: `trial-build pick${id === now ? ' on' : ''}${known ? '' : ' unknown'}`, test: `item-${id}`, 'aria-pressed': String(id === now), 'aria-disabled': String(!known),
            on: { click: () => {
              if (!known) return desk.sound('refused');
              shop.change({ build: next });
              desk.sound('link');
              if (id !== now) desk.close(page);
            } },
          }, h('b', {}, desk.itemName(id)), h('span', { class: 'soft' }, kit.texts.items?.[id]?.line),
          known ? id !== now && desk.changes(shop.changes(next)) : h('span', { class: 'gold small' }, earnedBy(desk, shop.stepWith('items', id))));
        })),
      ];
    },
  });
  return page;
}

/** Ready builds to begin with, and his own to come back to. */
export function buildsPage(desk: Desk, first?: () => void): Layer {
  const { shop, kit, t } = desk;
  const load = (build: FightBuild, name: string) => {
    const before = shop.build;
    shop.change({ build: shop.clean(build), begun: true });
    desk.sound('starLit');
    desk.close(page);
    if (first) first(); else desk.note(t('shop.builds.loaded', { name }), () => shop.change({ build: before }));
  };
  const row = (build: FightBuild) => h('span', { class: 'trial-row' }, build.row.map((element, i) => [i > 0 && h('i', {}), kit.token(element, 34)]));
  const page = desk.page({
    title: t(first ? 'shop.first' : 'shop.builds'), test: 'builds-page',
    body: () => [
      h('p', { class: 'lead' }, t(first ? 'shop.first.lead' : 'shop.builds.lead')),
      !first && [
        h('div', { class: 'list' }, shop.save.builds.map(({ id, name, build }) => h('div', { class: 'kept' },
          h('button', { class: 'trial-build', test: `kept-${id}`, on: { click: () => load(build, name) } }, h('b', {}, name), row(build)),
          h('button', { class: 'icon', test: `drop-${id}`, 'aria-label': t('shop.builds.drop', { name }), on: { click: () => {
            const before = shop.save.builds;
            shop.change({ builds: before.filter((one) => one.id !== id) });
            desk.note(t('shop.builds.dropped', { name }), () => shop.change({ builds: before }));
          } } }, sign('close', 20))))),
        kit.button([sign('plus', 18), t('shop.builds.keep')], () => {
          const used = new Set(shop.save.builds.map(({ id }) => id));
          let n = 1;
          while (used.has(`own-${n}`)) n++;
          shop.change({ builds: [...shop.save.builds, { id: `own-${n}`, name: t('shop.builds.name', { n, first: kit.elementName(shop.build.row[0]) }), build: shop.build }] });
          desk.sound('reward');
        }, { test: 'keep' }),
        h('h3', { class: 'section' }, t('shop.builds.ready')),
      ] as Child,
      h('div', { class: 'list' }, shop.data.starters.map(({ id, build }) => {
        const text = kit.texts.starters?.[id];
        return h('button', { class: 'trial-build', test: `starter-${id}`, on: { click: () => load(build, text?.name ?? id) } },
          h('b', {}, text?.name ?? id), h('span', { class: 'soft' }, text?.line), row(build),
          h('span', { class: 'soft small' }, (build.figures ?? []).map((one) => desk.figureName(one)).join(' · ')));
      })),
    ],
  });
  return page;
}
