import { expect, it } from 'vitest';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';
import { photographedClues } from '../src/runtime/photo-match';
import { World } from '../src/runtime/world';

type Vec3 = [number, number, number];

it('repère les indices visibles dans la photo : plaque photo et panneau peint révélé', () => {
  const room = insertPrefab({ ...createClosedRoom('clues', 'Indices', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] }, 'photo-lock', [0, 0, 0]);
  const panel = { id: 'code', label: 'Code peint', position: [0.6, 0.6, -1.9], size: [0.4, 0.2, 0.01], color: '#ffffff', solid: false,
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: '7-3', frame: 'none', clue: true, reveal: 'always' } } as Entity;
  const world = new World({ ...room, entities: [...room.entities, panel] });
  const eye: Vec3 = [0, 0.34, 0.8];
  const tan = Math.tan(26 * Math.PI / 180);
  const project = (point: Vec3): [number, number] | undefined => {
    const depth = eye[2] - point[2];
    if (depth <= 0) return undefined;
    return [0.5 + (point[0] - eye[0]) / depth / tan / (2 * 0.8 * 4 / 3), 0.5 - (point[1] - eye[1]) / depth / tan / 1.6];
  };
  expect(photographedClues(world, eye, project).map(entity => entity.id).sort()).toEqual(['code', 'photo-lock-1-clue']);
});
