import { afterEach, expect, it, vi } from 'vitest';
import { SoundPlayer, VIBRATO_CENTS, VIBRATO_HZ } from '../src/audio/sound-player';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { digitHz, tuneNotes, tuneSchema, tuneSeconds } from '../src/content/tune';
import { digitName, TUNE_PRESETS } from '../src/apps/sound-editor/tune-presets';
import { announcementSeconds, DIGIT_HZ, TONE_SECONDS, TUNE_DELAY } from '../src/runtime/announcements';
import { tidy, withTones } from '../src/apps/sound-editor/tune-composer';

class Param {
  value = 0;
  readonly calls: [string, number, number][] = [];
  setValueAtTime(value: number, at: number) { this.calls.push(['set', value, at]); }
  linearRampToValueAtTime(value: number, at: number) { this.calls.push(['linear', value, at]); }
  exponentialRampToValueAtTime(value: number, at: number) { this.calls.push(['exp', value, at]); }
}
class Node {
  onended: (() => void) | null = null;
  type = '';
  frequency = new Param();
  gain = new Param();
  delayTime = new Param();
  detune = new Param();
  readonly starts: number[] = [];
  readonly listeners: string[] = [];
  addEventListener(type: string) { this.listeners.push(type); }
  readonly targets: Node[] = [];
  connect(node: Node) { this.targets.push(node); return node; }
  disconnect() {}
  start(at: number) { this.starts.push(at); }
  stop() {}
}
function audio() {
  const oscillators: Node[] = [];
  const delays: Node[] = [];
  vi.stubGlobal('AudioContext', class {
    currentTime = 0;
    state = 'running';
    destination = new Node();
    createGain = () => new Node();
    createBiquadFilter = () => new Node();
    createDelay = () => { const node = new Node(); delays.push(node); return node; };
    createOscillator = () => { const node = new Node(); oscillators.push(node); return node; };
    close = async () => {};
  });
  return { oscillators, delays };
}
afterEach(() => vi.unstubAllGlobals());

it('sans réglage, une mélodie sonne comme avant : bips en triangle, gamme majeure, 0,4 s par note', () => {
  const notes = tuneNotes('0749', undefined, DIGIT_HZ);
  expect(notes.map(note => note.hz)).toEqual([DIGIT_HZ[0], DIGIT_HZ[7], DIGIT_HZ[4], DIGIT_HZ[9]]);
  expect(notes.map(note => note.at)).toEqual([0, TONE_SECONDS, 2 * TONE_SECONDS, 3 * TONE_SECONDS].map(at => expect.closeTo(at, 9)));
  // The scale of the engine gives the same notes, within a hertz.
  for (let digit = 0; digit <= 9; digit++) expect(Math.abs(digitHz(digit) - DIGIT_HZ[digit]!)).toBeLessThan(1);
  const { oscillators } = audio();
  new SoundPlayer(() => true).tune('0749');
  expect(oscillators).toHaveLength(4);
  expect(oscillators.every(oscillator => oscillator.type === 'triangle')).toBe(true);
  expect(oscillators[0]!.starts[0]).toBeCloseTo(TUNE_DELAY);
});

it('gamme, tonalité et noms : la pentatonique monte en deux octaves, un chiffre négatif descend', () => {
  expect(digitHz(5, 'pentatonique')).toBeCloseTo(2 * digitHz(0, 'pentatonique'), 6);
  expect(digitHz(0, 'majeur', 12)).toBeCloseTo(2 * digitHz(0), 6);
  expect(digitHz(-7)).toBeCloseTo(digitHz(0) / 2, 6);
  expect(digitHz(-2)).toBeCloseTo(digitHz(5) / 2, 6);
  expect(digitName(2, 'mineur')).toBe('mi♭');
  expect(digitName(0, 'majeur', 2)).toBe('ré');
});

