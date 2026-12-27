import { ROBOT_LAMP } from '../src/runtime/lighting';
import { expect, test } from 'vitest';
import { Texture } from 'three';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { materialsRoom } from './fixtures/scenes/materials-lab';
import { rotateEntity } from '../src/content/room-edit';
import { World } from '../src/runtime/world';
import { buildDecal, decalExtent } from '../src/rendering/surfaces/decal';
import { act } from './hands-kit';

test('un marquage toujours visible l’est dès le départ, les marquages cachés attendent leur lumière', () => {
  const world = new World(materialsRoom());
  const byId = (id: string) => world.room.entities.find(entity => entity.id === id)!;
  expect(world.active('code-mark')).toBe(true);
  expect(world.visible(byId('code-mark'))).toBe(true);
  expect(world.active('lamp-mark')).toBe(false);
  expect(world.visible(byId('lamp-mark'))).toBe(false);
  world.player.splice(0, 3, -1.9, 0, 1.75);
  expect(act(world, { type: 'interact', entity: 'lamp-switch' })).toBe(true);
  world.drive(0, 0, 1 / 30);
  expect(world.active('lamp-mark')).toBe(true);
  expect(world.visible(byId('lamp-mark'))).toBe(true);
});

test('l’œil n’apparaît que sous la lampe du robot, à portée et dans le cône', () => {
  const world = new World(materialsRoom());
  world.player.splice(0, 3, 0, 0, -0.5);
  world.heading = 0;
  world.drive(0, 0, 1 / 30);
  expect(world.active('uv-mark')).toBe(false);
  expect(world.apply({ type: 'lamp' })).toBe(true);
  world.drive(0, 0, 1 / 30);
  expect(world.active('uv-mark')).toBe(true);
  // Turned away: the cone no longer reaches the wall.
  world.heading = Math.PI / 2;
  world.drive(0, 0, 1 / 30);
  expect(world.active('uv-mark')).toBe(false);
  // Facing it again but too far (lamp range 8 m since GR-9: 4 m further than the 2.2 m of a 4 m lamp).
  world.heading = 0;
  world.player.splice(0, 3, 0, 0, 2.2 + ROBOT_LAMP.range - 4);
  world.drive(0, 0, 1 / 30);
  expect(world.active('uv-mark')).toBe(false);
});

test('le code peint au plafond ouvre le terminal', () => {
  const world = new World(materialsRoom());
  expect(world.active('ceiling-code')).toBe(true);
  world.player.splice(0, 3, 1.2, 0, 1.75);
  world.heading = Math.PI;
  expect(world.apply({ type: 'answer', entity: 'terminal', text: '24' })).toBe('incorrect');
  expect(world.apply({ type: 'answer', entity: 'terminal', text: '42' })).toBe('accepted');
  expect(world.active('terminal-lamp')).toBe(true);
});

test('le marquage est un plan tourné vers sa face, posé devant sa boîte, sans ombre portée', () => {
  const room = materialsRoom();
  for (const id of ['code-mark', 'ceiling-code', 'uv-mark', 'lamp-mark']) {
    const entity = room.entities.find(item => item.id === id)!;
    const marking = entity.mechanism!;
    if (marking.type !== 'decal') throw new Error('decal attendu');
    const { mesh } = buildDecal({ ...entity, mechanism: { ...marking, content: 'texture', texture: 'tex-0123456789abcdef' } }, () => new Texture());
    const normal = mesh.geometry.getAttribute('normal');
    const axis = marking.facing[1] === 'x' ? 0 : marking.facing[1] === 'y' ? 1 : 2;
    const sign = marking.facing[0] === '+' ? 1 : -1;
    expect(normal.getComponent(0, axis)).toBeCloseTo(sign);
    const position = mesh.geometry.getAttribute('position');
    expect(position.getComponent(0, axis) * sign).toBeGreaterThan(entity.size[axis] / 2);
    expect(mesh.castShadow).toBe(false);
    const extent = decalExtent(entity, marking.facing);
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox!;
    const spans = [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z].filter((_, i) => i !== axis).sort();
    expect(spans).toEqual(expect.arrayContaining([expect.closeTo(extent[0]), expect.closeTo(extent[1])]));
  }
});

