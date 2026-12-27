import { describe, expect, it } from 'vitest';
import { floorPlanRoom } from '../src/content/floor-plan';
import { labCatalog } from '../src/content/lab-catalog';
import { levelIssues } from '../src/content/level-checks';
import { mockOpenings } from '../src/content/mock-openings';
import type { Entity, Room } from '../src/content/room';

const finish = { floor: { material: 'concrete' }, ceiling: { material: 'concrete' }, walls: { material: 'concrete' } } as const;
/** Two rooms side by side (wall at x = 5), and a duct going out of the first one to the west. */
const base = floorPlanRoom({
  version: 1, height: 2.8, wall: 0.15,
  rooms: [
    { id: 'atelier', label: 'Atelier', x: 0, z: 0, width: 5, depth: 4, ...finish },
    { id: 'reserve', label: 'Réserve', x: 5, z: 0, width: 5, depth: 4, ...finish },
  ],
  doors: [],
  ducts: [{ id: 'gaine', points: [[0.6, 1], [-1.5, 1], [-1.5, 3]], capped: [false, true] }],
}, 'essai', 'Essai');
const door = (position: [number, number, number], size: [number, number, number], extra: Partial<Entity> = {}) =>
  ({ id: 'porte', label: 'Porte de décor', position, size, color: '#6f8aa3', solid: false, model: 'swing-door', ...extra }) as Entity;
const found = (entity: Entity, extra: Partial<Room> = {}) => mockOpenings({ ...base, ...extra, entities: [...base.entities, entity] }).map(({ kind, behind }) => `${kind}:${behind}`);

describe('fausse ouverture devant une vraie pièce (greg, 2026-12-27)', () => {
  it('signale une porte de décor dont le mur cache une pièce, des deux côtés, et le dit dans « À vérifier »', () => {
    expect(found(door([4.895, 1.05, 2], [0.06, 2.1, 0.9]))).toEqual(['room:Réserve']);
    expect(found(door([5.105, 1.05, 2], [0.06, 2.1, 0.9]))).toEqual(['room:Atelier']);
    const issues = levelIssues({ ...base, entities: [...base.entities, door([4.895, 1.05, 2], [0.06, 2.1, 0.9])] });
    expect(issues.find(issue => issue.entity === 'porte')?.text).toContain('la pièce « Réserve » est juste derrière');
  });

  it('signale une bouche de décor devant un vrai conduit', () => {
    expect(found(door([0.105, 0.36, 2.2], [0.06, 0.72, 0.62], { model: 'vent-cover' }))).toEqual([]);
    expect(found(door([0.105, 0.36, 1.2], [0.06, 0.72, 0.62], { model: 'vent-cover' }))).toEqual(['duct:gaine']);
  });

  it('laisse un mur extérieur, une porte au milieu d’une pièce, une vraie porte et une porte que le niveau bouge', () => {
    expect(found(door([2, 1.05, 0.105], [0.9, 2.1, 0.06]))).toEqual([]);
    expect(found(door([2, 1.05, 2], [0.9, 2.1, 0.06]))).toEqual([]);
    expect(found(door([4.895, 1.05, 2], [0.06, 2.1, 0.9], { mechanism: { type: 'door', travel: [0, 2, 0], seconds: 1 } } as Partial<Entity>))).toEqual([]);
    expect(found(door([4.895, 1.05, 2], [0.06, 2.1, 0.9]), { reactions: [{ id: 'ouvre', label: 'Ouvre', when: [{ on: 'level-starts' }], do: [{ do: 'animate', entity: 'porte' }] }] } as unknown as Partial<Room>)).toEqual([]);
  });

  it.each(labCatalog.filter(scene => !scene.stations).map(scene => [scene.key, scene] as const))('aucune dans la carte « %s »', async (_, scene) => {
    expect(mockOpenings(await scene.load() as Room).map(({ entity, behind }) => `${entity.id} → ${behind}`)).toEqual([]);
  });
});
