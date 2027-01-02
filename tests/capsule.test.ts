import { expect, test } from 'vitest';
import fixture from './e2e/fixtures/salles/capsule.json';
import { buildKitAsset } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { CAPSULE_LIGHTING, capsuleLampLevel, CAPSULE_BATTERY, CAPSULE_DOCK, CAPSULE_REFERENCE, CAPSULE_SIZE, capsuleScale, withCapsuleBattery, capsuleBodies, capsuleDock, capsuleExitHeading, capsuleFromWorld, capsulePose, capsuleRecharges, capsuleToWorld, capsuleTransfer, insideCapsule, onCapsuleContacts } from '../src/content/capsule';
import { roomSchema } from '../src/content/room-migrations';
import { createPiece } from '../src/content/pieces';
import { robotDimensions } from '../src/runtime/robot';
import { HEAD } from '../src/runtime/robot-body';

/** The capsule's test room (tests/e2e/fixtures/salles/capsule.json), a fresh copy each time. */
const capsuleLabRoom = () => roomSchema.parse(structuredClone(fixture));
import { World } from '../src/runtime/world';
import { objectTriggers, triggerChoice, triggerText } from '../src/content/reaction-words';

const tick = (world: World, ticks: number, throttle = 0, steering = 0) => {
  for (let i = 0; i < ticks; i++) world.drive(throttle, steering, 1 / 30);
};
const entity = (id: string) => capsuleLabRoom().entities.find(item => item.id === id)!;

test('repère de la capsule : aller-retour monde ↔ modèle, quart de tour, cap de sortie', () => {
  for (const id of ['capsule-depart', 'capsule-station']) {
    const capsule = entity(id);
    const point = [0.3, 0.2, -0.4];
    const back = capsuleFromWorld(capsule, capsuleToWorld(capsule, point));
    back.forEach((value, axis) => expect(value).toBeCloseTo(point[axis]!, 9));
  }
  // The station turned a quarter: its exit (+Z of the model) points towards +X.
  const station = entity('capsule-station');
  const exit = capsuleToWorld(station, [0, 0, 1]);
  expect(exit[0]).toBeGreaterThan(station.position[0]);
  expect(exit[2]).toBeCloseTo(station.position[2], 9);
  // Heading −π/2 drives towards +X (the world's convention: 0 towards −Z, `atan2(−x, −z)`).
  expect(capsuleExitHeading(station)).toBeCloseTo(-Math.PI / 2, 9);
  expect(capsuleExitHeading(entity('capsule-depart'))).toBeCloseTo(Math.PI, 9);
});

test('poses : façade seule ou ouverture totale, comme la maquette V4', () => {
  expect(capsulePose('facade', 1)).toEqual({ lift: 0, angle: 0, flap: 100 });
  const full = capsulePose('full', 1);
  expect(full.lift).toBeCloseTo(0.48, 9);
  expect(full.angle).toBeCloseTo(68, 9);
  expect(full.flap).toBeCloseTo(55, 9);
  expect(capsulePose('full', 0)).toEqual({ lift: 0, angle: 0, flap: 0 });
});

test('corps de collision : parois, plancher, rampe, façade et capot ouvrants', () => {
  const start = capsuleBodies(entity('capsule-depart'));
  expect(start).toHaveLength(7);
  expect(start.every(body => body.id === 'capsule-depart')).toBe(true);
  expect(start.filter(body => body.mechanism?.type === 'door')).toHaveLength(2);
  expect(start.filter(body => body.shape === 'ramp')).toHaveLength(1);
  // Facade only: the lid stays a fixed body.
  expect(capsuleBodies(entity('capsule-station')).filter(body => body.mechanism?.type === 'door')).toHaveLength(1);
});

test('transfert d’énergie : jamais plus que ce qui manque ni que la réserve, plein en 8 s', () => {
  expect(capsuleTransfer(30, 0, 1000, 8, 1)).toBeCloseTo(30 / 8, 9);
  expect(capsuleTransfer(30, 29, 1000, 8, 1)).toBeCloseTo(1, 9);
  expect(capsuleTransfer(30, 0, 2, 8, 1)).toBeCloseTo(2, 9);
  expect(capsuleTransfer(30, 0, 0, 8, 1)).toBe(0);
  expect(capsuleRecharges(100000, 30)).toBe(3333);
});

