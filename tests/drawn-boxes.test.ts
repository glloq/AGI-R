import { expect, test } from 'vitest';
import { compoundBoxes, refitColliders } from '../src/apps/collision-geometry';
import { collisionBodies } from '../src/content/collision-bodies';
import { boxEdges, boxesOf, boxesUnder, drawnBox, drawRefusal, hitBox, movedBox, toObject, toRoom, withDrawnBoxes, withFace, type V3 } from '../src/content/drawn-boxes';
import { collidersOf, formSize, withFormChange } from '../src/content/forms';
import { allowedLods, effectiveLod, meshKind, toKind, toLod } from '../src/content/mesh-config';
import type { Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { rotateEntity } from '../src/content/room-edit';
import { buildTemplate } from '../src/content/room-templates';
import { surfacePatches } from '../src/rendering/surfaces/patches';
import { World } from '../src/runtime/world';

/** A counter with a grille over it: 2 m wide, 2 m high, 40 cm deep. */
const desk: Entity = { id: 'desk', label: 'Guichet', position: [1, 1, -1], size: [2, 2, 0.4], color: '#8a8a8a', solid: true, model: 'block' };
const bars = [{ min: [0.2, 1, 0] as V3, max: [0.3, 2, 0.4] as V3 }, { min: [0, 0, 0] as V3, max: [2, 0.9, 0.4] as V3 }];

test('une boîte dessinée est écrite en parts de l’objet, solide, et relue telle quelle', () => {
  const drawn = withDrawnBoxes({ ...desk, solid: false }, bars);
  expect(drawn.solid).toBe(true);
  expect(drawn.mesh).toEqual({ lod: 'drawn' });
  expect(drawn.colliders![0]).toEqual({ min: [0.1, 0.5, 0], max: [0.15, 1, 1] });
  expect(boxesOf(drawn)).toEqual(bars);
  expect(meshKind(drawn)).toBe('simple');
  expect(effectiveLod(drawn)).toBe('drawn');
  expect(allowedLods(drawn, 'simple', { compound: false, geometry: true })).toContain('drawn');
  expect(allowedLods(desk, 'simple', { compound: false, geometry: true })).not.toContain('drawn');
  // The last one gone: the whole box again.
  const { mesh, colliders } = withDrawnBoxes(drawn, []);
  expect([mesh, colliders]).toEqual([undefined, undefined]);
});

test('la salle l’accepte et le moteur ne teste que ces boîtes, tournées avec l’objet', () => {
  const room = buildTemplate('empty', { width: 8, depth: 8, height: 3 });
  const drawn = withDrawnBoxes(desk, bars);
  const parsed = roomSchema.parse({ ...room, entities: [...room.entities, drawn] });
  const bodies = new World(parsed).bodies.filter(body => body.id === 'desk');
  expect(bodies).toHaveLength(2);
  expect(bodies[0]!.position.map(value => Number(value.toFixed(3)))).toEqual([0.25, 1.5, -1]);
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, { ...drawn, mesh: { lod: 'drawn', geometric: true } }] }).success).toBe(false);
  // A quarter turn: the bar follows its side of the object.
  const [bar] = collisionBodies([rotateEntity(drawn, 1)]);
  expect(bar!.size.map(value => Number(value.toFixed(3)))).toEqual([0.4, 1, 0.1]);
});

test('un rectangle dessiné traverse l’objet ; trop petit, il ne fait rien', () => {
  expect(drawnBox(desk.size, 2, [0.5, 1.5, 0.4], [0.402, 0.98, 0.4])).toEqual({ min: [0.4, 0.98, 0], max: [0.5, 1.5, 0.4] });
  // Dragged past the object: it stops at its side.
  expect(drawnBox(desk.size, 2, [1.8, 1.5, 0.4], [2.7, 3, 0.4])).toEqual({ min: [1.8, 1.5, 0], max: [2, 2, 0.4] });
  expect(drawnBox(desk.size, 2, [0.5, 1.5, 0.4], [0.501, 1.9, 0.4])).toBeUndefined();
});

