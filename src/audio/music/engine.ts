import { musicSeconds, trackHeard, type Music, type MusicInstrument } from '../../content/music';
import { readNotes, type MusicNote } from '../../content/music-notes';
import type { PcmCache } from '../pcm-cache';
import { FULL, LIGHT, makeSample, sampleShape, takeOf, type Grain, type Take } from './instruments';

/** The music heard where R-01 stands: which one, how loud, and where it is in its piece. */
export interface MusicLevel {
  readonly id: string;
  readonly music: Music;
  /** 0 to 1; 0 gets the instruments ready without playing. */
  readonly gain: number;
  readonly muffled: boolean;
  /** Seconds since the music began (a loop goes round by itself). */
  readonly at: number;
  /** How far the player is (MUSIQUE-5): the tracks that wait for more are silent. Absent: all play. */
  readonly stage?: number | undefined;
  /** Which tracks the level lets play (MUSIQUE-7). Absent: all. */
  readonly on?: readonly boolean[] | undefined;
  /** Lighter instruments and fewer voices. */
  readonly light?: boolean;
}

interface Voice { readonly source: AudioBufferSourceNode; readonly gain: GainNode; readonly start: number; readonly level: number; /** When the key is let go. */ off: number; end: number }
interface Lane { readonly instrument: MusicInstrument; readonly notes: readonly MusicNote[]; readonly out: GainNode; next: number; /** Its notes are played: a track that waits takes no voice. */ heard: boolean; /** Context time `heard` counts from: the start of a measure (MUSIQUE-6). */ turn: number }
/** One piece being played: its tracks, its echo, its loudness. */
interface Playing {
  readonly music: Music;
  readonly key: string;
  readonly lanes: readonly Lane[];
  readonly nodes: readonly AudioNode[];
  readonly send: GainNode;
  readonly out: GainNode;
  muffled: boolean;
  /** Context time of beat 0 of the current turn. */
  origin: number;
  /** Context time up to which the notes are given to the browser. */
  handed: number;
  /** The progress it is played at. */
  stage: number | undefined;
  on: readonly boolean[] | undefined;
  over: boolean;
}

/** Notes sounding at once at most. */
export const MUSIC_VOICES = 16;
export const LIGHT_MUSIC_VOICES = 8;
/** Loudness of a music against the other sounds, at gain 1 (0.4 was too low for greg, 2027-01-01). */
const LOUDNESS = 0.65;
/** Notes are given to the browser this long before they sound (s), so a slow frame never delays one. */
const AHEAD = 0.9;
const EVERY = 250;
/** A note this much before its measure still belongs to it (s). */
const EARLY = 0.03;
/** A music that is no longer heard fades out over about this long (s). */
const FADE = 0.8;
const SILENT = 0.005;
/** A track leaves with the player's progress over about three times this (s). */
const LAYER = 0.6;

/** Place in the stereo field and share of the echo of a track. */
const placeOf = (instrument: MusicInstrument, index: number) => instrument === 'batterie' ? { pan: 0, echo: 0.06 }
  : /^basse|triangle/.test(instrument) ? { pan: 0, echo: 0 } : { pan: [-0.3, 0.3, -0.15, 0.15][index % 4]!, echo: 0.28 };

/** What of a music decides its notes and samples: another key, and it starts again where it was. */
const keyOf = (music: Music, grain: Grain) => [grain.id, music.tempo, music.beats, music.loop ?? false, ...music.tracks.flatMap(track => [track.instrument, track.notes])].join('|');

/** The samples of a music, each once. */
function* takesOf(music: Music, grain: Grain): Generator<Take> {
  const seen = new Set<string>();
  for (const track of music.tracks) for (const note of readNotes(track.notes)) {
    const take = takeOf(track.instrument, note.pitch, grain);
    if (seen.has(take.key)) continue;
    seen.add(take.key);
    yield take;
  }
}

/**
 * Plays one music at a time (MUSIQUE-1, docs/136, ADR 0208). ZzFX makes its instruments once, a
 * layer at a time between two images; after that a note is one buffer source and one gain, mixed by
 * the browser's audio thread. A timer hands the next notes over four times a second.
 */
