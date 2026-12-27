import { afterEach, expect, test, vi } from 'vitest';
import { soundBarriers, soundPath, spatialSoundGain } from '../src/audio/occlusion';
import { MUFFLE_HZ, SoundPlayer } from '../src/audio/sound-player';
import { storeyElevation } from '../src/content/floor-plan-storeys';
import { complexeRoom } from '../src/content/maps/complexe';

/** Audio nodes that remember what they feed, to follow a voice to the output. */
class Node {
  onended: (() => void) | null = null;
  type = '';
  frequency = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {} };
  Q = { value: 0 };
  gain = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
  loop = false;
  buffer: { duration: number } | undefined;
  readonly feeds: Node[] = [];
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
    state = 'running';
    destination = destination;
    createGain = make('gain');
    createBiquadFilter = make('filter');
    createBufferSource = make('buffer');
    createOscillator = make('oscillator');
    createBuffer = (_channels: number, frames: number) => ({ duration: frames / 48_000, getChannelData: () => new Float32Array(frames) });
    close = async () => {};
  });
  return { made, destination, of: (kind: string) => made.filter(node => node.kind === kind) };
}

afterEach(() => vi.unstubAllGlobals());

const tone = { wave: 'sine', from: 440, to: 440, seconds: 0.5, gain: 0.5 } as const;
const recipe = { pitch: 1, gain: 1, layers: [tone, tone] };

test('Son : un son entendu à travers un mur passe par un seul passe-bas partagé ; un son direct n’en crée aucun', () => {
  const { of } = audio();
  const player = new SoundPlayer(() => true);
  player.play('click', 0, 1, recipe);
  // The master, then the gain of the effects (TEST-1), which feeds it.
  const [master, effects] = of('gain');
  expect(effects!.feeds).toEqual([master]);
  expect(player.lastMuffled).toBe(false);
  expect(of('filter')).toHaveLength(0);
  // Each layer: oscillator → its gain → the effects.
  expect(of('gain').slice(2).map(gain => gain.feeds[0])).toEqual([effects, effects]);

  player.play('thud', 1000, 0.2, recipe, true);
  expect(player.lastMuffled).toBe(true);
  expect(player.lastVolume).toBeCloseTo(0.2);
  const [muffle] = of('filter');
  expect(of('filter')).toHaveLength(1);
  expect(muffle).toMatchObject({ type: 'lowpass', frequency: { value: MUFFLE_HZ }, feeds: [effects] });
  expect(of('gain').slice(4).map(gain => gain.feeds[0])).toEqual([muffle, muffle]);

  // A second muffled sound and a speaker's tune reuse the same filter: no node more per voice.
  player.play('lamp', 2000, 0.2, recipe, true);
  player.tune('12', 0.2, true);
  expect(of('filter')).toHaveLength(1);
  expect(of('gain').slice(6).map(gain => gain.feeds[0])).toEqual([muffle, muffle, muffle, muffle]);
  // A direct sound after it goes straight to the effects again.
  player.play('insert', 3000, 1, recipe);
  expect(player.lastMuffled).toBe(false);
  expect(of('gain').slice(10).map(gain => gain.feeds[0])).toEqual([effects, effects]);
  player.dispose();
  expect(muffle!.feeds).toEqual([]);
});

test('Son : le trajet dit si le son arrive assourdi : derrière un mur oui, dans la pièce non, ni à travers un mur qui laisse tout passer', () => {
  const room = complexeRoom();
  const up = storeyElevation(room.floorPlan!, 1);
  const hum = room.entities.find(entity => entity.id === 'zia-ventilation')!;
  const barriers = soundBarriers(room.entities);
  const closed = () => false;
  const inside = soundPath(hum, [0, up + 0.5, 1.5], barriers, closed);
  const behind = soundPath(hum, [3.5, up + 0.5, 1.5], barriers, closed);
  expect(inside.muffled).toBe(false);
  expect(inside.gain).toBe(spatialSoundGain(hum, [0, up + 0.5, 1.5], barriers, closed));
  expect(behind.muffled).toBe(true);
  expect(behind.gain).toBeGreaterThan(0);
  expect(behind.gain).toBe(spatialSoundGain(hum, [3.5, up + 0.5, 1.5], barriers, closed));
  // Walls that let everything through: as loud as in the open, and clear.
  const open = soundPath({ ...hum, soundTransmission: { wall: 1, openDoor: 1 } }, [3.5, up + 0.5, 1.5], barriers, closed);
  expect(open.muffled).toBe(false);
  expect(open.gain).toBeCloseTo(behind.gain / 0.2);
  // Walls that let nothing through, or a listener out of reach: silence, not a muffled sound.
  expect(soundPath({ ...hum, soundTransmission: { wall: 0, openDoor: 1 } }, [3.5, up + 0.5, 1.5], barriers, closed)).toEqual({ gain: 0, muffled: false });
  expect(soundPath(hum, [40, up + 0.5, 1.5], barriers, closed)).toEqual({ gain: 0, muffled: false });
});

test('Son : une rambarde et un garde-corps laissent passer le son ; d’un décor en plusieurs pièces, seules celles hautes comme un mur le retiennent', () => {
  const piece = (id: string, more: object) =>
    ({ id, label: id, position: [2, 1.5, 0], size: [0.2, 3, 4], color: '#ffffff', solid: true, structure: 'wall', ...more }) as never;
  const source = { id: 'source', label: 'Source', position: [0, 1, 0], size: [0.2, 0.2, 0.2], color: '#ffffff', solid: false } as never;
  const heard = (barriers: never[], listener: [number, number, number] = [4, 1, 0]) => soundPath(source, listener, soundBarriers(barriers), () => false);

  // A plain wall, for reference.
  expect(heard([piece('mur', {})])).toEqual({ gain: 0.2, muffled: true });
  // A railing is drawn as a wall, with its own form: not a barrier at all.
  const rail = piece('rambarde', { form: { shape: 'stair-rail', params: { l: 4, h: 2, r: 1, kind: 0 } } });
  expect(soundBarriers([rail])).toEqual([]);
  expect(heard([rail])).toEqual({ gain: 1, muffled: false });
  // A guard in two low panels (the lower 30 % of the box): the sound goes over.
  const guard = piece('garde-corps', { colliders: [{ min: [0, 0, 0], max: [1, 0.3, 0.5] }, { min: [0, 0, 0.5], max: [1, 0.3, 1] }] });
  expect(heard([guard], [4, 0, 0])).toEqual({ gain: expect.any(Number), muffled: false });
  // The walls of a stairwell with a gap between them (z from -0.4 to 0.4): through a wall muffled, through the gap clear.
  const well = piece('cage', { colliders: [{ min: [0, 0, 0], max: [1, 1, 0.4] }, { min: [0, 0, 0.6], max: [1, 1, 1] }] });
  expect(heard([well])).toEqual({ gain: 1, muffled: false });
  expect(heard([well], [4, 1, 2])).toEqual({ gain: 0.2, muffled: true });
  // A source inside the common box of the pieces is still hidden by the piece in the way.
  const inside = { ...(source as object), position: [2, 1, 0] } as never;
  expect(soundPath(inside, [2, 1, 3], soundBarriers([piece('cage', { size: [4, 3, 4], colliders: [{ min: [0, 0, 0.9], max: [1, 1, 1] }] })]), () => false))
    .toEqual({ gain: 0.2, muffled: true });
});
