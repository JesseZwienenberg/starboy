/** A star on the screen, in CSS pixels. */
export interface Target { id: string; x: number; y: number; important: boolean }

export type Picked =
  | { kind: 'star'; id: string }
  /** Several stars are too close together to tell; go closer first. */
  | { kind: 'closer' }
  | { kind: 'nothing' };

/** Half of the 48 pixels a finger needs, and a little more. */
const REACH = 27;
/** How much nearer the first star must be than the second. */
const CLEAR = 7;

/** From a distance a big star wins from the small ones around it. */
const AHEAD = 12;

/** What a tap means. `canCloser`: the view can still zoom in. */
export function pick(targets: Iterable<Target>, x: number, y: number, canCloser: boolean): Picked {
  let first: { id: string; distance: number } | undefined;
  let second = Infinity;
  for (const target of targets) {
    const distance = Math.hypot(target.x - x, target.y - y) - (target.important ? AHEAD : 0);
    if (distance > REACH) continue;
    if (!first || distance < first.distance) {
      second = first?.distance ?? Infinity;
      first = { id: target.id, distance };
    } else second = Math.min(second, distance);
  }
  if (!first) return { kind: 'nothing' };
  if (canCloser && second - first.distance < CLEAR) return { kind: 'closer' };
  return { kind: 'star', id: first.id };
}