export class MusicEngine {
  private playing: Playing | undefined;
  private wanted: MusicLevel | undefined;
  /** Context time of `wanted`, so its place goes on while the instruments are made. */
  private wantedAt = 0;
  private voices: Voice[] = [];
  private timer: ReturnType<typeof setInterval> | undefined;
  /** The music whose samples are ready and held. */
  private ready = '';
  private making = '';
  private holds: (() => void)[] = [];
  private buffers = new Map<string, { buffer: AudioBuffer; loopStart: number }>();
  /** The key of the last music asked, kept while the same document comes back. */
  private keyed: { music: Music; grain: Grain; key: string } | undefined;
  private maxVoices = MUSIC_VOICES;
  /** Notes given to the browser, and those cut short for lack of a voice (diagnostics and tests). */
  notes = 0;
  stolen = 0;

  constructor(
    private readonly context: AudioContext,
    /** Where a music goes: the plain output, or the one behind a wall. */
    private readonly outOf: (muffled: boolean) => AudioNode,
    private readonly cache: PcmCache,
    /** Lets the page draw between two layers of an instrument. */
    private readonly breathe: () => Promise<void> = () => new Promise(resolve => setTimeout(resolve)),
  ) {}

  /** The music playing now (diagnostics and tests). */
  get current() { return this.playing && !this.playing.over ? this.wanted?.id : undefined; }

  /** Follows what is heard now: called again as often as wished, with nothing when no music is. */
  update(level: MusicLevel | undefined) {
    const same = level?.id === this.wanted?.id;
    this.wanted = level;
    this.wantedAt = this.context.currentTime;
    if (!level) { this.fade(); return; }
    const grain = level.light ? LIGHT : FULL;
    if (this.keyed?.music !== level.music || this.keyed.grain !== grain) this.keyed = { music: level.music, grain, key: keyOf(level.music, grain) };
    const { key } = this.keyed;
    this.maxVoices = level.light ? LIGHT_MUSIC_VOICES : MUSIC_VOICES;
    if (!same || (this.playing && this.playing.key !== key)) this.fade(same ? 0.05 : FADE);
    if (this.ready !== key) { void this.prepare(level.music, key, grain); return; }
    if (level.gain < SILENT) { this.fade(); return; }
    this.playing ??= this.start(level, key);
    this.follow(this.playing, level);
  }

  private async prepare(music: Music, key: string, grain: Grain) {
    if (this.making === key) return;
    this.making = key;
    const holds: (() => void)[] = [];
    const buffers = new Map<string, { buffer: AudioBuffer; loopStart: number }>();
    for (const take of takesOf(music, grain)) {
      let buffer = this.cache.get(take.key);
      const { settle, rate } = sampleShape(take.instrument, take.hz, grain);
      if (!buffer) {
        const work = makeSample(take.instrument, take.hz, grain);
        let step = work.next();
        while (!step.done) {
          await this.breathe();
          // Another music is wanted by now, or none: what is made stays in the cache.
          if (this.making !== key) { for (const release of holds) release(); return; }
          step = work.next();
        }
        const sample = step.value;
        buffer = this.context.createBuffer(1, sample.data.length, sample.rate);
        buffer.getChannelData(0).set(sample.data);
        this.cache.put(take.key, buffer, 'room');
      }
      holds.push(this.cache.hold(take.key));
      buffers.set(take.key, { buffer, loopStart: settle / rate });
    }
    this.making = '';
    for (const release of this.holds) release();
    this.holds = holds;
    this.buffers = buffers;
    this.ready = key;
    const wanted = this.wanted;
    if (wanted) this.update({ ...wanted, at: wanted.at + this.context.currentTime - this.wantedAt });
  }

