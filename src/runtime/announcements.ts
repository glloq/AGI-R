import type { Entity, Mechanism } from '../content/room';

type Speaker = Extract<Mechanism, { type: 'speaker' }>;
type Signal = boolean | number;

/** Length of one note of a speaker's tune (s); the subtitle stays at least this long per note. */
export const TONE_SECONDS = 0.4;

/** Pitch of each digit of a tune (Hz): a major scale from middle C, 0 the lowest, 9 the highest. */
export const DIGIT_HZ: readonly number[] = [262, 294, 330, 349, 392, 440, 494, 523, 587, 659];

/** The tune starts after the two-note chime that opens every announcement (s). */
export const TUNE_DELAY = 0.8;

/** How long an announcement lasts: its `seconds`, or the chime, its tune and a pause if longer. */
export function announcementSeconds(config: Pick<Speaker, 'seconds' | 'tones'>) {
  return Math.max(config.seconds, TUNE_DELAY + config.tones.length * TONE_SECONDS + 0.4);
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
  /** A message of the reactions (v34): a title in the middle of the screen, or a note; absent: a subtitle. */
  readonly style?: 'title' | 'note' | undefined;
}

/**
 * Speakers and intercoms (docs/engine/30): an announcement starts on a rising edge of the input
 * or when R-01 presses E, lasts `announcementSeconds`, and cannot restart before it ends. Simulation
 * time only: deterministic, saved with the world. The session shows and plays it.
 */
export class Speakers {
  private readonly speakers: { entity: Entity; config: Speaker; state: SpeakerState }[];

  constructor(entities: readonly Entity[]) {
    this.speakers = entities.flatMap(entity => (entity.mechanism?.type === 'speaker'
      ? [{ entity, config: entity.mechanism, state: { last: false, elapsed: -1, plays: 0 } }] : []));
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
    if (!speaker || speaker.state.elapsed >= 0) return false;
    speaker.state.elapsed = 0;
    speaker.state.plays++;
    return true;
  }

  /** The announcements being made, the latest started first. */
  get current(): Announcement[] {
    return this.speakers
      .filter(({ state }) => state.elapsed >= 0)
      .sort((a, b) => a.state.elapsed - b.state.elapsed)
      .map(({ entity, config, state }) => ({ entity, message: config.message, tones: config.tones, progress: Math.min(1, state.elapsed / announcementSeconds(config)) }));
  }

  /** Advances every speaker by one tick; returns the outputs that change (speaking or not). */
  advance(seconds: number, input: (id: string, port: string) => Signal | undefined) {
    const outputs: (readonly [string, boolean])[] = [];
    for (const speaker of this.speakers) {
      const { entity, config, state } = speaker;
      const on = input(entity.id, 'in') === true;
      if (on && !state.last && this.start(entity.id)) outputs.push([entity.id, true]);
      state.last = on;
      if (state.elapsed < 0) continue;
      state.elapsed += seconds;
      if (state.elapsed + 1e-9 >= announcementSeconds(config)) {
        state.elapsed = -1;
        outputs.push([entity.id, false]);
      }
    }
    return outputs;
  }
}
