/** The setup of the player in the second proof, what was earned, and everything that follows from it. No DOM. */
import type {
  AbilityDef, AbilityId, AttackId, ElementId, FightBuild, FightCatalog, FightEngine, FightLoadout, FightOwned, FightStarDef, FightStarter,
  FigureDef, FigureId, Row, SavedFightBuild, SelfSlot, Sign, StatChange, TrialArc, TrialReward, TrialStep,
} from '../../../contracts/fight/index.ts';
import { FIGURES_CARRIED, SELF_SLOTS, SIGNS } from '../../../contracts/fight/index.ts';
import type { ChallengeId, ItemId, Share, StarId } from '../../../contracts/index.ts';
import { createGraph, type SkyGraph } from '../../../sky/map/graph.ts';

export interface WorkshopSave {
  version: 1;
  build: FightBuild;
  builds: readonly SavedFightBuild[];
  /** The furthest attempt per boss. Everything earned follows from it. */
  best: Readonly<Record<ChallengeId, Share>>;
  /** Practice fights won. */
  practised: number;
  seen: readonly AttackId[];
  /** He has chosen how to begin. */
  begun: boolean;
  boss?: ChallengeId;
}

/** Where the save lives. Reading gives nothing when there is none, or none that can be read. */
export interface WorkshopStore {
  read(): unknown;
  write(save: WorkshopSave): void;
}

export interface WorkshopData {
  engine: Pick<FightEngine, 'resolve' | 'compare' | 'sheet'>;
  catalog: FightCatalog;
  starters: readonly FightStarter[];
  arc: TrialArc;
}

type Place = FightCatalog['sky']['stars'][number];
export interface StarAt { place: Place; def: FightStarDef }

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
/** Rounding must never cost anyone the last step. */
const REACHED = 1e-6;

export class Workshop {
  readonly data: WorkshopData;
  readonly graph: SkyGraph<Place>;
  readonly #store: WorkshopStore;
  readonly #stars: ReadonlyMap<string, FightStarDef>;
  readonly #listeners = new Set<() => void>();
  #save: WorkshopSave;

  constructor(data: WorkshopData, store: WorkshopStore) {
    this.data = data;
    this.#store = store;
    this.graph = createGraph(data.catalog.sky);
    this.#stars = new Map(data.catalog.stars.map((star) => [star.id, star]));
    this.#save = this.#read(store.read());
    this.#save = { ...this.#save, build: this.clean(this.#save.build) };
  }

