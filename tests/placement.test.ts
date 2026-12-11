import { expect, test } from 'vitest';
import { createPiece, pieceMount } from '../src/content/pieces';
import { buildTemplate, roomTemplates, type TemplateId } from '../src/content/room-templates';
import { roomSchema } from '../src/content/room-migrations';
import { aimAngles, aimEntity, arrange, overlapping, placeOn, slideOn, slidesOnSurfaces, surfaceHit } from '../src/runtime/placement';
import { lightDirection } from '../src/runtime/lighting';

const room = buildTemplate('empty', { width: 4, depth: 4, height: 2.5 });

test('le rayon trouve la face visée et sa normale : sol, mur, plafond, dessus de table', () => {
  expect(surfaceHit(room, [0, 1, 0], [0, -1, 0])).toMatchObject({ face: 'top', normal: [0, 1, 0] });
  expect(surfaceHit(room, [0, 1, 0], [0, 0, -1])).toMatchObject({ face: 'south', normal: [0, 0, 1] });
  expect(surfaceHit(room, [0, 1, 0], [0, 1, 0])?.normal).toEqual([0, -1, 0]);
  const lab = buildTemplate('tech-lab', { width: 4, depth: 4, height: 2.5 });
  // The bench offers its top (a collider), not its bounding box.
  const top = surfaceHit(lab, [0, 1.5, -1.6], [0, -1, 0])!;
  expect(top.entity.id).toBe('bench-north');
  expect(top.point[1]).toBeCloseTo(0.9, 3);
});

test('une caisse se pose sur le sol ou une table, alignée sur la grille, et refuse le chevauchement', () => {
  const crate = createPiece(room, 'kit:cargo-crate');
  const floor = surfaceHit(room, [0.37, 1, 0.12], [0, -1, 0])!;
  const placed = placeOn(room, crate, floor, pieceMount('kit:cargo-crate'), 0.25);
  expect(placed.valid).toBe(true);
  expect(placed.entity.position).toEqual([0.25, 0.251, 0]);
  const occupied = { ...room, entities: [...room.entities, placed.entity] };
  const again = placeOn(occupied, createPiece(occupied, 'kit:cargo-crate'), floor, 'floor', 0.25);
  expect(again.valid).toBe(false);
  expect(again.reason).toMatch(/Chevauche/);
  const wall = surfaceHit(room, [0, 1, 0], [0, 0, -1])!;
  expect(placeOn(room, crate, wall, 'floor', 0.25).valid).toBe(false);
});

test('un bouton se fixe au mur, face à la pièce ; un plafonnier au plafond seulement', () => {
  const button = createPiece(room, 'switch');
  for (const [direction, facing] of [[[0, 0, -1], 'north'], [[1, 0, 0], 'east'], [[-1, 0, 0], 'west']] as const) {
    const hit = surfaceHit(room, [0, 1, 0], [...direction])!;
    const placed = placeOn(room, button, hit, pieceMount('switch'), 0.05);
    expect(placed.valid, facing).toBe(true);
    // Against the wall, inside the room.
    const axis = direction[0] ? 0 : 2;
    const inner = hit.point[axis]!;
    expect(Math.abs(placed.entity.position[axis]! - inner)).toBeCloseTo(placed.entity.size[axis]! / 2 + 0.001, 6);
    expect(roomSchema.safeParse({ ...room, entities: [...room.entities, placed.entity] }).success).toBe(true);
  }
  const marking = createPiece(room, 'decal');
  const east = placeOn(room, marking, surfaceHit(room, [0, 1, 0], [1, 0, 0])!, 'any', 0.05).entity;
  expect(east.mechanism?.type === 'decal' && east.mechanism.facing).toBe('-x');
  const light = createPiece(room, 'ceiling-light');
  expect(placeOn(room, light, surfaceHit(room, [0, 1, 0], [0, 1, 0])!, pieceMount('ceiling-light'), 0.1).valid).toBe(true);
  expect(placeOn(room, light, surfaceHit(room, [0, 1, 0], [0, -1, 0])!, pieceMount('ceiling-light'), 0.1).valid).toBe(false);
});

test('viser un point oriente un spot ou un projecteur exactement vers lui', () => {
  const spot = createPiece(room, 'spot-light');
  const target = [1.2, 0.3, -1.9];
  const aimed = aimEntity({ ...spot, position: [0, 1.1, 0] }, target);
  if (aimed.mechanism?.type !== 'light') throw new Error('spot attendu');
  const direction = lightDirection(aimed.mechanism);
  const delta = target.map((value, axis) => value - aimed.position[axis]!);
  const length = Math.hypot(...delta);
  direction.forEach((value, axis) => expect(value).toBeCloseTo(delta[axis]! / length, 3));
  expect(aimAngles([0, 0, 0], [0, 0, -1])).toEqual({ yaw: Math.atan2(0, 1), pitch: 0 });
});

