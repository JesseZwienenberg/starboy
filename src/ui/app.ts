import type { Build, PartId } from '../contracts/index.ts';
import type { SoundId } from '../contracts/view.ts';
import type { RegionId } from '../contracts/index.ts';
import { h, type Child } from './dom.ts';
import { Layers, type Layer } from './layers.ts';
import type { Session } from './session.ts';
import { partColor, partSign, sign } from './signs.ts';
import type { Words } from './words.ts';

export interface PanelOptions {
  title: string;
  test: string;
  /** A sheet leaves the sky in sight; a full panel is for reading. */
  size?: 'sheet' | 'full';
  body(): Child;
  /** Always in reach of the thumb. */
  foot?(): Child;
  closed?(): void;
  back?(): boolean;
}

/** What every screen can use. */
export class App {
  readonly session: Session;
  readonly words: Words;
  readonly host: HTMLElement;
  readonly layers: Layers;
  readonly #notes = h('div', { class: 'notes', 'aria-live': 'polite' });
  #note = 0;
  #bubble: HTMLElement | undefined;

  constructor(session: Session, words: Words, host: HTMLElement, changed: () => void) {
    this.session = session;
    this.words = words;
    this.host = host;
    const panels = h('div', { class: 'panels' });
    this.layers = new Layers(panels, () => {
      // A note or an explained word belongs to the screen it appeared on.
      this.#notes.replaceChildren();
      this.#bubble?.remove();
      this.#bubble = undefined;
      changed();
    });
    host.append(panels, this.#notes);
    host.addEventListener('click', (event) => this.#termTapped(event));
    session.onChange(() => this.layers.render());
  }

  get t() { return this.words.t; }
  sound(id: SoundId, region?: RegionId) { this.session.input.audio.play(id, region); }

  /** A panel that draws itself again after every change, and stays where it was scrolled. */
  panel(options: PanelOptions): Layer {
    const { words } = this;
    const body = h('div', { class: 'body' });
    const foot = h('footer', {});
    const title = h('h2', {});
    const element = h('section', { class: `panel ${options.size ?? 'full'}`, test: options.test, role: 'dialog', 'aria-label': options.title },
      h('header', {},
        h('button', { class: 'icon', test: 'close', 'aria-label': words.t('close'), on: { click: () => this.close(layer) } }, sign(options.size === 'sheet' ? 'close' : 'back')),
        title),
      body, foot);
    // Above a sheet lies the sky: a tap there puts the sheet away.
    if (options.size === 'sheet') {
      element.addEventListener('click', (event) => {
        if (event.target === element && event.clientY < element.getBoundingClientRect().top) this.close(layer);
      });
    }
    const layer: Layer = {
      element,
      render: () => {
        const { scrollTop } = body;
        const active = element.contains(document.activeElement) ? document.activeElement?.getAttribute('data-testid') : undefined;
        title.textContent = options.title;
        put(body, options.body());
        put(foot, options.foot?.());
        foot.hidden = !foot.childNodes.length;
        body.scrollTop = scrollTop;
        if (active) element.querySelector<HTMLElement>(`[data-testid="${active}"]`)?.focus({ preventScroll: true });
      },
      ...(options.closed ? { closed: options.closed } : {}),
      ...(options.back ? { back: options.back } : {}),
    };
    return layer;
  }
  open(layer: Layer) {
    this.sound('tap');
    this.layers.open(layer);
  }
  close(layer: Layer) {
    this.sound('tap');
    this.layers.close(layer);
  }

  button(label: Child, click: () => void, { test, kind = 'quiet', off = false }: { test?: string; kind?: 'main' | 'quiet' | 'plain'; off?: boolean } = {}) {
    return h('button', { class: `button ${kind}`, ...(test ? { test } : {}), disabled: off, on: { click } }, label);
  }

  /** A short message that leaves by itself. With `undo` it can be taken back. */
  note(text: string, undo?: () => void) {
    clearTimeout(this.#note);
    const element = h('div', { class: 'note', test: 'note' }, h('span', {}, text),
      undo && h('button', { test: 'undo', on: { click: () => { undo(); element.remove(); } } }, this.t('undo')));
    this.#notes.replaceChildren(element);
    this.#note = window.setTimeout(() => element.remove(), undo ? 7000 : 4000);
  }
  /** Changes the build with a way back. */
  rebuild(build: Build, said: string) {
    const before = this.session.build;
    this.session.setBuild(build);
    this.note(said, () => this.session.setBuild(before));
  }

  token(part: PartId, { size = 56, class: extra = '' }: { size?: number; class?: string } = {}) {
    return h('span', { class: `token ${extra}`, style: `--own:${partColor(part)};--size:${size}px` }, partSign(part, Math.round(size * 0.5)));
  }

  #termTapped(event: MouseEvent) {
    const target = event.target as Element;
    const button = target.closest<HTMLElement>('[data-term]');
    const old = this.#bubble;
    old?.remove();
    this.#bubble = undefined;
    if (!button || old?.dataset.of === button.dataset.term) return;
    const { name, line } = this.words.explain(button.dataset.term!);
    const place = button.getBoundingClientRect();
    const above = place.top > window.innerHeight * 0.4;
    this.#bubble = h('div', {
      class: `bubble ${above ? 'above' : 'below'}`, role: 'tooltip', 'data-of': button.dataset.term,
      style: above ? `bottom:${window.innerHeight - place.top + 8}px` : `top:${place.bottom + 8}px`,
    }, h('b', {}, name), line);
    this.host.append(this.#bubble);
  }
}

export function put(element: Element, child: Child) {
  element.replaceChildren(...h('div', {}, child).childNodes);
}