  private start(level: MusicLevel, key: string): Playing {
    const { context } = this;
    const { music } = level;
    const out = context.createGain();
    out.gain.value = 0;
    out.connect(this.outOf(level.muffled));
    // One echo for the whole piece: four nodes, whatever the number of voices.
    const send = context.createGain();
    const delay = context.createDelay(1);
    delay.delayTime.value = Math.min(0.9, 45 / music.tempo);
    const damp = context.createBiquadFilter();
    damp.frequency.value = 2200;
    const back = context.createGain();
    back.gain.value = 0.38;
    send.connect(delay);
    delay.connect(damp);
    damp.connect(back);
    back.connect(delay);
    damp.connect(out);
    const nodes: AudioNode[] = [out, send, delay, damp, back];
    const lanes = music.tracks.map((track, index): Lane => {
      const lane = context.createGain();
      const place = placeOf(track.instrument, index);
      let end: AudioNode = lane;
      if (place.pan) {
        const pan = context.createStereoPanner();
        pan.pan.value = place.pan;
        lane.connect(pan);
        nodes.push(pan);
        end = pan;
      }
      end.connect(out);
      if (place.echo) {
        const echo = context.createGain();
        echo.gain.value = place.echo;
        lane.connect(echo);
        echo.connect(send);
        nodes.push(echo);
      }
      nodes.push(lane);
      const heard = trackHeard(track, level.stage) && level.on?.[index] !== false;
      lane.gain.value = heard ? track.gain ?? 1 : 0;
      return { instrument: track.instrument, notes: readNotes(track.notes), out: lane, next: 0, heard, turn: -Infinity };
    });
    const length = musicSeconds(music);
    const at = music.loop ? level.at % length : level.at;
    const playing: Playing = { music, key, lanes, nodes, send, out, muffled: level.muffled, origin: context.currentTime + 0.08 - at, handed: 0, stage: level.stage, on: level.on, over: false };
    const beat = at * music.tempo / 60 - 0.01;
    for (const lane of lanes) while (lane.next < lane.notes.length && lane.notes[lane.next]!.at < beat) lane.next++;
    const schedule = () => this.schedule(playing, context.currentTime + AHEAD);
    schedule();
    this.timer = setInterval(schedule, EVERY);
    return playing;
  }

  /** The loudness of the piece, of its tracks and of its echo, gliding to what the level says now. */
  private follow(playing: Playing, level: MusicLevel) {
    const now = this.context.currentTime;
    playing.out.gain.setTargetAtTime(level.gain * LOUDNESS, now, 0.12);
    playing.send.gain.setTargetAtTime(level.music.echo ?? 1, now, 0.05);
    // A track follows the player at the start of a measure; the author's own changes are heard at once.
    const moved = playing.stage !== level.stage;
    const were = playing.on;
    playing.stage = level.stage;
    playing.on = level.on;
    level.music.tracks.forEach((track, index) => {
      const lane = playing.lanes[index];
      if (!lane) return;
      const heard = trackHeard(track, level.stage) && level.on?.[index] !== false;
      const asked = moved || were?.[index] !== level.on?.[index];
      if (heard !== lane.heard) {
        // Back before its measure came: nothing changes.
        lane.turn = asked && now >= lane.turn ? this.measure(playing) : -Infinity;
        lane.heard = heard;
      }
      // One that enters is open before its first note; one that leaves stays until its measure ends.
      const layered = (level.on !== undefined && track.flag !== undefined) || (level.stage !== undefined && (track.from !== undefined || track.until !== undefined));
      lane.out.gain.setTargetAtTime(heard || now < lane.turn ? track.gain ?? 1 : 0, now, layered && !heard ? LAYER : 0.02);
    });
    if (playing.muffled !== level.muffled) {
      playing.muffled = level.muffled;
      playing.out.disconnect();
      playing.out.connect(this.outOf(level.muffled));
    }
  }

  /** The start of the first measure whose notes are not given yet, or of the next turn. */
  private measure({ music, origin, handed }: Playing) {
    const beat = 60 / music.tempo;
    const bar = (music.bar ?? 4) * beat;
    return origin + Math.min(Math.ceil((handed + EARLY - origin) / bar) * bar, music.beats * beat);
  }

