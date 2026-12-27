import { afterEach, describe, expect, it, vi } from 'vitest';
import { dbToGain, gainToDb, type SynthAsset } from '../src/audio/cue-assets';
import { SoundPlayer } from '../src/audio/sound-player';
import { layerAmplitude } from '../src/apps/sound-editor/synth-controls';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { MAX_SOUND_LAYERS } from '../src/content/sound-cues';

/** An AudioParam that records its automation, to read the shape the player gives each layer. */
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
  Q = new Param();
  gain = new Param();
  loop = false;
  buffer: { duration: number } | undefined;
  connect(node: Node) { return node; }
  disconnect() {}
  start() {}
  stop() {}
}

function audio() {
  const gains: Node[] = [];
  const filters: Node[] = [];
  const oscillators: Node[] = [];
  vi.stubGlobal('AudioContext', class {
    currentTime = 0;
    sampleRate = 48_000;
    state = 'running';
    destination = new Node();
    createGain = () => { const node = new Node(); gains.push(node); return node; };
    createBiquadFilter = () => { const node = new Node(); filters.push(node); return node; };
    createBufferSource = () => new Node();
    createOscillator = () => { const node = new Node(); oscillators.push(node); return node; };
    createBuffer = (_channels: number, frames: number) => ({ duration: frames / 48_000, getChannelData: () => new Float32Array(frames) });
    close = async () => {};
  });
  // The first gain is the master's, the second the effects' (TEST-1); each layer gets its own after them.
  return { layerGains: () => gains.slice(2), filters, oscillators };
}

afterEach(() => vi.unstubAllGlobals());

const tone = { wave: 'sine', from: 440, to: 440, seconds: 0.5, gain: 0.5 } as const;
const play = (layers: SynthAsset, extra: object = {}, random?: () => number) => {
  const player = new SoundPlayer(() => true, undefined, undefined, random);
  player.play('click', 0, 1, { pitch: 1, gain: 1, layers, ...extra });
  return player;
};

describe('moteur de son (SO-V5)', () => {
  it('garde l’enveloppe d’origine sans réglage : attaque puis chute exponentielle, bruit linéaire', () => {
    const { layerGains } = audio();
    play([tone, { cutoff: 300, seconds: 0.2, gain: 0.4 }]).dispose();
    const [oscillator, noise] = layerGains();
    expect(oscillator!.gain.calls.map(([kind]) => kind)).toEqual(['set', 'linear', 'exp']);
    expect(oscillator!.gain.calls.at(-1)![1]).toBe(0.0001);
    expect(noise!.gain.calls.map(([kind, value]) => [kind, value])).toEqual([['set', 0.4], ['linear', 0]]);
  });

  it('applique la décroissance choisie : linéaire, ou tenue puis relâche courte', () => {
    const { layerGains } = audio();
    play([{ ...tone, decay: 'linear' }, { ...tone, decay: 'hold' }]).dispose();
    const [linear, hold] = layerGains();
    expect(linear!.gain.calls.at(-1)).toEqual(['linear', 0, 0.505]);
    const kinds = hold!.gain.calls.map(([kind]) => kind);
    expect(kinds).toEqual(['set', 'linear', 'set', 'linear']);
    // Held at its peak until 60 ms before the end.
    expect(hold!.gain.calls[2]![1]).toBe(0.5);
    expect(hold!.gain.calls[2]![2]).toBeCloseTo(0.445);
  });

  it('règle le passe-bande et sa résonance, et donne une attaque au bruit', () => {
    const { layerGains, filters } = audio();
    play([{ cutoff: 1200, filter: 'bandpass', q: 8, seconds: 0.3, gain: 0.3, attack: 0.05 }]).dispose();
    expect(filters[0]!.type).toBe('bandpass');
    expect(filters[0]!.Q.calls).toEqual([]);
    expect(filters[0]!.Q.value).toBe(8);
    expect(layerGains()[0]!.gain.calls.slice(0, 2)).toEqual([['set', 0, 0.005], ['linear', 0.3, 0.055]]);
  });

  it('joue six couches, chacune une voix', () => {
    const { oscillators } = audio();
    play(Array.from({ length: MAX_SOUND_LAYERS }, (_, k) => ({ ...tone, from: 200 + k * 100, to: 200 + k * 100 }))).dispose();
    expect(oscillators).toHaveLength(6);
  });

  it('fait varier hauteur et volume à chaque lecture, dans les bornes demandées', () => {
    const { oscillators, layerGains } = audio();
    // Loudness is drawn first (0: −6 dB), then pitch (1: +12 semitones, ×2).
    const draws = [0, 1];
    play([tone], { vary: { pitch: 12, gain: 6 } }, () => draws.shift()!).dispose();
    expect(oscillators[0]!.frequency.calls[0]).toEqual(['set', 880, 0.005]);
    expect(layerGains()[0]!.gain.calls[1]![1]).toBeCloseTo(0.5 * dbToGain(-6));
  });

  it('sans variation, aucun tirage', () => {
    audio();
    const random = vi.fn(() => 0.5);
    play([tone], {}, random).dispose();
    expect(random).not.toHaveBeenCalled();
  });

  it('convertit les gains en décibels dans les deux sens', () => {
    expect(dbToGain(0)).toBe(1);
    expect(gainToDb(0.5)).toBeCloseTo(-6.02, 2);
    expect(gainToDb(dbToGain(-18))).toBeCloseTo(-18);
    expect(gainToDb(0)).toBe(-Infinity);
  });

  it('la courbe de l’éditeur suit les formes du lecteur', () => {
    const held = { ...tone, decay: 'hold' as const };
    expect(layerAmplitude(held, 0.3, 0.5)).toBe(0.5);
    expect(layerAmplitude(held, 0.47, 0.5)).toBeCloseTo(0.25);
    expect(layerAmplitude({ ...tone, decay: 'linear' }, 0.254, 0.5)).toBeCloseTo(0.25, 2);
    expect(layerAmplitude(tone, 0.5, 0.5)).toBe(0);
    expect(layerAmplitude({ cutoff: 300, seconds: 0.2, gain: 0.4 }, 0.1, 0.4)).toBeCloseTo(0.2);
  });
});

