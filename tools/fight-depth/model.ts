/**
 * A tiny model of a fight in turns, to compare rules before the engine gets them: signs, figures,
 * forks and bosses that read you, against the rules of the first proof. No stars, no statuses but one.
 * The numbers are rough; only the comparison says something. See docs/GEVECHT.md.
 */
export type Sign = 'S' | 'L' | 'D' | 'R';
type Element = 'vibora' | 'diesel' | 'swimmer' | 'smith' | 'sleeper' | 'cook';
interface Move {
  id: string; sign: Sign | '*'; element?: Element; hurts: number; breath: number; focus: number; wait: number;
  evades?: true; guards?: true; stops?: true; heals?: number; shields?: number; cracks?: true; open?: number;
}
const move = (id: string, element: Element, sign: Sign, hurts: number, breath: number, focus: number, wait: number, more: Partial<Move> = {}): Move =>
  ({ id, element, sign, hurts, breath, focus, wait, ...more });

export const MOVES: readonly Move[] = [
  move('sting', 'vibora', 'S', 700, 14, -12, 2), move('smash-return', 'vibora', 'S', 1250, 0, 35, 4, { open: 0.5 }), move('sidestep', 'vibora', 'D', 0, 10, -20, 4, { evades: true }),
  move('steady-burn', 'diesel', 'S', 850, 18, 0, 2), move('overtake', 'diesel', 'L', 500, 0, 25, 4), move('long-run', 'diesel', 'R', 0, -10, 0, 5, { heals: 170 }),
  move('wave', 'swimmer', 'S', 780, 20, 0, 2), move('dive', 'swimmer', 'D', 0, 16, 0, 4, { evades: true, shields: 90 }), move('deep-breath', 'swimmer', 'R', 0, -65, 15, 5, { shields: 80 }),
  move('hammer', 'smith', 'S', 1050, 26, 0, 3, { cracks: true }), move('anvil-guard', 'smith', 'D', 420, 14, 0, 4, { guards: true }), move('glowing-blow', 'smith', 'S', 1500, 0, 40, 4, { open: 0.5 }),
  move('lullaby', 'sleeper', 'L', 620, 18, 0, 2, { stops: true }), move('nap', 'sleeper', 'R', 0, 8, 0, 6, { heals: 200 }), move('dream-veil', 'sleeper', 'D', 0, 0, 30, 5, { shields: 320 }),
  move('pepper', 'cook', 'L', 600, 12, 0, 2), move('broth', 'cook', 'R', 0, -35, 0, 5, { heals: 130 }), move('clear-the-table', 'cook', 'L', 750, 0, 25, 4, { heals: 90, cracks: true }),
];
const DODGE: Move = { id: 'dodge', sign: 'D', hurts: 0, breath: 0, focus: 0, wait: 0, evades: true };
const REST: Move = { id: 'rest', sign: 'R', hurts: 0, breath: -35, focus: 0, wait: 0 };
const BURST: Move = { id: 'burst', sign: '*', hurts: 1800, breath: 0, focus: 0, wait: 0 };

/** The last move of the recipe gets the effect. */
export interface Figure { id: string; recipe: string; times?: number; free?: true; heals?: number; shields?: number; weakens?: number }
export const FIGURES: readonly Figure[] = [
  { id: 'counter', recipe: 'DS', times: 1.6 }, { id: 'set-up', recipe: 'LS', times: 1.5 }, { id: 'rested', recipe: 'RS', times: 1.45, free: true },
  { id: 'feint', recipe: 'SL', times: 1.2, weakens: 0.4 }, { id: 'savour', recipe: 'SR', heals: 110 },
  { id: 'triple', recipe: 'SSS', times: 2.1 }, { id: 'false-bottom', recipe: 'LLS', times: 2.7 }, { id: 'trap', recipe: 'DLS', times: 2.7 }, { id: 'wave-break', recipe: 'SDS', times: 2.2 },
  { id: 'quiet-force', recipe: 'RLS', times: 2.8 }, { id: 'fortress', recipe: 'DRD', shields: 380 }, { id: 'masterpiece', recipe: 'LDRS', times: 4.2 },
];

