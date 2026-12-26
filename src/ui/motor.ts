import {
  FORCES, PART_IDS, type ItemId, type Order, type OrderAction, type OrderCondition, type Orders, type PartId, type PartRow, type Share,
} from '../contracts/index.ts';
import { swapped } from '../save/upkeep.ts';
import { put, type App } from './app.ts';
import { h, type Child } from './dom.ts';
import { itemPicker, itemSign, itemText } from './items.ts';
import { forceSign, partColor, partSign, sign } from './signs.ts';

const partDef = (app: App, id: PartId) => app.session.data.catalog.parts.find((part) => part.id === id)!;

/** Puts `part` where `other` is; when both are in the row they change places. */
export function exchange(row: PartRow, part: PartId, other: PartId): PartRow {
  const [a, b] = [row.indexOf(part), row.indexOf(other)];
  if (a >= 0 && b >= 0) return swapped(row, a, b);
  if (a < 0 && b < 0) return row;
  const next = [...row];
  next[a >= 0 ? a : b] = a >= 0 ? other : part;
  return next as unknown as PartRow;
}

export function motorPanel(app: App) {
  const { session, words, t } = app;
  let chosen: PartId | undefined;
  /** The part that `chosen` might change places with. */
  let candidate: PartId | undefined;
  const lead = h('p', { class: 'lead', test: 'motor-lead' });
  const choose = (part: PartId | undefined) => {
    chosen = part;
    candidate = undefined;
    layer.render();
  };
  const trade = (part: PartId, other: PartId) => {
    const next = exchange(session.build.parts, part, other);
    if (next === session.build.parts) return;
    app.sound('link');
    candidate = undefined;
    session.setBuild({ parts: next });
  };
  /** Which way a trade would go. How far, only an attempt tells. */
  const outlook = (part: PartId, with_: PartId): Child => {
    const mood = session.direction({ ...session.build, parts: exchange(session.build.parts, part, with_) });
    return h('span', { class: `preview ${mood}`, test: 'trade-preview' }, sign(mood === 'better' ? 'up' : mood === 'worse' ? 'back' : 'minus', 18),
      h('span', {}, h('b', {}, t(`trade.${mood}`)), h('small', {}, t('preview.against', { name: words.challenge(session.target.challenge.id) }))));
  };
  const leadText = () => t(session.reversed ? 'motor.leadReversed' : 'motor.lead');
  /** While a part is dragged over another, the line on top says what letting go would do. */
  const hover = (part: PartId, over?: PartId) => {
    const real = over && exchange(session.build.parts, part, over) !== session.build.parts;
    put(lead, real ? outlook(part, over) : leadText());
  };

  const tile = (part: PartId) => {
    const element = h('button', {
      class: `tile${chosen === part ? ' chosen' : ''}`, test: `part-${part}`, 'data-part': part, 'aria-pressed': chosen === part,
      on: { click: () => { app.sound('tap'); choose(chosen === part ? undefined : part); } },
    }, app.token(part, { size: 62 }), h('span', { class: 'tile-name' }, words.part(part)));
    makeDraggable(element, part, trade, hover);
    return element;
  };

  const about = (part: PartId): Child => {
    const { link, output, rest } = partDef(app, part);
    const row = session.build.parts;
    const inRow = row.includes(part);
    const passes = words.texts.links[link];
    const next = inRow ? row[row.indexOf(part) + (session.reversed ? -1 : 1)] : undefined;
    return h('div', { class: 'card', test: 'part-about', style: `--own:${partColor(part)}` },
      h('h3', {}, words.part(part)),
      h('p', {}, words.rich(words.texts.parts[part].line)),
      h('p', { class: 'makes' }, t('motor.makes'), FORCES.flatMap((force, i) => (output[i]! >= 0.7
        ? [h('span', { class: 'made' }, forceSign(force, 18), words.force(force))] : [])),
        rest > 0 && h('button', { class: 'term', 'data-term': 'rest' }, words.texts.terms.rest.name)),
      h('p', { class: 'soft' }, h('b', {}, passes.name), ' ', words.rich(passes.line),
        inRow && !next && ` ${t('motor.lastPassesNothing')}`),
      h('p', { class: 'label' }, t('motor.swapWith')),
      h('div', { class: 'swaps' }, PART_IDS.filter((one) => one !== part && (inRow || row.includes(one))).map((one) =>
        h('button', {
          class: `swap${candidate === one ? ' on' : ''}`, test: `swap-${one}`, 'aria-label': words.part(one), 'aria-pressed': candidate === one,
          on: { click: () => { app.sound('tap'); candidate = candidate === one ? undefined : one; layer.render(); } },
        }, app.token(one, { size: 48 })))),
      candidate && [outlook(part, candidate), app.button([sign('swap', 18), t('trade.do', { name: words.part(candidate).replace(/^De /, 'de ') })], () => trade(part, candidate!), { test: 'trade', kind: 'main' })],
    );
  };

  const layer = app.panel({
    title: t('motor.title'), test: 'motor',
    body: () => {
      put(lead, leadText());
      const { reversed } = session;
      const row = session.build.parts;
      const bench = PART_IDS.filter((part) => !row.includes(part));
      const showOrders = session.opened('orders');
      const showItems = session.opened('items');
      return [
        lead,
        h('div', { class: 'row', test: 'row' }, row.flatMap((part, i): Child[] => [
          i > 0 && h('span', { class: `passes${reversed ? ' reversed' : ''}`, style: `--own:${partColor(row[reversed ? i : i - 1]!)}` }, sign('arrow', 18)), tile(part)])),
        h('div', { class: 'links' }, (reversed ? row.slice(1) : row.slice(0, 3)).map((part) => {
          const { link } = partDef(app, part);
          return h('span', {}, h('button', { class: 'term', 'data-term': `link:${link}`, style: `color:${partColor(part)}` }, words.texts.links[link].name), h('small', {}, words.texts.links[link].short));
        })),
        chosen ? about(chosen) : null,
        h('div', { class: 'bench' }, h('span', { class: 'label' }, t('motor.bench')), bench.map(tile)),
        showOrders && ordersSection(app),
        showItems && [
          h('h3', { class: 'section' }, t('items.carried')),
          h('div', { class: 'carried' }, [...row, 'self' as const].map((carrier) => {
            const id = carrier === 'self' ? session.build.selfItem : session.build.partItems[carrier];
            const found = id && itemText(app, id);
            return h('button', { class: 'carry', test: `carry-${carrier}`, on: { click: () => app.open(itemPicker(app, carrier)) } },
              h('span', { class: 'carrier' }, carrier === 'self' ? sign('self', 26) : partSign(carrier, 26)),
              found ? itemSign(app, id as ItemId) : h('span', { class: 'socket' }, sign('plus', 18)),
              h('span', {}, found ? found.name : h('span', { class: 'soft' }, t('items.none'))));
          })),
        ],
      ];
    },
  });
  return layer;
}

