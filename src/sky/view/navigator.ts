export interface Goal { x: number; y: number; scale: number }

/** Smallest scale at which the closest stars are 48 pixels apart. */
export const CLOSEST = 118;
const FLIGHT = 4.2;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * Where you look and how close. `x` and `y` are the place in the sky in the middle
 * of the part of the screen that is not behind panels; `scale` is pixels per unit.
 */
export class Navigator {
  x = 0;
  y = 0;
  scale = 30;
  width = 390;
  height = 800;
  private insets = { top: 0, bottom: 0 };
  private wanted = { top: 0, bottom: 0 };
  private goal: Goal | undefined;
  private speed = { x: 0, y: 0 };

  constructor(private readonly extent: number) {}

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.scale = clamp(this.scale, this.least, CLOSEST);
  }

  setInsets(insets: { top: number; bottom: number }) {
    this.wanted = { ...insets };
  }

  /** The scale that shows the whole sky. */
  get least(): number {
    const height = Math.max(200, this.height - this.wanted.top - this.wanted.bottom);
    return Math.min(this.width, height) / (2 * this.extent);
  }

  get moving(): boolean {
    return this.goal !== undefined;
  }

  /** The middle of the free part, in pixels. */
  private get middle() {
    return { x: this.width / 2, y: (this.insets.top + this.height - this.insets.bottom) / 2 };
  }

  /** The place in the sky at the middle of the whole screen. */
  get look() {
    return this.toSky(this.width / 2, this.height / 2);
  }

  toSky(px: number, py: number) {
    const { x, y } = this.middle;
    return { x: this.x + (px - x) / this.scale, y: this.y - (py - y) / this.scale };
  }

  pan(dx: number, dy: number) {
    this.goal = undefined;
    this.speed = { x: 0, y: 0 };
    this.x -= dx / this.scale;
    this.y += dy / this.scale;
    this.stay();
  }

  /** Lets go with a speed in pixels per second. */
  fling(vx: number, vy: number) {
    if (Math.hypot(vx, vy) > 80) this.speed = { x: vx, y: vy };
  }

  /** What is under the fingers stays under the fingers. */
  zoom(factor: number, px: number, py: number) {
    this.goal = undefined;
    const before = this.toSky(px, py);
    this.scale = clamp(this.scale * factor, this.least, CLOSEST);
    const after = this.toSky(px, py);
    this.x += before.x - after.x;
    this.y += before.y - after.y;
    this.stay();
  }

  flyTo(goal: Partial<Goal>) {
    this.speed = { x: 0, y: 0 };
    const { x = this.x, y = this.y, scale = this.scale } = goal;
    this.goal = { x, y, scale: clamp(scale, this.least, CLOSEST) };
  }

  /** Arrives at once. */
  jump() {
    this.insets = { ...this.wanted };
    if (this.goal) Object.assign(this, this.goal);
    this.goal = undefined;
  }

  update(delta: number) {
    const ease = 1 - Math.exp(-delta * FLIGHT);
    this.insets.top += (this.wanted.top - this.insets.top) * ease;
    this.insets.bottom += (this.wanted.bottom - this.insets.bottom) * ease;
    if (this.goal) {
      const { x, y, scale } = this.goal;
      this.x += (x - this.x) * ease;
      this.y += (y - this.y) * ease;
      this.scale *= (scale / this.scale) ** ease;
      const left = Math.hypot(x - this.x, y - this.y) * this.scale;
      if (left < 0.3 && Math.abs(scale / this.scale - 1) < 0.002) this.jump();
      return;
    }
    if (this.speed.x || this.speed.y) {
      this.x -= (this.speed.x * delta) / this.scale;
      this.y += (this.speed.y * delta) / this.scale;
      const slow = Math.exp(-delta * 4);
      this.speed.x *= slow;
      this.speed.y *= slow;
      if (Math.hypot(this.speed.x, this.speed.y) < 6) this.speed = { x: 0, y: 0 };
      this.stay();
    }
  }

  private stay() {
    const away = Math.hypot(this.x, this.y);
    if (away > this.extent) {
      this.x *= this.extent / away;
      this.y *= this.extent / away;
    }
  }
}