test('un niveau sans capsule garde son départ', () => {
  const room = capsuleLabRoom();
  const plain = roomSchema.parse({ ...room, entities: room.entities.filter(item => item.mechanism?.type !== 'capsule') });
  const world = new World(plain);
  expect(world.player).toEqual(plain.spawn);
  expect(world.capsules.starting).toBeUndefined();
});

test('R-01 démarre dans sa capsule fermée, l’avance l’ouvre, puis il sort', () => {
  const world = new World(capsuleLabRoom());
  const capsule = entity('capsule-depart');
  const dock = capsuleDock(capsule);
  world.player.forEach((value, axis) => expect(value).toBeCloseTo(dock[axis]!, 9));
  expect(world.heading).toBeCloseTo(Math.PI, 9);
  expect(world.capsules.starting).toBe('closed');
  expect(world.active('capsule-depart')).toBe(false);
  expect(world.active('capsule-station')).toBe(true);
  const charge = world.body.charge;
  // Waiting costs nothing, and the lamp is refused until R-01 has the controls.
  tick(world, 60);
  expect(world.apply({ type: 'lamp' })).toBe(false);
  expect(world.body.charge).toBe(charge);
  // Driving opens it; the robot does not go through the closed facade while it opens.
  tick(world, 10, 1);
  expect(world.capsules.starting).toBe('opening');
  world.player.forEach((value, axis) => expect(value).toBeCloseTo(dock[axis]!, 9));
  tick(world, 60);
  expect(world.capsules.starting).toBeUndefined();
  expect(world.active('capsule-depart')).toBe(true);
  // Out down the ramp, onto the floor of the hangar.
  tick(world, 45, 1);
  expect(insideCapsule(capsule, world.player)).toBe(false);
  expect(world.player[1]).toBeCloseTo(0, 6);
  expect(world.player[2]).toBeGreaterThan(capsule.position[2] + capsule.size[2] / 2);
});

test('le clic ouvre aussi la capsule, une seule fois', () => {
  const world = new World(capsuleLabRoom());
  expect(world.apply({ type: 'capsule-start' })).toBe(true);
  expect(world.apply({ type: 'capsule-start' })).toBe(false);
  tick(world, 60);
  expect(world.capsules.starting).toBeUndefined();
});

test('recharge sur les contacts, à l’arrêt, prise sur la réserve ; interrompue en roulant', () => {
  const world = new World(capsuleLabRoom());
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  const capsule = entity('capsule-depart');
  world.body.charge = 6;
  expect(onCapsuleContacts(capsule, world.player)).toBe(true);
  tick(world, 30);
  expect(world.charging).toBe('capsule-depart');
  expect(world.body.charge!).toBeCloseTo(6 + 30 / 8, 6);
  expect(world.capsules.state('capsule-depart')!.reserve).toBeCloseTo(120 - 30 / 8, 6);
  tick(world, 30 * 8);
  expect(world.body.charge).toBeCloseTo(30, 6);
  expect(world.capsules.state('capsule-depart')!.reserve).toBeCloseTo(96, 6);
  expect(world.charging).toBeUndefined();
  // Energy is conserved: what R-01 holds plus the reserve never grows.
  world.body.charge = 0.5 + 0;
  const before = world.body.charge + world.capsules.state('capsule-depart')!.reserve;
  tick(world, 20, 1);
  expect(world.charging).toBeUndefined();
  expect(world.body.charge! + world.capsules.state('capsule-depart')!.reserve).toBeLessThanOrEqual(before + 1e-9);
});

