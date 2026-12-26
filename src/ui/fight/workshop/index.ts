import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/figtree/latin-400.css';
import '@fontsource/figtree/latin-600.css';
import '../../styles.css';
import '../fight.css';
import './workshop.css';
import type {
  AbilityDef, AttackId, FightBossDef, FightCatalog, FightEngine, FightLoadout, FightResult, FightStarter, TimedCommand, TrialArc, TrialReward,
} from '../../../contracts/fight/index.ts';
import { TICKS_PER_TURN } from '../../../contracts/fight/index.ts';
import type { FightSkyView, FightView } from '../../../contracts/fight/view.ts';
import type { AudioPort, Stage } from '../../../contracts/view.ts';
import { h, type Child } from '../../dom.ts';
import { Layers, type Layer } from '../../layers.ts';
import { sign } from '../../signs.ts';
import { Arena, type FightTest } from '../arena.ts';
import { Battle } from '../battle.ts';
import { guidePage } from '../guide.ts';
import { Kit, type FightTrialTexts } from '../kit.ts';
import { Lesson, lessonLoadout, practiceOf, workshopLevels } from '../lesson.ts';
import { lessonEndPage, outcomePage } from '../outcome.ts';
import { Desk } from './desk.ts';
import { homePage } from './home.ts';
import { buildsPage } from './pages.ts';
import { browserStore, Workshop, type WorkshopStore } from './state.ts';
import { treeLayer } from './tree.ts';

export interface FightWorkshopInput {
  /** Fills the window, above the canvas. Lets taps through to the sky. */
  host: HTMLElement;
  stage: Stage;
  view: FightView;
  sky: FightSkyView;
  audio: AudioPort;
  engine: FightEngine;
  catalog: FightCatalog;
  bursts: readonly AbilityDef[];
  bosses: readonly FightBossDef[];
  starters: readonly FightStarter[];
  arc: TrialArc;
  /** The fixed build of the practice fights. */
  practice: FightLoadout;
  texts: FightTrialTexts;
  /** Left out: this browser, under a key of its own. */
  store?: WorkshopStore;
}

export interface FightWorkshop {
  start(): void;
  readonly test: FightTest;
}

