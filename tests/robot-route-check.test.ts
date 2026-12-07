import { describe, expect, test } from 'vitest';
import type { AnimationTrack } from '../src/content/animation/schema';
import { DETOUR_POINTS, detourBefore, legBlock, movingEntities, routeBlocks, routeObstacles, type SolidLike } from '../src/content/animation/robot-route-check';

/** « Trajet barré » (docs/39 § 10.3): the straight line of an « Aller à » against fixed solids. */
type RobotTrack = Extract<AnimationTrack, { type: 'robot' }>;
const body = { radius: 0.2, height: 0.38, step: 0.07 };
const box = (id: string, position: [number, number, number], size: [number, number, number], more: Partial<SolidLike> = {}): SolidLike => ({ id, label: id, position, size, solid: true, ...more });
const track = (...actions: RobotTrack['actions']): RobotTrack => ({ id: 'r', type: 'robot', enabled: true, actions } as RobotTrack);
const goto = (t: number, x: number, z: number) => ({ t, do: 'goto' as const, to: [x, z] as [number, number], timeout: 12, otherwise: 'continue' as const });
const start = [0, 0, 0];

describe('trajet barré', () => {
  test('obstacles : solide, boîte simple, vu par le robot, entre une marche et la tête, immobile', () => {
    const all = [
      box('crate', [0, 0.25, -2], [0.5, 0.5, 0.5]),
      box('rug', [1, 0.02, 0], [1, 0.04, 1]),
      box('shelf', [2, 1.2, 0], [1, 0.2, 1]),
      box('ghost', [3, 0.25, 0], [0.5, 0.5, 0.5], { solid: false }),
      box('ramp', [4, 0.25, 0], [1, 0.5, 1], { shape: 'ramp' }),
      box('door', [5, 0.5, 0], [1, 1, 0.1], { mechanism: { type: 'door' } }),
      box('through', [6, 0.25, 0], [0.5, 0.5, 0.5], { mesh: { robot: false } }),
      box('slide', [7, 0.25, 0], [0.5, 0.5, 0.5]),
    ];
    const moving = movingEntities({ clips: [{ id: 'c', label: 'c', duration: 1, tracks: [{ id: 'k', type: 'keys', enabled: true, targets: ['slide'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }] }] }] } as never, ['nothing']);
    expect(moving).toEqual(new Set(['nothing', 'slide']));
    expect(routeObstacles(all, 0, body, moving).map(item => item.id)).toEqual(['crate']);
  });

  test('un « Aller à » à travers une caisse : barré là où le robot la touche ; à côté, libre ; sur la caisse choisie, libre', () => {
    const crate = box('crate', [0, 0.25, -2], [0.5, 0.5, 0.5]);
    const blocks = routeBlocks(start, track(goto(1, 0, -4)), [crate], body);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({ index: 0, t: 1, entity: 'crate', inside: false });
    // It touches the crate grown by the robot's radius: 0.25 + 0.2 before its centre.
    expect(blocks[0]!.at[1]).toBeCloseTo(-2 + 0.45, 9);
    expect(routeBlocks(start, track(goto(1, 2, -4)), [crate], body)).toEqual([]);
    // « Objet sélectionné »: the destination is the crate's place, the robot stops against it.
    expect(routeBlocks(start, track(goto(1, 0, -2)), [crate], body)).toEqual([]);
    // A destination inside it (not its centre): said as such.
    expect(routeBlocks(start, track(goto(1, 0.1, -2)), [crate], body)[0]!.inside).toBe(true);
    // Standing against it at the start does not count: the robot turns away from it.
    expect(legBlock([0, -1.6], [0, 0], [crate], 0.2)).toBeUndefined();
  });

  test('les jambes suivent l’ordre des temps ; chaque jambe part de la destination d’avant', () => {
    const crate = box('crate', [2, 0.25, 0], [0.5, 0.5, 0.5]);
    const blocks = routeBlocks(start, track(goto(3, 4, 0), goto(1, 0, 2)), [crate], body);
    // At 1 s: to (0, 2), clear; at 3 s: from (0, 2) to (4, 0), past the crate's corner? It crosses it.
    expect(blocks.map(block => block.index)).toEqual(legBlock([0, 2], [4, 0], [crate], 0.2) ? [0] : []);
  });

  test('« Contourner » : des passages à mi-temps qui libèrent le trajet ; refus dits', () => {
    const crate = box('crate', [0, 0.25, -2], [1, 0.5, 0.5]);
    const blocked = track(goto(2, 0.3, -4));
    const result = detourBefore(start, blocked, 0, [crate], body, 32);
    if (typeof result === 'string') throw new Error(result);
    const added = result.actions.length - 1;
    expect(added).toBeGreaterThanOrEqual(1);
    expect(added).toBeLessThanOrEqual(DETOUR_POINTS);
    // Evenly in time before the blocked action, which keeps its time.
    expect(result.actions.at(-1)).toBe(blocked.actions[0]);
    expect(result.actions.map(action => action.t)).toEqual(Array.from({ length: added + 1 }, (_, at) => Math.round(2 * (at + 1) / (added + 1) * 1000) / 1000));
    expect(routeBlocks(start, result, [crate], body)).toEqual([]);
    // Round a row of objects, with a wall behind: still found, every leg clear.
    const row = [box('a', [-1, 0.25, -2], [1, 0.5, 0.5]), crate, box('b', [1, 0.25, -2], [1, 0.5, 0.5]), box('wall', [0, 0.5, -5], [8, 1, 0.2])];
    const round = detourBefore(start, track(goto(2, 0, -4)), 0, row, body, 32);
    if (typeof round === 'string') throw new Error(round);
    expect(routeBlocks(start, round, row, body)).toEqual([]);
    // Refusals.
    expect(detourBefore(start, track(goto(1, 3, 3)), 0, [crate], body, 32)).toBe('Ce trajet est déjà libre.');
    expect(detourBefore(start, track(goto(1, 0.1, -2)), 0, [crate], body, 32)).toContain('dans « crate »');
    expect(detourBefore(start, track(goto(0, 0.3, -4)), 0, [crate], body, 32)).toContain('pas de place avant lui');
    expect(detourBefore(start, blocked, 0, [crate], body, 1)).toContain('au plus 1');
    // A destination closed in on every side: no way round.
    const pen = [box('n', [0, 0.25, -3.4], [2, 0.5, 0.2]), box('s', [0, 0.25, -1.6], [2, 0.5, 0.2]), box('w', [-1, 0.25, -2.5], [0.2, 0.5, 2]), box('e', [1, 0.25, -2.5], [0.2, 0.5, 2])];
    expect(detourBefore(start, track(goto(2, 0, -2.5)), 0, pen, body, 32)).toContain('Pas de passage trouvé');
    // Standing against an object at the start: the way still leaves from there.
    const against = box('desk', [0, 0.25, 0.45], [1, 0.5, 0.5]);
    const away = detourBefore(start, track(goto(2, 0.3, -4)), 0, [against, crate], body, 32);
    expect(typeof away === 'string' ? away : routeBlocks(start, away, [against, crate], body)).toEqual([]);
  });

  test('au hasard (graine fixe) : 500 trajets ; un détour accepté libère la jambe qu’il remplace et reste dans les bornes', () => {
    let seed = 99;
    const next = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    let accepted = 0;
    for (let round = 0; round < 500; round++) {
      const obstacles = Array.from({ length: 1 + Math.floor(next() * 4) }, (_, index) => box(`b${index}`, [next() * 6 - 3, 0.25, next() * 6 - 3], [0.2 + next(), 0.5, 0.2 + next()]));
      const actions = Array.from({ length: 1 + Math.floor(next() * 4) }, (_, index) => goto(0.5 + index + Math.round(next() * 100) / 1000, Math.round((next() * 8 - 4) * 100) / 100, Math.round((next() * 8 - 4) * 100) / 100));
      const route = track(...actions);
      const blocks = routeBlocks(start, route, obstacles, body);
      for (const block of blocks) {
        expect(Number.isFinite(block.at[0]) && Number.isFinite(block.at[1])).toBe(true);
        const result = detourBefore(start, route, block.index, obstacles, body, 32);
        if (typeof result === 'string') continue;
        accepted++;
        expect(result.actions.length - route.actions.length).toBeGreaterThanOrEqual(1);
        expect(result.actions.length - route.actions.length).toBeLessThanOrEqual(DETOUR_POINTS);
        expect(result.actions.every((action, index) => index === 0 || action.t >= result.actions[index - 1]!.t)).toBe(true);
        // The blocked « Aller à » and the passing points before it are now clear.
        const after = routeBlocks(start, result, obstacles, body).filter(item => item.t <= block.t && item.t > (route.actions.filter(other => other.t < block.t).map(other => other.t).at(-1) ?? -1));
        expect(after, `tour ${round}`).toEqual([]);
      }
    }
    expect(accepted).toBeGreaterThan(50);
  });
});