type If = { sign: Sign } | { focusAbove: number } | { breathBelow: number } | { shield: true };
interface Attack { id: string; hurts: number; evade?: true; guard?: true; stop?: true; opens?: number; ready?: true; plates?: number; drains?: number; pastShield?: true }
type Entry = string | { if: If; then: string; else: string };
export interface Boss {
  id: string; hp: number; turns: number; attacks: Record<string, Attack>;
  phases: readonly { from: number; script: readonly Entry[] }[];
  /** The same ability again within so many turns does half, and comes back at the player. */
  reads?: number;
  /** A move that takes more than this at once is partly returned. */
  big?: number;
  /** Every move loses this much. */
  plate?: number;
}
const attack = (id: string, hurts: number, more: Partial<Attack> = {}): Attack => ({ id, hurts, ...more });
const tennis = {
  rally: attack('rally', 170), 'top-spin': attack('top-spin', 330, { evade: true, guard: true }), ace: attack('ace', 620, { evade: true, opens: 0.5 }),
  'ready-stance': attack('ready-stance', 0, { ready: true }), 'drop-shot': attack('drop-shot', 110, { evade: true, drains: 25 }),
};
const wall = {
  'stone-fist': attack('stone-fist', 420, { guard: true }), 'heat-haze': attack('heat-haze', 190), 'stack-up': attack('stack-up', 0, { stop: true, plates: 250 }),
  gathers: attack('gathers', 0), 'road-ends': attack('road-ends', 760, { evade: true, guard: true, opens: 0.7 }),
};
export const BOSSES: Record<'before' | 'tennis' | 'wall', Boss> = {
  before: { id: 'tennis, as in the proof', hp: 19000, turns: 40, attacks: tennis, phases: [
    { from: 1, script: ['rally', 'top-spin', 'rally', 'ace', 'rally', 'ready-stance'] }, { from: 0.5, script: ['top-spin', 'rally', 'ace', 'top-spin', 'rally', 'ready-stance'] }] },
  tennis: { id: 'tennis, new', hp: 21000, turns: 40, attacks: tennis, reads: 3, big: 2600, phases: [
    { from: 1, script: ['rally', { if: { sign: 'S' }, then: 'top-spin', else: 'drop-shot' }, 'ready-stance', { if: { focusAbove: 40 }, then: 'ace', else: 'rally' }, 'rally'] },
    { from: 0.5, script: [{ if: { sign: 'D' }, then: 'drop-shot', else: 'top-spin' }, { if: { focusAbove: 40 }, then: 'ace', else: 'top-spin' }, 'rally', { if: { sign: 'S' }, then: 'ready-stance', else: 'rally' }] }] },
  wall: { id: 'wall, new', hp: 19000, turns: 40, attacks: wall, plate: 420, phases: [
    { from: 1, script: ['heat-haze', { if: { sign: 'R' }, then: 'stone-fist', else: 'stack-up' }, 'gathers', 'gathers', 'road-ends'] },
    { from: 0.4, script: ['gathers', 'road-ends', { if: { breathBelow: 40 }, then: 'stone-fist', else: 'heat-haze' }, 'stack-up'] }] },
};

export interface Rules { figures: boolean; chain: boolean; /** Figures never go dark. */ alwaysLit?: true }
export interface Build { row: Element[]; moves: Move[]; figures: Figure[]; hits: number; life: number; shield: number; soak: number }
export interface State {
  turn: number; hp: number; shield: number; foe: number; breath: number; focus: number; dodges: number; dodgeWait: number; burst: number;
  waits: number[]; used: number[]; history: string; dark: number[]; next: number; lit: number; steps: number;
  open: number; ready: boolean; stored: number; weak: number; cracked: number; plates: number; phase: number; at: number; now: string; done: 0 | 1 | 2; full: number;
}

const holds = (s: State, on: If): boolean =>
  'sign' in on ? s.history.endsWith(on.sign) || s.history.endsWith('*') : 'focusAbove' in on ? s.focus >= on.focusAbove : 'breathBelow' in on ? s.breath < on.breathBelow : s.shield > 0;
