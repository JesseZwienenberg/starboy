/** The figure you just made, drawn in stars behind the boss: star after star, then the whole of it, then it fades. */
import { AdditiveBlending, BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments } from 'three';
import type { Sign } from '../contracts/fight/index.ts';
import { WARM } from './colors.ts';
import { Marks } from './marks.ts';

type Spot = readonly [x: number, y: number];

/** Every sign is a small group of stars in the order they light up, about one wide: a blow, a knot, a shield, a wave. */
const SHAPES: Readonly<Record<Sign, readonly Spot[]>> = {
  strike: [[-0.7, -0.75], [-0.1, -0.05], [0.65, 0.8], [0.05, 0.62], [0.65, 0.8], [0.6, 0.15]],
  craft: [[-0.75, 0], [0, 0.8], [0.75, 0], [0, -0.8], [-0.75, 0]],
  guard: [[-0.7, 0.65], [-0.62, -0.2], [0, -0.85], [0.62, -0.2], [0.7, 0.65], [-0.7, 0.65]],
  breathe: [[-0.9, -0.1], [-0.42, 0.5], [0, 0], [0.42, -0.5], [0.9, 0.1]],
};

/** Seconds: every sign appears, then it all stays, then it goes. */
const DRAWN = 0.7;
const STAYS = 0.8;
const FADES = 0.7;
export const FIGURE_TIME = DRAWN + STAYS + FADES;
const WHITE = new Color('#fff3df');

/** All corners of a figure in the order they are drawn, between -1 and 1 across, on an arch over his head. */
export function figurePath(recipe: readonly Sign[]): readonly Spot[] {
  const size = 1 / Math.max(3, recipe.length);
  return recipe.flatMap((sign, i) => {
    const x = recipe.length === 1 ? 0 : (2 * i) / (recipe.length - 1) - 1;
    const middle: Spot = [x * 0.6, 0.42 * (1 - x * x)];
    return SHAPES[sign].map(([dx, dy]): Spot => [middle[0] + dx * size, middle[1] + dy * size]);
  });
}

export class FigureSky {
  readonly group = new Group();
  private readonly stars = new Marks();
  private readonly lines = new LineSegments(
    new BufferGeometry(),
    new LineBasicMaterial({ color: WARM, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }),
  );
  private path: readonly Spot[] = [];
  private start = -Infinity;

  constructor() {
    // Behind him: his body hides what it covers.
    this.stars.mesh.material.depthTest = true;
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 1;
    this.stars.mesh.renderOrder = 2;
    this.group.add(this.lines, this.stars.mesh);
    this.group.visible = false;
  }

  show(recipe: readonly Sign[], clock: number): void {
    this.path = figurePath(recipe);
    this.start = clock;
    const attribute = new Float32BufferAttribute(new Float32Array(this.path.length * 3 * 6), 3).setUsage(DynamicDrawUsage);
    this.lines.geometry.dispose();
    this.lines.geometry = new BufferGeometry().setAttribute('position', attribute);
  }

  clear(): void { this.start = -Infinity; }

  update(clock: number, time: number, shown: number): void {
    const since = clock - this.start;
    this.group.visible = since >= 0 && since < FIGURE_TIME && shown > 0.01;
    if (!this.group.visible) return;
    const fade = shown * (1 - Math.max(0, (since - DRAWN - STAYS) / FADES)) ** 1.5;
    const { path } = this;
    // How far the drawing has come, in corners.
    const come = Math.min(path.length - 1, (since / DRAWN) * (path.length - 1));
    const whole = Math.max(0, 1 - Math.abs(since - DRAWN) / 0.3);
    this.stars.clear(time);
    const place = this.lines.geometry.getAttribute('position');
    let n = 0;
    path.forEach(([x, y], i) => {
      if (i > come) return;
      const young = Math.max(0, 1 - ((come - i) / (path.length - 1)) * 4);
      this.stars.glow(x, y, 0.11 + 0.05 * whole, WARM, 0.55 * fade);
      this.stars.star(x, y, 0.12 + 0.07 * young + 0.04 * whole, WHITE, (0.9 + 0.5 * young) * fade);
      const next = path[i + 1];
      if (!next) return;
      const share = Math.min(1, come - i);
      const [toX, toY] = [x + (next[0] - x) * share, y + (next[1] - y) * share];
      // Three thin lines next to each other make one that can be seen.
      for (const lift of [-0.004, 0, 0.004]) {
        place.setXYZ(n++, x + lift, y + lift, 0);
        place.setXYZ(n++, toX + lift, toY + lift, 0);
      }
    });
    place.needsUpdate = true;
    this.lines.geometry.setDrawRange(0, n);
    this.lines.material.opacity = (0.5 + 0.4 * whole) * fade;
    this.stars.commit();
  }

  dispose(): void {
    this.stars.dispose();
    this.lines.geometry.dispose();
    this.lines.material.dispose();
  }
}
