import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { insertPrefab } from '../src/content/prefabs';
import { EQUIPMENT, equipmentOf } from '../src/content/equipment';
import { catalogFamilies, itemValues } from '../src/content/catalog-sections';
import { clueUpdates } from '../src/content/puzzles';
import type { Room } from '../src/content/room';

const shell = (): Room => roomSchema.parse({ ...createClosedRoom('t', 'T', { width: 8, depth: 8, height: 3 }), spawn: [-3, 0, 3] });

describe('énigmes (lots E-1 à E-6)', () => {
  it('chaque énigme toute prête reste au Catalogue ; ses pièces sont des actionneurs listés avec ce qu’elles demandent (AC-4)', () => {
    const details: string[] = [];
    const ready = catalogFamilies.find(family => family.id === 'assemblies')!.sections.flatMap(section => section.items.flatMap(itemValues));
    for (const id of ['door-vault', 'door-pattern', 'door-crate', 'transmission', 'door-photocell', 'door-barn']) {
      expect(ready, id).toContain(`prefab:${id}`);
      const room = insertPrefab(shell(), id, [0, 0, 0]);
      details.push(...equipmentOf(room, 'actuator').map(item => item.detail ?? ''));
    }
    expect(details).toEqual(expect.arrayContaining(['Code 0451', 'Poids 4 kg ou plus', 'S’allume à la lampe de R-01']));
    expect(EQUIPMENT.actuator.models.some(model => model.value === 'prefab:door-vault')).toBe(false);
  });

  it('E-1 : changer le code change la note posée près du clavier (réponse 136)', () => {
    const room = insertPrefab(shell(), 'door-vault', [0, 0, 0]);
    const keypad = room.entities.find(entity => entity.id.endsWith('-keypad'))!;
    const updates = clueUpdates(room, keypad, '0451', '7319');
    expect(updates).toEqual([{ id: keypad.id.replace(/keypad$/, 'code'), text: 'COFFRE\n7319' }]);
    expect(clueUpdates(room, keypad, '0451', '0451')).toEqual([]);
    // Another group's note keeps its code.
    const two = insertPrefab(room, 'door-vault', [3, 0, 0]);
    expect(clueUpdates(two, keypad, '0451', '7319')).toHaveLength(1);
  });
});
