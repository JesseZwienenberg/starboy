/**
 * The fight as you see it: the boss and his attacks, the blows both ways, and you. The screens own the fight itself.
 *
 * A turn shows one thing after the other: your move, your plain attack, his blow. Each gets one number and at most
 * one ring, and while you choose nothing is on the screen but the two of you, him ready for what he will do.
 */
import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, PerspectiveCamera, Scene, Vector3,
} from 'three';
import { createBossFigure, flightOf, loadBossModel, type BossFigure, type Doing } from '../bosses/index.ts';
import { TICKS_PER_SECOND, TICKS_PER_TURN } from '../contracts/fight/index.ts';
import type {
  AbilityDef, AttackDef, ComingAttack, DamageType, FightEvent, FightLoadout, FightState, FoeId, OpponentDef,
} from '../contracts/fight/index.ts';
import type { FightView } from '../contracts/fight/view.ts';
import type { Stage, StageLook, StageScene } from '../contracts/view.ts';
import { GOLD } from '../sky/palette.ts';
import { Backdrop, type Aura } from '../sky/stage/index.ts';
import { createCircles } from './circles.ts';
import { partColor, STATUS_TYPE, typeColor, WARM } from './colors.ts';
import { FigureSky } from './figure-sky.ts';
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
const BOLT = 0.26;
/** Points of light behind it. */
const TAIL = 12;
/** What the engine calls your plain attack, and a status that keeps working. */
const BASIC = 'basic';
const STATUS = 'status';
/** Seconds a number stays. Hits that arrive in that time are added to it. */
const STAYS = 1.25;
/** Room for the line under the warning, the rise of a number and half its height. */
const BELOW_WORDS = 24 + 14 + 18;
/** While you choose, the screens put a card over the bottom of the picture. His face stays above it. */
const CARD = 150;
/** During the turn they say there in a few words what happened. You stand above that. */
const WORDS = 62;
/** He waits with his arm already back: this share of the windup is done. The rest takes so many seconds. */
const HELD = 0.7;
const strikesIn = (def: AttackDef): number => (def.weight === 'minor' ? 0.45 : 0.8);
/** A boss who had to be made again to move. The old one stays for the old game. */
const MODELS: Readonly<Record<string, string>> = { 'the-wall': 'the-wall-fight' };
/** The tick of a turn at which he does what he does, as he shows it: the middle of the turn. */
const HIS_MOMENT = 20;
/** Seconds the fight belongs to him when he changes. */
const TURNING = 1.8;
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

