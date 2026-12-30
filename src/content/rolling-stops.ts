import { mobileRobot } from './mobile-robots';
import { climbs, groundOf, type Around, type Traveller } from './route-clips';

/**
 * The stops of a robot's route at the height its wheels are at (ROBOTS-7): over a ramp drawn flat, it goes
 * up all the same, and stays up there; between two stops, the points where a slope starts and ends.
 */
export function rollingStops(traveller: Traveller, stops: readonly (readonly [number, number, number])[], around: Around, closed = false): [number, number, number][][] {
  const robot = mobileRobot(traveller), ground = robot && groundOf(traveller, robot, around);
  let at = stops[0]!;
  return stops.slice(1).map((stop, index) => {
    const from = at, found = ground ? climbs(ground, from, stop) : [];
    const last = closed && index === stops.length - 2;
    at = last ? stop : [stop[0], found.at(-1)?.[1] ?? from[1] + stop[1] - stops[index]![1], stop[2]];
    return [...found.filter(([part]) => part > 1e-6 && part < 1 - 1e-6).map(([part, y]): [number, number, number] => [from[0] + (stop[0] - from[0]) * part, y, from[2] + (stop[2] - from[2]) * part]), [...at]];
  });
}
