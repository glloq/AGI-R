import { describe, expect, it } from 'vitest';
import { GESTURE_LIMITS, gestureSchema } from '../src/content/animation/gesture';
import { personnagesRoom } from '../src/content/maps/personnages';
import { gestureDuration, gestureWidth, moodKeys, moodsOf, newGesture, ownMood, playGesture, removeGesture, robotMoves, setMood, setSide, sided, widenGesture } from '../src/apps/character-editor/robot-moves';
import { standingPose, standingSeconds } from '../src/runtime/standing-moods';
import { moodSide, ownMoods, standingOnly } from '../src/content/robot-moods';
import { roomSchema } from '../src/content/room-migrations';
import { gesturePose, poseChannel } from '../src/runtime/robot-gesture';
import { mirrorGesture } from '../src/content/animation/gesture-edit';
import { MOOD_DURATIONS, mirrored, moodPose, RobotMood } from '../src/runtime/robot-mood';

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

  it('le côté se règle là où il se voit, par forme, et la version de l’auteur part du côté réglé', () => {
    const room = personnagesRoom(), tank = robotMoves.filter(({ id, standing }) => !standing && sided(room, id, false)).map(({ id }) => id);
    expect(tank).toEqual(expect.arrayContaining(['glance', 'look-player', 'tap', 'curious', 'boot']));
    for (const id of ['yes', 'answer', 'sigh', 'proud', 'surprise'] as const) expect(tank).not.toContain(id);
    expect([sided(room, 'answer', true), sided(room, 'scratch', true), sided(room, 'squats', true), sided(room, 'yes', true)]).toEqual([true, true, false, false]);
    const side = (of: typeof room, standing = false) => moodSide(of.settings, 'glance', standing);
    expect([side(room), side(room, true)]).toEqual(['random', 'random']);
    // Common to all its shapes, the humanoid's own first; back to what it was, nothing is written.
    const common = roomSchema.parse(setSide(room, 'glance', 'mirror')), apart = setSide(common, 'glance', 'random', true);
    expect([side(common), side(common, true), side(apart), side(apart, true)]).toEqual(['mirror', 'mirror', 'mirror', 'random']);
    expect(setSide(common, 'glance', 'random').settings?.robotMoodSides).toBeUndefined();
    // Modified: the steps are those seen, played as written until told otherwise.
    const made = ok(ownMood(common, 'glance')), keys = made.room.animations!.gestures![0]!.keys;
    expect(side(made.room)).toBe('same');
    expect(mirrorGesture({ id: 'g', label: 'g', keys }).keys).toEqual(moodKeys('glance'));
    const varied = setSide(made.room, 'glance', 'random');
    expect([side(varied), side(ok(ownMood(varied, 'glance', true)).room, true)]).toEqual(['random', 'random']);
    const back = removeGesture(varied, made.id);
    expect('room' in back && back.room.settings?.robotMoodSides).toBeUndefined();
  });

  it('en jeu, le côté réglé est tenu, celui de l’auteur aussi ; sans réglage, l’un ou l’autre', () => {
    const turns = (sideOf?: RobotMood['sideOf'], own?: RobotMood['own']) => {
      const mood = new RobotMood({ idleDelay: null, reduced: false });
      mood.sideOf = sideOf;
      mood.own = own;
      return new Set(Array.from({ length: 20 }, (_, k) => { mood.react('ghost', k * 10); return Math.sign(mood.pose(k * 10 + 0.4).headRoll); }));
    };
    const lean = { ...moodPose({ id: 'ghost', start: 0, side: 1 }, 0.3) }, own = () => ({ id: 'g', seconds: 2, pose: () => lean });
    expect(turns()).toEqual(new Set([1, -1]));
    expect([turns(() => 'same'), turns(() => 'mirror')]).toEqual([new Set([1]), new Set([-1])]);
    expect([turns(undefined, own), turns(() => 'mirror', own), turns(() => 'random', own)]).toEqual([new Set([1]), new Set([-1]), new Set([1, -1])]);
  });

  it('le miroir d’une pose est celui des étapes, poignets compris', () => {
    for (const { id } of robotMoves) {
      const gesture = { id: 'g', label: 'g', keys: moodKeys(id, true) }, other = mirrorGesture(gesture);
      for (const { t } of gesture.keys) {
        const a = mirrored(gesturePose(gesture, t)), b = gesturePose(other, t);
        for (const channel of ['yaw', 'headRoll', 'roll', 'leftLift', 'leftRaise', 'rightRaise', 'leftWrist', 'rightWrist', 'leftFoot'] as const) expect(poseChannel(a, channel), `${id} ${channel}`).toBeCloseTo(poseChannel(b, channel), 5);
      }
    }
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
