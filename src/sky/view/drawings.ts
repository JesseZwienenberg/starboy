import { Color, Path } from 'three';
import type { RegionId } from '../../contracts/index.ts';
import type { Line, Point } from './lines.ts';

/** Starts a line; coordinates are about -0.55 to 0.55 with y up. */
const from = (x: number, y: number) => new Path().moveTo(x, y) as Path;

/** The large, faint line drawing behind each region. */
const DRAWINGS: Readonly<Record<RegionId, () => Path[]>> = {
  /** A padel racket. Without the holes in its face: those look like stars you can choose. */
  padel: () => [
    new Path().absellipse(0, 0.2, 0.3, 0.35, 0, Math.PI * 2, false, 0) as Path,
    new Path().absellipse(0, 0.2, 0.26, 0.31, 0, Math.PI * 2, false, 0) as Path,
    from(-0.15, -0.11).bezierCurveTo(-0.08, -0.17, -0.045, -0.2, -0.04, -0.28).lineTo(-0.04, -0.56)
      .bezierCurveTo(-0.04, -0.6, 0.04, -0.6, 0.04, -0.56).lineTo(0.04, -0.28)
      .bezierCurveTo(0.045, -0.2, 0.08, -0.17, 0.15, -0.11) as Path,
    from(-0.055, -0.15).lineTo(0, -0.26).lineTo(0.055, -0.15) as Path,
    ...[-0.34, -0.41, -0.48].map((y) => from(-0.04, y).lineTo(0.04, y + 0.035) as Path),
  ],
  /** A flame with a smaller one inside. */
  running: () => [
    from(0, 0.6).bezierCurveTo(0.08, 0.26, 0.42, 0.1, 0.38, -0.2).bezierCurveTo(0.34, -0.56, -0.32, -0.58, -0.38, -0.2)
      .bezierCurveTo(-0.4, 0.02, -0.2, 0.08, -0.18, 0.3).bezierCurveTo(-0.09, 0.22, -0.02, 0.38, 0, 0.6) as Path,
    from(0.02, 0.1).bezierCurveTo(0.2, -0.08, 0.2, -0.38, 0, -0.4).bezierCurveTo(-0.2, -0.4, -0.2, -0.16, -0.08, -0.06)
      .bezierCurveTo(-0.03, -0.02, 0, 0.02, 0.02, 0.1) as Path,
  ],
  /** Three waves, the top one breaking. */
  swimming: () => [
    from(-0.56, 0.1).bezierCurveTo(-0.4, 0.1, -0.34, 0.44, -0.06, 0.44).bezierCurveTo(0.16, 0.44, 0.22, 0.22, 0.08, 0.18)
      .bezierCurveTo(0, 0.17, -0.03, 0.26, 0.04, 0.28) as Path,
    from(-0.06, 0.44).bezierCurveTo(-0.16, 0.2, 0.02, 0.06, 0.2, 0.08).bezierCurveTo(0.36, 0.1, 0.42, 0.2, 0.56, 0.18) as Path,
    ...[-0.12, -0.34].map((y) => from(-0.56, y).bezierCurveTo(-0.38, y + 0.2, -0.2, y + 0.2, 0, y)
      .bezierCurveTo(0.2, y - 0.2, 0.38, y - 0.2, 0.56, y) as Path),
  ],
  /** A smith's hammer. */
  crossfit: () => [
    from(-0.4, 0.46).lineTo(0.16, 0.46).lineTo(0.48, 0.33).lineTo(0.48, 0.29).lineTo(0.16, 0.16).lineTo(-0.4, 0.16)
      .lineTo(-0.4, 0.46) as Path,
    from(-0.3, 0.46).lineTo(-0.3, 0.16) as Path,
    from(0.16, 0.46).lineTo(0.16, 0.16) as Path,
    from(-0.09, 0.16).lineTo(-0.075, -0.5).bezierCurveTo(-0.07, -0.58, 0.05, -0.58, 0.055, -0.5).lineTo(0.07, 0.16) as Path,
    ...[-0.26, -0.34, -0.42].map((y) => from(-0.078, y).lineTo(0.058, y + 0.05) as Path),
  ],
  /** A moon with a small star. */
  sleep: () => [
    from(0.14, 0.5).bezierCurveTo(-0.3, 0.56, -0.56, 0.2, -0.48, -0.14).bezierCurveTo(-0.38, -0.56, 0.2, -0.66, 0.46, -0.24)
      .bezierCurveTo(0.14, -0.38, -0.16, -0.24, -0.18, 0.06).bezierCurveTo(-0.19, 0.28, -0.04, 0.44, 0.14, 0.5) as Path,
    from(0.28, 0.32).bezierCurveTo(0.3, 0.16, 0.32, 0.14, 0.46, 0.12).bezierCurveTo(0.32, 0.1, 0.3, 0.08, 0.28, -0.08)
      .bezierCurveTo(0.26, 0.08, 0.24, 0.1, 0.1, 0.12).bezierCurveTo(0.24, 0.14, 0.26, 0.16, 0.28, 0.32) as Path,
  ],
  /** A pan with steam. */
  food: () => [
    from(-0.4, 0.04).lineTo(-0.36, -0.34).bezierCurveTo(-0.34, -0.46, 0.34, -0.46, 0.36, -0.34).lineTo(0.4, 0.04) as Path,
    from(-0.46, 0.04).lineTo(0.46, 0.04) as Path,
    from(-0.4, -0.06).bezierCurveTo(-0.56, -0.04, -0.56, -0.2, -0.38, -0.2) as Path,
    from(0.4, -0.06).bezierCurveTo(0.56, -0.04, 0.56, -0.2, 0.38, -0.2) as Path,
    ...[-0.2, 0, 0.2].map((x) => from(x, 0.14).bezierCurveTo(x - 0.1, 0.26, x + 0.1, 0.36, x, 0.5) as Path),
  ],
};

export function drawingLines(region: RegionId, middle: Point, size: number, color: Color, width: number): Line[] {
  return DRAWINGS[region]().map((path) => ({
    // Curves come from a few points each; straight parts stay straight.
    points: path.getPoints(26).map(({ x, y }): Point => [middle[0] + x * size, middle[1] + y * size]),
    color,
    width,
  }));
}
