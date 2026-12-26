import type { AttemptLog, Build, EarnedReward, Explanation, PartRow, PointColor, StarId } from '../contracts/index.ts';
import type { RunSpeed, SkyViewState } from '../contracts/view.ts';
import { swapped } from '../save/upkeep.ts';
import { HEART } from '../sky/map/index.ts';
import type { App } from './app.ts';
import { put } from './app.ts';
import { colorOfPoint, dayPanel } from './day.ts';
import { h, type Child } from './dom.ts';
import { effectsOf, findLayer, textOf } from './find.ts';
import { chestPanel } from './items.ts';
import type { Layer } from './layers.ts';
import { morePanel } from './more.ts';
import { motorPanel } from './motor.ts';
import { pointsPanel } from './points.ts';
import { opponentsPanel, showOrdinary } from './opponents.ts';
import { resultPanel } from './result.ts';
import { isBoss, strengthOf, type Target } from './session.ts';
import { partColor, partSign, sign } from './signs.ts';

/** Ideas that are explained once, the first time they can be used. The first that fits is shown. */
export const TIPS = ['ordinary', 'stars', 'result', 'day', 'orders', 'items', 'hardenings'] as const;
type Tip = (typeof TIPS)[number];
/** Lit stars at which the music of the sky is at its fullest. */
const FULL_SKY = 150;

/** The sky with its dock, and the round of build, attempt, result and again. */
export class Home {
  readonly #app: App;
  readonly #changed: () => void;
  readonly #top = h('header', { class: 'top' });
  readonly #dock = h('div', { class: 'dock', test: 'dock' });
  readonly #element: HTMLElement;
  #matching: ReadonlySet<StarId> | undefined;
  #selected: StarId | undefined;
  #starLayer: Layer | undefined;
  #findLayer: Layer | undefined;
  /** An attempt or a big moment is on. */
  #busy = false;
  #running = false;

