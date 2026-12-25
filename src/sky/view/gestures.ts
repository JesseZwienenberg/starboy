export interface GestureTarget {
  /** Anything touches the sky. */
  start(): void;
  tap(x: number, y: number): void;
  pan(dx: number, dy: number): void;
  fling(vx: number, vy: number): void;
  zoom(factor: number, x: number, y: number): void;
}

const SLOP = 9;

/** Drag, pinch, tap and wheel. Returns a function that lets go of the element again. */
export function listenToGestures(element: HTMLElement, target: GestureTarget): () => void {
  const fingers = new Map<number, { x: number; y: number }>();
  let travelled = 0;
  let single = true;
  let speed = { x: 0, y: 0 };
  let moment = 0;

  const local = (event: PointerEvent | WheelEvent) => {
    const box = element.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const spread = () => {
    const [a, b] = [...fingers.values()];
    if (!a || !b) return undefined;
    return { size: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };

  const down = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!fingers.size) {
      travelled = 0;
      single = true;
      speed = { x: 0, y: 0 };
    } else single = false;
    fingers.set(event.pointerId, local(event));
    moment = event.timeStamp;
    element.setPointerCapture(event.pointerId);
    target.start();
  };
  const move = (event: PointerEvent) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    const before = spread();
    const { x, y } = local(event);
    const [dx, dy] = [x - finger.x, y - finger.y];
    Object.assign(finger, { x, y });
    travelled += Math.hypot(dx, dy);
    const after = spread();
    if (before && after) {
      target.pan(after.x - before.x, after.y - before.y);
      if (before.size > 10) target.zoom(after.size / before.size, after.x, after.y);
    } else if (travelled > SLOP) {
      target.pan(dx, dy);
      const time = Math.max(1, event.timeStamp - moment) / 1000;
      const weight = Math.min(1, time * 14);
      speed.x += (dx / time - speed.x) * weight;
      speed.y += (dy / time - speed.y) * weight;
    }
    moment = event.timeStamp;
  };
  const up = (event: PointerEvent) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    fingers.delete(event.pointerId);
    if (event.type === 'pointercancel' || !single) return;
    if (travelled <= SLOP) target.tap(finger.x, finger.y);
    else if (event.timeStamp - moment < 60) target.fling(speed.x, speed.y);
  };
  const wheel = (event: WheelEvent) => {
    event.preventDefault();
    const { x, y } = local(event);
    target.start();
    target.zoom(Math.exp(-event.deltaY * 0.0012), x, y);
  };

  const touchAction = element.style.touchAction;
  element.style.touchAction = 'none';
  element.addEventListener('pointerdown', down);
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerup', up);
  element.addEventListener('pointercancel', up);
  element.addEventListener('wheel', wheel, { passive: false });
  return () => {
    element.style.touchAction = touchAction;
    element.removeEventListener('pointerdown', down);
    element.removeEventListener('pointermove', move);
    element.removeEventListener('pointerup', up);
    element.removeEventListener('pointercancel', up);
    element.removeEventListener('wheel', wheel);
  };
}
