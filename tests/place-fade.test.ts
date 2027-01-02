import { describe, expect, it } from 'vitest';
import { placeColour } from '../src/apps/place-fade';
import type { Room } from '../src/content/room';

const plan = (light?: string) => ({ floorPlan: { rooms: [{ id: 'a', x: 0, z: 0, width: 4, depth: 4, ...(light ? { light } : {}) }] }, lighting: { ambientColor: '#e8f8ff' } }) as unknown as Room;
const parts = (colour: string) => colour.match(/\d+/g)!.map(Number) as [number, number, number];

describe('fondu aux couleurs du lieu (GRAPHISME-15)', () => {
  it('prend la lumière de la pièce où se tient R-01', () => {
    const [r, g, b] = parts(placeColour(plan('emergency'), [1, 0, 1]));
    expect(r).toBeGreaterThan(g * 3);
    const warm = parts(placeColour(plan('warm'), [1, 0, 1]));
    expect(warm[0]).toBeGreaterThan(warm[2]);
    expect(b).toBeLessThan(10);
  });

  it('reste sombre, noir dans une pièce noire, et celle du niveau hors des pièces', () => {
    expect(placeColour(plan('dark'), [1, 0, 1])).toBe('rgb(0, 0, 0)');
    expect(Math.max(...parts(placeColour(plan('warm'), [9, 0, 9])))).toBeLessThanOrEqual(92);
  });
});
