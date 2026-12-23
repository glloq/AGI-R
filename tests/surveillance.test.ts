import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { ROOM_SCHEMA_VERSION, type Entity, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { SLOT_SHARE, sheetPosition } from '../src/rendering/print-motion';
import { inView } from '../src/runtime/surveillance';
import { lookDirection } from '../src/runtime/facing';
import { World } from '../src/runtime/world';

const part = (entity: Record<string, unknown>) => entity as unknown as Entity;
const settle = (world: World, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) world.step(0, 0, 1 / 30);
};
const place = (world: World, x: number, z: number) => {
  world.player.splice(0, 3, x, 0, z);
  world.step(0, 0, 1 / 30);
};

/** 8 × 8 m room, a camera high on the north side looking south (+z), pitched down by 0.3. */
function cameraRoom(camera: Record<string, unknown>, extra: Entity[] = [], links: Room['links'] = []): Room {
  const shell = createClosedRoom('cam', 'Caméra', { width: 8, depth: 8, height: 2.6 });
  return roomSchema.parse({
    ...shell, spawn: [0, 0, -3.6],
    entities: [...shell.entities, part({
      id: 'cam', label: 'Caméra', position: [0, 1.2, -3], size: [0.14, 0.12, 0.3], color: '#e8eef0', solid: false, model: 'security-camera',
      mechanism: { type: 'security-camera', range: 5, halfAngle: 0.35, pitch: 0.3, sweep: 0, period: 8, track: false, ...camera },
    }), ...extra],
    links,
  });
}
const crate = part({ id: 'crate', label: 'Caisse', position: [0, 0.4, -1.5], size: [0.6, 0.8, 0.2], color: '#8a6440', solid: true });

it('une caméra fixe voit R-01 dans son cône, pas derrière une caisse, ni hors de portée, ni éteinte', () => {
  const world = new World(cameraRoom({}, [crate]));
  place(world, 1, 0);
  expect(world.active('cam')).toBe(true);
  // Straight in front, but the crate stands between them.
  place(world, 0, 0);
  expect(world.active('cam')).toBe(false);
  // Off to the side of the cone, then too far.
  place(world, 2.5, 0);
  expect(world.active('cam')).toBe(false);
  place(world, 1, 2.8);
  expect(world.active('cam')).toBe(false);
  // Unpowered (its input off), it sees nothing.
  const off = new World(cameraRoom({}, [part({ id: 'power', label: 'Alimentation', position: [3, 0.4, 3.9], size: [0.1, 0.1, 0.04], color: '#cccccc', solid: false, mechanism: { type: 'switch', initial: false } })],
    [{ from: 'power', to: 'cam', input: 'in' }]));
  place(off, 1, 0);
  expect(off.active('cam')).toBe(false);
});

it('la tête balaie de part et d’autre, aller et retour en une période', () => {
  const world = new World(cameraRoom({ sweep: 0.8, period: 8 }));
  const aim = () => world.cameraPose('cam')!.aim;
  expect(aim()).toBe(0);
  for (const [seconds, expected] of [[2, 0.8], [2, 0], [2, -0.8], [2, 0]] as const) {
    settle(world, seconds);
    expect(aim()).toBeCloseTo(expected, 6);
  }
  expect(world.active('cam')).toBe(false);
  expect(world.cameraPose('cam')!.pitch).toBe(0.3);
});

it('avec « suit le robot », la caméra garde R-01 dans son champ tant qu’il ne va pas plus vite qu’elle', () => {
  const run = (track: boolean) => {
    const world = new World(cameraRoom({ sweep: 1.2, period: 120, track }));
    place(world, 1, 0);
    expect(world.active('cam')).toBe(true);
    // R-01 drives off to the side (+x) for 3 s, about 0.2 rad/s seen from the camera.
    for (let i = 0; i < 90; i++) world.step(1, 0, 1 / 30);
    return world;
  };
  const tracking = run(true);
  expect(tracking.player[0]).toBeGreaterThan(2);
  expect(tracking.active('cam')).toBe(true);
  expect(tracking.cameraPose('cam')!.aim).toBeGreaterThan(0.4);
  expect(run(false).active('cam')).toBe(false);
});

it('l’état des caméras et des imprimantes se sauvegarde et se restaure', () => {
  const room = cameraRoom({ sweep: 0.8, period: 8 });
  const world = new World(room);
  settle(world, 1.3);
  const snapshot = world.snapshot();
  expect(snapshot.cameras?.cam?.aim).toBeCloseTo(0.52, 6);
  const restored = World.restore(room, JSON.parse(JSON.stringify(snapshot)))!;
  expect(restored.cameraPose('cam')).toEqual(world.cameraPose('cam'));
});

/** A printer on the floor, its sheet (a text marking lying on the floor in front), a switch. */
function printerRoom(initial: boolean, sheet: Record<string, unknown> = {}, more: Entity[] = []): unknown {
  const shell = createClosedRoom('print', 'Imprimante', { width: 6, depth: 6, height: 2.4 });
  return {
    ...shell, spawn: [0, 0, 1],
    entities: [...shell.entities,
      part({ id: 'printer', label: 'Imprimante', position: [0, 0.15, -2], size: [0.5, 0.35, 0.45], color: '#d9dde0', solid: true, model: 'printer', mechanism: { type: 'printer', sheet: 'sheet', seconds: 3 } }),
      part({ id: 'sheet', label: 'Feuille imprimée', position: [0, 0.003, -1.45], size: [0.3, 0.006, 0.42], color: '#1b1f23', solid: false,
        mechanism: { type: 'decal', facing: '+y', content: 'text', text: 'CODE\n4 7 1', reveal: 'always', ...sheet } }),
      part({ id: 'go', label: 'Imprimer', position: [1, 0.4, -2.95], size: [0.1, 0.1, 0.04], color: '#3a8fd8', solid: false, mechanism: { type: 'switch', initial } }),
      ...more],
    links: [{ from: 'go', to: 'printer', input: 'in' }],
  };
}

