// « Réagir » étendu (schéma v50, docs/36 § 12.8) : dix humeurs de plus, dans une animation comme
// dans une réaction ; migration v49 → v50 à l'identique.
import { describe, expect, test } from 'vitest';
import { animationMoods } from '../src/content/animation/schema';
import { robotMoodWords } from '../src/content/reaction-words';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { MOODS } from '../src/apps/animation-editor/robot-actions';
import { MOOD_DURATIONS, RobotMood } from '../src/runtime/robot-mood';
import { animatedRoom, toggle } from './animation-helpers';

const clip = (mood: string) => ({ id: 'c', label: 'C', duration: 2, tracks: [{ id: 'r', type: 'robot', actions: [{ t: 0.2, do: 'react', mood }] }] });
const reaction = (mood: string) => ({
  ...animatedRoom({ entities: [toggle('s')] }),
  reactions: [{ id: 'r', label: 'R', when: [{ on: 'turns-on', entity: 's' }], do: [{ do: 'robot', action: { do: 'react', mood } }] }],
});

describe('« Réagir » : humeurs de R-01 au choix de l’auteur (v50)', () => {
  test('v49 → v50 à l’identique', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(46);
    const base = roomSchema.parse(animatedRoom({ entities: [toggle('s')] }));
    expect(roomSchema.parse(migrateRoom({ ...base, schemaVersion: 49 }))).toEqual(base);
  });

  test('chaque humeur est acceptée dans une animation et dans une réaction ; une humeur inconnue est refusée', () => {
    expect(animationMoods).toHaveLength(16);
    for (const mood of animationMoods) {
      expect(roomSchema.safeParse(animatedRoom({ animations: { clips: [clip(mood)] } })).success, mood).toBe(true);
      expect(roomSchema.safeParse(reaction(mood)).success, mood).toBe(true);
    }
    expect(roomSchema.safeParse(animatedRoom({ animations: { clips: [clip('dance')] } })).success).toBe(false);
    expect(roomSchema.safeParse(reaction('strain')).success).toBe(false);
  });

  test('chaque humeur a ses mots dans Animer et Automatiser, une durée, et se joue', () => {
    for (const mood of animationMoods) {
      expect(MOODS[mood], mood).toMatch(/^\p{Lu}/u);
      expect(robotMoodWords[mood], mood).toMatch(/^\p{Ll}/u);
      expect(MOOD_DURATIONS[mood], mood).toBeGreaterThan(0);
      const robot = new RobotMood({ idleDelay: null, reduced: false });
      robot.react(mood, 10);
      expect(robot.current, mood).toBe(mood);
    }
    expect(new Set(Object.values(MOODS)).size).toBe(animationMoods.length);
  });
});
