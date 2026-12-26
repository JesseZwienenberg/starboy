/** The fight as you see it: the boss and his attacks, the blows both ways, and you. The screens own the fight itself. */
import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, PerspectiveCamera, Scene, Vector3,
} from 'three';
import { createBossFigure, flightOf, loadBossModel, type BossFigure, type Doing } from '../bosses/index.ts';
import { TICKS_PER_SECOND } from '../contracts/fight/index.ts';
import type {
  AbilityDef, AttackDef, DamageType, FightEvent, FightLoadout, FightState, FoeId, OpponentDef,
} from '../contracts/fight/index.ts';
import type { FightView } from '../contracts/fight/view.ts';
import type { Stage, StageLook, StageScene } from '../contracts/view.ts';
import { GOLD } from '../sky/palette.ts';
import { Backdrop, type Aura } from '../sky/stage/index.ts';
import { createCircles } from './circles.ts';
import { partColor, STATUS_TYPE, typeColor, WARM } from './colors.ts';
import { Fighter, type Act } from './fighter.ts';
import { Marks } from './marks.ts';
import { Sparks } from './sparks.ts';
import { Walker } from './walker.ts';

const FOV = 34;
const HALF = Math.tan((FOV * Math.PI) / 360);
/** Distance from the camera to the plane that is measured in CSS pixels. */
const PLANE = 10;
const LOOK: StageLook = { glow: [0.5, 0.36], threshold: 0.6, exposure: 1.2, vignette: 0.4 };
/** Seconds. */
const ARRIVAL = 1.5;
const WON = 5.6;
const LOST = 2.8;
/** How long one of your blows is on its way to him. */
const REACH = 0.2;
const HEIGHT = 64;
/** Seconds your plain attack is on its way. Slower than an ability, so the eye can follow it. */
const BOLT = 0.3;
/** Points of light behind it. */
const TAIL = 12;
/** What the engine calls your plain attack. Damage without any ability is a status that keeps working. */
const BASIC = 'basic';
/** Seconds in which hits of one kind are added up, and pixels for the numbers. */
const ADD_UP = 0.5;
const LANE = 27;
/** Room for the line under the warning, the rise of a number and half its height. */
const BELOW_WORDS = 24 + 14 + 18;
const RED = new Color('#ff4a3a');
const WHITE = new Color('#fff3df');
const HEAL = new Color('#7dffb0');
const SHIELD = new Color('#8fd0ff');

const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));
const smooth = (from: number, to: number, value: number): number => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const follow = (now: number, goal: number, speed: number, delta: number): number => goal + (now - goal) * Math.exp(-speed * delta);
type Spot = readonly [x: number, y: number];

/** An attack of his, from the start of the windup until he has recovered. Times on the clock of the view. */
interface Coming {
  def: AttackDef;
  foe: FoeId;
  began: number;
  lands: number;
  /** How many of its hits have left him. */
  gone: number;
}
/** Something he sent your way. */
interface Shot { def: AttackDef; type: DamageType; from: Spot; start: number; length: number; bow: number; big: number; met?: boolean }
/** Your plain attack on its way. */
interface Bolt { from: Spot; to: Spot; start: number; color: Color }
interface Ripple { x: number; y: number; start: number; length: number; reach: number; width: number; color: Color; light: number }
/** `kind`: numbers of one kind that follow each other quickly become one number. */
interface Count { kind: string; value: number; born: number; lane: number; x: number; y: number; start: number; size: number; color: Color; light: number }

interface Fighting {
  opponent: OpponentDef;
  loadout: FightLoadout;
  boss: BossFigure | undefined;
  state: FightState | undefined;
  attacks: Map<string, AttackDef>;
  abilities: Map<string, AbilityDef>;
}