it('tempo et durées : les notes se suivent selon leurs temps, l’annonce dure le temps de la mélodie', () => {
  const tune = { tempo: 120, beats: [0.5, 2] };
  expect(tuneNotes('135', tune).map(note => [note.at, note.seconds])).toEqual([[0, 0.25], [0.25, 1], [1.25, 0.5]]);
  expect(tuneSeconds('135', tune)).toBeCloseTo(1.75);
  expect(announcementSeconds({ seconds: 1, tones: '135', tune })).toBeCloseTo(TUNE_DELAY + 1.75 + 0.4);
  expect(announcementSeconds({ seconds: 1, tones: '3142' })).toBeCloseTo(TUNE_DELAY + 4 * TONE_SECONDS + 0.4);
});

it('instrument, tierces, basse et écho : quelques oscillateurs par note, un seul écho par sortie', () => {
  const { oscillators, delays } = audio();
  const player = new SoundPlayer(() => true);
  player.tune('42', 1, false, { instrument: 'carillon', harmony: 'tierces', echo: 0.4 });
  // Three partials a note, doubled by the third below.
  expect(oscillators).toHaveLength(2 * 3 * 2);
  expect(delays).toHaveLength(1);
  expect(delays[0]!.delayTime.calls[0]?.[1]).toBeCloseTo(0.3);
  player.tune('1', 1, false, { instrument: 'orgue', harmony: 'basse', echo: 0.2 });
  expect(delays).toHaveLength(1);
  // Three partials and the held bass, an octave under the tonic.
  const bass = oscillators.at(-1)!;
  expect(oscillators).toHaveLength(12 + 4);
  expect(bass.frequency.calls[0]?.[1]).toBeCloseTo(digitHz(0) / 2, 4);
  // A note tried in the Lab starts at once.
  player.tune('5', 1, false, { instrument: 'marimba' }, 0.02);
  expect(oscillators.at(-1)!.starts[0]).toBeCloseTo(0.02);
});

it('schéma : un réglage facultatif, borné, accepté sur un haut-parleur ; les modèles sont valides', () => {
  const shell = createClosedRoom('tune', 'Mélodie', { width: 6, depth: 6, height: 2.4 });
  const speaker = (tune: unknown) => ({
    ...shell, entities: [...shell.entities, {
      id: 'hp', label: 'HP', position: [0, 1, -2.9], size: [0.2, 0.3, 0.14], color: '#2c343a', solid: false,
      mechanism: { type: 'speaker', message: 'Bonjour.', tones: '135', seconds: 2, tune },
    } as unknown as Entity],
  });
  expect(roomSchema.safeParse(speaker({ instrument: 'carillon', scale: 'pentatonique', key: -3, tempo: 90, beats: [1, 0.5], harmony: 'basse', echo: 0.3 })).success).toBe(true);
  expect(roomSchema.safeParse(speaker(undefined)).success).toBe(true);
  expect(roomSchema.safeParse(speaker({ instrument: 'piano' })).success).toBe(false);
  expect(roomSchema.safeParse(speaker({ tempo: 400 })).success).toBe(false);
  expect(roomSchema.safeParse(speaker({ echo: 1 })).success).toBe(false);
  for (const preset of TUNE_PRESETS) {
    expect(tuneSchema.safeParse(preset.tune).success).toBe(true);
    expect(preset.tones).toMatch(/^[0-9]{1,32}$/);
    expect(preset.tune.beats?.length ?? preset.tones.length).toBe(preset.tones.length);
  }
});

it('compositeur : les durées suivent les notes ajoutées ou retirées, un réglage par défaut disparaît', () => {
  const draft = { tones: '13', tune: { instrument: 'carillon' as const, beats: [2, 1] } };
  expect(withTones(draft, '135').tune?.beats).toEqual([2, 1, 1]);
  expect(withTones(draft, '1').tune?.beats).toEqual([2]);
  expect(withTones({ tones: '13', tune: { beats: [1, 2] } }, '1').tune).toBeUndefined();
  expect(withTones({ tones: '1' }, '12')).toEqual({ tones: '12' });
  expect(tidy({ instrument: 'bip', scale: 'majeur', key: 0, tempo: 150, echo: 0, harmony: 'aucune', beats: [1, 1] })).toBeUndefined();
  expect(tidy({ instrument: 'flute', tempo: 150 })).toEqual({ instrument: 'flute' });
});

