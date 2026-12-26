/** Contracts between modules that draw or make sound. Not part of `index.ts`: they need the DOM and Three.js. */
import type { Camera, Scene, WebGLRenderer } from 'three';
import type { AttemptLog } from './attempt.ts';
import type { Loadout, PointColor } from './build.ts';
import type { ChallengeDef } from './challenge.ts';
import type { Clock } from './day.ts';
import type { Engine, EngineWorker } from './engine-api.ts';
import type { GameRules } from './game.ts';
import type { SaveStore } from './save.ts';
import type { SkyMap } from './sky.ts';
import type { Texts } from './texts.ts';
import type { ChallengeId, RegionId, StarId } from './vocabulary.ts';

/** How the picture is finished: glow, exposure and dark edges. */
export interface StageLook {
  /** Strength of the narrow and the wide glow. */
  glow: readonly [narrow: number, wide: number];
  /** Brightness from which something glows. */
  threshold: number;
  exposure: number;
  vignette: number;
}

export interface StageScene {
  scene: Scene;
  camera: Camera;
  look: StageLook;
  /** Called before every frame. `time` and `delta` in seconds; `time` stands still while paused. */
  update(time: number, delta: number): void;
  resize(width: number, height: number): void;
  /** Called after `update`, to draw textures of its own. The stage sets the target back. */
  prepare?(renderer: WebGLRenderer): void;
  /** Called when the scene comes on stage and when it leaves. */
  setActive?(active: boolean): void;
}

/**
 * The one canvas, renderer and glow of the game. A phone cannot spare a second
 * WebGL context, so the sky and the attempt both draw through this. Owned by `src/sky`.
 */
export interface Stage {
  readonly canvas: HTMLCanvasElement;
  /** Fades to another scene, or to nothing. */
  show(scene: StageScene | undefined): Promise<void>;
  /** 0 to 1, follows the measured frame rate. Scenes can draw less when it is low. */
  readonly quality: number;
  readonly calm: boolean;
  setCalm(calm: boolean): void;
}

export interface SkyViewState {
  map: SkyMap;
  lit: Readonly<Record<StarId, PointColor>>;
  selected?: StarId;
  /** Stars that match a search or a filter. Left out: no filter is on. */
  matching?: ReadonlySet<StarId>;
  /** The very beginning: a dark sky with one star in the middle that is not lit yet. */
  asleep?: boolean;
}

export interface SkyView {
  readonly scene: StageScene;
  set(state: SkyViewState): void;
  /** Tapping empty sky gives nothing. */
  onSelect(listener: (star: StarId | undefined) => void): () => void;
  focus(target: StarId | RegionId | 'heart' | 'all'): void;
  /** How much of the top and bottom is behind panels, in CSS pixels. `focus` aims for what is left. */
  setInsets(insets: { top: number; bottom: number }): void;
  /** The big moment of lighting one star, or the Heart. Resolves when it is over or tapped away. */
  playLighting(star: StarId, color: PointColor): Promise<void>;
  /** A beaten boss falls apart into its stars. */
  playNewStars(boss: ChallengeId): Promise<void>;
  /** Where a star is on the screen in CSS pixels, or nothing when it is out of view. */
  screenPosition(star: StarId): { x: number; y: number } | undefined;
  dispose(): void;
}

export type RunSpeed = 1 | 2 | 4;

export interface RunShow {
  challenge: ChallengeDef;
  loadout: Loadout;
  log: AttemptLog;
  /** Left out for challenges without a boss. */
  model?: string;
  /** Lit stars; the figure of light carries more as this grows. */
  starCount: number;
  speed: RunSpeed;
  /**
   * For the first time a boss is beaten: `skip` jumps to his fall, at normal speed,
   * and only a second `skip` ends that too. Does nothing when the attempt is lost.
   */
  finale?: boolean;
}

/** The attempt as a story, driven by the log alone. Owned by `src/run`. */
export interface RunView {
  readonly scene: StageScene;
  /** Resolves after the ending, or at once after `skip` (see `RunShow.finale`). */
  play(show: RunShow): Promise<void>;
  setSpeed(speed: RunSpeed): void;
  skip(): void;
  /** How much of the top and bottom is behind the name and the buttons, in CSS pixels, safe edges included. */
  setInsets(insets: { top: number; bottom: number }): void;
  /** Called at the start of each tick of the log. */
  onTick(listener: (tick: number) => void): () => void;
  dispose(): void;
}

export type SoundId =
  | 'tap' | 'starLit' | 'starReturned' | 'partWorks' | 'link' | 'shortage' | 'phase' | 'won' | 'lost' | 'reward'
  // The new fight. A warning per kind of answer, so the ear knows what to do before the eye has read it.
  | 'warnEvade' | 'warnGuard' | 'warnInterrupt' | 'warnBrace'
  | 'evaded' | 'guarded' | 'interrupted' | 'hurt' | 'hurtLight' | 'shieldBroken'
  | 'crit' | 'reaction' | 'chainFull' | 'opening' | 'burst' | 'refused' | 'pause';

export interface AudioPort {
  /** Browsers only allow sound after a tap; safe to call more than once. */
  unlock(): Promise<void>;
  play(sound: SoundId, region?: RegionId): void;
  /** Music grows with the share of the sky that is lit. */
  music(where: { at: 'sky'; lit: number } | { at: 'boss'; theme: string } | { at: 'silence' }): void;
  set(on: { music: boolean; sound: boolean }): void;
}

/** Everything the screens need. `src/app` makes these and hands them over. */
export interface ScreensInput {
  /** Fills the window, above the canvas. Lets taps through where it has nothing. */
  host: HTMLElement;
  stage: Stage;
  sky: SkyView;
  run: RunView;
  audio: AudioPort;
  engine: Engine;
  worker: EngineWorker;
  rules: GameRules;
  store: SaveStore;
  clock: Clock;
  texts: Texts;
  /** Left out where the game cannot be installed. */
  install?: InstallPort;
}

/** Putting the game on the home screen. */
export interface InstallPort {
  /** Whether the browser offers it right now. */
  readonly possible: boolean;
  onChange(listener: () => void): () => void;
  /** Shows the question of the browser. Only from a tap. */
  ask(): Promise<void>;
}

/** All panels and the flow of the game: `createScreens(input)` in `src/ui`. */
export interface Screens {
  /** Loads the save and shows the first screen. */
  start(): Promise<void>;
  /** False during an attempt, its result or a big moment. An update waits until it is true. */
  readonly resting: boolean;
  onResting(listener: () => void): () => void;
}
