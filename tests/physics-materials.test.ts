import { describe, expect, it } from 'vitest';
import { applyFloorPlan, floorPlanRoom, officeFloorPlan } from '../src/content/floor-plan';
import { toKind, toPhysics } from '../src/content/mesh-config';
import { kitPhysics, PHYSICS_HELP, PHYSICS_LABELS, physicsSettings, withPhysics } from '../src/content/physics-authoring';
import {
  combineSurfaces, fitPhysics, NEUTRAL_SURFACE, PHYSICS_MATERIALS, PHYSICS_RANGES, physicsIssues, physicsMaterialIds,
  physicsSchema, resolveBlock, resolveSurface,
} from '../src/content/physics-materials';
import { createPiece } from '../src/content/pieces';
import { ROOM_SCHEMA_VERSION, type Entity } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';

const solid = (extra: Record<string, unknown> = {}) => ({ id: 'objet', label: 'Objet', position: [0, 0.2, 0], size: [0.4, 0.4, 0.4], color: '#888888', solid: true, ...extra }) as unknown as Entity;
const block = (physics?: Record<string, unknown>) => solid({ mechanism: { type: 'push-block', weight: 5 }, ...(physics ? { physics } : {}) });

describe('matériaux physiques (ADR 0132)', () => {
  it('propose les dix presets du cahier, tous dans les bornes du schéma', () => {
    expect([...physicsMaterialIds]).toEqual(['concrete', 'metal', 'polished', 'oily', 'wood', 'rubber', 'ice', 'plastic', 'gravel', 'custom']);
    for (const id of physicsMaterialIds) {
      const preset = PHYSICS_MATERIALS[id];
      for (const key of ['grip', 'friction', 'drag', 'damping', 'rough'] as const) {
        expect(preset[key], `${id}.${key}`).toBeGreaterThanOrEqual(PHYSICS_RANGES[key][0]);
        expect(preset[key], `${id}.${key}`).toBeLessThanOrEqual(PHYSICS_RANGES[key][1]);
      }
      expect(preset.support).toBe(true);
      expect(PHYSICS_LABELS[id].length).toBeGreaterThan(2);
    }
    // Slippery presets slip, grippy ones grip, against the reference.
    expect(PHYSICS_MATERIALS.oily.grip).toBeLessThan(PHYSICS_MATERIALS.polished.grip);
    expect(PHYSICS_MATERIALS.ice.grip).toBeLessThan(PHYSICS_MATERIALS.oily.grip);
    expect(PHYSICS_MATERIALS.rubber.grip).toBeGreaterThan(PHYSICS_MATERIALS.concrete.grip);
    // Every stored key has its tooltip in the inspector.
    for (const key of Object.keys(physicsSchema.shape)) expect(PHYSICS_HELP[key as keyof typeof PHYSICS_HELP], key).toBeTruthy();
  });

  it('résout le béton, déclaré ou non, sur la surface de référence elle-même', () => {
    expect(resolveSurface(undefined)).toBe(NEUTRAL_SURFACE);
    expect(resolveSurface({})).toBe(NEUTRAL_SURFACE);
    expect(resolveSurface({ material: 'concrete' })).toBe(NEUTRAL_SURFACE);
    expect(resolveSurface({ material: 'custom' })).toBe(NEUTRAL_SURFACE);
    expect(resolveSurface({ material: 'concrete', mass: 12 })).toBe(NEUTRAL_SURFACE);
    const tuned = resolveSurface({ material: 'metal', grip: 0.5 });
    expect(tuned).toMatchObject({ grip: 0.5, friction: PHYSICS_MATERIALS.metal.friction, drag: 0, damping: PHYSICS_MATERIALS.metal.damping, rough: PHYSICS_MATERIALS.metal.rough, support: true });
    expect(resolveSurface({ support: false }).support).toBe(false);
  });

  it('combine deux surfaces : la plus glissante décide, les résistances s’ajoutent', () => {
    const both = combineSurfaces(PHYSICS_MATERIALS.rubber, PHYSICS_MATERIALS.oily);
    expect(both.grip).toBe(PHYSICS_MATERIALS.oily.grip);
    expect(both.friction).toBe(PHYSICS_MATERIALS.oily.friction);
    expect(both.drag).toBeCloseTo(0.05, 9);
    expect(both.damping).toBe(PHYSICS_MATERIALS.rubber.damping);
    expect(combineSurfaces(NEUTRAL_SURFACE, NEUTRAL_SURFACE)).toBe(NEUTRAL_SURFACE);
    expect(combineSurfaces({ ...NEUTRAL_SURFACE, drag: 0.6 }, { ...NEUTRAL_SURFACE, drag: 0.6 }).drag).toBe(0.9);
  });

  it('ne stocke que ce qui diffère du preset et des valeurs par défaut', () => {
    const metal = withPhysics(solid(), { material: 'metal' });
    expect(metal.physics).toEqual({ material: 'metal' });
    // The preset's own value is not stored; another one is.
    expect(withPhysics(metal, { grip: PHYSICS_MATERIALS.metal.grip }).physics).toEqual({ material: 'metal' });
    expect(withPhysics(metal, { grip: 0.4 }).physics).toEqual({ material: 'metal', grip: 0.4 });
    // Back to concrete with nothing else: no `physics` at all.
    expect('physics' in withPhysics(metal, { material: 'concrete' })).toBe(false);
    const dynamic = withPhysics(block(), { mass: 12, gravity: true, slide: false, inertia: 0, carry: true, resistance: 0, threshold: 0 });
    expect(dynamic.physics).toEqual({ mass: 12, gravity: true });
    expect(withPhysics(dynamic, { carry: false }).physics).toEqual({ mass: 12, gravity: true, carry: false });
    expect(physicsSchema.safeParse(dynamic.physics).success).toBe(true);
  });

  it('refuse les valeurs hors bornes et les réglages qui ne voudraient rien dire', () => {
    expect(physicsSchema.safeParse({ grip: 3 }).success).toBe(false);
    expect(physicsSchema.safeParse({ mass: 0 }).success).toBe(false);
    expect(physicsSchema.safeParse({ restitution: 0.5 }).success).toBe(false);
    expect(physicsSchema.safeParse({ material: 'lava' }).success).toBe(false);
    expect(physicsIssues(solid({ solid: false, physics: { material: 'ice' } }))).toHaveLength(1);
    expect(physicsIssues(solid({ physics: { mass: 10 } }))).toHaveLength(1);
    expect(physicsIssues(block({ mass: 10 }))).toEqual([]);
    expect(physicsIssues(solid({ solid: false, shape: 'ramp', slope: '-z', physics: { material: 'ice' } }))).toEqual([]);
    expect(physicsIssues(solid({ solid: false, shape: 'ramp', slope: '-z', physics: { support: false } }))).toHaveLength(1);
    const shell = createClosedRoom('physics-issues', 'Refus', { width: 4, depth: 4, height: 2.5 });
    const parsed = roomSchema.safeParse({ ...shell, entities: [...shell.entities, solid({ physics: { mass: 10 } })] });
    expect(parsed.success).toBe(false);
  });

  it('un bloc n’a de dynamique que s’il porte « physics » ; ses valeurs par défaut gardent la poussée d’avant', () => {
    expect(resolveBlock(undefined)).toBeUndefined();
    expect(resolveBlock({ material: 'wood' })).toEqual({ mass: undefined, resistance: 0, threshold: 0, gravity: false, slide: false, inertia: 0, carry: true });
    expect(resolveBlock({ mass: 20, gravity: true, carry: false })).toMatchObject({ mass: 20, gravity: true, carry: false });
  });

  it('l’inspecteur ne montre que ce que le moteur utilise pour l’objet', () => {
    expect(physicsSettings(solid({ solid: false }))).toMatchObject({ surface: false, block: false });
    expect(physicsSettings(solid())).toMatchObject({ surface: true, support: true, block: false });
    expect(physicsSettings(block())).toMatchObject({ surface: true, block: true });
    expect(physicsSettings(solid({ solid: false, shape: 'ramp', slope: '-z' }))).toMatchObject({ surface: true, support: false, block: false });
    expect(physicsSettings(solid({ mechanism: { type: 'conveyor', axis: 'x', speed: 1, acceleration: 2, on: true } }))?.moving).toBe('conveyor');
    expect(physicsSettings(solid({ mechanism: { type: 'elevator', mode: 'auto', travel: 1, speed: 0.5, dwell: 1 } }))?.moving).toBe('elevator');
  });

  it('une conversion retire les propriétés qui ne veulent plus rien dire', () => {
    const heavy = block({ material: 'metal', mass: 30, gravity: true });
    // A block made static keeps its surface, not its dynamics.
    expect(toPhysics(heavy, 'static').physics).toEqual({ material: 'metal' });
    // A solid made visual has no surface any more.
    expect('physics' in toKind(solid({ physics: { material: 'ice' } }), 'visual')).toBe(false);
    expect(fitPhysics(heavy)).toBe(heavy);
    expect(fitPhysics(solid({ physics: { mass: 5 } })).physics).toBeUndefined();
  });

  it('un asset du kit ajouté depuis le catalogue arrive avec son matériau', () => {
    const shell = createClosedRoom('physics-kit', 'Kit', { width: 6, depth: 6, height: 2.5 });
    for (const [asset, material] of Object.entries(kitPhysics)) {
      const piece = createPiece(shell, `kit:${asset}`);
      if (piece.solid) expect(piece.physics, asset).toEqual({ material });
      else expect(piece.physics, asset).toBeUndefined();
      expect(roomSchema.safeParse({ ...shell, entities: [...shell.entities, piece] }).success, asset).toBe(true);
    }
    expect(createPiece(shell, 'kit:platform-block').physics).toEqual({ material: 'metal' });
    // Finalisation (docs/103): a chair is wooden when it is solid.
    const chair = createPiece(shell, 'kit:chair');
    if (chair.solid) expect(chair.physics).toEqual({ material: 'wood' });
  });

  it('le matériau d’un sol du plan survit à la reconstruction du plan', () => {
    const room = floorPlanRoom(officeFloorPlan(), 'etage', 'Étage');
    const floor = room.entities.find(entity => entity.structure === 'floor')!;
    const oiled = roomSchema.parse({ ...room, entities: room.entities.map(entity => (entity === floor ? withPhysics(entity, { material: 'oily' }) : entity)) });
    // The plan redraws everything it owns: a narrower first door.
    const plan = oiled.floorPlan!;
    const rebuilt = applyFloorPlan(oiled, { ...plan, doors: plan.doors.map((door, index) => (index === 0 ? { ...door, width: door.width - 0.1 } : door)) });
    expect(rebuilt.entities.find(entity => entity.id === floor.id)!.physics).toEqual({ material: 'oily' });
    // The other floors keep none.
    expect(rebuilt.entities.filter(entity => entity.structure === 'floor' && entity.physics)).toHaveLength(1);
  });

  it('migre un document v59 sans rien y changer d’autre que sa version', () => {
    const shell = createClosedRoom('physics-v59', 'Ancienne salle', { width: 4, depth: 4, height: 2.5 });
    const old = { ...JSON.parse(JSON.stringify({ ...shell, entities: [...shell.entities, block()] })), schemaVersion: 59 };
    const migrated = roomSchema.parse(old);
    expect(migrated.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(60);
    expect(migrated.entities.every(entity => entity.physics === undefined)).toBe(true);
    expect(migrated).toEqual(roomSchema.parse({ ...old, schemaVersion: ROOM_SCHEMA_VERSION }));
  });
});