test('Orchestrer entend la capsule : « commence à recharger R-01 » puis « batterie pleine » (réponse 344)', () => {
  const room = capsuleLabRoom();
  const counter = (id: string) => ({ id, label: id, kind: 'counter' as const, max: 99 });
  const parsed = roomSchema.parse({
    ...room,
    memories: [counter('debut'), counter('plein')],
    reactions: [
      { id: 'debut', label: 'Recharge', when: [{ on: 'capsule', entity: 'capsule-depart', event: 'charging' }], do: [{ do: 'add-memory', memory: 'debut', value: 1 }] },
      { id: 'plein', label: 'Pleine', when: [{ on: 'capsule', entity: 'capsule-depart', event: 'charged' }], do: [{ do: 'add-memory', memory: 'plein', value: 1 }] },
    ],
  });
  const world = new World(parsed);
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  world.body.charge = 28;
  tick(world, 10);
  expect(world.charging).toBe('capsule-depart');
  expect([world.signalValue('debut'), world.signalValue('plein')]).toEqual([1, 0]);
  tick(world, 30 * 2);
  expect(world.body.charge).toBeCloseTo(30, 6);
  expect([world.signalValue('debut'), world.signalValue('plein')]).toEqual([1, 1]);
  // Full: no more event while it stays docked.
  tick(world, 30);
  expect([world.signalValue('debut'), world.signalValue('plein')]).toEqual([1, 1]);
  // A new stay after a drop starts again.
  world.body.charge = 29;
  tick(world, 30 * 2);
  expect([world.signalValue('debut'), world.signalValue('plein')]).toEqual([2, 2]);
});

test('Orchestrer propose et lit les deux déclencheurs de la capsule', () => {
  const room = capsuleLabRoom();
  const capsule = room.entities.find(item => item.id === 'capsule-depart')!;
  const choices = objectTriggers(capsule).filter(choice => choice.value.startsWith('capsule-'));
  expect(choices.map(choice => choice.label)).toEqual(['commence à recharger R-01', 'a rechargé R-01 (batterie pleine)']);
  const trigger = choices[1]!.make();
  expect(trigger).toEqual({ on: 'capsule', entity: 'capsule-depart', event: 'charged' });
  expect(triggerChoice(trigger)).toBe('capsule-charged');
  expect(triggerText(room, trigger)).toMatch(/a rechargé R-01 \(batterie pleine\)$/);
});

test('un déclencheur de capsule qui nomme autre chose qu’une capsule est refusé', () => {
  const room = capsuleLabRoom();
  const other = room.entities.find(item => item.mechanism && item.mechanism.type !== 'capsule');
  const id = other?.id ?? 'absent';
  expect(() => roomSchema.parse({ ...room, reactions: [{ id: 'x', label: 'X', when: [{ on: 'capsule', entity: id, event: 'charging' }], do: [{ do: 'wait', seconds: 1 }] }] })).toThrow(/capsule absente/);
});

test('une réserve vide ne recharge plus, et l’instantané garde la réserve et la phase', () => {
  const room = capsuleLabRoom();
  const start = room.entities.find(item => item.id === 'capsule-depart')!;
  if (start.mechanism?.type === 'capsule') start.mechanism.reserve = 10;
  const world = new World(roomSchema.parse(room));
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  world.body.charge = 0.001 + 5;
  tick(world, 30 * 5);
  expect(world.capsules.state('capsule-depart')!.reserve).toBeCloseTo(0, 9);
  expect(world.body.charge).toBeCloseTo(15.001, 6);
  const snapshot = JSON.parse(JSON.stringify(world.snapshot()));
  expect(snapshot.capsules['capsule-depart'].phase).toBe('open');
  const restored = World.restore(roomSchema.parse(room), snapshot)!;
  expect(restored.capsules.state('capsule-depart')!.reserve).toBeCloseTo(0, 9);
  expect(restored.capsules.starting).toBeUndefined();
  expect(World.restore(roomSchema.parse(room), { ...snapshot, capsules: { 'capsule-depart': { phase: 'open', progress: 0.5, reserve: 0 }, 'capsule-station': snapshot.capsules['capsule-station'] } })).toBeUndefined();
});

test('une seule capsule de départ par niveau', () => {
  const room = capsuleLabRoom();
  const station = room.entities.find(item => item.id === 'capsule-station')!;
  if (station.mechanism?.type === 'capsule') station.mechanism.start = true;
  expect(roomSchema.safeParse(room).success).toBe(false);
});

test('un mode trop haut pour la capsule cède la place, puis revient une fois dehors', () => {
  const room = capsuleLabRoom();
  const world = new World(roomSchema.parse({ ...room, settings: { ...room.settings, robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: 'humanoid' } } }));
  expect(world.body.mode).toBe('tall');
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  tick(world, 60, 1);
  expect(world.body.mode).toBe('humanoid');
});

