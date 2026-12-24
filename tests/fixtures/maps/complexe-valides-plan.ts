// The plan of Complexe with its lift and its sealed store: see complexe-valides.ts.
import { ROOM_THEMES } from '../../../src/content/floor-plan-data';
import { complexePlan } from '../../../src/content/maps/complexe';
import { floorPlanSchema, type FloorPlanInput } from '../../../src/content/room';
import { addCore } from '../../../src/content/stair-cores';

/**
 * The lift (lot ASC-1, docs/130): a robot's cabin in a shaft against the south wall, from the hall
 * up to ZIA's storey, behind lift doors, with a call button and a « présent » lamp on each landing.
 */
export const LIFT_SHAFT = { x: 4.3, z: 7, width: 2.04, depth: 2.04 } as const;

/** The sealed store (lot PORTEE-1, docs/157): its door waits for an authorisation the level never gives. */
export const RESERVE = { room: 'reserve', door: 'porte-reserve', x: 3.06 } as const;

export function complexeValidesPlan(): FloorPlanInput {
  const made = addCore(floorPlanSchema.parse(complexePlan()), { kind: 'lift', climber: 'robot', from: 0, to: 1, rect: LIFT_SHAFT, link: 'door' });
  if ('reason' in made) throw new Error(made.reason);
  const { floor, ceiling, walls } = ROOM_THEMES.storage;
  return floorPlanSchema.parse({
    ...made.plan,
    rooms: [...made.plan.rooms, { id: RESERVE.room, label: 'Réserve condamnée', x: 0.8, z: 7, width: 3, depth: 2.4, theme: 'storage', floor, ceiling, walls, light: 'dark' }],
    doors: [...made.plan.doors, { id: RESERVE.door, x: RESERVE.x, z: 7, kind: 'door', width: 0.8, auto: false, look: 'fire' }],
  });
}
