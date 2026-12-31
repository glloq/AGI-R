import { MeshBasicMaterial, type Mesh } from 'three';
import { expect, test } from 'vitest';
import type { Entity } from '../src/content/room';
import { MovingContacts, type MovingPose } from '../src/rendering/moving-contacts';

const box = (id: string, position: Entity['position'], size: Entity['size'], extra: Partial<Entity> = {}): Entity =>
  ({ id, label: id, position, size, color: '#888888', solid: true, ...extra }) as Entity;
const floor = box('floor', [0, -0.05, 0], [12, 0.1, 12], { structure: 'floor' });
const push = { mechanism: { type: 'push-block', weight: 2 } } as Partial<Entity>;

/** The shadows laid with everything at `poses` (default: where the room puts it). */
function lay(moving: Entity[], still: Entity[] = [floor]) {
  const contacts = new MovingContacts(new MeshBasicMaterial());
  contacts.set(moving, still);
  const at = new Map<string, MovingPose | undefined>(moving.map(({ id, position: [x, y, z] }) => [id, { x, y, z, yaw: 0 }]));
  const follow = () => contacts.follow(id => at.get(id));
  const patch = (index: number) => {
    const { geometry } = contacts.group.children[0] as Mesh;
    const place = geometry.getAttribute('position');
    const corners = [0, 1, 2, 3].map(i => [place.getX(index * 4 + i), place.getY(index * 4 + i), place.getZ(index * 4 + i)] as const);
    const span = (axis: 0 | 2) => Math.max(...corners.map(c => c[axis])) - Math.min(...corners.map(c => c[axis]));
    return { x: (corners[0]![0] + corners[2]![0]) / 2, y: (corners[0]![1] + corners[2]![1]) / 2, z: (corners[0]![2] + corners[2]![2]) / 2, ys: corners.map(c => c[1]), width: span(0), depth: span(2), shade: geometry.getAttribute('shade').getX(index * 4) };
  };
  return { contacts, at, follow, patch };
}

test('l’ombre suit un objet déplacé et tourne avec lui ; rien n’est réécrit quand rien ne bouge', () => {
  const crate = box('crate', [0, 0.2, 0], [0.8, 0.4, 0.4], push);
  const { contacts, at, follow, patch } = lay([crate]);
  expect(contacts.count).toBe(1);
  expect(follow()).toBe(true);
  expect(follow()).toBe(false);
  const start = patch(0);
  expect(start.x).toBeCloseTo(0, 6);
  at.set('crate', { x: 2, y: 0.2, z: -1, yaw: Math.PI / 2 });
  expect(follow()).toBe(true);
  const moved = patch(0);
  expect([moved.x, moved.z]).toEqual([expect.closeTo(2, 6), expect.closeTo(-1, 6)]);
  expect(moved.y).toBeCloseTo(0.004, 6);
  expect(moved.width).toBeCloseTo(start.depth, 5);
  expect(moved.shade).toBeCloseTo(start.shade, 6);
  contacts.dispose();
  expect(contacts.group.children).toHaveLength(0);
});

test('elle s’efface quand l’objet monte, et disparaît quand il n’est plus dessiné', () => {
  const key = box('key', [0, 0.1, 0], [0.2, 0.2, 0.2], { solid: false, mechanism: { type: 'item' } } as Partial<Entity>);
  const { at, follow, patch } = lay([key]);
  follow();
  const full = patch(0).shade;
  at.set('key', { x: 0, y: 0.85, z: 0, yaw: 0 });
  follow();
  expect(patch(0).shade).toBeCloseTo(full / 2, 5);
  expect(patch(0).y).toBeCloseTo(0.004, 6);
  at.set('key', { x: 0, y: 2, z: 0, yaw: 0 });
  follow();
  expect(patch(0).shade).toBe(0);
  at.set('key', { x: 0, y: 0.1, z: 0, yaw: 0 });
  follow();
  expect(patch(0).shade).toBeCloseTo(full, 6);
  at.set('key', undefined);
  expect(follow()).toBe(true);
  expect(patch(0)).toMatchObject({ shade: 0, width: 0 });
  expect(follow()).toBe(false);
});

test('elle se pose sur ce qui est dessous : table, plateforme qui bouge, rampe', () => {
  const table = box('table', [3, 0.375, 0], [1, 0.75, 1]);
  const ramp = box('ramp', [-3, 0.25, 0], [2, 0.5, 1], { shape: 'ramp', slope: '+x' });
  const lift = box('lift', [0, 0.05, 3], [1, 0.1, 1], { mechanism: { type: 'elevator', mode: 'auto', travel: 1, speed: 0.4, dwell: 2 } } as Partial<Entity>);
  const crate = box('crate', [0, 0.1, 0], [0.2, 0.2, 0.2], push);
  const { at, follow, patch } = lay([lift, crate], [floor, table, ramp]);
  at.set('crate', { x: 3, y: 0.85, z: 0, yaw: 0 });
  follow();
  expect(patch(1).y).toBeCloseTo(0.754, 5);
  // Both moved in the same frame, the lift listed first or not.
  at.set('lift', { x: 0, y: 1.05, z: 3, yaw: 0 });
  at.set('crate', { x: 0, y: 1.2, z: 3, yaw: 0 });
  follow();
  expect(patch(1).y).toBeCloseTo(1.104, 5);
  // On the ramp the shadow climbs with it.
  at.set('crate', { x: -3, y: 0.35, z: 0, yaw: 0 });
  follow();
  const { y, ys, width } = patch(1);
  expect(y).toBeCloseTo(0.254, 5);
  expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(width * 0.25, 5);
});

test('une porte garde son ombre en se baissant, plus rien une fois dans le sol', () => {
  const door = box('door', [0, 0.5, 0], [0.8, 1, 0.1], { mechanism: { type: 'door', travel: [0, -1, 0] } } as Partial<Entity>);
  const { at, follow, patch } = lay([door]);
  follow();
  const full = patch(0).shade;
  at.set('door', { x: 0, y: 0, z: 0, yaw: 0 });
  follow();
  expect(patch(0).shade).toBeCloseTo(full, 6);
  at.set('door', { x: 0, y: -0.5, z: 0, yaw: 0 });
  follow();
  expect(patch(0).shade).toBe(0);
});

test('ce qui est accroché au mur ou posé sur un meuble mobile n’en a pas ; un drone et un slime, oui', () => {
  const shelf = box('shelf', [0, 0.5, 0], [1, 1, 0.4], push);
  const book = box('book', [0, 1.1, 0], [0.2, 0.2, 0.2], { solid: false });
  const sign = box('sign', [2, 1.5, 0], [0.4, 0.3, 0.1], { solid: false });
  const drone = box('drone', [-2, 0.9, 0], [0.4, 0.2, 0.4], { route: { points: [[0, 0, 1]] } } as unknown as Partial<Entity>);
  const slime = box('slime', [-3, 0.12, 0], [0.24, 0.24, 0.24], { slime: {} } as Partial<Entity>);
  expect(lay([shelf, book, sign]).contacts.count).toBe(1);
  expect(lay([drone, slime]).contacts.count).toBe(2);
});
