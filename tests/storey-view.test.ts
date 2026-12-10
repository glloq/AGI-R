// « Étage seul » de Construire (greg 2026-12-10) : les objets des autres étages, cachés dans l'éditeur.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { levelStoreys, otherStoreys, storeyOfEntity } from '../src/content/storey-view';

const room = roomSchema.parse(JSON.parse(readFileSync('tests/e2e/fixtures/salles/etages.json', 'utf8')));

describe('étage seul', () => {
  it('deux étages nommés ; un niveau d’un seul étage n’en a pas', () => {
    expect(levelStoreys(room).map(item => item.label)).toEqual(['Rez-de-chaussée', 'Étage 1']);
    expect(levelStoreys({ floorPlan: undefined })).toEqual([]);
  });

  it('la dalle d’un étage est à lui, le plafond du dessous et l’escalier à l’étage du dessous', () => {
    const elevations = levelStoreys(room).map(item => item.elevation);
    const up = elevations[1]!;
    expect(storeyOfEntity(elevations, { position: [0, up - 0.075, 0], structure: 'floor' })).toBe(1);
    expect(storeyOfEntity(elevations, { position: [0, up - 0.09, 0], structure: 'ceiling' })).toBe(0);
    expect(storeyOfEntity(elevations, { position: [0, up / 2, 0], structure: 'floor', shape: 'stairs' })).toBe(0);
    expect(storeyOfEntity(elevations, { position: [0, up + 1, 0], structure: 'wall' })).toBe(1);
  });

  it('chaque objet est caché pour exactement un des deux étages', () => {
    const ground = otherStoreys(room, 0);
    const upper = otherStoreys(room, 1);
    expect(ground.length).toBeGreaterThan(3);
    expect(upper.length).toBeGreaterThan(3);
    expect(ground.length + upper.length).toBe(room.entities.length);
    expect(upper).toContain('plan-stairs-esc');
  });
});
