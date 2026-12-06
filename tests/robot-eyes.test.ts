// Les yeux de R-01 (schéma v47, docs/36 § 12.9) : une clé de geste peut les fermer ; les humeurs
// d'endormissement, de panne, de batterie faible les ferment aussi ; le modèle les écrase.
import { describe, expect, test } from 'vitest';
import { gestureChannels, gestureSchema, mirrorGesture } from '../src/content/animation/gesture';
import { migrateRoom, roomSchema, ROOM_SCHEMA_VERSION } from '../src/content/room';
import { LowPolyRobot } from '../src/rendering/robot-lowpoly';
import { gesturePose, poseChannel } from '../src/runtime/robot-gesture';
import { mix, moodPose, NEUTRAL_MOOD, RobotMood, type MoodFacts } from '../src/runtime/robot-mood';
import { animatedRoom, toggle } from './animation-helpers';

const ground = (now: number, extra: Partial<MoodFacts> = {}): MoodFacts => ({ now, edge: false, airborne: false, height: 0, empty: false, ...extra });

describe('yeux de R-01 (v47)', () => {
  test('canal « Yeux : fermer » de 0 à 100 % ; v46 → v47 à l’identique ; une clé hors bornes est refusée', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(47);
    const eyes = gestureChannels.find(channel => channel.id === 'eyes')!;
    expect([eyes.unit, eyes.min, eyes.max, eyes.group]).toEqual(['%', 0, 100, 'head']);
    const wink = { id: 'clin', label: 'Clin d’œil', keys: [{ t: 0 }, { t: 0.2, eyes: 100 }, { t: 0.4 }] };
    expect(gestureSchema.safeParse(wink).success).toBe(true);
    expect(gestureSchema.safeParse({ ...wink, keys: [{ t: 0, eyes: 120 }] }).success).toBe(false);
    expect(gestureSchema.safeParse({ ...wink, keys: [{ t: 0, eyes: -10 }] }).success).toBe(false);
    const base = roomSchema.parse(animatedRoom({ entities: [toggle('s')], animations: { clips: [], gestures: [wink] } }));
    expect(roomSchema.parse(migrateRoom({ ...base, schemaVersion: 46 }))).toEqual(base);
    // A mirrored gesture keeps its eyes.
    expect(mirrorGesture(wink).keys[1]!.eyes).toBe(100);
  });

  test('pose d’un geste : les yeux se ferment entre les clés, en pour cent dans l’atelier', () => {
    const wink = { keys: [{ t: 0 }, { t: 0.2, eyes: 100 }, { t: 0.4 }] };
    expect(gesturePose(wink, 0).eyes).toBe(0);
    expect(gesturePose(wink, 0.2).eyes).toBe(1);
    expect(gesturePose(wink, 0.1).eyes).toBeCloseTo(0.5, 6);
    expect(poseChannel(gesturePose(wink, 0.2), 'eyes')).toBe(100);
    expect(mix(NEUTRAL_MOOD, { ...NEUTRAL_MOOD, eyes: 1 }, 0.25).eyes).toBeCloseTo(0.25, 6);
  });

  test('humeurs : endormi et en panne, yeux fermés ; somnolent, à moitié ; un clin pendant un coup d’œil ; batterie faible, mi-clos', () => {
    const at = (id: Parameters<typeof moodPose>[0]['id'], seconds: number) => moodPose({ id, start: 0, side: 1 }, seconds).eyes;
    expect(at('sleep', 0)).toBe(1);
    expect(at('off', 0)).toBe(1);
    expect(at('drowsy', 0)).toBeCloseTo(0.6, 6);
    expect(at('glance', 1)).toBeGreaterThan(0.9);
    expect(at('glance', 0.2)).toBe(0);
    expect(at('yes', 0.25)).toBe(0);
    // Doze: the lids fall with the nod.
    expect(Math.max(...[0.5, 1, 1.5].map(s => at('doze', s)))).toBeGreaterThan(0.5);
    const low = new RobotMood({ idleDelay: null, reduced: false });
    low.update(ground(1, { low: true }));
    expect(low.pose(2).eyes).toBeGreaterThan(0.3);
    const fine = new RobotMood({ idleDelay: null, reduced: false });
    fine.update(ground(1));
    expect(fine.pose(2).eyes).toBe(0);
  });

  test('le modèle : les deux lentilles écrasées autour de leur milieu, un trait reste', () => {
    const robot = new LowPolyRobot();
    const eyes = (robot as unknown as { eyes: { scale: { y: number }; position: { y: number } } }).eyes;
    expect(eyes.scale.y).toBe(1);
    robot.closeEyes(1);
    expect(eyes.scale.y).toBeCloseTo(0.15, 6);
    // The lenses' middle (3 mm up) stays where it was.
    expect(0.003 * eyes.scale.y + eyes.position.y).toBeCloseTo(0.003, 9);
    robot.closeEyes(0);
    expect(eyes.scale.y).toBe(1);
    expect(eyes.position.y).toBe(0);
    robot.closeEyes(5);
    expect(eyes.scale.y).toBeCloseTo(0.15, 6);
  });
});