/** What he does this turn. Times on the clock of the view. */
interface Coming {
  def: AttackDef;
  foe: FoeId;
  lands: number;
  /** How many of its hits have left him. */
  gone: number;
  /** What it piled up on him has been counted. */
  stacked?: true;
}
/** Something he sent your way. */
interface Shot { def: AttackDef; type: DamageType; from: Spot; start: number; length: number; bow: number; big: number; met?: boolean }
/** Your plain attack on its way. */
interface Bolt { from: Spot; to: Spot; start: number; color: Color }
interface Ripple { x: number; y: number; start: number; length: number; reach: number; width: number; color: Color; light: number }
type Sum = 'move' | 'plain' | 'hurt' | 'healed';
interface Count { value: number; x: number; y: number; start: number; size: number; color: Color; light: number }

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
  circles.material.opacity = 0.13;
  const net = createNet();
  const road = createRoad();
  const figures = new FigureSky();
  const plane = new Group();
  const marks = new Marks();
  const front = new Marks();
  const sparks = new Sparks();
  const walker = new Walker();
  const ghosts = [new Walker(), new Walker()];
  const body = new Fighter();
  net.renderOrder = road.renderOrder = 20;
  marks.mesh.renderOrder = 21;
  for (const ghost of ghosts) ghost.mesh.renderOrder = 22;
  walker.mesh.renderOrder = 23;
  front.mesh.renderOrder = 24;
  sparks.points.renderOrder = 25;
  plane.add(net, road, marks.mesh, ...ghosts.map((ghost) => ghost.mesh), walker.mesh, front.mesh, sparks.points);
  camera.add(plane);
  scene.add(backdrop.object, circles, figures.group);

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

  let coming: Coming | undefined;
  let shots: Shot[] = [];
  let bolts: Bolt[] = [];
  let ripples: Ripple[] = [];
  const counts = new Map<Sum, Count>();
  let later: { at: number; run(): void }[] = [];
  let act: { what: Act; until: number } = { what: 'stand', until: 0 };
  let side: 1 | -1 = 1;
  let swingSide: 1 | -1 = 1;
  let trailAt = 0;
  /** Seconds left of the moment he changes. It goes on while you choose. */
  let turning = 0;
  /** What he stacked on himself falls off at this time. */
  let stackedUntil = -Infinity;
  /** How many turns he still gathers, and how far that has come. */
  let gathered = 0;
  const feel = { rage: 0, shake: 0, hurt: 0, flinch: 0, push: 0, dome: 0, dodge: 0, shield: 0, hp: 1, flare: 0, turn: 0, ready: 0, open: 0, dim: 0, poised: 0, fury: 0, gather: 0 };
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
    // From his chin to the top of his weapon has to fit above the card, if there is room for that at all.
    const [chin, top] = (fight?.boss?.look.face ?? [0.515, 0.82]).map((share) => share * tall) as [number, number];
    const card = insets.bottom + CARD + 6;
    const above = roof - card;
    const fits = above > 70;
    const scale = Math.max(8, Math.min(width / (2 * halfWidth), (roof - bottom) / (tall - sunk), fits ? above / (top - chin) : Infinity));
    const low = bottom + Math.max(0, roof - bottom - scale * (tall - sunk)) * 0.5 - sunk * scale;
    const foot = fits ? roof - top * scale : low;
    Object.assign(bossAt, { x: width / 2, y: foot + tall * 0.44 * scale, scale, floor: Math.max(you.y, foot) });
    const distance = height / (2 * HALF * scale);
    camera.userData = { distance, middle: (height / 2 - foot) / scale };
    camera.near = Math.min(distance * 0.1, PLANE * 0.8);
    camera.far = distance + 60;
    camera.updateProjectionMatrix();
    circles.position.set(0, tall * 0.5, -10);
    figures.group.position.set(0, tall * 0.62, -9);
    figures.group.scale.setScalar((width / 2 / scale) * ((distance + 9) / distance));
    Object.assign(you, { x: width / 2, y: bottom + (fits ? WORDS : 0) });
    net.position.set(width / 2, you.y + HEIGHT * 0.5, 0);
    net.scale.setScalar(width / 2);
    road.position.copy(net.position);
    road.scale.copy(net.scale);
    const up = (y: number): number => (y - height / 2) / (height / 2);
    aura.y = up(bossAt.y);
    aura.radius = Math.max(0.45, (6 * scale) / (height / 2));
    ground.y = up(you.y + 20);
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
  /** Never more than one ring at him and one at you: the larger one wins. */
  const ripple = (at: Spot, reach: number, length: number, color: Color, light = 1, width = 3): void => {
    const his = (y: number): boolean => y > you.y + HEIGHT * 1.5;
    const other = ripples.find(({ y }) => his(y) === his(at[1]));
    if (other && other.reach > reach && clock < other.start + other.length * 0.6) return;
    ripples = ripples.filter((one) => one !== other);
    ripples.push({ x: at[0], y: at[1], start: clock, length, reach, color, light, width });
  };
  const soon = (after: number, run: () => void): void => { later.push({ at: clock + after, run }); };
  const doing = (what: Act, length: number): void => { act = { what, until: clock + length }; };
  const count = (kind: Sum, value: number, at: Spot, sizeOf: number, color: Color, light = 1): void => {
    if (value < 0.5) return;
    const now = counts.get(kind);
    const sum = value + (now ? now.value : 0);
    const half = String(Math.round(sum)).length * sizeOf * 0.34 + 6;
    counts.set(kind, {
      value: sum, start: clock, light, color: now && now.size > sizeOf ? now.color : color, size: Math.max(sizeOf, now?.size ?? 0),
      x: clamp(at[0], half, size.width - half), y: Math.min(size.height - insets.top - BELOW_WORDS, at[1]),
    });
  };
  /** Numbers stand beside him, or they would hide what he is doing: your move above, your plain attack below. */
  const beside = (kind: 'move' | 'plain'): Spot => [bossAt.x + bossAt.scale * 5.4, bossAt.y + bossAt.scale * (kind === 'move' ? 3 : fight?.boss?.fists ? 1.1 : -0.6)];

  /** Your light flies to him; what it does shows when it arrives. */
  function send(color: Color, weight: number, tail: number, land: (at: Spot) => void): void {
    const from: Spot = [heart()[0] + 14 * side, heart()[1] + 26];
    const to = chest();
    sparks.comet({ from, to, start: clock, length: REACH, color, size: 12 + 12 * weight, light: 1.1 + 0.5 * weight, bow: sparks.random(-34, 34) }, few(tail));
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
    soon(BOLT, () => {
      sparks.burst(to, few(6), 30, clock, 0.35, color, 8);
      feel.flinch = Math.max(feel.flinch, 0.18);
      count('plain', event.amount, beside('plain'), 20, color.clone().lerp(WHITE, 0.45), 0.9);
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
        front.glow(x, y, 6 + 12 * fade, color, 0.2 + 0.6 * fade);
        front.glow(x, y, 3 + 4 * fade, WHITE, fade);
        if (i === 0) front.star(x, y, 26, WHITE, 1.5);
      }
    }
    bolts = bolts.filter(({ start }) => clock < start + BOLT * 1.4);
  }

  function hitBoss(event: Extract<FightEvent, { type: 'damage' }>, from: number): void {
    const color = typeColor(event.damage);
    const total = fight!.state?.foes.reduce((sum, foe) => sum + foe.maxHp, 0) ?? 20000;
    const weight = clamp((event.amount / total) * 40);
    const land = (at: Spot): void => {
      sparks.burst(at, few(4 + 8 * weight), 30 + 40 * weight, clock, 0.45, color, 8 + 3 * weight, 0.9);
      if (event.crit) ripple(at, 48, 0.4, WHITE, 0.9);
      feel.flinch = Math.max(feel.flinch, 0.3 + weight + (event.crit ? 0.35 : 0));
      const hard = event.resisted === 'strong';
      count('move', event.amount, beside('move'), event.crit ? 44 : 38, event.crit ? WHITE : color.clone().lerp(WHITE, hard ? 0 : 0.35), hard ? 0.7 : 1.15);
      // He stands ready: part of it bounces off his racket.
      if (feel.ready > 0.5) sparks.burst(on('strike'), few(10), 50, clock, 0.4, RED, 10, 1.2);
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
        const color = partColor(ability?.element ?? fight!.loadout.row[event.slot === 'burst' ? 3 : event.slot.place]!);
        if (bursts) {
          doing('cast', 0.9);
          feel.flare = 0.6;
          for (let i = 0; i < 3; i++) sparks.comet({ from: heart(), to: chest(0.4), start: clock + i * 0.05, length: REACH + 0.05, color: i % 2 ? WHITE : color, size: 28, light: 1.6, bow: (i - 1) * 50 }, few(12));
          soon(REACH, () => {
            feel.shake = 0.6;
            feel.flinch = 1.4;
            ripple([bossAt.x, bossAt.y], bossAt.scale * 6, 0.7, color, 1.1, 5);
            sparks.burst([bossAt.x, bossAt.y], few(30), bossAt.scale * 6, clock, 0.9, color, 11, 1.1);
          });
          break;
        }
        const does = (what: string): boolean => ability?.steps.some((step) => step.do === what) ?? false;
        if (does('damage')) doing(ability!.tags.includes('strike') ? 'strike' : 'cast', ability!.tags.includes('heavy') ? 0.6 : 0.45);
        else if (!does('evade') && !does('guard')) { doing('cast', 0.6); ripple([you.x, you.y + 12], 60, 0.6, color, 0.7); }
        break;
      }
      case 'damage': {
        if (event.ability === BASIC) { plainAttack(event); break; }
        // What a status goes on doing shows in his bar, not as one more number.
        if (event.ability && event.ability !== STATUS) hitBoss(event, order * 0.055);
        break;
      }
      case 'answered': {
        const shot = arriving(event.attack);
        const at = heart();
        if (event.how === 'evaded') {
          if (shot) shot.met = true;
          if (state.evadeFor <= 0 && !dodging()) { side = side === 1 ? -1 : 1; doing('dodge', 0.3); }
        } else if (event.how === 'guarded') {
          shots = shots.filter((one) => one !== shot);
          feel.dome = 1.5;
          sparks.burst([at[0], at[1] + 28], few(10), 56, clock, 0.45, WARM, 9, 1.1);
          const back = on('strike');
          sparks.comet({ from: [at[0], at[1] + 28], to: back, start: clock, length: 0.3, color: WARM, size: 15, light: 1.2, bow: 40 }, few(8));
        } else {
          if (coming?.def.id === event.attack) coming = undefined;
          sparks.burst(on('strike'), few(16), 60, clock, 0.6, WHITE, 10, 1.1);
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
          feel.shake = Math.max(feel.shake, 0.1 + 0.6 * pain);
          if (state.evadeFor <= 0 && state.guardFor <= 0) doing('hurt', 0.35 + 0.35 * pain);
          count('hurt', event.hp, [at[0] + 104, at[1] + 6], 34 + 8 * pain, RED, 1.35);
          sparks.burst(at, few(5 + 10 * pain), 40 + 30 * pain, clock, 0.5, color, 9);
        }
        if (event.stopped.shield) { feel.shield = 1.4; }
        if (event.stopped.guard) feel.dome = 1.4;
        break;
      }
      case 'healed': {
        if (event.hp < state.maxHp * 0.03) break;
        const [x, y] = heart();
        count('healed', event.hp, [x - 104, y + 6], 26, HEAL, 1.1);
        for (let i = 0; i < few(8); i++) {
          const dx = sparks.random(-26, 26);
          sparks.fly({ from: [x + dx, you.y - 4], to: [x + dx * 0.4, y + sparks.random(20, 60)], start: clock + sparks.random(0, 0.3), length: 0.7, color: HEAL, size: sparks.random(6, 12), light: 1 });
        }
        break;
      }
      case 'shieldBroken':
        sparks.burst(heart(), few(18), 80, clock, 0.6, SHIELD, 10, 1.1);
        ripple(heart(), 80, 0.5, SHIELD, 1, 4);
        break;
      case 'shieldBack':
        feel.shield = 1;
        break;
      case 'reaction': {
        soon(REACH, () => {
          feel.flinch = Math.max(feel.flinch, 0.9);
          ripple([bossAt.x, bossAt.y], bossAt.scale * 5, 0.7, WARM, 1, 4);
          sparks.burst([bossAt.x, bossAt.y], few(18), bossAt.scale * 5, clock, 0.8, WARM, 10, 1.1);
        });
        break;
      }
      case 'broken':
        if (coming?.foe === event.foe) coming = undefined;
        feel.shake = 0.6;
        feel.flinch = 1.5;
        ripple([bossAt.x, bossAt.y], bossAt.scale * 6, 0.8, WARM, 1.2, 5);
        sparks.burst([bossAt.x, bossAt.y], few(26), bossAt.scale * 6, clock, 0.9, WARM, 11, 1.1);
        break;
      case 'figure': {
        const made = fight!.loadout.figures?.find(({ id }) => id === event.figure);
        if (made) figures.show(made.recipe, clock);
        break;
      }
      case 'phase':
        // With figures it already happened, while you were choosing.
        if (fight!.loadout.figures) break;
        feel.rage = 1.8;
        feel.shake = 0.7;
        feel.turn += 3;
        ripple([bossAt.x, bossAt.y], bossAt.scale * 8, 1.2, RED, 1, 5);
        sparks.burst([bossAt.x, bossAt.y], few(24), bossAt.scale * 6, clock, 1.2, RED, 10);
        break;
    }
  }

  const lastHit = ({ def, lands }: Coming): number => lands + (def.hits.at(-1)?.at ?? 0) / TICKS_PER_SECOND;
  /** You step aside when it matters, not from the moment you chose to. */
  const dodging = (): boolean => !ending && ((act.what === 'dodge' && clock < act.until)
    || ((fight?.state?.evadeFor ?? 0) > 0 && coming !== undefined && coming.def.hits.length > 0 && clock > coming.lands - 0.3 && clock < lastHit(coming) + 0.3));

  /** He changes for good. It shows at once, also while you choose; the engine reports it only with your next move. */
  const changesNow = (before: FightState | undefined, state: FightState): boolean =>
    fight?.loadout.figures !== undefined && before !== undefined && state.phase > before.phase;

  /** What he piled up stays on him for as long as it protects him. */
  function stack(): void {
    if (!coming || clock < lastHit(coming) - 0.05 || coming.stacked) return;
    coming.stacked = true;
    const { always = [], onLand = [], hits } = coming.def;
    for (const step of hits.length > 0 ? always : [...always, ...onLand]) {
      if (step.do === 'armorFoe') stackedUntil = Math.max(stackedUntil, clock + step.ticks / TICKS_PER_SECOND);
    }
  }

  /** Follows what the engine says comes next, once the attack before it is over. */
  function expect(next: ComingAttack | undefined): void {
    if (coming && clock <= lastHit(coming) + 0.7) {
      if (next && next.attack === coming.def.id && next.foe === coming.foe && coming.gone === 0 && clock < coming.lands) coming.lands = clock + next.lands / TICKS_PER_SECOND;
      return;
    }
    const def = next && fight!.attacks.get(next.attack);
    if (def) coming = { def, foe: next.foe, lands: clock + next.lands / TICKS_PER_SECOND, gone: 0 };
    else coming = undefined;
  }

  /** Seconds between his movement and you being hit. */
  const flightFor = ({ motion, weight }: AttackDef): number => {
    const acting = { motion, light: weight === 'minor' };
    return fight?.boss?.flight(acting) ?? flightOf(acting);
  };
  const breathes = ({ motion }: AttackDef): boolean => motion === 'breath' || motion === 'beam';
  /** Where an attack leaves him: his weapon, his fist, or the mouth of one who strikes with his fists. */
  const source = (def: AttackDef): Spot => on(fight?.boss?.fists && breathes(def) ? 'free' : 'strike');

  /** Turns he still only gathers, if he does. He goes one further in the middle of a turn, when he would have struck. */
  const gathersFor = ({ def, lands }: Coming): number =>
    (def.gathers ? Math.max(0, Math.round(((lands - clock) * TICKS_PER_SECOND - HIS_MOMENT) / TICKS_PER_TURN)) : 0);

  /** Shows that he took one more turn of strength: light is drawn into his fist. */
  function gather(): void {
    const left = coming && !ending ? gathersFor(coming) : 0;
    if (coming && left > 0 && left < gathered) {
      const at = source(coming.def);
      const color = typeColor(coming.def.hits[0]?.type ?? 'impact');
      for (let i = 0; i < few(16); i++) {
        const angle = sparks.random(0, 6.283), far = sparks.random(60, 110);
        sparks.fly({ from: [at[0] + Math.cos(angle) * far, at[1] + Math.sin(angle) * far], to: at, start: clock + sparks.random(0, 0.35), length: 0.55, color, size: sparks.random(8, 14), light: 1.1, dies: true });
      }
    }
    gathered = left;
  }

  /** A fist or a whole arm: nothing flies, the ground at your feet breaks up. */
  function pound(def: AttackDef, wait: number): void {
    const from = source(def);
    const heavy = def.weight === 'deadly' ? 1.5 : def.weight === 'minor' ? 0.5 : 1;
    const sweeps = def.motion === 'sweep' || def.motion === 'swing';
    soon(wait, () => {
      const at: Spot = [you.x, you.y + 4];
      feel.shake = Math.max(feel.shake, 0.4 * heavy);
      ripple(at, 80 * heavy, 0.5, WARM, 0.7, 4);
      for (let i = 0; i < few(18 * heavy); i++) {
        const way = sparks.random(-1, 1);
        const start: Spot = sweeps ? [at[0] - 150 + 300 * (i / (18 * heavy)), at[1] + sparks.random(-6, 10)] : [at[0] + way * 34, at[1]];
        sparks.fly({
          from: start, to: [start[0] + (sweeps ? 60 : way * 80), start[1] + sparks.random(-10, 26)], start: clock + (sweeps ? 0.12 * (i / (18 * heavy)) : 0),
          length: sparks.random(0.45, 0.8), color: i % 3 ? WARM : WHITE, size: sparks.random(6, 13), light: 0.9, bow: sparks.random(-40, 40), dies: true,
        });
      }
    });
    for (let i = 0; i < few(7); i++) sparks.fly({ from, to: [you.x + sparks.random(-40, 40), you.y + sparks.random(0, 20)], start: clock, length: wait + 0.06, color: WARM, size: 16, light: 0.8, dies: true });
  }

  /** Heat rolls over you as one broad wave. */
  function blow(type: DamageType, from: Spot, length: number): void {
    const color = typeColor(type);
    for (let i = 0; i < few(26); i++) {
      const aside = sparks.random(-1, 1);
      sparks.fly({ from: [from[0] + aside * 8, from[1]], to: [you.x + aside * 130, you.y + sparks.random(-14, 40)], start: clock + sparks.random(0, 0.12), length: length + sparks.random(0, 0.25), color, size: sparks.random(22, 40), light: 0.45, dies: true });
    }
  }

  /** Lets go of what he struck, a little before it lands on you. */
  function release(one: Coming): void {
    const { def, lands } = one;
    if (def.hits.length === 0) return;
    const light = def.weight === 'minor';
    const flight = flightFor(def);
    while (one.gone < def.hits.length && clock >= lands + def.hits[one.gone]!.at / TICKS_PER_SECOND - flight) {
      const hit = def.hits[one.gone]!;
      const from = source(def);
      const arrives = lands + hit.at / TICKS_PER_SECOND;
      if (fight?.boss?.fists) {
        one.gone++;
        feel.push = Math.max(feel.push, light ? 0.35 : 1);
        if (breathes(def)) blow(hit.type, from, Math.max(0.08, arrives - clock));
        else pound(def, Math.max(0.02, arrives - clock));
        continue;
      }
      const bow = def.motion === 'smash' ? 0 : light ? (one.gone % 2 ? 14 : -14) : 46;
      shots.push({ def, type: hit.type, from, start: clock, length: Math.max(0.08, arrives - clock), bow, big: light ? 0.55 : def.weight === 'deadly' ? 1.5 : 1 });
      one.gone++;
      const color = typeColor(hit.type);
      sparks.burst(from, few(light ? 4 : 12), light ? 26 : 50, clock, 0.4, color, light ? 8 : 10, 1.1);
      if (!light) feel.push = 1;
      else feel.push = Math.max(feel.push, 0.35);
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
      // It waits at your side for the word of the engine: past you, against your guard, or home.
      const over = clock - shot.start - shot.length;
      const t = over > 0 && over < 0.15 && !shot.met ? 1 : 1 + over / shot.length;
      const [x, y] = placeOf(shot, t);
      const color = typeColor(shot.type);
      const grown = (0.4 + 0.6 * Math.min(1.4, t)) * shot.big;
      const fade = 1 - smooth(1.1, 1.5, t);
      front.glow(x, y, 40 * grown, color, fade);
      front.star(x, y, 28 * grown, WHITE, 1.4 * fade);
      if (trail) {
        sparks.fly({ from: [x, y], to: [x + sparks.random(-6, 6), y + sparks.random(4, 18)], start: clock, length: 0.25 + 0.15 * shot.big, color, size: 18 * grown, light: 0.8, dies: true });
      }
    }
    shots = shots.filter((shot) => (clock - shot.start) / shot.length < 1.5);
  }

  /** His pose says what he will do; the light on his weapon says which damage it is and that it is about to come. */
  function drawWarning(one: Coming): void {
    const { def, lands } = one;
    const left = lands - flightFor(def) - clock;
    if (def.hits.length === 0 || left < 0 || !holds(one)) return;
    const near = Math.max(1 - clamp(left / strikesIn(def)), 0.8 * feel.gather);
    const at = source(def);
    marks.glow(at[0], at[1], 34 + 34 * near, typeColor(def.hits[0]!.type), 0.35 + 0.5 * near);
    if (def.motion === 'smash' && !fight?.boss?.fists) drawToss(left);
  }

  /** The ball for a smash lies in his free hand and goes up just before. Where it comes down is where he hits it. */
  function drawToss(left: number): void {
    const t = 1 - clamp(left / 0.6);
    if (t === 0 || !tossed) tossed = on('free');
    const [x, y] = tossed;
    const goal: Spot = [bossAt.x - 2.2 * bossAt.scale, bossAt.y + 9.2 * bossAt.scale];
    const at: Spot = [x + (goal[0] - x) * t, y + (goal[1] - y) * t + 4 * t * (1 - t) * bossAt.scale * 0.8];
    front.star(at[0], at[1], 18 + 6 * t, WHITE, 1.3);
    front.glow(at[0], at[1], 22, WARM, 0.7);
  }
  let tossed: Spot | undefined;

  /** Out of breath, or waiting for your blow: then he shows that, and winds up only at the last moment. */
  function holds({ def, foe, lands }: Coming): boolean {
    const his = fight?.state?.foes.find(({ id }) => id === foe);
    const busy = his !== undefined && (his.openFor > 0 || his.readyFor > 0);
    return !busy || clock > lands - flightFor(def) - strikesIn(def);
  }

  function drawBossState(state: FightState | undefined, delta: number): void {
    const foe = state?.foes.find(({ id }) => id === state.target) ?? state?.foes[0];
    if (!state || !foe || ending) return;
    const middle: Spot = [bossAt.x, bossAt.y];
    if (feel.open > 0.02 && foe.openFor > 0) {
      marks.glow(...middle, bossAt.scale * 5, WARM, (0.3 + 0.06 * Math.sin(calmTime * 3)) * feel.open);
    }
    if (foe.brokenFor > 0) {
      const [x, y] = [bossAt.x + bossAt.scale, bossAt.y + bossAt.scale * 3.6];
      for (let i = 0; i < 5; i++) {
        const angle = calmTime * 2 + (i / 5) * 6.283;
        front.star(x + Math.cos(angle) * bossAt.scale * 2, y + Math.sin(angle) * bossAt.scale * 0.6, 15, WARM, 1.1 + 0.4 * Math.sin(angle));
      }
    }
    if (feel.ready > 0.02) {
      const at = on('strike');
      // What you gave him to return makes it glow harder.
      const stored = clamp((foe.stored ?? 0) / (0.3 * state.maxHp));
      marks.glow(...at, bossAt.scale * (3.2 + 1.4 * stored), RED, (0.4 + 0.7 * stored) * feel.ready);
    }
    // Every status shows on him: a speck now and then.
    if (delta <= 0 || clock < statusAt) return;
    statusAt = clock + 0.35;
    for (const { status } of foe.statuses) {
      const color = typeColor(STATUS_TYPE[status]);
      {
        const from = chest(1.3);
        const falls = status === 'soaked' || status === 'cracked';
        const drift = status === 'drowsy' ? 26 : 9;
        sparks.fly({
          from, to: [from[0] + sparks.random(-drift, drift), from[1] + (falls ? -1 : 1) * sparks.random(24, 60)], start: clock,
          length: status === 'drowsy' ? 1.6 : 0.8, color, size: sparks.random(7, 11), light: 0.8, dies: true, bow: status === 'poisoned' ? sparks.random(-12, 12) : 0,
        });
      }
    }
  }
  let statusAt = 0;

  function drawYou(state: FightState | undefined, shown: number): void {
    const [x, y] = heart();
    if (state) {
      const share = state.maxShield > 0 ? state.shield / state.maxShield : state.shield > 0 ? 0.5 : 0;
      if (share > 0.01 && !ending) {
        if (feel.shield > 0.05) front.ring(x, y - 4, 52, 2 + feel.shield, SHIELD, 0.8 * feel.shield * shown);
        marks.glow(x, y - 4, 62, SHIELD, (0.08 + 0.12 * share + 0.4 * feel.shield) * shown);
      }
    }
    if (feel.dome > 0.02) {
      for (const [radius, reach] of [[56, 1.25], [61, 1.15]] as const) front.arc(x, y - 6, radius, 1, reach, WARM, 1.5 * Math.min(1.4, feel.dome) * shown);
      marks.glow(x, y + 24, 70, WARM, 0.4 * feel.dome * shown);
    }
  }

  function bossDoes(): Doing {
    if (ending) return { stance: ending.won ? 'beaten' : 'won' };
    const state = fight?.state;
    const foe = state?.foes[0];
    const stance: Doing['stance'] = !foe ? 'idle' : foe.brokenFor > 0 ? 'broken' : foe.readyFor > 0 ? 'ready' : foe.openFor > 0 ? 'open' : 'idle';
    const stones = clock < stackedUntil ? 4 : 0;
    if (turning > 0) return { stance: 'turned', stones };
    if (!coming || !holds(coming)) return { stance, stones };
    const { def, lands } = coming;
    const light = def.weight === 'minor';
    const left = gathersFor(coming);
    if (left > 0) return { stance, stones, gathering: 1 - left / (def.gathers! + 1) };
    const flight = flightFor(def);
    const windup = strikesIn(def) / (1 - HELD);
    const until = Math.min(lands - clock, strikesIn(def) + flight);
    return {
      stance, stones, holding: lands - clock > until,
      acting: { motion: def.motion, light, since: windup + flight - until, until, hits: def.hits.length ? def.hits.map((hit) => hit.at / TICKS_PER_SECOND) : [0] },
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
    swingTime += delta * (paused ? 0.5 : 1);
    if (!fight) { placeCamera(time); return; }
    const step = paused ? 0 : delta;
    clock += step;
    if (arrived && clock >= 0) { arrived(); arrived = undefined; }
    for (const one of later.filter(({ at }) => at <= clock)) one.run();
    later = later.filter(({ at }) => at > clock);
    if (coming) release(coming);
    gather();
    // Never in the middle of a blow.
    if (turning > 0 && !(coming && coming.gone > 0 && clock < lastHit(coming))) turning -= delta;
    // Nothing is left hanging in the air while you choose.
    if (paused && feel.dim > 0.95 && shots.length + bolts.length + later.length === 0) { ripples = []; counts.clear(); sparks.clear(); }

    const { state, boss } = fight;
    const since = ending ? clock - ending.from : -1;
    if (ending) finish(since);
    const foe = state?.foes[0];
    for (const [key, speed] of [['rage', 2.2], ['shake', 5.5], ['hurt', 4], ['flinch', 6], ['push', 4], ['shield', 6], ['flare', 1.4]] as const) {
      feel[key] = follow(feel[key], 0, speed, step);
    }
    const guarding = (state?.guardFor ?? 0) > 0 && !ending && !paused;
    const changed = fight.loadout.figures !== undefined && (state?.phase ?? 0) > 0 && !ending;
    feel.fury = follow(feel.fury, turning > 0 ? 1 : changed ? 0.4 : 0, turning > 0 ? 7 : 1.6, delta);
    feel.gather = follow(feel.gather, gathered > 0 ? 1 - gathered / ((coming?.def.gathers ?? 0) + 1) : 0, 5, delta);
    feel.dome = follow(feel.dome, guarding ? 0.6 : 0, guarding ? 14 : 7, delta);
    const aside = dodging();
    feel.poised = follow(feel.poised, (state?.evadeFor ?? 0) > 0 && !aside && !ending && !paused ? 1 : 0, 9, delta);
    feel.dodge = follow(feel.dodge, aside ? side : 0, 15, step);
    feel.hp = follow(feel.hp, ending ? (ending.won ? 1 : 0) : state ? state.hp / state.maxHp : 1, 7, step);
    feel.open = follow(feel.open, foe && foe.openFor > 0 ? 1 : 0, 9, delta);
    feel.ready = follow(feel.ready, foe && foe.readyFor > 0 && !ending ? 1 : 0, 11, delta);

    const shown = smooth(-ARRIVAL * 0.7, -0.1, clock);
    const breath = stage.calm ? 0.35 : 1;
    if (boss) {
      const loom = coming && coming.lands > clock && coming.def.weight !== 'minor' ? 0.3 + 0.7 * clamp(1 - (coming.lands - clock) / 1.2) : 0;
      boss.update(calmTime);
      boss.act(bossDoes(), swingTime, delta);
      boss.setFocus(clock < 0 ? 0 : 1);
      boss.setGone(ending?.won ? smooth(0.7, 4.2, since) : clock < 0 ? 1 - smooth(-ARRIVAL, -0.15, clock) : 0);
      boss.setRage(feel.rage + 0.55 * loom * (coming?.def.weight === 'deadly' ? 1.6 : 1) + 0.5 * feel.ready + 1.1 * feel.fury + 0.5 * feel.gather);
      // Without joints of his own he still leans back for a blow and comes at you with it.
      const whole = boss.spot('strike', spot) ? 0.3 : 1;
      boss.group.rotation.set((-0.12 * loom + 0.16 * feel.push) * whole * breath - 0.07 * feel.flinch, 0.05 * feel.flinch * Math.sin(clock * 30) * breath, 0);
      boss.group.position.z = (2 * feel.push - 0.8 * loom) * whole * breath - 0.6 * feel.flinch;
      boss.group.updateMatrixWorld();
    }
    placeCamera(time);

    const quiet = 1 - feel.dim;
    marks.clear(calmTime);
    front.clear(calmTime);
    for (const { x, y, start, length, reach, width, color, light } of ripples) {
      const t = (clock - start) / length;
      const radius = reach * (1 - (1 - t) ** 2.4) + 2;
      if (t >= 0 && t < 1) marks.ring(x, y, radius, Math.min(radius * 0.08, width * (1 - 0.5 * t)), color, light * (1 - t) ** 1.5 * quiet);
    }
    ripples = ripples.filter(({ start, length }) => clock < start + length);
    figures.update(clock, calmTime, ending ? 0 : quiet);
    if (!ending && coming) drawWarning(coming);
    drawBossState(state, step);
    drawYou(state, shown);
    drawBolts();
    drawShots(step);
    for (const [kind, { value, x, y, start, size: big, color, light }] of counts) {
      const t = (clock - start) / STAYS;
      if (t >= 1) { counts.delete(kind); continue; }
      const pop = 1 + 0.25 * smooth(0.1, 0, t);
      // His arms are where the numbers are.
      if (boss?.fists) front.shade(x, y + 10 * (1 - (1 - t) ** 2), big * 1.15, 0.6 * smooth(1, 0.75, t) * quiet);
      front.number(value, x, y + 10 * (1 - (1 - t) ** 2), big * pop, color, smooth(1, 0.75, t) * quiet, light);
    }
    marks.commit();
    front.commit();
    sparks.update(clock, dots, quiet);

    // You.
    const what: Act = ending ? (ending.won ? (since > 0.4 ? 'cheer' : 'cast') : 'kneel') : aside ? 'dodge' : guarding ? 'guard' : clock < act.until ? act.what : 'stand';
    const figure = body.figure(what, what === 'swing' ? swingSide : side, clock, step);
    const light = (0.14 + 0.32 * Math.sqrt(feel.hp) + 0.4 * feel.flare) * shown;
    const x = you.x + feel.dodge * 54;
    walker.show(x, you.y, HEIGHT, figure, light, clamp(feel.hurt), calmTime);
    ghosts.forEach((ghost, i) => {
      // Two shadows beside you: you are ready to step aside.
      const left = Math.abs(feel.dodge) * (0.3 - 0.13 * i) + 0.3 * feel.poised;
      ghost.mesh.visible = left > 0.02;
      if (ghost.mesh.visible) ghost.show(you.x + feel.dodge * (34 - 24 * i) + (i ? -20 : 20) * feel.poised, you.y, HEIGHT, figure, left * light * 0.8, 0, calmTime);
    });
    net.material.opacity = road.material.opacity = (0.3 + 0.2 * feel.flare) * shown * (ending?.won ? 1 - smooth(1, 3, since) : 1);

    const threat = coming && coming.lands > clock && coming.def.weight === 'deadly';
    aura.color.lerp(threat || changed ? RED : new Color(GOLD), 1 - Math.exp(-3 * delta));
    aura.strength = (0.05 + 0.04 * feel.rage + 0.05 * feel.open + 0.16 * feel.flare + (threat ? 0.05 : 0) + 0.12 * feel.fury) * shown;
    ground.color.copy(feel.hurt > 0.2 ? RED : WARM);
    ground.strength = (0.03 + 0.08 * feel.hurt) * shown;
    look.exposure = LOOK.exposure * (1 + 0.4 * feel.flare);
  }

  function placeCamera(time: number): void {
    const { distance, middle } = camera.userData as { distance: number; middle: number };
    const swing = Math.sin(time * 0.13) * (stage.calm ? 0.015 : 0.05);
    const shake = stage.calm || paused ? 0 : feel.shake * 0.12;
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
    coming = undefined;
    shots = [];
    bolts = [];
    ripples = [];
    counts.clear();
    later = [];
    sparks.clear();
    tossed = undefined;
    figures.clear();
    turning = gathered = 0;
    stackedUntil = -Infinity;
    trailAt = statusAt = 0;
    act = { what: 'stand', until: 0 };
    side = 1;
    paused = false;
    Object.assign(feel, { rage: 0, shake: 0, hurt: 0, flinch: 0, push: 0, dome: 0, dodge: 0, shield: 0, hp: 1, flare: 0, turn: 0, ready: 0, open: 0, dim: 0, poised: 0, fury: 0, gather: 0 });
  }

  async function figureFor(name: string): Promise<BossFigure | undefined> {
    if (kept?.name === name) return kept.figure;
    try {
      const figure = createBossFigure(name, await loadBossModel(name));
      kept?.figure.dispose();
      kept = { name, figure };
      return figure;
    } catch (error) {
      // You can still fight what you cannot see: the words and the numbers do not need him.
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
      const boss = model ? await figureFor(MODELS[model] ?? model) : undefined;
      if (mine !== round) return;
      fight = {
        opponent, loadout, boss, state: undefined,
        attacks: new Map(opponent.attacks.map((attack) => [attack.id, attack])),
        abilities: new Map(loadout.abilities.flat().map((ability) => [ability.id, ability])),
      };
      net.visible = model === 'tennis-player';
      road.visible = model === 'the-wall';
      if (boss) scene.add(boss.group);
      clock = -ARRIVAL;
      layout();
      await new Promise<void>((resolve) => { arrived = resolve; });
    },
    update(state, events) {
      if (!fight) return;
      const before = fight.state;
      fight.state = state;
      if (changesNow(before, state)) { turning = TURNING; feel.turn += 3; }
      stack();
      expect(state.coming[0]);
      if ((before?.evadeFor ?? 0) <= 0 && state.evadeFor > 0) {
        side = side === 1 ? -1 : 1;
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
      coming = undefined;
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
      counts.clear();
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
      for (const thing of [marks, front, sparks, figures, walker, ...ghosts, backdrop]) thing.dispose();
      for (const thing of [circles, net, road]) { thing.geometry.dispose(); thing.material.dispose(); }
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

/** The road he guards, running from your feet towards him, measured like the net. */
function createRoad(): LineSegments<BufferGeometry, LineBasicMaterial> {
  const points: number[] = [];
  const near = -0.34, far = 0.42;
  /** `x` across the road, `t` from you to him, closer together the further away. */
  const at = (x: number, t: number): readonly [number, number, number] => {
    const away = 1 - (1 - t) ** 1.8;
    return [x * (1.05 - 0.75 * away), near + (far - near) * away, 0];
  };
  const line = (a: readonly number[], b: readonly number[]): void => { points.push(...a, ...b); };
  for (const x of [-1, -0.96, 0.96, 1]) line(at(x, 0), at(x, 1));
  for (let i = 0; i < 7; i++) for (const x of [-0.02, 0, 0.02]) line(at(x, i / 7), at(x, (i + 0.5) / 7));
  for (let i = 1; i < 12; i++) for (const x of [-1, 1]) line(at(x, i / 12), at(x * 1.12, i / 12));
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3));
  const road = new LineSegments(geometry, new LineBasicMaterial({ color: new Color('#ffb070'), transparent: true, opacity: 0, blending: AdditiveBlending, depthTest: false, depthWrite: false }));
  road.frustumCulled = false;
  return road;
}
