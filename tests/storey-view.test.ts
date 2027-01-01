// « Étage seul » de Construire (greg 2026-12-10) : les objets des autres étages, cachés dans l'éditeur.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { floorsOf, floorsUpTo, levelStoreys, otherStoreys, storeyOfEntity, storeyOfView } from '../src/content/storey-view';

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

  it('les tracés d’un autre étage sont cachés aussi (greg 2026-12-11), chacun par la hauteur moyenne de ses points', () => {
    const up = levelStoreys(room)[1]!.elevation;
    const cable = (id: string, y: number) => ({ id, profile: 'cable', color: 'black', radius: 0.008, points: [[-2, y, -2], [2, y, -2]] });
    const line = { id: 'sol', profile: 'floor-line', points: [[0, 2], [1, 2]] };
    const withRoutes = { ...room, routes: [cable('bas', 1), cable('haut', up + 1), line] } as unknown as typeof room;
    expect(otherStoreys(withRoutes, 1)).toContain('sol');
    expect(otherStoreys(withRoutes, 0)).not.toContain('sol');
    expect(otherStoreys(withRoutes, 0)).toContain('haut');
    expect(otherStoreys(withRoutes, 0)).not.toContain('bas');
    expect(otherStoreys(withRoutes, 1)).toContain('bas');
    expect(otherStoreys(withRoutes, 1)).not.toContain('haut');
  });

  it('l’étage suit le centre de la vue, sans clignoter près d’une dalle (greg 2026-12-22)', () => {
    const elevations = [0, 2.76, 5.52];
    expect(storeyOfView(elevations, -3)).toBe(0);
    expect(storeyOfView(elevations, 2.6, 0)).toBe(0);
    expect(storeyOfView(elevations, 2.76, 0)).toBe(1);
    // Just under the floor of the storey shown: it stays; further down, the one below.
    expect(storeyOfView(elevations, 2.6, 1)).toBe(1);
    expect(storeyOfView(elevations, 2.2, 1)).toBe(0);
    expect(storeyOfView(elevations, 0, 2)).toBe(0);
  });

  it('les sols de l’étage montré sont les siens, sans l’escalier', () => {
    expect(floorsOf(room, 0)).toEqual(['plan-floor-piece-1']);
    expect(floorsOf(room, 1).every(id => id.startsWith('plan-floor-haut'))).toBe(true);
    expect(floorsOf(room, 1).length).toBe(4);
  });

  it('les sols montrés vont jusqu’à l’étage où l’on travaille, jamais au-dessus (ETAGES-VUS-1)', () => {
    const up = levelStoreys(room)[1]!.elevation;
    expect(floorsUpTo(room, 0)).toEqual([]);
    expect(floorsUpTo(room, up)).toEqual(floorsOf(room, 1));
    // A storey taken away leaves the height over the level: the last floors stay.
    expect(floorsUpTo(room, up + 3)).toEqual(floorsOf(room, 1));
    expect(floorsUpTo({ floorPlan: undefined, entities: [] }, 3)).toEqual([]);
  });

  it('ce qui traverse les étages est montré à chacun', () => {
    const up = levelStoreys(room)[1]!.elevation;
    const tall = { ...room.entities.find(item => item.id === 'plan-wall-1')!, id: 'mur-haut', position: [0, up, 0] as [number, number, number], size: [1, up * 2, 0.15] as [number, number, number] };
    const pipe = { id: 'colonne', profile: 'pipe', points: [[0, 0.2, 0], [0, up + 2, 0]] };
    const through = { ...room, entities: [...room.entities, tall], routes: [pipe] } as unknown as typeof room;
    for (const storey of [0, 1]) {
      expect(otherStoreys(through, storey)).not.toContain('mur-haut');
      expect(otherStoreys(through, storey)).not.toContain('colonne');
    }
  });
});
