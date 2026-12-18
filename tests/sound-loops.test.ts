import { afterEach, expect, it, vi } from 'vitest';
import { SoundPlayer } from '../src/audio/sound-player';
import { LOOP_RECIPES } from '../src/audio/loops';
import { MAX_LOOP_VOICES, SOUND_LOOPS } from '../src/content/sound-loops';
import { complexeRoom } from '../src/content/maps/complexe';
import { gameLevel } from '../src/content/game-export';
import { soundBarriers, soundPath } from '../src/audio/occlusion';

class Param {
  value = 0;
  target: number | undefined;
  setTargetAtTime(value: number) { this.target = value; }
  setValueAtTime() {}
}
class Node {
  onended: (() => void) | null = null;
  type = '';
  loop = false;
  buffer: unknown;
  frequency = new Param();
  Q = new Param();
  gain = new Param();
  started = 0;
  stopped = 0;
  disconnected = 0;
  connect(node: Node | Param) { return node; }
  disconnect() { this.disconnected++; }
  start() { this.started++; }
  stop() { this.stopped++; }
}
function audio() {
  const sources: Node[] = [];
  const oscillators: Node[] = [];
  vi.stubGlobal('AudioContext', class {
    currentTime = 0;
    sampleRate = 8000;
    state = 'running';
    destination = new Node();
    createGain = () => new Node();
    createBiquadFilter = () => new Node();
    createBufferSource = () => { const node = new Node(); sources.push(node); return node; };
    createBuffer = (_c: number, frames: number) => ({ duration: frames / 8000, getChannelData: () => new Float32Array(frames) });
    createOscillator = () => { const node = new Node(); oscillators.push(node); return node; };
    close = async () => {};
  });
  return { sources, oscillators };
}
afterEach(() => vi.unstubAllGlobals());

it('sons continus (SO-U6) : une voix par objet entendu, les plus forts seulement, relâchée quand on s’éloigne', () => {
  const { sources, oscillators } = audio();
  const player = new SoundPlayer(() => true);
  const level = (id: string, gain: number) => ({ id, kind: 'eau' as const, gain, muffled: false });
  player.loops([level('a', 0.9), level('b', 0.2), level('c', 0.5), level('d', 0.4), level('e', 0.3), level('f', 0)]);
  expect(Object.keys(player.loopGains).sort()).toEqual(['a', 'c', 'd', 'e']);
  expect(sources).toHaveLength(MAX_LOOP_VOICES);
  // The same loops a moment later: no voice is built again.
  player.loops([level('a', 0.8), level('c', 0.5), level('d', 0.4), level('e', 0.3)]);
  expect(sources).toHaveLength(MAX_LOOP_VOICES);
  // Out of reach: its voice fades out and stops.
  player.loops([level('a', 0.8)]);
  expect(sources.filter(source => source.stopped)).toHaveLength(3);
  expect(Object.keys(player.loopGains)).toEqual(['a']);
  player.stop();
  expect(sources.every(source => source.stopped)).toBe(true);
  expect(oscillators.every(oscillator => oscillator.stopped)).toBe(true);
});

it('sons continus : coupés avec le son du jeu, une machine a son ronflement grave', () => {
  const { sources, oscillators } = audio();
  let enabled = false;
  const player = new SoundPlayer(() => enabled);
  player.loops([{ id: 'm', kind: 'machine', gain: 1, muffled: false }]);
  expect(sources).toHaveLength(0);
  enabled = true;
  player.loops([{ id: 'm', kind: 'machine', gain: 1, muffled: false }]);
  // The noise, its slow drift (SONS-1, note 63), the swell (± 15 % per voice) and the hum.
  expect(sources).toHaveLength(1);
  const [drift, swell, hum] = oscillators.map(oscillator => oscillator.frequency.value).sort((a, b) => a - b);
  expect(drift).toBeGreaterThanOrEqual(0.03);
  expect(drift).toBeLessThanOrEqual(0.08);
  expect(Math.abs(swell! / LOOP_RECIPES.machine.swell - 1)).toBeLessThanOrEqual(0.15);
  expect(hum).toBe(LOOP_RECIPES.machine.hum);
  for (const kind of SOUND_LOOPS) expect(LOOP_RECIPES[kind].gain).toBeLessThanOrEqual(0.3);
});

it('Complexe : la ventilation de l’étage souffle en continu, gardée à l’export, entendue à l’étage et assourdie dessous', () => {
  const room = complexeRoom();
  const hum = gameLevel(room).room.entities.find(entity => entity.id === 'zia-ventilation')!;
  expect(hum.soundLoop).toEqual({ kind: 'ventilation', gain: 0.8 });
  const barriers = soundBarriers(room.entities);
  const near = soundPath(hum, [hum.position[0] - 2, hum.position[1] - 1.5, hum.position[2]], barriers, () => false);
  expect(near.gain).toBeGreaterThan(0.3);
  expect(near.muffled).toBe(false);
});
