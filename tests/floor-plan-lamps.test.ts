import { describe, expect, it } from 'vitest';
import { applyFloorPlan, checkFloorPlan, editLamp, floorPlanRoom, LAMP_LOOK_SPECS, moveRoom, ownRoomLamps, planLamps, roomLampLook, roomLights, singleRoomPlan, type LampLook } from '../src/content/floor-plan';
import { placeLamp } from '../src/content/floor-plan-ops';
import { kitAssetFits, type KitAssetId } from '../src/content/asset-kit';
import { kitAssets } from '../src/content/kit-catalog';
import { floorPlanSchema, ROOM_SCHEMA_VERSION, type FloorPlan } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';

/** A lit office 8 × 6 m (x −4..4, z −3..3) and an unlit store east of it. */
const plan = (): FloorPlan => {
  const base = singleRoomPlan(8, 6);
  return floorPlanSchema.parse({
    ...base,
    rooms: [{ ...base.rooms[0]!, id: 'bureau', label: 'Bureau', theme: 'office', lights: true }, { ...base.rooms[0]!, id: 'reserve', label: 'Réserve', x: 4, width: 4, theme: 'storage' }],
    doors: [{ id: 'p', x: 4, z: 0, kind: 'passage' }],
  });
};
const placed = (result: ReturnType<typeof placeLamp>) => {
  if ('reason' in result) throw new Error(result.reason);
  return result;
};

describe('lampes du plan (ADR 0085)', () => {
  it('chaque modèle est une lampe du kit qui éclaire', () => {
    for (const [look, spec] of Object.entries(LAMP_LOOK_SPECS)) {
      if (!spec.model) continue;
      expect(kitAssets[spec.model as KitAssetId], look).toBeDefined();
      expect(kitAssetFits(spec.model as KitAssetId, 'light'), look).toBe(true);
    }
  });

  it('une lampe posée dans une pièce : son modèle, au plafond, dans la lumière du style de la pièce', () => {
    const { plan: next, entity } = placed(placeLamp(plan(), [6, -1], 'cone'));
    expect(entity).toBe('plan-lamp-lampe-1');
    expect(checkFloorPlan(next)).toEqual([]);
    const light = roomLights(next).find(item => item.id === entity)!;
    expect(light).toMatchObject({ model: 'pendant-cone', structure: 'light', solid: false, color: '#fff0d0', mechanism: { type: 'light', style: 'bulb', on: true } });
    // Its top touches the ceiling.
    expect(light.position[1] + light.size[1] / 2).toBeCloseTo(next.height, 3);
    // Without a look: the lamp of the room's style (a bulb in the store), as the generated ones.
    const themed = placed(placeLamp(plan(), [6, 1]));
    expect(roomLights(themed.plan).find(item => item.id === themed.entity)).toMatchObject({ mechanism: { style: 'bulb' } });
    expect(roomLights(themed.plan).find(item => item.id === themed.entity)!.model).toBeUndefined();
  });

  it('refuse une lampe hors des pièces ou au-dessus d’un pilier', () => {
    expect(placeLamp(plan(), [12, 0])).toEqual({ reason: 'La lampe est hors des pièces.' });
    const pillared = floorPlanSchema.parse({ ...plan(), pillars: [{ id: 'c', x: 6, z: 0, size: 0.4 }] });
    expect(placeLamp(pillared, [6, 0])).toEqual({ reason: 'La lampe est au-dessus d’un pilier.' });
    const outside = floorPlanSchema.parse({ ...plan(), lamps: [{ id: 'x', x: 20, z: 0 }] });
    expect(checkFloorPlan(outside)).toContain('La lampe 1 est hors des pièces.');
  });

  it('changer une lampe générée rend celles de sa pièce posées, à leur place, sans changer les autres', () => {
    const before = plan();
    const generated = planLamps(before).filter(item => item.room === 'bureau');
    expect(generated.length).toBeGreaterThan(1);
    const { plan: owned, owned: map } = ownRoomLamps(before, 'bureau');
    expect(owned.rooms[0]!.lights).toBe(false);
    expect(owned.lamps.map(item => [item.x, item.z])).toEqual(generated.map(item => [item.x, item.z]));
    // The same light, under its new id: same place, same look.
    const was = roomLights(before);
    const now = roomLights(owned);
    expect(now).toHaveLength(was.length);
    expect(now.map(item => item.position)).toEqual(was.map(item => item.position));
    expect(map.get(generated[0]!.entity)).toBe('lampe-1');

    const edited = editLamp(before, generated[1]!.entity, item => ({ ...item, look: 'panel' }));
    expect(edited.entity).toBe('plan-lamp-lampe-2');
    expect(roomLights(edited.plan).find(item => item.id === edited.entity)!.model).toBe('led-panel');
    const removed = editLamp(before, generated[0]!.entity, () => undefined);
    expect(removed.entity).toBeUndefined();
    expect(roomLights(removed.plan)).toHaveLength(was.length - 1);
  });

  it('tourner une réglette, une même lampe pour toute la pièce, la pièce qui bouge emporte ses lampes', () => {
    const { plan: next, entity } = placed(placeLamp(plan(), [6, -1], 'tubes'));
    const turned = editLamp(next, entity, item => ({ ...item, turn: true }));
    const light = roomLights(turned.plan).find(item => item.id === entity)!;
    expect(light.size[2]).toBeGreaterThan(light.size[0]);
    const globes = roomLampLook(plan(), 'bureau', 'globe');
    expect(roomLights(globes).filter(item => item.label.endsWith('Bureau')).every(item => item.model === 'pendant-globe')).toBe(true);
    const moved = moveRoom(next, 'reserve', 5, -3);
    expect(moved.lamps[0]).toMatchObject({ x: 7, z: -1 });
  });

  it('les lampes passent dans la salle construite ; une salle v37 migre sans changement', () => {
    const { plan: next } = placed(placeLamp(plan(), [6, -1], 'cage'));
    const room = floorPlanRoom(next, 'r', 'R');
    const built = applyFloorPlan(room, next);
    expect(built.entities.find(item => item.id === 'plan-lamp-lampe-1')?.model).toBe('cage-lamp');
    const old = { ...room, schemaVersion: 37 };
    const migrated = roomSchema.parse(migrateRoom(old));
    expect(migrated.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(38);
    expect(migrated.floorPlan).toEqual(room.floorPlan);
    expect(() => floorPlanSchema.parse({ ...next, lamps: [{ id: 'l', x: 0, z: 0, look: 'chandelier' as LampLook }] })).toThrow();
  });
});
