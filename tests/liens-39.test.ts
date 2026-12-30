// LIENS-39 à 41 (docs/140) : ce qu'un débutant rencontre entre le Lab vide et son premier niveau exporté.
import { expect, test } from 'vitest';
import { covers, placeEnd, placeSource } from '../src/apps/source-place';
import { floorPlanRoom, roomAtPoint, singleRoomPlan } from '../src/content/floor-plan';
import { shortTimers, WALK } from '../src/content/level-play-checks';
import { levelReview, withHold } from '../src/content/level-review';
import { createPiece } from '../src/content/pieces';
import { floorPlanSchema, type Entity, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { robotDimensions } from '../src/runtime/robot';

const base = floorPlanRoom(singleRoomPlan(6, 6), 'r', 'R');
const withPieces = (...entities: Entity[]): Room => ({ ...base, entities: [...base.entities, ...entities] });

test('un objet ne se pose pas sur une sortie, mais une table porte plus petit qu’elle', () => {
  const exit = createPiece(base, 'exit', 1, 1);
  const lamp = { ...createPiece(base, 'lamp', 1, 1), position: [1, 0.12, 1] as Entity['position'] };
  expect(covers(withPieces(exit), lamp)?.id).toBe(exit.id);
  const table = { ...createPiece(base, 'block', 1, 1), size: [1.2, 0.7, 0.8] as Entity['size'], position: [1, 0.35, 1] as Entity['position'] };
  expect(covers(withPieces(table), { ...lamp, position: [1, 0.7 + lamp.size[1] / 2, 1] })).toBeUndefined();
  expect(covers(withPieces(table), { ...table, id: 'autre', position: [1, 1.05, 1] })?.id).toBe(table.id);
});

test('l’interrupteur d’une sortie va au mur, sa plaque au sol, jamais sous R-01', () => {
  const exit = createPiece(base, 'exit', 1.5, 1);
  const room = withPieces(exit);
  const button = placeSource(room, createPiece(room, 'switch'), exit, 'wall', 0.05)!;
  expect(room.entities.find(entity => entity.id === button.parent)?.structure).toBe('wall');
  expect(button.position[1]).toBeCloseTo(0.4, 1);
  const plate = placeSource(room, createPiece(room, 'plate'), exit, 'floor', 0.05)!;
  expect(room.entities.find(entity => entity.id === plate.parent)?.structure).toBe('floor');
  expect(covers(room, plate)).toBeUndefined();
  expect(Math.hypot(plate.position[0] - room.spawn[0], plate.position[2] - room.spawn[2])).toBeGreaterThan(0.4);
  for (const control of [button, plate]) {
    expect(roomSchema.safeParse({ ...room, entities: [...room.entities, control], links: [{ from: control.id, to: exit.id, input: 'in' }] }).success).toBe(true);
  }
});

test('un bouton temporisé trop court pour la sortie est signalé, et corrigé d’un clic', () => {
  expect(WALK).toEqual({ speed: robotDimensions.speed, reach: robotDimensions.reach });
  const button = { ...createPiece(base, 'timed-button', -2.5, 0), mechanism: { type: 'timed-button', seconds: 2 } } as Entity;
  const exit = { ...createPiece(base, 'exit', 2, 0), mechanism: { type: 'exit', locked: true } } as Entity;
  const room: Room = { ...withPieces(button, exit), links: [{ from: button.id, to: exit.id, input: 'in' }] };
  const line = levelReview(room).find(item => item.hold)!;
  expect(line).toMatchObject({ severity: 'warning', entity: button.id });
  expect(shortTimers(withHold(room, line.hold!))).toEqual([]);
  expect(shortTimers({ ...room, entities: room.entities.map(item => item.id === exit.id ? { ...item, position: [-1.8, 0.04, 0] } : item) })).toEqual([]);
});

test('la commande d’une porte se pose du côté de R-01, jamais derrière la porte qu’elle ouvre', () => {
  // Le départ au bout, la porte juste devant R-01, puis deux pièces plus loin sans vue depuis le départ.
  const [first] = singleRoomPlan(6, 6).rooms;
  const plan = floorPlanSchema.parse({
    ...singleRoomPlan(6, 6),
    rooms: [['a', 0, 6], ['b', 6, 4], ['c', 10, 4]].map(([id, x, width]) => ({ ...first, id, x, z: 0, width, depth: 6 })),
    doors: [{ id: 'ab', x: 6, z: 3, kind: 'door' }, { id: 'bc', x: 10, z: 5, kind: 'door' }],
  });
  const level = floorPlanRoom(plan, 'r', 'R');
  for (const [door, side] of [['plan-door-ab', 'a'], ['plan-door-bc', 'b']] as const) {
    const target = level.entities.find(entity => entity.id === door)!;
    for (const [piece, mount] of [['switch', 'wall'], ['plate', 'floor']] as const) {
      const placed = placeSource(level, createPiece(level, piece), target, mount, 0.05)!;
      expect(roomAtPoint(level.floorPlan!, ...placed.position)?.id, `${door} ${piece}`).toBe(side);
    }
  }
});

test('« Poser la fin du niveau » la met dans la dernière pièce, jamais au départ de R-01', () => {
  const [first] = singleRoomPlan(6, 6).rooms;
  const level = floorPlanRoom(floorPlanSchema.parse({
    ...singleRoomPlan(6, 6),
    rooms: [['a', 0, 6], ['b', 6, 4], ['c', 10, 4]].map(([id, x, width]) => ({ ...first, id, x, z: 0, width, depth: 6 })),
    doors: [{ id: 'ab', x: 6, z: 3, kind: 'door' }, { id: 'bc', x: 10, z: 5, kind: 'door' }],
  }), 'r', 'R');
  const { entity: end } = placeEnd(level, createPiece(level, 'exit'), 0.05)!;
  expect(roomAtPoint(level.floorPlan!, ...end.position)?.id).toBe('c');
  expect(covers(level, end)).toBeUndefined();
  // Un placard barre le fond de la pièce : la fin reste du côté où R-01 passe.
  const shelf = { ...createPiece(level, 'block', 13, 3), size: [0.4, 1, 6] as Entity['size'], position: [13, 0.5, 3] as Entity['position'] };
  expect(placeEnd({ ...level, entities: [...level.entities, shelf] }, createPiece(level, 'exit'), 0.05)!.entity.position[0]).toBeLessThan(12.8);
  // Une seule pièce : loin du départ, sinon le niveau finirait en commençant.
  const alone = placeEnd(base, createPiece(base, 'exit'), 0.05)!.entity;
  expect(Math.hypot(alone.position[0] - base.spawn[0], alone.position[2] - base.spawn[2])).toBeGreaterThan(2);
});
