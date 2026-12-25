import type { RegionId } from '../contracts/index.ts';

export const midi = (note: number) => 440 * 2 ** ((note - 69) / 12);

export interface Voice {
  at: number;
  note: number;
  length: number;
  volume: number;
  /** -1 left, 1 right. */
  pan?: number;
}

/** All instruments. Everything is made on the spot: no sound files to load. */
export class Synth {
  readonly context: BaseAudioContext;
  readonly #noise: AudioBuffer;

  constructor(context: BaseAudioContext) {
    this.context = context;
    this.#noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = this.#noise.getChannelData(0);
    let state = 1;
    for (let i = 0; i < data.length; i++) {
      state = (state * 48271) % 2147483647;
      data[i] = (state / 2147483647) * 2 - 1;
    }
  }

  /** A large quiet room. */
  room(): ConvolverNode {
    const { context } = this;
    const length = Math.floor(context.sampleRate * 3.2);
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let side = 0; side < 2; side++) {
      const data = buffer.getChannelData(side);
      let state = side + 7;
      let soft = 0;
      for (let i = 0; i < length; i++) {
        state = (state * 48271) % 2147483647;
        // Softer and darker towards the end, as in a real room.
        soft += ((state / 2147483647) * 2 - 1 - soft) * (0.6 - 0.45 * (i / length));
        data[i] = soft * (1 - i / length) ** 3.2;
      }
    }
    const room = context.createConvolver();
    room.buffer = buffer;
    return room;
  }

  #envelope(to: AudioNode, { at, length, volume, pan = 0 }: Voice, attack: number, release: number): GainNode {
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.setValueAtTime(volume, at + Math.max(attack, length - release));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(attack, length - release) + release);
    const side = this.context.createStereoPanner();
    side.pan.value = pan;
    gain.connect(side).connect(to);
    return gain;
  }
  #tone(to: AudioNode, type: OscillatorType, frequency: number, at: number, until: number, detune = 0): OscillatorNode {
    const tone = this.context.createOscillator();
    tone.type = type;
    tone.frequency.setValueAtTime(frequency, at);
    tone.detune.value = detune;
    tone.connect(to);
    tone.start(at);
    tone.stop(until);
    return tone;
  }

  /** Slow and wide, for chords. */
  pad(to: AudioNode, voice: Voice, brightness = 700) {
    const out = this.#envelope(to, voice, voice.length * 0.35, voice.length * 0.5);
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(brightness * 0.5, voice.at);
    filter.frequency.linearRampToValueAtTime(brightness, voice.at + voice.length * 0.5);
    filter.frequency.linearRampToValueAtTime(brightness * 0.5, voice.at + voice.length);
    filter.connect(out);
    const until = voice.at + voice.length + 0.1;
    for (const detune of [-7, 6]) this.#tone(filter, 'sawtooth', midi(voice.note), voice.at, until, detune);
    this.#tone(filter, 'sine', midi(voice.note), voice.at, until);
  }

  /** A struck body: `ratio` and `depth` go from wood to metal and glass. */
  bell(to: AudioNode, voice: Voice, ratio = 3.01, depth = 1.4) {
    const { at, note, length } = voice;
    const out = this.#envelope(to, { ...voice, length: 0.02 }, 0.004, length);
    const frequency = midi(note);
    const amount = this.context.createGain();
    amount.gain.setValueAtTime(frequency * depth, at);
    amount.gain.exponentialRampToValueAtTime(1, at + length * 0.6);
    const carrier = this.#tone(out, 'sine', frequency, at, at + length + 0.1);
    this.#tone(amount, 'sine', frequency * ratio, at, at + length + 0.1);
    amount.connect(carrier.frequency);
  }

  /** A low blow. */
  drum(to: AudioNode, voice: Voice) {
    const { at, note, length } = voice;
    const out = this.#envelope(to, { ...voice, length: 0.02 }, 0.003, length);
    const tone = this.#tone(out, 'sine', midi(note + 14), at, at + length + 0.1);
    tone.frequency.exponentialRampToValueAtTime(midi(note), at + 0.09);
  }

  /** Wind, breath, dust. The note is where the filter sits; `glide` moves it. */
  air(to: AudioNode, voice: Voice, glide = 0, sharp = 1.5) {
    const { at, note, length } = voice;
    const out = this.#envelope(to, voice, length * 0.3, length * 0.6);
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = sharp;
    filter.frequency.setValueAtTime(midi(note), at);
    filter.frequency.exponentialRampToValueAtTime(midi(note + glide), at + length);
    filter.connect(out);
    const source = this.context.createBufferSource();
    source.buffer = this.#noise;
    source.loop = true;
    source.connect(filter);
    source.start(at);
    source.stop(at + length + 0.2);
  }

  /** Every region has its own sound, on whatever note is asked. */
  region(to: AudioNode, region: RegionId, voice: Voice) {
    const { at, note, volume } = voice;
    switch (region) {
      case 'padel': // The short tock of a ball on a racket.
        this.bell(to, { ...voice, note: note + 12, length: 0.16 }, 1.41, 2.2);
        this.air(to, { ...voice, note: 88, length: 0.05, volume: volume * 0.5 });
        break;
      case 'running': // Feet on a path.
        this.drum(to, { ...voice, note: note - 24, length: 0.3, volume: volume * 1.3 });
        this.bell(to, { ...voice, length: 0.3, volume: volume * 0.5 }, 2, 0.5);
        break;
      case 'swimming':
        this.air(to, { ...voice, note: 76, length: 0.45, volume: volume * 0.7 }, 14, 3);
        this.bell(to, { ...voice, note: note + 12, length: 0.7, volume: volume * 0.6 }, 2, 0.4);
        break;
      case 'crossfit': // A hammer on an anvil.
        this.bell(to, { ...voice, length: 0.8 }, 2.76, 2.6);
        this.drum(to, { ...voice, note: 34, length: 0.18 });
        break;
      case 'sleep':
        this.pad(to, { ...voice, length: 1.4, volume: volume * 0.6 }, 900);
        break;
      case 'food': // A wooden spoon.
        this.bell(to, { ...voice, length: 0.28, volume: volume * 1.1 }, 3.9, 0.7);
        this.bell(to, { ...voice, at: at + 0.09, note: note + 7, length: 0.22, volume: volume * 0.6 }, 3.9, 0.7);
        break;
    }
  }
}
