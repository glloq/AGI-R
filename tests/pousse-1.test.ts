// Lot POUSSE-1 (greg 2026-12-21): small props of the kit pushed by R-01, their presets, the budget per room.
import { describe, expect, it } from 'vitest';
import { kitAssetFits } from '../src/content/asset-kit';
import { handlingRefusals } from '../src/content/handling';
import { toPhysics } from '../src/content/mesh-config';
import { pushPreset, pushPresetAssets, PUSHED_PER_ROOM } from '../src/content/push-presets';
import { compileLevel } from '../src/content/level-manifest';
import { complexeAccueilRoom } from './fixtures/maps/complexe-valides-accueil';
import { CONES } from './fixtures/maps/complexe-valides-accueil/75-cones';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity } from '../src/content/room';
import { World } from '../src/runtime/world';
import { at, directAccueil, settle } from './complexe-kit';

describe('POUSSE-1 : petits objets poussables', () => {
  it('chaque préréglage vaut pour un objet du kit qui accepte d’être poussé', () => {
    expect(pushPresetAssets.length).toBeGreaterThan(20);
    for (const asset of pushPresetAssets) expect(kitAssetFits(asset, 'push-block'), asset).toBe(true);
    expect(pushPreset('traffic-cone')).toEqual({ material: 'plastic', mass: 2, gravity: true });
    expect(pushPreset('cargo-crate')).toBeUndefined();
  });

  it('un cône du catalogue (sans collision) se coche « Poussable » et garde son modèle', () => {
    const cone: Entity = { id: 'c', label: 'Cône', position: [0, 0.25, 0], size: [0.3, 0.5, 0.3], color: '#f07a2a', solid: false, model: 'traffic-cone' };
    expect(handlingRefusals(cone)).toEqual({});
    const pushed = toPhysics(cone, 'dynamic');
    expect(pushed).toMatchObject({ solid: true, model: 'traffic-cone', mechanism: { type: 'push-block', weight: 2 }, physics: { material: 'plastic', mass: 2, gravity: true } });
    // Unticked: decor again, the material kept, the block's dynamics dropped.
    const back = toPhysics(pushed, 'static');
    expect(back.mechanism).toBeUndefined();
    expect(back.physics).toEqual({ material: 'plastic' });
    // Any prop is offered since PORTER-1, and keeps its look.
    expect(toPhysics({ ...cone, model: 'shelf' }, 'dynamic').model).toBe('shelf');
  });

  it('au-delà de 15 objets poussables dans une pièce, l’analyse prévient', () => {
    const room = complexeAccueilRoom();
    const alert = (entities: Entity[]) => compileLevel({ ...room, entities }).alerts.filter(item => item.text.includes('objets poussables'));
    expect(alert(room.entities)).toEqual([]);
    const many = Array.from({ length: PUSHED_PER_ROOM + 1 }, (_, index): Entity => ({
      id: `k${index}`, label: 'Cône', position: [1 + (index % 8) * 0.5, 0.25, 1 + Math.floor(index / 8) * 0.5], size: [0.3, 0.5, 0.3], color: '#f07a2a', solid: true,
      model: 'traffic-cone', mechanism: { type: 'push-block', weight: 2 }, physics: { material: 'plastic', mass: 2, gravity: true },
    }));
    const found = alert([...room.entities.filter(entity => entity.mechanism?.type !== 'push-block'), ...many]);
    expect(found).toHaveLength(1);
    expect(found[0]!.text).toContain('Accueil : 16 objets poussables');
  });

  it('Complexe : R-01 pousse un cône du hall', () => {
    const room = roomSchema.parse(complexeAccueilRoom());
    for (const id of CONES) expect(room.entities.find(entity => entity.id === id)).toMatchObject({ model: 'traffic-cone', mechanism: { type: 'push-block' } });
    const world = new World(directAccueil());
    const cone = world.bodies.find(body => body.id === CONES[1])!;
    const start = [...world.position(cone)];
    // Behind the middle cone (z 2,2), heading north (towards −z).
    at(world, start[0]!, 3.2, 0);
    settle(world);
    for (let tick = 0; tick < 90; tick++) world.drive(1, 0, 1 / 30);
    const end = world.position(cone);
    expect(start[2]! - end[2]).toBeGreaterThan(0.3);
    expect(end[1]).toBeCloseTo(start[1]!, 2);
  });
});
