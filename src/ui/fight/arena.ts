import type { FightBossDef, FightLoadout, FightState } from '../../contracts/fight/index.ts';
import type { FightView } from '../../contracts/fight/view.ts';
import type { AudioPort, Stage } from '../../contracts/view.ts';
import type { Layer, Layers } from '../layers.ts';
import type { Battle } from './battle.ts';

export interface ArenaInput {
  stage: Stage;
  view: FightView;
  audio: AudioPort;
  layers: Layers;
  /** Called when a fight or its ending takes the whole screen, and when it is over. */
  busy(on: boolean): void;
}

/** For tests: the fight without waiting for a clock. */
export interface FightTest {
  /** From now on time only passes through `advance`. */
  manual(on: boolean): void;
  /** Takes steps until something makes the fight stand still. Returns how many were taken. */
  advance(ticks: number): number;
  readonly state: FightState | undefined;
}

/** Brings a fight on stage and takes it off again, whichever fight it is. */
export class Arena {
  readonly #input: ArenaInput;
  #battle: Battle | undefined;
  #manual = false;
  #starting = false;

  constructor(input: ArenaInput) {
    this.#input = input;
    input.view.onTapFoe((foe) => this.#battle?.aim(foe));
  }

  async show(next: Battle, { opponent, loadout, starCount = 40, replacing }: { opponent: FightBossDef; loadout: FightLoadout; starCount?: number; replacing?: Layer | undefined }) {
    if (this.#starting) return;
    this.#starting = true;
    const { stage, view, audio, layers, busy } = this.#input;
    try {
      void audio.unlock();
      const closed = next.closed.bind(next);
      next.closed = () => {
        closed();
        if (this.#battle === next) this.#battle = undefined;
        busy(false);
      };
      if (replacing) layers.replace(replacing, next);
      else layers.open(next);
      this.#battle = next;
      busy(true);
      audio.music({ at: 'boss', theme: opponent.theme });
      next.place();
      // He arrives on stage, so the scene has to be there before `begin` can be done.
      const arrived = view.begin({ opponent, loadout, model: opponent.model, starCount });
      await Promise.all([arrived, stage.show(view.scene)]);
      if (this.#battle !== next) return;
      next.manual = this.#manual;
      next.begin();
    } finally {
      this.#starting = false;
    }
  }

  /** What comes in the place of a fight that is over. */
  after(from: Layer, page: (layer: Layer) => HTMLElement, closed: () => void = () => {}) {
    const { layers, busy } = this.#input;
    const layer = { render: () => {}, closed: () => { closed(); busy(false); } } as unknown as { -readonly [K in keyof Layer]: Layer[K] };
    layer.element = page(layer);
    layers.replace(from, layer);
    busy(true);
  }

  get test(): FightTest {
    const battle = () => this.#battle;
    return {
      manual: (on) => {
        this.#manual = on;
        const now = battle();
        if (now) now.manual = on;
      },
      advance: (ticks) => battle()?.advance(ticks) ?? 0,
      get state() { return battle()?.state; },
    };
  }
}
