/** What a boss is doing right now, and the timing that all bosses share. */
import type { Matrix4 } from 'three';
import type { AttackMotion } from '../contracts/fight/index.ts';
import type { Joint, Triple } from './rig.ts';

/** An attack on its way. All times in seconds. */
export interface Acting {
  motion: AttackMotion;
  light: boolean;
  /** Since the windup began. */
  since: number;
  /** Until the first hit; negative after it. */
  until: number;
  /** When each hit lands, counted from the first. */
  hits: readonly number[];
}

/** `ready`: he waits for your blow to return it. `open`: this is the moment to hit him. `turned`: from now on he fights differently. */
export type Stance = 'idle' | 'ready' | 'open' | 'broken' | 'won' | 'beaten' | 'turned';

export interface Doing {
  stance: Stance;
  acting?: Acting;
  /** Waits with his arm back, for as long as it takes. */
  holding?: boolean;
  /** Builds up a blow over several turns: how far he is, from 0 to 1. */
  gathering?: number;
  /** Stones he has stacked on himself. */
  stones?: number;
}

/** A body that can move. `P` is how this body describes a pose, in numbers that can be mixed. */
export interface Rig {
  readonly joints: readonly Joint[];
  /** A point that travels with a joint: where a blow starts, or the ball he throws up. */
  readonly spots: Readonly<Record<'strike' | 'free', { joint: number; at: Triple }>>;
  /** `fists`: his blow is there itself, instead of something he sends. `free` is then his mouth. */
  readonly blows?: 'fists';
  /** Seconds between his movement and you being hit. Left out: `flightOf`. */
  flight?(acting: Pick<Acting, 'motion' | 'light'>): number;
  /** Numbers that describe the pose at this moment. */
  pose(doing: Doing, time: number): readonly number[];
  /** Turns those numbers into places of the joints. */
  place(pose: readonly number[], out: readonly Matrix4[]): void;
}

/** Seconds a blow travels from him to you. */
export const flightOf = ({ motion, light }: Pick<Acting, 'motion' | 'light'>): number =>
  motion === 'smash' ? 0.3 : light ? 0.42 : 0.5;

export const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));

export interface Key {
  /** Below 0: share of the time between the start of the windup and the blow. From 0: seconds after the blow. */
  at: number;
  pose: readonly number[];
  /** Above 1: slow at first and then fast, as a blow should be. */
  ease?: number;
}

/** The pose at `time` seconds after the blow, when the windup before it lasted `windup` seconds. */
export function between(keys: readonly Key[], time: number, windup: number): readonly number[] {
  const when = (key: Key): number => (key.at < 0 ? key.at * windup : key.at);
  let next = keys.findIndex((key) => when(key) > time);
  if (next === 0) return keys[0]!.pose;
  if (next < 0) return keys.at(-1)!.pose;
  const from = keys[next - 1]!, to = keys[next]!;
  const share = clamp((time - when(from)) / (when(to) - when(from)));
  const eased = to.ease ? share ** to.ease : share * share * (3 - 2 * share);
  return from.pose.map((value, i) => value + (to.pose[i]! - value) * eased);
}
