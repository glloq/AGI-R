import type { AnimationClip } from './animation/schema';

/**
 * Moving platforms (v93, lot P-2, docs/73): the `route` of a solid prop is played by the one
 * animation engine as a clip made here from the room alone, like the clips of the reactions
 * (`reaction-clips.ts`): it is never saved, its identifier starts with « ~ » (hidden from the
 * Studio library) and it is rebuilt the same way each time a room is opened, so a saved game
 * finds it again. The engine moves the solid, carries R-01 and stops when something is in the way.
 */
export interface Route {
  readonly points: readonly (readonly [number, number, number])[];
  readonly mode: 'cycle' | 'signal' | 'auto';
  readonly speed: number;
  readonly dwell: number;
  readonly closed?: true | undefined;
  readonly on?: string | undefined;
}

/** The clip of the route of `entity`. */
export const routeClipId = (entity: string) => `~p${entity}`;

/** The points of the route, its own place (0, 0, 0) first, back to it when the circuit is closed. */
export function routeStops(route: Pick<Route, 'points' | 'closed'>): [number, number, number][] {
  const stops: [number, number, number][] = [[0, 0, 0], ...route.points.map(point => [...point] as [number, number, number])];
  if (route.closed) stops.push([0, 0, 0]);
  return stops;
}

/** Length of the route in metres (one way, or once round the circuit). */
export function routeLength(route: Pick<Route, 'points' | 'closed'>): number {
  const stops = routeStops(route);
  let length = 0;
  for (let index = 1; index < stops.length; index++) length += Math.hypot(...stops[index]!.map((value, axis) => value - stops[index - 1]![axis]!) as [number, number, number]);
  return length;
}

const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * The clip: keys of `motion.offset` through the points at `speed`. Going by itself (`cycle`), it
 * waits half of `dwell` at both ends and plays back and forth (`ping-pong`), so the platform waits
 * `dwell` at each end; a closed circuit waits `dwell` at its place and loops. Commanded (`signal`,
 * `auto`), it has no wait: the world plays it towards its end or back (`AnimationEngine.follow`).
 */
export function routeClip(entity: string, route: Route): AnimationClip {
  const stops = routeStops(route);
  const commanded = route.mode !== 'cycle';
  const rest = commanded ? 0 : route.closed ? route.dwell : route.dwell / 2;
  const keys: { t: number; v: number[] }[] = [{ t: 0, v: [0, 0, 0] }];
  let time = rest;
  if (rest > 0) keys.push({ t: round(time), v: [0, 0, 0] });
  for (let index = 1; index < stops.length; index++) {
    const step = Math.hypot(...stops[index]!.map((value, axis) => value - stops[index - 1]![axis]!) as [number, number, number]);
    time += step / route.speed;
    keys.push({ t: round(time), v: [...stops[index]!] });
  }
  if (!commanded && !route.closed && rest > 0) {
    time += rest;
    keys.push({ t: round(time), v: [...stops[stops.length - 1]!] });
  }
  return {
    id: routeClipId(entity), label: `Trajet de ${entity}`, duration: Math.max(0.05, round(time)), delay: 0, speed: 1,
    loop: commanded ? 'none' : route.closed ? 'loop' : 'ping-pong', end: 'hold', autoplay: !commanded, phase: 0, priority: 0,
    tracks: [{ id: 'trajet', type: 'keys', enabled: true, targets: [entity], property: 'motion.offset', keys }],
  };
}

interface RouteRoom {
  readonly entities: readonly { readonly id: string; readonly route?: Route | undefined }[];
}

/** The clips of every route of the room. */
export function routeClips(room: RouteRoom): AnimationClip[] {
  return room.entities.flatMap(entity => entity.route ? [routeClip(entity.id, entity.route)] : []);
}

/** Whether the room has a moving platform (the animation engine is then needed). */
export const hasRoutes = (room: RouteRoom) => room.entities.some(entity => entity.route !== undefined);
