import type {
  AttemptInput, BossDef, Build, ChallengeDef, ChallengeId, HardeningId, Loadout, OwnedThings, PointColor,
  RegionId, SaveState, Setback, Share, SkyMap, SkyStar, StarId,
} from '../contracts/index.ts';
import type { ScreensInput } from '../contracts/view.ts';
import { withStars } from '../save/upkeep.ts';
import { whyWorse } from '../engine/index.ts';
import { direction, forecast, type Forecast, type Mood } from './forecast.ts';
import { createGraph, visibleSky, type SkyGraph } from '../sky/map/index.ts';

export const isBoss = (challenge: ChallengeDef): challenge is BossDef => challenge.kind === 'boss';

/** One version of a challenge. */
export interface Target {
  challenge: ChallengeDef;
  hardenings: readonly HardeningId[];
  /** A step of the climb. */
  height?: number;
}

/** The save, and everything that follows from it. The only place that changes it. */
export class Session {
  readonly input: ScreensInput;
  readonly #listeners = new Set<() => void>();
  #state: SaveState;
  #map: SkyMap | undefined;
  #graph: SkyGraph | undefined;
  #beaten = '';
  #saveFailed: () => void;

  constructor(input: ScreensInput, state: SaveState, saveFailed: () => void) {
    this.input = input;
    this.#state = state;
    this.#saveFailed = saveFailed;
    this.#follow();
    const { current } = state;
    this.#state = { ...state, current: withStars(current, this.graph.connected(new Set(Object.keys(current.stars)))) };
  }

