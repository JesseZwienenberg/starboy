import type { ItemChoiceLevel, ItemDef, ItemId, ItemLevel, MomentItem, MomentShape, OwnedItem, PartId } from '../contracts/index.ts';
import type { App } from './app.ts';
import { h, s, type Child } from './dom.ts';
import { shapeSign, sign } from './signs.ts';

type Carrier = PartId | 'self';
const SHAPES: readonly MomentShape[] = ['drop', 'leaf', 'shell', 'key', 'feather', 'stone'];

/** A small repeatable number from a name. */
function seeded(text: string) {
  let state = 2166136261;
  for (const letter of text) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822519) ^ 0x9e3779b9;
    return ((state ^ (state >>> 13)) >>> 0) / 4294967296;
  };
}

/** Every item is a little constellation of its own; a moment has the shape the player picked. */
export function itemSign(app: App, id: ItemId, size = 44): HTMLElement {
  const moment = app.session.state.moments.find((one) => one.id === id);
  if (moment) return h('span', { class: 'medal moment', style: `--size:${size}px` }, shapeSign(moment.shape, size * 0.56));
  const next = seeded(id);
  const count = 4 + Math.floor(next() * 3);
  const turn = next() * 6.28;
  const points = Array.from({ length: count }, (_, i) => {
    const angle = turn + (i / count) * 6.28 + (next() - 0.5) * 0.7;
    const away = i % 2 ? 5 + next() * 4 : 11 + next() * 5;
    return [22 + Math.cos(angle) * away, 22 + Math.sin(angle) * away] as const;
  });
  const line = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') + (next() > 0.45 ? 'Z' : '');
  return h('span', { class: 'medal', style: `--size:${size}px` }, s('svg', { viewBox: '0 0 44 44', width: size, height: size, 'aria-hidden': 'true' },
    s('path', { d: line, class: 'medal-line' }), points.map(([x, y], i) => s('circle', { cx: x, cy: y, r: i === 0 ? 3 : 1.8, class: 'medal-star' }))));
}

const definition = (app: App, id: ItemId): ItemDef | undefined => {
  const moment = app.session.state.moments.find((one) => one.id === id);
  return app.session.data.catalog.items.find((one) => one.id === (moment ? moment.effectOf : id));
};
export function itemText(app: App, id: ItemId): { name: string; line: string } | undefined {
  const { texts } = app.words;
  const moment = app.session.state.moments.find((one) => one.id === id);
  if (moment) return { name: moment.title, line: texts.items[moment.effectOf]?.line ?? '' };
  return app.session.state.items.some((one) => one.item === id) ? texts.items[id] : undefined;
}

const carrierOf = (app: App, id: ItemId): Carrier | undefined => {
  const { build } = app.session;
  if (build.selfItem === id) return 'self';
  return build.parts.find((part) => build.partItems[part] === id);
};
const fits = (item: ItemDef, carrier: Carrier) =>
  (item.slot === 'self') === (carrier === 'self') && (!item.onlyFor || item.onlyFor === carrier);
const allIds = (app: App) => [...app.session.state.items.map(({ item }) => item), ...app.session.state.moments.map(({ id }) => id)];

/** Gives an item to a carrier. It leaves whoever had it. */
function give(app: App, id: ItemId | undefined, carrier: Carrier) {
  const { selfItem, partItems: before, ...build } = app.session.build;
  const partItems = Object.fromEntries(Object.entries(before).filter(([part, item]) => item !== id && part !== carrier));
  const self = carrier === 'self' ? id : selfItem === id ? undefined : selfItem;
  if (id && carrier !== 'self') partItems[carrier] = id;
  app.session.commit({ ...app.session.state, current: { ...build, partItems, ...(self ? { selfItem: self } : {}) } });
}

const row = (app: App, id: ItemId, click: () => void, extra?: Child, below?: Child) => {
  const text = itemText(app, id)!;
  return h('button', { class: 'item', test: `item-${id}`, on: { click } }, itemSign(app, id),
    h('span', { class: 'grow' }, h('b', {}, text.name), h('span', { class: 'soft' }, text.line), below), extra);
};

