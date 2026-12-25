import { FORCES, type AttemptLog, type ChallengeDef, type Force, type ForceVec } from '../contracts/index.ts';
import { s } from './dom.ts';
import { FORCE_COLORS, forcePath } from './signs.ts';

export interface ProfileOptions {
  challenge: ChallengeDef;
  log?: AttemptLog | undefined;
  /** The faint line behind it. */
  previous?: AttemptLog | undefined;
  height: number;
  selected?: number | undefined;
  onPhase?(phase: number): void;
  /** Says what a phase is, for who cannot see it. */
  label?(phase: number, wants: Force): string;
}

const WIDTH = 390;

export const wantsMost = (demand: ForceVec): Force => FORCES[demand.indexOf(Math.max(...demand))]!;

/** What each phase asks per tick, with what the challenge's own rules add. */
export function phaseDemands({ phases, scale, traits }: ChallengeDef): number[][] {
  const total = phases.reduce((sum, { ticks }) => sum + ticks, 0);
  let begun = 0;
  return phases.map(({ ticks, demand }, index) => {
    const middle = (begun + ticks / 2) / total;
    begun += ticks;
    return demand.map((asked, force) => traits.reduce((sum, one) => {
      if (middle < (one.from ?? 0) || middle > (one.until ?? 1)) return sum;
      if (one.trait === 'demandScale' && (!one.params.force || one.params.force === FORCES[force])) return sum * one.params.factor;
      return one.trait === 'demandGrows' ? sum * (1 + one.params.perPhase * index) : sum;
    }, asked * scale));
  });
}

