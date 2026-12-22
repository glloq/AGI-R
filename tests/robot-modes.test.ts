// Modes du robot (ADR 0092) : contrat v44, profils, monde, scène Lab, instantané et rejeu.
import { describe, expect, it } from 'vitest';
import { robotModeCatalog } from '../src/content/capability-catalog';
import { ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { allowedRobotModes, robotModeIds, robotModeRefusal, robotModesSchema, startRobotMode } from '../src/content/robot-modes';
import { robotModesLabRoom } from './fixtures/scenes/robot-modes-lab';
import { simulateTick, replay, roomFingerprint } from '../src/runtime/replay';
import { aimRange, clampAimFor, HEAD, HUMANOID_HEAD, HUMANOID_LIFT, ROBOT_MODES } from '../src/runtime/robot-body';
import { robotDimensions } from '../src/runtime/robot';
import { headSight } from '../src/runtime/head-sight';
import { robotLampEmitter } from '../src/runtime/lighting';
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

  it('sans réglage : le tank debout, et le compact qui existe partout (réponse 343) ; ordre du sélecteur fixe', () => {
    expect(allowedRobotModes()).toEqual(['compact', 'tall']);
    expect(allowedRobotModes({ allowed: ['humanoid'] })).toEqual(['compact', 'humanoid']);
    expect(startRobotMode()).toBe('tall');
    expect(allowedRobotModes({ allowed: ['humanoid', 'compact'] })).toEqual(['compact', 'humanoid']);
    expect(startRobotMode({ allowed: ['humanoid', 'compact'] })).toBe('compact');
    expect(startRobotMode({ allowed: ['humanoid', 'tall'] })).toBe('tall');
    expect(robotModeCatalog.map(mode => mode.id)).toEqual([...robotModeIds]);
    expect(robotModeRefusal('tall', 'space')).toBe('Tank debout : pas la place de se redresser ici');
  });
});

describe('profils des modes', () => {
  it('compact : tête repliée à l’avant, fixe, 30° en bas, 85° en haut, 12° de côté ; humanoïde : yeux à hauteur de table', () => {
    expect(ROBOT_MODES.compact.neck).toEqual({ min: HEAD.min, max: HEAD.min, rest: HEAD.min });
    expect(ROBOT_MODES.compact.folded).toBe(true);
    expect(ROBOT_MODES.compact.ahead).toBeGreaterThan(0.1);
    expect(ROBOT_MODES.tall.folded).toBe(false);
    const degrees = (value: number) => Math.round(value * 180 / Math.PI);
    const range = aimRange('compact');
    expect(range.pitch.map(degrees)).toEqual([-30, 85]);
    expect(range.yaw.map(degrees)).toEqual([-12, 12]);
    expect(range.roll).toEqual([-0, 0]);
    expect(clampAimFor('compact', [1, -1, 0.5])).toEqual([0.209, -0.524, 0]);
    expect(clampAimFor('compact', [0, 1.6, 0])).toEqual([0, 1.484, 0]);
    // Standing, the head still bounds both ways alike.
    // greg (2026-12-14): the raised head looks 50° down and up to 80° (the ceiling).
    expect(clampAimFor('tall', [0, -1, 0])).toEqual([0, -0.873, 0]);
    expect(clampAimFor('tall', [0, 1.6, 0])).toEqual([0, 1.396, 0]);
    expect(ROBOT_MODES.tall.neck).toEqual({ min: HEAD.min, max: HEAD.max, rest: HEAD.step });
    expect(robotDimensions.eyeHeight + HUMANOID_LIFT).toBeCloseTo(0.76, 5);
  });
});

describe('dans le monde', () => {
  it('une salle sans réglage : tank debout au départ ; le compact toujours permis, l’humanoïde refusé', () => {
    const world = new World(room());
    expect(world.robotModes).toEqual(['compact', 'tall']);
    expect(world.body.mode).toBe('tall');
    expect(world.body.head).toBe(HEAD.step);
    expect(world.snapshot().body.mode).toBeUndefined();
    expect(world.apply({ type: 'mode', mode: 'humanoid' })).toBe(false);
    expect(world.modeRefusal('humanoid')).toBe('off');
    expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    expect(world.body.mode).toBe('compact');
  });

  it('le mode de départ du niveau ; chaque mode règle le cou, la hauteur de collision et la visée', () => {
    const world = new World(room({ allowed: ['compact', 'tall', 'humanoid'], start: 'humanoid' }));
    expect(world.body.mode).toBe('humanoid');
    expect(world.body.head).toBeCloseTo(HUMANOID_HEAD, 6);
    expect(world.body.height).toBeCloseTo(robotDimensions.height + HUMANOID_HEAD, 6);
    // RIG-15 (greg 2026-12-22): in humanoid, H and B move the head again: seven notches up, one down.
    expect(HUMANOID_HEAD - HUMANOID_LIFT).toBeCloseTo(5 * HEAD.step, 6);
    for (let i = 0; i < 7; i++) expect(world.apply({ type: 'head', direction: 1 })).toBe(true);
    expect(world.apply({ type: 'head', direction: 1 })).toBe(false);
    expect(world.body.head).toBeCloseTo(HUMANOID_HEAD + 7 * HEAD.step, 6);
    for (let i = 0; i < 8; i++) expect(world.apply({ type: 'head', direction: -1 })).toBe(true);
    expect(world.apply({ type: 'head', direction: -1 })).toBe(false);
    expect(world.body.head).toBeCloseTo(HUMANOID_HEAD - HEAD.step, 6);
    expect(world.apply({ type: 'aim', yaw: 0.8, pitch: 0.3, roll: 0.2 })).toBe(true);
    expect(world.body.aim).toEqual([0.8, 0.3, 0.2]);
    // Compact: the head folds down on the front (ADR 0150): 12° aside, 30° down at most, no lean.
    expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    expect(world.body.head).toBe(HEAD.min);
    expect(world.body.aim).toEqual([0.209, 0.3, 0]);
    world.apply({ type: 'aim', yaw: 1, pitch: -0.7, roll: 0.4 });
    expect(world.body.aim).toEqual([0.209, -0.524, 0]);
    expect(world.apply({ type: 'head', direction: 1 })).toBe(false);
    // Tall: as before the modes, the neck moves again.
    expect(world.apply({ type: 'mode', mode: 'tall' })).toBe(true);
    expect(world.body.head).toBe(HEAD.step);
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

describe('tête repliée (ADR 0150)', () => {
  it('l’œil et la lampe sont à l’avant du tank, dans le sens de la marche', () => {
    const sight = headSight([1, 0, 2], Math.PI / 2, HEAD.min, [0.2, 0, 0], ROBOT_MODES.compact.ahead);
    // Heading π/2 points towards −X: the eye is in front, not turned by the head yaw.
    expect(sight.eye[0]).toBeCloseTo(1 - ROBOT_MODES.compact.ahead, 9);
    expect(sight.eye[2]).toBeCloseTo(2, 9);
    expect(sight.eye[1]).toBeCloseTo(robotDimensions.eyeHeight + HEAD.min, 9);
    const lamp = robotLampEmitter([1, 0, 2], Math.PI / 2, HEAD.min, [0, 0, 0], ROBOT_MODES.compact.ahead);
    expect(lamp.origin[0]).toBeLessThan(1 - ROBOT_MODES.compact.ahead);
  });
});
