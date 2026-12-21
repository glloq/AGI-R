import { INSTRUMENTS, partialSeconds } from '../../src/audio/instruments';
import { midiTune, parseMidi } from '../../src/apps/sound-editor/midi-import';
import { tuneNotes, type Tune } from '../../src/content/tune';

/**
 * The same file as the game plays it today, to compare: the Lab's own import (one melody of 32 notes)
 * and the game's own instruments, scheduled here as `SoundPlayer.tune` does (chime, low held note, echo).
 */
export class TodayPlayer {
  private timer: ReturnType<typeof setTimeout> | undefined;
  private bus: GainNode | undefined;
  origin = 0;
  readonly seconds: number;
  readonly tempo: number;
  readonly notes: ReturnType<typeof tuneNotes>;
  private readonly tune: Tune;

  constructor(private readonly context: AudioContext, private readonly out: AudioNode, midi: Uint8Array) {
    const { tones, tune } = midiTune(parseMidi(midi), { instrument: 'carillon', harmony: 'basse', echo: 0.35 });
    this.tune = tune;
    this.tempo = tune.tempo ?? 150;
    this.notes = tuneNotes(tones, tune);
    const last = this.notes.at(-1)!;
    this.seconds = last.at + last.seconds + 1;
  }

  start() {
    this.stop();
    const { context } = this;
    const bus = this.bus = context.createGain();
    const delay = context.createDelay(1);
    delay.delayTime.value = Math.min(0.6, 45 / this.tempo);
    const back = context.createGain();
    back.gain.value = 0.35 * 0.6;
    const send = context.createGain();
    send.gain.value = 0.35;
    bus.connect(this.out);
    bus.connect(send).connect(delay).connect(this.out);
    delay.connect(back).connect(delay);
    const tone = (hz: number, at: number, seconds: number, wave: OscillatorType, level: number, attack: number, hold: boolean) => {
      const source = context.createOscillator();
      const gain = context.createGain();
      source.type = wave;
      source.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(level, at + Math.min(attack, seconds / 3));
      if (hold) { gain.gain.setValueAtTime(level, at + seconds - 0.06); gain.gain.linearRampToValueAtTime(0, at + seconds); }
      else gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
      source.connect(gain).connect(bus);
      source.start(at);
      source.stop(at + seconds + 0.02);
    };
    const turn = () => {
      for (const note of this.notes) for (const partial of INSTRUMENTS.carillon) {
        tone(note.hz * partial.ratio, this.origin + note.at, partialSeconds(partial, note.seconds, 'carillon'), partial.wave, partial.gain, partial.attack, false);
      }
      tone(261.63 * 2 ** (((this.tune.key ?? 0) - 12) / 12), this.origin, this.seconds - 1, 'sine', 0.09, 0.2, true);
      this.timer = setTimeout(() => { this.origin += this.seconds; turn(); }, (this.origin + this.seconds - context.currentTime - 0.3) * 1000);
    };
    this.origin = context.currentTime + 0.1;
    turn();
  }

  stop() {
    clearTimeout(this.timer);
    const bus = this.bus;
    this.bus = undefined;
    if (!bus) return;
    bus.gain.setTargetAtTime(0, this.context.currentTime, 0.02);
    setTimeout(() => bus.disconnect(), 300);
  }
}
