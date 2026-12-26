import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, LineSegments, Matrix4, Mesh, PerspectiveCamera,
  Points, ShaderMaterial, Vector2, Vector3, type WebGLRenderer,
} from 'three';
import { REGION_COLORS } from '../sky/palette.ts';
import { lookOf, type BossLook } from './looks.ts';
import type { BossModel } from './model-format.ts';
import { flightOf, type Acting, type Doing, type Rig } from './moves.ts';
import { skinOf } from './rig.ts';
import {
  bodyFragment, bodyVertex, constellationVertex, eyesFragment, eyesVertex, linesFragment, starsFragment,
} from './shaders.ts';
import { tennisRig } from './tennis-moves.ts';
import { wallRig } from './wall-moves.ts';

/** Bosses with joints. The others move as a whole. */
const RIGS: Readonly<Record<string, Rig>> = { 'tennis-player': tennisRig, 'the-wall-fight': wallRig };

const COLORS = ['padel', 'running', 'swimming', 'crossfit', 'sleep', 'food'] as const;

/**
 * A boss in three dimensions. It brings its own light and writes linear, unclamped
 * color, so it needs a stage with glow and tone mapping, but no lights.
 */
export interface BossFigure {
  readonly group: Group;
  readonly look: BossLook;
  update(time: number): void;
  /** 0 to 1. Fills a face that starts out blank; other bosses ignore it. */
  setFocus(share: number): void;
  /** 0 to 1: from whole to fallen apart into stars. */
  setGone(share: number): void;
  /** 0 to 1, or a little above: how hard he glows, for a blow or a rage. */
  setRage(amount: number): void;
  /** Which part has its turn, for a boss made of parts. Those before it go dark. */
  setActivePart(part: number | undefined): void;
  /** Where blow number `turn` leaves from, in his own space. */
  strikePoint(turn: number, target: Vector3): Vector3;
  /** Moves him towards what he is doing. `delta` 0 changes nothing. */
  act(doing: Doing, time: number, delta: number): void;
  /** Where his weapon or his free hand is now, in his own space. Nothing for a boss without joints. */
  spot(name: 'strike' | 'free', target: Vector3): Vector3 | undefined;
  /** Seconds between his movement and you being hit. */
  flight(acting: Pick<Acting, 'motion' | 'light'>): number;
  /** He strikes with his own fists instead of with something he sends; `free` is then his mouth. */
  readonly fists: boolean;
  dispose(): void;
}

