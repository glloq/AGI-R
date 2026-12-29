import { afterEach, expect, test, vi } from 'vitest';
import { SoundPlayer } from '../src/audio/sound-player';
import { layerVolume, masterVolume, MAX_VOLUME, onLayerVolume, type SoundLayer } from '../src/audio/volume';
import { fakeAudioContext, FakeNode } from './fake-audio';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

test('Volumes par famille de sons : 100 % au départ, réglés à part, bornés et gardés', () => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { kept.set(key, value); }, removeItem: (key: string) => { kept.delete(key); } });
  const layers: SoundLayer[] = ['effects', 'shocks', 'robot', 'rolling', 'ambience', 'music'];
  expect(layers.map(layer => layerVolume(layer))).toEqual([1, 1, 1, 1, 1, 1]);
  const heard: unknown[] = [];
  const stop = onLayerVolume(layer => heard.push(layer));
  expect(layerVolume('music', 0.3)).toBe(0.3);
  expect(layerVolume('robot', 9)).toBe(MAX_VOLUME);
  expect(heard).toHaveLength(2);
  expect(layers.map(layer => layerVolume(layer))).toEqual([1, 1, MAX_VOLUME, 1, 1, 0.3]);
  expect(masterVolume()).toBe(1);
  stop();
  layerVolume('music', 1);
  expect(heard).toHaveLength(2);
});

test('Moteurs, roulement, frottement, chocs et effets rejoignent chacun leur volume', () => {
  const levels: Record<SoundLayer, number> = { effects: 0.11, shocks: 0.22, robot: 0.33, rolling: 0.44, ambience: 0.55, music: 0.66 };
  for (const [layer, level] of Object.entries(levels)) layerVolume(layer as SoundLayer, level);
  const edges = new Map<unknown, unknown[]>();
  vi.spyOn(FakeNode.prototype, 'connect').mockImplementation(function (this: FakeNode, node) {
    edges.set(this, [...edges.get(this) ?? [], node]);
    return node;
  });
  vi.stubGlobal('AudioContext', fakeAudioContext().FakeContext);
  const player = new SoundPlayer(() => true);
  /** The kinds whose volume the nodes connected by `act` go through. */
  const heard = (act: () => void) => {
    const before = new Set(edges.keys());
    act();
    const seen = new Set<unknown>();
    const follow = (node: unknown) => { if (seen.has(node)) return; seen.add(node); edges.get(node)?.forEach(follow); };
    for (const node of edges.keys()) if (!before.has(node)) follow(node);
    return Object.entries(levels).filter(([, level]) => [...seen].some(node => node instanceof FakeNode && node.gain.value === level)).map(([layer]) => layer);
  };
  expect(heard(() => player.motors(1, 1))).toEqual(['robot']);
  expect(heard(() => player.roll('concrete', 1))).toEqual(['rolling']);
  expect(heard(() => player.scrape('wood', 1, 1))).toEqual(['rolling']);
  expect(heard(() => player.play('thud', 1000, 1, undefined, false, { source: 'a', layer: 'shocks' }))).toEqual(['shocks']);
  expect(heard(() => player.play('thud', 9000, 1, undefined, false, { source: 'b' }))).toEqual(['effects']);
  player.dispose();
  for (const layer of Object.keys(levels)) layerVolume(layer as SoundLayer, 1);
});
