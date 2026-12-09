import { describe, expect, it } from 'vitest';
import type { Entity, Room } from '../src/content/room';
import { levelIssues } from '../src/content/level-checks';
import { ROBOT, tubesInTheWay } from '../src/content/tube-checks';
import { robotDimensions } from '../src/runtime/robot';

const box = (id: string, position: [number, number, number], size: [number, number, number], extra: Partial<Entity> = {}) =>
  ({ id, label: id, type: 'block', position, size, solid: true, ...extra }) as unknown as Entity;

/** A 6 × 6 m floor with a west wall. */
const entities = [
  box('sol', [0, -0.05, 0], [6, 0.1, 6], { structure: 'floor' } as Partial<Entity>),
  box('mur', [-3, 1.4, 0], [0.15, 2.8, 6], { structure: 'wall' } as Partial<Entity>),
];
const room = (routes: unknown[]) => ({ entities, routes }) as unknown as Pick<Room, 'entities' | 'routes'>;

describe('tube sur le trajet du robot (lot T2)', () => {
  it('garde les dimensions du robot', () => {
    expect(ROBOT).toEqual({ height: robotDimensions.height, radius: robotDimensions.radius });
  });

  it('signale un tuyau posé au milieu du sol', () => {
    const found = tubesInTheWay(room([{ id: 'tuyau-1', profile: 'pipe', radius: 0.04, points: [[-1, 0.04, 0, 3], [1, 0.04, 0, 3]] }]));
    expect(found.map(item => item.tube.id)).toEqual(['tuyau-1']);
  });

  it('laisse passer un câble fin au sol, un tuyau le long du mur, au plafond ou au-dessus du robot', () => {
    expect(tubesInTheWay(room([
      { id: 'fin', profile: 'cable', radius: 0.008, points: [[-1, 0.008, 1, 3], [1, 0.008, 1, 3]] },
      { id: 'pied-de-mur', profile: 'pipe', radius: 0.04, points: [[-2.885, 0.1, -2, 1], [-2.885, 0.1, 2, 1]] },
      { id: 'haut', profile: 'pipe', radius: 0.04, points: [[-1, 0.5, -1], [1, 0.5, -1]] },
      { id: 'plafond', profile: 'cable', look: 'busbar', radius: 0.025, points: [[-1, 2.7, 0, 4], [1, 2.7, 0, 4]] },
    ]))).toEqual([]);
  });

  it('donne un avertissement dans la vérification du niveau', async () => {
    const { tubesLabRoom } = await import('./fixtures/scenes/tubes-lab');
    const lab = tubesLabRoom();
    // The qualification scene keeps its tubes out of the robot's way.
    expect(tubesInTheWay(lab)).toEqual([]);
    const issues = levelIssues({ ...lab, routes: [...lab.routes ?? [], { id: 'tuyau-sol', profile: 'pipe', radius: 0.05, points: [[-1, 0.05, 0, 3], [1, 0.05, 0, 3]] }] } as Room);
    expect(issues.filter(issue => issue.text.includes('tuyau-sol'))).toEqual([expect.objectContaining({ severity: 'warning' })]);
  });
});
