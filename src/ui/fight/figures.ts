import type { Command, FightLoadout, FightState, FigureDef, Sign } from '../../contracts/fight/index.ts';
import { h } from '../dom.ts';
import type { Kit } from './kit.ts';
import { signMark } from './signs.ts';

type Played = Sign | 'any';
/** Which sign a move has. */
export function signOf(command: Command, loadout: FightLoadout): Played | undefined {
  switch (command.do) {
    case 'ability': return loadout.abilities[command.slot.place]![command.slot.which].sign;
    case 'dodge': return 'guard';
    case 'rest': return 'breathe';
    case 'burst': return 'any';
    default: return undefined;
  }
}
/** Whether a move with this sign makes one of the figures now. What a star changes about signs only shows in the forecast. */
export const finishes = (state: FightState, sign: Sign | undefined): boolean =>
  !!sign && !!state.figures?.some(({ missing, dark }) => dark <= 0 && missing.length === 1 && missing[0] === sign);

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

  /** `next`: the sign of the move he is looking at. */
  draw(state: FightState, next: Played | undefined, choosing: boolean) {
    for (const { def, element, marks, name } of this.#figures) {
      const now = state.figures?.find(({ figure }) => figure === def.id);
      const dark = now?.dark ?? 0;
      const left = now ? now.missing.length : def.recipe.length;
      const done = def.recipe.length - left;
      const fits = dark <= 0 && next !== undefined && (next === 'any' || now?.missing[0] === next);
      element.classList.toggle('dark', dark > 0);
      element.classList.toggle('near', choosing && dark <= 0 && left === 1);
      element.classList.toggle('makes', fits && left === 1);
      marks.forEach((one, i) => {
        one.classList.toggle('got', dark <= 0 && i < done);
        one.classList.toggle('next', fits && i === done);
      });
      const text = dark > 0 ? this.#kit.t('figure.dark', { n: dark }) : this.#kit.texts.figures?.[def.id]?.name ?? def.id;
      if (name.textContent !== text) name.textContent = text;
    }
  }
}
