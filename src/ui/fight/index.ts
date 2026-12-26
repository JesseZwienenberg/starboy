import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/figtree/latin-400.css';
import '@fontsource/figtree/latin-600.css';
import '../styles.css';
import './fight.css';
import type { AttackId, FightResult, FightState, TimedCommand } from '../../contracts/fight/index.ts';
import { Layers, type Layer } from '../layers.ts';
import { h } from '../dom.ts';
import { Battle } from './battle.ts';
import { choosePage, type Choice } from './choose.ts';
import { Kit, type FightTrialInput } from './kit.ts';
import { outcomePage } from './outcome.ts';

export type { FightTrialInput, FightTrialTexts } from './kit.ts';

export interface FightTrial {
  start(): void;
  /** For tests: the fight without waiting for a clock. */
  readonly test: {
    /** From now on time only passes through `advance`. */
    manual(on: boolean): void;
    /** Takes steps until something makes the fight stand still. Returns how many were taken. */
    advance(ticks: number): number;
    readonly state: FightState | undefined;
  };
}

/** The playable trial of the new fight: choose a build, fight, see how it went. Keeps nothing on the phone. */
export function createFightTrial(input: FightTrialInput): FightTrial {
  const kit = new Kit(input);
  const { host, stage, view, audio, engine, boss } = input;
  const seen = new Set<AttackId>();
  const told = new Set<string>();
  let choice: Choice = { build: input.builds[0]!.id, assist: true, best: 0 };
  let battle: Battle | undefined;
  let manual = false;
  let starting = false;

  host.classList.add('starboy');
  const home = h('div', { class: 'trial-home' });
  const panels = h('div', { class: 'panels' });
  host.replaceChildren(home, panels);
  const layers = new Layers(panels, () => {});

  const loadout = () => input.builds.find(({ id }) => id === choice.build)!.loadout;
  const showChoose = () => {
    // What was unfolded stays unfolded when something else is chosen.
    const open = new Set([...home.querySelectorAll('details[open]')].map((one) => (one as HTMLElement).dataset.testid));
    const top = home.querySelector('.body')?.scrollTop ?? 0;
    const page = choosePage(kit, choice, (next) => {
      choice = { ...choice, ...next };
      audio.play('tap');
      showChoose();
    }, () => void fight());
    for (const one of page.querySelectorAll('details')) one.open = open.has(one.dataset.testid);
    home.replaceChildren(page);
    page.querySelector('.body')!.scrollTop = top;
  };

  async function fight(replacing?: Layer) {
    if (starting) return;
    starting = true;
    try {
      void audio.unlock();
      const now = loadout();
      const next = new Battle(kit, { loadout: now, seen, told, assist: choice.assist, done: (result, commands) => ended(next, result, commands) });
      const closed = next.closed.bind(next);
      next.closed = () => {
        closed();
        if (battle === next) battle = undefined;
        home.hidden = false;
      };
      if (replacing) layers.replace(replacing, next);
      else layers.open(next);
      battle = next;
      home.hidden = true;
      audio.music({ at: 'boss', theme: boss.theme });
      next.place();
      // He arrives on stage, so the scene has to be there before `begin` can be done.
      const arrived = view.begin({ opponent: boss, loadout: now, model: boss.model, starCount: 40 });
      await Promise.all([arrived, stage.show(view.scene)]);
      if (battle !== next) return;
      next.manual = manual;
      next.begin();
    } finally {
      starting = false;
    }
  }

  function ended(from: Layer, result: FightResult, commands: readonly TimedCommand[]) {
    choice = { ...choice, best: Math.max(choice.best, result.reached) };
    const report = engine.report({ loadout: loadout(), opponent: boss }, commands);
    const layer: Layer = {
      element: outcomePage(kit, report, () => { audio.play('tap'); void fight(layer); }, () => { audio.play('tap'); layers.close(layer); }),
      render: () => {},
      closed: () => { showChoose(); home.hidden = false; },
    };
    layers.replace(from, layer);
    home.hidden = true;
  }

  view.onTapFoe((foe) => battle?.aim(foe));

  return {
    start() {
      showChoose();
      addEventListener('pointerup', () => void audio.unlock(), { once: true });
    },
    test: {
      manual(on) {
        manual = on;
        if (battle) battle.manual = on;
      },
      advance: (ticks) => battle?.advance(ticks) ?? 0,
      get state() { return battle?.state; },
    },
  };
}
