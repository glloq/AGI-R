import { expect, it } from 'vitest';
import { campaignRooms } from '../src/content/campaign';
import { closeRoom } from '../src/content/close-room';
import { labCatalog, resolveLabScene } from '../src/content/lab-catalog';
import { buildPresentation } from '../src/content/presentation';
import { presentationSpecs, stationSource } from '../src/content/presentation-maps';
import { roomSchema, type Entity, type Room } from '../src/content/room';
import { World } from '../src/runtime/world';

const span = (entity: Entity, axis: 0 | 1 | 2) => [entity.position[axis] - entity.size[axis] / 2, entity.position[axis] + entity.size[axis] / 2] as const;

/** Wall-like boxes standing on the floor that stop below the ceiling (the rule: none); a plan door leaf stands under its lintel. */
function halfWalls(room: Room) {
  const ceiling = room.entities.find(entity => entity.solid && entity.size[1] <= 0.35 && span(entity, 1)[0] >= 1.8 &&
    entity.size[0] * entity.size[2] >= 8);
  const height = ceiling ? span(ceiling, 1)[0] : Infinity;
  const walls = room.entities.filter(entity => entity.solid && !entity.mechanism && !entity.model && entity.structure !== 'door' && span(entity, 1)[0] <= 0.05 &&
    Math.min(entity.size[0], entity.size[2]) <= 0.3 && Math.max(entity.size[0], entity.size[2]) >= 1.2 && entity.size[1] >= 0.4 && span(entity, 1)[1] < height - 0.1);
  return { ceiling: Boolean(ceiling), walls: walls.map(entity => entity.id) };
}

it('toutes les salles du Studio et de la campagne sont fermées : plafond, aucun mur à mi-hauteur', async () => {
  const rooms: Room[] = [
    ...await Promise.all(labCatalog.map(async scene => roomSchema.parse(await scene.load()))),
    ...(campaignRooms as Room[]),
  ];
  for (const room of rooms) expect(halfWalls(room), room.id).toEqual({ ceiling: true, walls: [] });
});

it('chaque station garde sa logique dans sa salle de présentation, au même état de départ', async () => {
  for (const spec of Object.values(presentationSpecs)) {
    const { room, spawns } = await buildPresentation(spec);
    const world = new World(room);
    for (const station of spec.stations) {
      const source = roomSchema.parse(await stationSource(station.key));
      const alone = new World(source);
      const scoped = (id: string) => `${station.key}-1-${id.startsWith(`${station.key}-1-`) ? id.slice(station.key.length + 3) : id}`;
      // Every link of the station is there, between the same (scoped) entities.
      const present = new Set(room.entities.map(entity => entity.id));
      for (const link of source.links) {
        if (!present.has(scoped(link.from)) || !present.has(scoped(link.to))) continue;
        expect(room.links, `${station.key}: ${link.from} → ${link.to}`).toContainEqual({ ...link, from: scoped(link.from), to: scoped(link.to) });
      }
      // Same initial signals: no beam, lamp or plate of a neighbour reaches it.
      for (const entity of source.entities) {
        if (!entity.mechanism || !present.has(scoped(entity.id))) continue;
        expect(world.signalValue(scoped(entity.id)), `${station.key}/${entity.id}`).toEqual(alone.signalValue(entity.id));
      }
      expect(world.canSpawn(spawns[station.key]!), `départ ${station.key}`).toBe(true);
    }
    // Still the same after a few seconds of simulation (timers, beams, sensors settle).
    for (let tick = 0; tick < 90; tick++) world.step(0, 0, 1 / 30);
    for (const station of spec.stations) {
      const alone = new World(roomSchema.parse(await stationSource(station.key)));
      for (let tick = 0; tick < 90; tick++) alone.step(0, 0, 1 / 30);
      for (const entity of alone.room.entities) {
        const id = `${station.key}-1-${entity.id.startsWith(`${station.key}-1-`) ? entity.id.slice(station.key.length + 3) : entity.id}`;
        if (entity.mechanism && room.entities.some(item => item.id === id)) expect(world.signalValue(id), `${station.key}/${entity.id} après 3 s`).toEqual(alone.signalValue(entity.id));
      }
    }
  }
});

it('les anciennes scènes ouvrent leur salle de présentation à la bonne station', () => {
  const stations = Object.values(presentationSpecs).flatMap(spec => spec.stations.map(station => station.key)).sort();
  expect(labCatalog.flatMap(scene => scene.stations?.map(station => station.key) ?? []).sort()).toEqual(stations);
  expect(resolveLabScene('switch')).toMatchObject({ scene: { key: 'portes' }, station: 'switch' });
  expect(resolveLabScene('elevators')).toMatchObject({ scene: { key: 'plateformes' }, station: 'elevators' });
  expect(resolveLabScene('showcase')).toEqual({ scene: labCatalog[0] });
  expect(resolveLabScene('inconnue')).toBeUndefined();
});

it('ferme une ancienne salle : murs jusqu’au plafond, linteau au-dessus de la porte, voyant sur la façade', () => {
  const open = roomSchema.parse((campaignRooms as Room[])[0]);
  const reference = roomSchema.parse((campaignRooms as Room[]).find(room => room.id === 'relay-hall'));
  expect(halfWalls(reference)).toEqual({ ceiling: true, walls: [] });
  const lintel = reference.entities.find(entity => entity.id === 'gate-lintel')!;
  const gate = reference.entities.find(entity => entity.id === 'gate')!;
  expect(span(lintel, 1)[0]).toBeCloseTo(span(gate, 1)[1], 6);
  expect(lintel.size[0]).toBeCloseTo(gate.size[0], 6);
  // The lamp that sat in the old partition top is now in front of it, on the robot side.
  const indicator = reference.entities.find(entity => entity.id === 'indicator')!;
  expect(span(indicator, 2)[0]).toBeGreaterThanOrEqual(span(lintel, 2)[1]);
  // Closing again changes nothing.
  expect(closeRoom(open)).toEqual(open);
});