test('le schéma exige le contenu choisi et une vraie lampe ; la rotation suit l’orientation', () => {
  const shell = createClosedRoom('m', 'M', { width: 4, depth: 4, height: 2.4 });
  const decal = { id: 'm1', label: 'M', position: [0, 1, -1.99], size: [0.4, 0.4, 0.01], color: '#ffffff', solid: false,
    mechanism: { type: 'decal', facing: '+z', content: 'text' } };
  expect(roomSchema.safeParse({ ...shell, entities: [...shell.entities, decal] }).success).toBe(false);
  const text = { ...decal, mechanism: { ...decal.mechanism, text: 'A' } };
  expect(roomSchema.safeParse({ ...shell, entities: [...shell.entities, text] }).success).toBe(true);
  const byLight = { ...decal, mechanism: { ...text.mechanism, reveal: 'light', light: 'north' } };
  expect(roomSchema.safeParse({ ...shell, entities: [...shell.entities, byLight] }).success).toBe(false);
  const parsed = roomSchema.parse({ ...shell, entities: [...shell.entities, text] });
  const turned = rotateEntity(parsed.entities.at(-1)!, 1);
  expect(turned.mechanism?.type === 'decal' && turned.mechanism.facing).toBe('+x');
  expect(turned.size).toEqual([0.01, 0.4, 0.4]);
});

test('un texte peint se lit de gauche à droite pour qui regarde la face', () => {
  const base = { id: 'm', label: 'M', position: [0, 1, 0] as [number, number, number], size: [0.4, 0.4, 0.4] as [number, number, number], color: '#fff', solid: false };
  for (const facing of ['+x', '-x', '+z', '-z'] as const) {
    const { mesh } = buildDecal({ ...base, mechanism: { type: 'decal', facing, content: 'texture', texture: 'tex-0123456789abcdef', clue: true, reveal: 'always', frame: 'none' } }, () => new Texture());
    const position = mesh.geometry.getAttribute('position');
    const uv = mesh.geometry.getAttribute('uv');
    // Vertex 0 and 1 of a PlaneGeometry share v and differ in u (left → right of the picture).
    expect(uv.getX(1)).toBeGreaterThan(uv.getX(0));
    const right = [position.getX(1) - position.getX(0), position.getY(1) - position.getY(0), position.getZ(1) - position.getZ(0)];
    const n = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+z': [0, 0, 1], '-z': [0, 0, -1] }[facing];
    // Viewer looks along -n with +Y up: their right is (-n) × up = (n_z, 0, -n_x).
    const expected = [n[2]!, 0, -n[0]!];
    expect(right[0]! * expected[0]! + right[2]! * expected[2]!).toBeGreaterThan(0);
  }
});

test('au sol, un texte ou une flèche tourne avec son objet', () => {
  const arrow = (yaw: number, size: [number, number, number]) => ({
    id: 'fleche', label: 'Flèche', position: [0, 0, 0], size, color: '#ffffff', solid: false, yaw,
    mechanism: { type: 'decal', facing: '+y', content: 'symbol', symbol: 'arrow-up', clue: false, reveal: 'always', frame: 'none' },
  }) as unknown as Parameters<typeof buildDecal>[0];
  // A quarter turn swaps the sides of the picture, as it does those of its box.
  expect(decalExtent(arrow(0, [0.4, 0.01, 1.2]), '+y')).toEqual([0.4, 1.2]);
  expect(decalExtent(arrow(1, [1.2, 0.01, 0.4]), '+y')).toEqual([0.4, 1.2]);
  // Three quarters: the top of the picture (first two corners of its plane) points east, for who rolls that way.
  const painted = arrow(3, [1.2, 0.01, 0.4]);
  const { mesh } = buildDecal({ ...painted, mechanism: { type: 'decal', facing: '+y', content: 'texture', texture: 'tex-0123456789abcdef', clue: true, reveal: 'always', frame: 'none' } }, () => new Texture());
  const corners = mesh.geometry.getAttribute('position');
  expect([corners.getX(0), corners.getX(1), corners.getX(2), corners.getX(3)].map(x => Number(x.toFixed(2)))).toEqual([0.6, 0.6, -0.6, -0.6]);
  // On a wall, `facing` says it all: the turn changes nothing.
  expect(decalExtent(arrow(1, [0.01, 1, 0.4]), '+x')).toEqual([0.4, 1]);
});
