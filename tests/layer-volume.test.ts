import { afterEach, expect, test, vi } from 'vitest';
import { layerVolume, masterVolume, MAX_VOLUME, onLayerVolume, type SoundLayer } from '../src/audio/volume';

afterEach(() => vi.unstubAllGlobals());

test('Volumes par famille de sons : 100 % au départ, réglés à part, bornés et gardés', () => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); }, removeItem: (key: string) => { kept.delete(key); } });
  const layers: SoundLayer[] = ['effects', 'robot', 'ambience', 'music'];
  expect(layers.map(layer => layerVolume(layer))).toEqual([1, 1, 1, 1]);
  const heard: unknown[] = [];
  const stop = onLayerVolume(layer => heard.push(layer));
  expect(layerVolume('music', 0.3)).toBe(0.3);
  expect(layerVolume('robot', 9)).toBe(MAX_VOLUME);
  expect(heard).toHaveLength(2);
  expect(layers.map(layer => layerVolume(layer))).toEqual([1, MAX_VOLUME, 1, 0.3]);
  expect(masterVolume()).toBe(1);
  stop();
  layerVolume('music', 1);
  expect(heard).toHaveLength(2);
});