function announce(s: State, boss: Boss): void {
  while (s.phase + 1 < boss.phases.length && s.foe / boss.hp <= boss.phases[s.phase + 1]!.from) { s.phase++; s.at = 0; }
  const script = boss.phases[s.phase]!.script;
  const entry = script[s.at++ % script.length]!;
  s.now = typeof entry === 'string' ? entry : holds(s, entry.if) ? entry.then : entry.else;
}
export function begin(build: Build, boss: Boss): State {
  const s: State = {
    turn: 0, hp: build.life, shield: build.shield, foe: boss.hp, breath: 100, focus: 0, dodges: 2, dodgeWait: 0, burst: 0,
    waits: build.moves.map(() => 0), used: build.moves.map(() => -9), history: '', dark: build.figures.map(() => 0), next: -1, lit: 0, steps: 0,
    open: 0, ready: false, stored: 0, weak: 0, cracked: 0, plates: 0, phase: 0, at: 0, now: '', done: 0, full: 0,
  };
  announce(s, boss);
  return s;
}
/** 0 to 7: abilities, 8: dodge, 9: rest, 10: burst. */
export const CHOICES = 11;
export const moveOf = (build: Build, i: number): Move => (i < 8 ? build.moves[i]! : i === 8 ? DODGE : i === 9 ? REST : BURST);
export function possible(s: State, build: Build, i: number): boolean {
  if (i === 8) return s.dodges > 0;
  if (i === 9) return true;
  if (i === 10) return s.burst >= 1;
  const m = build.moves[i]!;
  return s.waits[i]! <= 0 && s.breath >= m.breath * gift(s, build, i).cost && s.focus >= m.focus;
}
/** What the element before it passes on. */
function gift(s: State, build: Build, i: number): { cost: number; times: number; wait: number; focus: number; heals: number; shields: number } {
  const none = { cost: 1, times: 1, wait: 0, focus: 0, heals: 0, shields: 0 };
  if (i > 7 || s.lit <= 0 || s.next !== i >> 1) return none;
  switch (build.row[((i >> 1) + 3) % 4]!) {
    case 'vibora': return { ...none, focus: 8, times: 1.2 }; case 'diesel': return { ...none, wait: 1 }; case 'swimmer': return { ...none, cost: 0.3 };
    case 'smith': return { ...none, times: 1.5 }; case 'sleeper': return { ...none, times: 1.1, heals: 30 }; case 'cook': return { ...none, times: 1.15, shields: 50 };
  }
}
/** Which figures this move would finish. */
export function finishes(s: State, build: Build, m: Move): number[] {
  const line = s.history + m.sign;
  return build.figures.flatMap((figure, i) => {
    if (s.dark[i]! > 0 || line.length < figure.recipe.length) return [];
    const last = line.slice(-figure.recipe.length);
    return [...figure.recipe].every((sign, k) => last[k] === sign || last[k] === '*') ? [i] : [];
  });
}

