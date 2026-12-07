import { expect, it } from 'vitest';
import { campaignRooms } from '../src/content/campaign';
import { type Entity, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { applyRoomStyle, roomShell, roomStyles, type RoomStyleId } from '../src/content/room-styles';
import { buildTemplate } from '../src/content/room-templates';
import { bureauxRoom } from '../src/content/demos/bureaux';
import { World } from '../src/runtime/world';

const styles = Object.keys(roomStyles) as RoomStyleId[];
/** What the game logic reads: everything but the look (surfaces, finishes, lamp colours). */
const logic = (room: Room) => ({
  spawn: room.spawn, links: room.links, battery: room.battery,
  entities: room.entities.map(entity => {
    const { surface, finish, color, ...rest } = entity;
    void surface;
    void finish;
    return { ...rest, color: rest.mechanism?.type === 'light' ? '' : color };
  }),
});

it('trouve le sol, le plafond et les murs d’une salle, quelle que soit son origine', () => {
  const ids = (shell: ReturnType<typeof roomShell>) => ({ floor: shell.floor.map(e => e.id), ceiling: shell.ceiling.map(e => e.id), walls: shell.walls.map(e => e.id).sort() });
  expect(ids(roomShell(createClosedRoom('r', 'R', { width: 5, depth: 4, height: 2.5 })))).toEqual({ floor: ['floor'], ceiling: ['ceiling'], walls: ['east', 'north', 'south', 'west'] });
  // Without a plan, the partitions in the middle of a room are not shell.
  const partitioned = createClosedRoom('p', 'P', { width: 6, depth: 6, height: 2.4 });
  partitioned.entities.push({ id: 'partition', label: 'Cloison', position: [0, 1.2, 0], size: [4, 2.4, 0.12], color: '#888888', solid: true });
  expect(ids(roomShell(partitioned)).walls).toEqual(['east', 'north', 'south', 'west']);
  // A campaign room is built from its plan: both of its parts, partition and lintel with the walls.
  const core = roomSchema.parse((campaignRooms as { id: string }[]).find(room => room.id === 'core'));
  const shell = ids(roomShell(core));
  expect(shell.floor.sort()).toEqual(['plan-floor-fond', 'plan-floor-salle']);
  expect(shell.ceiling.sort()).toEqual(['plan-ceiling-fond', 'plan-ceiling-salle']);
  expect(shell.walls).toContain('plan-lintel-gate');
  expect(shell.walls.filter(id => id.startsWith('plan-wall-'))).toHaveLength(8);
});

it('change l’apparence sans toucher à la logique, sur toutes les salles de la campagne', () => {
  for (const input of campaignRooms) {
    const room = roomSchema.parse(input);
    for (const style of styles) {
      const styled = applyRoomStyle(room, style);
      expect(logic(styled), `${room.id} / ${style}`).toEqual(logic(room));
      // The style's lighting; a room built from a plan keeps its fill light.
      const fill = room.lighting?.fill ? { fill: room.lighting.fill } : {};
      expect(styled.lighting).toEqual(roomSchema.parse({ ...room, lighting: { ...roomStyles[style].lighting, ...fill } }).lighting);
    }
  }
});

it('une partie jouée avant et après le style donne exactement le même état', () => {
  const relay = roomSchema.parse((campaignRooms as { id: string }[]).find(room => room.id === 'relay-hall'));
  const play = (room: Room) => {
    const world = new World(room);
    world.player.splice(0, 3, -2.2, 0, 1.0);
    world.apply({ type: 'interact', entity: 'relay-left' });
    world.player.splice(0, 3, 2.2, 0, 1.0);
    world.apply({ type: 'interact', entity: 'relay-right' });
    for (let tick = 0; tick < 60; tick++) world.step(1, 0, 1 / 30);
    return { open: world.active('plan-door-gate'), snapshot: world.snapshot() };
  };
  const before = play(relay);
  expect(before.open).toBe(true);
  for (const style of styles) expect(play(applyRoomStyle(relay, style))).toEqual(before);
});

it('garde les faces qui portent une image (indices) et habille le reste', () => {
  const room = buildTemplate('empty', { width: 4, depth: 4, height: 2.5 });
  const marked: Room = { ...room, entities: room.entities.map(entity => entity.id === 'north'
    ? { ...entity, surface: { material: 'plaster', faces: { south: { material: 'img-share-4-a' }, north: { material: 'wood' } } } } as Entity
    : entity) };
  const styled = applyRoomStyle(marked, 'archives');
  const north = styled.entities.find(entity => entity.id === 'north')!;
  expect(north.surface).toEqual({ material: 'wallpaper', tint: '#cbb99a', faces: { south: { material: 'img-share-4-a' } } });
  expect(styled.entities.find(entity => entity.id === 'floor')!.surface?.material).toBe('carpet');
  // Lamps take the style's colour; a demo built from a plan (decals, kit props) stays valid.
  const demo = applyRoomStyle(bureauxRoom(), 'night-watch');
  const lights = demo.entities.filter(entity => entity.mechanism?.type === 'light');
  expect(lights.length).toBeGreaterThan(0);
  expect(lights.every(entity => entity.color === '#b8d0ff')).toBe(true);
  expect(logic(demo)).toEqual(logic(bureauxRoom()));
});