export function createFightView(stage: Stage): FightView {
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 2, 160);
  scene.add(camera);
  const backdrop = new Backdrop({ stars: 5000 });
  const aura: Aura = { x: 0, y: 0.3, radius: 0.8, color: new Color(GOLD), strength: 0 };
  const ground: Aura = { x: 0, y: -0.2, radius: 0.55, color: new Color(GOLD), strength: 0 };
  backdrop.auras.push(aura, ground);
  const circles = createCircles();
  const net = createNet();
  const plane = new Group();
  const marks = new Marks();
  const front = new Marks();
  const sparks = new Sparks();
  const walker = new Walker();
  const ghosts = [new Walker(), new Walker()];
  const body = new Fighter();
  net.renderOrder = 20;
  marks.mesh.renderOrder = 21;
  for (const ghost of ghosts) ghost.mesh.renderOrder = 22;
  walker.mesh.renderOrder = 23;
  front.mesh.renderOrder = 24;
  sparks.points.renderOrder = 25;
  plane.add(net, marks.mesh, ...ghosts.map((ghost) => ghost.mesh), walker.mesh, front.mesh, sparks.points);
  camera.add(plane);
  scene.add(backdrop.object, circles);

  const look: StageLook = { ...LOOK };
  let size = { width: 390, height: 800 };
  let insets = { top: 150, bottom: 330 };
  let dots = 1;
  let fight: Fighting | undefined;
  let kept: { name: string; figure: BossFigure } | undefined;
  let round = 0;
  let paused = false;
  /** Runs on by itself between steps, and stands still while paused. */
  let clock = 0;
  let calmTime = 0;
  let swingTime = 0;
  let ending: { won: boolean; from: number; salvos: number; done(): void } | undefined;
  let arrived: (() => void) | undefined;

  let coming: Coming[] = [];
  let shots: Shot[] = [];
  let bolts: Bolt[] = [];
  let ripples: Ripple[] = [];
  let counts: Count[] = [];
  let later: { at: number; run(): void }[] = [];
  /** Small damage over time is added up before it is shown. */
  const dripping = new Map<DamageType, { amount: number; since: number }>();
  let act: { what: Act; until: number } = { what: 'stand', until: 0 };
  let side: 1 | -1 = 1;
  let swingSide: 1 | -1 = 1;
  let openFrom = 1;
  let trailAt = 0;
  const feel = { rage: 0, shake: 0, hurt: 0, flinch: 0, push: 0, dome: 0, dodge: 0, shield: 0, hp: 1, flare: 0, turn: 0, ready: 0, open: 0, dim: 0 };
  const lights = [0, 0, 0, 0];
  const bossAt = { x: 195, y: 500, scale: 30, floor: 300 };
  const you = { x: 195, y: 340 };
  const spot = new Vector3();
  const listeners = new Set<(foe: FoeId) => void>();

  function layout(): void {
    const { width, height } = size;
    plane.scale.setScalar((2 * PLANE * HALF) / height);
    plane.position.set((-width / 2) * plane.scale.x, (-height / 2) * plane.scale.x, -PLANE);
    const [halfWidth, tall] = fight?.boss?.look.frame ?? [5.6, 13];
    const bottom = insets.bottom + 8;
    const roof = height - insets.top - 6;
    // His lower half dissolves behind you, so it needs no room of its own.
    const sunk = 0.7;
    const scale = Math.max(8, Math.min(width / (2 * halfWidth), (roof - bottom) / (tall - sunk)));
    const foot = bottom + Math.max(0, roof - bottom - scale * (tall - sunk)) * 0.5 - sunk * scale;
    Object.assign(bossAt, { x: width / 2, y: foot + tall * 0.44 * scale, scale, floor: Math.max(bottom, foot) });
    const distance = height / (2 * HALF * scale);
    camera.userData = { distance, middle: (height / 2 - foot) / scale };
    camera.near = Math.min(distance * 0.1, PLANE * 0.8);
    camera.far = distance + 60;
    camera.updateProjectionMatrix();
    circles.position.set(0, tall * 0.5, -10);
    Object.assign(you, { x: width / 2, y: bottom });
    net.position.set(width / 2, bottom + HEIGHT * 0.5, 0);
    net.scale.setScalar(width / 2);
    const up = (y: number): number => (y - height / 2) / (height / 2);
    aura.y = up(bossAt.y);
    aura.radius = Math.max(0.45, (6 * scale) / (height / 2));
    ground.y = up(bottom + 20);
  }

  const project = (target: Vector3): Spot => {
    target.project(camera);
    return [((target.x + 1) / 2) * size.width, ((target.y + 1) / 2) * size.height];
  };
  function on(point: 'strike' | 'free'): Spot {
    const boss = fight?.boss;
    if (!boss) return [bossAt.x, bossAt.y];
    boss.group.updateMatrixWorld();
    const place = boss.spot(point, spot) ?? boss.strikePoint(Math.floor(clock * 2), spot);
    return project(boss.group.localToWorld(place));
  }
  /** Somewhere on his chest, a little different every time. */
  const chest = (spread = 1): Spot => [
    bossAt.x + sparks.random(-1.6, 1.6) * bossAt.scale * spread, bossAt.y + sparks.random(-1.3, 1.6) * bossAt.scale * spread,
  ];
  const heart = (): Spot => [you.x + feel.dodge * 54, you.y + HEIGHT * 0.58];
  const few = (count: number): number => Math.max(1, Math.round(count * (0.4 + 0.6 * stage.quality)));
  const ripple = (at: Spot, reach: number, length: number, color: Color, light = 1, width = 3): void => {
    ripples.push({ x: at[0], y: at[1], start: clock, length, reach, color, light, width });
  };
  const soon = (after: number, run: () => void): void => { later.push({ at: clock + after, run }); };
  const doing = (what: Act, length: number): void => { act = { what, until: clock + length }; };
  const count = (kind: string, value: number, at: Spot, sizeOf: number, color: Color, light = 1): void => {
    if (value < 0.5) return;
    const same = counts.find((other) => other.kind === kind && clock - other.born < ADD_UP);
    if (same) {
      same.value += value;
      if (sizeOf >= same.size) Object.assign(same, { size: sizeOf, color, light });
      same.start = clock;
      return;
    }
    // Above each other and never behind the words at the top; what does not fit there goes below.
    const x = clamp(at[0], 34, size.width - 34);
    const highest = size.height - insets.top - BELOW_WORDS;
    const taken = counts.filter((other) => Math.abs(other.x - x) < 60).map((other) => other.lane);
    const above = Math.max(0, Math.floor((highest - at[1]) / LANE));
    let lane = 0;
    while (taken.includes(lane)) lane = lane >= above ? -1 : lane < 0 ? lane - 1 : lane + 1;
    counts.push({ kind, value, born: clock, x, y: Math.min(highest, at[1]) + lane * LANE, lane, start: clock, size: sizeOf, color, light });
  };

  /** Numbers stand beside him, or they would hide what he is doing. */
  const column = (): Spot => [bossAt.x + bossAt.scale * 4, bossAt.y + bossAt.scale * 2.4];

  /** Your light flies to him; what it does shows when it arrives. */
  function send(color: Color, weight: number, tail: number, land: (at: Spot) => void): void {
    const from: Spot = [heart()[0] + 14 * side, heart()[1] + 26];
    const to = chest();
    sparks.comet({ from, to, start: clock, length: REACH, color, size: 12 + 16 * weight, light: 1.3 + 0.7 * weight, bow: sparks.random(-34, 34) }, few(tail));
    soon(REACH, () => land(to));
  }

  /**
   * Your plain attack goes by itself, so it has to show that it does: you swing, one bright bolt
   * flies, and its number always lands in the same place.
   */
  function plainAttack(event: Extract<FightEvent, { type: 'damage' }>): void {
    const color = typeColor(event.damage);
    if (clock >= act.until) {
      swingSide = swingSide === 1 ? -1 : 1;
      doing('swing', 0.24);
    }
    const way = swingSide;
    const from: Spot = [heart()[0] + way * HEIGHT * 0.45, you.y + HEIGHT];
    const to: Spot = [bossAt.x + way * bossAt.scale * 0.5, bossAt.y + bossAt.scale * 0.9];
    bolts.push({ from, to, start: clock, color });
    sparks.burst(from, few(5), 22, clock, 0.25, color, 8);
    soon(BOLT, () => {
      ripple(to, 38, 0.3, color, 1.4);
      sparks.burst(to, few(8), 36, clock, 0.35, color, 9, 1.1);
      feel.flinch = Math.max(feel.flinch, 0.18);
      count('plain', event.amount, [bossAt.x + bossAt.scale * 4, bossAt.y - bossAt.scale * 1.2], event.crit ? 32 : 26, color.clone().lerp(WHITE, 0.45), event.crit ? 1.5 : 1.1);
    });
  }

  function drawBolts(): void {
    for (const { from, to, start, color } of bolts) {
      const t = (clock - start) / BOLT;
      for (let i = TAIL; i >= 0; i--) {
        const share = t - i * 0.035;
        if (share < 0 || share > 1) continue;
        const [x, y] = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
        const fade = 1 - i / (TAIL + 1);
        front.glow(x, y, 8 + 20 * fade, color, 0.2 + 0.7 * fade);
        front.glow(x, y, 4 + 7 * fade, WHITE, 1.3 * fade);
        if (i === 0) front.star(x, y, 40, WHITE, 1.9);
      }
    }
    bolts = bolts.filter(({ start }) => clock < start + BOLT * 1.4);
  }

  function hitBoss(event: Extract<FightEvent, { type: 'damage' }>, from: number): void {
    const color = typeColor(event.damage);
    const total = fight!.state?.foes.reduce((sum, foe) => sum + foe.maxHp, 0) ?? 20000;
    const weight = clamp((event.amount / total) * 40);
    const strong = event.resisted === 'weak';
    const land = (at: Spot): void => {
      sparks.burst(at, few(6 + 20 * weight), 36 + 70 * weight, clock, 0.45 + 0.3 * weight, color, 8 + 5 * weight, 1.1);
      if (event.crit) {
        ripple(at, 54, 0.4, WHITE, 1.1, 4);
        feel.shake = Math.max(feel.shake, 0.3);
      }
      feel.flinch = Math.max(feel.flinch, weight + (event.crit ? 0.35 : 0));
      const hard = event.resisted === 'strong';
      count(event.damage, event.amount, column(), (hard ? 18 : 22) + 14 * weight + (event.crit ? 8 : 0), event.crit ? WHITE : color.clone().lerp(WHITE, hard ? 0 : 0.35), hard ? 0.55 : strong ? 1.5 : 1.05);
      // He stands ready: part of it bounces off his racket.
      if (feel.ready > 0.5) {
        const racket = on('strike');
        sparks.burst(racket, few(12), 60, clock, 0.4, RED, 10, 1.4);
        ripple(racket, 50, 0.35, RED, 1.2, 4);
      }
    };
    soon(from, () => send(color, weight, 5 + 8 * weight, land));
  }

  /** The shot that is at your side right now, if any. */
  const arriving = (attack: string): Shot | undefined =>
    shots.filter((shot) => shot.def.id === attack && !shot.met && clock - shot.start > shot.length - 0.3)
      .sort((a, b) => a.start + a.length - b.start - b.length)[0];

  function react(event: FightEvent, state: FightState, order: number): void {
    switch (event.type) {
      case 'used': {
        const ability = fight!.abilities.get(event.ability);
        const bursts = event.slot === 'burst';
        const place = event.slot === 'burst' ? 3 : event.slot.place;
        const color = partColor(state.elements[place]!.element);
        if (bursts) {
          doing('cast', 0.9);
          feel.flare = 0.8;
          state.elements.forEach(({ element }, i) => {
            lights[i] = 1.6;
            sparks.comet({ from: bead(i), to: heart(), start: clock, length: 0.18, color: partColor(element), size: 20, light: 1.7, bow: 20 }, few(8));
          });
          for (let i = 0; i < 4; i++) sparks.comet({ from: heart(), to: chest(0.4), start: clock + i * 0.05, length: REACH + 0.05, color: i % 2 ? WHITE : color, size: 40, light: 2, bow: (i - 1.5) * 50 }, few(14));
          ripple(heart(), 150, 0.7, color, 1.2, 5);
          soon(REACH, () => {
            feel.shake = 1;
            feel.flinch = 1.4;
            ripple([bossAt.x, bossAt.y], bossAt.scale * 8, 0.9, color, 1.4, 7);
            sparks.burst([bossAt.x, bossAt.y], few(70), bossAt.scale * 7, clock, 1.1, color, 13, 1.4);
          });
          break;
        }
        lights[place] = 1.4;
        sparks.comet({ from: bead(place), to: heart(), start: clock, length: 0.14, color, size: 15, light: 1.5, bow: 8 }, few(6));
        const does = (what: string): boolean => ability?.steps.some((step) => step.do === what) ?? false;
        if (does('damage')) doing(ability!.tags.includes('strike') ? 'strike' : 'cast', ability!.tags.includes('heavy') ? 0.5 : 0.32);
        else if (does('guard')) { doing('guard', 0.4); ripple(heart(), 62, 0.35, color, 1.1, 5); }
        else if (!does('evade')) { doing('cast', 0.4); ripple([you.x, you.y + 12], 70, 0.6, color, 0.8); }
        if (event.linked) {
          // The one before it in the row hands something on.
          const before = (place + 3) % 4;
          sparks.comet({ from: bead(before), to: bead(place), start: clock, length: 0.2, color: partColor(state.elements[before]!.element), size: 18, light: 1.7, bow: 14 }, few(8));
          ripple(bead(place), 26, 0.35, color, 1.1);
        }
        break;
      }
      case 'damage': {
        if (event.ability === BASIC) { plainAttack(event); break; }
        if (event.ability) { hitBoss(event, order * 0.055); break; }
        const drip = dripping.get(event.damage) ?? { amount: 0, since: clock };
        drip.amount += event.amount;
        dripping.set(event.damage, drip);
        break;
      }
      case 'windup': {
        const def = fight!.attacks.get(event.attack);
        if (!def) break;
        coming = coming.filter((one) => one.foe !== event.foe || one.lands < clock);
        coming.push({ def, foe: event.foe, began: clock, lands: clock + event.lands / TICKS_PER_SECOND, gone: 0 });
        if (def.weight !== 'minor') feel.turn++;
        if (def.weight === 'deadly') ripple([bossAt.x, bossAt.y], bossAt.scale * 7, 0.8, RED, 0.8, 4);
        break;
      }
      case 'answered': {
        const shot = arriving(event.attack);
        const at = heart();
        if (event.how === 'evaded') {
          if (shot) shot.met = true;
          if (state.evadeFor > 0) ripple(at, 48, 0.4, WHITE, 0.9);
          else { side = side === 1 ? -1 : 1; doing('dodge', 0.24); }
          sparks.burst(at, few(6), 34, clock, 0.4, WHITE, 7);
        } else if (event.how === 'guarded') {
          shots = shots.filter((one) => one !== shot);
          feel.dome = 1.5;
          feel.shake = Math.max(feel.shake, 0.35);
          ripple([at[0], at[1] + 20], 76, 0.4, WHITE, 1.4, 6);
          sparks.burst([at[0], at[1] + 28], few(18), 70, clock, 0.5, WARM, 10, 1.3);
          const back = on('strike');
          sparks.comet({ from: [at[0], at[1] + 28], to: back, start: clock, length: 0.3, color: WARM, size: 18, light: 1.4, bow: 40 }, few(8));
        } else {
          coming = coming.filter((one) => one.def.id !== event.attack);
          ripple([bossAt.x, bossAt.y], bossAt.scale * 5, 0.5, WHITE, 1.3, 6);
          sparks.burst(on('strike'), few(26), 80, clock, 0.7, WHITE, 11, 1.2);
          feel.flinch = 1.2;
        }
        break;
      }
      case 'hurt': {
        // A guarded blow has already bounced off; this is only what came through.
        const shot = event.stopped.guard ? undefined : arriving(event.attack);
        shots = shots.filter((one) => one !== shot);
        const at = heart();
        const color = typeColor(event.damage);
        const lost = event.hp / Math.max(1, state.maxHp);
        const pain = clamp(lost * 4);
        if (event.hp > 0.5) {
          feel.hurt = Math.max(feel.hurt, 0.3 + 0.7 * pain);
          feel.shake = Math.max(feel.shake, 0.15 + pain);
          if (state.evadeFor <= 0 && state.guardFor <= 0) doing('hurt', 0.16 + 0.35 * pain);
          count('hurt', event.hp, [at[0] + 40, at[1] + 26], 19 + 16 * pain, RED, 1.35);
          sparks.burst(at, few(8 + 26 * pain), 44 + 60 * pain, clock, 0.6, color, 10, 1.1);
          if (pain > 0.4) ripple(at, 110, 0.5, RED, 0.9, 5);
        }
        if (event.stopped.shield) { feel.shield = 1.4; ripple(at, 54, 0.35, SHIELD, 1, 4); }
        if (event.stopped.guard) feel.dome = 1.4;
        if (event.stopped.armor && event.stopped.armor > event.hp) sparks.burst(at, few(5), 26, clock, 0.3, WHITE, 6);
        break;
      }
      case 'healed': {
        if (event.hp < state.maxHp * 0.012) break;
        const [x, y] = heart();
        count('healed', event.hp, [x - 44, y + 26], 20, HEAL, 1.1);
        for (let i = 0; i < few(12); i++) {
          const dx = sparks.random(-26, 26);
          sparks.fly({ from: [x + dx, you.y - 4], to: [x + dx * 0.4, y + sparks.random(20, 60)], start: clock + sparks.random(0, 0.3), length: 0.7, color: HEAL, size: sparks.random(6, 12), light: 1 });
        }
        break;
      }
      case 'shieldBroken':
        sparks.burst(heart(), few(34), 100, clock, 0.7, SHIELD, 11, 1.4);
        ripple(heart(), 92, 0.5, SHIELD, 1.3, 5);
        feel.shake = Math.max(feel.shake, 0.4);
        break;
      case 'shieldBack':
        feel.shield = 1;
        break;
      case 'status': {
        const color = typeColor(STATUS_TYPE[event.status]);
        soon(REACH, () => ripple([bossAt.x, bossAt.y], bossAt.scale * 3.4, 0.5, color, 0.8));
        break;
      }
      case 'reaction': {
        soon(REACH, () => {
          feel.shake = Math.max(feel.shake, 0.5);
          feel.flinch = Math.max(feel.flinch, 0.9);
          ripple([bossAt.x, bossAt.y], bossAt.scale * 6, 0.7, WHITE, 1.3, 6);
          ripple([bossAt.x, bossAt.y], bossAt.scale * 4.4, 0.9, WARM, 1, 4);
          sparks.burst([bossAt.x, bossAt.y], few(46), bossAt.scale * 5.5, clock, 0.9, WARM, 12, 1.3);
        });
        break;
      }
      case 'broken':
        coming = coming.filter((one) => one.foe !== event.foe || one.lands < clock);
        feel.shake = 0.9;
        feel.flinch = 1.5;
        ripple([bossAt.x, bossAt.y], bossAt.scale * 8, 0.8, WARM, 1.5, 7);
        sparks.burst([bossAt.x, bossAt.y], few(60), bossAt.scale * 7, clock, 1, WARM, 12, 1.4);
        break;
      case 'opening':
        openFrom = Math.max(1, event.ticks);
        ripple([bossAt.x, bossAt.y], bossAt.scale * 6, 0.6, WARM, 1, 4);
        break;
      case 'chainFull':
        lights.fill(1.6);
        state.elements.forEach(({ element }, i) => ripple(bead(i), 40, 0.5, partColor(element), 1.1));
        ripple(heart(), 120, 0.6, WARM, 1, 4);
        break;
      case 'locked':
        lights[event.slot.place] = 0;
        ripple(bead(event.slot.place), 30, 0.6, RED, 1);
        break;
      case 'ailment':
        sparks.burst(heart(), few(12), 40, clock, 0.8, RED, 8);
        break;
      case 'triggered':
        if (event.source.from !== 'boss') sparks.burst(heart(), few(4), 30, clock, 0.5, WARM, 7);
        break;
      case 'phase':
        feel.rage = 1.8;
        feel.shake = 0.7;
        feel.turn += 3;
        ripple([bossAt.x, bossAt.y], bossAt.scale * 10, 1.3, RED, 1.2, 6);
        sparks.burst([bossAt.x, bossAt.y], few(50), bossAt.scale * 7, clock, 1.4, RED, 11);
        break;
    }
  }

  /** The four lights of your row, around your head. */
  const bead = (place: number): Spot => {
    const angle = (place - 1.5) * 0.52;
    return [heart()[0] + Math.sin(angle) * 74, you.y + HEIGHT * 0.36 + Math.cos(angle) * 70];
  };

  /** Lets go of what he struck, a little before it lands on you. */
  function release(one: Coming): void {
    const { def, lands } = one;
    if (def.hits.length === 0) return;
    const light = def.weight === 'minor';
    const flight = flightOf({ motion: def.motion, light });
    while (one.gone < def.hits.length && clock >= lands + def.hits[one.gone]!.at / TICKS_PER_SECOND - flight) {
      const hit = def.hits[one.gone]!;
      const from = on('strike');
      const arrives = lands + hit.at / TICKS_PER_SECOND;
      const bow = def.motion === 'smash' ? 0 : light ? (one.gone % 2 ? 14 : -14) : 46;
      shots.push({ def, type: hit.type, from, start: clock, length: Math.max(0.08, arrives - clock), bow, big: light ? 0.55 : def.weight === 'deadly' ? 1.5 : 1 });
      one.gone++;
      const color = typeColor(hit.type);
      sparks.burst(from, few(light ? 7 : 22), light ? 30 : 70, clock, 0.4, color, light ? 8 : 12, 1.3);
      if (!light) {
        ripple(from, 60, 0.35, WHITE, 1.3, 5);
        feel.shake = Math.max(feel.shake, 0.3);
        feel.push = 1;
      } else feel.push = Math.max(feel.push, 0.35);
    }
  }

  const placeOf = (shot: Shot, t: number): Spot => {
    const goal: Spot = [you.x, you.y + HEIGHT * 0.55];
    // Going away from him it seems to speed up, because it comes towards you.
    const share = t <= 1 ? t ** 1.35 : 1 + (t - 1) * 1.35;
    const arch = Math.sin(Math.PI * Math.min(1, t)) * shot.bow;
    return [shot.from[0] + (goal[0] - shot.from[0]) * share + arch * 0.6, shot.from[1] + (goal[1] - shot.from[1]) * share + Math.abs(arch) * 0.8];
  };

  function drawShots(delta: number): void {
    const trail = delta > 0 && clock > trailAt;
    if (trail) trailAt = clock + 0.016;
    for (const shot of shots) {
      const t = (clock - shot.start) / shot.length;
      const [x, y] = placeOf(shot, t);
      const color = typeColor(shot.type);
      const grown = (0.4 + 0.6 * Math.min(1.4, t)) * shot.big;
      const fade = 1 - smooth(1.1, 1.5, t);
      front.glow(x, y, 46 * grown, color, 1.1 * fade);
      front.star(x, y, 30 * grown, WHITE, 1.4 * fade);
      front.ring(x, y, 8 * grown + 1, 2, color, 1.4 * fade);
      if (trail) {
        for (let i = 0; i < (shot.big > 1 ? 3 : 1); i++) {
          sparks.fly({ from: [x + sparks.random(-3, 3), y + sparks.random(-3, 3)], to: [x + sparks.random(-9, 9), y + sparks.random(4, 22)], start: clock, length: 0.28 + 0.2 * shot.big, color, size: 20 * grown, light: 0.9, dies: true });
        }
      }
    }
    shots = shots.filter((shot) => (clock - shot.start) / shot.length < 1.5);
  }

  /** What is coming, how soon, and what works against it. */
  function drawWarning(one: Coming): void {
    const { def, began, lands } = one;
    const until = lands - clock;
    const windup = Math.max(0.1, lands - began);
    const progress = clamp(1 - until / windup);
    const type = def.hits[0]?.type;
    const color = type ? typeColor(type) : WHITE;
    if (until < 0) return;
    const light = def.weight === 'minor';
    if (fight?.boss && def.hits.length > 0) {
      const flight = flightOf({ motion: def.motion, light });
      const charge = smooth(0, 1, progress) * (until > flight ? 1 : 0);
      const at = on('strike');
      marks.glow(at[0], at[1], (light ? 44 : 60 + 60 * charge) * (1 + 0.08 * Math.sin(clock * 22)), color, (light ? 0.5 : 0.9) * charge);
      if (!light && clock > chargeAt && until > flight) {
        chargeAt = clock + 0.05;
        const angle = sparks.random(0, 6.283), away = sparks.random(50, 90);
        sparks.fly({ from: [at[0] + Math.cos(angle) * away, at[1] + Math.sin(angle) * away], to: at, start: clock, length: 0.4, color, size: 9, light: 1.1, bow: 14 });
      }
      if (def.motion === 'smash' && until > flight) drawToss(one, flight);
    }
    if (light) return;
    const { evade, guard, interrupt } = def.answers;
    const answers = (['evade', 'guard', 'interrupt'] as const).filter((sign) => (sign === 'evade' ? evade : sign === 'guard' ? guard : interrupt !== undefined));
    if (def.hits.length > 0) {
      // The ring closes around you and touches at the moment of the blow.
      const [x, y] = [you.x, you.y + HEIGHT * 0.5];
      const late = smooth(0.7, 0.1, until);
      const tint = color.clone().lerp(WHITE, 0.25 + 0.75 * late);
      const shown = smooth(0, 0.12, progress);
      const near = 42;
      marks.ring(x, y, near + 118 * (until / windup), guard && !evade ? 6 : 3, tint, (0.75 + 1.1 * late) * shown);
      marks.ring(x, y, near, 1.5, tint, (0.35 + 0.5 * late) * shown);
      if (def.weight === 'deadly') marks.glow(x, y, 150, RED, 0.35 * progress * (0.8 + 0.2 * Math.sin(clock * 12)));
      // Always in the same place, so you know what works without reading the sign.
      answers.forEach((sign) => front.badge(sign, x + (sign === 'evade' ? -112 : 112), you.y + HEIGHT * (sign === 'interrupt' ? 1.1 : 0.45), 19 + 3 * late, tint, shown, 0.8 * late));
    } else if (interrupt !== undefined) {
      const pulse = (clock * 1.6) % 1;
      marks.ring(bossAt.x, bossAt.y, bossAt.scale * (4.6 - 2 * pulse), 3, WHITE, 0.7 * (1 - pulse));
      front.badge('interrupt', you.x + 112, you.y + HEIGHT * 1.1, 19, WHITE, 1, 0.3 + 0.3 * Math.sin(clock * 9));
    }
  }
  let chargeAt = 0;

  /** For a smash he throws the ball up first. Where it comes down is where he hits it. */
  function drawToss({ began, lands }: Coming, flight: number): void {
    const total = lands - flight - began;
    const from = began + total * 0.3;
    if (clock < from) return;
    const t = clamp((clock - from) / (lands - flight - from));
    const [x, y] = clock < from + 0.05 || !tossed ? (tossed = on('free')) : tossed;
    const goal: Spot = [bossAt.x - 2.2 * bossAt.scale, bossAt.y + 9.2 * bossAt.scale];
    const at: Spot = [x + (goal[0] - x) * t, y + (goal[1] - y) * t + 4 * t * (1 - t) * bossAt.scale * 1.6];
    front.star(at[0], at[1], 26, WHITE, 1.5);
    front.glow(at[0], at[1], 34, WARM, 0.9);
  }
  let tossed: Spot | undefined;

  function drawBossState(state: FightState | undefined, delta: number): void {
    const foe = state?.foes.find(({ id }) => id === state.target) ?? state?.foes[0];
    if (!state || !foe || ending) return;
    const middle: Spot = [bossAt.x, bossAt.y];
    if (feel.open > 0.02 && foe.openFor > 0) {
      const share = clamp(foe.openFor / openFrom);
      const pulse = 1 + 0.03 * Math.sin(clock * 9);
      marks.glow(...middle, bossAt.scale * 5, WARM, 0.22 * feel.open);
      front.ring(...middle, bossAt.scale * 3.5 * pulse, 1.5, WARM, 0.45 * feel.open);
      front.arc(...middle, bossAt.scale * 3.5 * pulse, share, Math.PI, WARM, 1.3 * feel.open);
    }
    if (foe.brokenFor > 0) {
      const [x, y] = [bossAt.x + bossAt.scale, bossAt.y + bossAt.scale * 3.6];
      for (let i = 0; i < 5; i++) {
        const angle = clock * 3.2 + (i / 5) * 6.283;
        front.star(x + Math.cos(angle) * bossAt.scale * 2, y + Math.sin(angle) * bossAt.scale * 0.6, 15, WARM, 1.1 + 0.4 * Math.sin(angle));
      }
    }
    if (feel.ready > 0.02) {
      const at = on('strike');
      // What you gave him to return makes it glow harder.
      const stored = clamp((foe.stored ?? 0) / (0.3 * state.maxHp));
      marks.glow(...at, bossAt.scale * (3.2 + 1.4 * stored), RED, (0.4 + 0.7 * stored) * feel.ready);
      front.ring(...at, bossAt.scale * (2 + 0.08 * Math.sin(clock * 8)), 3, RED, 1.2 * feel.ready);
      front.ring(...at, bossAt.scale * 2.35, 1.2, WHITE, 0.6 * feel.ready);
    }
    // Every status shows on him, more of it as it stacks.
    if (delta <= 0 || clock < statusAt) return;
    statusAt = clock + 0.07;
    for (const { status, stacks } of foe.statuses) {
      const color = typeColor(STATUS_TYPE[status]);
      for (let i = 0; i < few(stacks); i++) {
        const from = chest(1.3);
        const falls = status === 'soaked' || status === 'cracked';
        const drift = status === 'drowsy' ? 26 : 9;
        sparks.fly({
          from, to: [from[0] + sparks.random(-drift, drift), from[1] + (falls ? -1 : 1) * sparks.random(24, 60)], start: clock,
          length: status === 'drowsy' ? 1.6 : 0.8, color, size: sparks.random(7, 14), light: 1, dies: true, bow: status === 'poisoned' ? sparks.random(-12, 12) : 0,
        });
      }
    }
  }
  let statusAt = 0;

  function drawYou(state: FightState | undefined, shown: number, since: number): void {
    const [x, y] = heart();
    if (state) {
      const share = state.maxShield > 0 ? state.shield / state.maxShield : state.shield > 0 ? 0.5 : 0;
      if (share > 0.01 && !ending) {
        front.ring(x, y - 4, 52, 1.6 + 2 * feel.shield, SHIELD, (0.1 + 0.26 * share + 0.8 * feel.shield) * shown);
        marks.glow(x, y - 4, 62, SHIELD, (0.08 + 0.12 * share + 0.4 * feel.shield) * shown);
      }
    }
    if (feel.dome > 0.02) {
      for (const [radius, reach] of [[56, 1.25], [60, 1.2], [64, 1.1]] as const) front.arc(x, y - 6, radius, 1, reach, WARM, 1.5 * Math.min(1.4, feel.dome) * shown);
      front.arc(x, y - 6, 69, 1, 0.9, WHITE, 0.9 * feel.dome * shown);
      marks.glow(x, y + 24, 70, WARM, 0.4 * feel.dome * shown);
    }
    const row = fight?.loadout.row ?? [];
    row.forEach((element, i) => {
      const [bx, by] = bead(i);
      const color = partColor(element);
      const next = state?.chain.next === i && state.chain.ticks > 0 && !ending;
      const tired = state?.elements[i]?.fatigue ?? 0;
      const light = (0.45 + 0.4 * (1 - tired) + lights[i]! + (next ? 0.7 + 0.3 * Math.sin(clock * 9) : 0)) * shown;
      const fall = ending && !ending.won ? smooth(0.3, 1.4, since) : 0;
      front.star(bx, by - fall * 40, 15 + 9 * Math.min(1, lights[i]!) + (next ? 7 : 0), color, light * (1 - 0.7 * fall));
      if (next) front.ring(bx, by, 13, 1.5, color, 0.9 * shown);
    });
  }

  function releaseAll(): void {
    for (const one of coming) release(one);
    const past = (one: Coming): boolean => clock > one.lands + (one.def.hits.at(-1)?.at ?? 0) / TICKS_PER_SECOND + 0.9;
    if (coming.some(past)) coming = coming.filter((one) => !past(one));
  }

  function bossDoes(): Doing {
    if (ending) return { stance: ending.won ? 'beaten' : 'won' };
    const state = fight?.state;
    const foe = state?.foes[0];
    const current = coming.at(-1);
    const stance: Doing['stance'] = !foe ? 'idle' : foe.brokenFor > 0 ? 'broken' : (foe.readyFor ?? 0) > 0 ? 'ready' : foe.openFor > 0 ? 'open' : 'idle';
    if (!current) return { stance };
    const { def, began, lands } = current;
    return {
      stance,
      acting: { motion: def.motion, light: def.weight === 'minor', since: clock - began, until: lands - clock, hits: def.hits.length ? def.hits.map((hit) => hit.at / TICKS_PER_SECOND) : [0] },
    };
  }

  function finish(since: number): void {
    if (!ending) return;
    const { won } = ending;
    if (won) {
      if (ending.salvos === 0 && since > 0.5) {
        ending.salvos = 1;
        feel.flare = 1;
        feel.shake = 1;
        feel.rage = 2;
        for (const [reach, length] of [[7, 0.9], [11, 1.6], [15, 2.4]] as const) ripple([bossAt.x, bossAt.y], bossAt.scale * reach, length, WARM, 1.3, 6);
        sparks.burst([bossAt.x, bossAt.y], few(120), bossAt.scale * 9, clock, 2.2, WARM, 14, 1.3);
      }
      while (ending.salvos > 0 && ending.salvos < 40 && since > 0.8 + ending.salvos * 0.08) {
        const share = ending.salvos++ / 40;
        for (let i = 0; i < few(5); i++) {
          const x = bossAt.x + sparks.random(-1, 1) * bossAt.scale * 4;
          const y = bossAt.y + bossAt.scale * (-4 + 11 * share + sparks.random(-1.5, 1.5));
          sparks.fly({ from: [x, y], to: [x + sparks.random(-60, 60), size.height + 40], start: clock, length: sparks.random(1.4, 2.8), color: sparks.random() < 0.6 ? WARM : partColor(fight!.loadout.row[i % 4]!), size: sparks.random(8, 20), light: 1.2, bow: sparks.random(-60, 60) });
        }
      }
    } else if (ending.salvos === 0) {
      ending.salvos = 1;
      feel.shake = 0.8;
      ripple(heart(), 100, 1, RED, 0.9, 5);
      const [x, y] = heart();
      for (let i = 0; i < few(46); i++) {
        sparks.fly({ from: [x + sparks.random(-14, 14), y + sparks.random(-30, 26)], to: chest(), start: clock + sparks.random(0, 0.5), length: sparks.random(0.9, 1.4), color: WARM, size: sparks.random(6, 13), light: 1, bow: sparks.random(-60, 60) });
      }
    }
    if (since > (won ? WON : LOST)) ending.done();
  }

  function update(time: number, delta: number): void {
    calmTime += delta * (stage.calm ? 0.35 : 1);
    feel.dim = follow(feel.dim, paused ? 1 : 0, 8, delta);
    circles.rotation.z = follow(circles.rotation.z, feel.turn * (Math.PI / 12), 1.8, delta);
    if (!paused) swingTime += delta;
    if (!fight) { placeCamera(time); return; }
    const step = paused ? 0 : delta;
    clock += step;
    if (arrived && clock >= 0) { arrived(); arrived = undefined; }
    for (const one of later.filter(({ at }) => at <= clock)) one.run();
    later = later.filter(({ at }) => at > clock);
    releaseAll();
    for (const [type, drip] of dripping) {
      if (clock - drip.since < 0.8) continue;
      dripping.delete(type);
      count(type, drip.amount, column(), 16, typeColor(type), 0.9);
    }

    const { state, boss } = fight;
    const since = ending ? clock - ending.from : -1;
    if (ending) finish(since);
    const foe = state?.foes[0];
    for (const [key, speed] of [['rage', 2.2], ['shake', 5.5], ['hurt', 4], ['flinch', 6], ['push', 4], ['shield', 6], ['flare', 1.4]] as const) {
      feel[key] = follow(feel[key], 0, speed, step);
    }
    lights.forEach((light, i) => { lights[i] = follow(light, 0, 4, step); });
    const guarding = (state?.guardFor ?? 0) > 0 && !ending;
    feel.dome = follow(feel.dome, guarding ? 0.75 : 0, guarding ? 14 : 7, step);
    const dodging = ((state?.evadeFor ?? 0) > 0 || act.what === 'dodge' && clock < act.until) && !ending;
    feel.dodge = follow(feel.dodge, dodging ? side * (1 + 0.16 * Math.sin(clock * 9)) : 0, 15, step);
    feel.hp = follow(feel.hp, ending ? (ending.won ? 1 : 0) : state ? state.hp / state.maxHp : 1, 7, step);
    feel.open = follow(feel.open, foe && foe.openFor > 0 ? 1 : 0, 9, step);
    feel.ready = follow(feel.ready, foe && (foe.readyFor ?? 0) > 0 && !ending ? 1 : 0, 11, step);

    const shown = smooth(-ARRIVAL * 0.7, -0.1, clock);
    const breath = stage.calm ? 0.35 : 1;
    if (boss) {
      const threat = coming.at(-1);
      const loom = threat && threat.lands > clock && threat.def.weight !== 'minor' ? clamp(1 - (threat.lands - clock) / (threat.lands - threat.began)) : 0;
      boss.update(calmTime);
      boss.act(bossDoes(), swingTime, step);
      boss.setFocus(clock < 0 ? 0 : 1);
      boss.setGone(ending?.won ? smooth(0.7, 4.2, since) : clock < 0 ? 1 - smooth(-ARRIVAL, -0.15, clock) : 0);
      boss.setRage(feel.rage + 0.55 * loom * (threat?.def.weight === 'deadly' ? 1.6 : 1) + 0.5 * feel.ready);
      // Without joints of his own he still leans back for a blow and comes at you with it.
      const whole = boss.spot('strike', spot) ? 0.3 : 1;
      boss.group.rotation.set((-0.12 * loom + 0.16 * feel.push) * whole * breath - 0.07 * feel.flinch, 0.05 * feel.flinch * Math.sin(clock * 30) * breath, 0);
      boss.group.position.z = (2 * feel.push - 0.8 * loom) * whole * breath - 0.6 * feel.flinch;
      boss.group.updateMatrixWorld();
    }
    placeCamera(time);

    marks.clear(calmTime);
    front.clear(calmTime);
    for (const { x, y, start, length, reach, width, color, light } of ripples) {
      const t = (clock - start) / length;
      const radius = reach * (1 - (1 - t) ** 2.4) + 2;
      if (t >= 0 && t < 1) marks.ring(x, y, radius, Math.min(radius * 0.08, width * (1 - 0.5 * t)), color, light * (1 - t) ** 1.5);
    }
    ripples = ripples.filter(({ start, length }) => clock < start + length);
    if (!ending) for (const one of coming) drawWarning(one);
    drawBossState(state, step);
    drawYou(state, shown, since);
    drawBolts();
    drawShots(step);
    for (const { value, x, y, start, size: big, color, light } of counts) {
      const t = (clock - start) / 0.95;
      const pop = 1 + 0.35 * smooth(0.12, 0, t);
      front.number(value, x, y + 14 * (1 - (1 - t) ** 2), big * pop, color, smooth(1, 0.65, t), light);
    }
    counts = counts.filter(({ start }) => clock < start + 0.95);
    marks.commit();
    front.commit();
    sparks.update(clock, dots);

    // You.
    const what: Act = ending ? (ending.won ? (since > 0.4 ? 'cheer' : 'cast') : 'kneel') : dodging ? 'dodge' : guarding ? 'guard' : clock < act.until ? act.what : 'stand';
    const figure = body.figure(what, what === 'swing' ? swingSide : side, clock, step);
    const light = (0.14 + 0.32 * Math.sqrt(feel.hp) + 0.4 * feel.flare) * shown;
    const x = you.x + feel.dodge * 54;
    walker.show(x, you.y, HEIGHT, figure, light, clamp(feel.hurt), calmTime);
    ghosts.forEach((ghost, i) => {
      const left = Math.abs(feel.dodge) * (0.3 - 0.13 * i);
      ghost.mesh.visible = left > 0.02;
      if (ghost.mesh.visible) ghost.show(you.x + feel.dodge * (34 - 24 * i), you.y, HEIGHT, figure, left * light * 0.8, 0, calmTime);
    });
    net.material.opacity = (0.3 + 0.2 * feel.flare) * shown * (ending?.won ? 1 - smooth(1, 3, since) : 1);

    const threat = coming.find((one) => one.lands > clock && one.def.weight === 'deadly');
    aura.color.lerp(threat ? RED : new Color(GOLD), 1 - Math.exp(-3 * delta));
    aura.strength = (0.05 + 0.04 * feel.rage + 0.05 * feel.open + 0.16 * feel.flare + (threat ? 0.05 : 0)) * shown;
    ground.color.copy(feel.hurt > 0.2 ? RED : WARM);
    ground.strength = (0.03 + 0.08 * feel.hurt) * shown;
    look.exposure = LOOK.exposure * (1 + 0.4 * feel.flare) * (1 - 0.28 * feel.dim);
  }

  function placeCamera(time: number): void {
    const { distance, middle } = camera.userData as { distance: number; middle: number };
    const swing = Math.sin(time * 0.13) * (stage.calm ? 0.015 : 0.05);
    const shake = stage.calm || paused ? 0 : feel.shake * 0.2;
    camera.position.set(
      Math.sin(swing) * distance + Math.sin(clock * 61) * shake, middle + 0.6 + Math.sin(clock * 47) * shake, Math.cos(swing) * distance,
    );
    camera.lookAt(0, middle, 0);
    camera.updateMatrixWorld();
    backdrop.turn.set(swing * 0.5, 0);
  }

  const stageScene: StageScene = {
    scene, camera, look, update,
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

  function clear(): void {
    if (fight?.boss) scene.remove(fight.boss.group);
    fight = undefined;
    ending?.done();
    ending = undefined;
    arrived?.();
    arrived = undefined;
    coming = [];
    shots = [];
    bolts = [];
    ripples = [];
    counts = [];
    later = [];
    dripping.clear();
    sparks.clear();
    lights.fill(0);
    tossed = undefined;
    trailAt = chargeAt = statusAt = 0;
    act = { what: 'stand', until: 0 };
    side = 1;
    paused = false;
    Object.assign(feel, { rage: 0, shake: 0, hurt: 0, flinch: 0, push: 0, dome: 0, dodge: 0, shield: 0, hp: 1, flare: 0, turn: 0, ready: 0, open: 0 });
  }

  async function figureFor(name: string): Promise<BossFigure | undefined> {
    if (kept?.name === name) return kept.figure;
    try {
      const figure = createBossFigure(name, await loadBossModel(name));
      kept?.figure.dispose();
      kept = { name, figure };
      return figure;
    } catch (error) {
      // You can still fight what you cannot see: the warnings and the ring do not need him.
      console.warn(error);
      return undefined;
    }
  }

  function tap(event: PointerEvent): void {
    const state = fight?.state;
    if (!state || state.foes.length < 2 || !fight?.boss || listeners.size === 0) return;
    const box = stage.canvas.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, box.bottom - event.clientY];
    const near = state.foes.map((foe, i) => {
      const [fx, fy] = project(fight!.boss!.group.localToWorld(fight!.boss!.strikePoint(i, spot)));
      return { foe, away: Math.hypot(fx - x, fy - y) };
    }).filter(({ foe }) => foe.hp > 0).sort((a, b) => a.away - b.away)[0];
    if (near && near.away < 56) for (const listener of listeners) listener(near.foe.id);
  }
  stage.canvas.addEventListener('pointerdown', tap);

  layout();
  return {
    scene: stageScene,
    async begin({ opponent, loadout, model }) {
      const mine = ++round;
      clear();
      const boss = model ? await figureFor(model) : undefined;
      if (mine !== round) return;
      fight = {
        opponent, loadout, boss, state: undefined,
        attacks: new Map(opponent.attacks.map((attack) => [attack.id, attack])),
        abilities: new Map(loadout.abilities.flat().map((ability) => [ability.id, ability])),
      };
      net.visible = model === 'tennis-player';
      if (boss) scene.add(boss.group);
      clock = -ARRIVAL;
      layout();
      await new Promise<void>((resolve) => { arrived = resolve; });
    },
    update(state, events) {
      if (!fight) return;
      const before = fight.state;
      fight.state = state;
      // He may have become slower or quicker since the warning.
      for (const one of coming) {
        const now = state.coming.find((other) => other.attack === one.def.id && other.foe === one.foe && !other.planned);
        if (now && one.gone === 0) one.lands = clock + now.lands / TICKS_PER_SECOND;
      }
      if ((before?.evadeFor ?? 0) <= 0 && state.evadeFor > 0) {
        side = side === 1 ? -1 : 1;
        sparks.burst([you.x, you.y + 14], few(12), 50, clock, 0.4, WHITE, 8);
      }
      let hits = 0;
      for (const event of events) {
        react(event, state, event.type === 'damage' ? hits++ : 0);
      }
    },
    setPaused(next) { paused = next; },
    end(won) {
      if (!fight) return Promise.resolve();
      ending?.done();
      coming = [];
      shots = [];
      bolts = [];
      return new Promise((resolve) => {
        let told = false;
        ending = { won, from: clock, salvos: 0, done: () => { if (!told) { told = true; resolve(); } } };
        paused = false;
      });
    },
    skip() {
      if (arrived) { clock = 0; return; }
      if (!ending) return;
      ending.from = Math.min(ending.from, clock - (ending.won ? WON : LOST) - 0.01);
      ending.salvos = 99;
      ending.done();
      sparks.clear();
      later = [];
      ripples = [];
      counts = [];
    },
    onTapFoe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    setInsets(next) {
      insets = { ...next };
      layout();
    },
    dispose() {
      round++;
      clear();
      stage.canvas.removeEventListener('pointerdown', tap);
      kept?.figure.dispose();
      for (const thing of [marks, front, sparks, walker, ...ghosts, backdrop]) thing.dispose();
      for (const thing of [circles, net]) { thing.geometry.dispose(); thing.material.dispose(); }
      listeners.clear();
    },
  };
}

/** The net of a tennis court between him and you, from -1 to 1 across. */
function createNet(): LineSegments<BufferGeometry, LineBasicMaterial> {
  const points: number[] = [];
  const top = (x: number): number => 0.1 + 0.05 * x * x;
  const bottom = -0.14;
  const columns = 46;
  for (let i = 0; i < columns; i++) {
    const [a, b] = [i, i + 1].map((n) => (n / columns) * 2.3 - 1.15) as [number, number];
    for (const lift of [0, 0.006, 0.012]) points.push(a, top(a) + lift, 0, b, top(b) + lift, 0);
    for (let row = 1; row < 7; row++) {
      const share = row / 7;
      points.push(a, top(a) + (bottom - top(a)) * share, 0, b, top(b) + (bottom - top(b)) * share, 0);
    }
    points.push(a, top(a), 0, a, bottom, 0);
  }
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3));
  const net = new LineSegments(geometry, new LineBasicMaterial({ color: new Color('#9fb4ff'), transparent: true, opacity: 0, blending: AdditiveBlending, depthTest: false, depthWrite: false }));
  net.frustumCulled = false;
  return net;
}