export function itemPicker(app: App, carrier: Carrier) {
  const { session, words, t } = app;
  const name = carrier === 'self' ? t('items.you') : words.part(carrier);
  const layer = app.panel({
    title: t('items.for', { name }), test: 'item-picker',
    body: () => {
      const now = carrier === 'self' ? session.build.selfItem : session.build.partItems[carrier];
      const options = allIds(app).filter((id) => { const item = definition(app, id); return item && fits(item, carrier); });
      return [
        options.length === 0 && h('p', { class: 'empty' }, t('items.noneFits')),
        h('div', { class: 'list' }, options.map((id) => {
          const holder = carrierOf(app, id);
          return row(app, id, () => { give(app, id === now ? undefined : id, carrier); app.sound('link'); app.layers.close(layer); },
            id === now ? h('span', { class: 'on-mark' }, sign('check', 20)) : holder && h('span', { class: 'soft small' }, holder === 'self' ? t('items.you') : words.part(holder)));
        })),
      ];
    },
    foot: () => (carrier === 'self' ? session.build.selfItem : session.build.partItems[carrier])
      && app.button(t('items.takeOff'), () => { give(app, undefined, carrier); app.close(layer); }, { test: 'item-off' }),
  });
  return layer;
}

export function chestPanel(app: App) {
  const { session, t } = app;
  const toChoose = ({ level, choices }: OwnedItem) => ([3, 5] as const).some((at) => level >= at && choices[at] === undefined)
    && h('span', { class: 'to-choose' }, t('items.toChoose'));
  const layer = app.panel({
    title: t('items.title'), test: 'chest',
    body: () => [
      h('p', { class: 'dust', test: 'dust' }, sign('dust', 26), h('b', {}, session.rules.dustLeft(session.state)), ' ',
        h('button', { class: 'term', 'data-term': 'dust' }, app.words.texts.terms.dust.name)),
      session.state.items.length === 0 && h('p', { class: 'empty' }, t('items.empty')),
      h('div', { class: 'list' }, session.state.items.map((one) => row(app, one.item, () => app.open(itemPanel(app, one.item)), pips(one.level), toChoose(one)))),
      h('h3', { class: 'section' }, t('moments.title')),
      h('p', { class: 'soft' }, t('moments.lead')),
      h('div', { class: 'list' }, session.state.moments.map((moment) => row(app, moment.id, () => app.open(momentPanel(app, moment)), h('span', { class: 'soft small' }, app.words.date(moment.day))))),
      session.state.items.length > 0 && app.button([sign('plus', 18), t('moments.new')], () => app.open(momentPanel(app)), { test: 'moment-new' }),
    ],
  });
  return layer;
}

const pips = (level: number) => h('span', { class: 'pips', 'aria-label': `${level} / 5` },
  [1, 2, 3, 4, 5].map((at) => h('i', { class: at <= level ? 'on' : '' })));

function itemPanel(app: App, id: ItemId) {
  const { session, words, t } = app;
  const change = (next: Partial<OwnedItem>) =>
    session.change({ items: session.state.items.map((one) => (one.item === id ? { ...one, ...next } : one)) });
  const layer = app.panel({
    title: words.texts.items[id]!.name, test: 'item',
    body: () => {
      const own = session.state.items.find((one) => one.item === id);
      const def = definition(app, id);
      if (!own || !def) return null;
      const text = words.texts.items[id]!;
      const cost = session.rules.nextLevelCost(own);
      const left = session.rules.dustLeft(session.state);
      const choice = (at: ItemChoiceLevel) => h('div', { class: 'choice' },
        h('p', { class: 'label' }, t('items.choice', { n: at })),
        ([0, 1] as const).map((which) => h('button', {
          class: `option${own.choices[at] === which ? ' on' : ''}`, test: `choice-${at}-${which}`, disabled: own.level < at, 'aria-pressed': own.choices[at] === which,
          on: { click: () => { app.sound('tap'); change({ choices: { ...own.choices, [at]: which } }); } },
        }, own.choices[at] === which && sign('check', 18), text.choices[at][which])));
      const holder = carrierOf(app, id);
      const numbers = words.numbers([...def.levels[own.level - 1]!]);
      return [
        h('div', { class: 'hero' }, itemSign(app, id, 104), pips(own.level)),
        h('p', { class: 'big-line' }, words.rich(text.line)),
        h('p', { class: 'soft center' }, def.onlyFor ? t('items.onlyFor', { name: words.part(def.onlyFor) }) : def.slot === 'self' ? t('items.selfSlot') : t('items.anyPart'),
          holder && ` ${t('items.heldBy', { name: holder === 'self' ? t('items.you') : words.part(holder) })}`),
        choice(3), choice(5),
        numbers.length > 0 && h('details', {}, h('summary', {}, t('details')), h('ul', { class: 'numbers' }, numbers.map((one) => h('li', {}, one)))),
        cost !== undefined && h('p', { class: 'soft center' }, t('items.dustLeft', { n: left })),
      ];
    },
    foot: () => {
      const own = session.state.items.find((one) => one.item === id)!;
      const cost = session.rules.nextLevelCost(own);
      return [
        own.level > 1 && app.button(t('items.lower'), () => {
          const level = (own.level - 1) as ItemLevel;
          change({ level, choices: Object.fromEntries(Object.entries(own.choices).filter(([at]) => Number(at) <= level)) });
          app.sound('starReturned');
        }, { test: 'item-lower', kind: 'plain' }),
        cost !== undefined && app.button([t('items.raise'), sign('dust', 18), String(cost)], () => {
          change({ level: (own.level + 1) as ItemLevel });
          app.sound('reward');
        }, { test: 'item-raise', kind: 'main', off: cost > session.rules.dustLeft(session.state) }),
      ];
    },
  });
  return layer;
}

