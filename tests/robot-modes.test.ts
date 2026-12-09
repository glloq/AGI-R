// Modes du robot (ADR 0092) : contrat v44, profils, monde, scène Lab, instantané et rejeu.
import { describe, expect, it } from 'vitest';
import { robotModeCatalog } from '../src/content/capability-catalog';
import { ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { allowedRobotModes, robotModeIds, robotModeRefusal, robotModesSchema, startRobotMode } from '../src/content/robot-modes';
import { robotModesLabRoom } from './fixtures/scenes/robot-modes-lab';
import { simulateTick, replay, roomFingerprint } from '../src/runtime/replay';
import { HEAD, HUMANOID_LIFT, ROBOT_MODES } from '../src/runtime/robot-body';
import { robotDimensions } from '../src/runtime/robot';
import { World } from '../src/runtime/world';
import { animatedRoom, ticks } from './animation-helpers';

const room = (robotModes?: unknown): Room => roomSchema.parse({ ...animatedRoom({ entities: [], links: [] }), ...(robotModes ? { settings: { robotModes } } : {}) });
const all = { allowed: ['compact', 'tall', 'humanoid'], start: 'tall' };
/** Drives straight ahead (the robot faces −z at the spawn) for `count` ticks. */
const ahead = (world: World, count: number) => ticks(world, count, 1, 0);

describe('contrat de données (schéma v44)', () => {
  it('une salle v43 migre sans rien changer d’autre que la version ; même empreinte', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(44);
    const current = room();
    const old = { ...current, schemaVersion: 43 };
    expect(migrateRoom(old)).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
    expect(roomFingerprint(roomSchema.parse(migrateRoom(old)))).toBe(roomFingerprint(current));
  });

  it('modes autorisés : au moins un, chacun une fois, départ parmi eux ; liste fermée', () => {
    const ok = (value: unknown) => robotModesSchema.safeParse(value).success;
    expect(ok(all)).toBe(true);
    expect(ok({ allowed: ['humanoid'] })).toBe(true);
    expect(ok({ allowed: [] })).toBe(false);
    expect(ok({ allowed: ['tall', 'tall'] })).toBe(false);
    expect(ok({ allowed: ['tall'], start: 'compact' })).toBe(false);
    expect(ok({ allowed: ['transform'] })).toBe(false);
    expect(ok({ allowed: ['tall'], extra: 1 })).toBe(false);
  });

  it('sans réglage : le tank debout seul, comme avant v44 ; ordre du sélecteur fixe', () => {
    expect(allowedRobotModes()).toEqual(['tall']);
    expect(startRobotMode()).toBe('tall');
    expect(allowedRobotModes({ allowed: ['humanoid', 'compact'] })).toEqual(['compact', 'humanoid']);
    expect(startRobotMode({ allowed: ['humanoid', 'compact'] })).toBe('compact');
    expect(startRobotMode({ allowed: ['humanoid', 'tall'] })).toBe('tall');
    expect(robotModeCatalog.map(mode => mode.id)).toEqual([...robotModeIds]);
    expect(robotModeRefusal('tall', 'space')).toBe('Tank debout : pas la place de se redresser ici');
  });
});

describe('profils des modes', () => {
  it('compact : tête rentrée, fixe, seulement haut/bas ; humanoïde : yeux à hauteur de table', () => {
    expect(ROBOT_MODES.compact.neck).toEqual({ min: HEAD.min, max: HEAD.min, rest: HEAD.min });
    expect(ROBOT_MODES.compact.aim.yaw).toBe(0);
    expect(ROBOT_MODES.compact.aim.roll).toBe(0);
    expect(ROBOT_MODES.compact.aim.pitch).toBeGreaterThan(0);
    expect(ROBOT_MODES.tall.neck).toEqual({ min: HEAD.min, max: HEAD.max, rest: 0 });
    expect(robotDimensions.eyeHeight + HUMANOID_LIFT).toBeCloseTo(0.76, 5);
  });
});

