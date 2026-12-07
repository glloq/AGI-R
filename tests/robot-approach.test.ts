import { expect, test } from 'vitest';
import { approachBefore } from '../src/content/animation/robot-approach';
import { animationAdvice } from '../src/content/animation/advice';
import { animationsSchema, type AnimationClip, type AnimationTrack } from '../src/content/animation/schema';

type RobotTrack = Extract<AnimationTrack, { type: 'robot' }>;
const track = (actions: RobotTrack['actions']): RobotTrack => ({ id: 'r', type: 'robot', enabled: true, actions });
const interact = (t: number) => ({ t, do: 'interact' as const, entity: 'lever' });

test('« Approcher » : un « Aller à » sur l’objet, à mi-chemin de l’action d’avant ; la remarque de portée disparaît', () => {
  const before = track([{ t: 0.5, do: 'lamp', on: true }, interact(2)]);
  const made = approachBefore(before, 1, [3.004, 0.5, -1.2], 32);
  if (typeof made === 'string') throw new Error(made);
  expect(made.actions.map(action => [action.t, action.do])).toEqual([[0.5, 'lamp'], [1.25, 'goto'], [2, 'interact']]);
  expect(made.actions[1]).toMatchObject({ do: 'goto', to: [3, -1.2] });
  // Valid as a document, and the reach remark is settled.
  const clip = { id: 'c', label: 'c', duration: 4, delay: 0, speed: 1, loop: 'none', end: 'hold', autoplay: true, phase: 0, priority: 0 } as const;
  expect(animationsSchema.safeParse({ clips: [{ ...clip, tracks: [made] }], cameras: [] }).success).toBe(true);
  const room = (robot: RobotTrack) => ({ spawn: [0, 0, 0], links: [], entities: [{ id: 'lever', label: 'Levier', solid: true, position: [3.004, 0.5, -1.2] }], animations: { clips: [{ ...clip, tracks: [robot] } as AnimationClip], cameras: [] } });
  expect(animationAdvice(room(before), { reach: 0.85, eyeHeight: 0.34 }).map(item => item.kind)).toEqual(['out-of-reach']);
  expect(animationAdvice(room(made), { reach: 0.85, eyeHeight: 0.34 })).toEqual([]);
  // First on the track: halfway from the start.
  const first = approachBefore(track([interact(1)]), 0, [1, 0, 1], 32);
  expect(typeof first !== 'string' && first.actions[0]!.t).toBe(0.5);
});

test('« Approcher » refusé : à 0 s, sans place avant, piste pleine, autre action', () => {
  expect(approachBefore(track([interact(0)]), 0, [1, 0, 1], 32)).toContain('pas de place');
  expect(approachBefore(track([{ t: 0.999, do: 'lamp', on: true }, interact(1)]), 1, [1, 0, 1], 32)).toContain('pas de place');
  expect(approachBefore(track([{ t: 0, do: 'lamp', on: true }, interact(1)]), 1, [1, 0, 1], 2)).toContain('au plus 2');
  expect(approachBefore(track([{ t: 0, do: 'lamp', on: true }]), 0, [1, 0, 1], 32)).toContain('n’est pas « Actionner »');
});
