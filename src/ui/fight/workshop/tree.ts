import type { RegionId, StarId } from '../../../contracts/index.ts';
import { put } from '../../app.ts';
import { h, type Child } from '../../dom.ts';
import type { Layer } from '../../layers.ts';
import { partColor, REGION_PART, sign } from '../../signs.ts';
import type { Desk } from './desk.ts';
import type { StarAt } from './state.ts';

/** The sky with its stars, and below it what the chosen one does. */
export function treeLayer(desk: Desk, closed: () => void): Layer {
  const { shop, kit, sky, t } = desk;
  let chosen: StarId | undefined;
  const top = h('header', { class: 'tree-top' });
  const card = h('div', { class: 'star-sheet tree-card', test: 'star-card' });
  const element = h('section', { class: 'tree', test: 'tree' }, top, card);
  const fit = () => sky.setInsets({ top: top.getBoundingClientRect().height, bottom: card.getBoundingClientRect().height });
  const watch = new ResizeObserver(fit);

  const choose = (id: StarId | undefined) => {
    chosen = id;
    if (id) desk.sound('tap');
    layer.render();
  };
  const region = (id: RegionId) => kit.input.texts.regions?.[id].name ?? id;
  const color = (id: RegionId) => partColor(REGION_PART[id]);

  const about = ({ place, def }: StarAt): Child => {
    const lit = shop.isLit(place.id);
    const route = lit ? [] : shop.route(place.id);
    const next = lit ? shop.withoutStar(place.id) : shop.withStars(route);
    const taking = lit ? Object.keys(shop.build.stars).length - Object.keys(next.stars).length : 0;
    const short = route.length - shop.pointsLeft;
    const text = kit.texts.stars?.[def.id];
    return [
      h('header', {}, h('div', { class: 'grow' }, h('p', { class: 'kind', style: `--own:${color(place.region)}` }, t(def.kind === 'big' ? 'shop.star.big' : 'shop.star.small', { region: region(place.region) })), h('h2', { test: 'star-name' }, text?.name ?? def.id)),
        h('button', { class: 'icon', test: 'star-close', 'aria-label': t('back'), on: { click: () => choose(undefined) } }, sign('close', 20))),
      h('p', { class: 'star-line' }, text?.line),
      route.length > 1 && h('p', { class: 'soft small' }, t(route.length === 2 ? 'shop.star.way.one' : 'shop.star.way', { n: route.length - 1 })),
      desk.changes(shop.changes(next)),
      h('div', { class: 'actions' }, lit
        ? kit.button(taking > 1 ? t(taking === 2 ? 'shop.star.back.one' : 'shop.star.back.more', { n: taking - 1 }) : t('shop.star.back'), () => {
          const before = shop.build;
          shop.change({ build: next });
          desk.sound('starReturned');
          desk.note(t(taking === 1 ? 'shop.star.returned.one' : 'shop.star.returned', { n: taking }), () => shop.change({ build: before }));
        }, { test: 'return-star' })
        : h('button', { class: 'button main', test: 'light', disabled: short > 0 || route.length === 0, on: { click: () => {
          shop.change({ build: next });
          desk.sound('starLit');
        } } }, short > 0 ? t(short === 1 ? 'shop.star.short.one' : 'shop.star.short', { n: short }) : route.length > 1 ? t('shop.star.light.way', { n: route.length }) : t('shop.star.light'))),
    ];
  };

  const layer: Layer = {
    element,
    render: () => {
      const { catalog } = shop.data;
      sky.set({ map: catalog.sky, stars: catalog.stars, lit: shop.build.stars, ...(chosen ? { selected: chosen } : {}) });
      const left = shop.pointsLeft;
      put(top, [
        h('button', { class: 'icon round', test: 'close', 'aria-label': t('back'), on: { click: () => { desk.sound('tap'); desk.close(layer); } } }, sign('back')),
        h('span', { class: 'pill', test: 'points' }, sign('star', 18), h('b', {}, t(left === 1 ? 'shop.points.one' : 'shop.points', { n: left }))), h('span', { class: 'grow' }),
        h('button', { class: 'icon round', test: 'whole-sky', 'aria-label': t('shop.tree.whole'), on: { click: () => { desk.sound('tap'); sky.focus('all'); } } }, sign('whole')),
        h('button', { class: 'icon round', test: 'open-list', 'aria-label': t('shop.tree.list'), on: { click: () => desk.open(listPage(desk, (id) => { choose(id); sky.focus(id); })) } }, sign('search')),
      ]);
      const star = chosen && shop.star(chosen);
      const { scrollTop } = card;
      put(card, star ? about(star) : h('p', { class: 'center soft', test: 'tree-hint' }, t('shop.tree.hint')));
      card.scrollTop = scrollTop;
      fit();
    },
    closed: () => { off(); watch.disconnect(); closed(); },
    back: () => { if (!chosen) return false; choose(undefined); return true; },
  };
  const off = sky.onSelect((id) => { if (element.isConnected && desk.layers.top === layer) choose(id === 'heart' ? undefined : id); });
  watch.observe(card);
  return layer;
}

/** All stars in words: the big ones first, for who looks for an idea. */
function listPage(desk: Desk, pick: (id: StarId) => void): Layer {
  const { shop, kit, t } = desk;
  const all = shop.data.catalog.sky.stars.flatMap(({ id }) => shop.star(id) ?? []);
  const page = desk.page({
    title: t('shop.tree.list'), test: 'star-list',
    body: () => [
      ['big', 'small'].map((kind) => {
        const some = all.filter(({ def }) => (def.kind === 'small') === (kind === 'small'));
        return some.length > 0 && [h('h3', { class: 'section' }, t(`shop.list.${kind}`)), h('div', { class: 'list' }, some.map(({ place, def }) => {
          const text = kit.texts.stars?.[def.id];
          return h('button', { class: `item${shop.isLit(place.id) ? ' lit' : ''}`, test: `starlist-${place.id}`, on: { click: () => { desk.close(page); pick(place.id); } } },
            h('i', { class: 'dot', style: `--own:${partColor(REGION_PART[place.region])}` }), h('span', { class: 'grow' }, h('b', {}, text?.name ?? def.id), h('span', { class: 'soft' }, text?.line)),
            shop.isLit(place.id) ? sign('check', 20) : h('span', { class: 'soft small' }, shop.route(place.id).length));
        }))];
      }),
    ],
    foot: () => Object.keys(shop.build.stars).length > 0 && kit.button(t('shop.tree.clear'), () => {
      const before = shop.build;
      shop.change({ build: { ...shop.build, stars: {} } });
      desk.sound('starReturned');
      desk.note(t('shop.tree.cleared'), () => shop.change({ build: before }));
    }, { test: 'clear-stars' }),
  });
  return page;
}
