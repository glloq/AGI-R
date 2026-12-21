import { DRUMS, INSTRUMENTS, drumOf, makeSample, pitchHz, rootOf, type Instrument, type Sample } from './instruments';
import { readNotes, type Note, type Score } from './score';

interface Loaded { readonly buffer: AudioBuffer; readonly loopStart: number }
interface Voice { readonly source: AudioBufferSourceNode; readonly gain: GainNode; readonly start: number; readonly level: number; /** When the key is let go. */ off: number; end: number }
interface Lane { readonly notes: readonly Note[]; readonly out: GainNode; readonly nodes: readonly AudioNode[]; next: number }

/** Notes are given to the browser this long before they sound (s), so a slow frame never delays one. */
const AHEAD = 0.9;
const EVERY = 250;

/**
 * Plays a score. The samples are made once by `prepare`; after that a note is one buffer source and
 * one gain, mixed by the browser's audio thread. Nothing runs per frame: a timer wakes four times a
 * second to hand over the next notes.
 */
export class MusicEngine {
  private readonly samples = new Map<string, Loaded>();
  private lanes: Lane[] = [];
  private voices: Voice[] = [];
  private score: Score | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  /** Context time of beat 0 of the current turn. */
  private origin = 0;
  private bus: AudioNode[] = [];
  private send: GainNode | undefined;
  /** Notes cut short because every voice was taken. */
  stolen = 0;
  peakVoices = 0;

  constructor(private readonly context: BaseAudioContext, private readonly out: AudioNode, public maxVoices = 16) {}

  /** Makes the samples the score needs, one at a time; `pause` lets the page breathe between two. */
  async prepare(score: Score, pause?: () => Promise<void>) {
    for (const track of score.tracks) {
      for (const note of readNotes(track.notes)) {
        const [key, instrument, hz] = this.voiceOf(track.instrument, note.pitch);
        if (this.samples.has(key)) continue;
        this.load(key, makeSample(instrument, hz));
        await pause?.();
      }
    }
  }

  private load(key: string, sample: Sample) {
    const buffer = this.context.createBuffer(1, sample.data.length, sample.rate);
    buffer.getChannelData(0).set(sample.data);
    this.samples.set(key, { buffer, loopStart: sample.loopStart });
  }

  private voiceOf(id: string, pitch: number): [key: string, instrument: Instrument, hz: number, speed: number] {
    if (id === 'batterie') {
      const drum = drumOf(pitch);
      return [drum, DRUMS[drum]!, 0, drum === 'tom' ? 2 ** ((Math.min(pitch, 50) - 45) / 12) : 1];
    }
    const root = rootOf(pitch);
    return [id + root, INSTRUMENTS[id] ?? INSTRUMENTS.piano!, pitchHz(root), 2 ** ((pitch - root) / 12)];
  }

  /** Bytes held by the samples. */
  get bytes() {
    let sum = 0;
    for (const { buffer } of this.samples.values()) sum += buffer.length * 4;
    return sum;
  }
  get sampleCount() { return this.samples.size; }

  /** Voices sounding now. */
  get sounding() {
    const now = this.context.currentTime;
    return this.voices.reduce((sum, voice) => sum + (voice.start <= now && voice.end > now ? 1 : 0), 0);
  }
  /** Place in the loop, in beats. */
  get beat() {
    if (!this.score || this.timer === undefined) return 0;
    const beat = (this.context.currentTime - this.origin) * this.score.tempo / 60;
    return (beat % this.score.beats + this.score.beats) % this.score.beats;
  }

  start(score: Score, fromBeat = 0) {
    this.stop();
    this.wire(score);
    this.origin = this.context.currentTime + 0.08 - fromBeat * 60 / score.tempo;
    for (const lane of this.lanes) while (lane.next < lane.notes.length && lane.notes[lane.next]!.at < fromBeat - 0.01) lane.next++;
    this.schedule(this.context.currentTime + AHEAD);
    this.timer = setInterval(() => this.schedule(this.context.currentTime + AHEAD), EVERY);
  }

  /**
   * Plays into an offline context (measures), the notes handed over as while playing. A browser
   * that cannot pause such a context gets them all at once, and mixes more than it would live.
   */
  renderInto(offline: OfflineAudioContext, score: Score, seconds: number) {
    this.wire(score);
    this.origin = 0;
    if (typeof offline.suspend !== 'function') { this.schedule(seconds); return; }
    this.schedule(AHEAD);
    for (let at = EVERY / 1000; at < seconds; at += EVERY / 1000) {
      void offline.suspend(at).then(() => {
        const mark = performance.now();
        this.schedule(offline.currentTime + AHEAD);
        this.handing += performance.now() - mark;
        return offline.resume();
      });
    }
  }
  /** Time `renderInto` spent handing notes over (ms). */
  handing = 0;