test('une première capsule posée donne une batterie à R-01, une seule fois', () => {
  const room = capsuleLabRoom();
  const plain = { ...room, battery: undefined, entities: room.entities.filter(item => item.mechanism?.type !== 'capsule') };
  const placed = withCapsuleBattery(plain, { ...plain, entities: room.entities });
  expect(placed.battery).toEqual(CAPSULE_BATTERY);
  // The author then removes the battery: a later edit keeps it off.
  const off = { ...placed, battery: undefined };
  expect(withCapsuleBattery(off, { ...off }).battery).toBeUndefined();
  // A battery already set stays as it is.
  expect(withCapsuleBattery(plain, room).battery).toEqual(room.battery);
});

test('caisse de capsule en décor : 30 triangles, comme la variante de la maquette V4', async () => {
  await loadKitAssets(['capsule-crate']);
  const crate = buildKitAsset('capsule-crate', { size: [0.855, 0.675, 0.9], color: '#d8d2bf' });
  expect(crate.body.triangles + crate.light.triangles).toBe(30);
});

test('caisse de capsule ouverte : vide, sans face avant, le panneau relevé (greg, 2027-01-02)', async () => {
  await loadKitAssets(['capsule-crate-open']);
  const [w, h, d] = [0.57, 0.56, 0.96];
  const { body } = buildKitAsset('capsule-crate-open', { size: [w, h, d], color: '#d8d2bf' });
  expect(body.triangles).toBeLessThan(150);
  // Nothing drawn in the middle of the box, from its back wall to beyond the front.
  const inside = ([x, y, z]: readonly number[]) => Math.abs(x!) < 0.4 * w && y! > -0.28 * h && y! < 0.25 * h && z! > -0.42 * d;
  const corners = Array.from({ length: body.positions.length / 3 }, (_, k) => body.positions.slice(k * 3, k * 3 + 3));
  expect(corners.filter(inside)).toEqual([]);
});

/** The test room with its start capsule opening only at the front (ADR 0150). */
const facadeStart = (robotModes?: { allowed: ('compact' | 'tall' | 'humanoid')[]; start: 'compact' | 'tall' | 'humanoid' }) => {
  const room = capsuleLabRoom();
  const start = room.entities.find(item => item.id === 'capsule-depart')!;
  if (start.mechanism?.type === 'capsule') start.mechanism.opening = 'facade';
  return roomSchema.parse(robotModes ? { ...room, settings: { ...room.settings, robotModes } } : room);
};

test('capsule ouverte en façade : R-01 en sort tête repliée (compact), en vue robot, puis se redresse', () => {
  const world = new World(facadeStart({ allowed: ['compact', 'tall'], start: 'tall' }));
  expect(world.body.mode).toBe('compact');
  expect(world.body.aim).toEqual([0, -0.524, 0]);
  expect(world.capsuleView).toBe(true);
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  tick(world, 75, 1);
  expect(insideCapsule(entity('capsule-depart'), world.player, 0.25)).toBe(false);
  expect(world.capsuleView).toBe(false);
  expect(world.body.mode).toBe('tall');
  // The full capsule keeps the outside shot: no robot view held there.
  expect(new World(capsuleLabRoom()).capsuleView).toBe(false);
});

test('capsule ouverte en façade sans réglage des modes : le compact existe partout (réponse 343), R-01 sort replié', () => {
  const world = new World(facadeStart());
  expect(world.body.mode).toBe('compact');
  expect(world.capsuleView).toBe(true);
});

test('capsule ouverte en façade, « Se relever à la sortie » décoché : R-01 reste replié, vu par ses yeux (CX-2, réponse 500)', () => {
  const room = facadeStart({ allowed: ['compact', 'tall'], start: 'tall' });
  const start = room.entities.find(item => item.id === 'capsule-depart')!;
  if (start.mechanism?.type === 'capsule') start.mechanism.standUp = false;
  const world = new World(roomSchema.parse(room));
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  tick(world, 75, 1);
  expect(insideCapsule(entity('capsule-depart'), world.player, 0.25)).toBe(false);
  expect(world.body.mode).toBe('compact');
});

