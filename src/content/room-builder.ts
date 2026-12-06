import * as z from 'zod/mini';
import { currentRoomSchema, ROOM_SCHEMA_VERSION, type Entity, type Room } from './room';

const dimensions = z.strictObject({
  // Up to 12 × 12 m and 4 m high: rooms at human scale for a 38 cm robot.
  width: z.number().check(z.gte(2), z.lte(12)),
  depth: z.number().check(z.gte(2), z.lte(12)),
  height: z.number().check(z.gte(2), z.lte(4)),
});
const thickness = 0.15;

export function createClosedRoom(id: string, title: string, input: z.input<typeof dimensions>): Room {
  const { width, depth, height } = dimensions.parse(input);
  const slab = (id: string, label: string, position: Entity['position'], size: Entity['size'], color: string): Entity =>
    ({ id, label, position, size, color, solid: true, finish: id === 'floor' || id === 'ceiling' ? undefined : 'industrial-wall',
      ...(id === 'ceiling' ? { castShadow: false } : {}) });
  const vertical: Entity['size'] = [thickness, height, depth];
  const cross: Entity['size'] = [width + 2 * thickness, height, thickness];
  const horizontal: Entity['size'] = [width + 2 * thickness, thickness, depth + 2 * thickness];
  return currentRoomSchema.parse({
    schemaVersion: ROOM_SCHEMA_VERSION, id, title, spawn: [0, 0, 0],
    entities: [
      slab('floor', 'Sol', [0, -thickness / 2, 0], horizontal, '#354953'),
      slab('ceiling', 'Plafond', [0, height + thickness / 2, 0], horizontal, '#405964'),
      slab('west', 'Mur ouest', [-(width + thickness) / 2, height / 2, 0], vertical, '#536a76'),
      slab('east', 'Mur est', [(width + thickness) / 2, height / 2, 0], vertical, '#536a76'),
      slab('north', 'Mur nord', [0, height / 2, -(depth + thickness) / 2], cross, '#536a76'),
      slab('south', 'Mur sud', [0, height / 2, (depth + thickness) / 2], cross, '#536a76'),
    ],
    links: [],
  });
}
