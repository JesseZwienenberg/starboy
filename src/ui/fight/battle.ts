import type {
  AbilityDef, AttackDef, AttackId, Command, Fight, FightEvent, FightLoadout, FightResult, FightState, ElementId, SlotState, StatSheet, TimedCommand, Ticks,
} from '../../contracts/fight/index.ts';
import type { Named } from '../../contracts/index.ts';
import type { SoundId } from '../../contracts/view.ts';
import { h, type Child } from '../dom.ts';
import type { Layer } from '../layers.ts';
import { PART_REGION, partColor, sign } from '../signs.ts';
import { answerOf, covered, dodgeAnswer, kindOf, timing, wantsAnswer, winding, worksAgainst, type Answer } from './answers.ts';
import { FightClock } from './clock.ts';
import { minutes, percent, rounded, seconds, ticking } from './describe.ts';
import { guidePage } from './guide.ts';
import type { Kit } from './kit.ts';
import type { Lesson, Spot } from './lesson.ts';
import { statSheet } from './sheet.ts';
import { kindSign, pauseSign } from './signs.ts';

type Place = 0 | 1 | 2 | 3;
type Which = 0 | 1;
/** What the card in the middle is about while everything stands still. */
type Reading = { about: 'coming' } | { about: 'move'; command: Command } | { about: 'attack'; attack: AttackId } | { about: 'word'; word: Named } | { about: 'lesson' };
type Mood = 'good' | 'bad' | 'gold';
interface Meter { element: HTMLElement; at: HTMLElement; label: HTMLElement }
interface Bar { element: HTMLElement; at: HTMLElement; late: HTMLElement; value: HTMLElement }

export interface BattleInput {
  loadout: FightLoadout;
  /** Attacks met before. New ones are added. */
  seen: Set<AttackId>;
  /** Ideas explained before. New ones are added. */
  told: Set<string>;
  /** Stand still at every new attack. */
  assist: boolean;
  /** The practice fight: cards come up, and only what they ask for works. */
  lesson?: Lesson;
  done(result: FightResult, commands: readonly TimedCommand[]): void;
}

/** With this many ticks left every answer still works, and there is something to see. */
const NEW_ATTACK_STOPS_AT: Ticks = 16;
const CALLOUT = 1500;
const TIP = 5000;

const sameMove = (a: Command | undefined, b: Command) => !!a && (a.do === 'ability' && b.do === 'ability'
  ? a.slot.place === b.slot.place && a.slot.which === b.slot.which : a.do === b.do);

/** Writes only what changed: this runs ten times a second. */
function say(element: HTMLElement, text: string) { if (element.textContent !== text) element.textContent = text; }
function mark(element: Element, name: string, on: boolean) { if (element.classList.contains(name) !== on) element.classList.toggle(name, on); }
function fill(element: HTMLElement, share: number, name = '--at') {
  const value = Math.max(0, Math.min(1, share)).toFixed(3);
  if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
}

const foe = (state: FightState) => state.foes.find(({ id }) => id === state.target) ?? state.foes[0]!;

/** The fight on screen: owns the clock, the fight and all buttons. The view draws what is between them. */
export class Battle implements Layer {
  readonly element: HTMLElement;
  readonly #kit: Kit;
  readonly #input: BattleInput;
  readonly #fight: Fight;
  readonly #sheet: StatSheet;
  readonly #burst: AbilityDef | undefined;
  readonly #clock = new FightClock(() => this.#step());
  #queue: Command[] = [];
  /** An answer chosen while standing still, kept until it is in time for this attack. */
  #held: { command: Command; answer: Answer; attack: AttackId } | undefined;
  #chosen: Command | undefined;
  #reading: Reading = { about: 'coming' };
  #paused = true;
  /** He is still coming on stage: nothing runs and nothing can be pressed. */
  #arriving = true;
  #over = false;
  #closed = false;
  #frame = 0;
  #callout = 0;
  /** The longest wait seen since an ability was used, for the shade on its button. */
  readonly #waits = [0, 0, 0, 0, 0, 0, 0, 0];
  #windup: { attack: AttackId; from: Ticks } | undefined;
  /** What became of the last attack, shown for a moment in place of the next one. */
  #said: { text: string; mood: Mood; until: Ticks } | undefined;
  #hurt = 0;
  /** The attack that goes by itself: when it last hit, and how hard. */
  #basic = { at: 0, hit: 0, every: 0 };

