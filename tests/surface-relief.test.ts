import { afterEach, expect, test, vi } from 'vitest';
import { floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { materialKey, parseMaterialKey } from '../src/rendering/surfaces/geometry';
import { surfacePatches } from '../src/rendering/surfaces/patches';
import { RELIEF_DEPTH, SurfaceLibrary } from '../src/rendering/surfaces/library';

afterEach(() => vi.unstubAllGlobals());

const slab = { id: 's', label: 'Sol', color: '#888888', position: [0, 0, 0] as [number, number, number], size: [4, 0.1, 4] as [number, number, number], solid: true };

test('relief (MS-5) : champ optionnel du plan et des surfaces, gardé par le plan, à part dans la clé du matériau', () => {
  // The keys written before the relief stay the same.
  expect(materialKey({ material: 'wood', roughness: 0 })).toBe('wood|0|');
  expect(materialKey({ material: 'wood', metalness: 0.2 })).toBe('wood|||0.2');
  expect(materialKey({ material: 'tiles', relief: 0.6 })).toBe('tiles||||0.6');
  expect(parseMaterialKey('tiles||||0.6')).toMatchObject({ material: 'tiles', relief: 0.6 });
  expect(parseMaterialKey('wood|0.4|0|0.1|0.5')).toEqual({ material: 'wood', roughness: 0.4, emission: 0, metalness: 0.1, relief: 0.5 });
  const top = surfacePatches({ ...slab, surface: { material: 'tiles', relief: 0.6 } }).find(patch => patch.face === 'top')!;
  expect(top.material).toBe('tiles||||0.6');
  // A face may have its own relief.
  const faced = surfacePatches({ ...slab, surface: { material: 'tiles', faces: { top: { material: 'wood', relief: 1 } } } });
  expect(faced.find(patch => patch.face === 'top')!.material).toBe('wood||||1');
  expect(faced.find(patch => patch.face === 'north')!.material).toBe('tiles');
  // The plan gives it to the slab; out of 0..1 refused.
  const base = singleRoomPlan(4, 4);
  const plan = floorPlanSchema.parse({ ...base, rooms: [{ ...base.rooms[0]!, floor: { material: 'tiles', relief: 0.6 } }] });
  const floor = floorPlanEntities(plan).find(entity => entity.id === 'plan-floor-piece-1')!;
  expect(floor.surface).toMatchObject({ material: 'tiles', relief: 0.6 });
  expect(floorPlanSchema.safeParse({ ...plan, rooms: [{ ...plan.rooms[0]!, floor: { material: 'tiles', relief: 2 } }] }).success).toBe(false);
  const room = floorPlanRoom(plan, 'r', 'R');
  expect(roomSchema.safeParse({ ...room, entities: [{ ...slab, surface: { material: 'tiles', relief: -0.1 } }] }).success).toBe(false);
});

test('la texture peinte sert de relief en Normal et Qualité, rien en Éco ; seuls les matériaux qui le demandent changent', () => {
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => null }) });
  const surfaces = new SurfaceLibrary();
  const flat = surfaces.material('tiles');
  const deep = surfaces.material('tiles||||0.5');
  expect(deep).not.toBe(flat);
  expect(deep.map).toBe(flat.map);
  expect(deep.bumpMap).toBe(deep.map);
  expect(deep.bumpScale).toBeCloseTo(0.5 * RELIEF_DEPTH);
  expect(flat.bumpMap).toBeNull();
  surfaces.setRelief(false);
  expect(surfaces.relief).toBe(false);
  expect(deep.bumpMap).toBeNull();
  // Made while off: flat until the relief comes back.
  const later = surfaces.material('wood||||1');
  expect(later.bumpMap).toBeNull();
  surfaces.setRelief(true);
  expect(deep.bumpMap).toBe(deep.map);
  expect(later.bumpMap).toBe(later.map);
  surfaces.dispose();
});

test('GRAPHISME-2 : les sols à motif restent nets au loin en Normal et Qualité, rien de plus en Éco', () => {
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => null }) });
  const surfaces = new SurfaceLibrary();
  const tiles = surfaces.texture('tiles');
  const plaster = surfaces.texture('plaster');
  expect([tiles.anisotropy, plaster.anisotropy]).toEqual([4, 1]);
  const [before, untouched] = [tiles.version, plaster.version];
  surfaces.setRelief(false);
  expect(tiles.anisotropy).toBe(1);
  // Sent again to the GPU: the filtering is read there only.
  expect([tiles.version, plaster.version]).toEqual([before + 1, untouched]);
  expect(surfaces.texture('wood').anisotropy).toBe(1);
  surfaces.setRelief(true);
  expect([tiles.anisotropy, surfaces.texture('wood').anisotropy, plaster.anisotropy]).toEqual([4, 4, 1]);
});