test('capsule ouverte en façade, « Lever la tête à l’ouverture » : la tête monte avec la porte, sinon elle reste au joueur (greg, 2026-12-27)', () => {
  const play = (raiseHead: boolean) => {
    const room = facadeStart({ allowed: ['compact'], start: 'compact' });
    const start = room.entities.find(item => item.id === 'capsule-depart')!;
    if (raiseHead && start.mechanism?.type === 'capsule') start.mechanism.raiseHead = true;
    return new World(roomSchema.parse(room));
  };
  const world = play(true);
  const down = world.body.aim[1];
  expect(down).toBeLessThan(-0.4);
  // Under R-01's boot, the simulation held: the door moves, so does the head.
  world.openStartUnderBoot(0.4, true);
  expect(world.body.aim[1]).toBeGreaterThan(down);
  expect(world.raisingHead).toBe(true);
  tick(world, 60);
  expect(world.body.aim[1]).toBeCloseTo(0, 5);
  expect(world.raisingHead).toBe(false);
  // Up, it is the player's again.
  world.apply({ type: 'aim', yaw: 0, pitch: -0.2, roll: 0 });
  tick(world, 5);
  expect(world.body.aim[1]).toBeCloseTo(-0.2, 3);
  const still = play(false);
  still.apply({ type: 'capsule-start' });
  tick(still, 60);
  expect(still.body.aim[1]).toBeCloseTo(down, 5);
});

test('capsule ouverte en façade, tank déplié interdit : R-01 reste replié (CX-2, réponse 500)', () => {
  const world = new World(facadeStart({ allowed: ['compact'], start: 'compact' }));
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  tick(world, 75, 1);
  expect(insideCapsule(entity('capsule-depart'), world.player, 0.25)).toBe(false);
  expect(world.body.mode).toBe('compact');
});

/** The capsule's test room with both capsules at the default size of a placed piece (CA-4). */
function smallCapsuleRoom(settings?: Record<string, unknown>) {
  const room = capsuleLabRoom();
  for (const item of room.entities) {
    if (item.mechanism?.type !== 'capsule') continue;
    const [w, h, d] = CAPSULE_SIZE;
    item.size = item.yaw ? [d, h, w] : [w, h, d];
    item.position = [item.position[0], h / 2, item.position[2]];
  }
  return roomSchema.parse({ ...room, settings: { ...room.settings, ...settings } });
}

test('capsule réduite (CA-4) : R-01 replié y rentre à peine, en largeur, en longueur et sous le capot', () => {
  const room = smallCapsuleRoom();
  const capsule = room.entities.find(item => item.id === 'capsule-depart')!;
  expect(createPiece(room, 'capsule').size).toEqual(CAPSULE_SIZE);
  expect(createPiece(room, 'capsule-station').size).toEqual(CAPSULE_SIZE);
  const [sx, sy, sz] = capsuleScale(capsule);
  // Inside the walls (0.48 ref each side of the middle), the back (−0.5) and the facade (0.55).
  const inside = { width: 0.96 * sx, back: -0.5 * sz, front: 0.55 * sz, height: (CAPSULE_REFERENCE.hinge - CAPSULE_REFERENCE.floor) * sy };
  const dock = CAPSULE_DOCK[2] * sz;
  // The compact tank (low-poly model): 40.8 cm wide, 28 cm ahead (head, gripper), 21 cm behind, 32.3 cm high head down.
  const spare = { side: (inside.width - 0.408) / 2, back: dock - 0.21 - inside.back, front: inside.front - dock - 0.28, top: inside.height - 0.323 };
  for (const gap of Object.values(spare)) {
    expect(gap).toBeGreaterThan(0.005);
    expect(gap).toBeLessThan(0.045);
  }
  // The collision body of R-01 (28 cm high folded) too: it fits, the tall tank (38 cm) does not.
  expect(inside.height).toBeGreaterThan(robotDimensions.height + HEAD.min);
  expect(inside.height).toBeLessThan(robotDimensions.height);
});

