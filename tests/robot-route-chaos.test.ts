import { expect, test } from 'vitest';
import { routeMarks } from '../src/apps/animation-editor/guides';
import { animationAdvice } from '../src/content/animation/advice';
import { approachBefore } from '../src/content/animation/robot-approach';
import { animationsSchema, type AnimationClip, type AnimationTrack, type RobotAction } from '../src/content/animation/schema';
import { robotDimensions } from '../src/runtime/robot';
import { AIM } from '../src/runtime/robot-body';

type RobotTrack = Extract<AnimationTrack, { type: 'robot' }>;

/**
 * Robot tracks at random (fixed seeds): the route's marks, the reach remark and « Approcher » hold
 * for any track the schema accepts — finite marks, one per spatial action, looks within the neck's
 * travel, remarks on real « Actionner », and every accepted « Approcher » a valid document that
 * settles its remark.
 */
test('trajet, portée et « Approcher » au hasard : 400 pistes, aucune incohérence', () => {
  let seed = 4242;
  const next = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = <T>(items: readonly T[]) => items[Math.floor(next() * items.length)]!;
  const entities = [
    { id: 'lever', label: 'Levier', solid: true, mechanism: { type: 'switch' }, position: [3, 0.5, 0] },
    { id: 'button', label: 'Bouton', solid: false, mechanism: { type: 'switch' }, position: [-1.2, 1, 2.5] },
    { id: 'crate', label: 'Caisse', solid: true, mechanism: { type: 'push-block' }, position: [0.4, 0.3, -0.6] },
  ];
  const clipBase = { id: 'c', label: 'c', duration: 30, delay: 0, speed: 1, loop: 'none', end: 'hold', autoplay: true, phase: 0, priority: 0 } as const;
  const coordinate = () => Math.round((next() * 16 - 8) * 100) / 100;
  let approached = 0;
  for (let round = 0; round < 400; round++) {
    const times = new Set<number>();
    const actions: RobotAction[] = [];
    const count = 1 + Math.floor(next() * 12);
    for (let i = 0; i < count; i++) {
      const t = Math.round(next() * 300) / 10;
      if (times.has(t)) continue;
      times.add(t);
      const kind = pick(['goto', 'goto', 'turn', 'look', 'head', 'interact', 'interact', 'lamp'] as const);
      actions.push(
        kind === 'goto' ? { t, do: 'goto', to: next() < 0.2 ? [pick(entities).position[0]!, pick(entities).position[2]!] : [coordinate(), coordinate()], timeout: 12, otherwise: 'continue' }
          : kind === 'turn' ? { t, do: 'turn', heading: Math.round(next() * 720 - 360), timeout: 6, otherwise: 'continue' }
            : kind === 'look' ? { t, do: 'look', yaw: Math.round(next() * 360 - 180), pitch: Math.round(next() * 180 - 90) }
              : kind === 'head' ? { t, do: 'head', direction: next() < 0.5 ? 'up' : 'down', steps: 1 + Math.floor(next() * 12) }
                : kind === 'interact' ? { t, do: 'interact', entity: pick(entities).id }
                  : { t, do: 'lamp', on: next() < 0.5 },
      );
    }
    actions.sort((a, b) => a.t - b.t);
    const track: RobotTrack = { id: 'r', type: 'robot', enabled: true, actions };
    const start = [coordinate(), 0, coordinate()];
    const draftIndex = Math.floor(next() * actions.length);
    const draft = next() < 0.5 ? { index: draftIndex, to: [coordinate(), coordinate()] as const, heading: Math.round(next() * 360 - 180), aim: [Math.round(next() * 360 - 180), Math.round(next() * 180 - 90)] as const } : undefined;
    const marks = routeMarks(start, track, draft);
    expect(marks).toHaveLength(actions.filter(action => ['goto', 'turn', 'look', 'interact'].includes(action.do)).length);
    for (const mark of marks) {
      const numbers = [...mark.at, ...(mark.kind === 'turn' ? mark.tip : []), ...(mark.kind === 'look' || mark.kind === 'interact' ? mark.eye : []), ...(mark.kind === 'look' ? [...mark.sight, ...mark.aim, mark.head] : [])];
      expect(numbers.every(Number.isFinite), `tour ${round}`).toBe(true);
      if (mark.kind === 'look') {
        expect(Math.abs(mark.aim[0])).toBeLessThanOrEqual(AIM.yaw * 180 / Math.PI + 0.1);
        expect(Math.abs(mark.aim[1])).toBeLessThanOrEqual(AIM.pitch * 180 / Math.PI + 0.1);
      }
    }
    const room = (robot: RobotTrack) => ({ spawn: start, links: [], entities, animations: { clips: [{ ...clipBase, tracks: [robot] } as AnimationClip], cameras: [] } });
    const advice = animationAdvice(room(track), robotDimensions).filter(item => item.kind === 'out-of-reach');
    for (const remark of advice) {
      const action = track.actions[remark.action!];
      expect(action?.do, `tour ${round}`).toBe('interact');
      if (action?.do !== 'interact') continue;
      const made = approachBefore(track, remark.action!, entities.find(entity => entity.id === action.entity)!.position, 32);
      if (typeof made === 'string') continue;
      approached++;
      expect(animationsSchema.safeParse({ clips: [{ ...clipBase, tracks: [made] }], cameras: [] }).success, `tour ${round}`).toBe(true);
      // That « Actionner » is settled (its index moved by one: the « Aller à » came before it).
      const after = animationAdvice(room(made), robotDimensions).filter(item => item.kind === 'out-of-reach');
      expect(after.some(item => made.actions[item.action!] === action), `tour ${round}`).toBe(false);
    }
  }
  expect(approached).toBeGreaterThan(50);
});
