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
