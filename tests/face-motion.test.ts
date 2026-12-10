import { describe, expect, it } from 'vitest';
import { consoleFaces, faceIds } from '../src/content/console-faces';
import { facePoses, POSE_SIZE } from '../src/content/face-poses';
import { BLINK_LENGTH, FACE_RATE, FACE_SLIDE, FaceMotion } from '../src/runtime/face-motion';

describe('face poses (TF-1)', () => {
  it('give every console face a pose of the right size, marks matching the discrete faces', () => {
    for (const id of faceIds) {
      const spec = facePoses[id];
      expect(spec.pose).toHaveLength(POSE_SIZE);
      expect(spec.pose.every(Number.isFinite)).toBe(true);
      const mark = (consoleFaces[id] as { mark?: string }).mark;
      if (spec.symbol) expect(spec.symbol).toBe(mark);
    }
  });
});

describe('face motion (TF-1)', () => {
  it('shows the first face at once, then slides to the next one and rests', () => {
    const motion = new FaceMotion();
    motion.show('neutral', 2);
    expect(motion.moving(2)).toBe(false);
    expect(motion.key(2)).toBe('');
    expect(motion.frame(2).pose[5]).toBe(0);
    motion.show('happy', 3);
    expect(motion.moving(3.1)).toBe(true);
    const middle = motion.frame(3 + FACE_SLIDE / 2).pose[5];
    expect(middle).toBeGreaterThanOrEqual(0);
    expect(middle).toBeLessThan(1);
    expect(motion.moving(3 + FACE_SLIDE)).toBe(false);
    expect(motion.frame(3 + FACE_SLIDE).pose[5]).toBeCloseTo(1);
  });

  it('changes its key at most FACE_RATE times a second while moving', () => {
    const motion = new FaceMotion();
    motion.show('neutral', 0);
    motion.show('sad', 10);
    const keys = new Set<string>();
    for (let t = 10; t < 10 + FACE_SLIDE; t += 0.01) keys.add(motion.key(t));
    expect(keys.size).toBeLessThanOrEqual(Math.ceil(FACE_SLIDE * FACE_RATE) + 1);
  });

  it('is a pure function of the faces shown and their times (replays draw the same frames)', () => {
    const run = () => {
      const motion = new FaceMotion();
      const frames: string[] = [];
      for (const [face, t] of [['neutral', 0], ['confused', 1], ['blink', 1.2], ['angry', 1.3], ['talk-a', 2], ['talk-o', 2.12]] as const) {
        motion.show(face, t);
        frames.push(JSON.stringify(motion.frame(t + 0.1)));
      }
      return frames;
    };
    expect(run()).toEqual(run());
  });

  it('blinks on the current face instead of switching to the blink face', () => {
    const motion = new FaceMotion();
    motion.show('friendly', 0);
    expect(motion.show('blink', 4)).toBe(false);
    const closed = motion.frame(4 + BLINK_LENGTH / 2).pose;
    expect(closed[0]).toBeLessThan(0.3);
    expect(closed[5]).toBeCloseTo(0.75);
    expect(motion.moving(4 + BLINK_LENGTH + 0.01)).toBe(false);
    expect(motion.frame(5).pose[0]).toBeCloseTo(1);
  });

  it('keeps the eyes and marks of an expression under the lip-sync mouths', () => {
    const motion = new FaceMotion();
    motion.show('confused', 0);
    motion.show('talk-o', 1);
    const frame = motion.frame(2);
    expect(frame.pose[6]).toBeCloseTo(facePoses['talk-o'].pose[6]);
    expect(frame.pose[3]).toBeCloseTo(facePoses.confused.pose[3]);
    expect(frame.marks.map(mark => mark.mark)).toEqual(['?']);
  });

  it('fades the face out behind a system symbol', () => {
    const motion = new FaceMotion();
    motion.show('neutral', 0);
    motion.show('complete', 1);
    const end = motion.frame(2);
    expect(end.pose[13]).toBeCloseTo(0);
    expect(end.marks).toEqual([{ mark: 'check', alpha: 1, symbol: true }]);
    const half = motion.frame(1 + FACE_SLIDE / 2);
    expect(half.pose[13]).toBeGreaterThan(0);
  });
});
