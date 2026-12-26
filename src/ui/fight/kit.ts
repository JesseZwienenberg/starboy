/** What every part of the trial needs: data by id, words and small pieces of screen. */
import type {
  AbilityDef, AbilityId, AttackDef, AttackId, ElementDef, ElementId, FightBossDef, FightCatalog, FightEngine, FightLoadout, FightTexts,
} from '../../contracts/fight/index.ts';
import type { FightView } from '../../contracts/fight/view.ts';
import type { Named, RegionId } from '../../contracts/index.ts';
import type { AudioPort, Stage } from '../../contracts/view.ts';
import { h, s } from '../dom.ts';
import { partColor, partSign, sign } from '../signs.ts';
import { ANSWERS, worksAgainst } from './answers.ts';
import { Describer, type Say } from './describe.ts';
import { kindSign } from './signs.ts';

export interface FightTrialTexts {
  fight: FightTexts;
  ui: Readonly<Record<string, string>>;
  elements: Readonly<Record<ElementId, Named>>;
  opponents: Readonly<Record<string, Named>>;
  /** For where a star stands. */
  regions?: Readonly<Record<RegionId, Named>>;
}

export interface FightTrialInput {
  /** Fills the window, above the canvas. */
  host: HTMLElement;
  stage: Stage;
  view: FightView;
  audio: AudioPort;
  engine: FightEngine;
  catalog: FightCatalog;
  /** The Sterrenslag of every element, when they are not among the abilities of the catalog. */
  bursts?: readonly AbilityDef[];
  boss: FightBossDef;
  /** Fixed builds to choose from. Their names are in the texts under `build.<id>`. */
  builds: readonly { id: string; loadout: FightLoadout }[];
  texts: FightTrialTexts;
}

export class Kit {
  readonly input: FightTrialInput;
  readonly describe: Describer;
  readonly #elements: ReadonlyMap<string, ElementDef>;
  readonly #abilities: ReadonlyMap<AbilityId, AbilityDef>;
  readonly #attacks: ReadonlyMap<AttackId, AttackDef>;

  constructor(input: FightTrialInput) {
    this.input = input;
    this.#elements = new Map(input.catalog.elements.map((one) => [one.id, one]));
    this.#abilities = new Map([...input.catalog.abilities, ...(input.bursts ?? [])].map((one) => [one.id, one]));
    this.#attacks = new Map(input.boss.attacks.map((one) => [one.id, one]));
    this.describe = new Describer(this.t, input.texts.fight, input.catalog.stats, (id) => this.elementName(id as ElementId));
  }

  get texts() { return this.input.texts.fight; }
  readonly t: Say = (key, values = {}) => {
    const text = this.input.texts.ui[key];
    if (text === undefined) throw new Error(`No text for "${key}"`);
    return text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
  };

  /** The words for the rules of figures where they differ, and else the same. */
  readonly by: Say = (key, values) => this.t(this.input.catalog.figures && this.input.texts.ui[`${key}.figures`] !== undefined ? `${key}.figures` : key, values);

  element(id: ElementId): ElementDef { return this.#elements.get(id)!; }
  elementName(id: ElementId): string { return this.input.texts.elements[id].name; }
  ability(id: AbilityId): AbilityDef | undefined { return this.#abilities.get(id); }
  attack(id: AttackId): AttackDef { return this.#attacks.get(id)!; }
  attackName(id: AttackId): string { return this.texts.attacks[id]?.name ?? id; }
  abilityName(id: AbilityId): string { return this.texts.abilities[id]?.name ?? id; }
  /** The burst belongs to the last element of the row. */
  burst(loadout: FightLoadout): AbilityDef | undefined {
    const last = loadout.row.at(-1);
    return last && this.#abilities.get(this.element(last).burst);
  }

  token(element: ElementId, size = 44) {
    return h('span', { class: 'token', style: `--own:${partColor(element)};--size:${size}px`, title: this.elementName(element) }, partSign(element, Math.round(size * 0.5)));
  }
  button(label: Parameters<typeof h>[2], click: () => void, { test, kind = 'quiet' }: { test?: string; kind?: 'main' | 'quiet' | 'plain' } = {}) {
    return h('button', { class: `button ${kind}`, ...(test ? { test } : {}), on: { click } }, label);
  }

  /** Which of the three answers work, readable without colour: what does not work is crossed out. */
  answers(attack: AttackDef, size = 20) {
    return h('span', { class: 'answers' }, ANSWERS.filter((kind) => kind !== 'interrupt' || worksAgainst(attack, kind)).map((kind) => {
      const works = worksAgainst(attack, kind);
      return h('span', { class: `answer${works ? ' works' : ''}`, role: 'img', 'aria-label': this.t(works ? 'sign.yes' : 'sign.no', { what: this.t(`sign.${kind}`) }) },
        kindSign(kind, size), !works && s('svg', { viewBox: '0 0 24 24', class: 'cross', 'aria-hidden': 'true' }, s('path', { d: 'M4 20 20 4' })));
    }));
  }

  /** A page above everything, with a way back. */
  page(title: string, test: string, back: () => void, ...content: Parameters<typeof h>[2][]) {
    return h('section', { class: 'panel', test },
      h('header', {}, h('button', { class: 'icon', test: 'close', 'aria-label': this.t('back'), on: { click: back } }, sign('back')), h('h2', {}, title)),
      h('div', { class: 'body' }, ...content));
  }
}
