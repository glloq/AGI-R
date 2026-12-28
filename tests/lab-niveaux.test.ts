// docs/200 : ce que refaire des morceaux des niveaux 1 et 2 dans le Lab a montré.
import { describe, expect, it } from 'vitest';
import { entityConnections } from '../src/content/connections';
import { hiddenStopInDuct, levelEndAtEnd, levelEndInDuct } from '../src/content/duct-end-of-level';
import { applyFloorPlan, floorPlanRoom } from '../src/content/floor-plan';
import { levelIssues } from '../src/content/level-checks';
import { levelLogic } from '../src/content/level-logic';
import { createPiece } from '../src/content/pieces';
import { reactionObjects } from '../src/content/reaction-words';
import { floorPlanSchema, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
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