export function play(old: State, build: Build, boss: Boss, rules: Rules, i: number): State {
  const s: State = { ...old, waits: old.waits.map((w) => Math.max(0, w - 1)), used: [...old.used], dark: old.dark.map((d) => Math.max(0, d - 1)) };
  const m = moveOf(build, i);
  const given = gift(old, build, i);
  let times = given.times; let heals = (m.heals ?? 0) + given.heals; let shields = (m.shields ?? 0) + given.shields; let breath = m.breath > 0 ? m.breath * given.cost : m.breath;
  if (i < 8) {
    const place = i >> 1;
    if (rules.chain) {
      s.steps = old.lit > 0 && old.next === place ? old.steps + 1 : 1;
      times += [0, 0.5, 1.1, 2][s.steps - 1]!;
      if (s.steps === 4) { s.steps = 0; s.burst = Math.min(1, s.burst + 1 / 3); s.focus += 20; s.full++; }
    }
    s.waits[i] = Math.max(0, m.wait - given.wait - 1); s.next = (place + 1) % 4; s.lit = 3;
  }
  if (i === 8) s.dodges--;
  if (i === 10) s.burst = 0;
  if (rules.figures) {
    const made = finishes(old, build, m);
    for (const k of made) {
      const figure = build.figures[k]!;
      times += (figure.times ?? 1) - 1; heals += figure.heals ?? 0; shields += figure.shields ?? 0;
      if (figure.free) breath = Math.min(0, breath);
      if (figure.weakens) s.weak = figure.weakens;
      s.burst = Math.min(1, s.burst + figure.recipe.length / 12); s.focus += figure.recipe.length * 4; s.full++;
      // It goes dark until another one is made, or five turns have passed.
      if (!rules.alwaysLit) s.dark = s.dark.map((d, other) => (other === k ? 6 : made.includes(other) ? d : 0));
    }
    s.history = (s.history + m.sign).slice(-3);
  } else s.history = m.sign;

  let damage = m.hurts * times * build.hits;
  const open = old.open > 0;
  if (open) damage *= (1 + old.open) * (1 + (m.open ?? 0));
  if (i < 8 && boss.reads && s.turn - old.used[i]! <= boss.reads) { if (damage > 0) s.stored += damage * 0.15; damage *= 0.5; }
  if (i < 8) s.used[i] = s.turn;
  if (old.ready && damage > 0) s.stored += damage * 0.25;
  if (boss.plate && damage > 0) damage = Math.max(0, damage - (boss.plate + old.plates) * (old.cracked > 0 ? 0.4 : 1));
  if (boss.big && damage > boss.big) s.stored += (damage - boss.big) * 0.2;
  if (m.cracks) s.cracked = 4; else s.cracked = Math.max(0, s.cracked - 1);
  s.foe -= damage + (boss.plate ? 40 : 110) * build.hits;
  s.breath = Math.min(100, s.breath - breath + 6); s.focus = Math.max(0, Math.min(100, s.focus - m.focus + given.focus + 5));
  s.hp = Math.min(build.life, s.hp + heals); s.shield = Math.min(Math.max(build.shield, 400), s.shield + shields);

  const a = boss.attacks[old.now]!;
  s.open = 0; s.ready = a.ready === true;
  if (!(a.stop && m.stops)) {
    let hurt = a.hurts * (1 - old.weak) * (1 - build.soak);
    if (old.weak) s.weak = 0;
    if (a.hurts > 0) { hurt += s.stored; s.stored = 0; }
    if (m.evades && a.evade) { hurt = 0; s.focus = Math.min(100, s.focus + 5); } else if (m.guards && a.guard) hurt *= 0.15;
    else if (a.drains) s.breath = Math.max(0, s.breath - a.drains);
    const held = Math.min(s.shield, hurt); s.shield -= held; s.hp -= hurt - held;
    if (hurt === 0) s.shield = Math.max(s.shield, Math.min(build.shield, s.shield + build.shield * 0.35));
    if (a.opens) s.open = a.opens;
    if (a.plates) s.plates += a.plates;
  }
  if (s.dodges < 2 && ++s.dodgeWait >= 4) { s.dodges++; s.dodgeWait = 0; }
  if (i > 7) s.lit--;
  s.turn++;
  if (s.foe <= 0) s.done = 1; else if (s.hp <= 0 || s.turn >= boss.turns) s.done = 2;
  else announce(s, boss);
  return s;
}

const value = (s: State, build: Build, boss: Boss): number => (s.done === 2 ? -1e6 + (boss.hp - s.foe) : (boss.hp - s.foe) - (build.life - s.hp) * 2.4 + s.shield * 0.6
  + s.breath * 6 + s.focus * 9 + s.dodges * 260 + s.burst * 1500 + (s.done === 1 ? 1e5 - s.turn * 100 : 0));
/** Looks `depth` turns ahead and keeps the best `width` lines of play. */
export function choose(s: State, build: Build, boss: Boss, rules: Rules, depth: number, width = 40): number {
  let lines = [{ s, first: -1, v: 0 }];
  for (let d = 0; d < depth; d++) {
    const next: typeof lines = [];
    for (const line of lines) {
      if (line.s.done) { next.push(line); continue; }
      for (let i = 0; i < CHOICES; i++) if (possible(line.s, build, i)) {
        const after = play(line.s, build, boss, rules, i);
        next.push({ s: after, first: line.first < 0 ? i : line.first, v: value(after, build, boss) });
      }
    }
    next.sort((a, b) => b.v - a.v);
    lines = next.slice(0, width);
  }
  return lines[0]!.first;
}