/** Drag one part onto another. A tap still counts as a tap. */
function makeDraggable(element: HTMLElement, part: PartId, trade: (part: PartId, other: PartId) => void, hover: (part: PartId, over?: PartId) => void) {
  element.addEventListener('pointerdown', (down) => {
    if (!down.isPrimary) return;
    let moving = false;
    let over: HTMLElement | undefined;
    const move = (event: PointerEvent) => {
      const [dx, dy] = [event.clientX - down.clientX, event.clientY - down.clientY];
      if (!moving && Math.hypot(dx, dy) < 9) return;
      if (!moving) {
        moving = true;
        element.setPointerCapture(event.pointerId);
        element.classList.add('dragging');
      }
      element.style.transform = `translate(${dx}px,${dy}px) scale(1.12)`;
      const under = document.elementsFromPoint(event.clientX, event.clientY)
        .map((one) => one.closest<HTMLElement>('[data-part]')).find((one) => one && one !== element) ?? undefined;
      if (under !== over) {
        over?.classList.remove('over');
        under?.classList.add('over');
        over = under;
        hover(part, under?.dataset.part as PartId | undefined);
      }
    };
    const stop = (event: PointerEvent) => {
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', stop);
      element.removeEventListener('pointercancel', stop);
      over?.classList.remove('over');
      element.classList.remove('dragging');
      element.style.transform = '';
      if (!moving) return;
      hover(part);
      const eat = (click: Event) => { click.stopImmediatePropagation(); click.preventDefault(); };
      element.addEventListener('click', eat, { capture: true, once: true });
      // The click comes right after this, or not at all.
      window.setTimeout(() => {
        element.removeEventListener('click', eat, { capture: true });
        if (event.type === 'pointerup' && over?.dataset.part) trade(part, over.dataset.part as PartId);
      }, 0);
    };
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', stop);
    element.addEventListener('pointercancel', stop);
  });
}

/** A part this order needs that is not in the row: then the order does nothing. */
export function benched({ when, then }: Order, row: PartRow): PartId | undefined {
  return [when.if === 'partTired' ? when.part : undefined, then.do === 'rest' ? then.part : undefined].find((part) => part && !row.includes(part));
}

function ordersSection(app: App): Child {
  const { session, words, t } = app;
  const { orders } = session.build;
  const set = (next: readonly Order[]) => session.setBuild({ orders: next.slice(0, 3) as unknown as Orders });
  return [
    h('h3', { class: 'section' }, t('orders.title')),
    h('p', { class: 'soft' }, t('orders.lead')),
    h('ol', { class: 'orders' }, orders.map((order, i) => h('li', {},
      h('button', { class: 'order', test: `order-${i}`, on: { click: () => app.open(orderPanel(app, i)) } }, words.texts.order(order),
        benched(order, session.build.parts) && h('small', { class: 'idle', test: `order-idle-${i}` }, t('orders.benched', { name: words.part(benched(order, session.build.parts)!) }))),
      i > 0 && h('button', {
        class: 'icon', test: `order-up-${i}`, 'aria-label': t('orders.up'),
        on: { click: () => { const next = [...orders]; [next[i - 1], next[i]] = [next[i]!, next[i - 1]!]; set(next); } },
      }, sign('up', 20))))),
    orders.length < 3 && app.button([sign('plus', 18), t('orders.add')], () => app.open(orderPanel(app, orders.length)), { test: 'order-add' }),
  ];
}

