import type { Effect, Force, LinkId, LoadoutEffect, Named, PartId, Share, TermId, Texts, When } from '../contracts/index.ts';
import { h, type Child } from './dom.ts';
import type { Forecast, Mood } from './forecast.ts';

const number = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 1 });

/** What a part passes on, as a word that explains itself. */
export type LinkTerm = `link:${LinkId}`;

/** Everything that turns facts into words. All words come from `Texts`. */
export class Words {
  readonly texts: Texts;
  readonly #terms: readonly { id: TermId | LinkTerm; name: string }[];
  readonly #pattern: RegExp;

  constructor(texts: Texts) {
    this.texts = texts;
    this.#terms = [
      ...(Object.keys(texts.terms) as TermId[]).filter((id) => id !== 'order' && id !== 'dayPoint')
        .map((id) => ({ id, name: texts.terms[id].name.toLowerCase() })),
      // With their capital: in small letters these are ordinary words.
      ...(Object.keys(texts.links) as LinkId[]).map((id) => ({ id: `link:${id}` as const, name: texts.links[id].name })),
    ];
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
    const seen = new Set<TermId | LinkTerm>();
    const parts: Child[] = [];
    let from = 0;
    for (const match of text.matchAll(this.#pattern)) {
      const term = this.#terms.find(({ name }) => name === match[0] || name === match[0].toLowerCase());
      if (!term || seen.has(term.id)) continue;
      seen.add(term.id);
      parts.push(text.slice(from, match.index), h('button', { class: 'term', 'data-term': term.id }, match[0]));
      from = match.index + match[0].length;
      // A button may be followed by a line break, so what closes the sentence is kept with it.
      const closing = /^[.,;:!?)”]+/.exec(text.slice(from))?.[0];
      if (closing) {
        parts.push(h('span', { class: 'together' }, parts.pop(), closing));
        from += closing.length;
      }
    }
    parts.push(text.slice(from));
    return parts;
  };

  /** The name and meaning of a tapped word. */
  readonly explain = (id: string): Named => (id.startsWith('link:') ? this.texts.links[id.slice(5) as LinkId] : this.texts.terms[id as TermId]);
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
  readonly forecast = (one: Forecast): { text: string; mood: Mood } => {
    const say = (key: string, mood: Mood, values?: Record<string, string | number>) => ({ text: this.t(`preview.${key}`, values), mood });
    const amount = (key: string, by: number) => {
      const n = Math.round(Math.abs(by) * 100);
      if (Math.abs(by) < 1e-9) return say(`${key}.same`, 'same');
      return by > 0 ? say(`${key}.${n ? 'more' : 'bitMore'}`, 'better', { n }) : say(`${key}.${n ? 'less' : 'bitLess'}`, 'worse', { n });
    };
    switch (one.change) {
      case 'wins': case 'near': return say(one.change, 'better');
      case 'loses': case 'far': return say(one.change, 'worse');
      case 'quiet': case 'none': return say(one.change, 'same');
      case 'later': return say('later', 'same', { n: one.phase + 1 });
      case 'nearly': return say(`nearly.${one.mood}`, one.mood);
      case 'shortage': return say(`shortage.${one.mood}`, one.mood, { force: this.force(one.force) });
      case 'reach': case 'reserve': case 'halt': return amount(one.change, one.by);
    }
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
