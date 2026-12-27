import {
  TICKS_PER_TURN, type AbilityDef, type AttackDef, type AttackId, type Blow, type Command, type Fight, type FightEvent, type FightLoadout, type FightResult, type FightState,
  type SlotState, type StatSheet, type TimedCommand,
} from '../../contracts/fight/index.ts';
import type { Named } from '../../contracts/index.ts';
import type { SoundId } from '../../contracts/view.ts';
import { h, type Child } from '../dom.ts';
import type { Layer } from '../layers.ts';
import { PART_REGION, partColor, sign } from '../signs.ts';
import { answersAttack, kindOf, wantsAnswer } from './answers.ts';
import { FightClock } from './clock.ts';
import { percent, rounded, timesOver, turns } from './describe.ts';
import { forecast, type Forecast } from './forecast.ts';
import { FigureBar, shapeOf, SignSpot } from './figures.ts';
import { guidePage } from './guide.ts';
import type { Kit } from './kit.ts';
import { sameMove, type Card, type Feature, type Lesson } from './lesson.ts';
import { statSheet } from './sheet.ts';
import { kindSign, signMark } from './signs.ts';
import { shorten, tellTurn, type Line } from './story.ts';

type Place = 0 | 1 | 2 | 3;
type Which = 0 | 1;
interface Bar { element: HTMLElement; at: HTMLElement; value: HTMLElement }

export interface BattleInput {
  loadout: FightLoadout;
  /** Attacks and rules met before. New ones are added. */
  seen: Set<AttackId>;
  /** A practice fight: fewer buttons, and a card at the first turns. */
  lesson?: Lesson;
  done(result: FightResult, commands: readonly TimedCommand[]): void;
}

const ALL: readonly Feature[] = ['chain', 'status', 'focus', 'burst', 'forks'];
/** More than this at once is no longer read. */
const MOST_LINES = 3;
/** Less than this about his blow only distracts. */
const WORTH_SAYING = 20;
/** From here on it is said how many times as hard he hits as in his first turn. */
const MUCH_HARDER = 1.3;
const overUsual = ({ usual, grown }: Blow) => (usual > 0 ? (usual + grown) / usual : 1);
const REST: Command = { do: 'rest' };
const DODGE: Command = { do: 'dodge' };
const BURST: Command = { do: 'burst' };

/** Writes only what changed: this runs ten times a second. */
function say(element: HTMLElement, text: string) { if (element.textContent !== text) element.textContent = text; }
function mark(element: Element, name: string, on: boolean) { if (element.classList.contains(name) !== on) element.classList.toggle(name, on); }
function fill(element: HTMLElement, share: number) {
  const value = Math.max(0, Math.min(1, share)).toFixed(3);
  if (element.style.getPropertyValue('--at') !== value) element.style.setProperty('--at', value);
}
const foeOf = (state: FightState) => state.foes.find(({ id }) => id === state.target) ?? state.foes[0]!;

/**
 * The fight on screen, turn by turn: he shows what he will do, the player chooses one move while
 * everything stands still, and then it plays out. Owns the clock, the fight and all buttons.
 */
export class Battle implements Layer {
  readonly element: HTMLElement;
  readonly #kit: Kit;
  readonly #input: BattleInput;
  readonly #fight: Fight;
  readonly #sheet: StatSheet;
  readonly #burst: AbilityDef | undefined;
  readonly #clock = new FightClock(() => this.#step());
  readonly #shows: ReadonlySet<Feature>;
  /** `playing`: a turn runs, and nothing can be pressed. */
  #now: 'arriving' | 'choosing' | 'playing' | 'over' = 'arriving';
  #chosen: Command | undefined;
  /** Something he tapped to read about, in place of the card. */
  #word: Named | undefined;
  #events: FightEvent[] = [];
  /** What the last turn came down to, read while choosing the next. */
  #lines: readonly Line[] = [];
  readonly #ahead = new Map<string, Forecast>();
  #menu: HTMLElement | undefined;
  /** Whom to go for, when there is more than one. Choosing it is no move. */
  #target: Command | undefined;
  /** He has just changed: the announcement, read while choosing. */
  #turning: Named | undefined;
  readonly #figures: FigureBar | undefined;
  readonly #spots = { dodge: new SignSpot(18), rest: new SignSpot(18), burst: new SignSpot(17) };
  #closed = false;
  #manual = false;
  #frame = 0;