it('l’imprimante sort sa feuille en quelques secondes, une seule fois ; la feuille est cachée avant', () => {
  const world = new World(roomSchema.parse(printerRoom(true)));
  const sheet = world.room.entities.find(entity => entity.id === 'sheet')!;
  expect(world.visible(sheet)).toBe(false);
  expect(world.printerOf('sheet')?.id).toBe('printer');
  settle(world, 1.5);
  expect(world.printProgress('printer')).toBeCloseTo(0.5, 1);
  expect(world.visible(sheet)).toBe(false);
  expect(world.active('printer')).toBe(false);
  settle(world, 1.6);
  expect(world.printProgress('printer')).toBe(1);
  expect(world.active('printer')).toBe(true);
  expect(world.visible(sheet)).toBe(true);
  expect(world.snapshot().printers?.printer?.printed).toBe(true);
  // Without a rising edge, nothing prints.
  const idle = new World(roomSchema.parse(printerRoom(false)));
  settle(idle, 5);
  expect(idle.printProgress('printer')).toBe(0);
  expect(idle.visible(idle.room.entities.find(entity => entity.id === 'sheet')!)).toBe(false);
});

it('une imprimante imprime un marquage toujours visible de la salle, et une seule imprime chaque feuille', () => {
  expect(roomSchema.safeParse(printerRoom(true)).success).toBe(true);
  expect(roomSchema.safeParse(printerRoom(true, { reveal: 'robot-lamp' })).success).toBe(false);
  const twin = part({ id: 'printer-2', label: 'Imprimante 2', position: [1.5, 0.15, -2], size: [0.44, 0.3, 0.4], color: '#d9dde0', solid: true, mechanism: { type: 'printer', sheet: 'sheet' } });
  expect(roomSchema.safeParse(printerRoom(true, {}, [twin])).success).toBe(false);
  const wrong = part({ id: 'printer-2', label: 'Imprimante 2', position: [1.5, 0.15, -2], size: [0.44, 0.3, 0.4], color: '#d9dde0', solid: true, mechanism: { type: 'printer', sheet: 'go' } });
  expect(roomSchema.safeParse(printerRoom(true, {}, [wrong])).success).toBe(false);
});

it('la feuille est dessinée qui sort de la fente puis gagne sa place', () => {
  const printer = { size: [0.44, 0.3, 0.4] as [number, number, number], yaw: 1 };
  const sheet = { size: [0.42, 0.006, 0.3] as [number, number, number] };
  const centre: [number, number, number] = [0, 0.15, 0];
  const rest: [number, number, number] = [0.6, 0.003, 0];
  expect(sheetPosition(printer, centre, sheet, rest, 0)).toEqual(centre);
  // Turned a quarter (front on +x), the whole sheet is out past the front face at the slot's height.
  const out = sheetPosition(printer, centre, sheet, rest, SLOT_SHARE);
  expect(out[0]).toBeCloseTo(0.22 + 0.21);
  expect(out[1]).toBeCloseTo(0.15);
  expect(out[2]).toBeCloseTo(0);
  sheetPosition(printer, centre, sheet, rest, 1).forEach((value, k) => expect(value).toBeCloseTo(rest[k]!));
  // The kit printer's slot is low and set back above its tray: the sheet comes out there.
  const low = sheetPosition(printer, centre, sheet, rest, SLOT_SHARE, { y: 0.3, z: 0.26 });
  expect(low[0]).toBeCloseTo(0.26 * 0.44 + 0.21);
  expect(low[1]).toBeCloseTo(0.15 - 0.2 * 0.3);
});

it('direction de la tête et cône de vision', () => {
  lookDirection(0, 0).forEach((value, k) => expect(value).toBeCloseTo([0, 0, 1][k]!));
  lookDirection(Math.PI / 2, 0).forEach((value, k) => expect(value).toBeCloseTo([1, 0, 0][k]!));
  expect(lookDirection(0, 0.5)[1]).toBeLessThan(0);
  expect(inView([0, 1, 0], 0, 0, { range: 3, halfAngle: 0.3 }, [0, 1, 2])).toBe(true);
  expect(inView([0, 1, 0], 0, 0, { range: 3, halfAngle: 0.3 }, [0, 1, 4])).toBe(false);
  expect(inView([0, 1, 0], 0, 0, { range: 3, halfAngle: 0.3 }, [1, 1, 1])).toBe(false);
});

it('v28 → v29 : une salle plus ancienne est inchangée, à sa version près', () => {
  const shell = createClosedRoom('old', 'Ancienne', { width: 4, depth: 4, height: 2.4 });
  const migrated = migrateRoom({ ...shell, schemaVersion: 28 }) as Room;
  expect(migrated.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(migrated.entities).toEqual(shell.entities);
});
