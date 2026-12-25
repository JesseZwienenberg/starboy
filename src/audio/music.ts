import type { Synth } from './synth.ts';

/** A piece of music in steps. It plans one step at a time and never ends. */
export interface Piece {
  /** Seconds per step. */
  readonly step: number;
  play(synth: Synth, to: AudioNode, step: number, at: number): void;
}

/** The same step always gets the same number, so music varies without being random. */
const pick = (step: number, salt: number) => {
  const x = Math.imul(step + 1, 374761393) ^ Math.imul(salt + 1, 668265263);
  return ((Math.imul(x ^ (x >>> 13), 1274126177) >>> 0) % 1000) / 1000;
};

/** Open chords that never quite come home: D, B minor, G, E minor with colours. */
const SKY_CHORDS = [[38, 57, 62, 66, 69], [35, 54, 62, 66, 73], [43, 55, 62, 66, 71], [40, 55, 59, 66, 69]] as const;
const SKY_SCALE = [74, 76, 78, 81, 83, 86, 88, 90] as const;

/** Grows with the sky: first a breath, then voices, bells, a bass and at last stars that run. */
export function skyPiece(lit: () => number): Piece {
  return {
    step: 0.6,
    play(synth, to, step, at) {
      const share = lit();
      const bar = Math.floor(step / 16);
      const chord = SKY_CHORDS[bar % 4]!;
      if (step % 16 === 0) {
        const voices = 2 + Math.min(2, Math.floor(share * 8));
        for (let i = 1; i <= voices; i++) synth.pad(to, { at, note: chord[i]!, length: 11.5, volume: 0.032, pan: (i - 2.5) * 0.35 }, 420 + share * 700);
        if (share > 0.12) synth.pad(to, { at, note: chord[0], length: 11, volume: 0.06 }, 260);
      }
      if (pick(step, 1) < 0.1 + share * 0.24) {
        const note = SKY_SCALE[Math.floor(pick(step, 2) * SKY_SCALE.length)]!;
        synth.bell(to, { at, note, length: 3, volume: 0.022 + pick(step, 3) * 0.02, pan: pick(step, 4) * 1.4 - 0.7 }, 2.005, 0.5);
      }
      if (share > 0.45 && bar % 2 === 1) {
        synth.bell(to, { at: at + 0.3, note: chord[1 + (step % 4)]! + 12, length: 1.2, volume: 0.016 * share, pan: step % 2 ? 0.5 : -0.5 }, 1, 0.6);
      }
    },
  };
}

/** Even, polite and without a single mistake: ball after ball, left and right. */
const tennis: Piece = {
  step: 0.31,
  play(synth, to, step, at) {
    const bar = Math.floor(step / 16) % 4;
    const root = [45, 45, 41, 43][bar]!;
    if (step % 4 === 0) synth.region(to, 'padel', { at, note: root + 12 + (step % 8 ? 7 : 0), length: 0.2, volume: 0.07, pan: step % 8 ? 0.6 : -0.6 });
    if (step % 16 === 0) for (const note of [root, root + 7, root + 15]) synth.pad(to, { at, note, length: 5.6, volume: 0.042 }, 620);
    const line = [0, 3, 7, 10, 12, 10, 7, 3];
    if (step % 2 === 0) synth.bell(to, { at, note: root + 24 + line[(step / 2) % 8]!, length: 0.5, volume: 0.026 }, 2, 0.7);
  },
};

/** Stone. Slow steps, a drone, and far above it a horn that waits. */
const wall: Piece = {
  step: 0.5,
  play(synth, to, step, at) {
    const bar = Math.floor(step / 16) % 4;
    const root = [31, 31, 34, 29][bar]!;
    if (step % 4 === 0) synth.drum(to, { at, note: 29, length: 0.9, volume: step % 16 === 0 ? 0.3 : 0.15 });
    if (step % 16 === 0) {
      synth.pad(to, { at, note: root, length: 9, volume: 0.1 }, 340);
      synth.pad(to, { at, note: root + 7, length: 9, volume: 0.06 }, 300);
      synth.air(to, { at, note: 50, length: 7, volume: 0.05 }, 5, 2);
    }
    if (step % 32 === 20) synth.pad(to, { at, note: root + 31, length: 4.5, volume: 0.034 }, 900);
    if (step % 8 === 6) synth.bell(to, { at, note: root + 12, length: 1.6, volume: 0.05 }, 1.41, 1.8);
  },
};

/** Mostly silence. A few drops on paper, in a scale that leads nowhere. */
const page: Piece = {
  step: 0.44,
  play(synth, to, step, at) {
    const scale = [68, 70, 72, 74, 76, 78, 80];
    if (step % 24 === 0) {
      for (const note of [44, 56, 62]) synth.pad(to, { at, note, length: 11, volume: 0.03 }, 500);
      synth.air(to, { at: at + 2, note: 98, length: 4, volume: 0.012 }, -8, 0.8);
    }
    if (pick(step, 9) < 0.24) synth.bell(to, { at, note: scale[Math.floor(pick(step, 10) * 7)]!, length: 2.8, volume: 0.036, pan: pick(step, 11) * 1.6 - 0.8 }, 3.5, 0.35);
    if (step % 24 === 17) synth.region(to, 'food', { at, note: 80, length: 0.1, volume: 0.02 });
  },
};

/** Eight heads, eight notes, and every bar another head bites. */
const heads: Piece = {
  step: 0.2,
  play(synth, to, step, at) {
    const bar = Math.floor(step / 8);
    const root = [40, 40, 41, 38][Math.floor(bar / 4) % 4]!;
    const line = [0, 1, 7, 5, 8, 7, 3, 1];
    const accent = step % 8 === bar % 8;
    synth.bell(to, { at, note: root + line[step % 8]! + (accent ? 12 : 0), length: accent ? 0.7 : 0.22, volume: accent ? 0.075 : 0.036, pan: ((step % 8) - 3.5) / 5 }, accent ? 2.76 : 1, accent ? 2 : 1.4);
    if (step % 8 === 0 || step % 16 === 11) synth.drum(to, { at, note: 31, length: 0.35, volume: 0.17 });
    if (step % 32 === 0) for (const note of [root - 12, root + 7, root + 13]) synth.pad(to, { at, note, length: 7, volume: 0.038 }, 560);
  },
};

const THEMES: Readonly<Record<string, Piece>> = { 'tennis-player': tennis, 'the-wall': wall, 'empty-page': page, 'eight-headed': heads };
/** A boss from the future without music of its own borrows some. */
export const bossPiece = (theme: string): Piece => THEMES[theme] ?? wall;
