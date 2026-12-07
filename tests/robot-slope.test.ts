import { describe, expect, it } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { buildTemplate } from '../src/content/room-templates';
import { inclineOf, RobotMood, STEEP_SLOPE, type MoodFacts } from '../src/runtime/robot-mood';
import { World } from '../src/runtime/world';

/** A ramp 1 m long rising `rise` towards `slope`, the robot in its middle (heading 0: facing -Z). */
function room(rise: number, slope: '-z' | '+z' | '+x'): Room {
  const shell = buildTemplate('empty', { width: 6, depth: 6, height: 2.5 });
  return roomSchema.parse({
    ...shell, spawn: [0, rise / 2, 0],
    entities: [...shell.entities,
      { id: 'ramp', label: 'Rampe', position: [0, rise / 2, 0], size: [1, rise, 1], color: '#8a9aa3', solid: false, shape: 'ramp', slope }],
  });
}

const ground = (now: number, extra: Partial<MoodFacts> = {}): MoodFacts => ({ now, edge: false, airborne: false, height: 0, empty: false, ...extra });

describe('T8 : pente forte (World.groundPitch, lecture seule)', () => {
  it('angle du sol sous le robot dans son sens de marche : positif en montée, négatif en descente, nul à plat', () => {
    expect(new World(room(0.3, '-z')).groundPitch()).toBeCloseTo(Math.atan(0.3), 3);
    expect(new World(room(0.3, '+z')).groundPitch()).toBeCloseTo(-Math.atan(0.3), 3);
    // Across the slope: no pitch.
    expect(new World(room(0.3, '+x')).groundPitch()).toBeCloseTo(0, 6);
    const flat = buildTemplate('empty', { width: 6, depth: 6, height: 2.5 });
    expect(new World(roomSchema.parse(flat)).groundPitch()).toBe(0);
  });

  it('seule une pente forte compte (plus de 19 cm par mètre)', () => {
    expect(inclineOf(Math.atan(0.15))).toBe(0);
    expect(inclineOf(Math.atan(0.25))).toBe(1);
    expect(inclineOf(-Math.atan(0.25))).toBe(-1);
    expect(STEEP_SLOPE).toBeLessThan(Math.atan(0.3));
  });

  it('tête basse en montée, levée en descente, ajouté à l’humeur jouée ; fondu ; rien en animations réduites', () => {
    const mood = new RobotMood({ idleDelay: null, reduced: false });
    mood.update(ground(1, { incline: 1 }));
    expect(mood.pose(2).headPitch).toBeLessThan(-0.1);
    expect(mood.signature(2)).toContain('slope1');
    // Blended in: halfway through the blend, not there yet.
    const blended = new RobotMood({ idleDelay: null, reduced: false });
    blended.update(ground(1, { incline: -1 }));
    expect(blended.pose(1.05).headPitch).toBeGreaterThan(0);
    expect(blended.pose(1.05).headPitch).toBeLessThan(blended.pose(2).headPitch);
    expect(blended.pose(2).headPitch).toBeGreaterThan(0.1);
    // Added to a reaction.
    mood.react('yes', 3);
    const nod = mood.pose(3.25).headPitch;
    const plain = new RobotMood({ idleDelay: null, reduced: false });
    plain.react('yes', 3);
    expect(nod).toBeLessThan(plain.pose(3.25).headPitch - 0.1);
    // In the air or with reduced animations: nothing.
    mood.update(ground(5, { incline: 1, airborne: true }));
    expect(mood.signature(6)).not.toContain('slope');
    const reduced = new RobotMood({ idleDelay: null, reduced: true });
    reduced.update(ground(1, { incline: 1 }));
    expect(reduced.pose(2).headPitch).toBe(0);
  });
});
