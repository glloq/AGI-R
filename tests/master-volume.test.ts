import { afterEach, expect, test, vi } from 'vitest';
import { ceilingLevel, MASTER_GAIN, SoundPlayer } from '../src/audio/sound-player';
import { masterVolume, MAX_VOLUME, playedVolume, soundMuted, SPEECH_LEVEL, speechGain, voiceVolume } from '../src/audio/volume';

class Node {
  readonly feeds: Node[] = [];
  readonly param = () => ({ value: 0, target: undefined as number | undefined, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime(value: number) { this.target = value; } });
  gain = this.param();
  frequency = this.param();
  Q = this.param();
  threshold = this.param();
  knee = this.param();
  ratio = this.param();
  attack = this.param();
  release = this.param();
  type = '';
  onended: (() => void) | null = null;
  constructor(readonly kind: string) {}
  connect(node: Node) { this.feeds.push(node); return node; }
  disconnect() { this.feeds.length = 0; }
  start() {}
  stop() {}
}

function audio() {
  const made: Node[] = [];
  const make = (kind: string) => () => { const node = new Node(kind); made.push(node); return node; };
  const destination = new Node('destination');
  vi.stubGlobal('AudioContext', class {
    currentTime = 0;
    sampleRate = 48_000;
    destination = destination;
    createGain = make('gain');
    createDynamicsCompressor = make('limiter');
    createWaveShaper = make('ceiling');
    createBiquadFilter = make('filter');
    createOscillator = make('oscillator');
    createBufferSource = make('buffer');
    createBuffer = (_channels: number, frames: number) => ({ duration: frames / 48_000, getChannelData: () => new Float32Array(frames), copyToChannel() {} });
    close = async () => {};
  });
  return { made, destination };
}

afterEach(() => { vi.unstubAllGlobals(); soundMuted(false); masterVolume(1); voiceVolume(1); });

test('Plafond des sons forts : rien ne change sous 0,8, et rien ne dépasse 1', () => {
  for (const level of [0, 0.3, -0.5, 0.8]) expect(ceilingLevel(level)).toBe(level);
  for (const level of [0.9, 1, 1.14, 2]) {
    expect(ceilingLevel(level)).toBeGreaterThan(0.8);
    expect(ceilingLevel(level)).toBeLessThan(1);
    expect(ceilingLevel(-level)).toBe(-ceilingLevel(level));
  }
});

test('Volume général : le maître vaut MASTER_GAIN × volume, passe par un limiteur, et suit le réglage', () => {
  masterVolume(1);
  const { made, destination } = audio();
  const player = new SoundPlayer(() => true);
  player.play('click', 0);
  const master = made.find(node => node.kind === 'gain')!;
  const limiter = made.find(node => node.kind === 'limiter')!;
  expect(MASTER_GAIN).toBeGreaterThan(1);
  expect(master.gain.value).toBeCloseTo(MASTER_GAIN);
  expect(master.feeds).toEqual([limiter]);
  // The peaks the limiter lets through are rounded, not cut (FINITION-9).
  const ceiling = made.find(node => node.kind === 'ceiling')!;
  expect(limiter.feeds[0]!.gain.value).toBe(0.5);
  expect(limiter.feeds[0]!.feeds).toEqual([ceiling]);
  expect(ceiling.feeds).toEqual([destination]);

  masterVolume(1.5);
  expect(master.gain.target).toBeCloseTo(MASTER_GAIN * 1.5);
  player.dispose();
  masterVolume(0.5);
  expect(master.gain.target).toBeCloseTo(MASTER_GAIN * 1.5);
});

test('Volume général : borné de 0 à MAX_VOLUME, gardé par le navigateur', () => {
  expect(masterVolume(9)).toBe(MAX_VOLUME);
  expect(masterVolume(-1)).toBe(0);
  expect(masterVolume(Number.NaN)).toBe(1);
});

test('Son coupé (JOUEUR-1) : le maître passe à 0 puis revient au volume choisi', () => {
  masterVolume(1.2);
  soundMuted(true);
  const { made } = audio();
  const player = new SoundPlayer(() => true);
  player.play('click', 0);
  const master = made.find(node => node.kind === 'gain')!;
  expect(master.gain.value).toBe(0);
  expect(playedVolume()).toBe(0);
  // The volume chosen stays; changed while cut, the sound stays cut.
  expect(masterVolume()).toBeCloseTo(1.2);
  masterVolume(0.8);
  expect(master.gain.target).toBe(0);
  soundMuted(false);
  expect(master.gain.target).toBeCloseTo(MASTER_GAIN * 0.8);
  player.dispose();
});

test('Voix des IA (VOIX-3) : plus douces par défaut, réglées par le joueur et par l’auteur pour chaque IA', () => {
  // Speech peaks at 0.85 before the master: the base level brings it near the loudest effects.
  expect(SPEECH_LEVEL).toBeLessThanOrEqual(0.35);
  expect(speechGain()).toBeCloseTo(SPEECH_LEVEL);
  expect(speechGain(0.5)).toBeCloseTo(SPEECH_LEVEL * 0.5);
  expect(voiceVolume(9)).toBe(MAX_VOLUME);
  voiceVolume(0.5);
  expect(speechGain(2)).toBeCloseTo(SPEECH_LEVEL);
  const { made } = audio();
  const player = new SoundPlayer(() => true);
  expect(player.speech(new Float32Array(100), 22_050, 0.8)).toBe(true);
  const gains = made.filter(node => node.kind === 'gain');
  expect(gains.at(-1)!.gain.value).toBeCloseTo(0.8 * SPEECH_LEVEL * 0.5);
  voiceVolume(0);
  player.speech(new Float32Array(100), 22_050, 1);
  expect(made.filter(node => node.kind === 'gain').at(-1)!.gain.value).toBe(0);
  player.dispose();
});