  readonly #el = {
    life: h('i', { class: 'fill' }), share: h('b', { class: 'foe-share' }), turn: h('span', { class: 'fight-time', test: 'turn' }), foe: h('div', { class: 'foe-chips', test: 'foe-chips' }),
    threat: h('div', { class: 'threat', test: 'threat', 'data-key': 'threat' }), then: h('p', { class: 'threat-then', test: 'then' }),
    strip: h('div', { class: 'words', test: 'strip' }), own: h('div', { class: 'own-chips' }),
    dodge: h('button', { class: 'button quiet dodge', test: 'dodge', on: { click: () => this.#press(DODGE) } }),
    rest: h('button', { class: 'button quiet rest', test: 'rest', on: { click: () => this.#press(REST) } }),
    burst: h('button', { class: 'button quiet burst', test: 'burst', on: { click: () => this.#press(BURST) } }),
  };
  readonly #bars: Readonly<Record<'hp' | 'shield' | 'breath' | 'focus', Bar>>;
  readonly #columns: { element: HTMLElement; name: HTMLElement; slots: { button: HTMLElement; note: HTMLElement; spot: SignSpot; which: Which }[] }[];
  readonly #header: HTMLElement;
  readonly #footer: HTMLElement;

  constructor(kit: Kit, input: BattleInput) {
    this.#kit = kit;
    this.#input = input;
    const { engine, boss, texts } = kit.input;
    const { lesson, loadout } = input;
    this.#fight = engine.start({ loadout, opponent: boss });
    this.#sheet = engine.sheet(loadout);
    this.#burst = kit.burst(loadout);
    this.#shows = new Set(lesson?.level.shows ?? ALL);
    const { t } = kit;
    const el = this.#el;
    // By signs and figures, or by the rules of the first proof, where a move has no sign.
    this.#figures = loadout.figures && new FigureBar(kit, loadout.figures);
    this.#bars = { hp: this.#bar('life'), shield: this.#bar('shield'), breath: this.#bar('breath'), focus: this.#bar('focus') };

    this.#columns = loadout.row.map((element, place) => {
      const slots = loadout.abilities[place]!.flatMap((ability, which) => {
        if (lesson && !lesson.level.abilities.includes(ability.id)) return [];
        const name = kit.abilityName(ability.id);
        const note = h('span', { class: 'ability-note' });
        const spot = new SignSpot(17);
        const button = h('button', {
          class: 'ability', test: `ability-${place}-${which}`, 'data-ability': ability.id,
          on: { click: () => this.#press({ do: 'ability', slot: { place: place as Place, which: which as Which } }) },
        }, h('span', { class: 'ability-kind' }, this.#figures ? spot.element : kindSign(kindOf(ability), 15), t(`word.${kindOf(ability)}`)), h('span', { class: `ability-name${/\S{11}/.test(name) ? ' long' : ''}` }, name), note);
        return [{ button, note, spot, which: which as Which }];
      });
      const name = h('span', { class: 'column-name' }, kit.elementName(element));
      return { name, slots, element: h('div', { class: 'column', hidden: slots.length === 0, style: `--own:${partColor(element)}` }, name, slots.map(({ button }) => button)) };
    });
    const shown = this.#columns.filter(({ slots }) => slots.length > 0);
    el.rest.append(this.#figures ? this.#spots.rest.element : kindSign('breath', 20), h('span', {}, t('fight.rest')));
    if (this.#figures) el.burst.append(this.#spots.burst.element);
    el.burst.append(h('span', {}, t('fight.burst')));

    this.#header = h('header', { class: 'fight-top' },
      h('div', { class: 'fight-name' }, h('h2', {}, lesson ? t(`level.${lesson.level.id}`) : texts.opponents[boss.id]!.name), el.turn,
        h('button', { class: 'icon', test: 'menu', 'aria-label': t('fight.menu'), on: { click: () => this.#openMenu() } }, sign('menu'))),
      h('div', { class: 'foe-life' }, el.life, h('span', {}, t('fight.foeLife')), el.share, boss.phases.slice(1).map(({ from }) => h('i', { class: 'phase-mark', style: `left:${from * 100}%` }))),
      el.threat, h('div', { class: 'under-threat' }, el.then, el.foe));
    this.#footer = h('footer', { class: 'fight-bottom' }, el.own,
      h('div', { class: `gauges${this.#sheet.maxShield > 0 ? ' wide-narrow' : ' one'}` }, this.#bars.hp.element, this.#sheet.maxShield > 0 && this.#bars.shield.element),
      h('div', { class: `gauges${this.#shows.has('focus') ? '' : ' one'}` }, this.#bars.breath.element, this.#shows.has('focus') && this.#bars.focus.element),
      this.#figures && loadout.figures!.length > 0 && this.#figures.element,
      h('div', { class: 'abilities', style: `--columns:${shown.length}` }, shown.map(({ element }) => element)),
      h('div', { class: `fight-buttons${this.#shows.has('burst') ? '' : ' two'}` }, el.dodge, el.rest, this.#shows.has('burst') && el.burst));
    this.element = h('section', { class: `fight${this.#figures ? ' by-signs' : ''}`, test: 'fight', on: { click: (event) => this.#explain(event) } }, this.#header, h('div', { class: 'between' }, el.strip), this.#footer);
  }

  get state(): FightState { return this.#fight.state; }

  /** Call once the element is in the page, so the view knows its room before he arrives. */
  place() {
    this.#insets();
    addEventListener('resize', this.#insets);
  }
  /** Call when he has arrived. */
  begin() {
    const loop = (now: number) => {
      if (this.#closed) return;
      this.#clock.frame(now);
      this.#frame = requestAnimationFrame(loop);
    };
    this.#frame = requestAnimationFrame(loop);
    document.addEventListener('visibilitychange', this.#hidden);
    // So he already stands as he will strike.
    this.#kit.input.view.update(this.state, []);
    this.#choose();
  }

  /** For tests: this many steps at once, until it is the player's turn. Returns how many were taken. */
  advance(ticks: number): number {
    for (let taken = 0; taken < ticks; taken++) {
      if (this.#now !== 'playing') return taken;
      this.#step();
    }
    return ticks;
  }
  /** For tests: time only passes through `advance`. */
  set manual(on: boolean) {
    this.#manual = on;
    // He arrives in his own time.
    if (this.#now !== 'arriving') this.#run(this.#now === 'playing');
  }

  render() { this.#draw(); }
  closed() {
    this.#closed = true;
    this.#clock.running = false;
    cancelAnimationFrame(this.#frame);
    removeEventListener('resize', this.#insets);
    document.removeEventListener('visibilitychange', this.#hidden);
  }
  /** Back closes what is open, then the choice, then asks with the menu. A second time it leaves. */
  back(): boolean {
    if (this.#now === 'over') { this.#kit.input.view.skip(); return true; }
    if (this.#menu) return false;
    this.#openMenu();
    return true;
  }

  readonly #insets = () => this.#kit.input.view.setInsets({ top: Math.round(this.#header.getBoundingClientRect().height), bottom: Math.round(this.#footer.getBoundingClientRect().height) });
  readonly #hidden = () => { if (this.#now === 'playing') this.#run(!document.hidden && !this.#menu); };
  #sound(id: SoundId, place?: number) {
    const element = place === undefined ? undefined : this.#input.loadout.row[place];
    this.#kit.input.audio.play(id, element && PART_REGION[element]);
  }

  // Turns

  #run(on: boolean) {
    this.#clock.running = on && !this.#manual;
    this.#kit.input.view.setPaused(!on);
  }

  /** His plan is on the table and everything stands still. */
  #choose() {
    this.#now = 'choosing';
    this.#chosen = undefined;
    this.#word = undefined;
    this.#ahead.clear();
    this.#lines = this.#tell();
    this.#turning = this.#turned();
    this.#run(false);
    const attack = this.#attack();
    if (attack && wantsAnswer(attack) && this.#gathers === 0) this.#sound(attack.answers.interrupt ? 'warnInterrupt' : attack.answers.evade ? 'warnEvade' : attack.answers.guard ? 'warnGuard' : 'warnBrace');
    this.#draw();
  }

  #play(command: Command) {
    this.#now = 'playing';
    this.#chosen = undefined;
    this.#word = undefined;
    this.#events = [];
    this.#lines = [];
    const attack = this.#attack();
    // One thing to learn at a time: his attack gets its card the next time it comes.
    const rule = this.#unread();
    if (rule) this.#input.seen.add(rule.key);
    else if (attack) this.#input.seen.add(attack.id);
    this.#run(true);
    this.#step(this.#target ? [this.#target, command] : [command]);
    this.#target = undefined;
  }

  #step(commands: readonly Command[] = []) {
    const events = this.#fight.step(commands);
    const { state } = this;
    this.#events.push(...events);
    this.#kit.input.view.update(state, events);
    if (!state.result) for (const event of events) this.#heard(event);
    if (state.result) { this.#draw(); void this.#end(state.result); return; }
    if (state.turn.choosing) this.#choose(); else this.#draw();
  }

  async #end(result: FightResult) {
    this.#now = 'over';
    this.#clock.running = false;
    this.#menu?.remove();
    const { view, audio } = this.#kit.input;
    view.setPaused(false);
    audio.music({ at: 'silence' });
    this.#sound(result.won ? 'won' : 'lost');
    this.element.classList.add('ending');
    this.#el.strip.replaceChildren();
    this.#el.rest.replaceWith(this.#kit.button(this.#kit.t('fight.skip'), () => view.skip(), { test: 'skip' }));
    await view.end(result.won);
    if (!this.#closed) this.#input.done(result, this.#fight.commands);
  }

  /** Whether what he saved up comes with the attack of this turn. */
  get #returnsNow(): boolean { return (this.state.coming[0]?.blow?.stored ?? 0) >= 1; }
  #storedWord(stored: number): string { return this.#kit.t(this.#returnsNow ? 'threat.stored' : 'threat.saved', { n: rounded(stored) }); }

  #attack(): AttackDef | undefined {
    const next = this.state.coming[0];
    return next && this.#kit.attack(next.attack);
  }
  /** Turns until an attack lands that he takes more than one for. 0: it lands this turn. */
  get #gathers(): number {
    const next = this.state.coming[0];
    return next ? Math.max(0, Math.ceil(next.lands / TICKS_PER_TURN) - 1) : 0;
  }
  /** The turn as it will go with this move. There is no chance, so this is exact. */
  #forecast(command: Command): Forecast {
    const key = JSON.stringify(command);
    let found = this.#ahead.get(key);
    if (!found) {
      const { engine, boss } = this.#kit.input;
      found = forecast(engine, { loadout: this.#input.loadout, opponent: boss }, this.#fight.commands, this.state.tick, command);
      this.#ahead.set(key, found);
    }
    return found;
  }

  // What the player does

  #ability(place: number, which: number): AbilityDef { return this.#input.loadout.abilities[place]![which as Which]; }
  #slot(command: Command): SlotState | undefined {
    return command.do === 'ability' ? this.state.elements[command.slot.place]!.slots[command.slot.which] : undefined;
  }
  #usable(command: Command): boolean {
    switch (command.do) {
      case 'dodge': return this.state.dodges >= 1;
      case 'burst': return this.state.burst >= 0.999;
      case 'ability': return !this.#slot(command)!.notNow;
      default: return true;
    }
  }
  /** Whether this helps against what he is about to do. */
  #helps(command: Command): boolean {
    const attack = this.#attack();
    // Too early is no help: what he gathers for has to be answered when it lands.
    if (!attack || !wantsAnswer(attack) || this.#gathers > 0) return false;
    return command.do === 'dodge' ? attack.answers.evade : command.do === 'ability' && answersAttack(this.#ability(command.slot.place, command.slot.which), attack);
  }

  #press(command: Command) {
    void this.#kit.input.audio.unlock();
    if (this.#now !== 'choosing') return;
    if (this.#input.lesson && !this.#input.lesson.allows(command)) return this.#sound('refused');
    this.#word = undefined;
    this.#chosen = sameMove(this.#chosen, command) ? undefined : command;
    this.#sound('tap');
    this.#draw();
  }
  aim(foe: string) {
    if (this.#now === 'choosing' && this.state.foes.length > 1) this.#target = { do: 'target', foe };
  }
  #confirm() {
    const command = this.#chosen;
    if (this.#now !== 'choosing' || !command || !this.#usable(command)) return;
    this.#play(command);
  }

  /** The next of his own rules that the player has not read, by the second proof. */
  #unread(): { key: string; about: Named } | undefined {
    if (!this.#figures || this.#input.lesson || this.#turning) return undefined;
    const { texts, input: { boss } } = this.#kit;
    for (const rule of boss.rules) {
      const key = `rule.${boss.id}.${rule.rule}`;
      const about = this.#input.seen.has(key) ? undefined : texts.fightRule(rule);
      if (about) return { key, about };
    }
    return undefined;
  }

  // What happened

  #tell(): readonly Line[] {
    const { t, texts } = this.#kit;
    return tellTurn(this.#events, { t, texts, abilityName: (id) => this.#kit.abilityName(id), attackName: (id) => this.#kit.attackName(id) });
  }

  #heard(event: FightEvent) {
    switch (event.type) {
      case 'used': if (event.slot === 'burst') this.#sound('burst', 3); else this.#sound(event.linked ? 'link' : 'partWorks', event.slot.place); return;
      case 'answered': if (!event.byMeter) this.#sound(event.how); return;
      case 'hurt': this.#sound(this.#kit.attack(event.attack).weight === 'minor' ? 'hurtLight' : 'hurt'); return;
      case 'reaction': this.#sound('reaction'); return;
      case 'chainFull': this.#sound('chainFull'); return;
      case 'opening': case 'broken': this.#sound('opening'); return;
      case 'phase': if (event.phase > 0) this.#sound('phase'); return;
      default: return;
    }
  }

  /** What is different from now on, when he changed in the turn that is over. */
  #turned(): Named | undefined {
    const { texts, input: { boss } } = this.#kit;
    const event = this.#events.findLast((one) => one.type === 'phase' && one.phase > 0);
    return event?.type === 'phase' ? texts.turningPoints?.[boss.id]?.[event.phase - 1] : undefined;
  }

  // Drawing

  #bar(kind: 'life' | 'shield' | 'breath' | 'focus'): Bar {
    const at = h('i', { class: 'fill' });
    const value = h('b', {});
    const stat = { life: 'maxHp', shield: 'maxShield', breath: 'maxBreath', focus: 'maxFocus' }[kind];
    return { at, value, element: h('div', { class: `bar ${kind}`, test: `bar-${kind}`, 'data-key': stat }, at, h('span', {}, this.#kit.t(`fight.${kind}`)), value) };
  }

  #draw() {
    const { state } = this;
    for (const name of ['arriving', 'choosing', 'playing'] as const) mark(this.element, name, this.#now === name);
    this.#drawFoe(state);
    this.#drawThreat(state);
    this.#drawSelf(state);
    // First the card: what it asks for decides which buttons work.
    this.#drawStrip();
    this.#drawMoves(state);
  }

  #drawFoe(state: FightState) {
    const { t, texts } = this.#kit;
    const total = state.foes.reduce((sum, { maxHp }) => sum + maxHp, 0);
    const left = state.foes.reduce((sum, { hp }) => sum + Math.max(0, hp), 0);
    fill(this.#el.life, left / total);
    say(this.#el.share, percent(left > 0 ? Math.max(0.01, left / total) : 0));
    const last = Math.floor(state.timeLeft / TICKS_PER_TURN);
    const all = Math.round(this.#kit.input.boss.timeLimit / TICKS_PER_TURN);
    say(this.#el.turn, last <= 5 ? t('fight.turnsLeft', { n: last }) : this.#figures && !this.#input.lesson ? t('fight.turnOf', { n: state.turn.number, all }) : t('fight.turn', { n: state.turn.number }));
    mark(this.#el.turn, 'low', last <= 5);
    const foe = foeOf(state);
    const chips: { key: string; text: string; class: string }[] = [];
    const blow = this.#now === 'choosing' || this.#now === 'playing' ? state.coming[0]?.blow : undefined;
    if (foe.stored >= WORTH_SAYING) chips.push({ key: 'stored', text: this.#storedWord(foe.stored), class: 'bad' });
    if (blow && overUsual(blow) >= MUCH_HARDER) chips.push({ key: 'grown', text: t('threat.grown', { n: timesOver(overUsual(blow)) }), class: 'bad' });
    if (foe.readyFor > 0) chips.push({ key: 'ready', text: t('fight.ready'), class: 'bad' });
    if (foe.brokenFor > 0) chips.push({ key: 'broken', text: t('fight.broken'), class: 'gold' });
    if (foe.openFor > 0) chips.push({ key: 'open', text: t('fight.open'), class: 'gold' });
    if (this.#shows.has('status')) for (const { status, stacks } of foe.statuses) chips.push({ key: status, text: `${texts.statuses[status].name}${stacks > 1 ? ` ×${stacks}` : ''}`, class: 'on' });
    this.#chips(this.#el.foe, chips);
  }

  /** Reuses the elements, so nothing flickers. */
  #chips(host: HTMLElement, wanted: readonly { key: string; text: string; class: string }[]) {
    const old = new Map([...host.children].map((one) => [(one as HTMLElement).dataset.key!, one as HTMLElement]));
    const next = wanted.map(({ key, text, class: kind }) => {
      const chip = old.get(key) ?? h('span', { 'data-key': key });
      chip.className = `mini-chip ${kind}`;
      say(chip, text);
      return chip;
    });
    if (next.length !== host.children.length || next.some((one, i) => host.children[i] !== one)) host.replaceChildren(...next);
  }

  /** What he does this turn. It stays up until the turn is over. */
  #drawThreat(state: FightState) {
    const { t, texts } = this.#kit;
    const { threat, then } = this.#el;
    if (this.#now === 'playing' || this.#now === 'over') return;
    const attack = this.#attack();
    threat.className = `threat${attack && attack.weight !== 'minor' ? ' major' : ''}${attack?.weight === 'deadly' ? ' deadly' : ''}`;
    // While he arrives there is nothing to work out yet.
    const cost = attack && this.#now === 'choosing' && attack.hits.length > 0 ? this.#forecast(REST) : undefined;
    const signs = attack && wantsAnswer(attack);
    const gathers = this.#gathers;
    threat.replaceChildren(...(attack ? [
      h('span', { class: 'threat-top' }, h('span', { class: 'label' }, t(gathers > 0 ? 'threat.gathers' : 'threat.now')), signs && this.#kit.answers(attack, 22)),
      h('span', { class: 'threat-name' }, h('b', { class: 'threat-title' }, this.#kit.attackName(attack.id)), gathers > 0 ? h('b', { class: 'threat-cost soft', test: 'threat-gathers' }, t('threat.in', { turns: turns(t, gathers * TICKS_PER_TURN) })) : cost?.deadly ? h('b', { class: 'threat-cost bad', test: 'threat-cost' }, t('threat.deadly')) : cost && (cost.you >= 1 ? h('b', { class: 'threat-cost', test: 'threat-cost' }, t('threat.cost', { n: rounded(cost.you) }))
        : cost.shield >= 1 && h('b', { class: 'threat-cost shielded' }, t('threat.shield', { n: rounded(cost.shield) })))),
      h('span', { class: 'threat-call' }, attack.weight === 'minor' ? t(this.#figures && cost && (cost.deadly || cost.you > state.maxHp * 0.15) ? 'threat.alone' : 'threat.light') : gathers > 0 ? t('threat.gathers.line') : texts.attacks[attack.id]?.call),
    ] : []));
    const fork = this.#shows.has('forks') && state.coming[1]?.fork;
    if (fork && texts.sees) {
      const name = (id: AttackId) => h('b', {}, this.#kit.attackName(id));
      then.replaceChildren(...[`${texts.sees(fork.when)}: `, name(fork.instead), `. ${t('fight.otherwise')} `, name(fork.otherwise)]);
      return;
    }
    const later = state.coming.slice(1, this.#figures ? 2 : 3).map(({ attack: id }) => this.#kit.attackName(id));
    say(then, later.length ? t('fight.then', { list: later.join(', ') }) : '');
  }

  #drawSelf(state: FightState) {
    const { texts } = this.#kit;
    const bar = (one: Bar, value: number, max: number) => {
      fill(one.at, max > 0 ? value / max : 0);
      say(one.value, rounded(Math.max(0, value)));
    };
    bar(this.#bars.hp, Math.ceil(state.hp), state.maxHp);
    mark(this.#bars.hp.element, 'low', state.hp < state.maxHp * 0.3);
    bar(this.#bars.shield, state.shield, Math.max(state.maxShield, state.shield, 1));
    bar(this.#bars.breath, state.breath, state.maxBreath);
    bar(this.#bars.focus, state.focus, state.maxFocus);
    this.#chips(this.#el.own, [
      ...(state.shield >= 1 && state.maxShield <= 0 ? [{ key: 'maxShield', text: `${this.#kit.t('fight.shield')} ${rounded(state.shield)}`, class: 'on' }] : []),
      ...(state.delayed >= 1 ? [{ key: 'later', text: this.#kit.t('fight.later', { n: rounded(state.delayed) }), class: 'bad' }] : []),
      ...state.ailments.map(({ ailment }) => ({ key: ailment, text: texts.ailments[ailment].name, class: 'bad' })),
      ...state.buffs.filter(({ id }) => texts.abilities[id]).map(({ id }) => ({ key: id, text: this.#kit.abilityName(id), class: 'on' })),
    ]);
  }

  #price(slot: SlotState): string {
    const { t } = this.#kit;
    const { cost } = slot;
    const said = [cost.breath > 0 && t('fight.cost.breath', { n: rounded(cost.breath) }), cost.focus > 0 && t('fight.cost.focus', { n: rounded(cost.focus) })].filter(Boolean);
    return said.length ? said.join(', ') : t('fight.cost.none');
  }

  #drawMoves(state: FightState) {
    const { t } = this.#kit;
    const { lesson } = this.#input;
    const choosing = this.#now === 'choosing';
    const draw = (button: HTMLElement, command: Command, spot?: SignSpot) => {
      const shape = this.#figures && shapeOf(command, state);
      spot?.draw(shape);
      mark(button, 'finishes', choosing && !!shape && shape.finishes.length > 0);
      const allowed = !choosing || !lesson || lesson.allows(command);
      mark(button, 'off', !this.#usable(command));
      mark(button, 'aside', !allowed);
      mark(button, 'asked', choosing && !!lesson && allowed && !!this.#asks() && !sameMove(this.#chosen, command));
      mark(button, 'helps', choosing && allowed && this.#usable(command) && this.#helps(command));
      mark(button, 'chosen', sameMove(this.#chosen, command));
    };
    const { row } = this.#input.loadout;
    this.#figures?.draw(state, choosing && this.#chosen ? shapeOf(this.#chosen, state) : undefined, choosing);
    this.#columns.forEach((column, place) => {
      const lit = this.#shows.has('chain') && state.chain.ticks > 0 && (state.chain.next === place || state.chain.also.includes(place as Place));
      mark(column.element, 'lit', lit);
      const giver = row[(place + row.length - 1) % row.length]!;
      const element = state.elements[place]!;
      const worn = element.fatigue > 0.6;
      mark(column.element, 'worn', worn);
      say(column.name, lit ? t(`lit.${this.#kit.element(giver).link}`) : worn ? t('fight.worn') : this.#kit.elementName(element.element));
      for (const { button, note, spot, which } of column.slots) {
        const slot = element.slots[which];
        draw(button, { do: 'ability', slot: { place: place as Place, which } }, spot);
        mark(button, 'read', !!slot.read);
        mark(button, 'poor', slot.notNow === 'breath' || slot.notNow === 'focus');
        const wait = slot.lockedFor ?? slot.wait;
        say(note, wait > 0 && slot.charges < 1 || slot.lockedFor ? t('fight.wait', { n: Math.ceil(wait / TICKS_PER_TURN) }) : this.#price(slot));
      }
    });

    const { dodge, rest, burst } = this.#el;
    const max = Math.max(state.dodges, Math.round(this.#sheet.dodgeCharges));
    const pips = `${state.dodges}/${max}`;
    if (dodge.dataset.pips !== pips) {
      dodge.dataset.pips = pips;
      dodge.replaceChildren(this.#figures ? this.#spots.dodge.element : kindSign('evade', 22), h('span', { class: 'dodge-text' }, t('fight.dodge'), h('span', { class: 'dodge-pips', 'aria-label': pips }, Array.from({ length: max }, (_, i) => h('i', { class: i < state.dodges ? 'on' : '' })))));
    }
    draw(dodge, DODGE, this.#spots.dodge);
    draw(rest, REST, this.#spots.rest);
    draw(burst, BURST, this.#spots.burst);
    fill(burst, state.burst);
    mark(burst, 'ready', state.burst >= 0.999);
  }

  // The strip: the one place for words

  #asks(): Command | undefined { return this.#card()?.must; }
  #card(): Card | undefined { return this.#now === 'choosing' ? this.#input.lesson?.card(this.state) : undefined; }

  #drawStrip() {
    const { t, texts } = this.#kit;
    const { strip } = this.#el;
    if (this.#now === 'arriving' || this.#now === 'over') return strip.replaceChildren();
    if (this.#now === 'playing') {
      // One line at a time: what happens now. All of it can be read back while choosing.
      const lines = this.#tell().filter(({ mood }) => mood !== 'soft').slice(-1);
      const old = strip.firstElementChild;
      const key = lines.map(({ text }) => text).join('|');
      if (old instanceof HTMLElement && old.dataset.said === key) return;
      strip.replaceChildren(h('div', { class: 'story', 'data-said': key }, lines.map((line) => this.#line(line))));
      return;
    }
    const chosen = this.#chosen;
    const card = this.#card();
    if (this.#word) return strip.replaceChildren(h('div', { class: 'strip-card' }, h('b', { class: 'strip-title' }, this.#word.name), h('p', {}, this.#word.line)));
    if (chosen) return strip.replaceChildren(h('div', { class: 'strip-card about-move', test: 'move' }, this.#aboutMove(chosen)));
    const attack = this.#attack();
    const lines = shorten(this.#lines, MOST_LINES);
    const turning = this.#turning;
    const about = card || turning ? undefined : this.#unread()?.about;
    const tip = !card && !turning && !about && !this.#input.lesson && attack && attack.weight !== 'minor' && !this.#input.seen.has(attack.id) ? texts.attacks[attack.id] : undefined;
    strip.replaceChildren(h('div', { class: 'strip-card' },
      // A card has the word; the news of the last turn then takes one line at most.
      card ? [h('b', { class: 'strip-title', test: `lesson-${card.id}` }, t(`lesson.${card.id}`)), h('p', {}, t(`lesson.${card.id}.line`))]
        : turning ? [h('span', { class: 'label' }, t('strip.turning')), h('b', { class: 'strip-title', test: 'turning' }, turning.name), h('p', {}, turning.line)]
        : about ? [h('span', { class: 'label' }, t('strip.rule')), h('b', { class: 'strip-title', test: 'rule' }, about.name), h('p', {}, about.line)]
        : tip ? [h('b', { class: 'strip-title' }, t('strip.new', { name: tip.name })), h('p', {}, tip.tip)]
        : [lines.length > 0 && h('div', { class: 'story last', test: 'last-turn' }, h('span', { class: 'label' }, t('strip.last')), lines.map((line) => this.#line(line))),
          h('b', { class: 'strip-title' }, t(this.state.turn.number === 1 ? 'strip.first' : 'strip.choose')), this.state.turn.number === 1 && h('p', { class: 'move-line' }, t('strip.first.line'))]));
  }
  #line({ mood, text, about }: Line) { return h('p', { class: `story-line ${mood}`, ...(about ? { 'data-key': about } : {}) }, text); }

  #aboutMove(command: Command): Child {
    const { t, texts } = this.#kit;
    const { state } = this;
    const usable = this.#usable(command);
    const attack = this.#attack();
    let title = ''; let line: string | undefined; let facts: string[] = []; let not = '';
    if (command.do === 'ability') {
      const ability = this.#ability(command.slot.place, command.slot.which);
      const slot = this.#slot(command)!;
      title = this.#kit.abilityName(ability.id);
      line = texts.abilities[ability.id]?.line;
      const { row } = this.#input.loadout;
      const link = this.#kit.element(row[(command.slot.place + row.length - 1) % row.length]!).link;
      if (this.#shows.has('chain') && state.chain.next === command.slot.place && state.chain.ticks > 0) facts = [this.#figures ? t(`lit.${link}`) : t('move.linked', { link: t(`link.${link}.line`) })];
      if (slot.notNow) not = t(`pause.not.${slot.notNow}`, { turns: turns(t, slot.lockedFor ?? slot.wait) });
    } else if (command.do === 'dodge') {
      title = t('fight.dodge');
      line = t('move.dodge');
      if (!usable) not = t('move.dodge.none', { turns: turns(t, state.nextDodge) });
    } else if (command.do === 'burst') {
      title = this.#burst ? this.#kit.abilityName(this.#burst.id) : t('fight.burst');
      line = this.#burst && texts.abilities[this.#burst.id]?.line;
      if (!usable) not = t(this.#figures ? 'move.burst.figures' : 'move.burst.none', { n: percent(state.burst) });
    } else {
      title = t('fight.rest');
      line = t('move.rest');
    }
    const ahead = usable ? this.#forecast(command) : undefined;
    const chips = this.#figures && ahead ? this.#chipsOf(command, ahead, facts) : undefined;
    return [
      h('b', { class: 'strip-title' }, title), line && h('p', { class: 'move-line' }, line), chips ?? facts.map((fact) => h('p', { class: 'move-link' }, fact)),
      ahead ? h('div', { class: 'ahead', test: 'ahead' },
        h('span', { class: 'ahead-one' }, h('span', { class: 'soft small' }, t('ahead.foe')), h('b', { class: 'gold' }, ahead.foe >= 1 ? `−${rounded(ahead.foe)}` : '0')),
        h('span', { class: 'ahead-one' }, h('span', { class: 'soft small' }, attack && attack.hits.length > 0 && this.#gathers === 0 ? t('ahead.you.by', { name: this.#kit.attackName(attack.id) }) : t('ahead.you')), ahead.deadly ? h('b', { class: 'bad deadly-word', test: 'deadly' }, t('threat.fatal')) : ahead.you < 1 && ahead.shield >= 1 ? h('b', { class: 'shielded' }, t('ahead.shield', { n: rounded(ahead.shield) }))
          : h('b', { class: ahead.you >= 1 ? 'bad' : 'good' }, ahead.you >= 1 ? `−${rounded(ahead.you)}` : '0')),
        h('button', { class: `button ${ahead.deadly ? 'quiet' : 'main'}`, test: 'confirm', on: { click: () => this.#confirm() } }, t('move.do')))
        : h('p', { class: 'move-not' }, not),
    ];
  }

  /** What else this move brings about, each in two or three words. */
  #chipsOf(command: Command, ahead: Forecast, facts: readonly string[]): Child {
    const { t, texts } = this.#kit;
    const { state } = this;
    const chip = (text: string, kind = '') => h('span', { class: `mini-chip ${kind}` }, text);
    const next = state.coming[1];
    const then = ahead.after.coming[0];
    const reads = !!this.#slot(command)?.read;
    // What the move itself changes about his blow. Dodged or interrupted, it no longer matters.
    const before = state.coming[0]?.blow;
    const hits = before && ahead.blow && ahead.you + ahead.shield >= 1 ? ahead.blow : undefined;
    const returned = hits ? hits.stored - before!.stored : 0;
    const saved = ahead.after.result ? 0 : foeOf(ahead.after).stored - foeOf(state).stored;
    const softened = hits ? hits.weakened - before!.weakened : 0;
    const chips = [
      ...ahead.figures.map((id) => h('span', { class: 'mini-chip gold', test: 'makes' }, signMark('any', 13), texts.figures?.[id]?.name ?? id)),
      ...facts.map((fact) => chip(fact, 'on')),
      returned >= WORTH_SAYING && chip(t('move.returns', { n: rounded(returned) }), 'bad'),
      saved >= WORTH_SAYING && chip(t('move.returns.next', { n: rounded(saved) }), 'bad'),
      softened >= WORTH_SAYING && chip(t('move.softens', { n: rounded(softened) }), 'good'),
      ahead.absorbed >= 1 && chip(t('move.absorbed', { n: rounded(ahead.absorbed) }), 'bad'),
      reads && chip(t('move.read'), 'bad'),
      // Only where it depends on this move: otherwise it is above already.
      this.#shows.has('forks') && next?.fork && then && !ahead.after.result && h('span', { class: 'mini-chip', test: 'then-ahead' }, t('move.then', { name: this.#kit.attackName(then.attack) })),
    ].filter(Boolean);
    return chips.length > 0 && h('div', { class: 'move-chips' }, chips);
  }
  /** Every status and bar explains itself. */
  #explain(event: Event) {
    const key = (event.target as Element).closest<HTMLElement>('[data-key]')?.dataset.key;
    if (!key || this.#now !== 'choosing') return;
    const { texts, t } = this.#kit;
    const attack = this.#attack();
    const words: Readonly<Record<string, Named | undefined>> = {
      ...texts.stats, ...texts.abilities, ...texts.statuses, ...texts.ailments, ...texts.reactions, ...texts.figures,
      open: { name: t('fight.open'), line: t('call.open.line') }, broken: { name: t('fight.broken'), line: t('call.broken.line') },
      ...(attack && this.state.coming[0]?.blow ? {
        grown: { name: t('threat.grown', { n: timesOver(overUsual(this.state.coming[0].blow)) }), line: t('threat.grown.line') },
      } : {}),
      stored: { name: this.#storedWord(foeOf(this.state).stored), line: t(this.#returnsNow ? 'threat.stored.line' : 'threat.saved.line') },
      later: { name: t('fight.later', { n: rounded(this.state.delayed) }), line: t('fight.later.line') },
      ready: { name: t('fight.ready'), line: t('fight.ready.line') }, basic: { name: t('basic.title'), line: t('basic.line') },
      threat: attack && texts.attacks[attack.id] && { name: this.#kit.attackName(attack.id), line: `${texts.attacks[attack.id]!.line} ${texts.attacks[attack.id]!.tip}` },
    };
    const word = words[key];
    if (!word) return;
    this.#word = this.#word?.name === word.name ? undefined : word;
    this.#chosen = undefined;
    this.#sound('tap');
    this.#draw();
  }

  // The menu

  #openMenu() {
    if (this.#menu || this.#now === 'over' || this.#now === 'arriving') return;
    const { t } = this.#kit;
    const close = () => {
      this.#menu?.remove();
      this.#menu = undefined;
      if (this.#now === 'playing') this.#run(true);
    };
    const over = (page: (back: () => void) => HTMLElement) => () => { const one: HTMLElement = page(() => one.remove()); this.element.append(one); };
    this.#menu = h('div', { class: 'fight-menu', test: 'fight-menu', on: { click: (event) => { if (event.target === this.#menu) close(); } } }, h('div', { class: 'fight-menu-card' },
      this.#kit.button(t('fight.resume'), close, { test: 'resume', kind: 'main' }),
      this.#kit.button(t('choose.how'), over((back) => guidePage(this.#kit, back)), { test: 'open-guide' }),
      this.#kit.button(t('stats.title'), over((back) => this.#kit.page(t('stats.title'), 'stats-page', back, statSheet(this.#kit, this.#input.loadout))), { test: 'open-stats' }),
      this.#kit.button(t('fight.stop'), () => this.#stop(), { test: 'stop' })));
    this.element.append(this.#menu);
    if (this.#now === 'playing') this.#run(false);
  }
  #stop() {
    if (this.#now === 'over') return;
    this.#menu?.remove();
    this.#menu = undefined;
    this.#now = 'playing';
    this.#step([{ do: 'giveUp' }]);
  }
}
