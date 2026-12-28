import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { darkRooms } from '../src/content/engine-settings';
import { DUCT_CELL, ductLightSpills, roomGrid, ductShells, RoomLightMask, spillReach, spills } from '../src/rendering/room-mask';

// Lot RENDU-3 (notes 85 et 86 de greg) : halo à la forme de l'ouverture, conduit éclairé par ses grilles seulement.
const plan = {
  rooms: [
    { id: 'a', x: 0, z: 0, width: 4, depth: 4 },
    { id: 'b', x: 4, z: 0, width: 4, depth: 4, light: 'warm' as const },
  ],
  doors: [{ id: 'crawl', x: 4, z: 2, kind: 'crawl' as const, width: 0.6, height: 0.5, auto: true }],
};

describe('halo des ouvertures (note 85)', () => {
  it('un trou bas donne un halo petit, à sa forme, dans la pièce sombre', () => {
    const [hole] = spills(plan as never, [true, false]);
    // Rooms on either side along X: the rectangle is across X, 60 cm wide, 50 cm high, centred 25 cm up.
    expect(hole).toMatchObject({ x: 4, z: 2, y: 0.25, half: [0, 0.25, 0.3], room: 1 });
    expect(hole!.reach).toBeCloseTo(0.9);
    // A door reaches about as far as the old disc.
    expect(spillReach(2.1)).toBeCloseTo(1.65);
  });
});

describe('lumière des conduits (note 86)', () => {
  const room = JSON.parse(readFileSync('tests/e2e/fixtures/salles/conduit.json', 'utf8')) as { floorPlan: { rooms: never[] }; entities: { id: string; position: [number, number, number]; size: [number, number, number]; mechanism?: { type: string; on?: boolean } }[] };
  const strip = { id: 'plan-duct-conduit-1-light-1', position: [0, 0.3, 0.5] as [number, number, number], size: [0.1, 0.03, 1] as [number, number, number], solid: false, mechanism: { type: 'light', on: true } };
  const entities = [...room.entities, strip];

  it('les bandeaux d’un conduit n’éclairent pas la pièce : elle reste sombre', () => {
    // Strip in the hall (z 0.5), a lamp only in the local: the hall stays dark.
    const lamp = { id: 'lampe', position: [0, 2, -2], mechanism: { type: 'light', on: true } };
    expect(darkRooms(room.floorPlan as never, [strip, lamp] as never)).toEqual([true, false]);
    // Strips alone: no lamp in the plan, no dark room.
    expect(darkRooms(room.floorPlan as never, [strip] as never)).toEqual([false, false]);
  });

  it('un conduit éclairé marque ses cases et ne passe que par ses bouches dans une pièce sombre', () => {
    const shells = ductShells(entities as never);
    expect(shells).toHaveLength(1);
    const grid = roomGrid(room.floorPlan as never, shells);
    expect(grid.data.some(cell => cell >= DUCT_CELL)).toBe(true);
    const halos = ductLightSpills(room.floorPlan as never, entities as never, [true, true]);
    expect(halos).toHaveLength(2);
    expect(halos.find(item => item.leaf)).toMatchObject({ leaf: 'plan-duct-conduit-1-hatch-1', z: 3 });
    for (const item of halos) {
      expect(item.half[1]).toBeCloseTo(0.17);
      expect(item.reach).toBeLessThan(1);
    }
    // Rooms lit: nothing to spill. A dark duct: no strip, no halo.
    expect(ductLightSpills(room.floorPlan as never, entities as never, [false, false])).toEqual([]);
    expect(ductLightSpills(room.floorPlan as never, room.entities as never, [true, true])).toEqual([]);
    const mask = new RoomLightMask(room.floorPlan as never, [true, true], false, entities as never);
    // Fermé aux pièces comme un conduit noir ; ses bandeaux lui donnent une lueur, allumés seulement.
    expect(mask.ducts).toHaveLength(1);
    expect(mask.glowDucts(duct => (duct === 'conduit-1' ? [0.5, 0.6, 0.7] : undefined))).toBe(true);
    expect(mask.glowDucts(() => [0.5, 0.6, 0.7])).toBe(false);
    expect(mask.glowDucts(() => undefined)).toBe(true);
    expect(mask.spills).toHaveLength(2);
    mask.dispose();
  });
});
