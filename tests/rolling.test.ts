import { afterEach, describe, expect, it, vi } from 'vitest';
import { surfaceFamily } from '../src/content/material-sounds';
import { MATTERS } from '../src/audio/matter';
import { FLOOR_RING, ROLL_FULL_SPEED, ROLL_RECIPES, rollLevel } from '../src/audio/rolling';
import { SoundPlayer } from '../src/audio/sound-player';
import { FLOOR_PRESETS, ROLL_SOUNDS } from '../src/content/surface-presets';

/** A Web Audio stand-in that records the last value each parameter was sent to. */
class Param {
  value = 0;
  setValueAtTime(value: number) { this.value = value; }
  setTargetAtTime(value: number) { this.value = value; }
  linearRampToValueAtTime(value: number) { this.value = value; }
  exponentialRampToValueAtTime(value: number) { this.value = value; }
}
class Node {
  type = '';
  loop = false;
  buffer: unknown;
  onended: (() => void) | null = null;
  gain = new Param();
  frequency = new Param();
  Q = new Param();
  playbackRate = new Param();
  connect(node: Node | Param) { return node; }
  disconnect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}

function audio() {
  const made: Node[] = [];
  const make = () => {
    const node = new Node();
    made.push(node);
    return node;
  };
  vi.stubGlobal('AudioContext', class {
    currentTime = 0;
    sampleRate = 8000;
    state = 'running';
    destination = new Node();
    createGain = make;
    createBiquadFilter = make;
    createBufferSource = make;
    createOscillator = make;
    createBuffer = (_channels: number, frames: number) => ({ duration: frames / 8000, getChannelData: () => new Float32Array(frames) });
    close = async () => {};
  });
  return made;
}

afterEach(() => vi.unstubAllGlobals());

describe('roulement de R-01 selon le sol (MS-4)', () => {
  it('chaque sol de la liste a son bruit ; un autre matériau prend celui de son preset le plus proche', () => {
    for (const preset of FLOOR_PRESETS) expect(surfaceFamily(preset.material)).toBe(preset.roll);
    expect(Object.keys(ROLL_RECIPES).sort()).toEqual(Object.keys(ROLL_SOUNDS).sort());
    expect(surfaceFamily('linoleum')).toBe('rubber');
    expect(surfaceFamily('brushed-metal')).toBe('metal');
    expect(surfaceFamily(undefined)).toBe('concrete');
    // An imported picture keeps its look; the tracks hear concrete under it.
    expect(surfaceFamily('tex-1234')).toBe('concrete');
  });

  it('silencieux à l’arrêt, plus fort et plus aigu avec la vitesse, les joints au rythme du robot', () => {
    expect(rollLevel('tile', 0).gain).toBe(0);
    expect(rollLevel('tile', 0.02).gain).toBe(0);
    const slow = rollLevel('tile', 0.3);
    const fast = rollLevel('tile', ROLL_FULL_SPEED);
    expect(fast.gain).toBeCloseTo(ROLL_RECIPES.tile.gain);
    expect(slow.gain).toBeLessThan(fast.gain);
    expect(slow.cutoff).toBeLessThan(fast.cutoff);
    // The relief of the floor is read as fast as the robot goes.
    expect(fast.rate).toBeCloseTo(1);
    expect(slow.rate).toBeCloseTo(0.3 / ROLL_FULL_SPEED);
    // Backwards sounds the same.
    expect(rollLevel('grate', -0.8)).toEqual(rollLevel('grate', 0.8));
  });

  it('une seule voix, créée au premier mouvement, qui suit le sol et se tait ; libérée à l’arrêt du lecteur', () => {
    const made = audio();
    const player = new SoundPlayer(() => true);
    player.roll('concrete', 0);
    expect(made).toHaveLength(0);
    player.roll('grate', 1);
    const count = made.length;
    // The master gain of the player and the volume of R-01, then the six nodes of the voice.
    expect(count).toBe(8);
    const sources = () => made.filter(node => node.start.mock.calls.length > 0);
    expect(sources()).toHaveLength(1);
    expect(player.rollingKind).toBe('grate');
    const rings = made.filter(node => node.type === 'peaking');
    expect(rings.map(node => node.frequency.value)).toEqual(MATTERS.grate.ring.slice(0, 3).map(([hz]) => hz * FLOOR_RING));
    player.roll('wood', 1);
    player.roll('wood', 0.5);
    // Another floor: only the source of its relief is new, the other one is given back.
    expect(made).toHaveLength(count + 1);
    expect(sources()[0]!.stop).toHaveBeenCalled();
    expect(rings[0]!.frequency.value).toBe(MATTERS.wood.ring[0]![0] * FLOOR_RING);
    expect(player.rollingKind).toBe('wood');
    player.roll(undefined, 1);
    expect(player.rollingKind).toBeUndefined();
    expect(player.rollingGain).toBe(0);
    player.stop();
    // Both volumes stay for the next sounds, every node of the voice is released.
    expect(made.filter(node => node.disconnect.mock.calls.length > 0)).toHaveLength(7);
    player.dispose();
  });

  it('sans le son du jeu, rien n’est créé', () => {
    const made = audio();
    const player = new SoundPlayer(() => false);
    player.roll('metal', 1);
    expect(made).toHaveLength(0);
    expect(player.rollingKind).toBeUndefined();
  });
});
