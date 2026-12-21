import { describe, expect, it } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { DRESSED_SHELF } from '../src/content/maps/complexe/parties/98-mobilier-garni';
import { checkFloorPlan } from '../src/content/floor-plan';
import { overlapping } from '../src/runtime/placement';
import { World } from '../src/runtime/world';
import { direct } from './complexe-kit';
import { garnishOf, regarnish } from '../src/content/dressed-prefabs';
import { currentRoomSchema } from '../src/content/room';

// Complexe, the crash test map: the dark room's shelf, bare in the kit, dressed by an assembly (lot HABILLAGE-1).
describe('Complexe : l’étagère réglable de la pièce sombre garnie par un assemblage (HABILLAGE-1, MEUBLES-1)', () => {
  it('l’étagère nue et ses objets forment un seul assemblage, posés dans sa boîte, sans dépasser les garde-fous', () => {
    const room = complexeRoom();
    const shelf = room.entities.find(entity => entity.id === DRESSED_SHELF)!;
    expect(shelf.form?.shape).toBe('shelving');
    const items = room.entities.filter(entity => entity.parent === DRESSED_SHELF);
    expect(items.map(item => item.model)).toEqual(['cardboard-box', 'archive-boxes', 'archive-boxes', 'cardboard-box']);
    for (const item of [shelf, ...items]) expect(item.assembly).toBe('dressed-shelving-1');
    for (const item of items) {
      expect(item.solid).toBe(false);
      for (const axis of [0, 1, 2]) {
        expect(item.position[axis]! - item.size[axis]! / 2).toBeGreaterThanOrEqual(shelf.position[axis]! - shelf.size[axis]! / 2 - 1e-6);
        expect(item.position[axis]! + item.size[axis]! / 2).toBeLessThanOrEqual(shelf.position[axis]! + shelf.size[axis]! / 2 + 1e-6);
      }
      // On its own furniture, an object is not a collision of the placement.
      expect(overlapping(room, item)).toBeUndefined();
    }
    expect(room.entities.length).toBeLessThanOrEqual(242);
    if (room.floorPlan) expect(checkFloorPlan(room.floorPlan)).toEqual([]);
  });

  it('outil Déco › Garniture : l’étagère est « Rangée », clairsemée ou en désordre en un clic, l’étagère gardée', () => {
    const room = complexeRoom();
    const shelf = room.entities.find(entity => entity.id === DRESSED_SHELF)!;
    expect(garnishOf(room, shelf).garnish).toBe('tidy');
    for (const garnish of ['sparse', 'messy', 'none'] as const) {
      const next = currentRoomSchema.parse(regarnish(room, DRESSED_SHELF, garnish));
      expect(next.entities.find(entity => entity.id === DRESSED_SHELF)).toEqual(shelf);
      expect(garnishOf(next, shelf).garnish, garnish).toBe(garnish);
    }
  });

  it('jouée : le niveau se charge et l’étagère bloque toujours le robot', () => {
    const world = new World(direct());
    const shelf = world.room.entities.find(entity => entity.id === DRESSED_SHELF)!;
    expect(shelf.solid).toBe(true);
    expect(world.room.entities.filter(entity => entity.parent === DRESSED_SHELF)).toHaveLength(4);
  });
});
