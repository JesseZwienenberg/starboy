import { Color, Mesh, PerspectiveCamera, Scene, Vector3, type WebGLRenderer } from 'three';
import {
  REGION_IDS, type ChallengeId, type PointColor, type RegionId, type StarId,
} from '../../contracts/index.ts';
import type { FightSkyState, FightSkyView } from '../../contracts/fight/view.ts';
import type { SkyView, SkyViewState, Stage, StageLook, StageScene } from '../../contracts/view.ts';
import { createGraph, HEART, regionAngle, type SkyGraph } from '../map/index.ts';
import { GOLD } from '../palette.ts';
import { Backdrop, type Aura } from '../stage/index.ts';
import { bandScale, Chart } from './chart.ts';
import { chartOf, type ChartMap, type ChartStar } from './chart-star.ts';
import { Burst, createDust, createRain } from './dust.ts';
import { listenToGestures } from './gestures.ts';
import { lineGeometry, lineMaterial, type Point, type SkyUniforms } from './lines.ts';
import { createSight, createWave } from './marks.ts';
import { CLOSEST, Navigator } from './navigator.ts';
import { pick, type Target } from './pick.ts';
import { PathField } from './paths.ts';
import { colorOf, regionColor, StarField, type StarLook } from './stars.ts';

export interface SkyViewOptions {
  /** Names for on the gold ring. Left out: no names. */
  names?: Readonly<Record<RegionId, string>>;
}

const FOV = 34;
const HALF = Math.tan((FOV * Math.PI) / 360);
const LOOK: StageLook = { glow: [0.55, 0.36], threshold: 0.5, exposure: 1.2, vignette: 0.45 };
/** Pixels per unit: only big stars below the first, everything above the second. */
const FAR = [21, 29] as const;
/** A sky with fewer stars than this shows all of them from any distance. */
const CROWDED = 100;
const READING = 62;
const TITLE_FONT = '"Cormorant Garamond", Georgia, serif';
/** The share of a region that has to be lit for its drawing to glow at its strongest. */
const FULL_REGION = 0.4;
/** Space around the ring for its marks and the stars of beaten bosses. */
const MARGIN = 2.1;

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

interface Moment {
  time: number;
  length: number;
  frame(time: number): void;
  /** Brings everything to how it is afterwards. */
  end(): void;
  done(): void;
}

/** Too small to see from far away. */
const isFine = (star: ChartStar) => star.kind === 'small' || star.kind === 'twist';

interface ShownStar { star: ChartStar; away: number; now: StarLook; goal: StarLook }

interface ChartState extends Omit<SkyViewState, 'map'> { map: ChartMap }
interface ChartView extends Omit<SkyView, 'set'> { set(state: ChartState): void }

/** The sky of the game as it is live now. */
export const createSkyView = (stage: Stage, options: SkyViewOptions = {}): SkyView => createChartView(stage, options, false);

/** The large sky of the new fight. */
export function createFightSkyView(stage: Stage, options: SkyViewOptions = {}): FightSkyView {
  const view = createChartView(stage, options, true);
  let last: { map: FightSkyState['map']; stars: FightSkyState['stars']; chart: ChartMap } | undefined;
  return {
    ...view,
    set({ map, stars, ...state }) {
      if (last?.map !== map || last.stars !== stars) last = { map, stars, chart: chartOf(map, stars) };
      view.set({ ...state, map: last.chart });
    },
  };
}