it('silences (SO-M4) : un silence après une note décale la suivante et allonge l’annonce ; le compositeur les garde alignés', () => {
  const tune = { tempo: 120, rests: [1, 0] };
  expect(tuneNotes('135', tune).map(note => note.at)).toEqual([0, 1, 1.5]);
  expect(tuneSeconds('135', tune)).toBeCloseTo(2);
  expect(tuneSchema.safeParse({ rests: [0.5, 5] }).success).toBe(false);
  const draft = { tones: '13', tune: { rests: [0, 2] } };
  // The silence after the last note stays when a note is added after it, and goes with its note.
  expect(withTones(draft, '135').tune?.rests).toEqual([0, 2, 0]);
  expect(withTones(draft, '1').tune).toBeUndefined();
});

it('mélodie longue (SO-M5) : seules les notes des secondes à venir tiennent des oscillateurs, la suite est programmée au fil de l’eau', () => {
  vi.useFakeTimers();
  try {
    const { oscillators } = audio();
    const player = new SoundPlayer(() => true);
    // 32 notes of one beat at 60 a minute: 32 s, the marimba's two partials each.
    player.tune('0123456789'.repeat(3) + '01', 1, false, { instrument: 'marimba', tempo: 60 }, 0);
    // Notes at 0, 1 and 2 s: the next 2.5 s.
    expect(oscillators).toHaveLength(3 * 2);
    vi.advanceTimersByTime(1250);
    // The fake context's clock does not move: no note more is due yet.
    expect(oscillators).toHaveLength(3 * 2);
    player.stop();
    vi.advanceTimersByTime(60_000);
    expect(oscillators).toHaveLength(3 * 2);
  } finally {
    vi.useRealTimers();
  }
});

it('mélodie longue (SO-M5) : quand le temps avance, la suite arrive, jusqu’à la dernière note', () => {
  vi.useFakeTimers();
  try {
    const { oscillators, context } = audioClock();
    const player = new SoundPlayer(() => true);
    player.tune('0123456789'.repeat(3) + '01', 1, false, { instrument: 'marimba', tempo: 60 }, 0);
    for (let t = 0; t < 40; t++) {
      context.time += 1.25;
      vi.advanceTimersByTime(1250);
    }
    expect(oscillators).toHaveLength(32 * 2);
  } finally {
    vi.useRealTimers();
  }
});

/** The fake context of `audio()` with a clock the test moves. */
function audioClock() {
  const oscillators: Node[] = [];
  const context = { time: 0 };
  vi.stubGlobal('AudioContext', class {
    get currentTime() { return context.time; }
    state = 'running';
    destination = new Node();
    createGain = () => new Node();
    createBiquadFilter = () => new Node();
    createDelay = () => new Node();
    createOscillator = () => { const node = new Node(); oscillators.push(node); return node; };
    close = async () => {};
  });
  return { oscillators, context };
}

it('vibrato (SO-M6) : la flûte ondule par un seul oscillateur lent partagé, relié au désaccord de chaque note', () => {
  const { oscillators } = audio();
  const player = new SoundPlayer(() => true);
  player.tune('135', 1, false, { instrument: 'flute' });
  player.tune('2', 1, false, { instrument: 'flute' });
  // Two partials a note, four notes, and one slow oscillator for the vibrato.
  expect(oscillators).toHaveLength(4 * 2 + 1);
  const lfo = oscillators.find(oscillator => oscillator.frequency.value === VIBRATO_HZ)!;
  expect(lfo).toBeDefined();
  const depth = lfo.targets[0]!;
  expect(depth.gain.value).toBe(VIBRATO_CENTS);
  expect(depth.targets).toHaveLength(8);
  expect(oscillators.filter(oscillator => oscillator.listeners.includes('ended'))).toHaveLength(8);
  // The marimba does not sway.
  player.tune('1', 1, false, { instrument: 'marimba' });
  expect(depth.targets).toHaveLength(8);
});