  // The parts of the screen that change.
  readonly #el = {
    life: h('i', { class: 'fill' }), share: h('b', { class: 'foe-share' }), clock: h('span', { class: 'fight-time', test: 'time' }), foe: h('div', { class: 'foe-chips', test: 'foe-chips' }),
    balance: h('i', { class: 'fill' }),
    card: h('div', { class: 'coming', test: 'coming' }), title: h('b', { class: 'coming-title' }), time: h('span', { class: 'coming-time', test: 'lands' }), call: h('span', { class: 'coming-call' }),
    signs: h('span', { class: 'coming-signs' }), then: h('p', { class: 'coming-then', test: 'then' }), left: h('i', { class: 'fill' }), zone: h('i', { class: 'zone' }),
    callout: h('div', { class: 'callout', test: 'callout', role: 'status' }),
    middle: h('div', { class: 'standstill', test: 'standstill' }),
    chips: h('div', { class: 'own-chips' }),
    dodge: h('button', { class: 'button quiet dodge', test: 'dodge', on: { click: () => this.#press({ do: 'dodge' }) } }),
    pause: h('button', { class: 'button quiet pause', test: 'pause', on: { click: () => this.#toggle() } }),
    burst: h('button', { class: 'button quiet burst', test: 'burst', on: { click: () => this.#press({ do: 'burst' }) } }),
  };
  readonly #bars: Readonly<Record<'hp' | 'shield' | 'breath' | 'focus', Bar>>;
  readonly #meters: Readonly<Record<'basic' | 'crit', Meter>>;
  readonly #columns: { element: HTMLElement; name: HTMLElement; tired: HTMLElement; lit: HTMLElement; slots: { button: HTMLElement; note: HTMLElement; shade: HTMLElement }[] }[];
  /** What a card of the practice fight can point at. */
  readonly #spots: ReadonlyMap<Spot, HTMLElement>;
  readonly #header: HTMLElement;
  readonly #footer: HTMLElement;

  constructor(kit: Kit, input: BattleInput) {
    this.#kit = kit;
    this.#input = input;
    const { engine, boss, texts } = kit.input;
    this.#fight = engine.start({ loadout: input.loadout, opponent: boss });
    this.#sheet = engine.sheet(input.loadout);
    this.#burst = kit.burst(input.loadout);
    const { t } = kit;
    const el = this.#el;
    this.#bars = { hp: this.#bar('life'), shield: this.#bar('shield'), breath: this.#bar('breath'), focus: this.#bar('focus') };
    this.#meters = { basic: this.#meter('basic', input.loadout.row[0]), crit: this.#meter('crit') };

    this.#columns = input.loadout.row.map((element, place) => {
      const tired = h('i', { class: 'fill' });
      const lit = h('i', { class: 'fill' });
      const slots = input.loadout.abilities[place]!.map((ability, which) => {
        const name = kit.abilityName(ability.id);
        const note = h('span', { class: 'ability-note' });
        const shade = h('i', { class: 'shade' });
        const button = h('button', {
          class: 'ability', test: `ability-${place}-${which}`, 'data-ability': ability.id,
          on: { click: () => this.#press({ do: 'ability', slot: { place: place as Place, which: which as Which } }) },
        }, shade, h('span', { class: 'ability-kind' }, kindSign(kindOf(ability), 15), t(`word.${kindOf(ability)}`)), h('span', { class: `ability-name${/\S{11}/.test(name) ? ' long' : ''}` }, name), note);
        return { button, note, shade };
      });
      const label = h('span', { class: 'column-name' }, kit.elementName(element));
      return {
        tired, lit, slots, name: label,
        element: h('div', { class: 'column', style: `--own:${partColor(element)}` },
          h('div', { class: 'column-head' }, label, h('span', { class: 'tired' }, tired), h('span', { class: 'lit-left' }, lit)),
          slots.map(({ button }) => button)),
      };
    });
    el.burst.append(h('span', {}, t('fight.burst')));
    el.card.append(h('span', { class: 'coming-top' }, h('span', {}, el.title, el.time), el.signs), el.call, h('span', { class: 'coming-left' }, el.zone, el.left));

    this.#header = h('header', { class: 'fight-top' },
      h('div', { class: 'fight-name' }, h('h2', {}, input.lesson ? t('lesson.title') : texts.opponents[boss.id]!.name), !input.lesson && el.clock),
      h('div', { class: 'foe-life' }, el.life, h('span', { class: 'foe-life-name' }, t('fight.foeLife')), el.share, boss.phases.slice(1).map(({ from }) => h('i', { class: 'phase-mark', style: `left:${from * 100}%` }))),
      h('div', { class: 'foe-balance', 'data-key': 'balance' }, el.balance),
      el.foe, el.card, el.then);
    this.#footer = h('footer', { class: 'fight-bottom' },
      el.chips,
      h('div', { class: 'gauges wide-narrow' }, this.#bars.hp.element, this.#bars.shield.element),
      h('div', { class: 'gauges' }, this.#bars.breath.element, this.#bars.focus.element),
      h('div', { class: 'gauges meters' }, this.#meters.basic.element, this.#meters.crit.element),
      h('div', { class: 'abilities' }, this.#columns.map(({ element }) => element)),
      h('div', { class: 'fight-buttons' }, el.dodge, el.pause, el.burst));
    this.element = h('section', { class: 'fight', test: 'fight', on: { click: (event) => this.#explain(event) } }, this.#header, h('div', { class: 'between' }, el.callout, el.middle), this.#footer);
    this.#spots = new Map<Spot, HTMLElement>([
      ['foe', this.#header.querySelector<HTMLElement>('.foe-life')!], ['foeChips', el.foe], ['ownChips', el.chips], ['coming', el.card], ['then', el.then],
      ['life', this.#bars.hp.element], ['shield', this.#bars.shield.element], ['breath', this.#bars.breath.element], ['focus', this.#bars.focus.element],
      ['basic', this.#meters.basic.element], ['crit', this.#meters.crit.element], ['dodge', el.dodge], ['pause', el.pause], ['burst', el.burst],
      ...this.#columns.flatMap(({ element, slots }, place): [Spot, HTMLElement][] => [
        [`column-${place}`, element.querySelector<HTMLElement>('.column-head')!], ...slots.map(({ button }, which): [Spot, HTMLElement] => [`ability-${place}-${which}`, button])]),
    ]);
  }

  get state(): FightState { return this.#fight.state; }
  /** Standing still because someone wants to read or choose. */
  get #still() { return this.#paused && !this.#arriving && !this.#over; }

  /** Call once the element is in the page, so the view knows its room before he arrives. */
  place() {
    this.#insets();
    addEventListener('resize', this.#insets);
  }

  /** Call when he has arrived: the fight starts at once. */
  begin() {
    this.#arriving = false;
    document.addEventListener('visibilitychange', this.#hidden);
    const loop = (now: number) => {
      if (this.#closed) return;
      this.#clock.frame(now);
      this.#frame = requestAnimationFrame(loop);
    };
    this.#frame = requestAnimationFrame(loop);
    if (!this.#teach([])) this.#resume();
  }

  /** For tests: this many steps at once, until something makes it stand still. Returns how many were taken. */
  advance(ticks: number): number {
    for (let taken = 0; taken < ticks; taken++) {
      if (this.#paused || this.#over) return taken;
      this.#step();
    }
    return ticks;
  }
  /** For tests: time only passes through `advance`. */
  set manual(on: boolean) {
    this.#manual = on;
    this.#clock.running = !on && !this.#paused && !this.#over;
  }
  #manual = false;

  render() { this.#draw(); }
  closed() {
    this.#closed = true;
    this.#clock.running = false;
    cancelAnimationFrame(this.#frame);
    clearTimeout(this.#callout);
    removeEventListener('resize', this.#insets);
    document.removeEventListener('visibilitychange', this.#hidden);
  }
  /** The back button stands still first. A second time it leaves. */
  back(): boolean {
    if (this.#over) { this.#kit.input.view.skip(); return true; }
    if (this.#paused) return false;
    this.#pause();
    return true;
  }

  readonly #insets = () => this.#kit.input.view.setInsets({ top: Math.round(this.#header.getBoundingClientRect().height), bottom: Math.round(this.#footer.getBoundingClientRect().height) });
  readonly #hidden = () => { if (document.hidden) this.#pause(); };
  #sound(id: SoundId, place?: number) {
    const element = place === undefined ? undefined : this.#input.loadout.row[place];
    this.#kit.input.audio.play(id, element && PART_REGION[element]);
  }

  // Time

  #toggle() {
    if (this.#input.lesson?.card?.press?.do === 'pause') return this.#answerCard({ do: 'pause' });
    if (this.#still) this.#resume(); else this.#pause();
  }
  #pause(reading: Reading = { about: 'coming' }) {
    if (this.#paused || this.#over) return;
    this.#paused = true;
    this.#clock.running = false;
    this.#reading = reading;
    this.#chosen = undefined;
    this.#kit.input.view.setPaused(true);
    this.#sound('pause');
    this.#draw();
  }

  /** Shows the next card of the practice fight when its moment has come. */
  #teach(events: readonly FightEvent[]): boolean {
    if (!this.#input.lesson?.turn({ state: this.state, events, timely: (command) => this.#timely(command) })) return false;
    this.#paused = true;
    this.#clock.running = false;
    this.#reading = { about: 'lesson' };
    this.#chosen = undefined;
    this.#kit.input.view.setPaused(true);
    this.#draw();
    return true;
  }
  /** Something was pressed while a card is up, or its own button was. */
  #answerCard(pressed?: Command | { do: 'pause' }) {
    const lesson = this.#input.lesson!;
    if (!lesson.take(this.state.tick, pressed)) {
      this.#el.middle.firstElementChild?.animate?.([0, -5, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 220);
      return;
    }
    this.#sound('tap');
    this.#reading = { about: 'coming' };
    if (pressed?.do === 'pause') return this.#draw();
    if (pressed) this.#order(pressed);
    else if (this.#teach([])) return;
    this.#resume();
  }

  #resume() {
    if (this.#input.lesson?.card) return this.#answerCard();
    if (!this.#paused || this.#over) return;
    const chosen = this.#chosen;
    this.#chosen = undefined;
    if (chosen) {
      const wait = this.#early(chosen);
      if (wait) this.#held = { command: chosen, ...wait };
      else this.#order(chosen);
    }
    this.#paused = false;
    this.#clock.running = !this.#manual;
    this.#kit.input.view.setPaused(false);
    this.#draw();
  }

  #order(command: Command) {
    this.#held = undefined;
    this.#queue = [command];
  }

  /** How a move answers the attack that is coming now. */
  #answer(command: Command): { answer: Answer; attack: AttackId; lands: Ticks } | undefined {
    const coming = winding(this.state);
    if (!coming) return undefined;
    const attack = this.#kit.attack(coming.attack);
    const answer = command.do === 'dodge' ? dodgeAnswer(attack, this.state.dodgeTicks)
      : command.do === 'ability' ? answerOf(this.#ability(command.slot.place, command.slot.which), attack) : undefined;
    return answer && { answer, attack: attack.id, lands: coming.lands };
  }
  #early(command: Command) {
    const found = this.#answer(command);
    return found && timing(found.answer, this.#kit.attack(found.attack), found.lands) === 'early' ? found : undefined;
  }

  #step() {
    if (this.#held) {
      const { command, answer, attack } = this.#held;
      const coming = winding(this.state);
      // Interrupted, or replaced by something else: then there is nothing left to answer.
      if (coming?.attack !== attack) this.#held = undefined;
      else if (timing(answer, this.#kit.attack(attack), coming.lands) !== 'early') this.#order(command);
    }
    const events = this.#fight.step(this.#queue);
    this.#queue = [];
    const { state } = this;
    this.#kit.input.view.update(state, events);
    // The step that ends it has nothing left to advise about.
    if (!state.result) for (const event of events) this.#happened(event);
    this.#stopForNew();
    if (state.result || !this.#teach(events)) this.#draw();
    if (state.result) void this.#end(state.result);
  }

  #stopForNew() {
    const coming = winding(this.state);
    if (!coming || this.#input.seen.has(coming.attack)) return;
    if (this.#kit.attack(coming.attack).weight === 'minor') return;
    if (coming.lands > NEW_ATTACK_STOPS_AT) return;
    this.#input.seen.add(coming.attack);
    if (this.#input.assist) this.#pause({ about: 'attack', attack: coming.attack });
  }

  async #end(result: FightResult) {
    if (this.#over) return;
    this.#over = true;
    this.#clock.running = false;
    this.#held = undefined;
    const { view, audio } = this.#kit.input;
    audio.music({ at: 'silence' });
    this.#sound(result.won ? 'won' : 'lost');
    this.element.classList.add('ending');
    this.#el.callout.replaceChildren();
    const skip = this.#kit.button(this.#kit.t('fight.skip'), () => view.skip(), { test: 'skip' });
    this.#el.pause.replaceWith(skip);
    await view.end(result.won);
    if (!this.#closed) this.#input.done(result, this.#fight.commands);
  }

  // What the player does

  #ability(place: number, which: number): AbilityDef { return this.#input.loadout.abilities[place]![which as Which]; }

  #press(command: Command) {
    if (this.#over || this.#arriving) return;
    void this.#kit.input.audio.unlock();
    const { lesson } = this.#input;
    if (lesson?.card) return this.#answerCard(command);
    const allowed = lesson?.allows(command) ?? true;
    if (!allowed && !this.#paused) return this.#call(this.#kit.t('lesson.wait'), this.#kit.t('lesson.wait.line'));
    if (this.#paused) {
      const same = sameMove(this.#chosen, command);
      this.#chosen = same || !allowed ? undefined : command;
      this.#reading = same ? { about: 'coming' } : { about: 'move', command };
      this.#sound('tap');
      this.#draw();
      return;
    }
    this.#order(command);
    // The answer comes with the next step, but a finger wants to feel it now.
    const button = this.#button(command);
    button?.animate?.([{ transform: 'scale(.94)' }, { transform: 'none' }], 160);
  }
  #button(command: Command): HTMLElement | undefined {
    if (command.do === 'dodge') return this.#el.dodge;
    if (command.do === 'burst') return this.#el.burst;
    return command.do === 'ability' ? this.#columns[command.slot.place]!.slots[command.slot.which]!.button : undefined;
  }
  aim(foe: string) {
    if (!this.#over && !this.#paused && this.state.foes.length > 1) this.#queue.push({ do: 'target', foe });
  }

  // What happened

  #happened(event: FightEvent) {
    const { t, texts } = this.#kit;
    switch (event.type) {
      case 'windup': {
        const attack = this.#kit.attack(event.attack);
        this.#windup = { attack: event.attack, from: Math.max(1, event.lands) };
        if (attack.weight === 'minor') return;
        this.#sound(attack.answers.interrupt ? 'warnInterrupt' : attack.answers.evade ? 'warnEvade' : attack.answers.guard ? 'warnGuard' : 'warnBrace');
        return;
      }
      case 'used':
        if (event.slot === 'burst') this.#sound('burst', 3);
        else {
          this.#sound('partWorks', event.slot.place);
          if (event.linked) this.#sound('link');
          this.#button({ do: 'ability', slot: event.slot })?.animate?.([{ filter: 'brightness(2)' }, { filter: 'none' }], 300);
        }
        return;
      case 'refused':
        this.#sound('refused');
        this.#columns[event.slot.place]!.slots[event.slot.which]!.button.animate?.([0, -5, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 220);
        if (event.why === 'breath') this.#tip('breath');
        return;
      case 'answered':
        if (this.#kit.attack(event.attack).weight === 'minor') return;
        this.#sound(event.how);
        this.#say(t(`call.${event.how}`), 'good');
        return;
      case 'hurt': {
        const minor = this.#kit.attack(event.attack).weight === 'minor';
        this.#sound(minor ? 'hurtLight' : 'hurt');
        this.#hurt = event.hp;
        if (!minor) this.#say(event.hp >= 1 ? t('call.hurt', { n: rounded(event.hp) }) : t('call.blocked'), event.hp >= 1 ? 'bad' : 'good');
        return;
      }
      case 'damage':
        if (event.crit) this.#sound('crit');
        if (event.ability === 'basic') this.#basic = { at: this.state.tick, hit: event.amount, every: this.state.tick - this.#basic.at };
        return;
      case 'reaction': {
        const { name, line } = texts.reactions[event.reaction] ?? { name: event.reaction, line: '' };
        this.#sound('reaction');
        this.#call(name, line);
        return;
      }
      case 'chain':
        if (event.steps > 0) this.#litTip();
        return;
      case 'chainFull': this.#sound('chainFull'); this.#call(t('call.chainFull'), t('call.chainFull.line')); return;
      case 'opening': this.#sound('opening'); this.#call(t('call.open'), t('call.open.line')); return;
      case 'broken': this.#sound('opening'); this.#call(t('call.broken'), t('call.broken.line')); return;
      case 'shieldBroken': this.#sound('shieldBroken'); this.#call(t('call.shieldBroken'), t('call.shieldBroken.line'), 'bad'); return;
      case 'phase': if (event.phase > 0) { this.#sound('phase'); this.#call(t('call.phase'), t('call.phase.line'), 'bad'); } return;
      default: return;
    }
  }

  #litTip() {
    const { next } = this.state.chain;
    if (next === undefined) return;
    const { row } = this.#input.loadout;
    const from = row[(next + row.length - 1) % row.length]!;
    this.#tip('chain', { name: this.#kit.elementName(row[next]!) }, { link: this.#kit.t(`link.${this.#kit.element(from).link}.line`) });
  }
  /** Explains something the first time it matters. */
  #tip(id: 'chain' | 'burst' | 'breath', name = {}, line = {}) {
    if (this.#input.told.has(id)) return;
    this.#input.told.add(id);
    this.#call(this.#kit.t(`tip.${id}`, name), this.#kit.t(`tip.${id}.line`, line), 'gold', TIP);
  }
  #say(text: string, mood: Mood) { this.#said = { text, mood, until: this.state.tick + 9 }; }
  #call(name: string, line: string, mood: Mood = 'gold', stays = CALLOUT) {
    clearTimeout(this.#callout);
    this.#el.callout.replaceChildren(h('div', { class: `callout-card ${mood}` }, h('b', {}, name), h('span', {}, line)));
    this.#callout = window.setTimeout(() => this.#el.callout.replaceChildren(), stays);
  }

  // Drawing

  #bar(kind: 'life' | 'shield' | 'breath' | 'focus') {
    const at = h('i', { class: 'fill' });
    const late = h('i', { class: 'late' });
    const value = h('b', {});
    const stat = { life: 'maxHp', shield: 'maxShield', breath: 'maxBreath', focus: 'maxFocus' }[kind];
    const element = h('div', { class: `bar ${kind}`, test: `bar-${kind}`, 'data-key': stat }, late, at, h('span', {}, this.#kit.t(`fight.${kind}`)), value);
    return { element, at, late, value };
  }
  #meter(kind: 'basic' | 'crit', own?: ElementId) {
    const at = h('i', { class: 'fill' });
    const label = h('span', {}, this.#kit.t(`fight.${kind}`));
    return { element: h('div', { class: `meter ${kind}`, test: `meter-${kind}`, 'data-key': kind === 'crit' ? 'critChance' : 'basic', ...(own ? { style: `--own:${partColor(own)}` } : {}) }, label, h('span', { class: 'track' }, at)), at, label };
  }

  #draw() {
    const { state } = this;
    this.#drawFoe(state);
    this.#drawComing(state);
    this.#drawSelf(state);
    this.#drawAbilities(state);
    this.#drawButtons(state);
    mark(this.element, 'arriving', this.#arriving);
    mark(this.element, 'still', this.#still);
    this.#el.middle.hidden = !this.#still;
    if (this.#still) this.#drawMiddle();
    this.#drawSpots();
  }

  #drawFoe(state: FightState) {
    const { t, texts } = this.#kit;
    const total = state.foes.reduce((sum, { maxHp }) => sum + maxHp, 0);
    const left = state.foes.reduce((sum, { hp }) => sum + Math.max(0, hp), 0);
    fill(this.#el.life, left / total);
    say(this.#el.share, percent(left > 0 ? Math.max(0.01, left / total) : 0));
    say(this.#el.clock, minutes(state.timeLeft));
    mark(this.#el.clock, 'low', state.timeLeft < 300);
    const one = foe(state);
    fill(this.#el.balance, one.balance);
    const chips: { key: string; text: string; class: string; share?: number }[] = [];
    if (one.readyFor) chips.push({ key: 'ready', text: t('fight.ready'), class: 'bad' });
    if (one.brokenFor > 0) chips.push({ key: 'broken', text: `${t('fight.broken')} ${ticking(one.brokenFor)}`, class: 'gold' });
    if (one.openFor > 0) chips.push({ key: 'open', text: `${t('fight.open')} ${ticking(one.openFor)}`, class: 'gold' });
    for (const { status, stacks } of one.statuses) chips.push({ key: status, text: `${texts.statuses[status].name}${stacks > 1 ? ` ×${stacks}` : ''}`, class: 'on' });
    for (const [status, share] of Object.entries(one.buildUp)) {
      if (share > 0 && !one.statuses.some((other) => other.status === status)) chips.push({ key: status, text: texts.statuses[status as keyof typeof texts.statuses].name, class: 'building', share });
    }
    this.#chips(this.#el.foe, chips);
  }

  /** Reuses the elements, so nothing flickers. */
  #chips(host: HTMLElement, wanted: readonly { key: string; text: string; class: string; share?: number }[]) {
    const old = new Map([...host.children].map((one) => [(one as HTMLElement).dataset.key!, one as HTMLElement]));
    const next = wanted.map(({ key, text, class: kind, share }) => {
      const chip = old.get(key) ?? h('span', { 'data-key': key }, '');
      const name = `mini-chip ${kind}`;
      if (chip.className !== name) chip.className = name;
      say(chip, text);
      fill(chip, share ?? 0);
      return chip;
    });
    if (next.length !== host.children.length || next.some((one, i) => host.children[i] !== one)) host.replaceChildren(...next);
  }

  #drawComing(state: FightState) {
    const { t, texts } = this.#kit;
    const el = this.#el;
    const coming = winding(state);
    const said = this.#said && this.#said.until > state.tick ? this.#said : undefined;
    const attack = coming && this.#kit.attack(coming.attack);
    const major = !!attack && attack.weight !== 'minor';
    // A new heavy attack always goes before news of the last one.
    const news = major ? undefined : said;
    const safe = coming && attack && covered(state, attack, coming.lands);
    el.card.className = `coming${news ? ` told ${news.mood}` : major ? ' major' : ''}${attack?.weight === 'deadly' && !news ? ' deadly' : ''}${safe && major ? ' safe' : ''}`;
    say(el.title, news ? news.text : coming
      ? this.#kit.attackName(coming.attack)
      : state.coming[0] ? t('fight.next', { name: this.#kit.attackName(state.coming[0].attack) }) : t('fight.nothing'));
    say(el.time, news || !coming ? '' : coming.lands > 0 ? t('fight.in', { n: ticking(coming.lands) }) : t('fight.now'));
    const coach = news ? '' : safe && major ? t(safe === 'evade' ? 'fight.willEvade' : 'fight.willGuard') : this.#held ? t('fight.held') : this.#coach(state, attack);
    say(el.call, coach);
    mark(el.card, 'act', !news && (!!foe(state).openFor || (major && !safe && this.#moves().some((move) => this.#offered(move) && this.#timely(move)))));
    const signs = !news && major && attack.hits.length > 0 || (!news && attack?.answers.interrupt) ? attack!.id : '';
    if (el.signs.dataset.of !== signs) {
      el.signs.dataset.of = signs;
      el.signs.replaceChildren(...(signs ? [this.#kit.answers(attack!)] : []));
    }
    if (coming && this.#windup?.attack !== coming.attack) this.#windup = { attack: coming.attack, from: Math.max(1, coming.lands) };
    const from = this.#windup?.from ?? 1;
    fill(el.left, major && !news ? coming!.lands / from : 0);
    // Where a dodge is in time: the part of the bar that is worth waiting for.
    fill(el.zone, major && !news && attack.answers.evade ? (state.dodgeTicks - 1) / from : 0);
    const later = state.coming.slice(1, 3).map(({ attack: id }) => this.#kit.attackName(id));
    say(el.then, later.length ? t('fight.then', { list: later.join(', ') }) : '');
  }

  #moves(): Command[] {
    return [{ do: 'dodge' }, ...this.#columns.flatMap(({ slots }, place) => slots.map((_, which): Command => ({ do: 'ability', slot: { place: place as Place, which: which as Which } })))];
  }
  /** One line on what to do now. It says how things work, never which move is best. */
  #coach(state: FightState, attack: AttackDef | undefined): string {
    const { t, texts } = this.#kit;
    const { readyFor, openFor } = foe(state);
    if (readyFor > 0) return t('coach.ready');
    if (attack && wantsAnswer(attack)) {
      const call = texts.attacks[attack.id]?.call ?? '';
      const moves = this.#moves().filter((move) => this.#offered(move));
      if (moves.some((move) => this.#timely(move))) return t('coach.now');
      return moves.some((move) => this.#usable(move) && this.#early(move)) ? t('coach.early', { call }) : call;
    }
    if (attack && attack.weight !== 'minor') return texts.attacks[attack.id]?.call ?? '';
    if (openFor > 0) return t('coach.open');
    if (attack) return t('coach.light');
    return t(this.#moves().some((move) => this.#offered(move)) ? 'coach.free' : 'coach.watch');
  }

  #drawSelf(state: FightState) {
    const { t, texts } = this.#kit;
    const bar = (one: Bar, value: number, max: number) => {
      fill(one.at, max > 0 ? value / max : 0);
      say(one.value, rounded(Math.max(0, value)));
    };
    bar(this.#bars.hp, Math.ceil(state.hp), state.maxHp);
    fill(this.#bars.hp.late, state.hp / state.maxHp);
    // What is still to drip in is the end of the bar: gone soon, unless something is done about it.
    fill(this.#bars.hp.at, Math.max(0, state.hp - state.delayed) / state.maxHp);
    mark(this.#bars.hp.element, 'low', state.hp < state.maxHp * 0.3);
    bar(this.#bars.shield, state.shield, Math.max(state.maxShield, state.shield, 1));
    mark(this.#bars.shield.element, 'none', state.maxShield <= 0 && state.shield <= 0);
    bar(this.#bars.breath, state.breath, state.maxBreath);
    bar(this.#bars.focus, state.focus, state.maxFocus);
    const { basic, crit } = this.#meters;
    // Full, or full with the next hit: then it is something to use.
    const full = state.critMeter + this.#sheet.critChance >= 0.9999;
    fill(crit.at, state.critMeter);
    mark(crit.element, 'full', full);
    say(crit.label, t(full ? 'fight.critReady' : 'fight.crit'));
    const since = state.tick - this.#basic.at;
    fill(basic.at, since / (this.#basic.every || 10 / this.#sheet.attackSpeed));
    mark(basic.element, 'hit', this.#basic.hit > 0 && since < 3);
    say(basic.label, this.#basic.hit > 0 && since < 5 ? t('fight.basic.hit', { n: rounded(this.#basic.hit) }) : t('fight.basic'));
    if (this.#hurt > 0) {
      this.#hurt = 0;
      this.#bars.hp.element.animate?.([{ filter: 'brightness(2.4)' }, { filter: 'none' }], 260);
    }
    this.#chips(this.#el.chips, [
      ...(this.#sheet.evasion > 0 && state.evasionMeter + this.#sheet.evasion >= 0.9999 ? [{ key: 'evasion', text: t('fight.evasionReady'), class: 'on' }] : []),
      ...state.ailments.map(({ ailment, ticks }) => ({ key: ailment, text: `${texts.ailments[ailment].name} ${ticking(ticks)}`, class: 'bad' })),
      ...state.buffs.filter(({ id }) => texts.abilities[id]).map(({ id, ticks, stacks }) => ({ key: id, text: `${this.#kit.abilityName(id)}${stacks > 1 ? ` ×${stacks}` : ''} ${ticking(ticks)}`, class: 'on' })),
    ]);
  }

  #price(slot: SlotState) {
    const { cost } = slot;
    const said = [cost.breath > 0 && this.#kit.t('fight.cost.breath', { n: rounded(cost.breath) }), cost.focus > 0 && this.#kit.t('fight.cost.focus', { n: rounded(cost.focus) })].filter(Boolean);
    return said.length ? said.join(', ') : this.#kit.t('fight.cost.none');
  }

  #drawAbilities(state: FightState) {
    const { t } = this.#kit;
    const { chain } = state;
    const length = this.#columns.length;
    this.#columns.forEach((column, place) => {
      const element = state.elements[place]!;
      const lit = chain.ticks > 0 && (chain.next === place || chain.also.includes(place as Place));
      mark(column.element, 'lit', lit);
      // The places that already did their part of the chain, just before the lit one.
      const back = chain.next === undefined ? 9 : (chain.next - place + length) % length;
      mark(column.element, 'did', !lit && back > 0 && back <= Math.min(chain.steps, length - 1));
      fill(column.lit, lit ? chain.ticks / (this.#sheet.chainTime * 10) : 0);
      fill(column.tired, element.fatigue);
      const worn = element.fatigue > 0.6;
      mark(column.element, 'worn', worn);
      const { row } = this.#input.loadout;
      const giver = row[(place + length - 1) % length]!;
      say(column.name, lit ? t(`lit.${this.#kit.element(giver).link}`) : worn ? t('fight.worn') : this.#kit.elementName(element.element));
      column.slots.forEach(({ button, note, shade }, which) => {
        const slot = element.slots[which as Which];
        const ability = this.#ability(place, which);
        const command: Command = { do: 'ability', slot: { place: place as Place, which: which as Which } };
        const at = place * 2 + which;
        this.#waits[at] = slot.wait > 0 ? Math.max(this.#waits[at]!, slot.wait) : 0;
        const waiting = sameMove(state.waiting, command);
        const held = sameMove(this.#held?.command, command);
        mark(button, 'off', !!slot.notNow);
        mark(button, 'poor', slot.notNow === 'breath' || slot.notNow === 'focus');
        mark(button, 'struck', slot.notNow === 'locked');
        mark(button, 'waiting', waiting || held);
        mark(button, 'chosen', this.#paused && sameMove(this.#chosen, command));
        mark(button, 'timely', this.#offered(command) && this.#timely(command));
        fill(shade, this.#waits[at]! > 0 ? slot.wait / this.#waits[at]! : 0);
        say(note, slot.lockedFor ? t('fight.locked', { n: Math.ceil(slot.lockedFor / 10) })
          : held ? t('fight.held.short') : waiting ? t('fight.waiting')
          : slot.wait > 0 && slot.charges < 1 ? t('fight.wait', { n: slot.wait > 30 ? Math.ceil(slot.wait / 10) : ticking(slot.wait) })
          : this.#price(slot));
      });
    });
  }

  #usable(command: Command): boolean {
    const { state } = this;
    if (command.do === 'dodge') return state.dodges >= 1;
    return command.do === 'ability' && !state.elements[command.slot.place]!.slots[command.slot.which].notNow;
  }
  /** In the practice fight only what works right now lights up. */
  #offered(command: Command): boolean {
    const { lesson } = this.#input;
    if (!lesson) return true;
    const { card } = lesson;
    return card ? sameMove(card.press?.do === 'pause' ? undefined : card.press, command) : lesson.allows(command);
  }
  #timely(command: Command): boolean { return this.#usable(command) && this.#inTime(command); }

  /** Whether pressing this now answers the attack that is coming, and nothing else does yet. */
  #inTime(command: Command): boolean {
    const found = this.#answer(command);
    if (!found || !wantsAnswer(this.#kit.attack(found.attack))) return false;
    const attack = this.#kit.attack(found.attack);
    return !covered(this.state, attack, found.lands) && timing(found.answer, attack, found.lands) === 'now';
  }

  #drawButtons(state: FightState) {
    const { t } = this.#kit;
    const { dodge, pause, burst } = this.#el;
    const dodging: Command = { do: 'dodge' };
    const max = Math.max(state.dodges, Math.round(this.#sheet.dodgeCharges));
    const pips = `${state.dodges}/${max}`;
    if (dodge.dataset.pips !== pips) {
      dodge.dataset.pips = pips;
      dodge.replaceChildren(kindSign('evade', 22), h('span', { class: 'dodge-text' }, t('fight.dodge'), h('span', { class: 'dodge-pips', 'aria-label': pips }, Array.from({ length: max }, (_, i) => h('i', { class: i < state.dodges ? 'on' : '' })))));
    }
    fill(dodge, state.dodges < max ? 1 - state.nextDodge / (this.#sheet.dodgeRecharge * 10) : 0);
    mark(dodge, 'off', state.dodges < 1);
    mark(dodge, 'timely', this.#offered(dodging) && this.#timely(dodging));
    mark(dodge, 'waiting', sameMove(state.waiting, dodging) || sameMove(this.#held?.command, dodging));
    mark(dodge, 'chosen', this.#paused && sameMove(this.#chosen, dodging));
    // The card about standing still points at the button as it looks while time runs.
    const resumes = this.#still && this.#input.lesson?.card?.press?.do !== 'pause';
    const still = String(resumes);
    if (pause.dataset.still !== still) {
      pause.dataset.still = still;
      pause.className = `button ${resumes ? 'main' : 'quiet'} pause`;
      pause.replaceChildren(resumes ? sign('play', 20) : pauseSign(), h('span', {}, t(resumes ? 'fight.resume' : 'fight.pause')));
    }
    fill(burst, state.burst);
    const ready = state.burst >= 0.999;
    if (ready && !burst.classList.contains('ready')) this.#tip('burst');
    mark(burst, 'ready', ready);
    mark(burst, 'chosen', this.#paused && sameMove(this.#chosen, { do: 'burst' }));
    mark(burst, 'waiting', state.waiting?.do === 'burst');
  }

  /** Everything a card does not speak about steps back. In the practice fight, what does not work yet does too. */
  #drawSpots() {
    const { lesson } = this.#input;
    if (!lesson) return;
    const { card } = lesson;
    const on = new Set(card?.spots.flatMap((spot): Spot[] => (spot === 'abilities' ? [...this.#spots.keys()].filter((key) => key.startsWith('ability-')) : [spot])));
    for (const [spot, element] of this.#spots) {
      mark(element, 'pointed', on.has(spot));
      mark(element, 'aside', !!card && !on.has(spot));
    }
    for (const move of this.#moves()) mark(this.#button(move)!, 'resting', !card && !lesson.allows(move));
    mark(this.#el.burst, 'resting', !card && !lesson.allows({ do: 'burst' }));
  }

  // Standing still

  #drawMiddle() {
    const reading = this.#reading;
    const { t } = this.#kit;
    if (reading.about === 'lesson') return this.#drawLesson();
    const content: Child = reading.about === 'move' ? this.#aboutMove(reading.command) : reading.about === 'attack' ? this.#aboutAttack(reading.attack)
      : reading.about === 'word' ? [h('b', { class: 'still-title' }, reading.word.name), h('p', {}, reading.word.line)] : this.#aboutComing();
    this.#el.middle.replaceChildren(h('div', { class: 'still-card' }, content,
      h('div', { class: 'still-buttons' },
        // A new attack is enough to read at once.
        reading.about !== 'attack' && h('button', { test: 'still-stats', on: { click: () => this.#showStats() } }, t('pause.stats')),
        h('button', { test: 'still-guide', on: { click: () => this.#showGuide() } }, t('pause.guide')),
        h('button', { test: 'stop', on: { click: () => this.#stop() } }, t('pause.stop')))));
  }
  #drawLesson() {
    const { t } = this.#kit;
    const { lesson } = this.#input;
    const card = lesson?.card;
    const old = this.#el.middle.firstElementChild as HTMLElement | null;
    if (!card || old?.dataset.card === card.id) return;
    this.#el.middle.replaceChildren(h('div', { class: 'still-card lesson-card', test: `lesson-${card.id}`, 'data-card': card.id },
      h('b', { class: 'still-title' }, t(`lesson.${card.id}`)),
      t(`lesson.${card.id}.line`).split('\n').map((line) => h('p', {}, line)),
      card.press && h('p', { class: 'lesson-do' }, t(`lesson.${card.id}.do`)),
      h('div', { class: 'still-buttons' },
        h('button', { test: 'stop', on: { click: () => this.#stop() } }, t('lesson.stop')),
        h('span', { class: 'soft small' }, t('lesson.of', { n: lesson!.number, all: lesson!.steps.length })),
        !card.press && h('button', { class: 'lesson-next', test: 'lesson-next', on: { click: () => this.#answerCard() } }, t('lesson.next')))));
  }
  #showGuide() {
    const page = guidePage(this.#kit, () => page.remove());
    this.element.append(page);
  }
  #stop() {
    if (this.#over) return;
    this.#paused = false;
    this.#queue = [{ do: 'giveUp' }];
    this.#step();
  }
  #showStats() {
    const page = this.#kit.page(this.#kit.t('stats.title'), 'stats-page', () => page.remove(), statSheet(this.#kit, this.#input.loadout));
    this.element.append(page);
  }

  /** Every status, bar and meter explains itself. A tap on one stands still first. */
  #explain(event: Event) {
    const key = (event.target as Element).closest<HTMLElement>('[data-key]')?.dataset.key;
    if (!key || this.#over || this.#arriving || this.#input.lesson?.card) return;
    const { texts, t } = this.#kit;
    const words: Readonly<Record<string, Named | undefined>> = {
      ...texts.stats, ...texts.abilities, ...texts.statuses, ...texts.ailments,
      open: { name: t('fight.open'), line: t('call.open.line') }, broken: { name: t('fight.broken'), line: t('call.broken.line') },
      ready: { name: t('fight.ready'), line: t('fight.ready.line') },
      basic: { name: t('basic.title'), line: t('basic.line') }, balance: { name: t('balance.title'), line: t('balance.line') },
    };
    const word = words[key];
    if (!word) return;
    if (!this.#paused) return this.#pause({ about: 'word', word });
    this.#reading = { about: 'word', word };
    this.#chosen = undefined;
    this.#draw();
  }

  #aboutComing(): Child {
    const { t, texts } = this.#kit;
    return [
      h('b', { class: 'still-title' }, t('pause.title')),
      h('p', { class: 'soft small' }, t('pause.hint')),
      h('ol', { class: 'still-list' }, this.state.coming.slice(0, 3).map(({ attack: id, lands, planned }, i) => {
        const attack = this.#kit.attack(id);
        return h('li', {}, h('span', { class: 'grow' }, h('b', {}, this.#kit.attackName(id), planned ? '' : ` ${t('fight.in', { n: ticking(lands) })}`),
          h('span', { class: 'soft small' }, i === 0 && (this.#input.seen.has(id) || attack.weight === 'minor') ? texts.attacks[id]?.tip : texts.attacks[id]?.call)),
        attack.weight !== 'minor' && attack.hits.length > 0 && this.#kit.answers(attack, 18));
      })),
    ];
  }
  #aboutAttack(id: AttackId): Child {
    const { t, texts } = this.#kit;
    const attack = this.#kit.attack(id);
    const text = texts.attacks[id]!;
    const types = [...new Set(attack.hits.map(({ type }) => type))];
    return [
      h('span', { class: 'label' }, t('pause.new')),
      h('b', { class: 'still-title' }, text.name, types.map((type) => h('small', {}, texts.damageTypes[type].name))),
      h('p', {}, text.line, ' ', text.tip),
      (['evade', 'guard', 'interrupt'] as const).filter((kind) => attack.hits.length > 0 || worksAgainst(attack, kind)).filter((kind) => kind !== 'interrupt' || worksAgainst(attack, kind))
        .map((kind) => h('p', { class: `still-answer${worksAgainst(attack, kind) ? ' works' : ''}` }, kindSign(kind, 18), t(worksAgainst(attack, kind) ? 'sign.yes' : 'sign.no', { what: t(`sign.${kind}`) }))),
      h('p', { class: 'soft small' }, t('pause.new.hint')),
    ];
  }

  #aboutMove(command: Command): Child {
    const { t, texts } = this.#kit;
    const { state } = this;
    const found = this.#answer(command);
    const when = found && timing(found.answer, this.#kit.attack(found.attack), found.lands);
    const defends = command.do === 'dodge' || (command.do === 'ability' && ['evade', 'guard'].includes(kindOf(this.#ability(command.slot.place, command.slot.which))));
    const foot = this.#input.lesson?.allows(command) === false ? h('p', { class: 'still-chosen unsure' }, t('lesson.locked')) : h('p', { class: `still-chosen${defends && when !== 'now' && when !== 'early' ? ' unsure' : ''}` }, when === 'late' ? t('pause.late') : defends && !when ? t('pause.chosen.nothing') : t(when === 'early' ? 'pause.chosen.held' : 'pause.chosen'));
    if (command.do === 'dodge') {
      const max = state.dodges >= this.#sheet.dodgeCharges;
      return [h('b', { class: 'still-title' }, t('fight.dodge')), h('p', {}, t('pause.dodge.line', { n: seconds(state.dodgeTicks) })),
        h('p', { class: 'soft small' }, t(max ? 'pause.dodge.full' : 'pause.dodge.back', { n: state.dodges, s: Math.ceil(state.nextDodge / 10) })), state.dodges > 0 && foot];
    }
    if (command.do === 'burst') {
      const burst = this.#burst;
      return [h('b', { class: 'still-title' }, burst ? this.#kit.abilityName(burst.id) : t('fight.burst')), burst && h('p', {}, texts.abilities[burst.id]?.line),
        burst && this.#does(burst), h('p', { class: 'soft small' }, t('pause.burst.line', { n: percent(state.burst) })), state.burst >= 0.999 && foot];
    }
    if (command.do !== 'ability') return null;
    const { place, which } = command.slot;
    const ability = this.#ability(place, which);
    const slot = state.elements[place]!.slots[which];
    const { row } = this.#input.loadout;
    const from = row[(place + row.length - 1) % row.length]!;
    const link = this.#kit.element(from).link;
    return [
      h('b', { class: 'still-title' }, this.#kit.abilityName(ability.id), h('small', { style: `color:${partColor(ability.element)}` }, this.#kit.elementName(ability.element))),
      h('p', {}, texts.abilities[ability.id]?.line),
      this.#does(ability),
      h('p', { class: 'soft small' }, [this.#price(slot), ability.cooldown > 0 && t('pause.cooldown', { n: seconds(ability.cooldown) }), ability.cast && t('pause.cast', { n: seconds(ability.cast) })].filter(Boolean).join(' · ')),
      state.chain.next === place && h('p', { class: 'still-link' }, `${t('pause.linked', { link: t(`link.${link}`) })} ${t(`link.${link}.line`)}`),
      slot.notNow ? h('p', { class: 'still-not' }, t(`pause.not.${slot.notNow}`, { n: Math.ceil((slot.lockedFor ?? slot.wait) / 10) })) : foot,
    ];
  }
  #does(ability: AbilityDef) {
    return h('ul', { class: 'does' }, this.#kit.describe.ability(ability, this.#sheet).map((line) => h('li', {}, line)));
  }
}
