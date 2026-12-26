import type { FigureDef, StatChange } from '../../../contracts/fight/index.ts';
import type { FightSkyView } from '../../../contracts/fight/view.ts';
import type { SoundId } from '../../../contracts/view.ts';
import { put } from '../../app.ts';
import { h, type Child } from '../../dom.ts';
import type { Layer, Layers } from '../../layers.ts';
import { sign } from '../../signs.ts';
import { statValue } from '../describe.ts';
import type { Kit } from '../kit.ts';
import { signMark } from '../signs.ts';
import type { Workshop } from './state.ts';

export interface PageOptions {
  title: string;
  test: string;
  /** A sheet covers the lower part only. */
  size?: 'sheet' | 'full';
  body(): Child;
  foot?(): Child;
}

/** What every page of the workshop can use. */
export class Desk {
  readonly shop: Workshop;
  readonly kit: Kit;
  readonly layers: Layers;
  readonly sky: FightSkyView;
  readonly #notes = h('div', { class: 'notes', 'aria-live': 'polite' });
  #note = 0;

  constructor(shop: Workshop, kit: Kit, layers: Layers, sky: FightSkyView, host: HTMLElement) {
    this.shop = shop;
    this.kit = kit;
    this.layers = layers;
    this.sky = sky;
    host.append(this.#notes);
    shop.onChange(() => layers.render());
  }

  get t() { return this.kit.t; }
  sound(id: SoundId) { this.kit.input.audio.play(id); }

  /** Draws itself again after every change, and stays where it was scrolled. */
  page(options: PageOptions): Layer {
    const body = h('div', { class: 'body' });
    const foot = h('footer', {});
    const { size = 'full' } = options;
    const close = () => { this.sound('tap'); this.layers.close(layer); };
    const element = h('section', { class: `panel ${size}`, test: options.test, role: 'dialog', 'aria-label': options.title },
      h('header', {}, h('button', { class: 'icon', test: 'close', 'aria-label': this.t('back'), on: { click: close } }, sign(size === 'sheet' ? 'close' : 'back')), h('h2', {}, options.title)),
      body, foot);
    if (size === 'sheet') element.addEventListener('click', (event) => { if (event.target === element && event.clientY < element.getBoundingClientRect().top) close(); });
    const layer: Layer = {
      element,
      render: () => {
        const { scrollTop } = body;
        put(body, options.body());
        put(foot, options.foot?.());
        foot.hidden = !foot.childNodes.length;
        body.scrollTop = scrollTop;
      },
    };
    return layer;
  }
  open(layer: Layer) { this.sound('tap'); this.layers.open(layer); }
  close(layer: Layer) { this.layers.close(layer); }

  /** A short message that leaves by itself, with a way back when something was taken away. */
  note(text: string, undo?: () => void) {
    clearTimeout(this.#note);
    const element = h('div', { class: 'note', test: 'note' }, h('span', {}, text),
      undo && h('button', { test: 'undo', on: { click: () => { undo(); element.remove(); } } }, this.t('shop.undo')));
    this.#notes.replaceChildren(element);
    this.#note = window.setTimeout(() => element.remove(), undo ? 7000 : 4000);
  }

  /** Every number that changes: what it was and what it becomes. Never what that is worth. */
  changes(changes: readonly StatChange[]): Child {
    if (changes.length === 0) return null;
    const { catalog } = this.kit.input;
    return h('ul', { class: 'changes', test: 'changes' }, changes.map(({ stat, before, after }) => {
      const def = catalog.stats.find(({ id }) => id === stat)!;
      const better = (after > before) !== !!def.lessIsBetter;
      return h('li', {}, h('span', { class: 'grow' }, this.kit.texts.stats[stat].name),
        h('span', { class: 'soft', test: `before-${stat}` }, statValue(def, before, this.t)), sign('arrow', 15),
        h('b', { class: better ? 'up' : 'down', test: `after-${stat}` }, statValue(def, after, this.t)));
    }));
  }

  /** The signs of a figure, first to last. */
  recipe(figure: FigureDef, size = 20) {
    const { signs } = this.kit.texts;
    return h('span', { class: 'recipe', role: 'img', 'aria-label': figure.recipe.map((one) => signs?.[one].name ?? one).join(', ') }, figure.recipe.map((one) => signMark(one, size)));
  }
  figureName(id: string) { return this.kit.texts.figures?.[id]?.name ?? id; }
  itemName(id: string) { return this.kit.texts.items?.[id]?.name ?? id; }
}
