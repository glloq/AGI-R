import type { SoundFamily } from '../content/material-sounds';

/**
 * The relief of each floor (MATIERES-1, docs/237): a few metres of what a track or a crate meets,
 * grit, bars, joints, as samples along the ground. Read as fast as things move, it gives by itself
 * the right rhythm and a duller, slower contact at low speed; the filters after it ring as the floor does.
 */
export interface FloorGrain {
  /** The fine roughness (0 to 1), always there. */
  readonly rough: number;
  /** Grit met at random: how many per metre, how strong. */
  readonly grit: readonly [perMetre: number, gain: number];
  /** Bars, studs or joints: metres between them, how strong, how wide (m); none on an even floor. */
  readonly joint?: readonly [every: number, gain: number, wide: number];
}

export const FLOOR_GRAINS: Readonly<Record<SoundFamily, FloorGrain>> = {
  concrete: { rough: 0.28, grit: [90, 0.55] },
  metal: { rough: 0.13, grit: [34, 0.35], joint: [0.105, 0.45, 0.0009] },
  grate: { rough: 0.08, grit: [24, 0.35], joint: [0.07, 0.8, 0.0008] },
  tile: { rough: 0.16, grit: [30, 0.25], joint: [0.3, 0.95, 0.0012] },
  wood: { rough: 0.22, grit: [40, 0.35], joint: [0.14, 0.65, 0.0016] },
  carpet: { rough: 0.4, grit: [0, 0] },
  rubber: { rough: 0.3, grit: [40, 0.25] },
};

/** Length of the relief kept (m) before it comes round again, a whole number of every joint. */
export const GRAIN_METRES = 4.2;

/** The relief of a floor, `rate` samples a second when read at `speed` (m/s); it loops without a seam. */
export function floorGrain(floor: SoundFamily, rate: number, speed: number): Float32Array {
  const { rough, grit, joint } = FLOOR_GRAINS[floor];
  const perMetre = rate / speed;
  const count = Math.round(GRAIN_METRES * perMetre);
  const samples = new Float32Array(count);
  let seed = 20261229;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  // Roughness is uneven: patches of about 20 cm more or less marked.
  const patches = Array.from({ length: Math.round(GRAIN_METRES / 0.2) }, () => 0.6 + 0.8 * random());
  for (let i = 0; i < count; i++) {
    const at = i / count * patches.length, k = Math.floor(at), mix = at - k;
    const patch = patches[k]! * (1 - mix) + patches[(k + 1) % patches.length]! * mix;
    samples[i] = (random() * 2 - 1) * rough * patch;
  }
  /** A bump `wide` metres long that rises at once and dies away. */
  const bump = (metres: number, gain: number, wide: number) => {
    const from = Math.round(metres * perMetre), length = Math.max(2, Math.round(wide * perMetre * 4));
    for (let i = 0; i < length; i++) {
      const at = ((from + i) % count + count) % count;
      samples[at] = samples[at]! + gain * Math.exp(-4 * i / length) * (i === 0 ? 0.5 : 1);
    }
  };
  for (let k = 0; k < Math.round(grit[0] * GRAIN_METRES); k++) {
    // Many small grains, few big ones; either way up.
    bump(random() * GRAIN_METRES, grit[1] * (0.15 + 0.85 * random() ** 3) * (random() < 0.5 ? -1 : 1), 0.0006 + 0.0012 * random());
  }
  if (joint) for (let k = 0; k < Math.round(GRAIN_METRES / joint[0]); k++) {
    const at = (k + (random() - 0.5) * 0.08) * joint[0], gain = joint[1] * (0.65 + 0.35 * random());
    // Down into the joint, then up against its far edge.
    bump(at, -gain * 0.5, joint[2]);
    bump(at + joint[2] * 3, gain, joint[2]);
  }
  return samples;
}