  constructor(app: App, changed: () => void) {
    this.#app = app;
    this.#changed = changed;
    this.#element = h('div', { class: 'home' }, this.#top, this.#dock);
    app.host.prepend(this.#element);
    const { sky, stage } = app.session.input;
    sky.onSelect((star) => this.#pick(star));
    app.session.onChange(() => this.render());
    void stage.show(sky.scene);
    // The dock changes height with its contents; the sky aims for what is left.
    const watch = new ResizeObserver(() => this.#fit());
    for (const element of [this.#top, this.#dock]) watch.observe(element);
  }

  get resting() { return !this.#busy && !this.#running; }
  get #session() { return this.#app.session; }
  get #step(): 'asleep' | 'opening' | 'starters' | 'playing' {
    const { state } = this.#session;
    if (!this.#session.knows('heart')) return 'asleep';
    if (!this.#session.knows('opening')) return 'opening';
    return state.introduced.includes('start') ? 'playing' : 'starters';
  }

  render() {
    this.#showSky();
    this.#element.hidden = this.#running;
    this.#element.classList.toggle('quiet', this.#busy);
    put(this.#top, this.#topBar());
    put(this.#dock, this.#dockContent());
  }

  #showSky() {
    const { map, build } = this.#session;
    const asleep = this.#step === 'asleep';
    const state: SkyViewState = {
      map, lit: build.stars,
      ...(this.#selected ? { selected: this.#selected } : {}),
      ...(this.#matching ? { matching: this.#matching } : {}),
      ...(asleep ? { asleep } : {}),
    };
    this.#session.input.sky.set(state);
  }

  #fit() {
    const sheet = this.#starLayer?.element.getBoundingClientRect().height ?? 0;
    const top = this.#findLayer?.element ?? this.#top;
    this.#session.input.sky.setInsets({
      top: top.getBoundingClientRect().bottom,
      bottom: Math.max(sheet, this.#dock.getBoundingClientRect().height),
    });
  }

  /* ---- around the sky ---- */

  #topBar(): Child {
    const app = this.#app;
    const { t, words } = app;
    if (this.#step !== 'playing') {
      return this.#step === 'starters' ? null : [h('span', { class: 'grow' }), app.button(t('opening.skip'), () => this.#skipOpening(), { test: 'skip-opening', kind: 'plain' })];
    }
    const left = this.#session.points();
    const count = this.#session.pointCount;
    const colored = (Object.entries(left) as [PointColor, number][]).filter(([color, n]) => n > 0 && color !== 'plain');
    const waiting = this.#session.rules.waitingDays(this.#session.state, this.#session.input.clock.today()).length > 0;
    return [
      h('button', { class: 'pill', test: 'points', 'aria-label': words.count('points', count), on: { click: () => app.open(pointsPanel(app)) } }, sign('star', 18), h('b', {}, count),
        colored.slice(0, 5).map(([color]) => h('i', { class: 'dot', style: `--own:${colorOfPoint(color)}` }))),
      waiting && h('button', { class: 'pill glow', test: 'open-day', on: { click: () => { this.#session.introduce('day'); app.open(dayPanel(app, () => this.#dayTaken())); } } }, sign('sun', 20), t('day.open')),
      h('span', { class: 'grow' }),
      this.#session.state.items.length > 0 && h('button', { class: 'icon round', 'aria-label': t('items.title'), test: 'open-chest', on: { click: () => { this.#session.introduce('items'); app.open(chestPanel(app)); } } }, sign('chest')),
      h('button', { class: 'icon round', 'aria-label': t('more.title'), test: 'open-more', on: { click: () => app.open(morePanel(app)) } }, sign('menu')),
    ];
  }

  #dayTaken() {
    const { t } = this.#app;
    this.#app.note(t('day.taken'));
  }

  #tip(): Tip | undefined {
    const { state } = this.#session;
    if (!state.settings.explanations) return undefined;
    const progress = Object.values(state.challenges);
    const holds: Record<Tip, boolean> = {
      stars: true,
      result: progress.some(({ best }) => best > 0) && this.#session.lit.size > 0,
      // A lost boss is the moment to hear that there are shorter roads too.
      ordinary: this.#session.data.bosses.some(({ id }) => state.challenges[id]?.won === false) && !this.#session.data.ordinary.some(({ id }) => state.challenges[id]),
      day: this.#session.rules.waitingDays(state, this.#session.input.clock.today()).length > 0 && progress.some(({ milestones }) => milestones.length > 0),
      orders: this.#session.opened('orders') && progress.some(({ milestones }) => milestones.length > 0),
      items: this.#session.opened('items'),
      hardenings: this.#session.data.bosses.some(({ id }) => state.challenges[id]?.won),
    };
    return TIPS.find((tip) => !this.#session.knows(tip) && holds[tip]);
  }

  #dockContent(): Child {
    const app = this.#app;
    const { t, words } = app;
    switch (this.#step) {
      case 'asleep': return [this.#beckon(), h('p', { class: 'whisper', test: 'whisper' }, t('opening.tapStar'))];
      case 'opening': return this.#openingDock();
      case 'starters': return this.#starters();
      case 'playing':
    }
    const { target, state, build, reversed } = this.#session;
    const { challenge } = target;
    const daily = challenge.kind === 'daily';
    const tip = this.#tip();
    return [
      h('div', { class: 'floating' },
        h('button', { class: 'icon round', 'aria-label': t('find.title'), test: 'open-find', on: { click: () => this.#find() } }, sign('search')),
        h('button', { class: 'icon round', 'aria-label': t('sky.whole'), test: 'whole-sky', on: { click: () => this.#whole() } }, sign('whole'))),
      tip && h('div', { class: 'tip', test: `tip-${tip}` }, h('p', {}, words.rich(t(`tip.${tip}`))),
        tip === 'ordinary' && app.button(t('tip.show'), () => { this.#session.introduce(tip); this.#openOpponents(true); }, { test: 'tip-show' }),
        h('button', { class: 'icon', 'aria-label': t('close'), test: 'tip-close', on: { click: () => this.#session.introduce(tip) } }, sign('check', 20))),
      h('div', { class: 'dock-card' },
        h('button', { class: 'strip', test: 'open-motor', 'aria-label': t('motor.title'), on: { click: () => this.#openMotor() } },
          !tip && (this.#session.isNew('orders') || this.#session.isNew('items')) && h('span', { class: 'news', test: 'news' }, t('news')),
          build.parts.map((part, i) => [i > 0 && h('i', { class: `link${reversed ? ' reversed' : ''}`, style: `--from:${partColor(build.parts[i - 1]!)};--to:${partColor(part)}` }, reversed && sign('arrow', 16)), app.token(part, { size: 50 })])),
        h('div', { class: 'go' },
          h('button', { class: 'against', test: 'open-opponents', on: { click: () => this.#openOpponents() } },
            h('span', { class: 'small soft' }, t(daily ? 'daily.title' : 'opponents.against'), target.height !== undefined ? ` · ${t('climb.step', { n: target.height })}` : target.hardenings.length > 0 && ` · ${words.count('hardenings', target.hardenings.length)}`),
            h('b', {}, words.challenge(challenge.id)),
            h('span', { class: 'distance' }, h('i', { style: `width:${(daily && state.daily?.won ? 1 : this.#session.bestOf(target)) * 100}%` }))),
          app.button([sign('play', 20), t('attempt.start')], () => void this.start(), { test: 'start', kind: 'main' }))),
    ];
  }

  #openOpponents(ordinary = false) {
    const layer = opponentsPanel(this.#app, () => void this.start());
    this.#app.open(layer);
    if (ordinary) showOrdinary(layer.element);
  }
  #openMotor() {
    const session = this.#session;
    // Seen is explained enough.
    session.introduce(...(['orders', 'items'] as const).filter((idea) => session.isNew(idea)));
    this.#app.open(motorPanel(this.#app));
  }
  #whole() {
    this.#app.sound('tap');
    this.#session.input.sky.focus('all');
  }
  #find() {
    const layer = findLayer(this.#app, (matching) => {
      this.#matching = matching;
      this.#showSky();
    });
    this.#findLayer = layer;
    this.#app.open(layer);
    this.#element.classList.add('finding');
    this.#fit();
    const closed = layer.closed;
    layer.closed = () => {
      this.#element.classList.remove('finding');
      this.#findLayer = undefined;
      this.#fit();
      closed?.();
    };
  }

  /* ---- the first quarter of an hour ---- */

  #skipOpening() {
    this.#session.commit({ ...this.#session.state, settings: { ...this.#session.state.settings, explanations: false } });
    this.#session.introduce('heart', 'opening');
    this.#session.input.sky.focus('heart');
  }

  /** A quiet ring around the first star, wherever the sky puts it. */
  #beckon() {
    const ring = h('span', { class: 'beckon' });
    const follow = () => {
      const at = this.#session.input.sky.screenPosition(HEART);
      if (at) ring.style.translate = `${at.x}px ${at.y}px`;
      ring.hidden = !at;
      if (this.#step === 'asleep' && (ring.isConnected || !ring.dataset.seen)) requestAnimationFrame(follow);
      if (ring.isConnected) ring.dataset.seen = '';
    };
    requestAnimationFrame(follow);
    return ring;
  }

  async #wake() {
    const { sky } = this.#session.input;
    this.#busy = true;
    this.#app.sound('starLit');
    this.render();
    await sky.playLighting(HEART, 'plain');
    this.#busy = false;
    const { row } = this.#session.data.opening;
    this.#session.setBuild({ parts: row });
    this.#session.introduce('heart');
    this.#changed();
  }

  #openingDock(): Child {
    const app = this.#app;
    const { t, words } = app;
    const { challenge, row } = this.#session.data.opening;
    const { parts } = this.#session.build;
    const tried = this.#session.knows('opening-tried');
    const moved = parts[0] !== row[0];
    const two = parts.slice(0, challenge.partCount ?? 2);
    const swap = () => {
      app.sound('link');
      this.#session.setBuild({ parts: swapped(parts, 0, 1) as PartRow });
    };
    return h('div', { class: 'dock-card opening' },
      h('p', { class: 'say', test: 'say' }, words.rich(t(!tried ? 'opening.meet' : moved ? 'opening.swapped' : 'opening.swap'))),
      h('div', { class: 'pair-of-parts' },
        two.map((part, i) => [
          i > 0 && (tried
            ? h('button', { class: `icon round${moved ? '' : ' glow'}`, 'aria-label': t('opening.swapButton'), test: 'swap', on: { click: swap } }, sign('swap', 26))
            : h('span', { class: 'passes' }, sign('arrow', 26))),
          h('div', { class: 'meet' }, app.token(part, { size: 76 }), h('b', {}, words.part(part)), h('span', { class: 'soft small' }, t(`opening.${part}`))),
        ])),
      app.button([sign('play', 20), t('attempt.start')], () => void this.start(), { test: 'start', kind: 'main' }));
  }

  #starters(): Child {
    const app = this.#app;
    const { t, words } = app;
    const { data, rules } = this.#session;
    const begin = (build: Build | undefined, id: string) => {
      app.sound('reward');
      const { state } = rules.giveStart(this.#session.state);
      this.#session.commit({
        ...state, current: build ?? { ...state.current, stars: {} }, introduced: [...new Set([...state.introduced, 'start'])],
        target: { challenge: data.bosses[0]!.id, hardenings: [] },
      });
      if (id !== 'own') app.sound('starLit');
      this.#session.input.sky.focus('heart');
      void this.refreshDaily();
    };
    return h('div', { class: 'dock-card starters' },
      h('h2', {}, t('starters.title')),
      h('p', { class: 'soft center' }, t('starters.lead')),
      h('div', { class: 'list' }, data.starters.map(({ id, build }) => {
        const { name, line } = words.texts.starterBuilds[id]!;
        return h('button', { class: 'item', test: `starter-${id}`, on: { click: () => begin(build, id) } },
          h('span', { class: 'mini-row column' }, build.parts.map((part) => partSign(part, 20))), h('span', { class: 'grow' }, h('b', {}, name), h('span', { class: 'soft' }, line)));
      })),
      app.button(t('starters.own'), () => begin(undefined, 'own'), { test: 'starter-own', kind: 'plain' }));
  }

  /* ---- one star ---- */

  #pick(star: StarId | undefined) {
    if (this.#busy || this.#running) return;
    if (this.#step === 'asleep') {
      // There is only one thing to do here, so any tap will do.
      void this.#wake();
      return;
    }
    if (this.#step !== 'playing') return;
    if (star) this.#app.sound('tap', this.#regionOf(star));
    this.#select(star);
  }
  #regionOf(id: StarId) {
    const star = this.#session.graph.star(id);
    return star && star.kind !== 'heart' ? star.region : undefined;
  }

  #select(star: StarId | undefined) {
    this.#selected = star;
    if (!star) {
      if (this.#starLayer) this.#app.layers.close(this.#starLayer);
      this.#showSky();
      return;
    }
    if (this.#starLayer) this.#starLayer.render();
    else {
      const element = h('section', { class: 'star-sheet', test: 'star-sheet' });
      const layer: Layer = {
        element,
        render: () => { put(element, this.#starSheet()); this.#fit(); },
        closed: () => {
          this.#starLayer = undefined;
          this.#selected = undefined;
          this.#element.classList.remove('reading');
          this.#fit();
          this.#showSky();
        },
      };
      this.#starLayer = layer;
      this.#element.classList.add('reading');
      this.#app.layers.open(layer);
    }
    this.#showSky();
  }

  #starSheet(): Child {
    const app = this.#app;
    const { t, words } = app;
    const session = this.#session;
    const star = this.#selected && session.graph.star(this.#selected);
    if (!star) return null;
    const { name, line } = textOf(app, star);
    const close = h('button', { class: 'icon', 'aria-label': t('close'), test: 'star-close', on: { click: () => this.#select(undefined) } }, sign('close', 20));
    if (star.kind === 'heart') return [h('header', {}, h('h2', { class: 'grow' }, name), close), h('p', { class: 'star-line' }, line)];

    const lit = session.lit.has(star.id);
    const region = words.texts.regions[star.region].name;
    const kind = star.kind === 'big' ? t('star.big', { region }) : star.kind === 'duo' ? t('star.duo', { a: region, b: words.texts.regions[star.otherRegion].name }) : t('star.small', { region });
    const route = lit ? [] : session.graph.route(session.lit, star.id);
    const next = lit ? session.without(star.id) : session.asIfLit(route);
    const color = lit ? session.build.stars[star.id]! : undefined;
    const taking = Object.keys(session.build.stars).length - Object.keys(next.stars).length;
    const { text, mood } = words.forecast(session.forecast(next));
    const opponent = words.challenge(session.target.challenge.id);
    const setback = mood === 'worse' ? session.setback(next) : undefined;
    const strength = star.kind === 'small' ? strengthOf(color ?? session.bestColor(star, session.points()) ?? 'plain', star.region) : 1;
    const numbers = words.numbers(effectsOf(app, star).map((effect) => ({ effect, strength, source: { from: 'heart' } })));
    const brighter = session.brighter(star);
    const short = route.length - session.pointCount;
    return [
      h('header', {}, h('div', { class: 'grow' }, h('p', { class: 'kind', style: `--own:${colorOfPoint(star.region)}` }, kind), h('h2', { test: 'star-name' }, name)), close),
      h('p', { class: 'star-line' }, words.rich(line)),
      h('p', { class: `preview ${mood}`, test: 'preview' }, sign(mood === 'better' ? 'up' : mood === 'worse' ? 'back' : 'minus', 18),
        h('span', {}, h('b', {}, lit ? t('star.without', { text: text[0]!.toLowerCase() + text.slice(1) }) : text), h('small', {}, t('preview.against', { name: opponent })), setback && h('small', { class: 'why', test: 'why-worse' }, words.texts.whyWorse(setback)))),
      numbers.length > 0 && h('details', {}, h('summary', {}, t('details')), h('ul', { class: 'numbers' }, numbers.map((one) => h('li', {}, one)))),
      h('div', { class: 'actions' },
        lit
          ? [
            brighter && app.button([h('i', { class: 'dot', style: `--own:${colorOfPoint(brighter)}` }), t('star.brighter')], () => {
              app.sound('starLit', star.region);
              session.setBuild({ stars: { ...session.build.stars, [star.id]: brighter } });
            }, { test: 'brighter', kind: 'main' }),
            app.button(taking > 1 ? t('star.returnMany', { n: taking - 1 }) : t('star.return'), () => {
              app.sound('starReturned', star.region);
              this.#select(undefined);
              app.rebuild(next, words.count('star.returned', taking));
            }, { test: 'return-star' }),
          ]
          : app.button(short > 0 ? words.count('star.short', short) : route.length > 1 ? t('star.lightRoute', { n: route.length }) : t('star.light'),
            () => void this.#light(route), { test: 'light', kind: 'main', off: short > 0 || route.length === 0 })),
    ];
  }

  async #light(route: readonly StarId[]) {
    const session = this.#session;
    const next = session.withLit(route);
    const last = session.graph.star(route.at(-1)!);
    if (!next || !last || last.kind === 'heart') return;
    const color = next.stars[last.id]!;
    session.introduce('stars');
    // Big stars and the points of a day get their moment; the rest just comes on.
    const ceremony = last.kind !== 'small' || color !== 'plain';
    if (!ceremony) {
      this.#app.sound('starLit', last.region);
      session.commit({ ...session.state, current: next });
      return;
    }
    this.#select(undefined);
    this.#busy = true;
    session.commit({ ...session.state, current: next });
    window.setTimeout(() => this.#app.sound('starLit', last.region), 1800);
    await session.input.sky.playLighting(last.id, color);
    this.#busy = false;
    this.render();
    this.#changed();
  }

  /* ---- the round ---- */

  async start(): Promise<void> {
    if (this.#running || this.#busy) return;
    this.#running = true;
    const app = this.#app;
    const session = this.#session;
    const { stage, run, audio, engine, worker, sky } = session.input;
    void audio.unlock();
    const opening = this.#step === 'opening';
    const { build } = session;
    const target: Target = opening ? { hardenings: [], challenge: session.data.opening.challenge } : session.target;
    const { hardenings, challenge: base, height } = target;
    const challenge = session.version(target);
    const bestBefore = session.bestOf(target);
    const input = session.attempt(build, challenge);
    const log = engine.runWithLog(input);
    const progress = session.state.challenges[base.id];
    // Only the same version of a challenge says something about this attempt.
    const last = progress?.previous;
    const past = last?.rulesVersion === engine.rulesVersion && JSON.stringify(last.challenge) === JSON.stringify(challenge) ? last : undefined;
    const before = past && { input: { loadout: session.loadout(past.build), challenge: past.challenge }, best: bestBefore };
    const explaining: Promise<Explanation> = worker.explain(input, before).catch(() => engine.explain(input, before));
    const firstFall = isBoss(base) && log.result.won && !progress?.won;

    // First keep what was earned, then tell the story: closing the app never costs anything.
    this.#select(undefined);
    const outcome = session.rules.finishAttempt(session.state, { build, challenge, hardenings, log, ...(height !== undefined ? { height } : {}) });
    session.commit(outcome.state);
    this.render();

    const name = app.words.challenge(base.id);
    const layer = this.#runLayer(name, [...(height !== undefined ? [app.t('climb.step', { n: height })] : []), ...hardenings.map((id) => app.words.texts.hardenings[id]?.name ?? '')]);
    app.layers.open(layer);
    void stage.show(run.scene);
    if (isBoss(base)) audio.music({ at: 'boss', theme: base.theme });
    const stopListening = this.#listen(log);
    await run.play({
      challenge, loadout: input.loadout, log, starCount: session.lit.size, speed: session.state.settings.speed ?? 1,
      ...(isBoss(base) ? { model: base.model } : {}), finale: firstFall,
    });
    stopListening();
    app.sound(log.result.won ? 'won' : 'lost');

    const explanation = await explaining;
    if (opening) session.introduce('opening-tried');
    const previous = before && engine.runWithLog(before.input);
    const leave = () => {
      this.#running = false;
      this.#skySong();
      void stage.show(sky.scene);
      this.render();
      this.#changed();
    };
    let next: 'build' | 'again' = 'build';
    const result = resultPanel(app, {
      boss: isBoss(base),
      title: name, challenge, log, previous: opening ? undefined : previous, explanation, earned: opening ? [] : outcome.earned,
      bestBefore, opening,
      toBuild: () => app.close(result),
      again: () => { next = 'again'; app.layers.close(result); },
    });
    result.closed = () => {
      leave();
      if (opening && log.result.won) session.introduce('opening');
      else if (firstFall) void this.#bossFell(base.id, outcome.earned);
      else if (next === 'again') void this.start();
    };
    app.layers.replace(layer, result);
    if (outcome.earned.length > 0 && !opening) window.setTimeout(() => app.sound('reward'), 700);
  }

  async #bossFell(boss: string, earned: readonly EarnedReward[]) {
    this.#busy = true;
    this.render();
    await this.#session.input.sky.playNewStars(boss);
    this.#busy = false;
    this.render();
    this.#changed();
    if (earned.some(({ what }) => what.some(({ reward }) => reward === 'bossStars'))) this.#app.note(this.#app.t('boss.newStars'));
  }

  #runLayer(name: string, hardenings: readonly string[]): Layer {
    const app = this.#app;
    const { run } = this.#session.input;
    const top = h('header', {}, h('h2', { test: 'run-name' }, name), hardenings.length > 0 && h('p', { class: 'small' }, hardenings.join(' · ')));
    const bottom = h('footer', {});
    const speeds = h('div', { class: 'speeds', role: 'group', 'aria-label': app.t('attempt.speed') });
    const element = h('section', { class: 'run', test: 'run' }, top, bottom);
    bottom.append(speeds, app.button([app.t('attempt.skip'), sign('skip', 18)], () => run.skip(), { test: 'skip' }));
    return {
      element,
      render: () => {
        const now = this.#session.state.settings.speed ?? 1;
        put(speeds, ([1, 2, 4] as const).map((speed: RunSpeed) => h('button', {
          class: speed === now ? 'on' : '', 'aria-pressed': speed === now, test: `speed-${speed}`,
          on: { click: () => { run.setSpeed(speed); this.#session.change({ settings: { ...this.#session.state.settings, speed } }); } },
        }, `${speed}×`)));
        run.setInsets({ top: top.getBoundingClientRect().height, bottom: bottom.getBoundingClientRect().height });
      },
      back: () => { run.skip(); return true; },
    };
  }

  /** Sound follows the log: whoever does most is heard, and every phase and shortage. */
  #listen(log: AttemptLog) {
    let phase = 0;
    let short = false;
    return this.#session.input.run.onTick((index) => {
      const tick = log.ticks[index];
      if (!tick) return;
      if (tick.phase !== phase) {
        phase = tick.phase;
        this.#app.sound('phase');
      }
      const made = tick.parts.map((part) => part.made.reduce((sum, one) => sum + one, 0) + part.rest);
      const loudest = tick.parts[made.indexOf(Math.max(...made))];
      if (loudest && loudest.state === 'working') this.#app.sound('partWorks', this.#session.data.catalog.parts.find(({ id }) => id === loudest.part)?.region);
      const now = tick.shortage.some((one) => one > 0);
      if (now && !short) this.#app.sound('shortage');
      short = now;
    });
  }

  #skySong() {
    this.#session.input.audio.music({ at: 'sky', lit: Math.min(1, this.#session.lit.size / FULL_SKY) });
  }
  /** Called at the first tap, and whenever the sky comes back. */
  sing() {
    if (!this.#running) this.#skySong();
  }

  async refreshDaily() {
    if (this.#step !== 'playing') return;
    const { worker, clock } = this.#session.input;
    const today = clock.today();
    if (this.#session.daily) return;
    const next = await this.#session.rules.withDaily(this.#session.state, today, worker);
    // Only the day itself is taken over: the player may have changed other things meanwhile.
    if (next.daily && clock.today() === today) this.#session.change({ daily: next.daily });
  }
}