test('une face tirée ne dépasse ni l’objet ni la face d’en face ; une boîte déplacée reste entière', () => {
  const box = bars[0]!;
  expect(withFace(box, { axis: 0, side: 'max' }, 0.62, desk.size).max[0]).toBeCloseTo(0.62);
  expect(withFace(box, { axis: 0, side: 'max' }, 5, desk.size).max[0]).toBe(2);
  expect(withFace(box, { axis: 0, side: 'max' }, 0, desk.size).max[0]).toBeCloseTo(0.21);
  expect(withFace(box, { axis: 1, side: 'min' }, -1, desk.size).min[1]).toBe(0);
  const moved = movedBox(box, [3, -0.25, 0], desk.size);
  expect(moved.max[0]).toBeCloseTo(2);
  expect(moved.min[0]).toBeCloseTo(1.9);
  expect(moved.min[1]).toBeCloseTo(0.75);
  // An object thinner than the step still takes a box.
  expect(withFace({ min: [0, 0, 0], max: [1, 1, 0.004] }, { axis: 2, side: 'max' }, 0, [1, 1, 0.004]).max[2]).toBeCloseTo(0.004);
});

test('un objet tourné librement : le rayon et les traits suivent son angle', () => {
  const turned = { ...desk, angle: 30 };
  const at = toRoom(turned, [0.25, 1.5, 0.4]);
  const eye = toRoom(turned, [0.25, 1.5, 3]);
  const ray = toObject(turned, eye, at.map((value, k) => (value - eye[k]!) / 2.6));
  const hit = hitBox(ray, bars[0]!)!;
  hit.point.forEach((value, k) => expect(value).toBeCloseTo([0.25, 1.5, 0.4][k]!));
  expect(hit.axis).toBe(2);
  expect(boxesUnder(ray, bars).map(item => item.index)).toEqual([0]);
  expect(boxEdges(turned, bars[0]!)).toHaveLength(72);
});

test('changer le modèle, la forme ou la vue de l’objet garde les boîtes dessinées ; on revient à celles du modèle', () => {
  const table: Entity = { ...desk, model: 'table', size: [1.6, 0.75, 0.8] };
  const drawn = withDrawnBoxes(table, [{ min: [0, 0, 0], max: [1.6, 0.4, 0.8] }]);
  expect(refitColliders({ ...drawn, model: 'desk' }).colliders).toEqual(drawn.colliders);
  const own = compoundBoxes(table)!;
  expect(own.length).toBeGreaterThan(1);
  expect(compoundBoxes(drawn)).toEqual(own);
  expect(toKind(drawn, 'simple', compoundBoxes(drawn))).toMatchObject({ colliders: own });
  expect(toLod(drawn, 'auto', own).mesh).toBeUndefined();
  // The model's boxes, asked for on a table already turned, are those a turn would have given.
  const turned = rotateEntity(table, 1);
  compoundBoxes(turned)!.forEach((box, index) => (['min', 'max'] as const).forEach(end => box[end].forEach((value, k) => expect(value).toBeCloseTo(rotateEntity({ ...table, colliders: own }, 1).colliders![index]![end][k]!))));

  const params = { shape: 'worktable', params: {} } as unknown as NonNullable<Entity['form']>;
  const form: Entity = { ...desk, form: params, size: formSize(params) as V3 };
  const kept = withFormChange(withDrawnBoxes(form, [{ min: [0, 0, 0], max: [0.5, 0.5, 0.5] }]), { param: ['w', 1.2] });
  expect(kept.colliders).toHaveLength(1);
  expect(compoundBoxes(kept)).toEqual(collidersOf(kept.form!).colliders);
});

test('un bloc peint garde son dessin entier', () => {
  const wall = { ...desk, surface: { material: 'concrete' } } as unknown as Entity;
  expect(surfacePatches(withDrawnBoxes(wall, bars))).toEqual(surfacePatches(wall));
});

test('ce qui ne peut pas avoir ses boîtes le dit', () => {
  expect(drawRefusal(desk)).toBeUndefined();
  expect(drawRefusal({ ...desk, solid: false })).toBeUndefined();
  expect(drawRefusal({ ...desk, solid: false, grippable: true })).toMatch(/petit objet porté/);
  expect(drawRefusal({ ...desk, structure: 'wall' })).toMatch(/plan/);
  expect(drawRefusal({ ...desk, shape: 'ramp' })).toMatch(/pente/);
});