/** The second proof: build, fight, earn something, build again. */
export function createFightWorkshop(input: FightWorkshopInput): FightWorkshop {
  const { host, stage, view, sky, audio, engine, catalog, starters, arc, bosses, practice, texts } = input;
  const shop = new Workshop({ engine, catalog, starters, arc }, input.store ?? browserStore());
  if (!bosses.some(({ id }) => id === shop.save.boss)) shop.change({ boss: bosses[0]!.id });
  const kitFor = (boss: FightBossDef) => new Kit({ ...input, boss, builds: [] });
  const bossNow = () => bosses.find(({ id }) => id === shop.save.boss)!;

  host.classList.add('starboy');
  const homeHost = h('div', { class: 'trial-home' });
  const panels = h('div', { class: 'panels' });
  host.replaceChildren(homeHost, panels);
  const layers = new Layers(panels, () => {});
  const toSky = () => { audio.music({ at: 'sky', lit: Math.min(1, shop.lit.size / 28) }); return stage.show(sky.scene); };
  const arena = new Arena({ stage, view, audio, layers, busy: (on) => {
    homeHost.hidden = on;
    if (!on) void toSky();
  } });
  const desk = new Desk(shop, kitFor(bossNow()), layers, sky, host);

  const levels = workshopLevels(practice);

  const home = homePage(desk, bosses.map(({ id }) => id), levels.length, {
    fight: () => void fight(),
    learn: () => void learn(shop.save.practised % levels.length),
    tree() {
      homeHost.hidden = true;
      sky.focus('all');
      desk.open(treeLayer(desk, () => { homeHost.hidden = false; }));
    },
    guide: () => { const layer: Layer = { element: guidePage(desk.kit, () => layers.close(layer)), render: () => {} }; desk.open(layer); },
    about() {
      const boss = bossNow();
      desk.open(desk.page({ title: texts.opponents[boss.id]!.name, test: 'about-page', size: 'sheet', body: () => [h('div', { class: 'have' }, h('b', { class: 'strip-title' }, desk.t('fight.limit', { n: Math.round(boss.timeLimit / TICKS_PER_TURN) })), h('p', {}, desk.t('fight.limit.line'))), ...boss.rules.flatMap((rule) => {
        const about = texts.fight.fightRule(rule);
        return about ? [h('div', { class: 'have' }, h('b', { class: 'strip-title' }, about.name), h('p', {}, about.line))] : [];
      })] }));
    },
    boss: (id) => { desk.sound('tap'); shop.change({ boss: id }); },
  });
  homeHost.append(home.element);
  shop.onChange(home.render);

  function fight(replacing?: Layer) {
    const boss = bossNow();
    const kit = kitFor(boss);
    const loadout = shop.loadout();
    const seen = new Set<AttackId>(shop.save.seen);
    const next: Battle = new Battle(kit, { loadout, seen, done: (result, commands) => {
      shop.change({ seen: [...seen] });
      ended(next, kit, result, commands);
    } });
    return arena.show(next, { opponent: boss, loadout, starCount: 20 + shop.lit.size, replacing });
  }

  /** A practice fight, with a build of its own: what its cards speak of has to be there. */
  function learn(at: number, replacing?: Layer) {
    const level = levels[at]!;
    const loadout = lessonLoadout(practice, level, catalog.figures);
    const opponent = practiceOf(bosses[0]!, level);
    const kit = kitFor(opponent);
    const last = at === levels.length - 1;
    const next: Battle = new Battle(kit, { loadout, seen: new Set(), lesson: new Lesson(level), done: (result) => {
      if (result.why === 'gaveUp') { layers.close(next); return; }
      if (result.won && at >= shop.save.practised) shop.change({ practised: at + 1 });
      arena.after(next, (layer) => lessonEndPage(kit, {
        level, won: result.won, last,
        next: () => { audio.play('tap'); if (last) layers.close(layer); else void learn(at + 1, layer); },
        again: () => { audio.play('tap'); void learn(at, layer); },
      }));
    } });
    return arena.show(next, { opponent, loadout, replacing });
  }

  function ended(from: Layer, kit: Kit, result: FightResult, commands: readonly TimedCommand[]) {
    const { boss } = kit.input;
    const report = engine.report({ loadout: shop.loadout(), opponent: boss }, commands);
    const rewards = shop.record(boss.id, result.reached);
    arena.after(from, (layer) => outcomePage(kit, report, {
      again: () => { audio.play('tap'); void fight(layer); },
      other: () => { audio.play('tap'); layers.close(layer); },
      otherWord: 'shop.back',
      extra: rewards.length > 0 && gained(rewards),
    }));
    if (rewards.length > 0) audio.play('reward');
  }

  /** What this attempt brought, each with enough to know what to do with it. */
  function gained(rewards: readonly TrialReward[]): Child {
    const { t, texts } = desk.kit;
    const points = rewards.reduce((sum, { points: n = 0 }) => sum + n, 0);
    const row = (icon: Child, name: string, line?: string) => h('li', {}, icon, h('span', { class: 'grow' }, h('b', {}, name), line && h('span', { class: 'soft small' }, line)));
    return h('section', { class: 'gained', test: 'gained' }, h('h3', {}, t('shop.gained')), h('ul', {},
      points > 0 && row(sign('star', 24), t(points === 1 ? 'shop.gives.point' : 'shop.gives.points', { n: points }), t('shop.gained.points')),
      rewards.flatMap(({ figures = [] }) => figures).map((id) => { const figure = shop.figure(id); return row(figure && desk.recipe(figure, 17), desk.figureName(id), texts.figures?.[id]?.line); }),
      rewards.flatMap(({ items = [] }) => items).map((id) => row(sign('chest', 24), desk.itemName(id), texts.items?.[id]?.line))));
  }

  return {
    start() {
      home.render();
      void toSky();
      if (!shop.save.begun) desk.layers.open(buildsPage(desk, () => {}));
      addEventListener('pointerup', () => void audio.unlock(), { once: true });
    },
    test: arena.test,
  };
}