test('chaque modèle de salle est valide, fermé, sans chevauchement, départ libre, de 3 à 6 m', () => {
  for (const id of Object.keys(roomTemplates) as TemplateId[]) {
    for (const size of [{ width: 3, depth: 3, height: 2.2 }, { width: 6, depth: 6, height: 3 }, { width: 5, depth: 4, height: 2.5 }]) {
      const built = buildTemplate(id, size);
      expect(built.entities.some(entity => entity.id === 'ceiling')).toBe(true);
      for (const entity of built.entities) expect(overlapping(built, entity), `${id} ${entity.id}`).toBeUndefined();
      // The robot start is free: a 45 cm box around it touches no solid body.
      const robot = { id: 'robot-probe', label: 'R-01', position: [built.spawn[0], 0.2, built.spawn[2]], size: [0.45, 0.38, 0.45], color: '#ffffff', solid: true } as const;
      expect(overlapping(built, robot as never), `${id} départ`).toBeUndefined();
    }
  }
});

test('aligne, répartit, pose sur la surface dessous et colle à la paroi la plus proche', () => {
  const crate = (id: string, x: number, y: number, z: number) => ({ ...createPiece(room, 'kit:cargo-crate'), id, position: [x, y, z] as [number, number, number] });
  const boxes = [crate('a', -1, 0.25, -1), crate('b', 0.2, 1.2, 0.3), crate('c', 1.1, 0.8, 0.9)];
  const scene = { ...room, entities: [...room.entities, ...boxes] };
  const ids = ['a', 'b', 'c'];
  const by = (moved: readonly { id: string; position: readonly number[] }[], id: string) => moved.find(item => item.id === id)?.position;
  // Left sides on the first selected: same min X (a crate is 0.5 m wide).
  const left = arrange(scene, ids, 'min-x');
  expect(by(left.moved, 'b')![0]).toBeCloseTo(-1, 3);
  expect(by(left.moved, 'a')).toBeUndefined();
  // Centres spread evenly between the extremes.
  expect(by(arrange(scene, ids, 'distribute-z').moved, 'b')![2]).toBeCloseTo(-0.05, 3);
  // Floating crates fall on the floor; the lowest first, so a stack settles.
  const dropped = arrange(scene, ['b', 'c'], 'drop');
  expect(by(dropped.moved, 'b')![1]).toBeCloseTo(0.251, 3);
  expect(by(dropped.moved, 'c')![1]).toBeCloseTo(0.251, 3);
  const stacked = { ...room, entities: [...room.entities, crate('low', 0, 0.25, 0), crate('high', 0, 1.6, 0)] };
  expect(by(arrange(stacked, ['high'], 'drop').moved, 'high')![1]).toBeCloseTo(0.751, 3);
  // Against the nearest wall: c is 0.9 m from the east wall (x = 2) and 1.1 m from the south one.
  const wall = arrange(scene, ['c'], 'wall');
  expect(by(wall.moved, 'c')![0]).toBeCloseTo(1.749, 3);
  // Refusals: too few objects, or an overlap.
  expect(arrange(scene, ['a'], 'centre-x').reason).toMatch(/au moins deux/);
  expect(arrange(scene, ['a', 'b'], 'distribute-x').reason).toMatch(/trois/);
  const clash = { ...room, entities: [...room.entities, crate('p', 0, 0.25, 0), crate('q', 0.8, 0.25, 0)] };
  expect(arrange(clash, ['p', 'q'], 'centre-x').reason).toMatch(/chevaucherait/);
});

test('AF-1 : une affiche déplacée glisse d’un mur à l’autre, tournée vers la pièce, et se couche au sol', () => {
  const poster = placeOn(room, createPiece(room, 'poster'), surfaceHit(room, [0, 1.3, 0], [0, 0, -1])!, 'wall', 0.05).entity;
  expect(poster.mechanism?.type === 'decal' && poster.mechanism.facing).toBe('+z');
  expect(slidesOnSurfaces(poster)).toBe(true);
  expect(slidesOnSurfaces(createPiece(room, 'kit:cargo-crate'))).toBe(false);
  const withPoster = { ...room, entities: [...room.entities, poster] };
  // Onto the east wall: it turns to face west, its width now along z.
  const east = slideOn(withPoster, poster, surfaceHit(room, [0, 1.3, 0], [1, 0, 0])!, 0.05);
  expect(east.valid).toBe(true);
  expect(east.entity.mechanism?.type === 'decal' && east.entity.mechanism.facing).toBe('-x');
  expect(east.entity.size[2]).toBeCloseTo(poster.size[0], 6);
  expect(east.entity.position[1]).toBeCloseTo(1.3, 6);
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, east.entity] }).success).toBe(true);
  // Along the same wall: same side, new place.
  const along = slideOn(withPoster, poster, surfaceHit(room, [0.6, 1, 0], [0, 0, -1])!, 0.05);
  expect(along.valid).toBe(true);
  expect(along.entity.position[0]).toBeCloseTo(0.6, 6);
  expect(along.entity.position[1]).toBeCloseTo(1, 6);
  // Onto the floor (answer 240): it lies flat, its picture keeps its size.
  const floor = slideOn(withPoster, poster, surfaceHit(room, [0, 1, 0], [0, -1, 0])!, 0.05);
  expect(floor.valid).toBe(true);
  expect(floor.entity.mechanism?.type === 'decal' && floor.entity.mechanism.facing).toBe('+y');
  expect(floor.entity.size).toEqual([0.6, 0.01, 0.85]);
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, floor.entity] }).success).toBe(true);
});

