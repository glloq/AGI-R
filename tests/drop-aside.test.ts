import { describe, expect, it } from 'vitest';
import { footOfWall, wallBeside } from '../src/apps/drop-aside';
import { standingOn } from '../src/content/route-connect';
import { surfaceHit } from '../src/runtime/placement';
import type { Entity } from '../src/content/room';

const box = (id: string, position: [number, number, number], size: [number, number, number], more: object = {}) =>
  ({ id, label: id, position, size, solid: true, color: '#fff', ...more }) as unknown as Entity;
const room = { entities: [
  box('floor', [0, -0.05, 0], [8, 0.1, 6], { structure: 'floor' }),
  box('north', [0, 1.4, -3], [8, 2.8, 0.2], { structure: 'wall' }),
  box('west', [-4, 1.4, 0], [0.2, 2.8, 6], { structure: 'wall' }),
] };

describe('CONTROLE-2 : une tuile lâchée à côté de son support', () => {
  it('un meuble lâché sur un mur va à son pied, sans y entrer', () => {
    const north = surfaceHit(room, [1, 1, 0], [0, 0, -1])!;
    const foot = footOfWall(room, north, [1, 2, 0.6], 0.1)!;
    expect(foot.point[1]).toBeCloseTo(0);
    expect(foot.point[2] - 0.3).toBeGreaterThanOrEqual(-2.9);
    expect(foot.point[2]).toBeLessThan(-2.4);
    // From outside, there is no floor below that face.
    expect(footOfWall(room, surfaceHit(room, [1, 1, -6], [0, 0, 1])!, [1, 2, 0.6], 0.1)).toBeUndefined();
  });

  it('une affiche lâchée devant un mur va sur le plus proche, pas au milieu d’une grande pièce', () => {
    const at = (x: number, z: number) => wallBeside(room, surfaceHit(room, [x, 1, z], [0, -1, 0])!, 1.3);
    expect(at(1, -2)?.entity.id).toBe('north');
    expect(at(-3.2, -1.4)?.entity.id).toBe('west');
    expect(at(1, -2)?.point[1]).toBeCloseTo(1.3);
    expect(at(1, 1)).toBeUndefined();
  });

  it('« Relier » un clavier part du bureau qui le porte ; une caisse sur une plateforme reste elle-même', () => {
    const desk = box('desk', [0, 0.375, 0], [1.4, 0.75, 0.7], { parent: 'floor' });
    const keys = box('keys', [0, 0.77, 0], [0.4, 0.03, 0.15], { parent: 'desk' });
    const stage = box('stage', [0, 0.1, 0], [2, 0.2, 2]);
    const crate = box('crate', [0, 0.45, 0], [0.5, 0.5, 0.5], { parent: 'stage' });
    const all = [...room.entities, desk, keys, stage, crate];
    expect(standingOn(keys, all).id).toBe('desk');
    expect(standingOn(desk, all).id).toBe('desk');
    expect(standingOn(crate, all).id).toBe('crate');
  });
});
