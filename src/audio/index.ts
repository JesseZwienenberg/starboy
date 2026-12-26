import type { AudioPort, SoundId } from '../contracts/view.ts';
import type { RegionId } from '../contracts/index.ts';
import { bossPiece, skyPiece, type Piece } from './music.ts';
import { Synth } from './synth.ts';

const AHEAD = 0.7;
const FADE = 1.6;
/** The pieces are written softly; this brings them next to the effects. */
const MUSIC = 1.5;
/** Every region sings its own note of one chord, so any mix sounds right. */
const NOTES: Readonly<Record<RegionId, number>> = { padel: 74, running: 62, swimming: 69, crossfit: 66, food: 78, sleep: 57 };

interface Playing { key: string; piece: Piece; gain: GainNode; step: number; next: number }

/** All sound of the game, made with Web Audio. Silent until the first tap. */
export function createAudio(): AudioPort {
  let context: AudioContext | undefined;
  let synth: Synth;
  let music: GainNode;
  let sound: GainNode;
  let on = { music: true, sound: true };
  let wanted: { key: string; make(): Piece } | undefined;
  let playing: Playing | undefined;
  let lit = 0;

  const start = () => {
    context = new AudioContext({ latencyHint: 'interactive' });
    synth = new Synth(context);
    const out = context.createDynamicsCompressor();
    out.threshold.value = -16;
    out.ratio.value = 5;
    out.connect(context.destination);
    const room = synth.room();
    room.connect(out);
    const bus = (level: number, wet: number) => {
      const gain = context!.createGain();
      const send = context!.createGain();
      gain.gain.value = level;
      send.gain.value = wet;
      gain.connect(out);
      gain.connect(send).connect(room);
      return gain;
    };
    music = bus(on.music ? MUSIC : 0, 0.55);
    sound = bus(on.sound ? 1 : 0, 0.28);
    // Short enough that a change of scene is heard soon, long enough for a slow timer.
    setInterval(plan, 200);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void context?.suspend();
      else void context?.resume();
    });
  };

  const plan = () => {
    if (!context || context.state !== 'running') return;
    const now = context.currentTime;
    if (wanted?.key !== playing?.key) {
      if (playing) {
        const { gain } = playing;
        gain.gain.setTargetAtTime(0, now, FADE / 3);
        setTimeout(() => gain.disconnect(), 14_000);
        playing = undefined;
      }
      if (wanted) {
        const gain = context.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(1, now + FADE);
        gain.connect(music);
        playing = { key: wanted.key, piece: wanted.make(), gain, step: 0, next: now + 0.1 };
      }
    }
    if (!playing || !on.music) return;
    // After a pause it goes on from here instead of catching up.
    if (playing.next < now) playing.next = now + 0.05;
    while (playing.next < now + AHEAD) {
      playing.piece.play(synth, playing.gain, playing.step++, playing.next);
      playing.next += playing.piece.step;
    }
  };

  const chord = (notes: readonly number[], gap: number, length: number, volume: number) => {
    const at = context!.currentTime + 0.01;
    notes.forEach((note, i) => synth.bell(sound, { at: at + i * gap, note, length, volume, pan: (i / notes.length - 0.4) * 0.8 }, 2.005, 0.7));
  };
  const effects: Record<SoundId, (region?: RegionId) => void> = {
    tap: (region) => synth.bell(sound, { at: context!.currentTime, note: region ? NOTES[region] + 12 : 86, length: 0.14, volume: 0.045 }, 2, 0.4),
    starLit(region) {
      const at = context!.currentTime + 0.01;
      const root = region ? NOTES[region] : 62;
      if (region) synth.region(sound, region, { at, note: root, length: 1, volume: 0.13 });
      synth.air(sound, { at, note: 84, length: 1.6, volume: 0.045 }, 24, 2);
      chord([root, root + 7, root + 12, root + 16, root + 19, root + 24], 0.075, 3.2, 0.085);
    },
    starReturned: (region) => chord([19, 12, 7, 0].map((step) => (region ? NOTES[region] : 62) + step), 0.06, 0.8, 0.05),
    partWorks: (region) => region && synth.region(sound, region, { at: context!.currentTime, note: NOTES[region], length: 0.5, volume: 0.07 }),
    link: () => chord([78, 85], 0.07, 0.6, 0.05),
    shortage() {
      const at = context!.currentTime;
      synth.drum(sound, { at, note: 30, length: 0.5, volume: 0.24 });
      synth.pad(sound, { at, note: 49, length: 0.9, volume: 0.05 }, 700);
      synth.pad(sound, { at, note: 50, length: 0.9, volume: 0.05 }, 700);
    },
    phase: () => chord([74, 81], 0.12, 1.4, 0.05),
    won() {
      const at = context!.currentTime + 0.02;
      for (const note of [38, 50, 57, 62, 66]) synth.pad(sound, { at, note, length: 6, volume: 0.07 }, 1500);
      synth.drum(sound, { at, note: 26, length: 1.4, volume: 0.34 });
      chord([62, 66, 69, 74, 78, 81, 86, 90, 93], 0.11, 4, 0.1);
    },
    lost() {
      const at = context!.currentTime + 0.02;
      synth.pad(sound, { at, note: 47, length: 3, volume: 0.07 }, 600);
      synth.pad(sound, { at, note: 54, length: 3, volume: 0.05 }, 600);
      // Not a sad end: it stays open, as a question.
      chord([71, 66, 73], 0.22, 2.2, 0.055);
    },
    reward: () => chord([74, 78, 81, 88], 0.08, 2, 0.08),

    // Rising: get out of the way.
    warnEvade() {
      const at = context!.currentTime;
      synth.air(sound, { at, note: 70, length: 0.7, volume: 0.09 }, 22, 3);
      synth.bell(sound, { at, note: 69, length: 0.5, volume: 0.09 }, 2, 0.8);
      synth.bell(sound, { at: at + 0.16, note: 76, length: 0.7, volume: 0.1 }, 2, 0.8);
    },
    // Low and level: stand firm.
    warnGuard() {
      const at = context!.currentTime;
      for (const wait of [0, 0.2]) {
        synth.drum(sound, { at: at + wait, note: 33, length: 0.4, volume: 0.24 });
        synth.bell(sound, { at: at + wait, note: 50, length: 0.6, volume: 0.09 }, 2.76, 1.6);
      }
    },
    // Quick and restless: break in.
    warnInterrupt() {
      const at = context!.currentTime;
      [74, 75, 74, 75].forEach((note, i) => synth.bell(sound, { at: at + i * 0.09, note, length: 0.22, volume: 0.09 }, 3.01, 1.2));
    },
    // Falling: nothing to do but take it.
    warnBrace() {
      const at = context!.currentTime;
      synth.pad(sound, { at, note: 50, length: 1.3, volume: 0.06 }, 600);
      synth.bell(sound, { at, note: 62, length: 0.6, volume: 0.08 }, 1.41, 1);
      synth.bell(sound, { at: at + 0.18, note: 56, length: 0.8, volume: 0.08 }, 1.41, 1);
    },
    evaded() {
      synth.air(sound, { at: context!.currentTime, note: 92, length: 0.35, volume: 0.1 }, -20, 2);
      chord([81, 88], 0.06, 0.8, 0.07);
    },
    guarded() {
      const at = context!.currentTime;
      synth.bell(sound, { at, note: 57, length: 1.1, volume: 0.15 }, 2.76, 2.8);
      synth.drum(sound, { at, note: 32, length: 0.35, volume: 0.26 });
    },
    interrupted: () => chord([86, 79, 74], 0.05, 0.7, 0.08),
    hurt() {
      const at = context!.currentTime;
      synth.drum(sound, { at, note: 26, length: 0.6, volume: 0.36 });
      synth.air(sound, { at, note: 60, length: 0.3, volume: 0.12 }, -18, 0.8);
    },
    hurtLight: () => synth.drum(sound, { at: context!.currentTime, note: 38, length: 0.16, volume: 0.1 }),
    shieldBroken: () => chord([90, 85, 79, 72], 0.04, 1.2, 0.07),
    crit: () => synth.bell(sound, { at: context!.currentTime, note: 93, length: 0.35, volume: 0.07 }, 1.41, 2),
    reaction() {
      synth.air(sound, { at: context!.currentTime, note: 66, length: 0.6, volume: 0.09 }, 24, 1.5);
      chord([67, 74, 79, 83], 0.05, 1.4, 0.08);
    },
    chainFull: () => chord([69, 74, 78, 81, 86], 0.06, 1.8, 0.08),
    opening: () => chord([74, 81, 86], 0.05, 1.4, 0.08),
    burst(region) {
      const at = context!.currentTime;
      synth.drum(sound, { at, note: 24, length: 1.6, volume: 0.4 });
      if (region) synth.region(sound, region, { at, note: NOTES[region], length: 1, volume: 0.18 });
      chord([50, 62, 69, 74, 81, 86], 0.05, 3, 0.1);
    },
    refused: () => synth.bell(sound, { at: context!.currentTime, note: 45, length: 0.14, volume: 0.07 }, 1.41, 0.8),
    pause: () => chord([74, 69], 0.06, 0.6, 0.04),
  };

  return {
    async unlock() {
      try {
        if (!context) start();
        if (context!.state !== 'running') await context!.resume();
      } catch {
        // A device without sound still plays the game.
        context = undefined;
      }
    },
    play(id, region) {
      if (context?.state === 'running' && on.sound) effects[id](region);
    },
    music(where) {
      if (where.at === 'silence') wanted = undefined;
      else if (where.at === 'boss') wanted = { key: `boss-${where.theme}`, make: () => bossPiece(where.theme) };
      else {
        lit = where.lit;
        wanted = { key: 'sky', make: () => skyPiece(() => lit) };
      }
    },
    set(next) {
      on = { ...next };
      if (!context) return;
      music.gain.setTargetAtTime(on.music ? MUSIC : 0, context.currentTime, 0.15);
      sound.gain.setTargetAtTime(on.sound ? 1 : 0, context.currentTime, 0.05);
    },
  };
}