  private schedule(playing: Playing, until: number) {
    playing.handed = until;
    const { music, lanes } = playing;
    const beat = 60 / music.tempo;
    const now = this.context.currentTime;
    while (!playing.over) {
      // The earliest note of all the tracks, so that voices are taken in the order they sound.
      let first: Lane | undefined;
      for (const lane of lanes) {
        const note = lane.notes[lane.next];
        if (note && (!first || note.at < first.notes[first.next]!.at)) first = lane;
      }
      if (!first) {
        const end = playing.origin + music.beats * beat;
        if (end >= until) return;
        if (!music.loop || !lanes.some(lane => lane.notes.length)) { playing.over = true; return; }
        // Round again; after a long sleep of the page, the turns missed are skipped at once.
        playing.origin = end + Math.max(0, Math.floor((now - end) / (music.beats * beat))) * music.beats * beat;
        for (const lane of lanes) lane.next = 0;
        continue;
      }
      const note = first.notes[first.next]!;
      const at = playing.origin + note.at * beat;
      if (at >= until) return;
      first.next++;
      // Too late (the page was asleep): better skipped than played off the beat.
      if (first.heard === at >= first.turn - EARLY && at >= now - 0.02) this.play(first, note, Math.max(at, now), note.length * beat);
    }
  }

  private play(lane: Lane, note: MusicNote, at: number, seconds: number) {
    const { key, instrument, speed } = takeOf(lane.instrument, note.pitch, this.keyed!.grain);
    const sample = this.buffers.get(key);
    if (!sample) return;
    this.makeRoom(at);
    const { context } = this;
    const drum = lane.instrument === 'batterie';
    const source = context.createBufferSource();
    source.buffer = sample.buffer;
    source.playbackRate.value = speed;
    if (instrument.loop) {
      source.loop = true;
      source.loopStart = sample.loopStart;
      source.loopEnd = sample.buffer.duration;
    }
    const gain = context.createGain();
    // The ear hears strength about as the square of the level.
    const level = instrument.gain * note.velocity ** 1.6;
    const whole = sample.buffer.duration / speed;
    const off = drum ? whole : instrument.loop ? seconds : Math.min(whole, seconds);
    const end = at + (drum ? whole : instrument.loop ? off + instrument.release * 5 : Math.min(whole, off + instrument.release * 5));
    // Only curves that go on by themselves: a voice can be cut anywhere without a click.
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, at);
    gain.gain.setTargetAtTime(level, at, instrument.attack);
    if (at + off < end) gain.gain.setTargetAtTime(0, at + off, instrument.release);
    source.connect(gain);
    gain.connect(lane.out);
    source.start(at);
    source.stop(end);
    this.notes++;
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
    let count = 0;
    let victim: Voice | undefined;
    let least = Infinity;
    for (const voice of this.voices) {
      if (voice.end <= at || voice.start > at) continue;
      count++;
      const heard = (voice.off <= at ? 0 : 1) + voice.level * Math.exp((voice.start - at) / 2);
      if (heard < least) { least = heard; victim = voice; }
    }
    if (count < this.maxVoices || !victim) return;
    if (victim.off > at) this.stolen++;
    this.cut(victim, at, 0.006);
  }

  private cut(voice: Voice, at: number, fade: number) {
    voice.gain.gain.cancelScheduledValues(at);
    voice.gain.gain.setTargetAtTime(0, at, fade);
    try { voice.source.stop(at + fade * 6); } catch { /* already stopped */ }
    voice.end = at;
  }

  /** The piece playing leaves over `seconds`; its instruments stay ready. */
  private fade(seconds = FADE) {
    const playing = this.playing;
    if (!playing) return;
    clearInterval(this.timer);
    this.timer = undefined;
    this.playing = undefined;
    const now = this.context.currentTime;
    playing.out.gain.cancelScheduledValues(now);
    playing.out.gain.setTargetAtTime(0, now, seconds / 4);
    for (const voice of this.voices) if (voice.end > now + seconds || voice.start > now + seconds) this.cut(voice, now + seconds, 0.005);
    setTimeout(() => { for (const node of playing.nodes) node.disconnect(); }, seconds * 1000 + 200);
  }

  /** Stops at once. */
  stop() {
    this.wanted = undefined;
    this.fade(0.04);
  }

  dispose() {
    this.stop();
    this.making = '';
    this.ready = '';
    for (const release of this.holds) release();
    this.holds = [];
    this.buffers.clear();
  }
}
