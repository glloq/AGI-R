// Helpers of the tests of Complexe (docs/90 CF-3): place, settle and drive R-01 in the map.
import { complexeRoom } from '../src/content/maps/complexe';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { complexeAccueilRoom } from './fixtures/maps/complexe-valides-accueil';
import { roomSchema } from '../src/content/room-migrations';
import { withRobotStart } from '../src/apps/robot-settings';
import type { World } from '../src/runtime/world';

export function at(world: World, x: number, z: number, heading = 0) {
  world.player[0] = x;
  world.player[2] = z;
  world.heading = heading;
}
export const settle = (world: World, seconds = 0.5) => { for (let t = 0; t < seconds * 30; t++) world.step(0, 0, 1 / 30); };

/** Complexe with R-01 set straight on the floor (« Directement en mode robot »), for the tests of its rooms. */
export const direct = () => roomSchema.parse(withRobotStart(complexeRoom(), 'direct'));
/** The same with what greg has validated put back: lift, film, arcade cabinets, wear, sealed store (docs/178). */
export const directValides = () => roomSchema.parse(withRobotStart(complexeValidesRoom(), 'direct'));
/** The same with what he validated in the hall since (COMPLEXE-7): controls, programme, CLERK, Z-PET, dog, vacuum cleaner, cones. */
export const directAccueil = () => roomSchema.parse(withRobotStart(complexeAccueilRoom(), 'direct'));
export const drive = (world: World, route: readonly (readonly [number, number])[], until?: () => boolean) => {
  for (const [tx, tz] of route) {
    for (let i = 0; i < 600; i++) {
      if (until?.()) return;
      const [dx, dz] = [tx - world.player[0], tz - world.player[2]];
      const d = Math.hypot(dx, dz);
      if (d < 0.05) break;
      world.step(dx / d, dz / d, 1 / 30);
    }
  }
};
