/** Needs the DOM and Three.js, so not part of `index.ts`. */
import type { SkyView, SkyViewState, StageScene } from '../view.ts';
import type { FightLoadout, FightSkyMap, FightStarDef } from './build.ts';
import type { OpponentDef } from './boss.ts';
import type { FightEvent, FightState } from './fight.ts';
import type { FoeId } from './vocabulary.ts';

/**
 * Draws the boss, his attacks and the figure of light. The screens own the clock, the
 * fight and all buttons, and hand every step over. Owned by `src/run`.
 */
export interface FightView {
  readonly scene: StageScene;
  begin(show: { opponent: OpponentDef; loadout: FightLoadout; model?: string; starCount: number }): Promise<void>;
  /** After every step. Between two steps the view moves on by itself. */
  update(state: FightState, events: readonly FightEvent[]): void;
  /** Everything stands still, but the picture stays alive. */
  setPaused(paused: boolean): void;
  /** Resolves when the ending has been shown or skipped. */
  end(won: boolean): Promise<void>;
  skip(): void;
  onTapFoe(listener: (foe: FoeId) => void): () => void;
  setInsets(insets: { top: number; bottom: number }): void;
  dispose(): void;
}

export interface FightSkyState extends Omit<SkyViewState, 'map'> {
  map: FightSkyMap;
  /** What the places in the map point at. */
  stars: readonly FightStarDef[];
}

/** The large sky. For a chosen star that is not within reach it draws the shortest way there. Owned by `src/sky`. */
export interface FightSkyView extends Omit<SkyView, 'set'> {
  set(state: FightSkyState): void;
}
