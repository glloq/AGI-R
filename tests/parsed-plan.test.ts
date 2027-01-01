import { expect, it } from 'vitest';
import { parsedPlan } from '../src/content/parsed-plan';
import { floorPlanSchema } from '../src/content/room';
import { singleRoomPlan } from '../src/content/floor-plan';

/** Lot RESSOURCES-1: the plan of a document is read through its schema once. */
const source = () => structuredClone(singleRoomPlan(6, 6));

it('gives the plan the schema gives, and the same one again', () => {
  const input = source();
  const plan = parsedPlan(input);
  expect(plan).toEqual(floorPlanSchema.parse(input));
  expect(parsedPlan(input)).toBe(plan);
  expect(parsedPlan(plan)).toBe(plan);
  expect(parsedPlan(structuredClone(input))).not.toBe(plan);
});

it('refuses what the schema refuses, every time', () => {
  for (const wrong of [undefined, null, 'plan', { rooms: 1 }]) expect(() => parsedPlan(wrong)).toThrow();
  const wrong = { rooms: 1 };
  expect(() => parsedPlan(wrong)).toThrow();
  expect(() => parsedPlan(wrong)).toThrow();
});

it('shared, it is never written: frozen here, and a source changed in place is refused', () => {
  const input = source();
  const plan = parsedPlan(input);
  expect(Object.isFrozen(plan)).toBe(true);
  expect(Object.isFrozen(plan.rooms[0])).toBe(true);
  input.rooms.pop();
  expect(() => parsedPlan(input)).toThrow('modifié sur place');
});
