import type { AttemptResult, Effect, Force, LoadoutEffect, PartId, Share, TermId, Texts, When } from '../contracts/index.ts';
import { h, type Child } from './dom.ts';

const number = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 1 });

/** Everything that turns facts into words. All words come from `Texts`. */
export class Words {
  readonly texts: Texts;
  readonly #terms: readonly { id: TermId; name: string }[];
  readonly #pattern: RegExp;

  constructor(texts: Texts) {
    this.texts = texts;
    this.#terms = (Object.keys(texts.terms) as TermId[])
      .filter((id) => id !== 'order' && id !== 'dayPoint')
      .map((id) => ({ id, name: texts.terms[id].name.toLowerCase() }));
    const names = this.#terms.map(({ name }) => name).sort((a, b) => b.length - a.length);
    this.#pattern = new RegExp(`(?<![\\p{L}])(${names.join('|')})(?![\\p{L}])`, 'giu');
  }

  /** A text of the screens, with `{name}` filled in. */
  readonly t = (key: string, values: Readonly<Record<string, string | number>> = {}): string => {
    const text = this.texts.ui[key];
    if (text === undefined) throw new Error(`No text for "${key}"`);
    return text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
  };
  /** `key.one` for one, `key.many` for the rest. */
  readonly count = (key: string, n: number) => this.t(n === 1 ? `${key}.one` : `${key}.many`, { n });

  readonly percent = (share: Share) => `${Math.round(share * 100)}%`;
  /** Never says 100% or 0% when it is not quite so. */
  readonly reached = (share: Share) => (share >= 1 ? '100%' : share <= 0 ? '0%' : `${Math.min(99, Math.max(1, Math.floor(share * 100 + 1e-9)))}%`);

  /** The fixed words become buttons that explain themselves, each once per text. */
  readonly rich = (text: string): Child[] => {
    const seen = new Set<TermId>();
    const parts: Child[] = [];
    let from = 0;
    for (const match of text.matchAll(this.#pattern)) {
      const term = this.#terms.find(({ name }) => name === match[0].toLowerCase());
      if (!term || seen.has(term.id)) continue;
      seen.add(term.id);
      parts.push(text.slice(from, match.index), h('button', { class: 'term', 'data-term': term.id }, match[0]));
      from = match.index + match[0].length;
    }
    parts.push(text.slice(from));
    return parts;
  };

  readonly challenge = (id: string) => this.texts.challenges[id]?.name ?? this.t('daily.title');
  readonly part = (id: PartId) => this.texts.parts[id].name;
  readonly force = (id: Force) => this.texts.forces[id].name;

  readonly day = (day: string, today: string): string => {
    const at = (key: string) => Date.parse(`${key}T12:00:00Z`);
    const ago = Math.round((at(today) - at(day)) / 86_400_000);
    if (ago === 0) return this.t('day.today');
    if (ago === 1) return this.t('day.yesterday');
    const options = ago < 7 ? { weekday: 'long' } as const : { weekday: 'long', day: 'numeric', month: 'long' } as const;
    return new Intl.DateTimeFormat('nl-NL', { ...options, timeZone: 'UTC' }).format(at(day));
  };
  readonly date = (day: string) =>
    new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.parse(`${day}T12:00:00Z`));

  /** What a change would do against the opponent of the moment. */
  readonly difference = (before: AttemptResult, after: AttemptResult): { text: string; mood: 'better' | 'worse' | 'same' } => {
    if (after.won && !before.won) return { text: this.t('preview.wins'), mood: 'better' };
    if (before.won && !after.won) return { text: this.t('preview.loses'), mood: 'worse' };
    const change = after.won ? after.reserveLeft - before.reserveLeft : after.reached - before.reached;
    const n = Math.round(Math.abs(change) * 100);
    const kind = after.won ? 'reserve' : 'reach';
    if (n === 0) {
      if (Math.abs(change) < 1e-9) return { text: this.t(`preview.${kind}.same`), mood: 'same' };
      return change > 0 ? { text: this.t(`preview.${kind}.bitMore`), mood: 'better' } : { text: this.t(`preview.${kind}.bitLess`), mood: 'worse' };
    }
    return change > 0 ? { text: this.t(`preview.${kind}.more`, { n }), mood: 'better' } : { text: this.t(`preview.${kind}.less`, { n }), mood: 'worse' };
  };

  /** The numbers behind a sentence, for who taps deeper. Rules have none that say more than their line. */
  readonly numbers = (effects: readonly (Effect | LoadoutEffect)[]): string[] => effects.flatMap((one) => {
    const { effect, strength } = 'effect' in one ? one : { effect: one, strength: 1 };
    if (effect.kind === 'rule') return [];
    const value = effect.value * strength;
    const amount = `${value > 0 ? '+' : '−'}${number.format(Math.abs(effect.op === 'percent' ? value * 100 : value))}${effect.op === 'percent' ? '%' : ''}`;
    const about = [this.t(`stat.${effect.stat}`), effect.force && this.force(effect.force), effect.part && this.part(effect.part)]
      .filter(Boolean).join(' · ');
    return [`${amount} ${about}${effect.when ? ` (${this.#when(effect.when)})` : ''}`];
  });

  #when(when: When): string {
    const said: string[] = [];
    if (when.position) said.push(this.t(`when.position.${when.position}`));
    if (when.phase) said.push(this.t(`when.phase.${when.phase}`));
    if (when.phaseWants) said.push(this.t('when.phaseWants', { force: this.force(when.phaseWants) }));
    if (when.reserveBelow !== undefined) said.push(this.t('when.reserveBelow', { n: this.percent(when.reserveBelow) }));
    if (when.reserveAbove !== undefined) said.push(this.t('when.reserveAbove', { n: this.percent(when.reserveAbove) }));
    if (when.fatigueBelow !== undefined) said.push(this.t('when.fatigueBelow', { n: this.percent(when.fatigueBelow) }));
    if (when.fatigueAbove !== undefined) said.push(this.t('when.fatigueAbove', { n: this.percent(when.fatigueAbove) }));
    if (when.stockAbove) said.push(this.t('when.stockAbove', { force: this.force(when.stockAbove.force), n: this.percent(when.stockAbove.share) }));
    if (when.after) said.push(this.t('when.after', { part: this.part(when.after) }));
    if (when.freshFor) said.push(this.t('when.freshFor', { n: when.freshFor }));
    if (when.everyNth) said.push(this.t('when.everyNth', { n: when.everyNth }));
    return said.join(', ');
  }
}