  get save() { return this.#save; }
  get build() { return this.#save.build; }
  change(part: Partial<WorkshopSave>) {
    this.#save = { ...this.#save, ...part };
    this.#store.write(this.#save);
    for (const listener of this.#listeners) listener();
  }
  setBuild(part: Partial<FightBuild>) { this.change({ build: { ...this.build, ...part } }); }
  onChange(listener: () => void) { this.#listeners.add(listener); }

  /** Takes over what can be read, piece by piece: one broken part must not cost the rest. */
  #read(found: unknown): WorkshopSave {
    const first = this.data.starters[0]!.build;
    const empty: WorkshopSave = { version: 1, build: first, builds: [], best: {}, practised: 0, seen: [], begun: false };
    if (!isRecord(found)) return empty;
    const best = isRecord(found.best) ? Object.fromEntries(Object.entries(found.best).filter((one): one is [string, number] => typeof one[1] === 'number' && one[1] >= 0)) : {};
    const builds = Array.isArray(found.builds) ? (found.builds as unknown[]).flatMap((one) => (isRecord(one) && typeof one.id === 'string' && typeof one.name === 'string' && isRecord(one.build)
      ? [{ id: one.id, name: one.name, build: one.build as unknown as FightBuild }] : [])) : [];
    return {
      version: 1, best, builds,
      build: isRecord(found.build) ? found.build as unknown as FightBuild : first,
      practised: typeof found.practised === 'number' ? found.practised : 0,
      seen: Array.isArray(found.seen) ? found.seen.filter((one): one is string => typeof one === 'string') : [],
      begun: found.begun === true,
      ...(typeof found.boss === 'string' ? { boss: found.boss } : {}),
    };
  }

  /** The build with only what exists, was earned and fits. For builds from an earlier version, and those of a starter. */
  clean(build: FightBuild): FightBuild {
    const { elements, items } = this.data.catalog;
    const first = this.data.starters[0]!.build;
    const known = new Set<string>(elements.map(({ id }) => id));
    const row = Array.isArray(build.row) && build.row.length === 4 && new Set(build.row).size === 4 && build.row.every((one) => known.has(one)) ? build.row : first.row;
    const wanted = new Set(Object.keys(isRecord(build.stars) ? build.stars : {}).filter((id) => this.star(id)));
    // The ones nearest to the Heart stay when there are too many.
    const stars = [...this.graph.connected(wanted)].slice(0, this.pointsEarned);
    const lit = Object.fromEntries(stars.map((id) => [id, 'plain' as const]));
    const { figures: earned, items: had } = this.owned;
    const own = new Set(had.map(({ item }) => item));
    const fits = (id: ItemId | undefined, slot: string) => id !== undefined && own.has(id) && items.some((one) => one.id === id && one.slot === slot);
    const figures = [...new Set(Array.isArray(build.figures) ? build.figures : [])].filter((id) => this.knowsFigure(id, lit, earned)).slice(0, FIGURES_CARRIED);
    return {
      row, stars: lit, figures,
      abilities: isRecord(build.abilities) ? build.abilities : {},
      elementItems: Object.fromEntries(Object.entries(build.elementItems ?? {}).filter(([, id]) => fits(id, 'element'))),
      selfItems: Object.fromEntries(Object.entries(build.selfItems ?? {}).filter(([slot, id]) => fits(id, slot))),
    };
  }

  // What was earned

  bestOf(boss: ChallengeId): Share { return this.#save.best[boss] ?? 0; }
  has(step: TrialStep): boolean { return this.bestOf(step.boss) >= step.at - REACHED; }
  steps(boss: ChallengeId): readonly TrialStep[] { return this.data.arc.steps.filter((step) => step.boss === boss); }
  /** The step that brings a figure or an item. */
  stepWith(kind: 'figures' | 'items', id: string): TrialStep | undefined { return this.data.arc.steps.find(({ gives }) => gives[kind]?.includes(id)); }
  get pointsEarned(): number { return this.data.arc.steps.reduce((sum, step) => sum + (this.has(step) ? step.gives.points ?? 0 : 0), this.data.arc.points); }
  get pointsLeft(): number { return this.pointsEarned - Object.keys(this.build.stars).length; }
  get owned(): FightOwned & { figures: readonly FigureId[] } {
    const gifts = this.data.arc.steps.filter((step) => this.has(step)).map(({ gives }) => gives);
    return {
      items: gifts.flatMap(({ items = [] }) => items.map((item) => ({ item, level: 1 as const, choices: {} }))),
      moments: [], figures: gifts.flatMap(({ figures = [] }) => figures),
    };
  }
  /** Keeps the furthest, and says what is new because of it. */
  record(boss: ChallengeId, reached: Share): readonly TrialReward[] {
    const before = this.bestOf(boss);
    if (reached <= before) return [];
    const fresh = this.steps(boss).filter(({ at }) => before < at - REACHED && reached >= at - REACHED);
    this.change({ best: { ...this.#save.best, [boss]: reached } });
    return fresh.map(({ gives }) => gives);
  }

  // The build

  loadout(build: FightBuild = this.build): FightLoadout { return this.data.engine.resolve(build, this.data.catalog, this.owned); }
  /** What another build would do to the numbers of the player. */
  changes(next: FightBuild, now: FightBuild = this.build): readonly StatChange[] { return this.data.engine.compare(this.loadout(now), this.loadout(next)); }

  /** Puts `element` where `other` is; when both are in the row they change places. */
  traded(element: ElementId, other: ElementId): FightBuild {
    const row = this.build.row.map((one) => (one === element ? other : one === other ? element : one)) as unknown as Row;
    return { ...this.build, row };
  }

  learned(build: FightBuild = this.build): ReadonlySet<AbilityId> {
    const taught = Object.keys(build.stars).flatMap((id) => { const def = this.star(id)?.def; return def?.kind === 'ability' && def.ability ? [def.ability] : []; });
    return new Set([...this.data.catalog.abilities.filter(({ known }) => known).map(({ id }) => id), ...taught]);
  }
  /** Chooses an ability for one of the two places of its element. Is it in the other, then they change places. */
  withAbility(ability: AbilityDef, which: 0 | 1): FightBuild {
    const { element } = ability;
    const pair = this.pair(element).map(({ id }) => id) as [AbilityId, AbilityId];
    if (pair[which] === ability.id) return this.build;
    if (pair[1 - which] === ability.id) pair[1 - which] = pair[which];
    pair[which] = ability.id;
    return { ...this.build, abilities: { ...this.build.abilities, [element]: pair } };
  }
  /** The two abilities of an element, in the row or not. */
  pair(element: ElementId): readonly AbilityDef[] {
    const known = this.learned();
    const can = this.data.catalog.abilities.filter((one) => one.element === element && known.has(one.id));
    const chosen = (this.build.abilities[element] ?? []).flatMap((id) => can.filter((one) => one.id === id));
    return [...new Set([...chosen, ...can])].slice(0, 2);
  }

  get figures(): readonly FigureDef[] { return this.data.catalog.figures ?? []; }
  figure(id: FigureId): FigureDef | undefined { return this.figures.find((one) => one.id === id); }
  knowsFigure(id: FigureId, stars: FightBuild['stars'] = this.build.stars, earned: readonly FigureId[] = this.owned.figures): boolean {
    const figure = this.figure(id);
    return !!figure && (!!figure.known || earned.includes(id) || Object.keys(stars).some((star) => this.star(star)?.def.figure === id));
  }
  /** On or off. With three already chosen, nothing changes. */
  withFigure(id: FigureId): FightBuild {
    const now = this.build.figures ?? [];
    if (now.includes(id)) return { ...this.build, figures: now.filter((one) => one !== id) };
    return now.length >= FIGURES_CARRIED ? this.build : { ...this.build, figures: [...now, id] };
  }
  /** How many moves of the build have each sign, dodging and resting included. */
  signs(build: FightBuild = this.build): Readonly<Record<Sign, number>> {
    const count: Record<Sign, number> = { strike: 0, craft: 0, guard: 1, breathe: 1 };
    for (const ability of this.loadout(build).abilities.flat()) if (ability.sign) count[ability.sign]++;
    return count;
  }
  /** Signs a figure needs that no move of this build has. */
  lacks(figure: FigureDef): readonly Sign[] {
    const have = this.signs();
    return SIGNS.filter((sign) => figure.recipe.includes(sign) && have[sign] === 0);
  }

  withItem(slot: SelfSlot, id: ItemId | undefined): FightBuild {
    const { [slot]: _, ...selfItems } = this.build.selfItems;
    return { ...this.build, selfItems: id === undefined ? selfItems : { ...selfItems, [slot]: id } };
  }
  /** Items for one place, earned or not. */
  itemsFor(slot: SelfSlot) { return this.data.catalog.items.filter((one) => one.slot === slot); }
  get slots(): readonly SelfSlot[] { return SELF_SLOTS; }

  // The sky

  star(id: StarId): StarAt | undefined {
    const place = this.graph.star(id);
    const def = place && this.#stars.get(place.star);
    return place && def && { place, def };
  }
  get lit(): ReadonlySet<StarId> { return new Set(Object.keys(this.build.stars)); }
  isLit(id: StarId) { return Object.hasOwn(this.build.stars, id); }
  /** Stars to light, in order, to end with this one. */
  route(id: StarId): readonly StarId[] { return this.graph.route(this.lit, id); }
  /** As if points were no matter, to show what it would do. */
  withStars(ids: readonly StarId[]): FightBuild { return { ...this.build, stars: { ...this.build.stars, ...Object.fromEntries(ids.map((id) => [id, 'plain' as const])) } }; }
  /** Without this star and what hangs on it alone. */
  withoutStar(id: StarId): FightBuild {
    const gone = new Set([id, ...this.graph.stranded(this.lit, id)]);
    const stars = Object.fromEntries(Object.entries(this.build.stars).filter(([one]) => !gone.has(one)));
    return this.clean({ ...this.build, stars });
  }
}

/** One key of its own, so the real game never notices. A browser may refuse; then it counts until the page closes. */
export function browserStore(key = 'starboy-gevecht2'): WorkshopStore {
  return {
    read() { try { return JSON.parse(localStorage.getItem(key) ?? 'null') as unknown; } catch { return undefined; } },
    write(save) { try { localStorage.setItem(key, JSON.stringify(save)); } catch { /* It still counts until the page closes. */ } },
  };
}
