import { describe, expect, it } from 'vitest';
import { applyFloorPlan, checkFloorPlan, floorPlanEntities, floorPlanRoom, MAX_STRUCTURE, officeFloorPlan, planSegments, roomAt, singleRoomPlan, structureChange } from '../src/content/floor-plan';
import { createPiece } from '../src/content/pieces';
import { type Entity, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

type Box = { min: number[]; max: number[] };
const box = (entity: Entity): Box => ({
  min: entity.position.map((value, axis) => value - entity.size[axis]! / 2),
  max: entity.position.map((value, axis) => value + entity.size[axis]! / 2),
});
const overlap = (a: Box, b: Box) => [0, 1, 2].map(axis => Math.min(a.max[axis]!, b.max[axis]!) - Math.max(a.min[axis]!, b.min[axis]!));
/** Whether a point at height y is inside a solid structure box. */
const blocked = (entities: readonly Entity[], x: number, y: number, z: number) => entities.some(entity => {
  const { min, max } = box(entity);
  return x > min[0]! && x < max[0]! && y > min[1]! && y < max[1]! && z > min[2]! && z < max[2]!;
});

describe('plan d’étage → structure', () => {
  it('une pièce de n’importe quelle taille : sol, plafond, quatre murs fermés', () => {
    for (const [width, depth] of [[3, 2], [6, 5], [25, 14.5], [80, 60]] as const) {
      const entities = floorPlanEntities(singleRoomPlan(width, depth, 3));
      expect(entities.filter(entity => entity.structure === 'wall')).toHaveLength(4);
      expect(entities.filter(entity => entity.structure === 'floor')).toHaveLength(1);
      // Closed: just outside the middle of each side, a wall at robot height.
      for (const [x, z] of [[0, -depth / 2], [0, depth / 2], [-width / 2, 0], [width / 2, 0]]) expect(blocked(entities, x!, 0.3, z!)).toBe(true);
      // Corners closed too, and nothing inside.
      expect(blocked(entities, width / 2 + 0.05, 1, depth / 2 + 0.05)).toBe(true);
      expect(blocked(entities, 0, 1, 0)).toBe(false);
    }
  });

  it('aucune boîte ne recouvre une autre : pas de faces qui scintillent', () => {
    for (const plan of [singleRoomPlan(), officeFloorPlan()]) {
      const entities = floorPlanEntities(plan).filter(entity => entity.structure === 'wall' || entity.structure === 'lintel');
      entities.forEach((a, i) => entities.slice(i + 1).forEach(b => {
        const [x, y, z] = overlap(box(a), box(b));
        expect(x! > 1e-6 && y! > 1e-6 && z! > 1e-6, `${a.id} × ${b.id}`).toBe(false);
      }));
    }
  });

  it('quatre pièces en croix : jonction en +, murs fermés sans recouvrement', () => {
    const room = (id: string, x: number, z: number) => ({ id, label: id, x, z, width: 3, depth: 3,
      floor: { material: 'wood' }, ceiling: { material: 'plaster' }, walls: { material: 'plaster' } });
    const plan = { version: 1 as const, height: 2.5, wall: 0.2, rooms: [room('a', 0, 0), room('b', 3, 0), room('c', 0, 3), room('d', 3, 3)],
      doors: [{ id: 'ab', x: 3, z: 1.5, width: 0.9, height: 2 }, { id: 'cd', x: 3, z: 4.5, width: 0.9, height: 2 }] };
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const walls = entities.filter(entity => entity.structure === 'wall' || entity.structure === 'lintel');
    walls.forEach((a, i) => walls.slice(i + 1).forEach(b => {
      const [x, y, z] = overlap(box(a), box(b));
      expect(x! > 1e-6 && y! > 1e-6 && z! > 1e-6, `${a.id} × ${b.id}`).toBe(false);
    }));
    // The crossing itself is solid, and so is every outside corner.
    for (const [x, z] of [[3.02, 3.02], [2.98, 2.98], [0, 0], [6, 0], [0, 6], [6, 6], [-0.05, -0.05]]) expect(blocked(entities, x!, 1, z!), `${x},${z}`).toBe(true);
    expect(blocked(entities, 3, 0.3, 1.5)).toBe(false);
  });

  it('étage de bureau : couloir, huit pièces, chaque porte s’ouvre sur le couloir', () => {
    const plan = officeFloorPlan();
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    expect(entities.length).toBeLessThanOrEqual(MAX_STRUCTURE);
    expect(entities.filter(entity => entity.structure === 'lintel')).toHaveLength(7);
    for (const door of plan.doors) {
      // The robot (38 cm high) passes through the opening; the lintel stays above the door.
      expect(blocked(entities, door.x, 0.3, door.z), door.id).toBe(false);
      expect(blocked(entities, door.x, 1.9, door.z), door.id).toBe(false);
      expect(blocked(entities, door.x, 2.4, door.z), door.id).toBe(true);
      // Beside the door frame, the wall is there.
      expect(blocked(entities, door.x + 0.7, 0.3, door.z), door.id).toBe(true);
    }
    // The corridor is free from end to end: walls of the rooms on both sides that fall on the
    // same line never cross it.
    for (let x = -7.8; x <= 7.8; x += 0.2) expect(blocked(entities, x, 0.3, 0), `couloir x = ${x.toFixed(1)}`).toBe(false);
    expect(entities.some(entity => entity.label.includes('Couloir / Couloir'))).toBe(false);
    // Shared walls are built once: the wall between two offices is a single run.
    const between = entities.filter(entity => entity.label === 'Mur · Bureau 1 / Bureau 2');
    expect(between).toHaveLength(1);
  });

  it('chaque côté d’un mur prend la texture de la pièce qu’il regarde', () => {
    const plan = officeFloorPlan();
    const entities = floorPlanEntities(plan);
    const wall = entities.find(entity => entity.label === 'Mur · Bureau 1 / Bureau 2')!;
    // A 'z' wall: west face towards office 1, east face towards office 2 (same finish here).
    expect(wall.surface?.faces?.west?.material).toBe('plaster');
    const corridor = entities.find(entity => entity.label === 'Mur · Salle de réunion / Salle de pause')!;
    expect(corridor.surface?.faces?.west?.material).toBe('plaster');
    expect(corridor.surface?.faces?.east?.material).toBe('painted');
    // The floor of each room has its own material.
    expect(entities.find(entity => entity.id === 'plan-floor-reserve')!.surface?.material).toBe('concrete');
    expect(entities.find(entity => entity.id === 'plan-floor-bureau-1')!.surface?.material).toBe('carpet');
    expect(entities.find(entity => entity.id === 'plan-ceiling-bureau-1')!.castShadow).toBe(false);
  });

  it('refuse les chevauchements, les portes vers l’extérieur, dans un angle ou trop hautes', () => {
    const base = officeFloorPlan();
    const withRooms = (rooms: FloorPlan['rooms']) => ({ ...base, rooms });
    expect(checkFloorPlan(withRooms([...base.rooms, { ...base.rooms[1]!, id: 'double', label: 'Double', x: -7 }]))[0]).toMatch(/se chevauchent/);
    expect(checkFloorPlan({ ...base, doors: [{ id: 'dehors', x: -8, z: 0, width: 0.9, height: 2.1 }] })[0]).toMatch(/extérieur/);
    expect(checkFloorPlan({ ...base, doors: [{ id: 'angle', x: -4.3, z: -1, width: 0.9, height: 2.1 }] }).join()).toMatch(/angle/);
    expect(checkFloorPlan({ ...base, doors: [{ id: 'haute', x: -6, z: -1, width: 0.9, height: 2.7 }] }).join()).toMatch(/plus haute/);
    expect(checkFloorPlan({ ...base, doors: [{ id: 'nulle-part', x: -6, z: -3, width: 0.9, height: 2.1 }] })[0]).toMatch(/pas sur un mur/);
  });

  it('une porte sur un mur extérieur reste fermée, sans mécanisme, jusqu’à ce qu’une pièce soit derrière', () => {
    // A 6 × 5 room (x −3..3): a door on its west wall, nothing behind it.
    const alone = { ...singleRoomPlan(), doors: [{ id: 'facade', x: -3, z: 0, width: 0.9, height: 2.1, kind: 'door' as const, auto: true }] };
    expect(checkFloorPlan(alone)).toEqual([]);
    // A passage there would let R-01 out: still refused.
    expect(checkFloorPlan({ ...alone, doors: [{ ...alone.doors[0]!, kind: 'passage' as const }] })[0]).toMatch(/extérieur/);
    const room = floorPlanRoom(alone, 'facade', 'Façade');
    const leaf = room.entities.find(entity => entity.id === 'plan-door-facade')!;
    expect(leaf.mechanism).toBeUndefined();
    expect(leaf.label).toMatch(/condamnée/);
    expect(leaf.solid).toBe(true);
    expect(room.entities.some(entity => entity.id === 'plan-zone-facade')).toBe(false);
    expect(room.links).toEqual([]);
    // The opening is shut by the leaf: the robot cannot get out.
    expect(blocked(room.entities, -3, 0.2, 0)).toBe(true);
    // A room behind it: the same door now opens as the robot comes.
    const behind = { ...alone, rooms: [...alone.rooms, { ...alone.rooms[0]!, id: 'piece-2', label: 'Derrière', x: -7, width: 4 }] };
    const opened = applyFloorPlan(room, behind);
    expect(opened.entities.find(entity => entity.id === 'plan-door-facade')!.mechanism?.type).toBe('door');
    expect(opened.links).toContainEqual(expect.objectContaining({ from: 'plan-zone-facade', to: 'plan-door-facade' }));
    // Back to nowhere: the leaf is shut again and what was wired to it goes.
    const lever = createPiece(opened, 'switch', 0, 1);
    const wired = { ...opened, entities: [...opened.entities, lever], links: [{ from: lever.id, to: 'plan-door-facade', input: 'in' }] };
    const shut = applyFloorPlan(roomSchema.parse(wired), alone);
    expect(shut.entities.find(entity => entity.id === 'plan-door-facade')!.mechanism).toBeUndefined();
    expect(shut.links).toEqual([]);
  });

  it('une salle construite depuis le plan est valide, garde son plan et démarre dans la première pièce', () => {
    const room = floorPlanRoom(officeFloorPlan(), 'etage', 'Étage de bureau');
    expect(roomSchema.parse(room)).toEqual(room);
    expect(room.floorPlan?.rooms).toHaveLength(8);
    expect(roomAt(room.floorPlan!, room.spawn[0], room.spawn[2])?.id).toBe('couloir');
  });

  it('modifier le plan reconstruit la structure et garde le contenu de la salle', () => {
    const room = floorPlanRoom(singleRoomPlan(6, 5), 'piece', 'Pièce');
    const crate = createPiece(room, 'kit:cargo-crate', 1, 1);
    const furnished = roomSchema.parse({ ...room, entities: [...room.entities, crate] });
    const wider = applyFloorPlan(furnished, singleRoomPlan(10, 5));
    expect(wider.entities.some(entity => entity.id === crate.id)).toBe(true);
    const west = wider.entities.filter(entity => entity.structure === 'wall').map(entity => entity.position[0]);
    expect(Math.min(...west)).toBeCloseTo(-5, 6);
  });

  it('supprimer une pièce libère les objets posés sur son sol (pas de parent disparu)', () => {
    const plan = officeFloorPlan();
    const room = floorPlanRoom(plan, 'etage', 'Étage');
    const crate = { ...createPiece(room, 'kit:cargo-crate', -6, -3), parent: 'plan-floor-bureau-1' };
    const furnished = roomSchema.parse({ ...room, entities: [...room.entities, crate] });
    const without = { ...plan, rooms: plan.rooms.filter(item => item.id !== 'bureau-1'), doors: plan.doors.filter(item => item.id !== 'porte-bureau-1') };
    const rebuilt = applyFloorPlan(furnished, without);
    const kept = rebuilt.entities.find(entity => entity.id === crate.id)!;
    expect(kept.parent).toBeUndefined();
    // A crate on a room that stays keeps its floor as parent.
    const stays = applyFloorPlan(furnished, plan).entities.find(entity => entity.id === crate.id)!;
    expect(stays.parent).toBe('plan-floor-bureau-1');
  });

  it('l’éditeur 3D ne déplace, ne redimensionne ni ne supprime la structure', () => {
    const room = floorPlanRoom(singleRoomPlan(), 'piece', 'Pièce');
    const wall = room.entities.find(entity => entity.structure === 'wall')!;
    const moved = { ...room, entities: room.entities.map(entity => entity === wall ? { ...entity, position: [wall.position[0] + 1, wall.position[1], wall.position[2]] as Entity['position'] } : entity) };
    expect(structureChange(room, moved)).toMatch(/suit sa pièce/);
    expect(structureChange(room, { ...room, entities: room.entities.filter(entity => entity !== wall) })).toMatch(/suit sa pièce/);
    // A material change is allowed (the face of a wall), and so is any change to the content.
    const painted = { ...room, entities: room.entities.map(entity => entity === wall ? { ...entity, surface: { material: 'brick' } } : entity) } as typeof room;
    expect(structureChange(room, painted)).toBeUndefined();
  });

  it('les segments décrivent les pièces de chaque côté', () => {
    const segments = planSegments(officeFloorPlan());
    const door = segments.find(segment => segment.door?.id === 'porte-pause')!;
    expect(door.kind).toBe('door');
    expect([door.before?.id, door.after?.id]).toEqual(['couloir', 'pause']);
  });
});