describe('dans le monde', () => {
  it('une salle sans réglage : tank debout, tout changement de mode refusé, rien de changé', () => {
    const world = new World(room());
    expect(world.robotModes).toEqual(['tall']);
    expect(world.body.mode).toBe('tall');
    expect(world.body.head).toBe(0);
    expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(false);
    expect(world.modeRefusal('compact')).toBe('off');
    expect(world.body.mode).toBe('tall');
    expect(world.snapshot().body.mode).toBeUndefined();
  });

  it('le mode de départ du niveau ; chaque mode règle le cou, la hauteur de collision et la visée', () => {
    const world = new World(room({ allowed: ['compact', 'tall', 'humanoid'], start: 'humanoid' }));
    expect(world.body.mode).toBe('humanoid');
    expect(world.body.head).toBe(HUMANOID_LIFT);
    expect(world.body.height).toBeCloseTo(robotDimensions.height + HUMANOID_LIFT, 6);
    // The neck keys do nothing in a fixed mode.
    expect(world.apply({ type: 'head', direction: 1 })).toBe(false);
    expect(world.apply({ type: 'aim', yaw: 0.8, pitch: 0.3, roll: 0.2 })).toBe(true);
    expect(world.body.aim).toEqual([0.8, 0.3, 0.2]);
    // Compact: the head goes down into the chassis and looks straight ahead, up or down only.
    expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    expect(world.body.head).toBe(HEAD.min);
    expect(world.body.aim).toEqual([0, 0.3, 0]);
    world.apply({ type: 'aim', yaw: 1, pitch: -0.5, roll: 0.4 });
    expect(world.body.aim).toEqual([0, -0.5, 0]);
    expect(world.apply({ type: 'head', direction: 1 })).toBe(false);
    // Tall: as before the modes, the neck moves again.
    expect(world.apply({ type: 'mode', mode: 'tall' })).toBe(true);
    expect(world.body.head).toBe(0);
    expect(world.apply({ type: 'head', direction: 1 })).toBe(true);
  });

  it('scène Lab « modes » : la poutre arrête le tank debout, le compact passe et ne peut pas se redresser dessous', () => {
    const authored = robotModesLabRoom();
    const world = new World(authored);
    expect(world.robotModes).toEqual(['compact', 'tall', 'humanoid']);
    expect(world.body.mode).toBe('tall');
    ahead(world, 120);
    // Stopped by the beam (z = 0, 20 cm deep) before passing under it.
    expect(world.player[2]).toBeGreaterThan(0.1);
    expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    ahead(world, 6);
    expect(Math.abs(world.player[2])).toBeLessThan(0.15);
    // Under the beam: neither the tall tank nor the humanoid fits.
    expect(world.modeRefusal('tall')).toBe('space');
    expect(world.modeRefusal('humanoid')).toBe('space');
    expect(world.apply({ type: 'mode', mode: 'tall' })).toBe(false);
    expect(world.body.mode).toBe('compact');
    ahead(world, 32);
    expect(world.player[2]).toBeLessThan(-1.1);
    expect(world.active('beam-plate')).toBe(true);
    expect(world.apply({ type: 'mode', mode: 'humanoid' })).toBe(true);
  });

  it('instantané et rejeu : le mode est sauvé, restauré et rejoué à l’identique', () => {
    const authored = robotModesLabRoom();
    const world = new World(authored);
    world.apply({ type: 'mode', mode: 'compact' });
    const snapshot = world.snapshot();
    expect(snapshot.body.mode).toBe('compact');
    const restored = World.restore(authored, snapshot)!;
    expect(restored.body.mode).toBe('compact');
    expect(restored.body.head).toBe(HEAD.min);
    // A mode the level does not allow cannot be restored there.
    expect(World.restore(room(), snapshot)).toBeUndefined();
    const entries = [{ tick: 3, actions: [{ type: 'mode', mode: 'compact' } as const] }, { tick: 40, actions: [{ type: 'mode', mode: 'humanoid' } as const] }];
    const live = new World(authored);
    for (let tick = 0; tick < 80; tick++) simulateTick(live, { drive: [1, 0], ...(entries.find(entry => entry.tick === tick) ?? {}) });
    const again = replay(authored, entries.map(entry => ({ ...entry, drive: [1, 0] as const })).concat(
      Array.from({ length: 80 }, (_, tick) => ({ tick, drive: [1, 0] as const, actions: [] })).filter(entry => !entries.some(other => other.tick === entry.tick))), 80);
    expect(again.snapshot()).toEqual(live.snapshot());
  });
});