  get state() { return this.#state; }
  get rules() { return this.input.rules; }
  get data() { return this.input.rules.data; }
  get build() { return this.#state.current; }
  get map() { return this.#map!; }
  get graph() { return this.#graph!; }
  get lit(): ReadonlySet<StarId> { return new Set(Object.keys(this.build.stars)); }
  get owned(): OwnedThings { return { items: this.#state.items, moments: this.#state.moments }; }

  commit(next: SaveState) {
    if (next === this.#state) return;
    this.#state = next;
    this.#follow();
    this.input.store.save(next).catch(this.#saveFailed);
    for (const listener of this.#listeners) listener();
  }
  change(part: Partial<SaveState>) { this.commit({ ...this.#state, ...part }); }
  setBuild(part: Partial<Build>) { this.change({ current: { ...this.build, ...part } }); }
  onChange(listener: () => void) { this.#listeners.add(listener); }

  knows(idea: string) { return this.#state.introduced.includes(idea); }
  introduce(...ideas: string[]) {
    const fresh = ideas.filter((idea) => !this.knows(idea));
    if (fresh.length) this.change({ introduced: [...this.#state.introduced, ...fresh] });
  }

  /** The sky grows when a boss falls. */
  #follow() {
    const beaten = this.data.bosses.filter(({ id }) => this.#state.challenges[id]?.won).map(({ id }) => id);
    const key = beaten.join();
    if (this.#map && key === this.#beaten) return;
    this.#beaten = key;
    this.#map = visibleSky(this.data.catalog.sky, beaten);
    this.#graph = createGraph(this.#map);
  }

  /** Whether an idea is of any use yet. Explanations being off never hides one. */
  opened(idea: 'orders' | 'items'): boolean {
    if (idea === 'items') return this.#state.items.length + this.#state.moments.length > 0;
    return this.knows('orders') || this.build.orders.length > 0
      || Object.values(this.#state.challenges).some(({ milestones }) => milestones.length > 0);
  }
  /** Of use, and not looked at yet. */
  isNew(idea: 'orders' | 'items'): boolean { return this.opened(idea) && !this.knows(idea); }

  get daily(): ChallengeDef | undefined {
    const { daily } = this.#state;
    return daily?.day === this.input.clock.today() ? daily.challenge : undefined;
  }
  find(id: ChallengeId): ChallengeDef | undefined {
    const { bosses, ordinary, opening } = this.data;
    const { daily } = this;
    return [...bosses, ...ordinary, opening.challenge, ...(daily ? [daily] : [])].find((one) => one.id === id);
  }
  /** What the next attempt is against. */
  get target(): Target {
    const wanted = this.#state.target;
    const found = wanted && this.find(wanted.challenge);
    if (!found) return { challenge: this.data.bosses[0]!, hardenings: [] };
    if (!isBoss(found)) return { challenge: found, hardenings: [] };
    const height = wanted.climbing ? this.rules.nextHeight(this.#state, found.id) : undefined;
    return {
      challenge: found, hardenings: wanted.hardenings.filter((id) => found.hardenings.some((one) => one.id === id)),
      ...(height !== undefined ? { height } : {}),
    };
  }
  aimAt(challenge: ChallengeId, hardenings: readonly HardeningId[] = [], climbing = false) {
    this.change({ target: { challenge, hardenings: [...hardenings].sort(), ...(climbing ? { climbing } : {}) } });
  }
  /** The target as the motor plays it. */
  get played(): ChallengeDef {
    return this.version(this.target);
  }
  /** Whether the row works from right to left against the target. */
  get reversed(): boolean {
    return this.played.traits.some(({ trait, from }) => trait === 'rowReversed' && !from);
  }
  version({ challenge, hardenings, height = 0 }: Target): ChallengeDef {
    return isBoss(challenge) ? this.rules.heavier(challenge, hardenings, height) : challenge;
  }
  /** How far the player ever came in exactly this version. */
  bestOf({ challenge, hardenings, height }: Target): Share {
    const progress = this.#state.challenges[challenge.id];
    if (!progress) return 0;
    if (height !== undefined) return progress.heavierBest?.height ?? 0;
    if (hardenings.length === 0) return progress.best;
    const key = [...hardenings].sort().join('+');
    return progress.hardeningsBeaten.some((set) => [...set].sort().join('+') === key) ? 1 : progress.heavierBest?.[key] ?? 0;
  }

  loadout(build: Build = this.build): Loadout {
    return this.input.engine.resolveBuild(build, this.data.catalog, this.owned);
  }
  attempt(build: Build = this.build, challenge: ChallengeDef = this.played): AttemptInput {
    const loadout = this.loadout(build);
    return { challenge, loadout: { ...loadout, parts: loadout.parts.slice(0, challenge.partCount ?? 4) } };
  }
  /** What another build would do against the target. Gives the win away only once it was won. */
  forecast(next: Build): Forecast {
    const { target } = this;
    const won = target.challenge.kind === 'daily' ? !!this.#state.daily?.won : this.bestOf(target) >= 1;
    return forecast(this.input.engine, this.attempt(), this.attempt(next), won);
  }
  /** What goes wrong first in a build that does worse. */
  setback(next: Build): Setback | undefined {
    const { engine } = this.input;
    return whyWorse(engine.runWithLog(this.attempt()), engine.runWithLog(this.attempt(next)));
  }
  direction(next: Build): Mood {
    return direction(this.input.engine, this.attempt(), this.attempt(next));
  }

  points() { return this.rules.pointsLeft(this.#state); }
  get pointCount() { return Object.values(this.points()).reduce((sum, count) => sum + count, 0); }

  /**
   * The point that does most for a star: its own colour, then white, then plain.
   * Big stars do not shine brighter for a colour, so they get what is worth least.
   */
  bestColor(star: SkyStar, left: Record<string, number>): PointColor | undefined {
    if (star.kind === 'heart') return undefined;
    const others = (Object.keys(left) as PointColor[])
      .filter((color) => color !== 'plain' && color !== 'white' && color !== star.region)
      .sort((a, b) => left[b]! - left[a]!);
    const order: PointColor[] = star.kind === 'small'
      ? [star.region, 'white', 'plain', ...others]
      : ['plain', ...others, star.region, 'white'];
    return order.find((color) => (left[color] ?? 0) > 0);
  }
  /** The build with these stars lit too, or nothing when there are not enough points. */
  withLit(ids: readonly StarId[]): Build | undefined {
    const left: Record<string, number> = { ...this.points() };
    const stars = { ...this.build.stars };
    // Small stars choose first: a colour does something for them.
    const wanted = ids.map((id) => this.graph.star(id)!).sort((a, b) => Number(b.kind === 'small') - Number(a.kind === 'small'));
    for (const star of wanted) {
      const color = this.bestColor(star, left);
      if (!color) return undefined;
      left[color]!--;
      stars[star.id] = color;
    }
    return { ...this.build, stars };
  }
  /** The build as if points were no matter, to show what a star would do. */
  asIfLit(ids: readonly StarId[]): Build {
    return this.withLit(ids) ?? { ...this.build, stars: { ...this.build.stars, ...Object.fromEntries(ids.map((id) => [id, 'plain' as const])) } };
  }
  without(id: StarId): Build {
    const gone = new Set([id, ...this.graph.stranded(this.lit, id)]);
    return { ...this.build, stars: Object.fromEntries(Object.entries(this.build.stars).filter(([one]) => !gone.has(one))) };
  }
  /** A point in hand that would make this lit star shine brighter. */
  brighter(star: SkyStar): PointColor | undefined {
    if (star.kind !== 'small') return undefined;
    const now = this.build.stars[star.id];
    if (!now || now === star.region) return undefined;
    const left = this.points();
    if (left[star.region] > 0) return star.region;
    return now !== 'white' && left.white > 0 ? 'white' : undefined;
  }
}

export const strengthOf = (color: PointColor, region: RegionId) => (color === region ? 1.5 : color === 'white' ? 1.25 : 1);
