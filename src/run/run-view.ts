import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, PerspectiveCamera,
  Scene, Vector3,
} from 'three';
import { createBossFigure, loadBossModel, type BossFigure } from '../bosses/index.ts';
import type { Force, PartId } from '../contracts/index.ts';
import type { RunShow, RunSpeed, RunView, Stage, StageLook, StageScene } from '../contracts/view.ts';
import { GOLD } from '../sky/palette.ts';
import { Backdrop, type Aura } from '../sky/stage/index.ts';
import { forceColor, partColor, WARM } from './colors.ts';
import { Marks } from './marks.ts';
import { ProfileMesh, profileShape, type ProfileShape } from './profile.ts';
import { Sparks } from './sparks.ts';
import { tellStory, type Beat, type Story } from './story.ts';
import { Walker } from './walker.ts';

const FOV = 34;
const HALF = Math.tan((FOV * Math.PI) / 360);
/** Distance from the camera to the plane that is measured in CSS pixels. */
const PLANE = 10;
const LOOK: StageLook = { glow: [0.55, 0.42], threshold: 0.55, exposure: 1.2, vignette: 0.42 };
/** Seconds. */
const ARRIVAL = 1.9;
const WON = 7;
const LOST = 3;
/** How much closer than "all in view" the profile comes while you walk. */
const ZOOM = 1.75;
const WALKER = 54;
const RED = new Color('#ff4a3a');
const WHITE = new Color('#fff3df');

const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));
const smooth = (from: number, to: number, value: number): number => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
/** Moves towards a goal, equally fast at every frame rate. */
const follow = (now: number, goal: number, speed: number, delta: number): number => goal + (now - goal) * Math.exp(-speed * delta);

interface Member {
  id: PartId;
  color: Color;
  flash: number;
  fresh: number;
  shownFresh: number;
  /** As `Marks.part` wants it. */
  state: number;
  x: number;
  y: number;
}
interface Ripple { x: number; y: number; start: number; length: number; reach: number; color: Color; light: number }
interface Popup { sign: Force; color: Color; start: number }

/** One attempt on its way. Times are on the clock of the story, in seconds. */
interface Run {
  show: RunShow;
  story: Story;
  shape: ProfileShape;
  profile: ProfileMesh;
  boss: BossFigure | undefined;
  /** Before 0 the boss arrives, after `story.end` comes the ending. */
  clock: number;
  next: number;
  tick: number;
  phase: number;
  force: Force;
  reserve: number;
  crew: Member[];
  ended: boolean;
  /** Bursts of the ending that already happened. */
  salvos: number;
  done(): void;
}

const STATE: Readonly<Record<string, number>> = { working: 0, idle: 1, exhausted: 2, ordered: 3, out: 4 };

