/**
 * Panels on top of the sky, and the back button of Android with them: every panel
 * is one step in the history, so back always closes the top one.
 */
export interface Layer {
  readonly element: HTMLElement;
  render(): void;
  /** Called once, whichever way it closes. */
  closed?(): void;
  /** Returns true when the layer handled "back" itself and stays. */
  back?(): boolean;
}

export class Layers {
  readonly #host: HTMLElement;
  readonly #changed: () => void;
  readonly #open: Layer[] = [];
  /** A step back that the browser has not taken yet. Steps forward wait for it. */
  #leaving = false;
  /** How many steps the history has for us. */
  #steps = 0;

  constructor(host: HTMLElement, changed: () => void) {
    this.#host = host;
    this.#changed = changed;
    window.addEventListener('popstate', () => this.#popped());
    // After a reload old steps may be left over; they are counted from here.
    history.replaceState({ starboy: 0 }, '');
  }

  get top(): Layer | undefined { return this.#open.at(-1); }
  get size() { return this.#open.length; }

  open(layer: Layer) {
    this.#open.push(layer);
    this.#host.append(layer.element);
    layer.render();
    this.#sync();
    this.#changed();
  }

  /** Puts another panel in the place of this one, without a step in the history. */
  replace(old: Layer, next: Layer) {
    const at = this.#open.indexOf(old);
    if (at < 0) return this.open(next);
    this.#open[at] = next;
    old.element.replaceWith(next.element);
    old.closed?.();
    next.render();
    this.#changed();
  }

  /** Closes this panel and everything on top of it. */
  close(layer: Layer) {
    const at = this.#open.indexOf(layer);
    if (at < 0) return;
    this.#drop(at);
    this.#sync();
  }

  closeAll() {
    this.#drop(0);
    this.#sync();
  }

  render() {
    for (const layer of [...this.#open]) layer.render();
  }

  #drop(length: number) {
    if (this.#open.length <= length) return;
    for (const layer of this.#open.splice(length).reverse()) {
      layer.element.remove();
      layer.closed?.();
    }
    this.#changed();
  }

  #sync() {
    if (this.#leaving) return;
    if (this.#steps > this.#open.length) {
      this.#leaving = true;
      const back = this.#steps - this.#open.length;
      this.#steps = this.#open.length;
      history.go(-back);
    }
    while (!this.#leaving && this.#steps < this.#open.length) {
      this.#steps++;
      history.pushState({ starboy: this.#steps }, '');
    }
  }

  #popped() {
    if (this.#leaving) {
      this.#leaving = false;
      this.#sync();
      return;
    }
    const at = (history.state as { starboy?: number } | null)?.starboy ?? 0;
    if (at > this.#steps) {
      // Forward: there is nothing to go forward to.
      this.#steps = at;
      this.#sync();
      return;
    }
    this.#steps = at;
    if (this.top?.back?.()) {
      this.#sync();
      return;
    }
    this.#drop(at);
    this.#sync();
  }
}
