import { LinearSRGBColorSpace, WebGLRenderer } from 'three';
import type { Stage, StageScene } from '../../contracts/view.ts';
import { Finish } from './finish.ts';
import { LEVELS, QualityControl } from './quality.ts';

export interface StageOptions {
  /** Draw only when `step` is called. For tests and screenshots. */
  manual?: boolean;
}

export interface GameStage extends Stage {
  /** Draws one frame, `seconds` after the last one. */
  step(seconds: number): void;
  dispose(): void;
}

const FADE_OUT = 0.25;
const FADE_IN = 0.5;

/** Fills `canvas`, which gets its size from CSS. Throws when the device has no WebGL. */
export function createStage(canvas: HTMLCanvasElement, { manual = false }: StageOptions = {}): GameStage {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  // Scenes are drawn in linear light; `Finish` turns them into screen colours.
  renderer.outputColorSpace = LinearSRGBColorSpace;
  const control = new QualityControl();
  const wantsCalm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let calm = wantsCalm.matches;
  let finish = new Finish(LEVELS[control.level]!.samples);
  let current: StageScene | undefined;
  let next: { scene: StageScene | undefined; done: () => void } | undefined;
  let fade = 0;
  let time = 0;
  let width = 0;
  let height = 0;
  let request = 0;
  let last: number | undefined;

  const fit = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    const { ratio, samples } = LEVELS[control.level]!;
    if (finish.input.samples !== samples) {
      finish.dispose();
      finish = new Finish(samples);
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratio));
    renderer.setSize(width, height, false);
    finish.setSize(canvas.width, canvas.height);
    current?.resize(width, height);
  };

  const swap = () => {
    if (!next) return;
    const { scene, done } = next;
    next = undefined;
    if (scene !== current) {
      current?.setActive?.(false);
      current = scene;
      scene?.resize(width, height);
      scene?.setActive?.(true);
    }
    done();
  };

  const step = (seconds: number) => {
    const delta = Math.min(seconds, 0.1);
    if (next && next.scene !== current && current) fade = Math.max(0, fade - delta / FADE_OUT);
    else fade = Math.min(1, fade + delta / FADE_IN);
    if (next && (fade === 0 || !current || next.scene === current)) {
      if (next.scene !== current) fade = 0;
      swap();
    }
    if (!current) {
      renderer.setRenderTarget(null);
      renderer.clear();
      return;
    }
    time += delta;
    current.update(time, delta);
    current.prepare?.(renderer);
    renderer.setRenderTarget(finish.input);
    renderer.render(current.scene, current.camera);
    finish.draw(renderer, current.look, fade * fade * (3 - 2 * fade), time);
  };

  const loop = (now: number) => {
    request = requestAnimationFrame(loop);
    const seconds = last === undefined ? 1 / 60 : (now - last) / 1000;
    last = now;
    if (current && !next && control.frame(seconds)) fit();
    step(seconds);
  };
  /** Nothing is drawn while the app is out of sight, and time stands still. */
  const wake = () => {
    cancelAnimationFrame(request);
    last = undefined;
    if (!manual && !document.hidden) request = requestAnimationFrame(loop);
  };
  const followCalm = () => {
    calm = wantsCalm.matches;
  };

  const observer = new ResizeObserver(() => {
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) fit();
  });
  observer.observe(canvas);
  document.addEventListener('visibilitychange', wake);
  wantsCalm.addEventListener('change', followCalm);
  fit();
  wake();

  return {
    canvas,
    step,
    show(scene) {
      // A newer scene wins; whoever waited for the older one is released.
      next?.done();
      return new Promise((done) => {
        next = { scene, done };
      });
    },
    get quality() {
      return control.quality;
    },
    get calm() {
      return calm;
    },
    setCalm(value) {
      wantsCalm.removeEventListener('change', followCalm);
      calm = value;
    },
    dispose() {
      cancelAnimationFrame(request);
      observer.disconnect();
      document.removeEventListener('visibilitychange', wake);
      wantsCalm.removeEventListener('change', followCalm);
      current?.setActive?.(false);
      finish.dispose();
      renderer.dispose();
    },
  };
}
