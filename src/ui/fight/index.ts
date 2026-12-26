import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/figtree/latin-400.css';
import '@fontsource/figtree/latin-600.css';
import '../styles.css';
import './fight.css';
import type { AttackId, FightResult, TimedCommand } from '../../contracts/fight/index.ts';
import { Layers, type Layer } from '../layers.ts';
import { h } from '../dom.ts';
import { Arena, type FightTest } from './arena.ts';
import { Battle } from './battle.ts';
import { choosePage, type Choice } from './choose.ts';
import { guidePage } from './guide.ts';
import { Kit, type FightTrialInput } from './kit.ts';
import { Lesson, LESSON_BUILD, lessonLevels, lessonLoadout, practiceOf } from './lesson.ts';
import { lessonEndPage, outcomePage } from './outcome.ts';

export type { FightTrialInput, FightTrialTexts } from './kit.ts';

export interface FightTrial {
  start(): void;
  readonly test: FightTest;
}

/** How many practice fights were won: all this trial remembers. A browser may refuse, and then it starts at the first. */
const PROGRESS = 'starboy-trial-level';
const progress = {
  read(): number { try { return Math.max(0, Math.floor(Number(localStorage.getItem(PROGRESS)))) || 0; } catch { return 0; } },
  write(level: number) { try { localStorage.setItem(PROGRESS, String(level)); } catch { /* It still counts until the page closes. */ } },
};

/** The playable trial of the new fight: learn it in a few short ones, choose a build, fight, see how it went. */
export function createFightTrial(input: FightTrialInput): FightTrial {
  const kit = new Kit(input);
  const lessonBuild = input.builds.find(({ id }) => id === LESSON_BUILD)!.loadout;
  const levels = lessonLevels(lessonBuild);
  const { host, stage, view, audio, engine, boss } = input;
  const seen = new Set<AttackId>();
  let choice: Choice = { build: input.builds[0]!.id, best: 0, level: Math.min(levels.length, progress.read()) };

  host.classList.add('starboy');
  const home = h('div', { class: 'trial-home' });
  const panels = h('div', { class: 'panels' });
  host.replaceChildren(home, panels);
  const layers = new Layers(panels, () => {});
  const arena = new Arena({ stage, view, audio, layers, busy: (on) => { home.hidden = on; } });

  const loadout = () => input.builds.find(({ id }) => id === choice.build)!.loadout;
  const showChoose = () => {
    // What was unfolded stays unfolded when something else is chosen.
    const open = new Set([...home.querySelectorAll('details[open]')].map((one) => (one as HTMLElement).dataset.testid));
    const top = home.querySelector('.body')?.scrollTop ?? 0;
    const page = choosePage(kit, choice, levels.length, {
      change(next) {
        choice = { ...choice, ...next };
        audio.play('tap');
        showChoose();
      },
      fight: () => void fight(),
      learn: () => void learn(choice.level % levels.length),
      guide() {
        audio.play('tap');
        const layer: Layer = { element: guidePage(kit, () => layers.close(layer)), render: () => {} };
        layers.open(layer);
      },
    });
    for (const one of page.querySelectorAll('details')) one.open = open.has(one.dataset.testid);
    home.replaceChildren(page);
    page.querySelector('.body')!.scrollTop = top;
  };

  function fight(replacing?: Layer) {
    const now = loadout();
    const next: Battle = new Battle(kit, { loadout: now, seen, done: (result, commands) => ended(next, result, commands) });
    return arena.show(next, { opponent: input.boss, loadout: now, replacing });
  }

  /** A practice fight. It always uses the same build, because its cards speak of those abilities. */
  function learn(at: number, replacing?: Layer) {
    const level = levels[at]!;
    const now = lessonLoadout(lessonBuild, level);
    const opponent = practiceOf(boss, level);
    const practice = new Kit({ ...input, boss: opponent });
    const last = at === levels.length - 1;
    const next: Battle = new Battle(practice, {
      loadout: now, seen, lesson: new Lesson(level),
      done: (result) => {
        if (result.why === 'gaveUp') { layers.close(next); return; }
        if (result.won && at >= choice.level) {
          choice = { ...choice, level: at + 1, build: LESSON_BUILD };
          progress.write(choice.level);
        }
        arena.after(next, (layer) => lessonEndPage(practice, {
          level, won: result.won, last,
          next: () => { audio.play('tap'); if (last) layers.close(layer); else void learn(at + 1, layer); },
          again: () => { audio.play('tap'); void learn(at, layer); },
        }), showChoose);
      },
    });
    return arena.show(next, { opponent, loadout: now, replacing });
  }

  function ended(from: Layer, result: FightResult, commands: readonly TimedCommand[]) {
    choice = { ...choice, best: Math.max(choice.best, result.reached) };
    const report = engine.report({ loadout: loadout(), opponent: boss }, commands);
    arena.after(from, (layer) => outcomePage(kit, report, { again: () => { audio.play('tap'); void fight(layer); }, other: () => { audio.play('tap'); layers.close(layer); } }), showChoose);
  }

  return {
    start() {
      showChoose();
      addEventListener('pointerup', () => void audio.unlock(), { once: true });
    },
    test: arena.test,
  };
}
