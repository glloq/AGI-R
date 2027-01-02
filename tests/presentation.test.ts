import { expect, it } from 'vitest';
import { campaignRooms } from '../src/content/campaign';
import { labCatalog, resolveLabScene } from './fixtures/scenes/catalog';
import { buildPresentation } from './fixtures/scenes/presentation';
import { presentationSpecs, stationSource } from './fixtures/scenes/presentation-maps';
import { type Entity, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

const span = (entity: Entity, axis: 0 | 1 | 2) => [entity.position[axis] - entity.size[axis] / 2, entity.position[axis] + entity.size[axis] / 2] as const;

/**
 * Wall-like boxes standing on the floor that stop below the ceiling (the rule: none); a plan door
 * leaf stands under its lintel, and a ventilation duct (PL-10) is low on purpose, under its roof; a
 * raised floor (PL-10b-3) cut along a duct may leave a narrow piece of floor, not a wall. The walls of a
 * lift's cabin (`parent`) are in two parts, the trim then the metal over it (ASC-3). Under a window, the wall stops at
 * its sill: the window goes on up to the lintel (FENETRES-1).
 */
function halfWalls(room: Room) {
  const ceiling = room.entities.find(entity => entity.solid && entity.size[1] <= 0.35 && span(entity, 1)[0] >= 1.8 &&
    entity.size[0] * entity.size[2] >= 8);
  const height = ceiling ? span(ceiling, 1)[0] : Infinity;
  const walls = room.entities.filter(entity => entity.solid && entity.parent === undefined && !entity.mechanism && !entity.model && entity.structure !== 'door' && entity.structure !== 'floor' && !entity.id.startsWith('plan-duct-') && !entity.id.startsWith('plan-sill-') && span(entity, 1)[0] <= 0.05 &&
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
  expect(labCatalog.filter(scene => scene.roomId.startsWith('presentation-')).flatMap(scene => scene.stations?.map(station => station.key) ?? []).sort()).toEqual(stations);
  // The wings of the merged asset galleries are stations too: the former gallery keys.
  expect(resolveLabScene('kit')).toMatchObject({ scene: { key: 'galerie-kit' }, station: 'kit' });
  expect(resolveLabScene('haut-parleurs')).toMatchObject({ scene: { key: 'galerie-voix' }, station: 'haut-parleurs' });
  expect(resolveLabScene('switch')).toMatchObject({ scene: { key: 'portes' }, station: 'switch' });
  expect(resolveLabScene('elevators')).toMatchObject({ scene: { key: 'plateformes' }, station: 'elevators' });
  expect(labCatalog[0]!.key).toBe('reveil');
  // Rooms withdrawn for the demos (ADR 0080): their old links open the demo that covers them.
  expect(resolveLabScene('showcase')).toEqual({ scene: labCatalog[0] });
  expect(resolveLabScene('demo')).toMatchObject({ scene: { key: 'bureaux' } });
  expect(resolveLabScene('modules')).toMatchObject({ scene: { key: 'hangar' } });
  expect(resolveLabScene('inconnue')).toBeUndefined();
});

it('les salles de la campagne sont fermées par leur plan : murs jusqu’au plafond, linteau au-dessus de la porte, voyant sur la façade', () => {
  for (const input of campaignRooms) {
    const room = roomSchema.parse(input);
    expect(room.floorPlan, room.id).toBeDefined();
    expect(halfWalls(room), room.id).toEqual({ ceiling: true, walls: [] });
  }
  const relay = roomSchema.parse((campaignRooms as Room[]).find(room => room.id === 'relay-hall'));
  const lintel = relay.entities.find(entity => entity.id === 'plan-lintel-gate')!;
  const gate = relay.entities.find(entity => entity.id === 'plan-door-gate')!;
  expect(span(lintel, 1)[0]).toBeCloseTo(span(gate, 1)[1], 6);
  expect(lintel.size[0]).toBeCloseTo(gate.size[0], 6);
  // The lamp that sat in the old partition top is on the face of the partition, on the robot side.
  const indicator = relay.entities.find(entity => entity.id === 'indicator')!;
  expect(span(indicator, 2)[0]).toBeGreaterThanOrEqual(span(lintel, 2)[1]);
});