function momentPanel(app: App, existing?: MomentItem) {
  const { session, words, t } = app;
  const today = session.input.clock.today();
  // Only what the player has found already, so a moment never spoils an item.
  const effects = session.state.items.map(({ item }) => item);
  let { title, day, shape, effectOf } = existing ?? { title: '', day: today, shape: 'drop' as MomentShape, effectOf: effects[0]! };
  const field = h('input', { type: 'text', maxlength: 40, value: title, test: 'moment-title', placeholder: t('moments.example'), autocomplete: 'off', enterkeyhint: 'done' });
  const date = h('input', { type: 'date', value: day, max: today, test: 'moment-day' });
  field.addEventListener('input', () => {
    title = field.value;
    keep.disabled = !title.trim();
  });
  // The browser writes a date the way its own language does, so ours lies on top.
  const said = h('span', { class: 'said', 'aria-hidden': 'true' }, words.date(day));
  date.addEventListener('change', () => {
    if (date.value) day = date.value;
    said.textContent = words.date(day);
  });
  date.addEventListener('click', () => { try { date.showPicker(); } catch { /* It opens by itself, or can be typed. */ } });
  const keep = app.button(t('moments.keep'), () => {
    if (!title.trim()) return;
    const moment: MomentItem = { id: existing?.id ?? `moment-${session.input.clock.now().toString(36)}`, title: title.trim(), day, shape, effectOf };
    session.change({ moments: existing ? session.state.moments.map((one) => (one.id === moment.id ? moment : one)) : [...session.state.moments, moment] });
    app.sound('reward');
    app.layers.close(layer);
  }, { test: 'moment-keep', kind: 'main', off: !title.trim() });
  const layer = app.panel({
    title: existing ? t('moments.change') : t('moments.new'), test: 'moment',
    body: () => [
      h('p', { class: 'soft' }, t('moments.private')),
      h('label', { class: 'field' }, t('moments.what'), field),
      h('label', { class: 'field' }, t('moments.when'), h('span', { class: 'dated' }, date, said)),
      h('p', { class: 'label' }, t('moments.shape')),
      h('div', { class: 'chips' }, SHAPES.map((one) => h('button', {
        class: `chip shape${shape === one ? ' on' : ''}`, 'aria-pressed': shape === one, 'aria-label': words.texts.momentShapes[one], test: `shape-${one}`,
        on: { click: () => { shape = one; app.sound('tap'); layer.render(); } },
      }, shapeSign(one, 28)))),
      h('p', { class: 'label' }, t('moments.effect')),
      h('div', { class: 'list' }, effects.map((id) => h('button', {
        class: `option${effectOf === id ? ' on' : ''}`, 'aria-pressed': effectOf === id, test: `effect-${id}`,
        on: { click: () => { effectOf = id; app.sound('tap'); layer.render(); } },
      }, effectOf === id && sign('check', 18), words.texts.items[id]!.line))),
    ],
    foot: () => [
      existing && app.button(t('moments.remove'), () => {
        const before = session.state;
        const holder = carrierOf(app, existing.id);
        if (holder) give(app, undefined, holder);
        session.change({ moments: session.state.moments.filter((one) => one.id !== existing.id) });
        app.layers.close(layer);
        app.note(t('moments.removed'), () => session.change({ moments: before.moments, current: before.current }));
      }, { test: 'moment-remove', kind: 'plain' }),
      keep,
    ],
  });
  return layer;
}