function createChartView(stage: Stage, options: SkyViewOptions, showsWay: boolean): ChartView {
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.5, 500);
  const look: StageLook = { ...LOOK };
  const backdrop = new Backdrop();
  scene.add(backdrop.object);
  const uniforms: SkyUniforms = {
    time: { value: 0 }, pixel: { value: 1 / 30 }, far: { value: 0 }, dim: { value: 1 }, dots: { value: 1 }, reveal: { value: 100 },
  };
  const burst = new Burst(uniforms);
  const wave = createWave(uniforms);
  const sight = createSight(uniforms);
  scene.add(burst.points, wave.mesh, sight.mesh);

  let state: ChartState = { map: { stars: [], paths: [] }, lit: {} };
  let graph: SkyGraph<ChartStar> = createGraph(state.map);
  let shown = new Map<StarId, ShownStar>();
  let world: ReturnType<typeof buildWorld> | undefined;
  let navigator = new Navigator(12);
  let settled = false;
  let moment: Moment | undefined;
  let insets = { top: 0, bottom: 0 };
  let size = { width: 390, height: 800 };
  let revealGoal = 100;
  let release: (() => void) | undefined;
  /** Stars that a moment shows as lit, or lines it is still drawing, until the next `set`. */
  const early = new Map<StarId, PointColor>();
  const lines = new Map<number, number>();
  let way: ReturnType<typeof createWay> | undefined;
  const listeners = new Set<(star: StarId | undefined) => void>();
  const spot = new Vector3();

  function buildWorld(map: ChartMap) {
    // The ring goes around the regions. What a boss leaves behind breaks out of it.
    let radius = 0;
    let extent = 0;
    for (const star of map.stars) {
      const away = Math.hypot(star.x, star.y);
      if (star.kind === 'heart' || !star.fromBoss) radius = Math.max(radius, away);
      extent = Math.max(extent, away);
    }
    radius += 0.45;
    extent = Math.max(extent + 0.4, radius + MARGIN * bandScale(radius));
    const counts = new Map(REGION_IDS.map((region) => [region, map.stars.filter((star) => star.kind !== 'heart' && star.region === region).length]));
    const chart = new Chart(radius, uniforms);
    const stars = new StarField(map, uniforms);
    const paths = new PathField(map, graph, uniforms);
    const dust = createDust(extent, uniforms);
    const objects = [chart.group, paths.mesh, stars.mesh, dust];
    scene.add(...objects);
    return {
      radius, extent, counts, chart, stars, paths,
      dispose() {
        scene.remove(...objects);
        chart.dispose();
        stars.dispose();
        paths.dispose();
        dust.geometry.dispose();
        dust.material.dispose();
      },
    };
  }

  async function letterNames(chart: Chart) {
    if (!options.names) return;
    // Without the font the names still appear, in a letter that looks like it.
    await document.fonts.load(`600 40px ${TITLE_FONT}`).catch(() => undefined);
    if (world?.chart === chart) chart.setNames(options.names, TITLE_FONT);
  }

  function rebuild(map: ChartMap) {
    const before = shown;
    graph = createGraph(map);
    world?.dispose();
    world = buildWorld(map);
    void letterNames(world.chart);
    shown = new Map(map.stars.map((star) => {
      const now = before.get(star.id)?.now ?? { lit: 0, choosable: 0, attention: 1, flare: 0, present: before.size ? 0 : 1 };
      return [star.id, { star, away: Math.hypot(star.x, star.y), now, goal: { ...now } }];
    }));
    const { x, y, scale } = navigator;
    navigator = new Navigator(world.extent);
    navigator.resize(size.width, size.height);
    navigator.setInsets(insets);
    if (settled) Object.assign(navigator, { x, y, scale });
    else {
      focus('heart');
      navigator.jump();
      settled = true;
    }
    backdrop.auras.length = 0;
    for (const region of REGION_IDS) {
      backdrop.auras.push({ x: 0, y: 0, radius: 1, color: regionColor(region), strength: 0 });
    }
  }

  /** Works out what every star should look like. */
  function aim() {
    const lit = new Set([...Object.keys(state.lit), ...early.keys()]);
    const heart = !state.asleep || early.has(HEART);
    const choosable = heart ? graph.choosable(lit) : new Set<StarId>();
    for (const [id, { star, goal }] of shown) {
      goal.lit = star.kind === 'heart' ? (heart ? 1 : 0) : lit.has(id) ? 1 : 0;
      goal.choosable = choosable.has(id) ? 1 : 0;
      goal.attention = !state.matching ? 1 : state.matching.has(id) ? 2 : 0.24;
      goal.flare = 0;
      goal.present = 1;
      const point = early.get(id) ?? state.lit[id];
      world?.stars.setPoint(star, point);
    }
    revealGoal = heart ? 100 : 0;
    drawWay(lit);
  }

  /** The shortest way to a chosen star that is out of reach. */
  function drawWay(lit: ReadonlySet<StarId>) {
    if (way) {
      scene.remove(way.mesh);
      way.dispose();
      way = undefined;
    }
    const target = state.selected;
    if (!showsWay || !target || state.asleep || lit.has(target)) return;
    const steps = graph.route(lit, target);
    if (steps.length < 2) return;
    const whole = graph.litPath(new Set([...lit, ...steps]), target);
    const points = whole.slice(-steps.length - 1).map((id): Point => {
      const { x, y } = shown.get(id)!.star;
      return [x, y];
    });
    for (const id of steps) {
      const { goal } = shown.get(id)!;
      goal.choosable = 1;
      goal.attention = Math.max(1, goal.attention);
    }
    way = createWay(points);
    scene.add(way.mesh);
  }

  function createWay(points: readonly Point[]) {
    const material = lineMaterial(uniforms, '.75+1.9*pow(.5+.5*sin(along*7.-time*4.),4.)');
    const mesh = new Mesh(lineGeometry([{ points, color: new Color(GOLD), width: 0.085 }], 0.02), material);
    mesh.renderOrder = 3;
    mesh.frustumCulled = false;
    return {
      mesh,
      dispose() {
        mesh.geometry.dispose();
        material.dispose();
      },
    };
  }

  function set(next: ChartState) {
    const mapChanged = next.map !== state.map;
    const selectedChanged = next.selected !== state.selected;
    const first = !world;
    state = next;
    early.clear();
    if (mapChanged || !world) rebuild(next.map);
    aim();
    if (first) {
      uniforms.reveal.value = revealGoal;
      for (const { now, goal } of shown.values()) Object.assign(now, goal);
    }
    const chosen = next.selected ? shown.get(next.selected)?.star : undefined;
    if (chosen) sight.place([chosen.x, chosen.y], { heart: 0.55, big: 0.72, ability: 0.78, duo: 0.52, twist: 0.33, small: 0.27 }[chosen.kind]);
    if (selectedChanged) keepInView();
    show(0, true);
  }

  /** Slides the chosen star out from behind a panel or the edge. */
  function keepInView() {
    const star = state.selected && shown.get(state.selected)?.star;
    if (!star || moment) return;
    const { x, y } = navigator.toSky(0, 0);
    const [px, py] = [(star.x - x) * navigator.scale, (y - star.y) * navigator.scale];
    const edge = 44;
    if (px < edge || px > size.width - edge || py < insets.top + edge || py > size.height - insets.bottom - edge) {
      navigator.flyTo({ x: star.x, y: star.y });
    }
  }

  /** Moves every star and path towards its goal. */
  function show(delta: number, force = false) {
    if (!world) return;
    const { stars, paths, chart, counts } = world;
    const ease = 1 - Math.exp(-delta * 6);
    const fade = 1 - Math.exp(-delta * 2.2);
    let changed = force;
    const reveal = uniforms.reveal.value;
    for (const [id, { star, away, now, goal }] of shown) {
      const present = star.kind === 'heart' ? 1 : Math.min(goal.present, smooth(away, away + 1.5, reveal));
      let moved = force;
      for (const key of ['lit', 'choosable', 'attention', 'present', 'flare'] as const) {
        const target = key === 'present' ? present : goal[key];
        if (now[key] === target) continue;
        const step = (target - now[key]) * (key === 'flare' ? fade : ease);
        now[key] = Math.abs(target - now[key]) < 0.002 ? target : now[key] + step;
        moved = true;
      }
      if (moved) stars.setLook(id, now);
      changed ||= moved;
    }
    if (!changed) return;
    paths.ends.forEach(([from, to], i) => {
      const [a, b] = [shown.get(from)!.now, shown.get(to)!.now];
      paths.setLook(i, {
        lit: Math.min(a.lit, b.lit),
        open: Math.max(a.lit * b.choosable, b.lit * a.choosable),
        attention: Math.min(1, (a.attention + b.attention) / 2),
        drawn: lines.get(i) ?? Math.min(a.present, b.present),
      });
    });
    REGION_IDS.forEach((region, i) => {
      let sum = 0;
      for (const { star, now } of shown.values()) if (star.kind !== 'heart' && star.region === region) sum += now.lit;
      const share = Math.min(1, Math.sqrt(sum / Math.max(1, counts.get(region)! * FULL_REGION)));
      chart.setShare(region, share, smooth(6, 14, reveal));
      backdrop.auras[i]!.strength = (0.006 + 0.034 * share) * smooth(1, 8, reveal);
    });
  }

  function placeCamera(time: number) {
    const { x, y } = navigator.look;
    const distance = size.height / (2 * HALF * navigator.scale);
    const sway = stage.calm ? 0 : Math.sin(time * 0.15) * 0.035;
    camera.position.set(x + Math.sin(sway) * distance, y + Math.sin(sway * 0.7) * distance * 0.4, Math.cos(sway) * distance);
    camera.lookAt(x, y, 0);
    camera.updateMatrixWorld();
    uniforms.pixel.value = 1 / navigator.scale;
    uniforms.far.value = shown.size < CROWDED ? 0 : 1 - smooth(FAR[0], FAR[1], navigator.scale);
    backdrop.turn.set(-x * 0.006, y * 0.006);
    const half = size.height / 2;
    REGION_IDS.forEach((region, i) => {
      const aura = backdrop.auras[i] as Aura | undefined;
      if (!aura || !world) return;
      const angle = regionAngle(region);
      const away = world.radius * 0.6;
      aura.x = ((Math.cos(angle) * away - x) * navigator.scale) / half;
      aura.y = ((Math.sin(angle) * away - y) * navigator.scale) / half;
      aura.radius = (world.radius * 0.5 * navigator.scale) / half;
    });
  }

  const stageScene: StageScene = {
    scene, camera, look,
    update(time, delta) {
      navigator.update(delta);
      uniforms.time.value += delta * (stage.calm ? 0.3 : 1);
      const { reveal } = uniforms;
      if (reveal.value < revealGoal) reveal.value = Math.min(revealGoal, reveal.value + delta * (1.5 + reveal.value * 1.1));
      else reveal.value = revealGoal;
      if (moment) {
        const now = moment;
        now.time += delta;
        now.frame(Math.min(now.time, now.length));
        if (now.time >= now.length && moment === now) endMoment();
      }
      show(delta);
      world?.chart.update(uniforms.time.value);
      sight.update(state.selected !== undefined && !moment, 1 - Math.exp(-delta * 9));
      placeCamera(time);
      backdrop.dim = uniforms.dim.value * 0.8 + 0.2;
    },
    prepare(renderer: WebGLRenderer) {
      uniforms.dots.value = renderer.getPixelRatio();
      backdrop.prepare(renderer, camera, uniforms.time.value);
    },
    resize(width, height) {
      size = { width, height };
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      navigator.resize(width, height);
      keepInView();
    },
    setActive(active) {
      release?.();
      release = active ? listenToGestures(stage.canvas, gestures) : undefined;
      if (!active) endMoment();
    },
  };

  const position = (star: ChartStar) => {
    spot.set(star.x, star.y, 0).project(camera);
    return { x: ((spot.x + 1) / 2) * size.width, y: ((1 - spot.y) / 2) * size.height };
  };

  function* targets(): Generator<Target> {
    const far = uniforms.far.value > 0.5;
    for (const [id, { star, now }] of shown) {
      if (now.present < 0.5) continue;
      if (far && isFine(star) && now.attention <= 1.5) continue;
      yield { id, ...position(star), important: !isFine(star) };
    }
  }

  let tapEndsMoment = false;
  const gestures = {
    start() {
      tapEndsMoment = moment !== undefined;
    },
    tap(x: number, y: number) {
      if (tapEndsMoment) {
        endMoment();
        return;
      }
      const picked = pick(targets(), x, y, navigator.scale < CLOSEST * 0.98);
      const there = navigator.toSky(x, y);
      if (picked.kind === 'closer') {
        navigator.flyTo({ ...there, scale: Math.max(READING, navigator.scale * 1.7) });
        return;
      }
      // Far away a tap between the big stars means: show me this part.
      if (picked.kind === 'nothing' && uniforms.far.value > 0.5) navigator.flyTo({ ...there, scale: 46 });
      const star = picked.kind === 'star' ? picked.id : undefined;
      for (const listener of listeners) listener(star);
    },
    pan(dx: number, dy: number) {
      if (!moment) navigator.pan(dx, dy);
    },
    fling(vx: number, vy: number) {
      if (!moment && !stage.calm) navigator.fling(vx, vy);
    },
    zoom(factor: number, x: number, y: number) {
      if (!moment) navigator.zoom(factor, x, y);
    },
  };

  function focus(target: StarId | RegionId | 'heart' | 'all') {
    const { radius } = world ?? { radius: 9 };
    const wide = (units: number) => Math.min(size.width, size.height - insets.top - insets.bottom) / units;
    const star = shown.get(target)?.star;
    if (target === 'all') navigator.flyTo({ x: 0, y: 0, scale: navigator.least });
    else if (target === 'heart') navigator.flyTo({ x: 0, y: 0, scale: Math.max(FAR[1] + 1, wide(12.5)) });
    else if (star) navigator.flyTo({ x: star.x, y: star.y, scale: Math.max(READING, navigator.scale) });
    else if ((REGION_IDS as readonly string[]).includes(target)) {
      const angle = regionAngle(target as RegionId);
      const away = radius * 0.6;
      navigator.flyTo({ x: Math.cos(angle) * away, y: Math.sin(angle) * away, scale: Math.max(FAR[1] + 1, wide(9)) });
    }
  }

  function endMoment() {
    const ending = moment;
    if (!ending) return;
    moment = undefined;
    ending.end();
    uniforms.dim.value = 1;
    look.exposure = LOOK.exposure;
    burst.set(0, 0);
    wave.set(-1);
    show(0, true);
    ending.done();
  }

  /** Runs one moment at a time; a new one ends the last. */
  function play(length: number, frame: (time: number) => void, end: () => void): Promise<void> {
    endMoment();
    return new Promise((done) => {
      moment = { time: 0, length, frame, end, done };
    });
  }

  function playLighting(id: StarId, color: PointColor): Promise<void> {
    const target = shown.get(id);
    if (!target || !world) return Promise.resolve();
    const { star, now } = target;
    const point: Point = [star.x, star.y];
    const own = colorOf(star);
    const special = !isFine(star);
    const back = { x: navigator.x, y: navigator.y, scale: navigator.scale };
    const heart = star.kind === 'heart';
    const scale = heart ? 74 : special ? 70 : 82;

    // Until the flash the star is as it was, also when the caller already counts it as lit.
    if (now.lit > 0) now.lit = 0;
    target.goal.lit = 0;
    const lit = new Set(Object.keys(state.lit));
    lit.delete(id);
    const path = graph.litPath(lit, id).map((step) => shown.get(step)!.star);
    let route: ReturnType<typeof createRoute> | undefined;
    if (path.length > 1 && !stage.calm) {
      route = createRoute(path.map(({ x, y }): Point => [x, y]), own);
      scene.add(route.mesh);
    }

    const calm = stage.calm;
    const flash = calm ? 0.5 : heart ? 1.9 : special ? 2.7 : 2.2;
    const length = flash + (calm ? 1 : special ? 2.9 : 2.3);
    let burning = false;
    const ignite = () => {
      if (burning) return;
      burning = true;
      early.set(id, color);
      aim();
      now.lit = 1;
      now.flare = calm ? 0.4 : 1.1;
    };
    burst.place(point, own, special ? 1.25 : 0.85);
    wave.place(point, heart ? new Color(GOLD) : own, heart ? 9 : special ? 5.2 : 3.2);
    navigator.flyTo({ x: star.x, y: star.y, scale });

    return play(length, (time) => {
      const after = time - flash;
      if (after >= 0) ignite();
      else target.goal.lit = 0;
      const dark = smooth(0, 1, time) * (1 - smooth(0, 1.2, after));
      uniforms.dim.value = 1 - (calm ? 0.35 : 0.84) * dark;
      if (calm) return;
      route?.set(time / flash, after);
      if (after < 0) now.flare = 0.55 * smooth(flash * 0.5, flash, time) ** 2;
      burst.set(Math.min(1, Math.max(0, (time - flash * 0.18) / (flash * 0.82))), after);
      wave.set(after);
      look.exposure = LOOK.exposure * (after < 0 ? 1 : 1 + 0.55 * Math.exp(-after * 4));
      if (after > (special ? 1.5 : 1.1)) {
        // Back to where you were, but near enough to see it burn.
        navigator.flyTo(heart ? { x: 0, y: 0, scale: Math.max(FAR[1] + 1, size.width / 12.5) } : { x: star.x, y: star.y, scale: Math.min(58, Math.max(back.scale, 40)) });
      }
    }, () => {
      ignite();
      if (route) {
        scene.remove(route.mesh);
        route.dispose();
      }
    });
  }

  /** The light that runs from the Heart to a star that is about to burn. */
  function createRoute(points: readonly Point[], color: Color) {
    const head = { value: 0 };
    const power = { value: 0 };
    const length = points.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i]![0], y - points[i]![1]), 0);
    const material = lineMaterial(
      { ...uniforms, dim: { value: 1 }, head, power },
      'power*step(along,head)*(.42+3.*exp(-pow((head-along)*1.5,2.)))',
    );
    const mesh = new Mesh(lineGeometry([{ points, color: color.clone().lerp(new Color('#fff'), 0.25), width: 0.1 }], 0.04), material);
    mesh.renderOrder = 3;
    mesh.frustumCulled = false;
    return {
      mesh,
      set(share: number, after: number) {
        head.value = length * smooth(0.12, 0.96, share) + 0.02;
        power.value = after < 0 ? 1 : Math.exp(-after * 2.2);
      },
      dispose() {
        mesh.geometry.dispose();
        material.dispose();
      },
    };
  }

  function playNewStars(boss: ChallengeId): Promise<void> {
    const own = [...shown.values()].filter(({ star }) => star.kind !== 'heart' && star.fromBoss === boss);
    if (!own.length || !world) return Promise.resolve();
    const { paths } = world;
    const calm = stage.calm;
    const middle: Point = [
      own.reduce((sum, { star }) => sum + star.x, 0) / own.length,
      own.reduce((sum, { star }) => sum + star.y, 0) / own.length,
    ];
    const ids = new Map(own.map(({ star }, i) => [star.id, i]));
    const color = colorOf(own[0]!.star);
    const drawing = paths.ends.flatMap(([a, b], i) => (ids.has(a) || ids.has(b) ? [{ i, last: Math.max(ids.get(a) ?? 0, ids.get(b) ?? 0) }] : []));
    const fall = calm ? 0.6 : 4.4;
    const length = fall + (calm ? 1.2 : 2.6);
    const arrives = (i: number) => (calm ? 0.3 : fall * ((i / Math.max(1, own.length - 1)) * 0.38 + 0.5) + 0.3);
    const rain = calm ? undefined : createRain(uniforms, own.map(({ star }): Point => [star.x, star.y]), [middle[0], middle[1] + 3.6], color);
    if (rain) scene.add(rain.points);
    const landed = new Set<number>();
    const land = (i: number) => {
      if (landed.has(i)) return;
      landed.add(i);
      const { now, goal } = own[i]!;
      goal.present = 1;
      now.present = 1;
      now.flare = calm ? 0.3 : 1.3;
    };
    for (const { now, goal } of own) now.present = goal.present = 0;
    for (const { i } of drawing) lines.set(i, 0);
    show(0, true);
    wave.place(middle, color, 6);
    navigator.flyTo({ x: middle[0], y: middle[1] + 0.5, scale: Math.min(76, size.width / 5) });

    return play(length, (time) => {
      rain?.set(time / fall);
      own.forEach((_, i) => {
        if (time >= arrives(i)) land(i);
      });
      for (const { i, last } of drawing) lines.set(i, smooth(0.15, 0.9, time - arrives(last)));
      uniforms.dim.value = 1 - 0.55 * smooth(0, 0.8, time) * (1 - smooth(fall, fall + 1.4, time));
      if (!calm) {
        wave.set(time - fall);
        look.exposure = LOOK.exposure * (time < fall ? 1 : 1 + 0.35 * Math.exp(-(time - fall) * 3));
      }
      show(0, true);
    }, () => {
      own.forEach((_, i) => land(i));
      lines.clear();
      if (rain) {
        scene.remove(rain.points);
        rain.dispose();
      }
    });
  }

  return {
    scene: stageScene,
    set,
    focus,
    playLighting,
    playNewStars,
    setInsets(next) {
      insets = { ...next };
      navigator.setInsets(insets);
      keepInView();
    },
    onSelect(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    screenPosition(id) {
      const star = shown.get(id)?.star;
      if (!star) return undefined;
      const { x, y } = position(star);
      return x < 0 || y < 0 || x > size.width || y > size.height ? undefined : { x, y };
    },
    dispose() {
      endMoment();
      release?.();
      way?.dispose();
      world?.dispose();
      world = undefined;
      backdrop.dispose();
      burst.dispose();
      for (const { mesh } of [wave, sight]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