  private wire(score: Score) {
    const { context } = this;
    this.score = score;
    // One echo for the whole tune: three nodes and a low-pass, whatever the number of voices.
    const send = this.send = context.createGain();
    const delay = context.createDelay(1);
    delay.delayTime.value = Math.min(0.9, 45 / score.tempo);
    const damp = context.createBiquadFilter();
    damp.frequency.value = 2200;
    const back = context.createGain();
    back.gain.value = 0.38;
    send.connect(delay).connect(damp).connect(back).connect(delay);
    damp.connect(this.out);
    this.bus = [send, delay, damp, back];
    this.lanes = score.tracks.map(track => {
      const out = context.createGain();
      out.gain.value = track.gain;
      const pan = context.createStereoPanner();
      pan.pan.value = track.pan;
      const echo = context.createGain();
      echo.gain.value = track.echo;
      out.connect(pan).connect(this.out);
      out.connect(echo).connect(send);
      return { notes: readNotes(track.notes), out, nodes: [out, pan, echo], next: 0 };
    });
  }

  /** Volume of one track, at once (0 mutes it). */
  setGain(track: number, gain: number) {
    this.lanes[track]?.out.gain.setTargetAtTime(gain, this.context.currentTime, 0.02);
  }
  setEcho(on: boolean) {
    this.send?.gain.setTargetAtTime(on ? 1 : 0, this.context.currentTime, 0.05);
  }

  private schedule(until: number) {
    const score = this.score!;
    const beat = 60 / score.tempo;
    const now = this.context.currentTime;
    for (;;) {
      // The earliest note of all the tracks, so that voices are taken in the order they sound.
      let first: Lane | undefined;
      for (const lane of this.lanes) {
        const note = lane.notes[lane.next];
        if (note && (!first || note.at < first.notes[first.next]!.at)) first = lane;
      }
      if (!first) {
        // The end: round again.
        const end = this.origin + score.beats * beat;
        if (end >= until || !this.lanes.some(lane => lane.notes.length)) return;
        this.origin = end;
        for (const lane of this.lanes) lane.next = 0;
        continue;
      }
      const note = first.notes[first.next]!;
      const at = this.origin + note.at * beat;
      if (at >= until) return;
      first.next++;
      // Too late (the page was asleep): better skipped than played off the beat.
      if (at >= now - 0.02) this.play(score.tracks[this.lanes.indexOf(first)]!.instrument, note, first.out, Math.max(at, now), note.length * beat);
    }
  }

  private play(id: string, note: Note, out: AudioNode, at: number, seconds: number) {
    const [key, instrument, , speed] = this.voiceOf(id, note.pitch);
    const sample = this.samples.get(key);
    if (!sample) return;
    this.makeRoom(at);
    const { context } = this;
    const source = context.createBufferSource();
    source.buffer = sample.buffer;
    source.playbackRate.value = speed;
    source.loop = !!instrument.loop;
    source.loopStart = sample.loopStart;
    source.loopEnd = sample.buffer.duration;
    const gain = context.createGain();
    // The ear hears strength about as the square of the level.
    const level = instrument.gain * note.velocity ** 1.6;
    const whole = sample.buffer.duration / speed;
    const off = id === 'batterie' ? whole : instrument.loop ? seconds : Math.min(whole, seconds);
    const end = at + (id === 'batterie' ? whole : instrument.loop ? off + instrument.release * 5 : Math.min(whole, off + instrument.release * 5));
    // Only curves that go on by themselves: a voice can be cut anywhere without a click.
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, at);
    gain.gain.setTargetAtTime(level, at, instrument.attack);
    if (at + off < end) gain.gain.setTargetAtTime(0, at + off, instrument.release);
    source.connect(gain).connect(out);
    source.start(at);
    source.stop(end);
    const voice: Voice = { source, gain, start: at, level, off: at + off, end };
    this.voices.push(voice);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      const index = this.voices.indexOf(voice);
      if (index >= 0) this.voices.splice(index, 1);
    };
  }

  /** At the cap, the voice heard the least gives way: one already let go first, then the softest. */
  private makeRoom(at: number) {
    const live = this.voices.filter(voice => voice.end > at && voice.start <= at);
    if (live.length >= this.maxVoices) {
      const heard = (voice: Voice) => (voice.off <= at ? 0 : 1) + voice.level * Math.exp((voice.start - at) / 2);
      const victim = live.reduce((least, voice) => heard(voice) < heard(least) ? voice : least);
      if (victim.off > at) this.stolen++;
      victim.gain.gain.cancelScheduledValues(at);
      victim.gain.gain.setTargetAtTime(0, at, 0.006);
      victim.source.stop(at + 0.035);
      victim.end = at;
    }
    this.peakVoices = Math.max(this.peakVoices, Math.min(this.maxVoices, live.length + 1));
  }

  stop() {
    clearInterval(this.timer);
    this.timer = undefined;
    const now = this.context.currentTime;
    for (const voice of this.voices) {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setTargetAtTime(0, now, 0.01);
      voice.source.stop(now + 0.06);
      voice.end = now;
    }
    const old = [...this.bus, ...this.lanes.flatMap(lane => lane.nodes)];
    this.bus = [];
    this.lanes = [];
    if (old.length) setTimeout(() => old.forEach(node => node.disconnect()), 1200);
  }

  /** Lets go of the samples too. */
  clear() {
    this.stop();
    this.samples.clear();
  }
}