export function createBossFigure(name: string, model: BossModel): BossFigure {
  const look = lookOf(name);
  const rig = RIGS[name];
  const matrices = rig?.joints.map(() => new Matrix4()) ?? [];
  const defines = rig ? { JOINTS: rig.joints.length } : {};
  const follow = (geometry: BufferGeometry): void => {
    if (!rig) return;
    const skin = skinOf(rig.joints, geometry.getAttribute('position').array);
    geometry.setAttribute('joints', new BufferAttribute(skin.joints, 4));
    geometry.setAttribute('weights', new BufferAttribute(skin.weights, 4, true));
  };
  const shared = {
    ...(rig && { uJoints: { value: matrices } }),
    uTime: { value: 0 },
    uSway: { value: look.sway },
    uBodyParts: { value: look.bodyParts },
    uMist: { value: new Vector2(...look.mist) },
    uSunk: { value: new Vector2(...look.sunk) },
    uGone: { value: 0 },
    uFocus: { value: 0 },
    uPixels: { value: 1 },
    uRage: { value: 0 },
    uActive: { value: -1 },
    uOpen: { value: look.blankUntilFocus ? 0 : 1 },
  };

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(model.positions, 3));
  geometry.setIndex(new BufferAttribute(model.indices, 1));
  geometry.setAttribute('part', new BufferAttribute(model.part, 1));
  geometry.setAttribute('sway', new BufferAttribute(model.sway, 1, true));
  geometry.setAttribute('mark', new BufferAttribute(model.mark, 1, true));
  geometry.computeVertexNormals();
  follow(geometry);

  const face = model.face;
  const body = new Mesh(geometry, new ShaderMaterial({
    side: DoubleSide, defines,
    vertexShader: bodyVertex,
    fragmentShader: bodyFragment,
    uniforms: {
      ...shared,
      uLineKind: { value: { contour: 0, strata: 1, ruled: 2 }[look.lines] },
      uLineStrength: { value: look.lineStrength },
      uBody: { value: look.body },
      uBodyColor: { value: new Color(look.bodyColor) },
      uMarkStrength: { value: look.markStrength },
      uMarkColor: { value: new Color(look.markColor) },
      uEmbers: { value: look.embers ? 1 : 0 },
      uPartColors: { value: look.partColors ? 1 : 0 },
      uFog: { value: new Color('#0a1a3a') },
      uRegions: { value: COLORS.map((region) => new Color(REGION_COLORS[region])) },
      uHasFace: { value: face ? 1 : 0 },
      uFaceCenter: { value: new Vector3(...(face?.center ?? [0, 0, 0])) },
      uFaceRight: { value: new Vector3(...(face?.right ?? [1, 0, 0])) },
      uFaceUp: { value: new Vector3(...(face?.up ?? [0, 1, 0])) },
    },
  }));

  const glowing = (vertexShader: string, fragmentShader: string, extra: ShaderMaterial['uniforms'] = {}): ShaderMaterial =>
    new ShaderMaterial({
      vertexShader, fragmentShader, defines, uniforms: { ...shared, ...extra },
      transparent: true, depthWrite: false, blending: AdditiveBlending,
    });

  // Stars sit just above the skin, so the body does not swallow them.
  const normals = geometry.getAttribute('normal');
  const sky = new BufferGeometry();
  const starAt = Array.from(model.stars, (v) => [0, 1, 2].map((k) =>
    model.positions[v * 3 + k]! + 0.06 * normals.getComponent(v, k)));
  sky.setAttribute('position', new BufferAttribute(Float32Array.from(starAt.flat()), 3));
  sky.setAttribute('normal', new BufferAttribute(Float32Array.from(
    Array.from(model.stars, (v) => [0, 1, 2].map((k) => normals.getComponent(v, k))).flat()), 3));
  sky.setAttribute('part', new BufferAttribute(Uint8Array.from(model.stars, (v) => model.part[v]!), 1));
  sky.setAttribute('sway', new BufferAttribute(Uint8Array.from(model.stars, (v) => model.sway[v]!), 1, true));
  follow(sky);
  const stars = new Points(sky, glowing(`#define POINTS\n${constellationVertex}`, starsFragment));
  const web = sky.clone().setIndex(new BufferAttribute(model.links, 1));
  const lines = new LineSegments(web, glowing(constellationVertex, linesFragment));

  const eyeGeometry = new BufferGeometry();
  eyeGeometry.setAttribute('position', new BufferAttribute(Float32Array.from(model.eyes.flatMap(([x, y, z]) => [x, y, z])), 3));
  eyeGeometry.setAttribute('part', new BufferAttribute(Float32Array.from(model.eyes, (eye) => eye[3]), 1));
  eyeGeometry.setAttribute('sway', new BufferAttribute(Float32Array.from(model.eyes, (eye) => eye[4]), 1));
  follow(eyeGeometry);
  const eyes = new Points(eyeGeometry, glowing(eyesVertex, eyesFragment, {
    uEyeSize: { value: look.eyeSize }, uEyeColor: { value: new Color('#ffd48a') },
  }));

  const group = new Group();
  group.add(body, lines, stars, eyes);
  lines.renderOrder = stars.renderOrder = 4;
  eyes.renderOrder = 5;
  const drawn = [body, lines, stars, eyes];
  // The swaying happens on the graphics chip, so Three.js cannot tell what is in view.
  for (const object of drawn) object.frustumCulled = false;

  // Stars keep their size whatever the resolution of the picture is.
  const size = new Vector2();
  body.onBeforeRender = (renderer, _scene, camera) => {
    const target = (renderer as WebGLRenderer).getRenderTarget();
    const height = target ? target.height : (renderer as WebGLRenderer).getDrawingBufferSize(size).y;
    shared.uPixels.value = (height / 2) * (camera as PerspectiveCamera).projectionMatrix.elements[5]!;
  };

  let focus = look.blankUntilFocus ? 0 : 1;
  const open = (): void => {
    // The eyes come last, when most of the page is full, and go out first.
    const awake = look.blankUntilFocus ? Math.max(0, (focus - 0.6) / 0.4) : 1;
    shared.uOpen.value = awake * Math.max(0, 1 - shared.uGone.value * 2.5);
    eyes.visible = shared.uOpen.value > 0;
  };
  open();
  let pose: readonly number[] | undefined;
  return {
    group,
    look,
    fists: rig?.blows === 'fists',
    flight: (acting) => rig?.flight?.(acting) ?? flightOf(acting),
    update(time) { shared.uTime.value = time; },
    setFocus(share) { shared.uFocus.value = focus = Math.min(1, Math.max(0, share)); open(); },
    setGone(share) { shared.uGone.value = Math.min(1, Math.max(0, share)); body.visible = share < 1; open(); },
    setRage(amount) { shared.uRage.value = amount; },
    setActivePart(part) { shared.uActive.value = look.partColors && part !== undefined ? part : -1; },
    strikePoint(turn, target) {
      if (look.strikesFrom !== 'parts') return target.set(...look.strikesFrom[turn % look.strikesFrom.length]!);
      const own = model.eyes.filter((eye) => eye[3] === shared.uActive.value);
      const eyes = own.length > 0 ? own : model.eyes;
      const [x, y, z] = eyes[turn % eyes.length]!;
      return target.set(x, y, z);
    },
    act(doing, time, delta) {
      if (!rig) return;
      const goal = rig.pose(doing, time);
      // Follows fast enough for a blow to stay a blow, and slow enough to never jump from one pose to another.
      const share = 1 - Math.exp(-(doing.holding ? 6 : doing.acting ? 26 : 9) * delta);
      pose = pose?.map((value, i) => value + (goal[i]! - value) * share) ?? goal;
      rig.place(pose, matrices);
    },
    spot(name, target) {
      const spot = rig?.spots[name];
      return spot && target.set(...spot.at).applyMatrix4(matrices[spot.joint]!);
    },
    dispose() {
      for (const object of drawn) { object.geometry.dispose(); object.material.dispose(); }
    },
  };
}
