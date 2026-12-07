import { describe, expect, it } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { buildTemplate } from '../src/content/room-templates';
import { moodPose, NEUTRAL_MOOD, RobotMood } from '../src/runtime/robot-mood';
import { World } from '../src/runtime/world';

/** A dim 8 × 8 m room, a bulb (range 2.5 m) over its south end; the robot at `spawn`. */
function room(spawn: [number, number, number], lighting: object = { ambient: 0.3, sun: false }, lights = true): Room {
  const shell = buildTemplate('empty', { width: 8, depth: 8, height: 2.5 });
  return roomSchema.parse({
    ...shell, spawn, lighting,
    entities: [
      // The template's own ceiling light is left out: only the bulb lights the room.
      ...shell.entities.filter(entity => entity.mechanism?.type !== 'light'),
      ...(lights ? [{ id: 'bulb', label: 'Ampoule', position: [0, 2, 3], size: [0.2, 0.2, 0.2], color: '#ffffff', solid: false, mechanism: { type: 'light', kind: 'point', range: 2.5 } }] : []),
    ],
  });
}

describe('T10 : entrée dans le noir (World.inDark, lecture seule)', () => {
  it('sous la lampe : éclairé ; loin d’elle : dans le noir ; la lampe du robot l’éclaire', () => {
    expect(new World(room([0, 0, 3])).inDark()).toBe(false);
    const far = new World(room([0, 0, -3]));
    expect(far.inDark()).toBe(true);
    far.apply({ type: 'lamp' });
    expect(far.body.lamp).toBe(true);
    expect(far.inDark()).toBe(false);
  });

  it('jamais dans le noir dans une salle claire, avec soleil ou sans lumière', () => {
    expect(new World(room([0, 0, -3], {})).inDark()).toBe(false);
    expect(new World(room([0, 0, -3], { ambient: 1.2, sun: false })).inDark()).toBe(false);
    expect(new World(room([0, 0, -3], { ambient: 0.3, sun: true })).inDark()).toBe(false);
    expect(new World(room([0, 0, -3], { ambient: 0.3, sun: false }, false)).inDark()).toBe(false);
  });

  it('la lumière éteinte : le robot sous elle est dans le noir', () => {
    const world = new World(room([0, 0, 3]));
    world.apply({ type: 'lamp' });
    world.apply({ type: 'lamp' });
    expect(world.inDark()).toBe(false);
    const dark = roomSchema.parse({ ...room([0, 0, 3]), entities: room([0, 0, 3]).entities.map(entity =>
      entity.id === 'bulb' ? { ...entity, mechanism: { ...entity.mechanism!, on: false } } : entity) });
    expect(new World(dark).inDark()).toBe(true);
  });

  it('humeur « dark » : cou rentré, la tête balaie d’un côté puis de l’autre, puis retour au repos', () => {
    const dark = (seconds: number) => moodPose({ id: 'dark', start: 0, side: 1 }, seconds);
    expect(dark(0.3).neck).toBeLessThan(-0.02);
    expect(Math.max(...[0.2, 0.25, 0.3].map(at => dark(at).yaw))).toBeGreaterThan(0.15);
    expect(Math.min(...[0.7, 0.75, 0.8].map(at => dark(at).yaw))).toBeLessThan(-0.1);
    const end = dark(1.2);
    for (const key of ['lift', 'neck', 'yaw', 'headPitch'] as const) expect(Math.abs(end[key] - NEUTRAL_MOOD[key])).toBeLessThan(1e-6);
    const mood = new RobotMood({ idleDelay: null, reduced: false });
    mood.react('dark', 10);
    expect(mood.current).toBe('dark');
    mood.react('victory', 10.2);
    expect(mood.current).toBe('victory');
    const reduced = new RobotMood({ idleDelay: null, reduced: true });
    reduced.react('dark', 10);
    expect(reduced.current).toBeUndefined();
  });
});