/** Smooth hills through the points, flat on every top so layers never cross. */
function hills(points: readonly (readonly [number, number])[]): string {
  return points.map(([x, y], i) => {
    if (i === 0) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const [px, py] = points[i - 1]!;
    const middle = ((px + x) / 2).toFixed(1);
    return `C${middle} ${py.toFixed(1)} ${middle} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join('');
}

/** The challenge as the stage of a cycling race: height is how heavy, colour is what it asks. */
export function profile({ challenge, log, previous, height, selected, onPhase, label }: ProfileOptions): SVGSVGElement {
  const demands = phaseDemands(challenge);
  const ticks = challenge.phases.reduce((sum, phase) => sum + phase.ticks, 0);
  const edges = [0];
  for (const phase of challenge.phases) edges.push(edges.at(-1)! + phase.ticks);
  const at = (tick: number) => (tick / ticks) * WIDTH;
  const middle = (phase: number) => at((edges[phase]! + edges[phase + 1]!) / 2);
  const signs = onPhase || log ? 34 : 24;
  const drips = log ? 20 : 0;
  // Reserve has a strip of its own below: it has nothing to do with how high the hills are.
  const strip = log ? 62 : 0;
  const stripFloor = height - 5;
  const stripTop = height - strip + 6;
  const ground = height - strip - signs - drips;
  const top = 12;
  const totals = demands.map((demand) => demand.reduce((sum, one) => sum + one, 0));
  // Half of the height is always there, so an easy phase is still a hill.
  const most = Math.max(...totals, 0.01);
  const rise = (value: number, total: number) => (value / (total || 1)) * (0.22 + 0.78 * (total / most)) * (ground - top) * 0.94;

  const layer = (force: number) => {
    const line = demands.map((demand, i) => [middle(i), ground - rise(demand.slice(0, force).reduce((sum, one) => sum + one, 0), totals[i]!)] as const);
    return [[0, line[0]![1]] as const, ...line, [WIDTH, line.at(-1)![1]] as const];
  };
  const id = `p${Math.random().toString(36).slice(2, 8)}`;
  const picture = s('svg', { viewBox: `0 0 ${WIDTH} ${height}`, class: 'profile', role: onPhase ? 'group' : 'img', 'aria-label': label ? undefined : '' });
  picture.append(s('defs', {},
    s('linearGradient', { id: `${id}g`, x1: 0, y1: 0, x2: 0, y2: 1 },
      s('stop', { offset: '0%', 'stop-color': '#fff', 'stop-opacity': 0.95 }), s('stop', { offset: '100%', 'stop-color': '#fff', 'stop-opacity': 0.28 })),
    s('mask', { id: `${id}m` }, s('rect', { x: 0, y: 0, width: WIDTH, height: ground, fill: `url(#${id}g)` }))));

  const bands = s('g', { mask: `url(#${id}m)` });
  FORCES.forEach((force, i) => {
    if (demands.every((demand) => demand[i] === 0)) return;
    const below = layer(i);
    const above = layer(i + 1);
    bands.append(s('path', { d: `${hills(above)}L${hills([...below].reverse()).slice(1)}Z`, fill: FORCE_COLORS[force], 'fill-opacity': 0.62 }));
  });
  picture.append(bands);
  const ridge = hills(layer(4));
  picture.append(s('path', { d: ridge, class: 'ridge-glow' }), s('path', { d: ridge, class: 'ridge' }), s('path', { d: `M0 ${ground}H${WIDTH}`, class: 'ground' }));
  edges.slice(1, -1).forEach((edge) => picture.append(s('path', { d: `M${at(edge)} ${top}V${ground + drips}`, class: 'edge' })));

  const reserve = (of: AttemptLog) => {
    const line = [`M0 ${stripTop}`];
    for (const tick of of.ticks) line.push(`L${at(tick.tick + 1).toFixed(1)} ${(stripTop + (1 - tick.reserve) * (stripFloor - stripTop)).toFixed(1)}`);
    return line.join('');
  };
  if (log) {
    const stop = at(log.ticks.length);
    picture.append(s('rect', { x: 0, y: stripTop, width: WIDTH, height: stripFloor - stripTop, class: 'reserve-field' }),
      s('path', { d: `M0 ${stripFloor}H${WIDTH}`, class: 'reserve-floor' }), s('path', { d: `${reserve(log)}V${stripFloor}H0Z`, class: 'reserve-area' }));
    if (stop < WIDTH) picture.append(s('rect', { x: stop, y: 0, width: WIDTH - stop, height: ground + drips, class: 'beyond' }),
      s('path', { d: `M${stop} ${top}V${stripFloor}`, class: 'halt' }));
    if (previous) picture.append(s('path', { d: reserve(previous), class: 'reserve before' }));
    let before = 1;
    for (const tick of log.ticks) {
      const lost = before - tick.reserve;
      before = tick.reserve;
      if (lost > 0.002) {
        picture.append(s('rect', { x: at(tick.tick) + 1, y: ground + 2, width: Math.max(2, at(1) - 2), height: Math.min(drips - 3, 3 + lost * 90), rx: 1.5, class: 'drip' }));
      }
    }
    picture.append(s('path', { d: reserve(log), class: 'reserve' }));
    const last = log.ticks.at(-1);
    if (last) {
      const [x, y] = [Math.min(WIDTH - 9, Math.max(9, stop)), stripTop + (1 - last.reserve) * (stripFloor - stripTop)];
      picture.append(s('path', { d: 'M0-9 2.200-2.200 9 0 2.200 2.200 0 9-2.200 2.200-9 0-2.200-2.200Z', transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, class: 'stop' }));
    }
  }

  demands.forEach((demand, phase) => {
    const [from, to] = [at(edges[phase]!), at(edges[phase + 1]!)];
    const force = wantsMost(demand as unknown as ForceVec);
    const size = signs > 30 ? 20 : 15;
    const group = s('g', { class: `phase${selected === phase ? ' chosen' : ''}` });
    if (selected === phase) group.append(s('rect', { x: from + 1, y: 1, width: to - from - 2, height: height - 2, rx: 8, class: 'chosen-box' }));
    group.append(s('path', {
      d: forcePath(force), class: 'force', stroke: FORCE_COLORS[force],
      transform: `translate(${(from + to) / 2 - size / 2} ${height - strip - signs / 2 - size / 2}) scale(${size / 24})`,
    }), s('rect', { x: from, y: 0, width: to - from, height, fill: 'transparent' }));
    if (onPhase) {
      group.setAttribute('role', 'button');
      group.setAttribute('tabindex', '0');
      group.setAttribute('data-testid', `phase-${phase}`);
      group.setAttribute('aria-pressed', String(selected === phase));
      if (label) group.setAttribute('aria-label', label(phase, force));
      group.addEventListener('click', () => onPhase(phase));
      group.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') onPhase(phase);
      });
    }
    picture.append(group);
  });
  return picture;
}
