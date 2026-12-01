import { roomSchema, type Entity, type Room } from './room';

type Vec3 = [number, number, number];
const span = (entity: Pick<Entity, 'position' | 'size'>, axis: 0 | 1 | 2) =>
  [entity.position[axis] - entity.size[axis] / 2, entity.position[axis] + entity.size[axis] / 2] as const;

/** A plain wall-like box standing on the floor (no mechanism, no kit model). */
const wallLike = (entity: Entity) => entity.solid && !entity.mechanism && !entity.model && entity.shape !== 'ramp' && entity.shape !== 'stairs' &&
  span(entity, 1)[0] <= 0.05 && Math.min(entity.size[0], entity.size[2]) <= 0.3 && Math.max(entity.size[0], entity.size[2]) >= 0.8;

/**
 * Closes an older open room (explicit content step, no runtime rule): every wall that stopped
 * halfway goes up to the ceiling height, a lintel fills the space above each door set in such a
 * wall (the door slides up into it), what stood in the old wall top (lamps, logic boxes) moves
 * onto its face, and a ceiling is added if the room had none (it lets the key light through).
 */
export function closeRoom(input: unknown): Room {
  const room = roomSchema.parse(input);
  const floor = room.entities.find(entity => entity.id === 'floor');
  if (!floor) return room;
  const height = Math.max(2.4, ...room.entities.filter(entity => wallLike(entity) && entity.size[1] >= 1.5).map(entity => span(entity, 1)[1]));
  const raised = new Set(room.entities.filter(entity => wallLike(entity) && span(entity, 1)[1] < height - 0.05).map(entity => entity.id));
  let entities: Entity[] = room.entities.map(entity => raised.has(entity.id)
    ? { ...entity, position: [entity.position[0], height / 2, entity.position[2]] as Vec3, size: [entity.size[0], height, entity.size[2]] as Vec3 }
    : entity);
  // Lintels: above a door standing between two raised walls of its line.
  const walls = entities.filter(entity => raised.has(entity.id));
  const lintels: Entity[] = [];
  for (const door of entities) {
    const type = door.mechanism?.type;
    if ((type !== 'door' && type !== 'slider') || span(door, 1)[0] > 0.05) continue;
    const along: 0 | 2 = door.size[0] >= door.size[2] ? 0 : 2;
    const across = along === 0 ? 2 : 0;
    const [a0, a1] = span(door, along);
    const inLine = walls.filter(wall => Math.abs(wall.position[across] - door.position[across]) <= 0.1);
    const touches = (edge: number) => inLine.some(wall => Math.abs(span(wall, along)[0] - edge) <= 0.06 || Math.abs(span(wall, along)[1] - edge) <= 0.06);
    if (!touches(a0) || !touches(a1)) continue;
    const top = span(door, 1)[1];
    const thickness = Math.max(...inLine.map(wall => wall.size[across]), door.size[across] + 0.01);
    const size: Vec3 = [0, height - top, 0];
    size[along] = a1 - a0;
    size[across] = thickness;
    const position: Vec3 = [door.position[0], (top + height) / 2, door.position[2]];
    lintels.push({ id: `${door.id}-lintel`, label: `Linteau · ${door.label}`, position, size, color: inLine[0]!.color, solid: true } as Entity);
  }
  // Parts that sat in the old wall top move onto the face turned towards the robot start.
  const blockers = [...walls.map(wall => entities.find(entity => entity.id === wall.id)!), ...lintels];
  entities = entities.map(entity => {
    if (entity.solid || raised.has(entity.id)) return entity;
    for (const wall of blockers) {
      const across: 0 | 2 = wall.size[0] >= wall.size[2] ? 2 : 0;
      const overlaps = ([0, 1, 2] as const).every(k => span(entity, k)[0] < span(wall, k)[1] && span(entity, k)[1] > span(wall, k)[0]);
      if (!overlaps) continue;
      const side = Math.sign(room.spawn[across] - wall.position[across]) || 1;
      const position = [...entity.position] as Vec3;
      position[across] = (side > 0 ? span(wall, across)[1] : span(wall, across)[0]) + side * (entity.size[across] / 2 + 0.005);
      return { ...entity, position };
    }
    return entity;
  });
  const hasCeiling = entities.some(entity => entity.solid && entity.size[1] <= 0.35 && span(entity, 1)[0] >= height - 0.1 &&
    entity.size[0] * entity.size[2] >= floor.size[0] * floor.size[2] * 0.8);
  const ceiling: Entity[] = hasCeiling ? [] : [{
    id: 'ceiling', label: 'Plafond', position: [floor.position[0], height + 0.075, floor.position[2]], size: [floor.size[0], 0.15, floor.size[2]],
    color: '#405964', solid: true, castShadow: false,
  } as Entity];
  return roomSchema.parse({ ...room, entities: [...entities, ...lintels, ...ceiling] });
}
