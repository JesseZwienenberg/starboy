import { REGION_IDS, FORCES, type Effect, type Force, type PartId, type RegionId, type SkyStar, type StarId } from '../contracts/index.ts';
import type { App } from './app.ts';
import { h, type Child } from './dom.ts';
import type { Layer } from './layers.ts';
import { forceSign, partSign, PART_REGION, sign } from './signs.ts';

type Filter = { by: 'big' } | { by: 'open' } | { by: 'force'; force: Force } | { by: 'part'; part: PartId };

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function effectsOf(app: App, star: SkyStar): readonly Effect[] {
  const { bigStars, duoStars, smallKinds } = app.session.data.catalog;
  switch (star.kind) {
    case 'heart': return [];
    case 'big': return bigStars.find(({ id }) => id === star.bigStar)?.effects ?? [];
    case 'duo': return duoStars.find(({ id }) => id === star.duoStar)?.effects ?? [];
    case 'small': return smallKinds.find(({ id }) => id === star.smallKind)?.effects ?? [];
  }
}
export function textOf(app: App, star: SkyStar) {
  const { texts } = app.words;
  const missing = { name: '', line: '' };
  switch (star.kind) {
    case 'heart': return { name: app.t('heart.name'), line: app.t('heart.line') };
    case 'big': return texts.bigStars[star.bigStar] ?? missing;
    case 'duo': return texts.duoStars[star.duoStar] ?? missing;
    case 'small': return texts.smallKinds[star.smallKind] ?? missing;
  }
}

/** A search field on top of the sky. Stars that fit light up; the rest dims. */
export function findLayer(app: App, show: (matching: ReadonlySet<StarId> | undefined) => void): Layer {
  const { session, words, t } = app;
  let text = '';
  let filter: Filter | undefined;
  const same = (one: Filter) => JSON.stringify(one) === JSON.stringify(filter);
  const field = h('input', { type: 'search', placeholder: t('find.placeholder'), 'aria-label': t('find.title'), test: 'find-text', autocomplete: 'off', enterkeyhint: 'search' });
  const chips = h('div', { class: 'chips scroll' });
  const count = h('p', { class: 'find-count', 'aria-live': 'polite', test: 'found' });

  const about = (star: SkyStar): string => {
    if (star.kind === 'heart') return '';
    const { name, line } = textOf(app, star);
    const regions: RegionId[] = star.kind === 'duo' ? [star.region, star.otherRegion] : [star.region];
    return plain(`${name} ${line} ${regions.map((region) => words.texts.regions[region].name).join(' ')}`);
  };
  const fits = (star: SkyStar, open: ReadonlySet<StarId>): boolean => {
    if (!filter) return true;
    if (filter.by === 'big') return star.kind === 'big' || star.kind === 'duo';
    if (filter.by === 'open') return open.has(star.id);
    const effects = effectsOf(app, star);
    if (filter.by === 'part') {
      const { part } = filter;
      return effects.some((effect) => (effect.kind === 'stat' ? effect.part === part : Object.values(effect.params).includes(part)))
        || (star.kind !== 'heart' && about(star).includes(plain(words.part(part))));
    }
    return about(star).includes(plain(words.force(filter.force)));
  };
  /** Goes to a star that fits when none is in sight, once the player stops typing. */
  let going = 0;
  const bringInSight = (found: readonly SkyStar[]) => {
    clearTimeout(going);
    if (!found.length) return;
    going = window.setTimeout(() => {
      const { sky } = session.input;
      const [top, bottom] = [layer.element.getBoundingClientRect().bottom, window.innerHeight * 0.72];
      const seen = found.some(({ id }) => {
        const at = sky.screenPosition(id);
        return at && at.x > 0 && at.x < window.innerWidth && at.y > top && at.y < bottom;
      });
      if (!seen) sky.focus(found.reduce((best, star) => (Math.hypot(star.x, star.y) < Math.hypot(best.x, best.y) ? star : best)).id);
    }, 350);
  };
  const update = () => {
    for (const chip of chips.children) chip.classList.toggle('on', chip.getAttribute('data-filter') === JSON.stringify(filter));
    const wanted = plain(text.trim());
    if (!wanted && !filter) {
      clearTimeout(going);
      count.textContent = t('find.lead');
      return show(undefined);
    }
    const open = session.graph.choosable(session.lit);
    const found = session.map.stars.filter((star) => star.kind !== 'heart' && fits(star, open) && wanted.split(/\s+/).every((word) => about(star).includes(word)));
    count.textContent = found.length ? words.count('find.found', found.length) : t('find.nothing');
    show(new Set(found.map(({ id }) => id)));
    bringInSight(found);
  };
  const chip = (label: Child, one: Filter) => h('button', {
    class: 'chip', 'data-filter': JSON.stringify(one), test: `filter-${'force' in one ? one.force : 'part' in one ? one.part : one.by}`,
    on: { click: () => { filter = same(one) ? undefined : one; app.sound('tap'); update(); } },
  }, label);
  chips.append(
    chip(t('find.open'), { by: 'open' }), chip(t('find.big'), { by: 'big' }),
    ...REGION_IDS.map((region) => (Object.keys(PART_REGION) as PartId[]).find((part) => PART_REGION[part] === region)!)
      .map((part) => chip([partSign(part, 18), words.part(part)], { by: 'part', part })),
    ...FORCES.map((force) => chip([forceSign(force, 18), words.force(force)], { by: 'force', force })));
  field.addEventListener('input', () => { text = field.value; update(); });
  field.addEventListener('keydown', (event) => { if (event.key === 'Enter') field.blur(); });

  const layer: Layer = {
    element: h('div', { class: 'find', test: 'find' },
      h('div', { class: 'find-bar' }, sign('search', 20), field, h('button', { class: 'icon', 'aria-label': t('close'), test: 'find-close', on: { click: () => app.close(layer) } }, sign('close', 20))),
      chips, count),
    render: update,
    closed: () => {
      clearTimeout(going);
      show(undefined);
    },
  };
  return layer;
}
