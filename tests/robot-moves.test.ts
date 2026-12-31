import { describe, expect, it } from 'vitest';
import { GESTURE_LIMITS, gestureSchema } from '../src/content/animation/gesture';
import { personnagesRoom } from '../src/content/maps/personnages';
import { gestureDuration, gestureWidth, moodKeys, moodsOf, newGesture, ownMood, playGesture, removeGesture, robotMoves, setMood, widenGesture } from '../src/apps/character-editor/robot-moves';
import { standingPose, standingSeconds } from '../src/runtime/standing-moods';
import { ownMoods, standingOnly } from '../src/content/robot-moods';
import { roomSchema } from '../src/content/room-migrations';
import { gesturePose, poseChannel } from '../src/runtime/robot-gesture';
import { MOOD_DURATIONS, moodPose, RobotMood } from '../src/runtime/robot-mood';

const ok = (made: ReturnType<typeof ownMood>) => { if (typeof made === 'string') throw new Error(made); return made; };

describe('Mouvements propres à R-01 (docs/238 § 4)', () => {
  it('chaque réaction s’écrit en geste, fidèle à celle du jeu', () => {
    expect(new Set(robotMoves.map(({ id }) => id))).toEqual(new Set([...ownMoods, ...standingOnly]));
    for (const { id, label, standing } of robotMoves) {
      if (standing) continue;
      const gesture = gestureSchema.parse({ id: 'g', label, keys: moodKeys(id) }), seconds = MOOD_DURATIONS[id]!;
      expect(gestureDuration(gesture)).toBeCloseTo(seconds, 2);
      expect(gesture.keys.length, id).toBeGreaterThan(2);
      let gap = 0;
      for (let t = 0; t <= seconds; t += 0.02) gap = Math.max(gap, Math.abs(poseChannel(gesturePose(gesture, t), 'headPitch') - poseChannel(moodPose({ id, start: 0, side: 1 }, t), 'headPitch')));
      expect(gap, id).toBeLessThan(8);
    }
  });

  it('la version de l’auteur se joue à la place, avec sa durée et ses sons, puis R-01 redevient lui-même', () => {
    const made = ok(ownMood(personnagesRoom(), 'yes')), room = roomSchema.parse(made.room);
    expect(moodsOf(room, made.id)).toEqual([{ mood: 'yes', standing: false }]);
    const mood = new RobotMood({ idleDelay: null, reduced: false }), pose = { ...moodPose({ id: 'edge', start: 0, side: 1 }, 0), yaw: 1 };
    mood.own = id => (id === 'yes' ? { id: made.id, seconds: 2, pose: () => pose } : undefined);
    mood.react('yes', 0);
    const facts = (now: number) => ({ now, edge: false, airborne: false, height: 0, empty: false });
    mood.update(facts(1.5));
    expect(mood.current).toBe('yes');
    expect(mood.gesture?.play.id).toBe(made.id);
    expect(mood.pose(1.5).yaw).toBe(1);
    mood.update(facts(2.1));
    expect(mood.current).toBeUndefined();
    mood.react('no', 3);
    expect(mood.gesture).toBeUndefined();
  });

  it('debout (docs/245), chaque mouvement s’ouvre en étapes fidèles, corps, bras et jambes, et sa version reste à l’humanoïde', () => {
    for (const { id, label } of robotMoves) {
      const gesture = gestureSchema.parse({ id: 'g', label, keys: moodKeys(id, true) }), seconds = standingSeconds(id) ?? MOOD_DURATIONS[id]!;
      expect(gestureDuration(gesture)).toBeCloseTo(seconds, 2);
      // Room for the author's own steps.
      expect(gesture.keys.length, id).toBeLessThan(GESTURE_LIMITS.keys);
      for (const [channel, most] of [['headPitch', 8], ['rightRaise', 25], ['leftElbow', 25], ['knees', 10]] as const) {
        let gap = 0;
        for (let t = 0; t <= seconds; t += 0.02) gap = Math.max(gap, Math.abs(poseChannel(gesturePose(gesture, t), channel) - poseChannel(standingPose(moodPose({ id, start: 0, side: 1 }, t), id, t, 1, undefined, 'out'), channel)));
        expect(gap, `${id} ${channel}`).toBeLessThan(most);
      }
    }
    const all = ok(ownMood(personnagesRoom(), 'yes')), mine = ok(ownMood(all.room, 'yes', true)), room = roomSchema.parse(mine.room);
    expect(room.settings).toMatchObject({ robotMoods: { yes: all.id }, robotMoodsStanding: { yes: mine.id } });
    expect(room.animations!.gestures![1]!.keys).toEqual(room.animations!.gestures![0]!.keys);
    const gone = removeGesture(room, mine.id);
    expect('room' in gone && gone.room.settings?.robotMoodsStanding).toBeUndefined();
    expect('room' in gone && gone.room.settings?.robotMoods).toEqual({ yes: all.id });
  });

  it('un geste s’élargit dans ses limites, se joue par une réaction, et se retire avec ce qui l’appelle', () => {
    const room = personnagesRoom(), made = ok(newGesture(room, 'salut')), gesture = made.room.animations!.gestures![0]!;
    expect(gestureWidth(widenGesture(gesture, 2))).toBeCloseTo(1);
    expect(gestureWidth(widenGesture(gesture, 0.5))).toBeCloseTo(gestureWidth(gesture) / 2, 1);
    const played = playGesture(made.room, made.id)!;
    expect(roomSchema.parse(played.room).reactions!.at(-1)!.id).toBe(played.reaction);
    expect(removeGesture(played.room, made.id)).toHaveProperty('uses');
    const instead = setMood(made.room, 'victory', made.id), gone = removeGesture(instead, made.id);
    expect('room' in gone && gone.room.settings?.robotMoods).toBeUndefined();
    expect('room' in gone && roomSchema.parse(gone.room).animations?.gestures).toBeUndefined();
  });
});