const SHARES: readonly Share[] = [0.25, 0.4, 0.6];

function orderPanel(app: App, index: number) {
  const { session, words, t } = app;
  const { orders, parts } = session.build;
  const existing = orders[index];
  let when: OrderCondition = existing?.when ?? { if: 'reserveBelow', share: 0.4 };
  let then: OrderAction = existing?.then ?? { do: 'save' };
  const redraw = () => { app.sound('tap'); layer.render(); };
  const chip = (label: Child, on: boolean, click: () => void, test: string) =>
    h('button', { class: `chip${on ? ' on' : ''}`, 'aria-pressed': on, test, on: { click: () => { click(); redraw(); } } }, label);

  const conditions: readonly OrderCondition[] = [
    { if: 'reserveBelow', share: 0.4 }, { if: 'partTired' }, { if: 'firstPhase' }, { if: 'lastPhase' },
    { if: 'phaseWants', force: 'breath' }, { if: 'stockFull', force: 'strength' },
  ];
  const actions: readonly OrderAction[] = [
    { do: 'deliver', force: 'breath' }, { do: 'save' }, { do: 'rest', part: parts[0] }, { do: 'allOut' }, { do: 'keepStock' },
  ];
  const finer = (on: boolean, choices: Child) => h('div', { class: `chips deeper${on ? '' : ' away'}`, inert: !on }, choices);
  const forces = (now: string | undefined, pick: (force: (typeof FORCES)[number]) => void, test: string): Child =>
    FORCES.map((force) => chip([forceSign(force, 18), words.force(force)], now === force, () => pick(force), `${test}-${force}`));

  const layer = app.panel({
    title: existing ? t('orders.change') : t('orders.new'), test: 'order',
    body: () => [
      h('p', { class: 'sentence', test: 'order-sentence' }, words.texts.order({ when, then })),
      h('h3', { class: 'section' }, t('orders.if')),
      h('div', { class: 'chips' }, conditions.map((one) => chip(t(`orders.if.${one.if}`), when.if === one.if, () => { if (when.if !== one.if) when = one; }, `if-${one.if}`))),
      // All the finer choices share one place, so that nothing below them moves.
      h('div', { class: 'stack' },
        finer(when.if === 'reserveBelow', SHARES.map((share) =>
          chip(words.percent(share), when.if === 'reserveBelow' && when.share === share, () => { when = { if: 'reserveBelow', share }; }, `share-${share * 100}`))),
        finer(when.if === 'partTired', [
          chip(t('orders.anyPart'), when.if === 'partTired' && when.part === undefined, () => { when = { if: 'partTired' }; }, 'tired-any'),
          parts.map((part) => chip([partSign(part, 18), words.part(part)], when.if === 'partTired' && when.part === part, () => { when = { if: 'partTired', part }; }, `tired-${part}`))]),
        finer(when.if === 'phaseWants' || when.if === 'stockFull', forces('force' in when ? when.force : undefined, (force) => {
          if (when.if === 'phaseWants' || when.if === 'stockFull') when = { if: when.if, force };
        }, 'if-force'))),
      h('h3', { class: 'section', test: 'order-then' }, t('orders.then')),
      h('div', { class: 'chips' }, actions.map((one) => chip(t(`orders.do.${one.do}`), then.do === one.do, () => { if (then.do !== one.do) then = one; }, `do-${one.do}`))),
      then.do === 'deliver' && finer(true, forces(then.force, (force) => { then = { do: 'deliver', force }; }, 'do-force')),
      then.do === 'rest' && finer(true, parts.map((part) =>
        chip([partSign(part, 18), words.part(part)], then.do === 'rest' && then.part === part, () => { then = { do: 'rest', part }; }, `rest-${part}`))),
    ],
    foot: () => [
      existing && app.button(t('orders.remove'), () => {
        app.close(layer);
        app.rebuild({ ...session.build, orders: orders.filter((_, i) => i !== index) as unknown as Orders }, t('orders.removed'));
      }, { test: 'order-remove', kind: 'plain' }),
      app.button(t('orders.keep'), () => {
        const next = [...session.build.orders];
        next[index] = { when, then };
        session.setBuild({ orders: next as unknown as Orders });
        app.close(layer);
      }, { test: 'order-keep', kind: 'main' }),
    ],
  });
  return layer;
}