describe('schéma des recettes (SO-V5)', () => {
  const room = (recipe: object) => ({ ...createClosedRoom('moteur-son', 'Moteur son', { width: 6, depth: 6, height: 2.4 }),
    settings: { soundLibrary: { 'son-essai': { label: 'Essai', base: 'thud', recipe } } } });

  it('accepte les nouveaux champs et garde valides les anciennes recettes', () => {
    expect(() => roomSchema.parse(room({ pitch: 1, gain: 1, layers: [{ cutoff: 220, seconds: 0.18, gain: 0.35 }] }))).not.toThrow();
    expect(() => roomSchema.parse(room({
      pitch: 1, gain: 1, vary: { pitch: 2, gain: 3 },
      layers: [
        { cutoff: 900, filter: 'bandpass', q: 12, seconds: 0.4, gain: 1, attack: 0.02, decay: 'hold' },
        ...Array.from({ length: 5 }, () => ({ ...tone, decay: 'linear' })),
      ],
    }))).not.toThrow();
  });

  it('refuse une septième couche, une résonance ou une variation hors bornes', () => {
    expect(() => roomSchema.parse(room({ pitch: 1, gain: 1, layers: Array.from({ length: 7 }, () => tone) }))).toThrow();
    expect(() => roomSchema.parse(room({ pitch: 1, gain: 1, layers: [{ cutoff: 900, filter: 'bandpass', q: 40, seconds: 0.2, gain: 0.2 }] }))).toThrow();
    expect(() => roomSchema.parse(room({ pitch: 1, gain: 1, vary: { pitch: 13 } }))).toThrow();
    expect(() => roomSchema.parse(room({ pitch: 1, gain: 1, layers: [{ ...tone, decay: 'bounce' }] }))).toThrow();
  });
});

it('une recette pleine (6 couches et variation) tient dans le budget audio de « PC modeste »', async () => {
  const { audioCost } = await import('../src/content/resources/audio-cost');
  const { designBudget } = await import('../src/content/resources/budgets');
  const layers = Array.from({ length: MAX_SOUND_LAYERS }, () => ({ cutoff: 1800, filter: 'bandpass', q: 3, seconds: 0.9, gain: 0.18, attack: 0.08, decay: 'hold', delay: 0.25 }));
  const room = roomSchema.parse({ ...createClosedRoom('budget-son', 'Budget son', { width: 6, depth: 6, height: 2.4 }),
    settings: { soundLibrary: { 'son-plein': { label: 'Plein', base: 'thud', recipe: { pitch: 1, gain: 1, vary: { pitch: 2, gain: 3 }, layers } } } } });
  expect(audioCost(room).kib).toBeLessThan(designBudget('export.audio-size', 'low-spec')!);
});
