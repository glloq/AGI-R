import { describe, expect, it, test } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { CHASSIS, sampleTracks, Spring, suspensionPose, TRACKS } from '../src/runtime/suspension';
import { groundAt, rampTop, STEP_HEIGHT } from '../src/runtime/terrain';
import { World } from '../src/runtime/world';

/** A ramp 2 m long rising 0.5 m towards `slope`, centred on the origin. */
const ramp = (slope: '+x' | '-z', size: Entity['size']): Entity =>
  ({ id: 'ramp', label: 'Rampe', position: [0, size[1] / 2, 0], size, color: '#888888', solid: false, shape: 'ramp', slope }) as Entity;

function world(...extra: Entity[]) {
  const shell = createClosedRoom('slopes', 'Pentes', { width: 8, depth: 8, height: 3 });
  return new World(roomSchema.parse({ ...shell, spawn: [0, 0, 3], entities: [...shell.entities, ...extra] }));
}
const pose = (w: World, position: [number, number, number], heading: number, airborne = false) => {
  w.player.splice(0, 3, ...position);
  return suspensionPose(sampleTracks(w.bodies, entity => w.position(entity), w.player as [number, number, number], heading), position[1], airborne);
};

describe('chenilles suspendues', () => {
  it('sol plat : chenilles et châssis à plat, à hauteur des pieds', () => {
    const flat = pose(world(), [0, 0, 0], 0.7);
    expect(flat.left).toEqual({ lift: 0, pitch: 0 });
    expect(flat.right).toEqual({ lift: 0, pitch: 0 });
    expect(flat.chassis.lift).toBeCloseTo(0, 9);
    expect(flat.chassis.roll).toBeCloseTo(0, 9);
    expect(flat.chassis.pitch).toBeCloseTo(0, 9);
  });

  it('dévers : la chenille côté bas descend, le châssis reste presque droit', () => {
    // A ramp rising towards +x crossed facing −z: the right track (+x) is uphill.
    const w = world(ramp('+x', [2, 0.5, 2]));
    const side = pose(w, [0, 0.25 + 0.05, 0], 0);
    expect(side.right.lift).toBeGreaterThan(side.left.lift + 0.06);
    const groundRoll = Math.atan2(side.right.lift - side.left.lift, TRACKS.span);
    expect(side.chassis.roll).toBeGreaterThan(0);
    expect(side.chassis.roll).toBeLessThanOrEqual(Math.min(CHASSIS.maxRoll, groundRoll * CHASSIS.rollShare) + 1e-9);
    // The tracks stay flat along their length on a cross slope.
    expect(Math.abs(side.left.pitch)).toBeLessThan(0.01);
  });

  it('montée et descente : les chenilles suivent la pente, le châssis en prend une part', () => {
    // Rising towards −z (forward at heading 0): front contacts higher than rear.
    const w = world(ramp('-z', [2, 0.5, 2]));
    const up = pose(w, [0, 0.25 + 0.05, 0], 0);
    const slope = Math.atan2(0.5, 2);
    expect(up.left.pitch).toBeCloseTo(slope, 2);
    expect(up.right.pitch).toBeCloseTo(slope, 2);
    expect(up.chassis.pitch).toBeCloseTo(Math.min(CHASSIS.maxPitch, slope * CHASSIS.pitchShare), 2);
    // Facing back down the ramp: the same angles, nose down.
    const down = pose(w, [0, 0.25 + 0.05, 0], Math.PI);
    expect(down.left.pitch).toBeCloseTo(-slope, 2);
    expect(down.chassis.pitch).toBeLessThan(0);
  });

  it('en l’air : les chenilles pendent de toute la course, le châssis garde sa hauteur', () => {
    const jump = pose(world(), [0, 0.08, 0], 0, true);
    expect(jump.left.lift).toBeCloseTo(-TRACKS.travel, 9);
    expect(jump.right.lift).toBeCloseTo(-TRACKS.travel, 9);
    expect(jump.chassis.lift).toBe(0);
  });

  it('le ressort amorti rejoint sa cible avec un léger rebond, à 20 comme à 30 images par seconde', () => {
    for (const fps of [20, 30]) {
      const spring = new Spring(0, 14, 0.55);
      let peak = 0;
      for (let frame = 0; frame < fps; frame++) peak = Math.max(peak, spring.update(-0.04, 1 / fps) * -1);
      expect(peak).toBeGreaterThan(0.04);
      expect(peak).toBeLessThan(0.055);
      expect(spring.value).toBeCloseTo(-0.04, 3);
    }
  });
});

test('sol sous les chenilles : un seul parcours de la salle donne les hauteurs de cinq parcours complets', () => {
  // The reference: the slope test and the four contacts, each over every body (as before).
  const reference = (entities: readonly Entity[], [x, y, z]: readonly [number, number, number], heading: number) => {
    const locate = (entity: Entity) => entity.position;
    const forward = [-Math.sin(heading), -Math.cos(heading)] as const;
    const right = [Math.cos(heading), -Math.sin(heading)] as const;
    const reach = rampTop(entities, locate, x, z, TRACKS.span / 2 + 0.05) > -Infinity ? TRACKS.slopeReach : TRACKS.travel;
    const at = (side: number, along: number) => Math.min(y + STEP_HEIGHT, Math.max(y - reach, groundAt(entities, locate,
      x + right[0] * side * TRACKS.span / 2 + forward[0] * along * TRACKS.length / 2, z + right[1] * side * TRACKS.span / 2 + forward[1] * along * TRACKS.length / 2, 0.02, y)));
    return { left: { front: at(-1, 1), rear: at(-1, -1) }, right: { front: at(1, 1), rear: at(1, -1) } };
  };
  // A seeded clutter of low slabs, steps, ramps and stairs around the origin, and poses among them.
  let seed = 12345;
  const random = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const entities = Array.from({ length: 160 }, (_, index): Entity => {
    const kind = index % 5;
    const size: [number, number, number] = [0.1 + random() * 0.9, 0.02 + random() * 0.3, 0.1 + random() * 0.9];
    const position: [number, number, number] = [(random() - 0.5) * 6, size[1] / 2 + (kind === 4 ? random() * 0.1 : 0), (random() - 0.5) * 6];
    const base = { id: `c${index}`, label: 'corps', position, size, color: '#888888' };
    if (kind === 2) return { ...base, solid: false, shape: 'ramp', slope: (['+x', '-x', '+z', '-z'] as const)[index % 4]! } as Entity;
    if (kind === 3) return { ...base, solid: false, shape: 'stairs', slope: (['+x', '-x', '+z', '-z'] as const)[index % 4]! } as Entity;
    return { ...base, solid: true } as Entity;
  });
  let uneven = 0;
  for (let pose = 0; pose < 600; pose++) {
    const position = [(random() - 0.5) * 6.4, random() * 0.3, (random() - 0.5) * 6.4] as const;
    const heading = random() * Math.PI * 2;
    const samples = sampleTracks(entities, entity => entity.position, position, heading);
    expect(samples).toEqual(reference(entities, position, heading));
    if (samples.left.front !== samples.right.rear) uneven++;
  }
  // The clutter does put the tracks at different heights: the comparison is not of flat ground.
  expect(uneven).toBeGreaterThan(100);
});
