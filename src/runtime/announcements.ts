import type { Entity, Mechanism } from '../content/room';
import { musicSeconds, type Music } from '../content/music';
import { tuneSeconds, type Tune } from '../content/tune';

type Speaker = Extract<Mechanism, { type: 'speaker' }>;
type Signal = boolean | number;

/** Length of one note of a speaker's tune (s); the subtitle stays at least this long per note. */
export const TONE_SECONDS = 0.4;

/** Pitch of each digit of a tune (Hz): a major scale from middle C, 0 the lowest, 9 the highest. */
export const DIGIT_HZ: readonly number[] = [262, 294, 330, 349, 392, 440, 494, 523, 587, 659];

/** The tune starts after the two-note chime that opens every announcement (s). */
export const TUNE_DELAY = 0.8;

/** How long an announcement lasts: its `seconds`, or the chime, its tune (or its music played once) and a pause if longer. */
export function announcementSeconds(config: Pick<Speaker, 'seconds' | 'tones'> & { readonly tune?: Tune | undefined; readonly music?: Music | undefined }) {
  return Math.max(config.seconds, TUNE_DELAY + (config.music && !config.music.loop ? musicSeconds(config.music) : tuneSeconds(config.tones, config.tune)) + 0.4);
}

/** The tune as the subtitle writes it: « ♪ 3 · 1 · 4 », or nothing without notes. */
export function tuneText(tones: string) {
  return tones ? `♪ ${[...tones].join(' · ')}` : '';
}

/** Per speaker: last input, seconds spoken (−1 when silent), announcements made. */
export interface SpeakerState { last: boolean; elapsed: number; plays: number }

/** An announcement being made, for the subtitle. */
export interface Announcement {
  /** The speaker, or for a message of the reactions (docs/45) a name to show. */
  readonly entity: Pick<Entity, 'id' | 'label'>;
  readonly message: string;
  readonly tones: string;
  /** 0 when it starts, 1 when it ends. */
  readonly progress: number;
  /** A message of the reactions (v35): a title in the middle of the screen, or a note; `lesson`: the photo lesson; absent: a subtitle. */
  readonly style?: 'title' | 'note' | 'party' | 'big' | 'lesson' | undefined;
}

/** Time left shown on the player's screen: a counter of the level (`hud` of a memory). */
export interface Countdown { readonly id: string; readonly label: string; readonly seconds: number; readonly tenths: boolean }

/**
 * Speakers and intercoms (docs/engine/30): an announcement starts on a rising edge of the input
 * or when R-01 presses E, lasts `announcementSeconds`, and cannot restart before it ends. Simulation
 * time only: deterministic, saved with the world. The session shows and plays it.
 */
const NO_ANNOUNCEMENTS: readonly Announcement[] = [];
const NO_OUTPUT_CHANGES: readonly (readonly [string, boolean])[] = [];

export class Speakers {
  private readonly speakers: { entity: Entity; config: Speaker; duration: number; state: SpeakerState }[];

  constructor(entities: readonly Entity[]) {
    this.speakers = entities.flatMap(entity => (entity.mechanism?.type === 'speaker'
      ? [{ entity, config: entity.mechanism, duration: announcementSeconds(entity.mechanism), state: { last: false, elapsed: -1, plays: 0 } }] : []));
  }

  get count() {
    return this.speakers.length;
  }

  get state(): Record<string, SpeakerState> {
    return Object.fromEntries(this.speakers.map(({ entity, state }) => [entity.id, { ...state }]));
  }

  restore(state: Record<string, SpeakerState> | undefined) {
    if (!state) return true;
    if (!Object.keys(state).every(id => this.speakers.some(speaker => speaker.entity.id === id))) return false;
    for (const speaker of this.speakers) {
      const saved = state[speaker.entity.id];
      if (saved) speaker.state = { ...saved };
    }
    return true;
  }

  /** Starts speaker `id`'s announcement (E pressed on it); false while it is already speaking. */
  start(id: string) {
    const speaker = this.speakers.find(item => item.entity.id === id);
    return !!speaker && !speaker.config.music?.loop && this.begin(speaker.state);
  }

  /**
   * Whether speaker `id` plays its music now, `input` being what reaches it (MUSIQUE-1): in a loop,
   * while its input is on, always when nothing drives it; once, during its announcement.
   */
  musicOn(id: string, input: Signal | undefined) {
    const speaker = this.speakers.find(item => item.entity.id === id);
    if (!speaker?.config.music) return false;
    return speaker.config.music.loop ? input === undefined || input === true : speaker.state.elapsed >= TUNE_DELAY;
  }

  private begin(state: SpeakerState) {
    if (state.elapsed >= 0) return false;
    state.elapsed = 0;
    state.plays++;
    return true;
  }

  /** The announcements being made, the latest started first. */
  get current(): readonly Announcement[] {
    let active: typeof this.speakers | undefined;
    for (const speaker of this.speakers) {
      if (!speaker.entity.soundDecor && speaker.state.elapsed >= 0) (active ??= []).push(speaker);
    }
    return active?.sort((a, b) => a.state.elapsed - b.state.elapsed)
      .map(({ entity, config, state, duration }) => ({ entity, message: config.message, tones: config.tones, progress: Math.min(1, state.elapsed / duration) }))
      ?? NO_ANNOUNCEMENTS;
  }

  /** Advances every speaker by one tick; returns the outputs that change (speaking or not). */
  advance(seconds: number, input: (id: string, port: string) => Signal | undefined) {
    let outputs: (readonly [string, boolean])[] | undefined;
    for (const speaker of this.speakers) {
      const { entity, duration, state } = speaker;
      const on = input(entity.id, 'in') === true;
      // A background music announces nothing: its input only turns it on and off.
      if (on && !state.last && !speaker.config.music?.loop && this.begin(state)) (outputs ??= []).push([entity.id, true]);
      state.last = on;
      if (state.elapsed < 0) continue;
      state.elapsed += seconds;
      if (state.elapsed + 1e-9 >= duration) {
        state.elapsed = -1;
        (outputs ??= []).push([entity.id, false]);
      }
    }
    return outputs ?? NO_OUTPUT_CHANGES;
  }
}
