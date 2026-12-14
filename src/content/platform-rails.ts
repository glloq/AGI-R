/**
 * A platform's railing drawn by the « Rambardes » tool (lot PF-7, greg answer 725): instead of the
 * platform's own yellow rail, one barrier route of the tool's railings (bars, panel, glass…) along
 * its free sides at the deck's height, the front left open to climb on. Its points are attached
 * to the platform (`attach`): they follow it when it moves; the sheet lays it again when the
 * platform changes size or height. Studio only: the game reads an ordinary barrier route.
 */
import type { Entity, Room } from './room';
import { BARRIER_PRESETS } from './route-presets';
import { deckTop } from './platform-anchors';
import { platformChoice } from '../geometry/platform';

/** The railings of the tool a platform can wear. */
export const PLATFORM_RAIL_PRESETS = BARRIER_PRESETS.filter(preset => preset.settings.kind === 'railing');

/** Id of the railing route of a platform. */
export const railId = (platform: string) => `rambarde-${platform}`;

type RouteLike = NonNullable<Room['routes']>[number];
const round = (value: number) => Math.round(value * 1000) / 1000;

/** The railing route of a platform, if it wears one. */
export function railOf(room: Pick<Room, 'routes'>, platform: string): RouteLike | undefined {
  return room.routes?.find(route => route.id === railId(platform));
}

/**
 * The points round the free sides of the deck (back and both sides; steps and bridge: both
 * sides), in the world, a few centimetres inside the edge. The platform's front is local −z.
 */
export function railPoints(platform: Entity): [number, number, number][][] {
  const { kind } = platformChoice(platform.form?.params ?? {});
  const y = round(deckTop(platform));
  const inset = 0.03;
  const [cx, , cz] = platform.position;
  const yaw = platform.yaw ?? 0;
  // Local half sizes (the box turned back by the quarter turns).
  const hx = (yaw % 2 ? platform.size[2] : platform.size[0]) / 2 - inset;
  const hz = (yaw % 2 ? platform.size[0] : platform.size[2]) / 2 - inset;
  // Local → world by quarter turns about Y (+z goes to +x for one turn, as orientationMatrix).
  const world = ([x, z]: [number, number]): [number, number, number] => {
    let [a, b] = [x, z];
    for (let k = 0; k < yaw; k++) [a, b] = [b, -a];
    return [round(cx + a), y, round(cz + b)];
  };
  if (kind === 'steps' || kind === 'bridge') return [[world([-hx, -hz]), world([-hx, hz])], [world([hx, -hz]), world([hx, hz])]];
  return [[world([-hx, -hz]), world([-hx, hz]), world([hx, hz]), world([hx, -hz])]];
}

/**
 * The room with the platform wearing the railing `preset` (its own rail taken off), or none
 * (`undefined`: the route removed). Only the first run of points when the deck has two sides
 * apart (steps, bridge): one route per platform.
 */
export function withRail(room: Room, platform: Entity, preset: string | undefined): Room {
  const others = (room.routes ?? []).filter(route => route.id !== railId(platform.id));
  if (!preset) return { ...room, routes: others.length ? others : undefined } as Room;
  const chosen = PLATFORM_RAIL_PRESETS.find(item => item.id === preset);
  if (!chosen) return room;
  const human = platformChoice(platform.form?.params ?? {}).scale === 'human';
  const points = railPoints(platform)[0]!;
  const route = {
    id: railId(platform.id), profile: 'barrier', ...chosen.settings,
    // A platform for R-01 keeps a low railing (50 cm) whatever the look.
    height: human ? chosen.settings.height : Math.min(chosen.settings.height ?? 1, 0.5),
    points, attach: points.map((_, point) => ({ point, to: platform.id })),
  };
  return { ...room, routes: [...others, route] } as Room;
}

/** The railing laid again on the platform as it is now (its size or height changed). */
export function withRailRefit(room: Room, id: string): Room {
  const platform = room.entities.find(entity => entity.id === id);
  const rail = railOf(room, id) as (RouteLike & { points: unknown[] }) | undefined;
  if (!platform || !rail) return room;
  const points = railPoints(platform)[0]!;
  const route = { ...rail, points, attach: points.map((_, point) => ({ point, to: id })) };
  return { ...room, routes: (room.routes ?? []).map(item => item.id === rail.id ? route : item) } as Room;
}

/** Which preset a railing route looks like (its kind, style and colour). */
export function railPreset(route: RouteLike | undefined): string | undefined {
  if (!route) return undefined;
  const looks = route as { style?: string; color?: string };
  return PLATFORM_RAIL_PRESETS.find(item => (item.settings.style ?? undefined) === (looks.style ?? undefined) && item.settings.color === looks.color)?.id
    ?? PLATFORM_RAIL_PRESETS.find(item => (item.settings.style ?? undefined) === (looks.style ?? undefined))?.id;
}
