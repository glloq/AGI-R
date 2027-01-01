import { describe, expect, test } from 'vitest';
import { insertStep, paceOf, pauseOf, poseStep, readSteps, renameStep, setPace, setPause, setTravel, stepsRefusal, stepsSummary, stepTarget, travelOf, withoutStep } from '../src/apps/animation-editor/step-edit';
import { keyModelParts, newClip } from '../src/content/animation/edit';
import { clipSchema, type AnimationClip } from '../src/content/animation/schema';
import { trackValueAt } from '../src/runtime/animation/compile';

const joint = (part: string, ...keys: [number, number][]): AnimationClip['tracks'][number] => ({ id: `bras-${part}`, type: 'keys', enabled: true, targets: ['bras'], property: 'model.part', part, keys: keys.map(([t, v]) => ({ t, v })) });
/** At rest, raised at 1 s, held to 1.5 s, back at rest at 3 s. */
const wave = (): AnimationClip => newClip(undefined, 'Salut', { duration: 3, tracks: [joint('coude', [0, 0], [1, 1], [1.5, 1], [3, 0])] });
const value = (clip: AnimationClip, part: string, t: number) => trackValueAt(clip.tracks.find(track => track.type === 'keys' && track.part === part) as never, t);
const shown = (clip: AnimationClip) => readSteps(clip).map(({ t, until }) => [t, until]);
const valid = (clip: AnimationClip) => { expect(clipSchema.parse(clip)).toEqual(clip); for (const track of clip.tracks) if (track.type === 'keys') for (const [index, key] of track.keys.entries()) { expect(key.t).toBeLessThanOrEqual(clip.duration); if (index) expect(key.t).toBeGreaterThan(track.keys[index - 1]!.t); } return clip; };

describe('Animer par étapes (docs/248)', () => {
  test('the same pose twice is a pause, what is left at the end too', () => {
    expect(shown(wave())).toEqual([[0, 0], [1, 1.5], [3, 3]]);
    expect(shown({ ...wave(), duration: 4 }).at(-1)).toEqual([3, 4]);
    expect(stepsSummary(wave())).toBe('3 étapes, 3 s, une fois');
    expect(stepTarget(wave())).toBe('bras');
  });

  test('the time to a step and its pause move what follows with them', () => {
    const slower = valid(setTravel(wave(), 1, 2));
    expect(shown(slower)).toEqual([[0, 0], [2, 2.5], [4, 4]]);
    expect(slower.duration).toBe(4);
    expect(travelOf(readSteps(slower), 1)).toBe(2);
    expect(shown(valid(setPause(wave(), 1, 1.5)))).toEqual([[0, 0], [1, 2.5], [4, 4]]);
    expect(shown(valid(setPause(wave(), 1, 0)))).toEqual([[0, 0], [1, 1], [2.5, 2.5]]);
    expect(shown(valid(setPause(wave(), 0, 0.5)))).toEqual([[0, 0.5], [1.5, 2], [3.5, 3.5]]);
    const ended = valid(setPause(wave(), 2, 1));
    expect([ended.duration, pauseOf(readSteps(ended)[2]!)]).toEqual([4, 1]);
    expect(valid(setPause(ended, 2, 0))).toEqual(wave());
  });

  test('a step added keeps the pose and its own place; at the end, the animation grows', () => {
    const middle = insertStep(wave(), 1)!;
    valid(middle.clip);
    expect(middle.index).toBe(2);
    expect(shown(middle.clip)).toEqual([[0, 0], [1, 1.5], [2.5, 2.5], [4, 4]]);
    expect(value(middle.clip, 'coude', 2.5)).toBe(1);
    const end = insertStep(setPause(wave(), 2, 1), 2)!;
    expect(shown(valid(end.clip))).toEqual([[0, 0], [1, 1.5], [3, 4], [5, 5]]);
    // From a first pose alone.
    const first = newClip(undefined, 'Neuve', { duration: 1, tracks: [joint('coude', [0, 0])] });
    expect(shown(valid(insertStep(first, 0)!.clip))).toEqual([[0, 0], [1, 1]]);
    expect(shown(valid(setPause(first, 0, 0.5)))).toEqual([[0, 0.5]]);
  });

  test('a pose is written in its step alone, for a new part as well', () => {
    const write = (shares: Record<string, number>) => (clip: AnimationClip, t: number) => keyModelParts(clip, 'bras', new Map(Object.entries(shares)), t);
    const posed = valid(poseStep(wave(), 1, write({ coude: 0.5, pince: 0.8 }), () => 0.2)!);
    expect(shown(posed)).toEqual([[0, 0], [1, 1.5], [3, 3]]);
    expect([0, 1, 1.5, 3].map(t => value(posed, 'coude', t))).toEqual([0, 0.5, 0.5, 0]);
    expect([0, 1, 1.5, 3].map(t => value(posed, 'pince', t))).toEqual([0.2, 0.8, 0.8, 0.2]);
    const start = valid(poseStep(wave(), 0, write({ pince: 1 }), () => 0.2)!);
    expect([0, 1, 3].map(t => value(start, 'pince', t))).toEqual([1, 0.2, 0.2]);
  });

  test('a step taken away leaves the others in their pose, closer together', () => {
    const two = valid(withoutStep(wave(), 1));
    expect(two.duration).toBe(1.5);
    expect([value(two, 'coude', 0), value(two, 'coude', 1.5)]).toEqual([0, 0]);
    const later = insertStep(wave(), 1)!.clip, less = valid(withoutStep(later, 0));
    expect(shown(less)).toEqual([[0, 0.5], [1.5, 1.5], [3, 3]]);
    expect(value(less, 'coude', 0)).toBe(1);
    expect(valid(withoutStep(wave(), 2)).duration).toBe(1.5);
    const single = joint('pince', [0, 0], [1, 1]);
    const held = valid(withoutStep({ ...wave(), tracks: [...wave().tracks, single] }, 1));
    expect(value(held, 'pince', held.duration)).toBe(1);
  });

  test('its name and its pace; what steps cannot show opens on the timeline', () => {
    const named = valid(renameStep(wave(), readSteps(wave())[1]!, 'Bras levé'));
    expect(readSteps(named)[1]).toEqual({ t: 1, until: 1.5, name: 'Bras levé' });
    expect(readSteps(setTravel(named, 1, 2))[1]!.name).toBe('Bras levé');
    expect(readSteps(withoutStep(named, 1)).some(step => step.name)).toBe(false);
    const step = readSteps(wave())[1]!;
    expect(paceOf(wave(), step)).toBe('even');
    expect(paceOf(setPace(wave(), step, 'sharp'), step)).toBe('sharp');
    expect(stepsRefusal(wave())).toBeUndefined();
    expect(stepsRefusal({ ...wave(), tracks: [...wave().tracks, { ...joint('coude', [0, 0]), id: 'autre', targets: ['porte'] } as never] })).toBe('elle anime plusieurs objets');
    expect(stepsRefusal({ ...wave(), tracks: [{ id: 'robot', type: 'robot', enabled: true, actions: [{ t: 0, do: 'react', mood: 'yes' }] }] })).toBe('elle conduit R-01');
  });
});