export function createRunView(stage: Stage): RunView {
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 2, 160);
  scene.add(camera);
  const backdrop = new Backdrop({ stars: 5000 });
  const aura: Aura = { x: 0, y: 0.3, radius: 0.8, color: new Color(GOLD), strength: 0.05 };
  const ground: Aura = { x: 0, y: -0.6, radius: 0.7, color: new Color(GOLD), strength: 0.04 };
  backdrop.auras.push(aura, ground);
  const circles = createCircles();
  const plane = new Group();
  const marks = new Marks();
  const front = new Marks();
  const sparks = new Sparks();
  const walker = new Walker();
  marks.mesh.renderOrder = 21;
  walker.mesh.renderOrder = 22;
  front.mesh.renderOrder = 23;
  sparks.points.renderOrder = 24;
  plane.add(marks.mesh, walker.mesh, front.mesh, sparks.points);
  camera.add(plane);
  scene.add(backdrop.object, circles);

  const look: StageLook = { ...LOOK };
  const listeners = new Set<(tick: number) => void>();
  let size = { width: 390, height: 800 };
  let insets = { top: 72, bottom: 72 };
  let speed: RunSpeed = 1;
  let run: Run | undefined;
  /** Counts the calls of `play`, so that a slow model never lands in a newer attempt. */
  let round = 0;
  /** The finale was asked for while the boss was still loading. */
  let hurry = false;
  let loading: RunShow | undefined;
  let kept: { name: string; figure: BossFigure } | undefined;
  let dots = 1;

  let ripples: Ripple[] = [];
  let popups: Popup[] = [];
  const feel = { zoom: 1, rage: 0, lunge: 0, shake: 0, hurt: 0, reserve: 1, shield: 0, lean: 0, turn: 0, flare: 0, walkerX: 0, crewX: 0, crewY: 0 };
  const bossAt = { x: 195, y: 500, scale: 30, floor: 280 };
  const you = { x: 40, y: 200 };
  const spot = new Vector3();
  let calmTime = 0;

  /** Everything that depends on the size of the screen. */
  function layout(): void {
    const { width, height } = size;
    plane.scale.setScalar((2 * PLANE * HALF) / height);
    plane.position.set((-width / 2) * plane.scale.x, (-height / 2) * plane.scale.x, -PLANE);
    const [halfWidth, tall] = run?.boss?.look.frame ?? [5.6, 13];
    const { hills, base } = profileBox();
    const roof = height - insets.top - 8;
    // The bottom of a boss dissolves, so it may sink behind the hills.
    const floor = base + hills * 0.9;
    const scale = Math.min(width / (2 * halfWidth), (roof - floor) / (tall - 0.8));
    const room = roof - floor - scale * (tall - 0.8);
    const foot = floor + room * 0.45 - 0.8 * scale;
    Object.assign(bossAt, { x: width / 2, y: foot + tall * 0.55 * scale, scale, floor: foot });
    const distance = height / (2 * HALF * scale);
    const middle = (height / 2 - foot) / scale;
    camera.userData = { distance, middle };
    camera.near = distance * 0.1 < PLANE ? distance * 0.1 : PLANE * 0.8;
    camera.far = distance + 60;
    camera.updateProjectionMatrix();
    circles.position.set(0, tall * 0.5, -10);
    aura.y = (bossAt.y - height / 2) / (height / 2);
    aura.radius = Math.max(0.5, (6.5 * scale) / (height / 2));
    ground.y = (base + hills - height / 2) / (height / 2);
  }
  function profileBox(): { hills: number; base: number } {
    return { hills: clamp(size.height * 0.17, 84, 170), base: insets.bottom + 8 };
  }

  /** A place on the boss, in CSS pixels from the bottom left. */
  function project(target: Vector3): [number, number] {
    target.project(camera);
    return [((target.x + 1) / 2) * size.width, ((target.y + 1) / 2) * size.height];
  }
  function strikeOrigin(turn: number): [number, number] {
    if (!run?.boss) return [bossAt.x, bossAt.y];
    run.boss.group.updateMatrixWorld();
    return project(run.boss.group.localToWorld(run.boss.strikePoint(turn, spot)));
  }
  const heart = (): [number, number] => [you.x + 2, you.y + WALKER * 0.62];
  const few = (count: number): number => Math.max(1, Math.round(count * (0.4 + 0.6 * stage.quality) * (speed === 4 ? 0.6 : 1)));
  const now = (): number => run?.clock ?? 0;
  const ripple = (at: readonly [number, number], reach: number, length: number, color: Color, light = 1): void => {
    ripples.push({ x: at[0], y: at[1], start: now(), length, reach, color, light });
  };

  function react(beat: Beat, current: Run): void {
    const { story, boss } = current;
    switch (beat.type) {
      case 'tick':
        current.tick = beat.tick;
        for (const listener of listeners) listener(beat.tick);
        break;
      case 'phase': {
        const first = current.phase < 0;
        current.phase = beat.phase;
        current.force = beat.force;
        boss?.setActivePart(beat.phase);
        feel.turn++;
        feel.rage = Math.max(feel.rage, first ? 0.5 : 0.9);
        feel.lunge = Math.max(feel.lunge, 0.7);
        ripple([bossAt.x, bossAt.y], bossAt.scale * 8, 1.3, forceColor(beat.force), 0.8);
        sparks.burst([bossAt.x, bossAt.y], few(26), bossAt.scale * 5, now(), 1.4, forceColor(beat.force), 9);
        popups.push({ sign: beat.force, color: forceColor(beat.force), start: now() });
        break;
      }
      case 'part': {
        const member = current.crew.find((one) => one.id === beat.part);
        if (!member) break;
        member.state = STATE[beat.state] ?? 1;
        member.fresh = 1 - beat.fatigue;
        if (beat.state !== 'working') break;
        member.flash = Math.max(member.flash, 0.35 + 0.65 * beat.power);
        const count = few(1 + 4 * beat.power);
        for (let i = 0; i < count; i++) {
          const [x, y] = heart();
          sparks.fly({
            from: [member.x + sparks.random(-7, 7), member.y + sparks.random(-7, 7)], to: [x + sparks.random(-4, 4), y + sparks.random(-8, 8)],
            start: now() + i * 0.03, length: story.tickLength * 0.34, color: member.color, size: 7 + 6 * beat.power, light: 0.9, bow: sparks.random(-9, 9),
          });
        }
        break;
      }
      case 'link': {
        const [from, to] = [beat.from, beat.to].map((id) => current.crew.find((one) => one.id === id));
        if (!from || !to) break;
        sparks.comet({
          from: [from.x, from.y + 6], to: [to.x, to.y + 6], start: now(), length: story.tickLength * 0.13, color: from.color, size: 17, light: 1.5, bow: 11,
        }, 6);
        break;
      }
      case 'strike': {
        const color = forceColor(beat.force);
        const from = strikeOrigin(current.tick);
        feel.lunge = Math.max(feel.lunge, 0.25 + 0.35 * beat.weight);
        sparks.comet({ from, to: heart(), start: now(), length: beat.flight, color, size: 15 + 13 * beat.weight, light: 1.6, bow: current.tick % 2 ? 26 : -26 }, 9);
        break;
      }
      case 'hit':
        land(beat, current);
        break;
      case 'rule': {
        const member = current.crew.find((one) => one.id === beat.part);
        const at: [number, number] = member ? [member.x, member.y] : heart();
        if (member) member.flash = 1.3;
        ripple(at, 34, 0.6, WARM, 1);
        sparks.burst(at, few(9), 42, now(), 0.8, WARM, 8, 1.2);
        break;
      }
      case 'order':
        ripple(heart(), 62, 0.7, WHITE, 0.3);
        break;
      case 'trait':
        // A rule that is there from the start is no news. One that begins or ends on the way is worth a look up.
        if (!beat.turning) { feel.rage = Math.max(feel.rage, 0.35); break; }
        feel.rage = 1.6;
        feel.lunge = 1;
        feel.shake = Math.max(feel.shake, 0.6);
        ripple([bossAt.x, bossAt.y], bossAt.scale * 10, 1.6, beat.starts ? RED : WHITE, 1.1);
        sparks.burst([bossAt.x, bossAt.y], few(50), bossAt.scale * 7, now(), 1.8, beat.starts ? RED : WARM, 10);
        break;
    }
  }

  function land(beat: Extract<Beat, { type: 'hit' }>, current: Run): void {
    const at = heart();
    const color = forceColor(beat.force);
    current.reserve = beat.reserve;
    if (beat.outcome === 'covered') {
      // You had enough: the blow goes back where it came from.
      feel.shield = Math.max(feel.shield, 0.6);
      const to = strikeOrigin(current.tick);
      sparks.comet({ from: at, to, start: now(), length: current.story.tickLength * 0.5, color: WARM, size: 11, light: 0.9, bow: current.tick % 2 ? 22 : -22 }, 5);
      sparks.burst(at, few(4), 26, now(), 0.45, color, 7);
      return;
    }
    if (beat.outcome === 'forgiven') {
      feel.shield = 1.6;
      ripple(at, 46, 0.55, WHITE, 1.2);
      return;
    }
    const pain = clamp(0.35 + beat.lost * 9);
    feel.hurt = Math.max(feel.hurt, pain);
    feel.shake = Math.max(feel.shake, pain * 0.7);
    feel.lean = -pain;
    feel.rage = Math.max(feel.rage, 0.3 + 0.5 * pain);
    current.profile.scar(current.tick, 0.45 + 0.55 * pain);
    popups.push({ sign: beat.force, color: RED, start: now() });
    sparks.burst(at, few(7), 40, now(), 0.6, color, 9);
    drain(few(5 + 22 * pain), 0.9);
  }

  /** Light that leaves you and goes to the boss. */
  function drain(count: number, length: number): void {
    const [x, y] = heart();
    const to: [number, number] = [bossAt.x, bossAt.y + bossAt.scale * 1.5];
    for (let i = 0; i < count; i++) {
      sparks.fly({
        from: [x + sparks.random(-9, 9), y + sparks.random(-22, 20)], to: [to[0] + sparks.random(-34, 34), to[1] + sparks.random(-34, 34)],
        start: now() + sparks.random(0, 0.35), length: length * sparks.random(0.8, 1.3), color: WARM, size: sparks.random(6, 13), light: 1, bow: sparks.random(-40, 40),
      });
    }
  }

  function begin(current: Run): void {
    ripples = [];
    popups = [];
    sparks.clear();
    Object.assign(feel, { zoom: 1, rage: 0, lunge: 0, shake: 0, hurt: 0, reserve: 1, shield: 0, lean: 0, flare: 0, walkerX: 0, crewX: 0, crewY: 0 });
    current.boss?.setActivePart(undefined);
    current.boss?.setFocus(0);
    layout();
  }

  /** What only happens after the last tick. */
  function ending(current: Run, since: number): void {
    const { won } = current.show.log.result;
    if (!current.ended) {
      current.ended = true;
      current.boss?.setActivePart(won ? undefined : current.phase);
      if (!won) {
        current.reserve = 0;
        drain(few(46), 1.1);
        ripple(heart(), 90, 1.2, RED, 0.7);
        feel.shake = 0.8;
      } else {
        // All you have left goes up in one blow.
        for (const member of current.crew) member.flash = 1.4;
        for (const member of current.crew) {
          sparks.comet({ from: [member.x, member.y], to: heart(), start: now(), length: 0.55, color: member.color, size: 20, light: 1.6, bow: 20 }, 8);
        }
        sparks.comet({ from: heart(), to: [bossAt.x, bossAt.y], start: now() + 0.6, length: 0.5, color: WHITE, size: 44, light: 2.2 }, 16);
      }
    }
    if (!won) return;
    if (current.salvos === 0 && since > 1.1) {
      current.salvos = 1;
      feel.rage = 2;
      feel.shake = 1;
      feel.flare = 1;
      for (const [reach, length] of [[9, 1.1], [13, 1.9], [17, 2.8]] as const) ripple([bossAt.x, bossAt.y], bossAt.scale * reach, length, WARM, 1.3);
      sparks.burst([bossAt.x, bossAt.y], few(120), bossAt.scale * 9, now(), 2.4, WARM, 14, 1.3);
    }
    // He falls apart from below, and his stars rise to your sky.
    while (current.salvos > 0 && current.salvos < 46 && since > 1.3 + current.salvos * 0.085) {
      const share = current.salvos / 46;
      current.salvos++;
      for (let i = 0; i < few(5); i++) {
        const x = bossAt.x + sparks.random(-1, 1) * bossAt.scale * 4.6;
        const y = bossAt.floor + bossAt.scale * (1.5 + 10 * share + sparks.random(-1.5, 1.5));
        sparks.fly({
          from: [x, y], to: [x + (bossAt.x - x) * 0.5 + sparks.random(-60, 60), size.height + 40], start: now(),
          length: sparks.random(1.6, 3), color: sparks.random() < 0.6 ? WARM : forceColor(current.force), size: sparks.random(8, 20), light: 1.2, bow: sparks.random(-60, 60),
        });
      }
    }
  }

  function advance(current: Run, seconds: number): void {
    const { story } = current;
    const target = current.clock + seconds;
    for (let beat = story.beats[current.next]; beat && beat.at <= target; beat = story.beats[current.next]) {
      current.clock = beat.at;
      current.next++;
      react(beat, current);
    }
    current.clock = target;
    if (current.clock >= story.end) ending(current, current.clock - story.end);
    const length = current.show.log.result.won ? WON : LOST;
    if (current.clock >= story.end + length) current.done();
  }

  function update(time: number, delta: number): void {
    calmTime += delta * (stage.calm ? 0.35 : 1);
    circles.rotation.z = follow(circles.rotation.z, feel.turn * (Math.PI / 12), 1.6, delta);
    if (!run) { placeCamera(time); return; }
    const current = run;
    const { story, shape, show } = current;
    const won = show.log.result.won;
    const over = current.clock - story.end;
    // A win takes the time it needs, whatever the speed.
    const rate = over >= 0 && won ? 1 : speed;
    const step = delta * rate;
    advance(current, step);

    const clock = current.clock;
    const since = clock - story.end;
    const place = clamp(clock / story.tickLength, 0, show.log.ticks.length);
    const arrived = smooth(-ARRIVAL, -0.2, clock);

    // Feelings fade.
    feel.rage = follow(feel.rage, 0, 2.6, step);
    feel.lunge = follow(feel.lunge, 0, 3.4, step);
    feel.shake = follow(feel.shake, 0, 5, step);
    feel.hurt = follow(feel.hurt, 0, 3.6, step);
    feel.shield = follow(feel.shield, 0, 6, step);
    feel.lean = follow(feel.lean, 0, 5, step);
    feel.flare = follow(feel.flare, 0, 0.9, step);
    feel.reserve = follow(feel.reserve, current.reserve, 7, step);
    for (const member of current.crew) {
      member.flash = follow(member.flash, 0, 5.5, step);
      member.shownFresh = follow(member.shownFresh, member.fresh, 6, step);
    }

    // The boss.
    const { boss } = current;
    if (boss) {
      const breath = stage.calm ? 0.3 : 1;
      boss.update(calmTime);
      boss.setFocus(clock < 0 ? 0 : story.thawed[Math.min(current.tick, story.thawed.length - 1)] ?? 1);
      boss.setGone(won && since > 1.2 ? smooth(1.2, 5.4, since) : clock < 0 ? 1 - smooth(-ARRIVAL, -0.25, clock) : 0);
      boss.setRage(feel.rage + (!won && since > 0 ? 0.8 * smooth(0.4, 1, since) * (1 - smooth(1.6, 2.8, since)) : 0));
      const wind = Math.sin(current.tick * 2.4) > 0 ? 1 : -1;
      boss.group.rotation.set(0.07 * feel.lunge * breath, 0.10 * feel.lunge * wind * breath, 0);
      boss.group.position.z = 1.4 * feel.lunge * breath;
    }

    // The profile: first all of it, then closer by, at the end all of it again.
    const { hills, base } = profileBox();
    const closer = clock > 0.2 && since < 0.3 && shape.length > 20;
    feel.zoom = follow(feel.zoom, closer ? ZOOM : 1, 2.2, step);
    const margin = 34;
    const width = (size.width - 2 * margin) * feel.zoom;
    const along = place / shape.length;
    const free = Math.max(0, width - (size.width - 2 * margin));
    const left = margin - clamp(along * width - size.width * 0.42, 0, free);
    you.x = left + along * width;
    you.y = base + shape.height(place) * hills - 1;
    current.profile.place(left, base, width, hills, along, calmTime, arrived);
    current.profile.mesh.visible = true;

    const kneel = !won && since > 0 ? smooth(0.2, 1.1, since) : 0;
    const cheer = won && since > 0 ? smooth(0.5, 0.95, since) : 0;
    const pace = clock < 0 ? 0 : 1 - smooth(-0.1, 0.25, since);
    const slope = (shape.height(place + 0.4) - shape.height(place - 0.4)) * 0.6;
    const light = 0.10 + 0.90 * Math.pow(clamp(feel.reserve), 0.7);
    walker.update(you.x, you.y, WALKER, {
      stride: place * 0.9, pace, kneel, cheer, lean: clamp(slope + feel.lean * 0.9, -1, 1),
    }, (light + 0.5 * feel.shield + 0.8 * cheer) * arrived, clamp(feel.hurt), calmTime);

    drawMarks(current, left, base, width, hills, arrived, since);
    sparks.update(clock, dots);
    aura.color.lerp(forceColor(current.force), 1 - Math.exp(-1.5 * delta));
    aura.strength = (0.05 + 0.05 * feel.rage + 0.16 * feel.flare) * arrived;
    ground.color.copy(aura.color);
    ground.strength = 0.03;
    ground.x = (you.x - size.width / 2) / (size.height / 2);
    look.exposure = LOOK.exposure * (1 + 0.5 * feel.flare);
    placeCamera(time);
  }

  function placeCamera(time: number): void {
    const { distance, middle } = camera.userData as { distance: number; middle: number };
    const swing = Math.sin(time * 0.13) * (stage.calm ? 0.02 : 0.08);
    const shake = stage.calm ? 0 : feel.shake * 0.16;
    camera.position.set(
      Math.sin(swing) * distance + Math.sin(calmTime * 61) * shake, middle - 2.2 + Math.sin(calmTime * 47) * shake, Math.cos(swing) * distance,
    );
    camera.lookAt(0, middle, 0);
    camera.updateMatrixWorld();
    backdrop.turn.set(swing * 0.5, 0);
  }

  function drawMarks(current: Run, left: number, base: number, width: number, hills: number, arrived: number, since: number): void {
    const { shape, crew, show, clock } = current;
    const won = show.log.result.won;
    marks.clear(calmTime);
    front.clear(calmTime);

    // Without a boss the sign of what is asked hangs in the sky.
    if (!current.boss) {
      const beat = 1 + 0.10 * feel.lunge;
      const gone = won && since > 1.1 ? 1 - smooth(1.1, 2.4, since) : 1;
      const color = aura.color;
      marks.glow(bossAt.x, bossAt.y, 150 * beat, color, (0.10 + 0.12 * feel.rage) * arrived * gone);
      marks.ring(bossAt.x, bossAt.y, 98 * beat, 1.3, WARM, 0.55 * arrived * gone);
      marks.ring(bossAt.x, bossAt.y, 104 * beat, 1, WARM, 0.25 * arrived * gone);
      marks.sign(current.force, bossAt.x, bossAt.y, 142 * beat, color, 0.75 * arrived * gone, 0.7 + 0.9 * feel.rage);
    }
    for (const { x, y, start, length, reach, color, light } of ripples) {
      const t = (clock - start) / length;
      if (t >= 0 && t < 1) marks.ring(x, y, reach * (1 - (1 - t) ** 2.4) + 2, 3 + 5 * t, color, light * (1 - t) ** 1.5);
    }
    ripples = ripples.filter(({ start, length }) => clock < start + length);

    // What each phase asks most, inside the hills.
    for (let i = 0; i + 1 < shape.edges.length; i++) {
      const from = shape.edges[i]!, to = shape.edges[i + 1]!, middle = (from + to) / 2;
      const shares = shape.shares(middle);
      const force = (['strength', 'tempo', 'breath', 'focus'] as const)[shares.indexOf(Math.max(...shares))]!;
      const room = ((to - from) / shape.length) * width;
      const active = i === current.phase && since < 0;
      const x = left + (middle / shape.length) * width;
      const tall = shape.height(middle) * hills;
      const big = Math.min(26, room * 0.55, tall * 0.62);
      front.sign(force, x, base + tall * 0.46, big * (active ? 1.12 : 1), WHITE, (active ? 1 : i < current.phase ? 0.35 : 0.62) * arrived, active ? 1.1 : 0.8);
    }

    // Your Reserve is the arc, your four parts stand on it.
    const spread = crew.length > 1 ? Math.min(0.62, 2.0 / (crew.length - 1)) : 0;
    const reach = (spread * (crew.length - 1)) / 2 + 0.36;
    const radius = 57;
    const halo = radius + 24;
    const edge = radius + 20;
    feel.crewX = clamp(you.x, edge, size.width - edge);
    feel.crewY = feel.crewY === 0 ? you.y : follow(feel.crewY, you.y, 8, 1 / 60);
    const sunk = !won && since > 0 ? smooth(0.3, 1.6, since) : 0;
    // At the edges he walks out from under his parts, so they make room above him.
    const centerY = feel.crewY + WALKER * 0.52 + Math.min(30, Math.abs(you.x - feel.crewX) * 0.75);
    const shown = arrived * (1 - 0.65 * sunk);
    front.arc(feel.crewX, centerY, halo, feel.reserve, reach, feel.hurt > 0.15 ? RED : WARM, (0.85 + 0.6 * feel.shield + 0.8 * feel.hurt) * shown);
    crew.forEach((member, i) => {
      const angle = (i - (crew.length - 1) / 2) * spread;
      const work = 1 + 0.10 * Math.min(1, member.flash);
      const lift = radius * (1 + 0.10 * Math.min(1, member.flash));
      const fall = sunk * (14 + 6 * i);
      member.x = feel.crewX + Math.sin(angle) * lift;
      member.y = centerY + Math.cos(angle) * lift - fall;
      front.part(member.id, member.x, member.y, 16.5 * work, member.color, shown, Math.min(1.2, member.flash), member.shownFresh, member.state);
    });

    // The stars you gathered walk along; more of them as your sky grows.
    const count = Math.min(34, Math.round(Math.sqrt(Math.max(0, show.starCount)) * 2.2));
    for (let i = 0; i < count; i++) {
      const own = (i * 0.618034) % 1, high = (i * 0.7548777) % 1;
      const drift = calmTime * (0.25 + 0.3 * own) + own * 6.283;
      const x = you.x - 5 - 15 * own + Math.sin(drift) * (7 + 9 * high);
      const y = you.y + WALKER * (0.08 + 0.95 * high) + Math.cos(drift * 1.3) * 5 - sunk * WALKER * 0.4 * high;
      const color = crew[i % Math.max(1, crew.length)]?.color ?? WARM;
      marks.star(x, y, 5 + 5 * own * high, i % 3 ? WARM : color, (0.35 + 0.35 * Math.sin(calmTime * (1 + own) + i)) * shown * (0.35 + 0.65 * feel.reserve));
    }

    // What is asked, or missing, rises above you.
    for (const { sign, color, start } of popups) {
      const t = (clock - start) / 1.1;
      if (t < 0 || t > 1) continue;
      const missing = color === RED;
      const x = missing ? feel.crewX : bossAt.x;
      const y = missing ? centerY + halo + 20 + 22 * t : bossAt.floor + bossAt.scale * 1.2 + 14 * t;
      front.sign(sign, x, y, (missing ? 30 : 38) * (0.8 + 0.2 * smooth(0, 0.15, t)), color, smooth(0, 0.12, t) * (1 - smooth(0.6, 1, t)), 1.5);
    }
    popups = popups.filter(({ start }) => clock < start + 1.1);

    // How far you came: a small flag of light.
    if (!won && since > 0.8) {
      const t = smooth(0.8, 1.5, since);
      front.star(you.x + 15, you.y + 8 + 26 * t, 15, WARM, 1.1 * t);
    }
    marks.commit();
    front.commit();
  }

  /** Straight to how it stood after the last tick, without the way there. */
  function toLastTick(current: Run): void {
    const { story } = current;
    for (const beat of story.beats.slice(current.next)) {
      if (beat.type === 'hit') {
        current.reserve = beat.reserve;
        if (beat.outcome === 'hurt') current.profile.scar(current.tick, clamp(0.6 + beat.lost * 5));
      } else if (beat.type === 'tick') current.tick = beat.tick;
      else if (beat.type === 'phase') {
        current.phase = beat.phase;
        current.force = beat.force;
      } else if (beat.type === 'part') {
        const member = current.crew.find((one) => one.id === beat.part);
        if (member) Object.assign(member, { fresh: 1 - beat.fatigue, shownFresh: 1 - beat.fatigue, state: STATE[beat.state] ?? 1 });
      }
    }
    current.next = story.beats.length;
    ripples = [];
    popups = [];
    sparks.clear();
  }

  /** Just before the boss falls. */
  function toFinale(current: Run): void {
    toLastTick(current);
    current.clock = current.story.end;
    Object.assign(feel, { zoom: 1, rage: 0, lunge: 0, shake: 0, hurt: 0, shield: 0, lean: 0, reserve: current.reserve, crewY: 0 });
    // One more look at him whole, so that it is clear what falls.
    update(calmTime, 0);
  }

  const stageScene: StageScene = {
    scene, camera, look,
    update,
    prepare(renderer) {
      dots = renderer.getPixelRatio();
      backdrop.prepare(renderer, camera, calmTime);
    },
    resize(width, height) {
      size = { width, height };
      camera.aspect = width / height;
      layout();
    },
  };

  function clearRun(): void {
    if (!run) return;
    plane.remove(run.profile.mesh);
    run.profile.dispose();
    if (run.boss) scene.remove(run.boss.group);
    run = undefined;
  }

  async function figureFor(name: string): Promise<BossFigure | undefined> {
    if (kept?.name === name) return kept.figure;
    try {
      const model = await loadBossModel(name);
      const figure = createBossFigure(name, model);
      kept?.figure.dispose();
      kept = { name, figure };
      return figure;
    } catch (error) {
      // The attempt is the same without him; better a sign in the sky than no attempt.
      console.warn(error);
      return undefined;
    }
  }

  layout();
  return {
    scene: stageScene,
    async play(show) {
      const mine = ++round;
      run?.done();
      clearRun();
      speed = show.speed;
      hurry = false;
      loading = show;
      const boss = show.model ? await figureFor(show.model) : undefined;
      if (mine !== round) return;
      loading = undefined;
      const story = tellStory(show.log, show.challenge);
      const shape = profileShape(show.challenge);
      const profile = new ProfileMesh(shape);
      profile.mesh.renderOrder = 20;
      plane.add(profile.mesh);
      if (boss) scene.add(boss.group);
      await new Promise<void>((resolve) => {
        const first = show.challenge.phases[0]?.demand;
        const force = story.beats.find((beat) => beat.type === 'phase')?.force ?? (first ? 'tempo' : 'focus');
        run = {
          show, story, shape, profile, boss, clock: -ARRIVAL, next: 0, tick: 0, phase: -1, force, reserve: 1, ended: false, salvos: 0, done: resolve,
          crew: show.loadout.parts.map((id) => ({ id, color: partColor(id), flash: 0, fresh: 1, shownFresh: 1, state: 1, x: 0, y: 0 })),
        };
        aura.color.copy(forceColor(force));
        begin(run);
        if (hurry) toFinale(run);
      });
    },
    setSpeed(next) { speed = next; },
    skip() {
      if (loading && !hurry && loading.finale && loading.log.result.won) {
        hurry = true;
        return;
      }
      if (run && !run.ended && run.show.finale && run.show.log.result.won) {
        toFinale(run);
        return;
      }
      round++;
      loading = undefined;
      if (!run) return;
      const { won } = run.show.log.result;
      toLastTick(run);
      run.ended = true;
      run.salvos = 99;
      if (!won) run.reserve = 0;
      run.clock = run.story.end + (won ? WON : LOST);
      run.done();
    },
    setInsets(next) {
      insets = { ...next };
      layout();
    },
    onTick(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    dispose() {
      round++;
      run?.done();
      clearRun();
      kept?.figure.dispose();
      for (const thing of [marks, front, sparks, walker, backdrop]) thing.dispose();
      circles.geometry.dispose();
      circles.material.dispose();
      listeners.clear();
    },
  };
}

/** The gold circles of an old star chart behind the boss. They turn one notch at every phase. */
function createCircles(): LineSegments<BufferGeometry, LineBasicMaterial> {
  const points: number[] = [];
  const line = (a: number, r: number, b: number, s: number): void => {
    points.push(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * s, Math.sin(b) * s, 0);
  };
  const full = Math.PI * 2;
  for (const radius of [6.4, 9.6, 9.9, 13.2]) for (let i = 0; i < 180; i++) line((i / 180) * full, radius, ((i + 1) / 180) * full, radius);
  for (let i = 0; i < 144; i++) {
    const a = (i / 144) * full;
    line(a, 9.9, a, i % 12 === 0 ? 10.6 : i % 6 === 0 ? 10.3 : 10.1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  const circles = new LineSegments(geometry, new LineBasicMaterial({
    color: new Color(GOLD), transparent: true, opacity: 0.26, blending: AdditiveBlending, depthWrite: false,
  }));
  circles.frustumCulled = false;
  return circles;
}