test('capsule réduite (CA-4) : départ replié, sortie, retour et recharge dans la station', () => {
  const world = new World(smallCapsuleRoom({ robotModes: { allowed: ['compact', 'tall'], start: 'tall' } }));
  const room = smallCapsuleRoom();
  const start = room.entities.find(item => item.id === 'capsule-depart')!;
  const station = room.entities.find(item => item.id === 'capsule-station')!;
  world.player.forEach((value, axis) => expect(value).toBeCloseTo(capsuleDock(start)[axis]!, 9));
  // Too low for the tall tank: R-01 starts folded, and stands up once out.
  expect(world.body.mode).toBe('compact');
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  tick(world, 60, 1);
  expect(insideCapsule(start, world.player)).toBe(false);
  expect(world.player[1]).toBeCloseTo(0, 6);
  expect(world.body.mode).toBe('tall');
  // Back into the (open) station, folded, head first, up its ramp to the contacts.
  expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
  const front = capsuleToWorld(station, [0, 0, 1.6]);
  world.player.splice(0, 3, front[0], 0, front[2]);
  world.heading = capsuleExitHeading(station) + Math.PI;
  tick(world, 90, 0.6);
  tick(world, 30);
  expect(onCapsuleContacts(station, world.player)).toBe(true);
  world.body.charge = 5;
  tick(world, 30);
  expect(world.charging).toBe('capsule-station');
});

/** The test room, its start capsule open only at the front. */
const facadeRoom = () => {
  const room = capsuleLabRoom();
  return roomSchema.parse({ ...room, entities: room.entities.map(item => item.id === 'capsule-depart' ? { ...item, mechanism: { ...item.mechanism, opening: 'facade' } } : item) });
};

test('capsule en façade : éteinte jusqu’à la porte ouverte, une pulsation, puis la lumière monte (greg, 2026-12-22)', () => {
  const world = new World(facadeRoom());
  const lamp = () => world.capsules.lamp('capsule-depart');
  expect(lamp()).toBe(0);
  world.apply({ type: 'capsule-start' });
  while (world.capsules.starting) {
    expect(lamp()).toBe(0);
    tick(world, 1);
  }
  const levels: number[] = [];
  for (let i = 0; i <= CAPSULE_LIGHTING * 30; i++) {
    levels.push(lamp());
    tick(world, 1);
  }
  // One rise, one fall, then up to full power.
  const turns = levels.slice(1, -1).filter((level, i) => (level - levels[i]!) * (levels[i + 2]! - level) < 0);
  expect(turns).toHaveLength(2);
  expect(turns[0]).toBeGreaterThan(0.6);
  expect(turns[1]).toBeLessThan(0.2);
  expect(lamp()).toBe(1);
  expect(world.capsules.state('capsule-depart')!.lighting).toBeUndefined();
  expect(capsuleLampLevel(0)).toBe(0);
  expect(capsuleLampLevel(1)).toBe(1);
  // A station, and a capsule that opens whole, keep their glow.
  expect(world.capsules.lamp('capsule-station')).toBe(1);
  expect(new World(capsuleLabRoom()).capsules.lamp('capsule-depart')).toBeCloseTo(0.35, 9);
});

test('sous le démarrage de R-01 : la porte puis la lampe avancent, sans recharge ; reprise au milieu de l’allumage', () => {
  const world = new World(facadeRoom());
  world.body.charge = 10;
  world.openStartUnderBoot(1.6, true);
  expect(world.capsules.starting).toBeUndefined();
  expect(world.capsules.lamp('capsule-depart')).toBe(0);
  world.openStartUnderBoot(CAPSULE_LIGHTING * 0.6, false);
  const level = world.capsules.lamp('capsule-depart');
  expect(level).toBeGreaterThan(0.1);
  expect(level).toBeLessThan(0.9);
  expect(world.body.charge).toBe(10);
  const copy = World.restore(facadeRoom(), structuredClone(world.snapshot()));
  expect(copy).toBeDefined();
  expect(copy!.capsules.lamp('capsule-depart')).toBeCloseTo(level, 9);
});

test('CONSO-1 : pleine et posée sur les contacts, R-01 ne paie ni repos ni lampe, et « pleine » n’est dite qu’une fois', () => {
  const lab = capsuleLabRoom();
  const world = new World({ ...lab, battery: { ...lab.battery!, idlePerSecond: 0.5 } });
  world.apply({ type: 'capsule-start' });
  tick(world, 60);
  world.body.charge = 29;
  tick(world, 60);
  expect(world.body.charge).toBeCloseTo(30, 6);
  expect(world.charging).toBeUndefined();
  const { revision } = world;
  tick(world, 60);
  expect(world.body.charge).toBeCloseTo(30, 6);
  expect(world.revision).toBe(revision);
});