test('AF-1 : un affichage couché glisse du sol au plafond, puis remonte au mur', () => {
  const marking = placeOn(room, createPiece(room, 'decal'), surfaceHit(room, [0, 1, 0], [0, -1, 0])!, 'any', 0.05).entity;
  expect(marking.mechanism?.type === 'decal' && marking.mechanism.facing).toBe('+y');
  const ceiling = slideOn(room, marking, surfaceHit(room, [-1.2, 1, 1.2], [0, 1, 0])!, 0.05);
  expect(ceiling.valid).toBe(true);
  expect(ceiling.entity.mechanism?.type === 'decal' && ceiling.entity.mechanism.facing).toBe('-y');
  // And back up onto a wall, upright, facing the room.
  const wall = slideOn(room, marking, surfaceHit(room, [0, 1, 0], [1, 0, 0])!, 0.05);
  expect(wall.valid).toBe(true);
  expect(wall.entity.mechanism?.type === 'decal' && wall.entity.mechanism.facing).toBe('-x');
  expect(wall.entity.size).toEqual([0.01, 0.4, 0.4]);
});

test('AF-4 : un chevalet se pose debout sur un dessus, garde sa face et ne glisse pas comme une affiche', () => {
  const tent = createPiece(room, 'desk-tent');
  expect(pieceMount('desk-tent')).toBe('floor');
  const placed = placeOn(room, tent, surfaceHit(room, [0, 1, 0], [0, -1, 0])!, 'floor', 0.05);
  expect(placed.valid).toBe(true);
  expect(placed.entity.mechanism?.type === 'decal' && placed.entity.mechanism.facing).toBe('+z');
  expect(placed.entity.position[1]).toBeCloseTo(0.041, 3);
  expect(slidesOnSurfaces(placed.entity)).toBe(false);
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, placed.entity] }).success).toBe(true);
  // Lying, it would show nothing: the schema refuses it.
  const lying = { ...placed.entity, mechanism: { ...placed.entity.mechanism!, facing: '+y' } } as typeof placed.entity;
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, lying] }).success).toBe(false);
});

test('AF-5 : pupitre et kakemono se posent debout au sol, l’affiche suspendue sous le plafond, face gardée', () => {
  for (const kind of ['stand-a4', 'rollup'] as const) {
    expect(pieceMount(kind)).toBe('floor');
    const placed = placeOn(room, createPiece(room, kind), surfaceHit(room, [-1.2, 1, 0], [0, -1, 0])!, 'floor', 0.05);
    expect(placed.valid).toBe(true);
    expect(placed.entity.mechanism?.type === 'decal' && placed.entity.mechanism.facing).toBe('+z');
    expect(placed.entity.position[1]).toBeCloseTo(placed.entity.size[1] / 2, 2);
    expect(placed.entity.solid).toBe(true);
    expect(slidesOnSurfaces(placed.entity)).toBe(false);
    expect(roomSchema.safeParse({ ...room, entities: [...room.entities, placed.entity] }).success).toBe(true);
  }
  expect(pieceMount('hanging-poster')).toBe('ceiling');
  const ceiling = surfaceHit(room, [-1.2, 1, 0], [0, 1, 0])!;
  const hung = placeOn(room, createPiece(room, 'hanging-poster'), ceiling, 'ceiling', 0.05);
  expect(hung.valid).toBe(true);
  expect(hung.entity.mechanism?.type === 'decal' && hung.entity.mechanism.facing).toBe('+z');
  expect(hung.entity.position[1] + hung.entity.size[1] / 2).toBeCloseTo(ceiling.point[1], 2);
  // A hanging poster is never solid; a back of its own is kept, lying flat it is refused.
  const withBack = { ...hung.entity, mechanism: { ...hung.entity.mechanism!, verso: { text: 'SORTIE' } } } as typeof hung.entity;
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, withBack] }).success).toBe(true);
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, { ...withBack, solid: true }] }).success).toBe(false);
  const lying = { ...withBack, mechanism: { ...withBack.mechanism!, facing: '-y' } } as typeof withBack;
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, lying] }).success).toBe(false);
});
