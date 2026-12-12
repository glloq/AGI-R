import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { insertPrefab } from '../src/content/prefabs';
import { EQUIPMENT, equipmentOf } from '../src/content/equipment';
import { clueUpdates } from '../src/content/puzzles';
import type { Room } from '../src/content/room';

const shell = (): Room => roomSchema.parse({ ...createClosedRoom('t', 'T', { width: 8, depth: 8, height: 3 }), spawn: [-3, 0, 3] });

describe('énigmes (lots E-1 à E-6)', () => {
  it('chaque carte pose une énigme valide, listée dans « Énigmes » avec ce qu’elle demande', () => {
    const details: string[] = [];
    for (const model of EQUIPMENT.puzzle.models) {
      const room = insertPrefab(shell(), model.value.slice('prefab:'.length), [0, 0, 0]);
      const items = equipmentOf(room, 'puzzle');
      expect(items.length, model.value).toBeGreaterThan(0);
      details.push(...items.map(item => item.detail ?? ''));
    }
    expect(details).toEqual(expect.arrayContaining(['Code 0451', 'Ordre C · A · B', 'Poids 4 kg ou plus', 'S’allume à la lampe de R-01']));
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
