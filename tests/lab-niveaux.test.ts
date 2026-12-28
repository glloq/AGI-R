// docs/200 : ce que refaire des morceaux des niveaux 1 et 2 dans le Lab a montré.
import { describe, expect, it } from 'vitest';
import { entityConnections } from '../src/content/connections';
import { entityBoxes } from '../src/content/entity-boxes';
import { hiddenStopInDuct, levelEndAtEnd, levelEndInDuct } from '../src/content/duct-end-of-level';
import { applyFloorPlan, floorPlanRoom } from '../src/content/floor-plan';
import { levelIssues } from '../src/content/level-checks';
import { levelLogic } from '../src/content/level-logic';
import { createPiece } from '../src/content/pieces';
import { reactionObjects } from '../src/content/reaction-words';
import { floorPlanSchema, type Entity, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { planRoomGroups } from '../src/content/room-groups';
import { zoneOverRoom, zoneWatching } from '../src/content/zone-room';
import { placeOn, surfaceHit } from '../src/runtime/placement';
import '../src/runtime/families-all';
import { World } from '../src/runtime/world';

const surface = { material: 'concrete' };
const plan = (more: object = {}) => floorPlanSchema.parse({
  version: 1, height: 2.6, wall: 0.15, rooms: [
    { id: 'a', label: 'Accueil', x: 0, z: 0, width: 6, depth: 5, floor: surface, ceiling: surface, walls: surface },
    { id: 'b', label: 'Bureau', x: 6, z: 0, width: 4, depth: 5, floor: surface, ceiling: surface, walls: surface },
  ], doors: [{ id: 'porte-1', x: 6, z: 2.5, kind: 'sliding', width: 1.6, height: 2.1, auto: false, look: 'industrial', motion: 'slide2', frame: 'metal' }],
  ducts: [{ id: 'conduit-1', points: [[3, 4], [3, 9]], hatch: [true, false], capped: [false, true] }], ...more,
});
const build = (more?: object): Room => roomSchema.parse(floorPlanRoom(plan(more), 'essai', 'Essai'));

describe('la fin du niveau dans un conduit', () => {
  it('se pose au bout fermé, ou là où l’auteur a cliqué, entre les parois et sur le fond', () => {
    const room = build();
    const duct = room.floorPlan!.ducts[0]!;
    const end = levelEndAtEnd(room, room.floorPlan!, duct, 1);
    expect(end.mechanism).toMatchObject({ type: 'exit', walk: true, locked: false });
    expect(end.position).toEqual([3, 0.17, 8.7]);
    expect(end.size[0]).toBeLessThan(0.6);
    expect(levelEndInDuct(room, room.floorPlan!, duct, 0, [3, 6]).position).toEqual([3, 0.17, 6]);
    const stop = hiddenStopInDuct(room, room.floorPlan!, duct, 0, [3, 7]);
    expect(stop).toMatchObject({ solid: true, mesh: { hidden: true }, position: [3, 0.17, 7] });
    expect(() => roomSchema.parse({ ...room, entities: [...room.entities, end, stop] })).not.toThrow();
  });

  it('suit la hauteur du conduit, montées comprises', () => {
    const room = build({ ducts: [{ id: 'conduit-1', points: [[3, 3], [3, 9]], levels: [0, 1], incline: true, capped: [false, true] }] });
    expect(levelEndInDuct(room, room.floorPlan!, room.floorPlan!.ducts[0]!, 0, [3, 6]).position[1]).toBeCloseTo(0.67, 2);
  });

  it('R-01 qui arrive au bout finit le niveau', () => {
    const room = build({ ducts: [{ id: 'conduit-1', points: [[3, 3], [3, 9]], capped: [false, true] }] });
    const end = levelEndAtEnd(room, room.floorPlan!, room.floorPlan!.ducts[0]!, 1);
    const world = new World(roomSchema.parse({ ...room, spawn: [3, 0, 3.6], entities: [...room.entities, end], settings: { ...room.settings, robotModes: { allowed: ['compact'], start: 'compact' } } }));
    world.player.splice(0, 3, 3, 0, 3.6);
    (world as unknown as { heading: number }).heading = Math.PI;
    let taken = false;
    for (let i = 0; i < 400 && !taken; i++) {
      world.step(0, 1, 1 / 30);
      taken = Boolean(world.takeWalkedExit());
    }
    expect(taken).toBe(true);
  });

  it('glissée du catalogue sur le toit d’un conduit, elle va dedans ; une caisse reste dessus', () => {
    const room = build();
    const roof = surfaceHit(room, [3, 2, 7], [0, -1, 0])!;
    const placed = placeOn(room, createPiece(room, 'exit'), roof, 'any', 0.05);
    expect(placed.valid).toBe(true);
    expect(placed.entity.position[1]).toBeLessThan(0.34);
    expect(placed.entity.size[0]).toBeLessThan(0.6);
    expect(placeOn(room, createPiece(room, 'kit:cargo-crate'), roof, 'any', 0.05).entity.position[1]).toBeGreaterThan(0.39);
  });
});

describe('une zone sur toute la pièce', () => {
  it('prend la pièce où elle est, à 30 cm des murs, et garde sa hauteur', () => {
    const room = build();
    const zone = { ...createPiece(room, 'zone'), position: [7, 0.5, 1] as [number, number, number] };
    expect(zoneOverRoom(room, zone)).toMatchObject({ label: 'Bureau', zone: { position: [8, 0.5, 2.5], size: [3.4, 1, 4.4] } });
    expect(zoneOverRoom(room, { ...zone, position: [30, 0.5, 30] })).toBeUndefined();
  });

  it('dans une pièce posée en hauteur, elle se tient sur son sol (docs/219)', () => {
    const base = plan();
    const room = build({ doors: [], ducts: [], rooms: [base.rooms[0], { ...base.rooms[1], elevation: 1.5 }] });
    expect(zoneOverRoom(room, { ...createPiece(room, 'zone'), position: [7, 2, 1] })!.zone.position[1]).toBe(2);
  });

  it('« R-01 entre dans cette pièce » pose la zone de la pièce, puis reprend la même (docs/219)', () => {
    const room = build();
    const first = zoneWatching(room, 'b')!;
    expect(first).toMatchObject({ made: true, zone: { label: 'Pièce · Bureau', position: [8, 0.5, 2.5], size: [3.4, 1, 4.4] } });
    const again = { ...room, entities: [...room.entities, first.zone] };
    expect(zoneWatching(again, 'b')).toEqual({ made: false, zone: first.zone });
    expect(zoneWatching(again, 'a')!.made).toBe(true);
    expect(zoneWatching(room, 'absente')).toBeUndefined();
    expect(roomSchema.safeParse(again).success).toBe(true);
  });
});

describe('une zone sur une pièce en plusieurs rectangles (docs/219)', () => {
  // « Accueil » en L : son milieu tombe dans « Bureau », logé dans le creux du L.
  const rooms = [
    { ...plan().rooms[0], x: 0, z: 0, width: 3, depth: 9, parts: [{ x: 3, z: 6, width: 7, depth: 3 }] },
    { ...plan().rooms[1], x: 3, z: 0, width: 7, depth: 6 },
  ];
  const corner = () => build({ rooms, doors: [], ducts: [] });
  const holds = (zone: Entity, x: number, z: number) => entityBoxes(zone).some(({ position, size }) => Math.abs(x - position[0]) <= size[0] / 2 && Math.abs(z - position[2]) <= size[2] / 2);

  it('couvre toute la pièce à 30 cm des murs, sans trou entre ses parties, et rien d’autre', () => {
    const room = corner();
    const { zone, made } = zoneWatching(room, 'a')!;
    expect(made).toBe(true);
    expect(zone.colliders).toHaveLength(2);
    for (let x = 0.05; x < 10; x += 0.1) for (let z = 0.05; z < 9; z += 0.1) {
      const clear = [-0.3, 0.3].every(dx => [-0.3, 0.3].every(dz => (x + dx > 0 && x + dx < 3 && z + dz > 0 && z + dz < 9) || (x + dx > 0 && x + dx < 10 && z + dz > 6 && z + dz < 9)));
      expect(holds(zone, x, z), `${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(clear);
    }
    expect(roomSchema.safeParse({ ...room, entities: [...room.entities, zone] }).success).toBe(true);
  });

  it('se retrouve au second choix, appartient à sa pièce et se couvre d’un clic', () => {
    const room = corner();
    const { zone } = zoneWatching(room, 'a')!;
    const laid = { ...room, entities: [...room.entities, zone] };
    expect(zoneWatching(laid, 'a')).toEqual({ made: false, zone });
    expect(planRoomGroups(laid)!.groups.find(group => group.members.includes(zone.id))!.id).toBe('a');
    expect(zoneOverRoom(laid, zone)!.zone).toEqual(zone);
    // Ancienne zone posée sur le seul grand rectangle : « Couvrir toute la pièce » l'étend.
    const old: Entity = { ...zone, position: [1.5, 0.5, 4.5], size: [2.4, 1, 8.4] };
    delete old.colliders;
    expect(zoneOverRoom(laid, old)!.zone).toEqual(zone);
    // Emmenée dans une pièce simple, elle redevient une seule boîte.
    expect(zoneOverRoom(build(), { ...zone, position: [8, 0.5, 2.5], size: [1, 1, 1] })!.zone.colliders).toBeUndefined();
  });

  it('en jeu, R-01 y entre et passe d’une partie à l’autre sans en ressortir', () => {
    const base = corner();
    const { zone } = zoneWatching(base, 'a')!;
    const level = (spawn: [number, number, number]) => new World(roomSchema.parse({ ...base, spawn, entities: [...base.entities, zone] }));
    // Dans « Bureau », au milieu de la boîte qui entoure le L.
    expect(level([5, 0, 4.5]).active(zone.id)).toBe(false);
    const world = level([1.5, 0, 1.5]);
    for (const [x, z] of [[1.5, 7.5], [8.5, 7.5]] as const) {
      for (let tick = 0; tick < 900 && Math.hypot(x - world.player[0], z - world.player[2]) > 0.15; tick++) {
        world.heading = Math.atan2(world.player[0] - x, world.player[2] - z);
        world.drive(1, 0, 1 / 30);
        expect(world.active(zone.id)).toBe(true);
      }
      expect(Math.hypot(x - world.player[0], z - world.player[2])).toBeLessThan(0.2);
    }
  });
});

describe('une porte à deux vantaux est une seule porte', () => {
  it('son second vantail n’est ni un objet des réactions, ni une cible de fil, ni un lien à lire', () => {
    const room = applyFloorPlan(build(), plan()) as Room;
    expect(room.entities.some(item => item.id === 'plan-leaf-porte-1')).toBe(true);
    expect(room.links).toContainEqual(expect.objectContaining({ from: 'plan-door-porte-1', to: 'plan-leaf-porte-1' }));
    expect(reactionObjects(room).map(item => item.id)).not.toContain('plan-leaf-porte-1');
    const withButton = { ...room, entities: [...room.entities, createPiece(room, 'switch')] };
    const button = withButton.entities.at(-1)!;
    expect(entityConnections(withButton, button.id)!.output!.candidates.map(item => item.value).filter(value => value.startsWith('plan-'))).toContain('plan-door-porte-1/in');
    expect(entityConnections(withButton, button.id)!.output!.candidates.some(item => item.value.startsWith('plan-leaf-'))).toBe(false);
    const rules = levelLogic(room).sections.find(section => section.system === 'rule')?.lines ?? [];
    expect(rules.some(line => line.key.startsWith('plan-leaf-'))).toBe(false);
  });

  it('son encadrement porte le nom des pièces, pas un identifiant', () => {
    expect(build().entities.find(item => item.id === 'plan-frame-porte-1')!.label).toBe('Encadrement · Accueil / Bureau');
  });
});

it('la capsule de départ, posée sur le départ du robot, n’est pas une erreur ; une caisse, si', () => {
  const room = build();
  const at = (choice: string, more: object = {}) => {
    const made = createPiece(room, choice);
    return { ...room, spawn: [2, 0, 2] as [number, number, number], entities: [...room.entities, { ...made, position: [2, made.size[1] / 2, 2] as [number, number, number], ...more }] };
  };
  const inside = (level: Room) => levelIssues(level).filter(issue => issue.text.startsWith('Le départ du robot est dans'));
  expect(inside(at('capsule', { mechanism: { ...createPiece(room, 'capsule').mechanism, start: true } }) as Room)).toEqual([]);
  expect(inside(at('block') as Room)).toHaveLength(1);
});
