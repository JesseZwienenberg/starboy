import { SIGNS, type Command, type FightState, type FigureDef, type MoveShape } from '../../contracts/fight/index.ts';
import { h } from '../dom.ts';
import type { Kit } from './kit.ts';
import { signMark } from './signs.ts';

/** What a move would add to the figures, as the engine sees it: with everything a star or an item changes about it. */
export function shapeOf(command: Command, state: FightState): MoveShape | undefined {
  switch (command.do) {
    case 'ability': return state.elements[command.slot.place]!.slots[command.slot.which].shape;
    case 'dodge': case 'rest': case 'burst': return state.shapes?.[command.do];
    default: return undefined;
  }
}

/** The sign on a button. It follows the fight, because a star can make a move count as something else. */
export class SignSpot {
  readonly element = h('span', { class: 'sign-spot' });
  readonly #size: number;
  constructor(size: number) { this.#size = size; }
  draw(shape: MoveShape | undefined) {
    if (!shape) return;
    const now = shape.signs.length >= SIGNS.length ? ['any' as const] : shape.signs;
    const key = now.join();
    if (this.element.dataset.now === key) return;
    this.element.dataset.now = key;
    this.element.replaceChildren(...now.map((one) => signMark(one, this.#size)));
  }
}

/** The three figures he carries, always in sight: how far each one is, and which are dark. */
export class FigureBar {
  readonly element: HTMLElement;
  readonly #kit: Kit;
  readonly #figures: readonly { def: FigureDef; element: HTMLElement; marks: Element[]; name: HTMLElement }[];

  constructor(kit: Kit, figures: readonly FigureDef[]) {
    this.#kit = kit;
    this.#figures = figures.map((def) => {
      const marks = def.recipe.map((one) => signMark(one, def.recipe.length > 3 ? 16 : 19));
      const name = h('span', { class: 'figure-name' });
      return { def, marks, name, element: h('div', { class: 'figure', test: `made-${def.id}`, 'data-key': def.id }, h('span', { class: 'figure-marks' }, marks), name) };
    });
    this.element = h('div', { class: 'figures', test: 'figures' }, this.#figures.map(({ element }) => element));
  }

  /** `next`: the move he is looking at. */
  draw(state: FightState, next: MoveShape | undefined, choosing: boolean) {
    for (const { def, element, marks, name } of this.#figures) {
      const now = state.figures?.find(({ figure }) => figure === def.id);
      const dark = now?.dark ?? 0;
      const left = now ? now.missing.length : def.recipe.length;
      const done = def.recipe.length - left;
      const fits = dark <= 0 && !!now?.missing[0] && !!next?.signs.includes(now.missing[0]);
      element.classList.toggle('dark', dark > 0);
      element.classList.toggle('near', choosing && dark <= 0 && left === 1);
      element.classList.toggle('makes', !!next?.finishes.includes(def.id));
      marks.forEach((one, i) => {
        one.classList.toggle('got', dark <= 0 && i < done);
        one.classList.toggle('next', fits && i === done);
      });
      const text = dark > 0 ? this.#kit.t('figure.dark', { n: dark }) : this.#kit.texts.figures?.[def.id]?.name ?? def.id;
      if (name.textContent !== text) name.textContent = text;
    }
  }
}
