import { afterEach, expect, it, vi } from 'vitest';
import { SoundPlayer } from '../src/audio/sound-player';
import { AUDIO_PROFILES } from '../src/content/audio-profiles';

/** The largest profile: the 32 layers bind before its 32 sounds (A1). */
const standard = { profile: AUDIO_PROFILES.standard };

class TestNode {
  onended: (() => void) | null = null;
  frequency = { setValueAtTime() {}, linearRampToValueAtTime() {} };
  gain = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
  connect(node: TestNode) { return node; }
  disconnect = vi.fn();
  start() {}
  stop = vi.fn();
}

function audioFixture() {
  const sources: TestNode[] = [];
  const createSource = () => {
    const source = new TestNode();
    sources.push(source);
    return source;
  };
  const createBuffer = vi.fn((_channels: number, frames: number) => ({
    getChannelData: () => new Float32Array(frames),
  }));
  const close = vi.fn(async () => {});
  vi.stubGlobal('AudioContext', class {
    currentTime = 0;
    sampleRate = 48_000;
    state = 'running';
    destination = new TestNode();
    createGain = () => new TestNode();
    createBiquadFilter = () => new TestNode();
    createBufferSource = createSource;
    createOscillator = createSource;
    createBuffer = createBuffer;
    close = close;
  });
  return { sources, createBuffer, close };
}

afterEach(() => vi.unstubAllGlobals());

it('mutualise les tampons et libère les voix et le contexte à la sortie', () => {
  const { sources, createBuffer, close } = audioFixture();
  const player = new SoundPlayer(() => true, undefined, undefined, Math.random, standard);
  for (let index = 0; index < 20; index++) {
    player.play('thud', index * 120);
    player.play('shutter', index * 120);
  }
  expect(createBuffer).toHaveBeenCalledTimes(1);
  expect(sources.filter(source => source.onended)).toHaveLength(32);
  expect(sources[0]!.disconnect).toHaveBeenCalledOnce();

  const ended = sources.at(-1)!;
  ended.onended?.();
  expect(ended.disconnect).toHaveBeenCalledOnce();
  expect(ended.onended).toBeNull();

  player.dispose();
  expect(sources.every(source => source.onended === null)).toBe(true);
  expect(close).toHaveBeenCalledOnce();
  player.play('thud', 0);
  expect(createBuffer).toHaveBeenCalledTimes(2);
  player.dispose();
});

it('réserve les notes d’annonce quand les effets saturent', () => {
  const { sources } = audioFixture();
  const player = new SoundPlayer(() => true, undefined, undefined, Math.random, standard);
  player.tune('012345678901');
  for (let index = 0; index < 40; index++) player.play('thud', index * 120);
  expect(sources.filter(source => source.onended)).toHaveLength(44);
  expect(sources.slice(0, 12).every(source => source.onended !== null)).toBe(true);
  player.dispose();
});
